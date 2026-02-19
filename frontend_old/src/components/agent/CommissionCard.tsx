import { useMemo } from 'react'
import './CommissionCard.css'

export interface CommissionData {
    totalEarned: number
    totalPaid: number
    pendingCommission: number
    monthlyData: MonthlyCommission[]
    recentPayouts: Payout[]
}

export interface MonthlyCommission {
    month: string
    earned: number
    paid: number
}

export interface Payout {
    id: string
    amount: number
    status: 'pending' | 'processing' | 'completed' | 'failed'
    requestedAt: string
    processedAt?: string
}

interface CommissionCardProps {
    data: CommissionData
    currency?: string
    onRequestPayout?: () => void
    minimumPayout?: number
}

export default function CommissionCard({
    data,
    currency = 'USD',
    onRequestPayout,
    minimumPayout = 100
}: CommissionCardProps) {
    const formatCurrency = (amount: number) => {
        return new Intl.NumberFormat('en-US', {
            style: 'currency',
            currency: currency,
            minimumFractionDigits: 2
        }).format(amount)
    }

    const formatDate = (dateString: string) => {
        return new Date(dateString).toLocaleDateString('en-US', {
            month: 'short',
            day: 'numeric',
            year: 'numeric'
        })
    }

    // Calculate max value for chart scaling
    const maxMonthlyValue = useMemo(() => {
        const max = Math.max(...data.monthlyData.map(d => Math.max(d.earned, d.paid)))
        return max > 0 ? max : 1
    }, [data.monthlyData])

    const getStatusIcon = (status: string) => {
        switch (status) {
            case 'completed':
                return <span className="status-icon completed">✓</span>
            case 'pending':
                return <span className="status-icon pending">⏳</span>
            case 'processing':
                return <span className="status-icon processing">⟳</span>
            case 'failed':
                return <span className="status-icon failed">✗</span>
            default:
                return null
        }
    }

    const getStatusLabel = (status: string) => {
        switch (status) {
            case 'completed':
                return 'Completed'
            case 'pending':
                return 'Pending'
            case 'processing':
                return 'Processing'
            case 'failed':
                return 'Failed'
            default:
                return status
        }
    }

    const canRequestPayout = data.pendingCommission >= minimumPayout

    return (
        <div className="commission-card">
            <div className="commission-header">
                <h3>Commission Overview</h3>
                {onRequestPayout && (
                    <button
                        className={`btn-request-payout ${!canRequestPayout ? 'disabled' : ''}`}
                        onClick={onRequestPayout}
                        disabled={!canRequestPayout}
                        title={!canRequestPayout ? `Minimum payout is ${formatCurrency(minimumPayout)}` : ''}
                    >
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                            <rect x="1" y="4" width="22" height="16" rx="2" ry="2"></rect>
                            <line x1="1" y1="10" x2="23" y2="10"></line>
                        </svg>
                        Request Payout
                    </button>
                )}
            </div>

            <div className="commission-stats">
                <div className="stat-card primary">
                    <div className="stat-icon">💰</div>
                    <div className="stat-content">
                        <span className="stat-label">Available Balance</span>
                        <span className="stat-value">{formatCurrency(data.pendingCommission)}</span>
                    </div>
                </div>

                <div className="stat-card">
                    <div className="stat-icon">📈</div>
                    <div className="stat-content">
                        <span className="stat-label">Total Earned</span>
                        <span className="stat-value">{formatCurrency(data.totalEarned)}</span>
                    </div>
                </div>

                <div className="stat-card">
                    <div className="stat-icon">💵</div>
                    <div className="stat-content">
                        <span className="stat-label">Total Paid</span>
                        <span className="stat-value">{formatCurrency(data.totalPaid)}</span>
                    </div>
                </div>
            </div>

            {data.monthlyData.length > 0 && (
                <div className="commission-chart">
                    <h4>Commission History</h4>
                    <div className="chart-container">
                        <div className="chart-bars">
                            {data.monthlyData.map((month, index) => (
                                <div key={month.month} className="chart-bar-group">
                                    <div className="chart-bars-stack">
                                        <div
                                            className="chart-bar earned"
                                            style={{ height: `${(month.earned / maxMonthlyValue) * 100}%` }}
                                            title={`Earned: ${formatCurrency(month.earned)}`}
                                        />
                                        <div
                                            className="chart-bar paid"
                                            style={{ height: `${(month.paid / maxMonthlyValue) * 100}%` }}
                                            title={`Paid: ${formatCurrency(month.paid)}`}
                                        />
                                    </div>
                                    <span className="chart-label">
                                        {new Date(month.month).toLocaleDateString('en-US', { month: 'short' })}
                                    </span>
                                    
                                    {/* Tooltip */}
                                    <div className="chart-tooltip">
                                        <div className="tooltip-row">
                                            <span className="tooltip-dot earned"></span>
                                            <span>Earned: {formatCurrency(month.earned)}</span>
                                        </div>
                                        <div className="tooltip-row">
                                            <span className="tooltip-dot paid"></span>
                                            <span>Paid: {formatCurrency(month.paid)}</span>
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                        <div className="chart-legend">
                            <div className="legend-item">
                                <span className="legend-dot earned"></span>
                                <span>Earned</span>
                            </div>
                            <div className="legend-item">
                                <span className="legend-dot paid"></span>
                                <span>Paid</span>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {data.recentPayouts.length > 0 && (
                <div className="recent-payouts">
                    <h4>Recent Payouts</h4>
                    <div className="payouts-list">
                        {data.recentPayouts.slice(0, 5).map(payout => (
                            <div key={payout.id} className="payout-item">
                                {getStatusIcon(payout.status)}
                                <div className="payout-info">
                                    <span className="payout-amount">{formatCurrency(payout.amount)}</span>
                                    <span className="payout-date">
                                        {payout.status === 'completed' && payout.processedAt
                                            ? `Processed on ${formatDate(payout.processedAt)}`
                                            : `Requested on ${formatDate(payout.requestedAt)}`
                                        }
                                    </span>
                                </div>
                                <span className={`payout-status ${payout.status}`}>
                                    {getStatusLabel(payout.status)}
                                </span>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {!canRequestPayout && (
                <div className="minimum-payout-notice">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <circle cx="12" cy="12" r="10"></circle>
                        <line x1="12" y1="8" x2="12" y2="12"></line>
                        <line x1="12" y1="16" x2="12.01" y2="16"></line>
                    </svg>
                    <span>
                        Minimum payout amount is {formatCurrency(minimumPayout)}. 
                        You need {formatCurrency(minimumPayout - data.pendingCommission)} more to request a payout.
                    </span>
                </div>
            )}
        </div>
    )
}
