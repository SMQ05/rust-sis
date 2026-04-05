use axum::{
    Extension, Json,
    extract::{Path, Query, State},
    http::StatusCode,
};
use serde::{Deserialize, Serialize};
use sqlx::FromRow;
use std::sync::Arc;
use uuid::Uuid;

use crate::AppState;
use crate::middleware::auth::AuthUser;

#[derive(Debug, Serialize, Deserialize, FromRow)]
pub struct Student {
    pub id: Uuid,
    pub school_id: Uuid,
    pub user_id: Option<Uuid>,
    pub admission_number: String,
    pub first_name: String,
    pub last_name: String,
    pub date_of_birth: Option<chrono::NaiveDate>,
    pub gender: Option<String>,
    pub status: String,
    pub created_at: chrono::DateTime<chrono::Utc>,
    pub updated_at: chrono::DateTime<chrono::Utc>,
}

#[derive(Debug, Deserialize)]
pub struct CreateStudentRequest {
    pub admission_number: String,
    pub first_name: String,
    pub last_name: String,
    pub date_of_birth: Option<String>,
    pub gender: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct StudentQuery {
    pub page: Option<i64>,
    pub per_page: Option<i64>,
    pub status: Option<String>,
    pub search: Option<String>,
}

#[derive(Debug, Serialize)]
pub struct PaginatedStudents {
    pub data: Vec<Student>,
    pub total: i64,
    pub page: i64,
    pub per_page: i64,
}

/// GET /students - List students with pagination and filtering.
pub async fn list_students(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Query(query): Query<StudentQuery>,
) -> Result<Json<PaginatedStudents>, StatusCode> {
    let page = query.page.unwrap_or(1).max(1);
    let per_page = query.per_page.unwrap_or(25).clamp(1, 100);
    let offset = (page - 1) * per_page;
    let school_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let total: i64 =
        sqlx::query_scalar::<_, Option<i64>>("SELECT COUNT(*) FROM students WHERE school_id = $1")
            .bind(school_id)
            .fetch_one(&state.db)
            .await
            .map_err(|e| {
                tracing::error!("Failed to count students: {}", e);
                StatusCode::INTERNAL_SERVER_ERROR
            })?
            .unwrap_or(0);

    let students = sqlx::query_as::<_, Student>(
        "SELECT id, school_id, user_id, admission_number, first_name, last_name, date_of_birth, gender, status, created_at, updated_at FROM students WHERE school_id = $1 ORDER BY last_name, first_name LIMIT $2 OFFSET $3"
    )
    .bind(school_id)
    .bind(per_page)
    .bind(offset)
    .fetch_all(&state.db)
    .await
    .map_err(|e| {
        tracing::error!("Failed to list students: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    Ok(Json(PaginatedStudents {
        data: students,
        total,
        page,
        per_page,
    }))
}

/// POST /students - Create a new student record.
pub async fn create_student(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(payload): Json<CreateStudentRequest>,
) -> Result<(StatusCode, Json<Student>), StatusCode> {
    let school_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;
    let student_id = Uuid::new_v4();

    let dob = payload
        .date_of_birth
        .as_deref()
        .and_then(|d| chrono::NaiveDate::parse_from_str(d, "%Y-%m-%d").ok());

    let student = sqlx::query_as::<_, Student>(
        r#"INSERT INTO students
           (id, school_id, admission_number, first_name, last_name, date_of_birth, gender, status)
           VALUES ($1, $2, $3, $4, $5, $6, $7, 'active')
           RETURNING id, school_id, user_id, admission_number, first_name, last_name, date_of_birth, gender, status, created_at, updated_at"#,
    )
    .bind(student_id)
    .bind(school_id)
    .bind(&payload.admission_number)
    .bind(&payload.first_name)
    .bind(&payload.last_name)
    .bind(dob)
    .bind(&payload.gender)
    .fetch_one(&state.db)
    .await
    .map_err(|e| {
        tracing::error!("Failed to create student: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    Ok((StatusCode::CREATED, Json(student)))
}

/// GET /students/:id - Get a single student by ID.
pub async fn get_student(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(student_id): Path<Uuid>,
) -> Result<Json<Student>, StatusCode> {
    let school_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let student = sqlx::query_as::<_, Student>(
        "SELECT id, school_id, user_id, admission_number, first_name, last_name, date_of_birth, gender, status, created_at, updated_at FROM students WHERE id = $1 AND school_id = $2"
    )
    .bind(student_id)
    .bind(school_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|e| {
        tracing::error!("Failed to get student: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?
    .ok_or(StatusCode::NOT_FOUND)?;

    Ok(Json(student))
}

/// PUT /students/:id - Update student
pub async fn update_student(
    State(_state): State<Arc<AppState>>,
    Extension(_auth): Extension<AuthUser>,
    Path(_student_id): Path<Uuid>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    Ok(Json(serde_json::json!({"message": "Update endpoint - not yet implemented"})))
}

/// DELETE /students/:id - Delete student
pub async fn delete_student(
    State(_state): State<Arc<AppState>>,
    Extension(_auth): Extension<AuthUser>,
    Path(_student_id): Path<Uuid>,
) -> Result<StatusCode, StatusCode> {
    Ok(StatusCode::NO_CONTENT)
}

/// POST /students/:id/parents - Link parent to student
pub async fn link_parent(
    State(_state): State<Arc<AppState>>,
    Extension(_auth): Extension<AuthUser>,
    Path(_student_id): Path<Uuid>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    Ok(Json(serde_json::json!({"message": "Link parent - not yet implemented"})))
}

/// POST /students/:id/promote - Promote student
pub async fn promote_student(
    State(_state): State<Arc<AppState>>,
    Extension(_auth): Extension<AuthUser>,
    Path(_student_id): Path<Uuid>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    Ok(Json(serde_json::json!({"message": "Promote student - not yet implemented"})))
}
