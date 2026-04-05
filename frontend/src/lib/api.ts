/**
 * API Utilities
 * =============
 * API client functions for the InfixEdu frontend
 */

import { ApiResponse, PaginatedResponse } from '@/types/infix';
import { api, saasApi, endpoints } from './api/client';
import type {
  // Common
  DateRange,
  ApiListResponse,
  PaginatedRequest,
  // Audit & Logging
  AuditLog,
  AuditSummary,
  // System Health
  SystemHealth,
  SystemMetrics,
  // Approvals
  ApprovalRequest,
  ApprovalDecision,
  ApprovalRequestCreate,
  // Emergency
  EmergencyStatus,
  EmergencyAction,
  // Policy
  Policy,
  PolicyCreate,
  // Export
  ExportFormat,
  ExportRequest,
  ExportResult,
  // Analytics
  EnrollmentAnalytics,
  AttendanceAnalytics,
  AssignmentAnalytics,
  AcademicAnalytics,
  FinancialAnalytics,
  StaffAnalytics,
  StudentAnalytics,
  PerformanceAnalytics,
  AdminDashboardAnalytics,
  OwnerDashboard,
  // Syllabus
  AcademicYear,
  AcademicYearCreate,
  Grade,
  GradeCreate,
  Subject,
  SubjectCreate,
  AssignTeacherRequest,
  Chapter,
  ChapterCreate,
  Topic,
  TopicCreate,
  TopicReorderRequest,
  TopicProgress,
  SyllabusProgress,
  ClassSyllabusProgress,
  // Teaching Logs
  TeachingLog,
  TeachingLogCreate,
  WeeklyReport,
  // Syllabus Monitoring
  MonitoringOverview,
  TeacherSyllabusProgress,
  SyllabusDelay,
  ExamAlignment,
  // Leave Requests
  LeaveRequest,
  LeaveRequestCreate,
  LeaveType,
  // Documents
  StudentDocument,
  DocumentType,
  DocumentUploadRequest,
  // Behavior
  BehaviorReport,
  BehaviorSummary,
  BehaviorReward,
  BehaviorCategory,
  // Messages
  MessageThread,
  Message,
  MessageReplyRequest,
  TeacherContact,
  // Notifications
  Announcement,
  NotificationSummary,
  AnnouncementCategory,
  BroadcastRequest,
  // Fees
  FeeOverview,
  FeeHistory,
  FeeReceipt,
  FeeStats,
  // Staff
  StaffTimeline,
  BulkImportResult,
  BulkImportValidation,
  BulkSuspendRequest,
  // Roles
  RoleAssignment,
  RoleRequest,
  RoleRequestCreate,
  BulkRoleAssign,
  AuthorityLevel,
  // Rate Limits
  RateLimitConfig,
  RateLimitStatus,
  // Reports
  StaffReport,
  // Campus
  CampusDetail,
  // Departments
  DepartmentMergeRequest,
  DepartmentHeadAssignment,
  // Super Admin
  Tenant,
  TenantCreate,
  Subscription,
  SystemEvent,
  ImpersonationSession,
  // Staff Types
  StaffMember,
  StaffCreate,
  StaffInvitation,
  // Dashboard Stats
  DashboardStats,
  ActivityItem,
  // Notifications
  NotificationSendRequest,
} from './api/types';

// Re-export types for convenience
export * from './api/types';

// ============================================
// Feature Flags Runtime API (for all authenticated users)
// ============================================

export const featureFlagsApi = {
  /** Check specific feature flags for the current tenant */
  check: (flags: string[]) =>
    api.post<{ feature_key: string; enabled: boolean }[]>(endpoints.featureFlagsRuntime.check, { flags }),
  /** Get all feature flags status for the current tenant */
  getStatus: () =>
    api.get<{ feature_key: string; enabled: boolean }[]>(endpoints.featureFlagsRuntime.status),
};

// ============================================
// SaaS Owner (Super Admin) API
// ============================================

