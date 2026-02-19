import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '../services/api';

// ============================================
// TypeScript Interfaces
// ============================================

export interface TeacherClass {
    id: string;
    name: string;
    subject: string;
    grade: string;
    section: string;
    schedule: ClassSchedule[];
    studentCount: number;
    roomNumber?: string;
}

export interface ClassSchedule {
    id: string;
    day: 'monday' | 'tuesday' | 'wednesday' | 'thursday' | 'friday' | 'saturday' | 'sunday';
    startTime: string;
    endTime: string;
}

export interface Student {
    id: string;
    firstName: string;
    lastName: string;
    email: string;
    photoUrl?: string;
    rollNumber: string;
    dateOfBirth: string;
    gender: 'male' | 'female' | 'other';
    parentName: string;
    parentEmail: string;
    parentPhone: string;
    hasIEP: boolean;
    iepDetails?: string;
    emergencyContact: string;
}

export interface Assignment {
    id: string;
    title: string;
    description: string;
    classId: string;
    dueDate: string;
    maxScore: number;
    type: 'homework' | 'quiz' | 'test' | 'project' | 'lab' | 'participation';
    status: 'draft' | 'published' | 'closed';
    attachments: Attachment[];
    standards: string[];
    createdAt: string;
    submissionCount: number;
    gradedCount: number;
}

export interface Attachment {
    id: string;
    name: string;
    url: string;
    type: string;
    size: number;
}

export interface GradebookEntry {
    studentId: string;
    studentName: string;
    rollNumber: string;
    grades: Record<string, number | null>;
    totalScore: number;
    average: number;
    rank?: number;
}

export interface AttendanceRecord {
    studentId: string;
    status: 'present' | 'absent' | 'late' | 'excused';
    markedAt?: string;
    notes?: string;
}

export interface AttendanceSession {
    id: string;
    classId: string;
    date: string;
    status: 'in_progress' | 'completed' | 'cancelled';
    records: AttendanceRecord[];
    markedBy: string;
    markedAt?: string;
}

export interface BehaviorIncident {
    id: string;
    studentId: string;
    studentName: string;
    type: 'positive' | 'negative';
    category: 'academic' | 'behavior' | 'attendance' | 'participation' | 'other';
    description: string;
    severity: 'low' | 'medium' | 'high';
    date: string;
    reportedBy: string;
    actionTaken?: string;
    parentNotified: boolean;
}

export interface Submission {
    id: string;
    assignmentId: string;
    assignmentTitle: string;
    studentId: string;
    studentName: string;
    submittedAt: string;
    status: 'submitted' | 'late' | 'graded';
    score?: number;
    attachments: Attachment[];
    comments?: string;
}

export interface Message {
    id: string;
    senderId: string;
    senderName: string;
    senderRole: 'parent' | 'student' | 'teacher' | 'admin';
    recipientId: string;
    subject: string;
    content: string;
    sentAt: string;
    read: boolean;
    attachments?: Attachment[];
}

export interface Conference {
    id: string;
    parentId: string;
    parentName: string;
    studentId: string;
    studentName: string;
    scheduledAt: string;
    duration: number;
    type: 'in_person' | 'virtual' | 'phone';
    status: 'scheduled' | 'completed' | 'cancelled';
    notes?: string;
}

export interface DashboardStats {
    totalStudents: number;
    classesToday: number;
    pendingAssignments: number;
    ungradedSubmissions: number;
    pendingAttendance: number;
    behaviorAlerts: number;
    unreadMessages: number;
}

// ============================================
// API Functions
// ============================================

