//! Emergency Control Tools for Institute Owner
//! 
//! Provides emergency controls for freezing financial transactions,
//! disabling role changes, locking exam modifications, and controlling notifications.

use axum::{
    extract::State,
    http::StatusCode,
    Extension, Json,
};
use chrono::{DateTime, Utc};
use serde::{Deserialize, Serialize};
use std::sync::Arc;
use tracing::{error, info, warn};
use uuid::Uuid;

use crate::{middleware::auth::AuthUser, AppState};

// =============================================================================
// Data Models
// =============================================================================

/// Emergency status response
#[derive(Debug, Clone, Serialize)]
pub struct EmergencyStatus {
    pub financial_frozen: bool,
    pub role_changes_disabled: bool,
    pub exam_modifications_locked: bool,
    pub notifications_disabled: bool,
    pub frozen_at: Option<DateTime<Utc>>,
    pub frozen_by: Option<String>,
    pub reason: Option<String>,
}

/// Emergency freeze request
#[derive(Debug, Clone, Deserialize)]
pub struct EmergencyFreeze {
    pub reason: String,
    pub duration_minutes: Option<i32>,
}

/// Emergency action request
#[derive(Debug, Clone, Deserialize)]
pub struct EmergencyAction {
    pub reason: String,
}

/// Redis key prefixes for emergency controls
const REDIS_PREFIX: &str = "emergency:";
const FINANCIAL_FROZEN_KEY: &str = "emergency:financial_frozen";
const ROLE_CHANGES_DISABLED_KEY: &str = "emergency:role_changes_disabled";
const EXAM_MODIFICATIONS_LOCKED_KEY: &str = "emergency:exam_modifications_locked";
const NOTIFICATIONS_DISABLED_KEY: &str = "emergency:notifications_disabled";
const FROZEN_AT_KEY: &str = "emergency:frozen_at";
const FROZEN_BY_KEY: &str = "emergency:frozen_by";
const FROZEN_REASON_KEY: &str = "emergency:frozen_reason";

// =============================================================================
// Helper Functions
// =============================================================================

