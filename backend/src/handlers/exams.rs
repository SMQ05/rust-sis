//! Examination Management Handlers

use axum::{
    extract::{State, Path, Query},
    http::StatusCode,
    Extension, Json,
};
use chrono::NaiveTime;
use std::sync::Arc;
use uuid::Uuid;
use sqlx::Row;

use crate::{
    middleware::auth::AuthUser,
    models::{
        Exam, ExamDetail, CreateExamRequest, UpdateExamRequest, ExamFilter, ExamStatus,
        ExamSchedule, ExamScheduleDetail, CreateExamScheduleRequest, UpdateExamScheduleRequest, ExamScheduleFilter,
        GradeScale, CreateGradeScaleRequest,
        Mark, MarkDetail, CreateMarkRequest, BulkMarkRequest, MarkFilter,
        ReportCardDetail, ReportCardSubject, GenerateReportCardRequest, PublishResultRequest,
        ExamSummary, SubjectStatistics,
    },
    AppState,
};

// ============================================================================
// Exam Types
// ============================================================================

pub async fn list_exam_types(
    State(state): State<Arc<AppState>>,
) -> Result<Json<Vec<GradeScale>>, StatusCode> {
    let rows = sqlx::query_as::<_, GradeScale>(
        r#"SELECT * FROM grade_scales WHERE is_active = true ORDER BY display_order"#
    )
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    Ok(Json(rows))
}

// ============================================================================
// Exams
// ============================================================================

pub async fn list_exams(
    State(state): State<Arc<AppState>>,
    Query(params): Query<ExamFilter>,
) -> Result<Json<Vec<ExamDetail>>, StatusCode> {
    let limit = params.limit.unwrap_or(50);
    let offset = ((params.page.unwrap_or(1) - 1) * limit) as i64;

    let rows = sqlx::query_as::<_, ExamDetail>(
        r#"
        SELECT 
            e.id, e.name, e.code, e.description, e.start_date, e.end_date,
            e.status as "status!: ExamStatus",
            e.is_result_published, e.pass_percentage,
            e.exam_type_id,
            et.name as exam_type_name,
            e.academic_year_id,
            ay.title as academic_year_title,
            e.created_by,
            COALESCE(s.full_name, 'System') as created_by_name,
            e.created_at
        FROM exams e
        LEFT JOIN exam_types et ON e.exam_type_id = et.id
        LEFT JOIN academic_years ay ON e.academic_year_id = ay.id
        LEFT JOIN staff s ON e.created_by = s.id
        WHERE ($1::uuid IS NULL OR e.academic_year_id = $1)
        AND ($2::uuid IS NULL OR e.exam_type_id = $2)
        AND ($3::text IS NULL OR e.status::text = $3)
        AND ($4::text IS NULL OR e.name ILIKE $4)
        ORDER BY e.start_date DESC
        LIMIT $5 OFFSET $6
        "#
    )
    .bind(params.academic_year_id)
    .bind(params.exam_type_id)
    .bind(params.status.map(|s| match s {
        ExamStatus::Draft => "draft",
        ExamStatus::Published => "published",
        ExamStatus::Ongoing => "ongoing",
        ExamStatus::Completed => "completed",
        ExamStatus::Cancelled => "cancelled",
    }))
    .bind(params.search.map(|s| format!("%{}%", s)))
    .bind(limit as i64)
    .bind(offset)
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(rows))
}

