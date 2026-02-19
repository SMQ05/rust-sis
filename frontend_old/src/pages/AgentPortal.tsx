import { useState, useEffect, useCallback } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { agentApi } from '../utils/api'
import ReferralForm from '../components/agent/ReferralForm'
import CommissionCard from '../components/agent/CommissionCard'
import './AgentPortal.css'

type PortalView = 'login' | 'register' | 'loading' | 'dashboard' | 'error'
type DashboardTab = 'overview' | 'referrals' | 'commissions' | 'materials'

interface Agent {
    id: string
    name: string
    email: string
    company: string
    commission_rate: number
    referral_code: string
    total_referrals: number
    total_enrolled: number
    total_commission: number
    status: string
}

interface DashboardStats {
    total_referrals: number
    enrolled_count: number
    pending_count: number
    conversion_rate: number
    total_commission: number
    pending_commission: number
    monthly_referrals: number
    monthly_commission: number
}

interface Referral {
    id: string
    student_first_name: string
    student_last_name: string
    grade_applying: string
    academic_year: string
    status: 'submitted' | 'enrolled' | 'rejected' | 'paid'
    commission_amount: number
    created_at: string
    parent_name: string
}

interface MarketingMaterial {
    id: string
    title: string
    description: string
    file_url: string
    file_type: string
    file_size: number
    category: string
    download_count: number
}

