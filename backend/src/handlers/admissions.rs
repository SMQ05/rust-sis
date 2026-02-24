use axum::{
    Extension, Json,
    extract::{Path, Query, State},
    http::StatusCode,
};
use chrono::NaiveDateTime;
use serde::{Deserialize, Serialize};
use sqlx::FromRow;
use std::sync::Arc;
use uuid::Uuid;
use validator::Validate;

use crate::AppState;
use crate::middleware::auth::AuthUser;

#[derive(Debug, Serialize, Deserialize, FromRow)]
pub struct Application {
    pub id: Uuid,
    pub tenant_id: Uuid,
    pub student_first_name: String,
    pub student_last_name: String,
    pub parent_name: String,
    pub parent_email: String,
    pub parent_phone: Option<String>,
    pub grade_applying: String,
    pub previous_school: Option<String>,
    pub source: String,
    pub stage: String,
    pub priority: String,
    pub assigned_to: Option<Uuid>,
    pub documents_complete: bool,
    pub fee_paid: bool,
    pub notes: Option<String>,
    pub created_at: NaiveDateTime,
    pub updated_at: NaiveDateTime,
}

#[derive(Debug, Deserialize, Validate)]
pub struct CreateApplicationRequest {
    #[validate(length(min = 1, max = 100))]
    pub student_first_name: String,
    #[validate(length(min = 1, max = 100))]
    pub student_last_name: String,
    #[validate(length(min = 1))]
    pub parent_name: String,
    #[validate(email)]
    pub parent_email: String,
    pub parent_phone: Option<String>,
    pub grade_applying: String,
    pub previous_school: Option<String>,
    pub source: Option<String>,
    pub notes: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct ApplicationQuery {
    pub stage: Option<String>,
    pub page: Option<i64>,
    pub per_page: Option<i64>,
}

#[derive(Debug, Deserialize)]
pub struct UpdateStageRequest {
    pub stage: String,
    pub notes: Option<String>,
}

/// GET /api/v1/admissions/applications - List admission applications.
pub async fn list_applications(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Query(query): Query<ApplicationQuery>,
) -> Result<Json<Vec<Application>>, StatusCode> {
    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;
    let limit = query.per_page.unwrap_or(50).clamp(1, 100);

    let apps = sqlx::query_as::<_, Application>(
        "SELECT * FROM applications WHERE tenant_id = $1 ORDER BY created_at DESC LIMIT $2",
    )
    .bind(tenant_id)
    .bind(limit)
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(apps))
}

/// POST /api/v1/admissions/applications - Create a new application.
pub async fn create_application(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(payload): Json<CreateApplicationRequest>,
) -> Result<(StatusCode, Json<Application>), StatusCode> {
    payload.validate().map_err(|_| StatusCode::BAD_REQUEST)?;
    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let app = sqlx::query_as::<_, Application>(
        r#"INSERT INTO applications
           (id, tenant_id, student_first_name, student_last_name, parent_name, parent_email,
            parent_phone, grade_applying, previous_school, source, stage, priority, documents_complete, fee_paid, notes)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, 'submitted', 'normal', false, false, $11)
           RETURNING *"#,
    )
    .bind(Uuid::new_v4())
    .bind(tenant_id)
    .bind(&payload.student_first_name)
    .bind(&payload.student_last_name)
    .bind(&payload.parent_name)
    .bind(&payload.parent_email)
    .bind(&payload.parent_phone)
    .bind(&payload.grade_applying)
    .bind(&payload.previous_school)
    .bind(payload.source.as_deref().unwrap_or("website"))
    .bind(&payload.notes)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok((StatusCode::CREATED, Json(app)))
}

/// PUT /api/v1/admissions/applications/:id/stage - Update application stage.
pub async fn update_application_stage(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(app_id): Path<Uuid>,
    Json(payload): Json<UpdateStageRequest>,
) -> Result<Json<Application>, StatusCode> {
    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let app = sqlx::query_as::<_, Application>(
        "UPDATE applications SET stage = $1, notes = COALESCE($2, notes), updated_at = NOW() WHERE id = $3 AND tenant_id = $4 RETURNING *",
    )
    .bind(&payload.stage)
    .bind(&payload.notes)
    .bind(app_id)
    .bind(tenant_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    Ok(Json(app))
}

/// GET /api/v1/admissions/stats - Get admissions statistics.
pub async fn admissions_stats(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let total: i64 = sqlx::query_scalar::<_, Option<i64>>("SELECT COUNT(*) FROM applications WHERE tenant_id = $1")
        .bind(tenant_id)
        .fetch_one(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
        .unwrap_or(0);

    let by_stage: Vec<(String, i64)> = sqlx::query_as(
        "SELECT stage, COUNT(*) as cnt FROM applications WHERE tenant_id = $1 GROUP BY stage",
    )
    .bind(tenant_id)
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    let stages: serde_json::Value = by_stage
        .iter()
        .map(|(s, c)| serde_json::json!({"stage": s, "count": c}))
        .collect();

    Ok(Json(serde_json::json!({
        "total_applications": total,
        "by_stage": stages,
    })))
}
