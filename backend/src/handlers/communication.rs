//! Communication Hub Handlers
//!
//! API handlers for managing communication templates, campaigns, logs,
//! SMS/Email providers, push subscriptions, and sending messages.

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

use sqlx::Row;

use crate::AppState;
use crate::middleware::auth::AuthUser;

// ============================================================================
// Request/Response Types
// ============================================================================

// Communication Templates
#[derive(Debug, Deserialize, Validate)]
pub struct CreateTemplateRequest {
    #[validate(length(min = 1, max = 100))]
    pub name: String,
    #[validate(length(min = 1))]
    pub subject: String,
    #[validate(length(min = 1))]
    pub content: String,
    pub channel: CommunicationChannel,
    pub category: Option<String>,
    pub variables: Option<Vec<String>>,
}

#[derive(Debug, Deserialize, Validate)]
pub struct UpdateTemplateRequest {
    #[validate(length(min = 1, max = 100))]
    pub name: Option<String>,
    pub subject: Option<String>,
    pub content: Option<String>,
    pub channel: Option<CommunicationChannel>,
    pub category: Option<String>,
    pub variables: Option<Vec<String>>,
    pub is_active: Option<bool>,
}

#[derive(Debug, Serialize)]
pub struct CommunicationTemplate {
    pub id: Uuid,
    pub tenant_id: Uuid,
    pub name: String,
    pub subject: String,
    pub content: String,
    pub channel: CommunicationChannel,
    pub category: Option<String>,
    pub variables: Option<serde_json::Value>,
    pub is_active: bool,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

#[derive(Debug, Deserialize, Serialize, sqlx::Type)]
#[sqlx(type_name = "communication_channel", rename_all = "snake_case")]
pub enum CommunicationChannel {
    Sms,
    Email,
    Push,
    Whatsapp,
}

#[derive(Debug, Deserialize)]
pub struct TemplateQuery {
    pub channel: Option<String>,
    pub category: Option<String>,
    pub is_active: Option<bool>,
    pub page: Option<i32>,
    pub limit: Option<i32>,
}

// Communication Campaigns
#[derive(Debug, Deserialize, Validate)]
pub struct CreateCampaignRequest {
    #[validate(length(min = 1, max = 200))]
    pub name: String,
    pub description: Option<String>,
    pub channel: CommunicationChannel,
    pub template_id: Option<Uuid>,
    pub subject: Option<String>,
    pub content: Option<String>,
    pub recipient_filter: RecipientFilter,
    pub scheduled_at: Option<DateTime<Utc>>,
}

#[derive(Debug, Deserialize, Validate)]
pub struct UpdateCampaignRequest {
    #[validate(length(min = 1, max = 200))]
    pub name: Option<String>,
    pub description: Option<String>,
    pub template_id: Option<Uuid>,
    pub subject: Option<String>,
    pub content: Option<String>,
    pub scheduled_at: Option<DateTime<Utc>>,
}

#[derive(Debug, Deserialize, Serialize)]
pub struct RecipientFilter {
    pub user_types: Option<Vec<String>>,
    pub class_ids: Option<Vec<Uuid>>,
    pub section_ids: Option<Vec<Uuid>>,
    pub student_ids: Option<Vec<Uuid>>,
    pub parent_ids: Option<Vec<Uuid>>,
    pub staff_ids: Option<Vec<Uuid>>,
    pub custom_query: Option<String>,
}

#[derive(Debug, Serialize)]
pub struct CommunicationCampaign {
    pub id: Uuid,
    pub tenant_id: Uuid,
    pub name: String,
    pub description: Option<String>,
    pub channel: CommunicationChannel,
    pub template_id: Option<Uuid>,
    pub subject: Option<String>,
    pub content: Option<String>,
    pub recipient_filter: serde_json::Value,
    pub status: CampaignStatus,
    pub scheduled_at: Option<DateTime<Utc>>,
    pub sent_at: Option<DateTime<Utc>>,
    pub created_by: Uuid,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

#[derive(Debug, Deserialize, Serialize, sqlx::Type)]
#[sqlx(type_name = "campaign_status", rename_all = "snake_case")]
pub enum CampaignStatus {
    Draft,
    Scheduled,
    Sending,
    Sent,
    Paused,
    Cancelled,
}

#[derive(Debug, Deserialize)]
pub struct CampaignQuery {
    pub status: Option<String>,
    pub channel: Option<String>,
    pub page: Option<i32>,
    pub limit: Option<i32>,
}

#[derive(Debug, Serialize)]
pub struct CampaignStats {
    pub campaign_id: Uuid,
    pub total_recipients: i64,
    pub sent_count: i64,
    pub delivered_count: i64,
    pub failed_count: i64,
    pub pending_count: i64,
    pub opened_count: Option<i64>,
    pub clicked_count: Option<i64>,
}

// Communication Logs
#[derive(Debug, Serialize)]
pub struct CommunicationLog {
    pub id: Uuid,
    pub tenant_id: Uuid,
    pub campaign_id: Option<Uuid>,
    pub channel: CommunicationChannel,
    pub recipient_type: String,
    pub recipient_id: Uuid,
    pub recipient_contact: String,
    pub subject: Option<String>,
    pub content: String,
    pub status: MessageStatus,
    pub provider_id: Option<Uuid>,
    pub provider_response: Option<String>,
    pub error_message: Option<String>,
    pub sent_at: Option<DateTime<Utc>>,
    pub delivered_at: Option<DateTime<Utc>>,
    pub opened_at: Option<DateTime<Utc>>,
    pub created_at: DateTime<Utc>,
}

#[derive(Debug, Deserialize, Serialize, sqlx::Type)]
#[sqlx(type_name = "message_status", rename_all = "snake_case")]
pub enum MessageStatus {
    Pending,
    Sent,
    Delivered,
    Failed,
    Opened,
    Clicked,
    Bounced,
    Unsubscribed,
}

#[derive(Debug, Deserialize)]
pub struct LogQuery {
    pub campaign_id: Option<Uuid>,
    pub channel: Option<String>,
    pub status: Option<String>,
    pub recipient_id: Option<Uuid>,
    pub start_date: Option<DateTime<Utc>>,
    pub end_date: Option<DateTime<Utc>>,
    pub page: Option<i32>,
    pub limit: Option<i32>,
}

// SMS Providers
#[derive(Debug, Deserialize, Validate)]
pub struct CreateSmsProviderRequest {
    #[validate(length(min = 1, max = 100))]
    pub name: String,
    pub provider_type: SmsProviderType,
    pub api_key: String,
    pub api_secret: Option<String>,
    pub sender_id: Option<String>,
    pub api_endpoint: Option<String>,
    pub is_default: bool,
}

#[derive(Debug, Deserialize, Validate)]
pub struct UpdateSmsProviderRequest {
    #[validate(length(min = 1, max = 100))]
    pub name: Option<String>,
    pub api_key: Option<String>,
    pub api_secret: Option<String>,
    pub sender_id: Option<String>,
    pub api_endpoint: Option<String>,
    pub is_active: Option<bool>,
}

#[derive(Debug, Deserialize, Serialize, sqlx::Type)]
#[sqlx(type_name = "sms_provider_type", rename_all = "snake_case")]
pub enum SmsProviderType {
    Twilio,
    Vonage,
    MessageBird,
    Plivo,
    AwsSns,
    Custom,
}

#[derive(Debug, Serialize)]
pub struct SmsProvider {
    pub id: Uuid,
    pub tenant_id: Uuid,
    pub name: String,
    pub provider_type: SmsProviderType,
    pub api_key: String,
    pub sender_id: Option<String>,
    pub api_endpoint: Option<String>,
    pub is_default: bool,
    pub is_active: bool,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

#[derive(Debug, Deserialize)]
pub struct TestSmsProviderRequest {
    pub provider_id: Uuid,
    pub phone_number: String,
    pub message: String,
}

// Email Providers
#[derive(Debug, Deserialize, Validate)]
pub struct CreateEmailProviderRequest {
    #[validate(length(min = 1, max = 100))]
    pub name: String,
    pub provider_type: EmailProviderType,
    pub smtp_host: Option<String>,
    pub smtp_port: Option<i32>,
    pub smtp_username: Option<String>,
    pub smtp_password: Option<String>,
    pub api_key: Option<String>,
    pub from_name: String,
    pub from_email: String,
    pub use_tls: bool,
    pub is_default: bool,
}

#[derive(Debug, Deserialize, Validate)]
pub struct UpdateEmailProviderRequest {
    #[validate(length(min = 1, max = 100))]
    pub name: Option<String>,
    pub smtp_host: Option<String>,
    pub smtp_port: Option<i32>,
    pub smtp_username: Option<String>,
    pub smtp_password: Option<String>,
    pub api_key: Option<String>,
    pub from_name: Option<String>,
    pub from_email: Option<String>,
    pub use_tls: Option<bool>,
    pub is_active: Option<bool>,
}

#[derive(Debug, Deserialize, Serialize, sqlx::Type)]
#[sqlx(type_name = "email_provider_type", rename_all = "snake_case")]
pub enum EmailProviderType {
    Smtp,
    Sendgrid,
    Mailgun,
    AwsSes,
    Postmark,
    Custom,
}

#[derive(Debug, Serialize)]
pub struct EmailProvider {
    pub id: Uuid,
    pub tenant_id: Uuid,
    pub name: String,
    pub provider_type: EmailProviderType,
    pub smtp_host: Option<String>,
    pub smtp_port: Option<i32>,
    pub smtp_username: Option<String>,
    pub from_name: String,
    pub from_email: String,
    pub use_tls: bool,
    pub is_default: bool,
    pub is_active: bool,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

#[derive(Debug, Deserialize)]
pub struct TestEmailProviderRequest {
    pub provider_id: Uuid,
    pub email: String,
    pub subject: String,
    pub content: String,
}

// Push Subscriptions
#[derive(Debug, Deserialize, Validate)]
pub struct CreatePushSubscriptionRequest {
    pub user_id: Uuid,
    pub device_token: String,
    #[validate(length(min = 1))]
    pub device_name: Option<String>,
    pub device_type: Option<String>,
    pub platform: Option<String>,
}

#[derive(Debug, Serialize)]
pub struct PushSubscription {
    pub id: Uuid,
    pub tenant_id: Uuid,
    pub user_id: Uuid,
    pub device_token: String,
    pub device_name: Option<String>,
    pub device_type: Option<String>,
    pub platform: Option<String>,
    pub is_active: bool,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

#[derive(Debug, Deserialize)]
pub struct PushSubscriptionQuery {
    pub user_id: Option<Uuid>,
    pub is_active: Option<bool>,
    pub page: Option<i32>,
    pub limit: Option<i32>,
}

// Send Single Message
#[derive(Debug, Deserialize, Validate)]
pub struct SendSmsRequest {
    pub recipient_id: Uuid,
    pub recipient_type: String,
    pub phone_number: String,
    pub message: String,
    pub template_id: Option<Uuid>,
    pub template_variables: Option<serde_json::Value>,
}

#[derive(Debug, Deserialize, Validate)]
pub struct SendEmailRequest {
    pub recipient_id: Uuid,
    pub recipient_type: String,
    pub email: String,
    pub subject: String,
    pub content: String,
    pub is_html: bool,
    pub template_id: Option<Uuid>,
    pub template_variables: Option<serde_json::Value>,
    pub attachments: Option<Vec<EmailAttachment>>,
}

#[derive(Debug, Deserialize, Serialize)]
pub struct EmailAttachment {
    pub filename: String,
    pub content_type: String,
    pub content: String, // Base64 encoded
}

#[derive(Debug, Deserialize, Validate)]
pub struct SendPushRequest {
    pub recipient_id: Uuid,
    pub recipient_type: String,
    pub title: String,
    pub body: String,
    pub data: Option<serde_json::Value>,
    pub image_url: Option<String>,
}

#[derive(Debug, Serialize)]
pub struct SendMessageResponse {
    pub log_id: Uuid,
    pub status: MessageStatus,
    pub message: String,
}

// ============================================================================
// Communication Templates Handlers
// ============================================================================

/// GET /api/v1/communication/templates - List communication templates
pub async fn list_templates(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Query(query): Query<TemplateQuery>,
) -> Result<Json<Vec<CommunicationTemplate>>, StatusCode> {
    let tenant_id = parse_uuid(&auth.tenant_id)?;
    let limit = query.limit.unwrap_or(50).clamp(1, 100) as i64;
    let offset = ((query.page.unwrap_or(1).max(1) - 1) as i64) * limit;

    let templates = sqlx::query_as::<_, CommunicationTemplate>(
        r#"
        SELECT 
            id, tenant_id, name, subject, content,
            channel as "channel!: CommunicationChannel",
            category, variables,
            is_active, created_at, updated_at
        FROM communication_templates
        WHERE tenant_id = $1
        AND ($2::text IS NULL OR channel::text = $2)
        AND ($3::text IS NULL OR category = $3)
        AND ($4::bool IS NULL OR is_active = $4)
        ORDER BY created_at DESC
        LIMIT $5 OFFSET $6
        "#
    )
    .bind(tenant_id)
    .bind(query.channel)
    .bind(query.category)
    .bind(query.is_active)
    .bind(limit)
    .bind(offset)
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(templates))
}

/// POST /api/v1/communication/templates - Create a new template
pub async fn create_template(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(req): Json<CreateTemplateRequest>,
) -> Result<Json<CommunicationTemplate>, StatusCode> {
    req.validate().map_err(|_| StatusCode::BAD_REQUEST)?;
    
    let tenant_id = parse_uuid(&auth.tenant_id)?;
    let variables_json = req.variables.map(|v| serde_json::json!(v));

    let template = sqlx::query_as::<_, CommunicationTemplate>(
        r#"
        INSERT INTO communication_templates (tenant_id, name, subject, content, channel, category, variables)
        VALUES ($1, $2, $3, $4, $5, $6, $7)
        RETURNING 
            id, tenant_id, name, subject, content,
            channel as "channel!: CommunicationChannel",
            category, variables,
            is_active, created_at, updated_at
        "#
    )
    .bind(tenant_id)
    .bind(&req.name)
    .bind(&req.subject)
    .bind(&req.content)
    .bind(req.channel)
    .bind(req.category)
    .bind(variables_json)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(template))
}

/// PUT /api/v1/communication/templates/:id - Update a template
pub async fn update_template(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
    Json(req): Json<UpdateTemplateRequest>,
) -> Result<Json<CommunicationTemplate>, StatusCode> {
    req.validate().map_err(|_| StatusCode::BAD_REQUEST)?;
    
    let tenant_id = parse_uuid(&auth.tenant_id)?;
    let variables_json = req.variables.map(|v| serde_json::json!(v));

    let template = sqlx::query_as::<_, CommunicationTemplate>(
        r#"
        UPDATE communication_templates SET
            name = COALESCE($1, name),
            subject = COALESCE($2, subject),
            content = COALESCE($3, content),
            channel = COALESCE($4, channel),
            category = COALESCE($5, category),
            variables = COALESCE($6, variables),
            is_active = COALESCE($7, is_active),
            updated_at = NOW()
        WHERE id = $8 AND tenant_id = $9
        RETURNING 
            id, tenant_id, name, subject, content,
            channel as "channel!: CommunicationChannel",
            category, variables,
            is_active, created_at, updated_at
        "#
    )
    .bind(req.name)
    .bind(req.subject)
    .bind(req.content)
    .bind(req.channel)
    .bind(req.category)
    .bind(variables_json)
    .bind(req.is_active)
    .bind(id)
    .bind(tenant_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    Ok(Json(template))
}

/// DELETE /api/v1/communication/templates/:id - Delete a template
pub async fn delete_template(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
) -> Result<StatusCode, StatusCode> {
    let tenant_id = parse_uuid(&auth.tenant_id)?;

    sqlx::query(
        "DELETE FROM communication_templates WHERE id = $1 AND tenant_id = $2"
    )
    .bind(id)
    .bind(tenant_id)
    .execute(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(StatusCode::NO_CONTENT)
}

// ============================================================================
// Communication Campaigns Handlers
// ============================================================================

/// POST /api/v1/communication/campaigns - Create a new campaign
pub async fn create_campaign(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(req): Json<CreateCampaignRequest>,
) -> Result<Json<CommunicationCampaign>, StatusCode> {
    req.validate().map_err(|_| StatusCode::BAD_REQUEST)?;
    
    let tenant_id = parse_uuid(&auth.tenant_id)?;
    let created_by = parse_uuid(&auth.user_id)?;
    let filter_json = serde_json::to_value(&req.recipient_filter)
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let campaign = sqlx::query_as::<_, CommunicationCampaign>(
        r#"
        INSERT INTO communication_campaigns 
            (tenant_id, name, description, channel, template_id, subject, content, 
             recipient_filter, status, scheduled_at, created_by)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
        RETURNING 
            id, tenant_id, name, description,
            channel as "channel!: CommunicationChannel",
            template_id, subject, content, recipient_filter,
            status as "status!: CampaignStatus",
            scheduled_at, sent_at, created_by, created_at, updated_at
        "#
    )
    .bind(tenant_id)
    .bind(&req.name)
    .bind(req.description)
    .bind(req.channel)
    .bind(req.template_id)
    .bind(req.subject)
    .bind(req.content)
    .bind(filter_json)
    .bind(CampaignStatus::Draft)
    .bind(req.scheduled_at)
    .bind(created_by)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(campaign))
}

/// POST /api/v1/communication/campaigns/:id/schedule - Schedule a campaign
pub async fn schedule_campaign(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
    Json(scheduled_at): Json<DateTime<Utc>>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let tenant_id = parse_uuid(&auth.tenant_id)?;

    let result = sqlx::query(
        r#"
        UPDATE communication_campaigns 
        SET status = 'scheduled', scheduled_at = $1, updated_at = NOW()
        WHERE id = $2 AND tenant_id = $3 AND status IN ('draft', 'paused')
        "#
    )
    .bind(scheduled_at)
    .bind(id)
    .bind(tenant_id)
    .execute(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    if result.rows_affected() == 0 {
        return Err(StatusCode::NOT_FOUND);
    }

    Ok(Json(serde_json::json!({
        "message": "Campaign scheduled successfully",
        "scheduled_at": scheduled_at
    })))
}

/// POST /api/v1/communication/campaigns/:id/send-now - Send campaign immediately
pub async fn send_campaign_now(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let tenant_id = parse_uuid(&auth.tenant_id)?;

    let result = sqlx::query(
        r#"
        UPDATE communication_campaigns 
        SET status = 'sending', sent_at = NOW(), updated_at = NOW()
        WHERE id = $1 AND tenant_id = $2 AND status IN ('draft', 'scheduled', 'paused')
        "#
    )
    .bind(id)
    .bind(tenant_id)
    .execute(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    if result.rows_affected() == 0 {
        return Err(StatusCode::NOT_FOUND);
    }

    // In a real implementation, this would queue the campaign for processing
    // For now, we return success
    Ok(Json(serde_json::json!({
        "message": "Campaign is being sent",
        "campaign_id": id,
        "status": "sending"
    })))
}

/// GET /api/v1/communication/campaigns - List campaigns
pub async fn list_campaigns(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Query(query): Query<CampaignQuery>,
) -> Result<Json<Vec<CommunicationCampaign>>, StatusCode> {
    let tenant_id = parse_uuid(&auth.tenant_id)?;
    let limit = query.limit.unwrap_or(50).clamp(1, 100) as i64;
    let offset = ((query.page.unwrap_or(1).max(1) - 1) as i64) * limit;

    let campaigns = sqlx::query_as::<_, CommunicationCampaign>(
        r#"
        SELECT 
            id, tenant_id, name, description,
            channel as "channel!: CommunicationChannel",
            template_id, subject, content, recipient_filter,
            status as "status!: CampaignStatus",
            scheduled_at, sent_at, created_by, created_at, updated_at
        FROM communication_campaigns
        WHERE tenant_id = $1
        AND ($2::text IS NULL OR status::text = $2)
        AND ($3::text IS NULL OR channel::text = $3)
        ORDER BY created_at DESC
        LIMIT $4 OFFSET $5
        "#
    )
    .bind(tenant_id)
    .bind(query.status)
    .bind(query.channel)
    .bind(limit)
    .bind(offset)
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(campaigns))
}

/// GET /api/v1/communication/campaigns/:id/stats - Get campaign statistics
pub async fn get_campaign_stats(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
) -> Result<Json<CampaignStats>, StatusCode> {
    let tenant_id = parse_uuid(&auth.tenant_id)?;

    // Verify campaign exists
    let exists = sqlx::query_scalar::<_, bool>(
        "SELECT EXISTS(SELECT 1 FROM communication_campaigns WHERE id = $1 AND tenant_id = $2)"
    )
    .bind(id)
    .bind(tenant_id)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    if !exists {
        return Err(StatusCode::NOT_FOUND);
    }

    let stats = sqlx::query_as::<_, CampaignStats>(
        r#"
        SELECT 
            $1::uuid as campaign_id,
            COUNT(*) as total_recipients,
            COUNT(*) FILTER (WHERE status = 'sent') as sent_count,
            COUNT(*) FILTER (WHERE status = 'delivered') as delivered_count,
            COUNT(*) FILTER (WHERE status = 'failed') as failed_count,
            COUNT(*) FILTER (WHERE status = 'pending') as pending_count,
            COUNT(*) FILTER (WHERE opened_at IS NOT NULL) as opened_count,
            COUNT(*) FILTER (WHERE clicked_at IS NOT NULL) as clicked_count
        FROM communication_logs
        WHERE campaign_id = $1
        "#
    )
    .bind(id)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(stats))
}

// ============================================================================
// Communication Logs Handlers
// ============================================================================

/// GET /api/v1/communication/logs - List communication logs
pub async fn list_logs(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Query(query): Query<LogQuery>,
) -> Result<Json<Vec<CommunicationLog>>, StatusCode> {
    let tenant_id = parse_uuid(&auth.tenant_id)?;
    let limit = query.limit.unwrap_or(50).clamp(1, 100) as i64;
    let offset = ((query.page.unwrap_or(1).max(1) - 1) as i64) * limit;

    let logs = sqlx::query_as::<_, CommunicationLog>(
        r#"
        SELECT 
            id, tenant_id, campaign_id,
            channel as "channel!: CommunicationChannel",
            recipient_type, recipient_id, recipient_contact,
            subject, content,
            status as "status!: MessageStatus",
            provider_id, provider_response, error_message,
            sent_at, delivered_at, opened_at, created_at
        FROM communication_logs
        WHERE tenant_id = $1
        AND ($2::uuid IS NULL OR campaign_id = $2)
        AND ($3::text IS NULL OR channel::text = $3)
        AND ($4::text IS NULL OR status::text = $4)
        AND ($5::uuid IS NULL OR recipient_id = $5)
        AND ($6::timestamptz IS NULL OR created_at >= $6)
        AND ($7::timestamptz IS NULL OR created_at <= $7)
        ORDER BY created_at DESC
        LIMIT $8 OFFSET $9
        "#
    )
    .bind(tenant_id)
    .bind(query.campaign_id)
    .bind(query.channel)
    .bind(query.status)
    .bind(query.recipient_id)
    .bind(query.start_date)
    .bind(query.end_date)
    .bind(limit)
    .bind(offset)
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(logs))
}

/// GET /api/v1/communication/logs/:id - Get log details
pub async fn get_log_details(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
) -> Result<Json<CommunicationLog>, StatusCode> {
    let tenant_id = parse_uuid(&auth.tenant_id)?;

    let log = sqlx::query_as::<_, CommunicationLog>(
        r#"
        SELECT 
            id, tenant_id, campaign_id,
            channel as "channel!: CommunicationChannel",
            recipient_type, recipient_id, recipient_contact,
            subject, content,
            status as "status!: MessageStatus",
            provider_id, provider_response, error_message,
            sent_at, delivered_at, opened_at, created_at
        FROM communication_logs
        WHERE id = $1 AND tenant_id = $2
        "#
    )
    .bind(id)
    .bind(tenant_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    Ok(Json(log))
}

/// POST /api/v1/communication/logs/:id/retry - Retry a failed message
pub async fn retry_failed_message(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let tenant_id = parse_uuid(&auth.tenant_id)?;

    // Get the failed log
    let log = sqlx::query_as::<_, CommunicationLog>(
        r#"
        SELECT 
            id, tenant_id, campaign_id,
            channel as "channel!: CommunicationChannel",
            recipient_type, recipient_id, recipient_contact,
            subject, content,
            status as "status!: MessageStatus",
            provider_id, provider_response, error_message,
            sent_at, delivered_at, opened_at, created_at
        FROM communication_logs
        WHERE id = $1 AND tenant_id = $2 AND status = 'failed'
        "#
    )
    .bind(id)
    .bind(tenant_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    // Update status to pending for retry
    sqlx::query(
        "UPDATE communication_logs SET status = 'pending', error_message = NULL, updated_at = NOW() WHERE id = $1"
    )
    .bind(id)
    .execute(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    // In a real implementation, this would queue the message for retry
    Ok(Json(serde_json::json!({
        "message": "Message queued for retry",
        "log_id": id,
        "channel": log.channel
    })))
}

// ============================================================================
// SMS Providers Handlers
// ============================================================================

/// GET /api/v1/communication/sms-providers - List SMS providers
pub async fn list_sms_providers(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
) -> Result<Json<Vec<SmsProvider>>, StatusCode> {
    let tenant_id = parse_uuid(&auth.tenant_id)?;

    let providers = sqlx::query_as::<_, SmsProvider>(
        r#"
        SELECT 
            id, tenant_id, name,
            provider_type as "provider_type!: SmsProviderType",
            api_key, sender_id, api_endpoint,
            is_default, is_active, created_at, updated_at
        FROM sms_providers
        WHERE tenant_id = $1
        ORDER BY is_default DESC, name ASC
        "#
    )
    .bind(tenant_id)
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(providers))
}

/// POST /api/v1/communication/sms-providers - Add SMS provider
pub async fn add_sms_provider(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(req): Json<CreateSmsProviderRequest>,
) -> Result<Json<SmsProvider>, StatusCode> {
    req.validate().map_err(|_| StatusCode::BAD_REQUEST)?;
    
    let tenant_id = parse_uuid(&auth.tenant_id)?;

    // If setting as default, unset other defaults
    if req.is_default {
        sqlx::query("UPDATE sms_providers SET is_default = false WHERE tenant_id = $1")
            .bind(tenant_id)
            .execute(&state.db)
            .await
            .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    }

    let provider = sqlx::query_as::<_, SmsProvider>(
        r#"
        INSERT INTO sms_providers (tenant_id, name, provider_type, api_key, api_secret, sender_id, api_endpoint, is_default)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
        RETURNING 
            id, tenant_id, name,
            provider_type as "provider_type!: SmsProviderType",
            api_key, sender_id, api_endpoint,
            is_default, is_active, created_at, updated_at
        "#
    )
    .bind(tenant_id)
    .bind(&req.name)
    .bind(req.provider_type)
    .bind(&req.api_key)
    .bind(req.api_secret)
    .bind(req.sender_id)
    .bind(req.api_endpoint)
    .bind(req.is_default)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(provider))
}

/// PUT /api/v1/communication/sms-providers/:id - Update SMS provider
pub async fn update_sms_provider(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
    Json(req): Json<UpdateSmsProviderRequest>,
) -> Result<Json<SmsProvider>, StatusCode> {
    req.validate().map_err(|_| StatusCode::BAD_REQUEST)?;
    
    let tenant_id = parse_uuid(&auth.tenant_id)?;

    let provider = sqlx::query_as::<_, SmsProvider>(
        r#"
        UPDATE sms_providers SET
            name = COALESCE($1, name),
            api_key = COALESCE($2, api_key),
            api_secret = COALESCE($3, api_secret),
            sender_id = COALESCE($4, sender_id),
            api_endpoint = COALESCE($5, api_endpoint),
            is_active = COALESCE($6, is_active),
            updated_at = NOW()
        WHERE id = $7 AND tenant_id = $8
        RETURNING 
            id, tenant_id, name,
            provider_type as "provider_type!: SmsProviderType",
            api_key, sender_id, api_endpoint,
            is_default, is_active, created_at, updated_at
        "#
    )
    .bind(req.name)
    .bind(req.api_key)
    .bind(req.api_secret)
    .bind(req.sender_id)
    .bind(req.api_endpoint)
    .bind(req.is_active)
    .bind(id)
    .bind(tenant_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    Ok(Json(provider))
}

/// POST /api/v1/communication/sms-providers/:id/set-default - Set as default
pub async fn set_default_sms_provider(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let tenant_id = parse_uuid(&auth.tenant_id)?;

    let mut tx = state.db.begin().await.map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    // Unset current default
    sqlx::query("UPDATE sms_providers SET is_default = false WHERE tenant_id = $1")
        .bind(tenant_id)
        .execute(&mut *tx)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    // Set new default
    let result = sqlx::query(
        "UPDATE sms_providers SET is_default = true, updated_at = NOW() WHERE id = $1 AND tenant_id = $2"
    )
    .bind(id)
    .bind(tenant_id)
    .execute(&mut *tx)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    if result.rows_affected() == 0 {
        return Err(StatusCode::NOT_FOUND);
    }

    tx.commit().await.map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(serde_json::json!({
        "message": "Default SMS provider updated",
        "provider_id": id
    })))
}

/// POST /api/v1/communication/sms-providers/test - Test SMS provider
pub async fn test_sms_provider(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(req): Json<TestSmsProviderRequest>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let tenant_id = parse_uuid(&auth.tenant_id)?;

    // Verify provider exists
    let _provider = sqlx::query_as::<_, SmsProvider>(
        r#"
        SELECT 
            id, tenant_id, name,
            provider_type as "provider_type!: SmsProviderType",
            api_key, sender_id, api_endpoint,
            is_default, is_active, created_at, updated_at
        FROM sms_providers
        WHERE id = $1 AND tenant_id = $2 AND is_active = true
        "#
    )
    .bind(req.provider_id)
    .bind(tenant_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    // In a real implementation, this would actually send a test SMS
    // For now, we return a simulated success response
    Ok(Json(serde_json::json!({
        "success": true,
        "message": "Test SMS queued successfully",
        "provider_id": req.provider_id,
        "to": req.phone_number,
        "note": "This is a simulation - integrate with actual SMS provider"
    })))
}

// ============================================================================
// Email Providers Handlers
// ============================================================================

/// GET /api/v1/communication/email-providers - List email providers
pub async fn list_email_providers(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
) -> Result<Json<Vec<EmailProvider>>, StatusCode> {
    let tenant_id = parse_uuid(&auth.tenant_id)?;

    let providers = sqlx::query_as::<_, EmailProvider>(
        r#"
        SELECT 
            id, tenant_id, name,
            provider_type as "provider_type!: EmailProviderType",
            smtp_host, smtp_port, smtp_username,
            from_name, from_email, use_tls,
            is_default, is_active, created_at, updated_at
        FROM email_providers
        WHERE tenant_id = $1
        ORDER BY is_default DESC, name ASC
        "#
    )
    .bind(tenant_id)
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(providers))
}

/// POST /api/v1/communication/email-providers - Add email provider
pub async fn add_email_provider(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(req): Json<CreateEmailProviderRequest>,
) -> Result<Json<EmailProvider>, StatusCode> {
    req.validate().map_err(|_| StatusCode::BAD_REQUEST)?;
    
    let tenant_id = parse_uuid(&auth.tenant_id)?;

    // If setting as default, unset other defaults
    if req.is_default {
        sqlx::query("UPDATE email_providers SET is_default = false WHERE tenant_id = $1")
            .bind(tenant_id)
            .execute(&state.db)
            .await
            .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    }

    let provider = sqlx::query_as::<_, EmailProvider>(
        r#"
        INSERT INTO email_providers 
            (tenant_id, name, provider_type, smtp_host, smtp_port, smtp_username, smtp_password,
             api_key, from_name, from_email, use_tls, is_default)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
        RETURNING 
            id, tenant_id, name,
            provider_type as "provider_type!: EmailProviderType",
            smtp_host, smtp_port, smtp_username,
            from_name, from_email, use_tls,
            is_default, is_active, created_at, updated_at
        "#
    )
    .bind(tenant_id)
    .bind(&req.name)
    .bind(req.provider_type)
    .bind(req.smtp_host)
    .bind(req.smtp_port)
    .bind(req.smtp_username)
    .bind(req.smtp_password)
    .bind(req.api_key)
    .bind(&req.from_name)
    .bind(&req.from_email)
    .bind(req.use_tls)
    .bind(req.is_default)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(provider))
}

/// PUT /api/v1/communication/email-providers/:id - Update email provider
pub async fn update_email_provider(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
    Json(req): Json<UpdateEmailProviderRequest>,
) -> Result<Json<EmailProvider>, StatusCode> {
    req.validate().map_err(|_| StatusCode::BAD_REQUEST)?;
    
    let tenant_id = parse_uuid(&auth.tenant_id)?;

    let provider = sqlx::query_as::<_, EmailProvider>(
        r#"
        UPDATE email_providers SET
            name = COALESCE($1, name),
            smtp_host = COALESCE($2, smtp_host),
            smtp_port = COALESCE($3, smtp_port),
            smtp_username = COALESCE($4, smtp_username),
            smtp_password = COALESCE($5, smtp_password),
            api_key = COALESCE($6, api_key),
            from_name = COALESCE($7, from_name),
            from_email = COALESCE($8, from_email),
            use_tls = COALESCE($9, use_tls),
            is_active = COALESCE($10, is_active),
            updated_at = NOW()
        WHERE id = $11 AND tenant_id = $12
        RETURNING 
            id, tenant_id, name,
            provider_type as "provider_type!: EmailProviderType",
            smtp_host, smtp_port, smtp_username,
            from_name, from_email, use_tls,
            is_default, is_active, created_at, updated_at
        "#
    )
    .bind(req.name)
    .bind(req.smtp_host)
    .bind(req.smtp_port)
    .bind(req.smtp_username)
    .bind(req.smtp_password)
    .bind(req.api_key)
    .bind(req.from_name)
    .bind(req.from_email)
    .bind(req.use_tls)
    .bind(req.is_active)
    .bind(id)
    .bind(tenant_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    Ok(Json(provider))
}

/// POST /api/v1/communication/email-providers/:id/set-default - Set as default
pub async fn set_default_email_provider(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let tenant_id = parse_uuid(&auth.tenant_id)?;

    let mut tx = state.db.begin().await.map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    // Unset current default
    sqlx::query("UPDATE email_providers SET is_default = false WHERE tenant_id = $1")
        .bind(tenant_id)
        .execute(&mut *tx)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    // Set new default
    let result = sqlx::query(
        "UPDATE email_providers SET is_default = true, updated_at = NOW() WHERE id = $1 AND tenant_id = $2"
    )
    .bind(id)
    .bind(tenant_id)
    .execute(&mut *tx)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    if result.rows_affected() == 0 {
        return Err(StatusCode::NOT_FOUND);
    }

    tx.commit().await.map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(serde_json::json!({
        "message": "Default email provider updated",
        "provider_id": id
    })))
}

/// POST /api/v1/communication/email-providers/test - Test email provider
pub async fn test_email_provider(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(req): Json<TestEmailProviderRequest>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let tenant_id = parse_uuid(&auth.tenant_id)?;

    // Verify provider exists
    let _provider = sqlx::query_as::<_, EmailProvider>(
        r#"
        SELECT 
            id, tenant_id, name,
            provider_type as "provider_type!: EmailProviderType",
            smtp_host, smtp_port, smtp_username,
            from_name, from_email, use_tls,
            is_default, is_active, created_at, updated_at
        FROM email_providers
        WHERE id = $1 AND tenant_id = $2 AND is_active = true
        "#
    )
    .bind(req.provider_id)
    .bind(tenant_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    // In a real implementation, this would actually send a test email
    Ok(Json(serde_json::json!({
        "success": true,
        "message": "Test email queued successfully",
        "provider_id": req.provider_id,
        "to": req.email,
        "note": "This is a simulation - integrate with actual email provider"
    })))
}

// ============================================================================
// Push Subscriptions Handlers
// ============================================================================

/// GET /api/v1/communication/push-subscriptions - List push subscriptions
pub async fn list_push_subscriptions(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Query(query): Query<PushSubscriptionQuery>,
) -> Result<Json<Vec<PushSubscription>>, StatusCode> {
    let tenant_id = parse_uuid(&auth.tenant_id)?;
    let limit = query.limit.unwrap_or(50).clamp(1, 100) as i64;
    let offset = ((query.page.unwrap_or(1).max(1) - 1) as i64) * limit;

    let subscriptions = sqlx::query_as::<_, PushSubscription>(
        r#"
        SELECT 
            id, tenant_id, user_id, device_token, device_name, device_type, platform,
            is_active, created_at, updated_at
        FROM push_subscriptions
        WHERE tenant_id = $1
        AND ($2::uuid IS NULL OR user_id = $2)
        AND ($3::bool IS NULL OR is_active = $3)
        ORDER BY created_at DESC
        LIMIT $4 OFFSET $5
        "#
    )
    .bind(tenant_id)
    .bind(query.user_id)
    .bind(query.is_active)
    .bind(limit)
    .bind(offset)
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(subscriptions))
}

/// POST /api/v1/communication/push-subscriptions - Subscribe device
pub async fn subscribe_push(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(req): Json<CreatePushSubscriptionRequest>,
) -> Result<Json<PushSubscription>, StatusCode> {
    req.validate().map_err(|_| StatusCode::BAD_REQUEST)?;
    
    let tenant_id = parse_uuid(&auth.tenant_id)?;

    let subscription = sqlx::query_as::<_, PushSubscription>(
        r#"
        INSERT INTO push_subscriptions (tenant_id, user_id, device_token, device_name, device_type, platform)
        VALUES ($1, $2, $3, $4, $5, $6)
        ON CONFLICT (tenant_id, user_id, device_token) DO UPDATE SET
            device_name = EXCLUDED.device_name,
            device_type = EXCLUDED.device_type,
            platform = EXCLUDED.platform,
            is_active = true,
            updated_at = NOW()
        RETURNING id, tenant_id, user_id, device_token, device_name, device_type, platform,
            is_active, created_at, updated_at
        "#
    )
    .bind(tenant_id)
    .bind(req.user_id)
    .bind(&req.device_token)
    .bind(req.device_name)
    .bind(req.device_type)
    .bind(req.platform)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(subscription))
}

/// DELETE /api/v1/communication/push-subscriptions/:id - Unsubscribe device
pub async fn unsubscribe_push(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
) -> Result<StatusCode, StatusCode> {
    let tenant_id = parse_uuid(&auth.tenant_id)?;

    sqlx::query(
        "UPDATE push_subscriptions SET is_active = false, updated_at = NOW() WHERE id = $1 AND tenant_id = $2"
    )
    .bind(id)
    .bind(tenant_id)
    .execute(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(StatusCode::NO_CONTENT)
}

// ============================================================================
// Send Single Message Handlers
// ============================================================================

/// POST /api/v1/communication/send/sms - Send single SMS
pub async fn send_single_sms(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(req): Json<SendSmsRequest>,
) -> Result<Json<SendMessageResponse>, StatusCode> {
    req.validate().map_err(|_| StatusCode::BAD_REQUEST)?;
    
    let tenant_id = parse_uuid(&auth.tenant_id)?;

    // Get default SMS provider
    let provider_id = sqlx::query_scalar::<_, Uuid>(
        "SELECT id FROM sms_providers WHERE tenant_id = $1 AND is_default = true AND is_active = true"
    )
    .bind(tenant_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    // Create log entry
    let log_id = Uuid::new_v4();
    sqlx::query(
        r#"
        INSERT INTO communication_logs 
            (id, tenant_id, channel, recipient_type, recipient_id, recipient_contact, content, status, provider_id)
        VALUES ($1, $2, 'sms', $3, $4, $5, $6, 'pending', $7)
        "#
    )
    .bind(log_id)
    .bind(tenant_id)
    .bind(&req.recipient_type)
    .bind(req.recipient_id)
    .bind(&req.phone_number)
    .bind(&req.message)
    .bind(provider_id)
    .execute(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    // In a real implementation, this would queue the message for sending
    Ok(Json(SendMessageResponse {
        log_id,
        status: MessageStatus::Pending,
        message: "SMS queued for sending".to_string(),
    }))
}

/// POST /api/v1/communication/send/email - Send single email
pub async fn send_single_email(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(req): Json<SendEmailRequest>,
) -> Result<Json<SendMessageResponse>, StatusCode> {
    req.validate().map_err(|_| StatusCode::BAD_REQUEST)?;
    
    let tenant_id = parse_uuid(&auth.tenant_id)?;

    // Get default email provider
    let provider_id = sqlx::query_scalar::<_, Uuid>(
        "SELECT id FROM email_providers WHERE tenant_id = $1 AND is_default = true AND is_active = true"
    )
    .bind(tenant_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    // Create log entry
    let log_id = Uuid::new_v4();
    sqlx::query(
        r#"
        INSERT INTO communication_logs 
            (id, tenant_id, channel, recipient_type, recipient_id, recipient_contact, subject, content, status, provider_id)
        VALUES ($1, $2, 'email', $3, $4, $5, $6, $7, 'pending', $8)
        "#
    )
    .bind(log_id)
    .bind(tenant_id)
    .bind(&req.recipient_type)
    .bind(req.recipient_id)
    .bind(&req.email)
    .bind(&req.subject)
    .bind(&req.content)
    .bind(provider_id)
    .execute(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    // In a real implementation, this would queue the message for sending
    Ok(Json(SendMessageResponse {
        log_id,
        status: MessageStatus::Pending,
        message: "Email queued for sending".to_string(),
    }))
}

/// POST /api/v1/communication/send/push - Send push notification
pub async fn send_single_push(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(req): Json<SendPushRequest>,
) -> Result<Json<SendMessageResponse>, StatusCode> {
    req.validate().map_err(|_| StatusCode::BAD_REQUEST)?;
    
    let tenant_id = parse_uuid(&auth.tenant_id)?;

    // Get active push subscription for recipient
    let subscription = sqlx::query_as::<_, PushSubscription>(
        r#"
        SELECT id, tenant_id, user_id, device_token, device_name, device_type, platform,
            is_active, created_at, updated_at
        FROM push_subscriptions
        WHERE tenant_id = $1 AND user_id = $2 AND is_active = true
        ORDER BY updated_at DESC
        LIMIT 1
        "#
    )
    .bind(tenant_id)
    .bind(req.recipient_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    if subscription.is_none() {
        return Err(StatusCode::BAD_REQUEST);
    }

    let device_token = subscription.unwrap().device_token;

    // Create log entry
    let log_id = Uuid::new_v4();
    let content = serde_json::json!({
        "title": req.title,
        "body": req.body,
        "data": req.data,
        "image_url": req.image_url
    });

    sqlx::query(
        r#"
        INSERT INTO communication_logs 
            (id, tenant_id, channel, recipient_type, recipient_id, recipient_contact, content, status)
        VALUES ($1, $2, 'push', $3, $4, $5, $6, 'pending')
        "#
    )
    .bind(log_id)
    .bind(tenant_id)
    .bind(&req.recipient_type)
    .bind(req.recipient_id)
    .bind(&device_token)
    .bind(content)
    .execute(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    // In a real implementation, this would queue the push for sending via FCM/APNS
    Ok(Json(SendMessageResponse {
        log_id,
        status: MessageStatus::Pending,
        message: "Push notification queued for sending".to_string(),
    }))
}

// ============================================================================
// Helper Functions
// ============================================================================

fn parse_uuid(s: &str) -> Result<Uuid, StatusCode> {
    Uuid::parse_str(s).map_err(|_| StatusCode::BAD_REQUEST)
}

// ============================================================================
// SQLx Type Mappings (for compile-time checking)
// ============================================================================

impl<'r> sqlx::FromRow<'r, sqlx::postgres::PgRow> for CommunicationTemplate {
    fn from_row(row: &'r sqlx::postgres::PgRow) -> sqlx::Result<Self> {
        Ok(Self {
            id: row.try_get("id")?,
            tenant_id: row.try_get("tenant_id")?,
            name: row.try_get("name")?,
            subject: row.try_get("subject")?,
            content: row.try_get("content")?,
            channel: row.try_get("channel")?,
            category: row.try_get("category")?,
            variables: row.try_get("variables")?,
            is_active: row.try_get("is_active")?,
            created_at: row.try_get("created_at")?,
            updated_at: row.try_get("updated_at")?,
        })
    }
}

impl<'r> sqlx::FromRow<'r, sqlx::postgres::PgRow> for CommunicationCampaign {
    fn from_row(row: &'r sqlx::postgres::PgRow) -> sqlx::Result<Self> {
        Ok(Self {
            id: row.try_get("id")?,
            tenant_id: row.try_get("tenant_id")?,
            name: row.try_get("name")?,
            description: row.try_get("description")?,
            channel: row.try_get("channel")?,
            template_id: row.try_get("template_id")?,
            subject: row.try_get("subject")?,
            content: row.try_get("content")?,
            recipient_filter: row.try_get("recipient_filter")?,
            status: row.try_get("status")?,
            scheduled_at: row.try_get("scheduled_at")?,
            sent_at: row.try_get("sent_at")?,
            created_by: row.try_get("created_by")?,
            created_at: row.try_get("created_at")?,
            updated_at: row.try_get("updated_at")?,
        })
    }
}

impl<'r> sqlx::FromRow<'r, sqlx::postgres::PgRow> for CommunicationLog {
    fn from_row(row: &'r sqlx::postgres::PgRow) -> sqlx::Result<Self> {
        Ok(Self {
            id: row.try_get("id")?,
            tenant_id: row.try_get("tenant_id")?,
            campaign_id: row.try_get("campaign_id")?,
            channel: row.try_get("channel")?,
            recipient_type: row.try_get("recipient_type")?,
            recipient_id: row.try_get("recipient_id")?,
            recipient_contact: row.try_get("recipient_contact")?,
            subject: row.try_get("subject")?,
            content: row.try_get("content")?,
            status: row.try_get("status")?,
            provider_id: row.try_get("provider_id")?,
            provider_response: row.try_get("provider_response")?,
            error_message: row.try_get("error_message")?,
            sent_at: row.try_get("sent_at")?,
            delivered_at: row.try_get("delivered_at")?,
            opened_at: row.try_get("opened_at")?,
            created_at: row.try_get("created_at")?,
        })
    }
}

impl<'r> sqlx::FromRow<'r, sqlx::postgres::PgRow> for SmsProvider {
    fn from_row(row: &'r sqlx::postgres::PgRow) -> sqlx::Result<Self> {
        Ok(Self {
            id: row.try_get("id")?,
            tenant_id: row.try_get("tenant_id")?,
            name: row.try_get("name")?,
            provider_type: row.try_get("provider_type")?,
            api_key: row.try_get("api_key")?,
            sender_id: row.try_get("sender_id")?,
            api_endpoint: row.try_get("api_endpoint")?,
            is_default: row.try_get("is_default")?,
            is_active: row.try_get("is_active")?,
            created_at: row.try_get("created_at")?,
            updated_at: row.try_get("updated_at")?,
        })
    }
}

impl<'r> sqlx::FromRow<'r, sqlx::postgres::PgRow> for EmailProvider {
    fn from_row(row: &'r sqlx::postgres::PgRow) -> sqlx::Result<Self> {
        Ok(Self {
            id: row.try_get("id")?,
            tenant_id: row.try_get("tenant_id")?,
            name: row.try_get("name")?,
            provider_type: row.try_get("provider_type")?,
            smtp_host: row.try_get("smtp_host")?,
            smtp_port: row.try_get("smtp_port")?,
            smtp_username: row.try_get("smtp_username")?,
            from_name: row.try_get("from_name")?,
            from_email: row.try_get("from_email")?,
            use_tls: row.try_get("use_tls")?,
            is_default: row.try_get("is_default")?,
            is_active: row.try_get("is_active")?,
            created_at: row.try_get("created_at")?,
            updated_at: row.try_get("updated_at")?,
        })
    }
}

impl<'r> sqlx::FromRow<'r, sqlx::postgres::PgRow> for PushSubscription {
    fn from_row(row: &'r sqlx::postgres::PgRow) -> sqlx::Result<Self> {
        Ok(Self {
            id: row.try_get("id")?,
            tenant_id: row.try_get("tenant_id")?,
            user_id: row.try_get("user_id")?,
            device_token: row.try_get("device_token")?,
            device_name: row.try_get("device_name")?,
            device_type: row.try_get("device_type")?,
            platform: row.try_get("platform")?,
            is_active: row.try_get("is_active")?,
            created_at: row.try_get("created_at")?,
            updated_at: row.try_get("updated_at")?,
        })
    }
}

impl<'r> sqlx::FromRow<'r, sqlx::postgres::PgRow> for CampaignStats {
    fn from_row(row: &'r sqlx::postgres::PgRow) -> sqlx::Result<Self> {
        Ok(Self {
            campaign_id: row.try_get("campaign_id")?,
            total_recipients: row.try_get("total_recipients")?,
            sent_count: row.try_get("sent_count")?,
            delivered_count: row.try_get("delivered_count")?,
            failed_count: row.try_get("failed_count")?,
            pending_count: row.try_get("pending_count")?,
            opened_count: row.try_get("opened_count")?,
            clicked_count: row.try_get("clicked_count")?,
        })
    }
}

// ============================================================================
// WhatsApp Gateway Proxy Handlers
// ============================================================================

/// Helper: call the WhatsApp gateway and return the JSON response.
async fn whatsapp_gateway_request(
    method: &str,
    path: &str,
    body: Option<serde_json::Value>,
) -> Result<serde_json::Value, StatusCode> {
    let gateway_url = std::env::var("WHATSAPP_GATEWAY_URL")
        .unwrap_or_else(|_| "http://localhost:3002".to_string());
    let api_key = std::env::var("WHATSAPP_GATEWAY_API_KEY")
        .unwrap_or_else(|_| String::new());

    let client = reqwest::Client::new();
    let url = format!("{}{}", gateway_url, path);

    let req_builder = match method {
        "POST" => client.post(&url),
        _ => client.get(&url),
    };

    let req_builder = req_builder.header("X-API-Key", &api_key);
    let req_builder = if let Some(b) = body {
        req_builder.json(&b)
    } else {
        req_builder
    };

    let resp = req_builder.send().await.map_err(|e| {
        tracing::error!("WhatsApp gateway request failed: {}", e);
        StatusCode::BAD_GATEWAY
    })?;

    let status = resp.status();
    let json: serde_json::Value = resp.json().await.map_err(|e| {
        tracing::error!("WhatsApp gateway response parse error: {}", e);
        StatusCode::BAD_GATEWAY
    })?;

    if status.is_success() {
        Ok(json)
    } else {
        tracing::warn!("WhatsApp gateway returned {}: {:?}", status, json);
        Err(StatusCode::BAD_GATEWAY)
    }
}

/// POST /api/v1/admin/whatsapp/connect — Start a WhatsApp session for the school.
/// Returns graceful error if gateway is unreachable.
pub async fn start_whatsapp_session(
    Extension(auth): Extension<AuthUser>,
) -> Json<serde_json::Value> {
    let school_id = &auth.tenant_id;
    match whatsapp_gateway_request(
        "POST",
        "/api/sessions/start",
        Some(serde_json::json!({ "school_id": school_id })),
    )
    .await
    {
        Ok(result) => Json(result),
        Err(_) => Json(serde_json::json!({
            "success": false,
            "message": "WhatsApp gateway is not reachable. Please ensure the gateway service is running on port 3002."
        })),
    }
}

/// GET /api/v1/admin/whatsapp/qr — Get current QR code for scanning.
/// Returns graceful error if gateway is unreachable.
pub async fn get_whatsapp_qr(
    Extension(auth): Extension<AuthUser>,
) -> Json<serde_json::Value> {
    let school_id = &auth.tenant_id;
    match whatsapp_gateway_request(
        "GET",
        &format!("/api/sessions/{}/qr", school_id),
        None,
    )
    .await
    {
        Ok(result) => Json(result),
        Err(_) => Json(serde_json::json!({
            "qr_code": null,
            "message": "WhatsApp gateway is not reachable."
        })),
    }
}

/// GET /api/v1/admin/whatsapp/status — Check WhatsApp session status.
/// Returns { connected: false, status: "offline" } gracefully if gateway is unreachable.
pub async fn get_whatsapp_status(
    Extension(auth): Extension<AuthUser>,
) -> Json<serde_json::Value> {
    let school_id = &auth.tenant_id;
    match whatsapp_gateway_request(
        "GET",
        &format!("/api/sessions/{}/status", school_id),
        None,
    )
    .await
    {
        Ok(result) => Json(result),
        Err(_) => Json(serde_json::json!({
            "connected": false,
            "status": "offline",
            "message": "WhatsApp gateway is not reachable. Please ensure the gateway service is running."
        })),
    }
}

/// POST /api/v1/admin/whatsapp/disconnect — Disconnect WhatsApp session.
/// Returns graceful error if gateway is unreachable.
pub async fn disconnect_whatsapp(
    Extension(auth): Extension<AuthUser>,
) -> Json<serde_json::Value> {
    let school_id = &auth.tenant_id;
    match whatsapp_gateway_request(
        "POST",
        &format!("/api/sessions/{}/disconnect", school_id),
        None,
    )
    .await
    {
        Ok(result) => Json(result),
        Err(_) => Json(serde_json::json!({
            "success": false,
            "message": "WhatsApp gateway is not reachable."
        })),
    }
}
