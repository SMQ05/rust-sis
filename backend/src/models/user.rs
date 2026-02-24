use chrono::NaiveDateTime;
use serde::{Deserialize, Serialize};
use sqlx::FromRow;
use uuid::Uuid;

/// User entity supporting 13+ roles.
#[derive(Debug, Serialize, Deserialize, FromRow, Clone)]
pub struct User {
    pub id: Uuid,
    pub tenant_id: Uuid,
    pub email: String,
    pub password_hash: String,
    pub first_name: String,
    pub last_name: String,
    pub role: String,
    pub is_active: bool,
    pub mfa_enabled: bool,
    pub created_at: NaiveDateTime,
    pub updated_at: NaiveDateTime,
}

/// Roles supported by the system.
pub const ROLES: &[&str] = &[
    "super_admin",
    "admin",
    "teacher",
    "student",
    "parent",
    "registrar",
    "bursar",
    "nurse",
    "counselor",
    "transport_manager",
    "hr_manager",
    "attendance_clerk",
    "librarian",
    "cafeteria_manager",
];
