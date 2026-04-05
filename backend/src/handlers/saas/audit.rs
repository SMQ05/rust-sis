//! SaaS Audit Logging Handlers
//!
//! Comprehensive audit logging for SaaS Owner (super-admin) to track
//! all administrative actions across all schools/tenants.

use std::sync::Arc;
use axum::{
    extract::{State, Path, Query},
    http::StatusCode,
    Json,
};
use chrono::{DateTime, Duration, Utc};
use serde::Deserialize;
use sqlx::Row;
use tracing::{error, info, instrument};
use uuid::Uuid;

use crate::{
    handlers::saas::models::{
        AuditLogResponse, AuditLogDetailResponse, AuditSummaryResponse,
        AuditLogQuery, AuditSummaryQuery, ActionCount, DateCount, TenantCount,
    },
    AppState,
};

/// List all audit logs across all schools/tenants
///
/// GET /saas/audit-logs
#[instrument(skip(state))]
pub async fn list_audit_logs(
    State(state): State<Arc<AppState>>,
    Query(params): Query<AuditLogQuery>,
) -> Result<Json<Vec<AuditLogResponse>>, StatusCode> {
    info!("Fetching SaaS audit logs");

    let limit = params.limit.unwrap_or(50).clamp(1, 100) as i64;
    let offset = ((params.page.unwrap_or(1) - 1) * params.limit.unwrap_or(50) as i32) as i64;

    let from_date = params.from_date.unwrap_or_else(|| Utc::now() - Duration::days(30));
    let to_date = params.to_date.unwrap_or_else(|| Utc::now());

    // Execute query
    let query = sqlx::query(
        r#"
        SELECT 
            at.id,
            at.action,
            at.entity_type,
            at.entity_id,
            at.performed_at,
            at.ip_address,
            at.user_agent,
            at.reason,
            at.old_values,
            at.new_values,
            COALESCE(s.name, 'System') as school_name,
            s.id as school_id,
            COALESCE(sa.email, 'system') as actor_email,
            COALESCE(sa.full_name, 'System') as actor_name
        FROM audit_trail at
        LEFT JOIN saas_schools s ON at.entity_id = s.id::text AND at.entity_type = 'school'
        LEFT JOIN saas_super_admins sa ON at.performed_by = sa.id
        WHERE at.performed_at >= $1 
          AND at.performed_at <= $2
          AND ($3::text IS NULL OR at.action = $3)
          AND ($4::text IS NULL OR at.entity_type = $4)
          AND ($5::uuid IS NULL OR s.id = $5)
          AND ($6::text IS NULL OR 
               (LOWER(sa.email) ILIKE $6 OR 
                LOWER(s.name) ILIKE $6 OR 
                LOWER(at.reason) ILIKE $6))
        ORDER BY at.performed_at DESC
        LIMIT $7 OFFSET $8
        "#
    )
    .bind(from_date)
    .bind(to_date)
    .bind(&params.action)
    .bind(&params.entity_type)
    .bind(&params.tenant_id)
    .bind(params.search.as_ref().map(|s| format!("%{}%", s.to_lowercase())))
    .bind(limit)
    .bind(offset);

    let rows = query.fetch_all(&state.db).await.map_err(|e| {
        error!("Database error fetching audit logs: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    let logs: Vec<AuditLogResponse> = rows.iter().map(|row| {
        let actor: String = row.try_get("actor_email").unwrap_or_else(|_| "system".to_string());
        let action: String = row.try_get("action").unwrap_or_default();
        let entity_type: String = row.try_get("entity_type").unwrap_or_default();
        let reason: Option<String> = row.try_get("reason").ok();
        
        let detail = build_audit_detail(&action, &entity_type, &reason);

        AuditLogResponse {
            id: format!("AL-{}", row.try_get::<Uuid, _>("id").unwrap_or_default().to_string().split('-').next().unwrap_or("").to_uppercase()),
            timestamp: row.try_get::<DateTime<Utc>, _>("performed_at").unwrap_or_else(|_| Utc::now()),
            actor,
            action: format!("{}.{}", entity_type.to_lowercase(), action),
            tenant: row.try_get("school_name").unwrap_or_else(|_| "System".to_string()),
            target: row.try_get::<Option<String>, _>("entity_id").unwrap_or(None).unwrap_or_default(),
            ip: match row.try_get::<Option<std::net::IpAddr>, _>("ip_address") {
                Ok(Some(ip)) => ip.to_string(),
                _ => "—".to_string(),
            },
            detail,
        }
    }).collect();

    info!("Successfully fetched {} audit logs", logs.len());
    Ok(Json(logs))
}

/// Get specific audit log detail
///
/// GET /saas/audit-logs/{id}
#[instrument(skip(state))]
pub async fn get_audit_log_detail(
    State(state): State<Arc<AppState>>,
    Path(id): Path<Uuid>,
) -> Result<Json<AuditLogDetailResponse>, StatusCode> {
    info!("Fetching audit log detail for id: {}", id);

    let row = sqlx::query(
        r#"
        SELECT 
            at.id,
            at.action,
            at.entity_type,
            at.entity_id,
            at.performed_at,
            at.performed_by,
            at.ip_address,
            at.user_agent,
            at.session_id,
            at.reason,
            at.old_values,
            at.new_values,
            COALESCE(s.name, 'System') as school_name,
            s.id as school_id,
            COALESCE(sa.email, 'system') as actor_email,
            COALESCE(sa.full_name, 'System') as actor_name,
            CASE WHEN sa.id IS NOT NULL THEN 'super_admin' ELSE 'system' END as actor_type
        FROM audit_trail at
        LEFT JOIN saas_schools s ON at.entity_id = s.id::text AND at.entity_type = 'school'
        LEFT JOIN saas_super_admins sa ON at.performed_by = sa.id
        WHERE at.id = $1
        "#
    )
    .bind(id)
    .fetch_optional(&state.db)
    .await
    .map_err(|e| {
        error!("Database error fetching audit log detail: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    let row = row.ok_or(StatusCode::NOT_FOUND)?;

    let action: String = row.try_get("action").unwrap_or_default();
    let entity_type: String = row.try_get("entity_type").unwrap_or_default();
    let reason: Option<String> = row.try_get("reason").ok();
    let detail = build_audit_detail(&action, &entity_type, &reason);

    let response = AuditLogDetailResponse {
        id: format!("AL-{}", row.try_get::<Uuid, _>("id").unwrap_or_default().to_string().split('-').next().unwrap_or("").to_uppercase()),
        timestamp: row.try_get::<DateTime<Utc>, _>("performed_at").unwrap_or_else(|_| Utc::now()),
        actor: row.try_get::<String, _>("actor_email").unwrap_or_else(|_| "system".to_string()),
        actor_id: row.try_get::<Option<Uuid>, _>("performed_by").unwrap_or(None),
        actor_type: row.try_get("actor_type").unwrap_or_else(|_| "system".to_string()),
        action: format!("{}.{}", entity_type.to_lowercase(), action),
        entity_type,
        entity_id: row.try_get::<Option<String>, _>("entity_id").unwrap_or(None),
        tenant: row.try_get("school_name").unwrap_or_else(|_| "System".to_string()),
        tenant_id: row.try_get::<Option<Uuid>, _>("school_id").unwrap_or(None),
        ip_address: match row.try_get::<Option<std::net::IpAddr>, _>("ip_address") {
                Ok(Some(ip)) => Some(ip.to_string()),
                _ => None,
            },
        user_agent: row.try_get::<Option<String>, _>("user_agent").unwrap_or(None),
        detail,
        old_values: row.try_get::<Option<serde_json::Value>, _>("old_values").unwrap_or(None),
        new_values: row.try_get::<Option<serde_json::Value>, _>("new_values").unwrap_or(None),
        reason,
    };

    Ok(Json(response))
}

/// Get audit summary stats
///
/// GET /saas/audit-logs/summary
#[instrument(skip(state))]
pub async fn get_audit_summary(
    State(state): State<Arc<AppState>>,
    Query(params): Query<AuditSummaryQuery>,
) -> Result<Json<AuditSummaryResponse>, StatusCode> {
    info!("Fetching audit summary");

    let from_date = params.from_date.unwrap_or_else(|| Utc::now() - Duration::days(30));
    let to_date = params.to_date.unwrap_or_else(|| Utc::now());

    // Total logs count
    let total_logs: i64 = sqlx::query_scalar(
        "SELECT COUNT(*) FROM audit_trail WHERE performed_at >= $1 AND performed_at <= $2"
    )
    .bind(from_date)
    .bind(to_date)
    .fetch_one(&state.db)
    .await
    .map_err(|e| {
        error!("Database error counting audit logs: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    // Logs by action
    let action_rows = sqlx::query(
        r#"
        SELECT 
            CONCAT(entity_type, '.', action) as action,
            COUNT(*) as count
        FROM audit_trail 
        WHERE performed_at >= $1 AND performed_at <= $2
        GROUP BY entity_type, action
        ORDER BY count DESC
        LIMIT 10
        "#
    )
    .bind(from_date)
    .bind(to_date)
    .fetch_all(&state.db)
    .await
    .map_err(|e| {
        error!("Database error fetching action counts: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    let logs_by_action: Vec<ActionCount> = action_rows.iter()
        .map(|r| ActionCount {
            action: r.try_get("action").unwrap_or_default(),
            count: r.try_get::<i64, _>("count").unwrap_or(0),
        })
        .collect();

    // Logs by date
    let date_rows = sqlx::query(
        r#"
        SELECT 
            DATE(performed_at) as date,
            COUNT(*) as count
        FROM audit_trail 
        WHERE performed_at >= $1 AND performed_at <= $2
        GROUP BY DATE(performed_at)
        ORDER BY date
        "#
    )
    .bind(from_date)
    .bind(to_date)
    .fetch_all(&state.db)
    .await
    .map_err(|e| {
        error!("Database error fetching date counts: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    let logs_by_date: Vec<DateCount> = date_rows.iter()
        .map(|r| DateCount {
            date: r.try_get::<chrono::NaiveDate, _>("date").ok().map(|d| d.to_string()).unwrap_or_default(),
            count: r.try_get::<i64, _>("count").unwrap_or(0),
        })
        .collect();

    // Logs by tenant
    let tenant_rows = sqlx::query(
        r#"
        SELECT 
            s.id as school_id,
            COALESCE(s.name, 'System') as tenant_name,
            COUNT(*) as count
        FROM audit_trail at
        LEFT JOIN saas_schools s ON at.entity_id = s.id::text AND at.entity_type = 'school'
        WHERE at.performed_at >= $1 AND at.performed_at <= $2
        GROUP BY s.id, s.name
        ORDER BY count DESC
        LIMIT 10
        "#
    )
    .bind(from_date)
    .bind(to_date)
    .fetch_all(&state.db)
    .await
    .map_err(|e| {
        error!("Database error fetching tenant counts: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    let logs_by_tenant: Vec<TenantCount> = tenant_rows.iter()
        .map(|r| TenantCount {
            tenant_id: r.try_get::<Option<Uuid>, _>("school_id").unwrap_or(None),
            tenant_name: r.try_get("tenant_name").unwrap_or_else(|_| "System".to_string()),
            count: r.try_get::<i64, _>("count").unwrap_or(0),
        })
        .collect();

    // Recent activity (last 10 logs)
    let recent_rows = sqlx::query(
        r#"
        SELECT 
            at.id,
            at.action,
            at.entity_type,
            at.entity_id,
            at.performed_at,
            at.ip_address,
            at.reason,
            COALESCE(s.name, 'System') as school_name,
            COALESCE(sa.email, 'system') as actor_email
        FROM audit_trail at
        LEFT JOIN saas_schools s ON at.entity_id = s.id::text AND at.entity_type = 'school'
        LEFT JOIN saas_super_admins sa ON at.performed_by = sa.id
        WHERE at.performed_at >= $1 AND at.performed_at <= $2
        ORDER BY at.performed_at DESC
        LIMIT 10
        "#
    )
    .bind(from_date)
    .bind(to_date)
    .fetch_all(&state.db)
    .await
    .map_err(|e| {
        error!("Database error fetching recent activity: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    let recent_activity: Vec<AuditLogResponse> = recent_rows.iter().map(|row| {
        let actor: String = row.try_get("actor_email").unwrap_or_else(|_| "system".to_string());
        let action: String = row.try_get("action").unwrap_or_default();
        let entity_type: String = row.try_get("entity_type").unwrap_or_default();
        let reason: Option<String> = row.try_get("reason").ok();
        
        let detail = build_audit_detail(&action, &entity_type, &reason);

        AuditLogResponse {
            id: format!("AL-{}", row.try_get::<Uuid, _>("id").unwrap_or_default().to_string().split('-').next().unwrap_or("").to_uppercase()),
            timestamp: row.try_get::<DateTime<Utc>, _>("performed_at").unwrap_or_else(|_| Utc::now()),
            actor,
            action: format!("{}.{}", entity_type.to_lowercase(), action),
            tenant: row.try_get("school_name").unwrap_or_else(|_| "System".to_string()),
            target: row.try_get::<Option<String>, _>("entity_id").unwrap_or(None).unwrap_or_default(),
            ip: match row.try_get::<Option<std::net::IpAddr>, _>("ip_address") {
                Ok(Some(ip)) => ip.to_string(),
                _ => "—".to_string(),
            },
            detail,
        }
    }).collect();

    let response = AuditSummaryResponse {
        total_logs,
        logs_by_action,
        logs_by_date,
        logs_by_tenant,
        recent_activity,
    };

    Ok(Json(response))
}

/// Build human-readable audit detail from action, entity type and reason
fn build_audit_detail(action: &str, entity_type: &str, reason: &Option<String>) -> String {
    let base_detail = match (entity_type, action) {
        ("school", "create") => "New tenant created".to_string(),
        ("school", "update") => "Tenant configuration updated".to_string(),
        ("school", "delete") => "Tenant deleted".to_string(),
        ("school", "suspend") => "Tenant suspended".to_string(),
        ("school", "activate") => "Tenant activated".to_string(),
        ("subscription", "create") => "New subscription created".to_string(),
        ("subscription", "update") => "Subscription updated".to_string(),
        ("subscription", "cancel") => "Subscription cancelled".to_string(),
        ("subscription", "upgrade") => "Subscription upgraded".to_string(),
        ("payment_gateway", "update") => "Payment gateway configuration changed".to_string(),
        ("payment_gateway", "test") => "Payment gateway tested".to_string(),
        ("support_ticket", "create") => "Support ticket created".to_string(),
        ("support_ticket", "update") => "Support ticket updated".to_string(),
        ("support_ticket", "close") => "Support ticket closed".to_string(),
        ("feature_flag", "create") => "Feature flag created".to_string(),
        ("feature_flag", "update") => "Feature flag updated".to_string(),
        ("feature_flag", "toggle") => "Feature flag toggled".to_string(),
        ("user", "login") => "User logged in".to_string(),
        ("user", "logout") => "User logged out".to_string(),
        ("user", "password_reset") => "Password reset requested".to_string(),
        ("impersonation", "start") => "Impersonation session started".to_string(),
        ("impersonation", "end") => "Impersonation session ended".to_string(),
        ("backup", "complete") => "Backup completed".to_string(),
        ("system", "maintenance") => "System maintenance performed".to_string(),
        _ => format!("{} performed on {}", action, entity_type),
    };

    match reason {
        Some(r) if !r.is_empty() => format!("{} - {}", base_detail, r),
        _ => base_detail,
    }
}
