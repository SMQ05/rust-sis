//! Feature Flag & Module Enforcement Middleware
//!
//! Provides middleware that checks Redis-stored feature flags before allowing
//! access to feature-gated routes. Also provides module-based enforcement that
//! checks if a tenant's plan includes a specific module.
//!
//! ## Module Resolution Order
//! 1. Redis cache (`module:{module_key}:{tenant_id}`)
//! 2. `school_addons` — per-school add-on overrides
//! 3. `school_modules` — per-school module toggles
//! 4. `plan_modules` — plan→module mapping via `saas_modules.code`
//! 5. `saas_plans.modules` JSONB — legacy/fallback

use axum::{
    extract::{Request, State},
    http::StatusCode,
    middleware::Next,
    response::Response,
    Json,
};
use redis::AsyncCommands;
use serde::{Deserialize, Serialize};
use sqlx::PgPool;
use std::sync::Arc;
use tracing::{debug, error, warn};
use uuid::Uuid;

use super::auth::AuthUser;
use crate::AppState;

// ============================================================================
// Feature Flag Middleware (existing)
// ============================================================================

/// Create a feature-flag guard middleware closure.
///
/// Returns an async function compatible with `axum::middleware::from_fn_with_state`
/// that checks if `flag_key` is enabled for the requesting tenant before allowing
/// the request through.
///
/// # Usage in router
/// ```rust,ignore
/// use axum::middleware;
/// Router::new()
///     .route("/some-feature", get(handler))
///     .route_layer(middleware::from_fn_with_state(
///         state.clone(),
///         |state, req, next| require_feature_flag(state, req, next, "feature:ai_insights"),
///     ));
/// ```
pub async fn require_feature_flag(
    State(state): State<Arc<AppState>>,
    req: Request,
    next: Next,
    flag_key: &'static str,
) -> Result<Response, StatusCode> {
    // Extract tenant_id from auth context
    let tenant_id = req
        .extensions()
        .get::<AuthUser>()
        .map(|u| u.tenant_id.clone());

    let mut redis = state.redis.clone();

    if let Some(tid) = &tenant_id {
        // Check tenant-specific override first
        let tenant_key = format!("{flag_key}:{tid}");
        let tenant_val: Option<String> = redis.get(&tenant_key).await.ok().flatten();

        if let Some(v) = tenant_val {
            if v == "true" || v == "1" {
                debug!(flag = flag_key, tenant = tid, "Feature flag enabled (tenant override)");
                return Ok(next.run(req).await);
            } else {
                warn!(flag = flag_key, tenant = tid, "Feature flag disabled (tenant override)");
                return Err(StatusCode::FORBIDDEN);
            }
        }
    }

    // Check global flag
    let global_val: Option<String> = redis.get(flag_key).await.ok().flatten();
    match global_val {
        Some(v) if v == "true" || v == "1" || v == "all" => {
            debug!(flag = flag_key, "Feature flag enabled (global)");
            Ok(next.run(req).await)
        }
        Some(v) if v == "tenants" => {
            // "tenants" means only enabled for schools with explicit overrides
            // Since we already checked tenant override above and it wasn't found,
            // this tenant doesn't have the feature
            warn!(flag = flag_key, tenant = ?tenant_id, "Feature flag requires tenant override (not found)");
            Err(StatusCode::FORBIDDEN)
        }
        _ => {
            warn!(flag = flag_key, "Feature flag disabled (global)");
            Err(StatusCode::FORBIDDEN)
        }
    }
}

// ============================================================================
// Module-Based Enforcement Middleware (new)
// ============================================================================

