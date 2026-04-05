//! Parent Portal - Leave Request Module
//!
//! Handles leave requests submitted by parents on behalf of their children.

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

/// Leave request submitted by parent
#[derive(Debug, Serialize, FromRow)]
pub struct ParentLeaveRequest {
    pub id: Uuid,
    pub student_id: Uuid,
    pub student_name: String,
    pub leave_type_id: Uuid,
    pub leave_type_name: String,
    pub start_date: NaiveDate,
    pub end_date: NaiveDate,
    pub days_requested: i32,
    pub reason: String,
    pub attachment_url: Option<String>,
    pub status: String,
    pub applied_at: DateTime<Utc>,
    pub reviewed_by: Option<String>,
    pub review_remarks: Option<String>,
    pub approved_by: Option<String>,
    pub approval_remarks: Option<String>,
}

/// Create leave request payload
#[derive(Debug, Deserialize)]
pub struct CreateLeaveRequest {
    pub student_id: Uuid,
    pub leave_type_id: Uuid,
    pub start_date: NaiveDate,
    pub end_date: NaiveDate,
    pub reason: String,
    pub attachment_url: Option<String>,
}

/// Query parameters for filtering leave requests
#[derive(Debug, Deserialize)]
pub struct LeaveFilter {
    pub status: Option<String>,
    pub student_id: Option<Uuid>,
}

/// Get all leave requests for parent's children
pub async fn list_leave_requests(
    State(state): State<Arc<AppState>>,
    axum::Extension(auth_user): axum::Extension<AuthUser>,
    Query(params): Query<LeaveFilter>,
) -> Result<Json<Vec<ParentLeaveRequest>>, StatusCode> {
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

    // Build query
    let mut query = String::from(
        "SELECT 
            sl.id,
            sl.student_id,
            s.full_name as student_name,
            sl.leave_type_id,
            slt.name as leave_type_name,
            sl.start_date,
            sl.end_date,
            sl.start_date - sl.end_date + 1 as days_requested,
            sl.reason,
            sl.document_url as attachment_url,
            sl.status,
            sl.applied_at,
            reviewed.full_name as reviewed_by,
            sl.review_remarks,
            approved.full_name as approved_by,
            sl.approval_remarks
         FROM student_leaves sl
         JOIN students s ON sl.student_id = s.id
         JOIN student_leave_types slt ON sl.leave_type_id = slt.id
         JOIN student_parents sp ON s.id = sp.student_id
         LEFT JOIN staff reviewed ON sl.reviewed_by = reviewed.id
         LEFT JOIN staff approved ON sl.approved_by = approved.id
         WHERE sp.parent_id = $1"
    );

    // Add filters
    if params.status.is_some() {
        query.push_str(" AND sl.status = $2");
    }
    if params.student_id.is_some() {
        query.push_str(" AND sl.student_id = $3");
    }

    query.push_str(" ORDER BY sl.applied_at DESC");

    // Execute query
    let mut db_query = sqlx::query_as::<_, ParentLeaveRequest>(&query).bind(parent_id);
    
    if let Some(status) = &params.status {
        db_query = db_query.bind(status);
    }
    if let Some(student_id) = &params.student_id {
        db_query = db_query.bind(student_id);
    }

    let requests = db_query
        .fetch_all(&state.db)
        .await
        .map_err(|e| {
            tracing::error!("Database error fetching leave requests: {}", e);
            StatusCode::INTERNAL_SERVER_ERROR
        })?;

    Ok(Json(requests))
}

