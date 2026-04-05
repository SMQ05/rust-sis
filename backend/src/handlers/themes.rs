//! Themes - Stub Implementation
use axum::{extract::{Path, Query, State}, http::StatusCode, Extension, Json};
use serde::{Deserialize, Serialize};
use std::sync::Arc;
use uuid::Uuid;

use crate::{middleware::auth::AuthUser, AppState};

#[derive(Debug, Serialize)]
pub struct Theme { pub id: Uuid, pub name: String }

pub async fn list_themes(
    State(_state): State<Arc<AppState>>,
    Extension(_auth): Extension<AuthUser>,
) -> Result<Json<Vec<Theme>>, StatusCode> {
    Ok(Json(vec![]))
}

pub async fn get_active_theme(
    State(_state): State<Arc<AppState>>,
    Extension(_auth): Extension<AuthUser>,
) -> Result<Json<Theme>, StatusCode> {
    Ok(Json(Theme { id: Uuid::new_v4(), name: "Default".to_string() }))
}

pub async fn create_theme(
    State(_state): State<Arc<AppState>>,
    Extension(_auth): Extension<AuthUser>,
    Json(_req): Json<serde_json::Value>,
) -> Result<Json<Theme>, StatusCode> {
    Ok(Json(Theme { id: Uuid::new_v4(), name: "Stub".to_string() }))
}

pub async fn update_theme(
    State(_state): State<Arc<AppState>>,
    Extension(_auth): Extension<AuthUser>,
    Path(_id): Path<Uuid>,
    Json(_req): Json<serde_json::Value>,
) -> Result<Json<Theme>, StatusCode> {
    Ok(Json(Theme { id: Uuid::new_v4(), name: "Stub".to_string() }))
}

pub async fn delete_theme(
    State(_state): State<Arc<AppState>>,
    Extension(_auth): Extension<AuthUser>,
    Path(_id): Path<Uuid>,
) -> Result<StatusCode, StatusCode> {
    Ok(StatusCode::NO_CONTENT)
}

pub async fn activate_theme(
    State(_state): State<Arc<AppState>>,
    Extension(_auth): Extension<AuthUser>,
    Path(_id): Path<Uuid>,
) -> Result<Json<Theme>, StatusCode> {
    Ok(Json(Theme { id: Uuid::new_v4(), name: "Stub".to_string() }))
}
