//! IoT & Biometrics - Stub Implementation
use axum::{extract::{Path, Query, State}, http::StatusCode, Extension, Json};
use serde::{Deserialize, Serialize};
use std::sync::Arc;
use uuid::Uuid;

use crate::{middleware::auth::AuthUser, AppState};

#[derive(Debug, Serialize)]
pub struct IoTDevice { pub id: Uuid, pub device_name: String }

#[derive(Debug, Serialize)]
pub struct BiometricTemplate { pub id: Uuid, pub user_id: Uuid }

pub async fn list_devices(
    State(_state): State<Arc<AppState>>,
    Extension(_auth): Extension<AuthUser>,
) -> Result<Json<Vec<IoTDevice>>, StatusCode> {
    Ok(Json(vec![]))
}

pub async fn create_device(
    State(_state): State<Arc<AppState>>,
    Extension(_auth): Extension<AuthUser>,
    Json(_req): Json<serde_json::Value>,
) -> Result<Json<IoTDevice>, StatusCode> {
    Ok(Json(IoTDevice { id: Uuid::new_v4(), device_name: "Stub".to_string() }))
}

pub async fn register_biometric(
    State(_state): State<Arc<AppState>>,
    Extension(_auth): Extension<AuthUser>,
    Json(_req): Json<serde_json::Value>,
) -> Result<Json<BiometricTemplate>, StatusCode> {
    Ok(Json(BiometricTemplate { id: Uuid::new_v4(), user_id: Uuid::new_v4() }))
}

pub async fn verify_biometric(
    State(_state): State<Arc<AppState>>,
    Json(_req): Json<serde_json::Value>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    Ok(Json(serde_json::json!({ "verified": true })))
}
