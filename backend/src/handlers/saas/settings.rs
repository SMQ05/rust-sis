//! System Settings Management Handlers
//!
//! Handles global system settings:
//! - General settings (app name, timezone, currency)
//! - Email settings (SMTP, templates)
//! - SMS settings (providers, templates)
//! - Payment settings (invoicing, billing)
//! - Security settings (2FA, password policies)
//! - Branding settings (logo, colors)

use axum::{
    extract::{Path, Query, State},
    http::StatusCode,
    Json,
};
use serde::Deserialize;
use std::sync::Arc;
use uuid::Uuid;

use crate::{
    models::saas::{
        EmailTemplate, SmsProvider, SmsTemplate, SystemSetting, UpdateSettingRequest,
        UpdateTemplateRequest,
    },
    AppState,
};

// ============================================================================
// Query Parameters
// ============================================================================

#[derive(Debug, Deserialize)]
pub struct ListSettingsQuery {
    pub category: Option<String>,
    pub is_editable: Option<bool>,
    pub is_visible: Option<bool>,
}

// ============================================================================
// System Settings Endpoints
// ============================================================================

/// List system settings
pub async fn list_settings(
    State(state): State<Arc<AppState>>,
    Query(query): Query<ListSettingsQuery>,
) -> Result<Json<Vec<SystemSetting>>, StatusCode> {
    // Use parameterized queries to prevent SQL injection
    let settings: Vec<SystemSetting> = match (&query.category, query.is_editable, query.is_visible) {
        (Some(category), Some(editable), Some(visible)) => {
            sqlx::query_as(
                "SELECT * FROM system_settings WHERE category = $1 AND is_editable = $2 AND is_visible = $3 ORDER BY category, key"
            )
            .bind(category)
            .bind(editable)
            .bind(visible)
            .fetch_all(&state.db)
            .await
        }
        (Some(category), Some(editable), None) => {
            sqlx::query_as(
                "SELECT * FROM system_settings WHERE category = $1 AND is_editable = $2 ORDER BY category, key"
            )
            .bind(category)
            .bind(editable)
            .fetch_all(&state.db)
            .await
        }
        (Some(category), None, Some(visible)) => {
            sqlx::query_as(
                "SELECT * FROM system_settings WHERE category = $1 AND is_visible = $2 ORDER BY category, key"
            )
            .bind(category)
            .bind(visible)
            .fetch_all(&state.db)
            .await
        }
        (Some(category), None, None) => {
            sqlx::query_as(
                "SELECT * FROM system_settings WHERE category = $1 ORDER BY category, key"
            )
            .bind(category)
            .fetch_all(&state.db)
            .await
        }
        (None, Some(editable), Some(visible)) => {
            sqlx::query_as(
                "SELECT * FROM system_settings WHERE is_editable = $1 AND is_visible = $2 ORDER BY category, key"
            )
            .bind(editable)
            .bind(visible)
            .fetch_all(&state.db)
            .await
        }
        (None, Some(editable), None) => {
            sqlx::query_as(
                "SELECT * FROM system_settings WHERE is_editable = $1 ORDER BY category, key"
            )
            .bind(editable)
            .fetch_all(&state.db)
            .await
        }
        (None, None, Some(visible)) => {
            sqlx::query_as(
                "SELECT * FROM system_settings WHERE is_visible = $1 ORDER BY category, key"
            )
            .bind(visible)
            .fetch_all(&state.db)
            .await
        }
        (None, None, None) => {
            sqlx::query_as(
                "SELECT * FROM system_settings ORDER BY category, key"
            )
            .fetch_all(&state.db)
            .await
        }
    }
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    
    Ok(Json(settings))
}

/// Get settings by category
pub async fn get_settings_by_category(
    State(state): State<Arc<AppState>>,
    Path(category): Path<String>,
) -> Result<Json<Vec<SystemSetting>>, StatusCode> {
    let settings: Vec<SystemSetting> = sqlx::query_as(
        "SELECT * FROM system_settings WHERE category = $1 ORDER BY key"
    )
    .bind(&category)
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    
    Ok(Json(settings))
}

