//! Parent Portal - Assignment Tracking Module
//!
//! Handles assignment/homework viewing for parents to monitor their children's academic work.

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

/// Assignment view for parent portal
#[derive(Debug, Serialize, FromRow)]
pub struct AssignmentView {
    pub id: Uuid,
    pub title: String,
    pub subject: String,
    pub instructions: String,
    pub due_date: NaiveDate,
    pub total_marks: f64,
    pub submission_status: String, // "submitted", "not_submitted", "late", "graded"
    pub marks_obtained: Option<f64>,
    pub teacher_feedback: Option<String>,
    pub submitted_at: Option<DateTime<Utc>>,
    pub teacher_name: String,
    pub homework_type: String,
    pub attachments: serde_json::Value,
}

/// Query parameters for filtering assignments
#[derive(Debug, Deserialize)]
pub struct AssignmentFilter {
    pub status: Option<String>, // pending, completed, overdue, graded
    pub sort_by: Option<String>, // due_date, submitted_at
}

/// Get assignments for a specific child
pub async fn get_child_assignments(
    State(state): State<Arc<AppState>>,
    axum::Extension(auth_user): axum::Extension<AuthUser>,
    Path(student_id): Path<Uuid>,
    Query(params): Query<AssignmentFilter>,
) -> Result<Json<Vec<AssignmentView>>, StatusCode> {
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

    // Build query based on filters
    let mut query = String::from(
        "SELECT 
            h.id,
            h.title,
            s.name as subject,
            h.description as instructions,
            h.due_date,
            h.total_marks,
            h.homework_type,
            h.attachments,
            st.full_name as teacher_name,
            hs.submitted_at,
            hs.marks_obtained,
            hs.teacher_feedback,
            CASE 
                WHEN hs.id IS NOT NULL AND hs.marks_obtained IS NOT NULL THEN 'graded'
                WHEN hs.id IS NOT NULL THEN 'submitted'
                WHEN h.due_date < CURRENT_DATE THEN 'overdue'
                ELSE 'not_submitted'
            END as submission_status
         FROM homework h
         JOIN subjects s ON h.subject_id = s.id
         JOIN staff st ON h.teacher_id = st.id
         JOIN students stud ON h.class_id = stud.class_id AND (h.section_id = stud.section_id OR h.section_id IS NULL)
         LEFT JOIN homework_submissions hs ON h.id = hs.homework_id AND hs.student_id = stud.id
         WHERE stud.id = $1
         AND h.status = 'published'"
    );

    // Add status filter
    if let Some(status) = &params.status {
        match status.as_str() {
            "pending" => query.push_str(" AND hs.id IS NULL AND h.due_date >= CURRENT_DATE"),
            "completed" => query.push_str(" AND hs.id IS NOT NULL"),
            "overdue" => query.push_str(" AND hs.id IS NULL AND h.due_date < CURRENT_DATE"),
            "graded" => query.push_str(" AND hs.marks_obtained IS NOT NULL"),
            _ => {}
        }
    }

    // Add sorting
    let sort_column = match params.sort_by.as_deref() {
        Some("submitted_at") => "hs.submitted_at",
        _ => "h.due_date",
    };
    query.push_str(&format!(" ORDER BY {} DESC", sort_column));

    let assignments = sqlx::query_as::<_, AssignmentView>(&query)
        .bind(student_id)
        .fetch_all(&state.db)
        .await
        .map_err(|e| {
            tracing::error!("Database error fetching assignments: {}", e);
            StatusCode::INTERNAL_SERVER_ERROR
        })?;

    Ok(Json(assignments))
}

