//! Tenant Features Endpoint
//!
//! Provides endpoints for the frontend to query which modules/features
//! are enabled for the current tenant, along with plan info, communication
//! config, and usage quotas.

use axum::{
    extract::State,
    http::StatusCode,
    Extension, Json,
};
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::sync::Arc;
use tracing::error;
use uuid::Uuid;

use crate::middleware::auth::AuthUser;
use crate::middleware::feature_flags::{resolve_module_access, resolve_module_access_with_source};
use crate::AppState;

// ============================================================================
// GET /api/v1/tenant/features
// ============================================================================

/// GET /api/v1/tenant/features
///
/// Returns the current tenant's plan info, enabled modules, communication
/// config, and usage quotas. The frontend uses this to conditionally render
/// features in the UI.
///
/// ## Response Example
/// ```json
/// {
///   "plan": { "name": "Growth", "tier_level": 2, "slug": "growth" },
///   "modules": { "students": true, "online_exams": false, ... },
///   "communication": { "sms_type": "generic", "whatsapp_type": "generic", ... },
///   "quotas": { "max_students": 2000, "current_students": 450, ... }
/// }
/// ```
pub async fn get_tenant_features(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let tenant_id = Uuid::parse_str(&auth.tenant_id).map_err(|_| StatusCode::BAD_REQUEST)?;

    // 1. Fetch plan info for this school
    let plan_info: Option<PlanInfo> = sqlx::query_as(
        "SELECT p.name, p.slug, p.tier_level,
                p.sms_type, p.whatsapp_type,
                p.max_students, p.max_staff, p.max_campuses,
                p.max_sms_per_month, p.max_whatsapp_per_month
         FROM saas_plans p
         JOIN saas_schools s ON s.plan_id = p.id
         WHERE s.id = $1"
    )
    .bind(tenant_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|e| {
        error!("Failed to fetch plan info for tenant {}: {}", tenant_id, e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    let plan = plan_info.unwrap_or_default();

    // 2. Fetch all active modules and resolve access for each
    let all_modules: Vec<(String,)> = sqlx::query_as(
        "SELECT code FROM saas_modules WHERE is_active = true ORDER BY display_order, code"
    )
    .fetch_all(&state.db)
    .await
    .map_err(|e| {
        error!("Failed to fetch modules: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    let mut modules_map: HashMap<String, serde_json::Value> = HashMap::new();
    for (code,) in &all_modules {
        let (allowed, source) = resolve_module_access_with_source(&state.db, tenant_id, code)
            .await
            .unwrap_or((false, "none".to_string()));
        modules_map.insert(code.clone(), serde_json::json!({
            "enabled": allowed,
            "source": source,
        }));
    }

    // 3. Fetch communication config
    let comm: Option<CommConfig> = sqlx::query_as(
        "SELECT sms_monthly_limit, sms_used_this_month,
                whatsapp_monthly_limit, whatsapp_used_this_month
         FROM communication_configs
         WHERE school_id = $1"
    )
    .bind(tenant_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|e| {
        error!("Failed to fetch communication config: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    let comm = comm.unwrap_or_default();

    // 4. Fetch current usage counts
    let usage: Option<UsageCounts> = sqlx::query_as(
        "SELECT current_students_count, current_staff_count, current_campuses_count
         FROM saas_schools WHERE id = $1"
    )
    .bind(tenant_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|e| {
        error!("Failed to fetch usage counts: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    let usage = usage.unwrap_or_default();

    // 5. Build response
    let response = serde_json::json!({
        "plan": {
            "name": plan.name,
            "tier_level": plan.tier_level,
            "slug": plan.slug,
        },
        "modules": modules_map,
        "communication": {
            "sms_type": plan.sms_type,
            "whatsapp_type": plan.whatsapp_type,
            "sms_remaining": plan.max_sms_per_month.saturating_sub(comm.sms_used_this_month),
            "whatsapp_remaining": plan.max_whatsapp_per_month.saturating_sub(comm.whatsapp_used_this_month),
        },
        "quotas": {
            "max_students": plan.max_students,
            "max_staff": plan.max_staff,
            "max_campuses": plan.max_campuses,
            "current_students": usage.current_students_count,
            "current_staff": usage.current_staff_count,
            "current_campuses": usage.current_campuses_count,
        },
    });

    Ok(Json(response))
}

// ============================================================================
// POST /api/v1/tenant/features/check
// ============================================================================

#[derive(Debug, Deserialize)]
pub struct CheckFeaturesRequest {
    pub modules: Vec<String>,
}

/// POST /api/v1/tenant/features/check
///
/// Quick check for specific features. The frontend can batch-check multiple
/// module keys in a single request.
///
/// ## Request
/// ```json
/// { "modules": ["online_exams", "ai_reports", "sms_alerts"] }
/// ```
///
/// ## Response
/// ```json
/// { "online_exams": false, "ai_reports": false, "sms_alerts": true }
/// ```
pub async fn check_tenant_features(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(body): Json<CheckFeaturesRequest>,
) -> Result<Json<HashMap<String, bool>>, StatusCode> {
    let tenant_id = Uuid::parse_str(&auth.tenant_id).map_err(|_| StatusCode::BAD_REQUEST)?;

    let mut result: HashMap<String, bool> = HashMap::new();

    for module_key in &body.modules {
        let allowed = resolve_module_access(&state.db, tenant_id, module_key)
            .await
            .unwrap_or(false);
        result.insert(module_key.clone(), allowed);
    }

    Ok(Json(result))
}

// ============================================================================
// Internal query structs
// ============================================================================

#[derive(Debug, sqlx::FromRow)]
struct PlanInfo {
    name: String,
    slug: String,
    tier_level: Option<i32>,
    sms_type: Option<String>,
    whatsapp_type: Option<String>,
    max_students: Option<i32>,
    max_staff: Option<i32>,
    max_campuses: Option<i32>,
    max_sms_per_month: i32,
    max_whatsapp_per_month: i32,
}

impl Default for PlanInfo {
    fn default() -> Self {
        Self {
            name: "Free".to_string(),
            slug: "free".to_string(),
            tier_level: Some(0),
            sms_type: Some("none".to_string()),
            whatsapp_type: Some("none".to_string()),
            max_students: Some(100),
            max_staff: Some(10),
            max_campuses: Some(1),
            max_sms_per_month: 0,
            max_whatsapp_per_month: 0,
        }
    }
}

#[derive(Debug, sqlx::FromRow, Default)]
struct CommConfig {
    sms_monthly_limit: i32,
    sms_used_this_month: i32,
    whatsapp_monthly_limit: i32,
    whatsapp_used_this_month: i32,
}

#[derive(Debug, sqlx::FromRow, Default)]
struct UsageCounts {
    current_students_count: i32,
    current_staff_count: i32,
    current_campuses_count: i32,
}
