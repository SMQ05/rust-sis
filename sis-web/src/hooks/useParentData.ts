import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '../services/api';
import type {
    Child,
    ChildProgress,
    Grade,
    AttendanceRecord,
    AttendanceSummary,
    FamilyLedger,
    Invoice,
    PaymentMethod,
    Payment,
    BehaviorSummary,
    Conference,
    Message,
    Announcement,
    Event,
    Enrollment,
    ReEnrollment,
    EmergencyContact,
    HealthInfo,
    Notification,
    BehaviorRecord,
} from '../types/parent.ts';

// Query Keys
export const parentKeys = {
    all: ['parent'] as const,
    children: () => [...parentKeys.all, 'children'] as const,
    child: (id: string) => [...parentKeys.children(), id] as const,
    progress: (childId: string) => [...parentKeys.child(childId), 'progress'] as const,
    grades: (childId: string) => [...parentKeys.child(childId), 'grades'] as const,
    attendance: (childId: string) => [...parentKeys.child(childId), 'attendance'] as const,
    attendanceSummary: (childId: string) => [...parentKeys.child(childId), 'attendanceSummary'] as const,
    ledger: () => [...parentKeys.all, 'ledger'] as const,
    invoices: () => [...parentKeys.all, 'invoices'] as const,
    invoice: (id: string) => [...parentKeys.invoices(), id] as const,
    payments: () => [...parentKeys.all, 'payments'] as const,
    paymentMethods: () => [...parentKeys.all, 'paymentMethods'] as const,
    behavior: (childId: string) => [...parentKeys.child(childId), 'behavior'] as const,
    conferences: () => [...parentKeys.all, 'conferences'] as const,
    conference: (id: string) => [...parentKeys.conferences(), id] as const,
    messages: () => [...parentKeys.all, 'messages'] as const,
    announcements: () => [...parentKeys.all, 'announcements'] as const,
    events: () => [...parentKeys.all, 'events'] as const,
    enrollments: () => [...parentKeys.all, 'enrollments'] as const,
    reenrollments: () => [...parentKeys.all, 'reenrollments'] as const,
    notifications: () => [...parentKeys.all, 'notifications'] as const,
};

// Get all children for the parent
export const useMyChildren = () => {
    return useQuery<Child[], Error>({
        queryKey: parentKeys.children(),
        queryFn: async () => {
            const response = await apiClient.get('/parent/children');
            return response.data;
        },
        staleTime: 5 * 60 * 1000, // 5 minutes
    });
};

// Get child progress data
export const useChildProgress = (childId: string) => {
    return useQuery<ChildProgress, Error>({
        queryKey: parentKeys.progress(childId),
        queryFn: async () => {
            const response = await apiClient.get(`/parent/children/${childId}/progress`);
            return response.data;
        },
        enabled: !!childId,
        staleTime: 10 * 60 * 1000,
    });
};

// Get child grades
export const useChildGrades = (childId: string, limit?: number) => {
    return useQuery<Grade[], Error>({
        queryKey: [...parentKeys.grades(childId), { limit }],
        queryFn: async () => {
            const response = await apiClient.get(`/parent/children/${childId}/grades`, {
                params: { limit },
            });
            return response.data;
        },
        enabled: !!childId,
        staleTime: 10 * 60 * 1000,
    });
};

// Get child attendance records
export const useChildAttendance = (childId: string, month?: string) => {
    return useQuery<AttendanceRecord[], Error>({
        queryKey: [...parentKeys.attendance(childId), { month }],
        queryFn: async () => {
            const response = await apiClient.get(`/parent/children/${childId}/attendance`, {
                params: { month },
            });
            return response.data;
        },
        enabled: !!childId,
        staleTime: 5 * 60 * 1000,
    });
};

// Get attendance summary
export const useAttendanceSummary = (childId: string) => {
    return useQuery<AttendanceSummary, Error>({
        queryKey: parentKeys.attendanceSummary(childId),
        queryFn: async () => {
            const response = await apiClient.get(`/parent/children/${childId}/attendance/summary`);
            return response.data;
        },
        enabled: !!childId,
        staleTime: 5 * 60 * 1000,
    });
};

// Submit absence excuse
export const useSubmitExcuse = () => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async ({
            childId,
            date,
            reason,
            note,
        }: {
            childId: string;
            date: string;
            reason: string;
            note: string;
        }) => {
            const response = await apiClient.post(`/parent/children/${childId}/attendance/excuse`, {
                date,
                reason,
                note,
            });
            return response.data;
        },
        onSuccess: (_, variables) => {
            queryClient.invalidateQueries({
                queryKey: parentKeys.attendance(variables.childId),
            });
            queryClient.invalidateQueries({
                queryKey: parentKeys.attendanceSummary(variables.childId),
            });
        },
    });
};

