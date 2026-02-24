// Types for Student Dashboard

export interface StudyStreak {
  currentStreak: number;
  longestStreak: number;
  lastStudyDate: string;
  streakHistory: { date: string; studied: boolean }[];
  weeklyGoal: number;
  weeklyProgress: number;
}

export interface AIInsight {
  id: string;
  type: 'performance' | 'improvement' | 'motivation' | 'assignment' | 'attendance';
  title: string;
  message: string;
  actionLabel?: string;
  actionUrl?: string;
  priority: 'high' | 'medium' | 'low';
  createdAt: string;
}

export interface AIStudyCoach {
  insights: AIInsight[];
  recommendedVideos: VideoRecommendation[];
  suggestedFocus: string[];
  classComparison: {
    subject: string;
    studentAverage: number;
    classAverage: number;
    gap: number;
  }[];
}

export interface VideoRecommendation {
  id: string;
  title: string;
  subject: string;
  thumbnailUrl: string;
  duration: number;
  videoUrl: string;
  reason: string;
}

export interface CalendarDay {
  date: string;
  dayOfMonth: number;
  isCurrentMonth: boolean;
  attendance?: 'present' | 'absent' | 'late' | 'excused';
  hasEvent?: boolean;
  events?: CalendarEvent[];
}

export interface CalendarEvent {
  id: string;
  title: string;
  type: 'assignment' | 'exam' | 'event' | 'holiday' | 'meeting';
  time?: string;
  color: string;
}

export interface AttendanceHeatmapData {
  month: string;
  year: number;
  days: CalendarDay[];
  summary: {
    present: number;
    absent: number;
    late: number;
    excused: number;
    total: number;
    percentage: number;
  };
}

export interface UpcomingMCQ {
  id: string;
  title: string;
  subject: string;
  scheduledDate: string;
  duration: number;
  totalQuestions: number;
  status: 'scheduled' | 'in_progress' | 'completed';
}

export interface MCQResult {
  id: string;
  mcqId: string;
  title: string;
  subject: string;
  score: number;
  totalQuestions: number;
  correctAnswers: number;
  timeTaken: number;
  completedAt: string;
  rank?: number;
  totalParticipants?: number;
}

export interface PeerLeaderboardEntry {
  rank: number;
  studentId: string;
  studentName: string;
  avatar?: string;
  score: number;
  trend: 'up' | 'down' | 'stable';
  isCurrentUser: boolean;
}

export interface GoalTracker {
  id: string;
  title: string;
  description: string;
  target: number;
  current: number;
  unit: string;
  deadline: string;
  category: 'academic' | 'attendance' | 'behavior' | 'extracurricular';
  isIEP: boolean;
  milestones: {
    label: string;
    completed: boolean;
  }[];
}

export interface LibraryBook {
  id: string;
  title: string;
  author: string;
  coverUrl?: string;
  dueDate: string;
  status: 'checked_out' | 'overdue' | 'returned';
  renewalsLeft: number;
}

export interface SchoolEvent {
  id: string;
  title: string;
  description: string;
  date: string;
  time?: string;
  location?: string;
  type: 'trip' | 'sports' | 'assembly' | 'workshop' | 'competition';
  rsvpRequired: boolean;
  hasRSVPed?: boolean;
  imageUrl?: string;
}

export interface NotificationPreference {
  category: 'assignments' | 'grades' | 'attendance' | 'announcements' | 'messages' | 'events';
  push: boolean;
  email: boolean;
  sms: boolean;
  whatsapp: boolean;
}

export interface StudentDashboardPreferences {
  theme: 'light' | 'dark' | 'high_contrast';
  language: string;
  textSize: 'small' | 'medium' | 'large';
  colorBlindMode: 'none' | 'protanopia' | 'deuteranopia' | 'tritanopia';
  notifications: NotificationPreference[];
  widgetLayout: string[];
}
