import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '../services/api';
import type {
  KPIData,
  AttendanceHeatmapDay,
  DashboardApproval,
  FinancialSnapshot,
  AcademicSnapshot,
  AIInsight,
  ActivityFeedItem,
  EnrollmentFunnelData,
  BehaviorTrendPoint,
  AgendaItem,
  SchoolTermInfo,
  SyncStatus,
} from '../types/dashboard';

// ============================================
// API Functions (with mock fallback)
// ============================================

// Helper: try real API, fall back to mock data if endpoint doesn't exist yet
async function fetchOrMock<T>(url: string, mockData: T, params?: Record<string, unknown>): Promise<T> {
  try {
    const response = await apiClient.get(url, { params });
    return response.data;
  } catch {
    // API endpoints not yet implemented — return mock data
    return mockData;
  }
}

// Forward-declared so they can be referenced before the const block below
let MOCK_KPI_REF: KPIData;
let MOCK_HEATMAP_REF: AttendanceHeatmapDay[];
let MOCK_APPROVALS_REF: DashboardApproval[];
let MOCK_FINANCIAL_REF: FinancialSnapshot;
let MOCK_ACADEMIC_REF: AcademicSnapshot;
let MOCK_AI_INSIGHTS_REF: AIInsight[];
let MOCK_ACTIVITY_REF: ActivityFeedItem[];
let MOCK_ENROLLMENT_FUNNEL_REF: EnrollmentFunnelData[];
let MOCK_BEHAVIOR_TRENDS_REF: BehaviorTrendPoint[];
let MOCK_AGENDA_REF: AgendaItem[];
let MOCK_TERM_REF: SchoolTermInfo;

const dashboardApi = {
  getKPIData: (): Promise<KPIData> =>
    fetchOrMock('dashboard/kpi', MOCK_KPI_REF),

  getAttendanceHeatmap: (days: number = 30): Promise<AttendanceHeatmapDay[]> =>
    fetchOrMock('dashboard/attendance-heatmap', MOCK_HEATMAP_REF, { days }),

  getPendingApprovals: (): Promise<DashboardApproval[]> =>
    fetchOrMock('dashboard/approvals/pending', MOCK_APPROVALS_REF),

  approveRequest: async (id: string, reason: string): Promise<void> => {
    try { await apiClient.post(`dashboard/approvals/${id}/approve`, { reason }); } catch { /* mock */ }
  },

  denyRequest: async (id: string, reason: string): Promise<void> => {
    try { await apiClient.post(`dashboard/approvals/${id}/deny`, { reason }); } catch { /* mock */ }
  },

  bulkApprove: async (ids: string[], reason: string): Promise<void> => {
    try { await apiClient.post('dashboard/approvals/bulk-approve', { ids, reason }); } catch { /* mock */ }
  },

  getFinancialSnapshot: (): Promise<FinancialSnapshot> =>
    fetchOrMock('dashboard/finance-snapshot', MOCK_FINANCIAL_REF),

  getAcademicSnapshot: (): Promise<AcademicSnapshot> =>
    fetchOrMock('dashboard/academic-snapshot', MOCK_ACADEMIC_REF),

  getAIInsights: (): Promise<AIInsight[]> =>
    fetchOrMock('dashboard/ai-insights', MOCK_AI_INSIGHTS_REF),

  getActivityFeed: (limit: number = 50): Promise<ActivityFeedItem[]> =>
    fetchOrMock('dashboard/activity-feed', MOCK_ACTIVITY_REF, { limit }),

  getEnrollmentFunnel: (): Promise<EnrollmentFunnelData[]> =>
    fetchOrMock('dashboard/enrollment-funnel', MOCK_ENROLLMENT_FUNNEL_REF),

  getBehaviorTrends: (): Promise<BehaviorTrendPoint[]> =>
    fetchOrMock('dashboard/behavior-trends', MOCK_BEHAVIOR_TRENDS_REF),

  getTodayAgenda: (): Promise<AgendaItem[]> =>
    fetchOrMock('dashboard/today-agenda', MOCK_AGENDA_REF),

  getTermInfo: (): Promise<SchoolTermInfo> =>
    fetchOrMock('dashboard/term-info', MOCK_TERM_REF),

  // Sync status: try real API, fall back to stable data
  getSyncStatus: (): Promise<SyncStatus> =>
    fetchOrMock('dashboard/sync-status', {
      lastSync: new Date().toISOString(),
      online: true,
      uptime: 99.9,
    }),

  saveLayoutPreferences: async (layout: unknown): Promise<void> => {
    try { await apiClient.put('dashboard/preferences/layout', layout); } catch { /* mock */ }
  },
};

