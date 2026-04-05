//! Cloud Storage - Stub Implementation
use axum::{extract::{Path, Query, State}, http::StatusCode, Extension, Json};
use serde::{Deserialize, Serialize};
use std::sync::Arc;
use uuid::Uuid;

use crate::{middleware::auth::AuthUser, AppState};

#[derive(Debug, Serialize)]
pub struct StorageConfig { pub id: Uuid, pub provider: String }

#[derive(Debug, Serialize)]
pub struct UploadedFile { pub id: Uuid, pub file_name: String }

pub async fn list_configs(
    State(_state): State<Arc<AppState>>,
    Extension(_auth): Extension<AuthUser>,
) -> Result<Json<Vec<StorageConfig>>, StatusCode> {
    Ok(Json(vec![]))
}

pub async fn create_config(
    State(_state): State<Arc<AppState>>,
    Extension(_auth): Extension<AuthUser>,
    Json(_req): Json<serde_json::Value>,
) -> Result<Json<StorageConfig>, StatusCode> {
    Ok(Json(StorageConfig { id: Uuid::new_v4(), provider: "Stub".to_string() }))
}

pub async fn upload_file(
    State(_state): State<Arc<AppState>>,
    Extension(_auth): Extension<AuthUser>,
) -> Result<Json<UploadedFile>, StatusCode> {
    Ok(Json(UploadedFile { id: Uuid::new_v4(), file_name: "stub.txt".to_string() }))
}

pub async fn delete_file(
    State(_state): State<Arc<AppState>>,
    Extension(_auth): Extension<AuthUser>,
    Path(_id): Path<Uuid>,
) -> Result<StatusCode, StatusCode> {
    Ok(StatusCode::NO_CONTENT)
}
