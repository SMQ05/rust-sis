import { useQuery } from '@tanstack/react-query';
import { apiClient } from '../services/api';

export interface AttendanceHeroStats {
    schoolWidePercent: number;
    pendingDiscrepancies: number;
    lateArrivals: number;
    truancyAlerts: number;
}

export interface DailyRosterEntry {
    id: string;
    studentName: string;
    grade: string;
    teacherMark: 'P' | 'A' | 'T' | null;
    clerkMark: 'P' | 'A' | 'T' | 'E' | 'U' | null;
    status: 'Verified' | 'Discrepancy' | 'Pending';
}

export interface DiscrepancyQueueItem {
    id: string;
    studentName: string;
    period: string;
    conflict: string;
    priority: 'High' | 'Medium' | 'Low';
    timeDetected: string;
}

export interface LateEarlyLog {
    id: string;
    studentName: string;
    type: 'Late Arrival' | 'Early Dismissal';
    time: string;
    reason: string;
}

export interface PendingExcuse {
    id: string;
    studentName: string;
    dateOfAbsence: string;
    type: 'Parent Note' | 'Doctor Note' | 'Photo';
    submittedAt: string;
}

export interface AbsenceCodeData {
    code: string;
    count: number;
}

export interface ChronicAbsentee {
    id: string;
    studentName: string;
    grade: string;
    absencesYTD: number;
    trend: 'Improving' | 'Worsening' | 'Stable';
}

export interface AttendanceDashboardData {
    hero: AttendanceHeroStats;
    roster: DailyRosterEntry[];
    discrepancies: DiscrepancyQueueItem[];
    lateEarly: LateEarlyLog[];
    excuses: PendingExcuse[];
    absenceCodes: AbsenceCodeData[];
    chronicAbsentees: ChronicAbsentee[];
    aiInsights: string[];
    // Optionals
    subCoverageGaps: number;
    perfectAttendanceCount: number;
}

export function useAttendanceDashboardOverview() {
    return useQuery<AttendanceDashboardData, Error>({
        queryKey: ['attendance-dashboard-overview'],
        queryFn: async () => {
            const response = await apiClient.get('/attendance-clerk/dashboard');
            const data = response.data;

            // Map the C++ backend's object-based aiInsights payload to the strict string format expected by the UI.
            if (data.aiInsights && Array.isArray(data.aiInsights)) {
                data.aiInsights = data.aiInsights.map((insight: any) =>
                    typeof insight === 'object' ? insight.description : insight
                );
            }

            return data;
        },
        staleTime: 5 * 60 * 1000,
    });
}
