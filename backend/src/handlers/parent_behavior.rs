//! Parent Portal - Behavior Reports Module
//!
//! Handles behavior incident and reward viewing for parents.

use axum::{
    extract::{Path, Query, State},
    http::StatusCode,
    Json,
};
use chrono::{DateTime, NaiveDate, Utc};
use serde::{Deserialize, Serialize};
use sqlx::FromRow;
use std::sync::Arc;
use uuid::Uuid;

use crate::AppState;
use crate::middleware::auth::AuthUser;
use sqlx::Row;

/// Behavior report view
#[derive(Debug, Serialize, FromRow)]
pub struct BehaviorReport {
    pub id: Uuid,
    pub incident_date: NaiveDate,
    pub category: String,
    pub category_type: String,
    pub title: String,
    pub description: String,
    pub severity: Option<String>,
    pub action_taken: Option<String>,
    pub reported_by: String,
    pub location: Option<String>,
    pub is_resolved: bool,
    pub parent_notified: bool,
    pub parent_notified_at: Option<DateTime<Utc>>,
    pub resolution_notes: Option<String>,
    pub points: i32,
}

/// Behavior reward view
#[derive(Debug, Serialize, FromRow)]
pub struct BehaviorReward {
    pub id: Uuid,
    pub awarded_date: NaiveDate,
    pub title: String,
    pub description: Option<String>,
    pub category: String,
    pub points: i32,
    pub recognition_type: String,
    pub awarded_by: String,
    pub certificate_url: Option<String>,
}

/// Behavior summary for a student
#[derive(Debug, Serialize)]
pub struct BehaviorSummary {
    pub total_incidents: i64,
    pub total_rewards: i64,
    pub net_points: i32,
    pub positive_points: i32,
    pub negative_points: i32,
    pub behavior_grade: Option<String>,
}

/// Query parameters for filtering behavior reports
#[derive(Debug, Deserialize)]
pub struct BehaviorFilter {
    pub category: Option<String>,
    pub from_date: Option<NaiveDate>,
    pub to_date: Option<NaiveDate>,
}

