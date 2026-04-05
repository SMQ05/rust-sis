//! Parent Portal - Teacher Messaging Module
//!
//! Handles communication between parents and teachers.

use axum::{
    extract::{Path, Query, State},
    http::StatusCode,
    Json,
};
use chrono::{DateTime, Utc};
use serde::{Deserialize, Serialize};
use sqlx::FromRow;
use std::sync::Arc;
use uuid::Uuid;

use crate::AppState;
use crate::middleware::auth::AuthUser;
use sqlx::Row;

/// Teacher info for parent portal
#[derive(Debug, Serialize)]
pub struct TeacherInfo {
    pub id: Uuid,
    pub full_name: String,
    pub email: Option<String>,
    pub phone: Option<String>,
    pub subject: Option<String>,
    pub photo_url: Option<String>,
    pub student_id: Uuid,
    pub student_name: String,
}

/// Message thread for parent
#[derive(Debug, Serialize, FromRow)]
pub struct MessageThread {
    pub id: Uuid,
    pub subject: String,
    pub teacher_name: String,
    pub teacher_id: Uuid,
    pub last_message_at: Option<DateTime<Utc>>,
    pub last_message_preview: Option<String>,
    pub unread_count: i64,
    pub student_name: String,
}

/// Message in a thread
#[derive(Debug, Serialize)]
pub struct Message {
    pub id: Uuid,
    pub sender_type: String,
    pub sender_name: String,
    pub content: String,
    pub sent_at: DateTime<Utc>,
    pub is_read: bool,
    pub attachments: Vec<serde_json::Value>,
}

/// Send message request
#[derive(Debug, Deserialize)]
pub struct SendMessageRequest {
    pub teacher_id: Uuid,
    pub student_id: Uuid,
    pub subject: String,
    pub content: String,
    pub attachments: Option<Vec<serde_json::Value>>,
}

/// Reply to thread request
#[derive(Debug, Deserialize)]
pub struct ReplyMessageRequest {
    pub content: String,
    pub attachments: Option<Vec<serde_json::Value>>,
}

/// Query parameters for messages
#[derive(Debug, Deserialize)]
pub struct MessageFilter {
    pub student_id: Option<Uuid>,
}