// ============================================
// Mock Data (for development / offline fallback)
// ============================================

const generateSparkline = (): number[] =>
  Array.from({ length: 12 }, () => Math.floor(1180 + Math.random() * 80));

// Assign forward references so fetchOrMock can access them
const MOCK_KPI: KPIData = MOCK_KPI_REF = {
  totalStudents: 1248,
  studentChangeThisMonth: 12,
  studentSparkline: generateSparkline(),
  todayAttendancePercent: 96.8,
  attendanceByGrade: [
    { grade: 'Grade 1', percent: 98.1 },
    { grade: 'Grade 2', percent: 97.3 },
    { grade: 'Grade 3', percent: 95.5 },
    { grade: 'Grade 4', percent: 96.2 },
    { grade: 'Grade 5', percent: 97.8 },
    { grade: 'Grade 6', percent: 94.9 },
    { grade: 'Grade 7', percent: 96.1 },
    { grade: 'Grade 8', percent: 95.7 },
    { grade: 'Grade 9', percent: 97.0 },
    { grade: 'Grade 10', percent: 96.4 },
  ],
  attendanceByCampus: [
    { campus: 'Main Campus', percent: 97.2 },
    { campus: 'West Campus', percent: 95.8 },
  ],
  feeCollected: 245000,
  feeTarget: 298000,
  feeCollectionPercent: 82.2,
  atRiskStudents: 18,
  atRiskBreakdown: [
    { level: 'critical', count: 4 },
    { level: 'warning', count: 8 },
    { level: 'watch', count: 6 },
  ],
};

const generateHeatmapDays = (): AttendanceHeatmapDay[] => {
  const days: AttendanceHeatmapDay[] = [];
  const now = new Date();
  for (let i = 29; i >= 0; i--) {
    const d = new Date(now);
    d.setDate(d.getDate() - i);
    const isWeekend = d.getDay() === 0 || d.getDay() === 6;
    const total = 1248;
    const absent = isWeekend ? 0 : Math.floor(Math.random() * 60) + 10;
    const late = isWeekend ? 0 : Math.floor(Math.random() * 20);
    days.push({
      date: d.toISOString().split('T')[0],
      totalStudents: total,
      presentCount: total - absent,
      absentCount: absent,
      lateCount: late,
      attendancePercent: isWeekend ? 0 : +((1 - absent / total) * 100).toFixed(1),
    });
  }
  return days;
};

const MOCK_HEATMAP: AttendanceHeatmapDay[] = MOCK_HEATMAP_REF = generateHeatmapDays();

const MOCK_APPROVALS: DashboardApproval[] = MOCK_APPROVALS_REF = [
  { id: '1', type: 'Soft-Delete Request', description: 'Teacher Sarah requests soft-delete of Student Maya K.', requestedBy: 'Sarah Johnson', requestedByRole: 'Teacher', requestedAt: new Date(Date.now() - 3600000).toISOString(), priority: 'high', status: 'pending' },
  { id: '2', type: 'Grade Override', description: 'Registrar requests grade override for Class 10A Math', requestedBy: 'James Wilson', requestedByRole: 'Registrar', requestedAt: new Date(Date.now() - 7200000).toISOString(), priority: 'medium', status: 'pending' },
  { id: '3', type: 'Fee Waiver', description: 'Fee waiver request for Ahmed family – hardship case', requestedBy: 'Maria Garcia', requestedByRole: 'Bursar', requestedAt: new Date(Date.now() - 10800000).toISOString(), priority: 'urgent', status: 'pending' },
  { id: '4', type: 'Data Export', description: 'Ed-Fi compliant CSV export request for state reporting', requestedBy: 'Admin Office', requestedByRole: 'Admin', requestedAt: new Date(Date.now() - 14400000).toISOString(), priority: 'medium', status: 'pending' },
  { id: '5', type: 'Enrollment Approval', description: 'New student enrollment: Zara Ali – Grade 7', requestedBy: 'Admissions Desk', requestedByRole: 'Registrar', requestedAt: new Date(Date.now() - 18000000).toISOString(), priority: 'low', status: 'pending' },
  { id: '6', type: 'Record Delete', description: 'Request to archive 3 graduated student records', requestedBy: 'James Wilson', requestedByRole: 'Registrar', requestedAt: new Date(Date.now() - 21600000).toISOString(), priority: 'low', status: 'pending' },
  { id: '7', type: 'Fee Waiver', description: 'Scholarship-based fee waiver for top 3 students', requestedBy: 'Maria Garcia', requestedByRole: 'Bursar', requestedAt: new Date(Date.now() - 25200000).toISOString(), priority: 'medium', status: 'pending' },
];