export const saasOwnerApi = {
  // Dashboard
  getDashboardStats: () => saasApi.get<Record<string, unknown>>(endpoints.saas.dashboardStats),
  getRevenueChart: () => saasApi.get<Record<string, unknown>[]>(endpoints.saas.revenueChart),
  getRecentSchools: () => saasApi.get<Record<string, unknown>[]>(endpoints.saas.recentSchools),
  getGrowthChart: () => saasApi.get<Record<string, unknown>[]>(endpoints.saas.growthChart),
  getChurnMetrics: () => saasApi.get<Record<string, unknown>>(endpoints.saas.churnMetrics),

  // Audit Logs
  getAuditLogs: (params?: PaginatedRequest) =>
    saasApi.get<ApiListResponse<AuditLog>>(endpoints.saas.auditLogs, params as Record<string, string>),
  getAuditLog: (id: string) => saasApi.get<AuditLog>(endpoints.saas.auditLogDetail(id)),
  getAuditSummary: () => saasApi.get<AuditSummary>(endpoints.saas.auditSummary),

  // System Health
  getSystemHealth: () => saasApi.get<SystemHealth>(endpoints.saas.systemHealth),
  getSystemMetrics: () => saasApi.get<SystemMetrics>(endpoints.saas.systemMetrics),
  getSystemServices: () => saasApi.get<Record<string, unknown>[]>(endpoints.saas.systemServices),
  getSystemIncidents: () => saasApi.get<Record<string, unknown>[]>(endpoints.saas.systemIncidents),

  // Analytics
  getEnrollmentAnalytics: (params?: DateRange) =>
    saasApi.get<EnrollmentAnalytics>(endpoints.saas.analytics.enrollment, params as Record<string, string>),
  getAttendanceAnalytics: (params?: DateRange) =>
    saasApi.get<AttendanceAnalytics>(endpoints.saas.analytics.attendance, params as Record<string, string>),
  getAssignmentAnalytics: (params?: DateRange) =>
    saasApi.get<AssignmentAnalytics>(endpoints.saas.analytics.assignments, params as Record<string, string>),
  getAcademicAnalytics: (params?: DateRange) =>
    saasApi.get<AcademicAnalytics>(endpoints.saas.analytics.academic, params as Record<string, string>),

  // Tenants (Schools)
  getTenants: (params?: PaginatedRequest) =>
    saasApi.get<ApiListResponse<Tenant>>(endpoints.saas.tenants, params as Record<string, string>),
  getTenant: (id: string) => saasApi.get<Tenant>(endpoints.saas.tenantDetail(id)),
  createTenant: (data: TenantCreate) => saasApi.post<Tenant>(endpoints.saas.tenants, data),
  updateTenant: (id: string, data: Partial<TenantCreate>) =>
    saasApi.put<Tenant>(endpoints.saas.tenantDetail(id), data),
  suspendTenant: (id: string, reason: string) =>
    saasApi.post<Tenant>(endpoints.saas.tenantSuspend(id), { reason }),
  activateTenant: (id: string) =>
    saasApi.post<Tenant>(endpoints.saas.tenantActivate(id), {}),
  deleteTenant: (id: string) => saasApi.delete<void>(endpoints.saas.tenantDetail(id)),
  resetTenantPassword: (id: string) =>
    saasApi.post<{ message: string }>(endpoints.saas.tenantResetPassword(id), {}),
  getTenantSubscription: (id: string) =>
    saasApi.get<{ plan_id: string; plan_name: string; status: string; current_period_end: string }>(endpoints.saas.tenantSubscription(id)),
  updateTenantSubscription: (id: string, planId: string) =>
    saasApi.put<{ message: string }>(endpoints.saas.tenantSubscription(id), { plan_id: planId }),

  // Plans (Subscriptions)
  getPlans: (params?: PaginatedRequest) =>
    saasApi.get<ApiListResponse<unknown>>(endpoints.saas.plans, params as Record<string, string>),
  getPlan: (id: string) => saasApi.get<unknown>(endpoints.saas.planDetail(id)),
  createPlan: (data: unknown) => saasApi.post<unknown>(endpoints.saas.plans, data),
  updatePlan: (id: string, data: unknown) => saasApi.put<unknown>(endpoints.saas.planDetail(id), data),
  deletePlan: (id: string) => saasApi.delete<void>(endpoints.saas.planDetail(id)),

  // Users
  getUsers: (params?: PaginatedRequest & { search?: string }) =>
    saasApi.get<ApiListResponse<unknown>>(endpoints.saas.users, params as Record<string, string>),
  getImpersonationLog: (params?: PaginatedRequest) =>
    saasApi.get<ApiListResponse<ImpersonationSession>>(endpoints.saas.impersonationLog, params as Record<string, string>),
  impersonateUser: (userId: string, reason: string, duration?: number) =>
    saasApi.post<{ sessionToken: string; expiresAt: string }>(endpoints.saas.impersonate, { userId, reason, duration }),

  // System Events (using audit logs as event source)
  getSystemEvents: (params?: { limit?: number }) =>
    saasApi.get<ApiListResponse<AuditLog>>(endpoints.saas.systemEvents, params as Record<string, string>),

  // Settings
  getSettings: () => saasApi.get<Record<string, unknown>>(endpoints.saas.settings),
  getSettingsList: (params?: { category?: string }) =>
    saasApi.get<Record<string, unknown>[]>(endpoints.saas.settingsList, params as Record<string, string>),
  getSettingsByCategory: (category: string) =>
    saasApi.get<Record<string, unknown>[]>(endpoints.saas.settingsByCategory(category)),
  updateSetting: (category: string, key: string, value: unknown) =>
    saasApi.put<Record<string, unknown>>(endpoints.saas.settingDetail(category, key), { value }),
  bulkUpdateSettings: (settings: Record<string, unknown>[]) =>
    saasApi.put<Record<string, unknown>>(endpoints.saas.settingsBulkUpdate, { settings }),

  // Feature Flags
  getFeatureFlags: (params?: { category?: string; enabled_for?: string }) =>
    saasApi.get<Record<string, unknown>[]>(endpoints.saas.featureFlags, params as Record<string, string>),
  getFeatureFlag: (id: string) =>
    saasApi.get<Record<string, unknown>>(endpoints.saas.featureFlagDetail(id)),
  createFeatureFlag: (data: { feature_key: string; feature_name: string; description?: string; enabled_for?: string; rollout_percentage?: number; category?: string }) =>
    saasApi.post<Record<string, unknown>>(endpoints.saas.featureFlags, data),
  updateFeatureFlag: (id: string, data: { feature_name?: string; description?: string; enabled_for?: string; rollout_percentage?: number; category?: string }) =>
    saasApi.put<Record<string, unknown>>(endpoints.saas.featureFlagDetail(id), data),
  deleteFeatureFlag: (id: string) =>
    saasApi.delete<void>(endpoints.saas.featureFlagDetail(id)),
  toggleFeatureFlag: (id: string, enabled_for: string) =>
    saasApi.post<Record<string, unknown>>(endpoints.saas.featureFlagToggle(id), { enabled_for }),

  // Per-School Feature Flags
  getSchoolFeatureFlags: (schoolId: string) =>
    saasApi.get<Record<string, unknown>[]>(endpoints.saas.schoolFeatureFlags(schoolId)),
  setSchoolFeatureFlag: (schoolId: string, flagId: string, data: { is_enabled: boolean; source?: string; notes?: string; valid_until?: string }) =>
    saasApi.put<Record<string, unknown>>(endpoints.saas.schoolFeatureFlagDetail(schoolId, flagId), data),
  removeSchoolFeatureFlag: (schoolId: string, flagId: string) =>
    saasApi.delete<void>(endpoints.saas.schoolFeatureFlagDetail(schoolId, flagId)),
  syncSubscriptionFlags: (schoolId: string) =>
    saasApi.post<Record<string, unknown>>(endpoints.saas.syncSubscriptionFlags, { school_id: schoolId }),
  
  // Plan Feature Flags
  getPlanFeatureFlags: (planId: string) =>
    saasApi.get<Record<string, unknown>[]>(endpoints.saas.planFeatureFlags(planId)),
  setPlanFeatureFlag: (planId: string, flagId: string, data: { is_enabled: boolean }) =>
    saasApi.put<Record<string, unknown>>(endpoints.saas.planFeatureFlagDetail(planId, flagId), data),

  // Communication Integrations
  getIntegrations: (params?: { school_id?: string }) =>
    saasApi.get<{ integrations: unknown[] }>(endpoints.saas.integrations, params as Record<string, string>),
  getIntegration: (id: string) =>
    saasApi.get<Record<string, unknown>>(endpoints.saas.integrationDetail(id)),
  deleteIntegration: (id: string) =>
    saasApi.delete<void>(endpoints.saas.integrationDetail(id)),
  getSchoolsForIntegration: () =>
    saasApi.get<{ schools: { id: string; name: string; subdomain: string; email: string }[] }>(endpoints.saas.integrationSchools),
  configureWhatsApp: (schoolId: string, data: {
    provider: string;
    api_key?: string;
    phone_number_id?: string;
    business_account_id?: string;
    twilio_account_sid?: string;
    twilio_auth_token?: string;
    twilio_phone_number?: string;
    session_id?: string;
    is_active: boolean;
  }) => saasApi.post<Record<string, unknown>>(endpoints.saas.schoolWhatsApp(schoolId), data),
  configureSms: (schoolId: string, data: {
    provider: string;
    api_key?: string;
    api_secret?: string;
    sender_id?: string;
    host24_api_key?: string;
    host24_sender_id?: string;
    is_active: boolean;
  }) => saasApi.post<Record<string, unknown>>(endpoints.saas.schoolSms(schoolId), data),
  configureAI: (schoolId: string, data: {
    provider: string;
    is_active: boolean;
    deepseek_api_key?: string;
    deepseek_model?: string;
    openai_api_key?: string;
    openai_model?: string;
    max_tokens?: number;
    temperature?: number;
  }) => saasApi.post<Record<string, unknown>>(endpoints.saas.schoolAi(schoolId), data),
};

