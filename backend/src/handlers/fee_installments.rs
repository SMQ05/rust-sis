//! Fee Installments - Stub Implementation
use axum::{extract::{Path, Query, State}, http::StatusCode, Extension, Json};
use serde::{Deserialize, Serialize};
use std::sync::Arc;
use uuid::Uuid;

use crate::{middleware::auth::AuthUser, AppState};

#[derive(Debug, Serialize)]
pub struct InstallmentPlan { pub id: Uuid, pub name: String }

#[derive(Debug, Serialize)]
pub struct CarryForward { pub id: Uuid, pub amount: f64 }

pub async fn list_installment_plans(
    State(_state): State<Arc<AppState>>,
    Extension(_auth): Extension<AuthUser>,
) -> Result<Json<Vec<InstallmentPlan>>, StatusCode> {
    Ok(Json(vec![]))
}

pub async fn create_installment_plan(
    State(_state): State<Arc<AppState>>,
    Extension(_auth): Extension<AuthUser>,
    Json(_req): Json<serde_json::Value>,
) -> Result<Json<InstallmentPlan>, StatusCode> {
    Ok(Json(InstallmentPlan { id: Uuid::new_v4(), name: "Stub".to_string() }))
}

pub async fn list_carry_forwards(
    State(_state): State<Arc<AppState>>,
    Extension(_auth): Extension<AuthUser>,
) -> Result<Json<Vec<CarryForward>>, StatusCode> {
    Ok(Json(vec![]))
}

pub async fn create_carry_forward(
    State(_state): State<Arc<AppState>>,
    Extension(_auth): Extension<AuthUser>,
    Json(_req): Json<serde_json::Value>,
) -> Result<Json<CarryForward>, StatusCode> {
    Ok(Json(CarryForward { id: Uuid::new_v4(), amount: 0.0 }))
}
