// ============================================
// My School Overview Dashboard Types
// ============================================

// Widget system
export type WidgetId =
  | 'kpi-students'
  | 'kpi-attendance'
  | 'kpi-fees'
  | 'kpi-atrisk'
  | 'attendance-heatmap'
  | 'pending-approvals'
  | 'financial-snapshot'
  | 'academic-performance'
  | 'ai-insights'
  | 'activity-feed'
  | 'quick-actions'
  | 'enrollment-funnel'
  | 'behavior-trends'
  | 'transport-alerts'
  | 'library-summary'
  | 'cafeteria-overview';

export interface WidgetConfig {
  id: WidgetId;
  title: string;
  description: string;
  category: 'kpi' | 'core' | 'intelligence' | 'optional';
  requiredPermission?: string; // e.g., 'finance.read', 'attendance.read'
  defaultVisible: boolean;
  minWidth: 1 | 2 | 3 | 4;
  defaultWidth: 1 | 2 | 3 | 4;
}

export interface WidgetLayoutItem {
  widgetId: WidgetId;
  order: number;
  visible: boolean;
  width: 1 | 2 | 3 | 4;
}

export interface DashboardPreferences {
  layout: WidgetLayoutItem[];
  rightSidebarOpen: boolean;
  theme: 'dark' | 'light';
}

// KPI Data
export interface KPIData {
  totalStudents: number;
  studentChangeThisMonth: number;
  studentSparkline: number[];
  todayAttendancePercent: number;
  attendanceByGrade: { grade: string; percent: number }[];
  attendanceByCampus: { campus: string; percent: number }[];
  feeCollected: number;
  feeTarget: number;
  feeCollectionPercent: number;
  atRiskStudents: number;
  atRiskBreakdown: { level: 'critical' | 'warning' | 'watch'; count: number }[];
}

// Attendance Heatmap
export interface AttendanceHeatmapDay {
  date: string; // ISO date
  totalStudents: number;
  presentCount: number;
  absentCount: number;
  lateCount: number;
  attendancePercent: number;
}

// Approval
export interface DashboardApproval {
  id: string;
  type: string;
  description: string;
  requestedBy: string;
  requestedByRole: string;
  requestedAt: string;
  priority: 'low' | 'medium' | 'high' | 'urgent';
  status: 'pending' | 'approved' | 'rejected';
}

// Financial Snapshot
export interface FinancialSnapshot {
  totalPaid: number;
  totalOutstanding: number;
  paidPercent: number;
  topDelinquent: { familyId: string; anonymizedName: string; amount: number; privacyFlag: boolean }[];
  donutData: { name: string; value: number; color: string }[];
}

// Academic Performance
export interface AcademicSnapshot {
  schoolWideGPA: number;
  masteryScore: number;
  bySubject: { subject: string; averageScore: number }[];
  topClasses: { className: string; averageScore: number }[];
  bottomClasses: { className: string; averageScore: number }[];
}

// AI Insights
export interface AIInsight {
  id: string;
  type: 'dropout_risk' | 'behavior_alert' | 'fee_reminder' | 'performance' | 'general';
  severity: 'info' | 'warning' | 'critical';
  title: string;
  description: string;
  actionLabel?: string;
  actionRoute?: string;
  createdAt: string;
}

// Activity Feed
export interface ActivityFeedItem {
  id: string;
  type: 'attendance' | 'payment' | 'admission' | 'grade' | 'behavior' | 'system' | 'approval';
  message: string;
  actor: string;
  timestamp: string;
  route?: string;
  icon?: string;
}

// Enrollment Funnel
export interface EnrollmentFunnelData {
  stage: string;
  count: number;
  color: string;
}

// Behavior Trends
export interface BehaviorTrendPoint {
  week: string;
  positiveCount: number;
  negativeCount: number;
}

// Today's Agenda
export interface AgendaItem {
  id: string;
  time: string;
  title: string;
  type: 'meeting' | 'event' | 'deadline' | 'reminder';
  location?: string;
}

// Sidebar navigation item
export interface SidebarNavItem {
  id: string;
  label: string;
  icon: string;
  route: string;
  badge?: number;
  children?: SidebarNavItem[];
  requiredPermission?: string;
  highlighted?: boolean;
  dividerAfter?: boolean;
}

// Dashboard term/day info
export interface SchoolTermInfo {
  termName: string;
  dayNumber: number;
  academicYear: string;
}

// Sync status
export interface SyncStatus {
  lastSync: string; // ISO timestamp
  online: boolean;
  uptime: number; // percentage
}