// ============================================
// Institute Owner API
// ============================================

export const instituteOwnerApi = {
  // Dashboard
  getDashboard: () => api.get<OwnerDashboard>(endpoints.instituteOwner.dashboard),
  getDashboardStats: () => api.get<DashboardStats>(endpoints.instituteOwner.dashboard),
  
  // Approvals
  getApprovals: (params?: { status?: string } & PaginatedRequest) => 
    api.get<ApiListResponse<ApprovalRequest>>(endpoints.instituteOwner.approvals, params as Record<string, string>),
  getApproval: (id: string) => api.get<ApprovalRequest>(endpoints.instituteOwner.approvalDetail(id)),
  approveRequest: (id: string, decision: ApprovalDecision) => 
    api.post<ApprovalRequest>(endpoints.instituteOwner.approveRequest(id), decision),
  rejectRequest: (id: string, decision: ApprovalDecision) => 
    api.post<ApprovalRequest>(endpoints.instituteOwner.rejectRequest(id), decision),
  
  // Analytics
  getFinancialAnalytics: (params?: DateRange) => 
    api.get<FinancialAnalytics>(endpoints.instituteOwner.analytics.financial, params as Record<string, string>),
  getAcademicAnalytics: (params?: DateRange) => 
    api.get<AcademicAnalytics>(endpoints.instituteOwner.analytics.academic, params as Record<string, string>),
  getStaffAnalytics: (params?: DateRange) => 
    api.get<StaffAnalytics>(endpoints.instituteOwner.analytics.staff, params as Record<string, string>),
  getStudentAnalytics: (params?: DateRange) => 
    api.get<StudentAnalytics>(endpoints.instituteOwner.analytics.students, params as Record<string, string>),
  
  // Emergency Controls
  getEmergencyStatus: () => api.get<EmergencyStatus>(endpoints.instituteOwner.emergency.status),
  freezeFinancial: (reason: string) => 
    api.post<EmergencyStatus>(endpoints.instituteOwner.emergency.freezeFinancial, { reason }),
  unfreezeFinancial: (reason: string) => 
    api.post<EmergencyStatus>(endpoints.instituteOwner.emergency.unfreezeFinancial, { reason }),
  disableRoleChanges: (reason: string) => 
    api.post<EmergencyStatus>(endpoints.instituteOwner.emergency.disableRoleChanges, { reason }),
  enableRoleChanges: (reason: string) => 
    api.post<EmergencyStatus>(endpoints.instituteOwner.emergency.enableRoleChanges, { reason }),
  lockExamModifications: (reason: string) => 
    api.post<EmergencyStatus>(endpoints.instituteOwner.emergency.lockExamModifications, { reason }),
  unlockExamModifications: (reason: string) => 
    api.post<EmergencyStatus>(endpoints.instituteOwner.emergency.unlockExamModifications, { reason }),
  disableNotifications: (reason: string) => 
    api.post<EmergencyStatus>(endpoints.instituteOwner.emergency.disableNotifications, { reason }),
  enableNotifications: (reason: string) => 
    api.post<EmergencyStatus>(endpoints.instituteOwner.emergency.enableNotifications, { reason }),
  
  // Policies
  getPolicies: () => api.get<Policy[]>(endpoints.instituteOwner.policies),
  getPolicy: (id: string) => api.get<Policy>(endpoints.instituteOwner.policyDetail(id)),
  createPolicy: (data: PolicyCreate) => api.post<Policy>(endpoints.instituteOwner.policies, data),
  updatePolicy: (id: string, data: Partial<PolicyCreate>) => api.put<Policy>(endpoints.instituteOwner.policyDetail(id), data),
  deletePolicy: (id: string) => api.delete<void>(endpoints.instituteOwner.policyDetail(id)),
  
  // Exports
  getExportFormats: () => api.get<ExportFormat[]>(endpoints.instituteOwner.exports.formats),
  exportStudents: (request: ExportRequest) => 
    api.post<ExportResult>(endpoints.instituteOwner.exports.students, request),
  exportFinancial: (request: ExportRequest) => 
    api.post<ExportResult>(endpoints.instituteOwner.exports.financial, request),
  exportExams: (request: ExportRequest) => 
    api.post<ExportResult>(endpoints.instituteOwner.exports.exams, request),
  exportStaff: (request: ExportRequest) => 
    api.post<ExportResult>(endpoints.instituteOwner.exports.staff, request),
  exportAudit: (request: ExportRequest) => 
    api.post<ExportResult>(endpoints.instituteOwner.exports.audit, request),
  
  // Staff Management
  getStaff: (params?: PaginatedRequest) => 
    api.get<ApiListResponse<StaffMember>>(endpoints.instituteOwner.staff.list, params as Record<string, string>),
  getStaffDetail: (id: string) => api.get<StaffMember>(endpoints.instituteOwner.staff.detail(id)),
  createStaff: (data: StaffCreate) => api.post<StaffMember>(endpoints.instituteOwner.staff.list, data),
  deleteStaff: (id: string, reason: string) => 
    api.delete<void>(endpoints.instituteOwner.staff.delete(id)),
  reinstateStaff: (id: string, reason: string) => 
    api.post<StaffMember>(endpoints.instituteOwner.staff.reinstate(id), { reason }),
  overrideStaff: (id: string, data: { action: string; reason: string; metadata?: Record<string, unknown> }) => 
    api.post<StaffMember>(endpoints.instituteOwner.staff.override(id), data),
  
  // Student Management
  getStudents: (params?: PaginatedRequest) => 
    api.get<ApiListResponse<unknown>>(endpoints.instituteOwner.students.list, params as Record<string, string>),
  updateStudentStatus: (id: string, status: string, reason: string) => 
    api.put<unknown>(endpoints.instituteOwner.students.status(id), { status, reason }),
  reinstateStudent: (id: string, reason: string) => 
    api.post<unknown>(endpoints.instituteOwner.students.reinstate(id), { reason }),
  overrideDisciplinary: (id: string, data: { action: string; reason: string }) => 
    api.post<unknown>(endpoints.instituteOwner.students.overrideDisciplinary(id), data),
  
  // Finance Approvals
  approveRefund: (id: string, decision: ApprovalDecision) => 
    api.post<unknown>(endpoints.instituteOwner.finance.approveRefund(id), decision),
  approveDisbursement: (data: { amount: number; recipient: string; reason: string }) => 
    api.post<unknown>(endpoints.instituteOwner.finance.approveDisbursement, data),
  approveFeeStructure: (data: { structureId: string; decision: ApprovalDecision }) => 
    api.post<unknown>(endpoints.instituteOwner.finance.approveFeeStructure, data),
  approveScholarship: (data: { studentId: string; amount: number; reason: string }) => 
    api.post<unknown>(endpoints.instituteOwner.finance.approveScholarship, data),
  
  // Exam Approvals
  approveExamStructure: (id: string, decision: ApprovalDecision) => 
    api.post<unknown>(endpoints.instituteOwner.exams.approveStructure(id), decision),
  resolveGradeDispute: (id: string, resolution: { decision: 'upheld' | 'modified'; newGrade?: string; reason: string }) => 
    api.post<unknown>(endpoints.instituteOwner.exams.resolveGradeDispute(id), resolution),
  approveCurriculum: (data: { changeId: string; decision: ApprovalDecision }) => 
    api.post<unknown>(endpoints.instituteOwner.exams.approveCurriculum, data),
  approveSchedule: (id: string, decision: ApprovalDecision) => 
    api.post<unknown>(endpoints.instituteOwner.exams.approveSchedule(id), decision),
  
  // Role Management
  createCustomRole: (data: { name: string; description?: string | null; permissions: string[] }) =>
    api.post<unknown>(endpoints.instituteOwner.roles.createCustom, data),
  overrideRoleAssignment: (data: { userId: string; roleId: string; reason: string }) =>
    api.post<unknown>(endpoints.instituteOwner.roles.overrideAssignment, data),
  suspendRole: (data: { roleId: string; reason: string; duration?: number }) =>
    api.post<unknown>(endpoints.instituteOwner.roles.suspend, data),
  getAuthorityLevel: (id: string) => api.get<AuthorityLevel>(endpoints.instituteOwner.roles.authorityLevel(id)),
  setAuthorityLevel: (id: string, level: number, canOverride: string[]) =>
    api.put<AuthorityLevel>(endpoints.instituteOwner.roles.authorityLevel(id), { level, canOverride }),
  
  // Audit
  getAuditLogs: (params?: PaginatedRequest & DateRange) => 
    api.get<ApiListResponse<AuditLog>>(endpoints.instituteOwner.audit.logs, params as Record<string, string>),
  exportAudit: (request: ExportRequest) => 
    api.post<ExportResult>(endpoints.instituteOwner.audit.export, request),
  
  // Notifications
  broadcastNotification: (data: BroadcastRequest) => 
    api.post<Announcement>(endpoints.instituteOwner.notifications.broadcast, data),
  
  // Department Management
  mergeDepartments: (data: DepartmentMergeRequest) => 
    api.post<unknown>(endpoints.instituteOwner.departments.merge, data),
  assignDepartmentHead: (id: string, data: DepartmentHeadAssignment) => 
    api.post<unknown>(endpoints.instituteOwner.departments.head(id), data),
};

