import { describe, it, expect, vi } from 'vitest';
import { screen, fireEvent, waitFor } from '@testing-library/react';
import { render } from '../../../test/test-utils';
import UserManagement from '../../admin/UserManagement';

// Mock the hooks
vi.mock('../../../hooks/useAdminData', async () => {
  const actual = await vi.importActual('../../../hooks/useAdminData');
  return {
    ...actual,
    useAdminUsers: () => ({
      data: [
        {
          id: 'user-1',
          firstName: 'John',
          lastName: 'Teacher',
          email: 'john.teacher@school.com',
          role: 'teacher',
          status: 'active',
          createdAt: '2024-01-01',
        },
        {
          id: 'user-2',
          firstName: 'Jane',
          lastName: 'Student',
          email: 'jane.student@school.com',
          role: 'student',
          status: 'active',
          createdAt: '2024-01-02',
        },
      ],
      isLoading: false,
    }),
    useCreateUser: () => ({
      mutateAsync: vi.fn().mockResolvedValue({ id: 'new-user' }),
      isPending: false,
    }),
    useUpdateUser: () => ({
      mutateAsync: vi.fn().mockResolvedValue({}),
      isPending: false,
    }),
    useDeleteUser: () => ({
      mutateAsync: vi.fn().mockResolvedValue({}),
      isPending: false,
    }),
  };
});

describe('UserManagement', () => {
  it('should render user management page', () => {
    render(<UserManagement />);
    
    expect(screen.getByText('User Management')).toBeInTheDocument();
  });

  it('should display users list', () => {
    render(<UserManagement />);
    
    expect(screen.getByText('John Teacher')).toBeInTheDocument();
    expect(screen.getByText('Jane Student')).toBeInTheDocument();
  });

  it('should display user roles', () => {
    render(<UserManagement />);
    
    expect(screen.getByText('teacher')).toBeInTheDocument();
    expect(screen.getByText('student')).toBeInTheDocument();
  });

  it('should have create user button', () => {
    render(<UserManagement />);
    
    expect(screen.getByRole('button', { name: /create user/i })).toBeInTheDocument();
  });

  it('should have search functionality', () => {
    render(<UserManagement />);
    
    expect(screen.getByPlaceholderText(/search users/i)).toBeInTheDocument();
  });

  it('should have role filter', () => {
    render(<UserManagement />);
    
    expect(screen.getByLabelText(/filter by role/i)).toBeInTheDocument();
  });
});