// Get family ledger
export const useFamilyLedger = () => {
    return useQuery<FamilyLedger, Error>({
        queryKey: parentKeys.ledger(),
        queryFn: async () => {
            const response = await apiClient.get('/parent/ledger');
            return response.data;
        },
        staleTime: 2 * 60 * 1000,
    });
};

// Get invoices
export const useInvoices = (status?: string) => {
    return useQuery<Invoice[], Error>({
        queryKey: [...parentKeys.invoices(), { status }],
        queryFn: async () => {
            const response = await apiClient.get('/parent/invoices', {
                params: { status },
            });
            return response.data;
        },
        staleTime: 2 * 60 * 1000,
    });
};

// Get single invoice
export const useInvoice = (invoiceId: string) => {
    return useQuery<Invoice, Error>({
        queryKey: parentKeys.invoice(invoiceId),
        queryFn: async () => {
            const response = await apiClient.get(`/parent/invoices/${invoiceId}`);
            return response.data;
        },
        enabled: !!invoiceId,
    });
};

// Get payment methods
export const usePaymentMethods = () => {
    return useQuery<PaymentMethod[], Error>({
        queryKey: parentKeys.paymentMethods(),
        queryFn: async () => {
            const response = await apiClient.get('/parent/payment-methods');
            return response.data;
        },
        staleTime: 5 * 60 * 1000,
    });
};

// Get payment history
export const usePaymentHistory = (limit?: number) => {
    return useQuery<Payment[], Error>({
        queryKey: [...parentKeys.payments(), { limit }],
        queryFn: async () => {
            const response = await apiClient.get('/parent/payments', {
                params: { limit },
            });
            return response.data;
        },
        staleTime: 2 * 60 * 1000,
    });
};

// Make payment
export const useMakePayment = () => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async ({
            invoiceId,
            amount,
            paymentMethodId,
        }: {
            invoiceId: string;
            amount: number;
            paymentMethodId: string;
        }) => {
            const response = await apiClient.post('/parent/payments', {
                invoiceId,
                amount,
                paymentMethodId,
            });
            return response.data;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: parentKeys.invoices() });
            queryClient.invalidateQueries({ queryKey: parentKeys.ledger() });
            queryClient.invalidateQueries({ queryKey: parentKeys.payments() });
        },
    });
};

// Get behavior summary
export const useBehaviorSummary = (childId: string) => {
    return useQuery<BehaviorSummary, Error>({
        queryKey: parentKeys.behavior(childId),
        queryFn: async () => {
            const response = await apiClient.get(`/parent/children/${childId}/behavior`);
            return response.data;
        },
        enabled: !!childId,
        staleTime: 10 * 60 * 1000,
    });
};

// Get conferences
export const useConferences = (status?: string) => {
    return useQuery<Conference[], Error>({
        queryKey: [...parentKeys.conferences(), { status }],
        queryFn: async () => {
            const response = await apiClient.get('/parent/conferences', {
                params: { status },
            });
            return response.data;
        },
        staleTime: 5 * 60 * 1000,
    });
};

// Schedule conference
export const useScheduleConference = () => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async (data: {
            childId: string;
            teacherId: string;
            date: string;
            time: string;
            type: 'in_person' | 'virtual' | 'phone';
            notes?: string;
        }) => {
            const response = await apiClient.post('/parent/conferences', data);
            return response.data;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: parentKeys.conferences() });
        },
    });
};

// Get messages
export const useMessages = (type?: 'inbox' | 'sent') => {
    return useQuery<Message[], Error>({
        queryKey: [...parentKeys.messages(), { type }],
        queryFn: async () => {
            const response = await apiClient.get('/parent/messages', {
                params: { type },
            });
            return response.data;
        },
        staleTime: 1 * 60 * 1000,
    });
};

// Send message
export const useSendMessage = () => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async (data: {
            recipientId: string;
            subject: string;
            content: string;
            childId?: string;
        }) => {
            const response = await apiClient.post('/parent/messages', data);
            return response.data;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: parentKeys.messages() });
        },
    });
};

// Mark message as read
export const useMarkMessageRead = () => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async (messageId: string) => {
            const response = await apiClient.patch(`/parent/messages/${messageId}/read`);
            return response.data;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: parentKeys.messages() });
        },
    });
};

