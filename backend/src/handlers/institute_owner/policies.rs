//! Institutional Policy Management for Institute Owner
//! 
//! Provides CRUD operations for institutional policies including
//! attendance, promotion, disciplinary, and fee policies.

use axum::{
    extract::{Path, Query, State},
    http::StatusCode,
    Extension, Json,
};
use chrono::NaiveDate;
use serde::{Deserialize, Serialize};
use sqlx::{FromRow, Row};
use std::sync::Arc;
use tracing::{error, info};
use uuid::Uuid;

use crate::{middleware::auth::AuthUser, AppState};

// =============================================================================
// Data Models
// =============================================================================

/// Policy entity
#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct Policy {
    pub id: Uuid,
    pub tenant_id: Uuid,
    pub policy_type: String,
    pub title: String,
    pub description: String,
    pub effective_date: NaiveDate,
    pub applies_to: Vec<String>,
    pub is_active: bool,
    pub created_by: Uuid,
    pub created_at: chrono::DateTime<chrono::Utc>,
    pub updated_at: chrono::DateTime<chrono::Utc>,
}

/// Policy detail response
#[derive(Debug, Clone, Serialize)]
pub struct PolicyDetail {
    pub id: Uuid,
    pub policy_type: String,
    pub title: String,
    pub description: String,
    pub effective_date: NaiveDate,
    pub applies_to: Vec<String>,
    pub is_active: bool,
    pub created_by: String,
    pub created_at: chrono::DateTime<chrono::Utc>,
    pub updated_at: chrono::DateTime<chrono::Utc>,
}

/// Create policy request
#[derive(Debug, Clone, Deserialize)]
pub struct PolicyCreate {
    pub policy_type: String,
    pub title: String,
    pub description: String,
    pub effective_date: NaiveDate,
    pub applies_to: Vec<String>,
}

/// Update policy request
#[derive(Debug, Clone, Deserialize)]
pub struct PolicyUpdate {
    pub policy_type: Option<String>,
    pub title: Option<String>,
    pub description: Option<String>,
    pub effective_date: Option<NaiveDate>,
    pub applies_to: Option<Vec<String>>,
    pub is_active: Option<bool>,
}

/// Query parameters for listing policies
#[derive(Debug, Clone, Deserialize)]
pub struct PolicyQuery {
    pub policy_type: Option<String>,
    pub is_active: Option<bool>,
    pub page: Option<i32>,
    pub limit: Option<i32>,
}

// =============================================================================
// Helper Functions
// =============================================================================

/// Log policy action to audit log
async fn log_policy_action(
    state: &AppState,
    auth_user: &AuthUser,
    policy_id: Uuid,
    action: &str,
    details: &str,
) -> Result<(), sqlx::Error> {
    let tenant_id = Uuid::parse_str(&auth_user.tenant_id).unwrap_or_default();
    let user_id = Uuid::parse_str(&auth_user.user_id).unwrap_or_default();
    
    sqlx::query(
        r#"INSERT INTO audit_logs (school_id, performed_by, action, entity_type, entity_id, details, ip_address, created_at)
           VALUES ($1, $2, $3, 'policy', $4, $5, NULL, NOW())"#
    )
    .bind(tenant_id)
    .bind(user_id)
    .bind(action)
    .bind(policy_id)
    .bind(details)
    .execute(&state.db)
    .await?;
    
    Ok(())
}

/// Validate policy type
fn is_valid_policy_type(policy_type: &str) -> bool {
    matches!(
        policy_type,
        "attendance" | "promotion" | "disciplinary" | "fee" | "admission" | "examination" | "general"
    )
}

/// Validate applies_to values
fn validate_applies_to(applies_to: &[String]) -> bool {
    let valid_values = ["students", "staff", "all", "parents", "teachers"];
    applies_to.iter().all(|a| valid_values.contains(&a.as_str()))
}

// =============================================================================
// API Handlers
// =============================================================================

