// Admin Types

export interface DailyStats {
  date: string;
  totalStudents: number;
  totalTeachers: number;
  presentStudents: number;
  absentStudents: number;
  lateStudents: number;
  excusedStudents: number;
  attendanceRate: number;
  classesToday: number;
  classesInProgress: number;
  classesCompleted: number;
}

export interface BehaviorIncident {
  id: string;
  studentId: string;
  studentName: string;
  studentGrade: string;
  type: 'positive' | 'negative';
  category: 'academic' | 'behavior' | 'attendance' | 'participation' | 'other';
  description: string;
  severity: 'low' | 'medium' | 'high';
  date: string;
  reportedBy: string;
  reportedByName: string;
  actionTaken?: string;
  parentNotified: boolean;
}

export interface FeePayment {
  id: string;
  studentId: string;
  studentName: string;
  parentName: string;
  parentEmail: string;
  amount: number;
  dueDate: string;
  paidDate?: string;
  status: 'pending' | 'paid' | 'overdue' | 'waived';
  feeType: 'tuition' | 'transport' | 'library' | 'lab' | 'activity' | 'other';
  month: string;
}

export interface SchoolEvent {
  id: string;
  title: string;
  description: string;
  startDate: string;
  endDate: string;
  type: 'academic' | 'sports' | 'cultural' | 'holiday' | 'meeting' | 'exam';
  location?: string;
  organizer: string;
  attendees?: string[];
  isPublic: boolean;
}

export interface StaffLeave {
  id: string;
  staffId: string;
  staffName: string;
  staffRole: string;
  leaveType: 'sick' | 'casual' | 'annual' | 'maternity' | 'paternity' | 'emergency';
  startDate: string;
  endDate: string;
  reason: string;
  status: 'pending' | 'approved' | 'rejected';
  substituteAssigned?: string;
  substituteName?: string;
}

export interface ResourceUtilization {
  resourceId: string;
  resourceName: string;
  resourceType: 'classroom' | 'lab' | 'library' | 'sports' | 'auditorium' | 'transport';
  totalCapacity: number;
  currentUsage: number;
  utilizationRate: number;
  bookingsToday: number;
  maintenanceStatus: 'operational' | 'maintenance' | 'unavailable';
}

export interface UserDetail {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
  role: 'teacher' | 'student' | 'parent';
  status: 'active' | 'inactive' | 'suspended';
  createdAt: string;
  lastLoginAt?: string;
  avatarUrl?: string;
  // Role-specific fields
  teacherSubjects?: string[];
  studentGrade?: string;
  studentSection?: string;
  studentRollNumber?: string;
  parentChildrenIds?: string[];
}

export interface ClassDetails {
  id: string;
  name: string;
  grade: string;
  section: string;
  classTeacherId: string;
  classTeacherName: string;
  roomNumber?: string;
  capacity: number;
  enrolledStudents: number;
  subjects: ClassSubject[];
  schedule: ClassSchedule[];
  academicYear: string;
}

export interface ClassSubject {
  id: string;
  name: string;
  teacherId: string;
  teacherName: string;
  periodsPerWeek: number;
}

export interface ClassSchedule {
  id: string;
  day: 'monday' | 'tuesday' | 'wednesday' | 'thursday' | 'friday' | 'saturday';
  period: number;
  startTime: string;
  endTime: string;
  subjectId: string;
  subjectName: string;
  teacherId: string;
  teacherName: string;
  roomNumber?: string;
}

export interface Announcement {
  id: string;
  title: string;
  content: string;
  category: 'general' | 'academic' | 'event' | 'emergency' | 'fee' | 'transport';
  priority: 'low' | 'normal' | 'high' | 'urgent';
  targetAudience: ('all' | 'teachers' | 'students' | 'parents' | 'staff')[];
  publishedBy: string;
  publishedByName: string;
  publishedAt: string;
  expiresAt?: string;
  attachmentUrls?: string[];
  readCount: number;
  totalRecipients: number;
}

export interface ReportConfig {
  id: string;
  name: string;
  type: 'attendance' | 'academic' | 'financial' | 'behavior' | 'enrollment' | 'custom';
  format: 'pdf' | 'excel' | 'csv';
  dateRange: {
    start: string;
    end: string;
  };
  filters: Record<string, unknown>;
  schedule?: {
    frequency: 'daily' | 'weekly' | 'monthly' | 'once';
    nextRun?: string;
  };
  lastGeneratedAt?: string;
  lastGeneratedUrl?: string;
}

export interface SchoolSettings {
  schoolId: string;
  schoolName: string;
  academicYear: string;
  startDate: string;
  endDate: string;
  gradingSystem: 'percentage' | 'gpa' | 'letter';
  attendanceThreshold: number;
  lateThresholdMinutes: number;
  workingDays: ('monday' | 'tuesday' | 'wednesday' | 'thursday' | 'friday' | 'saturday')[];
  periodsPerDay: number;
  periodDuration: number;
  breakDuration: number;
  timezone: string;
  currency: string;
  contactEmail: string;
  contactPhone: string;
  logoUrl?: string;
}

export interface OperationsSummary {
  pendingApprovals: number;
  pendingFeePayments: number;
  newIncidentsToday: number;
  staffOnLeave: number;
  upcomingEvents: number;
  lowAttendanceAlert: boolean;
  systemAlerts: SystemAlert[];
}

export interface SystemAlert {
  id: string;
  type: 'info' | 'warning' | 'error' | 'success';
  message: string;
  details?: string;
  createdAt: string;
  acknowledged: boolean;
}
