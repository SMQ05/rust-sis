import { useQuery } from '@tanstack/react-query';

// ============================================
// Types
// ============================================
export interface ChildSummary {
    id: string;
    name: string;
    grade: string;
    gpa: number;
    attendancePercent: number;
    avatarUrl?: string;
}

export interface FamilyAggregates {
    averageAttendance: number;
    totalFeesDueThisMonth: number;
    dueDays: number;
}

export interface CriticalAlert {
    id: string;
    type: 'Absence' | 'Fee' | 'Medical' | 'Grade';
    childId?: string;
    title: string;
    message: string;
    date: string;
    isRead: boolean;
}

export interface ChildGpaTrend {
    childId: string;
    history: { term: string; gpa: number }[];
}

export interface LedgerSnapshot {
    balance: number;
    currency: string;
    nextPaymentAmount: number;
    nextPaymentDate: string;
    recentTransactions: {
        id: string;
        description: string;
        amount: number;
        date: string;
        status: 'Paid' | 'Pending' | 'Failed';
    }[];
}

export interface FamilyEvent {
    id: string;
    title: string;
    date: string;
    type: 'Meeting' | 'School' | 'Sports' | 'Payment';
    childId?: string;
}

export interface BehaviorSummary {
    childId: string;
    merits: number;
    demerits: number;
    recent: string;
}

export interface OperationalStatus {
    cafeteriaBalance: number;
    libraryItemsOut: number;
    transportStatus: string;
}

export interface ParentDashboardData {
    childrenSummaries: ChildSummary[];
    familyAggregates: FamilyAggregates;
    criticalAlerts: CriticalAlert[];
    gpaTrends: ChildGpaTrend[];
    ledger: LedgerSnapshot;
    calendar: FamilyEvent[];
    aiInsights: string[];
    behaviorSummary: BehaviorSummary[];
    operations: OperationalStatus;
}

// ============================================
// Mock Data Generator
// ============================================
const MOCK_PARENT_DASHBOARD: ParentDashboardData = {
    childrenSummaries: [
        {
            id: "C1",
            name: "Aisha Khan",
            grade: "Grade 10",
            gpa: 3.82,
            attendancePercent: 96.5,
        },
        {
            id: "C2",
            name: "Omar Khan",
            grade: "Grade 6",
            gpa: 3.45,
            attendancePercent: 99.0,
        }
    ],
    familyAggregates: {
        averageAttendance: 97.75,
        totalFeesDueThisMonth: 1250,
        dueDays: 3,
    },
    criticalAlerts: [
        {
            id: "A1",
            type: "Fee",
            title: "Tuition Installment Due",
            message: "The $1,250 tuition installment is due in 3 days. Please submit payment via Stripe/PayPal.",
            date: new Date(Date.now() - 1000 * 60 * 60 * 2).toISOString(),
            isRead: false,
        },
        {
            id: "A2",
            type: "Medical",
            childId: "C1",
            title: "Medical Sweep Notification",
            message: "Aisha reported a mild headache. The clinic nurse provided water and rest. She is back in class.",
            date: new Date(Date.now() - 1000 * 60 * 60 * 24).toISOString(),
            isRead: true,
        }
    ],
    gpaTrends: [
        {
            childId: "C1",
            history: [
                { term: "Sep", gpa: 3.6 },
                { term: "Oct", gpa: 3.65 },
                { term: "Nov", gpa: 3.75 },
                { term: "Dec", gpa: 3.82 },
            ]
        },
        {
            childId: "C2",
            history: [
                { term: "Sep", gpa: 3.3 },
                { term: "Oct", gpa: 3.4 },
                { term: "Nov", gpa: 3.5 },
                { term: "Dec", gpa: 3.45 },
            ]
        }
    ],
    ledger: {
        balance: -1250, // They owe 1250
        currency: "USD",
        nextPaymentAmount: 1250,
        nextPaymentDate: new Date(Date.now() + 1000 * 60 * 60 * 24 * 3).toISOString(),
        recentTransactions: [
            { id: "T1", description: "Tuition - Fall Quarter", amount: 2500, date: "2026-01-05T10:00:00Z", status: "Paid" },
            { id: "T2", description: "Cafeteria Top-up (Omar)", amount: 50, date: "2026-02-12T08:30:00Z", status: "Paid" },
        ]
    },
    calendar: [
        { id: "E1", title: "Parent-Teacher Conference (Aisha)", date: new Date(Date.now() + 1000 * 60 * 60 * 24 * 5).toISOString(), type: "Meeting", childId: "C1" },
        { id: "E2", title: "Science Fair", date: new Date(Date.now() + 1000 * 60 * 60 * 24 * 8).toISOString(), type: "School" },
    ],
    aiInsights: [
        "Aisha's Math scores have improved by 8% this month! 📈",
        "Omar has missed 2 morning reading sessions. Consider checking in. 🤔"
    ],
    behaviorSummary: [
        { childId: "C1", merits: 45, demerits: 0, recent: "Outstanding Leadership" },
        { childId: "C2", merits: 12, demerits: 2, recent: "Talking in class" }
    ],
    operations: {
        cafeteriaBalance: 45.50,
        libraryItemsOut: 3,
        transportStatus: "Bus 12 on time (ETA 3:45 PM)"
    }
};

// ============================================
// Hooks
// ============================================

export function useParentDashboardOverview() {
    return useQuery<ParentDashboardData, Error>({
        queryKey: ['parent-dashboard-overview'],
        queryFn: async () => {
            // Return mock data immediately for Phase 2 UI development
            return new Promise<ParentDashboardData>((resolve) => {
                setTimeout(() => resolve(MOCK_PARENT_DASHBOARD), 600);
            });
        },
        staleTime: 5 * 60 * 1000,
    });
}