/// Get behavior reports for a child
pub async fn get_child_behavior(
    State(state): State<Arc<AppState>>,
    axum::Extension(auth_user): axum::Extension<AuthUser>,
    Path(student_id): Path<Uuid>,
    Query(params): Query<BehaviorFilter>,
) -> Result<Json<Vec<BehaviorReport>>, StatusCode> {
    let user_id = auth_user.user_id.parse::<Uuid>().map_err(|_| StatusCode::BAD_REQUEST)?;
    
    // Get parent_id from user_id
    let parent_id = sqlx::query_scalar::<_, Uuid>(
        "SELECT id FROM parents WHERE user_id = $1 AND is_active = true"
    )
    .bind(user_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|e| {
        tracing::error!("Database error fetching parent: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?
    .ok_or(StatusCode::FORBIDDEN)?;

    // Verify parent has access to this child
    let has_access: bool = sqlx::query_scalar(
        "SELECT EXISTS(SELECT 1 FROM student_parents WHERE parent_id = $1 AND student_id = $2)"
    )
    .bind(parent_id)
    .bind(student_id)
    .fetch_one(&state.db)
    .await
    .map_err(|e| {
        tracing::error!("Database error checking access: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    if !has_access {
        return Err(StatusCode::FORBIDDEN);
    }

    // Build query
    let mut query = String::from(
        "SELECT 
            bi.id,
            bi.incident_date,
            bc.name as category,
            bc.category_type,
            bi.title,
            bi.description,
            bi.severity,
            bi.action_taken,
            bi.location,
            bi.is_resolved,
            bi.parent_notified,
            bi.parent_notified_at,
            bi.resolution_notes,
            COALESCE(bc.points, 0) as points,
            st.full_name as reported_by
         FROM behavior_incidents bi
         JOIN behavior_categories bc ON bi.category_id = bc.id
         JOIN staff st ON bi.reported_by = st.id
         WHERE bi.student_id = $1
         AND bi.is_confidential = false"
    );

    // Add filters
    let mut param_idx = 2;
    if params.category.is_some() {
        query.push_str(&format!(" AND bc.name = ${}", param_idx));
        param_idx += 1;
    }
    if params.from_date.is_some() {
        query.push_str(&format!(" AND bi.incident_date >= ${}", param_idx));
        param_idx += 1;
    }
    if params.to_date.is_some() {
        query.push_str(&format!(" AND bi.incident_date <= ${}", param_idx));
    }

    query.push_str(" ORDER BY bi.incident_date DESC");

    // Execute query
    let mut db_query = sqlx::query_as::<_, BehaviorReport>(&query).bind(student_id);
    
    if let Some(category) = &params.category {
        db_query = db_query.bind(category);
    }
    if let Some(from_date) = &params.from_date {
        db_query = db_query.bind(from_date);
    }
    if let Some(to_date) = &params.to_date {
        db_query = db_query.bind(to_date);
    }

    let reports = db_query
        .fetch_all(&state.db)
        .await
        .map_err(|e| {
            tracing::error!("Database error fetching behavior reports: {}", e);
            StatusCode::INTERNAL_SERVER_ERROR
        })?;

    Ok(Json(reports))
}

/// Get behavior rewards for a child
pub async fn get_child_rewards(
    State(state): State<Arc<AppState>>,
    axum::Extension(auth_user): axum::Extension<AuthUser>,
    Path(student_id): Path<Uuid>,
    Query(params): Query<BehaviorFilter>,
) -> Result<Json<Vec<BehaviorReward>>, StatusCode> {
    let user_id = auth_user.user_id.parse::<Uuid>().map_err(|_| StatusCode::BAD_REQUEST)?;
    
    // Get parent_id from user_id
    let parent_id = sqlx::query_scalar::<_, Uuid>(
        "SELECT id FROM parents WHERE user_id = $1 AND is_active = true"
    )
    .bind(user_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|e| {
        tracing::error!("Database error fetching parent: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?
    .ok_or(StatusCode::FORBIDDEN)?;

    // Verify parent has access to this child
    let has_access: bool = sqlx::query_scalar(
        "SELECT EXISTS(SELECT 1 FROM student_parents WHERE parent_id = $1 AND student_id = $2)"
    )
    .bind(parent_id)
    .bind(student_id)
    .fetch_one(&state.db)
    .await
    .map_err(|e| {
        tracing::error!("Database error checking access: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    if !has_access {
        return Err(StatusCode::FORBIDDEN);
    }

    // Build query
    let mut query = String::from(
        "SELECT 
            br.id,
            br.awarded_at as awarded_date,
            br.title,
            br.description,
            bc.name as category,
            br.points,
            br.recognition_type,
            br.certificate_url,
            st.full_name as awarded_by
         FROM behavior_rewards br
         JOIN behavior_categories bc ON br.category_id = bc.id
         JOIN staff st ON br.awarded_by = st.id
         WHERE br.student_id = $1"
    );

    // Add date filters
    let mut param_idx = 2;
    if params.from_date.is_some() {
        query.push_str(&format!(" AND br.awarded_at >= ${}", param_idx));
        param_idx += 1;
    }
    if params.to_date.is_some() {
        query.push_str(&format!(" AND br.awarded_at <= ${}", param_idx));
    }

    query.push_str(" ORDER BY br.awarded_at DESC");

    // Execute query
    let mut db_query = sqlx::query_as::<_, BehaviorReward>(&query).bind(student_id);
    
    if let Some(from_date) = &params.from_date {
        db_query = db_query.bind(from_date);
    }
    if let Some(to_date) = &params.to_date {
        db_query = db_query.bind(to_date);
    }

    let rewards = db_query
        .fetch_all(&state.db)
        .await
        .map_err(|e| {
            tracing::error!("Database error fetching behavior rewards: {}", e);
            StatusCode::INTERNAL_SERVER_ERROR
        })?;

    Ok(Json(rewards))
}

/// Get behavior summary for a child
pub async fn get_behavior_summary(
    State(state): State<Arc<AppState>>,
    axum::Extension(auth_user): axum::Extension<AuthUser>,
    Path(student_id): Path<Uuid>,
) -> Result<Json<BehaviorSummary>, StatusCode> {
    let user_id = auth_user.user_id.parse::<Uuid>().map_err(|_| StatusCode::BAD_REQUEST)?;
    
    // Get parent_id from user_id
    let parent_id = sqlx::query_scalar::<_, Uuid>(
        "SELECT id FROM parents WHERE user_id = $1 AND is_active = true"
    )
    .bind(user_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|e| {
        tracing::error!("Database error fetching parent: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?
    .ok_or(StatusCode::FORBIDDEN)?;

    // Verify parent has access to this child
    let has_access: bool = sqlx::query_scalar(
        "SELECT EXISTS(SELECT 1 FROM student_parents WHERE parent_id = $1 AND student_id = $2)"
    )
    .bind(parent_id)
    .bind(student_id)
    .fetch_one(&state.db)
    .await
    .map_err(|e| {
        tracing::error!("Database error checking access: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    if !has_access {
        return Err(StatusCode::FORBIDDEN);
    }

    // Get current academic year
    let academic_year_id: Option<Uuid> = sqlx::query_scalar(
        "SELECT id FROM academic_years 
         WHERE is_current = true 
         AND school_id = (SELECT school_id FROM students WHERE id = $1)
         LIMIT 1"
    )
    .bind(student_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|e| {
        tracing::error!("Database error fetching academic year: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    // Get summary from student_behavior_summary or calculate
    let summary = if let Some(year_id) = academic_year_id {
        sqlx::query(
            "SELECT 
                COALESCE(total_incidents, 0) as total_incidents,
                COALESCE(total_rewards, 0) as total_rewards,
                COALESCE(net_points, 0) as net_points,
                COALESCE(total_positive_points, 0) as positive_points,
                COALESCE(total_negative_points, 0) as negative_points,
                behavior_grade
             FROM student_behavior_summary
             WHERE student_id = $1 AND academic_year_id = $2"
        )
        .bind(student_id)
        .bind(year_id)
        .fetch_optional(&state.db)
        .await
        .map_err(|e| {
            tracing::error!("Database error fetching behavior summary: {}", e);
            StatusCode::INTERNAL_SERVER_ERROR
        })?
    } else {
        None
    };

    if let Some(row) = summary {
        Ok(Json(BehaviorSummary {
            total_incidents: row.try_get("total_incidents").unwrap_or(0),
            total_rewards: row.try_get("total_rewards").unwrap_or(0),
            net_points: row.try_get("net_points").unwrap_or(0),
            positive_points: row.try_get("positive_points").unwrap_or(0),
            negative_points: row.try_get("negative_points").unwrap_or(0),
            behavior_grade: row.try_get("behavior_grade").ok(),
        }))
    } else {
        // Calculate on the fly
        let stats = sqlx::query(
            "SELECT 
                (SELECT COUNT(*) FROM behavior_incidents 
                 WHERE student_id = $1 AND is_confidential = false) as total_incidents,
                (SELECT COUNT(*) FROM behavior_rewards WHERE student_id = $1) as total_rewards,
                (SELECT COALESCE(SUM(points), 0) FROM behavior_rewards br
                 JOIN behavior_categories bc ON br.category_id = bc.id
                 WHERE br.student_id = $1) as positive_points,
                (SELECT COALESCE(SUM(ABS(bc.points)), 0) FROM behavior_incidents bi
                 JOIN behavior_categories bc ON bi.category_id = bc.id
                 WHERE bi.student_id = $1 AND bi.is_confidential = false) as negative_points"
        )
        .bind(student_id)
        .fetch_one(&state.db)
        .await
        .map_err(|e| {
            tracing::error!("Database error calculating behavior summary: {}", e);
            StatusCode::INTERNAL_SERVER_ERROR
        })?;

        let positive: i32 = stats.try_get("positive_points").unwrap_or(0);
        let negative: i32 = stats.try_get("negative_points").unwrap_or(0);

        Ok(Json(BehaviorSummary {
            total_incidents: stats.try_get("total_incidents").unwrap_or(0),
            total_rewards: stats.try_get("total_rewards").unwrap_or(0),
            net_points: positive - negative,
            positive_points: positive,
            negative_points: negative,
            behavior_grade: None,
        }))
    }
}

/// Get behavior categories
pub async fn get_behavior_categories(
    State(state): State<Arc<AppState>>,
    axum::Extension(auth_user): axum::Extension<AuthUser>,
) -> Result<Json<Vec<serde_json::Value>>, StatusCode> {
    let user_id = auth_user.user_id.parse::<Uuid>().map_err(|_| StatusCode::BAD_REQUEST)?;
    
    // Get school_id from parent
    let school_id = sqlx::query_scalar::<_, Uuid>(
        "SELECT school_id FROM parents WHERE user_id = $1 AND is_active = true"
    )
    .bind(user_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|e| {
        tracing::error!("Database error fetching parent: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?
    .ok_or(StatusCode::FORBIDDEN)?;

    let categories = sqlx::query(
        "SELECT 
            id, name, code, category_type, points, description
         FROM behavior_categories
         WHERE school_id = $1 AND is_active = true
         ORDER BY category_type, display_order"
    )
    .bind(school_id)
    .fetch_all(&state.db)
    .await
    .map_err(|e| {
        tracing::error!("Database error fetching behavior categories: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    let result: Vec<serde_json::Value> = categories
        .into_iter()
        .map(|row| {
            serde_json::json!({
                "id": row.try_get::<Uuid, _>("id").unwrap_or(Uuid::nil()),
                "name": row.try_get::<String, _>("name").unwrap_or_default(),
                "code": row.try_get::<String, _>("code").unwrap_or_default(),
                "category_type": row.try_get::<String, _>("category_type").unwrap_or_default(),
                "points": row.try_get::<i32, _>("points").unwrap_or(0),
                "description": row.try_get::<String, _>("description").ok(),
            })
        })
        .collect();

    Ok(Json(result))
}
