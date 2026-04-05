/**
 * API Module
 * ==========
 * Central export for all API-related functionality
 */

// Export the base client and endpoints
export { api, endpoints } from './client';

// Export all types
export * from './types';

// Export all API method groups
export {
  // Feature Flags (Runtime Check)
  featureFlagsApi,
  // SaaS Owner
  saasOwnerApi,
  // Institute Owner
  instituteOwnerApi,
  // Multi-Campus Head
  multiCampusApi,
  // Admin
  adminApi,
  // Syllabus Admin
  syllabusAdminApi,
  // Teacher/Syllabus
  teacherSyllabusApi,
  // Parent
  parentApi,
  // Student
  studentApi,
  // Finance
  financeApi,
  // Legacy APIs
  baseSetupsApi,
  departmentsApi,
  designationsApi,
  rolesApi,
  studentsApi,
  staffApi,
  menuApi,
  dashboardApi,
} from './api';

// Export React hooks
export {
  // Base hooks
  useApi,
  useMutation,
  // SaaS Owner hooks
  useSaasAuditLogs,
  useSaasAuditSummary,
  useSaasSystemHealth,
  useSaasSystemMetrics,
  useSaasEnrollmentAnalytics,
  // Parent hooks
  useParentDashboard,
  useParentProfile,
  useParentChildren,
  useChildAttendance,
  useChildGrades,
  useChildFees,
  useParentAnnouncements,
  useParentAnnouncement,
  useParentFeeOverview,
  useParentFeeHistory,
  useParentBehaviorSummary,
  useParentMessageThreads,
  useParentMessageThread,
  useParentTeachers,
  useParentLeaveRequests,
  useParentDocuments,
  useChildDocuments,
  useChildSyllabus,
  // Teacher hooks
  useTeacherDashboard,
  useTeacherClasses,
  useClassStudents,
  useTeacherSchedule,
  useTeacherMySyllabus,
  useTeacherClassProgress,
  useTeacherTeachingLogs,
  useTeacherTeachingLog,
  useTeacherWeeklyReport,
  // Student hooks
  useStudentDashboard,
  useStudentProfile,
  useStudentAttendance,
  useStudentGrades,
  useStudentSchedule,
  useStudentAssignments,
  useStudentSyllabusProgress,
  // Admin hooks
  useAdminDashboard,
  useAdminAnalytics,
  useAdminStaffActivity,
  useAdminSyllabusAnalytics,
  useAdminStaff,
  useAdminStaffDetail,
  useAdminStaffTimeline,
  useAdminDepartments,
  useAdminRoles,
  useAdminPendingRoleRequests,
  useAdminApprovals,
  useAdminLeaveRequests,
  useAdminSubAdmins,
  useAdminRateLimits,
  // Syllabus Admin hooks
  useSyllabusYears,
  useSyllabusYear,
  useSyllabusGrades,
  useSyllabusSubjects,
  useSyllabusSubject,
  useSyllabusChapters,
  useSyllabusTopics,
  useSyllabusMonitoringOverview,
  useSyllabusClassProgress,
  useSyllabusTeacherProgress,
  useSyllabusDelays,
  useExamAlignment,
  // Institute Owner hooks
  useInstituteOwnerDashboard,
  useInstituteOwnerApprovals,
  useInstituteOwnerEmergencyStatus,
  useInstituteOwnerPolicies,
  useInstituteOwnerPolicy,
  useInstituteOwnerAuditLogs,
  // Finance hooks
  useFinanceDashboard,
  useFinanceCategories,
  useFinanceStructures,
  useFinanceStudentFees,
  useFinancePayments,
  useFinanceRefunds,
  useFinanceExpenses,
  useFinanceBudgets,
  // Exam hooks
  useExamDashboard,
  useExams,
  useExamSubjects,
  useExamResults,
  useExamReportCards,
  useExamAnalytics,
  // Multi-Campus hooks
  useMultiCampusDashboard,
  useMultiCampusCampuses,
  useMultiCampusPerformance,
  useMultiCampusFinances,
  useMultiCampusStaffOverview,
  useMultiCampusStudentInsights,
  useMultiCampusAuditLogs,
  // Approval mutations
  useApproveRequest,
  useRejectRequest,
  // Staff mutations
  useCreateStaff,
  useUpdateStaff,
  useActivateStaff,
  useSuspendStaff,
  useRequestTermination,
  // Leave request mutations
  useCreateLeaveRequest,
  useCancelLeaveRequest,
  useApproveLeaveRequest,
  // Teaching log mutations
  useCreateTeachingLog,
  useUpdateTeachingLog,
  useDeleteTeachingLog,
  // Syllabus mutations
  useCreateAcademicYear,
  useUpdateAcademicYear,
  useDeleteAcademicYear,
  useCompleteAcademicYear,
  useCreateGrade,
  useUpdateGrade,
  useDeleteGrade,
  useCreateSubject,
  useUpdateSubject,
  useDeleteSubject,
  useAssignTeacher,
  useRemoveTeacher,
  useCreateChapter,
  useUpdateChapter,
  useDeleteChapter,
  useCreateTopic,
  useUpdateTopic,
  useDeleteTopic,
  useReorderTopics,
  useUpdateTopicProgress,
  // Policy mutations
  useCreatePolicy,
  useUpdatePolicy,
  useDeletePolicy,
  // Notification mutations
  useSendNotification,
  useBulkSendNotifications,
  useBroadcastNotification,
  useMarkAnnouncementRead,
  // Document mutations
  useUploadDocument,
  useDeleteDocument,
  // Message mutations
  useSendMessageReply,
  // Role mutations
  useRequestRoleAssignment,
  useBulkAssignRoles,
  useOverrideRoleAssignment,
  // Department mutations
  useMergeDepartments,
  useAssignDepartmentHead,
  // Emergency control mutations
  useFreezeFinancial,
  useUnfreezeFinancial,
  useDisableRoleChanges,
  useEnableRoleChanges,
  useLockExamModifications,
  useUnlockExamModifications,
  useDisableNotifications,
  useEnableNotifications,
  // Export mutations
  useExportStudents,
  useExportFinancial,
  useExportStaff,
} from './hooks';
