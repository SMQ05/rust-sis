use axum::{
    Extension, Json,
    extract::{Path, Query, State},
    http::StatusCode,
};
use serde::{Deserialize, Serialize};
use std::sync::Arc;
use uuid::Uuid;

use crate::AppState;
use crate::middleware::auth::AuthUser;
use crate::models::notification::{
    Notification, NotificationCategory, NotificationPreference, NotificationPriority,
};
use crate::notifications;

#[derive(Debug, Deserialize)]
pub struct NotificationQuery {
    pub unread_only: Option<bool>,
    pub category: Option<String>,
}

#[derive(Debug, Serialize)]
pub struct UnreadCount {
    pub count: i64,
}

#[derive(Debug, Deserialize)]
pub struct SendNotificationRequest {
    pub recipient_ids: Vec<Uuid>,
    pub title: String,
    pub body: String,
    pub category: Option<String>,
    pub priority: Option<String>,
    pub deep_link: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct UpdatePreferencesRequest {
    pub push_enabled: Option<bool>,
    pub email_enabled: Option<bool>,
    pub sms_enabled: Option<bool>,
    pub whatsapp_enabled: Option<bool>,
    pub attendance_enabled: Option<bool>,
    pub assignment_enabled: Option<bool>,
    pub fee_enabled: Option<bool>,
    pub event_enabled: Option<bool>,
    pub health_enabled: Option<bool>,
    pub transport_enabled: Option<bool>,
}

/// GET /api/v1/notifications - List notifications for the current user.
pub async fn list_notifications(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Query(query): Query<NotificationQuery>,
) -> Result<Json<Vec<Notification>>, StatusCode> {
    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;
    let user_id: Uuid = auth.user_id.parse().map_err(|_| StatusCode::BAD_REQUEST)?;

    let notifications = if query.unread_only.unwrap_or(false) {
        sqlx::query_as::<_, Notification>(
            "SELECT * FROM notifications WHERE tenant_id = $1 AND user_id = $2 AND read_at IS NULL ORDER BY created_at DESC LIMIT 50",
        )
        .bind(tenant_id)
        .bind(user_id)
        .fetch_all(&state.db)
        .await
    } else {
        sqlx::query_as::<_, Notification>(
            "SELECT * FROM notifications WHERE tenant_id = $1 AND user_id = $2 ORDER BY created_at DESC LIMIT 50",
        )
        .bind(tenant_id)
        .bind(user_id)
        .fetch_all(&state.db)
        .await
    };

    notifications
        .map(Json)
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)
}

/// GET /api/v1/notifications/unread-count
pub async fn get_unread_count(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
) -> Result<Json<UnreadCount>, StatusCode> {
    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;
    let user_id: Uuid = auth.user_id.parse().map_err(|_| StatusCode::BAD_REQUEST)?;

    let count = notifications::unread_count(&state.db, user_id, tenant_id)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(UnreadCount { count }))
}

/// PUT /api/v1/notifications/:id/read
pub async fn mark_read(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
) -> Result<StatusCode, StatusCode> {
    let user_id: Uuid = auth.user_id.parse().map_err(|_| StatusCode::BAD_REQUEST)?;

    notifications::mark_as_read(&state.db, id, user_id)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(StatusCode::OK)
}

/// PUT /api/v1/notifications/read-all
pub async fn mark_all_read(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;
    let user_id: Uuid = auth.user_id.parse().map_err(|_| StatusCode::BAD_REQUEST)?;

    let count = notifications::mark_all_read(&state.db, user_id, tenant_id)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(serde_json::json!({ "marked_read": count })))
}

