import { useQuery } from '@tanstack/react-query';

// Hero Stats
export interface CounselorHeroStats {
    urgentReferrals: number;
    activeCaseload: number;
    spedCaseload: number;
    upcomingSessions: number;
    atRiskFlags: number;
}

// Caseload Student
export interface CaseloadStudent {
    id: string;
    name: string;
    grade: string;
    riskLevel: 'Critical' | 'High' | 'Medium' | 'Low';
    lastContact: string;
    iepStatus?: 'Active' | 'Pending' | 'None';
    accommodationCount: number;
}

// Referral
export interface Referral {
    id: string;
    studentName: string;
    grade: string;
    reason: string;
    referredBy: string;
    priority: 'Urgent' | 'High' | 'Normal';
    status: 'New' | 'In Progress' | 'Resolved';
    dateSubmitted: string;
}

// Session
export interface Session {
    id: string;
    studentName: string;
    time: string;
    type: 'Individual' | 'Group' | 'IEP Meeting' | 'Parent Consult';
    platform: 'Zoom' | 'Teams' | 'In Person';
    notesPreview?: string;
}

// IEP Goal
export interface IEPGoal {
    id: string;
    studentName: string;
    goal: string;
    progress: number;
    dueDate: string;
    status: 'On Track' | 'At Risk' | 'Behind';
}

// BIP Incident
export interface BIPIncident {
    id: string;
    studentName: string;
    behavior: string;
    date: string;
    interventions: string[];
    frequency30Day: number;
}

// College/Career Pipeline
export interface PipelineStage {
    stage: string;
    count: number;
    color: string;
}

// AI Insight
export interface CounselorInsight {
    type: 'alert' | 'opportunity' | 'trend';
    message: string;
}

// Confidential Activity
export interface ConfidentialActivity {
    id: string;
    action: string;
    studentName: string;
    timestamp: string;
    user: string;
}

// Main Dashboard Data
export interface CounselorDashboardData {
    hero: CounselorHeroStats;
    caseload: CaseloadStudent[];
    referrals: Referral[];
    upcomingSessions: Session[];
    iepGoals: IEPGoal[];
    bipIncidents: BIPIncident[];
    pipeline: PipelineStage[];
    aiInsights: CounselorInsight[];
    recentActivity: ConfidentialActivity[];
    // Optionals
    mentalHealthScreenings: number;
    parentCommunications: number;
}

