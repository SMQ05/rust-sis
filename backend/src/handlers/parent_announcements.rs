//! Parent Portal - Announcements Module
//!
//! Handles school announcements for parents.

use axum::{
    extract::{Path, Query, State},
    http::StatusCode,
    Json,
};
use chrono::{DateTime, Utc};
use serde::{Deserialize, Serialize};
use std::sync::Arc;
use uuid::Uuid;

use crate::AppState;
use crate::middleware::auth::AuthUser;
use sqlx::Row;

/// Announcement view for parent portal
#[derive(Debug, Serialize)]
pub struct AnnouncementView {
    pub id: Uuid,
    pub title: String,
    pub content: String,
    pub category: String,
    pub target_audience: Vec<String>,
    pub published_at: DateTime<Utc>,
    pub is_pinned: bool,
    pub is_urgent: bool,
    pub attachments: Vec<Attachment>,
    pub is_read: bool,
}

/// Attachment structure
#[derive(Debug, Serialize, Deserialize)]
pub struct Attachment {
    pub name: String,
    pub url: String,
    pub file_type: String,
}

/// Query parameters for filtering announcements
#[derive(Debug, Deserialize)]
pub struct AnnouncementFilter {
    pub category: Option<String>,
    pub unread_only: Option<bool>,
}

/// Get announcements for parent
pub async fn get_announcements(
    State(state): State<Arc<AppState>>,
    axum::Extension(auth_user): axum::Extension<AuthUser>,
    Query(params): Query<AnnouncementFilter>,
) -> Result<Json<Vec<AnnouncementView>>, StatusCode> {
    let user_id = auth_user.user_id.parse::<Uuid>().map_err(|_| StatusCode::BAD_REQUEST)?;
    
    // Get parent info
    let row = sqlx::query("SELECT id, school_id FROM parents WHERE user_id = $1 AND is_active = true")
        .bind(user_id)
        .fetch_optional(&state.db)
        .await
        .map_err(|e| {
            tracing::error!("Database error fetching parent: {}", e);
            StatusCode::INTERNAL_SERVER_ERROR
        })?
        .ok_or(StatusCode::FORBIDDEN)?;

    let parent_id: Uuid = row.try_get("id").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    let school_id: Uuid = row.try_get("school_id").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    // Get announcements relevant to parents
    let mut query = String::from(
        "SELECT 
            pa.id,
            pa.title,
            pa.content,
            pa.announcement_type as category,
            pa.target_audience,
            pa.publish_at as published_at,
            pa.is_pinned,
            pa.is_urgent,
            pa.attachments,
            EXISTS(SELECT 1 FROM portal_announcement_views pav 
                   WHERE pav.announcement_id = pa.id AND pav.user_id = $1) as is_read
         FROM portal_announcements pa
         WHERE pa.school_id = $2
         AND pa.status = 'published'
         AND pa.publish_at <= CURRENT_TIMESTAMP
         AND (pa.expires_at IS NULL OR pa.expires_at > CURRENT_TIMESTAMP)
         AND (pa.target_audience = 'all' OR pa.target_audience = 'parents')"
    );

    // Add category filter
    if params.category.is_some() {
        query.push_str(" AND pa.announcement_type = $3");
    }

    // Add unread filter
    if params.unread_only == Some(true) {
        query.push_str(" AND NOT EXISTS(SELECT 1 FROM portal_announcement_views pav 
                       WHERE pav.announcement_id = pa.id AND pav.user_id = $1)");
    }

    query.push_str(" ORDER BY pa.is_pinned DESC, pa.publish_at DESC");

    // Execute query
    let mut db_query = sqlx::query(&query)
        .bind(parent_id)
        .bind(school_id);
    
    if let Some(category) = &params.category {
        db_query = db_query.bind(category);
    }

    let rows = db_query
        .fetch_all(&state.db)
        .await
        .map_err(|e| {
            tracing::error!("Database error fetching announcements: {}", e);
            StatusCode::INTERNAL_SERVER_ERROR
        })?;

    let announcements: Vec<AnnouncementView> = rows
        .into_iter()
        .map(|row| {
            let attachments_json: serde_json::Value = row.try_get("attachments").unwrap_or(serde_json::json!([]));
            let attachments: Vec<Attachment> = serde_json::from_value(attachments_json).unwrap_or_default();
            
            AnnouncementView {
                id: row.try_get("id").unwrap_or(Uuid::nil()),
                title: row.try_get("title").unwrap_or_default(),
                content: row.try_get("content").unwrap_or_default(),
                category: row.try_get("category").unwrap_or_default(),
                target_audience: vec!["parents".to_string()],
                published_at: row.try_get("published_at").unwrap_or(DateTime::UNIX_EPOCH),
                is_pinned: row.try_get("is_pinned").unwrap_or(false),
                is_urgent: row.try_get("is_urgent").unwrap_or(false),
                attachments,
                is_read: row.try_get("is_read").unwrap_or(false),
            }
        })
        .collect();

    Ok(Json(announcements))
}

