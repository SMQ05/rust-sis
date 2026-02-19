import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '../services/api';
import type {
  DailyStats,
  BehaviorIncident,
  FeePayment,
  SchoolEvent,
  StaffLeave,
  ResourceUtilization,
  UserDetail,
  ClassDetails,
  Announcement,
  ReportConfig,
  SchoolSettings,
  OperationsSummary,
} from '../types/admin';

// ============================================
// API Functions
// ============================================

const adminApi = {
  // Daily Operations
  getDailyStats: async (date?: string): Promise<DailyStats> => {
    const response = await apiClient.get('/admin/operations/daily-stats', {
      params: { date },
    });
    return response.data;
  },

  getOperationsSummary: async (): Promise<OperationsSummary> => {
    const response = await apiClient.get('/admin/operations/summary');
    return response.data;
  },

  // Attendance
  getAttendanceSummary: async (date?: string): Promise<{
    present: number;
    absent: number;
    late: number;
    excused: number;
    total: number;
    byClass: { classId: string; className: string; rate: number }[];
  }> => {
    const response = await apiClient.get('/admin/attendance/summary', {
      params: { date },
    });
    return response.data;
  },

  // Behavior Incidents
  getBehaviorIncidents: async (filters?: {
    dateFrom?: string;
    dateTo?: string;
    severity?: string;
    status?: string;
  }): Promise<BehaviorIncident[]> => {
    const response = await apiClient.get('/admin/behavior-incidents', { params: filters });
    return response.data;
  },

  createBehaviorIncident: async (data: Partial<BehaviorIncident>): Promise<BehaviorIncident> => {
    const response = await apiClient.post('/admin/behavior-incidents', data);
    return response.data;
  },

  // Fee Payments
  getPendingFees: async (): Promise<FeePayment[]> => {
    const response = await apiClient.get('/admin/fees/pending');
    return response.data;
  },

  getOverdueFees: async (): Promise<FeePayment[]> => {
    const response = await apiClient.get('/admin/fees/overdue');
    return response.data;
  },

  sendFeeReminder: async (paymentId: string): Promise<void> => {
    await apiClient.post(`/admin/fees/${paymentId}/send-reminder`);
  },

  // Events
  getUpcomingEvents: async (days: number = 7): Promise<SchoolEvent[]> => {
    const response = await apiClient.get('/admin/events/upcoming', {
      params: { days },
    });
    return response.data;
  },

  createEvent: async (data: Partial<SchoolEvent>): Promise<SchoolEvent> => {
    const response = await apiClient.post('/admin/events', data);
    return response.data;
  },

  updateEvent: async (eventId: string, data: Partial<SchoolEvent>): Promise<SchoolEvent> => {
    const response = await apiClient.patch(`/admin/events/${eventId}`, data);
    return response.data;
  },

  deleteEvent: async (eventId: string): Promise<void> => {
    await apiClient.delete(`/admin/events/${eventId}`);
  },

  // Staff Leave
  getStaffOnLeave: async (date?: string): Promise<StaffLeave[]> => {
    const response = await apiClient.get('/admin/staff/on-leave', {
      params: { date },
    });
    return response.data;
  },

  getLeaveRequests: async (status?: 'pending' | 'approved' | 'rejected'): Promise<StaffLeave[]> => {
    const response = await apiClient.get('/admin/staff/leave-requests', { params: { status } });
    return response.data;
  },

  approveLeave: async (leaveId: string): Promise<StaffLeave> => {
    const response = await apiClient.post(`/admin/staff/leave/${leaveId}/approve`);
    return response.data;
  },

  rejectLeave: async (leaveId: string, reason: string): Promise<StaffLeave> => {
    const response = await apiClient.post(`/admin/staff/leave/${leaveId}/reject`, { reason });
    return response.data;
  },

  // Resource Utilization
  getResourceUtilization: async (): Promise<ResourceUtilization[]> => {
    const response = await apiClient.get('/admin/resources/utilization');
    return response.data;
  },

  // User Management
  getUsers: async (filters?: {
    role?: string;
    status?: string;
    search?: string;
  }): Promise<UserDetail[]> => {
    const response = await apiClient.get('/admin/users', { params: filters });
    return response.data;
  },

  createUser: async (data: Partial<UserDetail>): Promise<UserDetail> => {
    const response = await apiClient.post('/admin/users', data);
    return response.data;
  },

  updateUser: async (userId: string, data: Partial<UserDetail>): Promise<UserDetail> => {
    const response = await apiClient.patch(`/admin/users/${userId}`, data);
    return response.data;
  },

  deleteUser: async (userId: string): Promise<void> => {
    await apiClient.delete(`/admin/users/${userId}`);
  },

  // Class Management
  getClasses: async (): Promise<ClassDetails[]> => {
    const response = await apiClient.get('/admin/classes');
    return response.data;
  },

  getClass: async (classId: string): Promise<ClassDetails> => {
    const response = await apiClient.get(`/admin/classes/${classId}`);
    return response.data;
  },

  createClass: async (data: Partial<ClassDetails>): Promise<ClassDetails> => {
    const response = await apiClient.post('/admin/classes', data);
    return response.data;
  },

  updateClass: async (classId: string, data: Partial<ClassDetails>): Promise<ClassDetails> => {
    const response = await apiClient.patch(`/admin/classes/${classId}`, data);
    return response.data;
  },

  assignTeacher: async (classId: string, subjectId: string, teacherId: string): Promise<void> => {
    await apiClient.post(`/admin/classes/${classId}/subjects/${subjectId}/assign`, { teacherId });
  },

  // Schedule Management
  getClassSchedule: async (classId: string): Promise<ClassDetails['schedule']> => {
    const response = await apiClient.get(`/admin/classes/${classId}/schedule`);
    return response.data;
  },

  updateClassSchedule: async (classId: string, schedule: ClassDetails['schedule']): Promise<void> => {
    await apiClient.put(`/admin/classes/${classId}/schedule`, { schedule });
  },

  // Announcements
  getAnnouncements: async (): Promise<Announcement[]> => {
    const response = await apiClient.get('/admin/announcements');
    return response.data;
  },

  createAnnouncement: async (data: Partial<Announcement>): Promise<Announcement> => {
    const response = await apiClient.post('/admin/announcements', data);
    return response.data;
  },

  updateAnnouncement: async (announcementId: string, data: Partial<Announcement>): Promise<Announcement> => {
    const response = await apiClient.patch(`/admin/announcements/${announcementId}`, data);
    return response.data;
  },

  deleteAnnouncement: async (announcementId: string): Promise<void> => {
    await apiClient.delete(`/admin/announcements/${announcementId}`);
  },

  // Reports
  getReports: async (): Promise<ReportConfig[]> => {
    const response = await apiClient.get('/admin/reports');
    return response.data;
  },

  generateReport: async (configId: string): Promise<{ downloadUrl: string }> => {
    const response = await apiClient.post(`/admin/reports/${configId}/generate`);
    return response.data;
  },

  createReportConfig: async (data: Partial<ReportConfig>): Promise<ReportConfig> => {
    const response = await apiClient.post('/admin/reports', data);
    return response.data;
  },

  // Settings
  getSchoolSettings: async (): Promise<SchoolSettings> => {
    const response = await apiClient.get('/admin/settings');
    return response.data;
  },

  updateSchoolSettings: async (data: Partial<SchoolSettings>): Promise<SchoolSettings> => {
    const response = await apiClient.patch('/admin/settings', data);
    return response.data;
  },
};

