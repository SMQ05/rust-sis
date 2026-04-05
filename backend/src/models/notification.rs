use chrono::NaiveDateTime;
use serde::{Deserialize, Serialize};
use sqlx::FromRow;
use uuid::Uuid;

/// Notification categories for classification and filtering.
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "lowercase")]
pub enum NotificationCategory {
    Attendance,
    Assignment,
    Fee,
    Event,
    Health,
    Transport,
    Manual,
}

impl NotificationCategory {
    pub fn as_str(&self) -> &'static str {
        match self {
            Self::Attendance => "attendance",
            Self::Assignment => "assignment",
            Self::Fee => "fee",
            Self::Event => "event",
            Self::Health => "health",
            Self::Transport => "transport",
            Self::Manual => "manual",
        }
    }
}

/// Priority levels for notifications.
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "lowercase")]
pub enum NotificationPriority {
    Normal,
    Urgent,
}

impl NotificationPriority {
    pub fn as_str(&self) -> &'static str {
        match self {
            Self::Normal => "normal",
            Self::Urgent => "urgent",
        }
    }
}

/// Source of the notification (system-generated or manually sent).
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "lowercase")]
pub enum NotificationSource {
    System,
    Manual,
}

impl NotificationSource {
    pub fn as_str(&self) -> &'static str {
        match self {
            Self::System => "system",
            Self::Manual => "manual",
        }
    }
}

/// A notification record stored in the database.
#[derive(Debug, Serialize, Deserialize, FromRow, Clone)]
pub struct Notification {
    pub id: Uuid,
    pub tenant_id: Uuid,
    pub user_id: Uuid,
    pub title: String,
    pub body: String,
    pub category: String,
    pub priority: String,
    pub deep_link: Option<String>,
    pub related_id: Option<Uuid>,
    pub source: String,
    pub created_by: Option<Uuid>,
    pub channels_sent: serde_json::Value,
    pub delivered_at: Option<NaiveDateTime>,
    pub failed_at: Option<NaiveDateTime>,
    pub read_at: Option<NaiveDateTime>,
    pub created_at: NaiveDateTime,
}

/// Parameters for creating a new notification.
#[derive(Debug, Deserialize)]
pub struct CreateNotification {
    pub tenant_id: Uuid,
    pub user_id: Uuid,
    pub title: String,
    pub body: String,
    pub category: NotificationCategory,
    pub priority: NotificationPriority,
    pub deep_link: Option<String>,
    pub related_id: Option<Uuid>,
    pub source: NotificationSource,
    pub created_by: Option<Uuid>,
}

/// Per-user notification preferences.
#[derive(Debug, Serialize, Deserialize, FromRow, Clone)]
pub struct NotificationPreference {
    pub id: Uuid,
    pub tenant_id: Uuid,
    pub user_id: Uuid,
    pub push_enabled: bool,
    pub email_enabled: bool,
    pub sms_enabled: bool,
    pub whatsapp_enabled: bool,
    pub attendance_enabled: bool,
    pub assignment_enabled: bool,
    pub fee_enabled: bool,
    pub event_enabled: bool,
    pub health_enabled: bool,
    pub transport_enabled: bool,
    pub quiet_start: Option<chrono::NaiveTime>,
    pub quiet_end: Option<chrono::NaiveTime>,
    pub created_at: NaiveDateTime,
    pub updated_at: NaiveDateTime,
}