/// Get leave request detail
pub async fn get_leave_request_detail(
    State(state): State<Arc<AppState>>,
    axum::Extension(auth_user): axum::Extension<AuthUser>,
    Path(leave_id): Path<Uuid>,
) -> Result<Json<ParentLeaveRequest>, StatusCode> {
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

    // Get leave request with verification
    let request = sqlx::query_as::<_, ParentLeaveRequest>(
        "SELECT 
            sl.id,
            sl.student_id,
            s.full_name as student_name,
            sl.leave_type_id,
            slt.name as leave_type_name,
            sl.start_date,
            sl.end_date,
            sl.end_date - sl.start_date + 1 as days_requested,
            sl.reason,
            sl.document_url as attachment_url,
            sl.status,
            sl.applied_at,
            reviewed.full_name as reviewed_by,
            sl.review_remarks,
            approved.full_name as approved_by,
            sl.approval_remarks
         FROM student_leaves sl
         JOIN students s ON sl.student_id = s.id
         JOIN student_leave_types slt ON sl.leave_type_id = slt.id
         JOIN student_parents sp ON s.id = sp.student_id
         LEFT JOIN staff reviewed ON sl.reviewed_by = reviewed.id
         LEFT JOIN staff approved ON sl.approved_by = approved.id
         WHERE sl.id = $1 AND sp.parent_id = $2"
    )
    .bind(leave_id)
    .bind(parent_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|e| {
        tracing::error!("Database error fetching leave request: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?
    .ok_or(StatusCode::NOT_FOUND)?;

    Ok(Json(request))
}

/// Submit leave request on behalf of child
pub async fn create_leave_request(
    State(state): State<Arc<AppState>>,
    axum::Extension(auth_user): axum::Extension<AuthUser>,
    Json(req): Json<CreateLeaveRequest>,
) -> Result<Json<serde_json::Value>, StatusCode> {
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
    .bind(req.student_id)
    .fetch_one(&state.db)
    .await
    .map_err(|e| {
        tracing::error!("Database error checking access: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    if !has_access {
        return Err(StatusCode::FORBIDDEN);
    }

    // Get school_id from parent
    let school_id: Uuid = sqlx::query_scalar("SELECT school_id FROM parents WHERE id = $1")
        .bind(parent_id)
        .fetch_one(&state.db)
        .await
        .map_err(|e| {
            tracing::error!("Database error fetching school: {}", e);
            StatusCode::INTERNAL_SERVER_ERROR
        })?;

    // Validate dates
    if req.end_date < req.start_date {
        return Err(StatusCode::BAD_REQUEST);
    }

    let leave_id = Uuid::new_v4();

    sqlx::query(
        "INSERT INTO student_leaves (
            id, school_id, student_id, leave_type_id, start_date, end_date,
            reason, document_url, status, applied_at, created_at, updated_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'pending', NOW(), NOW(), NOW())"
    )
    .bind(leave_id)
    .bind(school_id)
    .bind(req.student_id)
    .bind(req.leave_type_id)
    .bind(req.start_date)
    .bind(req.end_date)
    .bind(&req.reason)
    .bind(&req.attachment_url)
    .execute(&state.db)
    .await
    .map_err(|e| {
        tracing::error!("Database error creating leave request: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    // Log parent activity
    let _ = sqlx::query(
        "INSERT INTO parent_activity_logs (parent_id, activity_type, description, student_id, created_at)
         VALUES ($1, 'leave_request', 'Submitted leave request', $2, NOW())"
    )
    .bind(parent_id)
    .bind(req.student_id)
    .execute(&state.db)
    .await;

    Ok(Json(serde_json::json!({
        "message": "Leave request submitted successfully",
        "leave_id": leave_id,
        "status": "pending"
    })))
}

/// Cancel pending leave request
pub async fn cancel_leave_request(
    State(state): State<Arc<AppState>>,
    axum::Extension(auth_user): axum::Extension<AuthUser>,
    Path(leave_id): Path<Uuid>,
) -> Result<Json<serde_json::Value>, StatusCode> {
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

    // Verify parent owns this leave request and it's still pending
    let leave = sqlx::query(
        "SELECT sl.id, sl.student_id, sl.status
         FROM student_leaves sl
         JOIN student_parents sp ON sl.student_id = sp.student_id
         WHERE sl.id = $1 AND sp.parent_id = $2"
    )
    .bind(leave_id)
    .bind(parent_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|e| {
        tracing::error!("Database error fetching leave request: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    if let Some(row) = leave {
        let status: String = row.try_get("status").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
        let student_id: Uuid = row.try_get("student_id").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
        
        if status != "pending" {
            return Err(StatusCode::BAD_REQUEST);
        }

        sqlx::query(
            "UPDATE student_leaves 
             SET status = 'cancelled', cancelled_at = NOW(), updated_at = NOW()
             WHERE id = $1"
        )
        .bind(leave_id)
        .execute(&state.db)
        .await
        .map_err(|e| {
            tracing::error!("Database error cancelling leave request: {}", e);
            StatusCode::INTERNAL_SERVER_ERROR
        })?;

        // Log parent activity
        let _ = sqlx::query(
            "INSERT INTO parent_activity_logs (parent_id, activity_type, description, student_id, created_at)
             VALUES ($1, 'leave_cancel', 'Cancelled leave request', $2, NOW())"
        )
        .bind(parent_id)
        .bind(student_id)
        .execute(&state.db)
        .await;

        Ok(Json(serde_json::json!({
            "message": "Leave request cancelled successfully",
            "leave_id": leave_id
        })))
    } else {
        Err(StatusCode::NOT_FOUND)
    }
}

/// Get available leave types
pub async fn get_leave_types(
    State(state): State<Arc<AppState>>,
    axum::Extension(auth_user): axum::Extension<AuthUser>,
) -> Result<Json<Vec<serde_json::Value>>, StatusCode> {
    let user_id = auth_user.user_id.parse::<Uuid>().map_err(|_| StatusCode::BAD_REQUEST)?;
    
    // Get parent_id and school_id from user_id
    let row = sqlx::query("SELECT id, school_id FROM parents WHERE user_id = $1 AND is_active = true")
        .bind(user_id)
        .fetch_optional(&state.db)
        .await
        .map_err(|e| {
            tracing::error!("Database error fetching parent: {}", e);
            StatusCode::INTERNAL_SERVER_ERROR
        })?
        .ok_or(StatusCode::FORBIDDEN)?;

    let school_id: Uuid = row.try_get("school_id").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    let types = sqlx::query(
        "SELECT 
            id, name, code, description, max_days_per_year,
            requires_document, requires_approval
         FROM student_leave_types
         WHERE school_id = $1 AND is_active = true
         ORDER BY name"
    )
    .bind(school_id)
    .fetch_all(&state.db)
    .await
    .map_err(|e| {
        tracing::error!("Database error fetching leave types: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    let result: Vec<serde_json::Value> = types
        .into_iter()
        .map(|row| {
            serde_json::json!({
                "id": row.try_get::<Uuid, _>("id").unwrap_or(Uuid::nil()),
                "name": row.try_get::<String, _>("name").unwrap_or_default(),
                "code": row.try_get::<String, _>("code").unwrap_or_default(),
                "description": row.try_get::<String, _>("description").ok(),
                "max_days_per_year": row.try_get::<i32, _>("max_days_per_year").unwrap_or(0),
                "requires_document": row.try_get::<bool, _>("requires_document").unwrap_or(false),
                "requires_approval": row.try_get::<bool, _>("requires_approval").unwrap_or(true),
            })
        })
        .collect();

    Ok(Json(result))
}
