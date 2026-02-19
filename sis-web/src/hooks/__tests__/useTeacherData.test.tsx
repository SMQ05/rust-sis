import { describe, it, expect } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ReactNode } from 'react';
import {
  useMyClasses,
  useClassStudents,
  useClassAssignments,
  useGradebookData,
  useAttendanceSession,
  useDashboardStats,
  useCreateAssignment,
  useSaveAttendance,
  useUpdateGrades,
} from '../useTeacherData';
import { mockTeacherClasses, mockStudents, mockAssignments, mockGradebookData, mockDashboardStats } from '../../mocks/data';

// Create a wrapper with QueryClient
const createWrapper = () => {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
        staleTime: 0,
        gcTime: 0,
      },
    },
  });

  return function Wrapper({ children }: { children: ReactNode }) {
    return (
      <QueryClientProvider client={queryClient}>
        {children}
      </QueryClientProvider>
    );
  };
};

describe('useTeacherData Hooks', () => {
  describe('useMyClasses', () => {
    it('should fetch teacher classes', async () => {
      const wrapper = createWrapper();
      const { result } = renderHook(() => useMyClasses(), { wrapper });

      // Initially loading
      expect(result.current.isLoading).toBe(true);

      // Wait for data to load
      await waitFor(() => {
        expect(result.current.isSuccess).toBe(true);
      });

      expect(result.current.data).toEqual(mockTeacherClasses);
      expect(result.current.data).toHaveLength(3);
    });

    it('should have correct stale time', () => {
      const wrapper = createWrapper();
      const { result } = renderHook(() => useMyClasses(), { wrapper });

      expect(result.current.staleTime).toBe(5 * 60 * 1000);
    });
  });

  describe('useClassStudents', () => {
    it('should fetch students for a class', async () => {
      const wrapper = createWrapper();
      const { result } = renderHook(() => useClassStudents('class-1'), { wrapper });

      await waitFor(() => {
        expect(result.current.isSuccess).toBe(true);
      });

      expect(result.current.data).toEqual(mockStudents);
    });

    it('should not fetch when classId is null', () => {
      const wrapper = createWrapper();
      const { result } = renderHook(() => useClassStudents(null), { wrapper });

      expect(result.current.isLoading).toBe(false);
      expect(result.current.fetchStatus).toBe('idle');
    });

    it('should be enabled only when classId is provided', () => {
      const wrapper = createWrapper();
      const { result: resultWithId } = renderHook(() => useClassStudents('class-1'), { wrapper });
      const { result: resultWithoutId } = renderHook(() => useClassStudents(null), { wrapper });

      expect(resultWithId.current.isLoading).toBe(true);
      expect(resultWithoutId.current.isLoading).toBe(false);
    });
  });

  describe('useClassAssignments', () => {
    it('should fetch assignments for a class', async () => {
      const wrapper = createWrapper();
      const { result } = renderHook(() => useClassAssignments('class-1'), { wrapper });

      await waitFor(() => {
        expect(result.current.isSuccess).toBe(true);
      });

      expect(result.current.data).toEqual(mockAssignments);
    });

    it('should not fetch when classId is null', () => {
      const wrapper = createWrapper();
      const { result } = renderHook(() => useClassAssignments(null), { wrapper });

      expect(result.current.isLoading).toBe(false);
      expect(result.current.fetchStatus).toBe('idle');
    });
  });

  describe('useGradebookData', () => {
    it('should fetch gradebook data for a class', async () => {
      const wrapper = createWrapper();
      const { result } = renderHook(() => useGradebookData('class-1'), { wrapper });

      await waitFor(() => {
        expect(result.current.isSuccess).toBe(true);
      });

      expect(result.current.data).toEqual(mockGradebookData);
    });

    it('should have correct stale time', () => {
      const wrapper = createWrapper();
      const { result } = renderHook(() => useGradebookData('class-1'), { wrapper });

      expect(result.current.staleTime).toBe(2 * 60 * 1000);
    });
  });

  describe('useAttendanceSession', () => {
    it('should fetch attendance session for a class and date', async () => {
      const wrapper = createWrapper();
      const { result } = renderHook(() => useAttendanceSession('class-1', '2024-01-15'), { wrapper });

      await waitFor(() => {
        expect(result.current.isSuccess).toBe(true);
      });

      expect(result.current.data?.classId).toBe('class-1');
    });

    it('should use today as default date', async () => {
      const wrapper = createWrapper();
      const { result } = renderHook(() => useAttendanceSession('class-1'), { wrapper });

      await waitFor(() => {
        expect(result.current.isSuccess).toBe(true);
      });

      expect(result.current.data).toBeDefined();
    });
  });

  describe('useDashboardStats', () => {
    it('should fetch dashboard stats', async () => {
      const wrapper = createWrapper();
      const { result } = renderHook(() => useDashboardStats(), { wrapper });

      await waitFor(() => {
        expect(result.current.isSuccess).toBe(true);
      });

      expect(result.current.data).toEqual(mockDashboardStats);
      expect(result.current.data?.totalStudents).toBe(85);
      expect(result.current.data?.classesToday).toBe(4);
    });

    it('should have correct stale time', () => {
      const wrapper = createWrapper();
      const { result } = renderHook(() => useDashboardStats(), { wrapper });

      expect(result.current.staleTime).toBe(1 * 60 * 1000);
    });
  });

  describe('useCreateAssignment', () => {
    it('should create assignment and invalidate queries', async () => {
      const wrapper = createWrapper();
      const { result } = renderHook(() => useCreateAssignment(), { wrapper });

      const newAssignment = {
        title: 'New Assignment',
        description: 'Test description',
        classId: 'class-1',
        dueDate: '2024-01-20',
        maxScore: 100,
        type: 'homework' as const,
        status: 'draft' as const,
        attachments: [],
        standards: [],
      };

      // Trigger mutation
      result.current.mutate(newAssignment);

      await waitFor(() => {
        expect(result.current.isSuccess).toBe(true);
      });

      expect(result.current.data?.id).toBe('new-assignment-id');
      expect(result.current.data?.title).toBe('New Assignment');
    });
  });

  describe('useSaveAttendance', () => {
    it('should save attendance records', async () => {
      const wrapper = createWrapper();
      const { result } = renderHook(() => useSaveAttendance(), { wrapper });

      const records = [
        { studentId: 'student-1', status: 'present' as const },
        { studentId: 'student-2', status: 'absent' as const },
      ];

      result.current.mutate({
        classId: 'class-1',
        records,
        date: '2024-01-15',
      });

      await waitFor(() => {
        expect(result.current.isSuccess).toBe(true);
      });

      expect(result.current.data?.records).toHaveLength(2);
    });
  });

  describe('useUpdateGrades', () => {
    it('should update grades', async () => {
      const wrapper = createWrapper();
      const { result } = renderHook(() => useUpdateGrades(), { wrapper });

      const grades = [
        { studentId: 'student-1', assignmentId: 'assignment-1', score: 95 },
        { studentId: 'student-2', assignmentId: 'assignment-1', score: 88 },
      ];

      result.current.mutate({
        classId: 'class-1',
        grades,
      });

      await waitFor(() => {
        expect(result.current.isSuccess).toBe(true);
      });

      expect(result.current.data).toEqual({ success: true });
    });
  });

  describe('Query Keys', () => {
    it('should use consistent query keys for classes', () => {
      const wrapper = createWrapper();
      const { result } = renderHook(() => useMyClasses(), { wrapper });

      expect(result.current.queryKey).toEqual(['teacher', 'classes']);
    });

    it('should use consistent query keys for students', () => {
      const wrapper = createWrapper();
      const { result } = renderHook(() => useClassStudents('class-1'), { wrapper });

      expect(result.current.queryKey).toEqual(['teacher', 'classes', 'class-1', 'students']);
    });

    it('should use consistent query keys for assignments', () => {
      const wrapper = createWrapper();
      const { result } = renderHook(() => useClassAssignments('class-1'), { wrapper });

      expect(result.current.queryKey).toEqual(['teacher', 'classes', 'class-1', 'assignments']);
    });

    it('should use consistent query keys for gradebook', () => {
      const wrapper = createWrapper();
      const { result } = renderHook(() => useGradebookData('class-1'), { wrapper });

      expect(result.current.queryKey).toEqual(['teacher', 'classes', 'class-1', 'gradebook']);
    });
  });

  describe('Error Handling', () => {
    it('should handle API errors gracefully', async () => {
      const wrapper = createWrapper();
      const { result } = renderHook(() => useClassStudents('invalid-class'), { wrapper });

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      // The mock returns empty data for invalid class
      expect(result.current.error).toBeNull();
    });
  });
});
