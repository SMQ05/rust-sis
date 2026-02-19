import { useQuery } from '@tanstack/react-query'
import { useAuthStore } from '../store/auth'
import { subscriptionApi, schoolsApi, approvalsApi } from '../utils/api'
import './Dashboard.css'

export default function Dashboard() {
    const { user, canAccess } = useAuthStore()

    const { data: subscription } = useQuery({
        queryKey: ['subscription'],
        queryFn: subscriptionApi.get,
    })

    const { data: schools } = useQuery({
        queryKey: ['schools'],
        queryFn: schoolsApi.getAll,
    })

    const { data: approvals } = useQuery({
        queryKey: ['approvals'],
        queryFn: approvalsApi.getAll,
        enabled: canAccess('approvals', 'read'),
    })

    const roleGreeting = {
        business_owner: 'Business Overview',
        campus_head: 'Campus Overview',
        institute_owner: 'School Overview',
        admin: 'Administration',
        teacher: 'Teaching Dashboard',
        parent: 'Parent Portal',
        student: 'Student Portal',
    }

    const pendingApprovals = approvals?.filter((a: any) => a.status === 'pending')?.length || 0

    return (
        <div className="dashboard animate-fade-in">
            <header className="dashboard-header">
                <div>
                    <h1>Welcome, {user?.first_name}! 👋</h1>
                    <p className="subtitle">{roleGreeting[user?.role as keyof typeof roleGreeting] || 'Dashboard'}</p>
                </div>
                <div className="subscription-badge">
                    <span className="tier">{subscription?.subscription_plan?.tier || 'free'}</span>
                </div>
            </header>

            <div className="stats-grid">
                <div className="stat-card">
                    <div className="stat-icon">🏫</div>
                    <div className="stat-content">
                        <span className="stat-value">{schools?.length || 0}</span>
                        <span className="stat-label">Schools</span>
                    </div>
                </div>

                {canAccess('approvals', 'read') && (
                    <div className={`stat-card ${pendingApprovals > 0 ? 'warning' : ''}`}>
                        <div className="stat-icon">📋</div>
                        <div className="stat-content">
                            <span className="stat-value">{pendingApprovals}</span>
                            <span className="stat-label">Pending Approvals</span>
                        </div>
                    </div>
                )}

                <div className="stat-card">
                    <div className="stat-icon">📊</div>
                    <div className="stat-content">
                        <span className="stat-value">{subscription?.quota_used || 0}</span>
                        <span className="stat-label">Notifications Sent</span>
                    </div>
                </div>

                <div className="stat-card">
                    <div className="stat-icon">💬</div>
                    <div className="stat-content">
                        <span className="stat-value">{subscription?.quota_monthly || 0}</span>
                        <span className="stat-label">Monthly Quota</span>
                    </div>
                </div>
            </div>

            <div className="dashboard-grid">
                <div className="card quick-actions">
                    <div className="card-header">
                        <h3 className="card-title">Quick Actions</h3>
                    </div>
                    <div className="action-buttons">
                        {canAccess('schools', 'create') && (
                            <button className="action-btn">
                                <span>🏫</span> Add School
                            </button>
                        )}
                        {canAccess('users', 'create') && (
                            <button className="action-btn">
                                <span>👤</span> Add User
                            </button>
                        )}
                        {user?.role === 'teacher' && (
                            <>
                                <button className="action-btn primary">
                                    <span>📝</span> Take Attendance
                                </button>
                                <button className="action-btn">
                                    <span>📚</span> Add Assignment
                                </button>
                            </>
                        )}
                        {user?.role === 'parent' && (
                            <button className="action-btn primary">
                                <span>💳</span> Pay Now
                            </button>
                        )}
                        <button className="action-btn">
                            <span>📢</span> Send Announcement
                        </button>
                    </div>
                </div>

                <div className="card features-card">
                    <div className="card-header">
                        <h3 className="card-title">Subscription Features</h3>
                        <span className="badge badge-info">{subscription?.subscription_plan?.tier}</span>
                    </div>
                    <ul className="feature-list">
                        {subscription?.subscription_plan?.features &&
                            Object.entries(subscription.subscription_plan.features).map(([key, value]) => (
                                <li key={key} className={value ? 'enabled' : 'disabled'}>
                                    <span className="feature-icon">{value ? '✅' : '❌'}</span>
                                    <span className="feature-name">{key.replace(/_/g, ' ')}</span>
                                </li>
                            ))}
                    </ul>
                </div>
            </div>

            {user?.role === 'teacher' && (
                <div className="card teacher-widgets">
                    <div className="card-header">
                        <h3 className="card-title">Today's Classes</h3>
                    </div>
                    <p className="text-muted">No classes scheduled for today.</p>
                </div>
            )}

            {user?.role === 'student' && (
                <div className="card student-widgets">
                    <div className="card-header">
                        <h3 className="card-title">Upcoming Assignments</h3>
                    </div>
                    <p className="text-muted">No assignments due this week.</p>
                </div>
            )}

            {user?.role === 'parent' && (
                <div className="card parent-widgets">
                    <div className="card-header">
                        <h3 className="card-title">Child's Progress</h3>
                    </div>
                    <p className="text-muted">Select a child to view progress.</p>
                </div>
            )}
        </div>
    )
}
