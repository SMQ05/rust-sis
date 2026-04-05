//! Teacher Portal Handlers
//!
//! Comprehensive teacher portal functionality including dashboard, routine,
//! attendance, homework, study materials, exams, students, leave, library,
//! notices, and evaluations.

use axum::{
    extract::{Path, Query, State},
    http::StatusCode,
    Extension, Json,
};
use chrono::{DateTime, Datelike, NaiveDate, Utc};
use sqlx::Row;
use serde::{Deserialize, Serialize};
use std::sync::Arc;
use uuid::Uuid;

use crate::{
    middleware::auth::AuthUser,
    models::{
        AttendanceStatus, Decimal
    },
    AppState,
};

fn parse_school_id(auth: &AuthUser) -> Result<Uuid, StatusCode> {
    // school_id is stored in tenant_id field for backward compatibility
    Uuid::parse_str(&auth.tenant_id).map_err(|_| StatusCode::BAD_REQUEST)
}

fn parse_user_id(auth: &AuthUser) -> Result<Uuid, StatusCode> {
    Uuid::parse_str(&auth.user_id).map_err(|_| StatusCode::BAD_REQUEST)
}

async fn get_staff_id_for_user(state: &AppState, user_id: Uuid) -> Result<Option<Uuid>, StatusCode> {
    // staff table links to users table via user_id
    let staff_id = sqlx::query_scalar::<_, Uuid>(
        "SELECT id FROM staff WHERE user_id = $1 AND is_active = true"
    )
    .bind(user_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    Ok(staff_id)
}

// ============================================================================
// 16.1 Teacher Dashboard
// ============================================================================

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct TeacherDashboard {
    pub assigned_classes_count: i64,
    pub total_students: i64,
    pub pending_homework_count: i64,
    pub pending_attendance_count: i64,
    pub upcoming_exams_count: i64,
    pub today_schedule: Vec<TodayScheduleItem>,
    pub recent_notices: Vec<DashboardNotice>,
    pub pending_tasks: Vec<PendingTask>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct TodayScheduleItem {
    pub id: Uuid,
    pub class_name: String,
    pub section_name: String,
    pub subject_name: String,
    pub start_time: String,
    pub end_time: String,
    pub room_number: Option<String>,
    pub period_name: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, sqlx::FromRow)]
pub struct DashboardNotice {
    pub id: Uuid,
    pub title: String,
    pub content: String,
    pub published_at: DateTime<Utc>,
    pub is_pinned: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PendingTask {
    pub task_type: String,
    pub description: String,
    pub due_date: Option<NaiveDate>,
    pub class_name: Option<String>,
    pub subject_name: Option<String>,
}

pub async fn get_teacher_dashboard(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
) -> Result<Json<TeacherDashboard>, StatusCode> {
    let user_id = parse_user_id(&auth)?;
    let staff_id = get_staff_id_for_user(&state, user_id).await?.ok_or(StatusCode::FORBIDDEN)?;

    // Get school_id from staff record
    let school_id_row = sqlx::query("SELECT school_id FROM staff WHERE id = $1")
        .bind(staff_id)
        .fetch_one(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    let school_id: Uuid = school_id_row.try_get("school_id").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    let assigned_classes_count: i64 = sqlx::query_scalar::<_, i64>(
        "SELECT COUNT(DISTINCT (class_id, section_id)) FROM class_routines WHERE teacher_id = $1 AND school_id = $2 AND is_active = true"
    )
    .bind(staff_id).bind(school_id).fetch_one(&state.db).await.map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    let total_students: i64 = sqlx::query_scalar::<_, i64>(
        "SELECT COUNT(DISTINCT s.id) FROM students s INNER JOIN class_routines cr ON s.class_id = cr.class_id WHERE cr.teacher_id = $1 AND cr.school_id = $2 AND s.status = 'active' AND cr.is_active = true"
    )
    .bind(staff_id).bind(school_id).fetch_one(&state.db).await.map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    let pending_homework_count: i64 = sqlx::query_scalar::<_, i64>(
        "SELECT COUNT(DISTINCT h.id) FROM homework h INNER JOIN homework_submissions hs ON h.id = hs.homework_id WHERE h.teacher_id = $1 AND h.school_id = $2 AND hs.status = 'submitted' AND h.deleted_at IS NULL"
    )
    .bind(staff_id).bind(school_id).fetch_one(&state.db).await.map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    let today = Utc::now().date_naive();
    let day_of_week = today.weekday().num_days_from_monday() as i32 + 1;
    
    let pending_attendance_count: i64 = sqlx::query_scalar::<_, i64>(
        "SELECT COUNT(DISTINCT (cr.class_id, cr.section_id)) FROM class_routines cr WHERE cr.teacher_id = $1 AND cr.school_id = $2 AND cr.day_of_week = $3 AND cr.is_active = true AND NOT EXISTS (SELECT 1 FROM attendance a WHERE a.class_id = cr.class_id AND a.attendance_date = $4 AND a.marked_by = $1)"
    )
    .bind(staff_id).bind(school_id).bind(day_of_week).bind(today)
    .fetch_one(&state.db).await.map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    let upcoming_exams_count: i64 = sqlx::query_scalar::<_, i64>(
        "SELECT COUNT(DISTINCT es.id) FROM exam_schedules es INNER JOIN class_routines cr ON es.class_id = cr.class_id WHERE cr.teacher_id = $1 AND cr.school_id = $2 AND es.exam_date BETWEEN CURRENT_DATE AND CURRENT_DATE + INTERVAL '7 days'"
    )
    .bind(staff_id).bind(school_id).fetch_one(&state.db).await.map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    let today_schedule_rows = sqlx::query(
        "SELECT cr.id, c.name as class_name, COALESCE(s.name, 'All Sections') as section_name, sub.name as subject_name, TO_CHAR(cp.start_time, 'HH24:MI') as start_time, TO_CHAR(cp.end_time, 'HH24:MI') as end_time, cr.room_number, cp.name as period_name FROM class_routines cr JOIN classes c ON cr.class_id = c.id LEFT JOIN sections s ON cr.section_id = s.id JOIN subjects sub ON cr.subject_id = sub.id JOIN class_periods cp ON cr.period_id = cp.id WHERE cr.teacher_id = $1 AND cr.school_id = $2 AND cr.day_of_week = $3 AND cr.is_active = true ORDER BY cp.start_time"
    )
    .bind(staff_id).bind(school_id).bind(day_of_week).fetch_all(&state.db).await.map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    let today_schedule: Vec<TodayScheduleItem> = today_schedule_rows.into_iter().map(|r| TodayScheduleItem {
        id: r.try_get("id").unwrap_or(Uuid::nil()),
        class_name: r.try_get("class_name").unwrap_or_default(),
        section_name: r.try_get("section_name").unwrap_or_default(),
        subject_name: r.try_get("subject_name").unwrap_or_default(),
        start_time: r.try_get("start_time").unwrap_or_default(),
        end_time: r.try_get("end_time").unwrap_or_default(),
        room_number: r.try_get("room_number").ok(),
        period_name: r.try_get("period_name").unwrap_or_default(),
    }).collect();

    let recent_notices_rows = sqlx::query(
        "SELECT id, title, content, published_at, is_pinned FROM notices WHERE school_id = $1 AND (target_roles IS NULL OR 'teacher' = ANY(target_roles)) AND (expires_at IS NULL OR expires_at > NOW()) AND is_published = true ORDER BY is_pinned DESC, published_at DESC LIMIT 5"
    )
    .bind(school_id)
    .fetch_all(&state.db).await.map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    let recent_notices: Vec<DashboardNotice> = recent_notices_rows.into_iter().map(|r| DashboardNotice {
        id: r.try_get("id").unwrap_or(Uuid::nil()),
        title: r.try_get("title").unwrap_or_default(),
        content: r.try_get("content").unwrap_or_default(),
        published_at: r.try_get("published_at").unwrap_or(DateTime::UNIX_EPOCH),
        is_pinned: r.try_get("is_pinned").unwrap_or(false),
    }).collect();

    let pending_tasks_rows = sqlx::query(
        "SELECT h.title, h.due_date FROM homework h INNER JOIN homework_submissions hs ON h.id = hs.homework_id WHERE h.teacher_id = $1 AND h.school_id = $2 AND hs.status = 'submitted' AND h.deleted_at IS NULL GROUP BY h.id, h.title, h.due_date ORDER BY h.due_date ASC LIMIT 3"
    )
    .bind(staff_id).bind(school_id).fetch_all(&state.db).await.map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    let pending_tasks: Vec<(String, NaiveDate)> = pending_tasks_rows.into_iter().map(|r| {
        let title: String = r.try_get("title").unwrap_or_default();
        let due_date: NaiveDate = r.try_get("due_date").unwrap_or(NaiveDate::MIN);
        (title, due_date)
    }).collect();
    
    let tasks: Vec<PendingTask> = pending_tasks.into_iter()
        .map(|(desc, due)| PendingTask { task_type: "homework_check".to_string(), description: format!("Check homework: {}", desc), due_date: Some(due), class_name: None, subject_name: None })
        .collect();

    Ok(Json(TeacherDashboard { assigned_classes_count, total_students, pending_homework_count, pending_attendance_count, upcoming_exams_count, today_schedule, recent_notices, pending_tasks: tasks }))
}

// ============================================================================
// 16.2 Class Routine
// ============================================================================

#[derive(Debug, Clone, Deserialize)]
pub struct RoutineQuery {
    pub academic_year_id: Option<Uuid>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct TeacherRoutineItem {
    pub id: Uuid,
    pub day_of_week: i32,
    pub day_name: String,
    pub period_id: Uuid,
    pub period_name: String,
    pub start_time: String,
    pub end_time: String,
    pub class_id: Uuid,
    pub class_name: String,
    pub section_id: Option<Uuid>,
    pub section_name: Option<String>,
    pub subject_id: Uuid,
    pub subject_name: String,
    pub room_number: Option<String>,
}

pub async fn get_my_routine(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Query(params): Query<RoutineQuery>,
) -> Result<Json<Vec<TeacherRoutineItem>>, StatusCode> {
    let user_id = parse_user_id(&auth)?;
    let staff_id = get_staff_id_for_user(&state, user_id).await?.ok_or(StatusCode::FORBIDDEN)?;

    // Get school_id from staff
    let school_id_row = sqlx::query("SELECT school_id FROM staff WHERE id = $1")
        .bind(staff_id)
        .fetch_one(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    let school_id: Uuid = school_id_row.try_get("school_id").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    let academic_year_id = if let Some(year_id) = params.academic_year_id {
        year_id
    } else {
        sqlx::query_scalar::<_, Uuid>("SELECT id FROM academic_years WHERE school_id = $1 AND is_current = true LIMIT 1")
            .bind(school_id)
            .fetch_optional(&state.db).await.map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?.ok_or(StatusCode::BAD_REQUEST)?
    };

    // Use sqlx::query and manual mapping instead of query_as to avoid compile-time checking
    let rows = sqlx::query(
        "SELECT cr.id, cr.day_of_week, CASE cr.day_of_week WHEN 1 THEN 'Monday' WHEN 2 THEN 'Tuesday' WHEN 3 THEN 'Wednesday' WHEN 4 THEN 'Thursday' WHEN 5 THEN 'Friday' WHEN 6 THEN 'Saturday' WHEN 7 THEN 'Sunday' END as day_name, cp.id as period_id, cp.name as period_name, TO_CHAR(cp.start_time, 'HH24:MI') as start_time, TO_CHAR(cp.end_time, 'HH24:MI') as end_time, c.id as class_id, c.name as class_name, s.id as section_id, s.name as section_name, sub.id as subject_id, sub.name as subject_name, cr.room_number FROM class_routines cr JOIN classes c ON cr.class_id = c.id LEFT JOIN sections s ON cr.section_id = s.id JOIN subjects sub ON cr.subject_id = sub.id JOIN class_periods cp ON cr.period_id = cp.id WHERE cr.teacher_id = $1 AND cr.school_id = $2 AND cr.academic_year_id = $3 AND cr.is_active = true ORDER BY cr.day_of_week, cp.start_time"
    )
    .bind(staff_id).bind(school_id).bind(academic_year_id).fetch_all(&state.db).await.map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    
    let routine: Vec<TeacherRoutineItem> = rows.into_iter().map(|r| TeacherRoutineItem {
        id: r.try_get("id").unwrap_or(Uuid::nil()),
        day_of_week: r.try_get("day_of_week").unwrap_or(0),
        day_name: r.try_get("day_name").unwrap_or_default(),
        period_id: r.try_get("period_id").unwrap_or(Uuid::nil()),
        period_name: r.try_get("period_name").unwrap_or_default(),
        start_time: r.try_get("start_time").unwrap_or_default(),
        end_time: r.try_get("end_time").unwrap_or_default(),
        class_id: r.try_get("class_id").unwrap_or(Uuid::nil()),
        class_name: r.try_get("class_name").unwrap_or_default(),
        section_id: r.try_get("section_id").ok(),
        section_name: r.try_get("section_name").ok(),
        subject_id: r.try_get("subject_id").unwrap_or(Uuid::nil()),
        subject_name: r.try_get("subject_name").unwrap_or_default(),
        room_number: r.try_get("room_number").ok(),
    }).collect();

    Ok(Json(routine))
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PrintableRoutine {
    pub teacher_name: String,
    pub academic_year: String,
    pub generated_at: DateTime<Utc>,
    pub schedule: Vec<TeacherRoutineItem>,
}

pub async fn print_my_routine(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Query(params): Query<RoutineQuery>,
) -> Result<Json<PrintableRoutine>, StatusCode> {
    let user_id = parse_user_id(&auth)?;
    let staff_id = get_staff_id_for_user(&state, user_id).await?.ok_or(StatusCode::FORBIDDEN)?;

    // Get school_id from staff
    let staff_row = sqlx::query("SELECT school_id, full_name FROM staff WHERE id = $1")
        .bind(staff_id)
        .fetch_one(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    let school_id: Uuid = staff_row.try_get("school_id").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    let teacher_name: String = staff_row.try_get("full_name").unwrap_or_default();

    let academic_year_id = if let Some(year_id) = params.academic_year_id { year_id } else {
        sqlx::query_scalar::<_, Uuid>("SELECT id FROM academic_years WHERE school_id = $1 AND is_current = true LIMIT 1")
            .bind(school_id)
            .fetch_optional(&state.db).await.map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?.ok_or(StatusCode::BAD_REQUEST)?
    };

    let academic_year: String = sqlx::query_scalar::<_, String>("SELECT title FROM academic_years WHERE school_id = $1 AND id = $2")
        .bind(school_id)
        .bind(academic_year_id).fetch_one(&state.db).await.map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    // Use sqlx::query with manual mapping
    let rows = sqlx::query(
        "SELECT cr.id, cr.day_of_week, CASE cr.day_of_week WHEN 1 THEN 'Monday' WHEN 2 THEN 'Tuesday' WHEN 3 THEN 'Wednesday' WHEN 4 THEN 'Thursday' WHEN 5 THEN 'Friday' WHEN 6 THEN 'Saturday' WHEN 7 THEN 'Sunday' END as day_name, cp.id as period_id, cp.name as period_name, TO_CHAR(cp.start_time, 'HH24:MI') as start_time, TO_CHAR(cp.end_time, 'HH24:MI') as end_time, c.id as class_id, c.name as class_name, s.id as section_id, s.name as section_name, sub.id as subject_id, sub.name as subject_name, cr.room_number FROM class_routines cr JOIN classes c ON cr.class_id = c.id LEFT JOIN sections s ON cr.section_id = s.id JOIN subjects sub ON cr.subject_id = sub.id JOIN class_periods cp ON cr.period_id = cp.id WHERE cr.teacher_id = $1 AND cr.school_id = $2 AND cr.academic_year_id = $3 AND cr.is_active = true ORDER BY cr.day_of_week, cp.start_time"
    )
    .bind(staff_id).bind(school_id).bind(academic_year_id).fetch_all(&state.db).await.map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    
    let schedule: Vec<TeacherRoutineItem> = rows.into_iter().map(|r| TeacherRoutineItem {
        id: r.try_get("id").unwrap_or(Uuid::nil()),
        day_of_week: r.try_get("day_of_week").unwrap_or(0),
        day_name: r.try_get("day_name").unwrap_or_default(),
        period_id: r.try_get("period_id").unwrap_or(Uuid::nil()),
        period_name: r.try_get("period_name").unwrap_or_default(),
        start_time: r.try_get("start_time").unwrap_or_default(),
        end_time: r.try_get("end_time").unwrap_or_default(),
        class_id: r.try_get("class_id").unwrap_or(Uuid::nil()),
        class_name: r.try_get("class_name").unwrap_or_default(),
        section_id: r.try_get("section_id").ok(),
        section_name: r.try_get("section_name").ok(),
        subject_id: r.try_get("subject_id").unwrap_or(Uuid::nil()),
        subject_name: r.try_get("subject_name").unwrap_or_default(),
        room_number: r.try_get("room_number").ok(),
    }).collect();

    Ok(Json(PrintableRoutine { teacher_name, academic_year, generated_at: Utc::now(), schedule }))
}

// ============================================================================
// 16.3 Attendance
// ============================================================================

#[derive(Debug, Clone, Deserialize)]
pub struct MarkStudentAttendanceRequest {
    pub class_id: Uuid,
    pub section_id: Option<Uuid>,
    pub date: NaiveDate,
    pub attendance: Vec<StudentAttendanceRecord>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct StudentAttendanceRecord {
    pub student_id: Uuid,
    pub status: AttendanceStatus,
    pub note: Option<String>,
}

pub async fn mark_student_attendance(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(req): Json<MarkStudentAttendanceRequest>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let user_id = parse_user_id(&auth)?;
    let staff_id = get_staff_id_for_user(&state, user_id).await?.ok_or(StatusCode::FORBIDDEN)?;

    // Get school_id from staff
    let school_id_row = sqlx::query("SELECT school_id FROM staff WHERE id = $1")
        .bind(staff_id)
        .fetch_one(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    let school_id: Uuid = school_id_row.try_get("school_id").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    let teaches_class: bool = sqlx::query_scalar::<_, bool>("SELECT EXISTS(SELECT 1 FROM class_routines WHERE teacher_id = $1 AND school_id = $2 AND class_id = $3 AND ($4::uuid IS NULL OR section_id = $4) AND is_active = true)")
        .bind(staff_id).bind(school_id).bind(req.class_id).bind(req.section_id).fetch_one(&state.db).await.map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    if !teaches_class { return Err(StatusCode::FORBIDDEN); }

    for record in &req.attendance {
        sqlx::query("INSERT INTO attendance (school_id, attendance_date, student_id, class_id, section_id, status, note, marked_by) VALUES ($1, $2, $3, $4, $5, $6, $7, $8) ON CONFLICT (student_id, attendance_date) DO UPDATE SET status = $6, note = $7, marked_by = $8, updated_at = NOW()")
            .bind(school_id).bind(req.date).bind(record.student_id).bind(req.class_id).bind(req.section_id).bind(record.status.clone()).bind(&record.note).bind(staff_id).execute(&state.db).await.map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    }
    Ok(Json(serde_json::json!({"message": "Attendance marked", "count": req.attendance.len()})))
}

#[derive(Debug, Clone, Deserialize)]
pub struct AttendanceReportQuery {
    pub class_id: Uuid,
    pub section_id: Option<Uuid>,
    pub month: i32,
    pub year: i32,
}

#[derive(Debug, Clone, Serialize, Deserialize, sqlx::FromRow)]
pub struct DailyAttendanceSummary {
    pub date: NaiveDate,
    pub present_count: i64,
    pub absent_count: i64,
    pub late_count: i64,
    pub half_day_count: i64,
    pub leave_count: i64,
    pub total_students: i64,
    pub percentage: f64,
}

pub async fn view_attendance_report(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Query(params): Query<AttendanceReportQuery>,
) -> Result<Json<Vec<DailyAttendanceSummary>>, StatusCode> {
    let user_id = parse_user_id(&auth)?;
    let staff_id = get_staff_id_for_user(&state, user_id).await?.ok_or(StatusCode::FORBIDDEN)?;

    // Get school_id from staff
    let school_id_row = sqlx::query("SELECT school_id FROM staff WHERE id = $1")
        .bind(staff_id)
        .fetch_one(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    let school_id: Uuid = school_id_row.try_get("school_id").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    let teaches_class: bool = sqlx::query_scalar::<_, bool>("SELECT EXISTS(SELECT 1 FROM class_routines WHERE teacher_id = $1 AND school_id = $2 AND class_id = $3 AND ($4::uuid IS NULL OR section_id = $4) AND is_active = true)")
        .bind(staff_id).bind(school_id).bind(params.class_id).bind(params.section_id).fetch_one(&state.db).await.map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    if !teaches_class { return Err(StatusCode::FORBIDDEN); }

    let start_date = NaiveDate::from_ymd_opt(params.year, params.month as u32, 1).ok_or(StatusCode::BAD_REQUEST)?;
    let end_date = if params.month == 12 { NaiveDate::from_ymd_opt(params.year + 1, 1, 1) } else { NaiveDate::from_ymd_opt(params.year, (params.month + 1) as u32, 1) }.ok_or(StatusCode::BAD_REQUEST)?.pred_opt().unwrap();

    let total_students: i64 = sqlx::query_scalar::<_, i64>("SELECT COUNT(*) FROM students WHERE school_id = $1 AND class_id = $2 AND ($3::uuid IS NULL OR section_id = $3) AND status = 'active'")
        .bind(school_id).bind(params.class_id).bind(params.section_id).fetch_one(&state.db).await.map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    let summaries = sqlx::query_as::<_, DailyAttendanceSummary>("SELECT attendance_date as date, COUNT(*) FILTER (WHERE status = 'present') as present_count, COUNT(*) FILTER (WHERE status = 'absent') as absent_count, COUNT(*) FILTER (WHERE status = 'late') as late_count, COUNT(*) FILTER (WHERE status = 'half_day') as half_day_count, COUNT(*) FILTER (WHERE status = 'on_leave') as leave_count, $4::bigint as total_students, ROUND((COUNT(*) FILTER (WHERE status IN ('present', 'late'))::numeric / NULLIF($4, 0)) * 100, 2) as percentage FROM attendance WHERE school_id = $1 AND class_id = $2 AND ($3::uuid IS NULL OR section_id = $3) AND attendance_date BETWEEN $5 AND $6 GROUP BY attendance_date ORDER BY attendance_date")
        .bind(school_id).bind(params.class_id).bind(params.section_id).bind(total_students).bind(start_date).bind(end_date)
        .fetch_all(&state.db).await.map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    Ok(Json(summaries))
}

#[derive(Debug, Clone, Serialize, Deserialize, sqlx::FromRow)]
pub struct StudentAttendanceSummary {
    pub student_id: Uuid,
    pub student_name: String,
    pub roll_number: Option<String>,
    pub total_days: i64,
    pub present_days: i64,
    pub absent_days: i64,
    pub late_days: i64,
    pub half_days: i64,
    pub leave_days: i64,
    pub percentage: f64,
}

pub async fn get_attendance_summary(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Query(params): Query<AttendanceReportQuery>,
) -> Result<Json<Vec<StudentAttendanceSummary>>, StatusCode> {
    let user_id = parse_user_id(&auth)?;
    let staff_id = get_staff_id_for_user(&state, user_id).await?.ok_or(StatusCode::FORBIDDEN)?;

    // Get school_id from staff
    let school_id_row = sqlx::query("SELECT school_id FROM staff WHERE id = $1")
        .bind(staff_id)
        .fetch_one(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    let school_id: Uuid = school_id_row.try_get("school_id").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    let teaches_class: bool = sqlx::query_scalar::<_, bool>("SELECT EXISTS(SELECT 1 FROM class_routines WHERE teacher_id = $1 AND school_id = $2 AND class_id = $3 AND ($4::uuid IS NULL OR section_id = $4) AND is_active = true)")
        .bind(staff_id).bind(school_id).bind(params.class_id).bind(params.section_id).fetch_one(&state.db).await.map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    if !teaches_class { return Err(StatusCode::FORBIDDEN); }

    let start_date = NaiveDate::from_ymd_opt(params.year, params.month as u32, 1).ok_or(StatusCode::BAD_REQUEST)?;
    let end_date = if params.month == 12 { NaiveDate::from_ymd_opt(params.year + 1, 1, 1) } else { NaiveDate::from_ymd_opt(params.year, (params.month + 1) as u32, 1) }.ok_or(StatusCode::BAD_REQUEST)?.pred_opt().unwrap();

    let summaries = sqlx::query_as::<_, StudentAttendanceSummary>("SELECT s.id as student_id, s.full_name as student_name, s.roll_number, COUNT(a.id) as total_days, COUNT(a.id) FILTER (WHERE a.status = 'present') as present_days, COUNT(a.id) FILTER (WHERE a.status = 'absent') as absent_days, COUNT(a.id) FILTER (WHERE a.status = 'late') as late_days, COUNT(a.id) FILTER (WHERE a.status = 'half_day') as half_days, COUNT(a.id) FILTER (WHERE a.status = 'on_leave') as leave_days, ROUND((COUNT(a.id) FILTER (WHERE a.status IN ('present', 'late'))::numeric / NULLIF(COUNT(a.id), 0)) * 100, 2) as percentage FROM students s LEFT JOIN attendance a ON s.id = a.student_id AND a.attendance_date BETWEEN $3 AND $4 WHERE s.school_id = $1 AND s.class_id = $2 AND ($5::uuid IS NULL OR s.section_id = $5) AND s.status = 'active' GROUP BY s.id, s.full_name, s.roll_number ORDER BY s.roll_number, s.full_name")
        .bind(school_id).bind(params.class_id).bind(start_date).bind(end_date).bind(params.section_id)
        .fetch_all(&state.db).await.map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    Ok(Json(summaries))
}

// ============================================================================
// 16.4 Homework
// ============================================================================

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Homework {
    pub id: Uuid,
    pub class_id: Uuid,
    pub class_name: String,
    pub section_id: Option<Uuid>,
    pub section_name: Option<String>,
    pub subject_id: Uuid,
    pub subject_name: String,
    pub title: String,
    pub description: Option<String>,
    pub assigned_date: NaiveDate,
    pub due_date: NaiveDate,
    pub max_marks: Option<i32>,
    pub attachments: Option<serde_json::Value>,
    pub submission_count: i64,
    pub pending_grading_count: i64,
    pub created_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct AddHomeworkRequest {
    pub class_id: Uuid,
    pub section_id: Option<Uuid>,
    pub subject_id: Uuid,
    pub title: String,
    pub description: Option<String>,
    pub due_date: NaiveDate,
    pub attachments: Option<serde_json::Value>,
    pub max_marks: Option<i32>,
}

pub async fn add_homework(State(state): State<Arc<AppState>>, Extension(auth): Extension<AuthUser>, Json(req): Json<AddHomeworkRequest>) -> Result<Json<Homework>, StatusCode> {
    let user_id = parse_user_id(&auth)?;
    let staff_id = get_staff_id_for_user(&state, user_id).await?.ok_or(StatusCode::FORBIDDEN)?;
    
    // Get school_id from staff
    let school_id_row = sqlx::query("SELECT school_id FROM staff WHERE id = $1")
        .bind(staff_id)
        .fetch_one(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    let school_id: Uuid = school_id_row.try_get("school_id").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    
    let teaches_subject: bool = sqlx::query_scalar::<_, bool>("SELECT EXISTS(SELECT 1 FROM class_routines WHERE teacher_id = $1 AND school_id = $2 AND class_id = $3 AND subject_id = $4 AND ($5::uuid IS NULL OR section_id = $5) AND is_active = true)").bind(staff_id).bind(school_id).bind(req.class_id).bind(req.subject_id).bind(req.section_id).fetch_one(&state.db).await.map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    if !teaches_subject { return Err(StatusCode::FORBIDDEN); }

    // Use sqlx::query with manual mapping
    let row = sqlx::query(
        "WITH inserted AS (INSERT INTO homework (school_id, teacher_id, class_id, section_id, subject_id, title, description, assigned_date, due_date, max_marks, attachments) VALUES ($1, $2, $3, $4, $5, $6, $7, CURRENT_DATE, $8, $9, $10) RETURNING *) SELECT i.id, i.class_id, c.name as class_name, i.section_id, s.name as section_name, i.subject_id, sub.name as subject_name, i.title, i.description, i.assigned_date, i.due_date, i.max_marks, i.attachments, 0::bigint as submission_count, 0::bigint as pending_grading_count, i.created_at FROM inserted i JOIN classes c ON i.class_id = c.id LEFT JOIN sections s ON i.section_id = s.id JOIN subjects sub ON i.subject_id = sub.id"
    )
    .bind(school_id).bind(staff_id).bind(req.class_id).bind(req.section_id).bind(req.subject_id).bind(&req.title).bind(&req.description).bind(req.due_date).bind(req.max_marks).bind(req.attachments).fetch_one(&state.db).await.map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    
    let homework = Homework {
        id: row.try_get("id").unwrap_or(Uuid::nil()),
        class_id: row.try_get("class_id").unwrap_or(Uuid::nil()),
        class_name: row.try_get("class_name").unwrap_or_default(),
        section_id: row.try_get("section_id").ok(),
        section_name: row.try_get("section_name").ok(),
        subject_id: row.try_get("subject_id").unwrap_or(Uuid::nil()),
        subject_name: row.try_get("subject_name").unwrap_or_default(),
        title: row.try_get("title").unwrap_or_default(),
        description: row.try_get("description").ok(),
        assigned_date: row.try_get("assigned_date").unwrap_or(NaiveDate::MIN),
        due_date: row.try_get("due_date").unwrap_or(NaiveDate::MIN),
        max_marks: row.try_get("max_marks").ok(),
        attachments: row.try_get("attachments").ok(),
        submission_count: row.try_get("submission_count").unwrap_or(0),
        pending_grading_count: row.try_get("pending_grading_count").unwrap_or(0),
        created_at: row.try_get("created_at").unwrap_or(DateTime::UNIX_EPOCH),
    };
    
    Ok(Json(homework))
}

#[derive(Debug, Clone, Deserialize)]
pub struct HomeworkQuery {
    pub class_id: Option<Uuid>,
    pub subject_id: Option<Uuid>,
    pub page: Option<i32>,
    pub limit: Option<i32>,
}

pub async fn list_my_homework(State(state): State<Arc<AppState>>, Extension(auth): Extension<AuthUser>, Query(params): Query<HomeworkQuery>) -> Result<Json<Vec<Homework>>, StatusCode> {
    let user_id = parse_user_id(&auth)?;
    let staff_id = get_staff_id_for_user(&state, user_id).await?.ok_or(StatusCode::FORBIDDEN)?;
    
    // Get school_id from staff
    let school_id_row = sqlx::query("SELECT school_id FROM staff WHERE id = $1")
        .bind(staff_id)
        .fetch_one(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    let school_id: Uuid = school_id_row.try_get("school_id").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    
    let limit = params.limit.unwrap_or(20).clamp(1, 100);
    let offset = ((params.page.unwrap_or(1) - 1) * limit) as i64;

    // Use sqlx::query with manual mapping
    let rows = sqlx::query(
        "SELECT h.id, h.class_id, c.name as class_name, h.section_id, s.name as section_name, h.subject_id, sub.name as subject_name, h.title, h.description, h.assigned_date, h.due_date, h.max_marks, h.attachments, COUNT(hs.id) as submission_count, COUNT(hs.id) FILTER (WHERE hs.status = 'submitted') as pending_grading_count, h.created_at FROM homework h JOIN classes c ON h.class_id = c.id LEFT JOIN sections s ON h.section_id = s.id JOIN subjects sub ON h.subject_id = sub.id LEFT JOIN homework_submissions hs ON h.id = hs.homework_id WHERE h.teacher_id = $1 AND h.school_id = $2 AND h.deleted_at IS NULL AND ($3::uuid IS NULL OR h.class_id = $3) AND ($4::uuid IS NULL OR h.subject_id = $4) GROUP BY h.id, c.name, s.name, sub.name ORDER BY h.created_at DESC LIMIT $5 OFFSET $6"
    )
    .bind(staff_id).bind(school_id).bind(params.class_id).bind(params.subject_id).bind(limit as i64).bind(offset).fetch_all(&state.db).await.map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    
    let homework: Vec<Homework> = rows.into_iter().map(|r| Homework {
        id: r.try_get("id").unwrap_or(Uuid::nil()),
        class_id: r.try_get("class_id").unwrap_or(Uuid::nil()),
        class_name: r.try_get("class_name").unwrap_or_default(),
        section_id: r.try_get("section_id").ok(),
        section_name: r.try_get("section_name").ok(),
        subject_id: r.try_get("subject_id").unwrap_or(Uuid::nil()),
        subject_name: r.try_get("subject_name").unwrap_or_default(),
        title: r.try_get("title").unwrap_or_default(),
        description: r.try_get("description").ok(),
        assigned_date: r.try_get("assigned_date").unwrap_or(NaiveDate::MIN),
        due_date: r.try_get("due_date").unwrap_or(NaiveDate::MIN),
        max_marks: r.try_get("max_marks").ok(),
        attachments: r.try_get("attachments").ok(),
        submission_count: r.try_get("submission_count").unwrap_or(0),
        pending_grading_count: r.try_get("pending_grading_count").unwrap_or(0),
        created_at: r.try_get("created_at").unwrap_or(DateTime::UNIX_EPOCH),
    }).collect();
    
    Ok(Json(homework))
}

#[derive(Debug, Clone, Deserialize)]
pub struct UpdateHomeworkRequest {
    pub title: Option<String>,
    pub description: Option<String>,
    pub due_date: Option<NaiveDate>,
    pub attachments: Option<serde_json::Value>,
    pub max_marks: Option<i32>,
}

pub async fn edit_homework(State(state): State<Arc<AppState>>, Extension(auth): Extension<AuthUser>, Path(id): Path<Uuid>, Json(req): Json<UpdateHomeworkRequest>) -> Result<Json<Homework>, StatusCode> {
    let user_id = parse_user_id(&auth)?;
    let staff_id = get_staff_id_for_user(&state, user_id).await?.ok_or(StatusCode::FORBIDDEN)?;
    
    // Get school_id from staff
    let school_id_row = sqlx::query("SELECT school_id FROM staff WHERE id = $1")
        .bind(staff_id)
        .fetch_one(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    let school_id: Uuid = school_id_row.try_get("school_id").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    
    let can_edit: bool = sqlx::query_scalar::<_, bool>("SELECT NOT EXISTS(SELECT 1 FROM homework_submissions WHERE homework_id = $1) FROM homework WHERE id = $1 AND teacher_id = $2 AND school_id = $3 AND deleted_at IS NULL").bind(id).bind(staff_id).bind(school_id).fetch_optional(&state.db).await.map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?.unwrap_or(false);
    if !can_edit { return Err(StatusCode::FORBIDDEN); }

    // Use sqlx::query with manual mapping
    let row = sqlx::query(
        "WITH updated AS (UPDATE homework SET title = COALESCE($1, title), description = COALESCE($2, description), due_date = COALESCE($3, due_date), attachments = COALESCE($4, attachments), max_marks = COALESCE($5, max_marks), updated_at = NOW() WHERE id = $6 AND teacher_id = $7 AND school_id = $8 RETURNING *) SELECT u.id, u.class_id, c.name as class_name, u.section_id, s.name as section_name, u.subject_id, sub.name as subject_name, u.title, u.description, u.assigned_date, u.due_date, u.max_marks, u.attachments, COUNT(hs.id) as submission_count, COUNT(hs.id) FILTER (WHERE hs.status = 'submitted') as pending_grading_count, u.created_at FROM updated u JOIN classes c ON u.class_id = c.id LEFT JOIN sections s ON u.section_id = s.id JOIN subjects sub ON u.subject_id = sub.id LEFT JOIN homework_submissions hs ON u.id = hs.homework_id GROUP BY u.id, c.name, s.name, sub.name, u.created_at"
    )
    .bind(&req.title).bind(&req.description).bind(req.due_date).bind(req.attachments).bind(req.max_marks).bind(id).bind(staff_id).bind(school_id).fetch_optional(&state.db).await.map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?.ok_or(StatusCode::NOT_FOUND)?;
    
    let homework = Homework {
        id: row.try_get("id").unwrap_or(Uuid::nil()),
        class_id: row.try_get("class_id").unwrap_or(Uuid::nil()),
        class_name: row.try_get("class_name").unwrap_or_default(),
        section_id: row.try_get("section_id").ok(),
        section_name: row.try_get("section_name").ok(),
        subject_id: row.try_get("subject_id").unwrap_or(Uuid::nil()),
        subject_name: row.try_get("subject_name").unwrap_or_default(),
        title: row.try_get("title").unwrap_or_default(),
        description: row.try_get("description").ok(),
        assigned_date: row.try_get("assigned_date").unwrap_or(NaiveDate::MIN),
        due_date: row.try_get("due_date").unwrap_or(NaiveDate::MIN),
        max_marks: row.try_get("max_marks").ok(),
        attachments: row.try_get("attachments").ok(),
        submission_count: row.try_get("submission_count").unwrap_or(0),
        pending_grading_count: row.try_get("pending_grading_count").unwrap_or(0),
        created_at: row.try_get("created_at").unwrap_or(DateTime::UNIX_EPOCH),
    };
    
    Ok(Json(homework))
}

pub async fn delete_homework(State(state): State<Arc<AppState>>, Extension(auth): Extension<AuthUser>, Path(id): Path<Uuid>) -> Result<Json<serde_json::Value>, StatusCode> {
    let user_id = parse_user_id(&auth)?;
    let staff_id = get_staff_id_for_user(&state, user_id).await?.ok_or(StatusCode::FORBIDDEN)?;
    
    // Get school_id from staff
    let school_id_row = sqlx::query("SELECT school_id FROM staff WHERE id = $1")
        .bind(staff_id)
        .fetch_one(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    let school_id: Uuid = school_id_row.try_get("school_id").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    
    let result = sqlx::query("UPDATE homework SET deleted_at = NOW() WHERE id = $1 AND teacher_id = $2 AND school_id = $3 AND deleted_at IS NULL").bind(id).bind(staff_id).bind(school_id).execute(&state.db).await.map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    if result.rows_affected() == 0 { return Err(StatusCode::NOT_FOUND); }
    Ok(Json(serde_json::json!({"message": "Homework deleted"})))
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct HomeworkSubmission {
    pub id: Uuid,
    pub student_id: Uuid,
    pub student_name: String,
    pub roll_number: Option<String>,
    pub submission_date: DateTime<Utc>,
    pub content: Option<String>,
    pub attachments: Option<serde_json::Value>,
    pub status: String,
    pub marks_obtained: Option<f64>,
    pub feedback: Option<String>,
}

pub async fn evaluate_submissions(State(state): State<Arc<AppState>>, Extension(auth): Extension<AuthUser>, Path(homework_id): Path<Uuid>) -> Result<Json<Vec<HomeworkSubmission>>, StatusCode> {
    let user_id = parse_user_id(&auth)?;
    let staff_id = get_staff_id_for_user(&state, user_id).await?.ok_or(StatusCode::FORBIDDEN)?;
    
    // Get school_id from staff
    let school_id_row = sqlx::query("SELECT school_id FROM staff WHERE id = $1")
        .bind(staff_id)
        .fetch_one(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    let school_id: Uuid = school_id_row.try_get("school_id").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    
    let owns_homework: bool = sqlx::query_scalar::<_, bool>("SELECT EXISTS(SELECT 1 FROM homework WHERE id = $1 AND teacher_id = $2 AND school_id = $3 AND deleted_at IS NULL)").bind(homework_id).bind(staff_id).bind(school_id).fetch_one(&state.db).await.map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    if !owns_homework { return Err(StatusCode::FORBIDDEN); }

    // Use sqlx::query with manual mapping
    let rows = sqlx::query("SELECT hs.id, hs.student_id, s.full_name as student_name, s.roll_number, hs.submitted_at as submission_date, hs.submission_text as content, hs.attachments, hs.status, hs.marks_obtained, hs.teacher_feedback as feedback FROM homework_submissions hs JOIN students s ON hs.student_id = s.id WHERE hs.homework_id = $1 ORDER BY hs.submitted_at DESC").bind(homework_id).fetch_all(&state.db).await.map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    
    let submissions: Vec<HomeworkSubmission> = rows.into_iter().map(|r| HomeworkSubmission {
        id: r.try_get("id").unwrap_or(Uuid::nil()),
        student_id: r.try_get("student_id").unwrap_or(Uuid::nil()),
        student_name: r.try_get("student_name").unwrap_or_default(),
        roll_number: r.try_get("roll_number").ok(),
        submission_date: r.try_get("submission_date").unwrap_or(DateTime::UNIX_EPOCH),
        content: r.try_get("content").ok(),
        attachments: r.try_get("attachments").ok(),
        status: r.try_get("status").unwrap_or_default(),
        marks_obtained: r.try_get("marks_obtained").ok(),
        feedback: r.try_get("feedback").ok(),
    }).collect();
    
    Ok(Json(submissions))
}

#[derive(Debug, Clone, Deserialize)]
pub struct GradeSubmissionRequest {
    pub marks: Option<f64>,
    pub feedback: Option<String>,
    pub status: String,
}

pub async fn grade_submission(State(state): State<Arc<AppState>>, Extension(auth): Extension<AuthUser>, Path(submission_id): Path<Uuid>, Json(req): Json<GradeSubmissionRequest>) -> Result<Json<HomeworkSubmission>, StatusCode> {
    let user_id = parse_user_id(&auth)?;
    let staff_id = get_staff_id_for_user(&state, user_id).await?.ok_or(StatusCode::FORBIDDEN)?;
    
    // Get school_id from staff
    let school_id_row = sqlx::query("SELECT school_id FROM staff WHERE id = $1")
        .bind(staff_id)
        .fetch_one(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    let school_id: Uuid = school_id_row.try_get("school_id").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    
    let owns_submission: bool = sqlx::query_scalar::<_, bool>("SELECT EXISTS(SELECT 1 FROM homework_submissions hs JOIN homework h ON hs.homework_id = h.id WHERE hs.id = $1 AND h.teacher_id = $2 AND h.school_id = $3 AND h.deleted_at IS NULL)").bind(submission_id).bind(staff_id).bind(school_id).fetch_one(&state.db).await.map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    if !owns_submission { return Err(StatusCode::FORBIDDEN); }

    // Use sqlx::query with manual mapping
    let row = sqlx::query("WITH updated AS (UPDATE homework_submissions SET marks_obtained = $1, teacher_feedback = $2, status = $3, graded_by = $4, graded_at = NOW(), updated_at = NOW() WHERE id = $5 RETURNING *) SELECT u.id, u.student_id, s.full_name as student_name, s.roll_number, u.submitted_at as submission_date, u.submission_text as content, u.attachments, u.status, u.marks_obtained, u.teacher_feedback as feedback FROM updated u JOIN students s ON u.student_id = s.id").bind(req.marks).bind(&req.feedback).bind(&req.status).bind(staff_id).bind(submission_id).fetch_optional(&state.db).await.map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?.ok_or(StatusCode::NOT_FOUND)?;
    
    let submission = HomeworkSubmission {
        id: row.try_get("id").unwrap_or(Uuid::nil()),
        student_id: row.try_get("student_id").unwrap_or(Uuid::nil()),
        student_name: row.try_get("student_name").unwrap_or_default(),
        roll_number: row.try_get("roll_number").ok(),
        submission_date: row.try_get("submission_date").unwrap_or(DateTime::UNIX_EPOCH),
        content: row.try_get("content").ok(),
        attachments: row.try_get("attachments").ok(),
        status: row.try_get("status").unwrap_or_default(),
        marks_obtained: row.try_get("marks_obtained").ok(),
        feedback: row.try_get("feedback").ok(),
    };
    
    Ok(Json(submission))
}

// ============================================================================
// 16.5 Study Materials
// ============================================================================

#[derive(Debug, Clone, Serialize, Deserialize, sqlx::FromRow)]
pub struct StudyMaterial {
    pub id: Uuid,
    pub title: String,
    pub description: Option<String>,
    pub content_type: String,
    pub class_id: Uuid,
    pub class_name: String,
    pub section_id: Option<Uuid>,
    pub section_name: Option<String>,
    pub subject_id: Uuid,
    pub subject_name: String,
    pub file_url: Option<String>,
    pub is_shared: bool,
    pub download_count: i32,
    pub created_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct UploadContentRequest {
    pub title: String,
    pub description: Option<String>,
    pub content_type: String,
    pub class_id: Uuid,
    pub section_id: Option<Uuid>,
    pub subject_id: Uuid,
    pub file_url: Option<String>,
}

pub async fn upload_content(State(state): State<Arc<AppState>>, Extension(auth): Extension<AuthUser>, Json(req): Json<UploadContentRequest>) -> Result<Json<StudyMaterial>, StatusCode> {
    let user_id = parse_user_id(&auth)?;
    let staff_id = get_staff_id_for_user(&state, user_id).await?.ok_or(StatusCode::FORBIDDEN)?;
    
    // Get school_id from staff
    let school_id_row = sqlx::query("SELECT school_id FROM staff WHERE id = $1")
        .bind(staff_id)
        .fetch_one(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    let school_id: Uuid = school_id_row.try_get("school_id").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    
    let material = sqlx::query_as::<_, StudyMaterial>("WITH inserted AS (INSERT INTO study_materials (school_id, uploaded_by, class_id, section_id, subject_id, title, description, content_type, file_url) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) RETURNING *) SELECT i.id, i.title, i.description, i.content_type, i.class_id, c.name as class_name, i.section_id, s.name as section_name, i.subject_id, sub.name as subject_name, i.file_url, i.is_shared, i.download_count, i.created_at FROM inserted i JOIN classes c ON i.class_id = c.id LEFT JOIN sections s ON i.section_id = s.id JOIN subjects sub ON i.subject_id = sub.id").bind(school_id).bind(staff_id).bind(req.class_id).bind(req.section_id).bind(req.subject_id).bind(&req.title).bind(&req.description).bind(&req.content_type).bind(&req.file_url).fetch_one(&state.db).await.map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    Ok(Json(material))
}

#[derive(Debug, Clone, Deserialize)]
pub struct ContentQuery {
    pub content_type: Option<String>,
    pub class_id: Option<Uuid>,
    pub subject_id: Option<Uuid>,
    pub page: Option<i32>,
    pub limit: Option<i32>,
}

pub async fn list_my_content(State(state): State<Arc<AppState>>, Extension(auth): Extension<AuthUser>, Query(params): Query<ContentQuery>) -> Result<Json<Vec<StudyMaterial>>, StatusCode> {
    let user_id = parse_user_id(&auth)?;
    let staff_id = get_staff_id_for_user(&state, user_id).await?.ok_or(StatusCode::FORBIDDEN)?;
    
    // Get school_id from staff
    let school_id_row = sqlx::query("SELECT school_id FROM staff WHERE id = $1")
        .bind(staff_id)
        .fetch_one(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    let school_id: Uuid = school_id_row.try_get("school_id").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    
    let limit = params.limit.unwrap_or(20).clamp(1, 100);
    let offset = ((params.page.unwrap_or(1) - 1) * limit) as i64;
    let materials = sqlx::query_as::<_, StudyMaterial>("SELECT sm.id, sm.title, sm.description, sm.content_type, sm.class_id, c.name as class_name, sm.section_id, s.name as section_name, sm.subject_id, sub.name as subject_name, sm.file_url, sm.is_shared, sm.download_count, sm.created_at FROM study_materials sm JOIN classes c ON sm.class_id = c.id LEFT JOIN sections s ON sm.section_id = s.id JOIN subjects sub ON sm.subject_id = sub.id WHERE sm.uploaded_by = $1 AND sm.school_id = $2 AND sm.deleted_at IS NULL AND ($3::text IS NULL OR sm.content_type = $3) AND ($4::uuid IS NULL OR sm.class_id = $4) AND ($5::uuid IS NULL OR sm.subject_id = $5) ORDER BY sm.created_at DESC LIMIT $6 OFFSET $7").bind(staff_id).bind(school_id).bind(params.content_type).bind(params.class_id).bind(params.subject_id).bind(limit as i64).bind(offset).fetch_all(&state.db).await.map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    Ok(Json(materials))
}

pub async fn delete_content(State(state): State<Arc<AppState>>, Extension(auth): Extension<AuthUser>, Path(id): Path<Uuid>) -> Result<Json<serde_json::Value>, StatusCode> {
    let user_id = parse_user_id(&auth)?;
    let staff_id = get_staff_id_for_user(&state, user_id).await?.ok_or(StatusCode::FORBIDDEN)?;
    
    // Get school_id from staff
    let school_id_row = sqlx::query("SELECT school_id FROM staff WHERE id = $1")
        .bind(staff_id)
        .fetch_one(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    let school_id: Uuid = school_id_row.try_get("school_id").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    
    let result = sqlx::query("UPDATE study_materials SET deleted_at = NOW() WHERE id = $1 AND uploaded_by = $2 AND school_id = $3 AND deleted_at IS NULL").bind(id).bind(staff_id).bind(school_id).execute(&state.db).await.map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    if result.rows_affected() == 0 { return Err(StatusCode::NOT_FOUND); }
    Ok(Json(serde_json::json!({"message": "Content deleted"})))
}

pub async fn share_with_students(State(state): State<Arc<AppState>>, Extension(auth): Extension<AuthUser>, Path(id): Path<Uuid>) -> Result<Json<StudyMaterial>, StatusCode> {
    let user_id = parse_user_id(&auth)?;
    let staff_id = get_staff_id_for_user(&state, user_id).await?.ok_or(StatusCode::FORBIDDEN)?;
    
    // Get school_id from staff
    let school_id_row = sqlx::query("SELECT school_id FROM staff WHERE id = $1")
        .bind(staff_id)
        .fetch_one(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    let school_id: Uuid = school_id_row.try_get("school_id").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    
    let material = sqlx::query_as::<_, StudyMaterial>("WITH updated AS (UPDATE study_materials SET is_shared = true, shared_at = NOW(), updated_at = NOW() WHERE id = $1 AND uploaded_by = $2 AND school_id = $3 AND deleted_at IS NULL RETURNING *) SELECT u.id, u.title, u.description, u.content_type, u.class_id, c.name as class_name, u.section_id, s.name as section_name, u.subject_id, sub.name as subject_name, u.file_url, u.is_shared, u.download_count, u.created_at FROM updated u JOIN classes c ON u.class_id = c.id LEFT JOIN sections s ON u.section_id = s.id JOIN subjects sub ON u.subject_id = sub.id").bind(id).bind(staff_id).bind(school_id).fetch_optional(&state.db).await.map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?.ok_or(StatusCode::NOT_FOUND)?;
    Ok(Json(material))
}

// ============================================================================
// 16.6 Examination
// ============================================================================

#[derive(Debug, Clone, Serialize, Deserialize, sqlx::FromRow)]
pub struct TeacherExamSchedule {
    pub id: Uuid,
    pub exam_id: Uuid,
    pub exam_name: String,
    pub class_id: Uuid,
    pub class_name: String,
    pub section_id: Option<Uuid>,
    pub section_name: Option<String>,
    pub subject_id: Uuid,
    pub subject_name: String,
    pub exam_date: NaiveDate,
    pub start_time: String,
    pub end_time: String,
    pub room_number: Option<String>,
    pub total_marks: Option<Decimal>,
    pub passing_marks: Option<Decimal>,
    pub marks_entered: bool,
}

pub async fn view_exam_schedule(State(state): State<Arc<AppState>>, Extension(auth): Extension<AuthUser>) -> Result<Json<Vec<TeacherExamSchedule>>, StatusCode> {
    let user_id = parse_user_id(&auth)?;
    let staff_id = get_staff_id_for_user(&state, user_id).await?.ok_or(StatusCode::FORBIDDEN)?;
    
    // Get school_id from staff
    let school_id_row = sqlx::query("SELECT school_id FROM staff WHERE id = $1")
        .bind(staff_id)
        .fetch_one(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    let school_id: Uuid = school_id_row.try_get("school_id").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    
    let schedules = sqlx::query_as::<_, TeacherExamSchedule>("SELECT DISTINCT es.id, es.exam_id, e.name as exam_name, es.class_id, c.name as class_name, es.section_id, s.name as section_name, es.subject_id, sub.name as subject_name, es.exam_date, TO_CHAR(es.start_time, 'HH24:MI') as start_time, TO_CHAR(es.end_time, 'HH24:MI') as end_time, es.room_number, es.total_marks, es.passing_marks, EXISTS(SELECT 1 FROM marks m WHERE m.exam_id = es.exam_id AND m.subject_id = es.subject_id AND m.class_id = es.class_id) as marks_entered FROM exam_schedules es JOIN exams e ON es.exam_id = e.id JOIN classes c ON es.class_id = c.id LEFT JOIN sections s ON es.section_id = s.id JOIN subjects sub ON es.subject_id = sub.id INNER JOIN class_routines cr ON es.class_id = cr.class_id WHERE cr.teacher_id = $1 AND cr.school_id = $2 AND cr.is_active = true AND es.exam_date >= CURRENT_DATE ORDER BY es.exam_date, es.start_time").bind(staff_id).bind(school_id).fetch_all(&state.db).await.map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    Ok(Json(schedules))
}

#[derive(Debug, Clone, Deserialize)]
pub struct StudentMarkEntry {
    pub student_id: Uuid,
    pub marks_obtained: Decimal,
    pub is_absent: Option<bool>,
    pub remarks: Option<String>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct EnterMarksRequest {
    pub exam_id: Uuid,
    pub class_id: Uuid,
    pub section_id: Option<Uuid>,
    pub subject_id: Uuid,
    pub marks: Vec<StudentMarkEntry>,
}

pub async fn enter_marks(State(state): State<Arc<AppState>>, Extension(auth): Extension<AuthUser>, Json(req): Json<EnterMarksRequest>) -> Result<Json<serde_json::Value>, StatusCode> {
    let user_id = parse_user_id(&auth)?;
    let staff_id = get_staff_id_for_user(&state, user_id).await?.ok_or(StatusCode::FORBIDDEN)?;
    
    // Get school_id from staff
    let school_id_row = sqlx::query("SELECT school_id FROM staff WHERE id = $1")
        .bind(staff_id)
        .fetch_one(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    let school_id: Uuid = school_id_row.try_get("school_id").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    
    let teaches_subject: bool = sqlx::query_scalar::<_, bool>("SELECT EXISTS(SELECT 1 FROM class_routines WHERE teacher_id = $1 AND school_id = $2 AND class_id = $3 AND subject_id = $4 AND ($5::uuid IS NULL OR section_id = $5) AND is_active = true)").bind(staff_id).bind(school_id).bind(req.class_id).bind(req.subject_id).bind(req.section_id).fetch_one(&state.db).await.map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    if !teaches_subject { return Err(StatusCode::FORBIDDEN); }

    let total_marks: Option<Decimal> = sqlx::query_scalar::<_, Decimal>("SELECT total_marks FROM exam_schedules WHERE school_id = $1 AND exam_id = $2 AND class_id = $3 AND ($4::uuid IS NULL OR section_id = $4) AND subject_id = $5").bind(school_id).bind(req.exam_id).bind(req.class_id).bind(req.section_id).bind(req.subject_id).fetch_optional(&state.db).await.map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    let max_marks = total_marks.unwrap_or_else(|| Decimal::from(100));

    for entry in &req.marks {
        let percentage = if entry.is_absent.unwrap_or(false) { Decimal::from(0) } else { (entry.marks_obtained.clone() / max_marks.clone()) * Decimal::from(100) };
        let grade_info: Option<(String, Decimal)> = sqlx::query_as("SELECT name, grade_point FROM grade_scales WHERE school_id = $1 AND min_percentage <= $2 AND max_percentage >= $2 ORDER BY min_percentage DESC LIMIT 1").bind(school_id).bind(&percentage).fetch_optional(&state.db).await.map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
        let (grade, grade_point, is_passed) = if entry.is_absent.unwrap_or(false) { (None, None, None) } else { let (g, gp) = grade_info.unwrap_or_else(|| ("F".to_string(), Decimal::from(0))); (Some(g), Some(gp), Some(true)) };
        sqlx::query("INSERT INTO marks (school_id, exam_id, student_id, class_id, section_id, subject_id, total_marks, percentage, grade, grade_point, is_passed, is_absent, remarks, entered_by, entered_at) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, NOW()) ON CONFLICT (exam_id, student_id, subject_id) DO UPDATE SET total_marks = $7, percentage = $8, grade = $9, grade_point = $10, is_passed = $11, is_absent = $12, remarks = $13, entered_by = $14, entered_at = NOW(), updated_at = NOW()").bind(school_id).bind(req.exam_id).bind(entry.student_id).bind(req.class_id).bind(req.section_id).bind(req.subject_id).bind(&entry.marks_obtained).bind(&percentage).bind(&grade).bind(&grade_point).bind(&is_passed).bind(&entry.is_absent).bind(&entry.remarks).bind(staff_id).execute(&state.db).await.map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    }
    Ok(Json(serde_json::json!({"message": "Marks entered", "count": req.marks.len()})))
}

pub async fn view_results(State(state): State<Arc<AppState>>, Extension(auth): Extension<AuthUser>, Query(params): Query<EnterMarksRequest>) -> Result<Json<serde_json::Value>, StatusCode> {
    let user_id = parse_user_id(&auth)?;
    let staff_id = get_staff_id_for_user(&state, user_id).await?.ok_or(StatusCode::FORBIDDEN)?;
    
    // Get school_id from staff
    let school_id_row = sqlx::query("SELECT school_id FROM staff WHERE id = $1")
        .bind(staff_id)
        .fetch_one(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    let school_id: Uuid = school_id_row.try_get("school_id").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    
    let teaches_subject: bool = sqlx::query_scalar::<_, bool>("SELECT EXISTS(SELECT 1 FROM class_routines WHERE teacher_id = $1 AND school_id = $2 AND class_id = $3 AND subject_id = $4 AND ($5::uuid IS NULL OR section_id = $5) AND is_active = true)").bind(staff_id).bind(school_id).bind(params.class_id).bind(params.subject_id).bind(params.section_id).fetch_one(&state.db).await.map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    if !teaches_subject { return Err(StatusCode::FORBIDDEN); }

    let rows = sqlx::query("SELECT m.id, m.student_id, s.full_name as student_name, s.admission_number, m.total_marks, m.percentage, m.grade, m.is_passed, m.is_absent, m.remarks FROM marks m JOIN students s ON m.student_id = s.id WHERE m.school_id = $1 AND m.exam_id = $2 AND m.class_id = $3 AND m.subject_id = $4 AND ($5::uuid IS NULL OR m.section_id = $5) ORDER BY s.full_name").bind(school_id).bind(params.exam_id).bind(params.class_id).bind(params.subject_id).bind(params.section_id).fetch_all(&state.db).await.map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    let marks: Vec<serde_json::Value> = rows.iter().map(|row| {
        serde_json::json!({
            "id": row.try_get::<Uuid, _>("id").unwrap_or_default(),
            "student_id": row.try_get::<Uuid, _>("student_id").unwrap_or_default(),
            "student_name": row.try_get::<String, _>("student_name").unwrap_or_default(),
            "admission_number": row.try_get::<String, _>("admission_number").unwrap_or_default(),
            "total_marks": row.try_get::<Option<Decimal>, _>("total_marks").unwrap_or(None),
            "percentage": row.try_get::<Option<Decimal>, _>("percentage").unwrap_or(None),
            "grade": row.try_get::<Option<String>, _>("grade").unwrap_or(None),
            "is_passed": row.try_get::<Option<bool>, _>("is_passed").unwrap_or(None),
            "is_absent": row.try_get::<Option<bool>, _>("is_absent").unwrap_or(None),
            "remarks": row.try_get::<Option<String>, _>("remarks").unwrap_or(None),
        })
    }).collect();
    Ok(Json(serde_json::json!({"marks": marks})))
}

pub async fn publish_results(State(state): State<Arc<AppState>>, Extension(auth): Extension<AuthUser>, Json(req): Json<EnterMarksRequest>) -> Result<Json<serde_json::Value>, StatusCode> {
    let user_id = parse_user_id(&auth)?;
    let staff_id = get_staff_id_for_user(&state, user_id).await?.ok_or(StatusCode::FORBIDDEN)?;
    
    // Get school_id from staff
    let school_id_row = sqlx::query("SELECT school_id FROM staff WHERE id = $1")
        .bind(staff_id)
        .fetch_one(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    let school_id: Uuid = school_id_row.try_get("school_id").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    
    let teaches_subject: bool = sqlx::query_scalar::<_, bool>("SELECT EXISTS(SELECT 1 FROM class_routines WHERE teacher_id = $1 AND school_id = $2 AND class_id = $3 AND subject_id = $4 AND ($5::uuid IS NULL OR section_id = $5) AND is_active = true)").bind(staff_id).bind(school_id).bind(req.class_id).bind(req.subject_id).bind(req.section_id).fetch_one(&state.db).await.map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    if !teaches_subject { return Err(StatusCode::FORBIDDEN); }

    sqlx::query("UPDATE marks SET is_published = true, published_at = NOW() WHERE school_id = $1 AND exam_id = $2 AND class_id = $3 AND subject_id = $4 AND ($5::uuid IS NULL OR section_id = $5)").bind(school_id).bind(req.exam_id).bind(req.class_id).bind(req.subject_id).bind(req.section_id).execute(&state.db).await.map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    Ok(Json(serde_json::json!({"message": "Results published"})))
}

// ============================================================================
// 16.7 Students
// ============================================================================

#[derive(Debug, Clone, Serialize, Deserialize, sqlx::FromRow)]
pub struct MyStudent {
    pub id: Uuid,
    pub admission_number: String,
    pub roll_number: Option<String>,
    pub full_name: String,
    pub photo_url: Option<String>,
    pub class_id: Uuid,
    pub class_name: String,
    pub section_id: Option<Uuid>,
    pub section_name: Option<String>,
    pub attendance_percentage: Option<f64>,
    pub current_grade: Option<String>,
    pub email: Option<String>,
    pub phone: Option<String>,
}

pub async fn get_my_students(State(state): State<Arc<AppState>>, Extension(auth): Extension<AuthUser>) -> Result<Json<Vec<MyStudent>>, StatusCode> {
    let user_id = parse_user_id(&auth)?;
    let staff_id = get_staff_id_for_user(&state, user_id).await?.ok_or(StatusCode::FORBIDDEN)?;
    
    // Get school_id from staff
    let school_id_row = sqlx::query("SELECT school_id FROM staff WHERE id = $1")
        .bind(staff_id)
        .fetch_one(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    let school_id: Uuid = school_id_row.try_get("school_id").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    
    let students = sqlx::query_as::<_, MyStudent>("SELECT DISTINCT s.id, s.admission_number, s.roll_number, s.full_name, s.photo_url, s.class_id, c.name as class_name, s.section_id, sec.name as section_name, (SELECT ROUND((COUNT(*) FILTER (WHERE a.status IN ('present', 'late'))::numeric / NULLIF(COUNT(*), 0)) * 100, 2) FROM attendance a WHERE a.student_id = s.id AND a.attendance_date >= CURRENT_DATE - INTERVAL '30 days') as attendance_percentage, (SELECT m.grade FROM marks m JOIN exams e ON m.exam_id = e.id WHERE m.student_id = s.id AND m.school_id = $2 ORDER BY e.end_date DESC LIMIT 1) as current_grade, s.email, s.phone FROM students s JOIN classes c ON s.class_id = c.id LEFT JOIN sections sec ON s.section_id = sec.id INNER JOIN class_routines cr ON s.class_id = cr.class_id WHERE cr.teacher_id = $1 AND cr.school_id = $2 AND cr.is_active = true AND s.status = 'active' ORDER BY c.name, sec.name, s.roll_number, s.full_name").bind(staff_id).bind(school_id).fetch_all(&state.db).await.map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    Ok(Json(students))
}

#[derive(Debug, Clone, Serialize, Deserialize, sqlx::FromRow)]
pub struct StudentProfileDetail {
    pub id: Uuid,
    pub admission_number: String,
    pub roll_number: Option<String>,
    pub full_name: String,
    pub first_name: String,
    pub last_name: String,
    pub date_of_birth: Option<NaiveDate>,
    pub gender: Option<String>,
    pub photo_url: Option<String>,
    pub email: Option<String>,
    pub phone: Option<String>,
    pub address: Option<String>,
    pub class_id: Option<Uuid>,
    pub class_name: Option<String>,
    pub section_id: Option<Uuid>,
    pub section_name: Option<String>,
    pub parents: Option<serde_json::Value>,
}

pub async fn view_student_profile(State(state): State<Arc<AppState>>, Extension(auth): Extension<AuthUser>, Path(student_id): Path<Uuid>) -> Result<Json<StudentProfileDetail>, StatusCode> {
    let user_id = parse_user_id(&auth)?;
    let staff_id = get_staff_id_for_user(&state, user_id).await?.ok_or(StatusCode::FORBIDDEN)?;
    
    // Get school_id from staff
    let school_id_row = sqlx::query("SELECT school_id FROM staff WHERE id = $1")
        .bind(staff_id)
        .fetch_one(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    let school_id: Uuid = school_id_row.try_get("school_id").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    
    let student_exists: bool = sqlx::query_scalar::<_, bool>("SELECT EXISTS(SELECT 1 FROM students s INNER JOIN class_routines cr ON s.class_id = cr.class_id WHERE s.id = $1 AND s.school_id = $2 AND cr.teacher_id = $3 AND cr.school_id = $2 AND cr.is_active = true)").bind(student_id).bind(school_id).bind(staff_id).fetch_one(&state.db).await.map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    if !student_exists { return Err(StatusCode::FORBIDDEN); }

    let student = sqlx::query_as::<_, StudentProfileDetail>("SELECT s.id, s.admission_number, s.roll_number, s.full_name, s.first_name, s.last_name, s.date_of_birth, s.gender, s.photo_url, s.email, s.phone, s.address, s.class_id, c.name as class_name, s.section_id, sec.name as section_name, (SELECT json_agg(json_build_object('id', p.id, 'name', p.full_name, 'relation', sp.relation)) FROM student_parents sp JOIN parents p ON sp.parent_id = p.id WHERE sp.student_id = s.id) as parents FROM students s LEFT JOIN classes c ON s.class_id = c.id LEFT JOIN sections sec ON s.section_id = sec.id WHERE s.id = $1 AND s.school_id = $2").bind(student_id).bind(school_id).fetch_optional(&state.db).await.map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?.ok_or(StatusCode::NOT_FOUND)?;
    Ok(Json(student))
}

// ============================================================================
// 16.8 Leave
// ============================================================================

#[derive(Debug, Clone, Serialize, Deserialize, sqlx::FromRow)]
pub struct LeaveApplication {
    pub id: Uuid,
    pub leave_type_id: Uuid,
    pub leave_type_name: String,
    pub start_date: NaiveDate,
    pub end_date: NaiveDate,
    pub reason: String,
    pub document_url: Option<String>,
    pub status: String,
    pub approved_by: Option<Uuid>,
    pub approved_by_name: Option<String>,
    pub approved_at: Option<DateTime<Utc>>,
    pub created_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct ApplyLeaveRequest {
    pub leave_type_id: Uuid,
    pub start_date: NaiveDate,
    pub end_date: NaiveDate,
    pub reason: String,
    pub document_url: Option<String>,
}

pub async fn apply_for_leave(State(state): State<Arc<AppState>>, Extension(auth): Extension<AuthUser>, Json(req): Json<ApplyLeaveRequest>) -> Result<Json<LeaveApplication>, StatusCode> {
    let user_id = parse_user_id(&auth)?;
    let staff_id = get_staff_id_for_user(&state, user_id).await?.ok_or(StatusCode::FORBIDDEN)?;
    
    // Get school_id from staff
    let school_id_row = sqlx::query("SELECT school_id FROM staff WHERE id = $1")
        .bind(staff_id)
        .fetch_one(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    let school_id: Uuid = school_id_row.try_get("school_id").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    
    let leave = sqlx::query_as::<_, LeaveApplication>("WITH inserted AS (INSERT INTO staff_leaves (school_id, staff_id, leave_type_id, start_date, end_date, reason, document_url, status) VALUES ($1, $2, $3, $4, $5, $6, $7, 'pending') RETURNING *) SELECT i.id, i.leave_type_id, lt.name as leave_type_name, i.start_date, i.end_date, i.reason, i.document_url, i.status, i.approved_by, s.full_name as approved_by_name, i.approved_at, i.created_at FROM inserted i JOIN leave_types lt ON i.leave_type_id = lt.id LEFT JOIN staff s ON i.approved_by = s.id").bind(school_id).bind(staff_id).bind(req.leave_type_id).bind(req.start_date).bind(req.end_date).bind(&req.reason).bind(&req.document_url).fetch_one(&state.db).await.map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    Ok(Json(leave))
}

pub async fn get_my_leave_history(State(state): State<Arc<AppState>>, Extension(auth): Extension<AuthUser>) -> Result<Json<Vec<LeaveApplication>>, StatusCode> {
    let user_id = parse_user_id(&auth)?;
    let staff_id = get_staff_id_for_user(&state, user_id).await?.ok_or(StatusCode::FORBIDDEN)?;
    
    // Get school_id from staff
    let school_id_row = sqlx::query("SELECT school_id FROM staff WHERE id = $1")
        .bind(staff_id)
        .fetch_one(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    let school_id: Uuid = school_id_row.try_get("school_id").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    
    let leaves = sqlx::query_as::<_, LeaveApplication>("SELECT sl.id, sl.leave_type_id, lt.name as leave_type_name, sl.start_date, sl.end_date, sl.reason, sl.document_url, sl.status, sl.approved_by, s.full_name as approved_by_name, sl.approved_at, sl.created_at FROM staff_leaves sl JOIN leave_types lt ON sl.leave_type_id = lt.id LEFT JOIN staff s ON sl.approved_by = s.id WHERE sl.staff_id = $1 AND sl.school_id = $2 ORDER BY sl.created_at DESC").bind(staff_id).bind(school_id).fetch_all(&state.db).await.map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    Ok(Json(leaves))
}

#[derive(Debug, Clone, Serialize, Deserialize, sqlx::FromRow)]
pub struct LeaveBalance {
    pub leave_type_id: Uuid,
    pub leave_type_name: String,
    pub total_entitled: i32,
    pub used: i32,
    pub pending: i32,
    pub available: i32,
}

pub async fn get_leave_balance(State(state): State<Arc<AppState>>, Extension(auth): Extension<AuthUser>) -> Result<Json<Vec<LeaveBalance>>, StatusCode> {
    let user_id = parse_user_id(&auth)?;
    let staff_id = get_staff_id_for_user(&state, user_id).await?.ok_or(StatusCode::FORBIDDEN)?;
    
    // Get school_id from staff
    let school_id_row = sqlx::query("SELECT school_id FROM staff WHERE id = $1")
        .bind(staff_id)
        .fetch_one(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    let school_id: Uuid = school_id_row.try_get("school_id").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    
    let balances = sqlx::query_as::<_, LeaveBalance>("SELECT lt.id as leave_type_id, lt.name as leave_type_name, COALESCE(lb.allocated_days, lt.default_days) as total_entitled, COALESCE(lb.used_days, 0) as used, COALESCE(lb.pending_days, 0) as pending, COALESCE(lb.allocated_days, lt.default_days) - COALESCE(lb.used_days, 0) - COALESCE(lb.pending_days, 0) as available FROM leave_types lt LEFT JOIN staff_leave_balances lb ON lt.id = lb.leave_type_id AND lb.staff_id = $1 AND lb.year = EXTRACT(YEAR FROM CURRENT_DATE) WHERE lt.school_id = $2 AND lt.is_active = true ORDER BY lt.name").bind(staff_id).bind(school_id).fetch_all(&state.db).await.map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    Ok(Json(balances))
}

// ============================================================================
// 16.9 Library
// ============================================================================

#[derive(Debug, Clone, Serialize, Deserialize, sqlx::FromRow)]
pub struct LibraryBookView {
    pub id: Uuid,
    pub isbn: Option<String>,
    pub title: String,
    pub author: String,
    pub publisher: Option<String>,
    pub publication_year: Option<i32>,
    pub category_name: String,
    pub available_quantity: i32,
    pub total_quantity: i32,
}

pub async fn view_books(State(state): State<Arc<AppState>>, Extension(auth): Extension<AuthUser>, Query(query): Query<crate::models::ListBooksQuery>) -> Result<Json<Vec<LibraryBookView>>, StatusCode> {
    let school_id = parse_school_id(&auth)?;
    let search_pattern = query.search.as_ref().map(|s| format!("%{}%", s));
    let per_page = query.per_page.unwrap_or(50).clamp(1, 100);
    let offset = ((query.page.unwrap_or(1) - 1) * per_page) as i64;
    let books = sqlx::query_as::<_, LibraryBookView>("SELECT b.id, b.isbn, b.title, b.author, b.publisher, b.publication_year, c.name as category_name, b.available_quantity, b.quantity as total_quantity FROM books b JOIN book_categories c ON b.category_id = c.id WHERE b.school_id = $1 AND b.deleted_at IS NULL AND ($2::uuid IS NULL OR b.category_id = $2) AND ($3::text IS NULL OR b.title ILIKE $3 OR b.author ILIKE $3 OR b.isbn ILIKE $3) ORDER BY b.title LIMIT $4 OFFSET $5").bind(school_id).bind(query.category_id).bind(&search_pattern).bind(per_page as i64).bind(offset).fetch_all(&state.db).await.map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    Ok(Json(books))
}

#[derive(Debug, Clone, Serialize, Deserialize, sqlx::FromRow)]
pub struct MyIssuedBook {
    pub id: Uuid,
    pub book_id: Uuid,
    pub title: String,
    pub author: String,
    pub issue_date: NaiveDate,
    pub due_date: NaiveDate,
    pub return_date: Option<NaiveDate>,
    pub status: String,
    pub renewal_count: i32,
    pub fine_amount: Option<Decimal>,
}

pub async fn get_my_issued_books(State(state): State<Arc<AppState>>, Extension(auth): Extension<AuthUser>) -> Result<Json<Vec<MyIssuedBook>>, StatusCode> {
    let user_id = parse_user_id(&auth)?;
    let staff_id = get_staff_id_for_user(&state, user_id).await?.ok_or(StatusCode::FORBIDDEN)?;
    
    // Get school_id from staff
    let school_id_row = sqlx::query("SELECT school_id FROM staff WHERE id = $1")
        .bind(staff_id)
        .fetch_one(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    let school_id: Uuid = school_id_row.try_get("school_id").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    
    let books = sqlx::query_as::<_, MyIssuedBook>("SELECT bi.id, b.id as book_id, b.title, b.author, bi.issue_date, bi.due_date, bi.return_date, bi.status::text as status, bi.renewal_count, bi.fine_amount FROM book_issuances bi JOIN books b ON bi.book_id = b.id WHERE bi.staff_id = $1 AND bi.school_id = $2 ORDER BY bi.issue_date DESC").bind(staff_id).bind(school_id).fetch_all(&state.db).await.map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    Ok(Json(books))
}

// ============================================================================
// 16.10 Noticeboard
// ============================================================================

#[derive(Debug, Clone, Serialize, Deserialize, sqlx::FromRow)]
pub struct TeacherNotice {
    pub id: Uuid,
    pub title: String,
    pub content: String,
    pub category: Option<String>,
    pub is_pinned: bool,
    pub published_at: DateTime<Utc>,
    pub expires_at: Option<DateTime<Utc>>,
    pub attachment_url: Option<String>,
}

pub async fn view_notices(State(state): State<Arc<AppState>>, Extension(auth): Extension<AuthUser>) -> Result<Json<Vec<TeacherNotice>>, StatusCode> {
    let user_id = parse_user_id(&auth)?;
    let staff_id = get_staff_id_for_user(&state, user_id).await?.ok_or(StatusCode::FORBIDDEN)?;
    
    // Get school_id from staff
    let school_id_row = sqlx::query("SELECT school_id FROM staff WHERE id = $1")
        .bind(staff_id)
        .fetch_one(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    let school_id: Uuid = school_id_row.try_get("school_id").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    
    let notices = sqlx::query_as::<_, TeacherNotice>("SELECT id, title, content, category, is_pinned, published_at, expires_at, attachment_url FROM notices WHERE school_id = $1 AND (target_roles IS NULL OR 'teacher' = ANY(target_roles)) AND (expires_at IS NULL OR expires_at > NOW()) AND is_published = true ORDER BY is_pinned DESC, published_at DESC").bind(school_id).fetch_all(&state.db).await.map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    Ok(Json(notices))
}

pub async fn get_notice_detail(State(state): State<Arc<AppState>>, Extension(auth): Extension<AuthUser>, Path(id): Path<Uuid>) -> Result<Json<TeacherNotice>, StatusCode> {
    let user_id = parse_user_id(&auth)?;
    let staff_id = get_staff_id_for_user(&state, user_id).await?.ok_or(StatusCode::FORBIDDEN)?;
    
    // Get school_id from staff
    let school_id_row = sqlx::query("SELECT school_id FROM staff WHERE id = $1")
        .bind(staff_id)
        .fetch_one(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    let school_id: Uuid = school_id_row.try_get("school_id").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    
    let notice = sqlx::query_as::<_, TeacherNotice>("SELECT id, title, content, category, is_pinned, published_at, expires_at, attachment_url FROM notices WHERE school_id = $1 AND id = $2 AND (target_roles IS NULL OR 'teacher' = ANY(target_roles)) AND (expires_at IS NULL OR expires_at > NOW()) AND is_published = true").bind(school_id).bind(id).fetch_optional(&state.db).await.map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?.ok_or(StatusCode::NOT_FOUND)?;
    Ok(Json(notice))
}

// ============================================================================
// 16.11 Teacher Evaluation
// ============================================================================

#[derive(Debug, Clone, Serialize, Deserialize, sqlx::FromRow)]
pub struct TeacherEvaluation {
    pub id: Uuid,
    pub evaluation_type: String,
    pub academic_year: String,
    pub evaluated_by: String,
    pub evaluation_date: DateTime<Utc>,
    pub overall_score: Option<Decimal>,
    pub overall_rating: Option<String>,
    pub status: String,
}

pub async fn view_my_evaluations(State(state): State<Arc<AppState>>, Extension(auth): Extension<AuthUser>) -> Result<Json<Vec<TeacherEvaluation>>, StatusCode> {
    let user_id = parse_user_id(&auth)?;
    let staff_id = get_staff_id_for_user(&state, user_id).await?.ok_or(StatusCode::FORBIDDEN)?;
    
    // Get school_id from staff
    let school_id_row = sqlx::query("SELECT school_id FROM staff WHERE id = $1")
        .bind(staff_id)
        .fetch_one(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    let school_id: Uuid = school_id_row.try_get("school_id").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    
    let evaluations = sqlx::query_as::<_, TeacherEvaluation>("SELECT te.id, te.evaluation_type, ay.title as academic_year, COALESCE(s.full_name, 'Admin') as evaluated_by, te.evaluation_date, te.overall_score, te.overall_rating, te.status FROM teacher_evaluations te LEFT JOIN academic_years ay ON te.academic_year_id = ay.id LEFT JOIN staff s ON te.evaluated_by = s.id WHERE te.teacher_id = $1 AND te.school_id = $2 ORDER BY te.evaluation_date DESC").bind(staff_id).bind(school_id).fetch_all(&state.db).await.map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    Ok(Json(evaluations))
}

#[derive(Debug, Clone, Serialize, Deserialize, sqlx::FromRow)]
pub struct EvaluationDetail {
    pub id: Uuid,
    pub evaluation_type: String,
    pub academic_year: String,
    pub evaluated_by: String,
    pub evaluation_date: DateTime<Utc>,
    pub overall_score: Option<Decimal>,
    pub overall_rating: Option<String>,
    pub status: String,
    pub criteria_scores: Option<serde_json::Value>,
    pub strengths: Option<String>,
    pub areas_for_improvement: Option<String>,
    pub recommendations: Option<String>,
    pub feedback: Option<String>,
}

pub async fn get_evaluation_reports(State(state): State<Arc<AppState>>, Extension(auth): Extension<AuthUser>, Path(id): Path<Uuid>) -> Result<Json<EvaluationDetail>, StatusCode> {
    let user_id = parse_user_id(&auth)?;
    let staff_id = get_staff_id_for_user(&state, user_id).await?.ok_or(StatusCode::FORBIDDEN)?;
    
    // Get school_id from staff
    let school_id_row = sqlx::query("SELECT school_id FROM staff WHERE id = $1")
        .bind(staff_id)
        .fetch_one(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    let school_id: Uuid = school_id_row.try_get("school_id").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    
    let evaluation = sqlx::query_as::<_, EvaluationDetail>("SELECT te.id, te.evaluation_type, ay.title as academic_year, COALESCE(s.full_name, 'Admin') as evaluated_by, te.evaluation_date, te.overall_score, te.overall_rating, te.status, (SELECT json_agg(json_build_object('criteria', ec.name, 'score', tec.score)) FROM teacher_evaluation_criteria tec JOIN evaluation_criteria ec ON tec.criteria_id = ec.id WHERE tec.evaluation_id = te.id) as criteria_scores, te.strengths, te.areas_for_improvement, te.recommendations, te.feedback FROM teacher_evaluations te LEFT JOIN academic_years ay ON te.academic_year_id = ay.id LEFT JOIN staff s ON te.evaluated_by = s.id WHERE te.id = $1 AND te.teacher_id = $2 AND te.school_id = $3").bind(id).bind(staff_id).bind(school_id).fetch_optional(&state.db).await.map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?.ok_or(StatusCode::NOT_FOUND)?;
    Ok(Json(evaluation))
}
