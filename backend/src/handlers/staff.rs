//! Staff Management Handlers

use axum::{
    extract::{State, Path, Query},
    http::StatusCode,
    Json,
};
use std::sync::Arc;
use uuid::Uuid;

use crate::{
    models::{
        Staff, StaffDetail, CreateStaffRequest, UpdateStaffRequest, StaffFilter, StaffStatus,
    },
    AppState,
};

/// List Staff
pub async fn list_staff(
    State(state): State<Arc<AppState>>,
    Query(params): Query<StaffFilter>,
) -> Result<Json<Vec<StaffDetail>>, StatusCode> {
    let limit = params.limit.unwrap_or(50);
    let offset = ((params.page.unwrap_or(1) - 1) * limit) as i64;

    let rows = sqlx::query_as::<_, StaffDetail>(
        r#"
        SELECT 
            s.id, 
            s.employee_id as "employee_id!", 
            s.full_name as "full_name!", 
            s.email as "email!", 
            s.phone, s.photo_url,
            s.status as "status!: Option<StaffStatus>",
            s.department_id, d.name as department_name,
            s.designation_id, dg.name as designation_name,
            s.joining_date,
            s.created_at
        FROM staff s
        LEFT JOIN departments d ON s.department_id = d.id
        LEFT JOIN designations dg ON s.designation_id = dg.id
        WHERE ($1::uuid IS NULL OR s.department_id = $1)
        AND ($2::uuid IS NULL OR s.designation_id = $2)
        AND ($3::text IS NULL OR s.status::text = $3)
        AND ($4::text IS NULL OR s.full_name ILIKE $4 OR s.employee_id ILIKE $4)
        ORDER BY s.created_at DESC
        LIMIT $5 OFFSET $6
        "#
    )
    .bind(params.department_id)
    .bind(params.designation_id)
    .bind(params.status.map(|s| match s { StaffStatus::Active => "active", StaffStatus::Inactive => "inactive", StaffStatus::Resigned => "resigned", StaffStatus::Terminated => "terminated" }))
    .bind(params.search.map(|s| format!("%{}%", s)))
    .bind(limit as i64)
    .bind(offset)
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(rows))
}

/// Get Staff
pub async fn get_staff(
    State(state): State<Arc<AppState>>,
    Path(id): Path<Uuid>,
) -> Result<Json<Staff>, StatusCode> {
    let row = sqlx::query_as::<_, Staff>(
        r#"SELECT 
            id, user_id, school_id, campus_id, employee_id as "employee_id!",
            first_name as "first_name!", last_name as "last_name!", full_name as "full_name!",
            email as "email!", phone, qualification, specialization, experience_years,
            department_id, designation_id, joining_date, basic_salary, photo_url, documents as "documents: _",
            status as "status!: StaffStatus", created_at, updated_at
        FROM staff WHERE id = $1"#
    )
    .bind(id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    Ok(Json(row))
}

/// Create Staff
pub async fn create_staff(
    State(state): State<Arc<AppState>>,
    Json(req): Json<CreateStaffRequest>,
) -> Result<Json<Staff>, StatusCode> {
    // Generate employee ID if not provided
    let employee_id = req.employee_id.unwrap_or_else(|| {
        format!("EMP{:05}", uuid::Uuid::new_v4().as_u128() as u32 % 100000)
    });

    let row = sqlx::query_as::<_, Staff>(
        r#"
        INSERT INTO staff (
            school_id, campus_id, employee_id, first_name, last_name, 
            email, phone, qualification, specialization, experience_years,
            department_id, designation_id, joining_date, basic_salary, photo_url, status
        ) VALUES (
            (SELECT id FROM saas_schools LIMIT 1), $1, $2, $3, $4, 
            $5, $6, $7, $8, $9,
            $10, $11, $12, $13, $14, 'active'
        )
        RETURNING 
            id, user_id, school_id, campus_id, employee_id as "employee_id!",
            first_name as "first_name!", last_name as "last_name!", full_name as "full_name!",
            email as "email!", phone, qualification, specialization, experience_years,
            department_id, designation_id, joining_date, basic_salary, photo_url, documents as "documents: _",
            status as "status!: StaffStatus", created_at, updated_at
        "#
    )
    .bind(req.campus_id)
    .bind(employee_id)
    .bind(req.first_name)
    .bind(req.last_name)
    .bind(req.email)
    .bind(req.phone)
    .bind(req.qualification)
    .bind(req.specialization)
    .bind(req.experience_years)
    .bind(req.department_id)
    .bind(req.designation_id)
    .bind(req.joining_date)
    .bind(req.basic_salary)
    .bind(req.photo_url)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(row))
}

/// Update Staff
pub async fn update_staff(
    State(state): State<Arc<AppState>>,
    Path(id): Path<Uuid>,
    Json(req): Json<UpdateStaffRequest>,
) -> Result<Json<Staff>, StatusCode> {
    sqlx::query(r#"
        UPDATE staff SET
            first_name = COALESCE($1, first_name),
            last_name = COALESCE($2, last_name),
            email = COALESCE($3, email),
            phone = COALESCE($4, phone),
            qualification = COALESCE($5, qualification),
            specialization = COALESCE($6, specialization),
            experience_years = COALESCE($7, experience_years),
            department_id = COALESCE($8, department_id),
            designation_id = COALESCE($9, designation_id),
            joining_date = COALESCE($10, joining_date),
            basic_salary = COALESCE($11, basic_salary),
            photo_url = COALESCE($12, photo_url),
            status = COALESCE($13, status),
            updated_at = NOW()
        WHERE id = $14
        "#)
        .bind(req.first_name)
        .bind(req.last_name)
        .bind(req.email)
        .bind(req.phone)
        .bind(req.qualification)
        .bind(req.specialization)
        .bind(req.experience_years)
        .bind(req.department_id)
        .bind(req.designation_id)
        .bind(req.joining_date)
        .bind(req.basic_salary)
        .bind(req.photo_url)
        .bind(req.status.map(|s| match s {
            StaffStatus::Active => "active",
            StaffStatus::Inactive => "inactive",
            StaffStatus::Resigned => "resigned",
            StaffStatus::Terminated => "terminated"
        }))
        .bind(id)
    .execute(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    let row = sqlx::query_as::<_, Staff>( 
        r#"SELECT 
            id, user_id, school_id, campus_id, employee_id as "employee_id!",
            first_name as "first_name!", last_name as "last_name!", full_name as "full_name!",
            email as "email!", phone, qualification, specialization, experience_years,
            department_id, designation_id, joining_date, basic_salary, photo_url, documents,
            status as "status!: StaffStatus", created_at, updated_at
        FROM staff WHERE id = $1"# 
    )
    .bind(id)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    Ok(Json(row))
}

/// Delete Staff
pub async fn delete_staff(
    State(state): State<Arc<AppState>>,
    Path(id): Path<Uuid>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    sqlx::query("DELETE FROM staff WHERE id = $1").bind(id)
        .execute(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(serde_json::json!({"message": "Staff deleted"})))
}
