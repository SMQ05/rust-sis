import { useState, useEffect, useCallback } from 'react'
import { useParams, useSearchParams, useNavigate } from 'react-router-dom'
import { applicantApi } from '../utils/api'
import ApplicationProgress from '../components/applicant/ApplicationProgress'
import DocumentUpload, { DocumentType, Document } from '../components/applicant/DocumentUpload'
import MessageCenter, { Message } from '../components/applicant/MessageCenter'
import './ApplicantPortal.css'

type PortalView = 'login' | 'loading' | 'dashboard' | 'error'
type DashboardTab = 'overview' | 'documents' | 'messages' | 'payments' | 'schedule'

interface Lead {
    id: string
    first_name: string
    last_name: string
    email: string
    phone: string
    student_first_name: string
    student_last_name: string
    grade_applying: string
    academic_year: string
    status: string
    Application?: Application
}

interface Application {
    id: string
    status: string
    form_data: Record<string, any>
    submitted_at?: string
    fee_payment_status: string
    application_fee: number
    Documents?: Document[]
}

interface Payment {
    id: string
    amount: number
    currency: string
    status: string
    description: string
    created_at: string
    paid_at?: string
}

interface Schedule {
    interview_date: string
    interview_time: string
    interview_type: string
    location: string
    duration_minutes: number
    interviewer_name: string
    instructions: string
    can_reschedule: boolean
    reschedule_deadline: string
}

const APPLICATION_STEPS = [
    { id: 'inquiry', label: 'Inquiry', description: 'Submit your inquiry', icon: '📝' },
    { id: 'application', label: 'Application', description: 'Complete application form', icon: '📋' },
    { id: 'documents', label: 'Documents', description: 'Upload required documents', icon: '📄' },
    { id: 'submitted', label: 'Submitted', description: 'Application under review', icon: '✅' },
    { id: 'interview', label: 'Interview', description: 'Attend interview/assessment', icon: '🎤' },
    { id: 'decision', label: 'Decision', description: 'Receive admission decision', icon: '📬' },
    { id: 'enrollment', label: 'Enrollment', description: 'Complete enrollment', icon: '🎓' },
]

const DOCUMENT_TYPES: DocumentType[] = [
    { type: 'photo', label: 'Student Photo', required: true, description: 'Recent passport-size photo', acceptedTypes: ['image/jpeg', 'image/png'] },
    { type: 'birth_cert', label: 'Birth Certificate', required: true, description: 'Official birth certificate', acceptedTypes: ['application/pdf', 'image/jpeg', 'image/png'] },
    { type: 'transcript', label: 'Previous Transcripts', required: false, description: 'Academic records from previous school', acceptedTypes: ['application/pdf'] },
    { type: 'id_proof', label: 'Parent/Guardian ID', required: true, description: 'Government-issued ID', acceptedTypes: ['application/pdf', 'image/jpeg', 'image/png'] },
    { type: 'immunization', label: 'Immunization Records', required: true, description: 'Vaccination records', acceptedTypes: ['application/pdf', 'image/jpeg', 'image/png'] },
]