/// Module-based enforcement middleware.
///
/// Checks if the tenant's plan includes the specified module.
///
/// **Resolution order:**
/// 1. Redis cache: `module:{module_key}:{tenant_id}` (TTL 5 min)
/// 2. `school_addons` WHERE school_id = tenant_id AND module_key AND is_enabled
/// 3. `school_modules` JOIN `saas_modules` WHERE school_id AND code = module_key
/// 4. `plan_modules` JOIN `saas_modules` JOIN `saas_schools` WHERE school_id
/// 5. `saas_plans.modules` JSONB fallback
///
/// # Usage in router
/// ```rust,ignore
/// use axum::middleware;
/// Router::new()
///     .route("/online-exams", get(handler))
///     .route_layer(middleware::from_fn_with_state(
///         state.clone(),
///         |state, req, next| require_module(state, req, next, "online_exams"),
///     ));
/// ```
pub async fn require_module(
    State(state): State<Arc<AppState>>,
    req: Request,
    next: Next,
    module_key: &'static str,
) -> Result<Response, StatusCode> {
    // 1. Extract tenant_id from AuthUser extension
    let auth_user = req
        .extensions()
        .get::<AuthUser>()
        .ok_or(StatusCode::UNAUTHORIZED)?;
    let tenant_id = &auth_user.tenant_id;

    // 2. Check Redis cache first
    let mut redis = state.redis.clone();
    let cache_key = format!("module:{module_key}:{tenant_id}");
    let cached: Option<String> = redis.get(&cache_key).await.ok().flatten();

    if let Some(v) = cached {
        if v == "1" || v == "true" {
            debug!(module = module_key, tenant = tenant_id, "Module allowed (cached)");
            return Ok(next.run(req).await);
        } else {
            debug!(module = module_key, tenant = tenant_id, "Module denied (cached)");
            return Err(StatusCode::FORBIDDEN);
        }
    }

    // 3. Not in Redis – resolve from DB
    let tenant_uuid = Uuid::parse_str(tenant_id).map_err(|_| {
        warn!(tenant = tenant_id, "Invalid tenant UUID in module check");
        StatusCode::BAD_REQUEST
    })?;

    let allowed = resolve_module_access(&state.db, tenant_uuid, module_key)
        .await
        .unwrap_or(false);

    // 4. Cache result in Redis for 5 minutes (300 seconds)
    let cache_val = if allowed { "1" } else { "0" };
    let _: Result<(), _> = redis
        .set_ex::<_, _, ()>(&cache_key, cache_val, 300)
        .await;

    // 5. Allow or deny
    if allowed {
        debug!(module = module_key, tenant = tenant_id, "Module allowed (DB lookup)");
        Ok(next.run(req).await)
    } else {
        warn!(module = module_key, tenant = tenant_id, "Module not included in plan");
        Err(StatusCode::FORBIDDEN)
    }
}

/// Resolve whether a school has access to a module by checking the DB layers.
///
/// Resolution order:
///   a. `school_addons` — per-school add-on override
///   b. `school_modules` JOIN `saas_modules` — per-school toggle
///   c. `plan_modules` JOIN `saas_modules` JOIN `saas_schools` — plan inclusion
///   d. `saas_plans.modules` JSONB — legacy fallback
pub async fn resolve_module_access(
    db: &PgPool,
    school_id: Uuid,
    module_key: &str,
) -> Result<bool, sqlx::Error> {
    // a. Check school_addons
    let addon: Option<(bool,)> = sqlx::query_as(
        "SELECT is_enabled FROM school_addons
         WHERE school_id = $1 AND module_key = $2
         AND (valid_until IS NULL OR valid_until > NOW())"
    )
    .bind(school_id)
    .bind(module_key)
    .fetch_optional(db)
    .await?;

    if let Some((enabled,)) = addon {
        return Ok(enabled);
    }

    // b. Check school_modules (per-school override via module FK)
    let school_mod: Option<(bool,)> = sqlx::query_as(
        "SELECT sm.is_enabled
         FROM school_modules sm
         JOIN saas_modules m ON m.id = sm.module_id
         WHERE sm.school_id = $1 AND m.code = $2"
    )
    .bind(school_id)
    .bind(module_key)
    .fetch_optional(db)
    .await?;

    if let Some((enabled,)) = school_mod {
        return Ok(enabled);
    }

    // c. Check plan_modules (plan-level inclusion)
    let plan_mod: Option<(bool,)> = sqlx::query_as(
        "SELECT pm.is_included
         FROM plan_modules pm
         JOIN saas_modules m ON m.id = pm.module_id
         JOIN saas_schools s ON s.plan_id = pm.plan_id
         WHERE s.id = $1 AND m.code = $2"
    )
    .bind(school_id)
    .bind(module_key)
    .fetch_optional(db)
    .await?;

    if let Some((included,)) = plan_mod {
        return Ok(included);
    }

    // d. Fallback: check saas_plans.modules JSONB
    //    The column may be a JSON array (["students", "classes", ...]) or
    //    a JSON object ({"students": true, ...}).  Handle both formats.
    let jsonb_check: Option<(bool,)> = sqlx::query_as(
        "SELECT CASE
                  WHEN jsonb_typeof(p.modules) = 'array'
                       THEN p.modules @> to_jsonb($2::text)
                  WHEN jsonb_typeof(p.modules) = 'object'
                       THEN COALESCE((p.modules->>$2)::boolean, false)
                  ELSE false
                END
         FROM saas_plans p
         JOIN saas_schools s ON s.plan_id = p.id
         WHERE s.id = $1"
    )
    .bind(school_id)
    .bind(module_key)
    .fetch_optional(db)
    .await?;

    Ok(jsonb_check.map(|(v,)| v).unwrap_or(false))
}

