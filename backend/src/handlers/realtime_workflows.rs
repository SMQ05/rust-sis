//! Real-time & Workflow Engine Handlers
//!
//! API handlers for WebSocket sessions, real-time events, workflow definitions,
//! workflow instances, approval workflows, notification subscriptions,
//! live classes, and chat messages.

use axum::{
    Extension, Json,
    extract::{Path, Query, State},
    http::StatusCode,
};
use chrono::{DateTime, Utc};
use serde::{Deserialize, Serialize};
use std::sync::Arc;
use uuid::Uuid;
use validator::Validate;

use redis::AsyncCommands;
use sqlx::Row;

use crate::AppState;
use crate::middleware::auth::AuthUser;

// ============================================================================
// Request/Response Types
// ============================================================================

// ============================================================================
// WebSocket Sessions
// ============================================================================
#[derive(Debug, Serialize)]
pub struct WebSocketSession {
    pub id: Uuid,
    pub tenant_id: Uuid,
    pub user_id: Uuid,
    pub user_type: String,
    pub connection_id: String,
    pub ip_address: Option<String>,
    pub user_agent: Option<String>,
    pub connected_at: DateTime<Utc>,
    pub last_activity_at: DateTime<Utc>,
    pub channels: Vec<String>,
}

#[derive(Debug, Deserialize)]
pub struct SessionQuery {
    pub user_id: Option<Uuid>,
    pub channel: Option<String>,
    pub page: Option<i32>,
    pub limit: Option<i32>,
}

#[derive(Debug, Deserialize, Validate)]
pub struct BroadcastMessageRequest {
    #[validate(length(min = 1, max = 1000))]
    pub message: String,
    pub channel: Option<String>,
    pub target_user_ids: Option<Vec<Uuid>>,
    pub target_channels: Option<Vec<String>>,
    pub payload: Option<serde_json::Value>,
}

#[derive(Debug, Serialize)]
pub struct SessionCount {
    pub total_sessions: i64,
    pub active_users: i64,
    pub channels: Vec<ChannelStats>,
}

#[derive(Debug, Serialize)]
pub struct ChannelStats {
    pub channel: String,
    pub subscriber_count: i64,
}

// ============================================================================
// Real-time Events
// ============================================================================
#[derive(Debug, Serialize)]
pub struct RealtimeEvent {
    pub id: Uuid,
    pub tenant_id: Uuid,
    pub event_type: String,
    pub channel: String,
    pub payload: serde_json::Value,
    pub source_user_id: Option<Uuid>,
    pub created_at: DateTime<Utc>,
    pub delivered_at: Option<DateTime<Utc>>,
    pub delivery_status: EventDeliveryStatus,
}

#[derive(Debug, Deserialize, Serialize, sqlx::Type)]
#[sqlx(type_name = "event_delivery_status", rename_all = "snake_case")]
pub enum EventDeliveryStatus {
    Pending,
    Delivered,
    Failed,
    RetryPending,
}

#[derive(Debug, Deserialize, Validate)]
pub struct PublishEventRequest {
    #[validate(length(min = 1, max = 100))]
    pub event_type: String,
    #[validate(length(min = 1, max = 200))]
    pub channel: String,
    pub payload: serde_json::Value,
    pub target_user_ids: Option<Vec<Uuid>>,
    pub priority: Option<EventPriority>,
}

#[derive(Debug, Deserialize, Serialize, sqlx::Type)]
#[sqlx(type_name = "event_priority", rename_all = "snake_case")]
pub enum EventPriority {
    Low,
    Normal,
    High,
    Urgent,
}

#[derive(Debug, Deserialize)]
pub struct EventQuery {
    pub event_type: Option<String>,
    pub channel: Option<String>,
    pub status: Option<String>,
    pub start_date: Option<DateTime<Utc>>,
    pub end_date: Option<DateTime<Utc>>,
    pub page: Option<i32>,
    pub limit: Option<i32>,
}

#[derive(Debug, Serialize)]
pub struct EventDeliveryStats {
    pub total_events: i64,
    pub delivered_count: i64,
    pub failed_count: i64,
    pub pending_count: i64,
    pub retry_pending_count: i64,
    pub avg_delivery_time_ms: Option<f64>,
}

// ============================================================================
// Workflow Definitions
// ============================================================================
#[derive(Debug, Serialize)]
pub struct WorkflowDefinition {
    pub id: Uuid,
    pub tenant_id: Uuid,
    pub name: String,
    pub description: Option<String>,
    pub version: i32,
    pub status: WorkflowStatus,
    pub trigger_type: WorkflowTriggerType,
    pub trigger_config: serde_json::Value,
    pub steps: serde_json::Value,
    pub variables: Option<serde_json::Value>,
    pub timeout_seconds: Option<i32>,
    pub retry_policy: Option<serde_json::Value>,
    pub created_by: Uuid,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
    pub published_at: Option<DateTime<Utc>>,
}

#[derive(Debug, Deserialize, Serialize, sqlx::Type)]
#[sqlx(type_name = "workflow_status", rename_all = "snake_case")]
pub enum WorkflowStatus {
    Draft,
    Published,
    Archived,
    Deprecated,
}

#[derive(Debug, Deserialize, Serialize, sqlx::Type)]
#[sqlx(type_name = "workflow_trigger_type", rename_all = "snake_case")]
pub enum WorkflowTriggerType {
    Manual,
    Scheduled,
    EventDriven,
    Webhook,
    Api,
}

#[derive(Debug, Deserialize, Validate)]
pub struct CreateWorkflowDefinitionRequest {
    #[validate(length(min = 1, max = 200))]
    pub name: String,
    pub description: Option<String>,
    pub trigger_type: WorkflowTriggerType,
    pub trigger_config: serde_json::Value,
    pub steps: Vec<WorkflowStep>,
    pub variables: Option<serde_json::Value>,
    pub timeout_seconds: Option<i32>,
    pub retry_policy: Option<RetryPolicy>,
}

#[derive(Debug, Deserialize, Serialize)]
pub struct WorkflowStep {
    pub id: String,
    #[serde(rename = "type")]
    pub step_type: String,
    pub name: String,
    pub config: serde_json::Value,
    pub next_steps: Option<Vec<String>>,
    pub on_error: Option<String>,
    pub timeout_seconds: Option<i32>,
}

#[derive(Debug, Deserialize, Serialize)]
pub struct RetryPolicy {
    pub max_attempts: i32,
    pub delay_seconds: i32,
    pub backoff_multiplier: f64,
}

#[derive(Debug, Deserialize, Validate)]
pub struct UpdateWorkflowDefinitionRequest {
    #[validate(length(min = 1, max = 200))]
    pub name: Option<String>,
    pub description: Option<String>,
    pub trigger_config: Option<serde_json::Value>,
    pub steps: Option<Vec<WorkflowStep>>,
    pub variables: Option<serde_json::Value>,
    pub timeout_seconds: Option<i32>,
    pub retry_policy: Option<RetryPolicy>,
}

#[derive(Debug, Deserialize)]
pub struct WorkflowQuery {
    pub status: Option<String>,
    pub trigger_type: Option<String>,
    pub page: Option<i32>,
    pub limit: Option<i32>,
}

#[derive(Debug, Serialize)]
pub struct WorkflowVersionHistory {
    pub version: i32,
    pub status: WorkflowStatus,
    pub steps: serde_json::Value,
    pub created_by: Uuid,
    pub created_at: DateTime<Utc>,
    pub published_at: Option<DateTime<Utc>>,
}

// ============================================================================
// Workflow Instances
// ============================================================================
#[derive(Debug, Serialize)]
pub struct WorkflowInstance {
    pub id: Uuid,
    pub tenant_id: Uuid,
    pub workflow_definition_id: Uuid,
    pub workflow_version: i32,
    pub status: WorkflowInstanceStatus,
    pub triggered_by: Uuid,
    pub input_data: Option<serde_json::Value>,
    pub output_data: Option<serde_json::Value>,
    pub current_step_id: Option<String>,
    pub started_at: DateTime<Utc>,
    pub completed_at: Option<DateTime<Utc>>,
    pub cancelled_at: Option<DateTime<Utc>>,
    pub error_message: Option<String>,
}

#[derive(Debug, Deserialize, Serialize, sqlx::Type)]
#[sqlx(type_name = "workflow_instance_status", rename_all = "snake_case")]
pub enum WorkflowInstanceStatus {
    Pending,
    Running,
    Paused,
    Completed,
    Failed,
    Cancelled,
    TimedOut,
}

#[derive(Debug, Deserialize, Validate)]
pub struct StartWorkflowRequest {
    pub workflow_definition_id: Uuid,
    pub input_data: Option<serde_json::Value>,
    pub scheduled_at: Option<DateTime<Utc>>,
    pub priority: Option<EventPriority>,
}

#[derive(Debug, Deserialize)]
pub struct WorkflowInstanceQuery {
    pub workflow_definition_id: Option<Uuid>,
    pub status: Option<String>,
    pub triggered_by: Option<Uuid>,
    pub start_date: Option<DateTime<Utc>>,
    pub end_date: Option<DateTime<Utc>>,
    pub page: Option<i32>,
    pub limit: Option<i32>,
}

#[derive(Debug, Serialize)]
pub struct WorkflowStatusResponse {
    pub instance_id: Uuid,
    pub status: WorkflowInstanceStatus,
    pub current_step: Option<WorkflowStepStatus>,
    pub progress_percentage: i32,
    pub steps_completed: i32,
    pub steps_total: i32,
    pub started_at: DateTime<Utc>,
    pub estimated_completion: Option<DateTime<Utc>>,
    pub logs: Vec<WorkflowLogEntry>,
}

#[derive(Debug, Serialize)]
pub struct WorkflowStepStatus {
    pub step_id: String,
    pub step_name: String,
    pub status: String,
    pub started_at: Option<DateTime<Utc>>,
    pub completed_at: Option<DateTime<Utc>>,
}

