import { useQuery } from '@tanstack/react-query';

// Hero Stats
export interface HRHeroStats {
    staffHeadcount: number;
    turnoverPercent: number;
    turnoverSparkline: number[];
    certExpiryAlerts: number;
    pendingLeaveRequests: number;
    substitutePoolPercent: number;
}

// Certification
export interface Certification {
    id: string;
    staffName: string;
    role: string;
    certification: string;
    expiryDate: string;
    daysRemaining: number;
    urgency: 'Critical' | 'Warning' | 'Notice';
}

// Leave Request
export interface LeaveRequest {
    id: string;
    staffName: string;
    role: string;
    leaveType: 'Sick' | 'Personal' | 'Vacation' | 'Bereavement' | 'Maternity' | 'Paternity';
    startDate: string;
    endDate: string;
    days: number;
    status: 'Pending' | 'Approved' | 'Denied';
    submittedDate: string;
}

// Substitute Assignment
export interface SubstituteSlot {
    id: string;
    absentTeacher: string;
    subject: string;
    grade: string;
    date: string;
    period: string;
    substituteName?: string;
    status: 'Open' | 'Filled' | 'Confirmed';
}

// Performance Evaluation
export interface PerformanceReview {
    id: string;
    staffName: string;
    role: string;
    reviewType: 'Annual' | 'Probation' | 'Peer' | 'Self';
    dueDate: string;
    status: 'Not Started' | 'In Progress' | 'Completed';
    completionPercent: number;
}

// Onboarding
export interface OnboardingCandidate {
    id: string;
    name: string;
    role: string;
    department: string;
    startDate: string;
    currentStep: string;
    totalSteps: number;
    completedSteps: number;
    progressPercent: number;
}

// PD Credit
export interface PDCredit {
    id: string;
    staffName: string;
    role: string;
    creditsEarned: number;
    creditsRequired: number;
    compliancePercent: number;
    lastTraining: string;
}

// Vacancy
export interface Vacancy {
    id: string;
    position: string;
    department: string;
    status: 'Open' | 'Interviewing' | 'Offer Pending' | 'On Hold';
    daysOpen: number;
    applicants: number;
}

// AI Insight
export interface HRInsight {
    type: 'alert' | 'opportunity' | 'trend';
    message: string;
}

// Activity
export interface HRActivity {
    id: string;
    action: string;
    staffName: string;
    timestamp: string;
    user: string;
}

// Main Dashboard Data
export interface HRDashboardData {
    hero: HRHeroStats;
    certifications: Certification[];
    leaveRequests: LeaveRequest[];
    substituteSlots: SubstituteSlot[];
    performanceReviews: PerformanceReview[];
    onboarding: OnboardingCandidate[];
    pdCredits: PDCredit[];
    vacancies: Vacancy[];
    aiInsights: HRInsight[];
    recentActivity: HRActivity[];
    // Optionals
    diversityMetrics: {
        gender: { label: string; value: number; color: string }[];
        ethnicity: { label: string; value: number; color: string }[];
    };
    staffSatisfaction: number;
}

