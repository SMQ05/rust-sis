"use client";

import { useState, useEffect, useCallback } from "react";
import { api, endpoints } from "./client";
import type {
  ApprovalRequest,
  StaffMember,
  StaffDetail,
  Department,
  SubAdmin,
  Notification,
  ActivityItem,
  ParentChild,
  AttendanceData,
  GradeData,
  FeeData,
  TeacherDashboard,
  Class,
  Student,
  ScheduleItem,
  StudentDashboard,
  StudentProfile,
  AttendanceSummary,
  Assignment,
  AdminDashboard,
  RoleInfo,
  SystemRole,
  CustomRole,
  InstituteOwnerDashboard,
  FinanceDashboard,
  FeeCategory,
  FeeStructure,
  StudentFeeProfile,
  Payment,
  Refund,
  Expense,
  Budget,
  ExamDashboard,
  ExamSummary,
  Exam,
  ExamSubject,
  ExamResult,
  SubjectResult,
  ReportCard,
  ReportCardSubject,
  ExamAnalytics,
  MultiCampusDashboard,
  Campus,
  PerformanceData,
  FinanceOverview,
  // New types from types.ts
  AuditLog,
  SystemHealth,
  SystemMetrics,
  Policy,
  EmergencyStatus,
  EnrollmentAnalytics,
  AttendanceAnalytics,
  AssignmentAnalytics,
  AcademicAnalytics,
  FinancialAnalytics,
  StaffAnalytics,
  StudentAnalytics,
  PerformanceAnalytics as PerformanceAnalyticsType,
  AcademicYear,
  Grade,
  Subject,
  Chapter,
  Topic,
  TeachingLog,
  WeeklyReport,
  MonitoringOverview,
  TeacherSyllabusProgress,
  SyllabusDelay,
  ExamAlignment,
  LeaveRequest,
  LeaveType,
  StudentDocument,
  DocumentType,
  BehaviorReport,
  BehaviorSummary,
  BehaviorReward,
  BehaviorCategory,
  MessageThread,
  Message,
  TeacherContact,
  Announcement,
  AnnouncementCategory,
  FeeOverview,
  FeeHistory,
  FeeReceipt,
  FeeStats,
  StaffTimeline,
  BulkImportResult,
  BulkImportValidation,
  RoleRequest,
  RateLimitConfig,
  StaffReport,
  CampusDetail,
  // Mutation types
  ApprovalDecision,
  ApprovalRequestCreate,
  PolicyCreate,
  EmergencyAction,
  ExportRequest,
  AcademicYearCreate,
  GradeCreate,
  SubjectCreate,
  AssignTeacherRequest,
  ChapterCreate,
  TopicCreate,
  TopicReorderRequest,
  TopicProgress,
  TeachingLogCreate,
  LeaveRequestCreate,
  DocumentUploadRequest,
  MessageReplyRequest,
  BroadcastRequest,
  StaffCreate,
  StaffInvitation,
  BulkSuspendRequest,
  RoleRequestCreate,
  BulkRoleAssign,
  NotificationSendRequest,
  PaginatedRequest,
  DateRange,
  DepartmentMergeRequest,
  DepartmentHeadAssignment,
} from "./types";

interface UseApiOptions<T> {
  onSuccess?: (data: T) => void;
  onError?: (error: Error) => void;
  enabled?: boolean;
}

interface ApiState<T> {
  data: T | null;
  isLoading: boolean;
  error: Error | null;
  refetch: () => Promise<void>;
}

