import { useQuery } from '@tanstack/react-query'
import api from '../utils/api'
import ForecastChart from '../components/analytics/ForecastChart'
import AtRiskLeads from '../components/analytics/AtRiskLeads'
import RevenueForecast from '../components/analytics/RevenueForecast'
import { usePredictiveOverview } from '../hooks/usePredictiveAnalytics'
import './AdmissionsDashboard.css'

interface FunnelStage {
    stage: string
    count: number
    conversion_rate: number
}

interface FunnelAnalytics {
    stages: FunnelStage[]
    total_leads: number
    total_enrolled: number
    overall_conversion_rate: number
    by_source: Record<string, number>
    by_grade: Record<string, number>
}

interface TimelinePoint {
    date: string
    count: number
}

const analyticsApi = {
    getFunnel: async (): Promise<FunnelAnalytics> => {
        const { data } = await api.get('/analytics/funnel')
        return data
    },
    getTimeline: async (period = '30'): Promise<TimelinePoint[]> => {
        const { data } = await api.get(`/analytics/leads/timeline?period=${period}`)
        return data
    },
    getApplicationsBreakdown: async (): Promise<Record<string, number>> => {
        const { data } = await api.get('/analytics/applications/breakdown')
        return data
    },
}

const STAGE_LABELS: Record<string, string> = {
    new: 'New Leads',
    contacted: 'Contacted',
    qualified: 'Qualified',
    applied: 'Applied',
    enrolled: 'Enrolled',
    rejected: 'Rejected',
}

const STAGE_COLORS: Record<string, string> = {
    new: '#6366f1',
    contacted: '#f59e0b',
    qualified: '#10b981',
    applied: '#3b82f6',
    enrolled: '#22c55e',
    rejected: '#ef4444',
}

const TREND_COLORS: Record<string, string> = {
    up: '#22c55e',
    down: '#ef4444',
    stable: '#6b7280',
}

const TREND_ICONS: Record<string, string> = {
    up: '↗️',
    down: '↘️',
    stable: '➡️',
}