/// Same as `resolve_module_access` but also returns the source layer that
/// determined the result.  Used by the tenant-features endpoint so the
/// frontend can display *why* a module is enabled/disabled.
///
/// Returned source values: `"addon"`, `"school"`, `"plan"`, `"plan_json"`, `"none"`.
pub async fn resolve_module_access_with_source(
    db: &PgPool,
    school_id: Uuid,
    module_key: &str,
) -> Result<(bool, String), sqlx::Error> {
    // a. Check school_addons
    let addon: Option<(bool,)> = sqlx::query_as(
        "SELECT is_enabled FROM school_addons
         WHERE school_id = $1 AND module_key = $2
         AND (valid_until IS NULL OR valid_until > NOW())"
    )
    .bind(school_id)
    .bind(module_key)
    .fetch_optional(db)
    .await?;

    if let Some((enabled,)) = addon {
        return Ok((enabled, "addon".to_string()));
    }

    // b. Check school_modules
    let school_mod: Option<(bool,)> = sqlx::query_as(
        "SELECT sm.is_enabled
         FROM school_modules sm
         JOIN saas_modules m ON m.id = sm.module_id
         WHERE sm.school_id = $1 AND m.code = $2"
    )
    .bind(school_id)
    .bind(module_key)
    .fetch_optional(db)
    .await?;

    if let Some((enabled,)) = school_mod {
        return Ok((enabled, "school".to_string()));
    }

    // c. Check plan_modules
    let plan_mod: Option<(bool,)> = sqlx::query_as(
        "SELECT pm.is_included
         FROM plan_modules pm
         JOIN saas_modules m ON m.id = pm.module_id
         JOIN saas_schools s ON s.plan_id = pm.plan_id
         WHERE s.id = $1 AND m.code = $2"
    )
    .bind(school_id)
    .bind(module_key)
    .fetch_optional(db)
    .await?;

    if let Some((included,)) = plan_mod {
        return Ok((included, "plan".to_string()));
    }

    // d. Fallback: check saas_plans.modules JSONB
    let jsonb_check: Option<(bool,)> = sqlx::query_as(
        "SELECT CASE
                  WHEN jsonb_typeof(p.modules) = 'array'
                       THEN p.modules @> to_jsonb($2::text)
                  WHEN jsonb_typeof(p.modules) = 'object'
                       THEN COALESCE((p.modules->>$2)::boolean, false)
                  ELSE false
                END
         FROM saas_plans p
         JOIN saas_schools s ON s.plan_id = p.id
         WHERE s.id = $1"
    )
    .bind(school_id)
    .bind(module_key)
    .fetch_optional(db)
    .await?;

    match jsonb_check {
        Some((v,)) => Ok((v, "plan_json".to_string())),
        None => Ok((false, "none".to_string())),
    }
}

// ============================================================================
// Redis Sync Helper
// ============================================================================

