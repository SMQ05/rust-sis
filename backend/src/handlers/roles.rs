use axum::{
    Extension, Json,
    extract::{Query, State},
    http::StatusCode,
};
use serde::{Deserialize, Serialize};
use std::sync::Arc;
use uuid::Uuid;

use crate::AppState;
use crate::middleware::auth::AuthUser;

/// GET /api/v1/roles - List available roles.
pub async fn list_roles(
    Extension(_auth): Extension<AuthUser>,
) -> Result<Json<Vec<serde_json::Value>>, StatusCode> {
    let roles: Vec<serde_json::Value> = crate::models::user::ROLES
        .iter()
        .map(|r| {
            serde_json::json!({
                "role": r,
                "display_name": r.replace('_', " "),
            })
        })
        .collect();
    Ok(Json(roles))
}

/// GET /api/v1/roles/permissions - Get RBAC permission matrix.
pub async fn permission_matrix(
    Extension(_auth): Extension<AuthUser>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    Ok(Json(serde_json::json!({
        "admin": {
            "students": ["read", "write", "delete"],
            "courses": ["read", "write", "delete"],
            "attendance": ["read", "write"],
            "grades": ["read", "write"],
            "finance": ["read", "write"],
            "health": ["read", "write"],
            "library": ["read", "write"],
            "transport": ["read", "write"],
            "hr": ["read", "write"],
            "admissions": ["read", "write"],
            "audit": ["read"],
            "settings": ["read", "write"],
        },
        "teacher": {
            "students": ["read"],
            "courses": ["read", "write"],
            "attendance": ["read", "write"],
            "grades": ["read", "write"],
        },
        "student": {
            "courses": ["read"],
            "attendance": ["read"],
            "grades": ["read"],
            "library": ["read"],
        },
        "parent": {
            "students": ["read"],
            "attendance": ["read"],
            "grades": ["read"],
            "finance": ["read"],
        },
        "registrar": {
            "students": ["read", "write"],
            "courses": ["read", "write"],
            "grades": ["read", "write"],
            "admissions": ["read", "write"],
        },
        "bursar": {
            "finance": ["read", "write"],
            "students": ["read"],
        },
        "nurse": {
            "health": ["read", "write"],
            "students": ["read"],
        },
        "counselor": {
            "students": ["read"],
            "grades": ["read"],
            "health": ["read"],
        },
        "transport_manager": {
            "transport": ["read", "write"],
            "students": ["read"],
        },
        "hr_manager": {
            "hr": ["read", "write"],
        },
        "attendance_clerk": {
            "attendance": ["read", "write"],
            "students": ["read"],
        },
        "librarian": {
            "library": ["read", "write"],
        },
        "cafeteria_manager": {
            "cafeteria": ["read", "write"],
        },
    })))
}
