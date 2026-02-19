import axios from 'axios'
import { useAuthStore } from '../store/auth'

const api = axios.create({
    baseURL: '/api/v1',
    headers: {
        'Content-Type': 'application/json',
    },
})

// Request interceptor to add auth token
api.interceptors.request.use((config) => {
    const { accessToken } = useAuthStore.getState()
    if (accessToken) {
        config.headers.Authorization = `Bearer ${accessToken}`
    }
    return config
})

// Response interceptor for error handling
api.interceptors.response.use(
    (response) => response,
    (error) => {
        if (error.response?.status === 401) {
            useAuthStore.getState().logout()
            window.location.href = '/login'
        }
        return Promise.reject(error)
    }
)

// Auth API
export const authApi = {
    login: async (email: string, password: string) => {
        const { data } = await api.post('/auth/login', { email, password })
        return data
    },
    register: async (payload: {
        email: string
        password: string
        first_name: string
        last_name: string
        tenant_name: string
    }) => {
        const { data } = await api.post('/auth/register', payload)
        return data
    },
}

// Schools API
export const schoolsApi = {
    getAll: async () => {
        const { data } = await api.get('/schools')
        return data
    },
    create: async (school: Partial<School>) => {
        const { data } = await api.post('/schools', school)
        return data
    },
}

// Users API
export const usersApi = {
    getAll: async () => {
        const { data } = await api.get('/users')
        return data
    },
    create: async (user: Partial<User>) => {
        const { data } = await api.post('/users', user)
        return data
    },
    update: async (id: string, user: Partial<User>) => {
        const { data } = await api.put(`/users/${id}`, user)
        return data
    },
    requestRemoval: async (id: string) => {
        const { data } = await api.delete(`/users/${id}`)
        return data
    },
}

// Approvals API
export const approvalsApi = {
    getAll: async () => {
        const { data } = await api.get('/approvals')
        return data
    },
    process: async (id: string, action: 'approve' | 'deny') => {
        const { data } = await api.put(`/approvals/${id}`, { action })
        return data
    },
}

// Subscription API
export const subscriptionApi = {
    get: async () => {
        const { data } = await api.get('/subscription')
        return data
    },
    getFeatures: async () => {
        const { data } = await api.get('/subscription/features')
        return data
    },
}

// Notification Config API
export const notificationApi = {
    getConfigs: async () => {
        const { data } = await api.get('/notification-configs')
        return data
    },
    updateConfig: async (channel: string, config: Partial<NotificationConfig>) => {
        const { data } = await api.put(`/notification-configs/${channel}`, config)
        return data
    },
}

// Types
export interface School {
    id: string
    name: string
    address?: string
    city?: string
    state?: string
    country?: string
    classification?: string
    is_active: boolean
}

export interface User {
    id: string
    email: string
    first_name: string
    last_name: string
    role: string
    is_active: boolean
}

export interface NotificationConfig {
    id: string
    channel: string
    provider?: string
    is_enabled: boolean
    priority: number
    monthly_quota: number
    quota_used: number
}

// Lead types
export type LeadStatus = 'new' | 'contacted' | 'qualified' | 'applied' | 'enrolled' | 'rejected'

export interface Lead {
    id: string
    school_id: string
    status: LeadStatus
    source: string
    first_name: string
    last_name: string
    email: string
    phone: string
    student_first_name: string
    student_last_name: string
    grade_applying: string
    academic_year: string
    assigned_to_id?: string
    last_contact_at?: string
    next_follow_up_at?: string
    notes: any[]
    created_at: string
    updated_at: string
}

export interface CreateLeadRequest {
    first_name: string
    last_name: string
    email?: string
    phone?: string
    student_first_name?: string
    student_last_name?: string
    grade_applying?: string
    source?: string
}

