//! Behavior Records Handlers
//!
//! Student incident tracking and behavior management

use axum::{
    extract::{Extension, Path, Query, State},
    http::StatusCode,
    Json,
};

use std::sync::Arc;
use uuid::Uuid;

use crate::{
    middleware::auth::AuthUser,
    models::{BehaviorIncident, BehaviorReward, BehaviorCategory},
    AppState,
};

// ============================================================================
// Behavior Categories
// ============================================================================

/// List behavior categories
pub async fn list_categories(
    State(state): State<Arc<AppState>>,
) -> Result<Json<Vec<BehaviorCategory>>, StatusCode> {
    let categories: Vec<BehaviorCategory> = sqlx::query_as(
        "SELECT * FROM behavior_categories WHERE school_id IN (SELECT id FROM saas_schools LIMIT 1) AND is_active = true ORDER BY display_order"
    )
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    
    Ok(Json(categories))
}

// ============================================================================
// Behavior Incidents
// ============================================================================

/// List incidents for a student
pub async fn list_incidents(
    State(state): State<Arc<AppState>>,
    Query(params): Query<std::collections::HashMap<String, String>>,
) -> Result<Json<Vec<BehaviorIncident>>, StatusCode> {
    let mut sql = String::from("SELECT * FROM behavior_incidents WHERE school_id IN (SELECT id FROM saas_schools LIMIT 1)");
    
    if let Some(student_id) = params.get("student_id") {
        if let Ok(id) = Uuid::parse_str(student_id) {
            sql.push_str(&format!(" AND student_id = '{}'", id));
        }
    }
    
    if let Some(severity) = params.get("severity") {
        sql.push_str(&format!(" AND severity = '{}'", severity));
    }
    
    if let Some(status) = params.get("status") {
        sql.push_str(&format!(" AND status = '{}'", status));
    }
    
    sql.push_str(" ORDER BY incident_date DESC");
    
    let incidents: Vec<BehaviorIncident> = sqlx::query_as(&sql)
        .fetch_all(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    
    Ok(Json(incidents))
}

/// Get single incident
pub async fn get_incident(
    State(state): State<Arc<AppState>>,
    Path(id): Path<Uuid>,
) -> Result<Json<BehaviorIncident>, StatusCode> {
    let incident: BehaviorIncident = sqlx::query_as(
        "SELECT * FROM behavior_incidents WHERE id = $1"
    )
    .bind(id)
    .fetch_one(&state.db)
    .await
    .map_err(|e| match e {
        sqlx::Error::RowNotFound => StatusCode::NOT_FOUND,
        _ => StatusCode::INTERNAL_SERVER_ERROR,
    })?;
    
    Ok(Json(incident))
}

/// Create incident
pub async fn create_incident(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(req): Json<serde_json::Value>,
) -> Result<Json<BehaviorIncident>, StatusCode> {
    // Get user_id from auth context
    let user_id = Uuid::parse_str(&auth.user_id).map_err(|_| StatusCode::BAD_REQUEST)?;
    let incident: BehaviorIncident = sqlx::query_as(
        r#"
        INSERT INTO behavior_incidents (
            school_id, student_id, category_id, title, description, incident_date, incident_time,
            location, severity, reported_by, witnesses, other_students_involved,
            action_taken, disciplinary_action, requires_follow_up, follow_up_date,
            is_confidential, status
        ) VALUES (
            (SELECT id FROM saas_schools LIMIT 1), $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, 'open'
        ) RETURNING *
        "#
    )
    .bind(req.get("student_id").and_then(|v| v.as_str()).map(|s| Uuid::parse_str(s).ok()).flatten())
    .bind(req.get("category_id").and_then(|v| v.as_str()).map(|s| Uuid::parse_str(s).ok()).flatten())
    .bind(req.get("title").and_then(|v| v.as_str()).unwrap_or("Incident"))
    .bind(req.get("description").and_then(|v| v.as_str()).unwrap_or(""))
    .bind(req.get("incident_date").and_then(|v| v.as_str()))
    .bind(req.get("incident_time").and_then(|v| v.as_str()))
    .bind(req.get("location").and_then(|v| v.as_str()))
    .bind(req.get("severity").and_then(|v| v.as_str()).unwrap_or("low"))
    .bind(user_id) // reported_by from auth context
    .bind(req.get("witnesses").cloned().unwrap_or(serde_json::json!([])))
    .bind(req.get("other_students_involved").cloned().unwrap_or(serde_json::json!([])))
    .bind(req.get("action_taken").and_then(|v| v.as_str()))
    .bind(req.get("disciplinary_action").and_then(|v| v.as_str()))
    .bind(req.get("requires_follow_up").and_then(|v| v.as_bool()).unwrap_or(false))
    .bind(req.get("follow_up_date").and_then(|v| v.as_str()))
    .bind(req.get("is_confidential").and_then(|v| v.as_bool()).unwrap_or(false))
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    
    Ok(Json(incident))
}

/// Update incident (resolve, add notes)
pub async fn update_incident(
    State(state): State<Arc<AppState>>,
    Path(id): Path<Uuid>,
    Json(req): Json<serde_json::Value>,
) -> Result<Json<BehaviorIncident>, StatusCode> {
    let incident: BehaviorIncident = sqlx::query_as(
        r#"
        UPDATE behavior_incidents SET
            resolution_notes = COALESCE($2, resolution_notes),
            resolved_by = COALESCE($3, resolved_by),
            resolved_at = CASE WHEN $4 THEN NOW() ELSE resolved_at END,
            is_resolved = COALESCE($4, is_resolved),
            status = COALESCE($5, status),
            parent_notified = COALESCE($6, parent_notified),
            parent_notified_at = CASE WHEN $6 AND NOT parent_notified THEN NOW() ELSE parent_notified_at END,
            follow_up_completed = COALESCE($7, follow_up_completed),
            follow_up_notes = COALESCE($8, follow_up_notes),
            updated_at = NOW()
        WHERE id = $1
        RETURNING *
        "#
    )
    .bind(id)
    .bind(req.get("resolution_notes").and_then(|v| v.as_str()))
    .bind(req.get("resolved_by").and_then(|v| v.as_str()).map(|s| Uuid::parse_str(s).ok()).flatten())
    .bind(req.get("is_resolved").and_then(|v| v.as_bool()))
    .bind(req.get("status").and_then(|v| v.as_str()))
    .bind(req.get("parent_notified").and_then(|v| v.as_bool()))
    .bind(req.get("follow_up_completed").and_then(|v| v.as_bool()))
    .bind(req.get("follow_up_notes").and_then(|v| v.as_str()))
    .fetch_one(&state.db)
    .await
    .map_err(|e| match e {
        sqlx::Error::RowNotFound => StatusCode::NOT_FOUND,
        _ => StatusCode::INTERNAL_SERVER_ERROR,
    })?;
    
    Ok(Json(incident))
}

// ============================================================================
// Behavior Rewards
// ============================================================================

/// List rewards for a student
pub async fn list_rewards(
    State(state): State<Arc<AppState>>,
    Query(params): Query<std::collections::HashMap<String, String>>,
) -> Result<Json<Vec<BehaviorReward>>, StatusCode> {
    let mut sql = String::from("SELECT * FROM behavior_rewards WHERE school_id IN (SELECT id FROM saas_schools LIMIT 1)");
    
    if let Some(student_id) = params.get("student_id") {
        if let Ok(id) = Uuid::parse_str(student_id) {
            sql.push_str(&format!(" AND student_id = '{}'", id));
        }
    }
    
    sql.push_str(" ORDER BY awarded_at DESC");
    
    let rewards: Vec<BehaviorReward> = sqlx::query_as(&sql)
        .fetch_all(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    
    Ok(Json(rewards))
}

/// Create reward
pub async fn create_reward(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(req): Json<serde_json::Value>,
) -> Result<Json<BehaviorReward>, StatusCode> {
    // Get user_id from auth context
    let user_id = Uuid::parse_str(&auth.user_id).map_err(|_| StatusCode::BAD_REQUEST)?;
    
    let reward: BehaviorReward = sqlx::query_as(
        r#"
        INSERT INTO behavior_rewards (
            school_id, student_id, category_id, title, description, points,
            awarded_by, recognition_type, display_on_notice_board, notify_parents
        ) VALUES (
            (SELECT id FROM saas_schools LIMIT 1), $1, $2, $3, $4, $5, $6, $7, $8, $9
        ) RETURNING *
        "#
    )
    .bind(req.get("student_id").and_then(|v| v.as_str()).map(|s| Uuid::parse_str(s).ok()).flatten())
    .bind(req.get("category_id").and_then(|v| v.as_str()).map(|s| Uuid::parse_str(s).ok()).flatten())
    .bind(req.get("title").and_then(|v| v.as_str()).unwrap_or("Reward"))
    .bind(req.get("description").and_then(|v| v.as_str()))
    .bind(req.get("points").and_then(|v| v.as_i64()).unwrap_or(5) as i32)
    .bind(user_id) // awarded_by from auth context
    .bind(req.get("recognition_type").and_then(|v| v.as_str()))
    .bind(req.get("display_on_notice_board").and_then(|v| v.as_bool()).unwrap_or(false))
    .bind(req.get("notify_parents").and_then(|v| v.as_bool()).unwrap_or(true))
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    
    Ok(Json(reward))
}

/// Get student behavior summary
pub async fn get_behavior_summary(
    State(state): State<Arc<AppState>>,
    Path(student_id): Path<Uuid>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let summary = sqlx::query_scalar::<_, Option<serde_json::Value>>(
        r#"
        SELECT json_build_object(
            'positive_points', COALESCE(SUM(CASE WHEN category_type = 'positive' THEN points ELSE 0 END), 0),
            'negative_points', COALESCE(SUM(CASE WHEN category_type = 'negative' THEN ABS(points) ELSE 0 END), 0),
            'net_points', COALESCE(SUM(points), 0),
            'incident_count', (SELECT COUNT(*) FROM behavior_incidents WHERE student_id = $1 AND is_resolved = false),
            'reward_count', (SELECT COUNT(*) FROM behavior_rewards WHERE student_id = $1)
        )
        FROM (
            SELECT bc.category_type, bc.points
            FROM behavior_incidents bi
            JOIN behavior_categories bc ON bc.id = bi.category_id
            WHERE bi.student_id = $1
            UNION ALL
            SELECT 'positive' as category_type, br.points
            FROM behavior_rewards br
            WHERE br.student_id = $1
        ) combined
        "#
    )
    .bind(student_id)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    
    Ok(Json(summary.unwrap_or(serde_json::json!({}))))
}
