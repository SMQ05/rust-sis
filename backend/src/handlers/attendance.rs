use axum::{
    Extension, Json,
    extract::{Query, State},
    http::StatusCode,
};
use chrono::{NaiveDate, NaiveDateTime};
use serde::{Deserialize, Serialize};
use sqlx::FromRow;
use std::sync::Arc;
use uuid::Uuid;
use validator::Validate;

use crate::AppState;
use crate::middleware::auth::AuthUser;

#[derive(Debug, Serialize, Deserialize, FromRow)]
pub struct AttendanceRecord {
    pub id: Uuid,
    pub tenant_id: Uuid,
    pub student_id: Uuid,
    pub course_id: Option<Uuid>,
    pub date: NaiveDate,
    pub status: String, // present, absent, late, excused
    pub check_in_time: Option<NaiveDateTime>,
    pub notes: Option<String>,
    pub marked_by: Uuid,
    pub created_at: NaiveDateTime,
}

#[derive(Debug, Deserialize, Validate)]
pub struct MarkAttendanceRequest {
    pub student_id: String,
    pub course_id: Option<String>,
    pub date: String,
    #[validate(custom(function = "validate_status"))]
    pub status: String,
    pub notes: Option<String>,
}

fn validate_status(status: &str) -> Result<(), validator::ValidationError> {
    match status {
        "present" | "absent" | "late" | "excused" => Ok(()),
        _ => Err(validator::ValidationError::new("invalid_status")),
    }
}

#[derive(Debug, Deserialize, Validate)]
pub struct BulkAttendanceRequest {
    pub course_id: Option<String>,
    pub date: String,
    pub records: Vec<BulkAttendanceEntry>,
}

