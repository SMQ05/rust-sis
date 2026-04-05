//! Exam Planning - Stub Implementation
use axum::{extract::{Path, Query, State}, http::StatusCode, Extension, Json};
use serde::{Deserialize, Serialize};
use std::sync::Arc;
use uuid::Uuid;

use crate::{middleware::auth::AuthUser, AppState};

#[derive(Debug, Serialize)]
pub struct AdmitCardTemplate { pub id: Uuid, pub name: String }

#[derive(Debug, Serialize)]
pub struct AdmitCard { pub id: Uuid, pub card_number: String }

#[derive(Debug, Serialize)]
pub struct ExamRoom { pub id: Uuid, pub name: String }

#[derive(Debug, Serialize)]
pub struct ExamSeatPlan { pub id: Uuid, pub exam_id: Uuid }

pub async fn list_admit_card_templates(
    State(_state): State<Arc<AppState>>,
    Extension(_auth): Extension<AuthUser>,
) -> Result<Json<Vec<AdmitCardTemplate>>, StatusCode> {
    Ok(Json(vec![]))
}

pub async fn create_admit_card_template(
    State(_state): State<Arc<AppState>>,
    Extension(_auth): Extension<AuthUser>,
    Json(_req): Json<serde_json::Value>,
) -> Result<Json<AdmitCardTemplate>, StatusCode> {
    Ok(Json(AdmitCardTemplate { id: Uuid::new_v4(), name: "Stub".to_string() }))
}

pub async fn list_admit_cards(
    State(_state): State<Arc<AppState>>,
    Extension(_auth): Extension<AuthUser>,
) -> Result<Json<Vec<AdmitCard>>, StatusCode> {
    Ok(Json(vec![]))
}

pub async fn generate_admit_cards(
    State(_state): State<Arc<AppState>>,
    Extension(_auth): Extension<AuthUser>,
    Json(_req): Json<serde_json::Value>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    Ok(Json(serde_json::json!({ "status": "generated" })))
}

pub async fn list_exam_rooms(
    State(_state): State<Arc<AppState>>,
    Extension(_auth): Extension<AuthUser>,
) -> Result<Json<Vec<ExamRoom>>, StatusCode> {
    Ok(Json(vec![]))
}

pub async fn create_exam_room(
    State(_state): State<Arc<AppState>>,
    Extension(_auth): Extension<AuthUser>,
    Json(_req): Json<serde_json::Value>,
) -> Result<Json<ExamRoom>, StatusCode> {
    Ok(Json(ExamRoom { id: Uuid::new_v4(), name: "Stub".to_string() }))
}

pub async fn list_seat_plans(
    State(_state): State<Arc<AppState>>,
    Extension(_auth): Extension<AuthUser>,
) -> Result<Json<Vec<ExamSeatPlan>>, StatusCode> {
    Ok(Json(vec![]))
}

pub async fn create_seat_plan(
    State(_state): State<Arc<AppState>>,
    Extension(_auth): Extension<AuthUser>,
    Json(_req): Json<serde_json::Value>,
) -> Result<Json<ExamSeatPlan>, StatusCode> {
    Ok(Json(ExamSeatPlan { id: Uuid::new_v4(), exam_id: Uuid::new_v4() }))
}
