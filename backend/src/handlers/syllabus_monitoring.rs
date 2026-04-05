//! Syllabus Monitoring Handlers
//!
//! Management and admin monitoring functions:
//! - Progress overview across all classes
//! - Class-specific progress tracking
//! - Teacher performance overview
//! - Delayed topics detection
//! - Weekly reports generation
//! - Exam alignment checking

use axum::{
    extract::{Path, Query, State},
    http::StatusCode,
    Extension, Json,
};
use chrono::{NaiveDate, Datelike};
use serde::{Deserialize, Serialize};
use sqlx::FromRow;
use std::sync::Arc;
use uuid::Uuid;

use crate::{middleware::auth::AuthUser, AppState};

// ============================================================================
// Models
// ============================================================================

#[derive(Debug, Clone, Serialize)]
pub struct MonitoringOverview {
    pub total_subjects: i64,
    pub total_topics: i64,
    pub completed_topics: i64,
    pub overall_progress: f64,
    pub delayed_topics_count: i64,
    pub classes_behind_schedule: i64,
}

#[derive(Debug, Clone, Serialize, FromRow)]
pub struct ClassProgressSummary {
    pub class_id: Uuid,
    pub class_name: String,
    pub section_name: Option<String>,
    pub grade_name: String,
    pub total_subjects: i64,
    pub total_topics: i64,
    pub completed_topics: i64,
    pub completion_percentage: f64,
    pub delayed_topics: i64,
}

#[derive(Debug, Clone, Serialize)]
pub struct ClassDetailProgress {
    #[serde(flatten)]
    pub summary: ClassProgressSummary,
    pub subjects: Vec<SubjectProgressDetail>,
    pub teachers: Vec<TeacherProgressInClass>,
}

#[derive(Debug, Clone, Serialize)]
pub struct SubjectProgressDetail {
    pub subject_id: Uuid,
    pub subject_name: String,
    pub total_topics: i64,
    pub completed_topics: i64,
    pub in_progress_topics: i64,
    pub delayed_topics: i64,
    pub completion_percentage: f64,
    pub assigned_teachers: Vec<String>,
}

#[derive(Debug, Clone, Serialize)]
pub struct TeacherProgressInClass {
    pub teacher_id: Uuid,
    pub teacher_name: String,
    pub subjects: Vec<String>,
    pub topics_completed: i64,
    pub completion_rate: f64,
}

#[derive(Debug, Clone, Serialize, FromRow)]
pub struct TeacherSyllabusStats {
    pub teacher_id: Uuid,
    pub teacher_name: String,
    pub subjects_assigned: i64,
    pub topics_completed: i64,
    pub topics_in_progress: i64,
    pub topics_delayed: i64,
    pub completion_rate: f64,
}

#[derive(Debug, Clone, Serialize, FromRow)]
pub struct DelayedTopic {
    pub topic_id: Uuid,
    pub topic_name: String,
    pub chapter_name: String,
    pub subject_name: String,
    pub class_name: String,
    pub section_name: Option<String>,
    pub teacher_name: String,
    pub expected_week: Option<i32>,
    pub current_week: i32,
    pub weeks_delayed: i32,
}

#[derive(Debug, Clone, Serialize)]
pub struct WeeklyReportData {
    pub week_start: NaiveDate,
    pub week_end: NaiveDate,
    pub total_teachers_active: i64,
    pub total_hours_taught: i64,
    pub topics_covered: i64,
    pub topics_completed: i64,
    pub average_completion_rate: f64,
    pub teacher_summaries: Vec<TeacherWeeklySummary>,
}

#[derive(Debug, Clone, Serialize)]
pub struct TeacherWeeklySummary {
    pub teacher_id: Uuid,
    pub teacher_name: String,
    pub hours_taught: i64,
    pub topics_covered: i64,
    pub completion_percentage: f64,
}