export default function AgentPortal() {
    const { token } = useParams<{ token: string }>()
    const navigate = useNavigate()
    
    const [view, setView] = useState<PortalView>('login')
    const [activeTab, setActiveTab] = useState<DashboardTab>('overview')
    const [sessionToken, setSessionToken] = useState<string | null>(null)
    const [agent, setAgent] = useState<Agent | null>(null)
    const [stats, setStats] = useState<DashboardStats | null>(null)
    const [referrals, setReferrals] = useState<Referral[]>([])
    const [materials, setMaterials] = useState<MarketingMaterial[]>([])
    const [recentReferrals, setRecentReferrals] = useState<Referral[]>([])
    
    // Login/Register form states
    const [email, setEmail] = useState('')
    const [password, setPassword] = useState('')
    const [name, setName] = useState('')
    const [company, setCompany] = useState('')
    const [phone, setPhone] = useState('')
    
    const [errorMessage, setErrorMessage] = useState('')
    const [successMessage, setSuccessMessage] = useState('')
    const [isSubmitting, setIsSubmitting] = useState(false)
    const [showReferralForm, setShowReferralForm] = useState(false)

    // Check for existing session
    useEffect(() => {
        const storedSession = localStorage.getItem('agent_session')
        if (storedSession) {
            setSessionToken(storedSession)
            fetchDashboardData(storedSession)
        } else if (token) {
            verifyMagicLink(token)
        }
    }, [token])

    const verifyMagicLink = async (magicToken: string) => {
        setView('loading')
        try {
            const data = await agentApi.verifyMagicLink(magicToken)
            if (data.success) {
                localStorage.setItem('agent_session', data.session_token)
                setSessionToken(data.session_token)
                setAgent(data.agent)
                setView('dashboard')
                fetchDashboardData(data.session_token)
            } else {
                setErrorMessage('Invalid or expired link.')
                setView('error')
            }
        } catch (error: any) {
            setErrorMessage(error.response?.data?.error || 'Invalid or expired link.')
            setView('error')
        }
    }

    const fetchDashboardData = async (token: string) => {
        setView('loading')
        try {
            const [dashboardData, referralsData, materialsData] = await Promise.all([
                agentApi.getDashboard(token),
                agentApi.getReferrals(token),
                agentApi.getMarketingMaterials(token),
            ])

            setAgent(dashboardData.agent)
            setStats(dashboardData.stats)
            setRecentReferrals(dashboardData.recent_referrals || [])
            setReferrals(referralsData.referrals || [])
            setMaterials(materialsData.materials || [])
            setView('dashboard')
        } catch (error: any) {
            if (error.response?.status === 401) {
                localStorage.removeItem('agent_session')
                setSessionToken(null)
                setView('login')
            } else {
                setErrorMessage('Failed to load dashboard data')
                setView('error')
            }
        }
    }

    const handleLogin = async (e: React.FormEvent) => {
        e.preventDefault()
        setIsSubmitting(true)
        setErrorMessage('')

        try {
            const data = await agentApi.login(email, password)
            localStorage.setItem('agent_session', data.session_token)
            setSessionToken(data.session_token)
            setAgent(data.agent)
            setView('dashboard')
            fetchDashboardData(data.session_token)
        } catch (error: any) {
            setErrorMessage(error.response?.data?.error || 'Login failed. Please check your credentials.')
        } finally {
            setIsSubmitting(false)
        }
    }

    const handleRegister = async (e: React.FormEvent) => {
        e.preventDefault()
        setIsSubmitting(true)
        setErrorMessage('')

        try {
            const data = await agentApi.register({
                email,
                password,
                name,
                company,
                phone
            })
            setSuccessMessage(data.message || 'Registration successful! Your account is pending approval.')
            setView('login')
        } catch (error: any) {
            setErrorMessage(error.response?.data?.error || 'Registration failed. Please try again.')
        } finally {
            setIsSubmitting(false)
        }
    }

    const handleRequestMagicLink = async () => {
        if (!email) {
            setErrorMessage('Please enter your email address')
            return
        }

        setIsSubmitting(true)
        try {
            const data = await agentApi.requestMagicLink(email)
            setSuccessMessage(data.message || 'If an account exists, you will receive a login link shortly.')
        } catch (error: any) {
            setErrorMessage(error.response?.data?.error || 'Failed to send magic link.')
        } finally {
            setIsSubmitting(false)
        }
    }

    const handleLogout = () => {
        localStorage.removeItem('agent_session')
        setSessionToken(null)
        setAgent(null)
        setStats(null)
        setView('login')
    }

    const handleSubmitReferral = async (formData: any) => {
        if (!sessionToken) return

        try {
            await agentApi.submitReferral(sessionToken, formData)
            setSuccessMessage('Referral submitted successfully!')
            setShowReferralForm(false)
            // Refresh data
            fetchDashboardData(sessionToken)
        } catch (error: any) {
            setErrorMessage(error.response?.data?.error || 'Failed to submit referral')
            throw error
        }
    }

    const handleRequestPayout = async () => {
        if (!sessionToken || !stats) return

        setIsSubmitting(true)
        try {
            await agentApi.requestPayout(sessionToken, {
                amount: stats.pending_commission,
                method: 'bank_transfer'
            })
            setSuccessMessage('Payout request submitted successfully!')
            fetchDashboardData(sessionToken)
        } catch (error: any) {
            setErrorMessage(error.response?.data?.error || 'Failed to request payout')
        } finally {
            setIsSubmitting(false)
        }
    }

    const getStatusIcon = (status: string) => {
        switch (status) {
            case 'submitted':
                return <span className="status-icon submitted">⏳</span>
            case 'enrolled':
                return <span className="status-icon enrolled">✅</span>
            case 'rejected':
                return <span className="status-icon rejected">❌</span>
            case 'paid':
                return <span className="status-icon paid">💰</span>
            default:
                return <span className="status-icon">•</span>
        }
    }

    const formatCurrency = (amount: number) => {
        return new Intl.NumberFormat('en-US', {
            style: 'currency',
            currency: 'USD'
        }).format(amount)
    }

    const formatDate = (dateString: string) => {
        return new Date(dateString).toLocaleDateString('en-US', {
            month: 'short',
            day: 'numeric',
            year: 'numeric'
        })
    }

    // Login View
    if (view === 'login') {
        return (
            <div className="agent-portal">
                <div className="login-container">
                    <div className="login-card">
                        <div className="login-header">
                            <div className="login-icon">🤝</div>
                            <h1>Agent Portal</h1>
                            <p>Refer students and track your commissions</p>
                        </div>

                        <form onSubmit={handleLogin} className="login-form">
                            <div className="form-group">
                                <label htmlFor="email">Email Address</label>
                                <input
                                    type="email"
                                    id="email"
                                    value={email}
                                    onChange={(e) => setEmail(e.target.value)}
                                    placeholder="Enter your email"
                                    required
                                />
                            </div>

                            <div className="form-group">
                                <label htmlFor="password">Password</label>
                                <input
                                    type="password"
                                    id="password"
                                    value={password}
                                    onChange={(e) => setPassword(e.target.value)}
                                    placeholder="Enter your password"
                                    required
                                />
                            </div>

                            <button type="submit" className="submit-btn" disabled={isSubmitting}>
                                {isSubmitting ? (
                                    <>
                                        <span className="spinner"></span>
                                        Signing in...
                                    </>
                                ) : (
                                    'Sign In'
                                )}
                            </button>

                            <div className="divider">
                                <span>or</span>
                            </div>

                            <button 
                                type="button" 
                                className="btn-magic-link"
                                onClick={handleRequestMagicLink}
                                disabled={isSubmitting}
                            >
                                📧 Send Magic Link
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
                            <p>Don't have an account?</p>
                            <button 
                                className="register-link"
                                onClick={() => {
                                    setView('register')
                                    setErrorMessage('')
                                    setSuccessMessage('')
                                }}
                            >
                                Register as an Agent →
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        )
    }

    // Register View
    if (view === 'register') {
        return (
            <div className="agent-portal">
                <div className="login-container">
                    <div className="login-card wide">
                        <div className="login-header">
                            <div className="login-icon">📝</div>
                            <h1>Agent Registration</h1>
                            <p>Join our referral program and earn commissions</p>
                        </div>

                        <form onSubmit={handleRegister} className="login-form">
                            <div className="form-row">
                                <div className="form-group">
                                    <label htmlFor="name">Full Name *</label>
                                    <input
                                        type="text"
                                        id="name"
                                        value={name}
                                        onChange={(e) => setName(e.target.value)}
                                        placeholder="Enter your full name"
                                        required
                                    />
                                </div>

                                <div className="form-group">
                                    <label htmlFor="company">Company/Organization</label>
                                    <input
                                        type="text"
                                        id="company"
                                        value={company}
                                        onChange={(e) => setCompany(e.target.value)}
                                        placeholder="Enter your company name"
                                    />
                                </div>
                            </div>

                            <div className="form-row">
                                <div className="form-group">
                                    <label htmlFor="reg-email">Email Address *</label>
                                    <input
                                        type="email"
                                        id="reg-email"
                                        value={email}
                                        onChange={(e) => setEmail(e.target.value)}
                                        placeholder="Enter your email"
                                        required
                                    />
                                </div>

                                <div className="form-group">
                                    <label htmlFor="phone">Phone Number</label>
                                    <input
                                        type="tel"
                                        id="phone"
                                        value={phone}
                                        onChange={(e) => setPhone(e.target.value)}
                                        placeholder="Enter your phone number"
                                    />
                                </div>
                            </div>

                            <div className="form-group">
                                <label htmlFor="reg-password">Password *</label>
                                <input
                                    type="password"
                                    id="reg-password"
                                    value={password}
                                    onChange={(e) => setPassword(e.target.value)}
                                    placeholder="Create a password (min 8 characters)"
                                    minLength={8}
                                    required
                                />
                            </div>

                            <button type="submit" className="submit-btn" disabled={isSubmitting}>
                                {isSubmitting ? (
                                    <>
                                        <span className="spinner"></span>
                                        Registering...
                                    </>
                                ) : (
                                    'Create Account'
                                )}
                            </button>
                        </form>

                        {successMessage && (
                            <div className="message success">
                                <span className="message-icon">✅</span>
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
                            <p>Already have an account?</p>
                            <button 
                                className="register-link"
                                onClick={() => {
                                    setView('login')
                                    setErrorMessage('')
                                    setSuccessMessage('')
                                }}
                            >
                                Sign In →
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        )
    }

    // Loading View
    if (view === 'loading') {
        return (
            <div className="agent-portal">
                <div className="loading-container">
                    <div className="loading-spinner"></div>
                    <p>Loading your dashboard...</p>
                </div>
            </div>
        )
    }

    // Error View
    if (view === 'error') {
        return (
            <div className="agent-portal">
                <div className="error-container">
                    <div className="error-icon">⚠️</div>
                    <h2>Error</h2>
                    <p>{errorMessage}</p>
                    <button onClick={() => setView('login')} className="submit-btn">
                        Back to Login
                    </button>
                </div>
            </div>
        )
    }

    // Dashboard View
    return (
        <div className="agent-portal">
            <header className="portal-header">
                <div className="header-content">
                    <div className="header-left">
                        <span className="header-icon">🤝</span>
                        <div>
                            <h1>Agent Portal</h1>
                            <span className="portal-subtitle">Referral Partner Dashboard</span>
                        </div>
                    </div>
                    <div className="header-right">
                        <div className="user-info">
                            <span className="user-name">{agent?.name}</span>
                            <span className="referral-code">Code: {agent?.referral_code}</span>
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
                        className={`nav-tab ${activeTab === 'referrals' ? 'active' : ''}`}
                        onClick={() => setActiveTab('referrals')}
                    >
                        <span>👨‍🎓</span> Referrals
                    </button>
                    <button 
                        className={`nav-tab ${activeTab === 'commissions' ? 'active' : ''}`}
                        onClick={() => setActiveTab('commissions')}
                    >
                        <span>💰</span> Commissions
                    </button>
                    <button 
                        className={`nav-tab ${activeTab === 'materials' ? 'active' : ''}`}
                        onClick={() => setActiveTab('materials')}
                    >
                        <span>📚</span> Marketing Materials
                    </button>
                </div>
                <button 
                    className="btn-new-referral"
                    onClick={() => setShowReferralForm(true)}
                >
                    <span>+</span> New Referral
                </button>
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

                {showReferralForm && (
                    <div className="modal-overlay" onClick={() => setShowReferralForm(false)}>
                        <div className="modal-content" onClick={e => e.stopPropagation()}>
                            <div className="modal-header">
                                <h3>Submit New Referral</h3>
                                <button className="modal-close" onClick={() => setShowReferralForm(false)}>×</button>
                            </div>
                            <ReferralForm
                                onSubmit={handleSubmitReferral}
                                onCancel={() => setShowReferralForm(false)}
                                referralCode={agent?.referral_code}
                            />
                        </div>
                    </div>
                )}

                {activeTab === 'overview' && stats && (
                    <>
                        {/* Stats Cards */}
                        <div className="stats-grid">
                            <div className="stat-card primary">
                                <div className="stat-icon-large">💰</div>
                                <div className="stat-info">
                                    <span className="stat-label">Available Balance</span>
                                    <span className="stat-value-large">{formatCurrency(stats.pending_commission)}</span>
                                </div>
                            </div>
                            <div className="stat-card">
                                <div className="stat-icon-large">👨‍🎓</div>
                                <div className="stat-info">
                                    <span className="stat-label">Total Referrals</span>
                                    <span className="stat-value-large">{stats.total_referrals}</span>
                                </div>
                            </div>
                            <div className="stat-card">
                                <div className="stat-icon-large">✅</div>
                                <div className="stat-info">
                                    <span className="stat-label">Enrolled</span>
                                    <span className="stat-value-large">{stats.enrolled_count}</span>
                                </div>
                            </div>
                            <div className="stat-card">
                                <div className="stat-icon-large">📈</div>
                                <div className="stat-info">
                                    <span className="stat-label">Conversion Rate</span>
                                    <span className="stat-value-large">{stats.conversion_rate.toFixed(1)}%</span>
                                </div>
                            </div>
                        </div>

                        {/* Commission Card */}
                        <CommissionCard
                            data={{
                                totalEarned: stats.total_commission,
                                totalPaid: stats.total_commission - stats.pending_commission,
                                pendingCommission: stats.pending_commission,
                                monthlyData: [], // TODO: Add monthly data from API
                                recentPayouts: []
                            }}
                            onRequestPayout={handleRequestPayout}
                            minimumPayout={100}
                        />

                        {/* Recent Referrals */}
                        <div className="recent-referrals-card">
                            <div className="card-header">
                                <h3>Recent Referrals</h3>
                                <button 
                                    className="btn-view-all"
                                    onClick={() => setActiveTab('referrals')}
                                >
                                    View All →
                                </button>
                            </div>
                            {recentReferrals.length === 0 ? (
                                <div className="empty-state">
                                    <span className="empty-icon">📋</span>
                                    <p>No referrals yet</p>
                                    <span className="empty-hint">Submit your first referral to get started!</span>
                                </div>
                            ) : (
                                <div className="referrals-list">
                                    {recentReferrals.map((referral) => (
                                        <div key={referral.id} className="referral-row">
                                            {getStatusIcon(referral.status)}
                                            <div className="referral-info">
                                                <span className="referral-name">
                                                    {referral.student_first_name} {referral.student_last_name}
                                                </span>
                                                <span className="referral-details">
                                                    {referral.grade_applying} • {formatDate(referral.created_at)}
                                                </span>
                                            </div>
                                            <span className="referral-commission">
                                                {formatCurrency(referral.commission_amount)}
                                            </span>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>

                        {/* Quick Actions */}
                        <div className="quick-actions">
                            <h3>Quick Actions</h3>
                            <div className="actions-grid">
                                <button 
                                    className="action-card"
                                    onClick={() => setShowReferralForm(true)}
                                >
                                    <span className="action-icon">➕</span>
                                    <span className="action-label">Submit Referral</span>
                                </button>
                                <button 
                                    className="action-card"
                                    onClick={() => setActiveTab('materials')}
                                >
                                    <span className="action-icon">📚</span>
                                    <span className="action-label">Download Materials</span>
                                </button>
                                <button 
                                    className="action-card"
                                    onClick={() => {
                                        if (agent?.referral_code) {
                                            navigator.clipboard.writeText(`${window.location.origin}?ref=${agent.referral_code}`)
                                            setSuccessMessage('Referral link copied to clipboard!')
                                        }
                                    }}
                                >
                                    <span className="action-icon">🔗</span>
                                    <span className="action-label">Copy Referral Link</span>
                                </button>
                            </div>
                        </div>
                    </>
                )}

                {activeTab === 'referrals' && (
                    <div className="referrals-section">
                        <div className="section-header">
                            <h2>All Referrals</h2>
                            <button 
                                className="btn-primary"
                                onClick={() => setShowReferralForm(true)}
                            >
                                <span>+</span> New Referral
                            </button>
                        </div>
                        {referrals.length === 0 ? (
                            <div className="empty-state large">
                                <span className="empty-icon">📋</span>
                                <h3>No referrals yet</h3>
                                <p>Start referring students to earn commissions!</p>
                                <button 
                                    className="btn-primary"
                                    onClick={() => setShowReferralForm(true)}
                                >
                                    Submit Your First Referral
                                </button>
                            </div>
                        ) : (
                            <div className="referrals-table-container">
                                <table className="referrals-table">
                                    <thead>
                                        <tr>
                                            <th>Student</th>
                                            <th>Grade</th>
                                            <th>Parent</th>
                                            <th>Date</th>
                                            <th>Status</th>
                                            <th>Commission</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {referrals.map((referral) => (
                                            <tr key={referral.id}>
                                                <td>
                                                    <strong>{referral.student_first_name} {referral.student_last_name}</strong>
                                                </td>
                                                <td>{referral.grade_applying}</td>
                                                <td>{referral.parent_name || '-'}</td>
                                                <td>{formatDate(referral.created_at)}</td>
                                                <td>
                                                    <span className={`status-badge ${referral.status}`}>
                                                        {referral.status}
                                                    </span>
                                                </td>
                                                <td>{formatCurrency(referral.commission_amount)}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </div>
                )}

                {activeTab === 'commissions' && (
                    <div className="commissions-section">
                        <CommissionCard
                            data={{
                                totalEarned: stats?.total_commission || 0,
                                totalPaid: (stats?.total_commission || 0) - (stats?.pending_commission || 0),
                                pendingCommission: stats?.pending_commission || 0,
                                monthlyData: [],
                                recentPayouts: []
                            }}
                            onRequestPayout={handleRequestPayout}
                            minimumPayout={100}
                        />
                    </div>
                )}

                {activeTab === 'materials' && (
                    <div className="materials-section">
                        <div className="section-header">
                            <h2>Marketing Materials</h2>
                            <p>Download brochures, flyers, and other marketing resources</p>
                        </div>
                        {materials.length === 0 ? (
                            <div className="empty-state large">
                                <span className="empty-icon">📚</span>
                                <h3>No materials available</h3>
                                <p>Marketing materials will be available here soon.</p>
                            </div>
                        ) : (
                            <div className="materials-grid">
                                {materials.map((material) => (
                                    <div key={material.id} className="material-card">
                                        <div className="material-icon">
                                            {material.file_type === 'pdf' ? '📄' : 
                                             material.file_type === 'image' ? '🖼️' : '📎'}
                                        </div>
                                        <div className="material-info">
                                            <h4>{material.title}</h4>
                                            <p>{material.description}</p>
                                            <span className="material-meta">
                                                {(material.file_size / 1024 / 1024).toFixed(2)} MB • {material.download_count} downloads
                                            </span>
                                        </div>
                                        <a 
                                            href={material.file_url}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="btn-download"
                                        >
                                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                                <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4"></path>
                                                <polyline points="7 10 12 15 17 10"></polyline>
                                                <line x1="12" y1="15" x2="12" y2="3"></line>
                                            </svg>
                                            Download
                                        </a>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                )}
            </main>

            <footer className="portal-footer">
                <p>© 2026 School Information System. All rights reserved.</p>
                <div className="footer-links">
                    <a href="mailto:agent-support@school.edu">Agent Support</a>
                    <span>•</span>
                    <a href="/privacy">Privacy Policy</a>
                    <span>•</span>
                    <a href="/terms">Terms of Service</a>
                </div>
            </footer>
        </div>
    )
}
