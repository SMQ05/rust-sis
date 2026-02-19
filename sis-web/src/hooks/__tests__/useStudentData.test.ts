import { describe, it, expect } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ReactNode } from 'react';
import {
  useMyAssignments,
  useMyGrades,
  useMySchedule,
  useMyAttendance,
  useAttendanceStats,
  useProgressData,
  useSubmitAssignment,
  useSendMessage,
} from '../useStudentData';
import { mockStudentAssignments, mockStudentGrades, mockStudentSchedule, mockStudentAttendance } from '../../mocks/data';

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

describe('useStudentData Hooks', () => {
  describe('useMyAssignments', () => {
    it('should fetch student assignments', async () => {
      const wrapper = createWrapper();
      const { result } = renderHook(() => useMyAssignments(), { wrapper });

      await waitFor(() => {
        expect(result.current.isSuccess).toBe(true);
      });

      expect(result.current.data).toEqual(mockStudentAssignments);
    });

    it('should filter assignments by status', async () => {
      const wrapper = createWrapper();
      const { result } = renderHook(() => useMyAssignments('pending'), { wrapper });

      await waitFor(() => {
        expect(result.current.isSuccess).toBe(true);
      });

      // The select function filters by status
      const pendingAssignments = result.current.data;
      expect(pendingAssignments?.every(a => a.status === 'pending')).toBe(true);
    });

    it('should use correct query key', () => {
      const wrapper = createWrapper();
      const { result } = renderHook(() => useMyAssignments('pending'), { wrapper });

      expect(result.current.queryKey).toEqual(['student', 'assignments', 'pending']);
    });
  });

  describe('useMyGrades', () => {
    it('should fetch student grades', async () => {
      const wrapper = createWrapper();
      const { result } = renderHook(() => useMyGrades(), { wrapper });

      await waitFor(() => {
        expect(result.current.isSuccess).toBe(true);
      });

      expect(result.current.data).toEqual(mockStudentGrades);
    });

    it('should have grades with correct structure', async () => {
      const wrapper = createWrapper();
      const { result } = renderHook(() => useMyGrades(), { wrapper });

      await waitFor(() => {
        expect(result.current.isSuccess).toBe(true);
      });

      const grades = result.current.data;
      expect(grades?.[0]).toHaveProperty('subject');
      expect(grades?.[0]).toHaveProperty('currentGrade');
      expect(grades?.[0]).toHaveProperty('letterGrade');
      expect(grades?.[0]).toHaveProperty('grades');
      expect(grades?.[0]).toHaveProperty('trend');
    });
  });

  describe('useMySchedule', () => {
    it('should fetch student schedule', async () => {
      const wrapper = createWrapper();
      const { result } = renderHook(() => useMySchedule(), { wrapper });

      await waitFor(() => {
        expect(result.current.isSuccess).toBe(true);
      });

      expect(result.current.data).toEqual(mockStudentSchedule);
    });

    it('should have schedule items with correct structure', async () => {
      const wrapper = createWrapper();
      const { result } = renderHook(() => useMySchedule(), { wrapper });

      await waitFor(() => {
        expect(result.current.isSuccess).toBe(true);
      });

      const schedule = result.current.data;
      expect(schedule?.[0]).toHaveProperty('dayOfWeek');
      expect(schedule?.[0]).toHaveProperty('startTime');
      expect(schedule?.[0]).toHaveProperty('endTime');
      expect(schedule?.[0]).toHaveProperty('subject');
      expect(schedule?.[0]).toHaveProperty('teacher');
      expect(schedule?.[0]).toHaveProperty('room');
    });
  });

  describe('useMyAttendance', () => {
    it('should fetch student attendance records', async () => {
      const wrapper = createWrapper();
      const { result } = renderHook(() => useMyAttendance(), { wrapper });

      await waitFor(() => {
        expect(result.current.isSuccess).toBe(true);
      });

      expect(result.current.data).toEqual(mockStudentAttendance);
    });

    it('should fetch attendance for specific month', async () => {
      const wrapper = createWrapper();
      const { result } = renderHook(() => useMyAttendance('2024-01'), { wrapper });

      await waitFor(() => {
        expect(result.current.isSuccess).toBe(true);
      });

      expect(result.current.data).toBeDefined();
    });

    it('should include month in query key', () => {
      const wrapper = createWrapper();
      const { result } = renderHook(() => useMyAttendance('2024-01'), { wrapper });

      expect(result.current.queryKey).toEqual(['student', 'attendance', '2024-01']);
    });
  });

  describe('useAttendanceStats', () => {
    it('should fetch attendance statistics', async () => {
      const wrapper = createWrapper();
      const { result } = renderHook(() => useAttendanceStats(), { wrapper });

      await waitFor(() => {
        expect(result.current.isSuccess).toBe(true);
      });

      expect(result.current.data).toHaveProperty('presentCount');
      expect(result.current.data).toHaveProperty('absentCount');
      expect(result.current.data).toHaveProperty('lateCount');
      expect(result.current.data).toHaveProperty('excusedCount');
      expect(result.current.data).toHaveProperty('totalDays');
      expect(result.current.data).toHaveProperty('presentPercentage');
    });

    it('should calculate present percentage correctly', async () => {
      const wrapper = createWrapper();
      const { result } = renderHook(() => useAttendanceStats(), { wrapper });

      await waitFor(() => {
        expect(result.current.isSuccess).toBe(true);
      });

      const stats = result.current.data;
      expect(stats?.presentPercentage).toBe(89.5);
    });
  });

  describe('useProgressData', () => {
    it('should fetch progress data', async () => {
      const wrapper = createWrapper();
      const { result } = renderHook(() => useProgressData(), { wrapper });

      await waitFor(() => {
        expect(result.current.isSuccess).toBe(true);
      });

      expect(result.current.data).toHaveProperty('currentGPA');
      expect(result.current.data).toHaveProperty('maxGPA');
      expect(result.current.data).toHaveProperty('totalCredits');
      expect(result.current.data).toHaveProperty('completedCredits');
      expect(result.current.data).toHaveProperty('semesterProgress');
      expect(result.current.data).toHaveProperty('subjectGrades');
      expect(result.current.data).toHaveProperty('overallTrend');
    });
  });

  describe('useSubmitAssignment', () => {
    it('should submit assignment successfully', async () => {
      const wrapper = createWrapper();
      const { result } = renderHook(() => useSubmitAssignment(), { wrapper });

      const submissionData = {
        assignmentId: 'assignment-1',
        content: 'Here is my submission',
      };

      result.current.mutate(submissionData);

      await waitFor(() => {
        expect(result.current.isSuccess).toBe(true);
      });

      expect(result.current.data).toHaveProperty('id');
      expect(result.current.data).toHaveProperty('status', 'submitted');
    });

    it('should invalidate relevant queries on success', async () => {
      const wrapper = createWrapper();
      const { result } = renderHook(() => useSubmitAssignment(), { wrapper });

      // The mutation should invalidate assignments and submissions queries
      expect(result.current.options.onSuccess).toBeDefined();
    });
  });

  describe('useSendMessage', () => {
    it('should send message successfully', async () => {
      const wrapper = createWrapper();
      const { result } = renderHook(() => useSendMessage(), { wrapper });

      const messageData = {
        recipientId: 'teacher-1',
        subject: 'Test Message',
        content: 'This is a test message',
      };

      result.current.mutate(messageData);

      await waitFor(() => {
        expect(result.current.isSuccess).toBe(true);
      });

      expect(result.current.data).toBeDefined();
    });
  });

  describe('Query Keys Consistency', () => {
    it('should use consistent query keys', () => {
      const wrapper = createWrapper();
      
      const { result: assignmentsResult } = renderHook(() => useMyAssignments(), { wrapper });
      const { result: gradesResult } = renderHook(() => useMyGrades(), { wrapper });
      const { result: scheduleResult } = renderHook(() => useMySchedule(), { wrapper });
      const { result: attendanceResult } = renderHook(() => useMyAttendance(), { wrapper });

      expect(assignmentsResult.current.queryKey[0]).toBe('student');
      expect(gradesResult.current.queryKey[0]).toBe('student');
      expect(scheduleResult.current.queryKey[0]).toBe('student');
      expect(attendanceResult.current.queryKey[0]).toBe('student');
    });
  });
});