#[derive(Debug, Serialize)]
pub struct WorkflowLogEntry {
    pub timestamp: DateTime<Utc>,
    pub level: String,
    pub message: String,
    pub step_id: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct CancelWorkflowRequest {
    pub reason: Option<String>,
}

// ============================================================================
// Approval Workflows
// ============================================================================
#[derive(Debug, Serialize)]
pub struct ApprovalRequest {
    pub id: Uuid,
    pub tenant_id: Uuid,
    pub workflow_instance_id: Option<Uuid>,
    pub request_type: String,
    pub title: String,
    pub description: Option<String>,
    pub requester_id: Uuid,
    pub approver_id: Uuid,
    pub status: ApprovalStatus,
    pub request_data: Option<serde_json::Value>,
    pub response_data: Option<serde_json::Value>,
    pub due_date: Option<DateTime<Utc>>,
    pub submitted_at: DateTime<Utc>,
    pub responded_at: Option<DateTime<Utc>>,
    pub escalation_level: i32,
}

#[derive(Debug, Deserialize, Serialize, sqlx::Type)]
#[sqlx(type_name = "approval_status", rename_all = "snake_case")]
pub enum ApprovalStatus {
    Pending,
    Approved,
    Rejected,
    Escalated,
    Cancelled,
    Expired,
}

#[derive(Debug, Deserialize, Validate)]
pub struct SubmitApprovalRequest {
    #[validate(length(min = 1, max = 100))]
    pub request_type: String,
    #[validate(length(min = 1, max = 500))]
    pub title: String,
    pub description: Option<String>,
    pub approver_id: Uuid,
    pub request_data: Option<serde_json::Value>,
    pub due_date: Option<DateTime<Utc>>,
    pub workflow_instance_id: Option<Uuid>,
}

#[derive(Debug, Deserialize, Validate)]
pub struct ApprovalActionRequest {
    pub action: ApprovalAction,
    pub comments: Option<String>,
    pub response_data: Option<serde_json::Value>,
}

#[derive(Debug, Deserialize, Serialize, sqlx::Type)]
#[serde(rename_all = "snake_case")]
#[sqlx(type_name = "VARCHAR", rename_all = "snake_case")]
pub enum ApprovalAction {
    Approve,
    Reject,
    Escalate,
}

#[derive(Debug, Deserialize)]
pub struct ApprovalQuery {
    pub status: Option<String>,
    pub requester_id: Option<Uuid>,
    pub approver_id: Option<Uuid>,
    pub request_type: Option<String>,
    pub page: Option<i32>,
    pub limit: Option<i32>,
}

#[derive(Debug, Serialize)]
pub struct PendingApprovalsSummary {
    pub total_pending: i64,
    pub urgent_count: i64,
    pub overdue_count: i64,
    pub by_type: serde_json::Value,
}

#[derive(Debug, Serialize)]
pub struct ApprovalTypeCount {
    pub request_type: String,
    pub count: i64,
}

// ============================================================================
// Notification Subscriptions
// ============================================================================
#[derive(Debug, Serialize)]
pub struct NotificationSubscription {
    pub id: Uuid,
    pub tenant_id: Uuid,
    pub user_id: Uuid,
    pub channel_type: NotificationChannelType,
    pub channel_value: String,
    pub event_types: Vec<String>,
    pub is_active: bool,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

#[derive(Debug, Deserialize, Serialize, sqlx::Type)]
#[sqlx(type_name = "notification_channel_type", rename_all = "snake_case")]
pub enum NotificationChannelType {
    WebSocket,
    Email,
    Sms,
    Push,
    Webhook,
}

#[derive(Debug, Deserialize, Validate)]
pub struct SubscribeRequest {
    pub channel_type: NotificationChannelType,
    #[validate(length(min = 1, max = 500))]
    pub channel_value: String,
    pub event_types: Vec<String>,
}

#[derive(Debug, Deserialize, Validate)]
pub struct UpdateSubscriptionRequest {
    pub event_types: Option<Vec<String>>,
    pub is_active: Option<bool>,
}

#[derive(Debug, Serialize)]
pub struct SubscriptionPreferences {
    pub digest_enabled: bool,
    pub digest_frequency: Option<String>,
    pub quiet_hours_start: Option<String>,
    pub quiet_hours_end: Option<String>,
    pub timezone: String,
}

#[derive(Debug, Deserialize)]
pub struct UpdatePreferencesRequest {
    pub digest_enabled: Option<bool>,
    pub digest_frequency: Option<String>,
    pub quiet_hours_start: Option<String>,
    pub quiet_hours_end: Option<String>,
    pub timezone: Option<String>,
}

// ============================================================================
// Live Classes
// ============================================================================
#[derive(Debug, Serialize)]
pub struct LiveClassSession {
    pub id: Uuid,
    pub tenant_id: Uuid,
    pub class_id: Uuid,
    pub subject_id: Uuid,
    pub teacher_id: Uuid,
    pub title: String,
    pub description: Option<String>,
    pub status: LiveSessionStatus,
    pub started_at: Option<DateTime<Utc>>,
    pub ended_at: Option<DateTime<Utc>>,
    pub scheduled_duration_minutes: Option<i32>,
    pub recording_url: Option<String>,
    pub meeting_url: Option<String>,
    pub max_participants: Option<i32>,
    pub settings: Option<serde_json::Value>,
    pub created_at: DateTime<Utc>,
}

#[derive(Debug, Deserialize, Serialize, sqlx::Type)]
#[sqlx(type_name = "live_session_status", rename_all = "snake_case")]
pub enum LiveSessionStatus {
    Scheduled,
    Starting,
    Live,
    Paused,
    Ended,
    Cancelled,
}

#[derive(Debug, Deserialize, Validate)]
pub struct StartLiveClassRequest {
    pub class_id: Uuid,
    pub subject_id: Uuid,
    #[validate(length(min = 1, max = 300))]
    pub title: String,
    pub description: Option<String>,
    pub scheduled_duration_minutes: Option<i32>,
    pub max_participants: Option<i32>,
    pub settings: Option<serde_json::Value>,
}

#[derive(Debug, Serialize)]
pub struct LiveClassParticipant {
    pub id: Uuid,
    pub session_id: Uuid,
    pub user_id: Uuid,
    pub user_type: String,
    pub display_name: String,
    pub joined_at: DateTime<Utc>,
    pub left_at: Option<DateTime<Utc>>,
    pub is_muted: bool,
    pub is_video_on: bool,
    pub is_screen_sharing: bool,
    pub is_hand_raised: bool,
    pub connection_quality: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct JoinLiveClassRequest {
    pub display_name: Option<String>,
    pub device_info: Option<serde_json::Value>,
}

#[derive(Debug, Serialize)]
pub struct LiveClassStats {
    pub session_id: Uuid,
    pub total_participants: i64,
    pub active_participants: i64,
    pub teachers_present: i64,
    pub students_present: i64,
    pub hand_raised_count: i64,
    pub screen_sharing_count: i64,
    pub avg_connection_quality: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct LiveClassQuery {
    pub class_id: Option<Uuid>,
    pub teacher_id: Option<Uuid>,
    pub status: Option<String>,
    pub start_date: Option<DateTime<Utc>>,
    pub end_date: Option<DateTime<Utc>>,
    pub page: Option<i32>,
    pub limit: Option<i32>,
}

// ============================================================================
// Chat Messages
// ============================================================================
#[derive(Debug, Serialize)]
pub struct ChatMessage {
    pub id: Uuid,
    pub tenant_id: Uuid,
    pub session_id: Uuid,
    pub sender_id: Uuid,
    pub sender_type: String,
    pub sender_name: String,
    pub message_type: ChatMessageType,
    pub content: String,
    pub reply_to_id: Option<Uuid>,
    pub attachments: Option<serde_json::Value>,
    pub reactions: Option<serde_json::Value>,
    pub is_edited: bool,
    pub edited_at: Option<DateTime<Utc>>,
    pub is_deleted: bool,
    pub deleted_at: Option<DateTime<Utc>>,
    pub created_at: DateTime<Utc>,
}

#[derive(Debug, Deserialize, Serialize, sqlx::Type)]
#[sqlx(type_name = "chat_message_type", rename_all = "snake_case")]
pub enum ChatMessageType {
    Text,
    Image,
    File,
    Link,
    System,
    Announcement,
}

#[derive(Debug, Deserialize, Validate)]
pub struct SendChatMessageRequest {
    #[validate(length(min = 1, max = 4000))]
    pub content: String,
    pub message_type: Option<ChatMessageType>,
    pub reply_to_id: Option<Uuid>,
    pub attachments: Option<Vec<ChatAttachment>>,
}

#[derive(Debug, Deserialize, Serialize)]
pub struct ChatAttachment {
    pub filename: String,
    pub file_url: String,
    pub file_type: String,
    pub file_size: i64,
}

#[derive(Debug, Deserialize, Validate)]
pub struct EditChatMessageRequest {
    #[validate(length(min = 1, max = 4000))]
    pub content: String,
}

#[derive(Debug, Deserialize)]
pub struct ChatHistoryQuery {
    pub session_id: Option<Uuid>,
    pub sender_id: Option<Uuid>,
    pub message_type: Option<String>,
    pub before: Option<DateTime<Utc>>,
    pub after: Option<DateTime<Utc>>,
    pub search_query: Option<String>,
    pub page: Option<i32>,
    pub limit: Option<i32>,
}

#[derive(Debug, Serialize)]
pub struct ChatHistoryResponse {
    pub messages: Vec<ChatMessage>,
    pub has_more: bool,
    pub total_count: i64,
}

#[derive(Debug, Serialize)]
pub struct ChatReaction {
    pub emoji: String,
    pub count: i64,
    pub user_ids: Vec<Uuid>,
}

#[derive(Debug, Deserialize)]
pub struct AddReactionRequest {
    pub emoji: String,
}

// ============================================================================
// WebSocket Sessions Handlers
// ============================================================================

/// GET /api/v1/realtime/sessions - List active WebSocket sessions
pub async fn list_websocket_sessions(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Query(query): Query<SessionQuery>,
) -> Result<Json<Vec<WebSocketSession>>, StatusCode> {
    let tenant_id = parse_uuid(&auth.tenant_id)?;
    let limit = query.limit.unwrap_or(50).clamp(1, 100) as i64;
    let offset = ((query.page.unwrap_or(1).max(1) - 1) as i64) * limit;

    let sessions = sqlx::query_as::<_, WebSocketSession>(
        r#"
        SELECT 
            id, tenant_id, user_id, user_type, connection_id,
            ip_address, user_agent, connected_at, last_activity_at,
            channels
        FROM websocket_sessions
        WHERE tenant_id = $1
        AND ($2::uuid IS NULL OR user_id = $2)
        AND ($3::text IS NULL OR $3 = ANY(channels))
        ORDER BY last_activity_at DESC
        LIMIT $4 OFFSET $5
        "#
    )
    .bind(tenant_id)
    .bind(query.user_id)
    .bind(query.channel)
    .bind(limit)
    .bind(offset)
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(sessions))
}

/// GET /api/v1/realtime/sessions/stats - Get session statistics
pub async fn get_session_stats(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
) -> Result<Json<SessionCount>, StatusCode> {
    let tenant_id = parse_uuid(&auth.tenant_id)?;

    let total_sessions = sqlx::query_scalar::<_, i64>(
        "SELECT COUNT(*) FROM websocket_sessions WHERE tenant_id = $1"
    )
    .bind(tenant_id)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    let active_users = sqlx::query_scalar::<_, i64>(
        "SELECT COUNT(DISTINCT user_id) FROM websocket_sessions WHERE tenant_id = $1"
    )
    .bind(tenant_id)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    let channels = sqlx::query_as::<_, ChannelStats>(
        r#"
        SELECT 
            channel,
            COUNT(*) as subscriber_count
        FROM websocket_sessions,
        LATERAL UNNEST(channels) AS channel
        WHERE tenant_id = $1
        GROUP BY channel
        ORDER BY subscriber_count DESC
        "#
    )
    .bind(tenant_id)
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(SessionCount {
        total_sessions,
        active_users,
        channels,
    }))
}

/// DELETE /api/v1/realtime/sessions/:id - Disconnect a WebSocket session
pub async fn disconnect_session(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
) -> Result<StatusCode, StatusCode> {
    let tenant_id = parse_uuid(&auth.tenant_id)?;

    // Only admin or the session owner can disconnect
    let allowed = auth.role == "super_admin" 
        || auth.role == "admin" 
        || auth.role == "tenant_admin";

    if !allowed {
        return Err(StatusCode::FORBIDDEN);
    }

    let result = sqlx::query(
        "DELETE FROM websocket_sessions WHERE id = $1 AND tenant_id = $2"
    )
    .bind(id)
    .bind(tenant_id)
    .execute(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    if result.rows_affected() == 0 {
        return Err(StatusCode::NOT_FOUND);
    }

    // Publish disconnect event to Redis
    let mut redis = state.redis.clone();
    let _ = redis.publish::<_, _, ()>(
        format!("sis:disconnect:{}", id),
        serde_json::json!({ "session_id": id, "reason": "admin_disconnect" }).to_string()
    ).await;

    Ok(StatusCode::NO_CONTENT)
}

/// POST /api/v1/realtime/broadcast - Broadcast message to sessions
pub async fn broadcast_message(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(req): Json<BroadcastMessageRequest>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    req.validate().map_err(|_| StatusCode::BAD_REQUEST)?;
    
    let tenant_id = parse_uuid(&auth.tenant_id)?;

    // Only admin roles can broadcast
    let allowed_roles = ["super_admin", "admin", "tenant_admin", "institute_owner"];
    if !allowed_roles.contains(&auth.role.as_str()) {
        return Err(StatusCode::FORBIDDEN);
    }

    // Publish to Redis for WebSocket server to pick up
    let mut redis = state.redis.clone();
    let broadcast_event = serde_json::json!({
        "type": "broadcast",
        "tenant_id": tenant_id,
        "message": req.message,
        "channel": req.channel,
        "target_user_ids": req.target_user_ids,
        "target_channels": req.target_channels,
        "payload": req.payload,
        "sent_by": auth.user_id,
        "sent_at": Utc::now(),
    });

    redis.publish::<_, _, ()>("sis:broadcast", broadcast_event.to_string())
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(serde_json::json!({
        "message": "Broadcast queued for delivery",
        "timestamp": Utc::now(),
    })))
}

// ============================================================================
// Real-time Events Handlers
// ============================================================================

/// POST /api/v1/realtime/events - Publish a real-time event
pub async fn publish_event(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(req): Json<PublishEventRequest>,
) -> Result<Json<RealtimeEvent>, StatusCode> {
    req.validate().map_err(|_| StatusCode::BAD_REQUEST)?;
    
    let tenant_id = parse_uuid(&auth.tenant_id)?;
    let user_id = parse_uuid(&auth.user_id)?;

    let event = sqlx::query_as::<_, RealtimeEvent>(
        r#"
        INSERT INTO realtime_events 
            (tenant_id, event_type, channel, payload, source_user_id, delivery_status, priority)
        VALUES ($1, $2, $3, $4, $5, 'pending', $6)
        RETURNING 
            id, tenant_id, event_type, channel, payload, source_user_id, created_at,
            delivered_at, delivery_status as "delivery_status!: EventDeliveryStatus"
        "#
    )
    .bind(tenant_id)
    .bind(&req.event_type)
    .bind(&req.channel)
    .bind(&req.payload)
    .bind(user_id)
    .bind(req.priority.unwrap_or(EventPriority::Normal))
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    // Publish to Redis for immediate delivery
    let mut redis = state.redis.clone();
    let redis_event = serde_json::json!({
        "event_id": event.id,
        "tenant_id": tenant_id,
        "event_type": req.event_type,
        "channel": req.channel,
        "payload": req.payload,
        "target_user_ids": req.target_user_ids,
    });

    let _ = redis.publish::<_, _, ()>(
        format!("sis:events:{}", req.channel),
        redis_event.to_string()
    ).await;

    Ok(Json(event))
}

/// GET /api/v1/realtime/events - List real-time events
pub async fn list_events(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Query(query): Query<EventQuery>,
) -> Result<Json<Vec<RealtimeEvent>>, StatusCode> {
    let tenant_id = parse_uuid(&auth.tenant_id)?;
    let limit = query.limit.unwrap_or(50).clamp(1, 100) as i64;
    let offset = ((query.page.unwrap_or(1).max(1) - 1) as i64) * limit;

    let events = sqlx::query_as::<_, RealtimeEvent>(
        r#"
        SELECT 
            id, tenant_id, event_type, channel, payload, source_user_id, created_at,
            delivered_at, delivery_status as "delivery_status!: EventDeliveryStatus"
        FROM realtime_events
        WHERE tenant_id = $1
        AND ($2::text IS NULL OR event_type = $2)
        AND ($3::text IS NULL OR channel = $3)
        AND ($4::text IS NULL OR delivery_status::text = $4)
        AND ($5::timestamptz IS NULL OR created_at >= $5)
        AND ($6::timestamptz IS NULL OR created_at <= $6)
        ORDER BY created_at DESC
        LIMIT $7 OFFSET $8
        "#
    )
    .bind(tenant_id)
    .bind(query.event_type)
    .bind(query.channel)
    .bind(query.status)
    .bind(query.start_date)
    .bind(query.end_date)
    .bind(limit)
    .bind(offset)
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(events))
}

/// GET /api/v1/realtime/events/stats - Get event delivery statistics
pub async fn get_event_delivery_stats(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Query(query): Query<EventQuery>,
) -> Result<Json<EventDeliveryStats>, StatusCode> {
    let tenant_id = parse_uuid(&auth.tenant_id)?;

    let stats = sqlx::query_as::<_, EventDeliveryStats>(
        r#"
        SELECT 
            COUNT(*) as total_events,
            COUNT(*) FILTER (WHERE delivery_status = 'delivered') as delivered_count,
            COUNT(*) FILTER (WHERE delivery_status = 'failed') as failed_count,
            COUNT(*) FILTER (WHERE delivery_status = 'pending') as pending_count,
            COUNT(*) FILTER (WHERE delivery_status = 'retry_pending') as retry_pending_count,
            AVG(EXTRACT(EPOCH FROM (delivered_at - created_at)) * 1000) as avg_delivery_time_ms
        FROM realtime_events
        WHERE tenant_id = $1
        AND ($2::text IS NULL OR event_type = $2)
        AND ($3::timestamptz IS NULL OR created_at >= $3)
        AND ($4::timestamptz IS NULL OR created_at <= $4)
        "#
    )
    .bind(tenant_id)
    .bind(query.event_type)
    .bind(query.start_date)
    .bind(query.end_date)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(stats))
}