/// Get a single setting
pub async fn get_setting(
    State(state): State<Arc<AppState>>,
    Path((category, key)): Path<(String, String)>,
) -> Result<Json<SystemSetting>, StatusCode> {
    let setting: SystemSetting = sqlx::query_as(
        "SELECT * FROM system_settings WHERE category = $1 AND key = $2"
    )
    .bind(&category)
    .bind(&key)
    .fetch_one(&state.db)
    .await
    .map_err(|e| match e {
        sqlx::Error::RowNotFound => StatusCode::NOT_FOUND,
        _ => StatusCode::INTERNAL_SERVER_ERROR,
    })?;
    
    Ok(Json(setting))
}

/// Update a setting
pub async fn update_setting(
    State(state): State<Arc<AppState>>,
    Path((category, key)): Path<(String, String)>,
    Json(req): Json<UpdateSettingRequest>,
) -> Result<Json<SystemSetting>, StatusCode> {
    // First check if setting is editable
    let is_editable: bool = sqlx::query_scalar(
        "SELECT is_editable FROM system_settings WHERE category = $1 AND key = $2"
    )
    .bind(&category)
    .bind(&key)
    .fetch_one(&state.db)
    .await
    .map_err(|e| match e {
        sqlx::Error::RowNotFound => StatusCode::NOT_FOUND,
        _ => StatusCode::INTERNAL_SERVER_ERROR,
    })?;
    
    if !is_editable {
        return Err(StatusCode::BAD_REQUEST);
    }
    
    let setting: SystemSetting = sqlx::query_as(
        r#"
        UPDATE system_settings SET
            value = $1,
            updated_at = NOW()
        WHERE category = $2 AND key = $3
        RETURNING *
        "#
    )
    .bind(req.value)
    .bind(&category)
    .bind(&key)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    
    Ok(Json(setting))
}

/// Bulk update settings
pub async fn bulk_update_settings(
    State(state): State<Arc<AppState>>,
    Json(settings): Json<Vec<serde_json::Value>>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let mut updated = 0;
    let mut errors = Vec::new();
    
    for setting in settings {
        let category = setting.get("category")
            .and_then(|v| v.as_str());
        let key = setting.get("key")
            .and_then(|v| v.as_str());
        let value = setting.get("value");
        
        if let (Some(cat), Some(k), Some(val)) = (category, key, value) {
            let result = sqlx::query(
                r#"
                UPDATE system_settings SET
                    value = $1,
                    updated_at = NOW()
                WHERE category = $2 AND key = $3 AND is_editable = true
                "#
            )
            .bind(val)
            .bind(cat)
            .bind(k)
            .execute(&state.db)
            .await;
            
            match result {
                Ok(r) if r.rows_affected() > 0 => updated += 1,
                _ => errors.push(format!("{}.{} not found or not editable", cat, k)),
            }
        }
    }
    
    Ok(Json(serde_json::json!({
        "updated": updated,
        "errors": errors
    })))
}

// ============================================================================
// Email Templates Endpoints
// ============================================================================

/// List email templates
pub async fn list_email_templates(
    State(state): State<Arc<AppState>>,
) -> Result<Json<Vec<EmailTemplate>>, StatusCode> {
    let templates: Vec<EmailTemplate> = sqlx::query_as(
        "SELECT * FROM email_templates ORDER BY template_type, name"
    )
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    
    Ok(Json(templates))
}

/// Get email template
pub async fn get_email_template(
    State(state): State<Arc<AppState>>,
    Path(id): Path<Uuid>,
) -> Result<Json<EmailTemplate>, StatusCode> {
    let template: EmailTemplate = sqlx::query_as(
        "SELECT * FROM email_templates WHERE id = $1"
    )
    .bind(id)
    .fetch_one(&state.db)
    .await
    .map_err(|e| match e {
        sqlx::Error::RowNotFound => StatusCode::NOT_FOUND,
        _ => StatusCode::INTERNAL_SERVER_ERROR,
    })?;
    
    Ok(Json(template))
}

