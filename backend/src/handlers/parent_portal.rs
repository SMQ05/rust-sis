//! Parent Portal Handlers
//!
//! Comprehensive parent portal for viewing children's information,
//! fees, attendance, results, and communication.

use axum::{
    extract::{Extension, Path, Query, State},
    http::StatusCode,
    Json,
};
use chrono::{DateTime, Datelike, NaiveDate, Utc};
use serde::{Deserialize, Serialize};
use sqlx::FromRow;
use std::sync::Arc;
use uuid::Uuid;

use crate::AppState;
use crate::middleware::auth::AuthUser;
use sqlx::Row;

// Helper function to get parent_id from user_id
async fn get_parent_id_for_user(state: &AppState, user_id: Uuid) -> Result<Option<Uuid>, StatusCode> {
    let parent_id = sqlx::query_scalar::<_, Uuid>(
        "SELECT id FROM parents WHERE user_id = $1 AND is_active = true"
    )
    .bind(user_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    Ok(parent_id)
}

// Helper function to get school_id from parent
async fn get_school_id_from_parent(state: &AppState, parent_id: Uuid) -> Result<Uuid, StatusCode> {
    let school_id = sqlx::query_scalar::<_, Uuid>(
        "SELECT school_id FROM parents WHERE id = $1"
    )
    .bind(parent_id)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    Ok(school_id)
}

// ============================================================================
// 17.1 Parent Dashboard
// ============================================================================

#[derive(Debug, Serialize)]
pub struct ParentDashboard {
    pub children_count: i64,
    pub children_with_attendance_issues: i64,
    pub pending_fees_total: f64,
    pub unread_notices_count: i64,
    pub pending_homework_count: i64,
    pub upcoming_events: Vec<EventSummary>,
}

#[derive(Debug, Serialize)]
pub struct EventSummary {
    pub id: Uuid,
    pub title: String,
    pub event_date: NaiveDate,
    pub event_type: String,
}

pub async fn get_parent_dashboard(
    State(state): State<Arc<AppState>>,
    axum::Extension(auth_user): axum::Extension<AuthUser>,
) -> Result<Json<ParentDashboard>, StatusCode> {
    let user_id = auth_user.user_id.parse::<Uuid>().map_err(|_| StatusCode::BAD_REQUEST)?;
    let parent_id = get_parent_id_for_user(&state, user_id).await?.ok_or(StatusCode::FORBIDDEN)?;
    let school_id = get_school_id_from_parent(&state, parent_id).await?;

    // Get children count
    let children_count_row = sqlx::query("SELECT COUNT(*) as count FROM student_parents WHERE parent_id = $1")
        .bind(parent_id)
        .fetch_one(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    let children_count: i64 = children_count_row.try_get("count").unwrap_or(0);

    // Get children with attendance issues (< 75%) - use attendance_date
    let children_with_issues_row = sqlx::query(
        "SELECT COUNT(DISTINCT s.id) as count FROM students s 
         JOIN student_parents sp ON s.id = sp.student_id 
         WHERE sp.parent_id = $1
         AND s.id IN (
             SELECT student_id FROM attendance 
             WHERE school_id = $2 AND EXTRACT(MONTH FROM attendance_date) = EXTRACT(MONTH FROM CURRENT_DATE)
             GROUP BY student_id
             HAVING (COUNT(CASE WHEN status = 'present' THEN 1 END) * 100.0 / COUNT(*)) < 75
         )"
    )
    .bind(parent_id)
    .bind(school_id)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    let children_with_issues: i64 = children_with_issues_row.try_get("count").unwrap_or(0);

    // Get pending fees total - use student_fees instead of fee_invoices
    let pending_fees_row = sqlx::query(
        "SELECT SUM(sf.due_amount) as total FROM student_fees sf 
         JOIN students s ON sf.student_id = s.id 
         JOIN student_parents sp ON s.id = sp.student_id 
         WHERE sp.parent_id = $1 AND sf.school_id = $2 AND sf.status IN ('unpaid', 'partial')"
    )
    .bind(parent_id)
    .bind(school_id)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    let pending_fees: f64 = pending_fees_row.try_get::<Option<f64>, _>("total").unwrap_or(None).unwrap_or(0.0);

    // Get unread notices - check if notices table exists, otherwise return 0
    // Note: notice_reads uses parent_id for parents
    let unread_notices = match sqlx::query(
        "SELECT COUNT(*) as count FROM notices 
         WHERE school_id = $1 AND target_audience IN ('all', 'parents')
         AND id NOT IN (
             SELECT notice_id FROM notice_reads WHERE user_id = $2
         )"
    )
    .bind(school_id)
    .bind(parent_id)
    .fetch_one(&state.db)
    .await {
        Ok(row) => row.try_get::<i64, _>("count").unwrap_or(0),
        Err(_) => 0i64, // Table may not exist
    };

    // Get pending homework for children - check if homework table exists
    let pending_homework = match sqlx::query(
        "SELECT COUNT(*) as count FROM homework h
         JOIN students s ON h.class_id = s.class_id AND (h.section_id = s.section_id OR h.section_id IS NULL)
         JOIN student_parents sp ON s.id = sp.student_id
         WHERE sp.parent_id = $1 AND h.school_id = $2
         AND h.due_date >= CURRENT_DATE
         AND h.id NOT IN (SELECT homework_id FROM homework_submissions WHERE student_id = s.id)"
    )
    .bind(parent_id)
    .bind(school_id)
    .fetch_one(&state.db)
    .await {
        Ok(row) => row.try_get::<i64, _>("count").unwrap_or(0),
        Err(_) => 0i64, // Table may not exist
    };

    // Get upcoming events - use academic_calendar_events instead of events
    let events = match sqlx::query(
        "SELECT id, title, start_date as event_date, event_type::text as event_type 
         FROM academic_calendar_events 
         WHERE school_id = $1 AND end_date >= CURRENT_DATE AND is_active = true
         ORDER BY start_date LIMIT 5"
    )
    .bind(school_id)
    .fetch_all(&state.db)
    .await {
        Ok(rows) => rows.into_iter().map(|r| EventSummary {
            id: r.try_get("id").unwrap_or(Uuid::nil()),
            title: r.try_get("title").unwrap_or_default(),
            event_date: r.try_get("event_date").unwrap_or(NaiveDate::MIN),
            event_type: r.try_get("event_type").unwrap_or_default(),
        }).collect(),
        Err(_) => vec![], // Table may not exist
    };

    Ok(Json(ParentDashboard {
        children_count,
        children_with_attendance_issues: children_with_issues,
        pending_fees_total: pending_fees,
        unread_notices_count: unread_notices,
        pending_homework_count: pending_homework,
        upcoming_events: events,
    }))
}

// ============================================================================
// 17.2 Children Management
// ============================================================================

#[derive(Debug, Serialize)]
pub struct ChildSummary {
    pub id: Uuid,
    pub admission_number: String,
    pub full_name: String,
    pub class_name: Option<String>,
    pub section_name: Option<String>,
    pub photo_url: Option<String>,
}

/// Get all children for the parent
pub async fn get_parent_children(
    State(state): State<Arc<AppState>>,
    axum::Extension(auth_user): axum::Extension<AuthUser>,
) -> Result<Json<Vec<ChildSummary>>, StatusCode> {
    let user_id = auth_user.user_id.parse::<Uuid>().map_err(|_| StatusCode::BAD_REQUEST)?;
    let parent_id = get_parent_id_for_user(&state, user_id).await?.ok_or(StatusCode::FORBIDDEN)?;

    let children = match sqlx::query(
        "SELECT s.id, s.admission_number, s.full_name, c.name as class_name, 
                sec.name as section_name, s.photo_url
         FROM students s
         JOIN student_parents sp ON s.id = sp.student_id
         LEFT JOIN classes c ON s.class_id = c.id
         LEFT JOIN sections sec ON s.section_id = sec.id
         WHERE sp.parent_id = $1 AND s.status = 'active'"
    )
    .bind(parent_id)
    .fetch_all(&state.db)
    .await {
        Ok(rows) => rows.into_iter().map(|r| ChildSummary {
            id: r.try_get("id").unwrap_or(Uuid::nil()),
            admission_number: r.try_get("admission_number").unwrap_or_default(),
            full_name: r.try_get("full_name").unwrap_or_default(),
            class_name: r.try_get("class_name").ok(),
            section_name: r.try_get("section_name").ok(),
            photo_url: r.try_get("photo_url").ok(),
        }).collect(),
        Err(_) => vec![],
    };

    Ok(Json(children))
}

#[derive(Debug, Serialize)]
pub struct ChildProfile {
    pub id: Uuid,
    pub admission_number: String,
    pub full_name: String,
    pub date_of_birth: Option<NaiveDate>,
    pub gender: Option<String>,
    pub class_name: Option<String>,
    pub section_name: Option<String>,
    pub roll_number: Option<String>,
    pub photo_url: Option<String>,
    pub parent_relation: String,
}

pub async fn view_child_profile(
    State(state): State<Arc<AppState>>,
    axum::Extension(auth_user): axum::Extension<AuthUser>,
    Path(child_id): Path<Uuid>,
) -> Result<Json<ChildProfile>, StatusCode> {
    let user_id = auth_user.user_id.parse::<Uuid>().map_err(|_| StatusCode::BAD_REQUEST)?;
    let parent_id = get_parent_id_for_user(&state, user_id).await?.ok_or(StatusCode::FORBIDDEN)?;

    let row = sqlx::query(
        "SELECT s.id, s.admission_number, s.full_name, s.date_of_birth, 
                s.gender, c.name as class_name, sec.name as section_name,
                s.roll_number, s.photo_url, sp.relation as parent_relation
         FROM students s
         JOIN student_parents sp ON s.id = sp.student_id
         LEFT JOIN classes c ON s.class_id = c.id
         LEFT JOIN sections sec ON s.section_id = sec.id
         WHERE sp.parent_id = $1 AND s.id = $2"
    )
    .bind(parent_id)
    .bind(child_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    Ok(Json(ChildProfile {
        id: row.try_get("id").unwrap_or(Uuid::nil()),
        admission_number: row.try_get("admission_number").unwrap_or_default(),
        full_name: row.try_get("full_name").unwrap_or_default(),
        date_of_birth: row.try_get("date_of_birth").ok(),
        gender: row.try_get("gender").ok(),
        class_name: row.try_get("class_name").ok(),
        section_name: row.try_get("section_name").ok(),
        roll_number: row.try_get("roll_number").ok(),
        photo_url: row.try_get("photo_url").ok(),
        parent_relation: row.try_get("parent_relation").unwrap_or_default(),
    }))
}

#[derive(Debug, Serialize)]
pub struct ChildAcademicInfo {
    pub current_class: Option<String>,
    pub current_section: Option<String>,
    pub overall_grade: Option<String>,
    pub recent_exam_results: Vec<ExamResult>,
}

#[derive(Debug, Serialize)]
pub struct ExamResult {
    pub exam_name: String,
    pub total_marks: Option<f64>,
    pub obtained_marks: Option<f64>,
    pub percentage: Option<f64>,
    pub grade: Option<String>,
}

pub async fn get_child_academic_info(
    State(state): State<Arc<AppState>>,
    axum::Extension(auth_user): axum::Extension<AuthUser>,
    Path(child_id): Path<Uuid>,
) -> Result<Json<ChildAcademicInfo>, StatusCode> {
    let user_id = auth_user.user_id.parse::<Uuid>().map_err(|_| StatusCode::BAD_REQUEST)?;
    let parent_id = get_parent_id_for_user(&state, user_id).await?.ok_or(StatusCode::FORBIDDEN)?;

    // Verify parent has access to this child
    let has_access_row = sqlx::query("SELECT EXISTS(SELECT 1 FROM student_parents WHERE parent_id = $1 AND student_id = $2) as exists")
        .bind(parent_id)
        .bind(child_id)
        .fetch_one(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    let has_access: bool = has_access_row.try_get("exists").unwrap_or(false);

    if !has_access {
        return Err(StatusCode::FORBIDDEN);
    }

    let row = sqlx::query(
        "SELECT c.name as current_class, sec.name as current_section
         FROM students s
         LEFT JOIN classes c ON s.class_id = c.id
         LEFT JOIN sections sec ON s.section_id = sec.id
         WHERE s.id = $1"
    )
    .bind(child_id)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    // Get recent exam results - use report_cards with total_maximum_marks/total_obtained_marks
    let results = match sqlx::query(
        "SELECT e.name as exam_name, rc.total_maximum_marks, rc.total_obtained_marks, 
                rc.overall_percentage, rc.overall_grade
         FROM report_cards rc
         JOIN exams e ON rc.exam_id = e.id
         WHERE rc.student_id = $1
         ORDER BY rc.created_at DESC LIMIT 5"
    )
    .bind(child_id)
    .fetch_all(&state.db)
    .await {
        Ok(rows) => rows.into_iter().map(|r| ExamResult {
            exam_name: r.try_get("exam_name").unwrap_or_default(),
            total_marks: r.try_get("total_maximum_marks").ok(),
            obtained_marks: r.try_get("total_obtained_marks").ok(),
            percentage: r.try_get("overall_percentage").ok(),
            grade: r.try_get("overall_grade").ok(),
        }).collect(),
        Err(_) => vec![],
    };

    Ok(Json(ChildAcademicInfo {
        current_class: row.try_get("current_class").ok(),
        current_section: row.try_get("current_section").ok(),
        overall_grade: None,
        recent_exam_results: results,
    }))
}

// ============================================================================
// 17.3 Fees
// ============================================================================

#[derive(Debug, Serialize)]
pub struct ChildFees {
    pub total_due: Option<f64>,
    pub total_paid: Option<f64>,
    pub balance: Option<f64>,
    pub pending_invoices: Vec<PendingInvoice>,
}

#[derive(Debug, Serialize)]
pub struct PendingInvoice {
    pub id: Uuid,
    pub invoice_number: String,
    pub fee_type: Option<String>,
    pub amount: Option<f64>,
    pub balance_amount: Option<f64>,
    pub due_date: Option<NaiveDate>,
    pub status: String,
}

pub async fn view_child_fees(
    State(state): State<Arc<AppState>>,
    axum::Extension(auth_user): axum::Extension<AuthUser>,
    Path(child_id): Path<Uuid>,
) -> Result<Json<ChildFees>, StatusCode> {
    let user_id = auth_user.user_id.parse::<Uuid>().map_err(|_| StatusCode::BAD_REQUEST)?;
    let parent_id = get_parent_id_for_user(&state, user_id).await?.ok_or(StatusCode::FORBIDDEN)?;

    // Verify access
    let has_access_row = sqlx::query("SELECT EXISTS(SELECT 1 FROM student_parents WHERE parent_id = $1 AND student_id = $2) as exists")
        .bind(parent_id)
        .bind(child_id)
        .fetch_one(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    let has_access: bool = has_access_row.try_get("exists").unwrap_or(false);

    if !has_access {
        return Err(StatusCode::FORBIDDEN);
    }

    // Use student_fees instead of fee_invoices
    let total_due_row = sqlx::query("SELECT SUM(amount) as total FROM student_fees WHERE student_id = $1")
        .bind(child_id)
        .fetch_one(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    let total_due: Option<f64> = total_due_row.try_get("total").ok();

    let total_paid_row = sqlx::query("SELECT SUM(paid_amount) as total FROM student_fees WHERE student_id = $1")
        .bind(child_id)
        .fetch_one(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    let total_paid: Option<f64> = total_paid_row.try_get("total").ok();

    // Use student_fees instead of fee_invoices
    let invoices = match sqlx::query(
        "SELECT sf.id, sf.id::text as invoice_number, ft.name as fee_type, 
                sf.amount, sf.due_amount as balance_amount, sf.due_date, sf.status::text as status
         FROM student_fees sf
         LEFT JOIN fee_types ft ON sf.fee_type_id = ft.id
         WHERE sf.student_id = $1
         ORDER BY sf.due_date"
    )
    .bind(child_id)
    .fetch_all(&state.db)
    .await {
        Ok(rows) => rows.into_iter().map(|r| PendingInvoice {
            id: r.try_get("id").unwrap_or(Uuid::nil()),
            invoice_number: r.try_get("invoice_number").unwrap_or_default(),
            fee_type: r.try_get("fee_type").ok(),
            amount: r.try_get("amount").ok(),
            balance_amount: r.try_get("balance_amount").ok(),
            due_date: r.try_get("due_date").ok(),
            status: r.try_get("status").unwrap_or_default(),
        }).collect(),
        Err(_) => vec![],
    };

    Ok(Json(ChildFees {
        total_due,
        total_paid,
        balance: Some(total_due.unwrap_or(0.0) - total_paid.unwrap_or(0.0)),
        pending_invoices: invoices,
    }))
}

#[derive(Debug, Deserialize)]
pub struct PayFeesRequest {
    pub invoice_ids: Vec<Uuid>,
    pub amount: f64,
    pub payment_method: String,
}

pub async fn pay_fees_online(
    State(state): State<Arc<AppState>>,
    axum::Extension(auth_user): axum::Extension<AuthUser>,
    Path(child_id): Path<Uuid>,
    Json(req): Json<PayFeesRequest>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let user_id = auth_user.user_id.parse::<Uuid>().map_err(|_| StatusCode::BAD_REQUEST)?;
    let parent_id = get_parent_id_for_user(&state, user_id).await?.ok_or(StatusCode::FORBIDDEN)?;

    // Verify access
    let has_access_row = sqlx::query("SELECT EXISTS(SELECT 1 FROM student_parents WHERE parent_id = $1 AND student_id = $2) as exists")
        .bind(parent_id)
        .bind(child_id)
        .fetch_one(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    let has_access: bool = has_access_row.try_get("exists").unwrap_or(false);

    if !has_access {
        return Err(StatusCode::FORBIDDEN);
    }

    // Get school_id from parent
    let school_id = get_school_id_from_parent(&state, parent_id).await?;

    // Create payment record - use fee_collections instead of fee_payments
    let payment_id = Uuid::new_v4();
    sqlx::query(
        "INSERT INTO fee_collections (id, school_id, student_id, total_amount, payment_mode, payment_date, receipt_no)
         VALUES ($1, $2, $3, $4, $5, CURRENT_DATE, $6)"
    )
    .bind(payment_id)
    .bind(school_id)
    .bind(child_id)
    .bind(req.amount)
    .bind(&req.payment_method)
    .bind(format!("RCP-{}", payment_id))
    .execute(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    // Update student_fees instead of fee_invoices
    for invoice_id in &req.invoice_ids {
        sqlx::query(
            "UPDATE student_fees SET paid_amount = paid_amount + $1, status = CASE WHEN paid_amount + $1 >= amount THEN 'paid'::fee_status ELSE 'partial'::fee_status END WHERE id = $2"
        )
        .bind(req.amount / req.invoice_ids.len() as f64)
        .bind(invoice_id)
        .execute(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    }

    Ok(Json(serde_json::json!({
        "message": "Payment successful",
        "payment_id": payment_id,
        "amount": req.amount
    })))
}

pub async fn view_payment_history(
    State(state): State<Arc<AppState>>,
    axum::Extension(auth_user): axum::Extension<AuthUser>,
) -> Result<Json<Vec<serde_json::Value>>, StatusCode> {
    let user_id = auth_user.user_id.parse::<Uuid>().map_err(|_| StatusCode::BAD_REQUEST)?;
    let parent_id = get_parent_id_for_user(&state, user_id).await?.ok_or(StatusCode::FORBIDDEN)?;

    // Use fee_collections instead of fee_payments
    let rows = match sqlx::query(
        "SELECT fc.*
         FROM fee_collections fc
         JOIN student_parents sp ON fc.student_id = sp.student_id
         WHERE sp.parent_id = $1
         ORDER BY fc.payment_date DESC"
    )
    .bind(parent_id)
    .fetch_all(&state.db)
    .await {
        Ok(rows) => rows,
        Err(_) => return Ok(Json(vec![])),
    };

    let payments: Vec<serde_json::Value> = rows.into_iter().map(|r| {
        serde_json::json!({
            "id": r.try_get::<Uuid, _>("id").unwrap_or(Uuid::nil()),
            "receipt_no": r.try_get::<String, _>("receipt_no").unwrap_or_default(),
            "payment_date": r.try_get::<NaiveDate, _>("payment_date").ok(),
            "amount": r.try_get::<f64, _>("total_amount").unwrap_or(0.0),
            "payment_method": r.try_get::<String, _>("payment_mode").unwrap_or_default(),
            "status": "completed"
        })
    }).collect();

    Ok(Json(payments))
}

pub async fn download_receipt(
    Path(payment_id): Path<Uuid>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    Ok(Json(serde_json::json!({
        "payment_id": payment_id,
        "receipt_url": format!("/api/v1/pdfs/fee-receipt/{}", payment_id),
        "message": "Receipt available for download"
    })))
}

// ============================================================================
// 17.4 Attendance
// ============================================================================

#[derive(Debug, Serialize)]
pub struct AttendanceRecord {
    pub date: NaiveDate,
    pub status: String,
    pub subject_name: Option<String>,
    pub remarks: Option<String>,
}

pub async fn view_child_attendance(
    State(state): State<Arc<AppState>>,
    axum::Extension(auth_user): axum::Extension<AuthUser>,
    Path(child_id): Path<Uuid>,
    Query(params): Query<std::collections::HashMap<String, String>>,
) -> Result<Json<Vec<AttendanceRecord>>, StatusCode> {
    let user_id = auth_user.user_id.parse::<Uuid>().map_err(|_| StatusCode::BAD_REQUEST)?;
    let parent_id = get_parent_id_for_user(&state, user_id).await?.ok_or(StatusCode::FORBIDDEN)?;

    let month = params.get("month").and_then(|m| m.parse::<i32>().ok());

    // Verify access
    let has_access_row = sqlx::query("SELECT EXISTS(SELECT 1 FROM student_parents WHERE parent_id = $1 AND student_id = $2) as exists")
        .bind(parent_id)
        .bind(child_id)
        .fetch_one(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    let has_access: bool = has_access_row.try_get("exists").unwrap_or(false);

    if !has_access {
        return Err(StatusCode::FORBIDDEN);
    }

    // Use attendance_date instead of date
    let records = if let Some(m) = month {
        sqlx::query(
            "SELECT a.attendance_date as date, a.status::text as status, a.note as remarks
             FROM attendance a
             WHERE a.student_id = $1 
             AND EXTRACT(MONTH FROM a.attendance_date) = $2
             ORDER BY a.attendance_date DESC"
        )
        .bind(child_id)
        .bind(m)
        .fetch_all(&state.db)
        .await
    } else {
        sqlx::query(
            "SELECT a.attendance_date as date, a.status::text as status, a.note as remarks
             FROM attendance a
             WHERE a.student_id = $1 
             ORDER BY a.attendance_date DESC LIMIT 30"
        )
        .bind(child_id)
        .fetch_all(&state.db)
        .await
    }
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    let attendance_records: Vec<AttendanceRecord> = records.into_iter().map(|r| AttendanceRecord {
        date: r.try_get("date").unwrap_or(NaiveDate::MIN),
        status: r.try_get("status").unwrap_or_default(),
        subject_name: None, // attendance table doesn't have subject_id based on models
        remarks: r.try_get("remarks").ok(),
    }).collect();

    Ok(Json(attendance_records))
}

pub async fn get_attendance_calendar(
    State(state): State<Arc<AppState>>,
    axum::Extension(auth_user): axum::Extension<AuthUser>,
    Path(child_id): Path<Uuid>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let user_id = auth_user.user_id.parse::<Uuid>().map_err(|_| StatusCode::BAD_REQUEST)?;
    let parent_id = get_parent_id_for_user(&state, user_id).await?.ok_or(StatusCode::FORBIDDEN)?;

    // Verify access
    let has_access_row = sqlx::query("SELECT EXISTS(SELECT 1 FROM student_parents WHERE parent_id = $1 AND student_id = $2) as exists")
        .bind(parent_id)
        .bind(child_id)
        .fetch_one(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    let has_access: bool = has_access_row.try_get("exists").unwrap_or(false);

    if !has_access {
        return Err(StatusCode::FORBIDDEN);
    }

    // Use attendance_date instead of date
    let records = sqlx::query(
        "SELECT attendance_date as date, status::text as status
         FROM attendance
         WHERE student_id = $1 
         AND EXTRACT(MONTH FROM attendance_date) = EXTRACT(MONTH FROM CURRENT_DATE)
         ORDER BY attendance_date"
    )
    .bind(child_id)
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    let present = records.iter().filter(|r| r.try_get::<String, _>("status").unwrap_or_default() == "present").count();
    let absent = records.iter().filter(|r| r.try_get::<String, _>("status").unwrap_or_default() == "absent").count();
    let late = records.iter().filter(|r| r.try_get::<String, _>("status").unwrap_or_default() == "late").count();

    let records_json: Vec<serde_json::Value> = records.into_iter().map(|r| {
        serde_json::json!({
            "date": r.try_get::<NaiveDate, _>("date").unwrap_or(NaiveDate::MIN),
            "status": r.try_get::<String, _>("status").unwrap_or_default()
        })
    }).collect();

    Ok(Json(serde_json::json!({
        "month": chrono::Local::now().month(),
        "present": present,
        "absent": absent,
        "late": late,
        "records": records_json
    })))
}

pub async fn get_attendance_summary(
    State(state): State<Arc<AppState>>,
    axum::Extension(auth_user): axum::Extension<AuthUser>,
    Path(child_id): Path<Uuid>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let user_id = auth_user.user_id.parse::<Uuid>().map_err(|_| StatusCode::BAD_REQUEST)?;
    let parent_id = get_parent_id_for_user(&state, user_id).await?.ok_or(StatusCode::FORBIDDEN)?;

    // Verify access
    let has_access_row = sqlx::query("SELECT EXISTS(SELECT 1 FROM student_parents WHERE parent_id = $1 AND student_id = $2) as exists")
        .bind(parent_id)
        .bind(child_id)
        .fetch_one(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    let has_access: bool = has_access_row.try_get("exists").unwrap_or(false);

    if !has_access {
        return Err(StatusCode::FORBIDDEN);
    }

    // Use attendance_date instead of date
    let row = sqlx::query(
        "SELECT 
            COUNT(CASE WHEN status = 'present' THEN 1 END) as present,
            COUNT(CASE WHEN status = 'absent' THEN 1 END) as absent,
            COUNT(CASE WHEN status = 'late' THEN 1 END) as late,
            COUNT(*) as total
         FROM attendance
         WHERE student_id = $1
         AND EXTRACT(MONTH FROM attendance_date) = EXTRACT(MONTH FROM CURRENT_DATE)"
    )
    .bind(child_id)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    let total: i64 = row.try_get("total").unwrap_or(0);
    let present: i64 = row.try_get("present").unwrap_or(0);
    let absent: i64 = row.try_get("absent").unwrap_or(0);
    let late: i64 = row.try_get("late").unwrap_or(0);

    let percentage = if total > 0 {
        (present as f64 / total as f64) * 100.0
    } else {
        0.0
    };

    Ok(Json(serde_json::json!({
        "present": present,
        "absent": absent,
        "late": late,
        "total": total,
        "percentage": percentage
    })))
}

// ============================================================================
// 17.5 Examination
// ============================================================================

#[derive(Debug, Serialize)]
pub struct ExamScheduleItem {
    pub exam_name: String,
    pub subject_name: String,
    pub exam_date: NaiveDate,
    pub start_time: Option<String>,
    pub end_time: Option<String>,
    pub max_marks: Option<f64>,
    pub room_name: Option<String>,
}

pub async fn view_exam_schedule(
    State(state): State<Arc<AppState>>,
    axum::Extension(auth_user): axum::Extension<AuthUser>,
    Path(child_id): Path<Uuid>,
) -> Result<Json<Vec<ExamScheduleItem>>, StatusCode> {
    let user_id = auth_user.user_id.parse::<Uuid>().map_err(|_| StatusCode::BAD_REQUEST)?;
    let parent_id = get_parent_id_for_user(&state, user_id).await?.ok_or(StatusCode::FORBIDDEN)?;

    // Verify access
    let has_access_row = sqlx::query("SELECT EXISTS(SELECT 1 FROM student_parents WHERE parent_id = $1 AND student_id = $2) as exists")
        .bind(parent_id)
        .bind(child_id)
        .fetch_one(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    let has_access: bool = has_access_row.try_get("exists").unwrap_or(false);

    if !has_access {
        return Err(StatusCode::FORBIDDEN);
    }

    // Get student's class info
    let student_row = sqlx::query("SELECT class_id, section_id FROM students WHERE id = $1")
        .bind(child_id)
        .fetch_one(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    let class_id: Uuid = student_row.try_get("class_id").map_err(|_| StatusCode::NOT_FOUND)?;
    let section_id: Option<Uuid> = student_row.try_get("section_id").ok();

    // Use exam_schedules without room_id (not in schema), use room_number instead
    let rows = sqlx::query(
        "SELECT e.name as exam_name, s.name as subject_name, es.exam_date,
                es.start_time::text as start_time, es.end_time::text as end_time,
                es.total_marks as max_marks, es.room_number as room_name
         FROM exam_schedules es
         JOIN exams e ON es.exam_id = e.id
         JOIN subjects s ON es.subject_id = s.id
         WHERE es.class_id = $1 AND (es.section_id = $2 OR es.section_id IS NULL)
         AND es.exam_date >= CURRENT_DATE
         ORDER BY es.exam_date, es.start_time"
    )
    .bind(class_id)
    .bind(section_id)
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    let schedule: Vec<ExamScheduleItem> = rows.into_iter().map(|r| ExamScheduleItem {
        exam_name: r.try_get("exam_name").unwrap_or_default(),
        subject_name: r.try_get("subject_name").unwrap_or_default(),
        exam_date: r.try_get("exam_date").unwrap_or(NaiveDate::MIN),
        start_time: r.try_get("start_time").ok(),
        end_time: r.try_get("end_time").ok(),
        max_marks: r.try_get("max_marks").ok(),
        room_name: r.try_get("room_name").ok(),
    }).collect();

    Ok(Json(schedule))
}

#[derive(Debug, Serialize)]
pub struct SubjectResult {
    pub subject_name: String,
    pub max_marks: Option<f64>,
    pub obtained_marks: Option<f64>,
}

#[derive(Debug, Serialize)]
pub struct ExamResultDetail {
    pub exam_name: String,
    pub subjects: Vec<SubjectResult>,
    pub total_marks: Option<f64>,
    pub total_obtained: Option<f64>,
    pub percentage: Option<f64>,
    pub grade: Option<String>,
    pub rank: Option<i32>,
}

pub async fn view_results(
    State(state): State<Arc<AppState>>,
    axum::Extension(auth_user): axum::Extension<AuthUser>,
    Path(child_id): Path<Uuid>,
    Query(params): Query<std::collections::HashMap<String, String>>,
) -> Result<Json<ExamResultDetail>, StatusCode> {
    let user_id = auth_user.user_id.parse::<Uuid>().map_err(|_| StatusCode::BAD_REQUEST)?;
    let parent_id = get_parent_id_for_user(&state, user_id).await?.ok_or(StatusCode::FORBIDDEN)?;

    // Verify access
    let has_access_row = sqlx::query("SELECT EXISTS(SELECT 1 FROM student_parents WHERE parent_id = $1 AND student_id = $2) as exists")
        .bind(parent_id)
        .bind(child_id)
        .fetch_one(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    let has_access: bool = has_access_row.try_get("exists").unwrap_or(false);

    if !has_access {
        return Err(StatusCode::FORBIDDEN);
    }

    // Get latest exam or specific exam
    let exam_id = params.get("exam_id").and_then(|id| Uuid::parse_str(id).ok());

    let result_row = if let Some(eid) = exam_id {
        sqlx::query(
            "SELECT e.name as exam_name, rc.total_maximum_marks as total_marks,
                    rc.total_obtained_marks, rc.overall_percentage as percentage,
                    rc.overall_grade as grade, rc.class_rank as rank
             FROM report_cards rc
             JOIN exams e ON rc.exam_id = e.id
             WHERE rc.student_id = $1 AND rc.exam_id = $2"
        )
        .bind(child_id)
        .bind(eid)
        .fetch_one(&state.db)
        .await
    } else {
        sqlx::query(
            "SELECT e.name as exam_name, rc.total_maximum_marks as total_marks,
                    rc.total_obtained_marks, rc.overall_percentage as percentage,
                    rc.overall_grade as grade, rc.class_rank as rank
             FROM report_cards rc
             JOIN exams e ON rc.exam_id = e.id
             WHERE rc.student_id = $1
             ORDER BY rc.created_at DESC LIMIT 1"
        )
        .bind(child_id)
        .fetch_one(&state.db)
        .await
    }
    .map_err(|_| StatusCode::NOT_FOUND)?;

    let exam_name: String = result_row.try_get("exam_name").unwrap_or_default();

    // Get subject-wise marks
    let subjects = match sqlx::query(
        "SELECT s.name as subject_name, es.total_marks as max_marks,
                m.total_marks as obtained_marks
         FROM marks m
         JOIN subjects s ON m.subject_id = s.id
         JOIN exam_schedules es ON m.exam_id = es.exam_id AND m.subject_id = es.subject_id
         WHERE m.student_id = $1"
    )
    .bind(child_id)
    .fetch_all(&state.db)
    .await {
        Ok(rows) => rows.into_iter().map(|r| SubjectResult {
            subject_name: r.try_get("subject_name").unwrap_or_default(),
            max_marks: r.try_get("max_marks").ok(),
            obtained_marks: r.try_get("obtained_marks").ok(),
        }).collect(),
        Err(_) => vec![],
    };

    Ok(Json(ExamResultDetail {
        exam_name,
        subjects,
        total_marks: result_row.try_get("total_marks").ok(),
        total_obtained: result_row.try_get("total_obtained_marks").ok(),
        percentage: result_row.try_get("percentage").ok(),
        grade: result_row.try_get("grade").ok(),
        rank: result_row.try_get("rank").ok(),
    }))
}

pub async fn download_report_card(
    Path((child_id, exam_id)): Path<(Uuid, Uuid)>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    Ok(Json(serde_json::json!({
        "child_id": child_id,
        "exam_id": exam_id,
        "report_card_url": format!("/api/v1/pdfs/marksheet?student_id={}&exam_id={}", child_id, exam_id),
        "message": "Report card available for download"
    })))
}

// ============================================================================
// 17.6 Homework
// ============================================================================

#[derive(Debug, Serialize)]
pub struct HomeworkItem {
    pub id: Uuid,
    pub subject_name: String,
    pub title: String,
    pub description: Option<String>,
    pub due_date: NaiveDate,
    pub status: String,
}

pub async fn view_child_homework(
    State(state): State<Arc<AppState>>,
    axum::Extension(auth_user): axum::Extension<AuthUser>,
    Path(child_id): Path<Uuid>,
) -> Result<Json<Vec<HomeworkItem>>, StatusCode> {
    let user_id = auth_user.user_id.parse::<Uuid>().map_err(|_| StatusCode::BAD_REQUEST)?;
    let parent_id = get_parent_id_for_user(&state, user_id).await?.ok_or(StatusCode::FORBIDDEN)?;

    // Verify access
    let has_access_row = sqlx::query("SELECT EXISTS(SELECT 1 FROM student_parents WHERE parent_id = $1 AND student_id = $2) as exists")
        .bind(parent_id)
        .bind(child_id)
        .fetch_one(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    let has_access: bool = has_access_row.try_get("exists").unwrap_or(false);

    if !has_access {
        return Err(StatusCode::FORBIDDEN);
    }

    let homework = match sqlx::query(
        "SELECT h.id, s.name as subject_name, h.title, h.description, h.due_date,
                CASE WHEN hs.id IS NOT NULL THEN 'submitted'
                     WHEN h.due_date < CURRENT_DATE THEN 'overdue'
                     ELSE 'pending' END as status
         FROM homework h
         JOIN subjects s ON h.subject_id = s.id
         JOIN students st ON h.class_id = st.class_id AND (h.section_id = st.section_id OR h.section_id IS NULL)
         LEFT JOIN homework_submissions hs ON h.id = hs.homework_id AND hs.student_id = st.id
         WHERE st.id = $1 AND h.due_date >= CURRENT_DATE - INTERVAL '7 days'
         ORDER BY h.due_date"
    )
    .bind(child_id)
    .fetch_all(&state.db)
    .await {
        Ok(rows) => rows.into_iter().map(|r| HomeworkItem {
            id: r.try_get("id").unwrap_or(Uuid::nil()),
            subject_name: r.try_get("subject_name").unwrap_or_default(),
            title: r.try_get("title").unwrap_or_default(),
            description: r.try_get("description").ok(),
            due_date: r.try_get("due_date").unwrap_or(NaiveDate::MIN),
            status: r.try_get("status").unwrap_or_default(),
        }).collect(),
        Err(_) => vec![],
    };

    Ok(Json(homework))
}

pub async fn download_materials(
    Path((child_id, material_id)): Path<(Uuid, Uuid)>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    Ok(Json(serde_json::json!({
        "child_id": child_id,
        "material_id": material_id,
        "download_url": format!("/api/v1/download/{}", material_id),
        "message": "Material available for download"
    })))
}

// ============================================================================
// 17.7 Class Routine
// ============================================================================

#[derive(Debug, Serialize)]
pub struct RoutineSlot {
    pub day_of_week: i32,
    pub start_time: String,
    pub end_time: String,
    pub subject_name: String,
    pub teacher_name: Option<String>,
    pub room_number: Option<String>,
}

pub async fn view_child_routine(
    State(state): State<Arc<AppState>>,
    axum::Extension(auth_user): axum::Extension<AuthUser>,
    Path(child_id): Path<Uuid>,
) -> Result<Json<Vec<RoutineSlot>>, StatusCode> {
    let user_id = auth_user.user_id.parse::<Uuid>().map_err(|_| StatusCode::BAD_REQUEST)?;
    let parent_id = get_parent_id_for_user(&state, user_id).await?.ok_or(StatusCode::FORBIDDEN)?;

    // Verify access
    let has_access_row = sqlx::query("SELECT EXISTS(SELECT 1 FROM student_parents WHERE parent_id = $1 AND student_id = $2) as exists")
        .bind(parent_id)
        .bind(child_id)
        .fetch_one(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    let has_access: bool = has_access_row.try_get("exists").unwrap_or(false);

    if !has_access {
        return Err(StatusCode::FORBIDDEN);
    }

    // Get student's class info
    let student_row = sqlx::query("SELECT class_id, section_id FROM students WHERE id = $1")
        .bind(child_id)
        .fetch_one(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    let class_id: Uuid = student_row.try_get("class_id").map_err(|_| StatusCode::NOT_FOUND)?;
    let section_id: Option<Uuid> = student_row.try_get("section_id").ok();

    // Join with class_periods for times, no room_id in class_routines
    let rows = sqlx::query(
        "SELECT cr.day_of_week, cp.start_time::text as start_time, cp.end_time::text as end_time,
                s.name as subject_name, st.full_name as teacher_name, cr.room_number
         FROM class_routines cr
         JOIN subjects s ON cr.subject_id = s.id
         JOIN class_periods cp ON cr.period_id = cp.id
         LEFT JOIN staff st ON cr.teacher_id = st.id
         WHERE cr.class_id = $1 AND (cr.section_id = $2 OR cr.section_id IS NULL) AND cr.is_active = true
         ORDER BY cr.day_of_week, cp.start_time"
    )
    .bind(class_id)
    .bind(section_id)
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    let routine: Vec<RoutineSlot> = rows.into_iter().map(|r| RoutineSlot {
        day_of_week: r.try_get("day_of_week").unwrap_or(0),
        start_time: r.try_get("start_time").unwrap_or_default(),
        end_time: r.try_get("end_time").unwrap_or_default(),
        subject_name: r.try_get("subject_name").unwrap_or_default(),
        teacher_name: r.try_get("teacher_name").ok(),
        room_number: r.try_get("room_number").ok(),
    }).collect();

    Ok(Json(routine))
}

// ============================================================================
// 17.8 Noticeboard
// ============================================================================

#[derive(Debug, Serialize)]
pub struct NoticeItem {
    pub id: Uuid,
    pub title: String,
    pub content: String,
    pub is_pinned: bool,
    pub created_at: DateTime<Utc>,
}

pub async fn view_notices(
    State(state): State<Arc<AppState>>,
    axum::Extension(auth_user): axum::Extension<AuthUser>,
) -> Result<Json<Vec<NoticeItem>>, StatusCode> {
    let user_id = auth_user.user_id.parse::<Uuid>().map_err(|_| StatusCode::BAD_REQUEST)?;
    let parent_id = get_parent_id_for_user(&state, user_id).await?.ok_or(StatusCode::FORBIDDEN)?;
    let school_id = get_school_id_from_parent(&state, parent_id).await?;

    let notices = match sqlx::query(
        "SELECT id, title, content, false as is_pinned, created_at
         FROM notices 
         WHERE school_id = $1 AND target_audience IN ('all', 'parents')
         AND (expiry_date IS NULL OR expiry_date >= CURRENT_DATE)
         ORDER BY created_at DESC
         LIMIT 20"
    )
    .bind(school_id)
    .fetch_all(&state.db)
    .await {
        Ok(rows) => rows.into_iter().map(|r| NoticeItem {
            id: r.try_get("id").unwrap_or(Uuid::nil()),
            title: r.try_get("title").unwrap_or_default(),
            content: r.try_get("content").unwrap_or_default(),
            is_pinned: r.try_get("is_pinned").unwrap_or(false),
            created_at: r.try_get("created_at").unwrap_or(DateTime::UNIX_EPOCH),
        }).collect(),
        Err(_) => vec![],
    };

    Ok(Json(notices))
}

pub async fn get_notice_detail(
    State(state): State<Arc<AppState>>,
    axum::Extension(auth_user): axum::Extension<AuthUser>,
    Path(notice_id): Path<Uuid>,
) -> Result<Json<NoticeItem>, StatusCode> {
    let user_id = auth_user.user_id.parse::<Uuid>().map_err(|_| StatusCode::BAD_REQUEST)?;
    let parent_id = get_parent_id_for_user(&state, user_id).await?.ok_or(StatusCode::FORBIDDEN)?;

    let row = match sqlx::query(
        "SELECT id, title, content, false as is_pinned, created_at
         FROM notices 
         WHERE id = $1 AND target_audience IN ('all', 'parents')"
    )
    .bind(notice_id)
    .fetch_optional(&state.db)
    .await {
        Ok(Some(row)) => row,
        Ok(None) => return Err(StatusCode::NOT_FOUND),
        Err(_) => return Err(StatusCode::INTERNAL_SERVER_ERROR),
    };

    // Mark as read (ignore errors) - use parent_id as user_id
    let _ = sqlx::query(
        "INSERT INTO notice_reads (notice_id, user_id, read_at) VALUES ($1, $2, NOW()) ON CONFLICT DO NOTHING"
    )
    .bind(notice_id)
    .bind(parent_id)
    .execute(&state.db)
    .await;

    Ok(Json(NoticeItem {
        id: row.try_get("id").unwrap_or(Uuid::nil()),
        title: row.try_get("title").unwrap_or_default(),
        content: row.try_get("content").unwrap_or_default(),
        is_pinned: row.try_get("is_pinned").unwrap_or(false),
        created_at: row.try_get("created_at").unwrap_or(DateTime::UNIX_EPOCH),
    }))
}

// ============================================================================
// 17.9 Events
// ============================================================================

#[derive(Debug, Serialize)]
pub struct EventItem {
    pub id: Uuid,
    pub title: String,
    pub description: Option<String>,
    pub event_date: NaiveDate,
    pub location: Option<String>,
    pub is_holiday: bool,
}

pub async fn view_events(
    State(state): State<Arc<AppState>>,
    axum::Extension(auth_user): axum::Extension<AuthUser>,
) -> Result<Json<Vec<EventItem>>, StatusCode> {
    let user_id = auth_user.user_id.parse::<Uuid>().map_err(|_| StatusCode::BAD_REQUEST)?;
    let parent_id = get_parent_id_for_user(&state, user_id).await?.ok_or(StatusCode::FORBIDDEN)?;
    let school_id = get_school_id_from_parent(&state, parent_id).await?;

    // Use academic_calendar_events instead of events
    let events = match sqlx::query(
        "SELECT id, title, description, start_date as event_date, location,
                CASE WHEN event_type = 'holiday' THEN true ELSE false END as is_holiday
         FROM academic_calendar_events 
         WHERE school_id = $1 AND end_date >= CURRENT_DATE AND is_active = true
         ORDER BY start_date
         LIMIT 10"
    )
    .bind(school_id)
    .fetch_all(&state.db)
    .await {
        Ok(rows) => rows.into_iter().map(|r| EventItem {
            id: r.try_get("id").unwrap_or(Uuid::nil()),
            title: r.try_get("title").unwrap_or_default(),
            description: r.try_get("description").ok(),
            event_date: r.try_get("event_date").unwrap_or(NaiveDate::MIN),
            location: r.try_get("location").ok(),
            is_holiday: r.try_get("is_holiday").unwrap_or(false),
        }).collect(),
        Err(_) => vec![],
    };

    Ok(Json(events))
}

pub async fn get_event_detail(
    State(state): State<Arc<AppState>>,
    axum::Extension(auth_user): axum::Extension<AuthUser>,
    Path(event_id): Path<Uuid>,
) -> Result<Json<EventItem>, StatusCode> {
    let user_id = auth_user.user_id.parse::<Uuid>().map_err(|_| StatusCode::BAD_REQUEST)?;
    let parent_id = get_parent_id_for_user(&state, user_id).await?.ok_or(StatusCode::FORBIDDEN)?;
    let school_id = get_school_id_from_parent(&state, parent_id).await?;

    let row = match sqlx::query(
        "SELECT id, title, description, start_date as event_date, location,
                CASE WHEN event_type = 'holiday' THEN true ELSE false END as is_holiday
         FROM academic_calendar_events 
         WHERE school_id = $1 AND id = $2 AND is_active = true"
    )
    .bind(school_id)
    .bind(event_id)
    .fetch_optional(&state.db)
    .await {
        Ok(Some(row)) => row,
        Ok(None) => return Err(StatusCode::NOT_FOUND),
        Err(_) => return Err(StatusCode::INTERNAL_SERVER_ERROR),
    };

    Ok(Json(EventItem {
        id: row.try_get("id").unwrap_or(Uuid::nil()),
        title: row.try_get("title").unwrap_or_default(),
        description: row.try_get("description").ok(),
        event_date: row.try_get("event_date").unwrap_or(NaiveDate::MIN),
        location: row.try_get("location").ok(),
        is_holiday: row.try_get("is_holiday").unwrap_or(false),
    }))
}

// ============================================================================
// 17.10 Library
// ============================================================================

#[derive(Debug, Serialize)]
pub struct IssuedBook {
    pub book_title: String,
    pub author: Option<String>,
    pub issued_date: NaiveDate,
    pub due_date: NaiveDate,
    pub fine_amount: Option<f64>,
    pub status: String,
}

pub async fn view_issued_books(
    State(state): State<Arc<AppState>>,
    axum::Extension(auth_user): axum::Extension<AuthUser>,
    Path(child_id): Path<Uuid>,
) -> Result<Json<Vec<IssuedBook>>, StatusCode> {
    let user_id = auth_user.user_id.parse::<Uuid>().map_err(|_| StatusCode::BAD_REQUEST)?;
    let parent_id = get_parent_id_for_user(&state, user_id).await?.ok_or(StatusCode::FORBIDDEN)?;

    // Verify access
    let has_access_row = sqlx::query("SELECT EXISTS(SELECT 1 FROM student_parents WHERE parent_id = $1 AND student_id = $2) as exists")
        .bind(parent_id)
        .bind(child_id)
        .fetch_one(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    let has_access: bool = has_access_row.try_get("exists").unwrap_or(false);

    if !has_access {
        return Err(StatusCode::FORBIDDEN);
    }

    // Use books and book_issuances (correct table names from library.rs)
    let books = match sqlx::query(
        "SELECT b.title as book_title, b.author, bi.issue_date as issued_date,
                bi.due_date, bi.fine_amount, bi.status::text as status
         FROM book_issuances bi
         JOIN books b ON bi.book_id = b.id
         WHERE bi.student_id = $1
         ORDER BY bi.due_date"
    )
    .bind(child_id)
    .fetch_all(&state.db)
    .await {
        Ok(rows) => rows.into_iter().map(|r| IssuedBook {
            book_title: r.try_get("book_title").unwrap_or_default(),
            author: r.try_get("author").ok(),
            issued_date: r.try_get("issued_date").unwrap_or(NaiveDate::MIN),
            due_date: r.try_get("due_date").unwrap_or(NaiveDate::MIN),
            fine_amount: r.try_get("fine_amount").ok(),
            status: r.try_get("status").unwrap_or_default(),
        }).collect(),
        Err(_) => vec![],
    };

    Ok(Json(books))
}

// ============================================================================
// 17.11 Transport
// ============================================================================

#[derive(Debug, Serialize)]
pub struct TransportDetails {
    pub route_name: String,
    pub pickup_point: Option<String>,
    pub drop_point: Option<String>,
    pub pickup_time: Option<String>,
    pub drop_time: Option<String>,
    pub vehicle_number: Option<String>,
    pub driver_name: Option<String>,
    pub driver_phone: Option<String>,
}

pub async fn get_transport_details(
    State(state): State<Arc<AppState>>,
    axum::Extension(auth_user): axum::Extension<AuthUser>,
    Path(child_id): Path<Uuid>,
) -> Result<Json<TransportDetails>, StatusCode> {
    let user_id = auth_user.user_id.parse::<Uuid>().map_err(|_| StatusCode::BAD_REQUEST)?;
    let parent_id = get_parent_id_for_user(&state, user_id).await?.ok_or(StatusCode::FORBIDDEN)?;

    // Verify access
    let has_access_row = sqlx::query("SELECT EXISTS(SELECT 1 FROM student_parents WHERE parent_id = $1 AND student_id = $2) as exists")
        .bind(parent_id)
        .bind(child_id)
        .fetch_one(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    let has_access: bool = has_access_row.try_get("exists").unwrap_or(false);

    if !has_access {
        return Err(StatusCode::FORBIDDEN);
    }

    // Check available transport tables
    let row = match sqlx::query(
        "SELECT tr.route_name, ta.pickup_point, ta.drop_point,
                ta.pickup_time::text as pickup_time, ta.drop_time::text as drop_time,
                tv.vehicle_number, st.full_name as driver_name, st.phone as driver_phone
         FROM transport_assignments ta
         JOIN transport_routes tr ON ta.route_id = tr.id
         LEFT JOIN transport_vehicles tv ON tr.assigned_vehicle_id = tv.id
         LEFT JOIN staff st ON tv.driver_id = st.id
         WHERE ta.student_id = $1 AND ta.is_active = true"
    )
    .bind(child_id)
    .fetch_optional(&state.db)
    .await {
        Ok(Some(row)) => row,
        Ok(None) => return Err(StatusCode::NOT_FOUND),
        Err(_) => return Err(StatusCode::INTERNAL_SERVER_ERROR),
    };

    Ok(Json(TransportDetails {
        route_name: row.try_get("route_name").unwrap_or_default(),
        pickup_point: row.try_get("pickup_point").ok(),
        drop_point: row.try_get("drop_point").ok(),
        pickup_time: row.try_get("pickup_time").ok(),
        drop_time: row.try_get("drop_time").ok(),
        vehicle_number: row.try_get("vehicle_number").ok(),
        driver_name: row.try_get("driver_name").ok(),
        driver_phone: row.try_get("driver_phone").ok(),
    }))
}

// ============================================================================
// 17.12 Dormitory
// ============================================================================

#[derive(Debug, Serialize)]
pub struct DormitoryDetails {
    pub building_name: String,
    pub room_number: String,
    pub room_type: String,
    pub bed_number: Option<String>,
    pub warden_name: Option<String>,
    pub warden_phone: Option<String>,
}

pub async fn get_dormitory_details(
    State(state): State<Arc<AppState>>,
    axum::Extension(auth_user): axum::Extension<AuthUser>,
    Path(child_id): Path<Uuid>,
) -> Result<Json<DormitoryDetails>, StatusCode> {
    let user_id = auth_user.user_id.parse::<Uuid>().map_err(|_| StatusCode::BAD_REQUEST)?;
    let parent_id = get_parent_id_for_user(&state, user_id).await?.ok_or(StatusCode::FORBIDDEN)?;

    // Verify access
    let has_access_row = sqlx::query("SELECT EXISTS(SELECT 1 FROM student_parents WHERE parent_id = $1 AND student_id = $2) as exists")
        .bind(parent_id)
        .bind(child_id)
        .fetch_one(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    let has_access: bool = has_access_row.try_get("exists").unwrap_or(false);

    if !has_access {
        return Err(StatusCode::FORBIDDEN);
    }

    // Use hostel_* tables
    let row = match sqlx::query(
        "SELECT hb.name as building_name, hr.room_number, hrt.type_name as room_type,
                ha.bed_number, st.full_name as warden_name, st.phone as warden_phone
         FROM hostel_allocations ha
         JOIN hostel_rooms hr ON ha.room_id = hr.id
         JOIN hostel_buildings hb ON hr.building_id = hb.id
         JOIN hostel_room_types hrt ON hr.room_type_id = hrt.id
         LEFT JOIN staff st ON hb.warden_id = st.id
         WHERE ha.student_id = $1 AND ha.status = 'active'"
    )
    .bind(child_id)
    .fetch_optional(&state.db)
    .await {
        Ok(Some(row)) => row,
        Ok(None) => return Err(StatusCode::NOT_FOUND),
        Err(_) => return Err(StatusCode::INTERNAL_SERVER_ERROR),
    };

    Ok(Json(DormitoryDetails {
        building_name: row.try_get("building_name").unwrap_or_default(),
        room_number: row.try_get("room_number").unwrap_or_default(),
        room_type: row.try_get("room_type").unwrap_or_default(),
        bed_number: row.try_get("bed_number").ok(),
        warden_name: row.try_get("warden_name").ok(),
        warden_phone: row.try_get("warden_phone").ok(),
    }))
}

// ============================================================================
// 17.13 Leave
// ============================================================================

#[derive(Debug, Deserialize)]
pub struct ApplyLeaveRequest {
    pub child_id: Uuid,
    pub leave_type_id: Uuid,
    pub start_date: NaiveDate,
    pub end_date: NaiveDate,
    pub reason: String,
    pub document_url: Option<String>,
}

pub async fn apply_for_child_leave(
    State(state): State<Arc<AppState>>,
    axum::Extension(auth_user): axum::Extension<AuthUser>,
    Json(req): Json<ApplyLeaveRequest>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let user_id = auth_user.user_id.parse::<Uuid>().map_err(|_| StatusCode::BAD_REQUEST)?;
    let parent_id = get_parent_id_for_user(&state, user_id).await?.ok_or(StatusCode::FORBIDDEN)?;

    // Verify parent has access to this child
    let has_access_row = sqlx::query("SELECT EXISTS(SELECT 1 FROM student_parents WHERE parent_id = $1 AND student_id = $2) as exists")
        .bind(parent_id)
        .bind(req.child_id)
        .fetch_one(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    let has_access: bool = has_access_row.try_get("exists").unwrap_or(false);

    if !has_access {
        return Err(StatusCode::FORBIDDEN);
    }

    // Get school_id from parent
    let school_id = get_school_id_from_parent(&state, parent_id).await?;

    let leave_id = Uuid::new_v4();
    let days_requested = (req.end_date - req.start_date).num_days() as i32 + 1;

    // Use student_leaves table
    sqlx::query(
        "INSERT INTO student_leaves (id, school_id, student_id, leave_type_id, start_date, end_date,
            days_requested, reason, document_url, status, applied_by, applied_at, created_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 'pending', $10, NOW(), NOW(), NOW())"
    )
    .bind(leave_id)
    .bind(school_id)
    .bind(req.child_id)
    .bind(req.leave_type_id)
    .bind(req.start_date)
    .bind(req.end_date)
    .bind(days_requested)
    .bind(&req.reason)
    .bind(&req.document_url)
    .bind(parent_id)
    .execute(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(serde_json::json!({
        "message": "Leave application submitted successfully",
        "leave_id": leave_id,
        "status": "pending"
    })))
}

#[derive(Debug, Serialize)]
pub struct LeaveApplicationItem {
    pub id: Uuid,
    pub child_name: String,
    pub leave_type: String,
    pub start_date: NaiveDate,
    pub end_date: NaiveDate,
    pub days_requested: i32,
    pub reason: String,
    pub status: String,
    pub applied_at: DateTime<Utc>,
}

pub async fn get_child_leave_history(
    State(state): State<Arc<AppState>>,
    axum::Extension(auth_user): axum::Extension<AuthUser>,
    Path(child_id): Path<Uuid>,
) -> Result<Json<Vec<LeaveApplicationItem>>, StatusCode> {
    let user_id = auth_user.user_id.parse::<Uuid>().map_err(|_| StatusCode::BAD_REQUEST)?;
    let parent_id = get_parent_id_for_user(&state, user_id).await?.ok_or(StatusCode::FORBIDDEN)?;

    // Verify access
    let has_access_row = sqlx::query("SELECT EXISTS(SELECT 1 FROM student_parents WHERE parent_id = $1 AND student_id = $2) as exists")
        .bind(parent_id)
        .bind(child_id)
        .fetch_one(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    let has_access: bool = has_access_row.try_get("exists").unwrap_or(false);

    if !has_access {
        return Err(StatusCode::FORBIDDEN);
    }

    // Use student_leaves table
    let leaves = match sqlx::query(
        "SELECT sl.id, s.full_name as child_name, lt.name as leave_type,
                sl.start_date, sl.end_date, sl.days_requested, sl.reason,
                sl.status, sl.applied_at
         FROM student_leaves sl
         JOIN leave_types lt ON sl.leave_type_id = lt.id
         JOIN students s ON sl.student_id = s.id
         WHERE sl.student_id = $1
         ORDER BY sl.applied_at DESC"
    )
    .bind(child_id)
    .fetch_all(&state.db)
    .await {
        Ok(rows) => rows.into_iter().map(|r| LeaveApplicationItem {
            id: r.try_get("id").unwrap_or(Uuid::nil()),
            child_name: r.try_get("child_name").unwrap_or_default(),
            leave_type: r.try_get("leave_type").unwrap_or_default(),
            start_date: r.try_get("start_date").unwrap_or(NaiveDate::MIN),
            end_date: r.try_get("end_date").unwrap_or(NaiveDate::MIN),
            days_requested: r.try_get("days_requested").unwrap_or(0),
            reason: r.try_get("reason").unwrap_or_default(),
            status: r.try_get("status").unwrap_or_default(),
            applied_at: r.try_get("applied_at").unwrap_or(DateTime::UNIX_EPOCH),
        }).collect(),
        Err(_) => vec![],
    };

    Ok(Json(leaves))
}

// ============================================================================
// 17.14 Teacher Evaluation
// ============================================================================

#[derive(Debug, Deserialize)]
pub struct TeacherRating {
    pub teacher_id: Uuid,
    pub rating: i32,
    pub comments: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct EvaluateTeachersRequest {
    pub child_id: Uuid,
    pub ratings: Vec<TeacherRating>,
}

pub async fn evaluate_teachers(
    State(state): State<Arc<AppState>>,
    axum::Extension(auth_user): axum::Extension<AuthUser>,
    Json(req): Json<EvaluateTeachersRequest>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let user_id = auth_user.user_id.parse::<Uuid>().map_err(|_| StatusCode::BAD_REQUEST)?;
    let parent_id = get_parent_id_for_user(&state, user_id).await?.ok_or(StatusCode::FORBIDDEN)?;

    // Verify access to child
    let has_access_row = sqlx::query("SELECT EXISTS(SELECT 1 FROM student_parents WHERE parent_id = $1 AND student_id = $2) as exists")
        .bind(parent_id)
        .bind(req.child_id)
        .fetch_one(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    let has_access: bool = has_access_row.try_get("exists").unwrap_or(false);

    if !has_access {
        return Err(StatusCode::FORBIDDEN);
    }

    // Get school_id from parent
    let school_id = get_school_id_from_parent(&state, parent_id).await?;

    for rating in &req.ratings {
        let evaluation_id = Uuid::new_v4();
        sqlx::query(
            "INSERT INTO teacher_evaluations (id, school_id, teacher_id, evaluator_id, evaluator_type,
                overall_score, recommendations, academic_year_id, created_at, updated_at)
             VALUES ($1, $2, $3, $4, 'parent', $5, $6,
                 (SELECT id FROM academic_years WHERE school_id = $2 AND is_current = true LIMIT 1), NOW(), NOW())
             ON CONFLICT (teacher_id, evaluator_id, academic_year_id) 
             DO UPDATE SET overall_score = $5, recommendations = $6, updated_at = NOW()"
        )
        .bind(evaluation_id)
        .bind(school_id)
        .bind(rating.teacher_id)
        .bind(parent_id)
        .bind(rating.rating as f64)
        .bind(&rating.comments)
        .execute(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    }

    Ok(Json(serde_json::json!({
        "message": "Teacher evaluations submitted successfully",
        "evaluations_count": req.ratings.len()
    })))
}

// ============================================================================
// New Assignment/Homework Notification Features
// ============================================================================

#[derive(Debug, Serialize)]
pub struct AssignmentNotification {
    pub id: Uuid,
    pub assignment_type: String,
    pub title: String,
    pub subject_name: String,
    pub teacher_name: String,
    pub due_date: NaiveDate,
    pub status: String,
    pub marks: Option<f64>,
    pub weight_percentage: Option<f64>,
    pub created_at: DateTime<Utc>,
}

/// Get all assignments/homework for parent's children with details
pub async fn get_children_assignments(
    State(state): State<Arc<AppState>>,
    axum::Extension(auth_user): axum::Extension<AuthUser>,
) -> Result<Json<Vec<AssignmentNotification>>, StatusCode> {
    let user_id = auth_user.user_id.parse::<Uuid>().map_err(|_| StatusCode::BAD_REQUEST)?;
    let parent_id = get_parent_id_for_user(&state, user_id).await?.ok_or(StatusCode::FORBIDDEN)?;

    let assignments = match sqlx::query(
        "SELECT h.id, h.title, s.name as subject_name, st.full_name as teacher_name,
                h.due_date, h.weight_percentage, h.created_at,
                CASE WHEN hs.id IS NOT NULL THEN hs.status::text
                     WHEN h.due_date < CURRENT_DATE THEN 'overdue'
                     ELSE 'pending' END as status,
                hs.marks_obtained as marks
         FROM homework h
         JOIN subjects s ON h.subject_id = s.id
         JOIN staff st ON h.teacher_id = st.id
         JOIN students stud ON h.class_id = stud.class_id AND (h.section_id = stud.section_id OR h.section_id IS NULL)
         JOIN student_parents sp ON stud.id = sp.student_id
         LEFT JOIN homework_submissions hs ON h.id = hs.homework_id AND hs.student_id = stud.id
         WHERE sp.parent_id = $1
         AND h.created_at >= CURRENT_DATE - INTERVAL '30 days'
         ORDER BY h.due_date DESC"
    )
    .bind(parent_id)
    .fetch_all(&state.db)
    .await {
        Ok(rows) => rows.into_iter().map(|r| AssignmentNotification {
            id: r.try_get("id").unwrap_or(Uuid::nil()),
            assignment_type: "homework".to_string(),
            title: r.try_get("title").unwrap_or_default(),
            subject_name: r.try_get("subject_name").unwrap_or_default(),
            teacher_name: r.try_get("teacher_name").unwrap_or_default(),
            due_date: r.try_get("due_date").unwrap_or(NaiveDate::MIN),
            status: r.try_get("status").unwrap_or_default(),
            marks: r.try_get("marks").ok(),
            weight_percentage: r.try_get("weight_percentage").ok(),
            created_at: r.try_get("created_at").unwrap_or(DateTime::UNIX_EPOCH),
        }).collect(),
        Err(_) => vec![],
    };

    Ok(Json(assignments))
}

/// Get upcoming class tests and events for children
pub async fn get_children_upcoming_tests(
    State(state): State<Arc<AppState>>,
    axum::Extension(auth_user): axum::Extension<AuthUser>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let user_id = auth_user.user_id.parse::<Uuid>().map_err(|_| StatusCode::BAD_REQUEST)?;
    let parent_id = get_parent_id_for_user(&state, user_id).await?.ok_or(StatusCode::FORBIDDEN)?;

    // Get upcoming exams/class tests
    let tests = match sqlx::query(
        "SELECT e.name as exam_name, et.name as exam_type, s.name as subject_name,
                es.exam_date, es.start_time::text as start_time, es.total_marks as max_marks,
                stud.full_name as child_name
         FROM exam_schedules es
         JOIN exams e ON es.exam_id = e.id
         JOIN exam_types et ON e.exam_type_id = et.id
         JOIN subjects s ON es.subject_id = s.id
         JOIN students stud ON es.class_id = stud.class_id AND (es.section_id = stud.section_id OR es.section_id IS NULL)
         JOIN student_parents sp ON stud.id = sp.student_id
         WHERE sp.parent_id = $1
         AND es.exam_date BETWEEN CURRENT_DATE AND CURRENT_DATE + INTERVAL '30 days'
         ORDER BY es.exam_date, es.start_time"
    )
    .bind(parent_id)
    .fetch_all(&state.db)
    .await {
        Ok(rows) => rows.into_iter().map(|r| serde_json::json!({
            "exam_name": r.try_get::<String, _>("exam_name").unwrap_or_default(),
            "exam_type": r.try_get::<String, _>("exam_type").unwrap_or_default(),
            "subject_name": r.try_get::<String, _>("subject_name").unwrap_or_default(),
            "exam_date": r.try_get::<NaiveDate, _>("exam_date").unwrap_or(NaiveDate::MIN),
            "start_time": r.try_get::<String, _>("start_time").unwrap_or_default(),
            "max_marks": r.try_get::<f64, _>("max_marks").unwrap_or(0.0),
            "child_name": r.try_get::<String, _>("child_name").unwrap_or_default(),
        })).collect::<Vec<_>>(),
        Err(_) => vec![],
    };

    Ok(Json(serde_json::json!({
        "upcoming_tests": tests,
        "count": tests.len()
    })))
}


// ============================================================================
// 17.15 Parent Profile Management
// ============================================================================

#[derive(Debug, Serialize)]
pub struct ParentProfile {
    pub id: Uuid,
    pub first_name: String,
    pub last_name: String,
    pub full_name: String,
    pub email: Option<String>,
    pub phone: String,
    pub address: Option<String>,
    pub city: Option<String>,
    pub state: Option<String>,
    pub country: Option<String>,
    pub occupation: Option<String>,
    pub company_name: Option<String>,
    pub photo_url: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct UpdateParentProfileRequest {
    pub phone: Option<String>,
    pub email: Option<String>,
    pub address: Option<String>,
    pub city: Option<String>,
    pub state: Option<String>,
    pub country: Option<String>,
    pub occupation: Option<String>,
    pub company_name: Option<String>,
    pub photo_url: Option<String>,
}

/// Get parent profile
pub async fn get_parent_profile(
    State(state): State<Arc<AppState>>,
    axum::Extension(auth_user): axum::Extension<AuthUser>,
) -> Result<Json<ParentProfile>, StatusCode> {
    let user_id = auth_user.user_id.parse::<Uuid>().map_err(|_| StatusCode::BAD_REQUEST)?;
    
    let row = sqlx::query(
        "SELECT 
            id, first_name, last_name, full_name, email, phone,
            address, city, state, country, occupation, company_name, photo_url
         FROM parents 
         WHERE user_id = $1 AND is_active = true"
    )
    .bind(user_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|e| {
        tracing::error!("Database error fetching parent profile: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?
    .ok_or(StatusCode::NOT_FOUND)?;

    Ok(Json(ParentProfile {
        id: row.try_get("id").unwrap_or(Uuid::nil()),
        first_name: row.try_get("first_name").unwrap_or_default(),
        last_name: row.try_get("last_name").unwrap_or_default(),
        full_name: row.try_get("full_name").unwrap_or_default(),
        email: row.try_get("email").ok(),
        phone: row.try_get("phone").unwrap_or_default(),
        address: row.try_get("address").ok(),
        city: row.try_get("city").ok(),
        state: row.try_get("state").ok(),
        country: row.try_get("country").ok(),
        occupation: row.try_get("occupation").ok(),
        company_name: row.try_get("company_name").ok(),
        photo_url: row.try_get("photo_url").ok(),
    }))
}

/// Update parent profile
pub async fn update_parent_profile(
    State(state): State<Arc<AppState>>,
    axum::Extension(auth_user): axum::Extension<AuthUser>,
    Json(req): Json<UpdateParentProfileRequest>,
) -> Result<Json<ParentProfile>, StatusCode> {
    let user_id = auth_user.user_id.parse::<Uuid>().map_err(|_| StatusCode::BAD_REQUEST)?;
    
    // Get parent_id for logging
    let parent_id = sqlx::query_scalar::<_, Uuid>(
        "SELECT id FROM parents WHERE user_id = $1 AND is_active = true"
    )
    .bind(user_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|e| {
        tracing::error!("Database error fetching parent: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?
    .ok_or(StatusCode::NOT_FOUND)?;

    // Build dynamic update query
    let mut updates = Vec::new();
    let mut param_idx = 2;

    if req.phone.is_some() {
        updates.push(format!("phone = ${}", param_idx));
        param_idx += 1;
    }
    if req.email.is_some() {
        updates.push(format!("email = ${}", param_idx));
        param_idx += 1;
    }
    if req.address.is_some() {
        updates.push(format!("address = ${}", param_idx));
        param_idx += 1;
    }
    if req.city.is_some() {
        updates.push(format!("city = ${}", param_idx));
        param_idx += 1;
    }
    if req.state.is_some() {
        updates.push(format!("state = ${}", param_idx));
        param_idx += 1;
    }
    if req.country.is_some() {
        updates.push(format!("country = ${}", param_idx));
        param_idx += 1;
    }
    if req.occupation.is_some() {
        updates.push(format!("occupation = ${}", param_idx));
        param_idx += 1;
    }
    if req.company_name.is_some() {
        updates.push(format!("company_name = ${}", param_idx));
        param_idx += 1;
    }
    if req.photo_url.is_some() {
        updates.push(format!("photo_url = ${}", param_idx));
    }

    if updates.is_empty() {
        return Err(StatusCode::BAD_REQUEST);
    }

    let query = format!(
        "UPDATE parents SET {}, updated_at = CURRENT_TIMESTAMP WHERE user_id = $1 RETURNING 
            id, first_name, last_name, full_name, email, phone,
            address, city, state, country, occupation, company_name, photo_url",
        updates.join(", ")
    );

    let mut db_query = sqlx::query(&query).bind(user_id);

    if let Some(phone) = req.phone {
        db_query = db_query.bind(phone);
    }
    if let Some(email) = req.email {
        db_query = db_query.bind(email);
    }
    if let Some(address) = req.address {
        db_query = db_query.bind(address);
    }
    if let Some(city) = req.city {
        db_query = db_query.bind(city);
    }
    if let Some(state_val) = req.state {
        db_query = db_query.bind(state_val);
    }
    if let Some(country) = req.country {
        db_query = db_query.bind(country);
    }
    if let Some(occupation) = req.occupation {
        db_query = db_query.bind(occupation);
    }
    if let Some(company_name) = req.company_name {
        db_query = db_query.bind(company_name);
    }
    if let Some(photo_url) = req.photo_url {
        db_query = db_query.bind(photo_url);
    }

    let row = db_query
        .fetch_one(&state.db)
        .await
        .map_err(|e| {
            tracing::error!("Database error updating parent profile: {}", e);
            StatusCode::INTERNAL_SERVER_ERROR
        })?;

    // Log parent activity
    let _ = sqlx::query(
        "INSERT INTO parent_activity_logs (parent_id, activity_type, description, created_at)
         VALUES ($1, 'profile_update', 'Updated profile information', NOW())"
    )
    .bind(parent_id)
    .execute(&state.db)
    .await;

    Ok(Json(ParentProfile {
        id: row.try_get("id").unwrap_or(Uuid::nil()),
        first_name: row.try_get("first_name").unwrap_or_default(),
        last_name: row.try_get("last_name").unwrap_or_default(),
        full_name: row.try_get("full_name").unwrap_or_default(),
        email: row.try_get("email").ok(),
        phone: row.try_get("phone").unwrap_or_default(),
        address: row.try_get("address").ok(),
        city: row.try_get("city").ok(),
        state: row.try_get("state").ok(),
        country: row.try_get("country").ok(),
        occupation: row.try_get("occupation").ok(),
        company_name: row.try_get("company_name").ok(),
        photo_url: row.try_get("photo_url").ok(),
    }))
}

// ============================================================================
// 17.16 Enhanced Attendance Monitoring
// ============================================================================

#[derive(Debug, Clone, Serialize, FromRow)]
pub struct AttendanceDetail {
    pub date: NaiveDate,
    pub status: String,
    pub subject: Option<String>,
    pub notes: Option<String>,
}

#[derive(Debug, Serialize)]
pub struct AttendanceStatistics {
    pub month: u32,
    pub year: i32,
    pub present_count: i64,
    pub absent_count: i64,
    pub late_count: i64,
    pub excused_count: i64,
    pub total_days: i64,
    pub percentage: f64,
}

/// Get detailed attendance with calendar view
pub async fn get_child_attendance_detailed(
    State(state): State<Arc<AppState>>,
    axum::Extension(auth_user): axum::Extension<AuthUser>,
    Path(child_id): Path<Uuid>,
    Query(params): Query<std::collections::HashMap<String, String>>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let user_id = auth_user.user_id.parse::<Uuid>().map_err(|_| StatusCode::BAD_REQUEST)?;
    let parent_id = get_parent_id_for_user(&state, user_id).await?.ok_or(StatusCode::FORBIDDEN)?;

    // Verify access
    let has_access_row = sqlx::query("SELECT EXISTS(SELECT 1 FROM student_parents WHERE parent_id = $1 AND student_id = $2) as exists")
        .bind(parent_id)
        .bind(child_id)
        .fetch_one(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    let has_access: bool = has_access_row.try_get("exists").unwrap_or(false);

    if !has_access {
        return Err(StatusCode::FORBIDDEN);
    }

    let month = params.get("month").and_then(|m| m.parse::<i32>().ok());
    let year = params.get("year").and_then(|y| y.parse::<i32>().ok());

    // Build date filter
    let date_filter = if let (Some(m), Some(y)) = (month, year) {
        format!("AND EXTRACT(MONTH FROM attendance_date) = {} AND EXTRACT(YEAR FROM attendance_date) = {}", m, y)
    } else if let Some(m) = month {
        format!("AND EXTRACT(MONTH FROM attendance_date) = {}", m)
    } else {
        "AND EXTRACT(MONTH FROM attendance_date) = EXTRACT(MONTH FROM CURRENT_DATE)".to_string()
    };

    // Get attendance records
    let query = format!(
        "SELECT 
            attendance_date as date,
            status::text as status,
            note as notes
         FROM attendance
         WHERE student_id = $1 {}
         ORDER BY attendance_date DESC",
        date_filter
    );

    let records = sqlx::query_as::<_, AttendanceDetail>(&query)
        .bind(child_id)
        .fetch_all(&state.db)
        .await
        .map_err(|e| {
            tracing::error!("Database error fetching attendance: {}", e);
            StatusCode::INTERNAL_SERVER_ERROR
        })?;

    // Get monthly statistics
    let stats_query = format!(
        "SELECT 
            EXTRACT(MONTH FROM attendance_date) as month,
            EXTRACT(YEAR FROM attendance_date) as year,
            COUNT(CASE WHEN status = 'present' THEN 1 END) as present_count,
            COUNT(CASE WHEN status = 'absent' THEN 1 END) as absent_count,
            COUNT(CASE WHEN status = 'late' THEN 1 END) as late_count,
            COUNT(CASE WHEN status = 'excused' THEN 1 END) as excused_count,
            COUNT(*) as total_days
         FROM attendance
         WHERE student_id = $1 {}
         GROUP BY EXTRACT(MONTH FROM attendance_date), EXTRACT(YEAR FROM attendance_date)
         ORDER BY year DESC, month DESC",
        date_filter
    );

    let stats_rows = sqlx::query(&stats_query)
        .bind(child_id)
        .fetch_all(&state.db)
        .await
        .map_err(|e| {
            tracing::error!("Database error fetching attendance stats: {}", e);
            StatusCode::INTERNAL_SERVER_ERROR
        })?;

    let statistics: Vec<AttendanceStatistics> = stats_rows
        .into_iter()
        .map(|row| {
            let total: i64 = row.try_get("total_days").unwrap_or(1);
            let present: i64 = row.try_get("present_count").unwrap_or(0);
            let percentage = if total > 0 {
                (present as f64 / total as f64) * 100.0
            } else {
                0.0
            };

            AttendanceStatistics {
                month: row.try_get::<f64, _>("month").unwrap_or(1.0) as u32,
                year: row.try_get::<f64, _>("year").unwrap_or(2024.0) as i32,
                present_count: present,
                absent_count: row.try_get("absent_count").unwrap_or(0),
                late_count: row.try_get("late_count").unwrap_or(0),
                excused_count: row.try_get("excused_count").unwrap_or(0),
                total_days: total,
                percentage,
            }
        })
        .collect();

    // Get absence history
    let absences = records.iter()
        .filter(|r| r.status == "absent" || r.status == "excused")
        .cloned()
        .collect::<Vec<_>>();

    Ok(Json(serde_json::json!({
        "records": records,
        "statistics": statistics,
        "absence_history": absences,
        "total_absences": absences.len()
    })))
}

// ============================================================================
// 17.17 Exam Results and Performance
// ============================================================================

#[derive(Debug, Serialize)]
pub struct ExamResultDetailed {
    pub exam_id: Uuid,
    pub exam_name: String,
    pub exam_type: String,
    pub academic_year: Option<String>,
    pub subjects: Vec<SubjectResultDetailed>,
    pub total_marks: f64,
    pub total_obtained: f64,
    pub percentage: f64,
    pub grade: Option<String>,
    pub rank: Option<i32>,
    pub teacher_remarks: Option<String>,
    pub result_date: Option<NaiveDate>,
}

#[derive(Debug, Serialize)]
pub struct SubjectResultDetailed {
    pub subject_id: Uuid,
    pub subject_name: String,
    pub max_marks: f64,
    pub obtained_marks: f64,
    pub percentage: f64,
    pub grade: Option<String>,
    pub remarks: Option<String>,
}

/// Get detailed exam results with performance trends
pub async fn get_child_exam_results_detailed(
    State(state): State<Arc<AppState>>,
    axum::Extension(auth_user): axum::Extension<AuthUser>,
    Path(child_id): Path<Uuid>,
) -> Result<Json<Vec<ExamResultDetailed>>, StatusCode> {
    let user_id = auth_user.user_id.parse::<Uuid>().map_err(|_| StatusCode::BAD_REQUEST)?;
    let parent_id = get_parent_id_for_user(&state, user_id).await?.ok_or(StatusCode::FORBIDDEN)?;

    // Verify access
    let has_access_row = sqlx::query("SELECT EXISTS(SELECT 1 FROM student_parents WHERE parent_id = $1 AND student_id = $2) as exists")
        .bind(parent_id)
        .bind(child_id)
        .fetch_one(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    let has_access: bool = has_access_row.try_get("exists").unwrap_or(false);

    if !has_access {
        return Err(StatusCode::FORBIDDEN);
    }

    // Get all report cards for the student
    let report_cards = sqlx::query(
        "SELECT 
            rc.id,
            rc.exam_id,
            e.name as exam_name,
            et.name as exam_type,
            ay.name as academic_year,
            rc.total_maximum_marks,
            rc.total_obtained_marks,
            rc.overall_percentage,
            rc.overall_grade,
            rc.class_rank,
            rc.teacher_remarks,
            rc.created_at
         FROM report_cards rc
         JOIN exams e ON rc.exam_id = e.id
         JOIN exam_types et ON e.exam_type_id = et.id
         LEFT JOIN academic_years ay ON rc.academic_year_id = ay.id
         WHERE rc.student_id = $1
         ORDER BY rc.created_at DESC"
    )
    .bind(child_id)
    .fetch_all(&state.db)
    .await
    .map_err(|e| {
        tracing::error!("Database error fetching exam results: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    let mut results: Vec<ExamResultDetailed> = Vec::new();

    for row in report_cards {
        let report_card_id: Uuid = row.try_get("id").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
        let exam_id: Uuid = row.try_get("exam_id").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

        // Get subject-wise marks
        let subjects = sqlx::query(
            "SELECT 
                s.id as subject_id,
                s.name as subject_name,
                es.total_marks as max_marks,
                m.total_marks as obtained_marks,
                m.percentage,
                m.grade,
                m.remarks
             FROM marks m
             JOIN subjects s ON m.subject_id = s.id
             JOIN exam_schedules es ON m.exam_id = es.exam_id AND m.subject_id = es.subject_id
             WHERE m.student_id = $1 AND m.exam_id = $2"
        )
        .bind(child_id)
        .bind(exam_id)
        .fetch_all(&state.db)
        .await
        .map_err(|e| {
            tracing::error!("Database error fetching subject marks: {}", e);
            StatusCode::INTERNAL_SERVER_ERROR
        })?;

        let subject_results: Vec<SubjectResultDetailed> = subjects
            .into_iter()
            .map(|s| SubjectResultDetailed {
                subject_id: s.try_get("subject_id").unwrap_or(Uuid::nil()),
                subject_name: s.try_get("subject_name").unwrap_or_default(),
                max_marks: s.try_get("max_marks").unwrap_or(0.0),
                obtained_marks: s.try_get("obtained_marks").unwrap_or(0.0),
                percentage: s.try_get("percentage").unwrap_or(0.0),
                grade: s.try_get("grade").ok(),
                remarks: s.try_get("remarks").ok(),
            })
            .collect();

        results.push(ExamResultDetailed {
            exam_id,
            exam_name: row.try_get("exam_name").unwrap_or_default(),
            exam_type: row.try_get("exam_type").unwrap_or_default(),
            academic_year: row.try_get("academic_year").ok(),
            subjects: subject_results,
            total_marks: row.try_get("total_maximum_marks").unwrap_or(0.0),
            total_obtained: row.try_get("total_obtained_marks").unwrap_or(0.0),
            percentage: row.try_get("overall_percentage").unwrap_or(0.0),
            grade: row.try_get("overall_grade").ok(),
            rank: row.try_get("class_rank").ok(),
            teacher_remarks: row.try_get("teacher_remarks").ok(),
            result_date: row.try_get("created_at").ok(),
        });
    }

    Ok(Json(results))
}

/// Get performance trend over time
pub async fn get_child_performance_trend(
    State(state): State<Arc<AppState>>,
    axum::Extension(auth_user): axum::Extension<AuthUser>,
    Path(child_id): Path<Uuid>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let user_id = auth_user.user_id.parse::<Uuid>().map_err(|_| StatusCode::BAD_REQUEST)?;
    let parent_id = get_parent_id_for_user(&state, user_id).await?.ok_or(StatusCode::FORBIDDEN)?;

    // Verify access
    let has_access_row = sqlx::query("SELECT EXISTS(SELECT 1 FROM student_parents WHERE parent_id = $1 AND student_id = $2) as exists")
        .bind(parent_id)
        .bind(child_id)
        .fetch_one(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    let has_access: bool = has_access_row.try_get("exists").unwrap_or(false);

    if !has_access {
        return Err(StatusCode::FORBIDDEN);
    }

    let trends = sqlx::query(
        "SELECT 
            e.name as exam_name,
            et.name as exam_type,
            rc.overall_percentage,
            rc.overall_grade,
            rc.class_rank,
            rc.created_at,
            ay.name as academic_year
         FROM report_cards rc
         JOIN exams e ON rc.exam_id = e.id
         JOIN exam_types et ON e.exam_type_id = et.id
         LEFT JOIN academic_years ay ON rc.academic_year_id = ay.id
         WHERE rc.student_id = $1
         ORDER BY rc.created_at ASC"
    )
    .bind(child_id)
    .fetch_all(&state.db)
    .await
    .map_err(|e| {
        tracing::error!("Database error fetching performance trend: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    let trend_data: Vec<serde_json::Value> = trends
        .into_iter()
        .map(|row| {
            serde_json::json!({
                "exam_name": row.try_get::<String, _>("exam_name").unwrap_or_default(),
                "exam_type": row.try_get::<String, _>("exam_type").unwrap_or_default(),
                "percentage": row.try_get::<f64, _>("overall_percentage").unwrap_or(0.0),
                "grade": row.try_get::<String, _>("overall_grade").ok(),
                "rank": row.try_get::<i32, _>("class_rank").ok(),
                "date": row.try_get::<DateTime<Utc>, _>("created_at").ok(),
                "academic_year": row.try_get::<String, _>("academic_year").ok(),
            })
        })
        .collect();

    // Calculate GPA trend if grades are available
    let gpa_trend: Vec<serde_json::Value> = trend_data
        .iter()
        .filter_map(|t| {
            let grade = t.get("grade")?.as_str()?;
            let gpa = match grade {
                "A+" | "A" => 4.0,
                "A-" => 3.7,
                "B+" => 3.3,
                "B" => 3.0,
                "B-" => 2.7,
                "C+" => 2.3,
                "C" => 2.0,
                "C-" => 1.7,
                "D+" => 1.3,
                "D" => 1.0,
                "F" => 0.0,
                _ => 0.0,
            };
            Some(serde_json::json!({
                "exam_name": t.get("exam_name")?,
                "gpa": gpa,
                "date": t.get("date")?,
            }))
        })
        .collect();

    Ok(Json(serde_json::json!({
        "performance_trend": trend_data,
        "gpa_trend": gpa_trend,
        "total_exams": trend_data.len(),
        "average_percentage": if !trend_data.is_empty() {
            trend_data.iter().map(|t| t.get("percentage").unwrap_or(&serde_json::json!(0.0)).as_f64().unwrap_or(0.0)).sum::<f64>() / trend_data.len() as f64
        } else {
            0.0
        },
    })))
}


// ============================================================================
// 17.14 Parent Syllabus View
// ============================================================================

/// View child's syllabus progress
/// GET /parent/children/{id}/syllabus
pub async fn view_child_syllabus(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(child_id): Path<Uuid>,
) -> Result<Json<Vec<crate::handlers::student_portal::StudentSyllabusView>>, StatusCode> {
    use crate::handlers::student_portal::{StudentSyllabusView, StudentChapterView, StudentTopicView};
    
    let parent_user_id = auth
        .user_id
        .parse::<Uuid>()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    // Verify parent relationship
    let is_parent: bool = sqlx::query_scalar(
        "SELECT EXISTS(SELECT 1 FROM student_parents sp 
                       JOIN parents p ON sp.parent_id = p.id 
                       WHERE sp.student_id = $1 AND p.user_id = $2)"
    )
    .bind(child_id)
    .bind(parent_user_id)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    if !is_parent {
        return Err(StatusCode::FORBIDDEN);
    }

    // Get child's class and section
    let student_row = sqlx::query(
        "SELECT s.class_id, s.section_id, csm.syllabus_grade_id
         FROM students s
         LEFT JOIN class_syllabus_mappings csm ON s.class_id = csm.class_id 
             AND (s.section_id IS NULL OR csm.section_id = s.section_id)
         WHERE s.id = $1 AND s.status = 'active'"
    )
    .bind(child_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    let class_id: Option<Uuid> = student_row.try_get("class_id").ok();
    let section_id: Option<Uuid> = student_row.try_get("section_id").ok();
    let syllabus_grade_id: Option<Uuid> = student_row.try_get("syllabus_grade_id").ok();

    let grade_id = syllabus_grade_id.ok_or(StatusCode::NOT_FOUND)?;

    // Get subjects for this grade
    let subjects = sqlx::query_as::<_, (Uuid, String)>(
        "SELECT id, subject_name FROM syllabus_subjects WHERE grade_id = $1 ORDER BY subject_name"
    )
    .bind(grade_id)
    .fetch_all(&state.db)
    .await
    .map_err(|e| {
        tracing::error!("Failed to get subjects: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    let mut result: Vec<StudentSyllabusView> = Vec::new();

    for (subject_id, subject_name) in subjects {
        // Get total and completed topics
        let (total_topics, completed_topics): (i64, i64) = sqlx::query_as(
            "SELECT 
                COUNT(DISTINCT st.id) as total,
                COUNT(DISTINCT ttp.topic_id) FILTER (WHERE ttp.status = 'completed') as completed
             FROM syllabus_topics st
             JOIN syllabus_chapters sc ON st.chapter_id = sc.id
             LEFT JOIN teacher_topic_progress ttp ON st.id = ttp.topic_id 
                 AND ttp.class_id = $1 AND ($2::uuid IS NULL OR ttp.section_id = $2)
             WHERE sc.subject_id = $3"
        )
        .bind(class_id)
        .bind(section_id)
        .bind(subject_id)
        .fetch_one(&state.db)
        .await
        .map_err(|e| {
            tracing::error!("Failed to count topics: {}", e);
            StatusCode::INTERNAL_SERVER_ERROR
        })?;

        let completion_percentage = if total_topics > 0 {
            ((completed_topics as f64 / total_topics as f64) * 100.0).min(100.0)
        } else {
            0.0
        };

        // Get chapters with topics
        let chapters = sqlx::query_as::<_, (Uuid, String, i32)>(
            "SELECT id, chapter_name, chapter_order 
             FROM syllabus_chapters 
             WHERE subject_id = $1 
             ORDER BY chapter_order"
        )
        .bind(subject_id)
        .fetch_all(&state.db)
        .await
        .map_err(|e| {
            tracing::error!("Failed to get chapters: {}", e);
            StatusCode::INTERNAL_SERVER_ERROR
        })?;

        let mut chapters_view: Vec<StudentChapterView> = Vec::new();

        for (chapter_id, chapter_name, chapter_order) in chapters {
            let topics = sqlx::query_as::<_, StudentTopicView>(
                "SELECT 
                    st.id as topic_id,
                    st.topic_name,
                    st.topic_order,
                    COALESCE(ttp.status, 'upcoming') as status,
                    COALESCE(ttp.completion_percentage, 0) as completion_percentage,
                    st.expected_week,
                    st.estimated_hours
                 FROM syllabus_topics st
                 LEFT JOIN teacher_topic_progress ttp ON st.id = ttp.topic_id 
                     AND ttp.class_id = $1 AND ($2::uuid IS NULL OR ttp.section_id = $2)
                 WHERE st.chapter_id = $3
                 ORDER BY st.topic_order"
            )
            .bind(class_id)
            .bind(section_id)
            .bind(chapter_id)
            .fetch_all(&state.db)
            .await
            .map_err(|e| {
                tracing::error!("Failed to get topics: {}", e);
                StatusCode::INTERNAL_SERVER_ERROR
            })?;

            chapters_view.push(StudentChapterView {
                chapter_id,
                chapter_name,
                chapter_order,
                topics,
            });
        }

        result.push(StudentSyllabusView {
            subject_id,
            subject_name,
            total_topics,
            completed_topics,
            completion_percentage,
            chapters: chapters_view,
        });
    }

    Ok(Json(result))
}
