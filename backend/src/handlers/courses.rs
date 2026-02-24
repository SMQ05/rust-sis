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
pub struct Course {
    pub id: Uuid,
    pub tenant_id: Uuid,
    pub code: String,
    pub name: String,
    pub description: Option<String>,
    pub teacher_id: Option<Uuid>,
    pub grade_level: String,
    pub subject: String,
    pub credits: f64,
    pub max_students: i32,
    pub schedule: Option<String>,
    pub room: Option<String>,
    pub is_active: bool,
    pub created_at: NaiveDateTime,
    pub updated_at: NaiveDateTime,
}

#[derive(Debug, Deserialize, Validate)]
pub struct CreateCourseRequest {
    #[validate(length(min = 1, max = 20))]
    pub code: String,
    #[validate(length(min = 1, max = 200))]
    pub name: String,
    pub description: Option<String>,
    pub teacher_id: Option<String>,
    pub grade_level: String,
    pub subject: String,
    pub credits: Option<f64>,
    pub max_students: Option<i32>,
    pub schedule: Option<String>,
    pub room: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct CourseQuery {
    pub grade_level: Option<String>,
    pub teacher_id: Option<String>,
    pub subject: Option<String>,
}

/// GET /api/v1/courses - List courses for the tenant.
pub async fn list_courses(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Query(_query): Query<CourseQuery>,
) -> Result<Json<Vec<Course>>, StatusCode> {
    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let courses = sqlx::query_as::<_, Course>(
        "SELECT * FROM courses WHERE tenant_id = $1 AND is_active = true ORDER BY name",
    )
    .bind(tenant_id)
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(courses))
}

/// POST /api/v1/courses - Create a new course.
pub async fn create_course(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(payload): Json<CreateCourseRequest>,
) -> Result<(StatusCode, Json<Course>), StatusCode> {
    payload.validate().map_err(|_| StatusCode::BAD_REQUEST)?;
    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;
    let teacher_id: Option<Uuid> = payload
        .teacher_id
        .as_deref()
        .map(|t| t.parse().map_err(|_| StatusCode::BAD_REQUEST))
        .transpose()?;

    let course = sqlx::query_as::<_, Course>(
        r#"INSERT INTO courses (id, tenant_id, code, name, description, teacher_id, grade_level, subject, credits, max_students, schedule, room, is_active)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, true)
           RETURNING *"#,
    )
    .bind(Uuid::new_v4())
    .bind(tenant_id)
    .bind(&payload.code)
    .bind(&payload.name)
    .bind(&payload.description)
    .bind(teacher_id)
    .bind(&payload.grade_level)
    .bind(&payload.subject)
    .bind(payload.credits.unwrap_or(1.0))
    .bind(payload.max_students.unwrap_or(30))
    .bind(&payload.schedule)
    .bind(&payload.room)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok((StatusCode::CREATED, Json(course)))
}

/// GET /api/v1/courses/:id - Get a single course.
pub async fn get_course(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(course_id): Path<Uuid>,
) -> Result<Json<Course>, StatusCode> {
    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let course =
        sqlx::query_as::<_, Course>("SELECT * FROM courses WHERE id = $1 AND tenant_id = $2")
            .bind(course_id)
            .bind(tenant_id)
            .fetch_optional(&state.db)
            .await
            .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
            .ok_or(StatusCode::NOT_FOUND)?;

    Ok(Json(course))
}