const teacherApi = {
    getMyClasses: async (): Promise<TeacherClass[]> => {
        const response = await apiClient.get('/teacher/classes');
        return response.data;
    },

    getClassStudents: async (classId: string): Promise<Student[]> => {
        const response = await apiClient.get(`/teacher/classes/${classId}/students`);
        return response.data;
    },

    getClassAssignments: async (classId: string): Promise<Assignment[]> => {
        const response = await apiClient.get(`/teacher/classes/${classId}/assignments`);
        return response.data;
    },

    getGradebookData: async (classId: string): Promise<GradebookEntry[]> => {
        const response = await apiClient.get(`/teacher/classes/${classId}/gradebook`);
        return response.data;
    },

    getAttendanceSession: async (classId: string, date?: string): Promise<AttendanceSession> => {
        const response = await apiClient.get(`/teacher/classes/${classId}/attendance`, {
            params: { date },
        });
        return response.data;
    },

    getBehaviorIncidents: async (classId?: string): Promise<BehaviorIncident[]> => {
        const response = await apiClient.get('/teacher/behavior-incidents', {
            params: { classId },
        });
        return response.data;
    },

    getSubmissions: async (filters?: { classId?: string; assignmentId?: string; status?: string }): Promise<Submission[]> => {
        const response = await apiClient.get('/teacher/submissions', { params: filters });
        return response.data;
    },

    getDashboardStats: async (): Promise<DashboardStats> => {
        const response = await apiClient.get('/teacher/dashboard-stats');
        return response.data;
    },

    getMessages: async (): Promise<Message[]> => {
        const response = await apiClient.get('/teacher/messages');
        return response.data;
    },

    getConferences: async (): Promise<Conference[]> => {
        const response = await apiClient.get('/teacher/conferences');
        return response.data;
    },

    // Mutations
    createAssignment: async (data: Partial<Assignment>): Promise<Assignment> => {
        const response = await apiClient.post('/teacher/assignments', data);
        return response.data;
    },

    updateAssignment: async (id: string, data: Partial<Assignment>): Promise<Assignment> => {
        const response = await apiClient.patch(`/teacher/assignments/${id}`, data);
        return response.data;
    },

    deleteAssignment: async (id: string): Promise<void> => {
        await apiClient.delete(`/teacher/assignments/${id}`);
    },

    saveAttendance: async (classId: string, records: AttendanceRecord[], date?: string): Promise<AttendanceSession> => {
        const response = await apiClient.post(`/teacher/classes/${classId}/attendance`, {
            records,
            date,
        });
        return response.data;
    },

    updateGrades: async (classId: string, grades: { studentId: string; assignmentId: string; score: number }[]): Promise<void> => {
        await apiClient.patch(`/teacher/classes/${classId}/grades`, { grades });
    },

    createBehaviorIncident: async (data: Partial<BehaviorIncident>): Promise<BehaviorIncident> => {
        const response = await apiClient.post('/teacher/behavior-incidents', data);
        return response.data;
    },

    gradeSubmission: async (submissionId: string, score: number, feedback?: string): Promise<Submission> => {
        const response = await apiClient.patch(`/teacher/submissions/${submissionId}/grade`, {
            score,
            feedback,
        });
        return response.data;
    },

    sendMessage: async (data: Partial<Message>): Promise<Message> => {
        const response = await apiClient.post('/teacher/messages', data);
        return response.data;
    },

    sendAnnouncement: async (classId: string, message: string): Promise<void> => {
        await apiClient.post(`/teacher/classes/${classId}/announcements`, { message });
    },

    scheduleConference: async (data: Partial<Conference>): Promise<Conference> => {
        const response = await apiClient.post('/teacher/conferences', data);
        return response.data;
    },
};

// ============================================
// React Query Hooks
// ============================================

export const useMyClasses = () => {
    return useQuery({
        queryKey: ['teacher', 'classes'],
        queryFn: teacherApi.getMyClasses,
        staleTime: 5 * 60 * 1000, // 5 minutes
    });
};

export const useClassStudents = (classId: string | null) => {
    return useQuery({
        queryKey: ['teacher', 'classes', classId, 'students'],
        queryFn: () => teacherApi.getClassStudents(classId!),
        enabled: !!classId,
        staleTime: 5 * 60 * 1000,
    });
};

export const useClassAssignments = (classId: string | null) => {
    return useQuery({
        queryKey: ['teacher', 'classes', classId, 'assignments'],
        queryFn: () => teacherApi.getClassAssignments(classId!),
        enabled: !!classId,
        staleTime: 5 * 60 * 1000,
    });
};

export const useGradebookData = (classId: string | null) => {
    return useQuery({
        queryKey: ['teacher', 'classes', classId, 'gradebook'],
        queryFn: () => teacherApi.getGradebookData(classId!),
        enabled: !!classId,
        staleTime: 2 * 60 * 1000, // 2 minutes
    });
};

export const useAttendanceSession = (classId: string | null, date?: string) => {
    return useQuery({
        queryKey: ['teacher', 'classes', classId, 'attendance', date || 'today'],
        queryFn: () => teacherApi.getAttendanceSession(classId!, date),
        enabled: !!classId,
    });
};

export const useBehaviorIncidents = (classId?: string) => {
    return useQuery({
        queryKey: ['teacher', 'behavior-incidents', classId],
        queryFn: () => teacherApi.getBehaviorIncidents(classId),
        staleTime: 5 * 60 * 1000,
    });
};

export const useSubmissions = (filters?: { classId?: string; assignmentId?: string; status?: string }) => {
    return useQuery({
        queryKey: ['teacher', 'submissions', filters],
        queryFn: () => teacherApi.getSubmissions(filters),
        staleTime: 2 * 60 * 1000,
    });
};