export function useApi<T>(
  endpoint: string,
  options: UseApiOptions<T> = {}
): ApiState<T> {
  const [data, setData] = useState<T | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  const fetchData = useCallback(async () => {
    if (options.enabled === false) return;
    
    try {
      setIsLoading(true);
      setError(null);
      const result = await api.get<T>(endpoint);
      setData(result);
      options.onSuccess?.(result);
    } catch (err) {
      const error = err instanceof Error ? err : new Error(String(err));
      setError(error);
      options.onError?.(error);
    } finally {
      setIsLoading(false);
    }
  }, [endpoint, options.enabled]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  return { data, isLoading, error, refetch: fetchData };
}

export function useMutation<T, D = unknown>(
  endpoint: string,
  method: "post" | "put" | "delete" | "patch" = "post"
) {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  const mutate = useCallback(
    async (data?: D): Promise<T | null> => {
      try {
        setIsLoading(true);
        setError(null);
        
        let result: T;
        switch (method) {
          case "post":
            result = await api.post<T>(endpoint, data);
            break;
          case "put":
            result = await api.put<T>(endpoint, data);
            break;
          case "patch":
            result = await api.patch<T>(endpoint, data);
            break;
          case "delete":
            result = await api.delete<T>(endpoint);
            break;
          default:
            throw new Error(`Unknown method: ${method}`);
        }
        
        return result;
      } catch (err) {
        const error = err instanceof Error ? err : new Error(String(err));
        setError(error);
        throw error;
      } finally {
        setIsLoading(false);
      }
    },
    [endpoint, method]
  );

  return { mutate, isLoading, error };
}

// ============================================
// SaaS Owner Hooks
// ============================================

export function useSaasAuditLogs(params?: { page?: number; perPage?: number }) {
  return useApi<AuditLog[]>(
    `${endpoints.saas.auditLogs}?${new URLSearchParams(params as Record<string, string>)}`,
    { enabled: !!params }
  );
}

export function useSaasAuditSummary() {
  return useApi<AuditSummary>(endpoints.saas.auditSummary);
}

export function useSaasSystemHealth() {
  return useApi<SystemHealth>(endpoints.saas.systemHealth);
}

export function useSaasSystemMetrics() {
  return useApi<SystemMetrics>(endpoints.saas.systemMetrics);
}

export function useSaasEnrollmentAnalytics(params?: DateRange) {
  return useApi<EnrollmentAnalytics>(
    `${endpoints.saas.analytics.enrollment}?${new URLSearchParams(params as Record<string, string>)}`,
    { enabled: !!(params?.startDate && params?.endDate) }
  );
}

// ============================================
// Parent Portal Hooks
// ============================================

export function useParentDashboard() {
  return useApi<ParentDashboard>(endpoints.parent.dashboard);
}

export function useParentProfile() {
  return useApi<unknown>(endpoints.parent.profile);
}

export function useParentChildren() {
  return useApi<ParentChild[]>(endpoints.parent.children);
}

export function useChildAttendance(childId: string) {
  return useApi<AttendanceData>(
    endpoints.parent.attendance(childId),
    { enabled: !!childId }
  );
}

export function useChildGrades(childId: string) {
  return useApi<GradeData[]>(
    endpoints.parent.grades(childId),
    { enabled: !!childId }
  );
}

export function useChildFees(childId: string) {
  return useApi<FeeData>(
    endpoints.parent.fees(childId),
    { enabled: !!childId }
  );
}

export function useParentAnnouncements() {
  return useApi<Announcement[]>(endpoints.parent.announcements);
}

export function useParentAnnouncement(id: string) {
  return useApi<Announcement>(
    endpoints.parent.announcementDetail(id),
    { enabled: !!id }
  );
}

export function useParentFeeOverview() {
  return useApi<FeeOverview>(endpoints.parent.fees.overview);
}

export function useParentFeeHistory() {
  return useApi<FeeHistory>(endpoints.parent.fees.history);
}

export function useParentBehaviorSummary(childId: string) {
  return useApi<BehaviorSummary>(
    endpoints.parent.behavior.summary(childId),
    { enabled: !!childId }
  );
}

export function useParentMessageThreads() {
  return useApi<MessageThread[]>(endpoints.parent.messages.threads);
}

export function useParentMessageThread(id: string) {
  return useApi<Message[]>(
    endpoints.parent.messages.thread(id),
    { enabled: !!id }
  );
}

export function useParentTeachers() {
  return useApi<TeacherContact[]>(endpoints.parent.messages.teachers);
}

export function useParentLeaveRequests() {
  return useApi<LeaveRequest[]>(endpoints.parent.leaveRequests);
}

export function useParentDocuments() {
  return useApi<StudentDocument[]>(endpoints.parent.documents);
}

export function useChildDocuments(childId: string) {
  return useApi<StudentDocument[]>(
    endpoints.parent.childDocuments(childId),
    { enabled: !!childId }
  );
}

export function useChildSyllabus(childId: string) {
  return useApi<unknown>(
    endpoints.parent.childSyllabus(childId),
    { enabled: !!childId }
  );
}

// ============================================
// Teacher Portal Hooks
// ============================================

export function useTeacherDashboard() {
  return useApi<TeacherDashboard>(endpoints.teacher.dashboard);
}

export function useTeacherClasses() {
  return useApi<Class[]>(endpoints.teacher.classes);
}

export function useClassStudents(classId: string) {
  return useApi<Student[]>(
    endpoints.teacher.students(classId),
    { enabled: !!classId }
  );
}

export function useTeacherSchedule() {
  return useApi<ScheduleItem[]>(endpoints.teacher.schedule);
}

// Teacher Syllabus Hooks
export function useTeacherMySyllabus() {
  return useApi<unknown[]>(endpoints.syllabus.mySyllabus);
}

export function useTeacherClassProgress(classId: string) {
  return useApi<unknown>(
    endpoints.syllabus.classProgress(classId),
    { enabled: !!classId }
  );
}

export function useTeacherTeachingLogs() {
  return useApi<TeachingLog[]>(endpoints.syllabus.teachingLogs);
}

export function useTeacherTeachingLog(id: string) {
  return useApi<TeachingLog>(
    endpoints.syllabus.teachingLogDetail(id),
    { enabled: !!id }
  );
}

export function useTeacherWeeklyReport() {
  return useApi<WeeklyReport>(endpoints.syllabus.weeklyReport);
}

// ============================================
// Student Portal Hooks
// ============================================

export function useStudentDashboard() {
  return useApi<StudentDashboard>(endpoints.student.dashboard);
}

export function useStudentProfile() {
  return useApi<StudentProfile>(endpoints.student.profile);
}

export function useStudentAttendance() {
  return useApi<AttendanceData>(endpoints.student.attendance);
}

export function useStudentGrades() {
  return useApi<GradeData[]>(endpoints.student.grades);
}

export function useStudentSchedule() {
  return useApi<ScheduleItem[]>(endpoints.student.schedule);
}

export function useStudentAssignments() {
  return useApi<Assignment[]>(endpoints.student.assignments);
}

export function useStudentSyllabusProgress() {
  return useApi<unknown>(endpoints.student.syllabus.progress);
}

// ============================================
// Admin Hooks
// ============================================

export function useAdminDashboard() {
  return useApi<AdminDashboard>(endpoints.admin.dashboard);
}

export function useAdminAnalytics() {
  return useApi<unknown>(endpoints.admin.analytics.dashboard);
}

export function useAdminStaffActivity(params?: DateRange) {
  const queryString = params ? `?${new URLSearchParams(params as Record<string, string>)}` : '';
  return useApi<unknown>(`${endpoints.admin.analytics.staffActivity}${queryString}`);
}

export function useAdminSyllabusAnalytics() {
  return useApi<unknown>(endpoints.admin.analytics.syllabus);
}

export function useAdminStaff() {
  return useApi<StaffMember[]>(endpoints.admin.staff.list);
}

export function useAdminStaffDetail(id: string) {
  return useApi<StaffDetail>(
    endpoints.admin.staff.detail(id),
    { enabled: !!id }
  );
}

export function useAdminStaffTimeline(id: string) {
  return useApi<StaffTimeline>(
    endpoints.admin.staff.timeline(id),
    { enabled: !!id }
  );
}

export function useAdminDepartments() {
  return useApi<Department[]>(endpoints.admin.departments);
}

export function useAdminRoles() {
  return useApi<unknown>(endpoints.admin.roles.list);
}

export function useAdminPendingRoleRequests() {
  return useApi<RoleRequest[]>(endpoints.admin.roles.pendingRequests);
}

export function useAdminApprovals() {
  return useApi<ApprovalRequest[]>(endpoints.admin.approvals.list);
}

export function useAdminLeaveRequests(params?: { status?: string }) {
  const queryString = params ? `?${new URLSearchParams(params as Record<string, string>)}` : '';
  return useApi<LeaveRequest[]>(`${endpoints.admin.students.leaveRequests}${queryString}`);
}

export function useAdminSubAdmins() {
  return useApi<SubAdmin[]>(endpoints.admin.subAdmins);
}

export function useAdminRateLimits() {
  return useApi<RateLimitConfig[]>(endpoints.admin.rateLimits);
}

// ============================================
// Syllabus Admin Hooks
// ============================================

export function useSyllabusYears() {
  return useApi<AcademicYear[]>(endpoints.syllabusAdmin.years);
}

export function useSyllabusYear(id: string) {
  return useApi<AcademicYear>(
    endpoints.syllabusAdmin.yearDetail(id),
    { enabled: !!id }
  );
}

export function useSyllabusGrades(yearId: string) {
  return useApi<Grade[]>(
    endpoints.syllabusAdmin.grades.list(yearId),
    { enabled: !!yearId }
  );
}

export function useSyllabusSubjects(gradeId: string) {
  return useApi<Subject[]>(
    endpoints.syllabusAdmin.subjects.list(gradeId),
    { enabled: !!gradeId }
  );
}

export function useSyllabusSubject(id: string) {
  return useApi<Subject>(
    endpoints.syllabusAdmin.subjects.detail(id),
    { enabled: !!id }
  );
}

export function useSyllabusChapters(subjectId: string) {
  return useApi<Chapter[]>(
    endpoints.syllabusAdmin.chapters.list(subjectId),
    { enabled: !!subjectId }
  );
}

export function useSyllabusTopics(chapterId: string) {
  return useApi<Topic[]>(
    endpoints.syllabusAdmin.topics.list(chapterId),
    { enabled: !!chapterId }
  );
}

export function useSyllabusMonitoringOverview() {
  return useApi<MonitoringOverview>(endpoints.syllabusAdmin.monitoring.overview);
}

export function useSyllabusClassProgress() {
  return useApi<unknown[]>(endpoints.syllabusAdmin.monitoring.classes);
}

export function useSyllabusTeacherProgress() {
  return useApi<TeacherSyllabusProgress[]>(endpoints.syllabusAdmin.monitoring.teachers);
}

export function useSyllabusDelays() {
  return useApi<SyllabusDelay[]>(endpoints.syllabusAdmin.delays);
}

export function useExamAlignment(examId: string) {
  return useApi<ExamAlignment>(
    endpoints.syllabusAdmin.examAlignment(examId),
    { enabled: !!examId }
  );
}

// ============================================
// Institute Owner Hooks
// ============================================

export function useInstituteOwnerDashboard() {
  return useApi<InstituteOwnerDashboard>(endpoints.instituteOwner.dashboard);
}

export function useInstituteOwnerApprovals() {
  return useApi<ApprovalRequest[]>(endpoints.instituteOwner.approvals);
}

export function useInstituteOwnerEmergencyStatus() {
  return useApi<EmergencyStatus>(endpoints.instituteOwner.emergency.status);
}

export function useInstituteOwnerPolicies() {
  return useApi<Policy[]>(endpoints.instituteOwner.policies);
}

export function useInstituteOwnerPolicy(id: string) {
  return useApi<Policy>(
    endpoints.instituteOwner.policyDetail(id),
    { enabled: !!id }
  );
}

export function useInstituteOwnerAuditLogs(params?: PaginatedRequest) {
  const queryString = params ? `?${new URLSearchParams(params as Record<string, string>)}` : '';
  return useApi<AuditLog[]>(`${endpoints.instituteOwner.audit.logs}${queryString}`);
}

// ============================================
// Finance Hooks
// ============================================

export function useFinanceDashboard() {
  return useApi<FinanceDashboard>(endpoints.instituteOwner.finance.dashboard);
}

export function useFinanceCategories() {
  return useApi<FeeCategory[]>(endpoints.instituteOwner.finance.categories);
}

export function useFinanceStructures() {
  return useApi<FeeStructure[]>(endpoints.instituteOwner.finance.structures);
}

export function useFinanceStudentFees() {
  return useApi<StudentFeeProfile[]>(endpoints.instituteOwner.finance.studentFees);
}

export function useFinancePayments() {
  return useApi<Payment[]>(endpoints.instituteOwner.finance.payments);
}

export function useFinanceRefunds() {
  return useApi<Refund[]>(endpoints.instituteOwner.finance.refunds);
}

export function useFinanceExpenses() {
  return useApi<Expense[]>(endpoints.instituteOwner.finance.expenses);
}

export function useFinanceBudgets() {
  return useApi<Budget[]>(endpoints.instituteOwner.finance.budgets);
}

// ============================================
// Exam Hooks
// ============================================

export function useExamDashboard() {
  return useApi<ExamDashboard>(endpoints.instituteOwner.exams.dashboard);
}

export function useExams() {
  return useApi<Exam[]>(endpoints.instituteOwner.exams.list);
}

export function useExamSubjects(examId: string) {
  return useApi<ExamSubject[]>(
    endpoints.instituteOwner.exams.subjects(examId),
    { enabled: !!examId }
  );
}

export function useExamResults(examId: string) {
  return useApi<ExamResult[]>(
    endpoints.instituteOwner.exams.results(examId),
    { enabled: !!examId }
  );
}

export function useExamReportCards() {
  return useApi<ReportCard[]>(endpoints.instituteOwner.exams.reportCards);
}

export function useExamAnalytics() {
  return useApi<ExamAnalytics>(endpoints.instituteOwner.exams.analytics);
}

// ============================================
// Multi-Campus Hooks
// ============================================

export function useMultiCampusDashboard() {
  return useApi<MultiCampusDashboard>(endpoints.multiCampus.dashboard);
}

export function useMultiCampusCampuses() {
  return useApi<Campus[]>(endpoints.multiCampus.campuses);
}

export function useMultiCampusPerformance() {
  return useApi<PerformanceData>(endpoints.multiCampus.performance);
}

export function useMultiCampusFinances() {
  return useApi<FinanceOverview>(endpoints.multiCampus.finances);
}

export function useMultiCampusStaffOverview() {
  return useApi<unknown[]>(endpoints.multiCampus.staffOverview);
}

export function useMultiCampusStudentInsights() {
  return useApi<unknown[]>(endpoints.multiCampus.studentInsights);
}

export function useMultiCampusAuditLogs(params?: PaginatedRequest) {
  const queryString = params ? `?${new URLSearchParams(params as Record<string, string>)}` : '';
  return useApi<AuditLog[]>(`${endpoints.multiCampus.auditLogs}${queryString}`);
}

// ============================================
// MUTATION HOOKS
// ============================================

// ============================================
// Approval Mutations
// ============================================

export function useApproveRequest() {
  return useMutation<ApprovalRequest, { id: string; decision: ApprovalDecision }>(
    '',
    'post'
  );
}

export function useRejectRequest() {
  return useMutation<ApprovalRequest, { id: string; decision: ApprovalDecision }>(
    '',
    'post'
  );
}

// ============================================
// Staff Mutations
// ============================================

export function useCreateStaff() {
  return useMutation<StaffInvitation, StaffCreate>(
    endpoints.admin.staff.list,
    'post'
  );
}

export function useUpdateStaff() {
  return useMutation<StaffMember, { id: string; data: Partial<StaffCreate> }>(
    '',
    'put'
  );
}

export function useActivateStaff() {
  return useMutation<StaffMember, string>(
    '',
    'post'
  );
}

export function useSuspendStaff() {
  return useMutation<StaffMember, { id: string; reason: string }>(
    '',
    'post'
  );
}

export function useRequestTermination() {
  return useMutation<void, { id: string; reason: string }>(
    '',
    'post'
  );
}

// ============================================
// Leave Request Mutations
// ============================================

export function useCreateLeaveRequest() {
  return useMutation<LeaveRequest, LeaveRequestCreate>(
    endpoints.parent.leaveRequests,
    'post'
  );
}

export function useCancelLeaveRequest() {
  return useMutation<void, string>(
    '',
    'delete'
  );
}

export function useApproveLeaveRequest() {
  return useMutation<LeaveRequest, { id: string; note?: string }>(
    '',
    'post'
  );
}

// ============================================
// Teaching Log Mutations
// ============================================

export function useCreateTeachingLog() {
  return useMutation<TeachingLog, TeachingLogCreate>(
    endpoints.syllabus.teachingLogs,
    'post'
  );
}

export function useUpdateTeachingLog() {
  return useMutation<TeachingLog, { id: string; data: Partial<TeachingLogCreate> }>(
    '',
    'put'
  );
}

export function useDeleteTeachingLog() {
  return useMutation<void, string>(
    '',
    'delete'
  );
}

// ============================================
// Syllabus Admin Mutations
// ============================================

export function useCreateAcademicYear() {
  return useMutation<AcademicYear, AcademicYearCreate>(
    endpoints.syllabusAdmin.years,
    'post'
  );
}

export function useUpdateAcademicYear() {
  return useMutation<AcademicYear, { id: string; data: Partial<AcademicYearCreate> }>(
    '',
    'put'
  );
}

export function useDeleteAcademicYear() {
  return useMutation<void, string>(
    '',
    'delete'
  );
}

export function useCompleteAcademicYear() {
  return useMutation<AcademicYear, string>(
    '',
    'post'
  );
}

export function useCreateGrade() {
  return useMutation<Grade, GradeCreate>(
    endpoints.syllabusAdmin.grades.create,
    'post'
  );
}

export function useUpdateGrade() {
  return useMutation<Grade, { id: string; data: Partial<GradeCreate> }>(
    '',
    'put'
  );
}

export function useDeleteGrade() {
  return useMutation<void, string>(
    '',
    'delete'
  );
}

export function useCreateSubject() {
  return useMutation<Subject, SubjectCreate>(
    endpoints.syllabusAdmin.subjects.create,
    'post'
  );
}

export function useUpdateSubject() {
  return useMutation<Subject, { id: string; data: Partial<SubjectCreate> }>(
    '',
    'put'
  );
}

export function useDeleteSubject() {
  return useMutation<void, string>(
    '',
    'delete'
  );
}

export function useAssignTeacher() {
  return useMutation<void, AssignTeacherRequest>(
    endpoints.syllabusAdmin.subjects.assignTeacher,
    'post'
  );
}

export function useRemoveTeacher() {
  return useMutation<void, { subjectId: string; teacherId: string }>(
    '',
    'delete'
  );
}

export function useCreateChapter() {
  return useMutation<Chapter, ChapterCreate>(
    endpoints.syllabusAdmin.chapters.create,
    'post'
  );
}

export function useUpdateChapter() {
  return useMutation<Chapter, { id: string; data: Partial<ChapterCreate> }>(
    '',
    'put'
  );
}

export function useDeleteChapter() {
  return useMutation<void, string>(
    '',
    'delete'
  );
}

export function useCreateTopic() {
  return useMutation<Topic, TopicCreate>(
    endpoints.syllabusAdmin.topics.create,
    'post'
  );
}

export function useUpdateTopic() {
  return useMutation<Topic, { id: string; data: Partial<TopicCreate> }>(
    '',
    'put'
  );
}

export function useDeleteTopic() {
  return useMutation<void, string>(
    '',
    'delete'
  );
}

export function useReorderTopics() {
  return useMutation<void, TopicReorderRequest[]>(
    endpoints.syllabusAdmin.topics.reorder,
    'post'
  );
}

export function useUpdateTopicProgress() {
  return useMutation<void, { topicId: string; data: TopicProgress }>(
    '',
    'put'
  );
}

// ============================================
// Policy Mutations
// ============================================

export function useCreatePolicy() {
  return useMutation<Policy, PolicyCreate>(
    endpoints.instituteOwner.policies,
    'post'
  );
}

export function useUpdatePolicy() {
  return useMutation<Policy, { id: string; data: Partial<PolicyCreate> }>(
    '',
    'put'
  );
}

export function useDeletePolicy() {
  return useMutation<void, string>(
    '',
    'delete'
  );
}

// ============================================
// Notification Mutations
// ============================================

export function useSendNotification() {
  return useMutation<void, NotificationSendRequest>(
    endpoints.admin.notifications.send,
    'post'
  );
}

export function useBulkSendNotifications() {
  return useMutation<void, { title: string; message: string; targetAudience: string[]; filters?: Record<string, unknown> }>(
    endpoints.admin.notifications.bulkSend,
    'post'
  );
}

export function useBroadcastNotification() {
  return useMutation<Announcement, BroadcastRequest>(
    endpoints.instituteOwner.notifications.broadcast,
    'post'
  );
}

export function useMarkAnnouncementRead() {
  return useMutation<void, string>(
    '',
    'post'
  );
}

// ============================================
// Document Mutations
// ============================================

export function useUploadDocument() {
  return useMutation<StudentDocument, DocumentUploadRequest>(
    endpoints.parent.documents,
    'post'
  );
}

export function useDeleteDocument() {
  return useMutation<void, string>(
    '',
    'delete'
  );
}

// ============================================
// Message Mutations
// ============================================

export function useSendMessageReply() {
  return useMutation<Message, { threadId: string; data: MessageReplyRequest }>(
    '',
    'post'
  );
}

// ============================================
// Role Mutations
// ============================================

export function useRequestRoleAssignment() {
  return useMutation<RoleRequest, RoleRequestCreate>(
    endpoints.admin.roles.requestAssignment,
    'post'
  );
}

export function useBulkAssignRoles() {
  return useMutation<void, BulkRoleAssign>(
    endpoints.admin.roles.bulkAssign,
    'post'
  );
}

export function useOverrideRoleAssignment() {
  return useMutation<void, { userId: string; roleId: string; reason: string }>(
    endpoints.instituteOwner.roles.overrideAssignment,
    'post'
  );
}

// ============================================
// Department Mutations
// ============================================

export function useMergeDepartments() {
  return useMutation<void, DepartmentMergeRequest>(
    endpoints.instituteOwner.departments.merge,
    'post'
  );
}

export function useAssignDepartmentHead() {
  return useMutation<void, { id: string; data: DepartmentHeadAssignment }>(
    '',
    'post'
  );
}

// ============================================
// Emergency Control Mutations
// ============================================

export function useFreezeFinancial() {
  return useMutation<EmergencyStatus, string>(
    endpoints.instituteOwner.emergency.freezeFinancial,
    'post'
  );
}

export function useUnfreezeFinancial() {
  return useMutation<EmergencyStatus, string>(
    endpoints.instituteOwner.emergency.unfreezeFinancial,
    'post'
  );
}

export function useDisableRoleChanges() {
  return useMutation<EmergencyStatus, string>(
    endpoints.instituteOwner.emergency.disableRoleChanges,
    'post'
  );
}

export function useEnableRoleChanges() {
  return useMutation<EmergencyStatus, string>(
    endpoints.instituteOwner.emergency.enableRoleChanges,
    'post'
  );
}

export function useLockExamModifications() {
  return useMutation<EmergencyStatus, string>(
    endpoints.instituteOwner.emergency.lockExamModifications,
    'post'
  );
}

export function useUnlockExamModifications() {
  return useMutation<EmergencyStatus, string>(
    endpoints.instituteOwner.emergency.unlockExamModifications,
    'post'
  );
}

export function useDisableNotifications() {
  return useMutation<EmergencyStatus, string>(
    endpoints.instituteOwner.emergency.disableNotifications,
    'post'
  );
}

export function useEnableNotifications() {
  return useMutation<EmergencyStatus, string>(
    endpoints.instituteOwner.emergency.enableNotifications,
    'post'
  );
}

// ============================================
// Export Mutations
// ============================================

export function useExportStudents() {
  return useMutation<ExportResult, ExportRequest>(
    endpoints.instituteOwner.exports.students,
    'post'
  );
}

export function useExportFinancial() {
  return useMutation<ExportResult, ExportRequest>(
    endpoints.instituteOwner.exports.financial,
    'post'
  );
}

export function useExportStaff() {
  return useMutation<ExportResult, ExportRequest>(
    endpoints.instituteOwner.exports.staff,
    'post'
  );
}

// Type definition for Parent Dashboard (only used in hooks)
export interface ParentDashboard {
  children: ParentChild[];
  notifications: Notification[];
}

// Re-export all types from types.ts
export * from "./types";