// ============================================
// Multi-Campus Head API
// ============================================

export const multiCampusApi = {
  // Dashboard & Overview
  getDashboard: () => api.get<unknown>(endpoints.multiCampus.dashboard),
  getCampuses: () => api.get<CampusDetail[]>(endpoints.multiCampus.campuses),
  getCampus: (id: string) => api.get<CampusDetail>(`/multi-campus/campuses/${id}`),
  getPerformance: () => api.get<PerformanceAnalytics>(endpoints.multiCampus.performance),
  getFinances: () => api.get<unknown>(endpoints.multiCampus.finances),
  
  // Analytics
  getPerformanceAnalytics: (params?: DateRange) => 
    api.get<PerformanceAnalytics>(endpoints.multiCampus.analytics.performance, params as Record<string, string>),
  getFinancialAnalytics: (params?: DateRange) => 
    api.get<FinancialAnalytics>(endpoints.multiCampus.analytics.financial, params as Record<string, string>),
  
  // Staff & Students
  getStaffOverview: (params?: PaginatedRequest) => 
    api.get<ApiListResponse<unknown>>(endpoints.multiCampus.staffOverview, params as Record<string, string>),
  getStudentInsights: (params?: PaginatedRequest) => 
    api.get<ApiListResponse<unknown>>(endpoints.multiCampus.studentInsights, params as Record<string, string>),
  
  // Audit & Notifications
  getAuditLogs: (params?: PaginatedRequest & DateRange) => 
    api.get<ApiListResponse<AuditLog>>(endpoints.multiCampus.auditLogs, params as Record<string, string>),
  getNotifications: () => api.get<Announcement[]>(endpoints.multiCampus.notifications),
  
  // Emergency Controls
  freezeFinancial: (data: EmergencyAction) => 
    api.post<unknown>(endpoints.multiCampus.emergency.freezeFinancial, data),
  suspendLeadership: (data: EmergencyAction) => 
    api.post<unknown>(endpoints.multiCampus.emergency.suspendLeadership, data),
  disableRoleChanges: (data: EmergencyAction) => 
    api.post<unknown>(endpoints.multiCampus.emergency.disableRoleChanges, data),
  
  // Policies
  getPolicies: () => api.get<Policy[]>(endpoints.multiCampus.policies),
  createPolicy: (data: PolicyCreate) => api.post<Policy>(endpoints.multiCampus.policies, data),
};

