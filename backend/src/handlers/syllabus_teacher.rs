//! Syllabus Teacher Handlers
//!
//! Teacher-facing functions for syllabus progress tracking:
//! - View assigned subjects and classes
//! - Update topic progress
//! - Create teaching logs
//! - Generate weekly reports

use axum::{
    extract::{Path, Query, State},
    http::StatusCode,
    Extension, Json,
};
use chrono::{Datelike, NaiveDate};
use serde::{Deserialize, Serialize};
use sqlx::FromRow;
use std::sync::Arc;
use uuid::Uuid;

use crate::{middleware::auth::AuthUser, AppState};

// ============================================================================
// Helper Functions
// ============================================================================

fn parse_uuid(id: &str) -> Result<Uuid, StatusCode> {
    Uuid::parse_str(id).map_err(|_| StatusCode::BAD_REQUEST)
}

async fn get_staff_id_for_user(
    state: &AppState,
    user_id: Uuid,
) -> Result<Option<Uuid>, StatusCode> {
    sqlx::query_scalar::<_, Uuid>("SELECT id FROM staff WHERE user_id = $1 AND is_active = true")
        .bind(user_id)
        .fetch_optional(&state.db)
        .await
        .map_err(|e| {
            tracing::error!("Failed to get staff id: {}", e);
            StatusCode::INTERNAL_SERVER_ERROR
        })
}

// ============================================================================
// Models
// ============================================================================

#[derive(Debug, Clone, Serialize, FromRow)]
pub struct TeacherSubjectAssignment {
    pub assignment_id: Uuid,
    pub subject_id: Uuid,
    pub subject_name: String,
    pub subject_code: Option<String>,
    pub grade_id: Uuid,
    pub grade_name: String,
    pub year_id: Uuid,
    pub year_name: String,
}

#[derive(Debug, Clone, Serialize)]
pub struct ClassSyllabusProgress {
    pub subject_id: Uuid,
    pub subject_name: String,
    pub total_topics: i64,
    pub completed_topics: i64,
    pub in_progress_topics: i64,
    pub delayed_topics: i64,
    pub overall_percentage: f64,
    pub chapters: Vec<ChapterProgress>,
}

#[derive(Debug, Clone, Serialize)]
pub struct ChapterProgress {
    pub chapter_id: Uuid,
    pub chapter_name: String,
    pub chapter_order: i32,
    pub total_topics: i64,
    pub completed_topics: i64,
    pub topics: Vec<TopicProgress>,
}

