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
pub struct Student {
    pub id: Uuid,
    pub tenant_id: Uuid,
    pub user_id: Option<Uuid>,
    pub student_number: String,
    pub first_name: String,
    pub last_name: String,
    pub date_of_birth: Option<chrono::NaiveDate>,
    pub gender: Option<String>,
    pub grade_level: String,
    pub section: Option<String>,
    pub enrollment_status: String,
    pub guardian_name: Option<String>,
    pub guardian_phone: Option<String>,
    pub guardian_email: Option<String>,
    pub address: Option<String>,
    pub medical_notes: Option<String>,
    pub created_at: NaiveDateTime,
    pub updated_at: NaiveDateTime,
}

#[derive(Debug, Deserialize, Validate)]
pub struct CreateStudentRequest {
    #[validate(length(min = 1, max = 50))]
    pub student_number: String,
    #[validate(length(min = 1, max = 100))]
    pub first_name: String,
    #[validate(length(min = 1, max = 100))]
    pub last_name: String,
    pub date_of_birth: Option<String>,
    pub gender: Option<String>,
    pub grade_level: String,
    pub section: Option<String>,
    pub guardian_name: Option<String>,
    pub guardian_phone: Option<String>,
    pub guardian_email: Option<String>,
    pub address: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct StudentQuery {
    pub page: Option<i64>,
    pub per_page: Option<i64>,
    pub grade_level: Option<String>,
    pub search: Option<String>,
}

#[derive(Debug, Serialize)]
pub struct PaginatedStudents {
    pub data: Vec<Student>,
    pub total: i64,
    pub page: i64,
    pub per_page: i64,
}

/// GET /api/v1/students - List students with pagination and filtering.
pub async fn list_students(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Query(query): Query<StudentQuery>,
) -> Result<Json<PaginatedStudents>, StatusCode> {
    let page = query.page.unwrap_or(1).max(1);
    let per_page = query.per_page.unwrap_or(25).clamp(1, 100);
    let offset = (page - 1) * per_page;
    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    // Set RLS context for this query
    sqlx::query("SELECT set_config('app.tenant_id', $1::text, true)")
        .bind(tenant_id.to_string())
        .execute(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    let total: i64 =
        sqlx::query_scalar::<_, Option<i64>>("SELECT COUNT(*) FROM students WHERE tenant_id = $1")
            .bind(tenant_id)
            .fetch_one(&state.db)
            .await
            .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
            .unwrap_or(0);

    let students = sqlx::query_as::<_, Student>(
        "SELECT * FROM students WHERE tenant_id = $1 ORDER BY last_name, first_name LIMIT $2 OFFSET $3"
    )
    .bind(tenant_id)
    .bind(per_page)
    .bind(offset)
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(PaginatedStudents {
        data: students,
        total,
        page,
        per_page,
    }))
}

/// POST /api/v1/students - Create a new student record.
pub async fn create_student(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(payload): Json<CreateStudentRequest>,
) -> Result<(StatusCode, Json<Student>), StatusCode> {
    payload.validate().map_err(|_| StatusCode::BAD_REQUEST)?;
    let tenant_id: Uuid = auth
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
           (id, tenant_id, student_number, first_name, last_name, date_of_birth, gender,
            grade_level, section, enrollment_status, guardian_name, guardian_phone, guardian_email, address)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 'active', $10, $11, $12, $13)
           RETURNING *"#,
    )
    .bind(student_id)
    .bind(tenant_id)
    .bind(&payload.student_number)
    .bind(&payload.first_name)
    .bind(&payload.last_name)
    .bind(dob)
    .bind(&payload.gender)
    .bind(&payload.grade_level)
    .bind(&payload.section)
    .bind(&payload.guardian_name)
    .bind(&payload.guardian_phone)
    .bind(&payload.guardian_email)
    .bind(&payload.address)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok((StatusCode::CREATED, Json(student)))
}

/// GET /api/v1/students/:id - Get a single student by ID.
pub async fn get_student(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(student_id): Path<Uuid>,
) -> Result<Json<Student>, StatusCode> {
    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let student =
        sqlx::query_as::<_, Student>("SELECT * FROM students WHERE id = $1 AND tenant_id = $2")
            .bind(student_id)
            .bind(tenant_id)
            .fetch_optional(&state.db)
            .await
            .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
            .ok_or(StatusCode::NOT_FOUND)?;

    Ok(Json(student))
}
