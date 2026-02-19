import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '../services/api';
import type {
  School,
  SchoolStats,
  FinancialSummary,
  EnrollmentTrend,
  ApprovalRequest,
  UserSummary,
  Subscription,
  FeatureToggle,
  Campus,
  AnalyticsOverview,
} from '../types/institute';

// ============================================
// API Functions
// ============================================

const instituteApi = {
  // Schools
  getSchools: async (): Promise<School[]> => {
    const response = await apiClient.get('/institute/schools');
    return response.data;
  },

  getSchool: async (schoolId: string): Promise<School> => {
    const response = await apiClient.get(`/institute/schools/${schoolId}`);
    return response.data;
  },

  getSchoolStats: async (schoolId?: string): Promise<SchoolStats> => {
    const response = await apiClient.get('/institute/schools/stats', {
      params: { schoolId },
    });
    return response.data;
  },

  createSchool: async (data: Partial<School>): Promise<School> => {
    const response = await apiClient.post('/institute/schools', data);
    return response.data;
  },

  updateSchool: async (schoolId: string, data: Partial<School>): Promise<School> => {
    const response = await apiClient.patch(`/institute/schools/${schoolId}`, data);
    return response.data;
  },

  // Campuses (for multi-campus schools)
  getCampuses: async (schoolId: string): Promise<Campus[]> => {
    const response = await apiClient.get(`/institute/schools/${schoolId}/campuses`);
    return response.data;
  },

  // Financial Data
  getFinancialSummary: async (schoolId?: string): Promise<FinancialSummary> => {
    const response = await apiClient.get('/institute/finance/summary', {
      params: { schoolId },
    });
    return response.data;
  },

  // Enrollment Trends
  getEnrollmentTrends: async (period: '6m' | '1y' | '2y' = '1y'): Promise<EnrollmentTrend[]> => {
    const response = await apiClient.get('/institute/analytics/enrollment-trends', {
      params: { period },
    });
    return response.data;
  },

  // Users Management
  getUsers: async (filters?: { 
    role?: string; 
    schoolId?: string; 
    status?: string;
    search?: string;
  }): Promise<UserSummary[]> => {
    const response = await apiClient.get('/institute/users', { params: filters });
    return response.data;
  },

  inviteUser: async (data: {
    email: string;
    role: string;
    schoolId: string;
    firstName: string;
    lastName: string;
  }): Promise<UserSummary> => {
    const response = await apiClient.post('/institute/users/invite', data);
    return response.data;
  },

  updateUserStatus: async (userId: string, status: 'active' | 'inactive' | 'suspended'): Promise<void> => {
    await apiClient.patch(`/institute/users/${userId}/status`, { status });
  },

  // Approval Requests
  getApprovalRequests: async (status?: 'pending' | 'approved' | 'rejected'): Promise<ApprovalRequest[]> => {
    const response = await apiClient.get('/institute/approvals', { params: { status } });
    return response.data;
  },

  approveRequest: async (requestId: string, notes?: string): Promise<ApprovalRequest> => {
    const response = await apiClient.post(`/institute/approvals/${requestId}/approve`, { notes });
    return response.data;
  },

  rejectRequest: async (requestId: string, reason: string): Promise<ApprovalRequest> => {
    const response = await apiClient.post(`/institute/approvals/${requestId}/reject`, { reason });
    return response.data;
  },

  // Subscription
  getSubscription: async (): Promise<Subscription> => {
    const response = await apiClient.get('/institute/subscription');
    return response.data;
  },

  upgradeSubscription: async (plan: string): Promise<Subscription> => {
    const response = await apiClient.post('/institute/subscription/upgrade', { plan });
    return response.data;
  },

  // Feature Toggles
  getFeatureToggles: async (): Promise<FeatureToggle[]> => {
    const response = await apiClient.get('/institute/features');
    return response.data;
  },

  updateFeatureToggle: async (featureId: string, enabled: boolean, schoolIds?: string[]): Promise<FeatureToggle> => {
    const response = await apiClient.patch(`/institute/features/${featureId}`, { enabled, schoolIds });
    return response.data;
  },

  // Analytics
  getAnalyticsOverview: async (): Promise<AnalyticsOverview> => {
    const response = await apiClient.get('/institute/analytics/overview');
    return response.data;
  },
};

// ============================================
// React Query Hooks
// ============================================

export const useSchools = () => {
  return useQuery({
    queryKey: ['institute', 'schools'],
    queryFn: instituteApi.getSchools,
    staleTime: 5 * 60 * 1000,
  });
};