/// POST /api/v1/realtime/events/:id/retry - Retry a failed event
pub async fn retry_failed_event(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let tenant_id = parse_uuid(&auth.tenant_id)?;

    let result = sqlx::query(
        r#"
        UPDATE realtime_events 
        SET delivery_status = 'retry_pending', updated_at = NOW()
        WHERE id = $1 AND tenant_id = $2 AND delivery_status = 'failed'
        RETURNING id
        "#
    )
    .bind(id)
    .bind(tenant_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    if result.is_none() {
        return Err(StatusCode::NOT_FOUND);
    }

    Ok(Json(serde_json::json!({
        "message": "Event queued for retry",
        "event_id": id,
    })))
}

// ============================================================================
// Workflow Definitions Handlers
// ============================================================================

/// GET /api/v1/workflows/definitions - List workflow definitions
pub async fn list_workflow_definitions(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Query(query): Query<WorkflowQuery>,
) -> Result<Json<Vec<WorkflowDefinition>>, StatusCode> {
    let tenant_id = parse_uuid(&auth.tenant_id)?;
    let limit = query.limit.unwrap_or(50).clamp(1, 100) as i64;
    let offset = ((query.page.unwrap_or(1).max(1) - 1) as i64) * limit;

    let workflows = sqlx::query_as::<_, WorkflowDefinition>(
        r#"
        SELECT 
            id, tenant_id, name, description, version,
            status as "status!: WorkflowStatus",
            trigger_type as "trigger_type!: WorkflowTriggerType",
            trigger_config, steps, variables, timeout_seconds, retry_policy,
            created_by, created_at, updated_at, published_at
        FROM workflow_definitions
        WHERE tenant_id = $1
        AND ($2::text IS NULL OR status::text = $2)
        AND ($3::text IS NULL OR trigger_type::text = $3)
        ORDER BY created_at DESC
        LIMIT $4 OFFSET $5
        "#
    )
    .bind(tenant_id)
    .bind(query.status)
    .bind(query.trigger_type)
    .bind(limit)
    .bind(offset)
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(workflows))
}

/// POST /api/v1/workflows/definitions - Create workflow definition
pub async fn create_workflow_definition(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(req): Json<CreateWorkflowDefinitionRequest>,
) -> Result<Json<WorkflowDefinition>, StatusCode> {
    req.validate().map_err(|_| StatusCode::BAD_REQUEST)?;
    
    let tenant_id = parse_uuid(&auth.tenant_id)?;
    let created_by = parse_uuid(&auth.user_id)?;

    let steps_json = serde_json::to_value(&req.steps).map_err(|_| StatusCode::BAD_REQUEST)?;
    let retry_policy_json = req.retry_policy.map(|rp| {
        serde_json::to_value(rp).unwrap_or(serde_json::Value::Null)
    });

    let workflow = sqlx::query_as::<_, WorkflowDefinition>(
        r#"
        INSERT INTO workflow_definitions 
            (tenant_id, name, description, version, status, trigger_type, 
             trigger_config, steps, variables, timeout_seconds, retry_policy, created_by)
        VALUES ($1, $2, $3, 1, 'draft', $4, $5, $6, $7, $8, $9, $10)
        RETURNING 
            id, tenant_id, name, description, version,
            status as "status!: WorkflowStatus",
            trigger_type as "trigger_type!: WorkflowTriggerType",
            trigger_config, steps, variables, timeout_seconds, retry_policy,
            created_by, created_at, updated_at, published_at
        "#
    )
    .bind(tenant_id)
    .bind(&req.name)
    .bind(req.description)
    .bind(req.trigger_type)
    .bind(req.trigger_config)
    .bind(steps_json)
    .bind(req.variables)
    .bind(req.timeout_seconds)
    .bind(retry_policy_json)
    .bind(created_by)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(workflow))
}