/// Get teachers of all children
pub async fn get_teachers(
    State(state): State<Arc<AppState>>,
    axum::Extension(auth_user): axum::Extension<AuthUser>,
) -> Result<Json<Vec<TeacherInfo>>, StatusCode> {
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

    // Get teachers for parent's children through class routines
    let teachers = sqlx::query(
        "SELECT DISTINCT
            st.id,
            st.full_name,
            st.email,
            st.phone,
            s.name as subject,
            st.photo_url,
            stud.id as student_id,
            stud.full_name as student_name
         FROM student_parents sp
         JOIN students stud ON sp.student_id = stud.id
         JOIN class_routines cr ON stud.class_id = cr.class_id 
             AND (cr.section_id = stud.section_id OR cr.section_id IS NULL)
         JOIN staff st ON cr.teacher_id = st.id
         LEFT JOIN subjects s ON cr.subject_id = s.id
         WHERE sp.parent_id = $1
         AND cr.is_active = true
         ORDER BY stud.full_name, st.full_name"
    )
    .bind(parent_id)
    .fetch_all(&state.db)
    .await
    .map_err(|e| {
        tracing::error!("Database error fetching teachers: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    let result: Vec<TeacherInfo> = teachers
        .into_iter()
        .map(|row| TeacherInfo {
            id: row.try_get("id").unwrap_or(Uuid::nil()),
            full_name: row.try_get("full_name").unwrap_or_default(),
            email: row.try_get("email").ok(),
            phone: row.try_get("phone").ok(),
            subject: row.try_get("subject").ok(),
            photo_url: row.try_get("photo_url").ok(),
            student_id: row.try_get("student_id").unwrap_or(Uuid::nil()),
            student_name: row.try_get("student_name").unwrap_or_default(),
        })
        .collect();

    Ok(Json(result))
}

/// Get message threads
pub async fn get_message_threads(
    State(state): State<Arc<AppState>>,
    axum::Extension(auth_user): axum::Extension<AuthUser>,
    Query(params): Query<MessageFilter>,
) -> Result<Json<Vec<MessageThread>>, StatusCode> {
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

    // Get threads where parent is a participant
    let mut query = String::from(
        "SELECT 
            mt.id,
            mt.subject,
            st.full_name as teacher_name,
            st.id as teacher_id,
            mt.last_message_at,
            mt.last_message_preview,
            stud.full_name as student_name,
            COALESCE(mtp.unread_count, 0) as unread_count
         FROM message_threads mt
         JOIN message_thread_participants mtp ON mt.id = mtp.thread_id
         JOIN message_thread_participants mtp_teacher ON mt.id = mtp_teacher.thread_id
         JOIN staff st ON mtp_teacher.staff_id = st.id
         JOIN students stud ON mt.id IN (
             SELECT thread_id FROM message_thread_participants 
             WHERE student_id = stud.id
         )
         WHERE mtp.parent_id = $1
         AND mtp_teacher.participant_type = 'staff'"
    );

    if params.student_id.is_some() {
        query.push_str(" AND stud.id = $2");
    }

    query.push_str(" ORDER BY mt.last_message_at DESC NULLS LAST");

    let mut db_query = sqlx::query_as::<_, MessageThread>(&query).bind(parent_id);
    
    if let Some(student_id) = &params.student_id {
        db_query = db_query.bind(student_id);
    }

    let threads = db_query
        .fetch_all(&state.db)
        .await
        .map_err(|e| {
            tracing::error!("Database error fetching message threads: {}", e);
            StatusCode::INTERNAL_SERVER_ERROR
        })?;

    Ok(Json(threads))
}

/// Get messages in a thread
pub async fn get_thread_messages(
    State(state): State<Arc<AppState>>,
    axum::Extension(auth_user): axum::Extension<AuthUser>,
    Path(thread_id): Path<Uuid>,
) -> Result<Json<Vec<Message>>, StatusCode> {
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

    // Verify parent is participant in this thread
    let is_participant: bool = sqlx::query_scalar(
        "SELECT EXISTS(SELECT 1 FROM message_thread_participants 
         WHERE thread_id = $1 AND parent_id = $2)"
    )
    .bind(thread_id)
    .bind(parent_id)
    .fetch_one(&state.db)
    .await
    .map_err(|e| {
        tracing::error!("Database error checking thread access: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    if !is_participant {
        return Err(StatusCode::FORBIDDEN);
    }

    // Get messages
    let messages = sqlx::query(
        "SELECT 
            m.id,
            m.sender_type,
            CASE 
                WHEN m.sender_type = 'parent' THEN p.full_name
                WHEN m.sender_type = 'staff' THEN st.full_name
                ELSE 'System'
            END as sender_name,
            m.content,
            m.sent_at,
            EXISTS(SELECT 1 FROM message_read_receipts mrr 
                   WHERE mrr.message_id = m.id AND mrr.parent_id = $2) as is_read,
            m.attachments
         FROM messages m
         LEFT JOIN parents p ON m.parent_id = p.id
         LEFT JOIN staff st ON m.staff_id = st.id
         WHERE m.thread_id = $1
         AND m.is_deleted = false
         ORDER BY m.sent_at ASC"
    )
    .bind(thread_id)
    .bind(parent_id)
    .fetch_all(&state.db)
    .await
    .map_err(|e| {
        tracing::error!("Database error fetching messages: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    let result: Vec<Message> = messages
        .into_iter()
        .map(|row| {
            let attachments_json: serde_json::Value = row.try_get("attachments").unwrap_or(serde_json::json!([]));
            let attachments: Vec<serde_json::Value> = serde_json::from_value(attachments_json).unwrap_or_default();
            
            Message {
                id: row.try_get("id").unwrap_or(Uuid::nil()),
                sender_type: row.try_get("sender_type").unwrap_or_default(),
                sender_name: row.try_get("sender_name").unwrap_or_default(),
                content: row.try_get("content").unwrap_or_default(),
                sent_at: row.try_get("sent_at").unwrap_or(DateTime::UNIX_EPOCH),
                is_read: row.try_get("is_read").unwrap_or(false),
                attachments,
            }
        })
        .collect();

    // Mark messages as read (async, don't wait)
    let _ = sqlx::query(
        "INSERT INTO message_read_receipts (message_id, reader_type, parent_id, read_at)
         SELECT m.id, 'parent', $2, CURRENT_TIMESTAMP
         FROM messages m
         WHERE m.thread_id = $1
         AND m.sender_type != 'parent'
         AND NOT EXISTS(
             SELECT 1 FROM message_read_receipts mrr 
             WHERE mrr.message_id = m.id AND mrr.parent_id = $2
         )"
    )
    .bind(thread_id)
    .bind(parent_id)
    .execute(&state.db)
    .await;

    // Update unread count for parent
    let _ = sqlx::query(
        "UPDATE message_thread_participants 
         SET unread_count = 0, last_read_at = CURRENT_TIMESTAMP
         WHERE thread_id = $1 AND parent_id = $2"
    )
    .bind(thread_id)
    .bind(parent_id)
    .execute(&state.db)
    .await;

    Ok(Json(result))
}

/// Send message to teacher
pub async fn send_message(
    State(state): State<Arc<AppState>>,
    axum::Extension(auth_user): axum::Extension<AuthUser>,
    Json(req): Json<SendMessageRequest>,
) -> Result<Json<serde_json::Value>, StatusCode> {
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

    let parent_id: Uuid = row.try_get("id").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    let school_id: Uuid = row.try_get("school_id").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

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

    // Create new thread
    let thread_id = Uuid::new_v4();
    
    sqlx::query(
        "INSERT INTO message_threads (id, school_id, subject, thread_type, created_by, created_by_type, last_message_at, is_active, created_at, updated_at)
         VALUES ($1, $2, $3, 'individual', $4, 'parent', CURRENT_TIMESTAMP, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)"
    )
    .bind(thread_id)
    .bind(school_id)
    .bind(&req.subject)
    .bind(parent_id)
    .execute(&state.db)
    .await
    .map_err(|e| {
        tracing::error!("Database error creating thread: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    // Add participants
    // Parent
    sqlx::query(
        "INSERT INTO message_thread_participants (thread_id, participant_type, parent_id, added_at)
         VALUES ($1, 'parent', $2, CURRENT_TIMESTAMP)"
    )
    .bind(thread_id)
    .bind(parent_id)
    .execute(&state.db)
    .await
    .map_err(|e| {
        tracing::error!("Database error adding parent participant: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    // Teacher
    sqlx::query(
        "INSERT INTO message_thread_participants (thread_id, participant_type, staff_id, unread_count, added_at)
         VALUES ($1, 'staff', $2, 1, CURRENT_TIMESTAMP)"
    )
    .bind(thread_id)
    .bind(req.teacher_id)
    .execute(&state.db)
    .await
    .map_err(|e| {
        tracing::error!("Database error adding teacher participant: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    // Student reference
    sqlx::query(
        "INSERT INTO message_thread_participants (thread_id, participant_type, student_id, added_at)
         VALUES ($1, 'student', $2, CURRENT_TIMESTAMP)"
    )
    .bind(thread_id)
    .bind(req.student_id)
    .execute(&state.db)
    .await
    .map_err(|e| {
        tracing::error!("Database error adding student participant: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    // Send first message
    let message_id = Uuid::new_v4();
    let attachments = req.attachments.unwrap_or_default();
    
    sqlx::query(
        "INSERT INTO messages (id, thread_id, school_id, sender_type, parent_id, content, attachments, sent_at, created_at, updated_at)
         VALUES ($1, $2, $3, 'parent', $4, $5, $6, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)"
    )
    .bind(message_id)
    .bind(thread_id)
    .bind(school_id)
    .bind(parent_id)
    .bind(&req.content)
    .bind(serde_json::to_value(&attachments).unwrap_or(serde_json::json!([])))
    .execute(&state.db)
    .await
    .map_err(|e| {
        tracing::error!("Database error sending message: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    // Update thread with last message
    sqlx::query(
        "UPDATE message_threads 
         SET last_message_at = CURRENT_TIMESTAMP, last_message_by = $1, last_message_preview = LEFT($2, 100)
         WHERE id = $3"
    )
    .bind(parent_id)
    .bind(&req.content)
    .bind(thread_id)
    .execute(&state.db)
    .await
    .map_err(|e| {
        tracing::error!("Database error updating thread: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    // Log activity
    let _ = sqlx::query(
        "INSERT INTO parent_activity_logs (parent_id, activity_type, description, student_id, created_at)
         VALUES ($1, 'message_sent', 'Sent message to teacher', $2, NOW())"
    )
    .bind(parent_id)
    .bind(req.student_id)
    .execute(&state.db)
    .await;

    Ok(Json(serde_json::json!({
        "message": "Message sent successfully",
        "thread_id": thread_id,
        "message_id": message_id
    })))
}

/// Reply to a thread
pub async fn reply_to_thread(
    State(state): State<Arc<AppState>>,
    axum::Extension(auth_user): axum::Extension<AuthUser>,
    Path(thread_id): Path<Uuid>,
    Json(req): Json<ReplyMessageRequest>,
) -> Result<Json<serde_json::Value>, StatusCode> {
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

    let parent_id: Uuid = row.try_get("id").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    let school_id: Uuid = row.try_get("school_id").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    // Verify parent is participant in this thread
    let is_participant: bool = sqlx::query_scalar(
        "SELECT EXISTS(SELECT 1 FROM message_thread_participants 
         WHERE thread_id = $1 AND parent_id = $2)"
    )
    .bind(thread_id)
    .bind(parent_id)
    .fetch_one(&state.db)
    .await
    .map_err(|e| {
        tracing::error!("Database error checking thread access: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    if !is_participant {
        return Err(StatusCode::FORBIDDEN);
    }

    // Send message
    let message_id = Uuid::new_v4();
    let attachments = req.attachments.unwrap_or_default();
    
    sqlx::query(
        "INSERT INTO messages (id, thread_id, school_id, sender_type, parent_id, content, attachments, sent_at, created_at, updated_at)
         VALUES ($1, $2, $3, 'parent', $4, $5, $6, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)"
    )
    .bind(message_id)
    .bind(thread_id)
    .bind(school_id)
    .bind(parent_id)
    .bind(&req.content)
    .bind(serde_json::to_value(&attachments).unwrap_or(serde_json::json!([])))
    .execute(&state.db)
    .await
    .map_err(|e| {
        tracing::error!("Database error sending reply: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    // Update thread
    sqlx::query(
        "UPDATE message_threads 
         SET last_message_at = CURRENT_TIMESTAMP, last_message_by = $1, last_message_preview = LEFT($2, 100), updated_at = CURRENT_TIMESTAMP
         WHERE id = $3"
    )
    .bind(parent_id)
    .bind(&req.content)
    .bind(thread_id)
    .execute(&state.db)
    .await
    .map_err(|e| {
        tracing::error!("Database error updating thread: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    // Increment unread count for other participants
    sqlx::query(
        "UPDATE message_thread_participants 
         SET unread_count = unread_count + 1
         WHERE thread_id = $1 AND parent_id IS DISTINCT FROM $2"
    )
    .bind(thread_id)
    .bind(parent_id)
    .execute(&state.db)
    .await
    .map_err(|e| {
        tracing::error!("Database error updating unread counts: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    Ok(Json(serde_json::json!({
        "message": "Reply sent successfully",
        "message_id": message_id
    })))
}

/// Get unread message count
pub async fn get_unread_count(
    State(state): State<Arc<AppState>>,
    axum::Extension(auth_user): axum::Extension<AuthUser>,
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

    let count: i64 = sqlx::query_scalar(
        "SELECT COALESCE(SUM(unread_count), 0)
         FROM message_thread_participants
         WHERE parent_id = $1"
    )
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
