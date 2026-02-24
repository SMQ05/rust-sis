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
pub struct Grade {
    pub id: Uuid,
    pub tenant_id: Uuid,
    pub student_id: Uuid,
    pub course_id: Uuid,
    pub assignment_name: String,
    pub score: f64,
    pub max_score: f64,
    pub weight: f64,
    pub grade_type: String,
    pub comments: Option<String>,
    pub graded_by: Uuid,
    pub graded_at: NaiveDateTime,
    pub created_at: NaiveDateTime,
}

#[derive(Debug, Deserialize, Validate)]
pub struct CreateGradeRequest {
    pub student_id: String,
    pub course_id: String,
    #[validate(length(min = 1, max = 200))]
    pub assignment_name: String,
    #[validate(range(min = 0.0))]
    pub score: f64,
    #[validate(range(min = 0.1))]
    pub max_score: f64,
    pub weight: Option<f64>,
    pub grade_type: Option<String>,
    pub comments: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct GradeQuery {
    pub student_id: Option<String>,
    pub course_id: Option<String>,
}

/// GET /api/v1/grades - List grades for a student or course.
pub async fn list_grades(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Query(query): Query<GradeQuery>,
) -> Result<Json<Vec<Grade>>, StatusCode> {
    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let grades = sqlx::query_as::<_, Grade>(
        "SELECT * FROM grades WHERE tenant_id = $1 ORDER BY graded_at DESC LIMIT 100",
    )
    .bind(tenant_id)
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(grades))
}

/// POST /api/v1/grades - Create a new grade entry.
pub async fn create_grade(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(payload): Json<CreateGradeRequest>,
) -> Result<(StatusCode, Json<Grade>), StatusCode> {
    payload.validate().map_err(|_| StatusCode::BAD_REQUEST)?;
    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;
    let student_id: Uuid = payload
        .student_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;
    let course_id: Uuid = payload
        .course_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;
    let graded_by: Uuid = auth.user_id.parse().map_err(|_| StatusCode::BAD_REQUEST)?;

    let grade = sqlx::query_as::<_, Grade>(
        r#"INSERT INTO grades (id, tenant_id, student_id, course_id, assignment_name, score, max_score, weight, grade_type, comments, graded_by, graded_at)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, NOW())
           RETURNING *"#,
    )
    .bind(Uuid::new_v4())
    .bind(tenant_id)
    .bind(student_id)
    .bind(course_id)
    .bind(&payload.assignment_name)
    .bind(payload.score)
    .bind(payload.max_score)
    .bind(payload.weight.unwrap_or(1.0))
    .bind(payload.grade_type.as_deref().unwrap_or("assignment"))
    .bind(&payload.comments)
    .bind(graded_by)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok((StatusCode::CREATED, Json(grade)))
}