/// GET /institute-owner/policies - List institutional policies
pub async fn list_policies(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Query(query): Query<PolicyQuery>,
) -> Result<Json<Vec<PolicyDetail>>, StatusCode> {
    let tenant_id = Uuid::parse_str(&auth.tenant_id)
        .map_err(|_| StatusCode::BAD_REQUEST)?;
    
    let limit = query.limit.unwrap_or(50).clamp(1, 100) as i64;
    let offset = ((query.page.unwrap_or(1) - 1).max(0) as i64) * limit;
    
    let policies = sqlx::query_as::<_, Policy>(
        r#"
        SELECT 
            p.id,
            p.tenant_id as school_id,
            p.policy_type,
            p.title,
            p.description,
            p.effective_date,
            p.applies_to as "applies_to: Vec<String>",
            p.is_active,
            p.created_by,
            p.created_at,
            p.updated_at
        FROM policies p
        WHERE p.tenant_id = $1
        AND ($2::text IS NULL OR p.policy_type = $2)
        AND ($3::bool IS NULL OR p.is_active = $3)
        ORDER BY p.created_at DESC
        LIMIT $4 OFFSET $5
        "#
    )
    .bind(tenant_id)
    .bind(query.policy_type)
    .bind(query.is_active)
    .bind(limit)
    .bind(offset)
    .fetch_all(&state.db)
    .await
    .map_err(|e| {
        error!("Failed to fetch policies: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;
    
    let details: Vec<PolicyDetail> = policies
        .into_iter()
        .map(|p| PolicyDetail {
            id: p.id,
            policy_type: p.policy_type,
            title: p.title,
            description: p.description,
            effective_date: p.effective_date,
            applies_to: p.applies_to,
            is_active: p.is_active,
            created_by: p.created_by.to_string(),
            created_at: p.created_at,
            updated_at: p.updated_at,
        })
        .collect();
    
    Ok(Json(details))
}

/// GET /institute-owner/policies/{id} - Get policy detail
pub async fn get_policy(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
) -> Result<Json<PolicyDetail>, StatusCode> {
    let tenant_id = Uuid::parse_str(&auth.tenant_id)
        .map_err(|_| StatusCode::BAD_REQUEST)?;
    
    let policy = sqlx::query_as::<_, Policy>(
        r#"
        SELECT 
            p.id,
            p.tenant_id as school_id,
            p.policy_type,
            p.title,
            p.description,
            p.effective_date,
            p.applies_to as "applies_to: Vec<String>",
            p.is_active,
            p.created_by,
            p.created_at,
            p.updated_at
        FROM policies p
        WHERE p.id = $1 AND p.tenant_id = $2
        "#
    )
    .bind(id)
    .bind(tenant_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|e| {
        error!("Failed to fetch policy: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?
    .ok_or(StatusCode::NOT_FOUND)?;
    
    let detail = PolicyDetail {
        id: policy.id,
        policy_type: policy.policy_type,
        title: policy.title,
        description: policy.description,
        effective_date: policy.effective_date,
        applies_to: policy.applies_to,
        is_active: policy.is_active,
        created_by: policy.created_by.to_string(),
        created_at: policy.created_at,
        updated_at: policy.updated_at,
    };
    
    Ok(Json(detail))
}

/// POST /institute-owner/policies - Create policy
pub async fn create_policy(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(req): Json<PolicyCreate>,
) -> Result<Json<PolicyDetail>, StatusCode> {
    let tenant_id = Uuid::parse_str(&auth.tenant_id)
        .map_err(|_| StatusCode::BAD_REQUEST)?;
    let created_by = Uuid::parse_str(&auth.user_id)
        .map_err(|_| StatusCode::BAD_REQUEST)?;
    
    // Validate policy type
    if !is_valid_policy_type(&req.policy_type) {
        return Err(StatusCode::BAD_REQUEST);
    }
    
    // Validate applies_to
    if !validate_applies_to(&req.applies_to) {
        return Err(StatusCode::BAD_REQUEST);
    }
    
    let policy = sqlx::query_as::<_, Policy>(
        r#"
        INSERT INTO policies (
            tenant_id, policy_type, title, description, 
            effective_date, applies_to, is_active, created_by, created_at, updated_at
        ) VALUES ($1, $2, $3, $4, $5, $6, true, $7, NOW(), NOW())
        RETURNING 
            id,
            tenant_id as school_id,
            policy_type,
            title,
            description,
            effective_date,
            applies_to as "applies_to: Vec<String>",
            is_active,
            created_by,
            created_at,
            updated_at
        "#
    )
    .bind(tenant_id)
    .bind(req.policy_type)
    .bind(req.title)
    .bind(req.description)
    .bind(req.effective_date)
    .bind(&req.applies_to)
    .bind(created_by)
    .fetch_one(&state.db)
    .await
    .map_err(|e| {
        error!("Failed to create policy: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;
    
    // Log the action
    let details = format!("Created {} policy: {}", policy.policy_type, policy.title);
    let _ = log_policy_action(&state, &auth, policy.id, "create_policy", &details).await;
    
    info!("Policy {} created by {}", policy.id, auth.user_id);
    
    let detail = PolicyDetail {
        id: policy.id,
        policy_type: policy.policy_type,
        title: policy.title,
        description: policy.description,
        effective_date: policy.effective_date,
        applies_to: policy.applies_to,
        is_active: policy.is_active,
        created_by: policy.created_by.to_string(),
        created_at: policy.created_at,
        updated_at: policy.updated_at,
    };
    
    Ok(Json(detail))
}

/// PUT /institute-owner/policies/{id} - Update policy
pub async fn update_policy(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
    Json(req): Json<PolicyUpdate>,
) -> Result<Json<PolicyDetail>, StatusCode> {
    let tenant_id = Uuid::parse_str(&auth.tenant_id)
        .map_err(|_| StatusCode::BAD_REQUEST)?;
    
    // Check if policy exists
    let existing = sqlx::query(
        r#"SELECT id FROM policies WHERE id = $1 AND tenant_id = $2"#
    )
    .bind(id)
    .bind(tenant_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|e| {
        error!("Failed to check policy existence: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;
    
    if existing.is_none() {
        return Err(StatusCode::NOT_FOUND);
    }
    
    // Validate policy type if provided
    if let Some(ref policy_type) = req.policy_type {
        if !is_valid_policy_type(policy_type) {
            return Err(StatusCode::BAD_REQUEST);
        }
    }
    
    // Validate applies_to if provided
    if let Some(ref applies_to) = req.applies_to {
        if !validate_applies_to(applies_to) {
            return Err(StatusCode::BAD_REQUEST);
        }
    }
    
    // Update the policy
    sqlx::query(
        r#"
        UPDATE policies SET
            policy_type = COALESCE($1, policy_type),
            title = COALESCE($2, title),
            description = COALESCE($3, description),
            effective_date = COALESCE($4, effective_date),
            applies_to = COALESCE($5, applies_to),
            is_active = COALESCE($6, is_active),
            updated_at = NOW()
        WHERE id = $7
        "#
    )
    .bind(req.policy_type)
    .bind(req.title)
    .bind(req.description)
    .bind(req.effective_date)
    .bind(req.applies_to.as_ref().map(|v| v.as_slice()))
    .bind(req.is_active)
    .bind(id)
    .execute(&state.db)
    .await
    .map_err(|e| {
        error!("Failed to update policy: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;
    
    // Fetch the updated policy
    let policy = sqlx::query_as::<_, Policy>(
        r#"
        SELECT 
            p.id,
            p.tenant_id,
            p.policy_type,
            p.title,
            p.description,
            p.effective_date,
            p.applies_to as "applies_to: Vec<String>",
            p.is_active,
            p.created_by,
            p.created_at,
            p.updated_at
        FROM policies p
        WHERE p.id = $1
        "#
    )
    .bind(id)
    .fetch_one(&state.db)
    .await
    .map_err(|e| {
        error!("Failed to fetch updated policy: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;
    
    // Log the action
    let details = format!("Updated {} policy: {}", policy.policy_type, policy.title);
    let _ = log_policy_action(&state, &auth, id, "update_policy", &details).await;
    
    info!("Policy {} updated by {}", id, auth.user_id);
    
    let detail = PolicyDetail {
        id: policy.id,
        policy_type: policy.policy_type,
        title: policy.title,
        description: policy.description,
        effective_date: policy.effective_date,
        applies_to: policy.applies_to,
        is_active: policy.is_active,
        created_by: policy.created_by.to_string(),
        created_at: policy.created_at,
        updated_at: policy.updated_at,
    };
    
    Ok(Json(detail))
}

/// DELETE /institute-owner/policies/{id} - Delete policy
pub async fn delete_policy(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
) -> Result<StatusCode, StatusCode> {
    let tenant_id = Uuid::parse_str(&auth.tenant_id)
        .map_err(|_| StatusCode::BAD_REQUEST)?;
    
    // Get policy details for logging
    let policy = sqlx::query(
        r#"SELECT policy_type, title FROM policies WHERE id = $1 AND tenant_id = $2"#
    )
    .bind(id)
    .bind(tenant_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|e| {
        error!("Failed to fetch policy for deletion: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;
    
    if policy.is_none() {
        return Err(StatusCode::NOT_FOUND);
    }
    
    let policy = policy.unwrap();
    let policy_type: String = policy.try_get("policy_type").unwrap_or_default();
    let policy_title: String = policy.try_get("title").unwrap_or_default();
    
    // Delete the policy
    sqlx::query(
        r#"DELETE FROM policies WHERE id = $1"#
    )
    .bind(id)
    .execute(&state.db)
    .await
    .map_err(|e| {
        error!("Failed to delete policy: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;
    
    // Log the action
    let details = format!("Deleted {} policy: {}", policy_type, policy_title);
    let _ = log_policy_action(&state, &auth, id, "delete_policy", &details).await;
    
    info!("Policy {} deleted by {}", id, auth.user_id);
    
    Ok(StatusCode::NO_CONTENT)
}

/// GET /institute-owner/policies/types - Get available policy types
pub async fn get_policy_types(
    State(_state): State<Arc<AppState>>,
    Extension(_auth): Extension<AuthUser>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let types = serde_json::json!({
        "types": [
            {
                "value": "attendance",
                "label": "Attendance Policy",
                "description": "Rules and regulations for student and staff attendance"
            },
            {
                "value": "promotion",
                "label": "Promotion Policy",
                "description": "Criteria for student promotion to next grade"
            },
            {
                "value": "disciplinary",
                "label": "Disciplinary Policy",
                "description": "Behavioral expectations and disciplinary actions"
            },
            {
                "value": "fee",
                "label": "Fee Policy",
                "description": "Fee structure, payment terms, and refund policies"
            },
            {
                "value": "admission",
                "label": "Admission Policy",
                "description": "Admission criteria and enrollment procedures"
            },
            {
                "value": "examination",
                "label": "Examination Policy",
                "description": "Exam rules, grading criteria, and assessment guidelines"
            },
            {
                "value": "general",
                "label": "General Policy",
                "description": "Other institutional policies and guidelines"
            }
        ]
    });
    
    Ok(Json(types))
}
