//! SaaS Feature Flags Management Handlers
//!
//! Manages feature flags globally and per-school:
//! - List all feature flags with per-school override status
//! - Toggle flags globally
//! - Configure per-school feature flags based on subscription
//! - Sync feature flags with subscription plans

use std::sync::Arc;
use axum::{
    extract::{Path, Query, State},
    http::StatusCode,
    Json,
};
use chrono::{DateTime, Utc};
use serde::{Deserialize, Serialize};
use sqlx::{FromRow, Row};
use tracing::{error, info, instrument};
use uuid::Uuid;

use crate::AppState;

// ============================================================================
// Models
// ============================================================================

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct FeatureFlag {
    pub id: Uuid,
    pub feature_key: String,
    pub feature_name: String,
    pub description: Option<String>,
    pub enabled_for: String,
    pub enabled_entities: serde_json::Value,
    pub rollout_percentage: i32,
    pub category: Option<String>,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct FeatureFlagWithSchoolCount {
    pub id: Uuid,
    pub feature_key: String,
    pub feature_name: String,
    pub description: Option<String>,
    pub enabled_for: String,
    pub enabled_entities: serde_json::Value,
    pub rollout_percentage: i32,
    pub category: Option<String>,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
    // Additional computed fields
    pub schools_enabled: i64,
    pub schools_total: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct SchoolFeatureFlag {
    pub id: Uuid,
    pub school_id: Uuid,
    pub feature_flag_id: Uuid,
    pub is_enabled: bool,
    pub source: String,
    pub notes: Option<String>,
    pub valid_from: Option<DateTime<Utc>>,
    pub valid_until: Option<DateTime<Utc>>,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SchoolFeatureFlagDetail {
    pub school_id: Uuid,
    pub school_name: String,
    pub feature_flag_id: Uuid,
    pub feature_key: String,
    pub feature_name: String,
    pub is_enabled: bool,
    pub source: String,
    pub notes: Option<String>,
    pub valid_from: Option<DateTime<Utc>>,
    pub valid_until: Option<DateTime<Utc>>,
}

#[derive(Debug, Deserialize)]
pub struct ListFlagsQuery {
    pub category: Option<String>,
    pub enabled_for: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct UpdateFlagRequest {
    pub enabled_for: Option<String>,
    pub rollout_percentage: Option<i32>,
    pub description: Option<String>,
    pub feature_name: Option<String>,
    pub category: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct CreateFlagRequest {
    pub feature_key: String,
    pub feature_name: String,
    pub description: Option<String>,
    pub enabled_for: Option<String>,
    pub rollout_percentage: Option<i32>,
    pub category: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct ToggleFlagRequest {
    pub enabled_for: String, // "all", "tenants", "users", "none"
}

#[derive(Debug, Deserialize)]
pub struct SchoolFlagRequest {
    pub is_enabled: bool,
    pub source: Option<String>,
    pub notes: Option<String>,
    pub valid_until: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct SchoolFlagQuery {
    pub school_id: Option<Uuid>,
}

#[derive(Debug, Deserialize)]
pub struct SyncSubscriptionRequest {
    pub school_id: Uuid,
}

// ============================================================================
// Global Feature Flag Endpoints
// ============================================================================

/// List all feature flags with school enablement counts
///
/// GET /saas/feature-flags
#[instrument(skip(state))]
pub async fn list_feature_flags(
    State(state): State<Arc<AppState>>,
    Query(query): Query<ListFlagsQuery>,
) -> Result<Json<Vec<FeatureFlagWithSchoolCount>>, StatusCode> {
    info!("Listing feature flags");

    let total_schools: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM saas_schools WHERE status = 'active'")
        .fetch_one(&state.db)
        .await
        .unwrap_or(0);

    let flags: Vec<FeatureFlag> = if let Some(category) = &query.category {
        sqlx::query_as(
            "SELECT * FROM feature_flags WHERE category = $1 ORDER BY category, feature_name"
        )
        .bind(category)
        .fetch_all(&state.db)
        .await
        .map_err(|e| {
            error!("Database error listing feature flags: {}", e);
            StatusCode::INTERNAL_SERVER_ERROR
        })?
    } else if let Some(enabled_for) = &query.enabled_for {
        sqlx::query_as(
            "SELECT * FROM feature_flags WHERE enabled_for = $1 ORDER BY category, feature_name"
        )
        .bind(enabled_for)
        .fetch_all(&state.db)
        .await
        .map_err(|e| {
            error!("Database error listing feature flags: {}", e);
            StatusCode::INTERNAL_SERVER_ERROR
        })?
    } else {
        sqlx::query_as(
            "SELECT * FROM feature_flags ORDER BY category, feature_name"
        )
        .fetch_all(&state.db)
        .await
        .map_err(|e| {
            error!("Database error listing feature flags: {}", e);
            StatusCode::INTERNAL_SERVER_ERROR
        })?
    };

    // Get school enablement counts for each flag
    let mut result = Vec::new();
    for flag in flags {
        let schools_enabled: i64 = sqlx::query_scalar(
            "SELECT COUNT(*) FROM school_feature_flags WHERE feature_flag_id = $1 AND is_enabled = true"
        )
        .bind(flag.id)
        .fetch_one(&state.db)
        .await
        .unwrap_or(0);

        // If flag is globally enabled ("all"), count all schools as enabled
        let effective_enabled = if flag.enabled_for == "all" {
            total_schools
        } else {
            schools_enabled
        };

        result.push(FeatureFlagWithSchoolCount {
            id: flag.id,
            feature_key: flag.feature_key,
            feature_name: flag.feature_name,
            description: flag.description,
            enabled_for: flag.enabled_for,
            enabled_entities: flag.enabled_entities,
            rollout_percentage: flag.rollout_percentage,
            category: flag.category,
            created_at: flag.created_at,
            updated_at: flag.updated_at,
            schools_enabled: effective_enabled,
            schools_total: total_schools,
        });
    }

    Ok(Json(result))
}

/// Get a single feature flag
///
/// GET /saas/feature-flags/:id
#[instrument(skip(state))]
pub async fn get_feature_flag(
    State(state): State<Arc<AppState>>,
    Path(id): Path<Uuid>,
) -> Result<Json<FeatureFlag>, StatusCode> {
    let flag: FeatureFlag = sqlx::query_as(
        "SELECT * FROM feature_flags WHERE id = $1"
    )
    .bind(id)
    .fetch_one(&state.db)
    .await
    .map_err(|e| match e {
        sqlx::Error::RowNotFound => StatusCode::NOT_FOUND,
        _ => {
            error!("Database error fetching feature flag: {}", e);
            StatusCode::INTERNAL_SERVER_ERROR
        }
    })?;

    Ok(Json(flag))
}

/// Create a new feature flag
///
/// POST /saas/feature-flags
#[instrument(skip(state))]
pub async fn create_feature_flag(
    State(state): State<Arc<AppState>>,
    Json(req): Json<CreateFlagRequest>,
) -> Result<(StatusCode, Json<FeatureFlag>), StatusCode> {
    info!("Creating feature flag: {}", req.feature_key);

    let flag: FeatureFlag = sqlx::query_as(
        r#"
        INSERT INTO feature_flags (feature_key, feature_name, description, enabled_for, enabled_entities, rollout_percentage, category)
        VALUES ($1, $2, $3, $4, '[]'::jsonb, $5, $6)
        RETURNING *
        "#
    )
    .bind(&req.feature_key)
    .bind(&req.feature_name)
    .bind(&req.description)
    .bind(req.enabled_for.as_deref().unwrap_or("none"))
    .bind(req.rollout_percentage.unwrap_or(100))
    .bind(req.category.as_deref().unwrap_or("system"))
    .fetch_one(&state.db)
    .await
    .map_err(|e| {
        error!("Database error creating feature flag: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    // Also sync to Redis for runtime checks
    if let Err(e) = sync_flag_to_redis(&state, &flag).await {
        error!("Failed to sync flag to Redis: {}", e);
    }

    Ok((StatusCode::CREATED, Json(flag)))
}

/// Update a feature flag
///
/// PUT /saas/feature-flags/:id
#[instrument(skip(state))]
pub async fn update_feature_flag(
    State(state): State<Arc<AppState>>,
    Path(id): Path<Uuid>,
    Json(req): Json<UpdateFlagRequest>,
) -> Result<Json<FeatureFlag>, StatusCode> {
    info!("Updating feature flag: {}", id);

    let flag: FeatureFlag = sqlx::query_as(
        r#"
        UPDATE feature_flags SET
            feature_name = COALESCE($1, feature_name),
            description = COALESCE($2, description),
            enabled_for = COALESCE($3, enabled_for),
            rollout_percentage = COALESCE($4, rollout_percentage),
            category = COALESCE($5, category),
            updated_at = NOW()
        WHERE id = $6
        RETURNING *
        "#
    )
    .bind(&req.feature_name)
    .bind(&req.description)
    .bind(&req.enabled_for)
    .bind(req.rollout_percentage)
    .bind(&req.category)
    .bind(id)
    .fetch_one(&state.db)
    .await
    .map_err(|e| match e {
        sqlx::Error::RowNotFound => StatusCode::NOT_FOUND,
        _ => {
            error!("Database error updating feature flag: {}", e);
            StatusCode::INTERNAL_SERVER_ERROR
        }
    })?;

    // Sync to Redis
    if let Err(e) = sync_flag_to_redis(&state, &flag).await {
        error!("Failed to sync flag to Redis: {}", e);
    }

    Ok(Json(flag))
}

/// Toggle a feature flag's enabled_for status
///
/// POST /saas/feature-flags/:id/toggle
#[instrument(skip(state))]
pub async fn toggle_feature_flag(
    State(state): State<Arc<AppState>>,
    Path(id): Path<Uuid>,
    Json(req): Json<ToggleFlagRequest>,
) -> Result<Json<FeatureFlag>, StatusCode> {
    info!("Toggling feature flag: {} to {}", id, req.enabled_for);

    // Validate enabled_for value
    if !["all", "tenants", "users", "none"].contains(&req.enabled_for.as_str()) {
        return Err(StatusCode::BAD_REQUEST);
    }

    let flag: FeatureFlag = sqlx::query_as(
        r#"
        UPDATE feature_flags SET
            enabled_for = $1,
            updated_at = NOW()
        WHERE id = $2
        RETURNING *
        "#
    )
    .bind(&req.enabled_for)
    .bind(id)
    .fetch_one(&state.db)
    .await
    .map_err(|e| match e {
        sqlx::Error::RowNotFound => StatusCode::NOT_FOUND,
        _ => {
            error!("Database error toggling feature flag: {}", e);
            StatusCode::INTERNAL_SERVER_ERROR
        }
    })?;

    // Sync to Redis
    if let Err(e) = sync_flag_to_redis(&state, &flag).await {
        error!("Failed to sync flag to Redis: {}", e);
    }

    Ok(Json(flag))
}

/// Delete a feature flag
///
/// DELETE /saas/feature-flags/:id
#[instrument(skip(state))]
pub async fn delete_feature_flag(
    State(state): State<Arc<AppState>>,
    Path(id): Path<Uuid>,
) -> Result<StatusCode, StatusCode> {
    info!("Deleting feature flag: {}", id);

    // Get the flag key before deletion for Redis cleanup
    let flag_key: Option<String> = sqlx::query_scalar(
        "SELECT feature_key FROM feature_flags WHERE id = $1"
    )
    .bind(id)
    .fetch_optional(&state.db)
    .await
    .ok()
    .flatten();

    // Delete school overrides first
    let _ = sqlx::query("DELETE FROM school_feature_flags WHERE feature_flag_id = $1")
        .bind(id)
        .execute(&state.db)
        .await;

    // Delete plan mappings
    let _ = sqlx::query("DELETE FROM plan_feature_flags WHERE feature_flag_id = $1")
        .bind(id)
        .execute(&state.db)
        .await;

    let result = sqlx::query("DELETE FROM feature_flags WHERE id = $1")
        .bind(id)
        .execute(&state.db)
        .await
        .map_err(|e| {
            error!("Database error deleting feature flag: {}", e);
            StatusCode::INTERNAL_SERVER_ERROR
        })?;

    if result.rows_affected() == 0 {
        return Err(StatusCode::NOT_FOUND);
    }

    // Clean up Redis
    if let Some(key) = flag_key {
        let mut conn = state.redis.clone();
        let _: Result<(), _> = redis::cmd("DEL")
            .arg(format!("feature:{}", key))
            .query_async(&mut conn)
            .await;
    }

    Ok(StatusCode::NO_CONTENT)
}

// ============================================================================
// Per-School Feature Flag Endpoints
// ============================================================================

/// Get feature flags for a specific school (with inheritance from global)
///
/// GET /saas/feature-flags/school/:school_id
#[instrument(skip(state))]
pub async fn get_school_feature_flags(
    State(state): State<Arc<AppState>>,
    Path(school_id): Path<Uuid>,
) -> Result<Json<Vec<SchoolFeatureFlagDetail>>, StatusCode> {
    info!("Getting feature flags for school: {}", school_id);

    // Verify school exists
    let school_name: String = sqlx::query_scalar(
        "SELECT name FROM saas_schools WHERE id = $1"
    )
    .bind(school_id)
    .fetch_one(&state.db)
    .await
    .map_err(|e| match e {
        sqlx::Error::RowNotFound => StatusCode::NOT_FOUND,
        _ => StatusCode::INTERNAL_SERVER_ERROR,
    })?;

    // Get all flags with their school-specific override status
    let rows = sqlx::query(
        r#"
        SELECT 
            ff.id as feature_flag_id,
            ff.feature_key,
            ff.feature_name,
            ff.enabled_for,
            sff.is_enabled as school_override_enabled,
            sff.source,
            sff.notes,
            sff.valid_from,
            sff.valid_until
        FROM feature_flags ff
        LEFT JOIN school_feature_flags sff ON sff.feature_flag_id = ff.id AND sff.school_id = $1
        ORDER BY ff.category, ff.feature_name
        "#
    )
    .bind(school_id)
    .fetch_all(&state.db)
    .await
    .map_err(|e| {
        error!("Database error: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    let mut result = Vec::new();
    for row in rows {
        let feature_flag_id: Uuid = row.get("feature_flag_id");
        let feature_key: String = row.get("feature_key");
        let feature_name: String = row.get("feature_name");
        let enabled_for: String = row.get("enabled_for");
        let school_override: Option<bool> = row.get("school_override_enabled");

        // Determine effective enabled status:
        // 1. If school has explicit override, use it
        // 2. If flag is "all", it's enabled
        // 3. If flag is "tenants", check enabled_entities
        // 4. If flag is "none", it's disabled
        let is_enabled = match school_override {
            Some(enabled) => enabled,
            None => enabled_for == "all",
        };

        let source: String = row.try_get("source").unwrap_or_else(|_| {
            if enabled_for == "all" { "global".to_string() } else { "none".to_string() }
        });

        result.push(SchoolFeatureFlagDetail {
            school_id,
            school_name: school_name.clone(),
            feature_flag_id,
            feature_key,
            feature_name,
            is_enabled,
            source,
            notes: row.get("notes"),
            valid_from: row.get("valid_from"),
            valid_until: row.get("valid_until"),
        });
    }

    Ok(Json(result))
}

/// Set a feature flag for a specific school
///
/// PUT /saas/feature-flags/school/:school_id/:flag_id
#[instrument(skip(state))]
pub async fn set_school_feature_flag(
    State(state): State<Arc<AppState>>,
    Path((school_id, flag_id)): Path<(Uuid, Uuid)>,
    Json(req): Json<SchoolFlagRequest>,
) -> Result<Json<SchoolFeatureFlag>, StatusCode> {
    info!("Setting feature flag {} for school {} to {}", flag_id, school_id, req.is_enabled);

    // Verify school exists
    let _: Uuid = sqlx::query_scalar("SELECT id FROM saas_schools WHERE id = $1")
        .bind(school_id)
        .fetch_one(&state.db)
        .await
        .map_err(|_| StatusCode::NOT_FOUND)?;

    // Verify flag exists
    let flag: FeatureFlag = sqlx::query_as("SELECT * FROM feature_flags WHERE id = $1")
        .bind(flag_id)
        .fetch_one(&state.db)
        .await
        .map_err(|_| StatusCode::NOT_FOUND)?;

    let valid_until: Option<DateTime<Utc>> = req.valid_until
        .as_deref()
        .and_then(|s| s.parse().ok());

    let source = req.source.as_deref().unwrap_or("manual");

    let school_flag: SchoolFeatureFlag = sqlx::query_as(
        r#"
        INSERT INTO school_feature_flags (school_id, feature_flag_id, is_enabled, source, notes, valid_until)
        VALUES ($1, $2, $3, $4, $5, $6)
        ON CONFLICT (school_id, feature_flag_id) 
        DO UPDATE SET 
            is_enabled = EXCLUDED.is_enabled,
            source = EXCLUDED.source,
            notes = EXCLUDED.notes,
            valid_until = EXCLUDED.valid_until,
            updated_at = NOW()
        RETURNING *
        "#
    )
    .bind(school_id)
    .bind(flag_id)
    .bind(req.is_enabled)
    .bind(source)
    .bind(&req.notes)
    .bind(valid_until)
    .fetch_one(&state.db)
    .await
    .map_err(|e| {
        error!("Database error setting school feature flag: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    // Sync to Redis for runtime checks (tenant-specific key)
    let tenant_id = get_school_tenant_id(&state, school_id).await;
    if let Some(tid) = tenant_id {
        let mut conn = state.redis.clone();
        let key = format!("feature:{}:{}", flag.feature_key, tid);
        let val = if req.is_enabled { "true" } else { "false" };
        let _: Result<(), _> = redis::cmd("SET")
            .arg(&key)
            .arg(val)
            .query_async(&mut conn)
            .await;
    }

    Ok(Json(school_flag))
}

/// Remove school-specific feature flag override (revert to global)
///
/// DELETE /saas/feature-flags/school/:school_id/:flag_id
#[instrument(skip(state))]
pub async fn remove_school_feature_flag(
    State(state): State<Arc<AppState>>,
    Path((school_id, flag_id)): Path<(Uuid, Uuid)>,
) -> Result<StatusCode, StatusCode> {
    info!("Removing school feature flag override: school={} flag={}", school_id, flag_id);

    let result = sqlx::query(
        "DELETE FROM school_feature_flags WHERE school_id = $1 AND feature_flag_id = $2"
    )
    .bind(school_id)
    .bind(flag_id)
    .execute(&state.db)
    .await
    .map_err(|e| {
        error!("Database error: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    if result.rows_affected() == 0 {
        return Err(StatusCode::NOT_FOUND);
    }

    // Clean up Redis tenant-specific key
    let flag_key: Option<String> = sqlx::query_scalar(
        "SELECT feature_key FROM feature_flags WHERE id = $1"
    )
    .bind(flag_id)
    .fetch_optional(&state.db)
    .await
    .ok()
    .flatten();

    if let Some(fk) = flag_key {
        let tenant_id = get_school_tenant_id(&state, school_id).await;
        if let Some(tid) = tenant_id {
            let mut conn = state.redis.clone();
            let key = format!("feature:{}:{}", fk, tid);
            let _: Result<(), _> = redis::cmd("DEL")
                .arg(&key)
                .query_async(&mut conn)
                .await;
        }
    }

    Ok(StatusCode::NO_CONTENT)
}

/// Sync feature flags from a school's subscription plan
///
/// POST /saas/feature-flags/sync-subscription
#[instrument(skip(state))]
pub async fn sync_subscription_flags(
    State(state): State<Arc<AppState>>,
    Json(req): Json<SyncSubscriptionRequest>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    info!("Syncing feature flags for school {} from subscription plan", req.school_id);

    // Get the school's active subscription and plan
    let plan_id: Option<Uuid> = sqlx::query_scalar(
        r#"
        SELECT s.plan_id FROM saas_subscriptions s
        JOIN saas_schools sc ON sc.id = s.school_id
        WHERE s.school_id = $1 AND s.status = 'active'
        ORDER BY s.created_at DESC
        LIMIT 1
        "#
    )
    .bind(req.school_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|e| {
        error!("Database error: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    let plan_id = match plan_id {
        Some(p) => p,
        None => return Err(StatusCode::NOT_FOUND),
    };

    // Get all plan feature flags
    let plan_flags = sqlx::query(
        r#"
        SELECT pff.feature_flag_id, pff.is_included
        FROM plan_feature_flags pff
        WHERE pff.plan_id = $1
        "#
    )
    .bind(plan_id)
    .fetch_all(&state.db)
    .await
    .map_err(|e| {
        error!("Database error: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    let mut synced = 0;
    for row in &plan_flags {
        let flag_id: Uuid = row.get("feature_flag_id");
        let is_included: bool = row.get("is_included");

        let _ = sqlx::query(
            r#"
            INSERT INTO school_feature_flags (school_id, feature_flag_id, is_enabled, source, notes)
            VALUES ($1, $2, $3, 'subscription', 'Synced from subscription plan')
            ON CONFLICT (school_id, feature_flag_id) 
            DO UPDATE SET 
                is_enabled = EXCLUDED.is_enabled,
                source = 'subscription',
                notes = 'Synced from subscription plan',
                updated_at = NOW()
            "#
        )
        .bind(req.school_id)
        .bind(flag_id)
        .bind(is_included)
        .execute(&state.db)
        .await;

        synced += 1;
    }

    // Sync all to Redis
    if let Some(tenant_id) = get_school_tenant_id(&state, req.school_id).await {
        let all_school_flags: Vec<(String, bool)> = sqlx::query(
            r#"
            SELECT ff.feature_key, sff.is_enabled
            FROM school_feature_flags sff
            JOIN feature_flags ff ON ff.id = sff.feature_flag_id
            WHERE sff.school_id = $1
            "#
        )
        .bind(req.school_id)
        .fetch_all(&state.db)
        .await
        .unwrap_or_default()
        .iter()
        .map(|r| (r.get::<String, _>("feature_key"), r.get::<bool, _>("is_enabled")))
        .collect();

        let mut conn = state.redis.clone();
        for (key, enabled) in all_school_flags {
            let redis_key = format!("feature:{}:{}", key, tenant_id);
            let val = if enabled { "true" } else { "false" };
            let _: Result<(), _> = redis::cmd("SET")
                .arg(&redis_key)
                .arg(val)
                .query_async(&mut conn)
                .await;
        }
    }

    Ok(Json(serde_json::json!({
        "school_id": req.school_id,
        "plan_id": plan_id,
        "flags_synced": synced,
        "message": format!("Synced {} feature flags from subscription plan", synced)
    })))
}

// ============================================================================
// Plan Feature Flag Endpoints
// ============================================================================

/// Get feature flags included in a plan
///
/// GET /saas/plans/:plan_id/feature-flags
#[instrument(skip(state))]
pub async fn get_plan_feature_flags(
    State(state): State<Arc<AppState>>,
    Path(plan_id): Path<Uuid>,
) -> Result<Json<Vec<serde_json::Value>>, StatusCode> {
    let rows = sqlx::query(
        r#"
        SELECT 
            ff.id, ff.feature_key, ff.feature_name, ff.description, ff.category,
            COALESCE(pff.is_included, false) as is_included
        FROM feature_flags ff
        LEFT JOIN plan_feature_flags pff ON pff.feature_flag_id = ff.id AND pff.plan_id = $1
        ORDER BY ff.category, ff.feature_name
        "#
    )
    .bind(plan_id)
    .fetch_all(&state.db)
    .await
    .map_err(|e| {
        error!("Database error: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    let result: Vec<serde_json::Value> = rows.iter().map(|row| {
        serde_json::json!({
            "id": row.get::<Uuid, _>("id"),
            "feature_key": row.get::<String, _>("feature_key"),
            "feature_name": row.get::<String, _>("feature_name"),
            "description": row.get::<Option<String>, _>("description"),
            "category": row.get::<Option<String>, _>("category"),
            "is_included": row.get::<bool, _>("is_included"),
        })
    }).collect();

    Ok(Json(result))
}

/// Set plan feature flags
///
/// PUT /saas/plans/:plan_id/feature-flags/:flag_id
/// PUT /saas/plans/:plan_id/feature-flags/:flag_key (can use feature key string)
#[instrument(skip(state))]
pub async fn set_plan_feature_flag(
    State(state): State<Arc<AppState>>,
    Path((plan_id, flag_id_or_key)): Path<(Uuid, String)>,
    Json(req): Json<serde_json::Value>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    // Support both UUID and feature key string
    let flag_id = match Uuid::parse_str(&flag_id_or_key) {
        Ok(uuid) => uuid,
        Err(_) => {
            // Try to find by feature key
            let flag_uuid: Option<Uuid> = sqlx::query_scalar(
                "SELECT id FROM feature_flags WHERE feature_key = $1"
            )
            .bind(&flag_id_or_key)
            .fetch_optional(&state.db)
            .await
            .map_err(|e| {
                error!("Database error finding feature: {}", e);
                StatusCode::INTERNAL_SERVER_ERROR
            })?;

            match flag_uuid {
                Some(uuid) => uuid,
                None => {
                    return Ok(Json(serde_json::json!({
                        "error": "Feature flag not found",
                        "feature_key": flag_id_or_key,
                    })));
                }
            }
        }
    };

    // Support both is_enabled and is_included
    let is_included = req.get("is_included")
        .and_then(|v| v.as_bool())
        .or_else(|| req.get("is_enabled").and_then(|v| v.as_bool()))
        .unwrap_or(true);

    let _ = sqlx::query(
        r#"
        INSERT INTO plan_feature_flags (plan_id, feature_flag_id, is_included)
        VALUES ($1, $2, $3)
        ON CONFLICT (plan_id, feature_flag_id)
        DO UPDATE SET is_included = EXCLUDED.is_included, updated_at = NOW()
        "#
    )
    .bind(plan_id)
    .bind(flag_id)
    .bind(is_included)
    .execute(&state.db)
    .await
    .map_err(|e| {
        error!("Database error: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    Ok(Json(serde_json::json!({
        "plan_id": plan_id,
        "feature_flag_id": flag_id,
        "is_included": is_included,
    })))
}

// ============================================================================
// Helper Functions
// ============================================================================

async fn sync_flag_to_redis(state: &Arc<AppState>, flag: &FeatureFlag) -> Result<(), String> {
    let mut conn = state.redis.clone();
    let key = format!("feature:{}", flag.feature_key);
    let val = if flag.enabled_for == "all" { "true" } else { "false" };
    redis::cmd("SET")
        .arg(&key)
        .arg(val)
        .query_async::<()>(&mut conn)
        .await
        .map_err(|e| format!("Redis error: {}", e))?;
    Ok(())
}

async fn get_school_tenant_id(state: &Arc<AppState>, school_id: Uuid) -> Option<Uuid> {
    sqlx::query_scalar::<_, Uuid>(
        "SELECT tenant_id FROM saas_schools WHERE id = $1"
    )
    .bind(school_id)
    .fetch_optional(&state.db)
    .await
    .ok()
    .flatten()
}
