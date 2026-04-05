/**
 * InfixEdu Data Hooks
 * ===================
 * React Query hooks for data fetching
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  baseSetupsApi,
  departmentsApi,
  designationsApi,
  rolesApi,
  studentsApi,
  staffApi,
  menuApi,
  dashboardApi,
} from '@/lib/api';

// ============================================
// Base Setups Hooks
// ============================================

export function useBaseSetups() {
  return useQuery({
    queryKey: ['base-setups'],
    queryFn: async () => {
      const response = await baseSetupsApi.getAll();
      return response.data;
    },
    staleTime: 5 * 60 * 1000, // 5 minutes
  });
}

export function useGenders() {
  return useQuery({
    queryKey: ['genders'],
    queryFn: async () => {
      const response = await baseSetupsApi.getGenders();
      return response.data;
    },
    staleTime: 10 * 60 * 1000,
  });
}

export function useBloodGroups() {
  return useQuery({
    queryKey: ['blood-groups'],
    queryFn: async () => {
      const response = await baseSetupsApi.getBloodGroups();
      return response.data;
    },
    staleTime: 10 * 60 * 1000,
  });
}

export function useReligions() {
  return useQuery({
    queryKey: ['religions'],
    queryFn: async () => {
      const response = await baseSetupsApi.getReligions();
      return response.data;
    },
    staleTime: 10 * 60 * 1000,
  });
}

export function useCategories() {
  return useQuery({
    queryKey: ['categories'],
    queryFn: async () => {
      const response = await baseSetupsApi.getCategories();
      return response.data;
    },
    staleTime: 10 * 60 * 1000,
  });
}

// ============================================
// Departments Hooks
// ============================================

export function useDepartments() {
  return useQuery({
    queryKey: ['departments'],
    queryFn: async () => {
      const response = await departmentsApi.getAll();
      return response.data;
    },
    staleTime: 5 * 60 * 1000,
  });
}

// ============================================
// Designations Hooks
// ============================================

export function useDesignations() {
  return useQuery({
    queryKey: ['designations'],
    queryFn: async () => {
      const response = await designationsApi.getAll();
      return response.data;
    },
    staleTime: 5 * 60 * 1000,
  });
}

export function useDesignationsByDepartment(departmentId: string) {
  return useQuery({
    queryKey: ['designations', departmentId],
    queryFn: async () => {
      const response = await designationsApi.getByDepartment(departmentId);
      return response.data;
    },
    enabled: !!departmentId,
    staleTime: 5 * 60 * 1000,
  });
}

// ============================================
// Roles Hooks
// ============================================

export function useRoles() {
  return useQuery({
    queryKey: ['roles'],
    queryFn: async () => {
      const response = await rolesApi.getAll();
      return response.data;
    },
    staleTime: 5 * 60 * 1000,
  });
}

// ============================================
// Students Hooks
// ============================================

export function useStudents(params?: { page?: number; per_page?: number; search?: string }) {
  return useQuery({
    queryKey: ['students', params],
    queryFn: async () => {
      const response = await studentsApi.getAll(params);
      return response.data;
    },
    staleTime: 30 * 1000,
  });
}

export function useNextStudentNo() {
  return useQuery({
    queryKey: ['students-next-no'],
    queryFn: async () => {
      const response = await studentsApi.getNextStudentNo();
      return response.data.student_no;
    },
    staleTime: 0,
  });
}

export function useCreateStudent() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async (data: unknown) => {
      const response = await studentsApi.create(data);
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['students'] });
      toast.success('Student created successfully');
    },
    onError: (error: Error) => {
      toast.error(error.message || 'Failed to create student');
    },
  });
}

// ============================================
// Staff Hooks
// ============================================

export function useStaff(params?: { page?: number; per_page?: number; search?: string }) {
  return useQuery({
    queryKey: ['staff', params],
    queryFn: async () => {
      const response = await staffApi.getAll(params);
      return response.data;
    },
    staleTime: 30 * 1000,
  });
}

export function useNextStaffNo() {
  return useQuery({
    queryKey: ['staff-next-no'],
    queryFn: async () => {
      const response = await staffApi.getNextStaffNo();
      return response.data.staff_no;
    },
    staleTime: 0,
  });
}

export function useCreateStaff() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async (data: unknown) => {
      const response = await staffApi.create(data);
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['staff'] });
      toast.success('Staff member created successfully');
    },
    onError: (error: Error) => {
      toast.error(error.message || 'Failed to create staff member');
    },
  });
}

// ============================================
// Menu Hooks
// ============================================

export function useAdminMenu() {
  return useQuery({
    queryKey: ['admin-menu'],
    queryFn: async () => {
      const response = await menuApi.getAdminMenu();
      return response.data;
    },
    staleTime: 10 * 60 * 1000,
  });
}

// ============================================
// Dashboard Hooks
// ============================================

export function useDashboardStats() {
  return useQuery({
    queryKey: ['dashboard-stats'],
    queryFn: async () => {
      const response = await dashboardApi.getStats();
      return response.data;
    },
    staleTime: 60 * 1000, // 1 minute
  });
}

export function useRecentActivities() {
  return useQuery({
    queryKey: ['recent-activities'],
    queryFn: async () => {
      const response = await dashboardApi.getRecentActivities();
      return response.data;
    },
    staleTime: 60 * 1000,
  });
}
