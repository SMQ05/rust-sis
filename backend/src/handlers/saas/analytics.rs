//! SaaS Multi-School Academic Analytics Handlers
//!
//! Cross-school analytics for enrollment, attendance, assignments, and academic performance.

use std::sync::Arc;
use axum::{
    extract::{State, Query},
    http::StatusCode,
    Json,
};
use chrono::{DateTime, Duration, Utc};
use sqlx::Row;
use tracing::{error, info, instrument};
use uuid::Uuid;

use crate::{
    handlers::saas::models::{
        EnrollmentAnalyticsResponse, AttendanceAnalyticsResponse,
        AssignmentAnalyticsResponse, AcademicAnalyticsResponse,
        AnalyticsQuery, DateValue, SchoolEnrollment, GradeEnrollment,
        SchoolAttendance, ClassAttendance, SchoolAssignmentStats,
        SubjectAssignmentStats, GradeDistribution, SchoolAcademicStats,
        SubjectAcademicStats,
    },
    AppState,
};

/// Get cross-school enrollment trends
///
/// GET /saas/analytics/enrollment
#[instrument(skip(state))]
pub async fn get_enrollment_analytics(
    State(state): State<Arc<AppState>>,
    Query(params): Query<AnalyticsQuery>,
) -> Result<Json<EnrollmentAnalyticsResponse>, StatusCode> {
    info!("Fetching enrollment analytics");

    let days = params.days.unwrap_or(30);
    let from_date = params.from_date.unwrap_or_else(|| Utc::now() - Duration::days(days as i64));
    let to_date = params.to_date.unwrap_or_else(|| Utc::now());

    // Total students across all schools
    let total_students: i64 = sqlx::query_scalar(
        r#"
        SELECT COALESCE(SUM(current_students_count), 0)
        FROM saas_schools
        WHERE ($1::uuid IS NULL OR id = $1)
        "#
    )
    .bind(params.tenant_id)
    .fetch_one(&state.db)
    .await
    .map_err(|e| {
        error!("Database error fetching total students: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    // Calculate change from previous period
    let prev_period_students: i64 = sqlx::query_scalar(
        r#"
        SELECT COALESCE(SUM(current_students_count), 0)
        FROM saas_schools
        WHERE ($1::uuid IS NULL OR id = $1)
        AND created_at < $2
        "#
    )
    .bind(params.tenant_id)
    .bind(from_date)
    .fetch_one(&state.db)
    .await
    .unwrap_or(0);

    let total_students_change = if prev_period_students > 0 {
        ((total_students - prev_period_students) as f64 / prev_period_students as f64) * 100.0
    } else {
        0.0
    };

    // New enrollments in last 30 days
    let new_enrollments_30d: i64 = sqlx::query_scalar(
        r#"
        SELECT COUNT(*) 
        FROM students
        WHERE created_at >= NOW() - INTERVAL '30 days'
        AND ($1::uuid IS NULL OR school_id = $1)
        "#
    )
    .bind(params.tenant_id)
    .fetch_one(&state.db)
    .await
    .unwrap_or(0);

    // Withdrawals in last 30 days
    let withdrawals_30d: i64 = sqlx::query_scalar(
        r#"
        SELECT COUNT(*) 
        FROM students
        WHERE is_active = false
          AND updated_at >= NOW() - INTERVAL '30 days'
          AND ($1::uuid IS NULL OR school_id = $1)
        "#
    )
    .bind(params.tenant_id)
    .fetch_one(&state.db)
    .await
    .unwrap_or(0);

    // Enrollment trend by date
    let trend_rows = sqlx::query(
        r#"
        SELECT 
            DATE(created_at) as date,
            COUNT(*) as count
        FROM students
        WHERE created_at >= $1 
          AND created_at <= $2
          AND ($3::uuid IS NULL OR school_id = $3)
        GROUP BY DATE(created_at)
        ORDER BY date
        "#
    )
    .bind(from_date)
    .bind(to_date)
    .bind(params.tenant_id)
    .fetch_all(&state.db)
    .await
    .unwrap_or_default();

    let enrollment_trend: Vec<DateValue> = trend_rows.iter()
        .map(|r| DateValue {
            date: r.try_get::<chrono::NaiveDate, _>("date").ok().map(|d| d.to_string()).unwrap_or_default(),
            value: r.try_get::<i64, _>("count").unwrap_or(0) as f64,
        })
        .collect();

    // Enrollment by school
    let school_rows = sqlx::query(
        r#"
        SELECT 
            s.id as school_id,
            s.name as school_name,
            s.current_students_count as student_count,
            (
                SELECT COUNT(*) 
                FROM students st 
                WHERE st.school_id = s.id 
                  AND st.created_at >= NOW() - INTERVAL '30 days'
            ) as change_30d
        FROM saas_schools s
        WHERE s.is_active = true
          AND ($1::uuid IS NULL OR s.id = $1)
        ORDER BY s.current_students_count DESC
        LIMIT 20
        "#
    )
    .bind(params.tenant_id)
    .fetch_all(&state.db)
    .await
    .map_err(|e| {
        error!("Database error fetching school enrollment: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    let by_school: Vec<SchoolEnrollment> = school_rows.iter()
        .map(|r| SchoolEnrollment {
            school_id: r.try_get("school_id").unwrap_or_default(),
            school_name: r.try_get("school_name").unwrap_or_default(),
            student_count: r.try_get::<Option<i32>, _>("student_count").unwrap_or(None).unwrap_or(0) as i64,
            change_30d: r.try_get::<Option<i64>, _>("change_30d").unwrap_or(None).unwrap_or(0),
        })
        .collect();

    // Enrollment by grade/class
    let grade_rows = sqlx::query(
        r#"
        SELECT 
            c.name as grade,
            COUNT(s.id) as student_count
        FROM classes c
        LEFT JOIN students s ON s.class_id = c.id AND s.is_active = true
        WHERE ($1::uuid IS NULL OR c.school_id = $1)
        GROUP BY c.id, c.name
        ORDER BY c.name
        "#
    )
    .bind(params.tenant_id)
    .fetch_all(&state.db)
    .await
    .unwrap_or_default();

    let total_in_grades: i64 = grade_rows.iter().map(|r| r.try_get::<i64, _>("student_count").unwrap_or(0)).sum();

    let by_grade: Vec<GradeEnrollment> = grade_rows.iter()
        .map(|r| {
            let count = r.try_get::<i64, _>("student_count").unwrap_or(0);
            GradeEnrollment {
                grade: r.try_get("grade").unwrap_or_default(),
                student_count: count,
                percentage: if total_in_grades > 0 {
                    (count as f64 / total_in_grades as f64) * 100.0
                } else {
                    0.0
                },
            }
        })
        .collect();

    Ok(Json(EnrollmentAnalyticsResponse {
        total_students,
        total_students_change,
        new_enrollments_30d,
        withdrawals_30d,
        enrollment_trend,
        by_school,
        by_grade,
    }))
}

/// Get cross-school attendance statistics
///
/// GET /saas/analytics/attendance
#[instrument(skip(state))]
pub async fn get_attendance_analytics(
    State(state): State<Arc<AppState>>,
    Query(params): Query<AnalyticsQuery>,
) -> Result<Json<AttendanceAnalyticsResponse>, StatusCode> {
    info!("Fetching attendance analytics");

    let today = Utc::now().date_naive();
    let from_date = params.from_date.unwrap_or_else(|| Utc::now() - Duration::days(30));

    // Today's attendance stats
    let attendance_today = sqlx::query(
        r#"
        SELECT 
            COUNT(*) FILTER (WHERE status = 'present') as present_count,
            COUNT(*) FILTER (WHERE status = 'absent') as absent_count,
            COUNT(*) FILTER (WHERE status = 'late') as late_count
        FROM attendance
        WHERE date = $1
          AND ($2::uuid IS NULL OR school_id = $2)
        "#
    )
    .bind(today)
    .bind(params.tenant_id)
    .fetch_one(&state.db)
    .await;

    let (present_today, absent_today, late_today) = match attendance_today {
        Ok(row) => (
            row.try_get::<Option<i64>, _>("present_count").unwrap_or(None).unwrap_or(0),
            row.try_get::<Option<i64>, _>("absent_count").unwrap_or(None).unwrap_or(0),
            row.try_get::<Option<i64>, _>("late_count").unwrap_or(None).unwrap_or(0),
        ),
        Err(_) => (0, 0, 0),
    };

    let total_today = present_today + absent_today + late_today;
    let avg_attendance_rate = if total_today > 0 {
        (present_today as f64 / total_today as f64) * 100.0
    } else {
        0.0
    };

    // Attendance trend
    let trend_rows = sqlx::query(
        r#"
        SELECT 
            date,
            COUNT(*) FILTER (WHERE status = 'present') as present_count,
            COUNT(*) as total_count
        FROM attendance
        WHERE date >= $1::date
          AND ($2::uuid IS NULL OR school_id = $2)
        GROUP BY date
        ORDER BY date
        "#
    )
    .bind(from_date)
    .bind(params.tenant_id)
    .fetch_all(&state.db)
    .await
    .unwrap_or_default();

    let attendance_trend: Vec<DateValue> = trend_rows.iter()
        .map(|r| DateValue {
            date: r.try_get::<chrono::NaiveDate, _>("date").ok().map(|d| d.to_string()).unwrap_or_default(),
            value: if r.try_get::<Option<i64>, _>("total_count").unwrap_or(None).unwrap_or(0) > 0 {
                (r.try_get::<Option<i64>, _>("present_count").unwrap_or(None).unwrap_or(0) as f64 / 
                 r.try_get::<Option<i64>, _>("total_count").unwrap_or(None).unwrap_or(0) as f64) * 100.0
            } else {
                0.0
            },
        })
        .collect();

    // Calculate change
    let attendance_change = if attendance_trend.len() >= 2 {
        let current = attendance_trend.last().map(|d| d.value).unwrap_or(0.0);
        let previous = attendance_trend.first().map(|d| d.value).unwrap_or(0.0);
        if previous > 0.0 {
            current - previous
        } else {
            0.0
        }
    } else {
        0.0
    };

    // Attendance by school
    let school_rows = sqlx::query(
        r#"
        SELECT 
            s.id as school_id,
            s.name as school_name,
            COUNT(a.id) FILTER (WHERE a.status = 'present' AND a.date = $1) as present_count,
            COUNT(a.id) FILTER (WHERE a.status = 'absent' AND a.date = $1) as absent_count
        FROM saas_schools s
        LEFT JOIN attendance a ON a.school_id = s.id AND a.date = $1
        WHERE s.is_active = true
          AND ($2::uuid IS NULL OR s.id = $2)
        GROUP BY s.id, s.name
        ORDER BY s.name
        "#
    )
    .bind(today)
    .bind(params.tenant_id)
    .fetch_all(&state.db)
    .await
    .map_err(|e| {
        error!("Database error fetching school attendance: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    let by_school: Vec<SchoolAttendance> = school_rows.iter()
        .map(|r| {
            let present = r.try_get::<Option<i64>, _>("present_count").unwrap_or(None).unwrap_or(0);
            let absent = r.try_get::<Option<i64>, _>("absent_count").unwrap_or(None).unwrap_or(0);
            let total = present + absent;
            SchoolAttendance {
                school_id: r.try_get("school_id").unwrap_or_default(),
                school_name: r.try_get("school_name").unwrap_or_default(),
                attendance_rate: if total > 0 {
                    (present as f64 / total as f64) * 100.0
                } else {
                    0.0
                },
                present_count: present,
                absent_count: absent,
            }
        })
        .collect();

    // Attendance by class
    let class_rows = sqlx::query(
        r#"
        SELECT 
            c.id as class_id,
            c.name as class_name,
            COUNT(a.id) FILTER (WHERE a.status = 'present' AND a.date = $1) as present_count,
            COUNT(a.id) as total_count
        FROM classes c
        LEFT JOIN attendance a ON a.class_id = c.id AND a.date = $1
        WHERE ($2::uuid IS NULL OR c.school_id = $2)
        GROUP BY c.id, c.name
        ORDER BY c.name
        LIMIT 20
        "#
    )
    .bind(today)
    .bind(params.tenant_id)
    .fetch_all(&state.db)
    .await
    .unwrap_or_default();

    let by_class: Vec<ClassAttendance> = class_rows.iter()
        .map(|r| {
            let total = r.try_get::<Option<i64>, _>("total_count").unwrap_or(None).unwrap_or(0);
            let present = r.try_get::<Option<i64>, _>("present_count").unwrap_or(None).unwrap_or(0);
            ClassAttendance {
                class_id: r.try_get("class_id").unwrap_or_default(),
                class_name: r.try_get("class_name").unwrap_or_default(),
                attendance_rate: if total > 0 {
                    (present as f64 / total as f64) * 100.0
                } else {
                    0.0
                },
                student_count: total,
            }
        })
        .collect();

    Ok(Json(AttendanceAnalyticsResponse {
        avg_attendance_rate,
        attendance_change,
        present_today,
        absent_today,
        late_today,
        attendance_trend,
        by_school,
        by_class,
    }))
}

/// Get assignment completion rates across schools
///
/// GET /saas/analytics/assignments
#[instrument(skip(state))]
pub async fn get_assignment_analytics(
    State(state): State<Arc<AppState>>,
    Query(params): Query<AnalyticsQuery>,
) -> Result<Json<AssignmentAnalyticsResponse>, StatusCode> {
    info!("Fetching assignment analytics");

    let from_date = params.from_date.unwrap_or_else(|| Utc::now() - Duration::days(30));
    let to_date = params.to_date.unwrap_or_else(|| Utc::now());

    // Total assignments
    let total_assignments: i64 = sqlx::query_scalar(
        r#"
        SELECT COUNT(*) 
        FROM homework
        WHERE created_at >= $1 
          AND created_at <= $2
          AND ($3::uuid IS NULL OR school_id = $3)
        "#
    )
    .bind(from_date)
    .bind(to_date)
    .bind(params.tenant_id)
    .fetch_one(&state.db)
    .await
    .unwrap_or(0);

    // Completion stats from homework submissions
    let completion_stats = sqlx::query(
        r#"
        SELECT 
            COUNT(*) as total_submissions,
            COUNT(*) FILTER (WHERE status = 'submitted') as completed_count,
            AVG(marks)::float8 as avg_score
        FROM homework_submissions
        WHERE submitted_at >= $1 
          AND submitted_at <= $2
          AND ($3::uuid IS NULL OR school_id = $3)
        "#
    )
    .bind(from_date)
    .bind(to_date)
    .bind(params.tenant_id)
    .fetch_one(&state.db)
    .await;

    let (completion_rate, avg_score) = match completion_stats {
        Ok(row) => {
            let total = row.try_get::<Option<i64>, _>("total_submissions").unwrap_or(None).unwrap_or(0);
            let completed = row.try_get::<Option<i64>, _>("completed_count").unwrap_or(None).unwrap_or(0);
            let rate = if total > 0 {
                (completed as f64 / total as f64) * 100.0
            } else {
                0.0
            };
            (rate, row.try_get::<Option<f64>, _>("avg_score").unwrap_or(None).unwrap_or(0.0))
        }
        Err(_) => (0.0, 0.0),
    };

    // Overdue assignments
    let overdue_assignments: i64 = sqlx::query_scalar(
        r#"
        SELECT COUNT(*) 
        FROM homework
        WHERE due_date < CURRENT_DATE
          AND id NOT IN (SELECT homework_id FROM homework_submissions WHERE status = 'submitted')
          AND ($1::uuid IS NULL OR school_id = $1)
        "#
    )
    .bind(params.tenant_id)
    .fetch_one(&state.db)
    .await
    .unwrap_or(0);

    // Completion trend
    let trend_rows = sqlx::query(
        r#"
        SELECT 
            DATE(submitted_at) as date,
            COUNT(*) as count,
            AVG(marks)::float8 as avg_marks
        FROM homework_submissions
        WHERE submitted_at >= $1 
          AND submitted_at <= $2
          AND ($3::uuid IS NULL OR school_id = $3)
        GROUP BY DATE(submitted_at)
        ORDER BY date
        "#
    )
    .bind(from_date)
    .bind(to_date)
    .bind(params.tenant_id)
    .fetch_all(&state.db)
    .await
    .unwrap_or_default();

    let completion_trend: Vec<DateValue> = trend_rows.iter()
        .map(|r| DateValue {
            date: r.try_get::<chrono::NaiveDate, _>("date").ok().map(|d| d.to_string()).unwrap_or_default(),
            value: r.try_get::<Option<f64>, _>("avg_marks").unwrap_or(None).unwrap_or(0.0),
        })
        .collect();

    // By school
    let school_rows = sqlx::query(
        r#"
        SELECT 
            s.id as school_id,
            s.name as school_name,
            COUNT(DISTINCT h.id) as total_assignments,
            COUNT(hs.id) FILTER (WHERE hs.status = 'submitted') as completed_count,
            AVG(hs.marks)::float8 as avg_score
        FROM saas_schools s
        LEFT JOIN homework h ON h.school_id = s.id AND h.created_at >= $1
        LEFT JOIN homework_submissions hs ON hs.homework_id = h.id
        WHERE s.is_active = true
          AND ($2::uuid IS NULL OR s.id = $2)
        GROUP BY s.id, s.name
        ORDER BY s.name
        "#
    )
    .bind(from_date)
    .bind(params.tenant_id)
    .fetch_all(&state.db)
    .await
    .map_err(|e| {
        error!("Database error fetching school assignment stats: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    let by_school: Vec<SchoolAssignmentStats> = school_rows.iter()
        .map(|r| {
            let total = r.try_get::<Option<i64>, _>("total_assignments").unwrap_or(None).unwrap_or(0);
            let completed = r.try_get::<Option<i64>, _>("completed_count").unwrap_or(None).unwrap_or(0);
            SchoolAssignmentStats {
                school_id: r.try_get("school_id").unwrap_or_default(),
                school_name: r.try_get("school_name").unwrap_or_default(),
                total_assignments: total,
                completion_rate: if total > 0 {
                    (completed as f64 / total as f64) * 100.0
                } else {
                    0.0
                },
                avg_score: r.try_get::<Option<f64>, _>("avg_score").unwrap_or(None).unwrap_or(0.0),
            }
        })
        .collect();

    // By subject
    let subject_rows = sqlx::query(
        r#"
        SELECT 
            sub.id as subject_id,
            sub.name as subject_name,
            COUNT(hs.id) as submission_count,
            AVG(hs.marks)::float8 as avg_score
        FROM subjects sub
        LEFT JOIN homework h ON h.subject_id = sub.id AND h.created_at >= $1
        LEFT JOIN homework_submissions hs ON hs.homework_id = h.id
        WHERE ($2::uuid IS NULL OR sub.school_id = $2)
        GROUP BY sub.id, sub.name
        ORDER BY avg_score DESC NULLS LAST
        LIMIT 15
        "#
    )
    .bind(from_date)
    .bind(params.tenant_id)
    .fetch_all(&state.db)
    .await
    .unwrap_or_default();

    let by_subject: Vec<SubjectAssignmentStats> = subject_rows.iter()
        .map(|r| SubjectAssignmentStats {
            subject_id: r.try_get("subject_id").unwrap_or_default(),
            subject_name: r.try_get("subject_name").unwrap_or_default(),
            completion_rate: if r.try_get::<Option<i64>, _>("submission_count").unwrap_or(None).unwrap_or(0) > 0 { 100.0 } else { 0.0 },
            avg_score: r.try_get::<Option<f64>, _>("avg_score").unwrap_or(None).unwrap_or(0.0),
        })
        .collect();

    Ok(Json(AssignmentAnalyticsResponse {
        total_assignments,
        completion_rate,
        avg_score,
        overdue_assignments,
        completion_trend,
        by_school,
        by_subject,
    }))
}

/// Get academic performance metrics (pass rates, grade distributions)
///
/// GET /saas/analytics/academic
#[instrument(skip(state))]
pub async fn get_academic_analytics(
    State(state): State<Arc<AppState>>,
    Query(params): Query<AnalyticsQuery>,
) -> Result<Json<AcademicAnalyticsResponse>, StatusCode> {
    info!("Fetching academic analytics");

    let from_date = params.from_date.unwrap_or_else(|| Utc::now() - Duration::days(90));
    let to_date = params.to_date.unwrap_or_else(|| Utc::now());

    // Get pass rate from exam results
    let pass_stats = sqlx::query(
        r#"
        SELECT 
            COUNT(*) as total_results,
            COUNT(*) FILTER (WHERE m.total_marks >= COALESCE(
                (SELECT min_percentage FROM grade_scales WHERE school_id = m.school_id LIMIT 1),
                40
            )) as passed_count,
            AVG(m.total_marks)::float8 as avg_marks
        FROM marks m
        JOIN exams e ON m.exam_id = e.id
        WHERE e.exam_date >= $1 
          AND e.exam_date <= $2
          AND ($3::uuid IS NULL OR m.school_id = $3)
        "#
    )
    .bind(from_date)
    .bind(to_date)
    .bind(params.tenant_id)
    .fetch_one(&state.db)
    .await;

    let (pass_rate, avg_score) = match pass_stats {
        Ok(row) => {
            let total = row.try_get::<Option<i64>, _>("total_results").unwrap_or(None).unwrap_or(0);
            let passed = row.try_get::<Option<i64>, _>("passed_count").unwrap_or(None).unwrap_or(0);
            let rate = if total > 0 {
                (passed as f64 / total as f64) * 100.0
            } else {
                0.0
            };
            (rate, row.try_get::<Option<f64>, _>("avg_marks").unwrap_or(None).unwrap_or(0.0))
        }
        Err(_) => (0.0, 0.0),
    };

    // Calculate GPA (simplified - assuming 4.0 scale)
    let avg_gpa = (avg_score / 100.0) * 4.0;

    // Honor roll count (students with avg marks >= 85)
    let honor_roll_count: i64 = sqlx::query_scalar(
        r#"
        SELECT COUNT(DISTINCT student_id)
        FROM marks m
        JOIN exams e ON m.exam_id = e.id
        WHERE e.exam_date >= $1
          AND m.total_marks >= 85
          AND ($2::uuid IS NULL OR m.school_id = $2)
        "#
    )
    .bind(from_date)
    .bind(params.tenant_id)
    .fetch_one(&state.db)
    .await
    .unwrap_or(0);

    // At-risk students (students with avg marks < 40)
    let at_risk_count: i64 = sqlx::query_scalar(
        r#"
        SELECT COUNT(DISTINCT student_id)
        FROM marks m
        JOIN exams e ON m.exam_id = e.id
        WHERE e.exam_date >= $1
          AND m.total_marks < 40
          AND ($2::uuid IS NULL OR m.school_id = $2)
        "#
    )
    .bind(from_date)
    .bind(params.tenant_id)
    .fetch_one(&state.db)
    .await
    .unwrap_or(0);

    // Grade distribution
    let grade_rows = sqlx::query(
        r#"
        SELECT 
            CASE 
                WHEN total_marks >= 90 THEN 'A+'
                WHEN total_marks >= 85 THEN 'A'
                WHEN total_marks >= 80 THEN 'A-'
                WHEN total_marks >= 75 THEN 'B+'
                WHEN total_marks >= 70 THEN 'B'
                WHEN total_marks >= 65 THEN 'B-'
                WHEN total_marks >= 60 THEN 'C+'
                WHEN total_marks >= 55 THEN 'C'
                WHEN total_marks >= 50 THEN 'C-'
                WHEN total_marks >= 45 THEN 'D+'
                WHEN total_marks >= 40 THEN 'D'
                ELSE 'F'
            END as grade,
            COUNT(*) as count
        FROM marks m
        JOIN exams e ON m.exam_id = e.id
        WHERE e.exam_date >= $1 
          AND e.exam_date <= $2
          AND ($3::uuid IS NULL OR m.school_id = $3)
        GROUP BY 1
        ORDER BY 1
        "#
    )
    .bind(from_date)
    .bind(to_date)
    .bind(params.tenant_id)
    .fetch_all(&state.db)
    .await
    .unwrap_or_default();

    let total_grades: i64 = grade_rows.iter().map(|r| r.try_get::<i64, _>("count").unwrap_or(0)).sum();

    let grade_distribution: Vec<GradeDistribution> = grade_rows.iter()
        .map(|r| {
            let count = r.try_get::<i64, _>("count").unwrap_or(0);
            GradeDistribution {
                grade: r.try_get("grade").unwrap_or_default(),
                count,
                percentage: if total_grades > 0 {
                    (count as f64 / total_grades as f64) * 100.0
                } else {
                    0.0
                },
            }
        })
        .collect();

    // Performance trend (average marks over time)
    let trend_rows = sqlx::query(
        r#"
        SELECT 
            DATE(e.exam_date) as date,
            AVG(m.total_marks)::float8 as avg_marks
        FROM marks m
        JOIN exams e ON m.exam_id = e.id
        WHERE e.exam_date >= $1 
          AND e.exam_date <= $2
          AND ($3::uuid IS NULL OR m.school_id = $3)
        GROUP BY DATE(e.exam_date)
        ORDER BY date
        "#
    )
    .bind(from_date)
    .bind(to_date)
    .bind(params.tenant_id)
    .fetch_all(&state.db)
    .await
    .unwrap_or_default();

    let performance_trend: Vec<DateValue> = trend_rows.iter()
        .map(|r| DateValue {
            date: r.try_get::<chrono::NaiveDate, _>("date").ok().map(|d| d.to_string()).unwrap_or_default(),
            value: r.try_get::<Option<f64>, _>("avg_marks").unwrap_or(None).unwrap_or(0.0),
        })
        .collect();

    // Calculate pass rate change
    let pass_rate_change = if performance_trend.len() >= 2 {
        let current = performance_trend.last().map(|d| d.value).unwrap_or(0.0);
        let previous = performance_trend.first().map(|d| d.value).unwrap_or(0.0);
        if previous > 0.0 {
            ((current - previous) / previous) * 100.0
        } else {
            0.0
        }
    } else {
        0.0
    };

    // By school
    let school_rows = sqlx::query(
        r#"
        SELECT 
            s.id as school_id,
            s.name as school_name,
            COUNT(m.id) as total_results,
            COUNT(m.id) FILTER (WHERE m.total_marks >= 40) as passed_count,
            AVG(m.total_marks)::float8 as avg_score
        FROM saas_schools s
        LEFT JOIN marks m ON m.school_id = s.id
        LEFT JOIN exams e ON m.exam_id = e.id AND e.exam_date >= $1
        WHERE s.is_active = true
          AND ($2::uuid IS NULL OR s.id = $2)
        GROUP BY s.id, s.name
        ORDER BY s.name
        "#
    )
    .bind(from_date)
    .bind(params.tenant_id)
    .fetch_all(&state.db)
    .await
    .map_err(|e| {
        error!("Database error fetching school academic stats: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    let by_school: Vec<SchoolAcademicStats> = school_rows.iter()
        .map(|r| {
            let total = r.try_get::<Option<i64>, _>("total_results").unwrap_or(None).unwrap_or(0);
            let passed = r.try_get::<Option<i64>, _>("passed_count").unwrap_or(None).unwrap_or(0);
            SchoolAcademicStats {
                school_id: r.try_get("school_id").unwrap_or_default(),
                school_name: r.try_get("school_name").unwrap_or_default(),
                pass_rate: if total > 0 {
                    (passed as f64 / total as f64) * 100.0
                } else {
                    0.0
                },
                avg_score: r.try_get::<Option<f64>, _>("avg_score").unwrap_or(None).unwrap_or(0.0),
                student_count: total,
            }
        })
        .collect();

    // By subject
    let subject_rows = sqlx::query(
        r#"
        SELECT 
            sub.id as subject_id,
            sub.name as subject_name,
            COUNT(m.id) as total_results,
            COUNT(m.id) FILTER (WHERE m.total_marks >= 40) as passed_count,
            AVG(m.total_marks)::float8 as avg_score
        FROM subjects sub
        LEFT JOIN marks m ON m.subject_id = sub.id
        LEFT JOIN exams e ON m.exam_id = e.id AND e.exam_date >= $1
        WHERE ($2::uuid IS NULL OR sub.school_id = $2)
        GROUP BY sub.id, sub.name
        ORDER BY avg_score DESC NULLS LAST
        LIMIT 15
        "#
    )
    .bind(from_date)
    .bind(params.tenant_id)
    .fetch_all(&state.db)
    .await
    .unwrap_or_default();

    let by_subject: Vec<SubjectAcademicStats> = subject_rows.iter()
        .map(|r| {
            let total = r.try_get::<Option<i64>, _>("total_results").unwrap_or(None).unwrap_or(0);
            let passed = r.try_get::<Option<i64>, _>("passed_count").unwrap_or(None).unwrap_or(0);
            SubjectAcademicStats {
                subject_id: r.try_get("subject_id").unwrap_or_default(),
                subject_name: r.try_get("subject_name").unwrap_or_default(),
                pass_rate: if total > 0 {
                    (passed as f64 / total as f64) * 100.0
                } else {
                    0.0
                },
                avg_score: r.try_get::<Option<f64>, _>("avg_score").unwrap_or(None).unwrap_or(0.0),
            }
        })
        .collect();

    Ok(Json(AcademicAnalyticsResponse {
        pass_rate,
        pass_rate_change,
        avg_gpa,
        honor_roll_count,
        at_risk_count,
        grade_distribution,
        performance_trend,
        by_school,
        by_subject,
    }))
}