// Leads API
export const leadsApi = {
    getAll: async (): Promise<Lead[]> => {
        const { data } = await api.get('/leads')
        return data
    },
    getById: async (id: string): Promise<Lead> => {
        const { data } = await api.get(`/leads/${id}`)
        return data
    },
    getStats: async (): Promise<Record<string, number>> => {
        const { data } = await api.get('/leads/stats')
        return data
    },
    create: async (lead: CreateLeadRequest): Promise<Lead> => {
        const { data } = await api.post('/leads', lead)
        return data
    },
    update: async (id: string, lead: Partial<Lead>): Promise<Lead> => {
        const { data } = await api.put(`/leads/${id}`, lead)
        return data
    },
    updateStatus: async (id: string, status: LeadStatus): Promise<Lead> => {
        const { data } = await api.put(`/leads/${id}/status`, { status })
        return data
    },
    delete: async (id: string): Promise<void> => {
        await api.delete(`/leads/${id}`)
    },
    // Import functionality
    importLeads: async (
        file: File,
        columnMapping?: Record<string, number>,
        sheet?: string,
        headerRow?: number
    ): Promise<ImportResult> => {
        const formData = new FormData()
        formData.append('file', file)
        if (columnMapping) {
            formData.append('column_mapping', JSON.stringify(columnMapping))
        }

        // Build query params
        const params = new URLSearchParams()
        if (sheet) params.append('sheet', sheet)
        if (headerRow) params.append('header_row', headerRow.toString())

        const url = `/leads/import${params.toString() ? '?' + params.toString() : ''}`
        const { data } = await api.post(url, formData, {
            headers: { 'Content-Type': 'multipart/form-data' }
        })
        return data
    },
    previewImport: async (
        file: File,
        sheet?: string,
        headerRow?: number
    ): Promise<ImportPreview> => {
        const formData = new FormData()
        formData.append('file', file)

        // Build query params
        const params = new URLSearchParams()
        if (sheet) params.append('sheet', sheet)
        if (headerRow) params.append('header_row', headerRow.toString())

        const url = `/leads/import-preview${params.toString() ? '?' + params.toString() : ''}`
        const { data } = await api.post(url, formData, {
            headers: { 'Content-Type': 'multipart/form-data' }
        })
        return data
    },
    downloadTemplate: async (): Promise<void> => {
        const response = await api.get('/leads/import-template', { responseType: 'blob' })
        const url = window.URL.createObjectURL(new Blob([response.data]))
        const link = document.createElement('a')
        link.href = url
        link.setAttribute('download', 'lead_import_template.csv')
        document.body.appendChild(link)
        link.click()
        link.remove()
    },
}

// Import result types
export interface ImportResult {
    total_rows: number
    imported: number
    duplicates: number
    errors: number
    error_details?: { row: number; reason: string }[]
    duplicate_details?: { row: number; email: string; phone: string; existing_id: string }[]
    sheet_used?: string
    available_sheets?: string[]
}

// Import preview types
export interface ImportPreview {
    headers: string[]
    preview_rows: string[][]
    total_rows: number
    available_sheets: string[]
    file_type: string
}

// Application types
export type ApplicationStatus = 'draft' | 'submitted' | 'under_review' | 'approved' | 'rejected' | 'waitlisted'

export interface Application {
    id: string
    lead_id: string
    school_id: string
    form_data: Record<string, any>
    status: ApplicationStatus
    submitted_at?: string
    reviewed_by_id?: string
    reviewed_at?: string
    review_notes?: string
    application_fee: number
    fee_payment_status: string
    created_at: string
    updated_at: string
}

// Applications API
export const applicationsApi = {
    getAll: async (): Promise<Application[]> => {
        const { data } = await api.get('/applications')
        return data
    },
    getById: async (id: string): Promise<Application> => {
        const { data } = await api.get(`/applications/${id}`)
        return data
    },
    create: async (leadId: string, formData: Record<string, any>): Promise<Application> => {
        const { data } = await api.post('/applications', { lead_id: leadId, form_data: formData })
        return data
    },
    update: async (id: string, formData: Record<string, any>): Promise<Application> => {
        const { data } = await api.put(`/applications/${id}`, { form_data: formData })
        return data
    },
    submit: async (id: string): Promise<Application> => {
        const { data } = await api.post(`/applications/${id}/submit`)
        return data
    },
    review: async (id: string, action: 'approve' | 'reject' | 'waitlist', notes?: string): Promise<Application> => {
        const { data } = await api.post(`/applications/${id}/review`, { action, review_notes: notes })
        return data
    },
}

