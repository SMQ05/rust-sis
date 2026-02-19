import { describe, it, expect } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ReactNode } from 'react';
import {
  useMyChildren,
  useChildProgress,
  useChildGrades,
  useChildAttendance,
  useFamilyLedger,
  useInvoices,
  usePaymentMethods,
  useMakePayment,
  useSendMessage,
  parentKeys,
} from '../useParentData';
import { mockParentChildren, mockChildProgress, mockInvoices } from '../../mocks/data';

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

describe('useParentData Hooks', () => {
  describe('useMyChildren', () => {
    it('should fetch parent children', async () => {
      const wrapper = createWrapper();
      const { result } = renderHook(() => useMyChildren(), { wrapper });

      await waitFor(() => {
        expect(result.current.isSuccess).toBe(true);
      });

      expect(result.current.data).toEqual(mockParentChildren);
      expect(result.current.data).toHaveLength(2);
    });

    it('should use correct query key', () => {
      const wrapper = createWrapper();
      const { result } = renderHook(() => useMyChildren(), { wrapper });

      expect(result.current.queryKey).toEqual(['parent', 'children']);
    });

    it('should have correct stale time', () => {
      const wrapper = createWrapper();
      const { result } = renderHook(() => useMyChildren(), { wrapper });

      expect(result.current.staleTime).toBe(5 * 60 * 1000);
    });
  });

  describe('useChildProgress', () => {
    it('should fetch child progress', async () => {
      const wrapper = createWrapper();
      const { result } = renderHook(() => useChildProgress('student-1'), { wrapper });

      await waitFor(() => {
        expect(result.current.isSuccess).toBe(true);
      });

      expect(result.current.data).toEqual(mockChildProgress);
    });

    it('should not fetch when childId is empty', () => {
      const wrapper = createWrapper();
      const { result } = renderHook(() => useChildProgress(''), { wrapper });

      expect(result.current.isLoading).toBe(false);
      expect(result.current.fetchStatus).toBe('idle');
    });

    it('should have correct structure', async () => {
      const wrapper = createWrapper();
      const { result } = renderHook(() => useChildProgress('student-1'), { wrapper });

      await waitFor(() => {
        expect(result.current.isSuccess).toBe(true);
      });

      const progress = result.current.data;
      expect(progress).toHaveProperty('gpa');
      expect(progress).toHaveProperty('gpaTrend');
      expect(progress).toHaveProperty('attendanceRate');
      expect(progress).toHaveProperty('assignmentCompletionRate');
      expect(progress).toHaveProperty('subjects');
      expect(progress).toHaveProperty('teacherComments');
    });
  });

  describe('useChildGrades', () => {
    it('should fetch child grades', async () => {
      const wrapper = createWrapper();
      const { result } = renderHook(() => useChildGrades('student-1'), { wrapper });

      await waitFor(() => {
        expect(result.current.isSuccess).toBe(true);
      });

      expect(result.current.data).toBeDefined();
      expect(Array.isArray(result.current.data)).toBe(true);
    });

    it('should accept limit parameter', async () => {
      const wrapper = createWrapper();
      const { result } = renderHook(() => useChildGrades('student-1', 10), { wrapper });

      await waitFor(() => {
        expect(result.current.isSuccess).toBe(true);
      });

      expect(result.current.data).toBeDefined();
    });
  });

  describe('useChildAttendance', () => {
    it('should fetch child attendance', async () => {
      const wrapper = createWrapper();
      const { result } = renderHook(() => useChildAttendance('student-1'), { wrapper });

      await waitFor(() => {
        expect(result.current.isSuccess).toBe(true);
      });

      expect(result.current.data).toBeDefined();
    });

    it('should accept month parameter', () => {
      const wrapper = createWrapper();
      const { result } = renderHook(() => useChildAttendance('student-1', '2024-01'), { wrapper });

      expect(result.current.queryKey).toContainEqual({ month: '2024-01' });
    });
  });

  describe('useFamilyLedger', () => {
    it('should fetch family ledger', async () => {
      const wrapper = createWrapper();
      const { result } = renderHook(() => useFamilyLedger(), { wrapper });

      await waitFor(() => {
        expect(result.current.isSuccess).toBe(true);
      });

      expect(result.current.data).toHaveProperty('totalOutstanding');
      expect(result.current.data).toHaveProperty('totalPaidThisYear');
      expect(result.current.data).toHaveProperty('walletBalance');
      expect(result.current.data).toHaveProperty('paymentPlanActive');
    });

    it('should have shorter stale time for financial data', () => {
      const wrapper = createWrapper();
      const { result } = renderHook(() => useFamilyLedger(), { wrapper });

      expect(result.current.staleTime).toBe(2 * 60 * 1000);
    });
  });

  describe('useInvoices', () => {
    it('should fetch all invoices', async () => {
      const wrapper = createWrapper();
      const { result } = renderHook(() => useInvoices(), { wrapper });

      await waitFor(() => {
        expect(result.current.isSuccess).toBe(true);
      });

      expect(result.current.data).toEqual(mockInvoices);
    });

    it('should filter by status', async () => {
      const wrapper = createWrapper();
      const { result } = renderHook(() => useInvoices('unpaid'), { wrapper });

      await waitFor(() => {
        expect(result.current.isSuccess).toBe(true);
      });

      const invoices = result.current.data;
      expect(invoices?.every(i => i.status === 'unpaid' || i.status === 'overdue')).toBe(true);
    });
  });

  describe('usePaymentMethods', () => {
    it('should fetch payment methods', async () => {
      const wrapper = createWrapper();
      const { result } = renderHook(() => usePaymentMethods(), { wrapper });

      await waitFor(() => {
        expect(result.current.isSuccess).toBe(true);
      });

      expect(Array.isArray(result.current.data)).toBe(true);
    });
  });

  describe('useMakePayment', () => {
    it('should make payment successfully', async () => {
      const wrapper = createWrapper();
      const { result } = renderHook(() => useMakePayment(), { wrapper });

      const paymentData = {
        invoiceId: 'invoice-1',
        amount: 2500,
        paymentMethodId: 'pm-1',
      };

      result.current.mutate(paymentData);

      await waitFor(() => {
        expect(result.current.isSuccess).toBe(true);
      });

      expect(result.current.data).toHaveProperty('id');
      expect(result.current.data).toHaveProperty('status', 'completed');
    });

    it('should invalidate related queries on success', async () => {
      const wrapper = createWrapper();
      const { result } = renderHook(() => useMakePayment(), { wrapper });

      // Verify onSuccess handler is defined
      expect(result.current.options.onSuccess).toBeDefined();
    });
  });

  describe('useSendMessage', () => {
    it('should send message successfully', async () => {
      const wrapper = createWrapper();
      const { result } = renderHook(() => useSendMessage(), { wrapper });

      const messageData = {
        recipientId: 'teacher-1',
        subject: 'Question about grades',
        content: 'Can you explain the last test?',
        childId: 'student-1',
      };

      result.current.mutate(messageData);

      await waitFor(() => {
        expect(result.current.isSuccess).toBe(true);
      });

      expect(result.current.data).toBeDefined();
    });
  });

  describe('Query Keys', () => {
    it('should generate consistent query keys', () => {
      expect(parentKeys.all).toEqual(['parent']);
      expect(parentKeys.children()).toEqual(['parent', 'children']);
      expect(parentKeys.child('123')).toEqual(['parent', 'children', '123']);
      expect(parentKeys.progress('123')).toEqual(['parent', 'children', '123', 'progress']);
      expect(parentKeys.grades('123')).toEqual(['parent', 'children', '123', 'grades']);
      expect(parentKeys.ledger()).toEqual(['parent', 'ledger']);
      expect(parentKeys.invoices()).toEqual(['parent', 'invoices']);
    });
  });

  describe('Query Key Factory', () => {
    it('should build hierarchical keys', () => {
      const childId = 'child-123';
      
      // All child-related keys should start with parentKeys.child(childId)
      const baseKey = parentKeys.child(childId);
      
      expect(parentKeys.progress(childId).slice(0, 3)).toEqual(baseKey);
      expect(parentKeys.grades(childId).slice(0, 3)).toEqual(baseKey);
      expect(parentKeys.attendance(childId).slice(0, 3)).toEqual(baseKey);
    });
  });
});