const MOCK_FINANCIAL: FinancialSnapshot = MOCK_FINANCIAL_REF = {
  totalPaid: 245000,
  totalOutstanding: 53000,
  paidPercent: 82.2,
  topDelinquent: [
    { familyId: 'f1', anonymizedName: 'Family A***', amount: 4200, privacyFlag: true },
    { familyId: 'f2', anonymizedName: 'Family B***', amount: 3800, privacyFlag: true },
    { familyId: 'f3', anonymizedName: 'Family C***', amount: 3100, privacyFlag: true },
    { familyId: 'f4', anonymizedName: 'Family D***', amount: 2900, privacyFlag: true },
    { familyId: 'f5', anonymizedName: 'Family E***', amount: 2500, privacyFlag: true },
  ],
  donutData: [
    { name: 'Paid', value: 245000, color: '#22c55e' },
    { name: 'Outstanding', value: 53000, color: '#f97316' },
  ],
};

const MOCK_ACADEMIC: AcademicSnapshot = MOCK_ACADEMIC_REF = {
  schoolWideGPA: 3.42,
  masteryScore: 78.5,
  bySubject: [
    { subject: 'Mathematics', averageScore: 82 },
    { subject: 'Science', averageScore: 79 },
    { subject: 'English', averageScore: 85 },
    { subject: 'Social Studies', averageScore: 76 },
    { subject: 'Arabic', averageScore: 88 },
    { subject: 'Art & Design', averageScore: 91 },
  ],
  topClasses: [
    { className: 'Class 5A', averageScore: 92 },
    { className: 'Class 8B', averageScore: 89 },
    { className: 'Class 3C', averageScore: 88 },
  ],
  bottomClasses: [
    { className: 'Class 7B', averageScore: 68 },
    { className: 'Class 9A', averageScore: 71 },
    { className: 'Class 6C', averageScore: 73 },
  ],
};

const MOCK_AI_INSIGHTS: AIInsight[] = MOCK_AI_INSIGHTS_REF = [
  { id: '1', type: 'dropout_risk', severity: 'critical', title: 'Predicted 4 dropouts next month', description: 'Low attendance pattern detected in Grade 9 – 4 students at >85% risk. Recommend immediate counselor referral.', actionLabel: 'View Students', actionRoute: '/school-overview/students?filter=at-risk', createdAt: new Date().toISOString() },
  { id: '2', type: 'behavior_alert', severity: 'warning', title: 'Class 7B behavior spike', description: '15% increase in behavior incidents this week. Top issues: disruption (6), tardiness (4). Recommend counselor referral.', actionLabel: 'View Incidents', actionRoute: '/school-overview/behavior', createdAt: new Date().toISOString() },
  { id: '3', type: 'fee_reminder', severity: 'info', title: 'Fee collection on track', description: "Current collection at 82.2% – 3% ahead of last year's pace. Suggest sending gentle reminder campaign to outstanding families.", actionLabel: 'Send Reminders', actionRoute: '/school-overview/communications', createdAt: new Date().toISOString() },
];