/// GET /api/v1/workflows/definitions/:id - Get workflow definition
pub async fn get_workflow_definition(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
) -> Result<Json<WorkflowDefinition>, StatusCode> {
    let tenant_id = parse_uuid(&auth.tenant_id)?;

    let workflow = sqlx::query_as::<_, WorkflowDefinition>(
        r#"
        SELECT 
            id, tenant_id, name, description, version,
            status as "status!: WorkflowStatus",
            trigger_type as "trigger_type!: WorkflowTriggerType",
            trigger_config, steps, variables, timeout_seconds, retry_policy,
            created_by, created_at, updated_at, published_at
        FROM workflow_definitions
        WHERE id = $1 AND tenant_id = $2
        "#
    )
    .bind(id)
    .bind(tenant_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    Ok(Json(workflow))
}

/// PUT /api/v1/workflows/definitions/:id - Update workflow definition
pub async fn update_workflow_definition(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
    Json(req): Json<UpdateWorkflowDefinitionRequest>,
) -> Result<Json<WorkflowDefinition>, StatusCode> {
    req.validate().map_err(|_| StatusCode::BAD_REQUEST)?;
    
    let tenant_id = parse_uuid(&auth.tenant_id)?;

    let steps_json = req.steps.map(|s| {
        serde_json::to_value(s).unwrap_or(serde_json::Value::Null)
    });
    let retry_policy_json = req.retry_policy.map(|rp| {
        serde_json::to_value(rp).unwrap_or(serde_json::Value::Null)
    });

    let workflow = sqlx::query_as::<_, WorkflowDefinition>(
        r#"
        UPDATE workflow_definitions SET
            name = COALESCE($1, name),
            description = COALESCE($2, description),
            trigger_config = COALESCE($3, trigger_config),
            steps = COALESCE($4, steps),
            variables = COALESCE($5, variables),
            timeout_seconds = COALESCE($6, timeout_seconds),
            retry_policy = COALESCE($7, retry_policy),
            updated_at = NOW()
        WHERE id = $8 AND tenant_id = $9 AND status = 'draft'
        RETURNING 
            id, tenant_id, name, description, version,
            status as "status!: WorkflowStatus",
            trigger_type as "trigger_type!: WorkflowTriggerType",
            trigger_config, steps, variables, timeout_seconds, retry_policy,
            created_by, created_at, updated_at, published_at
        "#
    )
    .bind(req.name)
    .bind(req.description)
    .bind(req.trigger_config)
    .bind(steps_json)
    .bind(req.variables)
    .bind(req.timeout_seconds)
    .bind(retry_policy_json)
    .bind(id)
    .bind(tenant_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    Ok(Json(workflow))
}

/// DELETE /api/v1/workflows/definitions/:id - Delete workflow definition
pub async fn delete_workflow_definition(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
) -> Result<StatusCode, StatusCode> {
    let tenant_id = parse_uuid(&auth.tenant_id)?;

    // Only allow deleting draft workflows
    let result = sqlx::query(
        "DELETE FROM workflow_definitions WHERE id = $1 AND tenant_id = $2 AND status = 'draft'"
    )
    .bind(id)
    .bind(tenant_id)
    .execute(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    if result.rows_affected() == 0 {
        return Err(StatusCode::NOT_FOUND);
    }

    Ok(StatusCode::NO_CONTENT)
}

/// POST /api/v1/workflows/definitions/:id/publish - Publish workflow definition
pub async fn publish_workflow_definition(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
) -> Result<Json<WorkflowDefinition>, StatusCode> {
    let tenant_id = parse_uuid(&auth.tenant_id)?;

    let workflow = sqlx::query_as::<_, WorkflowDefinition>(
        r#"
        UPDATE workflow_definitions SET
            status = 'published',
            published_at = NOW(),
            updated_at = NOW()
        WHERE id = $1 AND tenant_id = $2 AND status = 'draft'
        RETURNING 
            id, tenant_id, name, description, version,
            status as "status!: WorkflowStatus",
            trigger_type as "trigger_type!: WorkflowTriggerType",
            trigger_config, steps, variables, timeout_seconds, retry_policy,
            created_by, created_at, updated_at, published_at
        "#
    )
    .bind(id)
    .bind(tenant_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    Ok(Json(workflow))
}

/// POST /api/v1/workflows/definitions/:id/version - Create new version
pub async fn create_workflow_version(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
) -> Result<Json<WorkflowDefinition>, StatusCode> {
    let tenant_id = parse_uuid(&auth.tenant_id)?;
    let created_by = parse_uuid(&auth.user_id)?;

    // Archive current version and create new one
    let mut tx = state.db.begin().await.map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    sqlx::query(
        "UPDATE workflow_definitions SET status = 'archived' WHERE id = $1 AND tenant_id = $2"
    )
    .bind(id)
    .bind(tenant_id)
    .execute(&mut *tx)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    let workflow = sqlx::query_as::<_, WorkflowDefinition>(
        r#"
        INSERT INTO workflow_definitions 
            (tenant_id, name, description, version, status, trigger_type,
             trigger_config, steps, variables, timeout_seconds, retry_policy, created_by)
        SELECT 
            tenant_id, name, description, version + 1, 'draft', trigger_type,
            trigger_config, steps, variables, timeout_seconds, retry_policy, $3
        FROM workflow_definitions
        WHERE id = $1 AND tenant_id = $2
        RETURNING 
            id, tenant_id, name, description, version,
            status as "status!: WorkflowStatus",
            trigger_type as "trigger_type!: WorkflowTriggerType",
            trigger_config, steps, variables, timeout_seconds, retry_policy,
            created_by, created_at, updated_at, published_at
        "#
    )
    .bind(id)
    .bind(tenant_id)
    .bind(created_by)
    .fetch_one(&mut *tx)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    tx.commit().await.map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(workflow))
}

/// GET /api/v1/workflows/definitions/:id/history - Get version history
pub async fn get_workflow_version_history(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
) -> Result<Json<Vec<WorkflowVersionHistory>>, StatusCode> {
    let tenant_id = parse_uuid(&auth.tenant_id)?;

    let history = sqlx::query_as::<_, WorkflowVersionHistory>(
        r#"
        SELECT 
            version,
            status as "status!: WorkflowStatus",
            steps,
            created_by,
            created_at,
            published_at
        FROM workflow_definitions
        WHERE tenant_id = $1 AND name = (SELECT name FROM workflow_definitions WHERE id = $2)
        ORDER BY version DESC
        "#
    )
    .bind(tenant_id)
    .bind(id)
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(history))
}

// ============================================================================
// Workflow Instances Handlers
// ============================================================================

/// POST /api/v1/workflows/instances - Start a workflow instance
pub async fn start_workflow_instance(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(req): Json<StartWorkflowRequest>,
) -> Result<Json<WorkflowInstance>, StatusCode> {
    req.validate().map_err(|_| StatusCode::BAD_REQUEST)?;
    
    let tenant_id = parse_uuid(&auth.tenant_id)?;
    let triggered_by = parse_uuid(&auth.user_id)?;

    // Get the latest published version
    let workflow_version = sqlx::query_scalar::<_, i32>(
        r#"
        SELECT version FROM workflow_definitions 
        WHERE id = $1 AND tenant_id = $2 AND status = 'published'
        ORDER BY version DESC LIMIT 1
        "#
    )
    .bind(req.workflow_definition_id)
    .bind(tenant_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    let instance = sqlx::query_as::<_, WorkflowInstance>(
        r#"
        INSERT INTO workflow_instances 
            (tenant_id, workflow_definition_id, workflow_version, status, triggered_by, 
             input_data, scheduled_at, current_step_id, started_at)
        VALUES ($1, $2, $3, 
            CASE WHEN $4 IS NULL THEN 'running' ELSE 'pending' END,
            $5, $6, $4, NULL, 
            CASE WHEN $4 IS NULL THEN NOW() ELSE NULL END)
        RETURNING 
            id, tenant_id, workflow_definition_id, workflow_version,
            status as "status!: WorkflowInstanceStatus",
            triggered_by, input_data, output_data, current_step_id,
            started_at, completed_at, cancelled_at, error_message
        "#
    )
    .bind(tenant_id)
    .bind(req.workflow_definition_id)
    .bind(workflow_version)
    .bind(req.scheduled_at)
    .bind(triggered_by)
    .bind(req.input_data)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(instance))
}

/// GET /api/v1/workflows/instances - List workflow instances
pub async fn list_workflow_instances(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Query(query): Query<WorkflowInstanceQuery>,
) -> Result<Json<Vec<WorkflowInstance>>, StatusCode> {
    let tenant_id = parse_uuid(&auth.tenant_id)?;
    let limit = query.limit.unwrap_or(50).clamp(1, 100) as i64;
    let offset = ((query.page.unwrap_or(1).max(1) - 1) as i64) * limit;

    let instances = sqlx::query_as::<_, WorkflowInstance>(
        r#"
        SELECT 
            id, tenant_id, workflow_definition_id, workflow_version,
            status as "status!: WorkflowInstanceStatus",
            triggered_by, input_data, output_data, current_step_id,
            started_at, completed_at, cancelled_at, error_message
        FROM workflow_instances
        WHERE tenant_id = $1
        AND ($2::uuid IS NULL OR workflow_definition_id = $2)
        AND ($3::text IS NULL OR status::text = $3)
        AND ($4::uuid IS NULL OR triggered_by = $4)
        AND ($5::timestamptz IS NULL OR started_at >= $5)
        AND ($6::timestamptz IS NULL OR started_at <= $6)
        ORDER BY started_at DESC
        LIMIT $7 OFFSET $8
        "#
    )
    .bind(tenant_id)
    .bind(query.workflow_definition_id)
    .bind(query.status)
    .bind(query.triggered_by)
    .bind(query.start_date)
    .bind(query.end_date)
    .bind(limit)
    .bind(offset)
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(instances))
}

/// GET /api/v1/workflows/instances/:id - Get workflow instance status
pub async fn get_workflow_status(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
) -> Result<Json<WorkflowStatusResponse>, StatusCode> {
    let tenant_id = parse_uuid(&auth.tenant_id)?;

    let instance = sqlx::query_as::<_, WorkflowInstance>(
        r#"
        SELECT 
            id, tenant_id, workflow_definition_id, workflow_version,
            status as "status!: WorkflowInstanceStatus",
            triggered_by, input_data, output_data, current_step_id,
            started_at, completed_at, cancelled_at, error_message
        FROM workflow_instances
        WHERE id = $1 AND tenant_id = $2
        "#
    )
    .bind(id)
    .bind(tenant_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    // Get total steps from workflow definition
    let total_steps: i64 = sqlx::query_scalar(
        r#"
        SELECT jsonb_array_length(steps) as total_steps
        FROM workflow_definitions
        WHERE id = $1 AND version = $2
        "#
    )
    .bind(instance.workflow_definition_id)
    .bind(instance.workflow_version)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .unwrap_or(0);

    // Get step logs
    let logs = sqlx::query_as::<_, WorkflowLogEntry>(
        r#"
        SELECT 
            created_at as timestamp,
            level,
            message,
            step_id
        FROM workflow_logs
        WHERE instance_id = $1
        ORDER BY created_at DESC
        LIMIT 50
        "#
    )
    .bind(id)
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    let completed_steps = logs.iter().filter(|l| l.level == "step_completed").count() as i32;
    let progress = if total_steps > 0 {
        ((completed_steps as f64 / total_steps as f64) * 100.0) as i32
    } else {
        0
    };

    let current_step = instance.current_step_id.as_ref().map(|step_id| WorkflowStepStatus {
        step_id: step_id.clone(),
        step_name: step_id.clone(), // Would need to look up actual name
        status: "running".to_string(),
        started_at: Some(instance.started_at),
        completed_at: None,
    });

    Ok(Json(WorkflowStatusResponse {
        instance_id: id,
        status: instance.status,
        current_step,
        progress_percentage: progress.min(100),
        steps_completed: completed_steps,
        steps_total: total_steps as i32,
        started_at: instance.started_at,
        estimated_completion: None,
        logs,
    }))
}

/// POST /api/v1/workflows/instances/:id/cancel - Cancel workflow instance
pub async fn cancel_workflow_instance(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
    Json(req): Json<CancelWorkflowRequest>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let tenant_id = parse_uuid(&auth.tenant_id)?;

    let result = sqlx::query(
        r#"
        UPDATE workflow_instances 
        SET status = 'cancelled', cancelled_at = NOW(), error_message = $3
        WHERE id = $1 AND tenant_id = $2 AND status IN ('pending', 'running', 'paused')
        RETURNING id
        "#
    )
    .bind(id)
    .bind(tenant_id)
    .bind(req.reason.unwrap_or_default())
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    if result.is_none() {
        return Err(StatusCode::NOT_FOUND);
    }

    Ok(Json(serde_json::json!({
        "message": "Workflow instance cancelled",
        "instance_id": id,
        "cancelled_at": Utc::now(),
    })))
}

// ============================================================================
// Approval Workflows Handlers
// ============================================================================

/// POST /api/v1/workflows/approvals - Submit for approval
pub async fn submit_for_approval(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(req): Json<SubmitApprovalRequest>,
) -> Result<Json<ApprovalRequest>, StatusCode> {
    req.validate().map_err(|_| StatusCode::BAD_REQUEST)?;
    
    let tenant_id = parse_uuid(&auth.tenant_id)?;
    let requester_id = parse_uuid(&auth.user_id)?;

    let approval = sqlx::query_as::<_, ApprovalRequest>(
        r#"
        INSERT INTO approval_requests 
            (tenant_id, workflow_instance_id, request_type, title, description,
             requester_id, approver_id, status, request_data, due_date)
        VALUES ($1, $2, $3, $4, $5, $6, $7, 'pending', $8, $9)
        RETURNING 
            id, tenant_id, workflow_instance_id, request_type, title, description,
            requester_id, approver_id, status as "status!: ApprovalStatus",
            request_data, response_data, due_date, submitted_at, responded_at, escalation_level
        "#
    )
    .bind(tenant_id)
    .bind(req.workflow_instance_id)
    .bind(&req.request_type)
    .bind(&req.title)
    .bind(req.description)
    .bind(requester_id)
    .bind(req.approver_id)
    .bind(req.request_data)
    .bind(req.due_date)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(approval))
}

/// POST /api/v1/workflows/approvals/:id/approve - Approve request
pub async fn approve_request(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
    Json(req): Json<ApprovalActionRequest>,
) -> Result<Json<ApprovalRequest>, StatusCode> {
    let tenant_id = parse_uuid(&auth.tenant_id)?;
    let approver_id = parse_uuid(&auth.user_id)?;

    // Verify the user is the assigned approver
    let approval = sqlx::query_as::<_, ApprovalRequest>(
        r#"
        UPDATE approval_requests 
        SET status = 'approved',
            response_data = $4,
            responded_at = NOW(),
            escalation_level = CASE WHEN $5 = 'escalate' THEN escalation_level + 1 ELSE escalation_level END
        WHERE id = $1 AND tenant_id = $2 AND approver_id = $3 AND status = 'pending'
        RETURNING 
            id, tenant_id, workflow_instance_id, request_type, title, description,
            requester_id, approver_id, status as "status!: ApprovalStatus",
            request_data, response_data, due_date, submitted_at, responded_at, escalation_level
        "#
    )
    .bind(id)
    .bind(tenant_id)
    .bind(approver_id)
    .bind(req.response_data)
    .bind(req.action)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    Ok(Json(approval))
}

/// POST /api/v1/workflows/approvals/:id/reject - Reject request
pub async fn reject_request(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
    Json(req): Json<ApprovalActionRequest>,
) -> Result<Json<ApprovalRequest>, StatusCode> {
    let tenant_id = parse_uuid(&auth.tenant_id)?;
    let approver_id = parse_uuid(&auth.user_id)?;

    let approval = sqlx::query_as::<_, ApprovalRequest>(
        r#"
        UPDATE approval_requests 
        SET status = 'rejected',
            response_data = jsonb_build_object('comments', $4::text, 'rejected_by', $5::text),
            responded_at = NOW()
        WHERE id = $1 AND tenant_id = $2 AND approver_id = $3 AND status = 'pending'
        RETURNING 
            id, tenant_id, workflow_instance_id, request_type, title, description,
            requester_id, approver_id, status as "status!: ApprovalStatus",
            request_data, response_data, due_date, submitted_at, responded_at, escalation_level
        "#
    )
    .bind(id)
    .bind(tenant_id)
    .bind(approver_id)
    .bind(req.comments)
    .bind(&auth.user_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    Ok(Json(approval))
}

/// GET /api/v1/workflows/approvals/pending - List pending approvals for current user
pub async fn list_pending_approvals(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Query(query): Query<ApprovalQuery>,
) -> Result<Json<Vec<ApprovalRequest>>, StatusCode> {
    let tenant_id = parse_uuid(&auth.tenant_id)?;
    let user_id = parse_uuid(&auth.user_id)?;
    let limit = query.limit.unwrap_or(50).clamp(1, 100) as i64;
    let offset = ((query.page.unwrap_or(1).max(1) - 1) as i64) * limit;

    let approvals = sqlx::query_as::<_, ApprovalRequest>(
        r#"
        SELECT 
            id, tenant_id, workflow_instance_id, request_type, title, description,
            requester_id, approver_id, status as "status!: ApprovalStatus",
            request_data, response_data, due_date, submitted_at, responded_at, escalation_level
        FROM approval_requests
        WHERE tenant_id = $1 AND approver_id = $2 AND status = 'pending'
        AND ($3::text IS NULL OR request_type = $3)
        ORDER BY 
            CASE WHEN due_date < NOW() + INTERVAL '24 hours' THEN 0 ELSE 1 END,
            submitted_at ASC
        LIMIT $4 OFFSET $5
        "#
    )
    .bind(tenant_id)
    .bind(user_id)
    .bind(query.request_type)
    .bind(limit)
    .bind(offset)
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(approvals))
}

/// GET /api/v1/workflows/approvals/summary - Get pending approvals summary
pub async fn get_pending_approvals_summary(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
) -> Result<Json<PendingApprovalsSummary>, StatusCode> {
    let tenant_id = parse_uuid(&auth.tenant_id)?;
    let user_id = parse_uuid(&auth.user_id)?;

    let summary = sqlx::query_as::<_, PendingApprovalsSummary>(
        r#"
        SELECT 
            COUNT(*) as total_pending,
            COUNT(*) FILTER (WHERE due_date < NOW() + INTERVAL '24 hours') as urgent_count,
            COUNT(*) FILTER (WHERE due_date < NOW()) as overdue_count,
            COALESCE(
                jsonb_agg(
                    jsonb_build_object('request_type', request_type, 'count', type_count)
                    ORDER BY type_count DESC
                ) FILTER (WHERE request_type IS NOT NULL),
                '[]'::jsonb
            ) as by_type
        FROM (
            SELECT request_type, COUNT(*) as type_count
            FROM approval_requests
            WHERE tenant_id = $1 AND approver_id = $2 AND status = 'pending'
            GROUP BY request_type
        ) sub
        CROSS JOIN (SELECT COUNT(*) FROM approval_requests WHERE tenant_id = $1 AND approver_id = $2 AND status = 'pending') total
        "#
    )
    .bind(tenant_id)
    .bind(user_id)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(summary))
}

