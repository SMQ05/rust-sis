import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '../services/api';

// Types
export interface Assignment {
  id: string;
  title: string;
  description: string;
  subject: string;
  subjectId: string;
  dueDate: string;
  status: 'pending' | 'submitted' | 'graded' | 'late';
  type: 'homework' | 'quiz' | 'project' | 'exam';
  maxPoints: number;
  earnedPoints?: number;
  instructions?: string;
  attachments?: Attachment[];
  teacherName: string;
  submittedAt?: string;
  gradedAt?: string;
  feedback?: string;
  submission?: Submission;
}

export interface Submission {
  id: string;
  assignmentId: string;
  submittedAt: string;
  content?: string;
  fileUrl?: string;
  fileName?: string;
  linkUrl?: string;
  status: 'submitted' | 'graded' | 'returned';
  grade?: number;
  feedback?: string;
}

export interface Attachment {
  id: string;
  name: string;
  url: string;
  size: number;
  type: string;
}

export interface Grade {
  id: string;
  subjectId: string;
  subject: string;
  assignmentId: string;
  assignmentTitle: string;
  score: number;
  maxScore: number;
  percentage: number;
  letterGrade: string;
  gradedAt: string;
  teacherName: string;
  feedback?: string;
  type: 'assignment' | 'quiz' | 'exam' | 'project';
}

export interface SubjectGrades {
  subjectId: string;
  subject: string;
  teacher: string;
  currentGrade: number;
  letterGrade: string;
  grades: Grade[];
  trend: 'up' | 'down' | 'stable';
  classAverage: number;
}

export interface ScheduleItem {
  id: string;
  dayOfWeek: number; // 0-6
  startTime: string;
  endTime: string;
  subject: string;
  subjectId: string;
  teacher: string;
  teacherId: string;
  room: string;
  className: string;
}

export interface AttendanceRecord {
  id: string;
  date: string;
  status: 'present' | 'absent' | 'late' | 'excused';
  subject?: string;
  period?: number;
  notes?: string;
  recordedBy: string;
}

export interface AttendanceStats {
  presentCount: number;
  absentCount: number;
  lateCount: number;
  excusedCount: number;
  totalDays: number;
  presentPercentage: number;
}

export interface LectureVideo {
  id: string;
  title: string;
  description: string;
  subject: string;
  subjectId: string;
  thumbnailUrl: string;
  videoUrl: string;
  duration: number; // in seconds
  uploadedAt: string;
  teacher: string;
  views: number;
}

export interface StudyMaterial {
  id: string;
  title: string;
  description: string;
  subject: string;
  subjectId: string;
  fileUrl: string;
  fileName: string;
  fileSize: number;
  fileType: string;
  uploadedAt: string;
  teacher: string;
  downloads: number;
}

export interface ExternalResource {
  id: string;
  title: string;
  url: string;
  description: string;
  subject?: string;
  category: 'reference' | 'practice' | 'video' | 'tool';
}

export interface ProgressData {
  currentGPA: number;
  maxGPA: number;
  totalCredits: number;
  completedCredits: number;
  semesterProgress: number;
  subjectGrades: SubjectGrades[];
  overallTrend: 'up' | 'down' | 'stable';
  lastUpdated: string;
}

export interface Announcement {
  id: string;
  title: string;
  content: string;
  priority: 'low' | 'normal' | 'high' | 'urgent';
  createdAt: string;
  expiresAt?: string;
  author: string;
  category: 'general' | 'academic' | 'event' | 'emergency';
}

export interface Achievement {
  id: string;
  title: string;
  description: string;
  points: number;
  icon: string;
  earnedAt: string;
  category: 'academic' | 'attendance' | 'behavior' | 'extracurricular';
}

export interface Message {
  id: string;
  senderId: string;
  senderName: string;
  senderRole: 'teacher' | 'parent' | 'admin';
  recipientId: string;
  subject: string;
  content: string;
  sentAt: string;
  readAt?: string;
  isRead: boolean;
  replyTo?: string;
}

// API Functions
const fetchMyAssignments = async (): Promise<Assignment[]> => {
  const response = await apiClient.get('/student/assignments');
  return response.data;
};

const fetchMyGrades = async (): Promise<SubjectGrades[]> => {
  const response = await apiClient.get('/student/grades');
  return response.data;
};

const fetchMySchedule = async (): Promise<ScheduleItem[]> => {
  const response = await apiClient.get('/student/schedule');
  return response.data;
};

const fetchMyAttendance = async (month?: string): Promise<AttendanceRecord[]> => {
  const response = await apiClient.get('/student/attendance', {
    params: { month },
  });
  return response.data;
};

const fetchAttendanceStats = async (): Promise<AttendanceStats> => {
  const response = await apiClient.get('/student/attendance/stats');
  return response.data;
};

const fetchMySubmissions = async (): Promise<Submission[]> => {
  const response = await apiClient.get('/student/submissions');
  return response.data;
};

const fetchLectureVideos = async (subjectId?: string): Promise<LectureVideo[]> => {
  const response = await apiClient.get('/student/resources/videos', {
    params: { subjectId },
  });
  return response.data;
};

