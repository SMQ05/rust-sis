//! SaaS Dashboard Handlers

use std::sync::Arc;
use axum::{
    extract::{State, Query},
    http::StatusCode,
    Json,
};
use chrono::{Datelike, Duration, TimeZone, Utc};
use serde::Deserialize;
use sqlx::Row;

use crate::{
    models::saas::{
        SaasDashboardStats, RevenueChartData, SchoolResponse, SubscriptionStatus,
    },
    AppState,
};

#[derive(Debug, Deserialize)]
pub struct DateRangeQuery {
    pub days: Option<i64>,
    pub months: Option<i64>,
}

/// Get Dashboard Statistics
/// 
/// GET /saas/dashboard/stats
/// 
/// Returns key statistics for the SaaS dashboard
pub async fn get_dashboard_stats(
    State(state): State<Arc<AppState>>,
) -> Result<Json<SaasDashboardStats>, StatusCode> {
    let total_schools = sqlx::query_scalar::<_, i64>("SELECT COUNT(*) FROM saas_schools")
        .fetch_one(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    let active_schools = sqlx::query_scalar::<_, i64>(
        "SELECT COUNT(*) FROM saas_schools WHERE is_active = true"
    )
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    let trial_schools = sqlx::query_scalar::<_, i64>(
        "SELECT COUNT(*) FROM saas_schools WHERE subscription_status = 'trial'"
    )
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    let expired_schools = sqlx::query_scalar::<_, i64>(
        "SELECT COUNT(*) FROM saas_schools WHERE subscription_status = 'expired'"
    )
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    let total_students = sqlx::query_scalar::<_, i64>(
        "SELECT COALESCE(SUM(current_students_count), 0) FROM saas_schools"
    )
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    let total_staff = sqlx::query_scalar::<_, i64>(
        "SELECT COALESCE(SUM(current_staff_count), 0) FROM saas_schools"
    )
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    let monthly_recurring_revenue: Option<sqlx::types::BigDecimal> = sqlx::query_scalar(
        "SELECT COALESCE(SUM(total_amount), 0.0) FROM saas_subscriptions WHERE status = 'active'"
    )
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    // Use DateTime for queries
    let now = Utc::now();
    let year = now.year();
    let month = now.month();
    let start_of_month = Utc.with_ymd_and_hms(year, month, 1, 0, 0, 0).unwrap();
    
    let total_revenue_this_month: Option<sqlx::types::BigDecimal> = sqlx::query_scalar(
        "SELECT COALESCE(SUM(amount), 0.0) FROM saas_payments WHERE status = 'completed' AND paid_at >= $1"
    )
    .bind(start_of_month)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    // Calculate last month
    let (last_year, last_month) = if month == 1 {
        (year - 1, 12)
    } else {
        (year, month - 1)
    };
    let start_of_last_month = Utc.with_ymd_and_hms(last_year, last_month, 1, 0, 0, 0).unwrap();
    
    let total_revenue_last_month: Option<sqlx::types::BigDecimal> = sqlx::query_scalar(
        "SELECT COALESCE(SUM(amount), 0.0) FROM saas_payments WHERE status = 'completed' AND paid_at >= $1 AND paid_at < $2"
    )
    .bind(start_of_last_month)
    .bind(start_of_month)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    let new_schools_this_month = sqlx::query_scalar::<_, i64>(
        "SELECT COUNT(*) FROM saas_schools WHERE created_at >= $1"
    )
    .bind(start_of_month)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    let new_schools_last_month = sqlx::query_scalar::<_, i64>(
        "SELECT COUNT(*) FROM saas_schools WHERE created_at >= $1 AND created_at < $2"
    )
    .bind(start_of_last_month)
    .bind(start_of_month)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    let pending_support_tickets = sqlx::query_scalar::<_, i64>(
        "SELECT COUNT(*) FROM support_tickets WHERE status IN ('open', 'in_progress')"
    )
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    // Convert BigDecimal to f64 for the response
    let monthly_recurring_revenue: f64 = monthly_recurring_revenue
        .map(|d| d.to_string().parse().unwrap_or(0.0))
        .unwrap_or(0.0);
    let total_revenue_this_month: f64 = total_revenue_this_month
        .map(|d| d.to_string().parse().unwrap_or(0.0))
        .unwrap_or(0.0);
    let total_revenue_last_month: f64 = total_revenue_last_month
        .map(|d| d.to_string().parse().unwrap_or(0.0))
        .unwrap_or(0.0);

    Ok(Json(SaasDashboardStats {
        total_schools,
        active_schools,
        trial_schools,
        expired_schools,
        total_students,
        total_staff,
        monthly_recurring_revenue,
        total_revenue_this_month,
        total_revenue_last_month,
        new_schools_this_month,
        new_schools_last_month,
        pending_support_tickets,
    }))
}

/// Get Revenue Chart Data
/// 
/// GET /saas/dashboard/revenue-chart?months=12
/// 
/// Returns revenue data for charting by month
pub async fn get_revenue_chart(
    State(state): State<Arc<AppState>>,
    Query(params): Query<DateRangeQuery>,
) -> Result<Json<RevenueChartData>, StatusCode> {
    let months = params.months.unwrap_or(12);
    
    // Query monthly revenue from actual payments
    let rows = sqlx::query(
        r#"
        SELECT 
            DATE_TRUNC('month', paid_at) as month,
            COALESCE(SUM(amount), 0.0) as revenue
        FROM saas_payments
        WHERE status = 'completed'
            AND paid_at >= NOW() - INTERVAL '1 year'
        GROUP BY DATE_TRUNC('month', paid_at)
        ORDER BY month
        "#
    )
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    
    // Create a map of month -> revenue
    let revenue_map: std::collections::HashMap<String, f64> = rows
        .into_iter()
        .filter_map(|r| {
            r.try_get::<chrono::DateTime<Utc>, _>("month").ok().map(|m| {
                let key = m.format("%Y-%m").to_string();
                let revenue_str: String = r.try_get::<sqlx::types::BigDecimal, _>("revenue")
                    .map(|d| d.to_string())
                    .unwrap_or_else(|_| "0.0".to_string());
                let revenue: f64 = revenue_str.parse().unwrap_or(0.0);
                (key, revenue)
            })
        })
        .collect();
    
    // Query monthly new schools
    let school_rows = sqlx::query(
        r#"
        SELECT 
            DATE_TRUNC('month', created_at) as month,
            COUNT(*) as count
        FROM saas_schools
        WHERE created_at >= NOW() - INTERVAL '1 year'
        GROUP BY DATE_TRUNC('month', created_at)
        ORDER BY month
        "#
    )
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    
    let school_map: std::collections::HashMap<String, i64> = school_rows
        .into_iter()
        .filter_map(|r| {
            r.try_get::<chrono::DateTime<Utc>, _>("month").ok().map(|m| {
                let key = m.format("%Y-%m").to_string();
                (key, r.try_get::<i64, _>("count").unwrap_or(0))
            })
        })
        .collect();
    
    // Build labels and data arrays
    let mut labels = vec![];
    let mut revenue = vec![];
    let mut schools = vec![];
    
    let now = Utc::now();
    for i in (0..months).rev() {
        let date = now - Duration::days(i * 30);
        let key = date.format("%Y-%m").to_string();
        let label = date.format("%b %Y").to_string();
        
        labels.push(label);
        revenue.push(revenue_map.get(&key).copied().unwrap_or(0.0));
        schools.push(school_map.get(&key).copied().unwrap_or(0));
    }

    Ok(Json(RevenueChartData {
        labels,
        revenue,
        schools,
    }))
}

/// Get School Growth Chart Data
/// 
/// GET /saas/dashboard/growth-chart?months=12
/// 
/// Returns cumulative school growth data
pub async fn get_school_growth_chart(
    State(state): State<Arc<AppState>>,
    Query(params): Query<DateRangeQuery>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let months = params.months.unwrap_or(12);
    
    // Get cumulative school counts by month
    let rows = sqlx::query(
        r#"
        SELECT 
            DATE_TRUNC('month', created_at) as month,
            COUNT(*) as new_schools
        FROM saas_schools
        WHERE created_at >= NOW() - INTERVAL '1 year'
        GROUP BY DATE_TRUNC('month', created_at)
        ORDER BY month
        "#
    )
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    
    let new_schools_map: std::collections::HashMap<String, i64> = rows
        .into_iter()
        .filter_map(|r| {
            r.try_get::<chrono::DateTime<Utc>, _>("month").ok().map(|m| {
                let key = m.format("%Y-%m").to_string();
                (key, r.try_get::<i64, _>("new_schools").unwrap_or(0))
            })
        })
        .collect();
    
    // Get active subscriptions by month
    let active_rows = sqlx::query(
        r#"
        SELECT 
            DATE_TRUNC('month', created_at) as month,
            COUNT(*) as active_subscriptions
        FROM saas_subscriptions
        WHERE status = 'active'
            AND created_at >= NOW() - INTERVAL '1 year'
        GROUP BY DATE_TRUNC('month', created_at)
        ORDER BY month
        "#
    )
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    
    let active_map: std::collections::HashMap<String, i64> = active_rows
        .into_iter()
        .filter_map(|r| {
            r.try_get::<chrono::DateTime<Utc>, _>("month").ok().map(|m| {
                let key = m.format("%Y-%m").to_string();
                (key, r.try_get::<i64, _>("active_subscriptions").unwrap_or(0))
            })
        })
        .collect();
    
    // Build response
    let mut labels = vec![];
    let mut new_schools = vec![];
    let mut active_subscriptions = vec![];
    let mut cumulative = vec![];
    
    let now = Utc::now();
    let mut cumulative_count = 0i64;
    
    for i in (0..months).rev() {
        let date = now - Duration::days(i * 30);
        let key = date.format("%Y-%m").to_string();
        let label = date.format("%b %Y").to_string();
        
        let new = new_schools_map.get(&key).copied().unwrap_or(0);
        cumulative_count += new;
        
        labels.push(label);
        new_schools.push(new);
        active_subscriptions.push(active_map.get(&key).copied().unwrap_or(0));
        cumulative.push(cumulative_count);
    }
    
    Ok(Json(serde_json::json!({
        "labels": labels,
        "datasets": {
            "new_schools": new_schools,
            "active_subscriptions": active_subscriptions,
            "cumulative_schools": cumulative
        }
    })))
}

/// Get Subscription Metrics
/// 
/// GET /saas/dashboard/subscription-metrics
/// 
/// Returns detailed subscription metrics
pub async fn get_subscription_metrics(
    State(state): State<Arc<AppState>>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    // Plan distribution
    let plan_distribution: Vec<serde_json::Value> = sqlx::query(
        r#"
        SELECT 
            p.name as plan_name,
            COUNT(s.id) as school_count,
            COALESCE(SUM(s.current_students_count), 0) as total_students
        FROM saas_plans p
        LEFT JOIN saas_schools s ON s.plan_id = p.id
        GROUP BY p.id, p.name
        ORDER BY school_count DESC
        "#
    )
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .into_iter()
    .map(|r| serde_json::json!({
        "plan_name": r.try_get::<String, _>("plan_name").unwrap_or_default(),
        "school_count": r.try_get::<i64, _>("school_count").unwrap_or(0),
        "total_students": r.try_get::<i64, _>("total_students").unwrap_or(0)
    }))
    .collect();
    
    // Status distribution
    let status_distribution: Vec<serde_json::Value> = sqlx::query(
        r#"
        SELECT 
            subscription_status as status,
            COUNT(*) as count
        FROM saas_schools
        GROUP BY subscription_status
        ORDER BY count DESC
        "#
    )
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .into_iter()
    .map(|r| serde_json::json!({
        "status": r.try_get::<String, _>("status").unwrap_or_default(),
        "count": r.try_get::<i64, _>("count").unwrap_or(0)
    }))
    .collect();
    
    // Churn rate (schools that cancelled this month)
    let now = Utc::now();
    let start_of_month = Utc.with_ymd_and_hms(now.year(), now.month(), 1, 0, 0, 0).unwrap();
    
    let churned_this_month: i64 = sqlx::query_scalar(
        "SELECT COUNT(*) FROM subscription_events WHERE event_type = 'subscription_cancelled' AND created_at >= $1"
    )
    .bind(start_of_month)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    
    let total_active: i64 = sqlx::query_scalar(
        "SELECT COUNT(*) FROM saas_schools WHERE subscription_status IN ('active', 'trial')"
    )
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    
    let churn_rate = if total_active > 0 {
        (churned_this_month as f64 / total_active as f64) * 100.0
    } else {
        0.0
    };
    
    Ok(Json(serde_json::json!({
        "plan_distribution": plan_distribution,
        "status_distribution": status_distribution,
        "churn_rate": churn_rate,
        "churned_this_month": churned_this_month,
        "total_active": total_active
    })))
}

/// Get Recent Schools
/// 
/// GET /saas/dashboard/recent-schools
/// 
/// Returns the most recently registered schools
pub async fn get_recent_schools(
    State(state): State<Arc<AppState>>,
) -> Result<Json<Vec<SchoolResponse>>, StatusCode> {
    let rows = sqlx::query(
        r#"
        SELECT 
            s.id, s.subdomain, s.custom_domain, s.name, s.code, s.email,
            s.phone, s.logo_url, 
            s.subscription_status as "subscription_status!: SubscriptionStatus",
            s.trial_ends_at,
            s.current_students_count, s.current_staff_count,
            s.is_active, s.created_at
        FROM saas_schools s
        ORDER BY s.created_at DESC
        LIMIT 10
        "#
    )
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    let response: Vec<SchoolResponse> = rows.into_iter().map(|s| SchoolResponse {
        id: s.try_get("id").unwrap_or_default(),
        subdomain: s.try_get("subdomain").unwrap_or_default(),
        custom_domain: s.try_get("custom_domain").unwrap_or_default(),
        name: s.try_get("name").unwrap_or_default(),
        code: s.try_get("code").unwrap_or_default(),
        email: s.try_get("email").unwrap_or_default(),
        phone: s.try_get("phone").unwrap_or_default(),
        logo_url: s.try_get("logo_url").unwrap_or_default(),
        plan_id: s.try_get("plan_id").ok(),
        plan_name: None,
        subscription_status: s.try_get("subscription_status").unwrap_or_default(),
        trial_ends_at: s.try_get("trial_ends_at").unwrap_or_default(),
        current_students_count: s.try_get::<i32, _>("current_students_count").unwrap_or(0),
        current_staff_count: s.try_get::<i32, _>("current_staff_count").unwrap_or(0),
        is_active: s.try_get::<bool, _>("is_active").unwrap_or(true),
        created_at: s.try_get::<chrono::DateTime<Utc>, _>("created_at").unwrap_or_else(|_| Utc::now()),
    }).collect();

    Ok(Json(response))
}

/// Get Recent Support Tickets
/// 
/// GET /saas/dashboard/recent-tickets
/// 
/// Returns the most recent support tickets
pub async fn get_recent_tickets(
    State(state): State<Arc<AppState>>,
) -> Result<Json<Vec<serde_json::Value>>, StatusCode> {
    let rows = sqlx::query(
        r#"
        SELECT 
            t.id, t.ticket_number, t.subject, t.category, t.priority, t.status,
            t.created_at, s.name as school_name
        FROM support_tickets t
        JOIN saas_schools s ON t.school_id = s.id
        ORDER BY t.created_at DESC
        LIMIT 10
        "#
    )
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    let response: Vec<serde_json::Value> = rows.into_iter().map(|t| {
        serde_json::json!({
            "id": t.try_get::<uuid::Uuid, _>("id").unwrap_or_default(),
            "ticket_number": t.try_get::<String, _>("ticket_number").unwrap_or_default(),
            "subject": t.try_get::<String, _>("subject").unwrap_or_default(),
            "category": t.try_get::<String, _>("category").unwrap_or_default(),
            "priority": t.try_get::<String, _>("priority").unwrap_or_default(),
            "status": t.try_get::<String, _>("status").unwrap_or_default(),
            "created_at": t.try_get::<chrono::DateTime<Utc>, _>("created_at").unwrap_or_else(|_| Utc::now()),
            "school_name": t.try_get::<String, _>("school_name").unwrap_or_default(),
        })
    }).collect();

    Ok(Json(response))
}

// ============================================================================
// Churn Prediction Analytics
// ============================================================================

/// Calculate churn rate for a given period
/// 
/// Formula: (canceled_in_period / total_active_at_start) * 100
async fn calculate_churn_rate(
    state: &Arc<AppState>,
    months_back: i64,
) -> Result<ChurnRateMetrics, StatusCode> {
    let now = Utc::now();
    let start_of_current_month = Utc.with_ymd_and_hms(now.year(), now.month(), 1, 0, 0, 0).unwrap();
    let start_of_target_month = start_of_current_month - Duration::days(months_back * 30);
    let end_of_target_month = start_of_target_month + Duration::days(30);

    // Get total active schools at the start of the target month
    let total_active_at_start: i64 = sqlx::query_scalar(
        r#"
        SELECT COUNT(*) FROM saas_schools 
        WHERE is_active = true 
        AND created_at < $1
        AND (subscription_status IN ('active', 'trial') 
             OR (subscription_status = 'cancelled' AND updated_at >= $1))
        "#
    )
    .bind(start_of_target_month)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    // Get schools that cancelled during the target month
    let cancelled_in_period: i64 = sqlx::query_scalar(
        r#"
        SELECT COUNT(*) FROM subscription_events 
        WHERE event_type = 'subscription_cancelled' 
        AND created_at >= $1 
        AND created_at < $2
        "#
    )
    .bind(start_of_target_month)
    .bind(end_of_target_month)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    // Calculate churn rate
    let churn_rate = if total_active_at_start > 0 {
        (cancelled_in_period as f64 / total_active_at_start as f64) * 100.0
    } else {
        0.0
    };

    Ok(ChurnRateMetrics {
        period_start: start_of_target_month,
        period_end: end_of_target_month,
        total_active_at_start,
        cancelled_in_period,
        churn_rate,
    })
}

/// Churn rate metrics structure
#[derive(Debug, serde::Serialize)]
struct ChurnRateMetrics {
    period_start: chrono::DateTime<Utc>,
    period_end: chrono::DateTime<Utc>,
    total_active_at_start: i64,
    cancelled_in_period: i64,
    churn_rate: f64,
}

/// Risk factors for identifying at-risk schools
#[derive(Debug, serde::Serialize)]
struct SchoolRiskFactors {
    late_payment_days: Option<i64>,
    student_count_drop_percentage: Option<f64>,
    recent_ticket_count: i64,
    has_critical_tickets: bool,
}

/// At-risk school information
#[derive(Debug, serde::Serialize)]
struct AtRiskSchool {
    school_id: uuid::Uuid,
    school_name: String,
    subdomain: String,
    risk_score: i32, // 0-100, higher is more at risk
    risk_level: String, // "low", "medium", "high", "critical"
    risk_factors: SchoolRiskFactors,
    subscription_status: String,
    last_payment_date: Option<chrono::DateTime<Utc>>,
}

/// Identify at-risk schools based on multiple factors
async fn identify_at_risk_schools(
    state: &Arc<AppState>,
    limit: i64,
) -> Result<Vec<AtRiskSchool>, StatusCode> {
    let now = Utc::now();
    let seven_days_ago = now - Duration::days(7);
    let thirty_days_ago = now - Duration::days(30);

    // Query to identify schools with risk factors
    let rows = sqlx::query(r#"
        WITH school_risks AS (
            SELECT 
                s.id as school_id,
                s.name as school_name,
                s.subdomain,
                s.subscription_status::text as subscription_status,
                s.current_students_count,
                s.created_at,
                -- Late payment calculation
                (
                    SELECT MAX(p.paid_at)
                    FROM saas_payments p
                    WHERE p.school_id = s.id AND p.status = 'completed'
                ) as last_payment_date,
                -- Recent ticket count
                (
                    SELECT COUNT(*)
                    FROM support_tickets t
                    WHERE t.school_id = s.id AND t.created_at >= $1
                ) as recent_ticket_count,
                -- Critical ticket count (high/urgent priority, not resolved)
                (
                    SELECT COUNT(*)
                    FROM support_tickets t
                    WHERE t.school_id = s.id 
                    AND t.priority IN ('high', 'urgent')
                    AND t.status NOT IN ('resolved', 'closed')
                ) as critical_ticket_count,
                -- Unpaid invoices older than 7 days
                (
                    SELECT COUNT(*)
                    FROM saas_invoices i
                    WHERE i.school_id = s.id
                    AND i.status = 'unpaid'
                    AND i.due_date < $2::date
                ) as overdue_invoice_count,
                -- Oldest overdue invoice days
                (
                    SELECT EXTRACT(DAY FROM $2::timestamp - MIN(i.due_date)::timestamp)::integer
                    FROM saas_invoices i
                    WHERE i.school_id = s.id
                    AND i.status = 'unpaid'
                    AND i.due_date < $2::date
                ) as days_overdue
            FROM saas_schools s
            WHERE s.is_active = true
            AND s.subscription_status IN ('active', 'trial')
        )
        SELECT 
            school_id,
            school_name,
            subdomain,
            subscription_status,
            last_payment_date,
            COALESCE(recent_ticket_count, 0) as recent_ticket_count,
            COALESCE(critical_ticket_count, 0) as critical_ticket_count,
            COALESCE(overdue_invoice_count, 0) as overdue_invoice_count,
            days_overdue
        FROM school_risks
        WHERE 
            overdue_invoice_count > 0
            OR critical_ticket_count > 0
            OR (recent_ticket_count >= 3)
        ORDER BY 
            (COALESCE(overdue_invoice_count, 0) * 30 + 
             COALESCE(critical_ticket_count, 0) * 20 + 
             COALESCE(recent_ticket_count, 0) * 5) DESC
        LIMIT $3
        "#)
    .bind(thirty_days_ago)
    .bind(seven_days_ago.naive_utc().date())
    .bind(limit)
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    let mut at_risk_schools = Vec::new();

    for row in rows {
        // Calculate risk score (0-100)
        let mut risk_score = 0i32;
        
        // Late payment factor (max 40 points)
        let late_payment_days = row.try_get::<i32, _>("days_overdue").ok().map(|d| d as i64);
        if let Some(days) = late_payment_days {
            if days > 30 {
                risk_score += 40;
            } else if days > 14 {
                risk_score += 30;
            } else if days > 7 {
                risk_score += 20;
            } else {
                risk_score += 10;
            }
        }

        // Support ticket factor (max 30 points)
        let recent_ticket_count = row.try_get::<i64, _>("recent_ticket_count").unwrap_or(0);
        if row.try_get::<i64, _>("critical_ticket_count").unwrap_or(0) > 0 {
            risk_score += 30;
        } else if recent_ticket_count >= 5 {
            risk_score += 25;
        } else if recent_ticket_count >= 3 {
            risk_score += 15;
        }

        // Determine risk level
        let risk_level = if risk_score >= 60 {
            "critical"
        } else if risk_score >= 40 {
            "high"
        } else if risk_score >= 20 {
            "medium"
        } else {
            "low"
        };

        let risk_factors = SchoolRiskFactors {
            late_payment_days,
            student_count_drop_percentage: None, // Would need historical data
            recent_ticket_count,
            has_critical_tickets: row.try_get::<i64, _>("critical_ticket_count").unwrap_or(0) > 0,
        };

        at_risk_schools.push(AtRiskSchool {
            school_id: row.try_get("school_id").unwrap_or_default(),
            school_name: row.try_get("school_name").unwrap_or_default(),
            subdomain: row.try_get("subdomain").unwrap_or_default(),
            risk_score: risk_score.min(100),
            risk_level: risk_level.to_string(),
            risk_factors,
            subscription_status: row.try_get("subscription_status").unwrap_or_default(),
            last_payment_date: row.try_get("last_payment_date").unwrap_or_default(),
        });
    }

    Ok(at_risk_schools)
}

/// Get Churn Metrics
/// 
/// GET /saas/dashboard/churn-metrics
/// 
/// Returns comprehensive churn analytics including:
/// - Current churn rate
/// - Historical churn trends
/// - At-risk schools prediction
/// - Risk factors breakdown
pub async fn get_churn_metrics(
    State(state): State<Arc<AppState>>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    // Calculate current month churn rate
    let current_month_churn = calculate_churn_rate(&state, 0).await?;
    
    // Calculate last month churn rate
    let last_month_churn = calculate_churn_rate(&state, 1).await?;
    
    // Get at-risk schools
    let at_risk_schools = identify_at_risk_schools(&state, 20).await?;

    // Calculate risk distribution
    let critical_count = at_risk_schools.iter().filter(|s| s.risk_level == "critical").count() as i64;
    let high_count = at_risk_schools.iter().filter(|s| s.risk_level == "high").count() as i64;
    let medium_count = at_risk_schools.iter().filter(|s| s.risk_level == "medium").count() as i64;
    let low_count = at_risk_schools.iter().filter(|s| s.risk_level == "low").count() as i64;

    // Get churn reasons if available (from subscription_events metadata)
    let churn_reasons: Vec<serde_json::Value> = sqlx::query(
        r#"
        SELECT 
            metadata->>'reason' as reason,
            COUNT(*) as count
        FROM subscription_events
        WHERE event_type = 'subscription_cancelled'
        AND created_at >= NOW() - INTERVAL '3 months'
        AND metadata->>'reason' IS NOT NULL
        GROUP BY metadata->>'reason'
        ORDER BY count DESC
        LIMIT 5
        "#
    )
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .into_iter()
    .map(|r| serde_json::json!({
        "reason": r.try_get::<String, _>("reason").unwrap_or_default(),
        "count": r.try_get::<i64, _>("count").unwrap_or(0)
    }))
    .collect();

    Ok(Json(serde_json::json!({
        "summary": {
            "current_churn_rate": current_month_churn.churn_rate,
            "last_month_churn_rate": last_month_churn.churn_rate,
            "churn_rate_change": current_month_churn.churn_rate - last_month_churn.churn_rate,
            "total_active_schools": current_month_churn.total_active_at_start,
            "cancelled_this_month": current_month_churn.cancelled_in_period,
            "cancelled_last_month": last_month_churn.cancelled_in_period,
            "at_risk_schools_count": at_risk_schools.len(),
            "predicted_churn_risk": if critical_count > 0 { "high" } else if high_count > 3 { "elevated" } else { "normal" },
        },
        "churn_history": {
            "current_month": current_month_churn,
            "last_month": last_month_churn,
        },
        "at_risk_schools": at_risk_schools,
        "risk_distribution": {
            "critical": critical_count,
            "high": high_count,
            "medium": medium_count,
            "low": low_count,
        },
        "churn_reasons": churn_reasons,
        "recommendations": generate_churn_recommendations(&at_risk_schools),
    })))
}

/// Generate recommendations based on at-risk schools analysis
fn generate_churn_recommendations(at_risk_schools: &[AtRiskSchool]) -> Vec<String> {
    let mut recommendations = Vec::new();
    
    let critical_count = at_risk_schools.iter().filter(|s| s.risk_level == "critical").count();
    let high_count = at_risk_schools.iter().filter(|s| s.risk_level == "high").count();
    let with_payment_issues = at_risk_schools.iter().filter(|s| s.risk_factors.late_payment_days.is_some()).count();
    let with_ticket_issues = at_risk_schools.iter().filter(|s| s.risk_factors.has_critical_tickets).count();

    if critical_count > 0 {
        recommendations.push(format!(
            "Immediate attention required: {} school(s) at critical risk of churning. Contact them today.",
            critical_count
        ));
    }

    if high_count >= 3 {
        recommendations.push(format!(
            "High priority: {} schools showing high churn risk. Schedule retention calls this week.",
            high_count
        ));
    }

    if with_payment_issues > 0 {
        recommendations.push(format!(
            "Payment issues detected in {} school(s). Consider offering payment plans or reminders.",
            with_payment_issues
        ));
    }

    if with_ticket_issues > 0 {
        recommendations.push(format!(
            "Support issues detected in {} school(s). Escalate critical tickets and follow up on resolutions.",
            with_ticket_issues
        ));
    }

    if recommendations.is_empty() && !at_risk_schools.is_empty() {
        recommendations.push("Monitor at-risk schools closely and proactively engage with them.".to_string());
    } else if at_risk_schools.is_empty() {
        recommendations.push("No schools currently at risk. Continue regular customer success activities.".to_string());
    }

    recommendations
}
