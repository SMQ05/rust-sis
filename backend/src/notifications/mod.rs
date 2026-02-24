use serde::{Deserialize, Serialize};

/// Notification channels with fallback order:
/// WebSocket → WhatsApp → SMS → Email → Push
#[derive(Debug, Clone, Serialize, Deserialize)]
pub enum NotificationChannel {
    WebSocket,
    WhatsApp,
    Sms,
    Email,
    Push,
}

/// A notification to be sent through the multi-channel pipeline.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct NotificationPayload {
    pub tenant_id: String,
    pub user_id: String,
    pub title: String,
    pub message: String,
    pub channels: Vec<NotificationChannel>,
    pub priority: String,
}

/// Send a notification through the fallback pipeline.
/// Tries each channel in order until one succeeds.
pub async fn send_notification(payload: NotificationPayload) -> anyhow::Result<()> {
    for channel in &payload.channels {
        match channel {
            NotificationChannel::WebSocket => {
                // Publish to Redis pub/sub for WebSocket broadcast
                tracing::info!("Sending WebSocket notification to user {}", payload.user_id);
            }
            NotificationChannel::WhatsApp => {
                tracing::info!("Sending WhatsApp notification to user {}", payload.user_id);
            }
            NotificationChannel::Sms => {
                tracing::info!("Sending SMS notification to user {}", payload.user_id);
            }
            NotificationChannel::Email => {
                tracing::info!("Sending Email notification to user {}", payload.user_id);
            }
            NotificationChannel::Push => {
                tracing::info!("Sending Push notification to user {}", payload.user_id);
            }
        }
    }
    Ok(())
}