// Provider types
export interface PaymentProvider {
    id: string
    tenant_id: string
    school_id?: string
    provider_type: string
    display_name: string
    description?: string
    logo_url?: string
    api_key_masked?: string
    has_api_key: boolean
    config: Record<string, any>
    is_enabled_by_owner: boolean
    is_active_for_school: boolean
    supported_currencies: Record<string, any>
    transaction_fee_percent: number
    fixed_fee: number
    is_sandbox: boolean
    created_at: string
    updated_at: string
}

export interface CommunicationProvider {
    id: string
    tenant_id: string
    school_id?: string
    provider_type: string
    channel: string
    display_name: string
    description?: string
    has_credentials: boolean
    from_number?: string
    from_email?: string
    from_name?: string
    is_enabled_by_owner: boolean
    is_active_for_school: boolean
    monthly_quota: number
    quota_used: number
    priority: number
    created_at: string
    updated_at: string
}

// Providers API
export const providersApi = {
    // Available providers
    getAvailable: async (): Promise<{
        payment_providers: any[]
        communication_providers: any[]
    }> => {
        const { data } = await api.get('/providers/available')
        return data
    },

    // Payment providers
    getPaymentProviders: async (): Promise<PaymentProvider[]> => {
        const { data } = await api.get('/payment-providers')
        return data
    },
    createPaymentProvider: async (payload: {
        provider_type: string
        display_name: string
        api_key?: string
        api_secret?: string
        merchant_id?: string
        is_sandbox?: boolean
    }): Promise<PaymentProvider> => {
        const { data } = await api.post('/payment-providers', payload)
        return data
    },
    updatePaymentProvider: async (id: string, payload: Partial<PaymentProvider>): Promise<PaymentProvider> => {
        const { data } = await api.put(`/payment-providers/${id}`, payload)
        return data
    },
    togglePaymentProvider: async (id: string, enabled: boolean): Promise<PaymentProvider> => {
        const { data } = await api.put(`/payment-providers/${id}/toggle`, { enabled })
        return data
    },
    activateForSchool: async (id: string, active: boolean): Promise<PaymentProvider> => {
        const { data } = await api.put(`/payment-providers/${id}/activate`, { active })
        return data
    },

    // Communication providers
    getCommunicationProviders: async (): Promise<CommunicationProvider[]> => {
        const { data } = await api.get('/communication-providers')
        return data
    },
    createCommunicationProvider: async (payload: {
        provider_type: string
        channel: string
        display_name: string
        account_sid?: string
        auth_token?: string
        from_number?: string
        from_email?: string
        monthly_quota?: number
    }): Promise<CommunicationProvider> => {
        const { data } = await api.post('/communication-providers', payload)
        return data
    },
    toggleCommunicationProvider: async (id: string, enabled: boolean): Promise<CommunicationProvider> => {
        const { data } = await api.put(`/communication-providers/${id}/toggle`, { enabled })
        return data
    },

    // Test connection
    testConnection: async (id: string, type: 'payment' | 'communication'): Promise<{
        status: string
        message: string
    }> => {
        const { data } = await api.get(`/providers/test/${id}?type=${type}`)
        return data
    },
}

// Form Templates API
export interface FormTemplate {
    id: string
    name: string
    description?: string
    fields: FormField[]
    isActive: boolean
    schoolId?: string
    createdAt: string
    updatedAt: string
    createdBy: string
}

export interface FormField {
    id: string
    type: string
    label: string
    placeholder?: string
    helpText?: string
    required: boolean
    options?: string[]
    validation?: ValidationRule[]
    conditional?: ConditionalLogic
    defaultValue?: string | string[] | boolean
    order: number
    config?: Record<string, any>
}