#[derive(Debug, Clone, Serialize, FromRow)]
pub struct TopicProgress {
    pub topic_id: Uuid,
    pub topic_name: String,
    pub topic_order: i32,
    pub expected_week: Option<i32>,
    pub estimated_hours: Option<i32>,
    pub priority_level: Option<String>,
    pub status: String,
    pub completion_percentage: i32,
    pub notes: Option<String>,
    pub started_at: Option<chrono::DateTime<chrono::Utc>>,
    pub completed_at: Option<chrono::DateTime<chrono::Utc>>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct ProgressUpdateRequest {
    pub class_id: Uuid,
    pub section_id: Option<Uuid>,
    pub status: String, // "not_started", "in_progress", "completed", "delayed"
    pub completion_percentage: i32,
    pub notes: Option<String>,
}

#[derive(Debug, Clone, Serialize, FromRow)]
pub struct TeachingLog {
    pub id: Uuid,
    pub topic_id: Uuid,
    pub topic_name: String,
    pub chapter_name: String,
    pub subject_name: String,
    pub class_id: Uuid,
    pub class_name: String,
    pub section_name: Option<String>,
    pub log_date: NaiveDate,
    pub hours_taught: Option<i32>,
    pub status: Option<String>,
    pub notes: Option<String>,
    pub created_at: Option<chrono::DateTime<chrono::Utc>>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct CreateTeachingLogRequest {
    pub topic_id: Uuid,
    pub class_id: Uuid,
    pub section_id: Option<Uuid>,
    pub log_date: NaiveDate,
    pub hours_taught: i32,
    pub status: String, // "completed", "partial", "rescheduled"
    pub notes: Option<String>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct UpdateTeachingLogRequest {
    pub hours_taught: Option<i32>,
    pub status: Option<String>,
    pub notes: Option<String>,
}

#[derive(Debug, Clone, Serialize)]
pub struct WeeklyReport {
    pub week_start: NaiveDate,
    pub week_end: NaiveDate,
    pub total_hours: i64,
    pub topics_covered: i64,
    pub topics_completed: i64,
    pub daily_breakdown: Vec<DailyTeachingSummary>,
}

#[derive(Debug, Clone, Serialize)]
pub struct DailyTeachingSummary {
    pub date: NaiveDate,
    pub hours_taught: i64,
    pub topics_count: i64,
}

// ============================================================================
// Teacher Subject & Class Management
// ============================================================================

/// GET /teacher/syllabus - List my assigned subjects/classes
pub async fn list_my_syllabus(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
) -> Result<Json<Vec<TeacherSubjectAssignment>>, StatusCode> {
    let user_id = parse_uuid(&auth.user_id)?;
    let staff_id = get_staff_id_for_user(&state, user_id)
        .await?
        .ok_or(StatusCode::FORBIDDEN)?;

    let assignments = sqlx::query_as::<_, TeacherSubjectAssignment>("SELECT tsa.id as assignment_id, ss.id as subject_id, ss.subject_name, ss.subject_code,
                sg.id as grade_id, sg.grade_name, sy.id as year_id, sy.year_name
         FROM teacher_syllabus_assignments tsa
         JOIN syllabus_subjects ss ON tsa.subject_id = ss.id
         JOIN syllabus_grades sg ON ss.grade_id = sg.id
         JOIN syllabus_years sy ON sg.year_id = sy.id
         WHERE tsa.teacher_id = $1 AND tsa.is_active = true AND sy.is_active = true
         ORDER BY sy.start_date DESC, sg.grade_order, ss.subject_name")
    .bind(staff_id)
    .fetch_all(&state.db)
    .await
    .map_err(|e| {
        tracing::error!("Failed to list teacher syllabus: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    Ok(Json(assignments))
}

// ============================================================================
// Class Progress Management
// ============================================================================

/// GET /teacher/syllabus/classes/{id}/progress - Get syllabus progress for a class
pub async fn get_class_progress(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(class_id): Path<Uuid>,
    Query(params): Query<std::collections::HashMap<String, String>>,
) -> Result<Json<ClassSyllabusProgress>, StatusCode> {
    let user_id = parse_uuid(&auth.user_id)?;
    let staff_id = get_staff_id_for_user(&state, user_id)
        .await?
        .ok_or(StatusCode::FORBIDDEN)?;

    let subject_id = params
        .get("subject_id")
        .and_then(|s| Uuid::parse_str(s).ok())
        .ok_or(StatusCode::BAD_REQUEST)?;

    let section_id = params
        .get("section_id")
        .and_then(|s| Uuid::parse_str(s).ok());

    // Verify teacher is assigned to this subject
    let is_assigned: bool = sqlx::query_scalar(
        "SELECT EXISTS(SELECT 1 FROM teacher_syllabus_assignments 
                       WHERE teacher_id = $1 AND subject_id = $2 AND is_active = true)",
    )
    .bind(staff_id)
    .bind(subject_id)
    .fetch_one(&state.db)
    .await
    .map_err(|e| {
        tracing::error!("Failed to verify assignment: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    if !is_assigned {
        return Err(StatusCode::FORBIDDEN);
    }

    // Get subject info
    let (subject_name,): (String,) =
        sqlx::query_as("SELECT subject_name FROM syllabus_subjects WHERE id = $1")
            .bind(subject_id)
            .fetch_one(&state.db)
            .await
            .map_err(|e| {
                tracing::error!("Failed to get subject: {}", e);
                StatusCode::INTERNAL_SERVER_ERROR
            })?;

    // Get total topics count
    let total_topics: i64 = sqlx::query_scalar(
        "SELECT COUNT(*) FROM syllabus_topics st
         JOIN syllabus_chapters sc ON st.chapter_id = sc.id
         WHERE sc.subject_id = $1",
    )
    .bind(subject_id)
    .fetch_one(&state.db)
    .await
    .map_err(|e| {
        tracing::error!("Failed to count topics: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    // Get progress counts
    let completed_topics: i64 = sqlx::query_scalar(
        "SELECT COUNT(*) FROM teacher_topic_progress 
         WHERE teacher_id = $1 AND class_id = $2 AND ($3::uuid IS NULL OR section_id = $3) 
         AND status = 'completed'",
    )
    .bind(staff_id)
    .bind(class_id)
    .bind(section_id)
    .fetch_one(&state.db)
    .await
    .map_err(|e| {
        tracing::error!("Failed to count completed topics: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    let in_progress_topics: i64 = sqlx::query_scalar(
        "SELECT COUNT(*) FROM teacher_topic_progress 
         WHERE teacher_id = $1 AND class_id = $2 AND ($3::uuid IS NULL OR section_id = $3) 
         AND status = 'in_progress'",
    )
    .bind(staff_id)
    .bind(class_id)
    .bind(section_id)
    .fetch_one(&state.db)
    .await
    .map_err(|e| {
        tracing::error!("Failed to count in_progress topics: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    let delayed_topics: i64 = sqlx::query_scalar(
        "SELECT COUNT(*) FROM teacher_topic_progress 
         WHERE teacher_id = $1 AND class_id = $2 AND ($3::uuid IS NULL OR section_id = $3) 
         AND status = 'delayed'",
    )
    .bind(staff_id)
    .bind(class_id)
    .bind(section_id)
    .fetch_one(&state.db)
    .await
    .map_err(|e| {
        tracing::error!("Failed to count delayed topics: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    let overall_percentage = if total_topics > 0 {
        ((completed_topics as f64 / total_topics as f64) * 100.0).min(100.0)
    } else {
        0.0
    };

    // Get chapters with topics
    let chapters = sqlx::query_as::<_, (Uuid, String, i32, Option<String>)>(
        "SELECT id, chapter_name, chapter_order, description 
         FROM syllabus_chapters 
         WHERE subject_id = $1 
         ORDER BY chapter_order",
    )
    .bind(subject_id)
    .fetch_all(&state.db)
    .await
    .map_err(|e| {
        tracing::error!("Failed to get chapters: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    let mut chapters_progress: Vec<ChapterProgress> = Vec::new();

    for (chapter_id, chapter_name, chapter_order, _) in chapters {
        let chapter_total: i64 =
            sqlx::query_scalar("SELECT COUNT(*) FROM syllabus_topics WHERE chapter_id = $1")
                .bind(chapter_id)
                .fetch_one(&state.db)
                .await
                .map_err(|e| {
                    tracing::error!("Failed to count chapter topics: {}", e);
                    StatusCode::INTERNAL_SERVER_ERROR
                })?;

        let chapter_completed: i64 = sqlx::query_scalar(
            "SELECT COUNT(*) FROM teacher_topic_progress 
             WHERE teacher_id = $1 AND class_id = $2 AND ($3::uuid IS NULL OR section_id = $3) 
             AND topic_id IN (SELECT id FROM syllabus_topics WHERE chapter_id = $4)
             AND status = 'completed'",
        )
        .bind(staff_id)
        .bind(class_id)
        .bind(section_id)
        .bind(chapter_id)
        .fetch_one(&state.db)
        .await
        .map_err(|e| {
            tracing::error!("Failed to count completed chapter topics: {}", e);
            StatusCode::INTERNAL_SERVER_ERROR
        })?;

        let topics = sqlx::query_as::<_, TopicProgress>(
            "SELECT st.id as topic_id, st.topic_name, st.topic_order, st.expected_week, 
                    st.estimated_hours, st.priority_level,
                    COALESCE(ttp.status, 'not_started') as status,
                    COALESCE(ttp.completion_percentage, 0) as completion_percentage,
                    ttp.notes, ttp.started_at, ttp.completed_at
             FROM syllabus_topics st
             LEFT JOIN teacher_topic_progress ttp ON st.id = ttp.topic_id 
                AND ttp.teacher_id = $1 AND ttp.class_id = $2 AND ($3::uuid IS NULL OR ttp.section_id = $3)
             WHERE st.chapter_id = $4
             ORDER BY st.topic_order"
        )
        .bind(staff_id)
        .bind(class_id)
        .bind(section_id)
        .bind(chapter_id)
        .fetch_all(&state.db)
        .await
        .map_err(|e| {
            tracing::error!("Failed to get topics: {}", e);
            StatusCode::INTERNAL_SERVER_ERROR
        })?;

        chapters_progress.push(ChapterProgress {
            chapter_id,
            chapter_name,
            chapter_order,
            total_topics: chapter_total,
            completed_topics: chapter_completed,
            topics,
        });
    }

    Ok(Json(ClassSyllabusProgress {
        subject_id,
        subject_name,
        total_topics,
        completed_topics,
        in_progress_topics,
        delayed_topics,
        overall_percentage,
        chapters: chapters_progress,
    }))
}

/// POST /teacher/syllabus/topics/{id}/progress - Update topic progress
pub async fn update_topic_progress(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(topic_id): Path<Uuid>,
    Json(req): Json<ProgressUpdateRequest>,
) -> Result<Json<TopicProgress>, StatusCode> {
    let user_id = parse_uuid(&auth.user_id)?;
    let staff_id = get_staff_id_for_user(&state, user_id)
        .await?
        .ok_or(StatusCode::FORBIDDEN)?;
    let school_id = parse_uuid(&auth.tenant_id)?;

    // Validate status
    let valid_statuses = ["not_started", "in_progress", "completed", "delayed", "skipped"];
    if !valid_statuses.contains(&req.status.as_str()) {
        return Err(StatusCode::BAD_REQUEST);
    }

    // Ensure completion_percentage is within bounds
    let percentage = req.completion_percentage.clamp(0, 100);

    // Determine started_at and completed_at based on status
    let started_at: Option<chrono::DateTime<chrono::Utc>> = match req.status.as_str() {
        "in_progress" | "completed" => Some(chrono::Utc::now()),
        _ => None,
    };

    let completed_at: Option<chrono::DateTime<chrono::Utc>> =
        if req.status == "completed" || percentage == 100 {
            Some(chrono::Utc::now())
        } else {
            None
        };

    let progress = sqlx::query_as::<_, TopicProgress>("INSERT INTO teacher_topic_progress 
            (school_id, teacher_id, topic_id, class_id, section_id, status, 
             completion_percentage, notes, started_at, completed_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
         ON CONFLICT (school_id, teacher_id, topic_id, class_id, section_id) 
         DO UPDATE SET 
             status = $6,
             completion_percentage = $7,
             notes = COALESCE($8, teacher_topic_progress.notes),
             started_at = COALESCE($9, teacher_topic_progress.started_at),
             completed_at = $10,
             updated_at = NOW()
         RETURNING 
            topic_id, 
            (SELECT topic_name FROM syllabus_topics WHERE id = $3) as topic_name,
            (SELECT topic_order FROM syllabus_topics WHERE id = $3) as topic_order,
            (SELECT expected_week FROM syllabus_topics WHERE id = $3) as expected_week,
            (SELECT estimated_hours FROM syllabus_topics WHERE id = $3) as estimated_hours,
            (SELECT priority_level FROM syllabus_topics WHERE id = $3) as priority_level,
            status, completion_percentage, notes, started_at, completed_at")
    .bind(school_id)
    .bind(staff_id)
    .bind(topic_id)
    .bind(req.class_id)
    .bind(req.section_id)
    .bind(&req.status)
    .bind(percentage)
    .bind(&req.notes)
    .bind(started_at)
    .bind(completed_at)
    .fetch_one(&state.db)
    .await
    .map_err(|e| {
        tracing::error!("Failed to update topic progress: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    Ok(Json(progress))
}

// ============================================================================
// Teaching Logs
// ============================================================================

#[derive(Debug, Clone, Deserialize)]
pub struct TeachingLogQuery {
    pub start_date: Option<NaiveDate>,
    pub end_date: Option<NaiveDate>,
    pub page: Option<i32>,
    pub limit: Option<i32>,
}

/// GET /teacher/teaching-logs - List my teaching logs
pub async fn list_teaching_logs(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Query(params): Query<TeachingLogQuery>,
) -> Result<Json<Vec<TeachingLog>>, StatusCode> {
    let user_id = parse_uuid(&auth.user_id)?;
    let staff_id = get_staff_id_for_user(&state, user_id)
        .await?
        .ok_or(StatusCode::FORBIDDEN)?;

    let limit = params.limit.unwrap_or(20).clamp(1, 100);
    let offset = ((params.page.unwrap_or(1) - 1) * limit) as i64;

    let logs = sqlx::query_as::<_, TeachingLog>("SELECT tl.id, tl.topic_id, st.topic_name, sc.chapter_name, ss.subject_name,
                tl.class_id, c.name as class_name, sec.name as section_name,
                tl.log_date, tl.hours_taught, tl.status, tl.notes, tl.created_at
         FROM teaching_logs tl
         JOIN syllabus_topics st ON tl.topic_id = st.id
         JOIN syllabus_chapters sc ON st.chapter_id = sc.id
         JOIN syllabus_subjects ss ON sc.subject_id = ss.id
         JOIN classes c ON tl.class_id = c.id
         LEFT JOIN sections sec ON tl.section_id = sec.id
         WHERE tl.teacher_id = $1
         AND ($2::date IS NULL OR tl.log_date >= $2)
         AND ($3::date IS NULL OR tl.log_date <= $3)
         ORDER BY tl.log_date DESC, tl.created_at DESC
         LIMIT $4 OFFSET $5")
    .bind(staff_id)
    .bind(params.start_date)
    .bind(params.end_date)
    .bind(limit as i64)
    .bind(offset)
    .fetch_all(&state.db)
    .await
    .map_err(|e| {
        tracing::error!("Failed to list teaching logs: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    Ok(Json(logs))
}

/// POST /teacher/teaching-logs - Create teaching log
pub async fn create_teaching_log(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(req): Json<CreateTeachingLogRequest>,
) -> Result<(StatusCode, Json<TeachingLog>), StatusCode> {
    let user_id = parse_uuid(&auth.user_id)?;
    let staff_id = get_staff_id_for_user(&state, user_id)
        .await?
        .ok_or(StatusCode::FORBIDDEN)?;
    let school_id = parse_uuid(&auth.tenant_id)?;

    // Validate status
    let valid_statuses = ["completed", "partial", "rescheduled"];
    if !valid_statuses.contains(&req.status.as_str()) {
        return Err(StatusCode::BAD_REQUEST);
    }

    let log = sqlx::query_as::<_, TeachingLog>(
        "INSERT INTO teaching_logs 
            (school_id, teacher_id, topic_id, class_id, section_id, log_date, hours_taught, status, notes)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
         RETURNING 
            id, topic_id, 
            (SELECT topic_name FROM syllabus_topics WHERE id = $3) as topic_name,
            (SELECT chapter_name FROM syllabus_chapters sc JOIN syllabus_topics st ON sc.id = st.chapter_id WHERE st.id = $3) as chapter_name,
            (SELECT subject_name FROM syllabus_subjects ss JOIN syllabus_chapters sc ON ss.id = sc.subject_id JOIN syllabus_topics st ON sc.id = st.chapter_id WHERE st.id = $3) as subject_name,
            class_id,
            (SELECT name FROM classes WHERE id = $4) as class_name,
            (SELECT name FROM sections WHERE id = $5) as section_name,
            log_date, hours_taught, status, notes, created_at"
    )
    .bind(school_id)
    .bind(staff_id)
    .bind(req.topic_id)
    .bind(req.class_id)
    .bind(req.section_id)
    .bind(req.log_date)
    .bind(req.hours_taught)
    .bind(&req.status)
    .bind(&req.notes)
    .fetch_one(&state.db)
    .await
    .map_err(|e| {
        tracing::error!("Failed to create teaching log: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    Ok((StatusCode::CREATED, Json(log)))
}

/// PUT /teacher/teaching-logs/{id} - Update log
pub async fn update_teaching_log(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(log_id): Path<Uuid>,
    Json(req): Json<UpdateTeachingLogRequest>,
) -> Result<Json<TeachingLog>, StatusCode> {
    let user_id = parse_uuid(&auth.user_id)?;
    let staff_id = get_staff_id_for_user(&state, user_id)
        .await?
        .ok_or(StatusCode::FORBIDDEN)?;

    let log = sqlx::query_as::<_, TeachingLog>(
        "UPDATE teaching_logs 
         SET hours_taught = COALESCE($1, hours_taught),
             status = COALESCE($2, status),
             notes = COALESCE($3, notes),
             updated_at = NOW()
         WHERE id = $4 AND teacher_id = $5
         RETURNING 
            id, topic_id, 
            (SELECT topic_name FROM syllabus_topics WHERE id = teaching_logs.topic_id) as topic_name,
            (SELECT chapter_name FROM syllabus_chapters sc JOIN syllabus_topics st ON sc.id = st.chapter_id WHERE st.id = teaching_logs.topic_id) as chapter_name,
            (SELECT subject_name FROM syllabus_subjects ss JOIN syllabus_chapters sc ON ss.id = sc.subject_id JOIN syllabus_topics st ON sc.id = st.chapter_id WHERE st.id = teaching_logs.topic_id) as subject_name,
            class_id,
            (SELECT name FROM classes WHERE id = teaching_logs.class_id) as class_name,
            (SELECT name FROM sections WHERE id = teaching_logs.section_id) as section_name,
            log_date, hours_taught, status, notes, created_at"
    )
    .bind(req.hours_taught)
    .bind(&req.status)
    .bind(&req.notes)
    .bind(log_id)
    .bind(staff_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|e| {
        tracing::error!("Failed to update teaching log: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?
    .ok_or(StatusCode::NOT_FOUND)?;

    Ok(Json(log))
}

/// DELETE /teacher/teaching-logs/{id} - Delete log
pub async fn delete_teaching_log(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(log_id): Path<Uuid>,
) -> Result<StatusCode, StatusCode> {
    let user_id = parse_uuid(&auth.user_id)?;
    let staff_id = get_staff_id_for_user(&state, user_id)
        .await?
        .ok_or(StatusCode::FORBIDDEN)?;

    let result = sqlx::query("DELETE FROM teaching_logs WHERE id = $1 AND teacher_id = $2")
        .bind(log_id)
        .bind(staff_id)
        .execute(&state.db)
        .await
        .map_err(|e| {
            tracing::error!("Failed to delete teaching log: {}", e);
            StatusCode::INTERNAL_SERVER_ERROR
        })?;

    if result.rows_affected() == 0 {
        return Err(StatusCode::NOT_FOUND);
    }

    Ok(StatusCode::NO_CONTENT)
}

/// GET /teacher/teaching-logs/weekly-report - Generate weekly report
pub async fn get_weekly_report(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Query(params): Query<std::collections::HashMap<String, String>>,
) -> Result<Json<WeeklyReport>, StatusCode> {
    let user_id = parse_uuid(&auth.user_id)?;
    let staff_id = get_staff_id_for_user(&state, user_id)
        .await?
        .ok_or(StatusCode::FORBIDDEN)?;

    // Get week start date (default to current week)
    let today = chrono::Local::now().date_naive();
    let week_start = params
        .get("week_start")
        .and_then(|s| NaiveDate::parse_from_str(s, "%Y-%m-%d").ok())
        .unwrap_or_else(|| {
            let days_since_monday = today.weekday().num_days_from_monday();
            today - chrono::Duration::days(days_since_monday as i64)
        });
    let week_end = week_start + chrono::Duration::days(6);

    // Get total hours
    let total_hours: i64 = sqlx::query_scalar(
        "SELECT COALESCE(SUM(hours_taught), 0) FROM teaching_logs 
         WHERE teacher_id = $1 AND log_date BETWEEN $2 AND $3",
    )
    .bind(staff_id)
    .bind(week_start)
    .bind(week_end)
    .fetch_one(&state.db)
    .await
    .map_err(|e| {
        tracing::error!("Failed to get total hours: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    // Get topics covered
    let topics_covered: i64 = sqlx::query_scalar(
        "SELECT COUNT(DISTINCT topic_id) FROM teaching_logs 
         WHERE teacher_id = $1 AND log_date BETWEEN $2 AND $3",
    )
    .bind(staff_id)
    .bind(week_start)
    .bind(week_end)
    .fetch_one(&state.db)
    .await
    .map_err(|e| {
        tracing::error!("Failed to count topics covered: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    // Get topics completed (status = 'completed')
    let topics_completed: i64 = sqlx::query_scalar(
        "SELECT COUNT(DISTINCT topic_id) FROM teaching_logs 
         WHERE teacher_id = $1 AND log_date BETWEEN $2 AND $3 AND status = 'completed'",
    )
    .bind(staff_id)
    .bind(week_start)
    .bind(week_end)
    .fetch_one(&state.db)
    .await
    .map_err(|e| {
        tracing::error!("Failed to count topics completed: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    // Get daily breakdown
    let daily_rows = sqlx::query_as::<_, (NaiveDate, Option<i64>, i64)>(
        "SELECT log_date, SUM(hours_taught), COUNT(DISTINCT topic_id)
         FROM teaching_logs 
         WHERE teacher_id = $1 AND log_date BETWEEN $2 AND $3
         GROUP BY log_date
         ORDER BY log_date",
    )
    .bind(staff_id)
    .bind(week_start)
    .bind(week_end)
    .fetch_all(&state.db)
    .await
    .map_err(|e| {
        tracing::error!("Failed to get daily breakdown: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    let daily_breakdown: Vec<DailyTeachingSummary> = daily_rows
        .into_iter()
        .map(|(date, hours, count)| DailyTeachingSummary {
            date,
            hours_taught: hours.unwrap_or(0),
            topics_count: count,
        })
        .collect();

    Ok(Json(WeeklyReport {
        week_start,
        week_end,
        total_hours,
        topics_covered,
        topics_completed,
        daily_breakdown,
    }))
}