const MOCK_COUNSELOR_DASHBOARD: CounselorDashboardData = {
    hero: {
        urgentReferrals: 4,
        activeCaseload: 42,
        spedCaseload: 18,
        upcomingSessions: 8,
        atRiskFlags: 7,
    },
    caseload: [
        { id: 'S1', name: 'Marcus Johnson', grade: '10th', riskLevel: 'Critical', lastContact: '2 hours ago', iepStatus: 'Active', accommodationCount: 5 },
        { id: 'S2', name: 'Emily Chen', grade: '11th', riskLevel: 'High', lastContact: '1 day ago', iepStatus: 'Active', accommodationCount: 3 },
        { id: 'S3', name: 'Tyler Williams', grade: '9th', riskLevel: 'Medium', lastContact: '3 days ago', iepStatus: 'Pending', accommodationCount: 2 },
        { id: 'S4', name: 'Sofia Rodriguez', grade: '12th', riskLevel: 'Low', lastContact: '1 week ago', iepStatus: 'None', accommodationCount: 0 },
        { id: 'S5', name: 'Jamal Brown', grade: '10th', riskLevel: 'High', lastContact: '2 days ago', iepStatus: 'Active', accommodationCount: 4 },
        { id: 'S6', name: 'Aisha Patel', grade: '11th', riskLevel: 'Medium', lastContact: '4 days ago', iepStatus: 'None', accommodationCount: 1 },
    ],
    referrals: [
        { id: 'R1', studentName: 'Marcus Johnson', grade: '10th', reason: 'Sudden decline in academic performance', referredBy: 'Ms. Thompson (Math)', priority: 'Urgent', status: 'New', dateSubmitted: 'Today' },
        { id: 'R2', studentName: 'David Kim', grade: '9th', reason: 'Social isolation concerns', referredBy: 'Coach Martinez', priority: 'High', status: 'In Progress', dateSubmitted: 'Yesterday' },
        { id: 'R3', studentName: 'Olivia Martinez', grade: '11th', reason: 'Anxiety during assessments', referredBy: 'Mr. Davis (Science)', priority: 'Normal', status: 'New', dateSubmitted: '2 days ago' },
        { id: 'R4', studentName: 'James Wilson', grade: '12th', reason: 'College application stress', referredBy: 'Self-referred', priority: 'Normal', status: 'In Progress', dateSubmitted: '3 days ago' },
    ],
    upcomingSessions: [
        { id: 'SE1', studentName: 'Marcus Johnson', time: '10:00 AM', type: 'Individual', platform: 'Zoom', notesPreview: 'Follow-up on attendance...' },
        { id: 'SE2', studentName: 'IEP Meeting - Emily Chen', time: '11:30 AM', type: 'IEP Meeting', platform: 'In Person', notesPreview: 'Annual review' },
        { id: 'SE3', studentName: 'Group Session (Grief)', time: '1:00 PM', type: 'Group', platform: 'Teams', notesPreview: '5 students enrolled' },
        { id: 'SE4', studentName: 'Tyler Williams', time: '2:30 PM', type: 'Individual', platform: 'In Person', notesPreview: 'Check-in on 504 plan' },
    ],
    iepGoals: [
        { id: 'IEP1', studentName: 'Marcus Johnson', goal: 'Complete 80% of assignments on time', progress: 65, dueDate: 'Dec 15', status: 'At Risk' },
        { id: 'IEP2', studentName: 'Emily Chen', goal: 'Use anxiety coping strategies independently', progress: 85, dueDate: 'Dec 20', status: 'On Track' },
        { id: 'IEP3', studentName: 'Jamal Brown', goal: 'Maintain appropriate classroom behavior', progress: 70, dueDate: 'Dec 10', status: 'At Risk' },
        { id: 'IEP4', studentName: 'Sophie Taylor', goal: 'Read grade-level text with 90% accuracy', progress: 92, dueDate: 'Jan 15', status: 'On Track' },
    ],
    bipIncidents: [
        { id: 'B1', studentName: 'Jamal Brown', behavior: 'Disruption during transitions', date: 'Today', interventions: ['Visual schedule', 'Break card'], frequency30Day: 8 },
        { id: 'B2', studentName: 'Alex Rivera', behavior: 'Aggression (verbal)', date: 'Yesterday', interventions: ['De-escalation', 'Cool-down space'], frequency30Day: 3 },
        { id: 'B3', studentName: 'Marcus Johnson', behavior: 'Task avoidance', date: '2 days ago', interventions: ['Chunking tasks', 'Choice menu'], frequency30Day: 12 },
    ],
    pipeline: [
        { stage: 'Exploration', count: 45, color: '#6366f1' },
        { stage: 'Resume Building', count: 38, color: '#8b5cf6' },
        { stage: 'Applications', count: 32, color: '#a855f7' },
        { stage: 'Accepted', count: 28, color: '#d946ef' },
        { stage: 'Committed', count: 18, color: '#ec4899' },
    ],
    aiInsights: [
        { type: 'alert', message: '3 students in caseload show sudden GPA drops (>0.5). Recommend immediate check-ins.' },
        { type: 'opportunity', message: 'Group counseling opportunity: 7 students reporting test anxiety. Consider forming a study skills group.' },
        { type: 'trend', message: 'IEP goal completion rate up 12% this quarter. Positive momentum in accommodations usage.' },
    ],
    recentActivity: [
        { id: 'A1', action: 'Viewed confidential file', studentName: 'Marcus Johnson', timestamp: '10 mins ago', user: 'You' },
        { id: 'A2', action: 'Updated IEP goal progress', studentName: 'Emily Chen', timestamp: '1 hour ago', user: 'You' },
        { id: 'A3', action: 'Added session notes', studentName: 'Tyler Williams', timestamp: '3 hours ago', user: 'You' },
        { id: 'A4', action: 'Referred to external provider', studentName: 'Sofia Rodriguez', timestamp: 'Yesterday', user: 'You' },
    ],
    mentalHealthScreenings: 23,
    parentCommunications: 8,
};

export function useCounselorDashboardOverview() {
    return useQuery<CounselorDashboardData, Error>({
        queryKey: ['counselor-dashboard-overview'],
        queryFn: async () => {
            return new Promise<CounselorDashboardData>((resolve) => {
                setTimeout(() => resolve(MOCK_COUNSELOR_DASHBOARD), 600);
            });
        },
        staleTime: 5 * 60 * 1000,
    });
}
