// ============================================
// Teacher Module TypeScript Types
// ============================================

export interface TeacherClass {
    id: string;
    name: string;
    subject: string;
    grade: string;
    section: string;
    schedule: ClassSchedule[];
    studentCount: number;
    roomNumber?: string;
}

export interface ClassSchedule {
    id: string;
    day: 'monday' | 'tuesday' | 'wednesday' | 'thursday' | 'friday' | 'saturday' | 'sunday';
    startTime: string;
    endTime: string;
}

export interface Student {
    id: string;
    firstName: string;
    lastName: string;
    email: string;
    photoUrl?: string;
    rollNumber: string;
    dateOfBirth: string;
    gender: 'male' | 'female' | 'other';
    parentName: string;
    parentEmail: string;
    parentPhone: string;
    hasIEP: boolean;
    iepDetails?: string;
    emergencyContact: string;
}

export interface Assignment {
    id: string;
    title: string;
    description: string;
    classId: string;
    dueDate: string;
    maxScore: number;
    type: AssignmentType;
    status: 'draft' | 'published' | 'closed';
    attachments: Attachment[];
    standards: string[];
    createdAt: string;
    submissionCount: number;
    gradedCount: number;
}

export type AssignmentType = 'homework' | 'quiz' | 'test' | 'project' | 'lab' | 'participation';

export interface Attachment {
    id: string;
    name: string;
    url: string;
    type: string;
    size: number;
}

export interface GradebookEntry {
    studentId: string;
    studentName: string;
    rollNumber: string;
    grades: Record<string, number | null>;
    totalScore: number;
    average: number;
    rank?: number;
}

export interface AttendanceRecord {
    studentId: string;
    status: AttendanceStatus;
    markedAt?: string;
    notes?: string;
}

export type AttendanceStatus = 'present' | 'absent' | 'late' | 'excused';

export interface AttendanceSession {
    id: string;
    classId: string;
    date: string;
    status: 'in_progress' | 'completed' | 'cancelled';
    records: AttendanceRecord[];
    markedBy: string;
    markedAt?: string;
}

export interface BehaviorIncident {
    id: string;
    studentId: string;
    studentName: string;
    type: 'positive' | 'negative';
    category: BehaviorCategory;
    description: string;
    severity: 'low' | 'medium' | 'high';
    date: string;
    reportedBy: string;
    actionTaken?: string;
    parentNotified: boolean;
}

export type BehaviorCategory = 'academic' | 'behavior' | 'attendance' | 'participation' | 'other';

export interface Submission {
    id: string;
    assignmentId: string;
    assignmentTitle: string;
    studentId: string;
    studentName: string;
    submittedAt: string;
    status: SubmissionStatus;
    score?: number;
    attachments: Attachment[];
    comments?: string;
}

export type SubmissionStatus = 'submitted' | 'late' | 'graded';

export interface Message {
    id: string;
    senderId: string;
    senderName: string;
    senderRole: 'parent' | 'student' | 'teacher' | 'admin';
    recipientId: string;
    subject: string;
    content: string;
    sentAt: string;
    read: boolean;
    attachments?: Attachment[];
}

export interface Conference {
    id: string;
    parentId: string;
    parentName: string;
    studentId: string;
    studentName: string;
    scheduledAt: string;
    duration: number;
    type: ConferenceType;
    status: 'scheduled' | 'completed' | 'cancelled';
    notes?: string;
}

export type ConferenceType = 'in_person' | 'virtual' | 'phone';

export interface DashboardStats {
    totalStudents: number;
    classesToday: number;
    pendingAssignments: number;
    ungradedSubmissions: number;
    pendingAttendance: number;
    behaviorAlerts: number;
    unreadMessages: number;
}

// Form Data Types
export interface AssignmentFormData {
    title: string;
    description: string;
    type: AssignmentType;
    maxScore: number;
    dueDate: string;
    status: 'draft' | 'published' | 'closed';
    standards: string[];
    attachments: { name: string; size: number; type: string }[];
}

export interface BehaviorFormData {
    type: 'positive' | 'negative';
    category: string;
    description: string;
    severity: 'low' | 'medium' | 'high';
    actionTaken: string;
    parentNotified: boolean;
}

export interface ConferenceFormData {
    parentId: string;
    studentId: string;
    scheduledAt: string;
    duration: number;
    type: ConferenceType;
    notes: string;
}

// Filter Types
export interface GradebookFilter {
    type: AssignmentType | 'all';
    searchQuery: string;
}

export interface AssignmentFilter {
    status: 'all' | 'draft' | 'published' | 'closed';
    searchQuery: string;
}

export interface StudentFilter {
    searchQuery: string;
    showIEPOnly: boolean;
}

export interface MessageFilter {
    type: 'all' | 'unread' | 'parent' | 'student';
    searchQuery: string;
}
