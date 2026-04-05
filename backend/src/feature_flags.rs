use anyhow::Result;
use redis::AsyncCommands;

/// Feature flag names used throughout the application.
pub mod flags {
    pub const ADMISSIONS_KANBAN: &str = "feature:admissions_kanban";
    pub const AI_INSIGHTS: &str = "feature:ai_insights";
    pub const REAL_TIME_ATTENDANCE: &str = "feature:realtime_attendance";
    pub const VIDEO_CONFERENCING: &str = "feature:video_conferencing";
    pub const LMS_INTEGRATION: &str = "feature:lms_integration";
    pub const OCR_PROCESSING: &str = "feature:ocr_processing";
    pub const OFFLINE_MODE: &str = "feature:offline_mode";
    pub const STRIPE_PAYMENTS: &str = "feature:stripe_payments";
    pub const WHATSAPP_NOTIFICATIONS: &str = "feature:whatsapp_notifications";
    pub const PREDICTIVE_ANALYTICS: &str = "feature:predictive_analytics";
}

/// Check if a feature flag is enabled for a tenant.
pub async fn is_enabled(
    redis: &mut redis::aio::ConnectionManager,
    tenant_id: &str,
    flag: &str,
) -> Result<bool> {
    // Check tenant-specific flag first, then global fallback
    let tenant_key = format!("{flag}:{tenant_id}");
    let value: Option<String> = redis.get(&tenant_key).await.ok().flatten();

    if let Some(v) = value {
        return Ok(v == "true" || v == "1");
    }

    // Fall back to global flag
    let global: Option<String> = redis.get(flag).await.ok().flatten();
    Ok(global.is_some_and(|v| v == "true" || v == "1"))
}

/// Enable a feature flag globally or for a specific tenant.
pub async fn set_flag(
    redis: &mut redis::aio::ConnectionManager,
    flag: &str,
    tenant_id: Option<&str>,
    enabled: bool,
) -> Result<()> {
    let key = match tenant_id {
        Some(tid) => format!("{flag}:{tid}"),
        None => flag.to_string(),
    };
    let _: () = redis
        .set(&key, if enabled { "true" } else { "false" })
        .await?;
    Ok(())
}
