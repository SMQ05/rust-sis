import { useState } from 'react'
import { useRevenueForecast } from '../../hooks/usePredictiveAnalytics'

interface RevenueData {
    period: string
    predicted_revenue: number
    confidence_interval: {
        lower: number
        upper: number
    }
    breakdown_by_source: Record<string, number>
    growth_rate: number
    trend_direction: string
}

interface RevenueForecastProps {
    targetRevenue?: number
}

type ViewMode = 'monthly' | 'quarterly'

const TREND_ICONS: Record<string, string> = {
    up: '📈',
    down: '📉',
    stable: '➡️',
}

const TREND_COLORS: Record<string, string> = {
    up: '#22c55e',
    down: '#ef4444',
    stable: '#6b7280',
}

export default function RevenueForecast({ targetRevenue = 100000 }: RevenueForecastProps) {
    const [viewMode, setViewMode] = useState<ViewMode>('monthly')
    const [period, setPeriod] = useState(3)
    const { data: forecast, isLoading, error } = useRevenueForecast(period)

    const formatCurrency = (amount: number): string => {
        return new Intl.NumberFormat('en-US', {
            style: 'currency',
            currency: 'USD',
            minimumFractionDigits: 0,
            maximumFractionDigits: 0,
        }).format(amount)
    }

    const getProgressPercentage = (current: number, target: number): number => {
        return Math.min(100, Math.max(0, (current / target) * 100))
    }

    if (isLoading) {
        return (
            <div className="revenue-forecast loading">
                <div className="spinner"></div>
                <p>Calculating revenue forecast...</p>
            </div>
        )
    }

    if (error) {
        return (
            <div className="revenue-forecast error">
                <p>Failed to load revenue forecast</p>
            </div>
        )
    }

    const data: RevenueData | undefined = forecast

    return (
        <div className="revenue-forecast">
            <div className="revenue-header">
                <h3>💰 Revenue Forecast</h3>
                <div className="view-controls">
                    <div className="view-toggle">
                        <button
                            className={`toggle-btn ${viewMode === 'monthly' ? 'active' : ''}`}
                            onClick={() => setViewMode('monthly')}
                        >
                            Monthly
                        </button>
                        <button
                            className={`toggle-btn ${viewMode === 'quarterly' ? 'active' : ''}`}
                            onClick={() => setViewMode('quarterly')}
                        >
                            Quarterly
                        </button>
                    </div>
                    <select
                        className="period-select"
                        value={period}
                        onChange={(e) => setPeriod(Number(e.target.value))}
                    >
                        <option value={3}>Next 3 months</option>
                        <option value={6}>Next 6 months</option>
                        <option value={12}>Next 12 months</option>
                    </select>
                </div>
            </div>

            {data && (
                <>
                    <div className="revenue-summary">
                        <div className="summary-card main">
                            <span className="card-label">Predicted Revenue</span>
                            <span className="card-value">
                                {formatCurrency(data.predicted_revenue)}
                            </span>
                            <div
                                className="trend-badge"
                                style={{ color: TREND_COLORS[data.trend_direction] }}
                            >
                                {TREND_ICONS[data.trend_direction]}
                                {data.growth_rate > 0 ? '+' : ''}
                                {data.growth_rate.toFixed(1)}%
                            </div>
                        </div>

                        <div className="summary-card">
                            <span className="card-label">Confidence Range</span>
                            <span className="card-value range">
                                {formatCurrency(data.confidence_interval.lower)} - {formatCurrency(data.confidence_interval.upper)}
                            </span>
                            <span className="card-hint">95% confidence</span>
                        </div>

                        <div className="summary-card">
                            <span className="card-label">Target Progress</span>
                            <div className="progress-container">
                                <div
                                    className="progress-bar"
                                    style={{
                                        width: `${getProgressPercentage(
                                            data.predicted_revenue,
                                            targetRevenue
                                        )}%`,
                                    }}
                                />
                            </div>
                            <span className="card-hint">
                                {getProgressPercentage(
                                    data.predicted_revenue,
                                    targetRevenue
                                ).toFixed(0)}% of {formatCurrency(targetRevenue)} target
                            </span>
                        </div>
                    </div>

                    {/* Revenue Projection Chart */}
                    <div className="projection-chart">
                        <h4>Revenue Projection</h4>
                        <div className="chart-container">
                            <div className="y-axis">
                                {[100, 75, 50, 25, 0].map((pct) => (
                                    <span key={pct} className="y-label">
                                        {pct}%
                                    </span>
                                ))}
                            </div>
                            <div className="chart-area">
                                <div className="confidence-zone">
                                    <div
                                        className="prediction-line"
                                        style={{
                                            bottom: `${
                                                (data.predicted_revenue /
                                                    data.confidence_interval.upper) *
                                                100
                                            }%`,
                                        }}
                                    >
                                        <span className="prediction-label">
                                            {formatCurrency(data.predicted_revenue)}
                                        </span>
                                    </div>
                                    <div
                                        className="upper-bound"
                                        style={{
                                            bottom: `${
                                                (data.confidence_interval.upper /
                                                    data.confidence_interval.upper) *
                                                100
                                            }%`,
                                        }}
                                    />
                                    <div
                                        className="lower-bound"
                                        style={{
                                            bottom: `${
                                                (data.confidence_interval.lower /
                                                    data.confidence_interval.upper) *
                                                100
                                            }%`,
                                        }}
                                    />
                                </div>
                                <div className="target-line-container">
                                    <div
                                        className="target-line"
                                        style={{
                                            bottom: `${
                                                (targetRevenue / data.confidence_interval.upper) *
                                                100
                                            }%`,
                                        }}
                                    >
                                        <span className="target-label">
                                            Target: {formatCurrency(targetRevenue)}
                                        </span>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Breakdown by Source */}
                    {Object.keys(data.breakdown_by_source).length > 0 && (
                        <div className="source-breakdown">
                            <h4>Revenue by Source</h4>
                            <div className="source-bars">
                                {Object.entries(data.breakdown_by_source).map(
                                    ([source, amount]) => (
                                        <div key={source} className="source-item">
                                            <span className="source-name">
                                                {source.replace(/_/g, ' ')}
                                            </span>
                                            <div className="source-bar-container">
                                                <div
                                                    className="source-bar"
                                                    style={{
                                                        width: `${
                                                            (amount / data.predicted_revenue) * 100
                                                        }%`,
                                                    }}
                                                />
                                            </div>
                                            <span className="source-amount">
                                                {formatCurrency(amount)}
                                            </span>
                                        </div>
                                    )
                                )}
                            </div>
                        </div>
                    )}
                </>
            )}

            <style>{`
                .revenue-forecast {
                    background: white;
                    border-radius: 12px;
                    padding: 20px;
                    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
                }

                .revenue-header {
                    display: flex;
                    justify-content: space-between;
                    align-items: center;
                    margin-bottom: 20px;
                    flex-wrap: wrap;
                    gap: 12px;
                }

                .revenue-header h3 {
                    margin: 0;
                    font-size: 1.1rem;
                    color: #1f2937;
                }

                .view-controls {
                    display: flex;
                    gap: 12px;
                    align-items: center;
                }

                .view-toggle {
                    display: flex;
                    border: 1px solid #e5e7eb;
                    border-radius: 6px;
                    overflow: hidden;
                }

                .toggle-btn {
                    padding: 6px 12px;
                    border: none;
                    background: white;
                    cursor: pointer;
                    font-size: 0.875rem;
                    transition: all 0.2s;
                }

                .toggle-btn.active {
                    background: #3b82f6;
                    color: white;
                }

                .period-select {
                    padding: 6px 12px;
                    border: 1px solid #e5e7eb;
                    border-radius: 6px;
                    font-size: 0.875rem;
                    background: white;
                }

                .revenue-summary {
                    display: grid;
                    grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
                    gap: 16px;
                    margin-bottom: 24px;
                }

                .summary-card {
                    padding: 16px;
                    background: #f9fafb;
                    border-radius: 8px;
                    display: flex;
                    flex-direction: column;
                }

                .summary-card.main {
                    background: linear-gradient(135deg, #3b82f6 0%, #2563eb 100%);
                    color: white;
                }

                .card-label {
                    font-size: 0.75rem;
                    color: #6b7280;
                    text-transform: uppercase;
                    letter-spacing: 0.05em;
                }

                .summary-card.main .card-label {
                    color: rgba(255, 255, 255, 0.8);
                }

                .card-value {
                    font-size: 1.5rem;
                    font-weight: 600;
                    color: #1f2937;
                    margin-top: 4px;
                }

                .summary-card.main .card-value {
                    color: white;
                }

                .card-value.range {
                    font-size: 1rem;
                }

                .card-hint {
                    font-size: 0.75rem;
                    color: #9ca3af;
                    margin-top: 4px;
                }

                .trend-badge {
                    display: inline-flex;
                    align-items: center;
                    gap: 4px;
                    margin-top: 8px;
                    font-size: 0.875rem;
                    font-weight: 500;
                }

                .progress-container {
                    height: 8px;
                    background: #e5e7eb;
                    border-radius: 4px;
                    margin: 8px 0;
                    overflow: hidden;
                }

                .progress-bar {
                    height: 100%;
                    background: linear-gradient(90deg, #22c55e 0%, #16a34a 100%);
                    border-radius: 4px;
                    transition: width 0.3s ease;
                }

                .projection-chart {
                    margin-bottom: 24px;
                }

                .projection-chart h4 {
                    font-size: 0.875rem;
                    color: #4b5563;
                    margin-bottom: 12px;
                }

                .chart-container {
                    display: flex;
                    height: 200px;
                    border: 1px solid #e5e7eb;
                    border-radius: 8px;
                    overflow: hidden;
                }

                .y-axis {
                    display: flex;
                    flex-direction: column;
                    justify-content: space-between;
                    padding: 12px 8px;
                    background: #f9fafb;
                    border-right: 1px solid #e5e7eb;
                    font-size: 0.625rem;
                    color: #6b7280;
                }

                .chart-area {
                    flex: 1;
                    position: relative;
                    background: linear-gradient(
                        to bottom,
                        #f0fdf4 0%,
                        #f0fdf4 30%,
                        #fef3c7 30%,
                        #fef3c7 70%,
                        #fee2e2 70%,
                        #fee2e2 100%
                    );
                }

                .confidence-zone {
                    position: absolute;
                    left: 20%;
                    right: 20%;
                    top: 0;
                    bottom: 0;
                }

                .prediction-line {
                    position: absolute;
                    left: 0;
                    right: 0;
                    height: 2px;
                    background: #3b82f6;
                }

                .prediction-label {
                    position: absolute;
                    right: -8px;
                    top: -24px;
                    background: #3b82f6;
                    color: white;
                    padding: 2px 8px;
                    border-radius: 4px;
                    font-size: 0.75rem;
                    font-weight: 500;
                    white-space: nowrap;
                }

                .upper-bound,
                .lower-bound {
                    position: absolute;
                    left: 0;
                    right: 0;
                    height: 1px;
                    background: #9ca3af;
                    border-style: dashed;
                }

                .target-line-container {
                    position: absolute;
                    left: 0;
                    right: 0;
                    top: 0;
                    bottom: 0;
                }

                .target-line {
                    position: absolute;
                    left: 0;
                    right: 0;
                    height: 2px;
                    background: #22c55e;
                    border-style: dashed;
                }

                .target-label {
                    position: absolute;
                    left: 8px;
                    top: -20px;
                    background: #22c55e;
                    color: white;
                    padding: 2px 8px;
                    border-radius: 4px;
                    font-size: 0.75rem;
                    font-weight: 500;
                }

                .source-breakdown h4 {
                    font-size: 0.875rem;
                    color: #4b5563;
                    margin-bottom: 12px;
                }

                .source-bars {
                    display: flex;
                    flex-direction: column;
                    gap: 12px;
                }

                .source-item {
                    display: flex;
                    align-items: center;
                    gap: 12px;
                }

                .source-name {
                    width: 100px;
                    font-size: 0.875rem;
                    color: #4b5563;
                    text-transform: capitalize;
                }

                .source-bar-container {
                    flex: 1;
                    height: 12px;
                    background: #f3f4f6;
                    border-radius: 6px;
                    overflow: hidden;
                }

                .source-bar {
                    height: 100%;
                    background: linear-gradient(90deg, #8b5cf6 0%, #7c3aed 100%);
                    border-radius: 6px;
                    transition: width 0.3s ease;
                }

                .source-amount {
                    width: 100px;
                    text-align: right;
                    font-size: 0.875rem;
                    font-weight: 500;
                    color: #1f2937;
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

                @media (max-width: 640px) {
                    .view-controls {
                        flex-direction: column;
                        align-items: stretch;
                    }

                    .revenue-summary {
                        grid-template-columns: 1fr;
                    }
                }
            `}</style>
        </div>
    )
}
