//! Parent Portal - Document Access Module
//!
//! Handles document viewing and downloading for parents to access their children's records.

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

/// Document view for parent portal
#[derive(Debug, Serialize, FromRow)]
pub struct DocumentView {
    pub id: Uuid,
    pub document_type: String,
    pub title: String,
    pub file_url: String,
    pub file_type: String,
    pub uploaded_at: DateTime<Utc>,
    pub academic_year: Option<String>,
    pub term: Option<String>,
    pub file_size: Option<i32>,
    pub is_verified: bool,
}

/// Query parameters for filtering documents
#[derive(Debug, Deserialize)]
pub struct DocumentFilter {
    pub document_type: Option<String>,
    pub academic_year: Option<String>,
}

/// Get documents for a specific child
pub async fn get_child_documents(
    State(state): State<Arc<AppState>>,
    axum::Extension(auth_user): axum::Extension<AuthUser>,
    Path(student_id): Path<Uuid>,
    Query(params): Query<DocumentFilter>,
) -> Result<Json<Vec<DocumentView>>, StatusCode> {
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
            sd.id,
            sd.document_type,
            sd.title,
            sd.file_url,
            sd.file_type,
            sd.file_size,
            sd.created_at as uploaded_at,
            sd.is_verified,
            ay.name as academic_year
         FROM student_documents sd
         LEFT JOIN academic_years ay ON sd.academic_year_id = ay.id
         WHERE sd.student_id = $1"
    );

    // Add filters
    if params.document_type.is_some() {
        query.push_str(" AND sd.document_type = $2");
    }
    if params.academic_year.is_some() {
        query.push_str(" AND ay.name = $3");
    }

    query.push_str(" ORDER BY sd.created_at DESC");

    // Execute query
    let mut db_query = sqlx::query_as::<_, DocumentView>(&query).bind(student_id);
    
    if let Some(doc_type) = &params.document_type {
        db_query = db_query.bind(doc_type);
    }
    if let Some(year) = &params.academic_year {
        db_query = db_query.bind(year);
    }

    let documents = db_query
        .fetch_all(&state.db)
        .await
        .map_err(|e| {
            tracing::error!("Database error fetching documents: {}", e);
            StatusCode::INTERNAL_SERVER_ERROR
        })?;

    Ok(Json(documents))
}

/// Get document detail and log access
pub async fn get_document_detail(
    State(state): State<Arc<AppState>>,
    axum::Extension(auth_user): axum::Extension<AuthUser>,
    Path((student_id, document_id)): Path<(Uuid, Uuid)>,
) -> Result<Json<DocumentView>, StatusCode> {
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

    // Get document
    let document = sqlx::query_as::<_, DocumentView>(
        "SELECT 
            sd.id,
            sd.document_type,
            sd.title,
            sd.file_url,
            sd.file_type,
            sd.file_size,
            sd.created_at as uploaded_at,
            sd.is_verified,
            ay.name as academic_year
         FROM student_documents sd
         LEFT JOIN academic_years ay ON sd.academic_year_id = ay.id
         WHERE sd.id = $1 AND sd.student_id = $2"
    )
    .bind(document_id)
    .bind(student_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|e| {
        tracing::error!("Database error fetching document: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?
    .ok_or(StatusCode::NOT_FOUND)?;

    // Log document access (async, don't wait)
    let _ = sqlx::query(
        "INSERT INTO document_access_logs (document_id, parent_id, student_id, accessed_at, ip_address)
         VALUES ($1, $2, $3, NOW(), $4)"
    )
    .bind(document_id)
    .bind(parent_id)
    .bind(student_id)
    .bind("") // IP tracking would need to be extracted from request
    .execute(&state.db)
    .await;

    Ok(Json(document))
}

/// Download document (returns download URL)
pub async fn download_document(
    State(state): State<Arc<AppState>>,
    axum::Extension(auth_user): axum::Extension<AuthUser>,
    Path(document_id): Path<Uuid>,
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

    // Get document and verify parent has access to the student
    let document = sqlx::query(
        "SELECT sd.id, sd.file_url, sd.title, sd.student_id
         FROM student_documents sd
         JOIN student_parents sp ON sd.student_id = sp.student_id
         WHERE sd.id = $1 AND sp.parent_id = $2"
    )
    .bind(document_id)
    .bind(parent_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|e| {
        tracing::error!("Database error fetching document: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?
    .ok_or(StatusCode::NOT_FOUND)?;

    let file_url: String = document.try_get("file_url").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    let title: String = document.try_get("title").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    let student_id: Uuid = document.try_get("student_id").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    // Log document download
    let _ = sqlx::query(
        "INSERT INTO document_access_logs (document_id, parent_id, student_id, accessed_at, action)
         VALUES ($1, $2, $3, NOW(), 'download')"
    )
    .bind(document_id)
    .bind(parent_id)
    .bind(student_id)
    .execute(&state.db)
    .await;

    Ok(Json(serde_json::json!({
        "document_id": document_id,
        "download_url": file_url,
        "title": title,
        "message": "Document ready for download"
    })))
}

/// Get available document types for a student
pub async fn get_document_types(
    State(state): State<Arc<AppState>>,
    axum::Extension(auth_user): axum::Extension<AuthUser>,
    Path(student_id): Path<Uuid>,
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

    let types = sqlx::query(
        "SELECT 
            document_type,
            COUNT(*) as count
         FROM student_documents
         WHERE student_id = $1
         GROUP BY document_type
         ORDER BY document_type"
    )
    .bind(student_id)
    .fetch_all(&state.db)
    .await
    .map_err(|e| {
        tracing::error!("Database error fetching document types: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    let result: Vec<serde_json::Value> = types
        .into_iter()
        .map(|row| {
            serde_json::json!({
                "type": row.try_get::<String, _>("document_type").unwrap_or_default(),
                "count": row.try_get::<i64, _>("count").unwrap_or(0),
            })
        })
        .collect();

    Ok(Json(result))
}