#[derive(Debug, Clone, Serialize)]
pub struct ExamAlignmentReport {
    pub exam_id: Uuid,
    pub exam_name: String,
    pub total_exam_topics: i64,
    pub covered_topics: i64,
    pub coverage_percentage: f64,
    pub subjects_alignment: Vec<SubjectExamAlignment>,
    pub risk_assessment: RiskAssessment,
}

#[derive(Debug, Clone, Serialize)]
pub struct SubjectExamAlignment {
    pub subject_id: Uuid,
    pub subject_name: String,
    pub total_topics: i64,
    pub covered_topics: i64,
    pub completion_percentage: f64,
    pub at_risk: bool,
}

#[derive(Debug, Clone, Serialize)]
pub struct RiskAssessment {
    pub risk_level: String, // "low", "medium", "high"
    pub at_risk_subjects: i64,
    pub total_subjects: i64,
    pub recommendations: Vec<String>,
}

#[derive(Debug, Deserialize)]
pub struct ReportQuery {
    pub start_date: Option<NaiveDate>,
    pub end_date: Option<NaiveDate>,
    pub class_id: Option<Uuid>,
}

// ============================================================================
// Progress Monitoring
// ============================================================================

/// GET /admin/syllabus/monitoring/overview - Overview of all classes
pub async fn get_monitoring_overview(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
) -> Result<Json<MonitoringOverview>, StatusCode> {
    let school_id = Uuid::parse_str(&auth.tenant_id).map_err(|_| StatusCode::BAD_REQUEST)?;

    // Get active year
    let year_id: Option<Uuid> = sqlx::query_scalar(
        "SELECT id FROM syllabus_years WHERE school_id = $1 AND is_active = true ORDER BY start_date DESC LIMIT 1"
    )
    .bind(school_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|e| {
        tracing::error!("Failed to get active year: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    let year_id = year_id.ok_or(StatusCode::NOT_FOUND)?;

    // Get total subjects
    let total_subjects: i64 = sqlx::query_scalar(
        "SELECT COUNT(*) FROM syllabus_subjects ss
         JOIN syllabus_grades sg ON ss.grade_id = sg.id
         WHERE sg.year_id = $1 AND ss.school_id = $2",
    )
    .bind(year_id)
    .bind(school_id)
    .fetch_one(&state.db)
    .await
    .map_err(|e| {
        tracing::error!("Failed to count subjects: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    // Get total topics
    let total_topics: i64 = sqlx::query_scalar(
        "SELECT COUNT(*) FROM syllabus_topics st
         JOIN syllabus_chapters sc ON st.chapter_id = sc.id
         JOIN syllabus_subjects ss ON sc.subject_id = ss.id
         JOIN syllabus_grades sg ON ss.grade_id = sg.id
         WHERE sg.year_id = $1 AND st.school_id = $2",
    )
    .bind(year_id)
    .bind(school_id)
    .fetch_one(&state.db)
    .await
    .map_err(|e| {
        tracing::error!("Failed to count topics: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    // Get completed topics
    let completed_topics: i64 = sqlx::query_scalar(
        "SELECT COUNT(*) FROM teacher_topic_progress
         WHERE school_id = $1 AND status = 'completed'",
    )
    .bind(school_id)
    .fetch_one(&state.db)
    .await
    .map_err(|e| {
        tracing::error!("Failed to count completed topics: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    // Get delayed topics count
    let delayed_topics_count: i64 = sqlx::query_scalar(
        "SELECT COUNT(*) FROM teacher_topic_progress
         WHERE school_id = $1 AND status = 'delayed'",
    )
    .bind(school_id)
    .fetch_one(&state.db)
    .await
    .map_err(|e| {
        tracing::error!("Failed to count delayed topics: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    // Calculate classes behind schedule (>20% topics delayed or <50% completion)
    let classes_behind_schedule: i64 = sqlx::query_scalar(
        "SELECT COUNT(DISTINCT class_id) FROM teacher_topic_progress
         WHERE school_id = $1
         GROUP BY class_id
         HAVING COUNT(*) FILTER (WHERE status = 'delayed')::float / NULLIF(COUNT(*), 0) > 0.2
         OR COUNT(*) FILTER (WHERE status = 'completed')::float / NULLIF(COUNT(*), 0) < 0.5",
    )
    .bind(school_id)
    .fetch_one(&state.db)
    .await
    .unwrap_or(0);

    let overall_progress = if total_topics > 0 {
        ((completed_topics as f64 / total_topics as f64) * 100.0).min(100.0)
    } else {
        0.0
    };

    Ok(Json(MonitoringOverview {
        total_subjects,
        total_topics,
        completed_topics,
        overall_progress,
        delayed_topics_count,
        classes_behind_schedule,
    }))
}

/// GET /admin/syllabus/monitoring/classes - List all classes with progress
pub async fn list_classes_progress(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
) -> Result<Json<Vec<ClassProgressSummary>>, StatusCode> {
    let school_id = Uuid::parse_str(&auth.tenant_id).map_err(|_| StatusCode::BAD_REQUEST)?;

    let classes = sqlx::query_as::<_, ClassProgressSummary>(
        r#"
        SELECT 
            c.id as class_id,
            c.name as class_name,
            s.name as section_name,
            sg.grade_name,
            COUNT(DISTINCT ss.id) as total_subjects,
            COUNT(DISTINCT st.id) as total_topics,
            COUNT(DISTINCT ttp.topic_id) FILTER (WHERE ttp.status = 'completed') as completed_topics,
            COALESCE(
                ROUND(
                    COUNT(DISTINCT ttp.topic_id) FILTER (WHERE ttp.status = 'completed')::numeric / 
                    NULLIF(COUNT(DISTINCT st.id), 0) * 100, 2
                ), 0
            ) as completion_percentage,
            COUNT(DISTINCT ttp.topic_id) FILTER (WHERE ttp.status = 'delayed') as delayed_topics
        FROM classes c
        LEFT JOIN sections s ON c.id = s.class_id
        LEFT JOIN class_syllabus_mappings csm ON c.id = csm.class_id 
            AND (s.id IS NULL OR csm.section_id = s.id)
        LEFT JOIN syllabus_grades sg ON csm.syllabus_grade_id = sg.id
        LEFT JOIN syllabus_subjects ss ON sg.id = ss.grade_id
        LEFT JOIN syllabus_chapters sch ON ss.id = sch.subject_id
        LEFT JOIN syllabus_topics st ON sch.id = st.chapter_id
        LEFT JOIN teacher_topic_progress ttp ON st.id = ttp.topic_id 
            AND ttp.class_id = c.id AND (s.id IS NULL OR ttp.section_id = s.id)
        WHERE c.school_id = $1 AND c.is_active = true
        GROUP BY c.id, c.name, s.name, sg.grade_name
        ORDER BY sg.grade_order, c.name, s.name
        "#
    )
    .bind(school_id)
    .fetch_all(&state.db)
    .await
    .map_err(|e| {
        tracing::error!("Failed to list classes progress: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    Ok(Json(classes))
}

/// GET /admin/syllabus/monitoring/classes/{id} - Detailed class progress
pub async fn get_class_detail_progress(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(class_id): Path<Uuid>,
    Query(params): Query<std::collections::HashMap<String, String>>,
) -> Result<Json<ClassDetailProgress>, StatusCode> {
    let school_id = Uuid::parse_str(&auth.tenant_id).map_err(|_| StatusCode::BAD_REQUEST)?;
    let section_id = params
        .get("section_id")
        .and_then(|s| Uuid::parse_str(s).ok());

    // Get class summary
    let summary = sqlx::query_as::<_, ClassProgressSummary>(
        r#"
        SELECT 
            c.id as class_id,
            c.name as class_name,
            s.name as section_name,
            sg.grade_name,
            COUNT(DISTINCT ss.id) as total_subjects,
            COUNT(DISTINCT st.id) as total_topics,
            COUNT(DISTINCT ttp.topic_id) FILTER (WHERE ttp.status = 'completed') as completed_topics,
            COALESCE(
                ROUND(
                    COUNT(DISTINCT ttp.topic_id) FILTER (WHERE ttp.status = 'completed')::numeric / 
                    NULLIF(COUNT(DISTINCT st.id), 0) * 100, 2
                ), 0
            ) as completion_percentage,
            COUNT(DISTINCT ttp.topic_id) FILTER (WHERE ttp.status = 'delayed') as delayed_topics
        FROM classes c
        LEFT JOIN sections s ON c.id = s.class_id AND ($2::uuid IS NULL OR s.id = $2)
        LEFT JOIN class_syllabus_mappings csm ON c.id = csm.class_id
        LEFT JOIN syllabus_grades sg ON csm.syllabus_grade_id = sg.id
        LEFT JOIN syllabus_subjects ss ON sg.id = ss.grade_id
        LEFT JOIN syllabus_chapters sch ON ss.id = sch.subject_id
        LEFT JOIN syllabus_topics st ON sch.id = st.chapter_id
        LEFT JOIN teacher_topic_progress ttp ON st.id = ttp.topic_id 
            AND ttp.class_id = c.id AND ($2::uuid IS NULL OR ttp.section_id = $2)
        WHERE c.id = $1 AND c.school_id = $3
        GROUP BY c.id, c.name, s.name, sg.grade_name
        "#
    )
    .bind(class_id)
    .bind(section_id)
    .bind(school_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|e| {
        tracing::error!("Failed to get class summary: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?
    .ok_or(StatusCode::NOT_FOUND)?;

    // Get subject details
    let subject_rows = sqlx::query_as::<_, (Uuid, String, i64, i64, i64, i64)>(
        r#"
        SELECT 
            ss.id as subject_id,
            ss.subject_name,
            COUNT(DISTINCT st.id) as total_topics,
            COUNT(DISTINCT ttp.topic_id) FILTER (WHERE ttp.status = 'completed') as completed,
            COUNT(DISTINCT ttp.topic_id) FILTER (WHERE ttp.status = 'in_progress') as in_progress,
            COUNT(DISTINCT ttp.topic_id) FILTER (WHERE ttp.status = 'delayed') as delayed
        FROM syllabus_subjects ss
        JOIN syllabus_grades sg ON ss.grade_id = sg.id
        JOIN class_syllabus_mappings csm ON sg.id = csm.syllabus_grade_id
        LEFT JOIN syllabus_chapters sch ON ss.id = sch.subject_id
        LEFT JOIN syllabus_topics st ON sch.id = st.chapter_id
        LEFT JOIN teacher_topic_progress ttp ON st.id = ttp.topic_id 
            AND ttp.class_id = $1 AND ($2::uuid IS NULL OR ttp.section_id = $2)
        WHERE csm.class_id = $1 AND ss.school_id = $3
        GROUP BY ss.id, ss.subject_name
        ORDER BY ss.subject_name
        "#,
    )
    .bind(class_id)
    .bind(section_id)
    .bind(school_id)
    .fetch_all(&state.db)
    .await
    .map_err(|e| {
        tracing::error!("Failed to get subject progress: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    let mut subjects: Vec<SubjectProgressDetail> = Vec::new();
    for (subject_id, subject_name, total, completed, in_progress, delayed) in subject_rows {
        let completion_pct = if total > 0 {
            ((completed as f64 / total as f64) * 100.0).min(100.0)
        } else {
            0.0
        };

        // Get assigned teachers
        let teachers: Vec<String> = sqlx::query_scalar(
            "SELECT s.full_name FROM teacher_syllabus_assignments tsa
             JOIN staff s ON tsa.teacher_id = s.id
             WHERE tsa.subject_id = $1 AND tsa.is_active = true",
        )
        .bind(subject_id)
        .fetch_all(&state.db)
        .await
        .map_err(|e| {
            tracing::error!("Failed to get assigned teachers: {}", e);
            StatusCode::INTERNAL_SERVER_ERROR
        })?;

        subjects.push(SubjectProgressDetail {
            subject_id,
            subject_name,
            total_topics: total,
            completed_topics: completed,
            in_progress_topics: in_progress,
            delayed_topics: delayed,
            completion_percentage: completion_pct,
            assigned_teachers: teachers,
        });
    }

    // Get teacher progress in class
    let teacher_rows = sqlx::query_as::<_, (Uuid, String)>(
        "SELECT DISTINCT s.id, s.full_name 
         FROM teacher_topic_progress ttp
         JOIN staff s ON ttp.teacher_id = s.id
         WHERE ttp.class_id = $1 AND ($2::uuid IS NULL OR ttp.section_id = $2)",
    )
    .bind(class_id)
    .bind(section_id)
    .fetch_all(&state.db)
    .await
    .map_err(|e| {
        tracing::error!("Failed to get teachers: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    let mut teachers: Vec<TeacherProgressInClass> = Vec::new();
    for (teacher_id, teacher_name) in teacher_rows {
        let subjects_taught: Vec<String> = sqlx::query_scalar(
            "SELECT DISTINCT ss.subject_name 
             FROM teacher_topic_progress ttp
             JOIN syllabus_topics st ON ttp.topic_id = st.id
             JOIN syllabus_chapters sc ON st.chapter_id = sc.id
             JOIN syllabus_subjects ss ON sc.subject_id = ss.id
             WHERE ttp.teacher_id = $1 AND ttp.class_id = $2",
        )
        .bind(teacher_id)
        .bind(class_id)
        .fetch_all(&state.db)
        .await
        .map_err(|e| {
            tracing::error!("Failed to get teacher subjects: {}", e);
            StatusCode::INTERNAL_SERVER_ERROR
        })?;

        let topics_completed: i64 = sqlx::query_scalar(
            "SELECT COUNT(*) FROM teacher_topic_progress 
             WHERE teacher_id = $1 AND class_id = $2 AND status = 'completed'",
        )
        .bind(teacher_id)
        .bind(class_id)
        .fetch_one(&state.db)
        .await
        .map_err(|e| {
            tracing::error!("Failed to count teacher completed topics: {}", e);
            StatusCode::INTERNAL_SERVER_ERROR
        })?;

        let total_assigned: i64 = sqlx::query_scalar(
            "SELECT COUNT(*) FROM teacher_topic_progress 
             WHERE teacher_id = $1 AND class_id = $2",
        )
        .bind(teacher_id)
        .bind(class_id)
        .fetch_one(&state.db)
        .await
        .map_err(|e| {
            tracing::error!("Failed to count teacher total topics: {}", e);
            StatusCode::INTERNAL_SERVER_ERROR
        })?;

        let completion_rate = if total_assigned > 0 {
            ((topics_completed as f64 / total_assigned as f64) * 100.0).min(100.0)
        } else {
            0.0
        };

        teachers.push(TeacherProgressInClass {
            teacher_id,
            teacher_name,
            subjects: subjects_taught,
            topics_completed,
            completion_rate,
        });
    }

    Ok(Json(ClassDetailProgress {
        summary,
        subjects,
        teachers,
    }))
}

/// GET /admin/syllabus/monitoring/teachers - Teacher progress overview
pub async fn list_teacher_stats(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
) -> Result<Json<Vec<TeacherSyllabusStats>>, StatusCode> {
    let school_id = Uuid::parse_str(&auth.tenant_id).map_err(|_| StatusCode::BAD_REQUEST)?;

    let teachers = sqlx::query_as::<_, TeacherSyllabusStats>(
        r#"
        SELECT 
            s.id as teacher_id,
            s.full_name as teacher_name,
            COUNT(DISTINCT tsa.subject_id) as subjects_assigned,
            COUNT(DISTINCT ttp.topic_id) FILTER (WHERE ttp.status = 'completed') as topics_completed,
            COUNT(DISTINCT ttp.topic_id) FILTER (WHERE ttp.status = 'in_progress') as topics_in_progress,
            COUNT(DISTINCT ttp.topic_id) FILTER (WHERE ttp.status = 'delayed') as topics_delayed,
            COALESCE(
                ROUND(
                    COUNT(DISTINCT ttp.topic_id) FILTER (WHERE ttp.status = 'completed')::numeric / 
                    NULLIF(COUNT(DISTINCT ttp.topic_id), 0) * 100, 2
                ), 0
            ) as completion_rate
        FROM staff s
        LEFT JOIN teacher_syllabus_assignments tsa ON s.id = tsa.teacher_id AND tsa.is_active = true
        LEFT JOIN teacher_topic_progress ttp ON s.id = ttp.teacher_id
        WHERE s.school_id = $1 AND s.is_active = true
        GROUP BY s.id, s.full_name
        HAVING COUNT(DISTINCT tsa.subject_id) > 0
        ORDER BY s.full_name
        "#
    )
    .bind(school_id)
    .fetch_all(&state.db)
    .await
    .map_err(|e| {
        tracing::error!("Failed to list teacher stats: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    Ok(Json(teachers))
}

// ============================================================================
// Delay Detection
// ============================================================================

/// GET /admin/syllabus/delays - List delayed topics
pub async fn list_delayed_topics(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
) -> Result<Json<Vec<DelayedTopic>>, StatusCode> {
    let school_id = Uuid::parse_str(&auth.tenant_id).map_err(|_| StatusCode::BAD_REQUEST)?;

    // Calculate current week of the academic year
    let current_week: i32 = sqlx::query_scalar(
        "SELECT EXTRACT(WEEK FROM CURRENT_DATE)::int - EXTRACT(WEEK FROM start_date)::int + 1
         FROM syllabus_years 
         WHERE school_id = $1 AND is_active = true
         ORDER BY start_date DESC LIMIT 1",
    )
    .bind(school_id)
    .fetch_one(&state.db)
    .await
    .map_err(|e| {
        tracing::error!("Failed to get current week: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    let delayed = sqlx::query_as::<_, DelayedTopic>(r#"
        SELECT 
            st.id as topic_id,
            st.topic_name,
            sc.chapter_name,
            ss.subject_name,
            c.name as class_name,
            sec.name as section_name,
            s.full_name as teacher_name,
            st.expected_week,
            $2::int as current_week,
            GREATEST($2 - COALESCE(st.expected_week, $2), 0) as weeks_delayed
        FROM teacher_topic_progress ttp
        JOIN syllabus_topics st ON ttp.topic_id = st.id
        JOIN syllabus_chapters sc ON st.chapter_id = sc.id
        JOIN syllabus_subjects ss ON sc.subject_id = ss.id
        JOIN classes c ON ttp.class_id = c.id
        LEFT JOIN sections sec ON ttp.section_id = sec.id
        JOIN staff s ON ttp.teacher_id = s.id
        WHERE ttp.school_id = $1 
          AND ttp.status = 'delayed'
          AND ($2 - COALESCE(st.expected_week, $2)) > 0
        ORDER BY weeks_delayed DESC, ss.subject_name, st.topic_name
        "#)
    .bind(school_id)
    .bind(current_week)
    .fetch_all(&state.db)
    .await
    .map_err(|e| {
        tracing::error!("Failed to list delayed topics: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    Ok(Json(delayed))
}

// ============================================================================
// Weekly Reports
// ============================================================================

/// GET /admin/syllabus/reports/weekly - Generate weekly teaching reports
pub async fn get_weekly_report(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Query(params): Query<ReportQuery>,
) -> Result<Json<WeeklyReportData>, StatusCode> {
    let school_id = Uuid::parse_str(&auth.tenant_id).map_err(|_| StatusCode::BAD_REQUEST)?;

    // Determine week range
    let today = chrono::Local::now().date_naive();
    let week_start = params.start_date.unwrap_or_else(|| {
        // Days since Monday (0 = Monday, 6 = Sunday)
        let days_since_monday = today.weekday() as i64;
        today - chrono::Duration::days(days_since_monday)
    });
    let week_end = params
        .end_date
        .unwrap_or(week_start + chrono::Duration::days(6));

    // Get aggregate stats
    let total_teachers_active: i64 = sqlx::query_scalar(
        "SELECT COUNT(DISTINCT teacher_id) FROM teaching_logs 
         WHERE school_id = $1 AND log_date BETWEEN $2 AND $3",
    )
    .bind(school_id)
    .bind(week_start)
    .bind(week_end)
    .fetch_one(&state.db)
    .await
    .map_err(|e| {
        tracing::error!("Failed to count active teachers: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    let total_hours_taught: i64 = sqlx::query_scalar(
        "SELECT COALESCE(SUM(hours_taught), 0) FROM teaching_logs 
         WHERE school_id = $1 AND log_date BETWEEN $2 AND $3",
    )
    .bind(school_id)
    .bind(week_start)
    .bind(week_end)
    .fetch_one(&state.db)
    .await
    .map_err(|e| {
        tracing::error!("Failed to sum hours: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    let topics_covered: i64 = sqlx::query_scalar(
        "SELECT COUNT(DISTINCT topic_id) FROM teaching_logs 
         WHERE school_id = $1 AND log_date BETWEEN $2 AND $3",
    )
    .bind(school_id)
    .bind(week_start)
    .bind(week_end)
    .fetch_one(&state.db)
    .await
    .map_err(|e| {
        tracing::error!("Failed to count topics covered: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    let topics_completed: i64 = sqlx::query_scalar(
        "SELECT COUNT(DISTINCT topic_id) FROM teaching_logs 
         WHERE school_id = $1 AND log_date BETWEEN $2 AND $3 AND status = 'completed'",
    )
    .bind(school_id)
    .bind(week_start)
    .bind(week_end)
    .fetch_one(&state.db)
    .await
    .map_err(|e| {
        tracing::error!("Failed to count topics completed: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    // Get teacher summaries
    let teacher_rows = sqlx::query_as::<_, (Uuid, String, Option<i64>, i64)>(
        "SELECT 
            s.id, s.full_name,
            SUM(tl.hours_taught),
            COUNT(DISTINCT tl.topic_id)
         FROM staff s
         JOIN teaching_logs tl ON s.id = tl.teacher_id
         WHERE tl.school_id = $1 AND tl.log_date BETWEEN $2 AND $3
         GROUP BY s.id, s.full_name
         ORDER BY s.full_name",
    )
    .bind(school_id)
    .bind(week_start)
    .bind(week_end)
    .fetch_all(&state.db)
    .await
    .map_err(|e| {
        tracing::error!("Failed to get teacher summaries: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    let teacher_summaries: Vec<TeacherWeeklySummary> = teacher_rows
        .into_iter()
        .map(|(id, name, hours, topics)| TeacherWeeklySummary {
            teacher_id: id,
            teacher_name: name,
            hours_taught: hours.unwrap_or(0),
            topics_covered: topics,
            completion_percentage: 0.0, // Would need total assigned to calculate
        })
        .collect();

    let average_completion_rate = if !teacher_summaries.is_empty() {
        teacher_summaries
            .iter()
            .map(|t| t.completion_percentage)
            .sum::<f64>()
            / teacher_summaries.len() as f64
    } else {
        0.0
    };

    Ok(Json(WeeklyReportData {
        week_start,
        week_end,
        total_teachers_active,
        total_hours_taught,
        topics_covered,
        topics_completed,
        average_completion_rate,
        teacher_summaries,
    }))
}

/// POST /admin/syllabus/reports/weekly/send - Email weekly reports
pub async fn send_weekly_report(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    // This is a placeholder for email functionality
    // In a real implementation, this would:
    // 1. Generate the report
    // 2. Find management users with email addresses
    // 3. Send emails with the report attached

    tracing::info!("Weekly report send requested by user: {}", auth.user_id);

    Ok(Json(serde_json::json!({
        "message": "Weekly report queued for sending",
        "status": "pending"
    })))
}

// ============================================================================
// Exam Alignment
// ============================================================================

/// GET /admin/syllabus/exam-alignment/{exam_id} - Check syllabus coverage before exam
pub async fn get_exam_alignment(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(exam_id): Path<Uuid>,
) -> Result<Json<ExamAlignmentReport>, StatusCode> {
    let school_id = Uuid::parse_str(&auth.tenant_id).map_err(|_| StatusCode::BAD_REQUEST)?;

    // Get exam info
    let (exam_name,): (String,) =
        sqlx::query_as("SELECT name FROM exams WHERE id = $1 AND school_id = $2")
            .bind(exam_id)
            .bind(school_id)
            .fetch_one(&state.db)
            .await
            .map_err(|e| {
                tracing::error!("Failed to get exam: {}", e);
                StatusCode::INTERNAL_SERVER_ERROR
            })?;

    // Get subjects in this exam with their topic coverage
    let subject_rows = sqlx::query_as::<_, (Uuid, String, i64, i64)>(
        r#"
        SELECT 
            ss.id,
            ss.subject_name,
            COUNT(DISTINCT st.id) as total_topics,
            COUNT(DISTINCT ttp.topic_id) FILTER (WHERE ttp.status = 'completed') as covered_topics
        FROM exam_schedules es
        JOIN syllabus_subjects ss ON es.subject_id = ss.id
        JOIN syllabus_chapters sc ON ss.id = sc.subject_id
        JOIN syllabus_topics st ON sc.id = st.chapter_id
        LEFT JOIN teacher_topic_progress ttp ON st.id = ttp.topic_id AND ttp.status = 'completed'
        WHERE es.exam_id = $1 AND ss.school_id = $2
        GROUP BY ss.id, ss.subject_name
        ORDER BY ss.subject_name
        "#,
    )
    .bind(exam_id)
    .bind(school_id)
    .fetch_all(&state.db)
    .await
    .map_err(|e| {
        tracing::error!("Failed to get subject alignment: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    let mut subjects_alignment: Vec<SubjectExamAlignment> = Vec::new();
    let mut at_risk_count = 0;
    let mut total_topics = 0i64;
    let mut total_covered = 0i64;

    for (subject_id, subject_name, total, covered) in subject_rows {
        total_topics += total;
        total_covered += covered;

        let completion_pct = if total > 0 {
            ((covered as f64 / total as f64) * 100.0).min(100.0)
        } else {
            0.0
        };

        // Subject is at risk if less than 80% complete
        let at_risk = completion_pct < 80.0;
        if at_risk {
            at_risk_count += 1;
        }

        subjects_alignment.push(SubjectExamAlignment {
            subject_id,
            subject_name,
            total_topics: total,
            covered_topics: covered,
            completion_percentage: completion_pct,
            at_risk,
        });
    }

    let coverage_percentage = if total_topics > 0 {
        ((total_covered as f64 / total_topics as f64) * 100.0).min(100.0)
    } else {
        0.0
    };

    // Determine risk level and recommendations
    let risk_level = if coverage_percentage >= 90.0 {
        "low"
    } else if coverage_percentage >= 70.0 {
        "medium"
    } else {
        "high"
    };

    let mut recommendations: Vec<String> = Vec::new();
    if at_risk_count > 0 {
        recommendations.push(format!(
            "{} subjects are at risk with <80% syllabus coverage",
            at_risk_count
        ));
    }
    if coverage_percentage < 80.0 {
        recommendations.push("Consider postponing exam or reducing scope".to_string());
    }
    if coverage_percentage < 60.0 {
        recommendations.push("URGENT: Significant syllabus gap detected".to_string());
    }

    let total_subjects = subjects_alignment.len() as i64;
    Ok(Json(ExamAlignmentReport {
        exam_id,
        exam_name,
        total_exam_topics: total_topics,
        covered_topics: total_covered,
        coverage_percentage,
        subjects_alignment,
        risk_assessment: RiskAssessment {
            risk_level: risk_level.to_string(),
            at_risk_subjects: at_risk_count,
            total_subjects,
            recommendations,
        },
    }))
}