const MOCK_ACTIVITY: ActivityFeedItem[] = MOCK_ACTIVITY_REF = [
  { id: '1', type: 'attendance', message: 'Teacher Sarah marked 28/30 present in 9B', actor: 'Sarah Johnson', timestamp: new Date(Date.now() - 300000).toISOString() },
  { id: '2', type: 'payment', message: 'Parent John paid $450 via Stripe', actor: 'John Miller', timestamp: new Date(Date.now() - 1800000).toISOString() },
  { id: '3', type: 'admission', message: 'New admission approved: Zara Ali – Grade 7', actor: 'Admissions', timestamp: new Date(Date.now() - 3600000).toISOString() },
  { id: '4', type: 'attendance', message: 'Teacher Michael marked 25/25 present in 5A', actor: 'Michael Brown', timestamp: new Date(Date.now() - 4200000).toISOString() },
  { id: '5', type: 'grade', message: 'Grade book updated for Class 10A Mathematics', actor: 'Lisa Chen', timestamp: new Date(Date.now() - 5400000).toISOString() },
  { id: '6', type: 'behavior', message: 'Behavior incident reported: disruption in Class 7B', actor: 'David Kim', timestamp: new Date(Date.now() - 7200000).toISOString() },
  { id: '7', type: 'system', message: 'Daily attendance report generated automatically', actor: 'System', timestamp: new Date(Date.now() - 10800000).toISOString() },
  { id: '8', type: 'payment', message: 'Bulk invoice sent to 45 families', actor: 'Maria Garcia', timestamp: new Date(Date.now() - 14400000).toISOString() },
  { id: '9', type: 'approval', message: 'Fee waiver approved for Merit Scholarship recipients', actor: 'Dr. Ahmed', timestamp: new Date(Date.now() - 18000000).toISOString() },
  { id: '10', type: 'attendance', message: 'Teacher Emma marked 29/30 present in 3C', actor: 'Emma Wilson', timestamp: new Date(Date.now() - 21600000).toISOString() },
];

const MOCK_ENROLLMENT_FUNNEL: EnrollmentFunnelData[] = MOCK_ENROLLMENT_FUNNEL_REF = [
  { stage: 'Inquiries', count: 120, color: '#6366f1' },
  { stage: 'Applications', count: 85, color: '#8b5cf6' },
  { stage: 'Interviews', count: 62, color: '#a78bfa' },
  { stage: 'Accepted', count: 48, color: '#c4b5fd' },
  { stage: 'Enrolled', count: 38, color: '#22c55e' },
];

const MOCK_BEHAVIOR_TRENDS: BehaviorTrendPoint[] = MOCK_BEHAVIOR_TRENDS_REF = [
  { week: 'W1', positiveCount: 45, negativeCount: 12 },
  { week: 'W2', positiveCount: 52, negativeCount: 8 },
  { week: 'W3', positiveCount: 38, negativeCount: 15 },
  { week: 'W4', positiveCount: 61, negativeCount: 10 },
  { week: 'W5', positiveCount: 55, negativeCount: 18 },
  { week: 'W6', positiveCount: 48, negativeCount: 14 },
];

const MOCK_AGENDA: AgendaItem[] = MOCK_AGENDA_REF = [
  { id: '1', time: '08:00', title: 'Morning Assembly', type: 'event', location: 'Main Hall' },
  { id: '2', time: '09:30', title: 'Staff Meeting – Curriculum Review', type: 'meeting', location: 'Conference Room A' },
  { id: '3', time: '11:00', title: 'Parent Conference: Miller Family', type: 'meeting', location: 'Office' },
  { id: '4', time: '13:00', title: 'Budget Review Deadline', type: 'deadline' },
  { id: '5', time: '14:30', title: 'Science Fair Prep Check', type: 'event', location: 'Lab Building' },
  { id: '6', time: '16:00', title: 'Board Meeting Reminder', type: 'reminder' },
];

const MOCK_TERM: SchoolTermInfo = MOCK_TERM_REF = {
  termName: 'Spring 2026',
  dayNumber: 47,
  academicYear: '2025-2026',
};

// ============================================
// Hooks
// ============================================

export const useDashboardKPI = () =>
  useQuery<KPIData>({
    queryKey: ['dashboard', 'kpi'],
    queryFn: dashboardApi.getKPIData,
    refetchInterval: 30000, // Real-time: every 30s
    placeholderData: MOCK_KPI,
    retry: 1,
  });

