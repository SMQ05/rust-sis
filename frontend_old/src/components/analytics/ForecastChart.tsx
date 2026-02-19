import { useState } from 'react'
import { useForecast } from '../../hooks/usePredictiveAnalytics'

interface ForecastData {
    period: string
    predicted_leads: number
    predicted_enrollments: number
    confidence_interval: {
        lower: number
        upper: number
    }
    conversion_forecast: number
    trend_direction: string
    seasonality_factors: Array<{
        period: string
        factor: number
        strength: number
    }>
}

interface ForecastChartProps {
    schoolId?: string
}

const PERIODS = [
    { value: 7, label: '7 Days' },
    { value: 30, label: '30 Days' },
    { value: 90, label: '90 Days' },
]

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

export default function ForecastChart({ schoolId }: ForecastChartProps) {
    const [period, setPeriod] = useState(30)
    const { data: forecast, isLoading, error } = useForecast(period)

    if (isLoading) {
        return (
            <div className="forecast-chart loading">
                <div className="spinner"></div>
                <p>Generating forecast...</p>
            </div>
        )
    }

    if (error) {
        return (
            <div className="forecast-chart error">
                <p>Failed to load forecast data</p>
            </div>
        )
    }

    const data: ForecastData | undefined = forecast

    return (
        <div className="forecast-chart">
            <div className="forecast-header">
                <h3>📊 Enrollment Forecast</h3>
                <div className="period-selector">
                    {PERIODS.map((p) => (
                        <button
                            key={p.value}
                            className={`period-btn ${period === p.value ? 'active' : ''}`}
                            onClick={() => setPeriod(p.value)}
                        >
                            {p.label}
                        </button>
                    ))}
                </div>
            </div>

            {data && (
                <>
                    <div className="forecast-summary">
                        <div className="forecast-metric">
                            <span className="metric-label">Predicted Leads</span>
                            <span className="metric-value">{data.predicted_leads}</span>
                            <span className="confidence-range">
                                ({data.confidence_interval.lower} - {data.confidence_interval.upper})
                            </span>
                        </div>
                        <div className="forecast-metric">
                            <span className="metric-label">Predicted Enrollments</span>
                            <span className="metric-value">{data.predicted_enrollments}</span>
                        </div>
                        <div className="forecast-metric">
                            <span className="metric-label">Conversion Rate</span>
                            <span className="metric-value">
                                {data.conversion_forecast.toFixed(1)}%
                            </span>
                        </div>
                        <div className="forecast-metric">
                            <span className="metric-label">Trend</span>
                            <span
                                className="trend-indicator"
                                style={{ color: TREND_COLORS[data.trend_direction] }}
                            >
                                {TREND_ICONS[data.trend_direction]} {data.trend_direction}
                            </span>
                        </div>
                    </div>

                    {/* Simple bar chart visualization */}
                    <div className="forecast-visualization">
                        <h4>Confidence Interval</h4>
                        <div className="confidence-bar-container">
                            <div
                                className="confidence-bar"
                                style={{
                                    width: '100%',
                                    background: `linear-gradient(to right, 
                                        #e5e7eb 0%, 
                                        #e5e7eb ${((data.predicted_leads - data.confidence_interval.lower) / (data.confidence_interval.upper - data.confidence_interval.lower)) * 30}%,
                                        #3b82f6 ${((data.predicted_leads - data.confidence_interval.lower) / (data.confidence_interval.upper - data.confidence_interval.lower)) * 30}%,
                                        #3b82f6 ${((data.predicted_leads - data.confidence_interval.lower) / (data.confidence_interval.upper - data.confidence_interval.lower)) * 70}%,
                                        #e5e7eb ${((data.predicted_leads - data.confidence_interval.lower) / (data.confidence_interval.upper - data.confidence_interval.lower)) * 70}%,
                                        #e5e7eb 100%)`,
                                }}
                            >
                                <div className="prediction-marker" style={{ left: '50%' }}>
                                    <span className="marker-value">{data.predicted_leads}</span>
                                </div>
                            </div>
                            <div className="confidence-labels">
                                <span>{data.confidence_interval.lower}</span>
                                <span>Prediction</span>
                                <span>{data.confidence_interval.upper}</span>
                            </div>
                        </div>
                    </div>

                    {/* Seasonality factors */}
                    {data.seasonality_factors && data.seasonality_factors.length > 0 && (
                        <div className="seasonality-section">
                            <h4>Seasonality Factors</h4>
                            <div className="seasonality-bars">
                                {data.seasonality_factors.slice(0, 6).map((factor) => (
                                    <div key={factor.period} className="seasonality-item">
                                        <span className="season-label">
                                            {factor.period.trim()}
                                        </span>
                                        <div className="season-bar-container">
                                            <div
                                                className="season-bar"
                                                style={{
                                                    width: `${Math.min(
                                                        100,
                                                        Math.abs(factor.factor - 1) * 100
                                                    )}%`,
                                                    backgroundColor:
                                                        factor.factor >= 1 ? '#22c55e' : '#ef4444',
                                                    marginLeft: factor.factor < 1 ? 'auto' : '0',
                                                }}
                                            />
                                        </div>
                                        <span
                                            className="season-value"
                                            style={{
                                                color: factor.factor >= 1 ? '#22c55e' : '#ef4444',
                                            }}
                                        >
                                            {(factor.factor * 100 - 100).toFixed(0)}%
                                        </span>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}
                </>
            )}

            <style>{`
                .forecast-chart {
                    background: white;
                    border-radius: 12px;
                    padding: 20px;
                    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
                }

                .forecast-header {
                    display: flex;
                    justify-content: space-between;
                    align-items: center;
                    margin-bottom: 20px;
                }

                .forecast-header h3 {
                    margin: 0;
                    font-size: 1.1rem;
                    color: #1f2937;
                }

                .period-selector {
                    display: flex;
                    gap: 8px;
                }

                .period-btn {
                    padding: 6px 12px;
                    border: 1px solid #e5e7eb;
                    background: white;
                    border-radius: 6px;
                    cursor: pointer;
                    font-size: 0.875rem;
                    transition: all 0.2s;
                }

                .period-btn:hover {
                    background: #f3f4f6;
                }

                .period-btn.active {
                    background: #3b82f6;
                    color: white;
                    border-color: #3b82f6;
                }

                .forecast-summary {
                    display: grid;
                    grid-template-columns: repeat(auto-fit, minmax(140px, 1fr));
                    gap: 16px;
                    margin-bottom: 24px;
                }

                .forecast-metric {
                    display: flex;
                    flex-direction: column;
                    padding: 12px;
                    background: #f9fafb;
                    border-radius: 8px;
                }

                .metric-label {
                    font-size: 0.75rem;
                    color: #6b7280;
                    text-transform: uppercase;
                    letter-spacing: 0.05em;
                }

                .metric-value {
                    font-size: 1.5rem;
                    font-weight: 600;
                    color: #1f2937;
                    margin-top: 4px;
                }

                .confidence-range {
                    font-size: 0.75rem;
                    color: #9ca3af;
                    margin-top: 2px;
                }

                .trend-indicator {
                    font-size: 1rem;
                    font-weight: 500;
                    display: flex;
                    align-items: center;
                    gap: 4px;
                    margin-top: 4px;
                }

                .forecast-visualization {
                    margin-bottom: 24px;
                }

                .forecast-visualization h4 {
                    font-size: 0.875rem;
                    color: #4b5563;
                    margin-bottom: 12px;
                }

                .confidence-bar-container {
                    padding: 20px 0;
                }

                .confidence-bar {
                    height: 24px;
                    border-radius: 12px;
                    position: relative;
                    margin-bottom: 8px;
                }

                .prediction-marker {
                    position: absolute;
                    top: -8px;
                    transform: translateX(-50%);
                    display: flex;
                    flex-direction: column;
                    align-items: center;
                }

                .prediction-marker::after {
                    content: '';
                    width: 2px;
                    height: 40px;
                    background: #1f2937;
                    margin-top: 4px;
                }

                .marker-value {
                    font-size: 0.75rem;
                    font-weight: 600;
                    color: #1f2937;
                    background: white;
                    padding: 2px 6px;
                    border-radius: 4px;
                    box-shadow: 0 1px 2px rgba(0, 0, 0, 0.1);
                }

                .confidence-labels {
                    display: flex;
                    justify-content: space-between;
                    font-size: 0.75rem;
                    color: #9ca3af;
                }

                .seasonality-section h4 {
                    font-size: 0.875rem;
                    color: #4b5563;
                    margin-bottom: 12px;
                }

                .seasonality-bars {
                    display: flex;
                    flex-direction: column;
                    gap: 8px;
                }

                .seasonality-item {
                    display: flex;
                    align-items: center;
                    gap: 12px;
                }

                .season-label {
                    width: 80px;
                    font-size: 0.75rem;
                    color: #6b7280;
                    text-transform: capitalize;
                }

                .season-bar-container {
                    flex: 1;
                    height: 8px;
                    background: #f3f4f6;
                    border-radius: 4px;
                    overflow: hidden;
                    position: relative;
                }

                .season-bar {
                    height: 100%;
                    border-radius: 4px;
                    transition: width 0.3s ease;
                }

                .season-value {
                    width: 50px;
                    text-align: right;
                    font-size: 0.75rem;
                    font-weight: 500;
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
            `}</style>
        </div>
    )
}
