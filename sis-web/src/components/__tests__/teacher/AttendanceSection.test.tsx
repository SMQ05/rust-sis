import { describe, it, expect, vi } from 'vitest';
import { screen, fireEvent, waitFor } from '@testing-library/react';
import { render } from '../../../test/test-utils';
import AttendanceSection from '../../teacher/AttendanceSection';
import { useTeacherStore } from '../../../stores/teacherStore';
import { mockStudents } from '../../../mocks/data';

// Mock the hooks
vi.mock('../../../hooks/useTeacherData', async () => {
  const actual = await vi.importActual('../../../hooks/useTeacherData');
  return {
    ...actual,
    useClassStudents: () => ({
      data: mockStudents,
      isLoading: false,
    }),
    useAttendanceSession: () => ({
      data: {
        id: 'session-1',
        classId: 'class-1',
        date: new Date().toISOString().split('T')[0],
        status: 'in_progress',
        records: [],
        markedBy: 'teacher-1',
      },
      isLoading: false,
    }),
    useSaveAttendance: () => ({
      mutateAsync: vi.fn().mockResolvedValue({}),
      isPending: false,
    }),
  };
});

describe('AttendanceSection', () => {
  beforeEach(() => {
    // Set up the store with a selected class
    useTeacherStore.getState().setSelectedClass('class-1', {
      id: 'class-1',
      name: 'Grade 10 - A',
      subject: 'Mathematics',
      grade: '10',
      section: 'A',
      schedule: [],
      studentCount: 5,
    });
    useTeacherStore.getState().setAttendanceView('grid');
  });

  it('should render attendance section with header', () => {
    render(<AttendanceSection />);
    
    expect(screen.getByText('Take Attendance')).toBeInTheDocument();
    expect(screen.getByLabelText('Date')).toBeInTheDocument();
  });

  it('should display student cards in grid view', () => {
    render(<AttendanceSection />);
    
    // Should show all students
    mockStudents.forEach(student => {
      expect(screen.getByText(`${student.firstName} ${student.lastName}`)).toBeInTheDocument();
      expect(screen.getByText(`Roll: ${student.rollNumber}`)).toBeInTheDocument();
    });
  });

  it('should switch between grid and list view', () => {
    render(<AttendanceSection />);
    
    // Find and click list view button
    const listViewButton = screen.getByRole('button', { name: /list/i });
    fireEvent.click(listViewButton);
    
    // Verify list view is shown (should have table headers)
    expect(useTeacherStore.getState().attendanceView).toBe('list');
  });

  it('should mark attendance for a student', () => {
    render(<AttendanceSection />);
    
    // Find present button for first student
    const presentButtons = screen.getAllByRole('button', { name: /present/i });
    fireEvent.click(presentButtons[0]);
    
    // Check that chip is shown
    expect(screen.getAllByText('Present').length).toBeGreaterThan(0);
  });

  it('should allow selecting students for bulk actions', () => {
    render(<AttendanceSection />);
    
    // Find checkboxes
    const checkboxes = screen.getAllByRole('checkbox');
    
    // Select first student
    fireEvent.click(checkboxes[0]);
    
    // Bulk actions should appear
    expect(screen.getByText(/selected/i)).toBeInTheDocument();
  });

  it('should show attendance statistics', () => {
    render(<AttendanceSection />);
    
    // Should show stats chips
    expect(screen.getByText(/present:/i)).toBeInTheDocument();
    expect(screen.getByText(/absent:/i)).toBeInTheDocument();
    expect(screen.getByText(/late:/i)).toBeInTheDocument();
  });

  it('should filter students by search', () => {
    render(<AttendanceSection />);
    
    // Get search input
    const searchInput = screen.getByPlaceholderText(/search students/i);
    
    // Type in search box
    fireEvent.change(searchInput, { target: { value: 'Alice' } });
    
    // Should filter to show only Alice
    expect(screen.getByText('Alice Johnson')).toBeInTheDocument();
  });

  it('should open history dialog when history button is clicked', () => {
    render(<AttendanceSection />);
    
    // Find history buttons
    const historyButtons = screen.getAllByRole('button', { name: /history/i });
    fireEvent.click(historyButtons[0]);
    
    // Dialog should open
    expect(screen.getByText('Attendance History')).toBeInTheDocument();
  });

  it('should show warning when no class is selected', () => {
    // Clear selected class
    useTeacherStore.getState().setSelectedClass(null);
    
    render(<AttendanceSection />);
    
    expect(screen.getByText(/no class selected/i)).toBeInTheDocument();
    expect(screen.getByText(/please select a class/i)).toBeInTheDocument();
  });

  it('should show loading skeleton when data is loading', () => {
    // Override mock to show loading
    vi.doMock('../../../hooks/useTeacherData', async () => {
      const actual = await vi.importActual('../../../hooks/useTeacherData');
      return {
        ...actual,
        useClassStudents: () => ({
          data: null,
          isLoading: true,
        }),
        useAttendanceSession: () => ({
          data: null,
          isLoading: true,
        }),
      };
    });
    
    render(<AttendanceSection />);
    
    // Should show skeleton
    const skeletons = document.querySelectorAll('.MuiSkeleton-root');
    expect(skeletons.length).toBeGreaterThan(0);
  });

  it('should disable save button when all students are unmarked', () => {
    render(<AttendanceSection />);
    
    const saveButton = screen.getByRole('button', { name: /save attendance/i });
    
    // Button should be disabled initially (all unmarked)
    expect(saveButton).toBeDisabled();
  });

  it('should enable save button after marking attendance', () => {
    render(<AttendanceSection />);
    
    // Mark a student present
    const presentButtons = screen.getAllByRole('button', { name: /present/i });
    fireEvent.click(presentButtons[0]);
    
    // Save button should be enabled
    const saveButton = screen.getByRole('button', { name: /save attendance/i });
    expect(saveButton).not.toBeDisabled();
  });

  it('should show success message after saving', async () => {
    render(<AttendanceSection />);
    
    // Mark attendance
    const presentButtons = screen.getAllByRole('button', { name: /present/i });
    fireEvent.click(presentButtons[0]);
    
    // Save
    const saveButton = screen.getByRole('button', { name: /save attendance/i });
    fireEvent.click(saveButton);
    
    // Wait for success message
    await waitFor(() => {
      expect(screen.getByText(/attendance saved successfully/i)).toBeInTheDocument();
    });
  });
});
