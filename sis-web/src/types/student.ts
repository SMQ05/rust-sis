// ============================================
// Student Module TypeScript Types
// ============================================

// Assignment Types
export interface Assignment {
  id: string;
  title: string;
  description: string;
  subject: string;
  subjectId: string;
  dueDate: string;
  status: 'pending' | 'submitted' | 'graded' | 'late';
  type: 'homework' | 'quiz' | 'project' | 'exam';
  maxPoints: number;
  earnedPoints?: number;
  instructions?: string;
  attachments?: Attachment[];
  teacherName: string;
  teacherId?: string;
  submittedAt?: string;
  gradedAt?: string;
  feedback?: string;
  submission?: Submission;
  allowLateSubmission?: boolean;
  createdAt?: string;
}

export interface Submission {
  id: string;
  assignmentId: string;
  submittedAt: string;
  content?: string;
  fileUrl?: string;
  fileName?: string;
  linkUrl?: string;
  status: 'submitted' | 'graded' | 'returned';
  grade?: number;
  feedback?: string;
}

export interface Attachment {
  id: string;
  name: string;
  url: string;
  size: number;
  type: string;
}

// Grade Types
export interface Grade {
  id: string;
  subjectId: string;
  subject: string;
  assignmentId: string;
  assignmentTitle: string;
  score: number;
  maxScore: number;
  percentage: number;
  letterGrade: string;
  gradedAt: string;
  teacherName: string;
  feedback?: string;
  type: 'assignment' | 'quiz' | 'exam' | 'project';
}

export interface SubjectGrades {
  subjectId: string;
  subject: string;
  teacher: string;
  teacherId?: string;
  currentGrade: number;
  letterGrade: string;
  grades: Grade[];
  trend: 'up' | 'down' | 'stable';
  classAverage: number;
  creditHours?: number;
}

// Schedule Types
export interface ScheduleItem {
  id: string;
  dayOfWeek: number; // 0-6 (Sunday = 0)
  startTime: string; // HH:mm format
  endTime: string;   // HH:mm format
  subject: string;
  subjectId: string;
  teacher: string;
  teacherId: string;
  room: string;
  className: string;
  classId?: string;
}

// Attendance Types
export interface AttendanceRecord {
  id: string;
  date: string;
  status: 'present' | 'absent' | 'late' | 'excused';
  subject?: string;
  subjectId?: string;
  period?: number;
  notes?: string;
  recordedBy: string;
  checkInTime?: string;
  checkOutTime?: string;
}

export interface AttendanceStats {
  presentCount: number;
  absentCount: number;
  lateCount: number;
  excusedCount: number;
  totalDays: number;
  presentPercentage: number;
  monthlyTrend?: MonthlyAttendance[];
}

export interface MonthlyAttendance {
  month: string;
  present: number;
  absent: number;
  late: number;
  excused: number;
}

// Resource Types
export interface LectureVideo {
  id: string;
  title: string;
  description: string;
  subject: string;
  subjectId: string;
  thumbnailUrl: string;
  videoUrl: string;
  duration: number; // in seconds
  uploadedAt: string;
  teacher: string;
  teacherId?: string;
  views: number;
  tags?: string[];
}

export interface StudyMaterial {
  id: string;
  title: string;
  description: string;
  subject: string;
  subjectId: string;
  fileUrl: string;
  fileName: string;
  fileSize: number;
  fileType: string;
  uploadedAt: string;
  teacher: string;
  teacherId?: string;
  downloads: number;
  tags?: string[];
}

export interface ExternalResource {
  id: string;
  title: string;
  url: string;
  description: string;
  subject?: string;
  category: 'reference' | 'practice' | 'video' | 'tool';
  addedBy?: string;
  addedAt?: string;
}