export interface ValidationRule {
    type: string
    value?: number | string | boolean
    message?: string
}

export interface ConditionalLogic {
    fieldId: string
    operator: string
    value?: string | string[] | boolean
}

export const formTemplatesApi = {
    getAll: async (): Promise<FormTemplate[]> => {
        const { data } = await api.get('/form-templates')
        return data
    },
    getById: async (id: string): Promise<FormTemplate> => {
        const { data } = await api.get(`/form-templates/${id}`)
        return data
    },
    create: async (template: Omit<FormTemplate, 'id' | 'createdAt' | 'updatedAt' | 'createdBy'>): Promise<FormTemplate> => {
        const { data } = await api.post('/form-templates', template)
        return data
    },
    update: async (id: string, template: Partial<FormTemplate>): Promise<FormTemplate> => {
        const { data } = await api.put(`/form-templates/${id}`, template)
        return data
    },
    delete: async (id: string): Promise<void> => {
        await api.delete(`/form-templates/${id}`)
    },
}

// Applicant Portal API (public endpoints with magic link auth)
export const applicantApi = {
    requestAccess: async (email: string): Promise<{ success: boolean; message: string; debug_token?: string }> => {
        const { data } = await axios.post('/api/v1/applicant/request-access', { email })
        return data
    },
    verifyToken: async (token: string): Promise<{ success: boolean; session_token: string; lead: any }> => {
        const { data } = await axios.get(`/api/v1/applicant/verify/${token}`)
        return data
    },
    getStatus: async (sessionToken: string): Promise<{ lead: any; next_steps: string[] }> => {
        const { data } = await axios.get('/api/v1/applicant/status', {
            headers: { 'X-Applicant-Token': sessionToken }
        })
        return data
    },
    getApplication: async (sessionToken: string): Promise<any> => {
        const { data } = await axios.get('/api/v1/applicant/application', {
            headers: { 'X-Applicant-Token': sessionToken }
        })
        return data
    },
    updateApplication: async (sessionToken: string, formData: Record<string, any>): Promise<any> => {
        const { data } = await axios.put('/api/v1/applicant/application', { form_data: formData }, {
            headers: { 'X-Applicant-Token': sessionToken }
        })
        return data
    },
    getDocuments: async (sessionToken: string): Promise<{ documents: any[] }> => {
        const { data } = await axios.get('/api/v1/applicant/documents', {
            headers: { 'X-Applicant-Token': sessionToken }
        })
        return data
    },
    uploadDocument: async (sessionToken: string, file: File, documentType: string): Promise<any> => {
        const formData = new FormData()
        formData.append('file', file)
        formData.append('document_type', documentType)
        const { data } = await axios.post('/api/v1/applicant/documents', formData, {
            headers: {
                'X-Applicant-Token': sessionToken,
                'Content-Type': 'multipart/form-data'
            }
        })
        return data
    },
    deleteDocument: async (sessionToken: string, docId: string): Promise<any> => {
        const { data } = await axios.delete(`/api/v1/applicant/documents/${docId}`, {
            headers: { 'X-Applicant-Token': sessionToken }
        })
        return data
    },
    getStatusTimeline: async (sessionToken: string): Promise<{ timeline: any[] }> => {
        const { data } = await axios.get('/api/v1/applicant/status-timeline', {
            headers: { 'X-Applicant-Token': sessionToken }
        })
        return data
    },
    getMessages: async (sessionToken: string): Promise<{ messages: any[] }> => {
        const { data } = await axios.get('/api/v1/applicant/messages', {
            headers: { 'X-Applicant-Token': sessionToken }
        })
        return data
    },
    sendMessage: async (sessionToken: string, subject: string, content: string): Promise<any> => {
        const { data } = await axios.post('/api/v1/applicant/messages', { subject, content }, {
            headers: { 'X-Applicant-Token': sessionToken }
        })
        return data
    },
    getPayments: async (sessionToken: string): Promise<{ payments: any[] }> => {
        const { data } = await axios.get('/api/v1/applicant/payments', {
            headers: { 'X-Applicant-Token': sessionToken }
        })
        return data
    },
    createPaymentIntent: async (sessionToken: string, amount: number, currency: string = 'USD', description?: string): Promise<any> => {
        const { data } = await axios.post('/api/v1/applicant/payments/intent', { amount, currency, description }, {
            headers: { 'X-Applicant-Token': sessionToken }
        })
        return data
    },
    getSchedule: async (sessionToken: string): Promise<{ has_schedule: boolean; schedule: any }> => {
        const { data } = await axios.get('/api/v1/applicant/schedule', {
            headers: { 'X-Applicant-Token': sessionToken }
        })
        return data
    },
    requestScheduleChange: async (sessionToken: string, requestedDate: string, requestedTime: string, reason: string): Promise<any> => {
        const { data } = await axios.post('/api/v1/applicant/schedule/request',
            { requested_date: requestedDate, requested_time: requestedTime, reason },
            { headers: { 'X-Applicant-Token': sessionToken } }
        )
        return data
    },
    getChecklist: async (sessionToken: string): Promise<{ checklist: any[]; progress: number; completed: number; total: number }> => {
        const { data } = await axios.get('/api/v1/applicant/checklist', {
            headers: { 'X-Applicant-Token': sessionToken }
        })
        return data
    },
}

