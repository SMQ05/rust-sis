import { useState } from 'react'
import { useAtRiskLeads } from '../../hooks/usePredictiveAnalytics'
import api from '../../utils/api'

interface AtRiskLead {
    lead_id: string
    name: string
    email: string
    phone: string
    status: string
    days_since_last_contact: number
    risk_score: number
    risk_factors: string[]
    last_activity_at: string
}

interface AtRiskLeadsProps {
    onActionTaken?: () => void
}

type SortField = 'risk_score' | 'days_since_last_contact' | 'name'
type SortOrder = 'asc' | 'desc'

const RISK_COLORS: Record<string, string> = {
    high: '#ef4444',
    medium: '#f59e0b',
    low: '#22c55e',
}

const STATUS_LABELS: Record<string, string> = {
    new: 'New',
    contacted: 'Contacted',
    qualified: 'Qualified',
    applied: 'Applied',
}

export default function AtRiskLeads({ onActionTaken }: AtRiskLeadsProps) {
    const { data: leads, isLoading, error, refetch } = useAtRiskLeads()
    const [sortField, setSortField] = useState<SortField>('risk_score')
    const [sortOrder, setSortOrder] = useState<SortOrder>('desc')
    const [actionLoading, setActionLoading] = useState<string | null>(null)

    const handleSort = (field: SortField) => {
        if (sortField === field) {
            setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc')
        } else {
            setSortField(field)
            setSortOrder('desc')
        }
    }

    const getRiskLevel = (score: number): string => {
        if (score >= 0.7) return 'high'
        if (score >= 0.4) return 'medium'
        return 'low'
    }

    const getRiskLabel = (score: number): string => {
        if (score >= 0.7) return 'High Risk'
        if (score >= 0.4) return 'Medium Risk'
        return 'Low Risk'
    }

    const handleSendEmail = async (leadId: string) => {
        setActionLoading(leadId)
        try {
            await api.post(`/leads/${leadId}/send-email`, {
                template: 'follow_up',
            })
            onActionTaken?.()
            refetch()
        } catch (err) {
            console.error('Failed to send email:', err)
        } finally {
            setActionLoading(null)
        }
    }

    const handleScheduleCall = async (leadId: string) => {
        setActionLoading(leadId)
        try {
            // Navigate to schedule page or open modal
            window.location.href = `/leads/${leadId}?action=schedule`
        } finally {
            setActionLoading(null)
        }
    }

    const sortedLeads = leads
        ? [...leads].sort((a: AtRiskLead, b: AtRiskLead) => {
              let comparison = 0
              switch (sortField) {
                  case 'risk_score':
                      comparison = a.risk_score - b.risk_score
                      break
                  case 'days_since_last_contact':
                      comparison = a.days_since_last_contact - b.days_since_last_contact
                      break
                  case 'name':
                      comparison = a.name.localeCompare(b.name)
                      break
              }
              return sortOrder === 'asc' ? comparison : -comparison
          })
        : []

    if (isLoading) {
        return (
            <div className="at-risk-leads loading">
                <div className="spinner"></div>
                <p>Analyzing at-risk leads...</p>
            </div>
        )
    }

    if (error) {
        return (
            <div className="at-risk-leads error">
                <p>Failed to load at-risk leads</p>
            </div>
        )
    }

    if (!leads || leads.length === 0) {
        return (
            <div className="at-risk-leads empty">
                <div className="empty-state">
                    <span className="empty-icon">🎉</span>
                    <h4>No At-Risk Leads</h4>
                    <p>All your leads are being actively managed!</p>
                </div>
            </div>
        )
    }

    return (
        <div className="at-risk-leads">
            <div className="at-risk-header">
                <h3>⚠️ At-Risk Leads</h3>
                <span className="risk-count">{leads.length} need attention</span>
            </div>

            <div className="at-risk-table">
                <div className="table-header">
                    <button
                        className={`sort-btn ${sortField === 'name' ? 'active' : ''}`}
                        onClick={() => handleSort('name')}
                    >
                        Lead {sortField === 'name' && (sortOrder === 'asc' ? '↑' : '↓')}
                    </button>
                    <button
                        className={`sort-btn ${sortField === 'risk_score' ? 'active' : ''}`}
                        onClick={() => handleSort('risk_score')}
                    >
                        Risk Score {sortField === 'risk_score' && (sortOrder === 'asc' ? '↑' : '↓')}
                    </button>
                    <button
                        className={`sort-btn ${sortField === 'days_since_last_contact' ? 'active' : ''}`}
                        onClick={() => handleSort('days_since_last_contact')}
                    >
                        Days Inactive {sortField === 'days_since_last_contact' && (sortOrder === 'asc' ? '↑' : '↓')}
                    </button>
                    <span>Status</span>
                    <span>Actions</span>
                </div>

                <div className="table-body">
                    {sortedLeads.map((lead: AtRiskLead) => {
                        const riskLevel = getRiskLevel(lead.risk_score)
                        return (
                            <div key={lead.lead_id} className="table-row">
                                <div className="lead-info">
                                    <span className="lead-name">{lead.name}</span>
                                    <span className="lead-contact">
                                        {lead.email || lead.phone || 'No contact info'}
                                    </span>
                                    {lead.risk_factors.length > 0 && (
                                        <div className="risk-factors">
                                            {lead.risk_factors.map((factor) => (
                                                <span key={factor} className="risk-factor-tag">
                                                    {factor.replace(/_/g, ' ')}
                                                </span>
                                            ))}
                                        </div>
                                    )}
                                </div>

                                <div className="risk-score">
                                    <div
                                        className="risk-bar"
                                        style={{
                                            backgroundColor: RISK_COLORS[riskLevel],
                                            width: `${lead.risk_score * 100}%`,
                                        }}
                                    />
                                    <span
                                        className="risk-label"
                                        style={{ color: RISK_COLORS[riskLevel] }}
                                    >
                                        {getRiskLabel(lead.risk_score)}
                                    </span>
                                </div>

                                <div className="days-inactive">
                                    <span
                                        className={`days-badge ${
                                            lead.days_since_last_contact > 14
                                                ? 'critical'
                                                : lead.days_since_last_contact > 7
                                                ? 'warning'
                                                : 'normal'
                                        }`}
                                    >
                                        {lead.days_since_last_contact === 999
                                            ? 'Never'
                                            : `${lead.days_since_last_contact} days`}
                                    </span>
                                </div>

                                <div className="status">
                                    <span className={`status-badge ${lead.status}`}>
                                        {STATUS_LABELS[lead.status] || lead.status}
                                    </span>
                                </div>

                                <div className="actions">
                                    <button
                                        className="action-btn email"
                                        onClick={() => handleSendEmail(lead.lead_id)}
                                        disabled={actionLoading === lead.lead_id}
                                        title="Send follow-up email"
                                    >
                                        {actionLoading === lead.lead_id ? '...' : '✉️'}
                                    </button>
                                    <button
                                        className="action-btn call"
                                        onClick={() => handleScheduleCall(lead.lead_id)}
                                        disabled={actionLoading === lead.lead_id}
                                        title="Schedule call"
                                    >
                                        📞
                                    </button>
                                </div>
                            </div>
                        )
                    })}
                </div>
            </div>

            <style>{`
                .at-risk-leads {
                    background: white;
                    border-radius: 12px;
                    padding: 20px;
                    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
                }

                .at-risk-header {
                    display: flex;
                    justify-content: space-between;
                    align-items: center;
                    margin-bottom: 16px;
                }

                .at-risk-header h3 {
                    margin: 0;
                    font-size: 1.1rem;
                    color: #1f2937;
                }

                .risk-count {
                    background: #fef3c7;
                    color: #92400e;
                    padding: 4px 12px;
                    border-radius: 20px;
                    font-size: 0.875rem;
                    font-weight: 500;
                }

                .at-risk-table {
                    overflow-x: auto;
                }

                .table-header {
                    display: grid;
                    grid-template-columns: 2fr 1.2fr 1fr 100px 100px;
                    gap: 12px;
                    padding: 12px;
                    background: #f9fafb;
                    border-radius: 8px;
                    font-size: 0.75rem;
                    font-weight: 600;
                    color: #6b7280;
                    text-transform: uppercase;
                    letter-spacing: 0.05em;
                    align-items: center;
                }

                .sort-btn {
                    background: none;
                    border: none;
                    cursor: pointer;
                    text-align: left;
                    font-size: inherit;
                    font-weight: inherit;
                    color: inherit;
                    padding: 0;
                    display: flex;
                    align-items: center;
                    gap: 4px;
                }

                .sort-btn:hover,
                .sort-btn.active {
                    color: #3b82f6;
                }

                .table-body {
                    display: flex;
                    flex-direction: column;
                    gap: 8px;
                    margin-top: 8px;
                }

                .table-row {
                    display: grid;
                    grid-template-columns: 2fr 1.2fr 1fr 100px 100px;
                    gap: 12px;
                    padding: 16px 12px;
                    border: 1px solid #e5e7eb;
                    border-radius: 8px;
                    align-items: center;
                    transition: all 0.2s;
                }

                .table-row:hover {
                    border-color: #3b82f6;
                    box-shadow: 0 2px 4px rgba(59, 130, 246, 0.1);
                }

                .lead-info {
                    display: flex;
                    flex-direction: column;
                    gap: 4px;
                }

                .lead-name {
                    font-weight: 500;
                    color: #1f2937;
                }

                .lead-contact {
                    font-size: 0.75rem;
                    color: #6b7280;
                }

                .risk-factors {
                    display: flex;
                    flex-wrap: wrap;
                    gap: 4px;
                    margin-top: 4px;
                }

                .risk-factor-tag {
                    font-size: 0.625rem;
                    padding: 2px 6px;
                    background: #fee2e2;
                    color: #991b1b;
                    border-radius: 4px;
                    text-transform: capitalize;
                }

                .risk-score {
                    display: flex;
                    flex-direction: column;
                    gap: 4px;
                }

                .risk-bar {
                    height: 6px;
                    border-radius: 3px;
                    transition: width 0.3s ease;
                }

                .risk-label {
                    font-size: 0.75rem;
                    font-weight: 500;
                }

                .days-badge {
                    display: inline-block;
                    padding: 4px 8px;
                    border-radius: 4px;
                    font-size: 0.75rem;
                    font-weight: 500;
                }

                .days-badge.critical {
                    background: #fee2e2;
                    color: #991b1b;
                }

                .days-badge.warning {
                    background: #fef3c7;
                    color: #92400e;
                }

                .days-badge.normal {
                    background: #d1fae5;
                    color: #065f46;
                }

                .status-badge {
                    display: inline-block;
                    padding: 4px 10px;
                    border-radius: 20px;
                    font-size: 0.75rem;
                    font-weight: 500;
                    text-transform: capitalize;
                }

                .status-badge.new {
                    background: #e0e7ff;
                    color: #3730a3;
                }

                .status-badge.contacted {
                    background: #fef3c7;
                    color: #92400e;
                }

                .status-badge.qualified {
                    background: #d1fae5;
                    color: #065f46;
                }

                .status-badge.applied {
                    background: #dbeafe;
                    color: #1e40af;
                }

                .actions {
                    display: flex;
                    gap: 8px;
                }

                .action-btn {
                    width: 32px;
                    height: 32px;
                    border: 1px solid #e5e7eb;
                    background: white;
                    border-radius: 6px;
                    cursor: pointer;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    transition: all 0.2s;
                }

                .action-btn:hover {
                    background: #f3f4f6;
                    border-color: #d1d5db;
                }

                .action-btn:disabled {
                    opacity: 0.5;
                    cursor: not-allowed;
                }

                .loading {
                    text-align: center;
                    padding: 40px;
                }

                .spinner {
                    width: 32px;
                    height: 32px;
                    border: 3px solid #e5e7eb;
                    border-top-color: #3b82f6;
                    border-radius: 50%;
                    animation: spin 1s linear infinite;
                    margin: 0 auto 12px;
                }

                @keyframes spin {
                    to {
                        transform: rotate(360deg);
                    }
                }

                .error {
                    text-align: center;
                    padding: 40px;
                    color: #ef4444;
                }

                .empty {
                    text-align: center;
                    padding: 40px;
                }

                .empty-state {
                    display: flex;
                    flex-direction: column;
                    align-items: center;
                    gap: 8px;
                }

                .empty-icon {
                    font-size: 2rem;
                }

                .empty-state h4 {
                    margin: 0;
                    color: #1f2937;
                }

                .empty-state p {
                    margin: 0;
                    color: #6b7280;
                    font-size: 0.875rem;
                }

                @media (max-width: 768px) {
                    .table-header,
                    .table-row {
                        grid-template-columns: 1fr;
                        gap: 8px;
                    }

                    .table-header > span:not(.sort-btn) {
                        display: none;
                    }
                }
            `}</style>
        </div>
    )
}
