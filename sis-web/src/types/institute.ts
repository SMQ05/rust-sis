// Institute Owner Types

export interface School {
  id: string;
  name: string;
  address: string;
  phone: string;
  email: string;
  logoUrl?: string;
  status: 'active' | 'inactive' | 'suspended';
  establishedDate: string;
  principalName: string;
  studentCount: number;
  teacherCount: number;
  classCount: number;
  campusType: 'single' | 'multi';
  region: string;
  timezone: string;
}

export interface SchoolStats {
  totalStudents: number;
  totalTeachers: number;
  totalClasses: number;
  totalParents: number;
  attendanceToday: number;
  newEnrollmentsThisMonth: number;
  withdrawalsThisMonth: number;
}

export interface FinancialSummary {
  totalRevenue: number;
  outstandingFees: number;
  collectionRate: number;
  monthlyRecurringRevenue: number;
  pendingPayments: number;
  overdueAmount: number;
  revenueHistory: RevenueDataPoint[];
}

export interface RevenueDataPoint {
  month: string;
  revenue: number;
  expenses: number;
}

export interface EnrollmentTrend {
  month: string;
  enrollments: number;
  withdrawals: number;
  netChange: number;
}

export interface ApprovalRequest {
  id: string;
  type: 'user_delete' | 'record_delete' | 'fee_waiver' | 'enrollment_approval' | 'data_export';
  requestedBy: string;
  requestedByName: string;
  requestedByRole: string;
  targetEntity: string;
  targetEntityName: string;
  reason: string;
  status: 'pending' | 'approved' | 'rejected';
  requestedAt: string;
  reviewedAt?: string;
  reviewedBy?: string;
  priority: 'low' | 'medium' | 'high' | 'urgent';
}

export interface UserSummary {
  id: string;
  name: string;
  email: string;
  role: 'admin' | 'teacher' | 'parent' | 'student';
  schoolId: string;
  schoolName: string;
  status: 'active' | 'inactive' | 'suspended';
  lastLoginAt?: string;
  createdAt: string;
}

export interface Subscription {
  id: string;
  plan: 'free' | 'basic' | 'premium' | 'enterprise';
  status: 'active' | 'trial' | 'expired' | 'cancelled';
  startDate: string;
  endDate: string;
  maxSchools: number;
  maxUsers: number;
  features: SubscriptionFeature[];
  price: number;
  billingCycle: 'monthly' | 'annual';
}

export interface SubscriptionFeature {
  id: string;
  name: string;
  description: string;
  enabled: boolean;
  limit?: number;
}

export interface FeatureToggle {
  id: string;
  name: string;
  description: string;
  category: 'academic' | 'communication' | 'finance' | 'hr' | 'analytics';
  globalEnabled: boolean;
  schoolOverrides: SchoolFeatureOverride[];
}

export interface SchoolFeatureOverride {
  schoolId: string;
  schoolName: string;
  enabled: boolean;
}

export interface Campus {
  id: string;
  name: string;
  schoolId: string;
  address: string;
  phone: string;
  headName: string;
  studentCount: number;
  teacherCount: number;
  status: 'active' | 'inactive';
}

export interface AnalyticsOverview {
  totalRevenueYTD: number;
  totalExpensesYTD: number;
  netProfit: number;
  studentRetentionRate: number;
  teacherRetentionRate: number;
  averageClassSize: number;
  topPerformingSchools: SchoolPerformance[];
  enrollmentForecast: ForecastDataPoint[];
}

export interface SchoolPerformance {
  schoolId: string;
  schoolName: string;
  studentCount: number;
  averageAttendance: number;
  feeCollectionRate: number;
  academicPerformance: number;
}

export interface ForecastDataPoint {
  month: string;
  projectedEnrollments: number;
  projectedRevenue: number;
}