// Agent Portal API
export const agentApi = {
    register: async (payload: { email: string; password: string; name: string; company?: string; phone?: string }): Promise<any> => {
        const { data } = await axios.post('/api/v1/agent/register', payload)
        return data
    },
    login: async (email: string, password: string): Promise<any> => {
        const { data } = await axios.post('/api/v1/agent/login', { email, password })
        return data
    },
    requestMagicLink: async (email: string): Promise<any> => {
        const { data } = await axios.post('/api/v1/agent/magic-link', { email })
        return data
    },
    verifyMagicLink: async (token: string): Promise<any> => {
        const { data } = await axios.get(`/api/v1/agent/verify/${token}`)
        return data
    },
    getDashboard: async (sessionToken: string): Promise<any> => {
        const { data } = await axios.get('/api/v1/agent/dashboard', {
            headers: { 'X-Agent-Token': sessionToken }
        })
        return data
    },
    getReferrals: async (sessionToken: string, params?: { status?: string; limit?: number; offset?: number }): Promise<any> => {
        const { data } = await axios.get('/api/v1/agent/referrals', {
            headers: { 'X-Agent-Token': sessionToken },
            params
        })
        return data
    },
    getReferral: async (sessionToken: string, referralId: string): Promise<any> => {
        const { data } = await axios.get(`/api/v1/agent/referrals/${referralId}`, {
            headers: { 'X-Agent-Token': sessionToken }
        })
        return data
    },
    submitReferral: async (sessionToken: string, referralData: any): Promise<any> => {
        const { data } = await axios.post('/api/v1/agent/referrals', referralData, {
            headers: { 'X-Agent-Token': sessionToken }
        })
        return data
    },
    getCommissions: async (sessionToken: string, type?: string): Promise<any> => {
        const { data } = await axios.get('/api/v1/agent/commissions', {
            headers: { 'X-Agent-Token': sessionToken },
            params: { type }
        })
        return data
    },
    getPayouts: async (sessionToken: string): Promise<any> => {
        const { data } = await axios.get('/api/v1/agent/payouts', {
            headers: { 'X-Agent-Token': sessionToken }
        })
        return data
    },
    requestPayout: async (sessionToken: string, payload: { amount: number; method: string; bank_details?: any }): Promise<any> => {
        const { data } = await axios.post('/api/v1/agent/payouts/request', payload, {
            headers: { 'X-Agent-Token': sessionToken }
        })
        return data
    },
    getMarketingMaterials: async (sessionToken: string): Promise<any> => {
        const { data } = await axios.get('/api/v1/agent/marketing-materials', {
            headers: { 'X-Agent-Token': sessionToken }
        })
        return data
    },
}

export default api