// ============================================
// Admin API (Extended)
// ============================================

export const adminApi = {
  // Dashboard
  getDashboard: () => api.get<DashboardStats>(endpoints.admin.dashboard),
  getDashboardStats: () => api.get<DashboardStats>(endpoints.admin.dashboard),
  getAnalytics: () => api.get<AdminDashboardAnalytics>(endpoints.admin.analytics.dashboard),
  getStaffActivity: (params?: DateRange) => 
    api.get<unknown>(endpoints.admin.analytics.staffActivity, params as Record<string, string>),
  getSyllabusAnalytics: () => api.get<unknown>(endpoints.admin.analytics.syllabus),
  
  // Students
  getStudentAttendance: (params?: { gradeId?: string; date?: string }) => 
    api.get<unknown>(endpoints.admin.students.attendance, params as Record<string, string>),
  getStudentAssignments: (params?: PaginatedRequest) => 
    api.get<ApiListResponse<unknown>>(endpoints.admin.students.assignments, params as Record<string, string>),
  getSyllabusProgress: () => api.get<unknown>(endpoints.admin.students.syllabusProgress),
  getLeaveRequests: (params?: { status?: string } & PaginatedRequest) => 
    api.get<ApiListResponse<LeaveRequest>>(endpoints.admin.students.leaveRequests, params as Record<string, string>),
  
  // Staff
  getStaff: (params?: PaginatedRequest) => 
    api.get<ApiListResponse<StaffMember>>(endpoints.admin.staff.list, params as Record<string, string>),
  getStaffDetail: (id: string) => api.get<StaffMember>(endpoints.admin.staff.detail(id)),
  inviteStaff: (data: StaffCreate) => api.post<StaffInvitation>(endpoints.admin.staff.list, data),
  getStaffTimeline: (id: string) => api.get<StaffTimeline>(endpoints.admin.staff.timeline(id)),
  bulkImportStaff: (data: unknown[]) => api.post<BulkImportResult>(endpoints.admin.staff.bulkImport, { records: data }),
  validateImport: (data: unknown[]) => api.post<BulkImportValidation>(endpoints.admin.staff.validateImport, { records: data }),
  bulkSuspendStaff: (data: BulkSuspendRequest) => api.post<unknown>(endpoints.admin.staff.bulkSuspend, data),
  activateStaff: (id: string) => api.post<StaffMember>(`${endpoints.admin.staff.detail(id)}/activate`, {}),
  suspendStaff: (id: string, reason: string) => api.post<StaffMember>(`${endpoints.admin.staff.detail(id)}/suspend`, { reason }),
  requestTermination: (id: string, reason: string) => api.post<unknown>(`${endpoints.admin.staff.detail(id)}/request-termination`, { reason }),
  
  // Roles
  getRoles: () => api.get<unknown>(endpoints.admin.roles.list),
  requestRoleAssignment: (data: RoleRequestCreate) => 
    api.post<RoleRequest>(endpoints.admin.roles.requestAssignment, data),
  getPendingRoleRequests: () => api.get<RoleRequest[]>(endpoints.admin.roles.pendingRequests),
  bulkAssignRoles: (data: BulkRoleAssign) => api.post<unknown>(endpoints.admin.roles.bulkAssign, data),
  
  // Notifications
  sendNotification: (data: NotificationSendRequest) => 
    api.post<unknown>(endpoints.admin.notifications.send, data),
  bulkSendNotifications: (data: { title: string; message: string; targetAudience: string[]; filters?: Record<string, unknown> }) => 
    api.post<unknown>(endpoints.admin.notifications.bulkSend, data),
  previewNotification: (data: { title: string; message: string; targetAudience: string[] }) => 
    api.post<{ recipientCount: number; sampleRecipients: string[] }>(endpoints.admin.notifications.preview, data),
  
  // Rate Limits
  getRateLimits: () => api.get<RateLimitConfig[]>(endpoints.admin.rateLimits),
  updateRateLimit: (id: string, data: Partial<RateLimitConfig>) => 
    api.put<RateLimitConfig>(`${endpoints.admin.rateLimits}/${id}`, data),
  
  // Reports
  getStaffReport: (params?: DateRange) => api.get<StaffReport>(endpoints.admin.reports.staff, params as Record<string, string>),
  exportReport: (type: string, format: string, params?: DateRange) => 
    api.post<ExportResult>(endpoints.admin.reports.export, { type, format, ...params }),
  
  // Approvals
  getApprovals: (params?: { status?: string } & PaginatedRequest) => 
    api.get<ApiListResponse<ApprovalRequest>>(endpoints.admin.approvals.list, params as Record<string, string>),
  requestApproval: (data: ApprovalRequestCreate) => 
    api.post<ApprovalRequest>(endpoints.admin.approvals.request, data),
  cancelApproval: (id: string) => api.delete<void>(endpoints.admin.approvals.cancel(id)),
  
  // Departments
  getDepartments: () => api.get<unknown[]>(endpoints.admin.departments),
  
  // Sub-admins
  getSubAdmins: () => api.get<unknown[]>(endpoints.admin.subAdmins),
};

// ============================================
// Syllabus Admin API
// ============================================