export const useDashboardStats = () => {
    return useQuery({
        queryKey: ['teacher', 'dashboard-stats'],
        queryFn: teacherApi.getDashboardStats,
        staleTime: 1 * 60 * 1000, // 1 minute
    });
};

export const useMessages = () => {
    return useQuery({
        queryKey: ['teacher', 'messages'],
        queryFn: teacherApi.getMessages,
        staleTime: 1 * 60 * 1000,
    });
};

export const useConferences = () => {
    return useQuery({
        queryKey: ['teacher', 'conferences'],
        queryFn: teacherApi.getConferences,
        staleTime: 5 * 60 * 1000,
    });
};

// ============================================
// Mutation Hooks
// ============================================

export const useCreateAssignment = () => {
    const queryClient = useQueryClient();
    
    return useMutation({
        mutationFn: teacherApi.createAssignment,
        onSuccess: (_, variables) => {
            queryClient.invalidateQueries({ queryKey: ['teacher', 'classes', variables.classId, 'assignments'] });
            queryClient.invalidateQueries({ queryKey: ['teacher', 'dashboard-stats'] });
        },
    });
};

export const useUpdateAssignment = () => {
    const queryClient = useQueryClient();
    
    return useMutation({
        mutationFn: ({ id, data }: { id: string; data: Partial<Assignment> }) => 
            teacherApi.updateAssignment(id, data),
        onSuccess: (_, variables) => {
            queryClient.invalidateQueries({ queryKey: ['teacher', 'classes'] });
            queryClient.invalidateQueries({ queryKey: ['teacher', 'dashboard-stats'] });
        },
    });
};

export const useDeleteAssignment = () => {
    const queryClient = useQueryClient();
    
    return useMutation({
        mutationFn: teacherApi.deleteAssignment,
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['teacher', 'classes'] });
            queryClient.invalidateQueries({ queryKey: ['teacher', 'dashboard-stats'] });
        },
    });
};

export const useSaveAttendance = () => {
    const queryClient = useQueryClient();
    
    return useMutation({
        mutationFn: ({ classId, records, date }: { classId: string; records: AttendanceRecord[]; date?: string }) =>
            teacherApi.saveAttendance(classId, records, date),
        onSuccess: (_, variables) => {
            queryClient.invalidateQueries({ queryKey: ['teacher', 'classes', variables.classId, 'attendance'] });
            queryClient.invalidateQueries({ queryKey: ['teacher', 'dashboard-stats'] });
        },
    });
};

export const useUpdateGrades = () => {
    const queryClient = useQueryClient();
    
    return useMutation({
        mutationFn: ({ classId, grades }: { classId: string; grades: { studentId: string; assignmentId: string; score: number }[] }) =>
            teacherApi.updateGrades(classId, grades),
        onSuccess: (_, variables) => {
            queryClient.invalidateQueries({ queryKey: ['teacher', 'classes', variables.classId, 'gradebook'] });
            queryClient.invalidateQueries({ queryKey: ['teacher', 'submissions'] });
            queryClient.invalidateQueries({ queryKey: ['teacher', 'dashboard-stats'] });
        },
    });
};

export const useCreateBehaviorIncident = () => {
    const queryClient = useQueryClient();
    
    return useMutation({
        mutationFn: teacherApi.createBehaviorIncident,
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['teacher', 'behavior-incidents'] });
            queryClient.invalidateQueries({ queryKey: ['teacher', 'dashboard-stats'] });
        },
    });
};

export const useGradeSubmission = () => {
    const queryClient = useQueryClient();
    
    return useMutation({
        mutationFn: ({ submissionId, score, feedback }: { submissionId: string; score: number; feedback?: string }) =>
            teacherApi.gradeSubmission(submissionId, score, feedback),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['teacher', 'submissions'] });
            queryClient.invalidateQueries({ queryKey: ['teacher', 'dashboard-stats'] });
        },
    });
};

export const useSendMessage = () => {
    const queryClient = useQueryClient();
    
    return useMutation({
        mutationFn: teacherApi.sendMessage,
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['teacher', 'messages'] });
        },
    });
};

export const useSendAnnouncement = () => {
    return useMutation({
        mutationFn: ({ classId, message }: { classId: string; message: string }) =>
            teacherApi.sendAnnouncement(classId, message),
    });
};

export const useScheduleConference = () => {
    const queryClient = useQueryClient();
    
    return useMutation({
        mutationFn: teacherApi.scheduleConference,
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['teacher', 'conferences'] });
        },
    });
};

export default teacherApi;