const fetchStudyMaterials = async (subjectId?: string): Promise<StudyMaterial[]> => {
  const response = await apiClient.get('/student/resources/materials', {
    params: { subjectId },
  });
  return response.data;
};

const fetchExternalResources = async (): Promise<ExternalResource[]> => {
  const response = await apiClient.get('/student/resources/external');
  return response.data;
};

const fetchProgressData = async (): Promise<ProgressData> => {
  const response = await apiClient.get('/student/progress');
  return response.data;
};

const fetchAnnouncements = async (): Promise<Announcement[]> => {
  const response = await apiClient.get('/student/announcements');
  return response.data;
};

const fetchAchievements = async (): Promise<Achievement[]> => {
  const response = await apiClient.get('/student/achievements');
  return response.data;
};

const fetchMessages = async (): Promise<Message[]> => {
  const response = await apiClient.get('/student/messages');
  return response.data;
};

const submitAssignment = async (data: {
  assignmentId: string;
  content?: string;
  file?: File;
  linkUrl?: string;
}): Promise<Submission> => {
  const formData = new FormData();
  formData.append('assignmentId', data.assignmentId);
  if (data.content) formData.append('content', data.content);
  if (data.file) formData.append('file', data.file);
  if (data.linkUrl) formData.append('linkUrl', data.linkUrl);

  const response = await apiClient.post('/student/submissions', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return response.data;
};

const requestExtension = async (data: {
  assignmentId: string;
  reason: string;
  requestedDays: number;
}): Promise<void> => {
  await apiClient.post('/student/assignments/extension-request', data);
};

const requestAttendanceCorrection = async (data: {
  attendanceId: string;
  reason: string;
  correctionType: 'present' | 'late' | 'excused';
}): Promise<void> => {
  await apiClient.post('/student/attendance/correction-request', data);
};

const sendMessage = async (data: {
  recipientId: string;
  subject: string;
  content: string;
  replyTo?: string;
}): Promise<Message> => {
  const response = await apiClient.post('/student/messages', data);
  return response.data;
};

const markMessageRead = async (messageId: string): Promise<void> => {
  await apiClient.patch(`/student/messages/${messageId}/read`);
};

// React Query Hooks
export const useMyAssignments = (status?: Assignment['status']) => {
  return useQuery({
    queryKey: ['student', 'assignments', status],
    queryFn: fetchMyAssignments,
    select: (data) => {
      if (status) {
        return data.filter((a) => a.status === status);
      }
      return data;
    },
  });
};

export const useMyGrades = () => {
  return useQuery({
    queryKey: ['student', 'grades'],
    queryFn: fetchMyGrades,
  });
};

export const useMySchedule = () => {
  return useQuery({
    queryKey: ['student', 'schedule'],
    queryFn: fetchMySchedule,
  });
};

export const useMyAttendance = (month?: string) => {
  return useQuery({
    queryKey: ['student', 'attendance', month],
    queryFn: () => fetchMyAttendance(month),
  });
};

export const useAttendanceStats = () => {
  return useQuery({
    queryKey: ['student', 'attendance', 'stats'],
    queryFn: fetchAttendanceStats,
  });
};

export const useMySubmissions = () => {
  return useQuery({
    queryKey: ['student', 'submissions'],
    queryFn: fetchMySubmissions,
  });
};

export const useLectureVideos = (subjectId?: string) => {
  return useQuery({
    queryKey: ['student', 'resources', 'videos', subjectId],
    queryFn: () => fetchLectureVideos(subjectId),
  });
};

export const useStudyMaterials = (subjectId?: string) => {
  return useQuery({
    queryKey: ['student', 'resources', 'materials', subjectId],
    queryFn: () => fetchStudyMaterials(subjectId),
  });
};

export const useExternalResources = () => {
  return useQuery({
    queryKey: ['student', 'resources', 'external'],
    queryFn: fetchExternalResources,
  });
};

export const useProgressData = () => {
  return useQuery({
    queryKey: ['student', 'progress'],
    queryFn: fetchProgressData,
  });
};

export const useAnnouncements = () => {
  return useQuery({
    queryKey: ['student', 'announcements'],
    queryFn: fetchAnnouncements,
  });
};

export const useAchievements = () => {
  return useQuery({
    queryKey: ['student', 'achievements'],
    queryFn: fetchAchievements,
  });
};

export const useMessages = () => {
  return useQuery({
    queryKey: ['student', 'messages'],
    queryFn: fetchMessages,
  });
};

// Mutations
export const useSubmitAssignment = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: submitAssignment,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['student', 'assignments'] });
      queryClient.invalidateQueries({ queryKey: ['student', 'submissions'] });
    },
  });
};

export const useRequestExtension = () => {
  return useMutation({
    mutationFn: requestExtension,
  });
};

export const useRequestAttendanceCorrection = () => {
  return useMutation({
    mutationFn: requestAttendanceCorrection,
  });
};

export const useSendMessage = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: sendMessage,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['student', 'messages'] });
    },
  });
};

export const useMarkMessageRead = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: markMessageRead,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['student', 'messages'] });
    },
  });
};