// Get announcements
export const useAnnouncements = (limit?: number) => {
    return useQuery<Announcement[], Error>({
        queryKey: [...parentKeys.announcements(), { limit }],
        queryFn: async () => {
            const response = await apiClient.get('/parent/announcements', {
                params: { limit },
            });
            return response.data;
        },
        staleTime: 10 * 60 * 1000,
    });
};

// Get events
export const useEvents = (upcoming?: boolean) => {
    return useQuery<Event[], Error>({
        queryKey: [...parentKeys.events(), { upcoming }],
        queryFn: async () => {
            const response = await apiClient.get('/parent/events', {
                params: { upcoming },
            });
            return response.data;
        },
        staleTime: 10 * 60 * 1000,
    });
};

// Get enrollments
export const useEnrollments = () => {
    return useQuery<Enrollment[], Error>({
        queryKey: parentKeys.enrollments(),
        queryFn: async () => {
            const response = await apiClient.get('/parent/enrollments');
            return response.data;
        },
        staleTime: 60 * 60 * 1000,
    });
};

// Get re-enrollments
export const useReEnrollments = () => {
    return useQuery<ReEnrollment[], Error>({
        queryKey: parentKeys.reenrollments(),
        queryFn: async () => {
            const response = await apiClient.get('/parent/re-enrollments');
            return response.data;
        },
        staleTime: 10 * 60 * 1000,
    });
};

// Submit re-enrollment
export const useSubmitReEnrollment = () => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async ({
            childId,
            acceptFeeStructure,
        }: {
            childId: string;
            acceptFeeStructure: boolean;
        }) => {
            const response = await apiClient.post('/parent/re-enrollments', {
                childId,
                acceptFeeStructure,
            });
            return response.data;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: parentKeys.reenrollments() });
        },
    });
};

// Get emergency contacts
export const useEmergencyContacts = (childId: string) => {
    return useQuery<EmergencyContact[], Error>({
        queryKey: [...parentKeys.child(childId), 'emergencyContacts'],
        queryFn: async () => {
            const response = await apiClient.get(`/parent/children/${childId}/emergency-contacts`);
            return response.data;
        },
        enabled: !!childId,
    });
};

// Update emergency contacts
export const useUpdateEmergencyContacts = () => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async ({
            childId,
            contacts,
        }: {
            childId: string;
            contacts: EmergencyContact[];
        }) => {
            const response = await apiClient.put(
                `/parent/children/${childId}/emergency-contacts`,
                contacts
            );
            return response.data;
        },
        onSuccess: (_, variables) => {
            queryClient.invalidateQueries({
                queryKey: [...parentKeys.child(variables.childId), 'emergencyContacts'],
            });
        },
    });
};

// Get health info
export const useHealthInfo = (childId: string) => {
    return useQuery<HealthInfo, Error>({
        queryKey: [...parentKeys.child(childId), 'health'],
        queryFn: async () => {
            const response = await apiClient.get(`/parent/children/${childId}/health`);
            return response.data;
        },
        enabled: !!childId,
    });
};

// Update health info
export const useUpdateHealthInfo = () => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async ({
            childId,
            data,
        }: {
            childId: string;
            data: Partial<HealthInfo>;
        }) => {
            const response = await apiClient.put(`/parent/children/${childId}/health`, data);
            return response.data;
        },
        onSuccess: (_, variables) => {
            queryClient.invalidateQueries({
                queryKey: [...parentKeys.child(variables.childId), 'health'],
            });
        },
    });
};

// Get notifications
export const useNotifications = () => {
    return useQuery<Notification[], Error>({
        queryKey: parentKeys.notifications(),
        queryFn: async () => {
            const response = await apiClient.get('/parent/notifications');
            return response.data;
        },
        staleTime: 30 * 1000, // 30 seconds - more frequent for notifications
        refetchInterval: 60 * 1000, // Refetch every minute
    });
};

// Mark notification as read
export const useMarkNotificationRead = () => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async (notificationId: string) => {
            const response = await apiClient.patch(`/parent/notifications/${notificationId}/read`);
            return response.data;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: parentKeys.notifications() });
        },
    });
};

// Download invoice PDF
export const useDownloadInvoice = () => {
    return useMutation({
        mutationFn: async (invoiceId: string) => {
            const response = await apiClient.get(`/parent/invoices/${invoiceId}/pdf`, {
                responseType: 'blob',
            });
            const url = window.URL.createObjectURL(new Blob([response.data]));
            const link = document.createElement('a');
            link.href = url;
            link.setAttribute('download', `invoice-${invoiceId}.pdf`);
            document.body.appendChild(link);
            link.click();
            link.remove();
            window.URL.revokeObjectURL(url);
        },
    });
};