const MOCK_HR_DASHBOARD: HRDashboardData = {
    hero: {
        staffHeadcount: 142,
        turnoverPercent: 8.5,
        turnoverSparkline: [12, 10, 11, 9, 10, 8, 8.5],
        certExpiryAlerts: 7,
        pendingLeaveRequests: 12,
        substitutePoolPercent: 78,
    },
    certifications: [
        { id: 'C1', staffName: 'Dr. Sarah Johnson', role: 'Science Teacher', certification: 'Chemistry Teaching License', expiryDate: '2024-03-15', daysRemaining: 18, urgency: 'Critical' },
        { id: 'C2', staffName: 'Michael Chen', role: 'Math Teacher', certification: 'Advanced Calculus Cert', expiryDate: '2024-03-22', daysRemaining: 25, urgency: 'Critical' },
        { id: 'C3', staffName: 'Emily Rodriguez', role: 'SPED Teacher', certification: 'Special Ed License', expiryDate: '2024-04-10', daysRemaining: 44, urgency: 'Warning' },
        { id: 'C4', staffName: 'James Wilson', role: 'PE Teacher', certification: 'First Aid/CPR', expiryDate: '2024-04-25', daysRemaining: 59, urgency: 'Warning' },
        { id: 'C5', staffName: 'Lisa Park', role: 'Art Teacher', certification: 'Art Therapy Cert', expiryDate: '2024-05-15', daysRemaining: 79, urgency: 'Notice' },
        { id: 'C6', staffName: 'Robert Brown', role: 'Principal', certification: 'Admin License', expiryDate: '2024-06-01', daysRemaining: 95, urgency: 'Notice' },
    ],
    leaveRequests: [
        { id: 'L1', staffName: 'Jennifer Adams', role: 'English Teacher', leaveType: 'Vacation', startDate: '2024-03-10', endDate: '2024-03-15', days: 5, status: 'Pending', submittedDate: 'Yesterday' },
        { id: 'L2', staffName: 'David Kim', role: 'History Teacher', leaveType: 'Sick', startDate: '2024-03-05', endDate: '2024-03-06', days: 1, status: 'Pending', submittedDate: 'Today' },
        { id: 'L3', staffName: 'Maria Garcia', role: 'Counselor', leaveType: 'Personal', startDate: '2024-03-12', endDate: '2024-03-13', days: 2, status: 'Pending', submittedDate: '2 days ago' },
        { id: 'L4', staffName: 'Thomas Lee', role: 'IT Coordinator', leaveType: 'Bereavement', startDate: '2024-03-08', endDate: '2024-03-12', days: 4, status: 'Pending', submittedDate: 'Yesterday' },
        { id: 'L5', staffName: 'Amanda White', role: 'Librarian', leaveType: 'Vacation', startDate: '2024-03-20', endDate: '2024-03-22', days: 2, status: 'Pending', submittedDate: '3 days ago' },
    ],
    substituteSlots: [
        { id: 'S1', absentTeacher: 'Jennifer Adams', subject: 'English Literature', grade: '11th', date: 'Today', period: 'Period 2', status: 'Open' },
        { id: 'S2', absentTeacher: 'David Kim', subject: 'World History', grade: '9th', date: 'Today', period: 'Period 4', substituteName: 'Mark Stevens', status: 'Filled' },
        { id: 'S3', absentTeacher: 'Jennifer Adams', subject: 'Creative Writing', grade: '10th', date: 'Today', period: 'Period 5', substituteName: 'Sarah Miller', status: 'Confirmed' },
        { id: 'S4', absentTeacher: 'Thomas Lee', subject: 'Computer Science', grade: '12th', date: 'Tomorrow', period: 'Period 3', status: 'Open' },
        { id: 'S5', absentTeacher: 'Jennifer Adams', subject: 'AP English', grade: '12th', date: 'Tomorrow', period: 'Period 1', status: 'Open' },
    ],
    performanceReviews: [
        { id: 'P1', staffName: 'Dr. Sarah Johnson', role: 'Science Teacher', reviewType: 'Annual', dueDate: '2024-03-20', status: 'In Progress', completionPercent: 60 },
        { id: 'P2', staffName: 'Michael Chen', role: 'Math Teacher', reviewType: 'Annual', dueDate: '2024-03-25', status: 'Not Started', completionPercent: 0 },
        { id: 'P3', staffName: 'Emily Rodriguez', role: 'SPED Teacher', reviewType: 'Probation', dueDate: '2024-03-18', status: 'In Progress', completionPercent: 75 },
        { id: 'P4', staffName: 'James Wilson', role: 'PE Teacher', reviewType: 'Peer', dueDate: '2024-03-30', status: 'Completed', completionPercent: 100 },
        { id: 'P5', staffName: 'New Teacher A', role: 'English Teacher', reviewType: 'Probation', dueDate: '2024-03-15', status: 'Not Started', completionPercent: 0 },
    ],
    onboarding: [
        { id: 'O1', name: 'Jessica Taylor', role: 'Biology Teacher', department: 'Science', startDate: '2024-03-15', currentStep: 'Background Check', totalSteps: 8, completedSteps: 5, progressPercent: 62 },
        { id: 'O2', name: 'Kevin Martinez', role: 'Counselor', department: 'Student Services', startDate: '2024-03-20', currentStep: 'Contract Signing', totalSteps: 8, completedSteps: 7, progressPercent: 88 },
        { id: 'O3', name: 'Rachel Green', role: 'Art Teacher', department: 'Arts', startDate: '2024-03-25', currentStep: 'Document Upload', totalSteps: 8, completedSteps: 3, progressPercent: 37 },
        { id: 'O4', name: 'Daniel Lee', role: 'IT Support', department: 'Technology', startDate: '2024-04-01', currentStep: 'Orientation Scheduled', totalSteps: 8, completedSteps: 2, progressPercent: 25 },
    ],
    pdCredits: [
        { id: 'PD1', staffName: 'Dr. Sarah Johnson', role: 'Science Teacher', creditsEarned: 28, creditsRequired: 30, compliancePercent: 93, lastTraining: 'STEM Workshop (Feb)' },
        { id: 'PD2', staffName: 'Michael Chen', role: 'Math Teacher', creditsEarned: 32, creditsRequired: 30, compliancePercent: 107, lastTraining: 'Data Analytics (Jan)' },
        { id: 'PD3', staffName: 'Emily Rodriguez', role: 'SPED Teacher', creditsEarned: 22, creditsRequired: 35, compliancePercent: 63, lastTraining: 'IEP Training (Dec)' },
        { id: 'PD4', staffName: 'James Wilson', role: 'PE Teacher', creditsEarned: 18, creditsRequired: 20, compliancePercent: 90, lastTraining: 'Health Ed (Jan)' },
        { id: 'PD5', staffName: 'Lisa Park', role: 'Art Teacher', creditsEarned: 25, creditsRequired: 25, compliancePercent: 100, lastTraining: 'Digital Arts (Feb)' },
    ],
    vacancies: [
        { id: 'V1', position: 'Physics Teacher', department: 'Science', status: 'Interviewing', daysOpen: 15, applicants: 8 },
        { id: 'V2', position: 'School Nurse', department: 'Health', status: 'Open', daysOpen: 22, applicants: 3 },
        { id: 'V3', position: 'Administrative Assistant', department: 'Admin', status: 'Offer Pending', daysOpen: 10, applicants: 12 },
        { id: 'V4', position: 'Spanish Teacher', department: 'Languages', status: 'Open', daysOpen: 30, applicants: 5 },
    ],
    aiInsights: [
        { type: 'alert', message: 'High turnover risk detected in Science Department. 3 teachers showing engagement decline.' },
        { type: 'opportunity', message: '5 substitutes available for next week. Coverage rate can improve to 95%.' },
        { type: 'trend', message: 'PD compliance up 15% this quarter. Teachers responding well to flexible online options.' },
    ],
    recentActivity: [
        { id: 'A1', action: 'Approved leave request', staffName: 'Jennifer Adams', timestamp: '10 mins ago', user: 'You' },
        { id: 'A2', action: 'Assigned substitute', staffName: 'Mark Stevens → David Kim', timestamp: '1 hour ago', user: 'You' },
        { id: 'A3', action: 'Sent cert renewal reminder', staffName: 'Dr. Sarah Johnson', timestamp: '2 hours ago', user: 'You' },
        { id: 'A4', action: 'Completed performance review', staffName: 'James Wilson', timestamp: 'Yesterday', user: 'You' },
    ],
    diversityMetrics: {
        gender: [
            { label: 'Female', value: 68, color: '#ec4899' },
            { label: 'Male', value: 31, color: '#6366f1' },
            { label: 'Non-binary', value: 3, color: '#10b981' },
        ],
        ethnicity: [
            { label: 'White', value: 58, color: '#6366f1' },
            { label: 'Hispanic', value: 22, color: '#f59e0b' },
            { label: 'Black', value: 12, color: '#10b981' },
            { label: 'Asian', value: 6, color: '#ec4899' },
            { label: 'Other', value: 2, color: '#8b5cf6' },
        ],
    },
    staffSatisfaction: 4.2,
};

export function useHRDashboardOverview() {
    return useQuery<HRDashboardData, Error>({
        queryKey: ['hr-dashboard-overview'],
        queryFn: async () => {
            return new Promise<HRDashboardData>((resolve) => {
                setTimeout(() => resolve(MOCK_HR_DASHBOARD), 600);
            });
        },
        staleTime: 5 * 60 * 1000,
    });
}