pub async fn get_exam(
    State(state): State<Arc<AppState>>,
    Path(id): Path<Uuid>,
) -> Result<Json<Exam>, StatusCode> {
    let row = sqlx::query_as::<_, Exam>(
        r#"SELECT 
            id, school_id, campus_id, academic_year_id, exam_type_id,
            name, code, description, start_date, end_date,
            status as "status!: ExamStatus",
            result_publish_date, result_published_by, is_result_published,
            pass_percentage, created_by, created_at, updated_at
        FROM exams WHERE id = $1"#
    )
    .bind(id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    Ok(Json(row))
}

pub async fn create_exam(
    State(state): State<Arc<AppState>>,
    Json(req): Json<CreateExamRequest>,
) -> Result<Json<Exam>, StatusCode> {
    // Get current academic year if not provided
    let year_id = if let Some(yid) = req.academic_year_id {
        yid
    } else {
        sqlx::query_scalar(
            "SELECT id FROM academic_years WHERE is_current = true LIMIT 1"
        )
        .fetch_optional(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
        .ok_or(StatusCode::BAD_REQUEST)?
    };

    let row = sqlx::query_as::<_, Exam>(
        r#"
        INSERT INTO exams (
            school_id, campus_id, academic_year_id, exam_type_id,
            name, code, description, start_date, end_date, status, pass_percentage
        ) VALUES (
            (SELECT id FROM saas_schools LIMIT 1), $1, $2, $3, $4, $5, $6, $7, $8, 'draft', $9
        )
        RETURNING 
            id, school_id, campus_id, academic_year_id, exam_type_id,
            name, code, description, start_date, end_date,
            status as "status!: ExamStatus",
            result_publish_date, result_published_by, is_result_published,
            pass_percentage, created_by, created_at, updated_at
        "#
    )
    .bind(req.campus_id)
    .bind(year_id)
    .bind(req.exam_type_id)
    .bind(&req.name)
    .bind(&req.code)
    .bind(&req.description)
    .bind(req.start_date)
    .bind(req.end_date)
    .bind(req.pass_percentage)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(row))
}

pub async fn update_exam(
    State(state): State<Arc<AppState>>,
    Path(id): Path<Uuid>,
    Json(req): Json<UpdateExamRequest>,
) -> Result<Json<Exam>, StatusCode> {
    sqlx::query(
        r#"
        UPDATE exams SET
            name = COALESCE($1, name),
            code = COALESCE($2, code),
            description = COALESCE($3, description),
            start_date = COALESCE($4, start_date),
            end_date = COALESCE($5, end_date),
            status = COALESCE($6, status),
            pass_percentage = COALESCE($7, pass_percentage),
            updated_at = NOW()
        WHERE id = $8
        "#
    )
    .bind(&req.name)
    .bind(&req.code)
    .bind(&req.description)
    .bind(req.start_date)
    .bind(req.end_date)
    .bind(req.status.map(|s| match s {
        ExamStatus::Draft => "draft",
        ExamStatus::Published => "published",
        ExamStatus::Ongoing => "ongoing",
        ExamStatus::Completed => "completed",
        ExamStatus::Cancelled => "cancelled",
    }))
    .bind(req.pass_percentage)
    .bind(id)
    .execute(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    get_exam(State(state), Path(id)).await
}

pub async fn delete_exam(
    State(state): State<Arc<AppState>>,
    Path(id): Path<Uuid>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    sqlx::query("DELETE FROM exams WHERE id = $1")
        .bind(id)
        .execute(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(serde_json::json!({"message": "Exam deleted"})))
}

// ============================================================================
// Exam Schedules
// ============================================================================

pub async fn list_exam_schedules(
    State(state): State<Arc<AppState>>,
    Query(params): Query<ExamScheduleFilter>,
) -> Result<Json<Vec<ExamScheduleDetail>>, StatusCode> {
    let rows = sqlx::query_as::<_, ExamScheduleDetail>(r#"
        SELECT 
            es.id, es.exam_id, e.name as exam_name,
            es.class_id, c.name as class_name,
            es.section_id, sec.name as section_name,
            es.subject_id, sub.name as subject_name, sub.code as subject_code,
            es.exam_date, es.start_time, es.end_time,
            es.room_number, es.invigilator_id, 
            COALESCE(s.full_name, 'TBD') as invigilator_name,
            es.total_marks, es.passing_marks, es.instructions
        FROM exam_schedules es
        JOIN exams e ON es.exam_id = e.id
        JOIN classes c ON es.class_id = c.id
        LEFT JOIN sections sec ON es.section_id = sec.id
        JOIN subjects sub ON es.subject_id = sub.id
        LEFT JOIN staff s ON es.invigilator_id = s.id
        WHERE ($1::uuid IS NULL OR es.exam_id = $1)
        AND ($2::uuid IS NULL OR es.class_id = $2)
        AND ($3::uuid IS NULL OR es.section_id = $3)
        AND ($4::uuid IS NULL OR es.subject_id = $4)
        AND ($5::date IS NULL OR es.exam_date >= $5)
        AND ($6::date IS NULL OR es.exam_date <= $6)
        ORDER BY es.exam_date, es.start_time
        "#)
    .bind(params.exam_id)
    .bind(params.class_id)
    .bind(params.section_id)
    .bind(params.subject_id)
    .bind(params.date_from)
    .bind(params.date_to)
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(rows))
}

pub async fn create_exam_schedule(
    State(state): State<Arc<AppState>>,
    Json(req): Json<CreateExamScheduleRequest>,
) -> Result<Json<ExamSchedule>, StatusCode> {
    let start_time = NaiveTime::parse_from_str(&req.start_time, "%H:%M")
        .map_err(|_| StatusCode::BAD_REQUEST)?;
    let end_time = NaiveTime::parse_from_str(&req.end_time, "%H:%M")
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let row = sqlx::query_as::<_, ExamSchedule>(r#"
        INSERT INTO exam_schedules (
            school_id, exam_id, class_id, section_id, subject_id,
            exam_date, start_time, end_time, room_number, invigilator_id,
            total_marks, passing_marks, instructions
        ) VALUES (
            (SELECT id FROM saas_schools LIMIT 1), $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12
        )
        RETURNING *
        "#)
    .bind(req.exam_id)
    .bind(req.class_id)
    .bind(req.section_id)
    .bind(req.subject_id)
    .bind(req.exam_date)
    .bind(start_time)
    .bind(end_time)
    .bind(req.room_number)
    .bind(req.invigilator_id)
    .bind(req.total_marks)
    .bind(req.passing_marks)
    .bind(req.instructions)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(row))
}

pub async fn update_exam_schedule(
    State(state): State<Arc<AppState>>,
    Path(id): Path<Uuid>,
    Json(req): Json<UpdateExamScheduleRequest>,
) -> Result<Json<ExamSchedule>, StatusCode> {
    let start_time = req.start_time.map(|t| 
        NaiveTime::parse_from_str(&t, "%H:%M").ok()
    ).flatten();
    let end_time = req.end_time.map(|t| 
        NaiveTime::parse_from_str(&t, "%H:%M").ok()
    ).flatten();

    sqlx::query(r#"
        UPDATE exam_schedules SET
            exam_date = COALESCE($1, exam_date),
            start_time = COALESCE($2, start_time),
            end_time = COALESCE($3, end_time),
            room_number = COALESCE($4, room_number),
            invigilator_id = COALESCE($5, invigilator_id),
            total_marks = COALESCE($6, total_marks),
            passing_marks = COALESCE($7, passing_marks),
            instructions = COALESCE($8, instructions),
            updated_at = NOW()
        WHERE id = $9
        "#)
    .bind(req.exam_date)
    .bind(start_time)
    .bind(end_time)
    .bind(req.room_number)
    .bind(req.invigilator_id)
    .bind(req.total_marks)
    .bind(req.passing_marks)
    .bind(req.instructions)
    .bind(id)
    .execute(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    let row = sqlx::query_as::<_, ExamSchedule>("SELECT * FROM exam_schedules WHERE id = $1")
        .bind(id)
        .fetch_one(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(row))
}

pub async fn delete_exam_schedule(
    State(state): State<Arc<AppState>>,
    Path(id): Path<Uuid>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    sqlx::query("DELETE FROM exam_schedules WHERE id = $1")
        .bind(id)
        .execute(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(serde_json::json!({"message": "Schedule deleted"})))
}

// ============================================================================
// Grade Scales
// ============================================================================

pub async fn list_grade_scales(
    State(state): State<Arc<AppState>>,
) -> Result<Json<Vec<GradeScale>>, StatusCode> {
    let rows = sqlx::query_as::<_, GradeScale>(
        r#"SELECT * FROM grade_scales WHERE is_active = true ORDER BY display_order"#
    )
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    Ok(Json(rows))
}

pub async fn create_grade_scale(
    State(state): State<Arc<AppState>>,
    Json(req): Json<CreateGradeScaleRequest>,
) -> Result<Json<GradeScale>, StatusCode> {
    let row = sqlx::query_as::<_, GradeScale>(r#"
        INSERT INTO grade_scales (
            school_id, name, grade_point, min_percentage, max_percentage,
            description, is_passing_grade, display_order
        ) VALUES (
            (SELECT id FROM saas_schools LIMIT 1), $1, $2, $3, $4, $5, $6, $7
        )
        RETURNING *
        "#)
    .bind(req.name)
    .bind(req.grade_point)
    .bind(req.min_percentage)
    .bind(req.max_percentage)
    .bind(req.description)
    .bind(req.is_passing_grade.unwrap_or(true))
    .bind(req.display_order)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(row))
}

// ============================================================================
// Marks Entry
// ============================================================================

pub async fn list_marks(
    State(state): State<Arc<AppState>>,
    Query(params): Query<MarkFilter>,
) -> Result<Json<Vec<MarkDetail>>, StatusCode> {
    let rows = sqlx::query_as::<_, MarkDetail>(
        r#"
        SELECT 
            m.id, m.exam_id, e.name as exam_name,
            m.student_id, s.full_name as "student_name!", s.admission_number as "admission_number!", s.roll_number,
            m.class_id, c.name as "class_name!",
            m.section_id, sec.name as section_name,
            m.subject_id, sub.name as "subject_name!", sub.code as subject_code,
            m.total_marks, m.percentage, m.grade, m.grade_point,
            m.is_passed, m.is_absent, m.remarks,
            m.entered_by, COALESCE(staff1.full_name, 'System') as "entered_by_name!",
            m.verified_by, staff2.full_name as verified_by_name,
            m.entered_at
        FROM marks m
        JOIN exams e ON m.exam_id = e.id
        JOIN students s ON m.student_id = s.id
        JOIN classes c ON m.class_id = c.id
        LEFT JOIN sections sec ON m.section_id = sec.id
        JOIN subjects sub ON m.subject_id = sub.id
        LEFT JOIN staff staff1 ON m.entered_by = staff1.id
        LEFT JOIN staff staff2 ON m.verified_by = staff2.id
        WHERE ($1::uuid IS NULL OR m.exam_id = $1)
        AND ($2::uuid IS NULL OR m.student_id = $2)
        AND ($3::uuid IS NULL OR m.subject_id = $3)
        AND ($4::uuid IS NULL OR m.class_id = $4)
        AND ($5::uuid IS NULL OR m.section_id = $5)
        ORDER BY s.full_name, sub.name
        "#,
    )
    .bind(params.exam_id)
    .bind(params.student_id)
    .bind(params.subject_id)
    .bind(params.class_id)
    .bind(params.section_id)
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(rows))
}

pub async fn create_mark(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(req): Json<CreateMarkRequest>,
) -> Result<Json<Mark>, StatusCode> {
    // Get current user from auth context
    let current_user = Uuid::parse_str(&auth.user_id).map_err(|_| StatusCode::BAD_REQUEST)?;
    // Calculate percentage and grade
    let schedule = sqlx::query(
        "SELECT total_marks FROM exam_schedules WHERE id = $1"
    )
    .bind(req.exam_schedule_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    let max_marks: crate::models::Decimal = schedule
        .as_ref()
        .and_then(|s| s.try_get::<crate::models::Decimal, _>("total_marks").ok())
        .unwrap_or_else(|| crate::models::Decimal::from(100));
    
    let percentage = (req.total_marks.clone() / max_marks) * crate::models::Decimal::from(100);
    
    // Get grade from grade scale
    let grade_info = sqlx::query(
        r#"SELECT name, grade_point FROM grade_scales 
        WHERE school_id = (SELECT id FROM saas_schools LIMIT 1)
        AND min_percentage <= $1 AND max_percentage >= $1
        ORDER BY min_percentage DESC LIMIT 1"#
    )
    .bind(&percentage)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    let (grade, grade_point, is_passed) = if let Some(ref g) = grade_info {
        let name: String = g.try_get("name").unwrap_or_default();
        let gp: crate::models::Decimal = g.try_get("grade_point").unwrap_or_else(|_| crate::models::Decimal::from(0));
        (Some(name), Some(gp), Some(true))
    } else {
        (Some("F".to_string()), Some(crate::models::Decimal::from(0)), Some(false))
    };

    let row = sqlx::query_as::<_, Mark>(r#"
        INSERT INTO marks (
            school_id, exam_id, exam_schedule_id, student_id, class_id, section_id, subject_id,
            theory_marks, practical_marks, total_marks, percentage, grade, grade_point,
            is_passed, is_absent, remarks, entered_by, entered_at
        ) VALUES (
            (SELECT id FROM saas_schools LIMIT 1), 
            (SELECT exam_id FROM exam_schedules WHERE id = $1), $1, $2, $3, $4, $5,
            $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, NOW()
        )
        RETURNING *
        "#)
    .bind(req.exam_schedule_id)
    .bind(req.student_id)
    .bind(req.class_id.unwrap_or(req.student_id)) // Fallback to student_id if class_id not provided
    .bind(req.section_id)
    .bind(req.subject_id)
    .bind(req.theory_marks)
    .bind(req.practical_marks)
    .bind(req.total_marks)
    .bind(percentage)
    .bind(grade)
    .bind(grade_point)
    .bind(is_passed)
    .bind(req.is_absent.unwrap_or(false))
    .bind(req.remarks)
    .bind(current_user)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(row))
}

/// Get class_id from exam schedule
async fn get_class_id_from_schedule(
    state: &Arc<AppState>,
    schedule_id: Uuid,
) -> Result<Uuid, StatusCode> {
    sqlx::query_scalar(
        "SELECT class_id FROM exam_schedules WHERE id = $1"
    )
    .bind(schedule_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)
}

pub async fn bulk_enter_marks(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(req): Json<BulkMarkRequest>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    // Get current user from auth context
    let current_user = Uuid::parse_str(&auth.user_id).map_err(|_| StatusCode::BAD_REQUEST)?;
    
    // Get exam schedule info
    let schedule = sqlx::query(
        "SELECT id, total_marks FROM exam_schedules 
        WHERE exam_id = $1 AND class_id = $2 AND (section_id = $3 OR section_id IS NULL) AND subject_id = $4"
    )
    .bind(req.exam_id)
    .bind(req.class_id)
    .bind(req.section_id)
    .bind(req.subject_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    let schedule_id: Option<Uuid> = schedule.as_ref().and_then(|s| s.try_get("id").ok());
    let max_marks: crate::models::Decimal = schedule
        .as_ref()
        .and_then(|s| s.try_get::<crate::models::Decimal, _>("total_marks").ok())
        .unwrap_or_else(|| crate::models::Decimal::from(100));

    for entry in req.marks {
        let percentage = (entry.total_marks.clone() / max_marks.clone()) * crate::models::Decimal::from(100);
        
        // Get grade
        let grade_info = sqlx::query(
            r#"SELECT name, grade_point FROM grade_scales 
            WHERE school_id = (SELECT id FROM saas_schools LIMIT 1)
            AND min_percentage <= $1 AND max_percentage >= $1
            ORDER BY min_percentage DESC LIMIT 1"#
        )
        .bind(&percentage)
        .fetch_optional(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

        let (grade, grade_point, is_passed) = if let Some(ref g) = grade_info {
            let name: String = g.try_get("name").unwrap_or_default();
            let gp: crate::models::Decimal = g.try_get("grade_point").unwrap_or_else(|_| crate::models::Decimal::from(0));
            (Some(name), Some(gp), Some(true))
        } else {
            (Some("F".to_string()), Some(crate::models::Decimal::from(0)), Some(false))
        };

        sqlx::query(r#"
            INSERT INTO marks (
                school_id, exam_id, exam_schedule_id, student_id, class_id, section_id, subject_id,
                theory_marks, practical_marks, total_marks, percentage, grade, grade_point,
                is_passed, is_absent, remarks, entered_by, entered_at
            ) VALUES (
                (SELECT id FROM saas_schools LIMIT 1), $1, $2, $3, $4, $5, $6,
                $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, NOW()
            )
            ON CONFLICT (exam_id, student_id, subject_id) DO UPDATE SET
                theory_marks = $7,
                practical_marks = $8,
                total_marks = $9,
                percentage = $10,
                grade = $11,
                grade_point = $12,
                is_passed = $13,
                is_absent = $14,
                remarks = $15,
                entered_by = $16,
                entered_at = NOW(),
                updated_at = NOW()
            "#)
        .bind(req.exam_id)
        .bind(schedule_id)
        .bind(entry.student_id)
        .bind(req.class_id)
        .bind(req.section_id)
        .bind(req.subject_id)
        .bind(entry.theory_marks)
        .bind(entry.practical_marks)
        .bind(entry.total_marks)
        .bind(percentage)
        .bind(grade)
        .bind(grade_point)
        .bind(is_passed)
        .bind(entry.is_absent.unwrap_or(false))
        .bind(entry.remarks)
        .bind(current_user)
        .execute(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    }

    Ok(Json(serde_json::json!({"message": "Marks saved successfully"})))
}

// ============================================================================
// Report Cards
// ============================================================================

pub async fn list_report_cards(
    State(state): State<Arc<AppState>>,
    Query(params): Query<MarkFilter>,
) -> Result<Json<Vec<ReportCardDetail>>, StatusCode> {
    let rows = sqlx::query_as::<_, ReportCardDetail>(
        r#"
        SELECT 
            rc.id, rc.student_id, s.full_name as "student_name!", s.admission_number as "admission_number!", s.roll_number,
            rc.class_id, c.name as "class_name!",
            rc.section_id, sec.name as section_name,
            rc.exam_id, e.name as "exam_name!",
            rc.total_obtained_marks, rc.total_maximum_marks,
            rc.overall_percentage, rc.overall_grade, rc.overall_grade_point,
            rc.result_status, rc.class_rank, rc.section_rank,
            rc.class_teacher_remarks, rc.principal_remarks,
            rc.attendance_percentage, rc.is_published,
            NULL as "subjects: _"
        FROM report_cards rc
        JOIN students s ON rc.student_id = s.id
        JOIN classes c ON rc.class_id = c.id
        LEFT JOIN sections sec ON rc.section_id = sec.id
        JOIN exams e ON rc.exam_id = e.id
        WHERE ($1::uuid IS NULL OR rc.exam_id = $1)
        AND ($2::uuid IS NULL OR rc.student_id = $2)
        AND ($3::uuid IS NULL OR rc.class_id = $3)
        ORDER BY rc.overall_percentage DESC NULLS LAST
        "#,
    )
    .bind(params.exam_id)
    .bind(params.student_id)
    .bind(params.class_id)
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(rows))
}

pub async fn get_report_card(
    State(state): State<Arc<AppState>>,
    Path(id): Path<Uuid>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    // Get report card with subjects
    let card = sqlx::query(r#"
        SELECT 
            rc.id, rc.student_id, s.full_name as student_name, s.admission_number, s.roll_number,
            rc.class_id, c.name as class_name,
            rc.section_id, sec.name as section_name,
            rc.exam_id, e.name as exam_name,
            rc.total_obtained_marks, rc.total_maximum_marks,
            rc.overall_percentage, rc.overall_grade, rc.overall_grade_point,
            rc.result_status, rc.class_rank, rc.section_rank,
            rc.class_teacher_remarks, rc.principal_remarks,
            rc.attendance_percentage, rc.is_published,
            rc.published_at, rc.parent_acknowledged
        FROM report_cards rc
        JOIN students s ON rc.student_id = s.id
        JOIN classes c ON rc.class_id = c.id
        LEFT JOIN sections sec ON rc.section_id = sec.id
        JOIN exams e ON rc.exam_id = e.id
        WHERE rc.id = $1
        "#)
    .bind(id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    // Get subject-wise marks
    let subjects = sqlx::query_as::<_, ReportCardSubject>(r#"
        SELECT 
            rcs.subject_id, sub.name as subject_name, sub.code as subject_code,
            rcs.theory_marks, rcs.practical_marks, rcs.total_marks, rcs.max_marks,
            rcs.percentage, rcs.grade, rcs.grade_point,
            rcs.is_passed, rcs.is_absent, rcs.remarks
        FROM report_card_subjects rcs
        JOIN subjects sub ON rcs.subject_id = sub.id
        WHERE rcs.report_card_id = $1
        ORDER BY sub.name
        "#)
    .bind(id)
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(serde_json::json!({
        "report_card": {
            "id": card.try_get::<Uuid, _>("id").unwrap_or_default(),
            "student_id": card.try_get::<Uuid, _>("student_id").unwrap_or_default(),
            "student_name": card.try_get::<String, _>("student_name").unwrap_or_default(),
            "admission_number": card.try_get::<String, _>("admission_number").unwrap_or_default(),
            "roll_number": card.try_get::<Option<String>, _>("roll_number").unwrap_or_default(),
            "class_id": card.try_get::<Uuid, _>("class_id").unwrap_or_default(),
            "class_name": card.try_get::<String, _>("class_name").unwrap_or_default(),
            "section_id": card.try_get::<Option<Uuid>, _>("section_id").unwrap_or_default(),
            "section_name": card.try_get::<Option<String>, _>("section_name").unwrap_or_default(),
            "exam_id": card.try_get::<Uuid, _>("exam_id").unwrap_or_default(),
            "exam_name": card.try_get::<String, _>("exam_name").unwrap_or_default(),
            "total_obtained_marks": card.try_get::<Option<crate::models::Decimal>, _>("total_obtained_marks").unwrap_or_default(),
            "total_maximum_marks": card.try_get::<Option<crate::models::Decimal>, _>("total_maximum_marks").unwrap_or_default(),
            "overall_percentage": card.try_get::<Option<crate::models::Decimal>, _>("overall_percentage").unwrap_or_default(),
            "overall_grade": card.try_get::<Option<String>, _>("overall_grade").unwrap_or_default(),
            "overall_grade_point": card.try_get::<Option<crate::models::Decimal>, _>("overall_grade_point").unwrap_or_default(),
            "result_status": card.try_get::<Option<String>, _>("result_status").unwrap_or_default(),
            "class_rank": card.try_get::<Option<i32>, _>("class_rank").unwrap_or_default(),
            "section_rank": card.try_get::<Option<i32>, _>("section_rank").unwrap_or_default(),
            "class_teacher_remarks": card.try_get::<Option<String>, _>("class_teacher_remarks").unwrap_or_default(),
            "principal_remarks": card.try_get::<Option<String>, _>("principal_remarks").unwrap_or_default(),
            "attendance_percentage": card.try_get::<Option<crate::models::Decimal>, _>("attendance_percentage").unwrap_or_default(),
            "is_published": card.try_get::<Option<bool>, _>("is_published").unwrap_or_default(),
            "published_at": card.try_get::<Option<chrono::DateTime<chrono::Utc>>, _>("published_at").unwrap_or_default(),
            "parent_acknowledged": card.try_get::<Option<bool>, _>("parent_acknowledged").unwrap_or_default()
        },
        "subjects": subjects
    })))
}

pub async fn generate_report_cards(
    State(state): State<Arc<AppState>>,
    Json(req): Json<GenerateReportCardRequest>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    // Get all students in class/section
    let students = sqlx::query(r#"SELECT id FROM students WHERE class_id = $1 AND ($2::uuid IS NULL OR section_id = $2) AND status = 'active'"#)
    .bind(req.class_id)
    .bind(req.section_id)
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    for student in students {
        let student_id: Uuid = student.try_get("id").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
        
        // Calculate totals
        let summary = sqlx::query(r#"
            SELECT 
                COALESCE(SUM(total_marks), 0) as total_obtained,
                COUNT(*) as subject_count,
                COALESCE(AVG(percentage), 0) as avg_percentage,
                COALESCE(AVG(grade_point), 0) as avg_grade_point,
                COUNT(*) FILTER (WHERE is_passed = false) as failed_count
            FROM marks
            WHERE exam_id = $1 AND student_id = $2
            "#)
        .bind(req.exam_id)
        .bind(student_id)
        .fetch_one(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

        // Get total maximum marks
        let max_marks: crate::models::Decimal = sqlx::query_scalar(
            r#"
            SELECT COALESCE(SUM(total_marks), 0) FROM exam_schedules 
            WHERE exam_id = $1 AND class_id = $2 AND ($3::uuid IS NULL OR section_id = $3)
            "#
        )
        .bind(req.exam_id)
        .bind(req.class_id)
        .bind(req.section_id)
        .fetch_one(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

        // Determine grade and status
        let overall_percentage: crate::models::Decimal = summary.try_get::<crate::models::Decimal, _>("avg_percentage")
            .unwrap_or_else(|_| crate::models::Decimal::from(0));
        
        let grade_info = sqlx::query(
            r#"SELECT name FROM grade_scales 
            WHERE school_id = (SELECT id FROM saas_schools LIMIT 1)
            AND min_percentage <= $1 AND max_percentage >= $1
            ORDER BY min_percentage DESC LIMIT 1"#
        )
        .bind(&overall_percentage)
        .fetch_optional(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

        let overall_grade: String = grade_info.map(|g| g.try_get::<String, _>("name").unwrap_or_default()).unwrap_or_else(|| "F".to_string());
        
        let failed_count: i64 = summary.try_get("failed_count").unwrap_or(0);
        let result_status = if failed_count > 0 {
            "failed"
        } else {
            "passed"
        };

        // Insert or update report card
        let report_card = sqlx::query(r#"
            INSERT INTO report_cards (
                school_id, academic_year_id, student_id, class_id, section_id, exam_id,
                total_obtained_marks, total_maximum_marks, overall_percentage,
                overall_grade, overall_grade_point, result_status
            ) VALUES (
                (SELECT id FROM saas_schools LIMIT 1),
                (SELECT academic_year_id FROM exams WHERE id = $1),
                $2, $3, $4, $1, $5, $6, $7, $8, $9, $10
            )
            ON CONFLICT (student_id, exam_id) DO UPDATE SET
                total_obtained_marks = $5,
                total_maximum_marks = $6,
                overall_percentage = $7,
                overall_grade = $8,
                overall_grade_point = $9,
                result_status = $10,
                updated_at = NOW()
            RETURNING id
            "#)
        .bind(req.exam_id)
        .bind(student_id)
        .bind(req.class_id)
        .bind(req.section_id)
        .bind(summary.try_get::<crate::models::Decimal, _>("total_obtained").unwrap_or_else(|_| crate::models::Decimal::from(0)))
        .bind(max_marks)
        .bind(overall_percentage)
        .bind(overall_grade)
        .bind(summary.try_get::<crate::models::Decimal, _>("avg_grade_point").unwrap_or_else(|_| crate::models::Decimal::from(0)))
        .bind(result_status)
        .fetch_one(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

        let report_card_id: Uuid = report_card.try_get("id").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

        // Insert subject-wise details
        sqlx::query(r#"
            INSERT INTO report_card_subjects (
                report_card_id, subject_id, theory_marks, practical_marks,
                total_marks, max_marks, percentage, grade, grade_point,
                is_passed, is_absent, remarks
            )
            SELECT 
                $1, m.subject_id, m.theory_marks, m.practical_marks,
                m.total_marks, es.total_marks, m.percentage, m.grade, m.grade_point,
                m.is_passed, m.is_absent, m.remarks
            FROM marks m
            JOIN exam_schedules es ON m.exam_schedule_id = es.id
            WHERE m.exam_id = $2 AND m.student_id = $3
            ON CONFLICT (report_card_id, subject_id) DO UPDATE SET
                theory_marks = EXCLUDED.theory_marks,
                practical_marks = EXCLUDED.practical_marks,
                total_marks = EXCLUDED.total_marks,
                max_marks = EXCLUDED.max_marks,
                percentage = EXCLUDED.percentage,
                grade = EXCLUDED.grade,
                grade_point = EXCLUDED.grade_point,
                is_passed = EXCLUDED.is_passed,
                is_absent = EXCLUDED.is_absent,
                remarks = EXCLUDED.remarks
            "#)
        .bind(report_card_id)
        .bind(req.exam_id)
        .bind(student_id)
        .execute(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    }

    // Calculate and update ranks
    sqlx::query(r#"
        WITH ranked AS (
            SELECT id, ROW_NUMBER() OVER (PARTITION BY class_id ORDER BY overall_percentage DESC) as class_rank
            FROM report_cards WHERE exam_id = $1
        )
        UPDATE report_cards rc SET class_rank = ranked.class_rank
        FROM ranked WHERE rc.id = ranked.id
        "#)
    .bind(req.exam_id)
    .execute(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(serde_json::json!({"message": "Report cards generated successfully"})))
}

pub async fn publish_results(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
    Json(_req): Json<PublishResultRequest>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    // Get current user from auth context
    let current_user = Uuid::parse_str(&auth.user_id).map_err(|_| StatusCode::BAD_REQUEST)?;
    
    sqlx::query(r#"
        UPDATE report_cards SET
            is_published = true,
            published_at = NOW(),
            published_by = $2
        WHERE exam_id = $1
        "#)
    .bind(id)
    .bind(current_user)
    .execute(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    // Also update exam status
    sqlx::query("UPDATE exams SET is_result_published = true, result_publish_date = NOW() WHERE id = $1")
    .bind(id)
    .execute(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(serde_json::json!({"message": "Results published successfully"})))
}

// ============================================================================
// Exam Statistics
// ============================================================================

pub async fn get_exam_summary(
    State(state): State<Arc<AppState>>,
    Path(id): Path<Uuid>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let row = sqlx::query(
        r#"
        SELECT 
            COUNT(DISTINCT student_id) as total_students,
            COUNT(DISTINCT student_id) FILTER (WHERE is_absent = false) as appeared_students,
            COUNT(DISTINCT student_id) FILTER (WHERE is_passed = true) as passed_students,
            COUNT(DISTINCT student_id) FILTER (WHERE is_passed = false AND is_absent = false) as failed_students,
            COALESCE(
                (COUNT(*) FILTER (WHERE is_passed = true)::numeric / 
                NULLIF(COUNT(*) FILTER (WHERE is_absent = false), 0)) * 100, 0
            ) as pass_percentage,
            COALESCE(AVG(percentage), 0) as average_marks
        FROM marks
        WHERE exam_id = $1
        "#,
    )
    .bind(id)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    let summary = serde_json::json!({
        "total_students": row.try_get::<i64, _>("total_students").unwrap_or(0),
        "appeared_students": row.try_get::<i64, _>("appeared_students").unwrap_or(0),
        "passed_students": row.try_get::<i64, _>("passed_students").unwrap_or(0),
        "failed_students": row.try_get::<i64, _>("failed_students").unwrap_or(0),
        "pass_percentage": row.try_get::<crate::models::Decimal, _>("pass_percentage").unwrap_or_else(|_| crate::models::Decimal::from(0)),
        "average_marks": row.try_get::<crate::models::Decimal, _>("average_marks").unwrap_or_else(|_| crate::models::Decimal::from(0))
    });

    Ok(Json(summary))
}

pub async fn get_subject_statistics(
    State(state): State<Arc<AppState>>,
    Path(id): Path<Uuid>,
) -> Result<Json<Vec<serde_json::Value>>, StatusCode> {
    let rows = sqlx::query(
        r#"
        SELECT 
            m.subject_id,
            sub.name as subject_name,
            COUNT(*) as total_students,
            COUNT(*) FILTER (WHERE m.is_absent = false) as appeared_students,
            COUNT(*) FILTER (WHERE m.is_passed = true) as passed_students,
            COUNT(*) FILTER (WHERE m.is_passed = false AND m.is_absent = false) as failed_students,
            COALESCE(MAX(m.total_marks), 0) as highest_marks,
            COALESCE(MIN(m.total_marks) FILTER (WHERE m.is_absent = false), 0) as lowest_marks,
            COALESCE(AVG(m.total_marks) FILTER (WHERE m.is_absent = false), 0) as average_marks
        FROM marks m
        JOIN subjects sub ON m.subject_id = sub.id
        WHERE m.exam_id = $1
        GROUP BY m.subject_id, sub.name
        ORDER BY sub.name
        "#,
    )
    .bind(id)
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    let result: Vec<serde_json::Value> = rows.into_iter().map(|r| {
        serde_json::json!({
            "subject_id": r.try_get::<Uuid, _>("subject_id").unwrap_or_default(),
            "subject_name": r.try_get::<String, _>("subject_name").unwrap_or_default(),
            "total_students": r.try_get::<i64, _>("total_students").unwrap_or(0),
            "appeared_students": r.try_get::<i64, _>("appeared_students").unwrap_or(0),
            "passed_students": r.try_get::<i64, _>("passed_students").unwrap_or(0),
            "failed_students": r.try_get::<i64, _>("failed_students").unwrap_or(0),
            "highest_marks": r.try_get::<crate::models::Decimal, _>("highest_marks").unwrap_or_else(|_| crate::models::Decimal::from(0)),
            "lowest_marks": r.try_get::<crate::models::Decimal, _>("lowest_marks").unwrap_or_else(|_| crate::models::Decimal::from(0)),
            "average_marks": r.try_get::<crate::models::Decimal, _>("average_marks").unwrap_or_else(|_| crate::models::Decimal::from(0))
        })
    }).collect();

    Ok(Json(result))
}