/// GET /api/v1/workflows/approvals - List all approvals (with filters)
pub async fn list_approvals(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Query(query): Query<ApprovalQuery>,
) -> Result<Json<Vec<ApprovalRequest>>, StatusCode> {
    let tenant_id = parse_uuid(&auth.tenant_id)?;
    let limit = query.limit.unwrap_or(50).clamp(1, 100) as i64;
    let offset = ((query.page.unwrap_or(1).max(1) - 1) as i64) * limit;

    let approvals = sqlx::query_as::<_, ApprovalRequest>(
        r#"
        SELECT 
            id, tenant_id, workflow_instance_id, request_type, title, description,
            requester_id, approver_id, status as "status!: ApprovalStatus",
            request_data, response_data, due_date, submitted_at, responded_at, escalation_level
        FROM approval_requests
        WHERE tenant_id = $1
        AND ($2::text IS NULL OR status::text = $2)
        AND ($3::uuid IS NULL OR requester_id = $3)
        AND ($4::uuid IS NULL OR approver_id = $4)
        AND ($5::text IS NULL OR request_type = $5)
        ORDER BY submitted_at DESC
        LIMIT $6 OFFSET $7
        "#
    )
    .bind(tenant_id)
    .bind(query.status)
    .bind(query.requester_id)
    .bind(query.approver_id)
    .bind(query.request_type)
    .bind(limit)
    .bind(offset)
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(approvals))
}

// ============================================================================
// Notification Subscriptions Handlers
// ============================================================================

/// POST /api/v1/realtime/subscriptions - Subscribe to notifications
pub async fn subscribe_notifications(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(req): Json<SubscribeRequest>,
) -> Result<Json<NotificationSubscription>, StatusCode> {
    req.validate().map_err(|_| StatusCode::BAD_REQUEST)?;
    
    let tenant_id = parse_uuid(&auth.tenant_id)?;
    let user_id = parse_uuid(&auth.user_id)?;

    let subscription = sqlx::query_as::<_, NotificationSubscription>(
        r#"
        INSERT INTO notification_subscriptions 
            (tenant_id, user_id, channel_type, channel_value, event_types)
        VALUES ($1, $2, $3, $4, $5)
        ON CONFLICT (tenant_id, user_id, channel_type, channel_value) DO UPDATE SET
            event_types = EXCLUDED.event_types,
            is_active = true,
            updated_at = NOW()
        RETURNING 
            id, tenant_id, user_id, channel_type as "channel_type!: NotificationChannelType",
            channel_value, event_types, is_active, created_at, updated_at
        "#
    )
    .bind(tenant_id)
    .bind(user_id)
    .bind(req.channel_type)
    .bind(&req.channel_value)
    .bind(&req.event_types)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(subscription))
}

