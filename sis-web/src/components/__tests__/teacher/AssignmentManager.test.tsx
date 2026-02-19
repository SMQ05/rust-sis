import { describe, it, expect, vi } from 'vitest';
import { screen, fireEvent, waitFor } from '@testing-library/react';
import { render } from '../../../test/test-utils';
import AssignmentManager from '../../teacher/AssignmentManager';

// Mock the hooks
vi.mock('../../../hooks/useTeacherData', async () => {
  const actual = await vi.importActual('../../../hooks/useTeacherData');
  return {
    ...actual,
    useClassAssignments: () => ({
      data: [
        {
          id: 'assignment-1',
          title: 'Quadratic Equations',
          description: 'Solve problems 1-20',
          classId: 'class-1',
          dueDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
          maxScore: 100,
          type: 'homework',
          status: 'published',
          attachments: [],
          standards: [],
          createdAt: new Date().toISOString(),
          submissionCount: 15,
          gradedCount: 8,
        },
      ],
      isLoading: false,
    }),
    useCreateAssignment: () => ({
      mutateAsync: vi.fn().mockResolvedValue({ id: 'new-assignment' }),
      isPending: false,
    }),
    useUpdateAssignment: () => ({
      mutateAsync: vi.fn().mockResolvedValue({}),
      isPending: false,
    }),
    useDeleteAssignment: () => ({
      mutateAsync: vi.fn().mockResolvedValue({}),
      isPending: false,
    }),
  };
});

describe('AssignmentManager', () => {
  it('should render assignment manager', () => {
    render(<AssignmentManager />);
    
    expect(screen.getByText('Assignments')).toBeInTheDocument();
  });

  it('should display assignments list', () => {
    render(<AssignmentManager />);
    
    expect(screen.getByText('Quadratic Equations')).toBeInTheDocument();
    expect(screen.getByText(/Solve problems 1-20/)).toBeInTheDocument();
  });

  it('should show assignment statistics', () => {
    render(<AssignmentManager />);
    
    expect(screen.getByText(/Submissions: 15/)).toBeInTheDocument();
    expect(screen.getByText(/Graded: 8/)).toBeInTheDocument();
  });

  it('should open create assignment modal', () => {
    render(<AssignmentManager />);
    
    const createButton = screen.getByRole('button', { name: /create assignment/i });
    fireEvent.click(createButton);
    
    expect(screen.getByText('Create Assignment')).toBeInTheDocument();
  });

  it('should filter assignments by status', () => {
    render(<AssignmentManager />);
    
    const filterButton = screen.getByLabelText(/filter/i);
    fireEvent.click(filterButton);
    
    expect(screen.getByText(/all/i)).toBeInTheDocument();
    expect(screen.getByText(/draft/i)).toBeInTheDocument();
    expect(screen.getByText(/published/i)).toBeInTheDocument();
  });
});
