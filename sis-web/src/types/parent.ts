// Types for Parent Dashboard

export interface Child {
    id: string;
    name: string;
    photoUrl?: string;
    grade: string;
    section: string;
    rollNumber: string;
    dateOfBirth: string;
    age: number;
}

export interface ChildProgress {
    childId: string;
    gpa: number;
    gpaTrend: number[]; // Last 6 months
    attendanceRate: number;
    assignmentCompletionRate: number;
    subjects: SubjectProgress[];
    teacherComments: TeacherComment[];
}

export interface SubjectProgress {
    subject: string;
    grade: string;
    percentage: number;
    trend: 'up' | 'down' | 'stable';
    standards: StandardMastery[];
}

export interface StandardMastery {
    standard: string;
    masteryLevel: 'mastered' | 'proficient' | 'developing' | 'needs_improvement';
    score: number;
}

export interface TeacherComment {
    id: string;
    teacherName: string;
    subject?: string;
    comment: string;
    date: string;
    type: 'positive' | 'concern' | 'general';
}

export interface Grade {
    id: string;
    subject: string;
    assessmentName: string;
    score: number;
    maxScore: number;
    percentage: number;
    grade: string;
    date: string;
    teacherName: string;
}

export interface AttendanceRecord {
    id: string;
    date: string;
    status: 'present' | 'absent' | 'late' | 'excused';
    checkInTime?: string;
    checkOutTime?: string;
    excuseNote?: string;
    submittedBy?: string;
}

export interface AttendanceSummary {
    childId: string;
    presentDays: number;
    absentDays: number;
    lateDays: number;
    excusedDays: number;
    totalDays: number;
    attendanceRate: number;
    monthlyTrend: MonthlyAttendance[];
}

export interface MonthlyAttendance {
    month: string;
    present: number;
    absent: number;
    late: number;
}

export interface Invoice {
    id: string;
    invoiceNumber: string;
    childId?: string;
    childName?: string;
    issueDate: string;
    dueDate: string;
    totalAmount: number;
    paidAmount: number;
    balance: number;
    status: 'paid' | 'partial' | 'unpaid' | 'overdue';
    lineItems: InvoiceLineItem[];
}

export interface InvoiceLineItem {
    id: string;
    description: string;
    quantity: number;
    unitPrice: number;
    total: number;
    category: 'tuition' | 'transport' | 'food' | 'activities' | 'materials' | 'other';
}

export interface PaymentMethod {
    id: string;
    type: 'card' | 'bank' | 'wallet' | 'cash';
    name: string;
    last4?: string;
    expiryMonth?: string;
    expiryYear?: string;
    isDefault: boolean;
}

export interface Payment {
    id: string;
    invoiceId: string;
    amount: number;
    date: string;
    method: string;
    status: 'completed' | 'pending' | 'failed';
    receiptNumber: string;
}

export interface FamilyLedger {
    totalOutstanding: number;
    totalPaidThisYear: number;
    walletBalance: number;
    paymentPlanActive: boolean;
    paymentPlan?: PaymentPlan;
}

export interface PaymentPlan {
    id: string;
    totalAmount: number;
    installmentAmount: number;
    frequency: 'weekly' | 'biweekly' | 'monthly';
    nextPaymentDate: string;
    remainingInstallments: number;
    status: 'active' | 'completed' | 'defaulted';
}

export interface BehaviorRecord {
    id: string;
    childId: string;
    date: string;
    type: 'positive' | 'negative';
    category: string;
    description: string;
    points: number;
    teacherName: string;
    location: string;
}

export interface BehaviorSummary {
    childId: string;
    totalMeritPoints: number;
    positiveBehaviors: number;
    negativeBehaviors: number;
    recentPositive: BehaviorRecord[];
    recentIncidents: BehaviorRecord[];
    detentions: Detention[];
    improvementPlans: ImprovementPlan[];
}

export interface Detention {
    id: string;
    date: string;
    time: string;
    duration: number;
    reason: string;
    status: 'scheduled' | 'completed' | 'skipped';
    supervisor: string;
}

export interface ImprovementPlan {
    id: string;
    title: string;
    description: string;
    startDate: string;
    endDate: string;
    goals: string[];
    progress: number;
    teacherName: string;
}

export interface Conference {
    id: string;
    childId: string;
    childName: string;
    teacherName: string;
    teacherId: string;
    date: string;
    time: string;
    duration: number;
    type: 'in_person' | 'virtual' | 'phone';
    status: 'scheduled' | 'completed' | 'cancelled';
    notes?: string;
    parentNotes?: string;
    location?: string;
    meetingLink?: string;
}

export interface Message {
    id: string;
    senderId: string;
    senderName: string;
    senderRole: 'teacher' | 'admin' | 'parent';
    recipientId: string;
    subject: string;
    content: string;
    date: string;
    isRead: boolean;
    attachments?: Attachment[];
    childId?: string;
    childName?: string;
}

export interface Attachment {
    id: string;
    name: string;
    url: string;
    size: number;
    type: string;
}

export interface Announcement {
    id: string;
    title: string;
    content: string;
    date: string;
    priority: 'high' | 'normal' | 'low';
    category: string;
    author: string;
    attachments?: Attachment[];
}

export interface Event {
    id: string;
    title: string;
    description?: string;
    date: string;
    time?: string;
    location?: string;
    type: 'academic' | 'sports' | 'cultural' | 'meeting' | 'holiday';
    childIds?: string[];
    forAllStudents: boolean;
}

export interface Enrollment {
    id: string;
    childId: string;
    childName: string;
    academicYear: string;
    grade: string;
    section: string;
    status: 'active' | 'inactive' | 'pending';
    enrollmentDate: string;
}

export interface ReEnrollment {
    id: string;
    childId: string;
    childName: string;
    currentGrade: string;
    nextGrade: string;
    academicYear: string;
    status: 'pending' | 'submitted' | 'approved' | 'rejected';
    deadline: string;
    feeStructure: FeeStructure;
}

export interface FeeStructure {
    tuitionFee: number;
    transportFee?: number;
    foodFee?: number;
    activityFee?: number;
    materialFee?: number;
    otherFees?: number;
    total: number;
}

export interface EmergencyContact {
    id: string;
    name: string;
    relationship: string;
    phone: string;
    email?: string;
    isPrimary: boolean;
}

export interface HealthInfo {
    childId: string;
    bloodGroup?: string;
    allergies: string[];
    medications: Medication[];
    medicalConditions: string[];
    doctorName?: string;
    doctorPhone?: string;
    insuranceInfo?: string;
}

export interface Medication {
    id: string;
    name: string;
    dosage: string;
    frequency: string;
    timing: string;
}

export interface Notification {
    id: string;
    type: 'grade' | 'attendance' | 'behavior' | 'fee' | 'announcement' | 'message' | 'conference';
    title: string;
    message: string;
    date: string;
    isRead: boolean;
    actionUrl?: string;
    childId?: string;
    childName?: string;
}