/// Update email template
pub async fn update_email_template(
    State(state): State<Arc<AppState>>,
    Path(id): Path<Uuid>,
    Json(req): Json<UpdateTemplateRequest>,
) -> Result<Json<EmailTemplate>, StatusCode> {
    let template: EmailTemplate = sqlx::query_as(
        r#"
        UPDATE email_templates SET
            subject = COALESCE($1, subject),
            body_html = COALESCE($2, body_html),
            body_text = COALESCE($3, body_text),
            is_active = COALESCE($4, is_active),
            updated_at = NOW()
        WHERE id = $5
        RETURNING *
        "#
    )
    .bind(req.subject)
    .bind(req.body_html)
    .bind(req.body_text)
    .bind(req.is_active)
    .bind(id)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    
    Ok(Json(template))
}

/// Preview email template with variables
pub async fn preview_email_template(
    State(state): State<Arc<AppState>>,
    Path(id): Path<Uuid>,
    Json(variables): Json<serde_json::Value>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let template: EmailTemplate = sqlx::query_as(
        "SELECT * FROM email_templates WHERE id = $1"
    )
    .bind(id)
    .fetch_one(&state.db)
    .await
    .map_err(|e| match e {
        sqlx::Error::RowNotFound => StatusCode::NOT_FOUND,
        _ => StatusCode::INTERNAL_SERVER_ERROR,
    })?;
    
    // Simple variable replacement for preview
    let mut subject = template.subject.clone();
    let mut body_html = template.body_html.clone().unwrap_or_default();
    let mut body_text = template.body_text.clone().unwrap_or_default();
    
    if let Ok(vars) = serde_json::from_value::<serde_json::Map<String, serde_json::Value>>(variables) {
        for (key, value) in vars {
            let placeholder = format!("{{{{{}}}}}", key);
            let val = value.as_str().map(|s| s.to_string()).unwrap_or_else(|| value.to_string());
            subject = subject.replace(&placeholder, &val);
            body_html = body_html.replace(&placeholder, &val);
            body_text = body_text.replace(&placeholder, &val);
        }
    }
    
    Ok(Json(serde_json::json!({
        "template_id": id,
        "template_name": template.name,
        "subject": subject,
        "body_html": body_html,
        "body_text": body_text
    })))
}

// ============================================================================
// SMS Templates Endpoints
// ============================================================================

/// List SMS templates
pub async fn list_sms_templates(
    State(state): State<Arc<AppState>>,
) -> Result<Json<Vec<SmsTemplate>>, StatusCode> {
    let templates: Vec<SmsTemplate> = sqlx::query_as(
        "SELECT * FROM sms_templates ORDER BY template_type, name"
    )
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    
    Ok(Json(templates))
}

/// Get SMS template
pub async fn get_sms_template(
    State(state): State<Arc<AppState>>,
    Path(id): Path<Uuid>,
) -> Result<Json<SmsTemplate>, StatusCode> {
    let template: SmsTemplate = sqlx::query_as(
        "SELECT * FROM sms_templates WHERE id = $1"
    )
    .bind(id)
    .fetch_one(&state.db)
    .await
    .map_err(|e| match e {
        sqlx::Error::RowNotFound => StatusCode::NOT_FOUND,
        _ => StatusCode::INTERNAL_SERVER_ERROR,
    })?;
    
    Ok(Json(template))
}

/// Update SMS template
pub async fn update_sms_template(
    State(state): State<Arc<AppState>>,
    Path(id): Path<Uuid>,
    Json(req): Json<serde_json::Value>,
) -> Result<Json<SmsTemplate>, StatusCode> {
    let body = req.get("body").and_then(|v| v.as_str());
    let is_active = req.get("is_active").and_then(|v| v.as_bool());
    
    let template: SmsTemplate = sqlx::query_as(
        r#"
        UPDATE sms_templates SET
            body = COALESCE($1, body),
            is_active = COALESCE($2, is_active),
            updated_at = NOW()
        WHERE id = $3
        RETURNING *
        "#
    )
    .bind(body)
    .bind(is_active)
    .bind(id)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    
    Ok(Json(template))
}

