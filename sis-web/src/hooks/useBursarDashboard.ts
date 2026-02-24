import { useQuery } from '@tanstack/react-query';

export interface FinanceHeroStats {
    outstandingAR: number;
    collectionRatePercent: number;
    cashFlowToday: number;
    tuitionTargetPercent: number;
}

export interface ARAgingItem {
    bucket: '0-30 Days' | '31-60 Days' | '61-90 Days' | '90+ Days';
    amount: number;
}

export interface DelinquentAccount {
    id: string;
    studentName: string;
    amount: number;
    daysPastDue: number;
    cause: string;
}

export interface PaymentInboxItem {
    id: string;
    payer: string;
    amount: number;
    status: 'Pending' | 'Approved' | 'Refund Requested';
    time: string;
    method: 'Credit Card' | 'ACH' | 'Wire';
}

export interface RevenueBreakdown {
    category: string;
    amount: number;
}

export interface BillingPreview {
    id: string;
    description: string;
    dueDate: string;
    projectedAmount: number;
}

export interface ScholarshipTracker {
    id: string;
    fundName: string;
    allocated: number;
    remaining: number;
}

export interface Transaction {
    id: string;
    studentName: string;
    type: 'Payment' | 'Refund' | 'Adjustment';
    amount: number;
    date: string;
    status: 'Cleared' | 'Pending' | 'Failed';
}

export interface FinanceDashboardData {
    hero: FinanceHeroStats;
    arAging: ARAgingItem[];
    topDelinquent: DelinquentAccount[];
    paymentInbox: PaymentInboxItem[];
    revenueBreakdown: RevenueBreakdown[];
    billingPreview: BillingPreview[];
    scholarships: ScholarshipTracker[];
    transactions: Transaction[];
    aiInsights: string[];
    // Optionals
    donorCrmSummary: { activeDonors: number; ytdContributions: number };
    expenseQueue: number;
}

const MOCK_FINANCE_DASHBOARD: FinanceDashboardData = {
    hero: {
        outstandingAR: 245000,
        collectionRatePercent: 94.2,
        cashFlowToday: 32500,
        tuitionTargetPercent: 88,
    },
    arAging: [
        { bucket: "0-30 Days", amount: 150000 },
        { bucket: "31-60 Days", amount: 65000 },
        { bucket: "61-90 Days", amount: 20000 },
        { bucket: "90+ Days", amount: 10000 },
    ],
    topDelinquent: [
        { id: "D1", studentName: "Smith Family", amount: 8400, daysPastDue: 92, cause: "Card Expired" },
        { id: "D2", studentName: "Johnson Family", amount: 6200, daysPastDue: 65, cause: "Bank Transfer Failed" },
        { id: "D3", studentName: "Williams Family", amount: 4500, daysPastDue: 45, cause: "Disputed Charge" },
    ],
    paymentInbox: [
        { id: "P1", payer: "Emma Stone", amount: 2500, status: "Pending", time: "10 mins ago", method: "ACH" },
        { id: "P2", payer: "Michael Chang", amount: 1200, status: "Refund Requested", time: "1 hour ago", method: "Credit Card" },
        { id: "P3", payer: "Sarah Connor", amount: 800, status: "Pending", time: "2 hours ago", method: "Wire" },
    ],
    revenueBreakdown: [
        { category: "Tuition", amount: 1200000 },
        { category: "Fees", amount: 150000 },
        { category: "Housing", amount: 350000 },
        { category: "Dining", amount: 200000 },
    ],
    billingPreview: [
        { id: "B1", description: "Spring 2026 Tuition Installment 2", dueDate: "Mar 15, 2026", projectedAmount: 450000 },
        { id: "B2", description: "Housing & Dining April", dueDate: "Apr 01, 2026", projectedAmount: 125000 },
    ],
    scholarships: [
        { id: "S1", fundName: "Merit Excellence Fund", allocated: 250000, remaining: 50000 },
        { id: "S2", fundName: "Alumni Need-Based Grant", allocated: 150000, remaining: 15000 },
    ],
    transactions: [
        { id: "TX1", studentName: "John Doe", type: "Payment", amount: 2500, date: "Today 10:30 AM", status: "Cleared" },
        { id: "TX2", studentName: "Jane Smith", type: "Refund", amount: -450, date: "Yesterday", status: "Pending" },
        { id: "TX3", studentName: "Robert Fox", type: "Adjustment", amount: -100, date: "Yesterday", status: "Cleared" },
    ],
    aiInsights: [
        "AR Aging > 90 days has increased by 15% this month. Consider sending automated notices. 📈",
        "Tuition collection is currently 4% behind the historical average for Spring terms. 📊",
        "3 high-value payments ($10k+) failed via ACH yesterday. Require manual follow-up. ⚠️"
    ],
    donorCrmSummary: {
        activeDonors: 142,
        ytdContributions: 450000
    },
    expenseQueue: 12
};

export function useBursarDashboardOverview() {
    return useQuery<FinanceDashboardData, Error>({
        queryKey: ['bursar-dashboard-overview'],
        queryFn: async () => {
            return new Promise<FinanceDashboardData>((resolve) => {
                setTimeout(() => resolve(MOCK_FINANCE_DASHBOARD), 600);
            });
        },
        staleTime: 5 * 60 * 1000,
    });
}