// ============================================
// React Query Hooks
// ============================================

export const useDailyStats = (date?: string) => {
  return useQuery({
    queryKey: ['admin', 'daily-stats', date || 'today'],
    queryFn: () => adminApi.getDailyStats(date),
    staleTime: 1 * 60 * 1000,
  });
};

export const useOperationsData = () => {
  return useQuery({
    queryKey: ['admin', 'operations-summary'],
    queryFn: adminApi.getOperationsSummary,
    staleTime: 1 * 60 * 1000,
  });
};

export const useAttendanceSummary = (date?: string) => {
  return useQuery({
    queryKey: ['admin', 'attendance-summary', date || 'today'],
    queryFn: () => adminApi.getAttendanceSummary(date),
    staleTime: 2 * 60 * 1000,
  });
};

export const useBehaviorIncidents = (filters?: {
  dateFrom?: string;
  dateTo?: string;
  severity?: string;
  status?: string;
}) => {
  return useQuery({
    queryKey: ['admin', 'behavior-incidents', filters],
    queryFn: () => adminApi.getBehaviorIncidents(filters),
    staleTime: 2 * 60 * 1000,
  });
};

export const usePendingFees = () => {
  return useQuery({
    queryKey: ['admin', 'fees', 'pending'],
    queryFn: adminApi.getPendingFees,
    staleTime: 5 * 60 * 1000,
  });
};

export const useOverdueFees = () => {
  return useQuery({
    queryKey: ['admin', 'fees', 'overdue'],
    queryFn: adminApi.getOverdueFees,
    staleTime: 5 * 60 * 1000,
  });
};

export const useUpcomingEvents = (days: number = 7) => {
  return useQuery({
    queryKey: ['admin', 'events', 'upcoming', days],
    queryFn: () => adminApi.getUpcomingEvents(days),
    staleTime: 5 * 60 * 1000,
  });
};

export const useStaffOnLeave = (date?: string) => {
  return useQuery({
    queryKey: ['admin', 'staff', 'on-leave', date || 'today'],
    queryFn: () => adminApi.getStaffOnLeave(date),
    staleTime: 5 * 60 * 1000,
  });
};

export const useResourceUtilization = () => {
  return useQuery({
    queryKey: ['admin', 'resources', 'utilization'],
    queryFn: adminApi.getResourceUtilization,
    staleTime: 5 * 60 * 1000,
  });
};