/// DELETE /api/v1/realtime/subscriptions/:id - Unsubscribe from notifications
pub async fn unsubscribe_notifications(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
) -> Result<StatusCode, StatusCode> {
    let user_id = parse_uuid(&auth.user_id)?;

    let result = sqlx::query(
        "UPDATE notification_subscriptions SET is_active = false, updated_at = NOW() WHERE id = $1 AND user_id = $2"
    )
    .bind(id)
    .bind(user_id)
    .execute(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    if result.rows_affected() == 0 {
        return Err(StatusCode::NOT_FOUND);
    }

    Ok(StatusCode::NO_CONTENT)
}

/// PUT /api/v1/realtime/subscriptions/:id - Update subscription
pub async fn update_subscription(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
    Json(req): Json<UpdateSubscriptionRequest>,
) -> Result<Json<NotificationSubscription>, StatusCode> {
    let user_id = parse_uuid(&auth.user_id)?;

    let subscription = sqlx::query_as::<_, NotificationSubscription>(
        r#"
        UPDATE notification_subscriptions SET
            event_types = COALESCE($1, event_types),
            is_active = COALESCE($2, is_active),
            updated_at = NOW()
        WHERE id = $3 AND user_id = $4
        RETURNING 
            id, tenant_id, user_id, channel_type as "channel_type!: NotificationChannelType",
            channel_value, event_types, is_active, created_at, updated_at
        "#
    )
    .bind(req.event_types)
    .bind(req.is_active)
    .bind(id)
    .bind(user_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    Ok(Json(subscription))
}

/// GET /api/v1/realtime/subscriptions - List my subscriptions
pub async fn list_subscriptions(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
) -> Result<Json<Vec<NotificationSubscription>>, StatusCode> {
    let user_id = parse_uuid(&auth.user_id)?;

    let subscriptions = sqlx::query_as::<_, NotificationSubscription>(
        r#"
        SELECT 
            id, tenant_id, user_id, channel_type as "channel_type!: NotificationChannelType",
            channel_value, event_types, is_active, created_at, updated_at
        FROM notification_subscriptions
        WHERE user_id = $1
        ORDER BY created_at DESC
        "#
    )
    .bind(user_id)
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(subscriptions))
}

/// GET /api/v1/realtime/preferences - Get notification preferences
pub async fn get_notification_preferences(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
) -> Result<Json<SubscriptionPreferences>, StatusCode> {
    let user_id = parse_uuid(&auth.user_id)?;

    let prefs = sqlx::query_as::<_, SubscriptionPreferences>(
        r#"
        SELECT 
            COALESCE(digest_enabled, false) as digest_enabled,
            digest_frequency,
            quiet_hours_start,
            quiet_hours_end,
            COALESCE(timezone, 'UTC') as timezone
        FROM notification_subscription_preferences
        WHERE user_id = $1
        "#
    )
    .bind(user_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .unwrap_or(SubscriptionPreferences {
        digest_enabled: false,
        digest_frequency: None,
        quiet_hours_start: None,
        quiet_hours_end: None,
        timezone: "UTC".to_string(),
    });

    Ok(Json(prefs))
}

/// PUT /api/v1/realtime/preferences - Update notification preferences
pub async fn update_notification_preferences(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(req): Json<UpdatePreferencesRequest>,
) -> Result<Json<SubscriptionPreferences>, StatusCode> {
    let user_id = parse_uuid(&auth.user_id)?;
    let tenant_id = parse_uuid(&auth.tenant_id)?;

    let prefs = sqlx::query_as::<_, SubscriptionPreferences>(
        r#"
        INSERT INTO notification_subscription_preferences 
            (tenant_id, user_id, digest_enabled, digest_frequency, quiet_hours_start, quiet_hours_end, timezone)
        VALUES ($1, $2, $3, $4, $5, $6, $7)
        ON CONFLICT (user_id) DO UPDATE SET
            digest_enabled = COALESCE($3, notification_subscription_preferences.digest_enabled),
            digest_frequency = COALESCE($4, notification_subscription_preferences.digest_frequency),
            quiet_hours_start = COALESCE($5, notification_subscription_preferences.quiet_hours_start),
            quiet_hours_end = COALESCE($6, notification_subscription_preferences.quiet_hours_end),
            timezone = COALESCE($7, notification_subscription_preferences.timezone),
            updated_at = NOW()
        RETURNING 
            digest_enabled, digest_frequency, quiet_hours_start, quiet_hours_end, timezone
        "#
    )
    .bind(tenant_id)
    .bind(user_id)
    .bind(req.digest_enabled)
    .bind(req.digest_frequency)
    .bind(req.quiet_hours_start)
    .bind(req.quiet_hours_end)
    .bind(req.timezone.unwrap_or_else(|| "UTC".to_string()))
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(prefs))
}

// ============================================================================
// Live Classes Handlers
// ============================================================================

/// POST /api/v1/live-classes - Start a live class session
pub async fn start_live_class(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(req): Json<StartLiveClassRequest>,
) -> Result<Json<LiveClassSession>, StatusCode> {
    req.validate().map_err(|_| StatusCode::BAD_REQUEST)?;
    
    let tenant_id = parse_uuid(&auth.tenant_id)?;
    let teacher_id = parse_uuid(&auth.user_id)?;

    let session = sqlx::query_as::<_, LiveClassSession>(
        r#"
        INSERT INTO live_class_sessions 
            (tenant_id, class_id, subject_id, teacher_id, title, description,
             status, scheduled_duration_minutes, max_participants, settings, started_at)
        VALUES ($1, $2, $3, $4, $5, $6, 'live', $7, $8, $9, NOW())
        RETURNING 
            id, tenant_id, class_id, subject_id, teacher_id, title, description,
            status as "status!: LiveSessionStatus",
            started_at, ended_at, scheduled_duration_minutes, recording_url, meeting_url,
            max_participants, settings, created_at
        "#
    )
    .bind(tenant_id)
    .bind(req.class_id)
    .bind(req.subject_id)
    .bind(teacher_id)
    .bind(&req.title)
    .bind(req.description)
    .bind(req.scheduled_duration_minutes)
    .bind(req.max_participants)
    .bind(req.settings)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    // Generate meeting URL and update
    let meeting_url = format!("https://meet.example.com/session/{}", session.id);
    sqlx::query("UPDATE live_class_sessions SET meeting_url = $1 WHERE id = $2")
        .bind(&meeting_url)
        .bind(session.id)
        .execute(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(LiveClassSession {
        meeting_url: Some(meeting_url),
        ..session
    }))
}

/// POST /api/v1/live-classes/:id/join - Join a live class
pub async fn join_live_class(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
    Json(req): Json<JoinLiveClassRequest>,
) -> Result<Json<LiveClassParticipant>, StatusCode> {
    let tenant_id = parse_uuid(&auth.tenant_id)?;
    let user_id = parse_uuid(&auth.user_id)?;

    // Verify session is live
    let session_exists = sqlx::query_scalar::<_, bool>(
        "SELECT EXISTS(SELECT 1 FROM live_class_sessions WHERE id = $1 AND tenant_id = $2 AND status = 'live')"
    )
    .bind(id)
    .bind(tenant_id)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    if !session_exists {
        return Err(StatusCode::NOT_FOUND);
    }

    let display_name = req.display_name.unwrap_or_else(|| auth.user_id.clone());

    let participant = sqlx::query_as::<_, LiveClassParticipant>(
        r#"
        INSERT INTO live_class_participants 
            (session_id, user_id, user_type, display_name, device_info)
        VALUES ($1, $2, $3, $4, $5)
        ON CONFLICT (session_id, user_id) DO UPDATE SET
            left_at = NULL,
            is_muted = false,
            is_video_on = false,
            display_name = EXCLUDED.display_name,
            joined_at = NOW()
        RETURNING 
            id, session_id, user_id, user_type, display_name, joined_at, left_at,
            is_muted, is_video_on, is_screen_sharing, is_hand_raised, connection_quality
        "#
    )
    .bind(id)
    .bind(user_id)
    .bind(&auth.role)
    .bind(&display_name)
    .bind(req.device_info)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    // Publish join event
    let mut redis = state.redis.clone();
    let _ = redis.publish::<_, _, ()>(
        format!("sis:live-class:{}", id),
        serde_json::json!({
            "type": "participant_joined",
            "participant_id": participant.id,
            "user_id": user_id,
            "display_name": display_name,
        }).to_string()
    ).await;

    Ok(Json(participant))
}

/// POST /api/v1/live-classes/:id/leave - Leave a live class
pub async fn leave_live_class(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
) -> Result<StatusCode, StatusCode> {
    let user_id = parse_uuid(&auth.user_id)?;

    sqlx::query(
        "UPDATE live_class_participants SET left_at = NOW() WHERE session_id = $1 AND user_id = $2 AND left_at IS NULL"
    )
    .bind(id)
    .bind(user_id)
    .execute(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    // Publish leave event
    let mut redis = state.redis.clone();
    let _ = redis.publish::<_, _, ()>(
        format!("sis:live-class:{}", id),
        serde_json::json!({
            "type": "participant_left",
            "user_id": user_id,
        }).to_string()
    ).await;

    Ok(StatusCode::NO_CONTENT)
}

/// POST /api/v1/live-classes/:id/end - End a live class session
pub async fn end_live_class(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let tenant_id = parse_uuid(&auth.tenant_id)?;
    let teacher_id = parse_uuid(&auth.user_id)?;

    // Only teacher or admin can end session
    let result = sqlx::query(
        r#"
        UPDATE live_class_sessions 
        SET status = 'ended', ended_at = NOW()
        WHERE id = $1 AND tenant_id = $2 AND (teacher_id = $3 OR $4 = ANY(ARRAY['super_admin', 'admin', 'tenant_admin']))
        RETURNING id
        "#
    )
    .bind(id)
    .bind(tenant_id)
    .bind(teacher_id)
    .bind(&auth.role)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    if result.is_none() {
        return Err(StatusCode::FORBIDDEN);
    }

    // Mark all participants as left
    sqlx::query(
        "UPDATE live_class_participants SET left_at = NOW() WHERE session_id = $1 AND left_at IS NULL"
    )
    .bind(id)
    .execute(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    // Publish end event
    let mut redis = state.redis.clone();
    let _ = redis.publish::<_, _, ()>(
        format!("sis:live-class:{}", id),
        serde_json::json!({"type": "session_ended"}).to_string()
    ).await;

    Ok(Json(serde_json::json!({
        "message": "Live class session ended",
        "session_id": id,
        "ended_at": Utc::now(),
    })))
}

/// GET /api/v1/live-classes/:id/participants - List participants
pub async fn list_live_class_participants(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
) -> Result<Json<Vec<LiveClassParticipant>>, StatusCode> {
    let tenant_id = parse_uuid(&auth.tenant_id)?;

    // Verify access
    let has_access = sqlx::query_scalar::<_, bool>(
        r#"
        SELECT EXISTS(
            SELECT 1 FROM live_class_sessions 
            WHERE id = $1 AND tenant_id = $2
            AND (teacher_id = $3 OR $4 = ANY(ARRAY['super_admin', 'admin', 'tenant_admin']))
        ) OR EXISTS(
            SELECT 1 FROM live_class_participants
            WHERE session_id = $1 AND user_id = $3 AND left_at IS NULL
        )
        "#
    )
    .bind(id)
    .bind(tenant_id)
    .bind(parse_uuid(&auth.user_id)?)
    .bind(&auth.role)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    if !has_access {
        return Err(StatusCode::FORBIDDEN);
    }

    let participants = sqlx::query_as::<_, LiveClassParticipant>(
        r#"
        SELECT 
            id, session_id, user_id, user_type, display_name, joined_at, left_at,
            is_muted, is_video_on, is_screen_sharing, is_hand_raised, connection_quality
        FROM live_class_participants
        WHERE session_id = $1 AND left_at IS NULL
        ORDER BY joined_at ASC
        "#
    )
    .bind(id)
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(participants))
}

/// GET /api/v1/live-classes/:id/stats - Get live class statistics
pub async fn get_live_class_stats(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
) -> Result<Json<LiveClassStats>, StatusCode> {
    let tenant_id = parse_uuid(&auth.tenant_id)?;

    // Verify access
    let has_access = sqlx::query_scalar::<_, bool>(
        "SELECT EXISTS(SELECT 1 FROM live_class_sessions WHERE id = $1 AND tenant_id = $2)"
    )
    .bind(id)
    .bind(tenant_id)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    if !has_access {
        return Err(StatusCode::NOT_FOUND);
    }

    let stats = sqlx::query_as::<_, LiveClassStats>(
        r#"
        SELECT 
            $1::uuid as session_id,
            COUNT(*) as total_participants,
            COUNT(*) FILTER (WHERE left_at IS NULL) as active_participants,
            COUNT(*) FILTER (WHERE user_type = 'teacher' AND left_at IS NULL) as teachers_present,
            COUNT(*) FILTER (WHERE user_type = 'student' AND left_at IS NULL) as students_present,
            COUNT(*) FILTER (WHERE is_hand_raised = true AND left_at IS NULL) as hand_raised_count,
            COUNT(*) FILTER (WHERE is_screen_sharing = true AND left_at IS NULL) as screen_sharing_count,
            MODE() WITHIN GROUP (ORDER BY connection_quality) as avg_connection_quality
        FROM live_class_participants
        WHERE session_id = $1
        "#
    )
    .bind(id)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(stats))
}

/// GET /api/v1/live-classes - List live class sessions
pub async fn list_live_classes(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Query(query): Query<LiveClassQuery>,
) -> Result<Json<Vec<LiveClassSession>>, StatusCode> {
    let tenant_id = parse_uuid(&auth.tenant_id)?;
    let limit = query.limit.unwrap_or(50).clamp(1, 100) as i64;
    let offset = ((query.page.unwrap_or(1).max(1) - 1) as i64) * limit;

    let sessions = sqlx::query_as::<_, LiveClassSession>(
        r#"
        SELECT 
            id, tenant_id, class_id, subject_id, teacher_id, title, description,
            status as "status!: LiveSessionStatus",
            started_at, ended_at, scheduled_duration_minutes, recording_url, meeting_url,
            max_participants, settings, created_at
        FROM live_class_sessions
        WHERE tenant_id = $1
        AND ($2::uuid IS NULL OR class_id = $2)
        AND ($3::uuid IS NULL OR teacher_id = $3)
        AND ($4::text IS NULL OR status::text = $4)
        AND ($5::timestamptz IS NULL OR started_at >= $5)
        AND ($6::timestamptz IS NULL OR started_at <= $6)
        ORDER BY started_at DESC
        LIMIT $7 OFFSET $8
        "#
    )
    .bind(tenant_id)
    .bind(query.class_id)
    .bind(query.teacher_id)
    .bind(query.status)
    .bind(query.start_date)
    .bind(query.end_date)
    .bind(limit)
    .bind(offset)
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(sessions))
}

