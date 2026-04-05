use chrono::{DateTime, Utc};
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
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

/// Roles supported by the system.
pub const ROLES: &[&str] = &[
    "super_admin",
    "multi_campus_head",
    "institute_owner",
    "admin",
    "sub_admin",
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
    "exam_admin",
    "financial_admin",
];