/// Get announcement detail and mark as read
pub async fn get_announcement_detail(
    State(state): State<Arc<AppState>>,
    axum::Extension(auth_user): axum::Extension<AuthUser>,
    Path(announcement_id): Path<Uuid>,
) -> Result<Json<AnnouncementView>, StatusCode> {
    let user_id = auth_user.user_id.parse::<Uuid>().map_err(|_| StatusCode::BAD_REQUEST)?;
    
    // Get parent info
    let row = sqlx::query("SELECT id, school_id FROM parents WHERE user_id = $1 AND is_active = true")
        .bind(user_id)
        .fetch_optional(&state.db)
        .await
        .map_err(|e| {
            tracing::error!("Database error fetching parent: {}", e);
            StatusCode::INTERNAL_SERVER_ERROR
        })?
        .ok_or(StatusCode::FORBIDDEN)?;

    let parent_id: Uuid = row.try_get("id").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    let school_id: Uuid = row.try_get("school_id").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    // Get announcement
    let row = sqlx::query(
        "SELECT 
            pa.id,
            pa.title,
            pa.content,
            pa.announcement_type as category,
            pa.target_audience,
            pa.publish_at as published_at,
            pa.is_pinned,
            pa.is_urgent,
            pa.attachments
         FROM portal_announcements pa
         WHERE pa.id = $1
         AND pa.school_id = $2
         AND pa.status = 'published'
         AND (pa.target_audience = 'all' OR pa.target_audience = 'parents')"
    )
    .bind(announcement_id)
    .bind(school_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|e| {
        tracing::error!("Database error fetching announcement: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?
    .ok_or(StatusCode::NOT_FOUND)?;

    let attachments_json: serde_json::Value = row.try_get("attachments").unwrap_or(serde_json::json!([]));
    let attachments: Vec<Attachment> = serde_json::from_value(attachments_json).unwrap_or_default();

    let announcement = AnnouncementView {
        id: row.try_get("id").unwrap_or(Uuid::nil()),
        title: row.try_get("title").unwrap_or_default(),
        content: row.try_get("content").unwrap_or_default(),
        category: row.try_get("category").unwrap_or_default(),
        target_audience: vec!["parents".to_string()],
        published_at: row.try_get("published_at").unwrap_or(DateTime::UNIX_EPOCH),
        is_pinned: row.try_get("is_pinned").unwrap_or(false),
        is_urgent: row.try_get("is_urgent").unwrap_or(false),
        attachments,
        is_read: true,
    };

    // Mark as read (ignore errors)
    let _ = sqlx::query(
        "INSERT INTO portal_announcement_views (announcement_id, user_id, viewed_at)
         VALUES ($1, $2, CURRENT_TIMESTAMP)
         ON CONFLICT (announcement_id, user_id) DO NOTHING"
    )
    .bind(announcement_id)
    .bind(parent_id)
    .execute(&state.db)
    .await;

    Ok(Json(announcement))
}

/// Mark announcement as read
pub async fn mark_announcement_read(
    State(state): State<Arc<AppState>>,
    axum::Extension(auth_user): axum::Extension<AuthUser>,
    Path(announcement_id): Path<Uuid>,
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

    sqlx::query(
        "INSERT INTO portal_announcement_views (announcement_id, user_id, viewed_at)
         VALUES ($1, $2, CURRENT_TIMESTAMP)
         ON CONFLICT (announcement_id, user_id) DO UPDATE SET viewed_at = CURRENT_TIMESTAMP"
    )
    .bind(announcement_id)
    .bind(parent_id)
    .execute(&state.db)
    .await
    .map_err(|e| {
        tracing::error!("Database error marking announcement read: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    Ok(Json(serde_json::json!({
        "message": "Announcement marked as read",
        "announcement_id": announcement_id
    })))
}

/// Get unread announcement count
pub async fn get_unread_count(
    State(state): State<Arc<AppState>>,
    axum::Extension(auth_user): axum::Extension<AuthUser>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let user_id = auth_user.user_id.parse::<Uuid>().map_err(|_| StatusCode::BAD_REQUEST)?;
    
    // Get parent info
    let row = sqlx::query("SELECT id, school_id FROM parents WHERE user_id = $1 AND is_active = true")
        .bind(user_id)
        .fetch_optional(&state.db)
        .await
        .map_err(|e| {
            tracing::error!("Database error fetching parent: {}", e);
            StatusCode::INTERNAL_SERVER_ERROR
        })?
        .ok_or(StatusCode::FORBIDDEN)?;

    let parent_id: Uuid = row.try_get("id").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    let school_id: Uuid = row.try_get("school_id").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    let count: i64 = sqlx::query_scalar(
        "SELECT COUNT(*)
         FROM portal_announcements pa
         WHERE pa.school_id = $1
         AND pa.status = 'published'
         AND pa.publish_at <= CURRENT_TIMESTAMP
         AND (pa.expires_at IS NULL OR pa.expires_at > CURRENT_TIMESTAMP)
         AND (pa.target_audience = 'all' OR pa.target_audience = 'parents')
         AND NOT EXISTS(
             SELECT 1 FROM portal_announcement_views pav 
             WHERE pav.announcement_id = pa.id AND pav.user_id = $2
         )"
    )
    .bind(school_id)
    .bind(parent_id)
    .fetch_one(&state.db)
    .await
    .map_err(|e| {
        tracing::error!("Database error fetching unread count: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    Ok(Json(serde_json::json!({
        "unread_count": count
    })))
}

/// Get announcement categories
pub async fn get_categories(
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
        "SELECT DISTINCT announcement_type as category, COUNT(*) as count
         FROM portal_announcements
         WHERE school_id = $1
         AND status = 'published'
         AND (target_audience = 'all' OR target_audience = 'parents')
         GROUP BY announcement_type
         ORDER BY announcement_type"
    )
    .bind(school_id)
    .fetch_all(&state.db)
    .await
    .map_err(|e| {
        tracing::error!("Database error fetching categories: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    let result: Vec<serde_json::Value> = categories
        .into_iter()
        .map(|row| {
            serde_json::json!({
                "category": row.try_get::<String, _>("category").unwrap_or_default(),
                "count": row.try_get::<i64, _>("count").unwrap_or(0),
            })
        })
        .collect();

    Ok(Json(result))
}