#[derive(Debug, Deserialize)]
pub struct BulkAttendanceEntry {
    pub student_id: String,
    pub status: String,
    pub notes: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct AttendanceQuery {
    pub date: Option<String>,
    pub course_id: Option<String>,
    pub student_id: Option<String>,
    pub page: Option<i64>,
    pub per_page: Option<i64>,
}

#[derive(Debug, Serialize)]
pub struct AttendanceSummary {
    pub total_students: i64,
    pub present: i64,
    pub absent: i64,
    pub late: i64,
    pub excused: i64,
    pub attendance_rate: f64,
}

/// POST /api/v1/attendance - Mark attendance for a single student.
pub async fn mark_attendance(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(payload): Json<MarkAttendanceRequest>,
) -> Result<(StatusCode, Json<AttendanceRecord>), StatusCode> {
    payload.validate().map_err(|_| StatusCode::BAD_REQUEST)?;
    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;
    let student_id: Uuid = payload
        .student_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;
    let marked_by: Uuid = auth.user_id.parse().map_err(|_| StatusCode::BAD_REQUEST)?;
    let date = NaiveDate::parse_from_str(&payload.date, "%Y-%m-%d")
        .map_err(|_| StatusCode::BAD_REQUEST)?;
    let course_id: Option<Uuid> = payload
        .course_id
        .as_deref()
        .map(|c| c.parse().map_err(|_| StatusCode::BAD_REQUEST))
        .transpose()?;

    let record_id = Uuid::new_v4();
    let record = sqlx::query_as::<_, AttendanceRecord>(
        r#"INSERT INTO attendance (id, tenant_id, student_id, course_id, date, status, notes, marked_by)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
           ON CONFLICT (tenant_id, student_id, date, course_id) DO UPDATE
           SET status = EXCLUDED.status, notes = EXCLUDED.notes, marked_by = EXCLUDED.marked_by
           RETURNING *"#,
    )
    .bind(record_id)
    .bind(tenant_id)
    .bind(student_id)
    .bind(course_id)
    .bind(date)
    .bind(&payload.status)
    .bind(&payload.notes)
    .bind(marked_by)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok((StatusCode::CREATED, Json(record)))
}

/// POST /api/v1/attendance/bulk - Mark attendance for multiple students at once.
pub async fn bulk_mark_attendance(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(payload): Json<BulkAttendanceRequest>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;
    let marked_by: Uuid = auth.user_id.parse().map_err(|_| StatusCode::BAD_REQUEST)?;
    let date = NaiveDate::parse_from_str(&payload.date, "%Y-%m-%d")
        .map_err(|_| StatusCode::BAD_REQUEST)?;
    let course_id: Option<Uuid> = payload
        .course_id
        .as_deref()
        .map(|c| c.parse().map_err(|_| StatusCode::BAD_REQUEST))
        .transpose()?;

    let mut success_count = 0i64;
    for entry in &payload.records {
        let student_id: Uuid = entry
            .student_id
            .parse()
            .map_err(|_| StatusCode::BAD_REQUEST)?;
        let record_id = Uuid::new_v4();
        sqlx::query(
            r#"INSERT INTO attendance (id, tenant_id, student_id, course_id, date, status, notes, marked_by)
               VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
               ON CONFLICT (tenant_id, student_id, date, course_id) DO UPDATE
               SET status = EXCLUDED.status, notes = EXCLUDED.notes, marked_by = EXCLUDED.marked_by"#,
        )
        .bind(record_id)
        .bind(tenant_id)
        .bind(student_id)
        .bind(course_id)
        .bind(date)
        .bind(&entry.status)
        .bind(&entry.notes)
        .bind(marked_by)
        .execute(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
        success_count += 1;
    }

    Ok(Json(serde_json::json!({
        "success": true,
        "records_processed": success_count
    })))
}

/// GET /api/v1/attendance - List attendance records with filtering.
pub async fn list_attendance(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Query(_query): Query<AttendanceQuery>,
) -> Result<Json<Vec<AttendanceRecord>>, StatusCode> {
    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let records = sqlx::query_as::<_, AttendanceRecord>(
        "SELECT * FROM attendance WHERE tenant_id = $1 ORDER BY date DESC LIMIT 100",
    )
    .bind(tenant_id)
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(records))
}

/// GET /api/v1/attendance/summary - Get attendance summary statistics.
pub async fn get_attendance_summary(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Query(query): Query<AttendanceQuery>,
) -> Result<Json<AttendanceSummary>, StatusCode> {
    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;
    let date = query
        .date
        .as_deref()
        .map(|d| NaiveDate::parse_from_str(d, "%Y-%m-%d"))
        .transpose()
        .map_err(|_| StatusCode::BAD_REQUEST)?
        .unwrap_or_else(|| chrono::Utc::now().date_naive());

    let total: i64 = sqlx::query_scalar::<_, Option<i64>>(
        "SELECT COUNT(DISTINCT student_id) FROM attendance WHERE tenant_id = $1 AND date = $2",
    )
    .bind(tenant_id)
    .bind(date)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .unwrap_or(0);

    let present: i64 = sqlx::query_scalar::<_, Option<i64>>(
        "SELECT COUNT(*) FROM attendance WHERE tenant_id = $1 AND date = $2 AND status = 'present'",
    )
    .bind(tenant_id)
    .bind(date)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .unwrap_or(0);

    let absent: i64 = sqlx::query_scalar::<_, Option<i64>>(
        "SELECT COUNT(*) FROM attendance WHERE tenant_id = $1 AND date = $2 AND status = 'absent'",
    )
    .bind(tenant_id)
    .bind(date)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .unwrap_or(0);

    let late: i64 = sqlx::query_scalar::<_, Option<i64>>(
        "SELECT COUNT(*) FROM attendance WHERE tenant_id = $1 AND date = $2 AND status = 'late'",
    )
    .bind(tenant_id)
    .bind(date)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .unwrap_or(0);

    let excused: i64 = sqlx::query_scalar::<_, Option<i64>>(
        "SELECT COUNT(*) FROM attendance WHERE tenant_id = $1 AND date = $2 AND status = 'excused'",
    )
    .bind(tenant_id)
    .bind(date)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .unwrap_or(0);

    let rate = if total > 0 {
        present as f64 / total as f64 * 100.0
    } else {
        0.0
    };

    Ok(Json(AttendanceSummary {
        total_students: total,
        present,
        absent,
        late,
        excused,
        attendance_rate: rate,
    }))
}