export const syllabusAdminApi = {
  // Academic Years
  getYears: () => api.get<AcademicYear[]>(endpoints.syllabusAdmin.years),
  getYear: (id: string) => api.get<AcademicYear>(endpoints.syllabusAdmin.yearDetail(id)),
  createYear: (data: AcademicYearCreate) => api.post<AcademicYear>(endpoints.syllabusAdmin.years, data),
  updateYear: (id: string, data: Partial<AcademicYearCreate>) => 
    api.put<AcademicYear>(endpoints.syllabusAdmin.yearDetail(id), data),
  deleteYear: (id: string) => api.delete<void>(endpoints.syllabusAdmin.yearDetail(id)),
  completeYear: (id: string) => api.post<AcademicYear>(endpoints.syllabusAdmin.yearComplete(id), {}),
  
  // Grades
  getGrades: (yearId: string) => api.get<Grade[]>(endpoints.syllabusAdmin.grades.list(yearId)),
  getGrade: (id: string) => api.get<Grade>(endpoints.syllabusAdmin.grades.detail(id)),
  createGrade: (data: GradeCreate) => api.post<Grade>(endpoints.syllabusAdmin.grades.create, data),
  updateGrade: (id: string, data: Partial<GradeCreate>) => 
    api.put<Grade>(endpoints.syllabusAdmin.grades.detail(id), data),
  deleteGrade: (id: string) => api.delete<void>(endpoints.syllabusAdmin.grades.detail(id)),
  
  // Subjects
  getSubjects: (gradeId: string) => api.get<Subject[]>(endpoints.syllabusAdmin.subjects.list(gradeId)),
  getSubject: (id: string) => api.get<Subject>(endpoints.syllabusAdmin.subjects.detail(id)),
  createSubject: (data: SubjectCreate) => api.post<Subject>(endpoints.syllabusAdmin.subjects.create, data),
  updateSubject: (id: string, data: Partial<SubjectCreate>) => 
    api.put<Subject>(endpoints.syllabusAdmin.subjects.detail(id), data),
  deleteSubject: (id: string) => api.delete<void>(endpoints.syllabusAdmin.subjects.detail(id)),
  getSubjectTeachers: (id: string) => api.get<unknown[]>(endpoints.syllabusAdmin.subjects.teachers(id)),
  assignTeacher: (data: AssignTeacherRequest) => 
    api.post<unknown>(endpoints.syllabusAdmin.subjects.assignTeacher, data),
  removeTeacher: (id: string, teacherId: string) => 
    api.delete<void>(endpoints.syllabusAdmin.subjects.removeTeacher(id, teacherId)),
  
  // Chapters
  getChapters: (subjectId: string) => api.get<Chapter[]>(endpoints.syllabusAdmin.chapters.list(subjectId)),
  getChapter: (id: string) => api.get<Chapter>(endpoints.syllabusAdmin.chapters.detail(id)),
  createChapter: (data: ChapterCreate) => api.post<Chapter>(endpoints.syllabusAdmin.chapters.create, data),
  updateChapter: (id: string, data: Partial<ChapterCreate>) => 
    api.put<Chapter>(endpoints.syllabusAdmin.chapters.detail(id), data),
  deleteChapter: (id: string) => api.delete<void>(endpoints.syllabusAdmin.chapters.detail(id)),
  
  // Topics
  getTopics: (chapterId: string) => api.get<Topic[]>(endpoints.syllabusAdmin.topics.list(chapterId)),
  getTopic: (id: string) => api.get<Topic>(endpoints.syllabusAdmin.topics.detail(id)),
  createTopic: (data: TopicCreate) => api.post<Topic>(endpoints.syllabusAdmin.topics.create, data),
  updateTopic: (id: string, data: Partial<TopicCreate>) => 
    api.put<Topic>(endpoints.syllabusAdmin.topics.detail(id), data),
  deleteTopic: (id: string) => api.delete<void>(endpoints.syllabusAdmin.topics.detail(id)),
  reorderTopics: (reorders: TopicReorderRequest[]) => 
    api.post<void>(endpoints.syllabusAdmin.topics.reorder, { reorders }),
  
  // Monitoring
  getMonitoringOverview: () => api.get<MonitoringOverview>(endpoints.syllabusAdmin.monitoring.overview),
  getClassProgress: () => api.get<ClassSyllabusProgress[]>(endpoints.syllabusAdmin.monitoring.classes),
  getClassDetail: (id: string) => api.get<ClassSyllabusProgress>(endpoints.syllabusAdmin.monitoring.classDetail(id)),
  getTeacherProgress: () => api.get<TeacherSyllabusProgress[]>(endpoints.syllabusAdmin.monitoring.teachers),
  
  // Delays
  getDelays: () => api.get<SyllabusDelay[]>(endpoints.syllabusAdmin.delays),
  reportDelay: (data: { classId: string; subjectId: string; delayDays: number; reason: string; mitigationPlan?: string }) => 
    api.post<SyllabusDelay>(endpoints.syllabusAdmin.delays, data),
  updateDelay: (id: string, data: Partial<SyllabusDelay>) => 
    api.put<SyllabusDelay>(`${endpoints.syllabusAdmin.delays}/${id}`, data),
  
  // Reports
  getWeeklyReport: () => api.get<unknown>(endpoints.syllabusAdmin.reports.weekly),
  sendWeeklyReport: () => api.post<void>(endpoints.syllabusAdmin.reports.sendWeekly, {}),
  
  // Exam Alignment
  getExamAlignment: (examId: string) => api.get<ExamAlignment>(endpoints.syllabusAdmin.examAlignment(examId)),
};

// ============================================
// Teacher/Syllabus API
// ============================================

export const teacherSyllabusApi = {
  // My Syllabus
  getMySyllabus: () => api.get<SyllabusProgress[]>(endpoints.syllabus.mySyllabus),
  getClassProgress: (classId: string) => api.get<SyllabusProgress>(endpoints.syllabus.classProgress(classId)),
  updateTopicProgress: (topicId: string, data: TopicProgress) => 
    api.put<void>(endpoints.syllabus.updateTopicProgress(topicId), data),
  
  // Teaching Logs
  getTeachingLogs: (params?: DateRange) => 
    api.get<TeachingLog[]>(endpoints.syllabus.teachingLogs, params as Record<string, string>),
  getTeachingLog: (id: string) => api.get<TeachingLog>(endpoints.syllabus.teachingLogDetail(id)),
  createTeachingLog: (data: TeachingLogCreate) => api.post<TeachingLog>(endpoints.syllabus.teachingLogs, data),
  updateTeachingLog: (id: string, data: Partial<TeachingLogCreate>) => 
    api.put<TeachingLog>(endpoints.syllabus.teachingLogDetail(id), data),
  deleteTeachingLog: (id: string) => api.delete<void>(endpoints.syllabus.teachingLogDetail(id)),
  getWeeklyReport: (params?: { weekStart?: string }) => 
    api.get<WeeklyReport>(endpoints.syllabus.weeklyReport, params as Record<string, string>),
};

// ============================================
// Parent API (Extended)
// ============================================

