//! Push notification handling for SIS Tauri Desktop app.
//! Receives notifications via WebSocket from the SIS backend,
//! displays native Windows toast notifications, and handles deep linking.

use serde::{Deserialize, Serialize};

/// A notification received from the SIS backend via WebSocket.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SisNotification {
    pub id: String,
    pub title: String,
    pub body: String,
    pub category: String,
    pub priority: String,
    pub deep_link: Option<String>,
    pub created_at: String,
}

/// Stored FCM/push token for this device.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DeviceToken {
    pub token: String,
    pub registered_at: String,
    pub user_id: String,
}

/// Show a native OS notification using the Tauri notification plugin.
/// Falls back to a log if the notification cannot be shown.
pub fn show_native_notification(notification: &SisNotification) {
    // In production, this would use tauri-plugin-notification
    println!(
        "Native notification: [{}] {} - {}",
        notification.category, notification.title, notification.body
    );
}

/// Store the push token securely on disk for re-registration after restart.
pub fn store_push_token(token: &DeviceToken) -> Result<(), String> {
    // In production: use tauri-plugin-store or OS keychain
    println!("Push token stored for user {}", token.user_id);
    Ok(())
}

/// Get the stored push token, if any.
pub fn get_stored_token() -> Option<DeviceToken> {
    // In production: read from secure store
    None
}

/// Parse a deep link URL and extract the navigation route.
/// Strips the protocol prefix if present (e.g., sis://student/assignments/123).
pub fn parse_deep_link(url: &str) -> String {
    let path = url
        .strip_prefix("sis://")
        .or_else(|| url.strip_prefix("https://app.sis.com"))
        .unwrap_or(url);
    if path.starts_with('/') {
        path.to_string()
    } else {
        format!("/{}", path)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_parse_deep_link_with_protocol() {
        assert_eq!(
            parse_deep_link("sis://student/assignments/123"),
            "/student/assignments/123"
        );
    }

    #[test]
    fn test_parse_deep_link_with_https() {
        assert_eq!(
            parse_deep_link("https://app.sis.com/parent/payments/456"),
            "/parent/payments/456"
        );
    }

    #[test]
    fn test_parse_deep_link_plain_path() {
        assert_eq!(parse_deep_link("/teacher/class/1"), "/teacher/class/1");
    }
}
