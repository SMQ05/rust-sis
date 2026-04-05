//! Class & Academic Management Handlers

use axum::{
    extract::{State, Path, Query},
    http::StatusCode,
    Json,
};
use serde::Deserialize;
use std::sync::Arc;
use uuid::Uuid;

use crate::{
    models::{
        Class, Section, Subject, SubjectType, ClassRoutine, ClassRoutineDetail,
        CreateClassRequest, UpdateClassRequest, CreateSectionRequest,
        CreateSubjectRequest, CreateClassRoutineRequest,
        Department, Designation, CreateDepartmentRequest, CreateDesignationRequest,
    },
    AppState,
};

// ============================================================================
// Classes
// ============================================================================

pub async fn list_classes(
    State(state): State<Arc<AppState>>,
) -> Result<Json<Vec<Class>>, StatusCode> {
    let rows = sqlx::query_as::<_, Class>( "SELECT * FROM classes WHERE is_active = true ORDER BY level, name")
        .fetch_all(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    Ok(Json(rows))
}

pub async fn create_class(
    State(state): State<Arc<AppState>>,
    Json(req): Json<CreateClassRequest>,
) -> Result<Json<Class>, StatusCode> {
    let row = sqlx::query_as::<_, Class>(
        r#"
        INSERT INTO classes (school_id, campus_id, name, code, level, is_active)
        VALUES ((SELECT id FROM saas_schools LIMIT 1), $1, $2, $3, $4, true)
        RETURNING *
        "#
    )
    .bind(req.campus_id)
    .bind(&req.name)
    .bind(&req.code)
    .bind(req.level)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    Ok(Json(row))
}

pub async fn update_class(
    State(state): State<Arc<AppState>>,
    Path(id): Path<Uuid>,
    Json(req): Json<UpdateClassRequest>,
) -> Result<Json<Class>, StatusCode> {
    sqlx::query(
        r#"
        UPDATE classes SET
            name = COALESCE($1, name),
            code = COALESCE($2, code),
            level = COALESCE($3, level),
            is_active = COALESCE($4, is_active),
            updated_at = NOW()
        WHERE id = $5
        "#
    )
    .bind(&req.name)
    .bind(&req.code)
    .bind(req.level)
    .bind(req.is_active)
    .bind(id)
    .execute(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    
    let row = sqlx::query_as::<_, Class>( "SELECT * FROM classes WHERE id = $1")
        .bind(id)
        .fetch_one(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    Ok(Json(row))
}

// ============================================================================
// Sections
// ============================================================================

pub async fn list_sections(
    State(state): State<Arc<AppState>>,
    Path(class_id): Path<Uuid>,
) -> Result<Json<Vec<Section>>, StatusCode> {
    let rows = sqlx::query_as::<_, Section>( 
        "SELECT * FROM sections WHERE class_id = $1 AND is_active = true ORDER BY name"
    )
    .bind(class_id)
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    Ok(Json(rows))
}

pub async fn create_section(
    State(state): State<Arc<AppState>>,
    Json(req): Json<CreateSectionRequest>,
) -> Result<Json<Section>, StatusCode> {
    let row = sqlx::query_as::<_, Section>(
        r#"
        INSERT INTO sections (school_id, class_id, name, capacity, is_active)
        VALUES ((SELECT id FROM saas_schools LIMIT 1), $1, $2, $3, true)
        RETURNING *
        "#
    )
    .bind(req.class_id)
    .bind(&req.name)
    .bind(req.capacity.unwrap_or(30))
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    Ok(Json(row))
}

// ============================================================================
// Subjects
// ============================================================================

pub async fn list_subjects(
    State(state): State<Arc<AppState>>,
) -> Result<Json<Vec<Subject>>, StatusCode> {
    let rows = sqlx::query_as::<_, Subject>( 
        r#"SELECT 
            id, school_id, name, code, 
            type as "subject_type!: Option<SubjectType>", 
            credit_hours, is_active, created_at, updated_at 
        FROM subjects WHERE is_active = true ORDER BY name"#
    )
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    Ok(Json(rows))
}

pub async fn create_subject(
    State(state): State<Arc<AppState>>,
    Json(req): Json<CreateSubjectRequest>,
) -> Result<Json<Subject>, StatusCode> {
    let row = sqlx::query_as::<_, Subject>(
        r#"
        INSERT INTO subjects (school_id, name, code, type, credit_hours, is_active)
        VALUES ((SELECT id FROM saas_schools LIMIT 1), $1, $2, $3, $4, true)
        RETURNING 
            id, school_id, name, code, 
            type as "subject_type!: Option<SubjectType>", 
            credit_hours, is_active, created_at, updated_at
        "#
    )
    .bind(&req.name)
    .bind(&req.code)
    .bind(req.subject_type as crate::models::SubjectType)
    .bind(req.credit_hours)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    Ok(Json(row))
}

// ============================================================================
// Class Routine (Timetable)
// ============================================================================

#[derive(Deserialize)]
pub struct RoutineFilter {
    pub class_id: Option<Uuid>,
    pub section_id: Option<Uuid>,
    pub day_of_week: Option<i32>,
}

pub async fn list_routines(
    State(state): State<Arc<AppState>>,
    Query(params): Query<RoutineFilter>,
) -> Result<Json<Vec<ClassRoutineDetail>>, StatusCode> {
    let rows = sqlx::query_as::<_, ClassRoutineDetail>(
        r#"
        SELECT 
            cr.id, cr.class_id, c.name as class_name,
            cr.section_id, s.name as section_name,
            cr.day_of_week, cr.period_id, cp.name as period_name,
            cp.start_time, cp.end_time,
            cr.subject_id, sub.name as subject_name,
            cr.teacher_id, st.full_name as teacher_name,
            cr.room_number
        FROM class_routines cr
        JOIN classes c ON cr.class_id = c.id
        JOIN sections s ON cr.section_id = s.id
        JOIN class_periods cp ON cr.period_id = cp.id
        JOIN subjects sub ON cr.subject_id = sub.id
        LEFT JOIN staff st ON cr.teacher_id = st.id
        WHERE ($1::uuid IS NULL OR cr.class_id = $1)
        AND ($2::uuid IS NULL OR cr.section_id = $2)
        AND ($3::int IS NULL OR cr.day_of_week = $3)
        AND cr.is_active = true
        ORDER BY cr.day_of_week, cp.display_order
        "#
    )
    .bind(params.class_id)
    .bind(params.section_id)
    .bind(params.day_of_week)
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    Ok(Json(rows))
}

pub async fn create_routine(
    State(state): State<Arc<AppState>>,
    Json(req): Json<CreateClassRoutineRequest>,
) -> Result<Json<ClassRoutine>, StatusCode> {
    let row = sqlx::query_as::<_, ClassRoutine>(
        r#"
        INSERT INTO class_routines (
            school_id, campus_id, academic_year_id, class_id, section_id,
            day_of_week, period_id, subject_id, teacher_id, room_number, is_active
        ) VALUES (
            (SELECT id FROM saas_schools LIMIT 1), $1, $2, $3, $4, $5, $6, $7, $8, $9, true
        )
        RETURNING *
        "#
    )
    .bind(req.campus_id)
    .bind(req.academic_year_id)
    .bind(req.class_id)
    .bind(req.section_id)
    .bind(req.day_of_week)
    .bind(req.period_id)
    .bind(req.subject_id)
    .bind(req.teacher_id)
    .bind(req.room_number)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    Ok(Json(row))
}

// ============================================================================
// Departments & Designations
// ============================================================================

pub async fn list_departments(
    State(state): State<Arc<AppState>>,
) -> Result<Json<Vec<Department>>, StatusCode> {
    let rows = sqlx::query_as::<_, Department>( 
        "SELECT * FROM departments WHERE is_active = true ORDER BY name"
    )
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    Ok(Json(rows))
}

pub async fn create_department(
    State(state): State<Arc<AppState>>,
    Json(req): Json<CreateDepartmentRequest>,
) -> Result<Json<Department>, StatusCode> {
    let row = sqlx::query_as::<_, Department>(
        r#"
        INSERT INTO departments (school_id, name, code, description, is_active)
        VALUES ((SELECT id FROM saas_schools LIMIT 1), $1, $2, $3, true)
        RETURNING *
        "#
    )
    .bind(&req.name)
    .bind(&req.code)
    .bind(&req.description)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    Ok(Json(row))
}

pub async fn list_designations(
    State(state): State<Arc<AppState>>,
) -> Result<Json<Vec<Designation>>, StatusCode> {
    let rows = sqlx::query_as::<_, Designation>( 
        "SELECT * FROM designations WHERE is_active = true ORDER BY name"
    )
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    Ok(Json(rows))
}

pub async fn create_designation(
    State(state): State<Arc<AppState>>,
    Json(req): Json<CreateDesignationRequest>,
) -> Result<Json<Designation>, StatusCode> {
    let row = sqlx::query_as::<_, Designation>(
        r#"
        INSERT INTO designations (school_id, name, code, description, is_active)
        VALUES ((SELECT id FROM saas_schools LIMIT 1), $1, $2, $3, true)
        RETURNING *
        "#
    )
    .bind(&req.name)
    .bind(&req.code)
    .bind(&req.description)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    Ok(Json(row))
}