export const useAdminUsers = (filters?: {
  role?: string;
  status?: string;
  search?: string;
}) => {
  return useQuery({
    queryKey: ['admin', 'users', filters],
    queryFn: () => adminApi.getUsers(filters),
    staleTime: 2 * 60 * 1000,
  });
};

export const useClasses = () => {
  return useQuery({
    queryKey: ['admin', 'classes'],
    queryFn: adminApi.getClasses,
    staleTime: 5 * 60 * 1000,
  });
};

export const useClass = (classId: string | null) => {
  return useQuery({
    queryKey: ['admin', 'classes', classId],
    queryFn: () => adminApi.getClass(classId!),
    enabled: !!classId,
    staleTime: 5 * 60 * 1000,
  });
};

export const useClassSchedule = (classId: string | null) => {
  return useQuery({
    queryKey: ['admin', 'classes', classId, 'schedule'],
    queryFn: () => adminApi.getClassSchedule(classId!),
    enabled: !!classId,
    staleTime: 5 * 60 * 1000,
  });
};

export const useAnnouncements = () => {
  return useQuery({
    queryKey: ['admin', 'announcements'],
    queryFn: adminApi.getAnnouncements,
    staleTime: 2 * 60 * 1000,
  });
};

export const useReports = () => {
  return useQuery({
    queryKey: ['admin', 'reports'],
    queryFn: adminApi.getReports,
    staleTime: 5 * 60 * 1000,
  });
};

export const useSchoolSettings = () => {
  return useQuery({
    queryKey: ['admin', 'settings'],
    queryFn: adminApi.getSchoolSettings,
    staleTime: 10 * 60 * 1000,
  });
};

// ============================================
// Mutation Hooks
// ============================================

export const useCreateBehaviorIncident = () => {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: adminApi.createBehaviorIncident,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'behavior-incidents'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'operations-summary'] });
    },
  });
};

export const useSendFeeReminder = () => {
  return useMutation({
    mutationFn: adminApi.sendFeeReminder,
  });
};

export const useCreateEvent = () => {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: adminApi.createEvent,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'events'] });
    },
  });
};

export const useUpdateEvent = () => {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: ({ eventId, data }: { eventId: string; data: Partial<SchoolEvent> }) =>
      adminApi.updateEvent(eventId, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'events'] });
    },
  });
};

export const useDeleteEvent = () => {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: adminApi.deleteEvent,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'events'] });
    },
  });
};

export const useApproveLeave = () => {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: adminApi.approveLeave,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'staff'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'operations-summary'] });
    },
  });
};

export const useRejectLeave = () => {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: ({ leaveId, reason }: { leaveId: string; reason: string }) =>
      adminApi.rejectLeave(leaveId, reason),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'staff'] });
    },
  });
};

export const useCreateUser = () => {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: adminApi.createUser,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'users'] });
    },
  });
};

export const useUpdateUser = () => {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: ({ userId, data }: { userId: string; data: Partial<UserDetail> }) =>
      adminApi.updateUser(userId, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'users'] });
    },
  });
};

export const useDeleteUser = () => {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: adminApi.deleteUser,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'users'] });
    },
  });
};

export const useCreateClass = () => {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: adminApi.createClass,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'classes'] });
    },
  });
};

export const useUpdateClass = () => {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: ({ classId, data }: { classId: string; data: Partial<ClassDetails> }) =>
      adminApi.updateClass(classId, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'classes'] });
    },
  });
};

export const useAssignTeacher = () => {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: ({ classId, subjectId, teacherId }: { classId: string; subjectId: string; teacherId: string }) =>
      adminApi.assignTeacher(classId, subjectId, teacherId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'classes'] });
    },
  });
};

export const useUpdateClassSchedule = () => {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: ({ classId, schedule }: { classId: string; schedule: ClassDetails['schedule'] }) =>
      adminApi.updateClassSchedule(classId, schedule),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'classes', variables.classId, 'schedule'] });
    },
  });
};

export const useCreateAnnouncement = () => {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: adminApi.createAnnouncement,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'announcements'] });
    },
  });
};

export const useUpdateAnnouncement = () => {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: ({ announcementId, data }: { announcementId: string; data: Partial<Announcement> }) =>
      adminApi.updateAnnouncement(announcementId, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'announcements'] });
    },
  });
};

export const useDeleteAnnouncement = () => {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: adminApi.deleteAnnouncement,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'announcements'] });
    },
  });
};

export const useGenerateReport = () => {
  return useMutation({
    mutationFn: adminApi.generateReport,
  });
};

export const useCreateReportConfig = () => {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: adminApi.createReportConfig,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'reports'] });
    },
  });
};

export const useUpdateSchoolSettings = () => {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: adminApi.updateSchoolSettings,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'settings'] });
    },
  });
};

export default adminApi;
