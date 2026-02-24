import { useQuery } from '@tanstack/react-query';

// ============================================
// Types
// ============================================

export interface TeacherHeroStats {
    todayAttendancePercent: number;
    pendingSubmissions: number;
    upcomingDeadlines: number;
    classAverage: number;
}

export interface TodayScheduleItem {
    id: string;
    courseName: string;
    gradeSection: string;
    startTime: string;
    endTime: string;
    room: string;
    activeHeadcount: number;
    totalStudents: number;
    isLive: boolean;
    meetingLink?: string;
}

export interface GradingKanbanItem {
    id: string;
    assignmentTitle: string;
    className: string;
    submittedCount: number;
    totalCount: number;
    status: 'To Grade' | 'Grading' | 'Done';
}

export interface GradebookTrend {
    week: string;
    averageScore: number;
}

export interface AssignmentProgress {
    id: string;
    title: string;
    className: string;
    completionPercent: number;
    daysUntilDue: number;
}

export interface BehaviorLogSummary {
    id: string;
    studentName: string;
    behaviorCode: string;
    type: 'Positive' | 'Negative' | 'Neutral';
    time: string;
}

export interface RecentMessage {
    id: string;
    senderName: string;
    role: 'Student' | 'Parent' | 'Staff';
    snippet: string;
    time: string;
}

export interface ResourceAccessItem {
    id: string;
    fileName: string;
    views: number;
    className: string;
}

export interface AllergyAlert {
    id: string;
    studentName: string;
    allergen: string;
    severity: 'High' | 'Medium' | 'Low';
    className: string;
}

export interface LibraryStatus {
    itemsOut: number;
    overdue: number;
    title: string;
}

export interface SBGTracker {
    id: string;
    standard: string;
    masteryPercent: number;
    assessedStudents: number;
}

export interface TeacherDashboardData {
    hero: TeacherHeroStats;
    todaySchedule: TodayScheduleItem[];
    gradingKanban: GradingKanbanItem[];
    gradebookTrends: GradebookTrend[];
    assignmentProgress: AssignmentProgress[];
    behaviorLogs: BehaviorLogSummary[];
    aiInsights: string[];
    recentMessages: RecentMessage[];
    resourceAccess: ResourceAccessItem[];
    allergyAlerts: AllergyAlert[];
    libraryStatus: LibraryStatus;
    sbgTracker: SBGTracker[];
}

// ============================================
// Mock Data Generator
// ============================================
const MOCK_TEACHER_DASHBOARD: TeacherDashboardData = {
    hero: {
        todayAttendancePercent: 94.5,
        pendingSubmissions: 38,
        upcomingDeadlines: 3,
        classAverage: 82.4,
    },
    todaySchedule: [
        {
            id: "S1",
            courseName: "AP Physics 1",
            gradeSection: "11-A",
            startTime: "08:00 AM",
            endTime: "09:30 AM",
            room: "Lab 402",
            activeHeadcount: 24,
            totalStudents: 25,
            isLive: true,
            meetingLink: "https://zoom.us/j/123",
        },
        {
            id: "S2",
            courseName: "General Science",
            gradeSection: "9-C",
            startTime: "09:45 AM",
            endTime: "11:15 AM",
            room: "Room 305",
            activeHeadcount: 28,
            totalStudents: 30,
            isLive: false,
        },
        {
            id: "S3",
            courseName: "AP Physics C",
            gradeSection: "12-B",
            startTime: "12:00 PM",
            endTime: "01:30 PM",
            room: "Lab 402",
            activeHeadcount: 18,
            totalStudents: 18,
            isLive: false,
        }
    ],
    gradingKanban: [
        {
            id: "K1",
            assignmentTitle: "Kinematics Lab Report",
            className: "AP Physics 1",
            submittedCount: 22,
            totalCount: 25,
            status: 'To Grade',
        },
        {
            id: "K2",
            assignmentTitle: "Chapter 4 Quiz",
            className: "General Science",
            submittedCount: 30,
            totalCount: 30,
            status: 'Grading',
        },
        {
            id: "K3",
            assignmentTitle: "Forces Worksheet",
            className: "AP Physics 1",
            submittedCount: 25,
            totalCount: 25,
            status: 'Done',
        }
    ],
    gradebookTrends: [
        { week: "Week 1", averageScore: 78 },
        { week: "Week 2", averageScore: 80 },
        { week: "Week 3", averageScore: 79 },
        { week: "Week 4", averageScore: 82 },
        { week: "Week 5", averageScore: 84 },
        { week: "Week 6", averageScore: 82.4 },
    ],
    assignmentProgress: [
        {
            id: "A1",
            title: "Momentum Problem Set",
            className: "AP Physics C",
            completionPercent: 65,
            daysUntilDue: 2,
        },
        {
            id: "A2",
            title: "Cell Structure Poster",
            className: "General Science",
            completionPercent: 40,
            daysUntilDue: 4,
        }
    ],
    behaviorLogs: [
        { id: "B1", studentName: "Michael Chang", behaviorCode: "Outstanding Participation", type: "Positive", time: "09:12 AM" },
        { id: "B2", studentName: "Sarah Connor", behaviorCode: "Tardy", type: "Negative", time: "08:05 AM" },
    ],
    aiInsights: [
        "3 students in 9-C are trending below 70% average. Consider a review session. 🎯",
        "AP Physics 1 submission rate is higher than last term! 🚀",
        "Sarah missing class correlates with drop in quiz scores. 📊"
    ],
    recentMessages: [
        { id: "M1", senderName: "Mr. Khan", role: "Parent", snippet: "Hi, Aisha will be absent tomorrow due to...", time: "10:30 AM" },
        { id: "M2", senderName: "Principal Figgins", role: "Staff", snippet: "Please submit term grades by Friday.", time: "Yesterday" },
    ],
    resourceAccess: [
        { id: "R1", fileName: "Kinematics_Slides_v2.pdf", views: 45, className: "AP Physics 1" },
        { id: "R2", fileName: "Lab_Safety_Rules.docx", views: 102, className: "All Classes" },
    ],
    allergyAlerts: [
        { id: "AL1", studentName: "Emma Stone", allergen: "Peanuts", severity: "High", className: "11-A" },
        { id: "AL2", studentName: "Jacob Smith", allergen: "Penicillin", severity: "Medium", className: "9-C" }
    ],
    libraryStatus: {
        itemsOut: 4,
        overdue: 1,
        title: "Advanced Physics Vol 2"
    },
    sbgTracker: [
        { id: "SBG1", standard: "NGSS.PS2.A - Forces and Motion", masteryPercent: 78, assessedStudents: 22 },
        { id: "SBG2", standard: "NGSS.PS3.B - Conservation of Energy", masteryPercent: 45, assessedStudents: 25 },
        { id: "SBG3", standard: "NGSS.LS1.A - Structure and Function", masteryPercent: 92, assessedStudents: 30 }
    ]
};

// ============================================
// Hooks
// ============================================

export function useTeacherDashboardOverview() {
    return useQuery<TeacherDashboardData, Error>({
        queryKey: ['teacher-dashboard-overview'],
        queryFn: async () => {
            // Return mock data immediately for Phase 3 UI development
            return new Promise<TeacherDashboardData>((resolve) => {
                setTimeout(() => resolve(MOCK_TEACHER_DASHBOARD), 600);
            });
        },
        staleTime: 5 * 60 * 1000,
    });
}