/// Log emergency action to audit log
async fn log_emergency_action(
    state: &AppState,
    auth_user: &AuthUser,
    action: &str,
    details: &str,
) -> Result<(), sqlx::Error> {
    let tenant_id = Uuid::parse_str(&auth_user.tenant_id).unwrap_or_default();
    let user_id = Uuid::parse_str(&auth_user.user_id).unwrap_or_default();
    
    sqlx::query(
        r#"INSERT INTO audit_logs (school_id, performed_by, action, entity_type, entity_id, details, ip_address, created_at)
           VALUES ($1, $2, $3, 'emergency_control', NULL, $4, NULL, NOW())"#)
    .bind(tenant_id)
    .bind(user_id)
    .bind(action)
    .bind(details)
    .execute(&state.db)
    .await?;
    
    Ok(())
}

/// Get boolean value from Redis
async fn get_redis_bool(
    redis: &mut redis::aio::ConnectionManager,
    key: &str,
) -> Result<bool, redis::RedisError> {
    let value: Option<String> = redis::cmd("GET")
        .arg(key)
        .query_async(redis)
        .await?;
    Ok(value.map(|v| v == "true").unwrap_or(false))
}

/// Set boolean value in Redis with optional expiration
async fn set_redis_bool(
    redis: &mut redis::aio::ConnectionManager,
    key: &str,
    value: bool,
    expire_seconds: Option<i32>,
) -> Result<(), redis::RedisError> {
    let value_str = if value { "true" } else { "false" };
    
    if let Some(expire) = expire_seconds {
        let _: () = redis::cmd("SETEX")
            .arg(key)
            .arg(expire)
            .arg(value_str)
            .query_async(redis)
            .await?;
    } else {
        let _: () = redis::cmd("SET")
            .arg(key)
            .arg(value_str)
            .query_async(redis)
            .await?;
    }
    
    Ok(())
}

/// Delete key from Redis
async fn del_redis_key(
    redis: &mut redis::aio::ConnectionManager,
    key: &str,
) -> Result<(), redis::RedisError> {
    let _: () = redis::cmd("DEL")
        .arg(key)
        .query_async(redis)
        .await?;
    Ok(())
}

/// Get string value from Redis
async fn get_redis_string(
    redis: &mut redis::aio::ConnectionManager,
    key: &str,
) -> Result<Option<String>, redis::RedisError> {
    redis::cmd("GET")
        .arg(key)
        .query_async(redis)
        .await
}

/// Set string value in Redis
async fn set_redis_string(
    redis: &mut redis::aio::ConnectionManager,
    key: &str,
    value: &str,
) -> Result<(), redis::RedisError> {
    let _: () = redis::cmd("SET")
        .arg(key)
        .arg(value)
        .query_async(redis)
        .await?;
    Ok(())
}

/// Get emergency status from Redis
async fn get_emergency_status_from_redis(
    redis: &mut redis::aio::ConnectionManager,
) -> Result<EmergencyStatus, redis::RedisError> {
    let financial_frozen = get_redis_bool(redis, FINANCIAL_FROZEN_KEY).await?;
    let role_changes_disabled = get_redis_bool(redis, ROLE_CHANGES_DISABLED_KEY).await?;
    let exam_modifications_locked = get_redis_bool(redis, EXAM_MODIFICATIONS_LOCKED_KEY).await?;
    let notifications_disabled = get_redis_bool(redis, NOTIFICATIONS_DISABLED_KEY).await?;
    
    let frozen_at: Option<DateTime<Utc>> = get_redis_string(redis, FROZEN_AT_KEY).await?
        .and_then(|s| s.parse::<DateTime<Utc>>().ok());
    let frozen_by = get_redis_string(redis, FROZEN_BY_KEY).await?;
    let reason = get_redis_string(redis, FROZEN_REASON_KEY).await?;
    
    Ok(EmergencyStatus {
        financial_frozen,
        role_changes_disabled,
        exam_modifications_locked,
        notifications_disabled,
        frozen_at,
        frozen_by,
        reason,
    })
}

// =============================================================================
// API Handlers
// =============================================================================

/// GET /institute-owner/emergency/status - Get current emergency status
pub async fn get_emergency_status(
    State(state): State<Arc<AppState>>,
    Extension(_auth): Extension<AuthUser>,
) -> Result<Json<EmergencyStatus>, StatusCode> {
    let mut redis = state.redis.clone();
    
    let status = get_emergency_status_from_redis(&mut redis)
        .await
        .map_err(|e| {
            error!("Failed to get emergency status from Redis: {}", e);
            StatusCode::INTERNAL_SERVER_ERROR
        })?;
    
    Ok(Json(status))
}

/// POST /institute-owner/emergency/freeze-financial - Freeze all financial transactions
pub async fn freeze_financial(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(req): Json<EmergencyFreeze>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let mut redis = state.redis.clone();
    let user_id = auth.user_id.clone();
    
    let expire_seconds = req.duration_minutes.map(|m| m * 60);
    
    set_redis_bool(&mut redis, FINANCIAL_FROZEN_KEY, true, expire_seconds)
        .await
        .map_err(|e| {
            error!("Failed to set financial freeze in Redis: {}", e);
            StatusCode::INTERNAL_SERVER_ERROR
        })?;
    
    set_redis_string(&mut redis, FROZEN_AT_KEY, &Utc::now().to_rfc3339())
        .await
        .map_err(|e| {
            error!("Failed to set frozen_at in Redis: {}", e);
            StatusCode::INTERNAL_SERVER_ERROR
        })?;
    
    set_redis_string(&mut redis, FROZEN_BY_KEY, &user_id)
        .await
        .map_err(|e| {
            error!("Failed to set frozen_by in Redis: {}", e);
            StatusCode::INTERNAL_SERVER_ERROR
        })?;
    
    set_redis_string(&mut redis, FROZEN_REASON_KEY, &req.reason)
        .await
        .map_err(|e| {
            error!("Failed to set frozen_reason in Redis: {}", e);
            StatusCode::INTERNAL_SERVER_ERROR
        })?;
    
    // Log the action
    let details = format!("Financial transactions frozen. Reason: {}", req.reason);
    let _ = log_emergency_action(&state, &auth, "freeze_financial", &details).await;
    
    warn!("FINANCIAL TRANSACTIONS FROZEN by {}. Reason: {}", auth.user_id, req.reason);
    
    Ok(Json(serde_json::json!({
        "success": true,
        "message": "All financial transactions have been frozen",
        "frozen_by": user_id,
        "reason": req.reason,
        "duration_minutes": req.duration_minutes
    })))
}

/// POST /institute-owner/emergency/unfreeze-financial - Unfreeze financial transactions
pub async fn unfreeze_financial(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(req): Json<EmergencyAction>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let mut redis = state.redis.clone();
    
    del_redis_key(&mut redis, FINANCIAL_FROZEN_KEY)
        .await
        .map_err(|e| {
            error!("Failed to remove financial freeze from Redis: {}", e);
            StatusCode::INTERNAL_SERVER_ERROR
        })?;
    
    // Log the action
    let details = format!("Financial transactions unfrozen. Reason: {}", req.reason);
    let _ = log_emergency_action(&state, &auth, "unfreeze_financial", &details).await;
    
    info!("Financial transactions unfrozen by {}. Reason: {}", auth.user_id, req.reason);
    
    Ok(Json(serde_json::json!({
        "success": true,
        "message": "Financial transactions have been unfrozen"
    })))
}

/// POST /institute-owner/emergency/disable-role-changes - Disable all role modifications
pub async fn disable_role_changes(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(req): Json<EmergencyAction>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let mut redis = state.redis.clone();
    
    set_redis_bool(&mut redis, ROLE_CHANGES_DISABLED_KEY, true, None)
        .await
        .map_err(|e| {
            error!("Failed to set role changes disabled in Redis: {}", e);
            StatusCode::INTERNAL_SERVER_ERROR
        })?;
    
    // Log the action
    let details = format!("Role changes disabled. Reason: {}", req.reason);
    let _ = log_emergency_action(&state, &auth, "disable_role_changes", &details).await;
    
    warn!("ROLE CHANGES DISABLED by {}. Reason: {}", auth.user_id, req.reason);
    
    Ok(Json(serde_json::json!({
        "success": true,
        "message": "All role modifications have been disabled"
    })))
}

/// POST /institute-owner/emergency/enable-role-changes - Re-enable role modifications
pub async fn enable_role_changes(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(req): Json<EmergencyAction>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let mut redis = state.redis.clone();
    
    del_redis_key(&mut redis, ROLE_CHANGES_DISABLED_KEY)
        .await
        .map_err(|e| {
            error!("Failed to remove role changes disabled from Redis: {}", e);
            StatusCode::INTERNAL_SERVER_ERROR
        })?;
    
    // Log the action
    let details = format!("Role changes enabled. Reason: {}", req.reason);
    let _ = log_emergency_action(&state, &auth, "enable_role_changes", &details).await;
    
    info!("Role changes enabled by {}. Reason: {}", auth.user_id, req.reason);
    
    Ok(Json(serde_json::json!({
        "success": true,
        "message": "Role modifications have been re-enabled"
    })))
}

/// POST /institute-owner/emergency/lock-exam-modifications - Lock exam-related changes
pub async fn lock_exam_modifications(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(req): Json<EmergencyAction>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let mut redis = state.redis.clone();
    
    set_redis_bool(&mut redis, EXAM_MODIFICATIONS_LOCKED_KEY, true, None)
        .await
        .map_err(|e| {
            error!("Failed to set exam modifications locked in Redis: {}", e);
            StatusCode::INTERNAL_SERVER_ERROR
        })?;
    
    // Log the action
    let details = format!("Exam modifications locked. Reason: {}", req.reason);
    let _ = log_emergency_action(&state, &auth, "lock_exam_modifications", &details).await;
    
    warn!("EXAM MODIFICATIONS LOCKED by {}. Reason: {}", auth.user_id, req.reason);
    
    Ok(Json(serde_json::json!({
        "success": true,
        "message": "All exam-related changes have been locked"
    })))
}

/// POST /institute-owner/emergency/unlock-exam-modifications - Unlock exam changes
pub async fn unlock_exam_modifications(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(req): Json<EmergencyAction>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let mut redis = state.redis.clone();
    
    del_redis_key(&mut redis, EXAM_MODIFICATIONS_LOCKED_KEY)
        .await
        .map_err(|e| {
            error!("Failed to remove exam modifications locked from Redis: {}", e);
            StatusCode::INTERNAL_SERVER_ERROR
        })?;
    
    // Log the action
    let details = format!("Exam modifications unlocked. Reason: {}", req.reason);
    let _ = log_emergency_action(&state, &auth, "unlock_exam_modifications", &details).await;
    
    info!("Exam modifications unlocked by {}. Reason: {}", auth.user_id, req.reason);
    
    Ok(Json(serde_json::json!({
        "success": true,
        "message": "Exam modifications have been unlocked"
    })))
}

/// POST /institute-owner/emergency/disable-notifications - Disable system notifications
pub async fn disable_notifications(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(req): Json<EmergencyAction>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let mut redis = state.redis.clone();
    
    set_redis_bool(&mut redis, NOTIFICATIONS_DISABLED_KEY, true, None)
        .await
        .map_err(|e| {
            error!("Failed to set notifications disabled in Redis: {}", e);
            StatusCode::INTERNAL_SERVER_ERROR
        })?;
    
    // Log the action
    let details = format!("Notifications disabled. Reason: {}", req.reason);
    let _ = log_emergency_action(&state, &auth, "disable_notifications", &details).await;
    
    warn!("NOTIFICATIONS DISABLED by {}. Reason: {}", auth.user_id, req.reason);
    
    Ok(Json(serde_json::json!({
        "success": true,
        "message": "System notifications have been disabled"
    })))
}

/// POST /institute-owner/emergency/enable-notifications - Re-enable notifications
pub async fn enable_notifications(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(req): Json<EmergencyAction>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let mut redis = state.redis.clone();
    
    del_redis_key(&mut redis, NOTIFICATIONS_DISABLED_KEY)
        .await
        .map_err(|e| {
            error!("Failed to remove notifications disabled from Redis: {}", e);
            StatusCode::INTERNAL_SERVER_ERROR
        })?;
    
    // Log the action
    let details = format!("Notifications enabled. Reason: {}", req.reason);
    let _ = log_emergency_action(&state, &auth, "enable_notifications", &details).await;
    
    info!("Notifications enabled by {}. Reason: {}", auth.user_id, req.reason);
    
    Ok(Json(serde_json::json!({
        "success": true,
        "message": "System notifications have been re-enabled"
    })))
}

/// Check if financial transactions are frozen (utility function for other handlers)
pub async fn is_financial_frozen(redis: &mut redis::aio::ConnectionManager) -> Result<bool, redis::RedisError> {
    get_redis_bool(redis, FINANCIAL_FROZEN_KEY).await
}

/// Check if role changes are disabled (utility function for other handlers)
pub async fn are_role_changes_disabled(redis: &mut redis::aio::ConnectionManager) -> Result<bool, redis::RedisError> {
    get_redis_bool(redis, ROLE_CHANGES_DISABLED_KEY).await
}

/// Check if exam modifications are locked (utility function for other handlers)
pub async fn are_exam_modifications_locked(redis: &mut redis::aio::ConnectionManager) -> Result<bool, redis::RedisError> {
    get_redis_bool(redis, EXAM_MODIFICATIONS_LOCKED_KEY).await
}

/// Check if notifications are disabled (utility function for other handlers)
pub async fn are_notifications_disabled(redis: &mut redis::aio::ConnectionManager) -> Result<bool, redis::RedisError> {
    get_redis_bool(redis, NOTIFICATIONS_DISABLED_KEY).await
}