export default function AdmissionsDashboard() {
    const { data: funnel, isLoading } = useQuery({
        queryKey: ['analytics', 'funnel'],
        queryFn: analyticsApi.getFunnel,
    })

    const { data: timeline } = useQuery({
        queryKey: ['analytics', 'timeline'],
        queryFn: () => analyticsApi.getTimeline('30'),
    })

    const { data: predictiveOverview } = usePredictiveOverview()

    if (isLoading) {
        return <div className="loading">Loading analytics...</div>
    }

    const maxCount = funnel
        ? Math.max(
              ...funnel.stages
                  .filter((s: FunnelStage) => s.stage !== 'rejected')
                  .map((s: FunnelStage) => s.count)
          )
        : 1

    return (
        <div className="analytics-page">
            <header className="analytics-header">
                <div>
                    <h1>📊 Admissions Analytics</h1>
                    <p className="text-muted">
                        Track your enrollment funnel and predictive insights
                    </p>
                </div>
            </header>

            {/* Key Metrics */}
            <div className="metrics-grid">
                <div className="metric-card">
                    <span className="metric-value">{funnel?.total_leads || 0}</span>
                    <span className="metric-label">Total Leads</span>
                </div>
                <div className="metric-card accent">
                    <span className="metric-value">{funnel?.total_enrolled || 0}</span>
                    <span className="metric-label">Enrolled</span>
                </div>
                <div className="metric-card">
                    <span className="metric-value">
                        {funnel?.overall_conversion_rate?.toFixed(1) || 0}%
                    </span>
                    <span className="metric-label">Conversion Rate</span>
                </div>
                <div className="metric-card">
                    <span className="metric-value">
                        {Object.keys(funnel?.by_source || {}).length}
                    </span>
                    <span className="metric-label">Active Sources</span>
                </div>
            </div>

            {/* Predictive Analytics Section */}
            {predictiveOverview && (
                <div className="predictive-section">
                    <h2>🔮 Predictive Insights</h2>
                    <div className="predictive-grid">
                        {/* Forecast Widget */}
                        <div className="predictive-card forecast-widget">
                            <div className="predictive-header">
                                <h3>30-Day Forecast</h3>
                                <span
                                    className="trend-badge"
                                    style={{
                                        color: TREND_COLORS[predictiveOverview.forecast.trend_direction],
                                    }}
                                >
                                    {TREND_ICONS[predictiveOverview.forecast.trend_direction]}
                                    {predictiveOverview.forecast.trend_direction}
                                </span>
                            </div>
                            <div className="predictive-content">
                                <div className="forecast-stat">
                                    <span className="stat-label">Predicted Leads</span>
                                    <span className="stat-value">
                                        {predictiveOverview.forecast.predicted_leads}
                                    </span>
                                    <span className="confidence">
                                        ±
                                        {(
                                            (predictiveOverview.forecast.confidence_interval.upper -
                                                predictiveOverview.forecast.confidence_interval.lower) /
                                            2
                                        ).toFixed(0)}
                                    </span>
                                </div>
                                <div className="forecast-stat">
                                    <span className="stat-label">Predicted Enrollments</span>
                                    <span className="stat-value">
                                        {predictiveOverview.forecast.predicted_enrollments}
                                    </span>
                                </div>
                                <div className="forecast-stat">
                                    <span className="stat-label">Conversion Forecast</span>
                                    <span className="stat-value">
                                        {predictiveOverview.forecast.conversion_forecast.toFixed(1)}%
                                    </span>
                                </div>
                            </div>
                        </div>

                        {/* At-Risk Card */}
                        <div className="predictive-card at-risk-widget">
                            <div className="predictive-header">
                                <h3>⚠️ At Risk</h3>
                                {predictiveOverview.at_risk_count > 0 && (
                                    <span className="risk-badge">
                                        {predictiveOverview.at_risk_count} leads
                                    </span>
                                )}
                            </div>
                            <div className="predictive-content">
                                {predictiveOverview.at_risk_count > 0 ? (
                                    <div className="risk-summary">
                                        <p>
                                            <strong>{predictiveOverview.at_risk_count}</strong>{' '}
                                            leads need attention
                                        </p>
                                        <ul className="risk-reasons">
                                            {predictiveOverview.at_risk_leads
                                                .slice(0, 3)
                                                .map((lead) => (
                                                    <li key={lead.lead_id}>
                                                        {lead.name} - {lead.risk_factors[0]?.replace(/_/g, ' ')}
                                                    </li>
                                                ))}
                                        </ul>
                                        {predictiveOverview.at_risk_count > 3 && (
                                            <p className="more-risks">
                                                and {predictiveOverview.at_risk_count - 3} more...
                                            </p>
                                        )}
                                    </div>
                                ) : (
                                    <p className="no-risks">🎉 All leads are being managed well!</p>
                                )}
                            </div>
                        </div>

                        {/* Trend Analysis Card */}
                        <div className="predictive-card trend-widget">
                            <div className="predictive-header">
                                <h3>📈 Trends (30d)</h3>
                                <span
                                    className="trend-badge"
                                    style={{
                                        color: TREND_COLORS[predictiveOverview.trends.direction],
                                    }}
                                >
                                    {TREND_ICONS[predictiveOverview.trends.direction]}
                                    {predictiveOverview.trends.change_percent > 0 ? '+' : ''}
                                    {predictiveOverview.trends.change_percent.toFixed(1)}%
                                </span>
                            </div>
                            <div className="predictive-content">
                                <div className="trend-stat">
                                    <span className="stat-label">Direction</span>
                                    <span
                                        className="stat-value"
                                        style={{
                                            color: TREND_COLORS[predictiveOverview.trends.direction],
                                        }}
                                    >
                                        {predictiveOverview.trends.direction}
                                    </span>
                                </div>
                                <div className="trend-stat">
                                    <span className="stat-label">Model Fit (R²)</span>
                                    <span className="stat-value">
                                        {(predictiveOverview.trends.r_squared * 100).toFixed(0)}%
                                    </span>
                                </div>
                                <div className="trend-stat">
                                    <span className="stat-label">Data Points</span>
                                    <span className="stat-value">
                                        {predictiveOverview.trends.historical_data.length}
                                    </span>
                                </div>
                            </div>
                        </div>

                        {/* Seasonality Card */}
                        <div className="predictive-card seasonality-widget">
                            <div className="predictive-header">
                                <h3>🗓️ Seasonality</h3>
                                <span
                                    className="strength-badge"
                                    style={{
                                        background:
                                            predictiveOverview.seasonality.strength > 0.5
                                                ? '#fef3c7'
                                                : '#d1fae5',
                                        color:
                                            predictiveOverview.seasonality.strength > 0.5
                                                ? '#92400e'
                                                : '#065f46',
                                    }}
                                >
                                    {(predictiveOverview.seasonality.strength * 100).toFixed(0)}%
                                    strength
                                </span>
                            </div>
                            <div className="predictive-content">
                                {predictiveOverview.seasonality.peak_periods.length > 0 && (
                                    <div className="season-info">
                                        <span className="season-label">Peak Periods:</span>
                                        <span className="season-value">
                                            {predictiveOverview.seasonality.peak_periods
                                                .slice(0, 2)
                                                .map((p) => p.trim())
                                                .join(', ')}
                                        </span>
                                    </div>
                                )}
                                {predictiveOverview.seasonality.low_periods.length > 0 && (
                                    <div className="season-info">
                                        <span className="season-label">Low Periods:</span>
                                        <span className="season-value">
                                            {predictiveOverview.seasonality.low_periods
                                                .slice(0, 2)
                                                .map((p) => p.trim())
                                                .join(', ')}
                                        </span>
                                    </div>
                                )}
                                <p className="season-recommendation">
                                    {predictiveOverview.seasonality.recommendation}
                                </p>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Predictive Components */}
            <div className="predictive-components-grid">
                <div className="predictive-component">
                    <ForecastChart />
                </div>
                <div className="predictive-component">
                    <RevenueForecast />
                </div>
            </div>

            {/* At-Risk Leads Section */}
            <div className="at-risk-section">
                <AtRiskLeads />
            </div>

            {/* Funnel Visualization */}
            <div className="funnel-section">
                <h2>Enrollment Funnel</h2>
                <div className="funnel-chart">
                    {funnel?.stages
                        .filter((s: FunnelStage) => s.stage !== 'rejected')
                        .map((stage: FunnelStage, index: number) => {
                            const width = maxCount > 0 ? (stage.count / maxCount) * 100 : 0
                            return (
                                <div key={stage.stage} className="funnel-row">
                                    <div className="funnel-label">
                                        <span className="stage-name">
                                            {STAGE_LABELS[stage.stage]}
                                        </span>
                                        <span className="stage-count">{stage.count}</span>
                                    </div>
                                    <div className="funnel-bar-container">
                                        <div
                                            className="funnel-bar"
                                            style={{
                                                width: `${width}%`,
                                                backgroundColor: STAGE_COLORS[stage.stage],
                                            }}
                                        />
                                    </div>
                                    {index > 0 && (
                                        <div className="conversion-rate">
                                            {stage.conversion_rate.toFixed(1)}%
                                        </div>
                                    )}
                                </div>
                            )
                        })}
                </div>
            </div>

            {/* Breakdown Charts */}
            <div className="breakdown-grid">
                {/* Source Breakdown */}
                <div className="breakdown-card">
                    <h3>By Source</h3>
                    <div className="breakdown-list">
                        {(
                            Object.entries(funnel?.by_source || {}) as [string, number][]
                        ).map(([source, count]) => (
                            <div key={source} className="breakdown-item">
                                <span className="source-name">{source}</span>
                                <span className="source-count">{count}</span>
                            </div>
                        ))}
                        {Object.keys(funnel?.by_source || {}).length === 0 && (
                            <p className="no-data">No data yet</p>
                        )}
                    </div>
                </div>

                {/* Grade Breakdown */}
                <div className="breakdown-card">
                    <h3>By Grade</h3>
                    <div className="breakdown-list">
                        {(
                            Object.entries(funnel?.by_grade || {}) as [string, number][]
                        ).map(([grade, count]) => (
                            <div key={grade} className="breakdown-item">
                                <span className="grade-name">{grade}</span>
                                <span className="grade-count">{count}</span>
                            </div>
                        ))}
                        {Object.keys(funnel?.by_grade || {}).length === 0 && (
                            <p className="no-data">No data yet</p>
                        )}
                    </div>
                </div>

                {/* Timeline */}
                <div className="breakdown-card timeline-card">
                    <h3>Leads Over Time (30 Days)</h3>
                    <div className="timeline-chart">
                        {timeline && timeline.length > 0 ? (
                            <div className="timeline-bars">
                                {timeline.slice(-14).map((point: TimelinePoint, i: number) => {
                                    const maxTimelineCount = Math.max(
                                        ...timeline.map((p: TimelinePoint) => p.count)
                                    )
                                    const height =
                                        maxTimelineCount > 0
                                            ? (point.count / maxTimelineCount) * 100
                                            : 0
                                    return (
                                        <div key={i} className="timeline-bar-group">
                                            <div
                                                className="timeline-bar"
                                                style={{ height: `${height}%` }}
                                                title={`${point.date}: ${point.count} leads`}
                                            />
                                            <span className="timeline-date">
                                                {new Date(point.date).toLocaleDateString('en-US', {
                                                    day: 'numeric',
                                                })}
                                            </span>
                                        </div>
                                    )
                                })}
                            </div>
                        ) : (
                            <p className="no-data">No data yet</p>
                        )}
                    </div>
                </div>
            </div>

            <style>{`
                .predictive-section {
                    margin-bottom: 32px;
                }

                .predictive-section h2 {
                    font-size: 1.25rem;
                    color: #1f2937;
                    margin-bottom: 16px;
                }

                .predictive-grid {
                    display: grid;
                    grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
                    gap: 16px;
                }

                .predictive-card {
                    background: white;
                    border-radius: 12px;
                    padding: 16px;
                    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
                }

                .predictive-header {
                    display: flex;
                    justify-content: space-between;
                    align-items: center;
                    margin-bottom: 12px;
                }

                .predictive-header h3 {
                    margin: 0;
                    font-size: 0.875rem;
                    color: #4b5563;
                    font-weight: 500;
                }

                .trend-badge {
                    font-size: 0.875rem;
                    font-weight: 600;
                    display: flex;
                    align-items: center;
                    gap: 4px;
                }

                .risk-badge {
                    background: #fee2e2;
                    color: #991b1b;
                    padding: 2px 8px;
                    border-radius: 12px;
                    font-size: 0.75rem;
                    font-weight: 500;
                }

                .strength-badge {
                    padding: 2px 8px;
                    border-radius: 12px;
                    font-size: 0.75rem;
                    font-weight: 500;
                }

                .predictive-content {
                    display: flex;
                    flex-direction: column;
                    gap: 8px;
                }

                .forecast-stat,
                .trend-stat {
                    display: flex;
                    justify-content: space-between;
                    align-items: center;
                }

                .stat-label {
                    font-size: 0.75rem;
                    color: #6b7280;
                }

                .stat-value {
                    font-size: 1rem;
                    font-weight: 600;
                    color: #1f2937;
                }

                .confidence {
                    font-size: 0.75rem;
                    color: #9ca3af;
                }

                .risk-summary {
                    font-size: 0.875rem;
                }

                .risk-summary p {
                    margin: 0 0 8px 0;
                    color: #4b5563;
                }

                .risk-reasons {
                    margin: 0;
                    padding-left: 16px;
                    font-size: 0.75rem;
                    color: #6b7280;
                }

                .risk-reasons li {
                    margin-bottom: 4px;
                }

                .more-risks {
                    font-size: 0.75rem;
                    color: #9ca3af;
                    font-style: italic;
                }

                .no-risks {
                    color: #22c55e;
                    font-size: 0.875rem;
                    margin: 0;
                }

                .season-info {
                    display: flex;
                    justify-content: space-between;
                    font-size: 0.75rem;
                }

                .season-label {
                    color: #6b7280;
                }

                .season-value {
                    color: #1f2937;
                    font-weight: 500;
                    text-transform: capitalize;
                }

                .season-recommendation {
                    font-size: 0.75rem;
                    color: #6b7280;
                    margin: 8px 0 0 0;
                    font-style: italic;
                    line-height: 1.4;
                }

                .predictive-components-grid {
                    display: grid;
                    grid-template-columns: repeat(auto-fit, minmax(400px, 1fr));
                    gap: 24px;
                    margin-bottom: 32px;
                }

                .at-risk-section {
                    margin-bottom: 32px;
                }

                @media (max-width: 768px) {
                    .predictive-components-grid {
                        grid-template-columns: 1fr;
                    }
                }
            `}</style>
        </div>
    )
}