export const useAttendanceHeatmap = (days: number = 30) =>
  useQuery<AttendanceHeatmapDay[]>({
    queryKey: ['dashboard', 'attendance-heatmap', days],
    queryFn: () => dashboardApi.getAttendanceHeatmap(days),
    placeholderData: MOCK_HEATMAP,
    staleTime: 60000,
  });

export const usePendingApprovals = () =>
  useQuery<DashboardApproval[]>({
    queryKey: ['dashboard', 'pending-approvals'],
    queryFn: dashboardApi.getPendingApprovals,
    refetchInterval: 15000,
    placeholderData: MOCK_APPROVALS,
  });

export const useApproveRequest = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) =>
      dashboardApi.approveRequest(id, reason),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['dashboard', 'pending-approvals'] }),
  });
};

export const useDenyRequest = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) =>
      dashboardApi.denyRequest(id, reason),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['dashboard', 'pending-approvals'] }),
  });
};

export const useBulkApprove = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ ids, reason }: { ids: string[]; reason: string }) =>
      dashboardApi.bulkApprove(ids, reason),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['dashboard', 'pending-approvals'] }),
  });
};

export const useFinancialSnapshotData = () =>
  useQuery<FinancialSnapshot>({
    queryKey: ['dashboard', 'financial-snapshot'],
    queryFn: dashboardApi.getFinancialSnapshot,
    placeholderData: MOCK_FINANCIAL,
    staleTime: 120000,
  });

export const useAcademicSnapshotData = () =>
  useQuery<AcademicSnapshot>({
    queryKey: ['dashboard', 'academic-snapshot'],
    queryFn: dashboardApi.getAcademicSnapshot,
    placeholderData: MOCK_ACADEMIC,
    staleTime: 300000,
  });

export const useAIInsights = () =>
  useQuery<AIInsight[]>({
    queryKey: ['dashboard', 'ai-insights'],
    queryFn: dashboardApi.getAIInsights,
    placeholderData: MOCK_AI_INSIGHTS,
    staleTime: 300000,
  });

export const useActivityFeed = (limit: number = 50) =>
  useQuery<ActivityFeedItem[]>({
    queryKey: ['dashboard', 'activity-feed', limit],
    queryFn: () => dashboardApi.getActivityFeed(limit),
    refetchInterval: 10000,
    placeholderData: MOCK_ACTIVITY,
  });

export const useEnrollmentFunnel = () =>
  useQuery<EnrollmentFunnelData[]>({
    queryKey: ['dashboard', 'enrollment-funnel'],
    queryFn: dashboardApi.getEnrollmentFunnel,
    placeholderData: MOCK_ENROLLMENT_FUNNEL,
    staleTime: 300000,
  });

export const useBehaviorTrends = () =>
  useQuery<BehaviorTrendPoint[]>({
    queryKey: ['dashboard', 'behavior-trends'],
    queryFn: dashboardApi.getBehaviorTrends,
    placeholderData: MOCK_BEHAVIOR_TRENDS,
    staleTime: 300000,
  });

export const useTodayAgenda = () =>
  useQuery<AgendaItem[]>({
    queryKey: ['dashboard', 'today-agenda'],
    queryFn: dashboardApi.getTodayAgenda,
    placeholderData: MOCK_AGENDA,
    staleTime: 60000,
  });

export const useTermInfo = () =>
  useQuery<SchoolTermInfo>({
    queryKey: ['dashboard', 'term-info'],
    queryFn: dashboardApi.getTermInfo,
    placeholderData: MOCK_TERM,
    staleTime: 3600000,
  });

export const useSyncStatus = () =>
  useQuery<SyncStatus>({
    queryKey: ['dashboard', 'sync-status'],
    queryFn: dashboardApi.getSyncStatus,
    refetchInterval: 30000, // Check every 30s, not 5s
    staleTime: 25000,
  });

export const useSaveLayoutPreferences = () => {
  return useMutation({
    mutationFn: (layout: any) => dashboardApi.saveLayoutPreferences(layout),
  });
};