// ============================================================================
// Chat Messages Handlers
// ============================================================================

/// POST /api/v1/live-classes/:id/messages - Send chat message
pub async fn send_chat_message(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
    Json(req): Json<SendChatMessageRequest>,
) -> Result<Json<ChatMessage>, StatusCode> {
    req.validate().map_err(|_| StatusCode::BAD_REQUEST)?;
    
    let tenant_id = parse_uuid(&auth.tenant_id)?;
    let sender_id = parse_uuid(&auth.user_id)?;

    // Verify participant is in session
    let is_participant = sqlx::query_scalar::<_, bool>(
        "SELECT EXISTS(SELECT 1 FROM live_class_participants WHERE session_id = $1 AND user_id = $2 AND left_at IS NULL)"
    )
    .bind(id)
    .bind(sender_id)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    if !is_participant {
        return Err(StatusCode::FORBIDDEN);
    }

    let attachments_json = req.attachments.map(|a| serde_json::to_value(a).unwrap_or_default());

    let message = sqlx::query_as::<_, ChatMessage>(
        r#"
        INSERT INTO chat_messages 
            (tenant_id, session_id, sender_id, sender_type, sender_name, 
             message_type, content, reply_to_id, attachments)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
        RETURNING 
            id, tenant_id, session_id, sender_id, sender_type, sender_name,
            message_type as "message_type!: ChatMessageType", content, reply_to_id,
            attachments, reactions, is_edited, edited_at, is_deleted, deleted_at, created_at
        "#
    )
    .bind(tenant_id)
    .bind(id)
    .bind(sender_id)
    .bind(&auth.role)
    .bind(auth.user_id.clone())
    .bind(req.message_type.unwrap_or(ChatMessageType::Text))
    .bind(&req.content)
    .bind(req.reply_to_id)
    .bind(attachments_json)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    // Publish to Redis for real-time delivery
    let mut redis = state.redis.clone();
    let _ = redis.publish::<_, _, ()>(
        format!("sis:live-class:{id}:chat"),
        serde_json::json!({
            "type": "new_message",
            "message": message,
        }).to_string()
    ).await;

    Ok(Json(message))
}