export const useSchool = (schoolId: string | null) => {
  return useQuery({
    queryKey: ['institute', 'schools', schoolId],
    queryFn: () => instituteApi.getSchool(schoolId!),
    enabled: !!schoolId,
    staleTime: 5 * 60 * 1000,
  });
};

export const useSchoolStats = (schoolId?: string) => {
  return useQuery({
    queryKey: ['institute', 'schools', 'stats', schoolId || 'all'],
    queryFn: () => instituteApi.getSchoolStats(schoolId),
    staleTime: 2 * 60 * 1000,
  });
};

export const useCampuses = (schoolId: string | null) => {
  return useQuery({
    queryKey: ['institute', 'schools', schoolId, 'campuses'],
    queryFn: () => instituteApi.getCampuses(schoolId!),
    enabled: !!schoolId,
    staleTime: 5 * 60 * 1000,
  });
};

export const useFinancialSummary = (schoolId?: string) => {
  return useQuery({
    queryKey: ['institute', 'finance', 'summary', schoolId || 'all'],
    queryFn: () => instituteApi.getFinancialSummary(schoolId),
    staleTime: 5 * 60 * 1000,
  });
};

export const useEnrollmentTrends = (period: '6m' | '1y' | '2y' = '1y') => {
  return useQuery({
    queryKey: ['institute', 'analytics', 'enrollment-trends', period],
    queryFn: () => instituteApi.getEnrollmentTrends(period),
    staleTime: 10 * 60 * 1000,
  });
};

export const useUsers = (filters?: { 
  role?: string; 
  schoolId?: string; 
  status?: string;
  search?: string;
}) => {
  return useQuery({
    queryKey: ['institute', 'users', filters],
    queryFn: () => instituteApi.getUsers(filters),
    staleTime: 2 * 60 * 1000,
  });
};

export const useApprovalRequests = (status?: 'pending' | 'approved' | 'rejected') => {
  return useQuery({
    queryKey: ['institute', 'approvals', status || 'all'],
    queryFn: () => instituteApi.getApprovalRequests(status),
    staleTime: 1 * 60 * 1000,
  });
};

export const useSubscription = () => {
  return useQuery({
    queryKey: ['institute', 'subscription'],
    queryFn: instituteApi.getSubscription,
    staleTime: 10 * 60 * 1000,
  });
};

export const useFeatureToggles = () => {
  return useQuery({
    queryKey: ['institute', 'features'],
    queryFn: instituteApi.getFeatureToggles,
    staleTime: 5 * 60 * 1000,
  });
};

export const useAnalyticsOverview = () => {
  return useQuery({
    queryKey: ['institute', 'analytics', 'overview'],
    queryFn: instituteApi.getAnalyticsOverview,
    staleTime: 10 * 60 * 1000,
  });
};

// ============================================
// Mutation Hooks
// ============================================

export const useCreateSchool = () => {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: instituteApi.createSchool,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['institute', 'schools'] });
    },
  });
};

export const useUpdateSchool = () => {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: ({ schoolId, data }: { schoolId: string; data: Partial<School> }) =>
      instituteApi.updateSchool(schoolId, data),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['institute', 'schools'] });
      queryClient.invalidateQueries({ queryKey: ['institute', 'schools', variables.schoolId] });
    },
  });
};

export const useInviteUser = () => {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: instituteApi.inviteUser,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['institute', 'users'] });
    },
  });
};

export const useUpdateUserStatus = () => {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: ({ userId, status }: { userId: string; status: 'active' | 'inactive' | 'suspended' }) =>
      instituteApi.updateUserStatus(userId, status),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['institute', 'users'] });
    },
  });
};

export const useApproveRequest = () => {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: ({ requestId, notes }: { requestId: string; notes?: string }) =>
      instituteApi.approveRequest(requestId, notes),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['institute', 'approvals'] });
    },
  });
};

export const useRejectRequest = () => {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: ({ requestId, reason }: { requestId: string; reason: string }) =>
      instituteApi.rejectRequest(requestId, reason),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['institute', 'approvals'] });
    },
  });
};

export const useUpgradeSubscription = () => {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: instituteApi.upgradeSubscription,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['institute', 'subscription'] });
    },
  });
};

export const useUpdateFeatureToggle = () => {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: ({ featureId, enabled, schoolIds }: { 
      featureId: string; 
      enabled: boolean; 
      schoolIds?: string[];
    }) => instituteApi.updateFeatureToggle(featureId, enabled, schoolIds),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['institute', 'features'] });
    },
  });
};

export default instituteApi;