export const parentApi = {
  // Dashboard & Profile
  getDashboard: () => api.get<unknown>(endpoints.parent.dashboard),
  getProfile: () => api.get<unknown>(endpoints.parent.profile),
  getChildren: () => api.get<unknown[]>(endpoints.parent.children),
  
  // Child Data
  getChildAttendance: (childId: string) => api.get<unknown>(endpoints.parent.attendance(childId)),
  getChildGrades: (childId: string) => api.get<unknown[]>(endpoints.parent.grades(childId)),
  getChildTeachers: (childId: string) => api.get<unknown[]>(endpoints.parent.teachers(childId)),
  getChildSyllabus: (childId: string) => api.get<SyllabusProgress>(endpoints.parent.childSyllabus(childId)),
  
  // Assignments
  getAssignments: () => api.get<unknown[]>(endpoints.parent.assignments),
  getAssignmentStats: () => api.get<unknown>(endpoints.parent.assignmentStats),
  getChildAssignments: (childId: string) => api.get<unknown[]>(endpoints.parent.childAssignments(childId)),
  
  // Documents
  getDocuments: () => api.get<StudentDocument[]>(endpoints.parent.documents),
  getChildDocuments: (childId: string) => api.get<StudentDocument[]>(endpoints.parent.childDocuments(childId)),
  getDocumentTypes: (childId: string) => api.get<DocumentType[]>(endpoints.parent.documentTypes(childId)),
  getDocument: (id: string) => api.get<StudentDocument>(endpoints.parent.documentDetail(id)),
  downloadDocument: (id: string) => api.get<{ downloadUrl: string }>(endpoints.parent.documentDownload(id)),
  uploadDocument: (data: DocumentUploadRequest) => api.post<StudentDocument>(endpoints.parent.documents, data),
  deleteDocument: (id: string) => api.delete<void>(endpoints.parent.documentDetail(id)),
  
  // Leave Requests
  getLeaveRequests: () => api.get<LeaveRequest[]>(endpoints.parent.leaveRequests),
  getLeaveRequest: (id: string) => api.get<LeaveRequest>(endpoints.parent.leaveRequestDetail(id)),
  createLeaveRequest: (data: LeaveRequestCreate) => api.post<LeaveRequest>(endpoints.parent.leaveRequests, data),
  cancelLeaveRequest: (id: string) => api.delete<void>(endpoints.parent.leaveRequestDetail(id)),
  getLeaveTypes: () => api.get<LeaveType[]>(endpoints.parent.leaveTypes),
  
  // Fees
  getFeeOverview: () => api.get<FeeOverview>(endpoints.parent.fees.overview),
  getFeeHistory: () => api.get<FeeHistory>(endpoints.parent.fees.history),
  getFeeReceipt: (id: string) => api.get<FeeReceipt>(endpoints.parent.fees.receipt(id)),
  getChildFees: (childId: string) => api.get<FeeOverview>(endpoints.parent.fees.childFees(childId)),
  getChildFeeStats: (childId: string) => api.get<FeeStats>(endpoints.parent.fees.childFeeStats(childId)),
  
  // Announcements
  getAnnouncements: (params?: { category?: string; isRead?: boolean }) => 
    api.get<Announcement[]>(endpoints.parent.announcements, params as Record<string, string>),
  getAnnouncement: (id: string) => api.get<Announcement>(endpoints.parent.announcementDetail(id)),
  markAnnouncementRead: (id: string) => api.post<void>(endpoints.parent.markAnnouncementRead(id), {}),
  getUnreadCount: () => api.get<{ count: number }>(endpoints.parent.unreadCount),
  getCategories: () => api.get<AnnouncementCategory[]>(endpoints.parent.categories),
  
  // Behavior
  getBehaviorReports: (childId: string) => api.get<BehaviorReport[]>(endpoints.parent.behavior.reports(childId)),
  getBehaviorRewards: (childId: string) => api.get<BehaviorReward[]>(endpoints.parent.behavior.rewards(childId)),
  getBehaviorSummary: (childId: string) => api.get<BehaviorSummary>(endpoints.parent.behavior.summary(childId)),
  getBehaviorCategories: () => api.get<BehaviorCategory[]>(endpoints.parent.behavior.categories),
  
  // Messages
  getTeachers: () => api.get<TeacherContact[]>(endpoints.parent.messages.teachers),
  getMessageThreads: () => api.get<MessageThread[]>(endpoints.parent.messages.threads),
  getMessageThread: (id: string) => api.get<Message[]>(endpoints.parent.messages.thread(id)),
  sendReply: (threadId: string, content: string, attachments?: unknown[]) => 
    api.post<Message>(endpoints.parent.messages.reply(threadId), { content, attachments }),
  getUnreadMessageCount: () => api.get<{ count: number }>(endpoints.parent.messages.unreadCount),
};

// ============================================
// Student API (Extended)
// ============================================

export const studentApi = {
  // Dashboard & Profile
  getDashboard: () => api.get<unknown>(endpoints.student.dashboard),
  getProfile: () => api.get<unknown>(endpoints.student.profile),
  getDigitalId: () => api.get<unknown>(endpoints.student.digitalId),
  
  // Attendance
  getAttendance: () => api.get<unknown>(endpoints.student.attendance),
  getAttendanceCalendar: () => api.get<unknown>(endpoints.student.attendanceCalendar),
  
  // Grades & Schedule
  getGrades: () => api.get<unknown[]>(endpoints.student.grades),
  getSchedule: () => api.get<unknown[]>(endpoints.student.schedule),
  getRoutine: () => api.get<unknown>(endpoints.student.routine),
  
  // Assignments
  getAssignments: () => api.get<unknown[]>(endpoints.student.assignments),
  
  // Fees
  getFees: () => api.get<unknown>(endpoints.student.fees),
  getPayments: () => api.get<unknown[]>(endpoints.student.payments),
  
  // Exams
  getExamSchedule: () => api.get<unknown[]>(endpoints.student.exams.schedule),
  getExamResults: () => api.get<unknown[]>(endpoints.student.exams.results),
  
  // Leaves
  getLeaves: () => api.get<unknown[]>(endpoints.student.leaves.list),
  getLeaveTypes: () => api.get<LeaveType[]>(endpoints.student.leaves.types),
  getLeave: (id: string) => api.get<unknown>(endpoints.student.leaves.detail(id)),
  
  // Documents & Notifications
  getDocuments: () => api.get<unknown[]>(endpoints.student.documents),
  getNotifications: () => api.get<unknown[]>(endpoints.student.notifications),
  markNotificationRead: (id: string) => api.post<void>(endpoints.student.markNotificationRead(id), {}),
  
  // Report Cards
  downloadReportCard: (examId: string) => api.get<{ downloadUrl: string }>(endpoints.student.reportCard(examId)),
  
  // Syllabus
  getSyllabusProgress: () => api.get<SyllabusProgress>(endpoints.student.syllabus.progress),
};

