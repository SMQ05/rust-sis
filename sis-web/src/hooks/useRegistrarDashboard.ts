import { useQuery } from '@tanstack/react-query';

export interface RegistrarHeroStats {
    termProgressPercent: number;
    graduationReadinessPercent: number;
    scheduleCompletionPercent: number;
    pendingActions: number;
}

export interface ConflictWarning {
    id: string;
    studentName: string;
    course: string;
    type: 'Double Booked' | 'Missing Prereq' | 'Waitlist';
    severity: 'High' | 'Medium' | 'Low';
    time: string;
}

export interface CourseRequestFunnel {
    stage: string;
    count: number;
}

export interface GradebookStatus {
    id: string;
    teacherName: string;
    course: string;
    status: 'Submitted' | 'In Progress' | 'Overdue';
    lastUpdated: string;
}

export interface GraduationTracker {
    id: string;
    studentName: string;
    missingRequirement: string;
    cohortYear: string;
    status: 'At Risk' | 'On Track';
}

export interface RecentActivity {
    id: string;
    user: string;
    action: string;
    target: string;
    time: string;
}

export interface RegistrarDashboardData {
    hero: RegistrarHeroStats;
    conflictWarnings: ConflictWarning[];
    courseRequests: CourseRequestFunnel[];
    gradebookStatuses: GradebookStatus[];
    graduationTracker: GraduationTracker[];
    aiInsights: string[];
    recentActivity: RecentActivity[];
    complianceStatus: {
        exportType: string;
        lastRun: string;
        status: 'Success' | 'Pending' | 'Failed';
    }[];
    // Optionals
    waitlistCount: number;
    alignmentIssues: number;
}

const MOCK_REGISTRAR_DASHBOARD: RegistrarDashboardData = {
    hero: {
        termProgressPercent: 65,
        graduationReadinessPercent: 88,
        scheduleCompletionPercent: 92,
        pendingActions: 14,
    },
    conflictWarnings: [
        { id: "C1", studentName: "Michael Chang", course: "AP Physics 1", type: "Double Booked", severity: "High", time: "10 mins ago" },
        { id: "C2", studentName: "Sarah Connor", course: "Calculus BC", type: "Missing Prereq", severity: "High", time: "1 hour ago" },
        { id: "C3", studentName: "James Dean", course: "Art History", type: "Waitlist", severity: "Medium", time: "2 hours ago" },
    ],
    courseRequests: [
        { stage: "Requested", count: 450 },
        { stage: "Approved", count: 320 },
        { stage: "Scheduled", count: 290 },
        { stage: "Waitlisted", count: 45 },
    ],
    gradebookStatuses: [
        { id: "G1", teacherName: "Mr. Anderson", course: "AP Physics 1", status: "Submitted", lastUpdated: "Today 09:00 AM" },
        { id: "G2", teacherName: "Ms. Frizzle", course: "Biology", status: "Overdue", lastUpdated: "Yesterday" },
        { id: "G3", teacherName: "Mr. Feeny", course: "History", status: "In Progress", lastUpdated: "2 days ago" },
    ],
    graduationTracker: [
        { id: "GT1", studentName: "John Smith", missingRequirement: "0.5 PE Credit", cohortYear: "2026", status: "At Risk" },
        { id: "GT2", studentName: "Emma Stone", missingRequirement: "Community Service", cohortYear: "2026", status: "On Track" },
    ],
    aiInsights: [
        "3 seniors are missing PE credits for graduation. 🚨",
        "AP Calculus BC has 15 waitlisted students. Consider opening a new section. 📈",
        "Ms. Frizzle's grades are overdue by 24 hours. ⏳"
    ],
    recentActivity: [
        { id: "A1", user: "Admin (You)", action: "Approved Schedule Override", target: "Michael Chang", time: "15 mins ago" },
        { id: "A2", user: "System", action: "Generated Ed-Fi Export", target: "State Reporting", time: "1 hour ago" },
    ],
    complianceStatus: [
        { exportType: "Ed-Fi State Report", lastRun: "Today, 02:00 AM", status: "Success" },
        { exportType: "OneRoster Sync", lastRun: "Pending execution", status: "Pending" },
    ],
    waitlistCount: 45,
    alignmentIssues: 3,
};

export function useRegistrarDashboardOverview() {
    return useQuery<RegistrarDashboardData, Error>({
        queryKey: ['registrar-dashboard-overview'],
        queryFn: async () => {
            return new Promise<RegistrarDashboardData>((resolve) => {
                setTimeout(() => resolve(MOCK_REGISTRAR_DASHBOARD), 600);
            });
        },
        staleTime: 5 * 60 * 1000,
    });
}