/// Get all assignments across all children for a parent
pub async fn get_all_children_assignments(
    State(state): State<Arc<AppState>>,
    axum::Extension(auth_user): axum::Extension<AuthUser>,
) -> Result<Json<Vec<serde_json::Value>>, StatusCode> {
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

    let assignments = sqlx::query(
        "SELECT 
            h.id,
            h.title,
            s.name as subject,
            h.due_date,
            h.total_marks,
            st.full_name as teacher_name,
            stud.full_name as student_name,
            stud.id as student_id,
            CASE 
                WHEN hs.id IS NOT NULL AND hs.marks_obtained IS NOT NULL THEN 'graded'
                WHEN hs.id IS NOT NULL THEN 'submitted'
                WHEN h.due_date < CURRENT_DATE THEN 'overdue'
                ELSE 'not_submitted'
            END as submission_status,
            hs.marks_obtained,
            hs.submitted_at
         FROM homework h
         JOIN subjects s ON h.subject_id = s.id
         JOIN staff st ON h.teacher_id = st.id
         JOIN students stud ON h.class_id = stud.class_id AND (h.section_id = stud.section_id OR h.section_id IS NULL)
         JOIN student_parents sp ON stud.id = sp.student_id
         LEFT JOIN homework_submissions hs ON h.id = hs.homework_id AND hs.student_id = stud.id
         WHERE sp.parent_id = $1
         AND h.status = 'published'
         AND h.due_date >= CURRENT_DATE - INTERVAL '30 days'
         ORDER BY h.due_date ASC"
    )
    .bind(parent_id)
    .fetch_all(&state.db)
    .await
    .map_err(|e| {
        tracing::error!("Database error fetching assignments: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    let result: Vec<serde_json::Value> = assignments
        .into_iter()
        .map(|row| {
            serde_json::json!({
                "id": row.try_get::<Uuid, _>("id").unwrap_or(Uuid::nil()),
                "title": row.try_get::<String, _>("title").unwrap_or_default(),
                "subject": row.try_get::<String, _>("subject").unwrap_or_default(),
                "due_date": row.try_get::<NaiveDate, _>("due_date").ok(),
                "total_marks": row.try_get::<f64, _>("total_marks").unwrap_or(0.0),
                "teacher_name": row.try_get::<String, _>("teacher_name").unwrap_or_default(),
                "student_name": row.try_get::<String, _>("student_name").unwrap_or_default(),
                "student_id": row.try_get::<Uuid, _>("student_id").unwrap_or(Uuid::nil()),
                "submission_status": row.try_get::<String, _>("submission_status").unwrap_or_default(),
                "marks_obtained": row.try_get::<f64, _>("marks_obtained").ok(),
                "submitted_at": row.try_get::<DateTime<Utc>, _>("submitted_at").ok(),
            })
        })
        .collect();

    Ok(Json(result))
}

/// Get assignment statistics for a child
pub async fn get_assignment_statistics(
    State(state): State<Arc<AppState>>,
    axum::Extension(auth_user): axum::Extension<AuthUser>,
    Path(student_id): Path<Uuid>,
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

    let stats = sqlx::query(
        "SELECT 
            COUNT(*) as total_assignments,
            COUNT(CASE WHEN hs.id IS NOT NULL THEN 1 END) as submitted,
            COUNT(CASE WHEN hs.id IS NULL AND h.due_date < CURRENT_DATE THEN 1 END) as overdue,
            COUNT(CASE WHEN hs.id IS NULL AND h.due_date >= CURRENT_DATE THEN 1 END) as pending,
            COUNT(CASE WHEN hs.marks_obtained IS NOT NULL THEN 1 END) as graded,
            AVG(hs.marks_obtained) as average_marks
         FROM homework h
         JOIN students stud ON h.class_id = stud.class_id AND (h.section_id = stud.section_id OR h.section_id IS NULL)
         LEFT JOIN homework_submissions hs ON h.id = hs.homework_id AND hs.student_id = stud.id
         WHERE stud.id = $1
         AND h.status = 'published'
         AND h.due_date >= CURRENT_DATE - INTERVAL '90 days'"
    )
    .bind(student_id)
    .fetch_one(&state.db)
    .await
    .map_err(|e| {
        tracing::error!("Database error fetching statistics: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    Ok(Json(serde_json::json!({
        "total_assignments": stats.try_get::<i64, _>("total_assignments").unwrap_or(0),
        "submitted": stats.try_get::<i64, _>("submitted").unwrap_or(0),
        "overdue": stats.try_get::<i64, _>("overdue").unwrap_or(0),
        "pending": stats.try_get::<i64, _>("pending").unwrap_or(0),
        "graded": stats.try_get::<i64, _>("graded").unwrap_or(0),
        "average_marks": stats.try_get::<f64, _>("average_marks").unwrap_or(0.0),
    })))
}