// ============================================================================
// SMS Providers Endpoints
// ============================================================================

/// List SMS providers
pub async fn list_sms_providers(
    State(state): State<Arc<AppState>>,
) -> Result<Json<Vec<SmsProvider>>, StatusCode> {
    let providers: Vec<SmsProvider> = sqlx::query_as(
        "SELECT * FROM sms_providers ORDER BY is_default DESC, name"
    )
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    
    // Mask sensitive config
    let masked: Vec<SmsProvider> = providers
        .into_iter()
        .map(|mut p| {
            if let Ok(mut config) = serde_json::from_value::<serde_json::Value>(p.config.clone()) {
                if let Some(obj) = config.as_object_mut() {
                    for (key, value) in obj.iter_mut() {
                        if key.contains("secret") || key.contains("key") || key.contains("token") {
                            if value.is_string() {
                                let s = value.as_str().unwrap_or("");
                                if s.len() > 8 {
                                    *value = serde_json::json!(format!("{}...{}", &s[..4], &s[s.len()-4..]));
                                }
                            }
                        }
                    }
                }
                p.config = config;
            }
            p
        })
        .collect();
    
    Ok(Json(masked))
}

/// Update SMS provider
pub async fn update_sms_provider(
    State(state): State<Arc<AppState>>,
    Path(id): Path<Uuid>,
    Json(req): Json<serde_json::Value>,
) -> Result<Json<SmsProvider>, StatusCode> {
    let config = req.get("config").cloned();
    let is_active = req.get("is_active").and_then(|v| v.as_bool());
    let is_default = req.get("is_default").and_then(|v| v.as_bool());
    let rate_limit = req.get("rate_limit_per_minute").and_then(|v| v.as_i64()).map(|v| v as i32);
    
    // If setting as default, unset others first
    if is_default == Some(true) {
        sqlx::query("UPDATE sms_providers SET is_default = false WHERE id != $1")
            .bind(id)
            .execute(&state.db)
            .await
            .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    }
    
    let provider: SmsProvider = sqlx::query_as(
        r#"
        UPDATE sms_providers SET
            config = COALESCE($1, config),
            is_active = COALESCE($2, is_active),
            is_default = COALESCE($3, is_default),
            rate_limit_per_minute = COALESCE($4, rate_limit_per_minute),
            updated_at = NOW()
        WHERE id = $5
        RETURNING *
        "#
    )
    .bind(config)
    .bind(is_active)
    .bind(is_default)
    .bind(rate_limit)
    .bind(id)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    
    Ok(Json(provider))
}

// ============================================================================
// System Configuration Summary
// ============================================================================

/// Get complete system configuration summary
pub async fn get_system_config(
    State(state): State<Arc<AppState>>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let settings: Vec<SystemSetting> = sqlx::query_as(
        "SELECT * FROM system_settings WHERE is_visible = true ORDER BY category, key"
    )
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    
    // Group by category
    let mut config = serde_json::Map::new();
    for setting in settings {
        let category = setting.category.clone();
        let entry = config.entry(category)
            .or_insert_with(|| serde_json::json!({}));
        
        if let Some(obj) = entry.as_object_mut() {
            obj.insert(setting.key.clone(), setting.value.clone());
        }
    }
    
    // Add counts
    let email_templates: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM email_templates")
        .fetch_one(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    
    let sms_templates: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM sms_templates")
        .fetch_one(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    
    let payment_gateways: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM payment_gateways WHERE is_active = true")
        .fetch_one(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    
    Ok(Json(serde_json::json!({
        "settings": config,
        "summary": {
            "email_templates": email_templates,
            "sms_templates": sms_templates,
            "active_payment_gateways": payment_gateways
        }
    })))
}
