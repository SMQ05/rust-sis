import { describe, it, expect, vi } from 'vitest';
import { screen, fireEvent } from '@testing-library/react';
import { render } from '../../../test/test-utils';
import AssignmentsSection from '../../student/AssignmentsSection';

// Mock the hooks
vi.mock('../../../hooks/useStudentData', async () => {
  const actual = await vi.importActual('../../../hooks/useStudentData');
  return {
    ...actual,
    useMyAssignments: () => ({
      data: [
        {
          id: 'assignment-1',
          title: 'Math Homework',
          description: 'Complete exercises 1-10',
          subject: 'Mathematics',
          dueDate: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString(),
          status: 'pending',
          type: 'homework',
          maxPoints: 100,
          teacherName: 'Mr. Smith',
        },
        {
          id: 'assignment-2',
          title: 'Science Project',
          description: 'Research project on ecosystems',
          subject: 'Science',
          dueDate: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000).toISOString(),
          status: 'late',
          type: 'project',
          maxPoints: 150,
          teacherName: 'Ms. Johnson',
        },
      ],
      isLoading: false,
    }),
    useSubmitAssignment: () => ({
      mutateAsync: vi.fn().mockResolvedValue({ id: 'submission-1' }),
      isPending: false,
    }),
  };
});

describe('AssignmentsSection', () => {
  it('should render assignments section', () => {
    render(<AssignmentsSection />);
    
    expect(screen.getByText('My Assignments')).toBeInTheDocument();
  });

  it('should display assignment list', () => {
    render(<AssignmentsSection />);
    
    expect(screen.getByText('Math Homework')).toBeInTheDocument();
    expect(screen.getByText('Science Project')).toBeInTheDocument();
  });

  it('should show assignment details', () => {
    render(<AssignmentsSection />);
    
    expect(screen.getByText('Mathematics')).toBeInTheDocument();
    expect(screen.getByText('Science')).toBeInTheDocument();
    expect(screen.getByText('Mr. Smith')).toBeInTheDocument();
  });

  it('should show assignment status badges', () => {
    render(<AssignmentsSection />);
    
    expect(screen.getByText('pending')).toBeInTheDocument();
    expect(screen.getByText('late')).toBeInTheDocument();
  });

  it('should have filter by status', () => {
    render(<AssignmentsSection />);
    
    expect(screen.getByLabelText(/filter/i)).toBeInTheDocument();
  });

  it('should show due dates', () => {
    render(<AssignmentsSection />);
    
    expect(screen.getAllByText(/due/i).length).toBeGreaterThan(0);
  });
});