/// PUT /api/v1/live-classes/:session_id/messages/:message_id - Edit chat message
pub async fn edit_chat_message(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path((session_id, message_id)): Path<(Uuid, Uuid)>,
    Json(req): Json<EditChatMessageRequest>,
) -> Result<Json<ChatMessage>, StatusCode> {
    req.validate().map_err(|_| StatusCode::BAD_REQUEST)?;
    
    let sender_id = parse_uuid(&auth.user_id)?;

    let message = sqlx::query_as::<_, ChatMessage>(
        r#"
        UPDATE chat_messages SET
            content = $1,
            is_edited = true,
            edited_at = NOW()
        WHERE id = $2 AND session_id = $3 AND sender_id = $4 AND is_deleted = false
        RETURNING 
            id, tenant_id, session_id, sender_id, sender_type, sender_name,
            message_type as "message_type!: ChatMessageType", content, reply_to_id,
            attachments, reactions, is_edited, edited_at, is_deleted, deleted_at, created_at
        "#
    )
    .bind(&req.content)
    .bind(message_id)
    .bind(session_id)
    .bind(sender_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    Ok(Json(message))
}

/// DELETE /api/v1/live-classes/:session_id/messages/:message_id - Delete chat message
pub async fn delete_chat_message(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path((session_id, message_id)): Path<(Uuid, Uuid)>,
) -> Result<StatusCode, StatusCode> {
    let sender_id = parse_uuid(&auth.user_id)?;

    // Allow sender or admin to delete
    let result = sqlx::query(
        r#"
        UPDATE chat_messages SET
            is_deleted = true,
            deleted_at = NOW(),
            content = '[deleted]'
        WHERE id = $1 AND session_id = $2 
        AND (sender_id = $3 OR $4 = ANY(ARRAY['super_admin', 'admin', 'tenant_admin']))
        AND is_deleted = false
        "#
    )
    .bind(message_id)
    .bind(session_id)
    .bind(sender_id)
    .bind(&auth.role)
    .execute(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    if result.rows_affected() == 0 {
        return Err(StatusCode::NOT_FOUND);
    }

    Ok(StatusCode::NO_CONTENT)
}

/// GET /api/v1/live-classes/:id/messages - Get chat history
pub async fn get_chat_history(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
    Query(query): Query<ChatHistoryQuery>,
) -> Result<Json<ChatHistoryResponse>, StatusCode> {
    let tenant_id = parse_uuid(&auth.tenant_id)?;
    let limit = query.limit.unwrap_or(50).clamp(1, 100) as i64;
    let offset = ((query.page.unwrap_or(1).max(1) - 1) as i64) * limit;

    // Verify access to session
    let has_access = sqlx::query_scalar::<_, bool>(
        "SELECT EXISTS(SELECT 1 FROM live_class_sessions WHERE id = $1 AND tenant_id = $2)"
    )
    .bind(id)
    .bind(tenant_id)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    if !has_access {
        return Err(StatusCode::NOT_FOUND);
    }

    let messages = sqlx::query_as::<_, ChatMessage>(
        r#"
        SELECT 
            id, tenant_id, session_id, sender_id, sender_type, sender_name,
            message_type as "message_type!: ChatMessageType", content, reply_to_id,
            attachments, reactions, is_edited, edited_at, is_deleted, deleted_at, created_at
        FROM chat_messages
        WHERE session_id = $1
        AND ($2::text IS NULL OR message_type::text = $2)
        AND ($3::timestamptz IS NULL OR created_at < $3)
        AND ($4::timestamptz IS NULL OR created_at > $4)
        AND ($5::text IS NULL OR content ILIKE '%' || $5 || '%')
        ORDER BY created_at DESC
        LIMIT $6 OFFSET $7
        "#
    )
    .bind(id)
    .bind(query.message_type)
    .bind(query.before)
    .bind(query.after)
    .bind(query.search_query)
    .bind(limit)
    .bind(offset)
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    let total_count = sqlx::query_scalar::<_, i64>(
        "SELECT COUNT(*) FROM chat_messages WHERE session_id = $1 AND is_deleted = false"
    )
    .bind(id)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(ChatHistoryResponse {
        messages,
        has_more: total_count > (offset + limit),
        total_count,
    }))
}

/// POST /api/v1/live-classes/:session_id/messages/:message_id/react - Add reaction
pub async fn add_message_reaction(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path((session_id, message_id)): Path<(Uuid, Uuid)>,
    Json(req): Json<AddReactionRequest>,
) -> Result<Json<ChatMessage>, StatusCode> {
    let user_id = parse_uuid(&auth.user_id)?;

    // Add reaction to the message's reactions JSONB
    let message = sqlx::query_as::<_, ChatMessage>(
        r#"
        UPDATE chat_messages SET
            reactions = COALESCE(reactions, '{}'::jsonb) || jsonb_build_object($1::text, 
                COALESCE((reactions->>$1)::int, 0) + 1
            )
        WHERE id = $2 AND session_id = $3 AND is_deleted = false
        RETURNING 
            id, tenant_id, session_id, sender_id, sender_type, sender_name,
            message_type as "message_type!: ChatMessageType", content, reply_to_id,
            attachments, reactions, is_edited, edited_at, is_deleted, deleted_at, created_at
        "#
    )
    .bind(&req.emoji)
    .bind(message_id)
    .bind(session_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    Ok(Json(message))
}

// ============================================================================
// Helper Functions
// ============================================================================

fn parse_uuid(s: &str) -> Result<Uuid, StatusCode> {
    Uuid::parse_str(s).map_err(|_| StatusCode::BAD_REQUEST)
}

// ============================================================================
// SQLx Type Mappings
// ============================================================================

impl<'r> sqlx::FromRow<'r, sqlx::postgres::PgRow> for WebSocketSession {
    fn from_row(row: &'r sqlx::postgres::PgRow) -> sqlx::Result<Self> {
        Ok(Self {
            id: row.try_get("id")?,
            tenant_id: row.try_get("tenant_id")?,
            user_id: row.try_get("user_id")?,
            user_type: row.try_get("user_type")?,
            connection_id: row.try_get("connection_id")?,
            ip_address: row.try_get("ip_address")?,
            user_agent: row.try_get("user_agent")?,
            connected_at: row.try_get("connected_at")?,
            last_activity_at: row.try_get("last_activity_at")?,
            channels: row.try_get("channels")?,
        })
    }
}

impl<'r> sqlx::FromRow<'r, sqlx::postgres::PgRow> for RealtimeEvent {
    fn from_row(row: &'r sqlx::postgres::PgRow) -> sqlx::Result<Self> {
        Ok(Self {
            id: row.try_get("id")?,
            tenant_id: row.try_get("tenant_id")?,
            event_type: row.try_get("event_type")?,
            channel: row.try_get("channel")?,
            payload: row.try_get("payload")?,
            source_user_id: row.try_get("source_user_id")?,
            created_at: row.try_get("created_at")?,
            delivered_at: row.try_get("delivered_at")?,
            delivery_status: row.try_get("delivery_status")?,
        })
    }
}

impl<'r> sqlx::FromRow<'r, sqlx::postgres::PgRow> for WorkflowDefinition {
    fn from_row(row: &'r sqlx::postgres::PgRow) -> sqlx::Result<Self> {
        Ok(Self {
            id: row.try_get("id")?,
            tenant_id: row.try_get("tenant_id")?,
            name: row.try_get("name")?,
            description: row.try_get("description")?,
            version: row.try_get("version")?,
            status: row.try_get("status")?,
            trigger_type: row.try_get("trigger_type")?,
            trigger_config: row.try_get("trigger_config")?,
            steps: row.try_get("steps")?,
            variables: row.try_get("variables")?,
            timeout_seconds: row.try_get("timeout_seconds")?,
            retry_policy: row.try_get("retry_policy")?,
            created_by: row.try_get("created_by")?,
            created_at: row.try_get("created_at")?,
            updated_at: row.try_get("updated_at")?,
            published_at: row.try_get("published_at")?,
        })
    }
}

impl<'r> sqlx::FromRow<'r, sqlx::postgres::PgRow> for WorkflowInstance {
    fn from_row(row: &'r sqlx::postgres::PgRow) -> sqlx::Result<Self> {
        Ok(Self {
            id: row.try_get("id")?,
            tenant_id: row.try_get("tenant_id")?,
            workflow_definition_id: row.try_get("workflow_definition_id")?,
            workflow_version: row.try_get("workflow_version")?,
            status: row.try_get("status")?,
            triggered_by: row.try_get("triggered_by")?,
            input_data: row.try_get("input_data")?,
            output_data: row.try_get("output_data")?,
            current_step_id: row.try_get("current_step_id")?,
            started_at: row.try_get("started_at")?,
            completed_at: row.try_get("completed_at")?,
            cancelled_at: row.try_get("cancelled_at")?,
            error_message: row.try_get("error_message")?,
        })
    }
}

impl<'r> sqlx::FromRow<'r, sqlx::postgres::PgRow> for ApprovalRequest {
    fn from_row(row: &'r sqlx::postgres::PgRow) -> sqlx::Result<Self> {
        Ok(Self {
            id: row.try_get("id")?,
            tenant_id: row.try_get("tenant_id")?,
            workflow_instance_id: row.try_get("workflow_instance_id")?,
            request_type: row.try_get("request_type")?,
            title: row.try_get("title")?,
            description: row.try_get("description")?,
            requester_id: row.try_get("requester_id")?,
            approver_id: row.try_get("approver_id")?,
            status: row.try_get("status")?,
            request_data: row.try_get("request_data")?,
            response_data: row.try_get("response_data")?,
            due_date: row.try_get("due_date")?,
            submitted_at: row.try_get("submitted_at")?,
            responded_at: row.try_get("responded_at")?,
            escalation_level: row.try_get("escalation_level")?,
        })
    }
}

impl<'r> sqlx::FromRow<'r, sqlx::postgres::PgRow> for NotificationSubscription {
    fn from_row(row: &'r sqlx::postgres::PgRow) -> sqlx::Result<Self> {
        Ok(Self {
            id: row.try_get("id")?,
            tenant_id: row.try_get("tenant_id")?,
            user_id: row.try_get("user_id")?,
            channel_type: row.try_get("channel_type")?,
            channel_value: row.try_get("channel_value")?,
            event_types: row.try_get("event_types")?,
            is_active: row.try_get("is_active")?,
            created_at: row.try_get("created_at")?,
            updated_at: row.try_get("updated_at")?,
        })
    }
}

impl<'r> sqlx::FromRow<'r, sqlx::postgres::PgRow> for LiveClassSession {
    fn from_row(row: &'r sqlx::postgres::PgRow) -> sqlx::Result<Self> {
        Ok(Self {
            id: row.try_get("id")?,
            tenant_id: row.try_get("tenant_id")?,
            class_id: row.try_get("class_id")?,
            subject_id: row.try_get("subject_id")?,
            teacher_id: row.try_get("teacher_id")?,
            title: row.try_get("title")?,
            description: row.try_get("description")?,
            status: row.try_get("status")?,
            started_at: row.try_get("started_at")?,
            ended_at: row.try_get("ended_at")?,
            scheduled_duration_minutes: row.try_get("scheduled_duration_minutes")?,
            recording_url: row.try_get("recording_url")?,
            meeting_url: row.try_get("meeting_url")?,
            max_participants: row.try_get("max_participants")?,
            settings: row.try_get("settings")?,
            created_at: row.try_get("created_at")?,
        })
    }
}

impl<'r> sqlx::FromRow<'r, sqlx::postgres::PgRow> for LiveClassParticipant {
    fn from_row(row: &'r sqlx::postgres::PgRow) -> sqlx::Result<Self> {
        Ok(Self {
            id: row.try_get("id")?,
            session_id: row.try_get("session_id")?,
            user_id: row.try_get("user_id")?,
            user_type: row.try_get("user_type")?,
            display_name: row.try_get("display_name")?,
            joined_at: row.try_get("joined_at")?,
            left_at: row.try_get("left_at")?,
            is_muted: row.try_get("is_muted")?,
            is_video_on: row.try_get("is_video_on")?,
            is_screen_sharing: row.try_get("is_screen_sharing")?,
            is_hand_raised: row.try_get("is_hand_raised")?,
            connection_quality: row.try_get("connection_quality")?,
        })
    }
}

impl<'r> sqlx::FromRow<'r, sqlx::postgres::PgRow> for ChatMessage {
    fn from_row(row: &'r sqlx::postgres::PgRow) -> sqlx::Result<Self> {
        Ok(Self {
            id: row.try_get("id")?,
            tenant_id: row.try_get("tenant_id")?,
            session_id: row.try_get("session_id")?,
            sender_id: row.try_get("sender_id")?,
            sender_type: row.try_get("sender_type")?,
            sender_name: row.try_get("sender_name")?,
            message_type: row.try_get("message_type")?,
            content: row.try_get("content")?,
            reply_to_id: row.try_get("reply_to_id")?,
            attachments: row.try_get("attachments")?,
            reactions: row.try_get("reactions")?,
            is_edited: row.try_get("is_edited")?,
            edited_at: row.try_get("edited_at")?,
            is_deleted: row.try_get("is_deleted")?,
            deleted_at: row.try_get("deleted_at")?,
            created_at: row.try_get("created_at")?,
        })
    }
}

impl<'r> sqlx::FromRow<'r, sqlx::postgres::PgRow> for ChannelStats {
    fn from_row(row: &'r sqlx::postgres::PgRow) -> sqlx::Result<Self> {
        Ok(Self {
            channel: row.try_get("channel")?,
            subscriber_count: row.try_get("subscriber_count")?,
        })
    }
}

impl<'r> sqlx::FromRow<'r, sqlx::postgres::PgRow> for EventDeliveryStats {
    fn from_row(row: &'r sqlx::postgres::PgRow) -> sqlx::Result<Self> {
        Ok(Self {
            total_events: row.try_get("total_events")?,
            delivered_count: row.try_get("delivered_count")?,
            failed_count: row.try_get("failed_count")?,
            pending_count: row.try_get("pending_count")?,
            retry_pending_count: row.try_get("retry_pending_count")?,
            avg_delivery_time_ms: row.try_get("avg_delivery_time_ms")?,
        })
    }
}

impl<'r> sqlx::FromRow<'r, sqlx::postgres::PgRow> for WorkflowVersionHistory {
    fn from_row(row: &'r sqlx::postgres::PgRow) -> sqlx::Result<Self> {
        Ok(Self {
            version: row.try_get("version")?,
            status: row.try_get("status")?,
            steps: row.try_get("steps")?,
            created_by: row.try_get("created_by")?,
            created_at: row.try_get("created_at")?,
            published_at: row.try_get("published_at")?,
        })
    }
}

impl<'r> sqlx::FromRow<'r, sqlx::postgres::PgRow> for WorkflowLogEntry {
    fn from_row(row: &'r sqlx::postgres::PgRow) -> sqlx::Result<Self> {
        Ok(Self {
            timestamp: row.try_get("timestamp")?,
            level: row.try_get("level")?,
            message: row.try_get("message")?,
            step_id: row.try_get("step_id")?,
        })
    }
}

impl<'r> sqlx::FromRow<'r, sqlx::postgres::PgRow> for PendingApprovalsSummary {
    fn from_row(row: &'r sqlx::postgres::PgRow) -> sqlx::Result<Self> {
        Ok(Self {
            total_pending: row.try_get("total_pending")?,
            urgent_count: row.try_get("urgent_count")?,
            overdue_count: row.try_get("overdue_count")?,
            by_type: row.try_get::<serde_json::Value, _>("by_type").unwrap_or(serde_json::json!([])),
        })
    }
}

impl<'r> sqlx::FromRow<'r, sqlx::postgres::PgRow> for SubscriptionPreferences {
    fn from_row(row: &'r sqlx::postgres::PgRow) -> sqlx::Result<Self> {
        Ok(Self {
            digest_enabled: row.try_get("digest_enabled")?,
            digest_frequency: row.try_get("digest_frequency")?,
            quiet_hours_start: row.try_get("quiet_hours_start")?,
            quiet_hours_end: row.try_get("quiet_hours_end")?,
            timezone: row.try_get("timezone")?,
        })
    }
}

impl<'r> sqlx::FromRow<'r, sqlx::postgres::PgRow> for LiveClassStats {
    fn from_row(row: &'r sqlx::postgres::PgRow) -> sqlx::Result<Self> {
        Ok(Self {
            session_id: row.try_get("session_id")?,
            total_participants: row.try_get("total_participants")?,
            active_participants: row.try_get("active_participants")?,
            teachers_present: row.try_get("teachers_present")?,
            students_present: row.try_get("students_present")?,
            hand_raised_count: row.try_get("hand_raised_count")?,
            screen_sharing_count: row.try_get("screen_sharing_count")?,
            avg_connection_quality: row.try_get("avg_connection_quality")?,
        })
    }
}
