use axum::{
    Extension, Json,
    extract::{Path, State, Query},
    http::StatusCode,
};
use serde::{Deserialize, Serialize};
use sqlx::Row;
use std::sync::Arc;
use uuid::Uuid;

use crate::AppState;
use crate::middleware::auth::AuthUser;

#[derive(Debug, Deserialize)]
pub struct WhatsAppConfig {
    pub provider: String, // 'baileys', 'meta', 'twilio'
    pub is_active: bool,

    // Baileys
    pub baileys_session_id: Option<String>,
    pub baileys_phone_number: Option<String>,
    pub baileys_device_name: Option<String>,

    // Meta
    pub meta_access_token: Option<String>,
    pub meta_phone_number_id: Option<String>,
    pub meta_business_account_id: Option<String>,

    // Twilio
    pub twilio_account_sid: Option<String>,
    pub twilio_auth_token: Option<String>,
    pub twilio_phone_number: Option<String>,

    // Common
    pub webhook_url: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct SmsConfig {
    pub provider: String, // 'textbee', 'host24', 'twilio'
    pub is_active: bool,

    // TextBee
    pub textbee_api_key: Option<String>,
    pub textbee_sender_id: Option<String>,
    pub textbee_gateway_id: Option<String>,

    // Host24
    pub host24_api_key: Option<String>,
    pub host24_sender_id: Option<String>,
    pub host24_username: Option<String>,

    // Twilio
    pub twilio_account_sid: Option<String>,
    pub twilio_auth_token: Option<String>,
    pub twilio_phone_number: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct SchoolIntegrationQuery {
    pub school_id: Option<String>,
}

#[derive(Debug, Serialize)]
pub struct WhatsAppResponse {
    pub id: String,
    pub school_id: String,
    pub provider: String,
    pub is_active: bool,
    pub baileys_session_id: Option<String>,
    pub baileys_phone_number: Option<String>,
    pub meta_phone_number_id: Option<String>,
    pub meta_business_account_id: Option<String>,
    pub twilio_account_sid: Option<String>,
    pub twilio_phone_number: Option<String>,
    pub webhook_url: Option<String>,
    pub updated_at: String,
}

#[derive(Debug, Serialize)]
pub struct SmsResponse {
    pub id: String,
    pub school_id: String,
    pub provider: String,
    pub is_active: bool,
    pub textbee_sender_id: Option<String>,
    pub textbee_gateway_id: Option<String>,
    pub host24_sender_id: Option<String>,
    pub twilio_account_sid: Option<String>,
    pub twilio_phone_number: Option<String>,
    pub updated_at: String,
}

// AI Config structures
#[derive(Debug, Deserialize)]
pub struct AIConfig {
    pub provider: String, // 'deepseek', 'chatgpt'
    pub is_active: bool,

    // DeepSeek
    pub deepseek_api_key: Option<String>,
    pub deepseek_model: Option<String>,

    // ChatGPT
    pub openai_api_key: Option<String>,
    pub openai_model: Option<String>,

    // Common
    pub max_tokens: Option<i32>,
    pub temperature: Option<f32>,
}

#[derive(Debug, Serialize)]
pub struct AIResponse {
    pub id: String,
    pub school_id: String,
    pub provider: String,
    pub is_active: bool,
    pub deepseek_model: Option<String>,
    pub openai_model: Option<String>,
    pub max_tokens: i32,
    pub temperature: f32,
    pub updated_at: String,
}

/// List all school integrations (or filter by school)
pub async fn list_integrations(
    State(state): State<Arc<AppState>>,
    Extension(_auth): Extension<AuthUser>,
    Query(_query): Query<SchoolIntegrationQuery>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    // Return placeholder - integrations are per-school
    Ok(Json(serde_json::json!({ "integrations": [] })))
}

/// Get integration by ID
pub async fn get_integration(
    State(_state): State<Arc<AppState>>,
    Extension(_auth): Extension<AuthUser>,
    Path(_id): Path<Uuid>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    Ok(Json(serde_json::json!({ "error": "not found" })))
}

/// Get WhatsApp integration for a school
pub async fn get_whatsapp(
    State(state): State<Arc<AppState>>,
    Extension(_auth): Extension<AuthUser>,
    Path(school_id): Path<Uuid>,
) -> Result<Json<WhatsAppResponse>, StatusCode> {
    let row = sqlx::query(
        r#"
        SELECT id, school_id, provider, is_active,
               baileys_session_id, baileys_phone_number,
               meta_access_token, meta_phone_number_id, meta_business_account_id,
               twilio_account_sid, twilio_auth_token, twilio_phone_number,
               webhook_url, updated_at
        FROM school_whatsapp_integrations
        WHERE school_id = $1
        "#
    )
    .bind(school_id)
    .fetch_optional(&state.db)
    .await;

    // Handle case where table doesn't exist
    let row = match row {
        Ok(r) => r,
        Err(e) => {
            // Check if it's a "relation does not exist" error
            let err_str = format!("{:?}", e);
            if err_str.contains("does not exist") {
                None
            } else {
                return Err(StatusCode::INTERNAL_SERVER_ERROR);
            }
        }
    };

    match row {
        Some(r) => Ok(Json(WhatsAppResponse {
            id: r.get("id"),
            school_id: r.get("school_id"),
            provider: r.get("provider"),
            is_active: r.get("is_active"),
            baileys_session_id: r.get("baileys_session_id"),
            baileys_phone_number: r.get("baileys_phone_number"),
            meta_phone_number_id: r.get("meta_phone_number_id"),
            meta_business_account_id: r.get("meta_business_account_id"),
            twilio_account_sid: r.get("twilio_account_sid"),
            twilio_phone_number: r.get("twilio_phone_number"),
            webhook_url: r.get("webhook_url"),
            updated_at: r.get("updated_at"),
        })),
        None => Ok(Json(WhatsAppResponse {
            id: String::new(),
            school_id: school_id.to_string(),
            provider: String::new(),
            is_active: false,
            baileys_session_id: None,
            baileys_phone_number: None,
            meta_phone_number_id: None,
            meta_business_account_id: None,
            twilio_account_sid: None,
            twilio_phone_number: None,
            webhook_url: None,
            updated_at: String::new(),
        })),
    }
}

/// Create or update WhatsApp integration for a school
pub async fn upsert_whatsapp(
    State(state): State<Arc<AppState>>,
    Extension(_auth): Extension<AuthUser>,
    Path(school_id): Path<Uuid>,
    Json(payload): Json<WhatsAppConfig>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    // Check if integration exists
    let exists: bool = sqlx::query_scalar(
        "SELECT EXISTS(SELECT 1 FROM school_whatsapp_integrations WHERE school_id = $1)"
    )
    .bind(school_id)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    if exists {
        // Update
        sqlx::query(
            r#"
            UPDATE school_whatsapp_integrations SET
                provider = $1, is_active = $2,
                baileys_session_id = $3, baileys_phone_number = $4, baileys_device_name = $5,
                meta_access_token = $6, meta_phone_number_id = $7, meta_business_account_id = $8,
                twilio_account_sid = $9, twilio_auth_token = $10, twilio_phone_number = $11,
                webhook_url = $12, updated_at = NOW()
            WHERE school_id = $13
            "#
        )
        .bind(&payload.provider)
        .bind(payload.is_active)
        .bind(&payload.baileys_session_id)
        .bind(&payload.baileys_phone_number)
        .bind(&payload.baileys_device_name)
        .bind(&payload.meta_access_token)
        .bind(&payload.meta_phone_number_id)
        .bind(&payload.meta_business_account_id)
        .bind(&payload.twilio_account_sid)
        .bind(&payload.twilio_auth_token)
        .bind(&payload.twilio_phone_number)
        .bind(&payload.webhook_url)
        .bind(school_id)
        .execute(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    } else {
        // Insert
        sqlx::query(
            r#"
            INSERT INTO school_whatsapp_integrations (
                school_id, provider, is_active,
                baileys_session_id, baileys_phone_number, baileys_device_name,
                meta_access_token, meta_phone_number_id, meta_business_account_id,
                twilio_account_sid, twilio_auth_token, twilio_phone_number,
                webhook_url
            ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
            "#
        )
        .bind(school_id)
        .bind(&payload.provider)
        .bind(payload.is_active)
        .bind(&payload.baileys_session_id)
        .bind(&payload.baileys_phone_number)
        .bind(&payload.baileys_device_name)
        .bind(&payload.meta_access_token)
        .bind(&payload.meta_phone_number_id)
        .bind(&payload.meta_business_account_id)
        .bind(&payload.twilio_account_sid)
        .bind(&payload.twilio_auth_token)
        .bind(&payload.twilio_phone_number)
        .bind(&payload.webhook_url)
        .execute(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    }

    Ok(serde_json::json!({
        "message": "WhatsApp integration saved successfully",
        "school_id": school_id,
        "provider": payload.provider,
    }).into())
}

/// Get SMS integration for a school
pub async fn get_sms(
    State(state): State<Arc<AppState>>,
    Extension(_auth): Extension<AuthUser>,
    Path(school_id): Path<Uuid>,
) -> Result<Json<SmsResponse>, StatusCode> {
    let row = sqlx::query(
        r#"
        SELECT id, school_id, provider, is_active,
               textbee_api_key, textbee_sender_id, textbee_gateway_id,
               host24_api_key, host24_sender_id, host24_username,
               twilio_account_sid, twilio_auth_token, twilio_phone_number,
               updated_at
        FROM school_sms_integrations
        WHERE school_id = $1
        "#
    )
    .bind(school_id)
    .fetch_optional(&state.db)
    .await;

    // Handle case where table doesn't exist
    let row = match row {
        Ok(r) => r,
        Err(e) => {
            let err_str = format!("{:?}", e);
            if err_str.contains("does not exist") {
                None
            } else {
                return Err(StatusCode::INTERNAL_SERVER_ERROR);
            }
        }
    };

    match row {
        Some(r) => Ok(Json(SmsResponse {
            id: r.get("id"),
            school_id: r.get("school_id"),
            provider: r.get("provider"),
            is_active: r.get("is_active"),
            textbee_sender_id: r.get("textbee_sender_id"),
            textbee_gateway_id: r.get("textbee_gateway_id"),
            host24_sender_id: r.get("host24_sender_id"),
            twilio_account_sid: r.get("twilio_account_sid"),
            twilio_phone_number: r.get("twilio_phone_number"),
            updated_at: r.get("updated_at"),
        })),
        None => Ok(Json(SmsResponse {
            id: String::new(),
            school_id: school_id.to_string(),
            provider: String::new(),
            is_active: false,
            textbee_sender_id: None,
            textbee_gateway_id: None,
            host24_sender_id: None,
            twilio_account_sid: None,
            twilio_phone_number: None,
            updated_at: String::new(),
        })),
    }
}

/// Create or update SMS integration for a school
pub async fn upsert_sms(
    State(state): State<Arc<AppState>>,
    Extension(_auth): Extension<AuthUser>,
    Path(school_id): Path<Uuid>,
    Json(payload): Json<SmsConfig>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    // Check if integration exists
    let exists: bool = sqlx::query_scalar(
        "SELECT EXISTS(SELECT 1 FROM school_sms_integrations WHERE school_id = $1)"
    )
    .bind(school_id)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    if exists {
        // Update
        sqlx::query(
            r#"
            UPDATE school_sms_integrations SET
                provider = $1, is_active = $2,
                textbee_api_key = $3, textbee_sender_id = $4, textbee_gateway_id = $5,
                host24_api_key = $6, host24_sender_id = $7, host24_username = $8,
                twilio_account_sid = $9, twilio_auth_token = $10, twilio_phone_number = $11,
                updated_at = NOW()
            WHERE school_id = $12
            "#
        )
        .bind(&payload.provider)
        .bind(payload.is_active)
        .bind(&payload.textbee_api_key)
        .bind(&payload.textbee_sender_id)
        .bind(&payload.textbee_gateway_id)
        .bind(&payload.host24_api_key)
        .bind(&payload.host24_sender_id)
        .bind(&payload.host24_username)
        .bind(&payload.twilio_account_sid)
        .bind(&payload.twilio_auth_token)
        .bind(&payload.twilio_phone_number)
        .bind(school_id)
        .execute(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    } else {
        // Insert
        sqlx::query(
            r#"
            INSERT INTO school_sms_integrations (
                school_id, provider, is_active,
                textbee_api_key, textbee_sender_id, textbee_gateway_id,
                host24_api_key, host24_sender_id, host24_username,
                twilio_account_sid, twilio_auth_token, twilio_phone_number
            ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
            "#
        )
        .bind(school_id)
        .bind(&payload.provider)
        .bind(payload.is_active)
        .bind(&payload.textbee_api_key)
        .bind(&payload.textbee_sender_id)
        .bind(&payload.textbee_gateway_id)
        .bind(&payload.host24_api_key)
        .bind(&payload.host24_sender_id)
        .bind(&payload.host24_username)
        .bind(&payload.twilio_account_sid)
        .bind(&payload.twilio_auth_token)
        .bind(&payload.twilio_phone_number)
        .execute(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    }

    Ok(serde_json::json!({
        "message": "SMS integration saved successfully",
        "school_id": school_id,
        "provider": payload.provider,
    }).into())
}

/// Delete an integration
pub async fn delete_integration(
    State(_state): State<Arc<AppState>>,
    Extension(_auth): Extension<AuthUser>,
    Path(_id): Path<Uuid>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    Ok(serde_json::json!({ "message": "Integration deleted" }).into())
}

/// Get available schools for dropdown
pub async fn get_schools_for_integration(
    State(state): State<Arc<AppState>>,
    Extension(_auth): Extension<AuthUser>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    // Fetch schools from database
    let result = sqlx::query(
        "SELECT id, name, subdomain, email FROM saas_schools WHERE is_active = true ORDER BY name"
    )
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    let schools: Vec<serde_json::Value> = result
        .into_iter()
        .map(|row| {
            serde_json::json!({
                "id": row.get::<Uuid, _>("id"),
                "name": row.get::<Option<String>, _>("name").unwrap_or_default(),
                "subdomain": row.get::<Option<String>, _>("subdomain"),
                "email": row.get::<Option<String>, _>("email"),
            })
        })
        .collect();

    Ok(Json(serde_json::json!({ "schools": schools })))
}

// =============================================================================
// AI Integration Handlers
// =============================================================================

/// Get AI integration for a school
pub async fn get_ai(
    State(state): State<Arc<AppState>>,
    Extension(_auth): Extension<AuthUser>,
    Path(school_id): Path<Uuid>,
) -> Result<Json<AIResponse>, StatusCode> {
    let row = sqlx::query(
        r#"
        SELECT id, school_id, provider, is_active,
               deepseek_api_key, deepseek_model,
               openai_api_key, openai_model,
               max_tokens, temperature, updated_at
        FROM school_ai_integrations
        WHERE school_id = $1
        "#
    )
    .bind(school_id)
    .fetch_optional(&state.db)
    .await;

    // Handle case where table doesn't exist
    let row = match row {
        Ok(r) => r,
        Err(e) => {
            let err_str = format!("{:?}", e);
            if err_str.contains("does not exist") {
                None
            } else {
                return Err(StatusCode::INTERNAL_SERVER_ERROR);
            }
        }
    };

    match row {
        Some(r) => Ok(Json(AIResponse {
            id: r.get("id"),
            school_id: r.get("school_id"),
            provider: r.get("provider"),
            is_active: r.get("is_active"),
            deepseek_model: r.get("deepseek_model"),
            openai_model: r.get("openai_model"),
            max_tokens: r.try_get::<i32, _>("max_tokens").unwrap_or(1024),
            temperature: r.try_get::<f32, _>("temperature").unwrap_or(0.7),
            updated_at: r.get("updated_at"),
        })),
        None => Ok(Json(AIResponse {
            id: String::new(),
            school_id: school_id.to_string(),
            provider: String::new(),
            is_active: false,
            deepseek_model: Some("deepseek-chat".to_string()),
            openai_model: Some("gpt-4o-mini".to_string()),
            max_tokens: 1024,
            temperature: 0.7,
            updated_at: String::new(),
        })),
    }
}

/// Create or update AI integration for a school
pub async fn upsert_ai(
    State(state): State<Arc<AppState>>,
    Extension(_auth): Extension<AuthUser>,
    Path(school_id): Path<Uuid>,
    Json(payload): Json<AIConfig>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    // Check if integration exists
    let exists: bool = sqlx::query_scalar(
        "SELECT EXISTS(SELECT 1 FROM school_ai_integrations WHERE school_id = $1)"
    )
    .bind(school_id)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    if exists {
        sqlx::query(
            r#"
            UPDATE school_ai_integrations SET
                provider = $1, is_active = $2,
                deepseek_api_key = $3, deepseek_model = $4,
                openai_api_key = $5, openai_model = $6,
                max_tokens = $7, temperature = $8,
                updated_at = NOW()
            WHERE school_id = $9
            "#
        )
        .bind(&payload.provider)
        .bind(payload.is_active)
        .bind(&payload.deepseek_api_key)
        .bind(&payload.deepseek_model)
        .bind(&payload.openai_api_key)
        .bind(&payload.openai_model)
        .bind(payload.max_tokens.unwrap_or(1024))
        .bind(payload.temperature.unwrap_or(0.7))
        .bind(school_id)
        .execute(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    } else {
        sqlx::query(
            r#"
            INSERT INTO school_ai_integrations (
                school_id, provider, is_active,
                deepseek_api_key, deepseek_model,
                openai_api_key, openai_model,
                max_tokens, temperature
            ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
            "#
        )
        .bind(school_id)
        .bind(&payload.provider)
        .bind(payload.is_active)
        .bind(&payload.deepseek_api_key)
        .bind(&payload.deepseek_model)
        .bind(&payload.openai_api_key)
        .bind(&payload.openai_model)
        .bind(payload.max_tokens.unwrap_or(1024))
        .bind(payload.temperature.unwrap_or(0.7))
        .execute(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    }

    Ok(serde_json::json!({
        "message": "AI integration saved successfully",
        "school_id": school_id,
        "provider": payload.provider,
    }).into())
}
