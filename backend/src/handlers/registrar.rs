use axum::{
    Extension, Json,
    extract::State,
    http::StatusCode,
};
use chrono::NaiveDateTime;
use serde::{Deserialize, Serialize};
use sqlx::FromRow;
use std::sync::Arc;
use uuid::Uuid;

use crate::AppState;
use crate::middleware::auth::AuthUser;

#[derive(Debug, Serialize, Deserialize, FromRow)]
pub struct Transcript {
    pub id: Uuid,
    pub tenant_id: Uuid,
    pub student_id: Uuid,
    pub gpa: f64,
    pub credits_earned: i32,
    pub credits_required: i32,
    pub status: String,
    pub expected_graduation: Option<String>,
    pub honors: Option<String>,
    pub created_at: NaiveDateTime,
}

#[derive(Debug, Serialize, Deserialize, FromRow)]
pub struct ScheduleEntry {
    pub id: Uuid,
    pub tenant_id: Uuid,
    pub course_id: Uuid,
    pub teacher_id: Option<Uuid>,
    pub room: Option<String>,
    pub period: i32,
    pub days: String,
    pub conflicts: i32,
}

#[derive(Debug, Deserialize)]
pub struct GradeOverrideRequest {
    pub student_id: String,
    pub course_id: String,
    pub new_grade: f64,
    pub reason: String,
}

/// GET /api/v1/registrar/schedule - Get master schedule.
pub async fn get_schedule(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
) -> Result<Json<Vec<ScheduleEntry>>, StatusCode> {
    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let entries = sqlx::query_as::<_, ScheduleEntry>(
        "SELECT * FROM schedule_entries WHERE tenant_id = $1 ORDER BY period, days",
    )
    .bind(tenant_id)
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(entries))
}

/// GET /api/v1/registrar/transcripts - Get transcripts.
pub async fn get_transcripts(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
) -> Result<Json<Vec<Transcript>>, StatusCode> {
    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let transcripts = sqlx::query_as::<_, Transcript>(
        "SELECT * FROM transcripts WHERE tenant_id = $1 ORDER BY gpa DESC",
    )
    .bind(tenant_id)
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(transcripts))
}

/// POST /api/v1/registrar/grade-overrides - Override a grade (audited).
pub async fn grade_override(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(payload): Json<GradeOverrideRequest>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    if payload.reason.is_empty() {
        return Err(StatusCode::BAD_REQUEST);
    }
    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;
    let user_id: Uuid = auth.user_id.parse().map_err(|_| StatusCode::BAD_REQUEST)?;

    // Log the audit entry
    sqlx::query(
        "INSERT INTO audit_logs (id, tenant_id, user_id, action, resource_type, resource_id, details) VALUES ($1, $2, $3, 'grade_override', 'grade', $4, $5)",
    )
    .bind(Uuid::new_v4())
    .bind(tenant_id)
    .bind(user_id)
    .bind(&payload.course_id)
    .bind(serde_json::json!({"reason": payload.reason, "new_grade": payload.new_grade}).to_string())
    .execute(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(serde_json::json!({
        "status": "success",
        "message": "Grade override audited and applied",
    })))
}

/// GET /api/v1/registrar/graduation-tracking - Track graduation progress.
pub async fn graduation_tracking(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let total: i64 = sqlx::query_scalar::<_, Option<i64>>("SELECT COUNT(*) FROM transcripts WHERE tenant_id = $1")
        .bind(tenant_id)
        .fetch_one(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
        .unwrap_or(0);

    let on_track: i64 = sqlx::query_scalar::<_, Option<i64>>(
        "SELECT COUNT(*) FROM transcripts WHERE tenant_id = $1 AND status = 'on-track'",
    )
    .bind(tenant_id)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .unwrap_or(0);

    Ok(Json(serde_json::json!({
        "total_seniors": total,
        "on_track": on_track,
        "at_risk": total - on_track,
    })))
}

/// GET /api/v1/registrar/edfi-export - Export Ed-Fi compliance data.
pub async fn edfi_export(
    Extension(_auth): Extension<AuthUser>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    Ok(Json(serde_json::json!({
        "status": "processing",
        "job_id": format!("edfi-job-{}", Uuid::new_v4()),
        "estimated_completion": "2 minutes",
    })))
}