// Progress Types
export interface ProgressData {
  currentGPA: number;
  maxGPA: number;
  totalCredits: number;
  completedCredits: number;
  semesterProgress: number;
  subjectGrades: SubjectGrades[];
  overallTrend: 'up' | 'down' | 'stable';
  lastUpdated: string;
  academicStanding?: 'good' | 'probation' | 'warning';
  nextMilestone?: string;
}

// Announcement Types
export interface Announcement {
  id: string;
  title: string;
  content: string;
  priority: 'low' | 'normal' | 'high' | 'urgent';
  createdAt: string;
  expiresAt?: string;
  author: string;
  authorId?: string;
  authorRole?: string;
  category: 'general' | 'academic' | 'event' | 'emergency';
  attachments?: Attachment[];
  targetAudience?: string[];
}

// Achievement Types
export interface Achievement {
  id: string;
  title: string;
  description: string;
  points: number;
  icon: string;
  earnedAt: string;
  category: 'academic' | 'attendance' | 'behavior' | 'extracurricular';
  badgeUrl?: string;
}

// Message Types
export interface Message {
  id: string;
  senderId: string;
  senderName: string;
  senderRole: 'teacher' | 'parent' | 'admin';
  recipientId: string;
  subject: string;
  content: string;
  sentAt: string;
  readAt?: string;
  isRead: boolean;
  replyTo?: string;
  attachments?: Attachment[];
}

// Student Profile Types
export interface StudentProfile {
  id: string;
  name: string;
  email: string;
  studentId: string;
  rollNumber: string;
  photoUrl?: string;
  grade: string;
  section: string;
  className: string;
  classId: string;
  dateOfBirth: string;
  age: number;
  gender: 'male' | 'female' | 'other';
  phone?: string;
  address?: Address;
  emergencyContact?: EmergencyContact;
  enrollmentDate: string;
  academicYear: string;
}

export interface Address {
  street: string;
  city: string;
  state: string;
  zipCode: string;
  country: string;
}

export interface EmergencyContact {
  name: string;
  relationship: string;
  phone: string;
  email?: string;
}

// Exam/Assessment Types
export interface Exam {
  id: string;
  title: string;
  subject: string;
  subjectId: string;
  date: string;
  startTime: string;
  endTime: string;
  duration: number; // in minutes
  type: 'midterm' | 'final' | 'quiz' | 'practical';
  maxMarks: number;
  room: string;
  instructions?: string;
  status: 'upcoming' | 'ongoing' | 'completed';
}

// Fee Types
export interface FeeRecord {
  id: string;
  feeType: string;
  amount: number;
  paidAmount: number;
  balance: number;
  dueDate: string;
  status: 'paid' | 'partial' | 'unpaid' | 'overdue';
  paymentDate?: string;
  transactionId?: string;
}

// Notification Types
export interface StudentNotification {
  id: string;
  type: 'grade' | 'attendance' | 'assignment' | 'announcement' | 'message' | 'fee' | 'event';
  title: string;
  message: string;
  date: string;
  isRead: boolean;
  actionUrl?: string;
  senderId?: string;
  senderName?: string;
}

// Filter Types
export interface AssignmentFilter {
  status: 'all' | 'pending' | 'submitted' | 'graded' | 'late';
  subject?: string;
  type?: string;
  searchQuery?: string;
}

export interface GradeFilter {
  subject?: string;
  timeRange?: 'all' | 'month' | 'semester' | 'year';
  type?: 'all' | 'assignment' | 'quiz' | 'exam' | 'project';
}

// Form Data Types
export interface AssignmentSubmissionData {
  assignmentId: string;
  content?: string;
  file?: File;
  linkUrl?: string;
}

export interface ExtensionRequestData {
  assignmentId: string;
  reason: string;
  requestedDays: number;
}

export interface AttendanceCorrectionData {
  attendanceId: string;
  reason: string;
  correctionType: 'present' | 'late' | 'excused';
}

export interface MessageFormData {
  recipientId: string;
  subject: string;
  content: string;
  replyTo?: string;
}
