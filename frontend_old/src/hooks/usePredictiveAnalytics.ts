import { useQuery } from '@tanstack/react-query'
import api from '../utils/api'

// Types
export interface ForecastResult {
    period: string
    predicted_leads: number
    predicted_enrollments: number
    confidence_interval: {
        lower: number
        upper: number
    }
    conversion_forecast: number
    trend_direction: 'up' | 'down' | 'stable'
    seasonality_factors: Array<{
        period: string
        factor: number
        strength: number
    }>
}

export interface RevenueForecastResult {
    period: string
    predicted_revenue: number
    confidence_interval: {
        lower: number
        upper: number
    }
    breakdown_by_source: Record<string, number>
    growth_rate: number
    trend_direction: 'up' | 'down' | 'stable'
}

export interface ConversionProbability {
    lead_id: string
    probability: number
    confidence_score: number
    estimated_days: number
    factors: Record<string, number>
    recommended_action: string
}

export interface AtRiskLead {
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

export interface TrendAnalysis {
    period: string
    direction: 'up' | 'down' | 'stable'
    slope: number
    change_percent: number
    r_squared: number
    seasonality: Array<{
        period: string
        factor: number
        strength: number
    }>
    historical_data: Array<{
        date: string
        value: number
    }>
}

export interface SeasonalityPattern {
    pattern_type: string
    strength: number
    peak_periods: string[]
    low_periods: string[]
    factors: Array<{
        period: string
        factor: number
        strength: number
    }>
    recommendation: string
}

export interface PredictiveOverview {
    forecast: ForecastResult
    at_risk_count: number
    at_risk_leads: AtRiskLead[]
    trends: TrendAnalysis
    seasonality: SeasonalityPattern
}

// API functions
const predictiveApi = {
    getForecast: async (days = 30): Promise<ForecastResult> => {
        const { data } = await api.get(`/analytics/forecast?days=${days}`)
        return data
    },

    getRevenueForecast: async (months = 3): Promise<RevenueForecastResult> => {
        const { data } = await api.get(`/analytics/forecast/revenue?months=${months}`)
        return data
    },

    getAtRiskLeads: async (): Promise<AtRiskLead[]> => {
        const { data } = await api.get('/analytics/leads/at-risk')
        return data
    },

    getConversionProbability: async (leadId: string): Promise<ConversionProbability> => {
        const { data } = await api.get(`/analytics/leads/${leadId}/conversion-probability`)
        return data
    },

    getTrends: async (period = '30d'): Promise<TrendAnalysis> => {
        const { data } = await api.get(`/analytics/trends?period=${period}`)
        return data
    },

    getSeasonality: async (): Promise<SeasonalityPattern> => {
        const { data } = await api.get('/analytics/seasonality')
        return data
    },

    getPredictiveOverview: async (): Promise<PredictiveOverview> => {
        const { data } = await api.get('/analytics/predictive-overview')
        return data
    },
}

// Hooks
export const useForecast = (days = 30) => {
    return useQuery({
        queryKey: ['analytics', 'forecast', days],
        queryFn: () => predictiveApi.getForecast(days),
        staleTime: 5 * 60 * 1000, // 5 minutes
    })
}

export const useRevenueForecast = (months = 3) => {
    return useQuery({
        queryKey: ['analytics', 'revenue-forecast', months],
        queryFn: () => predictiveApi.getRevenueForecast(months),
        staleTime: 5 * 60 * 1000,
    })
}

export const useAtRiskLeads = () => {
    return useQuery({
        queryKey: ['analytics', 'at-risk-leads'],
        queryFn: predictiveApi.getAtRiskLeads,
        staleTime: 2 * 60 * 1000, // 2 minutes
    })
}

export const useConversionProbability = (leadId: string | null) => {
    return useQuery({
        queryKey: ['analytics', 'conversion-probability', leadId],
        queryFn: () => predictiveApi.getConversionProbability(leadId!),
        enabled: !!leadId,
        staleTime: 5 * 60 * 1000,
    })
}

export const useTrends = (period = '30d') => {
    return useQuery({
        queryKey: ['analytics', 'trends', period],
        queryFn: () => predictiveApi.getTrends(period),
        staleTime: 5 * 60 * 1000,
    })
}

export const useSeasonality = () => {
    return useQuery({
        queryKey: ['analytics', 'seasonality'],
        queryFn: predictiveApi.getSeasonality,
        staleTime: 10 * 60 * 1000, // 10 minutes (seasonality doesn't change often)
    })
}

export const usePredictiveOverview = () => {
    return useQuery({
        queryKey: ['analytics', 'predictive-overview'],
        queryFn: predictiveApi.getPredictiveOverview,
        staleTime: 5 * 60 * 1000,
    })
}

// Export the API for direct use if needed
export { predictiveApi }
