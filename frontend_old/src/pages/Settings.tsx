import { useQuery } from '@tanstack/react-query'
import { subscriptionApi, notificationApi } from '../utils/api'
import { useAuthStore } from '../store/auth'

export default function Settings() {
    const { user, canAccess } = useAuthStore()

    const { data: subscription } = useQuery({
        queryKey: ['subscription'],
        queryFn: subscriptionApi.get,
    })

    const { data: notificationConfigs } = useQuery({
        queryKey: ['notification-configs'],
        queryFn: notificationApi.getConfigs,
        enabled: canAccess('notification_config', 'read'),
    })

    return (
        <div className="animate-fade-in">
            <header className="mb-lg">
                <h1>Settings</h1>
                <p className="text-muted">Manage your account and preferences</p>
            </header>

            <div className="card mb-lg">
                <div className="card-header">
                    <h3 className="card-title">Account Information</h3>
                </div>
                <div className="form-group">
                    <label className="form-label">Name</label>
                    <p>{user?.first_name} {user?.last_name}</p>
                </div>
                <div className="form-group">
                    <label className="form-label">Email</label>
                    <p>{user?.email}</p>
                </div>
                <div className="form-group">
                    <label className="form-label">Role</label>
                    <span className="badge badge-info" style={{ textTransform: 'capitalize' }}>
                        {user?.role?.replace('_', ' ')}
                    </span>
                </div>
            </div>

            <div className="card mb-lg">
                <div className="card-header">
                    <h3 className="card-title">Subscription</h3>
                    <span className="badge badge-info" style={{ textTransform: 'capitalize' }}>
                        {subscription?.subscription_plan?.tier || 'Free'}
                    </span>
                </div>
                <div className="form-group">
                    <label className="form-label">Plan</label>
                    <p>{subscription?.subscription_plan?.name || 'Free Trial'}</p>
                </div>
                <div className="form-group">
                    <label className="form-label">Notification Quota</label>
                    <p>
                        {subscription?.quota_used || 0} / {subscription?.quota_monthly || 0} used this month
                    </p>
                    <div style={{
                        background: 'var(--color-bg-tertiary)',
                        borderRadius: 'var(--radius-full)',
                        height: '8px',
                        marginTop: 'var(--spacing-sm)',
                        overflow: 'hidden'
                    }}>
                        <div style={{
                            background: 'var(--color-accent-gradient)',
                            width: `${Math.min(100, ((subscription?.quota_used || 0) / (subscription?.quota_monthly || 1)) * 100)}%`,
                            height: '100%',
                            borderRadius: 'var(--radius-full)'
                        }} />
                    </div>
                </div>
            </div>

            {canAccess('notification_config', 'read') && (
                <div className="card">
                    <div className="card-header">
                        <h3 className="card-title">Notification Channels</h3>
                    </div>
                    {!notificationConfigs?.length ? (
                        <p className="text-muted">No notification channels configured.</p>
                    ) : (
                        <table className="table">
                            <thead>
                                <tr>
                                    <th>Channel</th>
                                    <th>Provider</th>
                                    <th>Priority</th>
                                    <th>Status</th>
                                    <th>Quota</th>
                                </tr>
                            </thead>
                            <tbody>
                                {notificationConfigs.map((config: any) => (
                                    <tr key={config.id}>
                                        <td style={{ textTransform: 'capitalize' }}>{config.channel}</td>
                                        <td>{config.provider || '-'}</td>
                                        <td>{config.priority}</td>
                                        <td>
                                            <span className={`badge ${config.is_enabled ? 'badge-success' : 'badge-error'}`}>
                                                {config.is_enabled ? 'Enabled' : 'Disabled'}
                                            </span>
                                        </td>
                                        <td>{config.quota_used} / {config.monthly_quota}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    )}
                    {canAccess('notification_config', 'update') && (
                        <div style={{ marginTop: 'var(--spacing-md)' }}>
                            <button className="btn btn-secondary">Configure Channels</button>
                        </div>
                    )}
                </div>
            )}
        </div>
    )
}
