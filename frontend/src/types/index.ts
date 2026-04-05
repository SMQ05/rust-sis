export interface User {
  id: string;
  email: string;
  first_name: string;
  last_name: string;
  role: UserRole;
  tenant_id: string;
}

export type UserRole =
  | "super_admin"
  | "tenant_admin"
  | "institute_owner"
  | "admin"
  | "teacher"
  | "student"
  | "parent"
  | "registrar"
  | "bursar"
  | "nurse"
  | "counselor"
  | "transport_manager"
  | "hr_manager"
  | "attendance_clerk"
  | "librarian"
  | "cafeteria_manager";

export interface Student {
  id: string;
  tenant_id: string;
  student_number: string;
  first_name: string;
  last_name: string;
  date_of_birth?: string;
  gender?: string;
  grade_level: string;
  section?: string;
  enrollment_status: string;
  guardian_name?: string;
  guardian_phone?: string;
}

export interface Course {
  id: string;
  code: string;
  name: string;
  description?: string;
  teacher_id?: string;
  grade_level: string;
  subject: string;
  credits: number;
  max_students: number;
  schedule?: string;
  room?: string;
}

export interface AttendanceRecord {
  id: string;
  student_id: string;
  course_id?: string;
  date: string;
  status: "present" | "absent" | "late" | "excused";
  notes?: string;
}

export interface AttendanceSummary {
  total_students: number;
  present: number;
  absent: number;
  late: number;
  excused: number;
  attendance_rate: number;
}

export interface Grade {
  id: string;
  student_id: string;
  course_id: string;
  assignment_name: string;
  score: number;
  max_score: number;
  weight: number;
  grade_type: string;
  comments?: string;
}

export interface Invoice {
  id: string;
  student_id: string;
  invoice_number: string;
  description: string;
  amount: number;
  tax: number;
  total: number;
  status: string;
  due_date: string;
}

export interface Notification {
  id: string;
  title: string;
  message: string;
  channel: string;
  status: string;
  read_at?: string;
  created_at: string;
}

export interface DashboardStats {
  totalStudents: number;
  totalTeachers: number;
  totalCourses: number;
  attendanceRate: number;
  pendingInvoices: number;
  recentNotifications: number;
}