/// POST /api/v1/notifications/send - Send a manual notification (admin/teacher only).
pub async fn send_manual_notification(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(req): Json<SendNotificationRequest>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;
    let sender_id: Uuid = auth.user_id.parse().map_err(|_| StatusCode::BAD_REQUEST)?;

    // Only admin roles and teachers can send manual notifications
    let allowed_roles = [
        "super_admin",
        "admin",
        "teacher",
        "tenant_admin",
        "institute_owner",
    ];
    if !allowed_roles.contains(&auth.role.as_str()) {
        return Err(StatusCode::FORBIDDEN);
    }

    let category = match req.category.as_deref() {
        Some("attendance") => NotificationCategory::Attendance,
        Some("assignment") => NotificationCategory::Assignment,
        Some("fee") => NotificationCategory::Fee,
        Some("event") => NotificationCategory::Event,
        _ => NotificationCategory::Manual,
    };

    let priority = match req.priority.as_deref() {
        Some("urgent") => NotificationPriority::Urgent,
        _ => NotificationPriority::Normal,
    };

    let mut redis = state.redis.clone();
    let results = notifications::send_manual(
        &state.db,
        &mut redis,
        notifications::ManualNotificationParams {
            tenant_id,
            sender_id,
            recipient_user_ids: req.recipient_ids,
            title: req.title,
            body: req.body,
            category,
            priority,
            deep_link: req.deep_link,
        },
    )
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(serde_json::json!({
        "sent": results.len(),
        "notification_ids": results.iter().map(|n| n.id).collect::<Vec<_>>(),
    })))
}

/// GET /api/v1/notifications/preferences
pub async fn get_preferences(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
) -> Result<Json<NotificationPreference>, StatusCode> {
    let user_id: Uuid = auth.user_id.parse().map_err(|_| StatusCode::BAD_REQUEST)?;

    let prefs = sqlx::query_as::<_, NotificationPreference>(
        "SELECT * FROM notification_preferences WHERE user_id = $1",
    )
    .bind(user_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    match prefs {
        Some(p) => Ok(Json(p)),
        None => {
            // Create default preferences
            let tenant_id: Uuid = auth
                .tenant_id
                .parse()
                .map_err(|_| StatusCode::BAD_REQUEST)?;
            let p = sqlx::query_as::<_, NotificationPreference>(
                "INSERT INTO notification_preferences (tenant_id, user_id) VALUES ($1, $2) RETURNING *",
            )
            .bind(tenant_id)
            .bind(user_id)
            .fetch_one(&state.db)
            .await
            .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
            Ok(Json(p))
        }
    }
}

/// PUT /api/v1/notifications/preferences
pub async fn update_preferences(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(req): Json<UpdatePreferencesRequest>,
) -> Result<Json<NotificationPreference>, StatusCode> {
    let user_id: Uuid = auth.user_id.parse().map_err(|_| StatusCode::BAD_REQUEST)?;
    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    // Upsert preferences
    let prefs = sqlx::query_as::<_, NotificationPreference>(
        r#"INSERT INTO notification_preferences (tenant_id, user_id, push_enabled, email_enabled, sms_enabled, whatsapp_enabled,
            attendance_enabled, assignment_enabled, fee_enabled, event_enabled, health_enabled, transport_enabled)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
           ON CONFLICT (user_id) DO UPDATE SET
            push_enabled = COALESCE($3, notification_preferences.push_enabled),
            email_enabled = COALESCE($4, notification_preferences.email_enabled),
            sms_enabled = COALESCE($5, notification_preferences.sms_enabled),
            whatsapp_enabled = COALESCE($6, notification_preferences.whatsapp_enabled),
            attendance_enabled = COALESCE($7, notification_preferences.attendance_enabled),
            assignment_enabled = COALESCE($8, notification_preferences.assignment_enabled),
            fee_enabled = COALESCE($9, notification_preferences.fee_enabled),
            event_enabled = COALESCE($10, notification_preferences.event_enabled),
            health_enabled = COALESCE($11, notification_preferences.health_enabled),
            transport_enabled = COALESCE($12, notification_preferences.transport_enabled),
            updated_at = NOW()
           RETURNING *"#,
    )
    .bind(tenant_id)
    .bind(user_id)
    .bind(req.push_enabled.unwrap_or(true))
    .bind(req.email_enabled.unwrap_or(true))
    .bind(req.sms_enabled.unwrap_or(false))
    .bind(req.whatsapp_enabled.unwrap_or(false))
    .bind(req.attendance_enabled.unwrap_or(true))
    .bind(req.assignment_enabled.unwrap_or(true))
    .bind(req.fee_enabled.unwrap_or(true))
    .bind(req.event_enabled.unwrap_or(true))
    .bind(req.health_enabled.unwrap_or(true))
    .bind(req.transport_enabled.unwrap_or(true))
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(prefs))
}