export default function ApplicantPortal() {
    const { token } = useParams<{ token: string }>()
    const [searchParams] = useSearchParams()
    const navigate = useNavigate()
    
    const [view, setView] = useState<PortalView>('login')
    const [activeTab, setActiveTab] = useState<DashboardTab>('overview')
    const [email, setEmail] = useState('')
    const [sessionToken, setSessionToken] = useState<string | null>(null)
    const [lead, setLead] = useState<Lead | null>(null)
    const [application, setApplication] = useState<Application | null>(null)
    const [documents, setDocuments] = useState<Document[]>([])
    const [messages, setMessages] = useState<Message[]>([])
    const [payments, setPayments] = useState<Payment[]>([])
    const [schedule, setSchedule] = useState<Schedule | null>(null)
    const [checklist, setChecklist] = useState<any[]>([])
    const [timeline, setTimeline] = useState<any[]>([])
    const [errorMessage, setErrorMessage] = useState('')
    const [successMessage, setSuccessMessage] = useState('')
    const [isSubmitting, setIsSubmitting] = useState(false)
    const [uploadingDoc, setUploadingDoc] = useState<string | null>(null)

    // Check for existing session or token verification
    useEffect(() => {
        const storedSession = localStorage.getItem('applicant_session')
        if (storedSession) {
            setSessionToken(storedSession)
            fetchDashboardData(storedSession)
        } else if (token) {
            verifyToken(token)
        }
    }, [token])

    const verifyToken = async (verifyToken: string) => {
        setView('loading')
        try {
            const data = await applicantApi.verifyToken(verifyToken)
            if (data.success) {
                localStorage.setItem('applicant_session', data.session_token)
                setSessionToken(data.session_token)
                setLead(data.lead)
                setView('dashboard')
                fetchDashboardData(data.session_token)
            } else {
                setErrorMessage('Invalid or expired link. Please request a new one.')
                setView('error')
            }
        } catch (error) {
            setErrorMessage('This link has expired or is invalid. Please request a new access link.')
            setView('error')
        }
    }

    const fetchDashboardData = async (token: string) => {
        setView('loading')
        try {
            // Fetch all data in parallel
            const [appData, docsData, messagesData, paymentsData, scheduleData, checklistData, timelineData] = await Promise.all([
                applicantApi.getApplication(token).catch(() => null),
                applicantApi.getDocuments(token).catch(() => ({ documents: [] })),
                applicantApi.getMessages(token).catch(() => ({ messages: [] })),
                applicantApi.getPayments(token).catch(() => ({ payments: [] })),
                applicantApi.getSchedule(token).catch(() => ({ schedule: null })),
                applicantApi.getChecklist(token).catch(() => ({ checklist: [] })),
                applicantApi.getStatusTimeline(token).catch(() => ({ timeline: [] })),
            ])

            if (appData) {
                setApplication(appData.application)
                setLead(prev => prev ? { ...prev, Application: appData.application } : null)
            }
            setDocuments(docsData.documents || [])
            setMessages(messagesData.messages || [])
            setPayments(paymentsData.payments || [])
            setSchedule(scheduleData.schedule)
            setChecklist(checklistData.checklist || [])
            setTimeline(timelineData.timeline || [])
            setView('dashboard')
        } catch (error) {
            localStorage.removeItem('applicant_session')
            setSessionToken(null)
            setView('login')
        }
    }

    const handleRequestAccess = async (e: React.FormEvent) => {
        e.preventDefault()
        setIsSubmitting(true)
        setSuccessMessage('')
        setErrorMessage('')

        try {
            const data = await applicantApi.requestAccess(email)
            setSuccessMessage(data.message || 'If an application exists with this email, you will receive a login link shortly.')
        } catch (error: any) {
            setErrorMessage(error.response?.data?.error || 'Failed to send access link. Please try again.')
        } finally {
            setIsSubmitting(false)
        }
    }

    const handleLogout = () => {
        localStorage.removeItem('applicant_session')
        setSessionToken(null)
        setLead(null)
        setApplication(null)
        setView('login')
    }

    const handleDocumentUpload = async (file: File, docType: string) => {
        if (!sessionToken) return

        setUploadingDoc(docType)
        try {
            await applicantApi.uploadDocument(sessionToken, file, docType)
            // Refresh documents
            const docsData = await applicantApi.getDocuments(sessionToken)
            setDocuments(docsData.documents || [])
            setSuccessMessage('Document uploaded successfully!')
        } catch (error: any) {
            setErrorMessage(error.response?.data?.error || 'Failed to upload document')
        } finally {
            setUploadingDoc(null)
        }
    }

    const handleDocumentDelete = async (docId: string) => {
        if (!sessionToken) return

        try {
            await applicantApi.deleteDocument(sessionToken, docId)
            setDocuments(documents.filter(d => d.id !== docId))
            setSuccessMessage('Document deleted successfully')
        } catch (error: any) {
            setErrorMessage(error.response?.data?.error || 'Failed to delete document')
        }
    }

    const handleSendMessage = async (content: string, subject: string) => {
        if (!sessionToken) return

        try {
            await applicantApi.sendMessage(sessionToken, subject, content)
            setSuccessMessage('Message sent successfully')
        } catch (error: any) {
            setErrorMessage(error.response?.data?.error || 'Failed to send message')
            throw error
        }
    }

    const getCurrentStep = (): number => {
        if (!lead) return 0
        if (!lead.Application) return 1

        switch (lead.Application.status) {
            case 'draft': return 2
            case 'submitted': return 3
            case 'under_review': return 4
            case 'approved': return 5
            case 'rejected': return 6
            case 'waitlisted': return 5
            default: return 1
        }
    }

    const getStatusColor = (status: string): string => {
        switch (status) {
            case 'approved': return '#22c55e'
            case 'rejected': return '#ef4444'
            case 'waitlisted': return '#f59e0b'
            case 'under_review': return '#6366f1'
            default: return '#64748b'
        }
    }

    const formatCurrency = (amount: number) => {
        return new Intl.NumberFormat('en-US', {
            style: 'currency',
            currency: 'USD'
        }).format(amount)
    }

    const progressSteps = APPLICATION_STEPS.map((step, index) => ({
        ...step,
        completed: index < getCurrentStep(),
        current: index === getCurrentStep()
    }))

    // Login View
    if (view === 'login') {
        return (
            <div className="applicant-portal">
                <div className="login-container">
                    <div className="login-card">
                        <div className="login-header">
                            <div className="login-icon">🎓</div>
                            <h1>Applicant Portal</h1>
                            <p>Track your application status and complete enrollment</p>
                        </div>

                        <form onSubmit={handleRequestAccess} className="login-form">
                            <div className="form-group">
                                <label htmlFor="email">Email Address</label>
                                <input
                                    type="email"
                                    id="email"
                                    value={email}
                                    onChange={(e) => setEmail(e.target.value)}
                                    placeholder="Enter the email used in your application"
                                    required
                                />
                            </div>

                            <button type="submit" className="submit-btn" disabled={isSubmitting}>
                                {isSubmitting ? (
                                    <>
                                        <span className="spinner"></span>
                                        Sending...
                                    </>
                                ) : (
                                    'Get Access Link'
                                )}
                            </button>
                        </form>

                        {successMessage && (
                            <div className="message success">
                                <span className="message-icon">✉️</span>
                                {successMessage}
                            </div>
                        )}

                        {errorMessage && (
                            <div className="message error">
                                <span className="message-icon">⚠️</span>
                                {errorMessage}
                            </div>
                        )}

                        <div className="login-footer">
                            <p>Don't have an application yet?</p>
                            <a href="/" className="apply-link">Start Your Application →</a>
                        </div>
                    </div>
                </div>
            </div>
        )
    }

    // Loading View
    if (view === 'loading') {
        return (
            <div className="applicant-portal">
                <div className="loading-container">
                    <div className="loading-spinner"></div>
                    <p>Loading your application...</p>
                </div>
            </div>
        )
    }

    // Error View
    if (view === 'error') {
        return (
            <div className="applicant-portal">
                <div className="error-container">
                    <div className="error-icon">⚠️</div>
                    <h2>Access Link Expired</h2>
                    <p>{errorMessage}</p>
                    <button onClick={() => setView('login')} className="submit-btn">
                        Request New Link
                    </button>
                </div>
            </div>
        )
    }

    // Dashboard View
    return (
        <div className="applicant-portal">
            <header className="portal-header">
                <div className="header-content">
                    <div className="header-left">
                        <span className="header-icon">🎓</span>
                        <div>
                            <h1>Applicant Portal</h1>
                            <span className="school-name">School Information System</span>
                        </div>
                    </div>
                    <div className="header-right">
                        <div className="user-info">
                            <span className="user-name">{lead?.first_name} {lead?.last_name}</span>
                            <span className="user-email">{lead?.email}</span>
                        </div>
                        <button onClick={handleLogout} className="logout-btn">
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                <path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4"></path>
                                <polyline points="16 17 21 12 16 7"></polyline>
                                <line x1="21" y1="12" x2="9" y2="12"></line>
                            </svg>
                            Logout
                        </button>
                    </div>
                </div>
            </header>

            <nav className="portal-nav">
                <div className="nav-content">
                    <button 
                        className={`nav-tab ${activeTab === 'overview' ? 'active' : ''}`}
                        onClick={() => setActiveTab('overview')}
                    >
                        <span>📊</span> Overview
                    </button>
                    <button 
                        className={`nav-tab ${activeTab === 'documents' ? 'active' : ''}`}
                        onClick={() => setActiveTab('documents')}
                    >
                        <span>📄</span> Documents
                        {documents.length < DOCUMENT_TYPES.filter(d => d.required).length && (
                            <span className="tab-badge">!</span>
                        )}
                    </button>
                    <button 
                        className={`nav-tab ${activeTab === 'messages' ? 'active' : ''}`}
                        onClick={() => setActiveTab('messages')}
                    >
                        <span>💬</span> Messages
                        {messages.filter(m => !m.is_read && m.is_from_school).length > 0 && (
                            <span className="tab-badge">
                                {messages.filter(m => !m.is_read && m.is_from_school).length}
                            </span>
                        )}
                    </button>
                    <button 
                        className={`nav-tab ${activeTab === 'payments' ? 'active' : ''}`}
                        onClick={() => setActiveTab('payments')}
                    >
                        <span>💳</span> Payments
                    </button>
                    <button 
                        className={`nav-tab ${activeTab === 'schedule' ? 'active' : ''}`}
                        onClick={() => setActiveTab('schedule')}
                    >
                        <span>📅</span> Schedule
                    </button>
                </div>
            </nav>

            <main className="portal-main">
                {/* Status Messages */}
                {successMessage && (
                    <div className="alert success">
                        <span className="alert-icon">✅</span>
                        {successMessage}
                        <button onClick={() => setSuccessMessage('')} className="alert-close">×</button>
                    </div>
                )}
                {errorMessage && (
                    <div className="alert error">
                        <span className="alert-icon">⚠️</span>
                        {errorMessage}
                        <button onClick={() => setErrorMessage('')} className="alert-close">×</button>
                    </div>
                )}

                {activeTab === 'overview' && (
                    <>
                        {/* Welcome Section */}
                        <section className="welcome-section">
                            <h2>Welcome back, {lead?.first_name}! 👋</h2>
                            <p>
                                Application for <strong>{lead?.student_first_name} {lead?.student_last_name}</strong>
                                {lead?.grade_applying && ` • Grade ${lead.grade_applying}`}
                            </p>
                        </section>

                        {/* Progress Tracker */}
                        <ApplicationProgress 
                            steps={progressSteps}
                            currentStep={getCurrentStep()}
                        />

                        {/* Application Status Card */}
                        {application && (
                            <section className="status-card-section">
                                <div className="status-card" style={{ borderLeftColor: getStatusColor(application.status) }}>
                                    <div className="status-header">
                                        <h3>Application Status</h3>
                                        <span className="status-badge" style={{ backgroundColor: getStatusColor(application.status) }}>
                                            {application.status.replace('_', ' ').toUpperCase()}
                                        </span>
                                    </div>
                                    {application.submitted_at && (
                                        <p className="submitted-info">
                                            Submitted on {new Date(application.submitted_at).toLocaleDateString('en-US', {
                                                year: 'numeric',
                                                month: 'long',
                                                day: 'numeric'
                                            })}
                                        </p>
                                    )}
                                    {application.status === 'approved' && (
                                        <div className="status-actions">
                                            <button className="btn-primary">
                                                Complete Enrollment
                                            </button>
                                        </div>
                                    )}
                                </div>
                            </section>
                        )}

                        {/* Checklist */}
                        <section className="checklist-section">
                            <h3>📋 Enrollment Checklist</h3>
                            <div className="checklist">
                                {checklist.map((item) => (
                                    <div 
                                        key={item.id} 
                                        className={`checklist-item ${item.completed ? 'completed' : ''}`}
                                    >
                                        <span className="check-icon">
                                            {item.completed ? '✅' : '⬜'}
                                        </span>
                                        <div className="checklist-content">
                                            <span className="checklist-title">{item.title}</span>
                                            <span className="checklist-description">{item.description}</span>
                                        </div>
                                        {item.required && <span className="required-tag">Required</span>}
                                    </div>
                                ))}
                            </div>
                        </section>

                        {/* Timeline */}
                        <section className="timeline-section">
                            <h3>📅 Status Timeline</h3>
                            <div className="timeline">
                                {timeline.map((event, index) => (
                                    <div key={index} className="timeline-item">
                                        <div className="timeline-marker"></div>
                                        <div className="timeline-content">
                                            <span className="timeline-status">{event.status}</span>
                                            <span className="timeline-date">
                                                {new Date(event.date).toLocaleDateString('en-US', {
                                                    year: 'numeric',
                                                    month: 'long',
                                                    day: 'numeric'
                                                })}
                                            </span>
                                            <p className="timeline-description">{event.description}</p>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </section>
                    </>
                )}

                {activeTab === 'documents' && (
                    <DocumentUpload
                        documents={documents}
                        documentTypes={DOCUMENT_TYPES}
                        onUpload={handleDocumentUpload}
                        onDelete={handleDocumentDelete}
                        uploading={uploadingDoc}
                    />
                )}

                {activeTab === 'messages' && (
                    <MessageCenter
                        messages={messages}
                        onSendMessage={handleSendMessage}
                        loading={false}
                    />
                )}

                {activeTab === 'payments' && (
                    <section className="payments-section">
                        <div className="payments-card">
                            <h3>💳 Payment History</h3>
                            {payments.length === 0 ? (
                                <div className="empty-payments">
                                    <span className="empty-icon">💳</span>
                                    <p>No payments yet</p>
                                    <span className="empty-hint">
                                        Payment records will appear here when you make a payment
                                    </span>
                                </div>
                            ) : (
                                <div className="payments-list">
                                    {payments.map((payment) => (
                                        <div key={payment.id} className="payment-item">
                                            <div className="payment-info">
                                                <span className="payment-description">{payment.description}</span>
                                                <span className="payment-date">
                                                    {new Date(payment.created_at).toLocaleDateString()}
                                                </span>
                                            </div>
                                            <div className="payment-amount">
                                                <span className="amount">{formatCurrency(payment.amount)}</span>
                                                <span className={`status ${payment.status}`}>
                                                    {payment.status}
                                                </span>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>

                        {application && application.fee_payment_status !== 'paid' && (
                            <div className="payment-due-card">
                                <h4>Application Fee Due</h4>
                                <div className="fee-details">
                                    <span className="fee-amount">{formatCurrency(application.application_fee)}</span>
                                    <button className="btn-pay-now">Pay Now</button>
                                </div>
                            </div>
                        )}
                    </section>
                )}

                {activeTab === 'schedule' && (
                    <section className="schedule-section">
                        {schedule ? (
                            <div className="schedule-card">
                                <div className="schedule-header">
                                    <h3>📅 Interview/Assessment Schedule</h3>
                                    <span className="schedule-type">{schedule.interview_type === 'virtual' ? '🖥️ Virtual' : '🏫 In-Person'}</span>
                                </div>
                                <div className="schedule-details">
                                    <div className="schedule-row">
                                        <span className="schedule-label">Date:</span>
                                        <span className="schedule-value">
                                            {new Date(schedule.interview_date).toLocaleDateString('en-US', {
                                                weekday: 'long',
                                                year: 'numeric',
                                                month: 'long',
                                                day: 'numeric'
                                            })}
                                        </span>
                                    </div>
                                    <div className="schedule-row">
                                        <span className="schedule-label">Time:</span>
                                        <span className="schedule-value">{schedule.interview_time}</span>
                                    </div>
                                    <div className="schedule-row">
                                        <span className="schedule-label">Duration:</span>
                                        <span className="schedule-value">{schedule.duration_minutes} minutes</span>
                                    </div>
                                    <div className="schedule-row">
                                        <span className="schedule-label">Location:</span>
                                        <span className="schedule-value">{schedule.location}</span>
                                    </div>
                                    <div className="schedule-row">
                                        <span className="schedule-label">Interviewer:</span>
                                        <span className="schedule-value">{schedule.interviewer_name}</span>
                                    </div>
                                </div>
                                <div className="schedule-instructions">
                                    <h4>Instructions:</h4>
                                    <p>{schedule.instructions}</p>
                                </div>
                                {schedule.can_reschedule && (
                                    <div className="schedule-actions">
                                        <button className="btn-reschedule">
                                            Request Reschedule
                                        </button>
                                        <span className="reschedule-deadline">
                                            Reschedule before {new Date(schedule.reschedule_deadline).toLocaleDateString()}
                                        </span>
                                    </div>
                                )}
                            </div>
                        ) : (
                            <div className="no-schedule">
                                <span className="no-schedule-icon">📅</span>
                                <h3>No Interview Scheduled</h3>
                                <p>You don't have any interviews or assessments scheduled at this time.</p>
                                <span className="no-schedule-hint">
                                    You will be notified via email when an interview is scheduled.
                                </span>
                            </div>
                        )}
                    </section>
                )}
            </main>

            <footer className="portal-footer">
                <p>© 2026 School Information System. All rights reserved.</p>
                <div className="footer-links">
                    <a href="mailto:support@school.edu">Contact Support</a>
                    <span>•</span>
                    <a href="/privacy">Privacy Policy</a>
                    <span>•</span>
                    <a href="/terms">Terms of Service</a>
                </div>
            </footer>
        </div>
    )
}
