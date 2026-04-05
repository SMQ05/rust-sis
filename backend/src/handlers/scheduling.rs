//! Scheduling - Stub Implementation
use axum::{extract::{Path, Query, State}, http::StatusCode, Extension, Json};
use serde::{Deserialize, Serialize};
use std::sync::Arc;
use uuid::Uuid;

use crate::{middleware::auth::AuthUser, AppState};

#[derive(Debug, Serialize)]
pub struct ClassTimetable { pub id: Uuid, pub class_id: Uuid }

#[derive(Debug, Serialize)]
pub struct ScheduleEntry { pub id: Uuid, pub day: String }

pub async fn list_timetables(
    State(_state): State<Arc<AppState>>,
    Extension(_auth): Extension<AuthUser>,
) -> Result<Json<Vec<ClassTimetable>>, StatusCode> {
    Ok(Json(vec![]))
}

pub async fn create_timetable(
    State(_state): State<Arc<AppState>>,
    Extension(_auth): Extension<AuthUser>,
    Json(_req): Json<serde_json::Value>,
) -> Result<Json<ClassTimetable>, StatusCode> {
    Ok(Json(ClassTimetable { id: Uuid::new_v4(), class_id: Uuid::new_v4() }))
}

pub async fn get_timetable(
    State(_state): State<Arc<AppState>>,
    Extension(_auth): Extension<AuthUser>,
    Path(_id): Path<Uuid>,
) -> Result<Json<ClassTimetable>, StatusCode> {
    Ok(Json(ClassTimetable { id: Uuid::new_v4(), class_id: Uuid::new_v4() }))
}

pub async fn update_timetable(
    State(_state): State<Arc<AppState>>,
    Extension(_auth): Extension<AuthUser>,
    Path(_id): Path<Uuid>,
    Json(_req): Json<serde_json::Value>,
) -> Result<Json<ClassTimetable>, StatusCode> {
    Ok(Json(ClassTimetable { id: Uuid::new_v4(), class_id: Uuid::new_v4() }))
}

pub async fn delete_timetable(
    State(_state): State<Arc<AppState>>,
    Extension(_auth): Extension<AuthUser>,
    Path(_id): Path<Uuid>,
) -> Result<StatusCode, StatusCode> {
    Ok(StatusCode::NO_CONTENT)
}

pub async fn list_schedule_entries(
    State(_state): State<Arc<AppState>>,
    Extension(_auth): Extension<AuthUser>,
    Path(_timetable_id): Path<Uuid>,
) -> Result<Json<Vec<ScheduleEntry>>, StatusCode> {
    Ok(Json(vec![]))
}
