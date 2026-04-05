/**
 * API Types for SIS Frontend
 * ===========================
 * TypeScript interfaces for all API request/response types
 * Used by API client and hooks
 */

// ============================================
// Common/Base Types
// ============================================

export interface DateRange {
  startDate?: string;
  endDate?: string;
}

export interface PaginatedRequest {
  page?: number;
  perPage?: number;
  search?: string;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

export interface ApiListResponse<T> {
  items: T[];
  total: number;
  page: number;
  perPage: number;
  totalPages: number;
}

// ============================================
// Audit & Logging Types
// ============================================

export interface AuditLog {
  id: string;
  action: string;
  entityType: string;
  entityId?: string;
  description: string;
  performedBy: string;
  performedByName: string;
  performedByRole: string;
  ipAddress?: string;
  userAgent?: string;
  metadata?: Record<string, unknown>;
  createdAt: string;
}

export interface AuditSummary {
  totalActions: number;
  actionsByType: Record<string, number>;
  topUsers: Array<{
    userId: string;
    userName: string;
    actionCount: number;
  }>;
  recentCritical: AuditLog[];
}

// ============================================
// System Health & Metrics Types
// ============================================

export interface SystemHealth {
  status: 'healthy' | 'degraded' | 'critical';
  timestamp: string;
  checks: {
    database: HealthCheck;
    cache: HealthCheck;
    storage: HealthCheck;
    email: HealthCheck;
  };
  uptime: number;
  version: string;
}

export interface HealthCheck {
  status: 'up' | 'down' | 'warning';
  responseTime?: number;
  message?: string;
  lastChecked: string;
}

export interface SystemMetrics {
  cpu: MetricData;
  memory: MetricData;
  disk: MetricData;
  network: NetworkMetrics;
  requests: RequestMetrics;
}

export interface MetricData {
  usage: number;
  total: number;
  free: number;
  unit: string;
}

export interface NetworkMetrics {
  bytesIn: number;
  bytesOut: number;
  connections: number;
}

export interface RequestMetrics {
  total: number;
  success: number;
  error: number;
  avgResponseTime: number;
}

// ============================================
// Approval & Request Types
// ============================================

export interface ApprovalRequest {
  id: string;
  requestType: string;
  requestTypeDisplay: string;
  requestedBy: string;
  requesterName: string;
  requesterRole: string;
  targetDescription: string;
  reason: string;
  status: 'pending' | 'approved' | 'rejected';
  priority: 'low' | 'medium' | 'high' | 'critical';
  createdAt: string;
  reviewedBy?: string;
  reviewedByName?: string;
  reviewNote?: string;
  reviewedAt?: string;
  metadata?: Record<string, unknown>;
}

export interface ApprovalDecision {
  decision: 'approve' | 'reject';
  note?: string;
}

export interface ApprovalRequestCreate {
  requestType: string;
  targetDescription: string;
  reason: string;
  priority?: 'low' | 'medium' | 'high' | 'critical';
  metadata?: Record<string, unknown>;
}

// ============================================
// Emergency Control Types
// ============================================

export interface EmergencyStatus {
  isActive: boolean;
  frozenFinancial: boolean;
  suspendedLeadership: boolean;
  disabledRoleChanges: boolean;
  lockedExamModifications: boolean;
  disabledNotifications: boolean;
  activatedBy?: string;
  activatedByName?: string;
  activatedAt?: string;
  reason?: string;
  controls: EmergencyControl[];
}

export interface EmergencyControl {
  id: string;
  name: string;
  description: string;
  isActive: boolean;
  activatedAt?: string;
  activatedBy?: string;
}

export interface EmergencyAction {
  action: 'freeze' | 'unfreeze' | 'suspend' | 'resume' | 'disable' | 'enable' | 'lock' | 'unlock';
  target: string;
  reason: string;
  scope?: 'institute' | 'campus' | 'department';
}

// ============================================
// Policy Types
// ============================================

export interface Policy {
  id: string;
  name: string;
  code: string;
  description?: string;
  content: string;
  policyType: string;
  effectiveFrom: string;
  effectiveTo?: string;
  isActive: boolean;
  requiresAcknowledgment: boolean;
  createdBy: string;
  createdByName: string;
  createdAt: string;
  updatedAt: string;
  acknowledgmentCount?: number;
}

export interface PolicyCreate {
  name: string;
  code: string;
  description?: string;
  content: string;
  policyType: string;
  effectiveFrom: string;
  effectiveTo?: string;
  requiresAcknowledgment?: boolean;
}

export interface PolicyAcknowledgment {
  policyId: string;
  userId: string;
  userName: string;
  acknowledgedAt: string;
}

// ============================================
// Export Types
// ============================================

export interface ExportFormat {
  id: string;
  name: string;
  extension: string;
  mimeType: string;
  description?: string;
  isActive: boolean;
}

export interface ExportRequest {
  format: string;
  entityType: string;
  filters?: Record<string, unknown>;
  dateRange?: DateRange;
  includeHeaders?: boolean;
  columns?: string[];
}

export interface ExportResult {
  id: string;
  fileName: string;
  fileUrl: string;
  format: string;
  status: 'pending' | 'processing' | 'completed' | 'failed';
  recordCount?: number;
  fileSize?: number;
  createdAt: string;
  completedAt?: string;
  errorMessage?: string;
}

// ============================================
// Analytics Types
// ============================================

export interface EnrollmentAnalytics {
  totalStudents: number;
  newEnrollments: number;
  withdrawals: number;
  retentionRate: number;
  byGrade: Array<{
    gradeId: string;
    gradeName: string;
    count: number;
    trend: number;
  }>;
  byGender: Record<string, number>;
  trends: Array<{
    period: string;
    enrollments: number;
    withdrawals: number;
  }>;
}

export interface AttendanceAnalytics {
  overallRate: number;
  byGrade: Array<{
    gradeId: string;
    gradeName: string;
    rate: number;
    present: number;
    absent: number;
    late: number;
  }>;
  trends: Array<{
    date: string;
    rate: number;
  }>;
  topAbsentees: Array<{
    studentId: string;
    studentName: string;
    absences: number;
  }>;
}

export interface AssignmentAnalytics {
  totalAssignments: number;
  submissionRate: number;
  averageScore: number;
  bySubject: Array<{
    subjectId: string;
    subjectName: string;
    count: number;
    avgScore: number;
  }>;
  overdueStats: {
    totalOverdue: number;
    byPriority: Record<string, number>;
  };
}

export interface AcademicAnalytics {
  averageGpa: number;
  passRate: number;
  distinctionRate: number;
  bySubject: Array<{
    subjectId: string;
    subjectName: string;
    averageScore: number;
    passRate: number;
  }>;
  gradeDistribution: Record<string, number>;
  trends: Array<{
    period: string;
    avgGpa: number;
    passRate: number;
  }>;
}

export interface FinancialAnalytics {
  totalRevenue: number;
  totalExpenses: number;
  netIncome: number;
  collectionRate: number;
  outstandingAmount: number;
  revenueByCategory: Array<{
    category: string;
    amount: number;
    percentage: number;
  }>;
  trends: Array<{
    period: string;
    revenue: number;
    expenses: number;
  }>;
}

export interface StaffAnalytics {
  totalStaff: number;
  byDepartment: Array<{
    departmentId: string;
    departmentName: string;
    count: number;
  }>;
  byEmploymentType: Record<string, number>;
  attendanceRate: number;
  activityTimeline: Array<{
    date: string;
    actions: number;
  }>;
}

export interface StudentAnalytics {
  totalStudents: number;
  byGrade: Array<{
    gradeId: string;
    gradeName: string;
    count: number;
  }>;
  byStatus: Record<string, number>;
  averageAttendance: number;
  averageGpa: number;
}

export interface PerformanceAnalytics {
  metrics: Array<{
    metricName: string;
    current: number;
    target: number;
    trend: number;
  }>;
  comparisons: Array<{
    campusId: string;
    campusName: string;
    score: number;
  }>;
}

// ============================================
// Syllabus Types
// ============================================

export interface AcademicYear {
  id: string;
  name: string;
  code: string;
  startDate: string;
  endDate: string;
  isCurrent: boolean;
  isCompleted: boolean;
  description?: string;
  createdAt: string;
  updatedAt: string;
}

export interface AcademicYearCreate {
  name: string;
  code: string;
  startDate: string;
  endDate: string;
  description?: string;
}

export interface Grade {
  id: string;
  yearId: string;
  yearName: string;
  name: string;
  code: string;
  level: number;
  description?: string;
  isActive: boolean;
  studentCount?: number;
  createdAt: string;
  updatedAt: string;
}

export interface GradeCreate {
  yearId: string;
  name: string;
  code: string;
  level: number;
  description?: string;
}

export interface Subject {
  id: string;
  gradeId: string;
  gradeName: string;
  name: string;
  code: string;
  description?: string;
  credits?: number;
  isMandatory: boolean;
  isActive: boolean;
  teachers: SubjectTeacher[];
  chapterCount?: number;
  createdAt: string;
  updatedAt: string;
}

export interface SubjectCreate {
  gradeId: string;
  name: string;
  code: string;
  description?: string;
  credits?: number;
  isMandatory?: boolean;
}

export interface SubjectTeacher {
  teacherId: string;
  teacherName: string;
  isPrimary: boolean;
  assignedAt: string;
}

export interface AssignTeacherRequest {
  subjectId: string;
  teacherId: string;
  isPrimary?: boolean;
}

export interface Chapter {
  id: string;
  subjectId: string;
  subjectName: string;
  name: string;
  code?: string;
  description?: string;
  orderIndex: number;
  estimatedHours: number;
  isActive: boolean;
  topicCount?: number;
  completedTopics?: number;
  completionPercentage?: number;
  createdAt: string;
  updatedAt: string;
}

export interface ChapterCreate {
  subjectId: string;
  name: string;
  code?: string;
  description?: string;
  orderIndex: number;
  estimatedHours?: number;
}

export interface Topic {
  id: string;
  chapterId: string;
  chapterName: string;
  name: string;
  description?: string;
  orderIndex: number;
  estimatedMinutes: number;
  learningObjectives?: string[];
  resources?: TopicResource[];
  isActive: boolean;
  status: 'pending' | 'in_progress' | 'completed';
  completedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface TopicCreate {
  chapterId: string;
  name: string;
  description?: string;
  orderIndex: number;
  estimatedMinutes?: number;
  learningObjectives?: string[];
}

export interface TopicResource {
  id: string;
  resourceType: string;
  title: string;
  url?: string;
  fileUrl?: string;
  description?: string;
}

export interface TopicReorderRequest {
  topicId: string;
  newOrderIndex: number;
}

export interface TopicProgress {
  topicId: string;
  status: 'pending' | 'in_progress' | 'completed';
  completedAt?: string;
  notes?: string;
  evidenceUrls?: string[];
}

export interface SyllabusProgress {
  subjectId: string;
  subjectName: string;
  totalTopics: number;
  completedTopics: number;
  inProgressTopics: number;
  pendingTopics: number;
  completionPercentage: number;
  chapters: ChapterProgress[];
}

export interface ChapterProgress {
  chapterId: string;
  chapterName: string;
  totalTopics: number;
  completedTopics: number;
  completionPercentage: number;
  topics: TopicProgressSummary[];
}

export interface TopicProgressSummary {
  topicId: string;
  topicName: string;
  status: string;
  completedAt?: string;
}

export interface ClassSyllabusProgress {
  classId: string;
  className: string;
  subjectId: string;
  subjectName: string;
  teacherId: string;
  teacherName: string;
  totalTopics: number;
  completedTopics: number;
  completionPercentage: number;
  lastUpdated: string;
  isOnTrack: boolean;
  expectedCompletion: string;
  actualProgress: number;
}

// ============================================
// Teaching Log Types
// ============================================

export interface TeachingLog {
  id: string;
  teacherId: string;
  teacherName: string;
  classId: string;
  className: string;
  subjectId: string;
  subjectName: string;
  topicId?: string;
  topicName?: string;
  date: string;
  startTime: string;
  endTime: string;
  duration: number;
  content: string;
  notes?: string;
  homework?: string;
  resources?: string[];
  attendanceCount?: number;
  studentCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface TeachingLogCreate {
  classId: string;
  subjectId: string;
  topicId?: string;
  date: string;
  startTime: string;
  endTime: string;
  content: string;
  notes?: string;
  homework?: string;
  resources?: string[];
}

export interface WeeklyReport {
  weekStart: string;
  weekEnd: string;
  totalLogs: number;
  totalHours: number;
  subjects: Array<{
    subjectId: string;
    subjectName: string;
    hours: number;
    logs: number;
  }>;
  dailyBreakdown: Array<{
    date: string;
    hours: number;
    logs: number;
  }>;
}

// ============================================
// Syllabus Monitoring Types
// ============================================

export interface MonitoringOverview {
  totalSubjects: number;
  activeSubjects: number;
  onTrackCount: number;
  atRiskCount: number;
  delayedCount: number;
  averageCompletion: number;
  alerts: SyllabusAlert[];
}

export interface SyllabusAlert {
  id: string;
  alertType: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  message: string;
  classId?: string;
  className?: string;
  subjectId?: string;
  subjectName?: string;
  teacherId?: string;
  teacherName?: string;
  createdAt: string;
  isRead: boolean;
}

export interface TeacherSyllabusProgress {
  teacherId: string;
  teacherName: string;
  subjects: Array<{
    subjectId: string;
    subjectName: string;
    classes: Array<{
      classId: string;
      className: string;
      completionPercentage: number;
      isOnTrack: boolean;
    }>;
  }>;
}

export interface SyllabusDelay {
  id: string;
  classId: string;
  className: string;
  subjectId: string;
  subjectName: string;
  teacherId: string;
  teacherName: string;
  delayDays: number;
  affectedTopics: number;
  reason?: string;
  mitigationPlan?: string;
  reportedAt: string;
  status: 'open' | 'mitigated' | 'escalated';
}

// ============================================
// Exam Alignment Types
// ============================================

export interface ExamAlignment {
  examId: string;
  examName: string;
  subjectAlignments: SubjectAlignment[];
  overallReadiness: number;
  riskAreas: string[];
}

export interface SubjectAlignment {
  subjectId: string;
  subjectName: string;
  syllabusCoverage: number;
  topicsCovered: number;
  totalTopics: number;
  readiness: 'ready' | 'at_risk' | 'not_ready';
  gaps: string[];
}

// ============================================
// Leave Request Types
// ============================================

export interface LeaveRequest {
  id: string;
  studentId: string;
  studentName: string;
  requesterId: string;
  requesterName: string;
  requesterType: 'student' | 'parent';
  leaveType: string;
  leaveTypeName: string;
  startDate: string;
  endDate: string;
  days: number;
  reason: string;
  status: 'pending' | 'approved' | 'rejected';
  approvedBy?: string;
  approvedByName?: string;
  approvalNote?: string;
  attachmentUrl?: string;
  createdAt: string;
  updatedAt: string;
}

export interface LeaveRequestCreate {
  studentId: string;
  leaveType: string;
  startDate: string;
  endDate: string;
  reason: string;
  attachmentUrl?: string;
}

export interface LeaveType {
  id: string;
  name: string;
  code: string;
  description?: string;
  maxDays?: number;
  requiresApproval: boolean;
  isActive: boolean;
}

// ============================================
// Document Types
// ============================================

export interface StudentDocument {
  id: string;
  studentId: string;
  studentName: string;
  documentType: string;
  documentTypeName: string;
  title: string;
  description?: string;
  fileUrl: string;
  fileName: string;
  fileSize: number;
  mimeType: string;
  uploadedBy: string;
  uploadedByName: string;
  uploadedAt: string;
  isConfidential: boolean;
}

export interface DocumentType {
  id: string;
  name: string;
  code: string;
  description?: string;
  isConfidential: boolean;
  requiresApproval: boolean;
  isActive: boolean;
}

export interface DocumentUploadRequest {
  studentId: string;
  documentType: string;
  title: string;
  description?: string;
  fileUrl: string;
  fileName: string;
  fileSize: number;
  mimeType: string;
  isConfidential?: boolean;
}

// ============================================
// Behavior Types
// ============================================

export interface BehaviorReport {
  id: string;
  studentId: string;
  studentName: string;
  incidentType: string;
  incidentTypeName: string;
  category: 'positive' | 'negative' | 'neutral';
  severity: 'low' | 'medium' | 'high' | 'critical';
  title: string;
  description: string;
  location?: string;
  incidentDate: string;
  reportedBy: string;
  reportedByName: string;
  witnesses?: string[];
  action?: string;
  actionTaken?: string;
  parentNotified: boolean;
  parentNotifiedAt?: string;
  isResolved: boolean;
  resolvedAt?: string;
  points: number;
  createdAt: string;
}

export interface BehaviorSummary {
  studentId: string;
  studentName: string;
  totalPoints: number;
  positiveCount: number;
  negativeCount: number;
  thisMonth: {
    points: number;
    incidents: number;
  };
  recentIncidents: BehaviorReport[];
  rewards: BehaviorReward[];
}

export interface BehaviorReward {
  id: string;
  studentId: string;
  rewardType: string;
  rewardTypeName: string;
  title: string;
  description?: string;
  points: number;
  awardedBy: string;
  awardedByName: string;
  awardedAt: string;
}

export interface BehaviorCategory {
  id: string;
  name: string;
  code: string;
  category: 'positive' | 'negative' | 'neutral';
  defaultPoints: number;
  description?: string;
  isActive: boolean;
}

// ============================================
// Message Types
// ============================================

export interface MessageThread {
  id: string;
  subject: string;
  participantCount: number;
  participants: MessageParticipant[];
  lastMessage: MessageSummary;
  unreadCount: number;
  isGroup: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface MessageParticipant {
  userId: string;
  userName: string;
  userRole: string;
  avatar?: string;
  isOnline?: boolean;
}

export interface MessageSummary {
  id: string;
  senderId: string;
  senderName: string;
  content: string;
  sentAt: string;
  hasAttachment: boolean;
}

export interface Message {
  id: string;
  threadId: string;
  senderId: string;
  senderName: string;
  senderRole: string;
  content: string;
  attachments?: MessageAttachment[];
  sentAt: string;
  isRead: boolean;
  readBy?: Array<{
    userId: string;
    readAt: string;
  }>;
}

export interface MessageAttachment {
  id: string;
  fileName: string;
  fileUrl: string;
  fileSize: number;
  mimeType: string;
}

export interface MessageReplyRequest {
  threadId: string;
  content: string;
  attachments?: Array<{
    fileName: string;
    fileUrl: string;
    fileSize: number;
    mimeType: string;
  }>;
}

export interface TeacherContact {
  teacherId: string;
  teacherName: string;
  subjectName?: string;
  avatar?: string;
  lastContact?: string;
  unreadCount: number;
}

// ============================================
// Notification Types
// ============================================

export interface Announcement {
  id: string;
  title: string;
  content: string;
  category: string;
  priority: 'low' | 'normal' | 'high' | 'urgent';
  targetAudience: string[];
  publishAt: string;
  expiresAt?: string;
  isPublished: boolean;
  publishedBy: string;
  publishedByName: string;
  attachmentUrl?: string;
  isRead?: boolean;
  readAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface NotificationSummary {
  total: number;
  unread: number;
  byCategory: Record<string, number>;
}

export interface AnnouncementCategory {
  id: string;
  name: string;
  code: string;
  description?: string;
  isActive: boolean;
}

export interface BroadcastRequest {
  title: string;
  content: string;
  category?: string;
  priority?: 'low' | 'normal' | 'high' | 'urgent';
  targetAudience: string[];
  publishAt?: string;
  expiresAt?: string;
  attachmentUrl?: string;
}

// ============================================
// Fee/Finance Types (Extended)
// ============================================

export interface FeeOverview {
  totalOutstanding: number;
  totalPaid: number;
  nextDueDate?: string;
  nextDueAmount?: number;
  recentPayments: PaymentSummary[];
  upcomingDues: UpcomingDue[];
}

export interface PaymentSummary {
  id: string;
  amount: number;
  paymentDate: string;
  paymentMethod: string;
  description: string;
}

export interface UpcomingDue {
  feeType: string;
  amount: number;
  dueDate: string;
  daysRemaining: number;
}

export interface FeeHistory {
  studentId: string;
  studentName: string;
  transactions: FeeTransaction[];
}

export interface FeeTransaction {
  id: string;
  type: 'charge' | 'payment' | 'discount' | 'refund' | 'adjustment';
  amount: number;
  balance: number;
  description: string;
  date: string;
  reference?: string;
}

export interface FeeReceipt {
  id: string;
  receiptNumber: string;
  studentId: string;
  studentName: string;
  amount: number;
  paymentMethod: string;
  paymentDate: string;
  description: string;
  items: FeeReceiptItem[];
  createdAt: string;
}

export interface FeeReceiptItem {
  description: string;
  amount: number;
}

export interface FeeStats {
  totalFees: number;
  totalPaid: number;
  totalDiscounts: number;
  outstandingBalance: number;
  collectionRate: number;
  overdueAmount: number;
}

// ============================================
// Staff Types (Extended)
// ============================================

export interface StaffTimeline {
  staffId: string;
  staffName: string;
  events: StaffTimelineEvent[];
}

export interface StaffTimelineEvent {
  id: string;
  eventType: string;
  title: string;
  description?: string;
  date: string;
  performedBy?: string;
  performedByName?: string;
  metadata?: Record<string, unknown>;
}

export interface BulkImportResult {
  totalRows: number;
  successful: number;
  failed: number;
  errors: Array<{
    row: number;
    field: string;
    message: string;
  }>;
  importedStaff?: Array<{
    id: string;
    staffNo: string;
    name: string;
  }>;
}

export interface BulkImportValidation {
  isValid: boolean;
  totalRows: number;
  errors: Array<{
    row: number;
    field: string;
    message: string;
  }>;
  warnings: Array<{
    row: number;
    field: string;
    message: string;
  }>;
}

export interface BulkSuspendRequest {
  staffIds: string[];
  reason: string;
  effectiveDate: string;
}

// ============================================
// Role Assignment Types
// ============================================

export interface RoleAssignment {
  id: string;
  userId: string;
  userName: string;
  roleId: string;
  roleName: string;
  roleType: string;
  assignedBy: string;
  assignedByName: string;
  assignedAt: string;
  expiresAt?: string;
  isActive: boolean;
}

export interface RoleRequest {
  id: string;
  requestType: 'assignment' | 'removal';
  userId: string;
  userName: string;
  requestedRoleId: string;
  requestedRoleName: string;
  currentRoleId?: string;
  currentRoleName?: string;
  reason: string;
  status: 'pending' | 'approved' | 'rejected';
  requestedBy: string;
  requestedByName: string;
  requestedAt: string;
  reviewedBy?: string;
  reviewedByName?: string;
  reviewedAt?: string;
  reviewNote?: string;
}

export interface RoleRequestCreate {
  userId: string;
  requestedRoleId: string;
  reason: string;
}

export interface BulkRoleAssign {
  userIds: string[];
  roleId: string;
  effectiveDate: string;
  expiresAt?: string;
}

export interface AuthorityLevel {
  roleId: string;
  roleName: string;
  level: number;
  canOverride: string[];
  canBeOverriddenBy: string[];
}

// ============================================
// Rate Limit Types
// ============================================

export interface RateLimitConfig {
  id: string;
  endpoint: string;
  limit: number;
  window: number;
  scope: 'global' | 'user' | 'ip';
  isActive: boolean;
}

export interface RateLimitStatus {
  endpoint: string;
  limit: number;
  remaining: number;
  resetAt: string;
  window: number;
}

// ============================================
// Dashboard Types
// ============================================

export interface AdminDashboardAnalytics {
  stats: {
    totalStudents: number;
    totalStaff: number;
    totalTeachers: number;
    attendanceRate: number;
    feeCollectionRate: number;
    avgGpa: number;
  };
  staffActivity: Array<{
    staffId: string;
    staffName: string;
    actions: number;
    lastActive: string;
  }>;
  syllabusProgress: {
    totalSubjects: number;
    onTrack: number;
    atRisk: number;
    delayed: number;
    averageCompletion: number;
  };
}

export interface OwnerDashboard {
  institute: {
    id: string;
    name: string;
    status: string;
  };
  stats: {
    totalStaff: number;
    totalStudents: number;
    pendingApprovals: number;
    emergencyActive: boolean;
  };
  recentApprovals: ApprovalRequest[];
  financialSummary: {
    totalRevenue: number;
    totalExpenses: number;
    netIncome: number;
  };
  alerts: DashboardAlert[];
}

export interface DashboardAlert {
  id: string;
  type: 'info' | 'warning' | 'error' | 'success';
  title: string;
  message: string;
  link?: string;
  createdAt: string;
  isRead: boolean;
}

// ============================================
// Report Types
// ============================================

export interface StaffReport {
  reportId: string;
  generatedAt: string;
  period: DateRange;
  summary: {
    totalStaff: number;
    newHires: number;
    terminations: number;
    avgTenure: number;
  };
  departments: Array<{
    departmentId: string;
    departmentName: string;
    staffCount: number;
    attendanceRate: number;
  }>;
  activities: Array<{
    staffId: string;
    staffName: string;
    activityCount: number;
  }>;
}

// ============================================
// Campus Types
// ============================================

export interface CampusDetail {
  id: string;
  name: string;
  code: string;
  address?: string;
  location?: string;
  phone?: string;
  email?: string;
  status: 'active' | 'inactive' | 'maintenance';
  studentCount: number;
  staffCount: number;
  revenue: number;
  expenses: number;
  performanceMetrics: Record<string, number>;
  headName?: string;
  createdAt: string;
}

// ============================================
// Department Management Types
// ============================================

export interface DepartmentMergeRequest {
  sourceDepartmentId: string;
  targetDepartmentId: string;
  effectiveDate: string;
  reason: string;
  staffReassignment: 'merge' | 'transfer' | 'reassign';
}

export interface DepartmentHeadAssignment {
  departmentId: string;
  headId: string;
  effectiveDate: string;
  endDate?: string;
}
/**
 * API Types for SIS Frontend
 * ===========================
 * TypeScript interfaces for all API request/response types
 * Used by API client and hooks
 */

// ============================================
// Common/Base Types
// ============================================

export interface DateRange {
  startDate?: string;
  endDate?: string;
}

export interface PaginatedRequest {
  page?: number;
  perPage?: number;
  search?: string;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

export interface ApiListResponse<T> {
  items: T[];
  total: number;
  page: number;
  perPage: number;
  totalPages: number;
}

// ============================================
// Audit & Logging Types
// ============================================

export interface AuditLog {
  id: string;
  action: string;
  entityType: string;
  entityId?: string;
  description: string;
  performedBy: string;
  performedByName: string;
  performedByRole: string;
  ipAddress?: string;
  userAgent?: string;
  metadata?: Record<string, unknown>;
  createdAt: string;
}

export interface AuditSummary {
  totalActions: number;
  actionsByType: Record<string, number>;
  topUsers: Array<{
    userId: string;
    userName: string;
    actionCount: number;
  }>;
  recentCritical: AuditLog[];
}

// ============================================
// System Health & Metrics Types
// ============================================

export interface SystemHealth {
  status: 'healthy' | 'degraded' | 'critical';
  timestamp: string;
  checks: {
    database: HealthCheck;
    cache: HealthCheck;
    storage: HealthCheck;
    email: HealthCheck;
  };
  uptime: number;
  version: string;
}

export interface HealthCheck {
  status: 'up' | 'down' | 'warning';
  responseTime?: number;
  message?: string;
  lastChecked: string;
}

export interface SystemMetrics {
  cpu: MetricData;
  memory: MetricData;
  disk: MetricData;
  network: NetworkMetrics;
  requests: RequestMetrics;
}

export interface MetricData {
  usage: number;
  total: number;
  free: number;
  unit: string;
}

export interface NetworkMetrics {
  bytesIn: number;
  bytesOut: number;
  connections: number;
}

export interface RequestMetrics {
  total: number;
  success: number;
  error: number;
  avgResponseTime: number;
}

// ============================================
// Approval & Request Types
// ============================================

export interface ApprovalRequest {
  id: string;
  requestType: string;
  requestTypeDisplay: string;
  requestedBy: string;
  requesterName: string;
  requesterRole: string;
  targetDescription: string;
  targetType?: string;
  requestData?: Record<string, unknown>;
  reason: string;
  status: 'pending' | 'approved' | 'rejected' | 'cancelled';
  priority: 'low' | 'medium' | 'high' | 'critical';
  createdAt: string;
  reviewedBy?: string;
  reviewedByName?: string;
  reviewNote?: string;
  reviewedAt?: string;
  metadata?: Record<string, unknown>;
}

export interface ApprovalDecision {
  decision: 'approve' | 'reject';
  note?: string;
}

export interface ApprovalRequestCreate {
  requestType: string;
  targetDescription: string;
  reason: string;
  priority?: 'low' | 'medium' | 'high' | 'critical';
  metadata?: Record<string, unknown>;
}

// ============================================
// Emergency Control Types
// ============================================

export interface EmergencyStatus {
  isActive: boolean;
  frozenFinancial: boolean;
  suspendedLeadership: boolean;
  disabledRoleChanges: boolean;
  lockedExamModifications: boolean;
  disabledNotifications: boolean;
  activatedBy?: string;
  activatedByName?: string;
  activatedAt?: string;
  reason?: string;
  controls: EmergencyControl[];
}

export interface EmergencyControl {
  id: string;
  name: string;
  description: string;
  isActive: boolean;
  activatedAt?: string;
  activatedBy?: string;
}

export interface EmergencyAction {
  action: 'freeze' | 'unfreeze' | 'suspend' | 'resume' | 'disable' | 'enable' | 'lock' | 'unlock';
  target: string;
  reason: string;
  scope?: 'institute' | 'campus' | 'department';
}

// ============================================
// Policy Types
// ============================================

export interface Policy {
  id: string;
  name: string;
  code: string;
  description?: string;
  content: string;
  policyType: string;
  effectiveFrom: string;
  effectiveTo?: string;
  isActive: boolean;
  requiresAcknowledgment: boolean;
  createdBy: string;
  createdByName: string;
  createdAt: string;
  updatedAt: string;
  acknowledgmentCount?: number;
}

export interface PolicyCreate {
  name: string;
  code: string;
  description?: string;
  content: string;
  policyType: string;
  effectiveFrom: string;
  effectiveTo?: string;
  requiresAcknowledgment?: boolean;
}

export interface PolicyAcknowledgment {
  policyId: string;
  userId: string;
  userName: string;
  acknowledgedAt: string;
}

// ============================================
// Export Types
// ============================================

export interface ExportFormat {
  id: string;
  name: string;
  extension: string;
  mimeType: string;
  description?: string;
  isActive: boolean;
}

export interface ExportRequest {
  format: string;
  entityType: string;
  filters?: Record<string, unknown>;
  dateRange?: DateRange;
  includeHeaders?: boolean;
  columns?: string[];
}

export interface ExportResult {
  id: string;
  fileName: string;
  fileUrl: string;
  format: string;
  status: 'pending' | 'processing' | 'completed' | 'failed';
  recordCount?: number;
  fileSize?: number;
  createdAt: string;
  completedAt?: string;
  errorMessage?: string;
}

// ============================================
// Analytics Types
// ============================================

export interface EnrollmentAnalytics {
  totalStudents: number;
  newEnrollments: number;
  withdrawals: number;
  retentionRate: number;
  byGrade: Array<{
    gradeId: string;
    gradeName: string;
    count: number;
    trend: number;
  }>;
  byGender: Record<string, number>;
  trends: Array<{
    period: string;
    enrollments: number;
    withdrawals: number;
  }>;
}

export interface AttendanceAnalytics {
  overallRate: number;
  byGrade: Array<{
    gradeId: string;
    gradeName: string;
    rate: number;
    present: number;
    absent: number;
    late: number;
  }>;
  trends: Array<{
    date: string;
    rate: number;
  }>;
  topAbsentees: Array<{
    studentId: string;
    studentName: string;
    absences: number;
  }>;
}

export interface AssignmentAnalytics {
  totalAssignments: number;
  submissionRate: number;
  averageScore: number;
  bySubject: Array<{
    subjectId: string;
    subjectName: string;
    count: number;
    avgScore: number;
  }>;
  overdueStats: {
    totalOverdue: number;
    byPriority: Record<string, number>;
  };
}

export interface AcademicAnalytics {
  averageGpa: number;
  passRate: number;
  distinctionRate: number;
  bySubject: Array<{
    subjectId: string;
    subjectName: string;
    averageScore: number;
    passRate: number;
  }>;
  gradeDistribution: Record<string, number>;
  trends: Array<{
    period: string;
    avgGpa: number;
    passRate: number;
  }>;
}

export interface FinancialAnalytics {
  totalRevenue: number;
  totalExpenses: number;
  netIncome: number;
  collectionRate: number;
  outstandingAmount: number;
  revenueByCategory: Array<{
    category: string;
    amount: number;
    percentage: number;
  }>;
  trends: Array<{
    period: string;
    revenue: number;
    expenses: number;
  }>;
}

export interface StaffAnalytics {
  totalStaff: number;
  byDepartment: Array<{
    departmentId: string;
    departmentName: string;
    count: number;
  }>;
  byEmploymentType: Record<string, number>;
  attendanceRate: number;
  activityTimeline: Array<{
    date: string;
    actions: number;
  }>;
}

export interface StudentAnalytics {
  totalStudents: number;
  byGrade: Array<{
    gradeId: string;
    gradeName: string;
    count: number;
  }>;
  byStatus: Record<string, number>;
  averageAttendance: number;
  averageGpa: number;
}

export interface PerformanceAnalytics {
  metrics: Array<{
    metricName: string;
    current: number;
    target: number;
    trend: number;
  }>;
  comparisons: Array<{
    campusId: string;
    campusName: string;
    score: number;
  }>;
}

// ============================================
// Syllabus Types
// ============================================

export interface AcademicYear {
  id: string;
  name: string;
  code: string;
  startDate: string;
  endDate: string;
  isCurrent: boolean;
  isCompleted: boolean;
  description?: string;
  createdAt: string;
  updatedAt: string;
}

export interface AcademicYearCreate {
  name: string;
  code: string;
  startDate: string;
  endDate: string;
  description?: string;
}

export interface Grade {
  id: string;
  yearId: string;
  yearName: string;
  name: string;
  code: string;
  level: number;
  description?: string;
  isActive: boolean;
  studentCount?: number;
  createdAt: string;
  updatedAt: string;
}

export interface GradeCreate {
  yearId: string;
  name: string;
  code: string;
  level: number;
  description?: string;
}

export interface Subject {
  id: string;
  gradeId: string;
  gradeName: string;
  name: string;
  code: string;
  description?: string;
  credits?: number;
  isMandatory: boolean;
  isActive: boolean;
  teachers: SubjectTeacher[];
  chapterCount?: number;
  createdAt: string;
  updatedAt: string;
}

export interface SubjectCreate {
  gradeId: string;
  name: string;
  code: string;
  description?: string;
  credits?: number;
  isMandatory?: boolean;
}

export interface SubjectTeacher {
  teacherId: string;
  teacherName: string;
  isPrimary: boolean;
  assignedAt: string;
}

export interface AssignTeacherRequest {
  subjectId: string;
  teacherId: string;
  isPrimary?: boolean;
}

export interface Chapter {
  id: string;
  subjectId: string;
  subjectName: string;
  name: string;
  code?: string;
  description?: string;
  orderIndex: number;
  estimatedHours: number;
  isActive: boolean;
  topicCount?: number;
  completedTopics?: number;
  completionPercentage?: number;
  createdAt: string;
  updatedAt: string;
}

export interface ChapterCreate {
  subjectId: string;
  name: string;
  code?: string;
  description?: string;
  orderIndex: number;
  estimatedHours?: number;
}

export interface Topic {
  id: string;
  chapterId: string;
  chapterName: string;
  name: string;
  description?: string;
  orderIndex: number;
  estimatedMinutes: number;
  learningObjectives?: string[];
  resources?: TopicResource[];
  isActive: boolean;
  status: 'pending' | 'in_progress' | 'completed';
  completedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface TopicCreate {
  chapterId: string;
  name: string;
  description?: string;
  orderIndex: number;
  estimatedMinutes?: number;
  learningObjectives?: string[];
}

export interface TopicResource {
  id: string;
  resourceType: string;
  title: string;
  url?: string;
  fileUrl?: string;
  description?: string;
}

export interface TopicReorderRequest {
  topicId: string;
  newOrderIndex: number;
}

export interface TopicProgress {
  topicId: string;
  status: 'pending' | 'in_progress' | 'completed';
  completedAt?: string;
  notes?: string;
  evidenceUrls?: string[];
}

export interface SyllabusProgress {
  subjectId: string;
  subjectName: string;
  totalTopics: number;
  completedTopics: number;
  inProgressTopics: number;
  pendingTopics: number;
  completionPercentage: number;
  chapters: ChapterProgress[];
}

export interface ChapterProgress {
  chapterId: string;
  chapterName: string;
  totalTopics: number;
  completedTopics: number;
  completionPercentage: number;
  topics: TopicProgressSummary[];
}

export interface TopicProgressSummary {
  topicId: string;
  topicName: string;
  status: string;
  completedAt?: string;
}

export interface ClassSyllabusProgress {
  classId: string;
  className: string;
  subjectId: string;
  subjectName: string;
  teacherId: string;
  teacherName: string;
  totalTopics: number;
  completedTopics: number;
  completionPercentage: number;
  lastUpdated: string;
  isOnTrack: boolean;
  expectedCompletion: string;
  actualProgress: number;
}

// ============================================
// Teaching Log Types
// ============================================

export interface TeachingLog {
  id: string;
  teacherId: string;
  teacherName: string;
  classId: string;
  className: string;
  subjectId: string;
  subjectName: string;
  topicId?: string;
  topicName?: string;
  date: string;
  startTime: string;
  endTime: string;
  duration: number;
  content: string;
  notes?: string;
  homework?: string;
  resources?: string[];
  attendanceCount?: number;
  studentCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface TeachingLogCreate {
  classId: string;
  subjectId: string;
  topicId?: string;
  date: string;
  startTime: string;
  endTime: string;
  content: string;
  notes?: string;
  homework?: string;
  resources?: string[];
}

export interface WeeklyReport {
  weekStart: string;
  weekEnd: string;
  totalLogs: number;
  totalHours: number;
  subjects: Array<{
    subjectId: string;
    subjectName: string;
    hours: number;
    logs: number;
  }>;
  dailyBreakdown: Array<{
    date: string;
    hours: number;
    logs: number;
  }>;
}

// ============================================
// Syllabus Monitoring Types
// ============================================

export interface MonitoringOverview {
  totalSubjects: number;
  activeSubjects: number;
  onTrackCount: number;
  atRiskCount: number;
  delayedCount: number;
  averageCompletion: number;
  alerts: SyllabusAlert[];
}

export interface SyllabusAlert {
  id: string;
  alertType: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  message: string;
  classId?: string;
  className?: string;
  subjectId?: string;
  subjectName?: string;
  teacherId?: string;
  teacherName?: string;
  createdAt: string;
  isRead: boolean;
}

export interface TeacherSyllabusProgress {
  teacherId: string;
  teacherName: string;
  subjects: Array<{
    subjectId: string;
    subjectName: string;
    classes: Array<{
      classId: string;
      className: string;
      completionPercentage: number;
      isOnTrack: boolean;
    }>;
  }>;
}

export interface SyllabusDelay {
  id: string;
  classId: string;
  className: string;
  subjectId: string;
  subjectName: string;
  teacherId: string;
  teacherName: string;
  delayDays: number;
  affectedTopics: number;
  reason?: string;
  mitigationPlan?: string;
  reportedAt: string;
  status: 'open' | 'mitigated' | 'escalated';
}

// ============================================
// Exam Alignment Types
// ============================================

export interface ExamAlignment {
  examId: string;
  examName: string;
  subjectAlignments: SubjectAlignment[];
  overallReadiness: number;
  riskAreas: string[];
}

export interface SubjectAlignment {
  subjectId: string;
  subjectName: string;
  syllabusCoverage: number;
  topicsCovered: number;
  totalTopics: number;
  readiness: 'ready' | 'at_risk' | 'not_ready';
  gaps: string[];
}

// ============================================
// Leave Request Types
// ============================================

export interface LeaveRequest {
  id: string;
  studentId: string;
  studentName: string;
  requesterId: string;
  requesterName: string;
  requesterType: 'student' | 'parent';
  leaveType: string;
  leaveTypeName: string;
  startDate: string;
  endDate: string;
  days: number;
  reason: string;
  status: 'pending' | 'approved' | 'rejected';
  approvedBy?: string;
  approvedByName?: string;
  approvalNote?: string;
  attachmentUrl?: string;
  createdAt: string;
  updatedAt: string;
}

export interface LeaveRequestCreate {
  studentId: string;
  leaveType: string;
  startDate: string;
  endDate: string;
  reason: string;
  attachmentUrl?: string;
}

export interface LeaveType {
  id: string;
  name: string;
  code: string;
  description?: string;
  maxDays?: number;
  requiresApproval: boolean;
  isActive: boolean;
}

// ============================================
// Document Types
// ============================================

export interface StudentDocument {
  id: string;
  studentId: string;
  studentName: string;
  documentType: string;
  documentTypeName: string;
  title: string;
  description?: string;
  fileUrl: string;
  fileName: string;
  fileSize: number;
  mimeType: string;
  uploadedBy: string;
  uploadedByName: string;
  uploadedAt: string;
  isConfidential: boolean;
}

export interface DocumentType {
  id: string;
  name: string;
  code: string;
  description?: string;
  isConfidential: boolean;
  requiresApproval: boolean;
  isActive: boolean;
}

export interface DocumentUploadRequest {
  studentId: string;
  documentType: string;
  title: string;
  description?: string;
  fileUrl: string;
  fileName: string;
  fileSize: number;
  mimeType: string;
  isConfidential?: boolean;
}

// ============================================
// Behavior Types
// ============================================

export interface BehaviorReport {
  id: string;
  studentId: string;
  studentName: string;
  incidentType: string;
  incidentTypeName: string;
  category: 'positive' | 'negative' | 'neutral';
  severity: 'low' | 'medium' | 'high' | 'critical';
  title: string;
  description: string;
  location?: string;
  incidentDate: string;
  reportedBy: string;
  reportedByName: string;
  witnesses?: string[];
  action?: string;
  actionTaken?: string;
  parentNotified: boolean;
  parentNotifiedAt?: string;
  isResolved: boolean;
  resolvedAt?: string;
  points: number;
  createdAt: string;
}

export interface BehaviorSummary {
  studentId: string;
  studentName: string;
  totalPoints: number;
  positiveCount: number;
  negativeCount: number;
  thisMonth: {
    points: number;
    incidents: number;
  };
  recentIncidents: BehaviorReport[];
  rewards: BehaviorReward[];
}

export interface BehaviorReward {
  id: string;
  studentId: string;
  rewardType: string;
  rewardTypeName: string;
  title: string;
  description?: string;
  points: number;
  awardedBy: string;
  awardedByName: string;
  awardedAt: string;
}

export interface BehaviorCategory {
  id: string;
  name: string;
  code: string;
  category: 'positive' | 'negative' | 'neutral';
  defaultPoints: number;
  description?: string;
  isActive: boolean;
}

// ============================================
// Message Types
// ============================================

export interface MessageThread {
  id: string;
  subject: string;
  participantCount: number;
  participants: MessageParticipant[];
  lastMessage: MessageSummary;
  unreadCount: number;
  isGroup: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface MessageParticipant {
  userId: string;
  userName: string;
  userRole: string;
  avatar?: string;
  isOnline?: boolean;
}

export interface MessageSummary {
  id: string;
  senderId: string;
  senderName: string;
  content: string;
  sentAt: string;
  hasAttachment: boolean;
}

export interface Message {
  id: string;
  threadId: string;
  senderId: string;
  senderName: string;
  senderRole: string;
  content: string;
  attachments?: MessageAttachment[];
  sentAt: string;
  isRead: boolean;
  readBy?: Array<{
    userId: string;
    readAt: string;
  }>;
}

export interface MessageAttachment {
  id: string;
  fileName: string;
  fileUrl: string;
  fileSize: number;
  mimeType: string;
}

export interface MessageReplyRequest {
  threadId: string;
  content: string;
  attachments?: Array<{
    fileName: string;
    fileUrl: string;
    fileSize: number;
    mimeType: string;
  }>;
}

export interface TeacherContact {
  teacherId: string;
  teacherName: string;
  subjectName?: string;
  avatar?: string;
  lastContact?: string;
  unreadCount: number;
}

// ============================================
// Notification Types
// ============================================

export interface Announcement {
  id: string;
  title: string;
  content: string;
  category: string;
  priority: 'low' | 'normal' | 'high' | 'urgent';
  targetAudience: string[];
  publishAt: string;
  expiresAt?: string;
  isPublished: boolean;
  publishedBy: string;
  publishedByName: string;
  attachmentUrl?: string;
  isRead?: boolean;
  readAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface NotificationSummary {
  total: number;
  unread: number;
  byCategory: Record<string, number>;
}

export interface AnnouncementCategory {
  id: string;
  name: string;
  code: string;
  description?: string;
  isActive: boolean;
}

export interface BroadcastRequest {
  title: string;
  content: string;
  category?: string;
  priority?: 'low' | 'normal' | 'high' | 'urgent';
  targetAudience: string[];
  publishAt?: string;
  expiresAt?: string;
  attachmentUrl?: string;
}

export interface NotificationSendRequest {
  title: string;
  message: string;
  recipients: string[];
  sendEmail?: boolean;
  sendPush?: boolean;
}

// ============================================
// Fee/Finance Types (Extended)
// ============================================

export interface FeeOverview {
  totalOutstanding: number;
  totalPaid: number;
  nextDueDate?: string;
  nextDueAmount?: number;
  recentPayments: PaymentSummary[];
  upcomingDues: UpcomingDue[];
}

export interface PaymentSummary {
  id: string;
  amount: number;
  paymentDate: string;
  paymentMethod: string;
  description: string;
}

export interface UpcomingDue {
  feeType: string;
  amount: number;
  dueDate: string;
  daysRemaining: number;
}

export interface FeeHistory {
  studentId: string;
  studentName: string;
  transactions: FeeTransaction[];
}

export interface FeeTransaction {
  id: string;
  type: 'charge' | 'payment' | 'discount' | 'refund' | 'adjustment';
  amount: number;
  balance: number;
  description: string;
  date: string;
  reference?: string;
}

export interface FeeReceipt {
  id: string;
  receiptNumber: string;
  studentId: string;
  studentName: string;
  amount: number;
  paymentMethod: string;
  paymentDate: string;
  description: string;
  items: FeeReceiptItem[];
  createdAt: string;
}

export interface FeeReceiptItem {
  description: string;
  amount: number;
}

export interface FeeStats {
  totalFees: number;
  totalPaid: number;
  totalDiscounts: number;
  outstandingBalance: number;
  collectionRate: number;
  overdueAmount: number;
}

// ============================================
// Staff Types (Extended)
// ============================================

export interface StaffMember {
  id: string;
  employee_id: string;
  first_name: string;
  last_name: string;
  full_name: string;
  email: string;
  phone?: string;
  department_id?: string;
  department_name?: string;
  designation_id?: string;
  designation_name?: string;
  photo_url?: string;
  status: string;
  account_status?: string;
  joining_date?: string;
  roles?: any;
  employment_type?: string;
  emergency_contact_name?: string;
  emergency_contact_phone?: string;
  emergency_contact_relationship?: string;
  // Aliases for backward compat
  staffId?: string;
  fullName?: string;
  firstName?: string;
  lastName?: string;
  departmentId?: string;
  departmentName?: string;
  position?: string;
  joinDate?: string;
  photoUrl?: string;
  employmentType?: string;
}

export interface StaffCreate {
  first_name: string;
  last_name: string;
  email: string;
  phone?: string;
  department_id?: string;
  designation_id?: string;
  roles: string[];
  employment_type?: string;
  emergency_contact_name?: string;
  emergency_contact_phone?: string;
  emergency_contact_relationship?: string;
}

export interface StaffInvitation {
  id: string;
  staffId: string;
  email: string;
  invitationToken: string;
  expiresAt: string;
  status: 'pending' | 'accepted' | 'expired';
  invitedBy: string;
  invitedAt: string;
}

export interface StaffTimeline {
  staffId: string;
  staffName: string;
  events: StaffTimelineEvent[];
}

export interface StaffTimelineEvent {
  id: string;
  eventType: string;
  title: string;
  description?: string;
  date: string;
  performedBy?: string;
  performedByName?: string;
  metadata?: Record<string, unknown>;
}

export interface BulkImportResult {
  totalRows: number;
  successful: number;
  failed: number;
  errors: Array<{
    row: number;
    field: string;
    message: string;
  }>;
  importedStaff?: Array<{
    id: string;
    staffNo: string;
    name: string;
  }>;
}

export interface BulkImportValidation {
  isValid: boolean;
  totalRows: number;
  errors: Array<{
    row: number;
    field: string;
    message: string;
  }>;
  warnings: Array<{
    row: number;
    field: string;
    message: string;
  }>;
}

export interface BulkSuspendRequest {
  staffIds: string[];
  reason: string;
  effectiveDate: string;
}

// ============================================
// Role Assignment Types
// ============================================

export interface RoleAssignment {
  id: string;
  userId: string;
  userName: string;
  roleId: string;
  roleName: string;
  roleType: string;
  assignedBy: string;
  assignedByName: string;
  assignedAt: string;
  expiresAt?: string;
  isActive: boolean;
}

export interface RoleRequest {
  id: string;
  requestType: 'assignment' | 'removal';
  userId: string;
  userName: string;
  requestedRoleId: string;
  requestedRoleName: string;
  currentRoleId?: string;
  currentRoleName?: string;
  reason: string;
  status: 'pending' | 'approved' | 'rejected';
  requestedBy: string;
  requestedByName: string;
  requestedAt: string;
  reviewedBy?: string;
  reviewedByName?: string;
  reviewedAt?: string;
  reviewNote?: string;
}

export interface RoleRequestCreate {
  userId: string;
  requestedRoleId: string;
  reason: string;
}

export interface BulkRoleAssign {
  userIds: string[];
  roleId: string;
  effectiveDate: string;
  expiresAt?: string;
}

export interface AuthorityLevel {
  roleId: string;
  roleName: string;
  level: number;
  canOverride: string[];
  canBeOverriddenBy: string[];
}

// ============================================
// Rate Limit Types
// ============================================

export interface RateLimitConfig {
  id: string;
  endpoint: string;
  limit: number;
  window: number;
  scope: 'global' | 'user' | 'ip';
  isActive: boolean;
}

export interface RateLimitStatus {
  endpoint: string;
  limit: number;
  remaining: number;
  resetAt: string;
  window: number;
}

// ============================================
// Dashboard Types
// ============================================

export interface DashboardStats {
  totalStaff: number;
  totalStudents?: number;
  activeTeachers?: number;
  activeSubAdmins?: number;
  pendingApprovals: number;
  pendingInvitations?: number;
  suspendedAccounts?: number;
  financialAdmins?: number;
  examAdmins?: number;
}

export interface ActivityItem {
  id: string;
  activityType: string;
  description: string;
  staffName?: string;
  performedByName?: string;
  performedBy?: string;
  createdAt: string;
}

export interface AdminDashboardAnalytics {
  stats: {
    totalStudents: number;
    totalStaff: number;
    totalTeachers: number;
    attendanceRate: number;
    feeCollectionRate: number;
    avgGpa: number;
  };
  staffActivity: Array<{
    staffId: string;
    staffName: string;
    actions: number;
    lastActive: string;
  }>;
  syllabusProgress: {
    totalSubjects: number;
    onTrack: number;
    atRisk: number;
    delayed: number;
    averageCompletion: number;
  };
}

export interface OwnerDashboard {
  institute: {
    id: string;
    name: string;
    status: string;
  };
  stats: {
    totalStaff: number;
    totalStudents: number;
    pendingApprovals: number;
    emergencyActive: boolean;
  };
  recentApprovals: ApprovalRequest[];
  financialSummary: {
    totalRevenue: number;
    totalExpenses: number;
    netIncome: number;
  };
  alerts: DashboardAlert[];
}

export interface DashboardAlert {
  id: string;
  type: 'info' | 'warning' | 'error' | 'success';
  title: string;
  message: string;
  link?: string;
  createdAt: string;
  isRead: boolean;
}

// ============================================
// Report Types
// ============================================

export interface StaffReport {
  reportId: string;
  generatedAt: string;
  period: DateRange;
  summary: {
    totalStaff: number;
    newHires: number;
    terminations: number;
    avgTenure: number;
  };
  departments: Array<{
    departmentId: string;
    departmentName: string;
    staffCount: number;
    attendanceRate: number;
  }>;
  activities: Array<{
    staffId: string;
    staffName: string;
    activityCount: number;
  }>;
}

// ============================================
// Campus Types
// ============================================

export interface CampusDetail {
  id: string;
  name: string;
  code: string;
  address?: string;
  location?: string;
  phone?: string;
  email?: string;
  status: 'active' | 'inactive' | 'maintenance';
  studentCount: number;
  staffCount: number;
  revenue: number;
  expenses: number;
  performanceMetrics: Record<string, number>;
  headName?: string;
  createdAt: string;
}

// ============================================
// Department Management Types
// ============================================

export interface DepartmentMergeRequest {
  sourceDepartmentId: string;
  targetDepartmentId: string;
  effectiveDate: string;
  reason: string;
  staffReassignment: 'merge' | 'transfer' | 'reassign';
}

export interface DepartmentHeadAssignment {
  departmentId: string;
  headId: string;
  effectiveDate: string;
  endDate?: string;
}

// ============================================
// Super Admin / SaaS Types
// ============================================

export interface Tenant {
  id: string;
  name: string;
  domain: string;
  ownerEmail: string;
  plan: 'Free' | 'Starter' | 'Professional' | 'Enterprise';
  students: number;
  staff: number;
  status: 'Active' | 'Trial' | 'Suspended' | 'Deleted';
  createdAt: string;
  lastActivity: string;
  subscription?: Subscription;
}

export interface TenantCreate {
  name: string;
  domain?: string;
  subdomain?: string;
  ownerEmail?: string;
  owner_name?: string;
  contact_email?: string;
  plan?: string;
  plan_id?: string;
  country?: string;
  timezone?: string;
}

export interface Subscription {
  id: string;
  tenantId: string;
  plan: 'Free' | 'Starter' | 'Professional' | 'Enterprise';
  status: 'active' | 'cancelled' | 'past_due' | 'trialing';
  currentPeriodStart: string;
  currentPeriodEnd: string;
  cancelAtPeriodEnd: boolean;
  trialEnd?: string;
}

export interface SystemEvent {
  id: string;
  action: string;
  detail: string;
  tenant?: string;
  target?: string;
  actor: string;
  ip?: string;
  type: 'info' | 'success' | 'warning' | 'error';
  createdAt: string;
}

export interface ImpersonationSession {
  id: string;
  requestedBy: string;
  targetUser: string;
  targetEmail: string;
  tenant: string;
  reason: string;
  duration: string;
  status: 'Active' | 'Expired';
  startedAt: string;
  endedAt?: string;
}