/// Sync all module access for a school to Redis.
///
/// Called when: plan changes, addon added/removed, module toggled.
/// This builds the full module access map and caches each key for 5 minutes.
///
/// Keys written: `module:{module_code}:{school_id}` = "1" | "0"
pub async fn sync_school_modules_to_redis(
    db: &PgPool,
    redis: &mut redis::aio::ConnectionManager,
    school_id: Uuid,
) -> Result<(), anyhow::Error> {
    // Fetch all active module codes
    let all_modules: Vec<(String,)> = sqlx::query_as(
        "SELECT code FROM saas_modules WHERE is_active = true ORDER BY code"
    )
    .fetch_all(db)
    .await?;

    for (module_code,) in &all_modules {
        let allowed = resolve_module_access(db, school_id, module_code)
            .await
            .unwrap_or(false);

        let cache_key = format!("module:{module_code}:{school_id}");
        let cache_val = if allowed { "1" } else { "0" };
        let _: Result<(), _> = redis
            .set_ex::<_, _, ()>(&cache_key, cache_val, 300)
            .await;
    }

    debug!(school = %school_id, "Synced all module access to Redis");
    Ok(())
}

// ============================================================================
// Runtime Feature Flag Check Endpoint (existing)
// ============================================================================

#[derive(Debug, Serialize)]
pub struct FeatureFlagStatus {
    pub feature_key: String,
    pub enabled: bool,
}

#[derive(Debug, Deserialize)]
pub struct CheckFlagsRequest {
    pub flags: Vec<String>,
}

/// Check which feature flags are enabled for the current tenant.
///
/// POST /api/feature-flags/check
///
/// Request body: { "flags": ["feature:ai_insights", "feature:stripe_payments"] }
/// Response: [{ "feature_key": "feature:ai_insights", "enabled": false }, ...]
pub async fn check_feature_flags(
    State(state): State<Arc<AppState>>,
    auth: Option<axum::Extension<AuthUser>>,
    Json(req): Json<CheckFlagsRequest>,
) -> Json<Vec<FeatureFlagStatus>> {
    let tenant_id = auth.map(|a| a.tenant_id.clone());
    let mut redis = state.redis.clone();
    let mut results = Vec::new();

    for flag_key in &req.flags {
        let enabled = check_single_flag(&mut redis, flag_key, tenant_id.as_deref()).await;
        results.push(FeatureFlagStatus {
            feature_key: flag_key.clone(),
            enabled,
        });
    }

    Json(results)
}

/// Get all feature flags and their status for the current tenant.
///
/// GET /api/feature-flags/status
///
/// Returns all flags from the database with their effective enabled status
/// for the requesting tenant.
pub async fn get_tenant_feature_status(
    State(state): State<Arc<AppState>>,
    auth: Option<axum::Extension<AuthUser>>,
) -> Result<Json<Vec<FeatureFlagStatus>>, StatusCode> {
    let tenant_id = auth.map(|a| a.tenant_id.clone());

    // Fetch all flags from DB
    let flags: Vec<(String,)> = sqlx::query_as(
        "SELECT feature_key FROM feature_flags ORDER BY feature_key"
    )
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    let mut redis = state.redis.clone();
    let mut results = Vec::new();

    for (flag_key,) in &flags {
        let enabled = check_single_flag(&mut redis, flag_key, tenant_id.as_deref()).await;
        results.push(FeatureFlagStatus {
            feature_key: flag_key.clone(),
            enabled,
        });
    }

    Ok(Json(results))
}

/// Internal helper: check a single flag in Redis for a tenant
async fn check_single_flag(
    redis: &mut redis::aio::ConnectionManager,
    flag_key: &str,
    tenant_id: Option<&str>,
) -> bool {
    // Check tenant-specific override first
    if let Some(tid) = tenant_id {
        let tenant_key = format!("{flag_key}:{tid}");
        let tenant_val: Option<String> = redis.get(&tenant_key).await.ok().flatten();
        if let Some(v) = tenant_val {
            return v == "true" || v == "1";
        }
    }

    // Check global flag
    let global_val: Option<String> = redis.get(flag_key).await.ok().flatten();
    match global_val {
        Some(v) => v == "true" || v == "1" || v == "all",
        None => false,
    }
}
