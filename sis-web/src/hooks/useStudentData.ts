import { useQuery } from '@tanstack/react-query';
import { apiClient } from '../services/api';

// ============================================
// Types
// ============================================
export interface StudentHeroStats {
  gpa: number;
  gpaScale: number;
  gpaSparkline: number[];
  aiPrediction: string;
  streakDays: number;
  assignmentsDueThisWeek: number;
}

export interface StudentAssignment {
  id: string;
  title: string;
  subject: string;
  dueDate: string;
  status: 'Not Started' | 'In Progress' | 'Submitted';
  type: 'Homework' | 'MCQ' | 'Project' | 'Reading';
}

export interface StudentSubjectProgress {
  subject: string;
  score: number;
  trend: 'up' | 'down' | 'flat';
  history: number[]; // e.g. last 6 weeks
}

export interface RadarSkills {
  subject: string;
  skill: number;
  fullMark: number;
}

export interface RecentGrade {
  id: string;
  title: string;
  type: 'MCQ' | 'Essay' | 'Attendance' | 'Project';
  scoreText: string;
  scoreValue: number; // 0-100
  date: string;
}

export interface TodayScheduleItem {
  id: string;
  periodName: string;
  subject: string;
  startTime: string;
  endTime: string;
  teacherName: string;
  room: string;
  isLive: boolean; // if true, show "Join Zoom/Teams" button
  meetingLink?: string;
}

export interface StudentDashboardData {
  hero: StudentHeroStats;
  assignmentsDue: StudentAssignment[];
  progressCharts: {
    lineData: { week: string; Math: number; Science: number; English: number; History: number }[];
    radarData: RadarSkills[];
    mcqBarData: { topic: string; score: number; classAvg: number }[];
  };
  recentGrades: RecentGrade[];
  schedule: TodayScheduleItem[];
  attendancePercentage: number;
  aiCoachMessage: string;
  aiVideoRecLink: string;
}

// ============================================
// API Functions (with mock fallback)
// ============================================
async function fetchOrMock<T>(url: string, mockData: T, params?: Record<string, unknown>): Promise<T> {
  try {
    const response = await apiClient.get(url, { params });
    return response.data;
  } catch {
    return mockData;
  }
}

// ============================================
// Deep Mock Data (Fallbacks)
// ============================================
const MOCK_STUDENT_DASHBOARD: StudentDashboardData = {
  hero: {
    gpa: 3.82,
    gpaScale: 4.0,
    gpaSparkline: [3.4, 3.5, 3.6, 3.8, 3.75, 3.82],
    aiPrediction: "On track to graduate with honors",
    streakDays: 7,
    assignmentsDueThisWeek: 3
  },
  assignmentsDue: [
    { id: '1', title: 'Algebra II - Chapter 4 Problem Set', subject: 'Math', dueDate: 'Today, 11:59 PM', status: 'Not Started', type: 'Homework' },
    { id: '2', title: 'Cellular Respiration Lab Report', subject: 'Biology', dueDate: 'Tomorrow', status: 'In Progress', type: 'Project' },
    { id: '3', title: 'Hamlet Act I Analysis', subject: 'Literature', dueDate: 'Friday', status: 'Submitted', type: 'Reading' },
    { id: '4', title: 'Mid-Term History MCQ prep', subject: 'History', dueDate: 'Next Monday', status: 'Not Started', type: 'MCQ' }
  ],
  progressCharts: {
    lineData: [
      { week: 'W1', Math: 85, Science: 82, English: 90, History: 88 },
      { week: 'W2', Math: 88, Science: 85, English: 89, History: 92 },
      { week: 'W3', Math: 86, Science: 88, English: 92, History: 90 },
      { week: 'W4', Math: 90, Science: 92, English: 95, History: 89 },
      { week: 'W5', Math: 94, Science: 95, English: 94, History: 94 },
    ],
    radarData: [
      { subject: 'Problem Solving', skill: 90, fullMark: 100 },
      { subject: 'Writing', skill: 85, fullMark: 100 },
      { subject: 'Comprehension', skill: 95, fullMark: 100 },
      { subject: 'Lab Work', skill: 88, fullMark: 100 },
      { subject: 'Participation', skill: 100, fullMark: 100 },
    ],
    mcqBarData: [
      { topic: 'Polynomials', score: 92, classAvg: 78 },
      { topic: 'Genetics', score: 85, classAvg: 80 },
      { topic: 'US Civil War', score: 98, classAvg: 85 },
    ]
  },
  recentGrades: [
    { id: 'g1', title: 'Chapter 3 MCQ', type: 'MCQ', scoreText: '92%', scoreValue: 92, date: 'Yesterday' },
    { id: 'g2', title: 'Romeo & Juliet Essay', type: 'Essay', scoreText: 'A-', scoreValue: 90, date: '2 days ago' },
    { id: 'g3', title: 'Weekly Attendance', type: 'Attendance', scoreText: '100%', scoreValue: 100, date: 'This Week' },
    { id: 'g4', title: 'Frog Dissection Lab', type: 'Project', scoreText: '88%', scoreValue: 88, date: 'Last Week' },
    { id: 'g5', title: 'Pop Quiz 5', type: 'MCQ', scoreText: '75%', scoreValue: 75, date: 'Last Week' }
  ],
  schedule: [
    { id: 's1', periodName: 'Period 1', subject: 'AP Calculus', startTime: '08:00 AM', endTime: '08:50 AM', teacherName: 'Mr. Davis', room: 'Room 402', isLive: true, meetingLink: 'https://zoom.us/j/demo' },
    { id: 's2', periodName: 'Period 2', subject: 'AP Physics', startTime: '08:55 AM', endTime: '09:45 AM', teacherName: 'Dr. Smith', room: 'Lab 2', isLive: false },
    { id: 's3', periodName: 'Period 3', subject: 'English Lit', startTime: '10:00 AM', endTime: '10:50 AM', teacherName: 'Ms. Robinson', room: 'Room 205', isLive: false },
    { id: 's4', periodName: 'Lunch', subject: 'Break', startTime: '10:50 AM', endTime: '11:30 AM', teacherName: '', room: 'Cafeteria', isLive: false }
  ],
  attendancePercentage: 98.7,
  aiCoachMessage: "Focus on AP Physics – you're 12% behind the class average in Kinematics. Here's a 10-min recap video.",
  aiVideoRecLink: "https://youtube.com/watch?v=demo"
};

// ============================================
// Hooks
// ============================================
export const useStudentDashboardOverview = () => {
  return useQuery({
    queryKey: ['studentDashboard'],
    queryFn: () => fetchOrMock('/dashboard/student/overview', MOCK_STUDENT_DASHBOARD),
    staleTime: 5 * 60 * 1000, // 5 minutes
  });
};