// ============================================
// Finance API
// ============================================

export const financeApi = {
  getDashboard: () => api.get<unknown>(endpoints.finance.dashboard),
  getPayments: (params?: PaginatedRequest) => 
    api.get<PaginatedResponse<unknown>>(`${endpoints.finance.payments}?${new URLSearchParams(params as Record<string, string>)}`),
  getStudentFees: (params?: PaginatedRequest) => 
    api.get<PaginatedResponse<unknown>>(`${endpoints.finance.studentFees}?${new URLSearchParams(params as Record<string, string>)}`),
  getCategories: () => api.get<unknown[]>(endpoints.finance.categories),
  getExpenses: (params?: PaginatedRequest) => 
    api.get<PaginatedResponse<unknown>>(`${endpoints.finance.expenses}?${new URLSearchParams(params as Record<string, string>)}`),
};

// ============================================
// Legacy/Existing APIs (keeping for compatibility)
// ============================================

import { api as apiClient } from './api/client';

// ============================================
// Base Setups API
// ============================================

export const baseSetupsApi = {
  getAll: () => apiClient.get<{
    genders: { id: string; name: string }[];
    blood_groups: { id: string; name: string }[];
    religions: { id: string; name: string }[];
    categories: { id: string; name: string }[];
    marital_statuses: { id: string; name: string }[];
  }>('/base-setups'),
  
  getGenders: () => apiClient.get<{ id: string; name: string }[]>('/base-setups/genders'),
  getBloodGroups: () => apiClient.get<{ id: string; name: string }[]>('/base-setups/blood-groups'),
  getReligions: () => apiClient.get<{ id: string; name: string }[]>('/base-setups/religions'),
  getCategories: () => apiClient.get<{ id: string; name: string }[]>('/base-setups/categories'),
};

// ============================================
// Departments API
// ============================================

export const departmentsApi = {
  getAll: () => apiClient.get<{ id: string; name: string; code?: string; description?: string; staffCount?: number; isActive?: boolean; is_active?: boolean; staff_count?: number }[]>('/admin/departments'),
  getById: (id: string) => apiClient.get(`/admin/departments/${id}`),
  create: (data: { name: string; code?: string; description?: string; email?: string; phone?: string; head_staff_id?: string }) =>
    apiClient.post('/admin/departments', data),
  update: (id: string, data: { name?: string; code?: string; description?: string; email?: string; phone?: string }) =>
    apiClient.put(`/admin/departments/${id}`, data),
  delete: (id: string) => apiClient.delete(`/admin/departments/${id}`),
};

// ============================================
// Designations API
// ============================================

export const designationsApi = {
  getAll: () => apiClient.get<{ id: string; name: string; department_id?: string }[]>('/admin/designations'),
  getByDepartment: (departmentId: string) =>
    apiClient.get<{ id: string; name: string }[]>(`/admin/designations?department_id=${departmentId}`),
  getById: (id: string) => apiClient.get(`/admin/designations/${id}`),
  create: (data: { name: string; department_id?: string; description?: string }) =>
    apiClient.post('/admin/designations', data),
  update: (id: string, data: { name: string; department_id?: string; description?: string }) =>
    apiClient.put(`/admin/designations/${id}`, data),
  delete: (id: string) => apiClient.delete(`/admin/designations/${id}`),
};

// ============================================
// Roles API
// ============================================

export const rolesApi = {
  getAll: () => apiClient.get<{ id: string; name: string; display_name?: string; is_protected?: boolean; authority_level?: number; assigned_count?: number; status?: string }[]>('/admin/roles'),
  getById: (id: string) => apiClient.get(`/admin/roles/${id}`),
  create: (data: { name: string; description?: string }) =>
    apiClient.post('/admin/roles/custom', data),
  update: (id: string, data: { name: string; description?: string }) =>
    apiClient.put(`/admin/roles/${id}`, data),
  delete: (id: string) => apiClient.delete(`/admin/roles/${id}`),
};

// ============================================
// Students API
// ============================================

export const studentsApi = {
  getAll: (params?: { page?: number; per_page?: number; search?: string }) => 
    apiClient.get<PaginatedResponse<unknown>>(`/students?${new URLSearchParams(params as Record<string, string>)}`),
  
  getById: (id: string) => apiClient.get(`/students/${id}`),
  
  create: (data: unknown) => apiClient.post('/students', data),
  
  update: (id: string, data: unknown) => apiClient.put(`/students/${id}`, data),
  
  delete: (id: string) => apiClient.delete(`/students/${id}`),
  
  getNextStudentNo: () => apiClient.get<{ student_no: string }>('/students/next-id'),
};

// ============================================
// Staff API
// ============================================

export const staffApi = {
  getAll: (params?: { page?: number; per_page?: number; search?: string; department_id?: string }) => 
    apiClient.get<PaginatedResponse<unknown>>(`/staff?${new URLSearchParams(params as Record<string, string>)}`),
  
  getById: (id: string) => apiClient.get(`/staff/${id}`),
  
  create: (data: unknown) => apiClient.post('/staff', data),
  
  update: (id: string, data: unknown) => apiClient.put(`/staff/${id}`, data),
  
  delete: (id: string) => apiClient.delete(`/staff/${id}`),
  
  getNextStaffNo: () => apiClient.get<{ staff_no: string }>('/staff/next-id'),
};

// ============================================
// Menu API
// ============================================

export const menuApi = {
  getMenuItems: () => apiClient.get<unknown[]>('/menu-items'),
  getAdminMenu: () => apiClient.get<unknown[]>('/menu-items/admin'),
};

// ============================================
// Dashboard API
// ============================================

export const dashboardApi = {
  getStats: () => apiClient.get<{
    total_students: number;
    total_staff: number;
    total_teachers: number;
    total_parents: number;
    pending_fees: number;
    today_attendance: number;
  }>('/dashboard/stats'),
  
  getRecentActivities: () => apiClient.get<unknown[]>('/dashboard/activities'),
};
