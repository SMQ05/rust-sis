//! Phase 8 - Student Portal Handlers
//!
//! Comprehensive student portal providing access to:
//! - Dashboard with overview data
//! - Profile management
//! - Fees and payments
//! - Class routine/timetable
//! - Attendance records
//! - Examination schedules and results
//! - Homework and submissions
//! - Study materials
//! - Library
//! - Notices and events
//! - Teachers information
//! - Transport and dormitory details
//! - Leave applications
//! - Online meetings/classes

use axum::{
    Json,
    extract::{Path, Query, State},
    http::StatusCode,
};
use chrono::{DateTime, Datelike, NaiveDate, Utc};
use serde::{Deserialize, Serialize};
use sqlx::FromRow;
use std::sync::Arc;
use uuid::Uuid;

use crate::AppState;
use crate::middleware::auth::AuthUser;
use crate::models::{
    Decimal,
};
use sqlx::Row;

// ============================================================================
// 18.1 Student Dashboard
// ============================================================================

/// Dashboard overview response
#[derive(Debug, Clone, Serialize)]
pub struct StudentDashboard {
    pub student_info: StudentBasicInfo,
    pub today_schedule: Vec<TodayClass>,
    pub pending_homework_count: i64,
    pub upcoming_exams: Vec<UpcomingExam>,
    pub recent_attendance: AttendanceSummary,
    pub fee_balance: FeeBalance,
    pub unread_notices_count: i64,
    pub library_books_due: Vec<LibraryBookDue>,
}

#[derive(Debug, Clone, Serialize)]
pub struct StudentBasicInfo {
    pub id: Uuid,
    pub admission_number: String,
    pub roll_number: Option<String>,
    pub full_name: String,
    pub class_name: Option<String>,
    pub section_name: Option<String>,
    pub photo_url: Option<String>,
}

#[derive(Debug, Clone, Serialize)]
pub struct TodayClass {
    pub period_name: String,
    pub start_time: String,
    pub end_time: String,
    pub subject_name: String,
    pub teacher_name: Option<String>,
    pub room_number: Option<String>,
}

#[derive(Debug, Clone, Serialize)]
pub struct UpcomingExam {
    pub exam_id: Uuid,
    pub exam_name: String,
    pub subject_name: String,
    pub exam_date: NaiveDate,
    pub start_time: String,
    pub end_time: String,
}

#[derive(Debug, Clone, Serialize)]
pub struct AttendanceSummary {
    pub present_days: i64,
    pub absent_days: i64,
    pub late_days: i64,
    pub half_days: i64,
    pub total_days: i64,
    pub percentage: Option<Decimal>,
}

#[derive(Debug, Clone, Serialize)]
pub struct FeeBalance {
    pub total_fees: Decimal,
    pub paid_amount: Decimal,
    pub balance: Decimal,
    pub overdue_amount: Decimal,
}

#[derive(Debug, Clone, Serialize)]
pub struct LibraryBookDue {
    pub book_id: Uuid,
    pub book_title: String,
    pub author: String,
    pub due_date: NaiveDate,
    pub days_remaining: i64,
}

/// Get student dashboard overview
pub async fn get_student_dashboard(
    State(state): State<Arc<AppState>>,
    axum::Extension(auth_user): axum::Extension<AuthUser>,
) -> Result<Json<StudentDashboard>, StatusCode> {
    let user_id = auth_user
        .user_id
        .parse::<Uuid>()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    // Get student basic info
    let student_row = sqlx::query(
        "SELECT s.id, s.admission_number, s.roll_number, s.full_name, 
               s.photo_url, c.name as class_name, sec.name as section_name,
               s.class_id, s.section_id, s.school_id
         FROM students s
         LEFT JOIN classes c ON s.class_id = c.id
         LEFT JOIN sections sec ON s.section_id = sec.id
         WHERE s.user_id = $1 AND s.status = 'active'"
    )
    .bind(user_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    let student_id: Uuid = student_row.try_get("id").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    let class_id: Option<Uuid> = student_row.try_get("class_id").ok();
    let section_id: Option<Uuid> = student_row.try_get("section_id").ok();
    let school_id: Uuid = student_row.try_get("school_id").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    let today = Utc::now().naive_utc().date();
    let current_day = today.weekday().num_days_from_monday() as i32;

    // Get today's schedule
    let today_schedule = if let (Some(cid), Some(sid)) = (class_id, section_id) {
        match sqlx::query(
            "SELECT cp.name as period_name, cp.start_time::text as start_time, cp.end_time::text as end_time,
                    sub.name as subject_name, st.full_name as teacher_name, cr.room_number
             FROM class_routines cr
             JOIN class_periods cp ON cr.period_id = cp.id
             JOIN subjects sub ON cr.subject_id = sub.id
             LEFT JOIN staff st ON cr.teacher_id = st.id
             WHERE cr.class_id = $1 AND cr.section_id = $2 
             AND cr.day_of_week = $3 AND cr.is_active = true
             ORDER BY cp.start_time"
        )
        .bind(cid)
        .bind(sid)
        .bind(current_day)
        .fetch_all(&state.db)
        .await {
            Ok(rows) => rows.into_iter().map(|r| TodayClass {
                period_name: r.try_get("period_name").unwrap_or_default(),
                start_time: r.try_get("start_time").unwrap_or_default(),
                end_time: r.try_get("end_time").unwrap_or_default(),
                subject_name: r.try_get("subject_name").unwrap_or_default(),
                teacher_name: r.try_get("teacher_name").ok(),
                room_number: r.try_get("room_number").ok(),
            }).collect(),
            Err(_) => vec![],
        }
    } else {
        vec![]
    };

    // Get pending homework count
    let pending_homework = match sqlx::query(
        "SELECT COUNT(*) as count FROM homework h
         WHERE h.class_id = $1 AND h.due_date >= CURRENT_DATE
         AND h.id NOT IN (SELECT homework_id FROM homework_submissions WHERE student_id = $2)"
    )
    .bind(class_id)
    .bind(student_id)
    .fetch_one(&state.db)
    .await {
        Ok(row) => row.try_get::<i64, _>("count").unwrap_or(0),
        Err(_) => 0,
    };

    // Get upcoming exams
    let upcoming_exams = if let (Some(cid), Some(_)) = (class_id, section_id) {
        match sqlx::query(
            "SELECT e.id as exam_id, e.name as exam_name, sub.name as subject_name,
                    es.exam_date, es.start_time::text as start_time, es.end_time::text as end_time
             FROM exam_schedules es
             JOIN exams e ON es.exam_id = e.id
             JOIN subjects sub ON es.subject_id = sub.id
             WHERE es.class_id = $1 
             AND (es.section_id = $2 OR es.section_id IS NULL)
             AND es.exam_date >= CURRENT_DATE
             AND e.status IN ('published', 'ongoing')
             ORDER BY es.exam_date, es.start_time
             LIMIT 5"
        )
        .bind(cid)
        .bind(section_id)
        .fetch_all(&state.db)
        .await {
            Ok(rows) => rows.into_iter().map(|r| UpcomingExam {
                exam_id: r.try_get("exam_id").unwrap_or(Uuid::nil()),
                exam_name: r.try_get("exam_name").unwrap_or_default(),
                subject_name: r.try_get("subject_name").unwrap_or_default(),
                exam_date: r.try_get("exam_date").unwrap_or(NaiveDate::MIN),
                start_time: r.try_get("start_time").unwrap_or_default(),
                end_time: r.try_get("end_time").unwrap_or_default(),
            }).collect(),
            Err(_) => vec![],
        }
    } else {
        vec![]
    };

    // Get attendance summary (current month)
    let start_of_month = NaiveDate::from_ymd_opt(today.year(), today.month(), 1).unwrap_or(today);

    let attendance = match sqlx::query(
        "SELECT COUNT(*) FILTER (WHERE status = 'present') as present_days,
                COUNT(*) FILTER (WHERE status = 'absent') as absent_days,
                COUNT(*) FILTER (WHERE status = 'late') as late_days,
                COUNT(*) FILTER (WHERE status = 'half_day') as half_days,
                COUNT(*) as total_days
         FROM attendance
         WHERE student_id = $1 
         AND attendance_date >= $2 
         AND attendance_date <= $3"
    )
    .bind(student_id)
    .bind(start_of_month)
    .bind(today)
    .fetch_one(&state.db)
    .await {
        Ok(row) => AttendanceSummary {
            present_days: row.try_get("present_days").unwrap_or(0),
            absent_days: row.try_get("absent_days").unwrap_or(0),
            late_days: row.try_get("late_days").unwrap_or(0),
            half_days: row.try_get("half_days").unwrap_or(0),
            total_days: row.try_get("total_days").unwrap_or(0),
            percentage: None,
        },
        Err(_) => AttendanceSummary {
            present_days: 0, absent_days: 0, late_days: 0, half_days: 0, total_days: 0, percentage: None,
        },
    };

    // Get fee balance
    let fee_info = match sqlx::query(
        "SELECT COALESCE(SUM(amount), 0) as total_fees, COALESCE(SUM(paid_amount), 0) as paid_amount
         FROM student_fees
         WHERE student_id = $1"
    )
    .bind(student_id)
    .fetch_one(&state.db)
    .await {
        Ok(row) => {
            let total: f64 = row.try_get("total_fees").unwrap_or(0.0);
            let paid: f64 = row.try_get("paid_amount").unwrap_or(0.0);
            FeeBalance {
                total_fees: Decimal::from(total as i64),
                paid_amount: Decimal::from(paid as i64),
                balance: Decimal::from((total - paid) as i64),
                overdue_amount: Decimal::from(0),
            }
        },
        Err(_) => FeeBalance {
            total_fees: Decimal::from(0),
            paid_amount: Decimal::from(0),
            balance: Decimal::from(0),
            overdue_amount: Decimal::from(0),
        },
    };

    // Get unread notices count
    let unread_notices = match sqlx::query(
        "SELECT COUNT(*) as count FROM notices
         WHERE (target_audience = 'all' OR target_audience = 'students')
         AND published_at <= NOW()"
    )
    .fetch_one(&state.db)
    .await {
        Ok(row) => row.try_get::<i64, _>("count").unwrap_or(0),
        Err(_) => 0,
    };

    // Get library books due
    let library_books = match sqlx::query(
        "SELECT b.id as book_id, b.title as book_title, b.author, bi.due_date
         FROM library_issuances bi
         JOIN library_books b ON bi.book_id = b.id
         WHERE bi.student_id = $1 AND bi.status = 'active'
         AND bi.due_date <= CURRENT_DATE + INTERVAL '7 days'
         ORDER BY bi.due_date"
    )
    .bind(student_id)
    .fetch_all(&state.db)
    .await {
        Ok(rows) => rows.into_iter().map(|r| LibraryBookDue {
            book_id: r.try_get("book_id").unwrap_or(Uuid::nil()),
            book_title: r.try_get("book_title").unwrap_or_default(),
            author: r.try_get("author").unwrap_or_default(),
            due_date: r.try_get("due_date").unwrap_or(NaiveDate::MIN),
            days_remaining: 0,
        }).collect(),
        Err(_) => vec![],
    };

    Ok(Json(StudentDashboard {
        student_info: StudentBasicInfo {
            id: student_id,
            admission_number: student_row.try_get("admission_number").unwrap_or_default(),
            roll_number: student_row.try_get("roll_number").ok(),
            full_name: student_row.try_get("full_name").unwrap_or_default(),
            class_name: student_row.try_get("class_name").ok(),
            section_name: student_row.try_get("section_name").ok(),
            photo_url: student_row.try_get("photo_url").ok(),
        },
        today_schedule,
        pending_homework_count: pending_homework,
        upcoming_exams,
        recent_attendance: attendance,
        fee_balance: fee_info,
        unread_notices_count: unread_notices,
        library_books_due: library_books,
    }))
}

// ============================================================================
// 18.2 Profile
// ============================================================================

/// Student profile response
#[derive(Debug, Clone, Serialize)]
pub struct StudentProfile {
    pub id: Uuid,
    pub admission_number: String,
    pub roll_number: Option<String>,
    pub first_name: String,
    pub last_name: String,
    pub full_name: String,
    pub date_of_birth: Option<NaiveDate>,
    pub gender: Option<String>,
    pub blood_group: Option<String>,
    pub religion: Option<String>,
    pub nationality: Option<String>,
    pub email: Option<String>,
    pub phone: Option<String>,
    pub address: Option<String>,
    pub city: Option<String>,
    pub state: Option<String>,
    pub country: Option<String>,
    pub postal_code: Option<String>,
    pub emergency_contact_name: Option<String>,
    pub emergency_contact_phone: Option<String>,
    pub emergency_contact_relation: Option<String>,
    pub photo_url: Option<String>,
    pub class_id: Option<Uuid>,
    pub class_name: Option<String>,
    pub section_id: Option<Uuid>,
    pub section_name: Option<String>,
    pub academic_year: Option<String>,
    pub parents: Vec<ParentInfo>,
}

#[derive(Debug, Clone, Serialize)]
pub struct ParentInfo {
    pub id: Uuid,
    pub full_name: String,
    pub email: Option<String>,
    pub phone: Option<String>,
    pub relation: String,
    pub is_primary_contact: bool,
}

/// View my profile
pub async fn view_my_profile(
    State(state): State<Arc<AppState>>,
    axum::Extension(auth_user): axum::Extension<AuthUser>,
) -> Result<Json<StudentProfile>, StatusCode> {
    let user_id = auth_user
        .user_id
        .parse::<Uuid>()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let student_row = sqlx::query(
        "SELECT s.id, s.admission_number, s.roll_number, s.first_name, s.last_name, s.full_name,
               s.date_of_birth, s.gender, s.blood_group, s.religion, s.nationality,
               s.email, s.phone, s.address, s.city, s.state, s.country, s.postal_code,
               s.emergency_contact_name, s.emergency_contact_phone, s.emergency_contact_relation,
               s.photo_url, s.class_id, s.section_id,
               c.name as class_name, sec.name as section_name,
               ay.title as academic_year
         FROM students s
         LEFT JOIN classes c ON s.class_id = c.id
         LEFT JOIN sections sec ON s.section_id = sec.id
         LEFT JOIN academic_years ay ON s.academic_year_id = ay.id
         WHERE s.user_id = $1 AND s.status = 'active'"
    )
    .bind(user_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    let student_id: Uuid = student_row.try_get("id").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    // Get parents
    let parents = match sqlx::query(
        "SELECT p.id, p.full_name, p.email, p.phone, sp.relation, sp.is_primary_contact
         FROM student_parents sp
         JOIN parents p ON sp.parent_id = p.id
         WHERE sp.student_id = $1"
    )
    .bind(student_id)
    .fetch_all(&state.db)
    .await {
        Ok(rows) => rows.into_iter().map(|r| ParentInfo {
            id: r.try_get("id").unwrap_or(Uuid::nil()),
            full_name: r.try_get("full_name").unwrap_or_default(),
            email: r.try_get("email").ok(),
            phone: r.try_get("phone").ok(),
            relation: r.try_get("relation").unwrap_or_default(),
            is_primary_contact: r.try_get("is_primary_contact").unwrap_or(false),
        }).collect(),
        Err(_) => vec![],
    };

    Ok(Json(StudentProfile {
        id: student_id,
        admission_number: student_row.try_get("admission_number").unwrap_or_default(),
        roll_number: student_row.try_get("roll_number").ok(),
        first_name: student_row.try_get("first_name").unwrap_or_default(),
        last_name: student_row.try_get("last_name").unwrap_or_default(),
        full_name: student_row.try_get("full_name").unwrap_or_default(),
        date_of_birth: student_row.try_get("date_of_birth").ok(),
        gender: student_row.try_get("gender").ok(),
        blood_group: student_row.try_get("blood_group").ok(),
        religion: student_row.try_get("religion").ok(),
        nationality: student_row.try_get("nationality").ok(),
        email: student_row.try_get("email").ok(),
        phone: student_row.try_get("phone").ok(),
        address: student_row.try_get("address").ok(),
        city: student_row.try_get("city").ok(),
        state: student_row.try_get("state").ok(),
        country: student_row.try_get("country").ok(),
        postal_code: student_row.try_get("postal_code").ok(),
        emergency_contact_name: student_row.try_get("emergency_contact_name").ok(),
        emergency_contact_phone: student_row.try_get("emergency_contact_phone").ok(),
        emergency_contact_relation: student_row.try_get("emergency_contact_relation").ok(),
        photo_url: student_row.try_get("photo_url").ok(),
        class_id: student_row.try_get("class_id").ok(),
        class_name: student_row.try_get("class_name").ok(),
        section_id: student_row.try_get("section_id").ok(),
        section_name: student_row.try_get("section_name").ok(),
        academic_year: student_row.try_get("academic_year").ok(),
        parents,
    }))
}

/// Edit profile request
#[derive(Debug, Clone, Deserialize)]
pub struct EditProfileRequest {
    pub email: Option<String>,
    pub phone: Option<String>,
    pub address: Option<String>,
    pub city: Option<String>,
    pub state: Option<String>,
    pub country: Option<String>,
    pub postal_code: Option<String>,
    pub emergency_contact_name: Option<String>,
    pub emergency_contact_phone: Option<String>,
    pub emergency_contact_relation: Option<String>,
}

/// Edit my profile
pub async fn edit_my_profile(
    State(state): State<Arc<AppState>>,
    axum::Extension(auth_user): axum::Extension<AuthUser>,
    Json(req): Json<EditProfileRequest>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let user_id = auth_user
        .user_id
        .parse::<Uuid>()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let student_row = sqlx::query("SELECT id FROM students WHERE user_id = $1 AND status = 'active'")
        .bind(user_id)
        .fetch_optional(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
        .ok_or(StatusCode::NOT_FOUND)?;
    let student_id: Uuid = student_row.try_get("id").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    sqlx::query(
        "UPDATE students SET
            email = COALESCE($1, email),
            phone = COALESCE($2, phone),
            address = COALESCE($3, address),
            city = COALESCE($4, city),
            state = COALESCE($5, state),
            country = COALESCE($6, country),
            postal_code = COALESCE($7, postal_code),
            emergency_contact_name = COALESCE($8, emergency_contact_name),
            emergency_contact_phone = COALESCE($9, emergency_contact_phone),
            emergency_contact_relation = COALESCE($10, emergency_contact_relation),
            updated_at = NOW()
         WHERE id = $11"
    )
    .bind(&req.email)
    .bind(&req.phone)
    .bind(&req.address)
    .bind(&req.city)
    .bind(&req.state)
    .bind(&req.country)
    .bind(&req.postal_code)
    .bind(&req.emergency_contact_name)
    .bind(&req.emergency_contact_phone)
    .bind(&req.emergency_contact_relation)
    .bind(student_id)
    .execute(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(serde_json::json!({"message": "Profile updated successfully"})))
}

/// Student document
#[derive(Debug, Clone, Serialize)]
pub struct StudentDocumentInfo {
    pub id: Uuid,
    pub document_type: String,
    pub title: String,
    pub file_url: String,
    pub uploaded_at: String,
}

/// Get my documents
pub async fn get_my_documents(
    State(state): State<Arc<AppState>>,
    axum::Extension(auth_user): axum::Extension<AuthUser>,
) -> Result<Json<Vec<StudentDocumentInfo>>, StatusCode> {
    let user_id = auth_user
        .user_id
        .parse::<Uuid>()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let student_row = sqlx::query("SELECT id FROM students WHERE user_id = $1 AND status = 'active'")
        .bind(user_id)
        .fetch_optional(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
        .ok_or(StatusCode::NOT_FOUND)?;
    let student_id: Uuid = student_row.try_get("id").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    let documents = match sqlx::query(
        "SELECT id, document_type, title, file_url, created_at
         FROM student_documents
         WHERE student_id = $1
         ORDER BY created_at DESC"
    )
    .bind(student_id)
    .fetch_all(&state.db)
    .await {
        Ok(rows) => rows.into_iter().map(|r| StudentDocumentInfo {
            id: r.try_get("id").unwrap_or(Uuid::nil()),
            document_type: r.try_get("document_type").unwrap_or_default(),
            title: r.try_get("title").unwrap_or_default(),
            file_url: r.try_get("file_url").unwrap_or_default(),
            uploaded_at: r.try_get::<chrono::DateTime<Utc>, _>("created_at").unwrap_or(chrono::DateTime::UNIX_EPOCH).to_string(),
        }).collect(),
        Err(_) => vec![],
    };

    Ok(Json(documents))
}

// ============================================================================
// 18.3 Fees
// ============================================================================

/// Fee details response
#[derive(Debug, Clone, Serialize)]
pub struct StudentFeeDetails {
    pub total_fees: Decimal,
    pub paid_amount: Decimal,
    pub balance: Decimal,
    pub fee_breakdown: Vec<FeeItem>,
}

#[derive(Debug, Clone, Serialize)]
pub struct FeeItem {
    pub id: Uuid,
    pub fee_type_name: String,
    pub amount: Decimal,
    pub paid_amount: Decimal,
    pub due_amount: Decimal,
    pub due_date: NaiveDate,
    pub status: String,
}

/// View my fees
pub async fn view_my_fees(
    State(state): State<Arc<AppState>>,
    axum::Extension(auth_user): axum::Extension<AuthUser>,
) -> Result<Json<StudentFeeDetails>, StatusCode> {
    let user_id = auth_user
        .user_id
        .parse::<Uuid>()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let student_row = sqlx::query("SELECT id FROM students WHERE user_id = $1 AND status = 'active'")
        .bind(user_id)
        .fetch_optional(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
        .ok_or(StatusCode::NOT_FOUND)?;
    let student_id: Uuid = student_row.try_get("id").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    let fees = match sqlx::query(
        "SELECT sf.id, ft.name as fee_type_name, sf.amount, sf.paid_amount,
                COALESCE(sf.due_amount, sf.amount - sf.paid_amount) as due_amount,
                sf.due_date, sf.status::text as status
         FROM student_fees sf
         JOIN fee_types ft ON sf.fee_type_id = ft.id
         WHERE sf.student_id = $1
         ORDER BY sf.due_date"
    )
    .bind(student_id)
    .fetch_all(&state.db)
    .await {
        Ok(rows) => rows,
        Err(_) => vec![],
    };

    let mut total_fees = Decimal::from(0);
    let mut total_paid = Decimal::from(0);

    let fee_breakdown: Vec<FeeItem> = fees.into_iter().map(|r| {
        let amount: f64 = r.try_get("amount").unwrap_or(0.0);
        let paid: f64 = r.try_get("paid_amount").unwrap_or(0.0);
        let due: f64 = r.try_get("due_amount").unwrap_or(0.0);
        total_fees = total_fees.clone() + Decimal::from(amount as i64);
        total_paid = total_paid.clone() + Decimal::from(paid as i64);
        FeeItem {
            id: r.try_get("id").unwrap_or(Uuid::nil()),
            fee_type_name: r.try_get("fee_type_name").unwrap_or_default(),
            amount: Decimal::from(amount as i64),
            paid_amount: Decimal::from(paid as i64),
            due_amount: Decimal::from(due as i64),
            due_date: r.try_get("due_date").unwrap_or(NaiveDate::MIN),
            status: r.try_get("status").unwrap_or_default(),
        }
    }).collect();

    Ok(Json(StudentFeeDetails {
        total_fees: total_fees.clone(),
        paid_amount: total_paid.clone(),
        balance: total_fees - total_paid,
        fee_breakdown,
    }))
}

/// Pay fees request
#[derive(Debug, Clone, Deserialize)]
pub struct PayFeesRequest {
    pub invoice_ids: Vec<Uuid>,
    pub amount: Decimal,
    pub payment_method: String,
}

/// Pay fees online
pub async fn pay_fees_online(
    State(state): State<Arc<AppState>>,
    axum::Extension(auth_user): axum::Extension<AuthUser>,
    Json(req): Json<PayFeesRequest>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let user_id = auth_user
        .user_id
        .parse::<Uuid>()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let student_row = sqlx::query("SELECT id FROM students WHERE user_id = $1 AND status = 'active'")
        .bind(user_id)
        .fetch_optional(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
        .ok_or(StatusCode::NOT_FOUND)?;
    let student_id: Uuid = student_row.try_get("id").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    // Generate receipt number
    let receipt_no = format!("RCP{}", Uuid::new_v4().to_string()[..8].to_uppercase());

    // Create payment transaction
    let payment_id = Uuid::new_v4();
    sqlx::query(
        "INSERT INTO fee_collections (id, receipt_no, student_id, payment_date, 
            payment_mode, total_amount, status)
         VALUES ($1, $2, $3, CURRENT_DATE, $4, $5, 'pending')"
    )
    .bind(payment_id)
    .bind(&receipt_no)
    .bind(student_id)
    .bind(&req.payment_method)
    .bind(&req.amount)
    .execute(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(serde_json::json!({
        "message": "Payment initiated",
        "payment_id": payment_id,
        "receipt_no": receipt_no,
        "amount": req.amount,
        "status": "pending"
    })))
}

/// Payment history item
#[derive(Debug, Clone, Serialize)]
pub struct PaymentHistoryItem {
    pub id: Uuid,
    pub receipt_no: String,
    pub payment_date: NaiveDate,
    pub amount: Decimal,
    pub payment_method: String,
    pub status: String,
}

/// View my payment history
pub async fn view_my_payment_history(
    State(state): State<Arc<AppState>>,
    axum::Extension(auth_user): axum::Extension<AuthUser>,
) -> Result<Json<Vec<PaymentHistoryItem>>, StatusCode> {
    let user_id = auth_user
        .user_id
        .parse::<Uuid>()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let student_row = sqlx::query("SELECT id FROM students WHERE user_id = $1 AND status = 'active'")
        .bind(user_id)
        .fetch_optional(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
        .ok_or(StatusCode::NOT_FOUND)?;
    let student_id: Uuid = student_row.try_get("id").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    let payments = match sqlx::query(
        "SELECT id, receipt_no, payment_date, total_amount, payment_mode, status
         FROM fee_collections
         WHERE student_id = $1
         ORDER BY payment_date DESC"
    )
    .bind(student_id)
    .fetch_all(&state.db)
    .await {
        Ok(rows) => rows.into_iter().map(|r| PaymentHistoryItem {
            id: r.try_get("id").unwrap_or(Uuid::nil()),
            receipt_no: r.try_get("receipt_no").unwrap_or_default(),
            payment_date: r.try_get("payment_date").unwrap_or(NaiveDate::MIN),
            amount: Decimal::from(r.try_get::<f64, _>("total_amount").unwrap_or(0.0) as i64),
            payment_method: r.try_get("payment_mode").unwrap_or_default(),
            status: r.try_get("status").unwrap_or_else(|_| "completed".to_string()),
        }).collect(),
        Err(_) => vec![],
    };

    Ok(Json(payments))
}

/// Download my receipt
pub async fn download_my_receipt(
    State(state): State<Arc<AppState>>,
    axum::Extension(auth_user): axum::Extension<AuthUser>,
    Path(payment_id): Path<Uuid>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let user_id = auth_user
        .user_id
        .parse::<Uuid>()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let student_row = sqlx::query("SELECT id FROM students WHERE user_id = $1 AND status = 'active'")
        .bind(user_id)
        .fetch_optional(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
        .ok_or(StatusCode::NOT_FOUND)?;
    let student_id: Uuid = student_row.try_get("id").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    let receipt = sqlx::query(
        "SELECT receipt_no FROM fee_collections
         WHERE id = $1 AND student_id = $2"
    )
    .bind(payment_id)
    .bind(student_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    Ok(Json(serde_json::json!({
        "message": "Receipt download URL generated",
        "payment_id": payment_id,
        "receipt_no": receipt.try_get::<String, _>("receipt_no").unwrap_or_default(),
        "download_url": format!("/api/v1/pdfs/fee-receipt/{}?student_owned=true", payment_id)
    })))
}

// ============================================================================
// 18.4 Class Routine
// ============================================================================

/// Class routine item
#[derive(Debug, Clone, Serialize)]
pub struct RoutineItem {
    pub day_of_week: i32,
    pub day_name: String,
    pub periods: Vec<PeriodSchedule>,
}

#[derive(Debug, Clone, Serialize)]
pub struct PeriodSchedule {
    pub period_id: Uuid,
    pub period_name: String,
    pub start_time: String,
    pub end_time: String,
    pub subject_id: Uuid,
    pub subject_name: String,
    pub teacher_name: Option<String>,
    pub room_number: Option<String>,
    pub is_break: bool,
}

/// View my routine
pub async fn view_my_routine(
    State(state): State<Arc<AppState>>,
    axum::Extension(auth_user): axum::Extension<AuthUser>,
) -> Result<Json<Vec<RoutineItem>>, StatusCode> {
    let user_id = auth_user
        .user_id
        .parse::<Uuid>()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let student_row = sqlx::query("SELECT class_id, section_id FROM students WHERE user_id = $1 AND status = 'active'")
        .bind(user_id)
        .fetch_optional(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
        .ok_or(StatusCode::NOT_FOUND)?;
    let class_id: Uuid = student_row.try_get("class_id").map_err(|_| StatusCode::NOT_FOUND)?;
    let section_id: Option<Uuid> = student_row.try_get("section_id").ok();

    let days = vec![
        (1, "Monday"),
        (2, "Tuesday"),
        (3, "Wednesday"),
        (4, "Thursday"),
        (5, "Friday"),
        (6, "Saturday"),
        (0, "Sunday"),
    ];

    let mut routine = Vec::new();

    for (day_num, day_name) in days {
        let periods = match sqlx::query(
            "SELECT cp.id as period_id, cp.name as period_name, cp.start_time::text as start_time,
                    cp.end_time::text as end_time, sub.id as subject_id, sub.name as subject_name,
                    st.full_name as teacher_name, cr.room_number, cp.is_break
             FROM class_routines cr
             JOIN class_periods cp ON cr.period_id = cp.id
             JOIN subjects sub ON cr.subject_id = sub.id
             LEFT JOIN staff st ON cr.teacher_id = st.id
             WHERE cr.class_id = $1 AND cr.section_id = $2 
             AND cr.day_of_week = $3 AND cr.is_active = true
             ORDER BY cp.start_time"
        )
        .bind(class_id)
        .bind(section_id)
        .bind(day_num)
        .fetch_all(&state.db)
        .await {
            Ok(rows) => rows.into_iter().map(|r| PeriodSchedule {
                period_id: r.try_get("period_id").unwrap_or(Uuid::nil()),
                period_name: r.try_get("period_name").unwrap_or_default(),
                start_time: r.try_get("start_time").unwrap_or_default(),
                end_time: r.try_get("end_time").unwrap_or_default(),
                subject_id: r.try_get("subject_id").unwrap_or(Uuid::nil()),
                subject_name: r.try_get("subject_name").unwrap_or_default(),
                teacher_name: r.try_get("teacher_name").ok(),
                room_number: r.try_get("room_number").ok(),
                is_break: r.try_get("is_break").unwrap_or(false),
            }).collect::<Vec<_>>(),
            Err(_) => vec![],
        };

        if !periods.is_empty() {
            routine.push(RoutineItem {
                day_of_week: day_num,
                day_name: day_name.to_string(),
                periods,
            });
        }
    }

    Ok(Json(routine))
}

// ============================================================================
// 18.5 Attendance
// ============================================================================

#[derive(Debug, Clone, Deserialize)]
pub struct AttendanceQuery {
    pub month: Option<i32>,
    pub year: Option<i32>,
}

/// Monthly attendance response
#[derive(Debug, Clone, Serialize)]
pub struct MonthlyAttendance {
    pub month: i32,
    pub year: i32,
    pub present_days: i64,
    pub absent_days: i64,
    pub late_days: i64,
    pub half_days: i64,
    pub leave_days: i64,
    pub total_days: i64,
    pub percentage: Option<Decimal>,
    pub daily_records: Vec<DailyAttendance>,
}

#[derive(Debug, Clone, Serialize)]
pub struct DailyAttendance {
    pub date: NaiveDate,
    pub status: String,
    pub note: Option<String>,
    pub check_in_time: Option<String>,
    pub check_out_time: Option<String>,
}

/// View my attendance
pub async fn view_my_attendance(
    State(state): State<Arc<AppState>>,
    axum::Extension(auth_user): axum::Extension<AuthUser>,
    Query(params): Query<AttendanceQuery>,
) -> Result<Json<MonthlyAttendance>, StatusCode> {
    let user_id = auth_user
        .user_id
        .parse::<Uuid>()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let student_row = sqlx::query("SELECT id FROM students WHERE user_id = $1 AND status = 'active'")
        .bind(user_id)
        .fetch_optional(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
        .ok_or(StatusCode::NOT_FOUND)?;
    let student_id: Uuid = student_row.try_get("id").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    let today = Utc::now().naive_utc().date();
    let month = params.month.unwrap_or(today.month() as i32);
    let year = params.year.unwrap_or(today.year());

    let start_date = NaiveDate::from_ymd_opt(year, month as u32, 1).ok_or(StatusCode::BAD_REQUEST)?;
    let end_date = if month == 12 {
        NaiveDate::from_ymd_opt(year + 1, 1, 1).and_then(|d| d.pred_opt())
    } else {
        NaiveDate::from_ymd_opt(year, month as u32 + 1, 1).and_then(|d| d.pred_opt())
    }.unwrap_or(today);

    let summary_row = sqlx::query(
        "SELECT COUNT(*) FILTER (WHERE status = 'present') as present_days,
                COUNT(*) FILTER (WHERE status = 'absent') as absent_days,
                COUNT(*) FILTER (WHERE status = 'late') as late_days,
                COUNT(*) FILTER (WHERE status = 'half_day') as half_days,
                COUNT(*) FILTER (WHERE status = 'on_leave') as leave_days,
                COUNT(*) as total_days
         FROM attendance
         WHERE student_id = $1 
         AND attendance_date >= $2 
         AND attendance_date <= $3"
    )
    .bind(student_id)
    .bind(start_date)
    .bind(end_date)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    let daily_records = match sqlx::query(
        "SELECT attendance_date as date, status::text as status, note,
                check_in_time::text as check_in_time, check_out_time::text as check_out_time
         FROM attendance
         WHERE student_id = $1 
         AND attendance_date >= $2 
         AND attendance_date <= $3
         ORDER BY attendance_date"
    )
    .bind(student_id)
    .bind(start_date)
    .bind(end_date)
    .fetch_all(&state.db)
    .await {
        Ok(rows) => rows.into_iter().map(|r| DailyAttendance {
            date: r.try_get("date").unwrap_or(NaiveDate::MIN),
            status: r.try_get("status").unwrap_or_default(),
            note: r.try_get("note").ok(),
            check_in_time: r.try_get("check_in_time").ok(),
            check_out_time: r.try_get("check_out_time").ok(),
        }).collect(),
        Err(_) => vec![],
    };

    Ok(Json(MonthlyAttendance {
        month,
        year,
        present_days: summary_row.try_get("present_days").unwrap_or(0),
        absent_days: summary_row.try_get("absent_days").unwrap_or(0),
        late_days: summary_row.try_get("late_days").unwrap_or(0),
        half_days: summary_row.try_get("half_days").unwrap_or(0),
        leave_days: summary_row.try_get("leave_days").unwrap_or(0),
        total_days: summary_row.try_get("total_days").unwrap_or(0),
        percentage: None,
        daily_records,
    }))
}

/// Attendance calendar view
#[derive(Debug, Clone, Serialize)]
pub struct AttendanceCalendar {
    pub month: i32,
    pub year: i32,
    pub calendar_days: Vec<CalendarDay>,
}

#[derive(Debug, Clone, Serialize)]
pub struct CalendarDay {
    pub date: NaiveDate,
    pub day_of_month: i32,
    pub status: Option<String>,
    pub is_holiday: bool,
    pub holiday_name: Option<String>,
}

/// Get my attendance calendar
pub async fn get_my_attendance_calendar(
    State(state): State<Arc<AppState>>,
    axum::Extension(auth_user): axum::Extension<AuthUser>,
    Query(params): Query<AttendanceQuery>,
) -> Result<Json<AttendanceCalendar>, StatusCode> {
    let user_id = auth_user
        .user_id
        .parse::<Uuid>()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let student_row = sqlx::query("SELECT id FROM students WHERE user_id = $1 AND status = 'active'")
        .bind(user_id)
        .fetch_optional(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
        .ok_or(StatusCode::NOT_FOUND)?;
    let student_id: Uuid = student_row.try_get("id").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    let today = Utc::now().naive_utc().date();
    let month = params.month.unwrap_or(today.month() as i32);
    let year = params.year.unwrap_or(today.year());

    let start_date = NaiveDate::from_ymd_opt(year, month as u32, 1).ok_or(StatusCode::BAD_REQUEST)?;
    let end_date = if month == 12 {
        NaiveDate::from_ymd_opt(year + 1, 1, 1).and_then(|d| d.pred_opt())
    } else {
        NaiveDate::from_ymd_opt(year, month as u32 + 1, 1).and_then(|d| d.pred_opt())
    }.unwrap_or(today);

    // Get attendance records
    let attendance_map: std::collections::HashMap<NaiveDate, String> = match sqlx::query(
        "SELECT attendance_date as date, status::text as status
         FROM attendance
         WHERE student_id = $1 
         AND attendance_date >= $2 
         AND attendance_date <= $3"
    )
    .bind(student_id)
    .bind(start_date)
    .bind(end_date)
    .fetch_all(&state.db)
    .await {
        Ok(rows) => rows.into_iter().map(|r| {
            let date: NaiveDate = r.try_get("date").unwrap_or(NaiveDate::MIN);
            let status: String = r.try_get("status").unwrap_or_default();
            (date, status)
        }).collect(),
        Err(_) => std::collections::HashMap::new(),
    };

    // Get holidays
    let holidays: std::collections::HashMap<NaiveDate, String> = match sqlx::query(
        "SELECT start_date as date, title
         FROM academic_calendar_events
         WHERE event_type = 'holiday'
         AND start_date >= $1 AND start_date <= $2
         AND is_active = true"
    )
    .bind(start_date)
    .bind(end_date)
    .fetch_all(&state.db)
    .await {
        Ok(rows) => rows.into_iter().map(|r| {
            let date: NaiveDate = r.try_get("date").unwrap_or(NaiveDate::MIN);
            let title: String = r.try_get("title").unwrap_or_default();
            (date, title)
        }).collect(),
        Err(_) => std::collections::HashMap::new(),
    };

    // Build calendar
    let mut calendar_days = Vec::new();
    let mut current_date = start_date;

    while current_date <= end_date {
        let status = attendance_map.get(&current_date).cloned();
        let holiday_name = holidays.get(&current_date).cloned();

        calendar_days.push(CalendarDay {
            date: current_date,
            day_of_month: current_date.day() as i32,
            status,
            is_holiday: holiday_name.is_some(),
            holiday_name,
        });

        current_date = current_date.succ_opt().unwrap_or(current_date);
    }

    Ok(Json(AttendanceCalendar {
        month,
        year,
        calendar_days,
    }))
}

// ============================================================================
// 18.6 Examination
// ============================================================================

/// Exam schedule for student
#[derive(Debug, Clone, Serialize)]
pub struct StudentExamSchedule {
    pub exam_id: Uuid,
    pub exam_name: String,
    pub exam_type: String,
    pub start_date: NaiveDate,
    pub end_date: NaiveDate,
    pub schedules: Vec<ExamSubjectSchedule>,
}

#[derive(Debug, Clone, Serialize)]
pub struct ExamSubjectSchedule {
    pub schedule_id: Uuid,
    pub subject_id: Uuid,
    pub subject_name: String,
    pub subject_code: Option<String>,
    pub exam_date: NaiveDate,
    pub start_time: String,
    pub end_time: String,
    pub room_number: Option<String>,
    pub total_marks: Option<Decimal>,
    pub passing_marks: Option<Decimal>,
}

/// View my exam schedule
pub async fn view_my_exam_schedule(
    State(state): State<Arc<AppState>>,
    axum::Extension(auth_user): axum::Extension<AuthUser>,
) -> Result<Json<Vec<StudentExamSchedule>>, StatusCode> {
    let user_id = auth_user
        .user_id
        .parse::<Uuid>()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let student_row = sqlx::query("SELECT id, class_id, section_id FROM students WHERE user_id = $1 AND status = 'active'")
        .bind(user_id)
        .fetch_optional(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
        .ok_or(StatusCode::NOT_FOUND)?;
    let student_id: Uuid = student_row.try_get("id").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    let class_id: Uuid = student_row.try_get("class_id").map_err(|_| StatusCode::NOT_FOUND)?;
    let section_id: Option<Uuid> = student_row.try_get("section_id").ok();

    // Get active exams for student's class
    let exams = match sqlx::query(
        "SELECT DISTINCT e.id as exam_id, e.name as exam_name, et.name as exam_type,
                e.start_date, e.end_date
         FROM exams e
         JOIN exam_types et ON e.exam_type_id = et.id
         JOIN exam_schedules es ON es.exam_id = e.id
         WHERE es.class_id = $1 
         AND ($2::uuid IS NULL OR es.section_id = $2 OR es.section_id IS NULL)
         AND e.status IN ('published', 'ongoing')
         AND e.end_date >= CURRENT_DATE
         ORDER BY e.start_date"
    )
    .bind(class_id)
    .bind(section_id)
    .fetch_all(&state.db)
    .await {
        Ok(rows) => rows,
        Err(_) => return Ok(Json(vec![])),
    };

    let mut result = Vec::new();

    for exam in exams {
        let exam_id: Uuid = exam.try_get("exam_id").unwrap_or(Uuid::nil());
        let exam_name: String = exam.try_get("exam_name").unwrap_or_default();
        let exam_type: String = exam.try_get("exam_type").unwrap_or_default();
        let start_date: NaiveDate = exam.try_get("start_date").unwrap_or(NaiveDate::MIN);
        let end_date: NaiveDate = exam.try_get("end_date").unwrap_or(NaiveDate::MIN);

        let schedules = match sqlx::query(
            "SELECT es.id as schedule_id, sub.id as subject_id, sub.name as subject_name,
                    sub.code as subject_code, es.exam_date, es.start_time::text as start_time,
                    es.end_time::text as end_time, es.room_number, es.total_marks, es.passing_marks
             FROM exam_schedules es
             JOIN subjects sub ON es.subject_id = sub.id
             WHERE es.exam_id = $1 
             AND es.class_id = $2
             AND ($3::uuid IS NULL OR es.section_id = $3 OR es.section_id IS NULL)
             ORDER BY es.exam_date, es.start_time"
        )
        .bind(exam_id)
        .bind(class_id)
        .bind(section_id)
        .fetch_all(&state.db)
        .await {
            Ok(rows) => rows.into_iter().map(|r| ExamSubjectSchedule {
                schedule_id: r.try_get("schedule_id").unwrap_or(Uuid::nil()),
                subject_id: r.try_get("subject_id").unwrap_or(Uuid::nil()),
                subject_name: r.try_get("subject_name").unwrap_or_default(),
                subject_code: r.try_get("subject_code").ok(),
                exam_date: r.try_get("exam_date").unwrap_or(NaiveDate::MIN),
                start_time: r.try_get("start_time").unwrap_or_default(),
                end_time: r.try_get("end_time").unwrap_or_default(),
                room_number: r.try_get("room_number").ok(),
                total_marks: r.try_get("total_marks").ok(),
                passing_marks: r.try_get("passing_marks").ok(),
            }).collect(),
            Err(_) => vec![],
        };

        result.push(StudentExamSchedule {
            exam_id,
            exam_name,
            exam_type,
            start_date,
            end_date,
            schedules,
        });
    }

    Ok(Json(result))
}

/// Exam result for student
#[derive(Debug, Clone, Serialize)]
pub struct StudentExamResult {
    pub exam_id: Uuid,
    pub exam_name: String,
    pub result_published: bool,
    pub subjects: Vec<SubjectResult>,
    pub total_obtained: Decimal,
    pub total_maximum: Decimal,
    pub percentage: Option<Decimal>,
    pub grade: Option<String>,
    pub rank: Option<i32>,
    pub result_status: String,
}

#[derive(Debug, Clone, Serialize)]
pub struct SubjectResult {
    pub subject_id: Uuid,
    pub subject_name: String,
    pub theory_marks: Option<Decimal>,
    pub practical_marks: Option<Decimal>,
    pub total_marks: Decimal,
    pub max_marks: Decimal,
    pub percentage: Option<Decimal>,
    pub grade: Option<String>,
    pub is_passed: bool,
}

/// View my results
pub async fn view_my_results(
    State(state): State<Arc<AppState>>,
    axum::Extension(auth_user): axum::Extension<AuthUser>,
) -> Result<Json<Vec<StudentExamResult>>, StatusCode> {
    let user_id = auth_user
        .user_id
        .parse::<Uuid>()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let student_row = sqlx::query("SELECT id FROM students WHERE user_id = $1 AND status = 'active'")
        .bind(user_id)
        .fetch_optional(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
        .ok_or(StatusCode::NOT_FOUND)?;
    let student_id: Uuid = student_row.try_get("id").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    // Get report cards for student
    let report_cards = match sqlx::query(
        "SELECT rc.id, e.id as exam_id, e.name as exam_name, e.is_result_published,
                rc.total_obtained_marks, rc.total_maximum_marks, rc.overall_percentage,
                rc.overall_grade, rc.class_rank, rc.result_status
         FROM report_cards rc
         JOIN exams e ON rc.exam_id = e.id
         WHERE rc.student_id = $1
         ORDER BY e.end_date DESC"
    )
    .bind(student_id)
    .fetch_all(&state.db)
    .await {
        Ok(rows) => rows,
        Err(_) => return Ok(Json(vec![])),
    };

    let mut results = Vec::new();

    for rc in report_cards {
        let exam_id: Uuid = rc.try_get("exam_id").unwrap_or(Uuid::nil());

        // Get subject-wise marks
        let subjects = match sqlx::query(
            "SELECT sub.id as subject_id, sub.name as subject_name, m.theory_marks,
                    m.practical_marks, m.total_marks, es.total_marks as max_marks,
                    m.percentage, m.grade, m.is_passed
             FROM marks m
             JOIN subjects sub ON m.subject_id = sub.id
             JOIN exam_schedules es ON m.exam_id = es.exam_id AND m.subject_id = es.subject_id
             WHERE m.exam_id = $1 AND m.student_id = $2"
        )
        .bind(exam_id)
        .bind(student_id)
        .fetch_all(&state.db)
        .await {
            Ok(rows) => rows.into_iter().map(|r| SubjectResult {
                subject_id: r.try_get("subject_id").unwrap_or(Uuid::nil()),
                subject_name: r.try_get("subject_name").unwrap_or_default(),
                theory_marks: r.try_get("theory_marks").ok(),
                practical_marks: r.try_get("practical_marks").ok(),
                total_marks: r.try_get("total_marks").unwrap_or(Decimal::from(0)),
                max_marks: r.try_get("max_marks").unwrap_or(Decimal::from(0)),
                percentage: r.try_get("percentage").ok(),
                grade: r.try_get("grade").ok(),
                is_passed: r.try_get("is_passed").unwrap_or(true),
            }).collect(),
            Err(_) => vec![],
        };

        results.push(StudentExamResult {
            exam_id,
            exam_name: rc.try_get("exam_name").unwrap_or_default(),
            result_published: rc.try_get::<bool, _>("is_result_published").unwrap_or(false),
            subjects,
            total_obtained: rc.try_get("total_obtained_marks").unwrap_or(Decimal::from(0)),
            total_maximum: rc.try_get("total_maximum_marks").unwrap_or(Decimal::from(0)),
            percentage: rc.try_get("overall_percentage").ok(),
            grade: rc.try_get("overall_grade").ok(),
            rank: rc.try_get("class_rank").ok(),
            result_status: rc.try_get("result_status").unwrap_or_else(|_| "pending".to_string()),
        });
    }

    Ok(Json(results))
}

/// Download my report card
pub async fn download_my_report_card(
    State(state): State<Arc<AppState>>,
    axum::Extension(auth_user): axum::Extension<AuthUser>,
    Path(exam_id): Path<Uuid>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let user_id = auth_user
        .user_id
        .parse::<Uuid>()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let student_row = sqlx::query("SELECT id FROM students WHERE user_id = $1 AND status = 'active'")
        .bind(user_id)
        .fetch_optional(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
        .ok_or(StatusCode::NOT_FOUND)?;
    let student_id: Uuid = student_row.try_get("id").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    let report_card = sqlx::query(
        "SELECT id, is_published FROM report_cards
         WHERE exam_id = $1 AND student_id = $2"
    )
    .bind(exam_id)
    .bind(student_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    if let Some(rc) = report_card {
        let is_published: Option<bool> = rc.try_get("is_published").unwrap_or(None);
        if !is_published.unwrap_or(false) {
            return Err(StatusCode::FORBIDDEN);
        }

        let rc_id: Uuid = rc.try_get("id").unwrap_or(Uuid::nil());
        Ok(Json(serde_json::json!({
            "message": "Report card download URL generated",
            "report_card_id": rc_id,
            "download_url": format!("/api/v1/pdfs/report-card/{}?student_owned=true", rc_id)
        })))
    } else {
        Err(StatusCode::NOT_FOUND)
    }
}

/// Available online exam
#[derive(Debug, Clone, Serialize)]
pub struct AvailableOnlineExam {
    pub id: Uuid,
    pub title: String,
    pub description: Option<String>,
    pub subject_name: String,
    pub duration_minutes: i32,
    pub total_marks: Decimal,
    pub passing_marks: Decimal,
    pub start_time: Option<String>,
    pub end_time: Option<String>,
    pub instructions: Option<String>,
    pub status: String,
    pub attempt_id: Option<Uuid>,
    pub attempt_status: Option<String>,
}

/// Take online exam - list available exams
pub async fn list_available_online_exams(
    State(state): State<Arc<AppState>>,
    axum::Extension(auth_user): axum::Extension<AuthUser>,
) -> Result<Json<Vec<AvailableOnlineExam>>, StatusCode> {
    let user_id = auth_user
        .user_id
        .parse::<Uuid>()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let student_row = sqlx::query("SELECT id, class_id FROM students WHERE user_id = $1 AND status = 'active'")
        .bind(user_id)
        .fetch_optional(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
        .ok_or(StatusCode::NOT_FOUND)?;
    let student_id: Uuid = student_row.try_get("id").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    let class_id: Uuid = student_row.try_get("class_id").map_err(|_| StatusCode::NOT_FOUND)?;

    let exams = match sqlx::query(
        "SELECT oe.id, oe.title, oe.description, sub.name as subject_name,
                oe.duration_minutes, oe.total_marks, oe.passing_marks,
                oe.start_time::text as start_time, oe.end_time::text as end_time,
                oe.instructions, oe.status, sea.id as attempt_id, sea.status as attempt_status
         FROM online_exams oe
         JOIN subjects sub ON oe.subject_id = sub.id
         LEFT JOIN student_exam_attempts sea ON oe.id = sea.exam_id AND sea.student_id = $1
         WHERE oe.class_id = $2
         AND oe.status = 'published'
         AND (oe.start_time IS NULL OR oe.start_time <= NOW())
         AND (oe.end_time IS NULL OR oe.end_time >= NOW())
         ORDER BY oe.start_time"
    )
    .bind(student_id)
    .bind(class_id)
    .fetch_all(&state.db)
    .await {
        Ok(rows) => rows.into_iter().map(|r| AvailableOnlineExam {
            id: r.try_get("id").unwrap_or(Uuid::nil()),
            title: r.try_get("title").unwrap_or_default(),
            description: r.try_get("description").ok(),
            subject_name: r.try_get("subject_name").unwrap_or_default(),
            duration_minutes: r.try_get("duration_minutes").unwrap_or(0),
            total_marks: r.try_get("total_marks").unwrap_or(Decimal::from(0)),
            passing_marks: r.try_get("passing_marks").unwrap_or(Decimal::from(0)),
            start_time: r.try_get("start_time").ok(),
            end_time: r.try_get("end_time").ok(),
            instructions: r.try_get("instructions").ok(),
            status: r.try_get("status").unwrap_or_default(),
            attempt_id: r.try_get("attempt_id").ok(),
            attempt_status: r.try_get("attempt_status").ok(),
        }).collect(),
        Err(_) => vec![],
    };

    Ok(Json(exams))
}

/// Start online exam
pub async fn start_online_exam(
    State(state): State<Arc<AppState>>,
    axum::Extension(auth_user): axum::Extension<AuthUser>,
    Path(exam_id): Path<Uuid>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let user_id = auth_user
        .user_id
        .parse::<Uuid>()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let student_row = sqlx::query("SELECT id FROM students WHERE user_id = $1 AND status = 'active'")
        .bind(user_id)
        .fetch_optional(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
        .ok_or(StatusCode::NOT_FOUND)?;
    let student_id: Uuid = student_row.try_get("id").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    // Check if exam is valid and available
    let exam = sqlx::query(
        "SELECT id, duration_minutes FROM online_exams
         WHERE id = $1 AND status = 'published'
         AND (start_time IS NULL OR start_time <= NOW())
         AND (end_time IS NULL OR end_time >= NOW())"
    )
    .bind(exam_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    let duration: i32 = exam.try_get("duration_minutes").unwrap_or(60);

    // Check existing attempt
    let existing = sqlx::query(
        "SELECT id, status FROM student_exam_attempts WHERE exam_id = $1 AND student_id = $2"
    )
    .bind(exam_id)
    .bind(student_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    if let Some(attempt) = existing {
        let status: String = attempt.try_get("status").unwrap_or_default();
        let attempt_id: Uuid = attempt.try_get("id").unwrap_or(Uuid::nil());
        if status == "completed" {
            return Err(StatusCode::CONFLICT);
        }
        // Return existing attempt
        return Ok(Json(serde_json::json!({
            "message": "Continuing existing attempt",
            "attempt_id": attempt_id,
            "exam_id": exam_id,
        })));
    }

    // Create new attempt
    let end_time = Utc::now() + chrono::Duration::minutes(duration as i64);

    let attempt_id_row = sqlx::query(
        "INSERT INTO student_exam_attempts (exam_id, student_id, started_at, end_time, status)
         VALUES ($1, $2, NOW(), $3, 'in_progress')
         RETURNING id"
    )
    .bind(exam_id)
    .bind(student_id)
    .bind(end_time.naive_utc())
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    let attempt_id: Uuid = attempt_id_row.try_get("id").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(serde_json::json!({
        "message": "Exam started",
        "attempt_id": attempt_id,
        "exam_id": exam_id,
        "end_time": end_time.to_rfc3339(),
    })))
}

/// Submit answer request
#[derive(Debug, Clone, Deserialize)]
pub struct SubmitAnswerRequest {
    pub question_id: Uuid,
    pub answer: serde_json::Value,
}

/// Submit exam answer
pub async fn submit_exam_answer(
    State(state): State<Arc<AppState>>,
    axum::Extension(auth_user): axum::Extension<AuthUser>,
    Path(attempt_id): Path<Uuid>,
    Json(req): Json<SubmitAnswerRequest>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let user_id = auth_user
        .user_id
        .parse::<Uuid>()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let student_row = sqlx::query("SELECT id FROM students WHERE user_id = $1 AND status = 'active'")
        .bind(user_id)
        .fetch_optional(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
        .ok_or(StatusCode::NOT_FOUND)?;
    let student_id: Uuid = student_row.try_get("id").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    // Verify attempt belongs to student and is in progress
    let attempt = sqlx::query(
        "SELECT id, status, end_time FROM student_exam_attempts
         WHERE id = $1 AND student_id = $2 AND status = 'in_progress'"
    )
    .bind(attempt_id)
    .bind(student_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    // Check if time expired
    let end_time: Option<chrono::NaiveDateTime> = attempt.try_get("end_time").ok();
    if let Some(et) = end_time {
        if et < Utc::now().naive_utc() {
            return Err(StatusCode::FORBIDDEN);
        }
    }

    // Upsert answer
    sqlx::query(
        "INSERT INTO student_exam_answers (attempt_id, question_id, answer, submitted_at)
         VALUES ($1, $2, $3, NOW())
         ON CONFLICT (attempt_id, question_id) DO UPDATE SET
            answer = $3,
            submitted_at = NOW()"
    )
    .bind(attempt_id)
    .bind(req.question_id)
    .bind(req.answer)
    .execute(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(serde_json::json!({"message": "Answer submitted"})))
}

/// Submit final exam
pub async fn submit_final_exam(
    State(state): State<Arc<AppState>>,
    axum::Extension(auth_user): axum::Extension<AuthUser>,
    Path(attempt_id): Path<Uuid>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let user_id = auth_user
        .user_id
        .parse::<Uuid>()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let student_row = sqlx::query("SELECT id FROM students WHERE user_id = $1 AND status = 'active'")
        .bind(user_id)
        .fetch_optional(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
        .ok_or(StatusCode::NOT_FOUND)?;
    let student_id: Uuid = student_row.try_get("id").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    // Mark attempt as completed
    let result = sqlx::query(
        "UPDATE student_exam_attempts
         SET status = 'completed', submitted_at = NOW()
         WHERE id = $1 AND student_id = $2 AND status = 'in_progress'
         RETURNING id"
    )
    .bind(attempt_id)
    .bind(student_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    if result.is_none() {
        return Err(StatusCode::NOT_FOUND);
    }

    Ok(Json(serde_json::json!({
        "message": "Exam submitted successfully",
        "attempt_id": attempt_id,
        "status": "completed"
    })))
}

/// Download admit card
pub async fn download_admit_card(
    State(state): State<Arc<AppState>>,
    axum::Extension(auth_user): axum::Extension<AuthUser>,
    Path(exam_id): Path<Uuid>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let user_id = auth_user
        .user_id
        .parse::<Uuid>()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let student_row = sqlx::query("SELECT id FROM students WHERE user_id = $1 AND status = 'active'")
        .bind(user_id)
        .fetch_optional(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
        .ok_or(StatusCode::NOT_FOUND)?;
    let student_id: Uuid = student_row.try_get("id").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    let admit_card = sqlx::query(
        "SELECT id FROM admit_cards
         WHERE exam_id = $1 AND student_id = $2 AND status = 'active'"
    )
    .bind(exam_id)
    .bind(student_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    if let Some(ac) = admit_card {
        let ac_id: Uuid = ac.try_get("id").unwrap_or(Uuid::nil());
        Ok(Json(serde_json::json!({
            "message": "Admit card download URL generated",
            "admit_card_id": ac_id,
            "download_url": format!("/api/v1/pdfs/admit-card/{}?student_owned=true", ac_id)
        })))
    } else {
        Err(StatusCode::NOT_FOUND)
    }
}


// ============================================================================
// 18.7 Homework
// ============================================================================

/// Homework item
#[derive(Debug, Clone, Serialize)]
pub struct HomeworkItem {
    pub id: Uuid,
    pub subject_name: String,
    pub title: String,
    pub description: Option<String>,
    pub assigned_date: NaiveDate,
    pub due_date: NaiveDate,
    pub status: String,
    pub submission_id: Option<Uuid>,
    pub grade: Option<String>,
    pub feedback: Option<String>,
}

/// View my homework
pub async fn view_my_homework(
    State(state): State<Arc<AppState>>,
    axum::Extension(auth_user): axum::Extension<AuthUser>,
) -> Result<Json<Vec<HomeworkItem>>, StatusCode> {
    let user_id = auth_user
        .user_id
        .parse::<Uuid>()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let student_row = sqlx::query("SELECT id, class_id FROM students WHERE user_id = $1 AND status = 'active'")
        .bind(user_id)
        .fetch_optional(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
        .ok_or(StatusCode::NOT_FOUND)?;
    let student_id: Uuid = student_row.try_get("id").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    let class_id: Uuid = student_row.try_get("class_id").map_err(|_| StatusCode::NOT_FOUND)?;

    let homework = match sqlx::query(
        "SELECT h.id, sub.name as subject_name, h.title, h.description, h.assigned_date, h.due_date,
                hs.id as submission_id, hs.status as submission_status, hs.grade, hs.feedback,
                CASE WHEN hs.id IS NOT NULL THEN 'submitted'
                     WHEN h.due_date < CURRENT_DATE THEN 'overdue'
                     ELSE 'pending' END as homework_status
         FROM homework h
         JOIN subjects sub ON h.subject_id = sub.id
         LEFT JOIN homework_submissions hs ON h.id = hs.homework_id AND hs.student_id = $1
         WHERE h.class_id = $2
         ORDER BY h.due_date DESC"
    )
    .bind(student_id)
    .bind(class_id)
    .fetch_all(&state.db)
    .await {
        Ok(rows) => rows.into_iter().map(|r| HomeworkItem {
            id: r.try_get("id").unwrap_or(Uuid::nil()),
            subject_name: r.try_get("subject_name").unwrap_or_default(),
            title: r.try_get("title").unwrap_or_default(),
            description: r.try_get("description").ok(),
            assigned_date: r.try_get("assigned_date").unwrap_or(NaiveDate::MIN),
            due_date: r.try_get("due_date").unwrap_or(NaiveDate::MIN),
            status: r.try_get("homework_status").unwrap_or_default(),
            submission_id: r.try_get("submission_id").ok(),
            grade: r.try_get("grade").ok(),
            feedback: r.try_get("feedback").ok(),
        }).collect(),
        Err(_) => vec![],
    };

    Ok(Json(homework))
}

/// Submit homework request
#[derive(Debug, Clone, Deserialize)]
pub struct SubmitHomeworkRequest {
    pub submission_text: Option<String>,
    pub attachments: Option<Vec<String>>,
}

/// Submit homework
pub async fn submit_homework(
    State(state): State<Arc<AppState>>,
    axum::Extension(auth_user): axum::Extension<AuthUser>,
    Path(homework_id): Path<Uuid>,
    Json(req): Json<SubmitHomeworkRequest>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let user_id = auth_user
        .user_id
        .parse::<Uuid>()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let student_row = sqlx::query("SELECT id FROM students WHERE user_id = $1 AND status = 'active'")
        .bind(user_id)
        .fetch_optional(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
        .ok_or(StatusCode::NOT_FOUND)?;
    let student_id: Uuid = student_row.try_get("id").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    // Check if already submitted
    let existing = sqlx::query("SELECT id FROM homework_submissions WHERE homework_id = $1 AND student_id = $2")
        .bind(homework_id)
        .bind(student_id)
        .fetch_optional(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    if existing.is_some() {
        // Update existing submission
        sqlx::query(
            "UPDATE homework_submissions
             SET submission_text = COALESCE($1, submission_text),
                 attachments = COALESCE($2, attachments),
                 submitted_at = NOW(),
                 status = 'submitted'
             WHERE homework_id = $3 AND student_id = $4"
        )
        .bind(&req.submission_text)
        .bind(req.attachments.as_ref().map(|a| serde_json::json!(a)))
        .bind(homework_id)
        .bind(student_id)
        .execute(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    } else {
        // Create new submission
        sqlx::query(
            "INSERT INTO homework_submissions (homework_id, student_id, submission_text, 
                attachments, submitted_at, status)
             VALUES ($1, $2, $3, $4, NOW(), 'submitted')"
        )
        .bind(homework_id)
        .bind(student_id)
        .bind(&req.submission_text)
        .bind(req.attachments.as_ref().map(|a| serde_json::json!(a)))
        .execute(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    }

    Ok(Json(serde_json::json!({"message": "Homework submitted successfully"})))
}

/// View submission history
pub async fn view_submission_history(
    State(state): State<Arc<AppState>>,
    axum::Extension(auth_user): axum::Extension<AuthUser>,
) -> Result<Json<Vec<HomeworkItem>>, StatusCode> {
    let user_id = auth_user
        .user_id
        .parse::<Uuid>()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let student_row = sqlx::query("SELECT id FROM students WHERE user_id = $1 AND status = 'active'")
        .bind(user_id)
        .fetch_optional(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
        .ok_or(StatusCode::NOT_FOUND)?;
    let student_id: Uuid = student_row.try_get("id").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    let submissions = match sqlx::query(
        "SELECT h.id, sub.name as subject_name, h.title, h.description, h.assigned_date, h.due_date,
                hs.id as submission_id, hs.grade, hs.feedback, COALESCE(hs.status, 'submitted') as status
         FROM homework_submissions hs
         JOIN homework h ON hs.homework_id = h.id
         JOIN subjects sub ON h.subject_id = sub.id
         WHERE hs.student_id = $1
         ORDER BY hs.submitted_at DESC"
    )
    .bind(student_id)
    .fetch_all(&state.db)
    .await {
        Ok(rows) => rows.into_iter().map(|r| HomeworkItem {
            id: r.try_get("id").unwrap_or(Uuid::nil()),
            subject_name: r.try_get("subject_name").unwrap_or_default(),
            title: r.try_get("title").unwrap_or_default(),
            description: r.try_get("description").ok(),
            assigned_date: r.try_get("assigned_date").unwrap_or(NaiveDate::MIN),
            due_date: r.try_get("due_date").unwrap_or(NaiveDate::MIN),
            status: r.try_get("status").unwrap_or_default(),
            submission_id: r.try_get("submission_id").ok(),
            grade: r.try_get("grade").ok(),
            feedback: r.try_get("feedback").ok(),
        }).collect(),
        Err(_) => vec![],
    };

    Ok(Json(submissions))
}

// ============================================================================
// 18.8 Study Materials
// ============================================================================

/// Study material
#[derive(Debug, Clone, Serialize)]
pub struct StudyMaterial {
    pub id: Uuid,
    pub subject_name: String,
    pub title: String,
    pub description: Option<String>,
    pub material_type: String,
    pub file_url: Option<String>,
    pub file_name: Option<String>,
    pub uploaded_at: String,
    pub uploaded_by: Option<String>,
}

/// View study materials
pub async fn view_study_materials(
    State(state): State<Arc<AppState>>,
    axum::Extension(auth_user): axum::Extension<AuthUser>,
) -> Result<Json<Vec<StudyMaterial>>, StatusCode> {
    let user_id = auth_user
        .user_id
        .parse::<Uuid>()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let student_row = sqlx::query("SELECT class_id FROM students WHERE user_id = $1 AND status = 'active'")
        .bind(user_id)
        .fetch_optional(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
        .ok_or(StatusCode::NOT_FOUND)?;
    let class_id: Uuid = student_row.try_get("class_id").map_err(|_| StatusCode::NOT_FOUND)?;

    let materials = match sqlx::query(
        "SELECT sm.id, sub.name as subject_name, sm.title, sm.description, sm.material_type,
                sm.file_url, sm.file_name, sm.created_at, st.full_name as uploaded_by
         FROM study_materials sm
         JOIN subjects sub ON sm.subject_id = sub.id
         LEFT JOIN staff st ON sm.uploaded_by = st.id
         WHERE sm.class_id = $1 AND sm.is_active = true
         ORDER BY sm.created_at DESC"
    )
    .bind(class_id)
    .fetch_all(&state.db)
    .await {
        Ok(rows) => rows.into_iter().map(|r| StudyMaterial {
            id: r.try_get("id").unwrap_or(Uuid::nil()),
            subject_name: r.try_get("subject_name").unwrap_or_default(),
            title: r.try_get("title").unwrap_or_default(),
            description: r.try_get("description").ok(),
            material_type: r.try_get("material_type").unwrap_or_default(),
            file_url: r.try_get("file_url").ok(),
            file_name: r.try_get("file_name").ok(),
            uploaded_at: r.try_get::<chrono::DateTime<Utc>, _>("created_at").unwrap_or(chrono::DateTime::UNIX_EPOCH).to_string(),
            uploaded_by: r.try_get("uploaded_by").ok(),
        }).collect(),
        Err(_) => vec![],
    };

    Ok(Json(materials))
}

/// Syllabus item
#[derive(Debug, Clone, Serialize)]
pub struct SyllabusItem {
    pub id: Uuid,
    pub subject_name: String,
    pub title: String,
    pub description: Option<String>,
    pub file_url: Option<String>,
    pub file_name: Option<String>,
    pub topics: Vec<SyllabusTopicItem>,
}

#[derive(Debug, Clone, Serialize)]
pub struct SyllabusTopicItem {
    pub id: Uuid,
    pub title: String,
    pub description: Option<String>,
    pub display_order: i32,
}

/// View syllabus
pub async fn view_syllabus(
    State(state): State<Arc<AppState>>,
    axum::Extension(auth_user): axum::Extension<AuthUser>,
) -> Result<Json<Vec<SyllabusItem>>, StatusCode> {
    let user_id = auth_user
        .user_id
        .parse::<Uuid>()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let student_row = sqlx::query("SELECT class_id FROM students WHERE user_id = $1 AND status = 'active'")
        .bind(user_id)
        .fetch_optional(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
        .ok_or(StatusCode::NOT_FOUND)?;
    let class_id: Uuid = student_row.try_get("class_id").map_err(|_| StatusCode::NOT_FOUND)?;

    let syllabi = match sqlx::query(
        "SELECT s.id, sub.name as subject_name, s.title, s.description, s.file_url, s.file_name
         FROM syllabus s
         JOIN subjects sub ON s.subject_id = sub.id
         WHERE s.class_id = $1 AND s.status = 'published'
         ORDER BY sub.name"
    )
    .bind(class_id)
    .fetch_all(&state.db)
    .await {
        Ok(rows) => rows,
        Err(_) => return Ok(Json(vec![])),
    };

    let mut result = Vec::new();

    for s in syllabi {
        let syllabus_id: Uuid = s.try_get("id").unwrap_or(Uuid::nil());
        
        let topics = match sqlx::query(
            "SELECT id, title, description, display_order
             FROM syllabus_topics
             WHERE syllabus_id = $1
             ORDER BY display_order"
        )
        .bind(syllabus_id)
        .fetch_all(&state.db)
        .await {
            Ok(rows) => rows.into_iter().map(|t| SyllabusTopicItem {
                id: t.try_get("id").unwrap_or(Uuid::nil()),
                title: t.try_get("title").unwrap_or_default(),
                description: t.try_get("description").ok(),
                display_order: t.try_get("display_order").unwrap_or(0),
            }).collect(),
            Err(_) => vec![],
        };

        result.push(SyllabusItem {
            id: syllabus_id,
            subject_name: s.try_get("subject_name").unwrap_or_default(),
            title: s.try_get("title").unwrap_or_default(),
            description: s.try_get("description").ok(),
            file_url: s.try_get("file_url").ok(),
            file_name: s.try_get("file_name").ok(),
            topics,
        });
    }

    Ok(Json(result))
}

/// Download content
pub async fn download_content(
    State(state): State<Arc<AppState>>,
    axum::Extension(auth_user): axum::Extension<AuthUser>,
    Path(content_id): Path<Uuid>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let user_id = auth_user
        .user_id
        .parse::<Uuid>()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let student_row = sqlx::query("SELECT id FROM students WHERE user_id = $1 AND status = 'active'")
        .bind(user_id)
        .fetch_optional(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
        .ok_or(StatusCode::NOT_FOUND)?;
    let student_id: Uuid = student_row.try_get("id").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    // Check access to content (could be study material or syllabus)
    let content = sqlx::query(
        "SELECT file_url, file_name FROM study_materials
         WHERE id = $1 AND is_active = true
         AND class_id IN (SELECT class_id FROM students WHERE id = $2)
         UNION
         SELECT file_url, file_name FROM syllabus
         WHERE id = $1 AND status = 'published'
         AND class_id IN (SELECT class_id FROM students WHERE id = $2)"
    )
    .bind(content_id)
    .bind(student_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    Ok(Json(serde_json::json!({
        "message": "Content download URL generated",
        "content_id": content_id,
        "file_name": content.try_get::<String, _>("file_name").ok(),
        "download_url": content.try_get::<String, _>("file_url").ok()
    })))
}

// ============================================================================
// 18.9 Library
// ============================================================================

/// Library book
#[derive(Debug, Clone, Serialize)]
pub struct LibraryBook {
    pub id: Uuid,
    pub isbn: Option<String>,
    pub title: String,
    pub author: String,
    pub publisher: Option<String>,
    pub publication_year: Option<i32>,
    pub category_name: String,
    pub available_quantity: i32,
    pub location: Option<String>,
    pub status: String,
}

#[derive(Debug, Clone, Deserialize)]
pub struct LibraryBookQuery {
    pub search: Option<String>,
    pub category_id: Option<Uuid>,
    pub page: Option<i32>,
    pub limit: Option<i32>,
}

/// View library books (browse catalog)
pub async fn view_library_books(
    State(state): State<Arc<AppState>>,
    Query(params): Query<LibraryBookQuery>,
) -> Result<Json<Vec<LibraryBook>>, StatusCode> {
    let limit = params.limit.unwrap_or(20) as i64;
    let offset = ((params.page.unwrap_or(1) - 1) as i64) * limit;

    let search_pattern = params.search.as_ref().map(|s| format!("%{}%", s));

    let books = match sqlx::query(
        "SELECT b.id, b.isbn, b.title, b.author, b.publisher, b.publication_year,
                bc.name as category_name, b.available_quantity, b.location, b.status::text as status
         FROM library_books b
         JOIN library_book_categories bc ON b.category_id = bc.id
         WHERE b.deleted_at IS NULL
         AND ($1::text IS NULL OR b.title ILIKE $1 OR b.author ILIKE $1 OR b.isbn ILIKE $1)
         AND ($2::uuid IS NULL OR b.category_id = $2)
         ORDER BY b.title
         LIMIT $3 OFFSET $4"
    )
    .bind(&search_pattern)
    .bind(params.category_id)
    .bind(limit)
    .bind(offset)
    .fetch_all(&state.db)
    .await {
        Ok(rows) => rows.into_iter().map(|r| LibraryBook {
            id: r.try_get("id").unwrap_or(Uuid::nil()),
            isbn: r.try_get("isbn").ok(),
            title: r.try_get("title").unwrap_or_default(),
            author: r.try_get("author").unwrap_or_default(),
            publisher: r.try_get("publisher").ok(),
            publication_year: r.try_get("publication_year").ok(),
            category_name: r.try_get("category_name").unwrap_or_default(),
            available_quantity: r.try_get("available_quantity").unwrap_or(0),
            location: r.try_get("location").ok(),
            status: r.try_get("status").unwrap_or_default(),
        }).collect(),
        Err(_) => vec![],
    };

    Ok(Json(books))
}

/// My issued book
#[derive(Debug, Clone, Serialize)]
pub struct MyIssuedBook {
    pub issuance_id: Uuid,
    pub book_id: Uuid,
    pub title: String,
    pub author: String,
    pub isbn: Option<String>,
    pub issue_date: NaiveDate,
    pub due_date: NaiveDate,
    pub return_date: Option<NaiveDate>,
    pub status: String,
    pub fine_amount: Option<Decimal>,
    pub renewal_count: i32,
}

/// Get my issued books
pub async fn get_my_issued_books(
    State(state): State<Arc<AppState>>,
    axum::Extension(auth_user): axum::Extension<AuthUser>,
) -> Result<Json<Vec<MyIssuedBook>>, StatusCode> {
    let user_id = auth_user
        .user_id
        .parse::<Uuid>()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let student_row = sqlx::query("SELECT id FROM students WHERE user_id = $1 AND status = 'active'")
        .bind(user_id)
        .fetch_optional(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
        .ok_or(StatusCode::NOT_FOUND)?;
    let student_id: Uuid = student_row.try_get("id").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    // Use books and book_issuances (correct table names from library.rs)
    let books = match sqlx::query(
        "SELECT bi.id as issuance_id, b.id as book_id, b.title, b.author, b.isbn,
                bi.issue_date, bi.due_date, bi.return_date, bi.status::text as status,
                bi.fine_amount, bi.renewal_count
         FROM book_issuances bi
         JOIN books b ON bi.book_id = b.id
         WHERE bi.student_id = $1
         ORDER BY bi.due_date"
    )
    .bind(student_id)
    .fetch_all(&state.db)
    .await {
        Ok(rows) => rows.into_iter().map(|r| MyIssuedBook {
            issuance_id: r.try_get("issuance_id").unwrap_or(Uuid::nil()),
            book_id: r.try_get("book_id").unwrap_or(Uuid::nil()),
            title: r.try_get("title").unwrap_or_default(),
            author: r.try_get("author").unwrap_or_default(),
            isbn: r.try_get("isbn").ok(),
            issue_date: r.try_get("issue_date").unwrap_or(NaiveDate::MIN),
            due_date: r.try_get("due_date").unwrap_or(NaiveDate::MIN),
            return_date: r.try_get("return_date").ok(),
            status: r.try_get("status").unwrap_or_default(),
            fine_amount: r.try_get("fine_amount").ok(),
            renewal_count: r.try_get("renewal_count").unwrap_or(0),
        }).collect(),
        Err(_) => vec![],
    };

    Ok(Json(books))
}

/// Due date alert
#[derive(Debug, Clone, Serialize)]
pub struct DueDateAlert {
    pub issuance_id: Uuid,
    pub book_title: String,
    pub due_date: NaiveDate,
    pub days_remaining: i64,
    pub alert_type: String,
}

/// Get due date alerts
pub async fn get_due_date_alerts(
    State(state): State<Arc<AppState>>,
    axum::Extension(auth_user): axum::Extension<AuthUser>,
) -> Result<Json<Vec<DueDateAlert>>, StatusCode> {
    let user_id = auth_user
        .user_id
        .parse::<Uuid>()
        .map_err(|_| StatusCode::BAD_REQUEST)?;
    let today = Utc::now().naive_utc().date();

    let student_row = sqlx::query("SELECT id FROM students WHERE user_id = $1 AND status = 'active'")
        .bind(user_id)
        .fetch_optional(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
        .ok_or(StatusCode::NOT_FOUND)?;
    let student_id: Uuid = student_row.try_get("id").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    let alerts = match sqlx::query(
        "SELECT bi.id as issuance_id, b.title as book_title, bi.due_date
         FROM library_issuances bi
         JOIN library_books b ON bi.book_id = b.id
         WHERE bi.student_id = $1 
         AND bi.status = 'active'
         AND bi.due_date <= CURRENT_DATE + INTERVAL '3 days'
         ORDER BY bi.due_date"
    )
    .bind(student_id)
    .fetch_all(&state.db)
    .await {
        Ok(rows) => rows.into_iter().map(|r| {
            let due_date: NaiveDate = r.try_get("due_date").unwrap_or(NaiveDate::MIN);
            let days_remaining = (due_date - today).num_days();
            let alert_type = if days_remaining < 0 {
                "overdue"
            } else if days_remaining <= 1 {
                "urgent"
            } else {
                "warning"
            }.to_string();

            DueDateAlert {
                issuance_id: r.try_get("issuance_id").unwrap_or(Uuid::nil()),
                book_title: r.try_get("book_title").unwrap_or_default(),
                due_date,
                days_remaining,
                alert_type,
            }
        }).collect(),
        Err(_) => vec![],
    };

    Ok(Json(alerts))
}

// ============================================================================
// 18.10 Noticeboard
// ============================================================================

/// Notice
#[derive(Debug, Clone, Serialize)]
pub struct NoticeItem {
    pub id: Uuid,
    pub title: String,
    pub content: String,
    pub category: Option<String>,
    pub priority: String,
    pub published_at: Option<String>,
    pub attachment_url: Option<String>,
    pub is_read: bool,
}

/// View notices
pub async fn view_notices(
    State(state): State<Arc<AppState>>,
    axum::Extension(auth_user): axum::Extension<AuthUser>,
) -> Result<Json<Vec<NoticeItem>>, StatusCode> {
    let user_id = auth_user
        .user_id
        .parse::<Uuid>()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let student_row = sqlx::query("SELECT id FROM students WHERE user_id = $1 AND status = 'active'")
        .bind(user_id)
        .fetch_optional(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
        .ok_or(StatusCode::NOT_FOUND)?;
    let student_id: Uuid = student_row.try_get("id").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    let notices = match sqlx::query(
        "SELECT n.id, n.title, n.content, n.category, n.priority, n.published_at, n.attachment_url,
                EXISTS(SELECT 1 FROM notice_reads nr WHERE nr.notice_id = n.id AND nr.student_id = $1) as is_read
         FROM notices n
         WHERE (n.target_audience = 'all' OR n.target_audience = 'students')
         AND n.published_at <= NOW()
         AND (n.expires_at IS NULL OR n.expires_at >= NOW())
         ORDER BY n.published_at DESC"
    )
    .bind(student_id)
    .fetch_all(&state.db)
    .await {
        Ok(rows) => rows.into_iter().map(|r| NoticeItem {
            id: r.try_get("id").unwrap_or(Uuid::nil()),
            title: r.try_get("title").unwrap_or_default(),
            content: r.try_get("content").unwrap_or_default(),
            category: r.try_get("category").ok(),
            priority: r.try_get("priority").unwrap_or_default(),
            published_at: r.try_get::<Option<chrono::DateTime<Utc>>, _>("published_at").map(|d| d.map(|dt| dt.to_string())).ok().flatten(),
            attachment_url: r.try_get("attachment_url").ok(),
            is_read: r.try_get("is_read").unwrap_or(false),
        }).collect(),
        Err(_) => vec![],
    };

    Ok(Json(notices))
}

/// Get notice detail
pub async fn get_notice_detail(
    State(state): State<Arc<AppState>>,
    axum::Extension(auth_user): axum::Extension<AuthUser>,
    Path(notice_id): Path<Uuid>,
) -> Result<Json<NoticeItem>, StatusCode> {
    let user_id = auth_user
        .user_id
        .parse::<Uuid>()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let student_row = sqlx::query("SELECT id FROM students WHERE user_id = $1 AND status = 'active'")
        .bind(user_id)
        .fetch_optional(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
        .ok_or(StatusCode::NOT_FOUND)?;
    let student_id: Uuid = student_row.try_get("id").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    let notice = match sqlx::query(
        "SELECT n.id, n.title, n.content, n.category, n.priority, n.published_at, n.attachment_url,
                EXISTS(SELECT 1 FROM notice_reads nr WHERE nr.notice_id = n.id AND nr.student_id = $2) as is_read
         FROM notices n
         WHERE n.id = $1
         AND (n.target_audience = 'all' OR n.target_audience = 'students')"
    )
    .bind(notice_id)
    .bind(student_id)
    .fetch_optional(&state.db)
    .await {
        Ok(Some(row)) => row,
        Ok(None) => return Err(StatusCode::NOT_FOUND),
        Err(_) => return Err(StatusCode::INTERNAL_SERVER_ERROR),
    };

    // Mark as read if not already
    sqlx::query(
        "INSERT INTO notice_reads (notice_id, student_id, read_at)
         VALUES ($1, $2, NOW())
         ON CONFLICT (notice_id, student_id) DO NOTHING"
    )
    .bind(notice_id)
    .bind(student_id)
    .execute(&state.db)
    .await
    .ok();

    Ok(Json(NoticeItem {
        id: notice.try_get("id").unwrap_or(Uuid::nil()),
        title: notice.try_get("title").unwrap_or_default(),
        content: notice.try_get("content").unwrap_or_default(),
        category: notice.try_get("category").ok(),
        priority: notice.try_get("priority").unwrap_or_default(),
        published_at: notice.try_get::<Option<DateTime<Utc>>, _>("published_at").map(|d| d.map(|dt| dt.to_string())).ok().flatten(),
        attachment_url: notice.try_get("attachment_url").ok(),
        is_read: true,
    }))
}

// ============================================================================
// 18.11 Events
// ============================================================================

/// Event item
#[derive(Debug, Clone, Serialize)]
pub struct EventItem {
    pub id: Uuid,
    pub title: String,
    pub description: Option<String>,
    pub event_type: String,
    pub start_date: NaiveDate,
    pub end_date: Option<NaiveDate>,
    pub start_time: Option<String>,
    pub end_time: Option<String>,
    pub location: Option<String>,
    pub is_all_day: bool,
}

/// View events
pub async fn view_events(
    State(state): State<Arc<AppState>>,
    axum::Extension(auth_user): axum::Extension<AuthUser>,
) -> Result<Json<Vec<EventItem>>, StatusCode> {
    let user_id = auth_user
        .user_id
        .parse::<Uuid>()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let student_row = sqlx::query("SELECT class_id FROM students WHERE user_id = $1 AND status = 'active'")
        .bind(user_id)
        .fetch_optional(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
        .ok_or(StatusCode::NOT_FOUND)?;
    let class_id: Option<Uuid> = student_row.try_get("class_id").ok();

    let events = match sqlx::query(
        "SELECT id, title, description, event_type::text as event_type, start_date, end_date,
                start_time::text as start_time, end_time::text as end_time, location, is_all_day
         FROM academic_calendar_events
         WHERE is_active = true
         AND (target_classes @> $1::jsonb OR target_classes = '[]'::jsonb)
         AND end_date >= CURRENT_DATE
         ORDER BY start_date
         LIMIT 20"
    )
    .bind(serde_json::json!(class_id))
    .fetch_all(&state.db)
    .await {
        Ok(rows) => rows.into_iter().map(|r| EventItem {
            id: r.try_get("id").unwrap_or(Uuid::nil()),
            title: r.try_get("title").unwrap_or_default(),
            description: r.try_get("description").ok(),
            event_type: r.try_get("event_type").unwrap_or_default(),
            start_date: r.try_get("start_date").unwrap_or(NaiveDate::MIN),
            end_date: r.try_get("end_date").ok(),
            start_time: r.try_get("start_time").ok(),
            end_time: r.try_get("end_time").ok(),
            location: r.try_get("location").ok(),
            is_all_day: r.try_get("is_all_day").unwrap_or(false),
        }).collect(),
        Err(_) => vec![],
    };

    Ok(Json(events))
}

/// Get event detail
pub async fn get_event_detail(
    State(state): State<Arc<AppState>>,
    Path(event_id): Path<Uuid>,
) -> Result<Json<EventItem>, StatusCode> {
    let event = match sqlx::query(
        "SELECT id, title, description, event_type::text as event_type, start_date, end_date,
                start_time::text as start_time, end_time::text as end_time, location, is_all_day
         FROM academic_calendar_events
         WHERE id = $1 AND is_active = true"
    )
    .bind(event_id)
    .fetch_optional(&state.db)
    .await {
        Ok(Some(row)) => row,
        Ok(None) => return Err(StatusCode::NOT_FOUND),
        Err(_) => return Err(StatusCode::INTERNAL_SERVER_ERROR),
    };

    Ok(Json(EventItem {
        id: event.try_get("id").unwrap_or(Uuid::nil()),
        title: event.try_get("title").unwrap_or_default(),
        description: event.try_get("description").ok(),
        event_type: event.try_get("event_type").unwrap_or_default(),
        start_date: event.try_get("start_date").unwrap_or(NaiveDate::MIN),
        end_date: event.try_get("end_date").ok(),
        start_time: event.try_get("start_time").ok(),
        end_time: event.try_get("end_time").ok(),
        location: event.try_get("location").ok(),
        is_all_day: event.try_get("is_all_day").unwrap_or(false),
    }))
}

// ============================================================================
// 18.12 Teachers
// ============================================================================

/// My teacher
#[derive(Debug, Clone, Serialize)]
pub struct MyTeacher {
    pub teacher_id: Uuid,
    pub full_name: String,
    pub email: Option<String>,
    pub phone: Option<String>,
    pub subject_name: String,
    pub is_class_teacher: bool,
}

/// Get my teachers
pub async fn get_my_teachers(
    State(state): State<Arc<AppState>>,
    axum::Extension(auth_user): axum::Extension<AuthUser>,
) -> Result<Json<Vec<MyTeacher>>, StatusCode> {
    let user_id = auth_user
        .user_id
        .parse::<Uuid>()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let student_row = sqlx::query("SELECT class_id, section_id FROM students WHERE user_id = $1 AND status = 'active'")
        .bind(user_id)
        .fetch_optional(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
        .ok_or(StatusCode::NOT_FOUND)?;
    let class_id: Uuid = student_row.try_get("class_id").map_err(|_| StatusCode::NOT_FOUND)?;
    let section_id: Option<Uuid> = student_row.try_get("section_id").ok();

    // Get subject teachers
    let teachers = match sqlx::query(
        "SELECT DISTINCT st.id as teacher_id, st.full_name, st.email, st.phone,
                sub.name as subject_name, false as is_class_teacher
         FROM teacher_subjects ts
         JOIN staff st ON ts.teacher_id = st.id
         JOIN subjects sub ON ts.subject_id = sub.id
         WHERE ts.class_id = $1
         AND ($2::uuid IS NULL OR ts.section_id = $2 OR ts.section_id IS NULL)
         AND ts.is_active = true
         UNION
         SELECT st.id as teacher_id, st.full_name, st.email, st.phone,
                'Class Teacher' as subject_name, true as is_class_teacher
         FROM class_teachers ct
         JOIN staff st ON ct.teacher_id = st.id
         WHERE ct.class_id = $1 AND ct.section_id = $2
         AND ct.is_active = true"
    )
    .bind(class_id)
    .bind(section_id)
    .fetch_all(&state.db)
    .await {
        Ok(rows) => rows.into_iter().map(|r| MyTeacher {
            teacher_id: r.try_get("teacher_id").unwrap_or(Uuid::nil()),
            full_name: r.try_get("full_name").unwrap_or_default(),
            email: r.try_get("email").ok(),
            phone: r.try_get("phone").ok(),
            subject_name: r.try_get("subject_name").unwrap_or_default(),
            is_class_teacher: r.try_get("is_class_teacher").unwrap_or(false),
        }).collect(),
        Err(_) => vec![],
    };

    Ok(Json(teachers))
}

// ============================================================================
// 18.13 Transport
// ============================================================================

/// Transport details
#[derive(Debug, Clone, Serialize)]
pub struct TransportDetails {
    pub route_id: Uuid,
    pub route_name: String,
    pub vehicle_number: Option<String>,
    pub driver_name: Option<String>,
    pub driver_phone: Option<String>,
    pub pickup_point: String,
    pub pickup_time: Option<String>,
    pub drop_point: String,
    pub drop_time: Option<String>,
    pub fees: Option<Decimal>,
}

/// Get my transport
pub async fn get_my_transport(
    State(state): State<Arc<AppState>>,
    axum::Extension(auth_user): axum::Extension<AuthUser>,
) -> Result<Json<TransportDetails>, StatusCode> {
    let user_id = auth_user
        .user_id
        .parse::<Uuid>()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let student_row = sqlx::query("SELECT id FROM students WHERE user_id = $1 AND status = 'active'")
        .bind(user_id)
        .fetch_optional(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
        .ok_or(StatusCode::NOT_FOUND)?;
    let student_id: Uuid = student_row.try_get("id").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    let transport = match sqlx::query(
        "SELECT tr.id as route_id, tr.route_name, tv.vehicle_number, st.full_name as driver_name,
                st.phone as driver_phone, ta.pickup_point, ta.pickup_time::text as pickup_time,
                ta.drop_point, ta.drop_time::text as drop_time, ta.fees
         FROM transport_assignments ta
         JOIN transport_routes tr ON ta.route_id = tr.id
         LEFT JOIN transport_vehicles tv ON tr.assigned_vehicle_id = tv.id
         LEFT JOIN staff st ON tv.driver_id = st.id
         WHERE ta.student_id = $1 AND ta.is_active = true"
    )
    .bind(student_id)
    .fetch_optional(&state.db)
    .await {
        Ok(Some(row)) => row,
        Ok(None) => return Err(StatusCode::NOT_FOUND),
        Err(_) => return Err(StatusCode::INTERNAL_SERVER_ERROR),
    };

    Ok(Json(TransportDetails {
        route_id: transport.try_get("route_id").unwrap_or(Uuid::nil()),
        route_name: transport.try_get("route_name").unwrap_or_default(),
        vehicle_number: transport.try_get("vehicle_number").ok(),
        driver_name: transport.try_get("driver_name").ok(),
        driver_phone: transport.try_get("driver_phone").ok(),
        pickup_point: transport.try_get("pickup_point").unwrap_or_default(),
        pickup_time: transport.try_get("pickup_time").ok(),
        drop_point: transport.try_get("drop_point").unwrap_or_default(),
        drop_time: transport.try_get("drop_time").ok(),
        fees: transport.try_get("fees").ok(),
    }))
}


// ============================================================================
// 18.14 Dormitory
// ============================================================================

/// Dormitory details
#[derive(Debug, Clone, Serialize)]
pub struct DormitoryDetails {
    pub allocation_id: Uuid,
    pub building_name: String,
    pub room_number: String,
    pub room_type: String,
    pub floor: Option<i32>,
    pub bed_number: Option<String>,
    pub allocation_date: NaiveDate,
    pub roommates: Vec<RoommateInfo>,
}

#[derive(Debug, Clone, Serialize)]
pub struct RoommateInfo {
    pub student_id: Uuid,
    pub full_name: String,
    pub admission_number: String,
    pub class_name: Option<String>,
}

/// Get my dormitory
pub async fn get_my_dormitory(
    State(state): State<Arc<AppState>>,
    axum::Extension(auth_user): axum::Extension<AuthUser>,
) -> Result<Json<DormitoryDetails>, StatusCode> {
    let user_id = auth_user
        .user_id
        .parse::<Uuid>()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let student_row = sqlx::query("SELECT id FROM students WHERE user_id = $1 AND status = 'active'")
        .bind(user_id)
        .fetch_optional(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
        .ok_or(StatusCode::NOT_FOUND)?;
    let student_id: Uuid = student_row.try_get("id").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    let allocation = match sqlx::query(
        "SELECT ha.id as allocation_id, hb.name as building_name, hr.room_number,
                hrt.type_name as room_type, hr.floor, ha.bed_number, ha.allocation_date
         FROM hostel_allocations ha
         JOIN hostel_rooms hr ON ha.room_id = hr.id
         JOIN hostel_buildings hb ON hr.building_id = hb.id
         JOIN hostel_room_types hrt ON hr.room_type_id = hrt.id
         WHERE ha.student_id = $1 AND ha.status = 'active'"
    )
    .bind(student_id)
    .fetch_optional(&state.db)
    .await {
        Ok(Some(row)) => row,
        Ok(None) => return Err(StatusCode::NOT_FOUND),
        Err(_) => return Err(StatusCode::INTERNAL_SERVER_ERROR),
    };

    let allocation_id: Uuid = allocation.try_get("allocation_id").unwrap_or(Uuid::nil());

    // Get roommates
    let roommates = match sqlx::query(
        "SELECT s.id as student_id, s.full_name, s.admission_number, c.name as class_name
         FROM hostel_allocations ha2
         JOIN hostel_allocations my_ha ON ha2.room_id = my_ha.room_id
         JOIN students s ON ha2.student_id = s.id
         LEFT JOIN classes c ON s.class_id = c.id
         WHERE my_ha.student_id = $1 AND ha2.student_id != $1
         AND ha2.status = 'active'"
    )
    .bind(student_id)
    .fetch_all(&state.db)
    .await {
        Ok(rows) => rows.into_iter().map(|r| RoommateInfo {
            student_id: r.try_get("student_id").unwrap_or(Uuid::nil()),
            full_name: r.try_get("full_name").unwrap_or_default(),
            admission_number: r.try_get("admission_number").unwrap_or_default(),
            class_name: r.try_get("class_name").ok(),
        }).collect(),
        Err(_) => vec![],
    };

    Ok(Json(DormitoryDetails {
        allocation_id,
        building_name: allocation.try_get("building_name").unwrap_or_default(),
        room_number: allocation.try_get("room_number").unwrap_or_default(),
        room_type: allocation.try_get("room_type").unwrap_or_default(),
        floor: allocation.try_get("floor").ok(),
        bed_number: allocation.try_get("bed_number").ok(),
        allocation_date: allocation.try_get("allocation_date").unwrap_or(NaiveDate::MIN),
        roommates,
    }))
}

// ============================================================================
// 18.15 Leave
// ============================================================================

/// Leave application
#[derive(Debug, Clone, Serialize)]
pub struct LeaveApplication {
    pub id: Uuid,
    pub leave_type: String,
    pub start_date: NaiveDate,
    pub end_date: NaiveDate,
    pub reason: String,
    pub document_url: Option<String>,
    pub status: String,
    pub applied_at: String,
    pub approved_by: Option<String>,
    pub approved_at: Option<String>,
    pub remarks: Option<String>,
}

/// Apply for leave request
#[derive(Debug, Clone, Deserialize)]
pub struct ApplyLeaveRequest {
    pub leave_type_id: Uuid,
    pub start_date: NaiveDate,
    pub end_date: NaiveDate,
    pub reason: String,
    pub document_url: Option<String>,
}

/// Apply for leave
pub async fn apply_for_leave(
    State(state): State<Arc<AppState>>,
    axum::Extension(auth_user): axum::Extension<AuthUser>,
    Json(req): Json<ApplyLeaveRequest>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let user_id = auth_user
        .user_id
        .parse::<Uuid>()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let student_row = sqlx::query("SELECT id FROM students WHERE user_id = $1 AND status = 'active'")
        .bind(user_id)
        .fetch_optional(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
        .ok_or(StatusCode::NOT_FOUND)?;
    let student_id: Uuid = student_row.try_get("id").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    let leave_id = Uuid::new_v4();
    sqlx::query(
        "INSERT INTO student_leaves (id, student_id, leave_type_id, start_date, end_date, 
            reason, document_url, status, applied_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, 'pending', NOW())"
    )
    .bind(leave_id)
    .bind(student_id)
    .bind(req.leave_type_id)
    .bind(req.start_date)
    .bind(req.end_date)
    .bind(&req.reason)
    .bind(&req.document_url)
    .execute(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(serde_json::json!({
        "message": "Leave application submitted",
        "leave_id": leave_id,
        "status": "pending"
    })))
}

/// Get my leave history
pub async fn get_my_leave_history(
    State(state): State<Arc<AppState>>,
    axum::Extension(auth_user): axum::Extension<AuthUser>,
) -> Result<Json<Vec<LeaveApplication>>, StatusCode> {
    let user_id = auth_user
        .user_id
        .parse::<Uuid>()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let student_row = sqlx::query("SELECT id FROM students WHERE user_id = $1 AND status = 'active'")
        .bind(user_id)
        .fetch_optional(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
        .ok_or(StatusCode::NOT_FOUND)?;
    let student_id: Uuid = student_row.try_get("id").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    let leaves = match sqlx::query(
        "SELECT sl.id, lt.name as leave_type, sl.start_date, sl.end_date, sl.reason,
                sl.document_url, sl.status, sl.applied_at, st.full_name as approved_by,
                sl.approved_at, sl.remarks
         FROM student_leaves sl
         JOIN leave_types lt ON sl.leave_type_id = lt.id
         LEFT JOIN staff st ON sl.approved_by = st.id
         WHERE sl.student_id = $1
         ORDER BY sl.applied_at DESC"
    )
    .bind(student_id)
    .fetch_all(&state.db)
    .await {
        Ok(rows) => rows.into_iter().map(|r| LeaveApplication {
            id: r.try_get("id").unwrap_or(Uuid::nil()),
            leave_type: r.try_get("leave_type").unwrap_or_default(),
            start_date: r.try_get("start_date").unwrap_or(NaiveDate::MIN),
            end_date: r.try_get("end_date").unwrap_or(NaiveDate::MIN),
            reason: r.try_get("reason").unwrap_or_default(),
            document_url: r.try_get("document_url").ok(),
            status: r.try_get("status").unwrap_or_default(),
            applied_at: r.try_get::<DateTime<Utc>, _>("applied_at").unwrap_or(DateTime::UNIX_EPOCH).to_string(),
            approved_by: r.try_get("approved_by").ok(),
            approved_at: r.try_get::<Option<DateTime<Utc>>, _>("approved_at").ok().flatten().map(|d| d.to_string()),
            remarks: r.try_get("remarks").ok(),
        }).collect(),
        Err(_) => vec![],
    };

    Ok(Json(leaves))
}

// ============================================================================
// 18.16 Online Meeting
// ============================================================================

/// Online meeting
#[derive(Debug, Clone, Serialize)]
pub struct OnlineMeeting {
    pub id: Uuid,
    pub session_title: String,
    pub subject_name: String,
    pub teacher_name: Option<String>,
    pub platform: String,
    pub meeting_url: Option<String>,
    pub meeting_id: Option<String>,
    pub access_code: Option<String>,
    pub scheduled_start: String,
    pub scheduled_end: String,
    pub status: String,
    pub can_join: bool,
}

/// Get online meetings
pub async fn get_online_meetings(
    State(state): State<Arc<AppState>>,
    axum::Extension(auth_user): axum::Extension<AuthUser>,
) -> Result<Json<Vec<OnlineMeeting>>, StatusCode> {
    let user_id = auth_user
        .user_id
        .parse::<Uuid>()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let student_row = sqlx::query("SELECT class_id, section_id FROM students WHERE user_id = $1 AND status = 'active'")
        .bind(user_id)
        .fetch_optional(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
        .ok_or(StatusCode::NOT_FOUND)?;
    let class_id: Option<Uuid> = student_row.try_get("class_id").ok();
    let section_id: Option<Uuid> = student_row.try_get("section_id").ok();

    let now = Utc::now();
    let soon = now + chrono::Duration::hours(2);

    let meetings = match sqlx::query(
        "SELECT lcs.id, lcs.session_title, sub.name as subject_name, st.full_name as teacher_name,
                lcs.platform, lcs.meeting_url, lcs.meeting_id, lcs.access_code,
                lcs.scheduled_start, lcs.scheduled_end, lcs.status
         FROM live_class_sessions lcs
         JOIN subjects sub ON lcs.subject_id = sub.id
         LEFT JOIN staff st ON lcs.teacher_id = st.id
         WHERE lcs.class_id = $1
         AND ($2::uuid IS NULL OR lcs.section_id = $2)
         AND lcs.scheduled_start <= $4
         AND lcs.scheduled_end >= $3
         AND lcs.status IN ('scheduled', 'live')
         ORDER BY lcs.scheduled_start"
    )
    .bind(class_id)
    .bind(section_id)
    .bind(now.naive_utc())
    .bind(soon.naive_utc())
    .fetch_all(&state.db)
    .await {
        Ok(rows) => rows.into_iter().map(|r| {
            let scheduled_start: Option<chrono::NaiveDateTime> = r.try_get("scheduled_start").ok();
            let can_join = scheduled_start.map(|st| st <= now.naive_utc() + chrono::Duration::minutes(15)).unwrap_or(false);
            OnlineMeeting {
                id: r.try_get("id").unwrap_or(Uuid::nil()),
                session_title: r.try_get("session_title").unwrap_or_default(),
                subject_name: r.try_get("subject_name").unwrap_or_default(),
                teacher_name: r.try_get("teacher_name").ok(),
                platform: r.try_get("platform").unwrap_or_default(),
                meeting_url: r.try_get("meeting_url").ok(),
                meeting_id: r.try_get("meeting_id").ok(),
                access_code: r.try_get("access_code").ok(),
                scheduled_start: scheduled_start.map(|d| d.to_string()).unwrap_or_default(),
                scheduled_end: r.try_get::<Option<chrono::NaiveDateTime>, _>("scheduled_end").map(|d| d.map(|dt| dt.to_string())).ok().flatten().unwrap_or_default(),
                status: r.try_get("status").unwrap_or_default(),
                can_join,
            }
        }).collect(),
        Err(_) => vec![],
    };

    Ok(Json(meetings))
}

/// Join meeting
pub async fn join_meeting(
    State(state): State<Arc<AppState>>,
    axum::Extension(auth_user): axum::Extension<AuthUser>,
    Path(meeting_id): Path<Uuid>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let user_id = auth_user
        .user_id
        .parse::<Uuid>()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let student_row = sqlx::query("SELECT id, full_name FROM students WHERE user_id = $1 AND status = 'active'")
        .bind(user_id)
        .fetch_optional(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
        .ok_or(StatusCode::NOT_FOUND)?;
    let student_id: Uuid = student_row.try_get("id").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    let student_name: String = student_row.try_get("full_name").unwrap_or_default();

    let meeting = sqlx::query(
        "SELECT meeting_url, access_code, status, platform
         FROM live_class_sessions
         WHERE id = $1
         AND scheduled_start <= NOW() + INTERVAL '15 minutes'
         AND scheduled_end >= NOW()"
    )
    .bind(meeting_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    let status: String = meeting.try_get("status").unwrap_or_default();
    if status != "live" && status != "scheduled" {
        return Err(StatusCode::FORBIDDEN);
    }

    // Record participant
    sqlx::query(
        "INSERT INTO live_class_participants (session_id, user_id, user_type, 
            display_name, joined_at, join_method)
         VALUES ($1, $2, 'student', $3, NOW(), 'portal')
         ON CONFLICT (session_id, user_id) DO NOTHING"
    )
    .bind(meeting_id)
    .bind(user_id)
    .bind(&student_name)
    .execute(&state.db)
    .await
    .ok();

    Ok(Json(serde_json::json!({
        "message": "Meeting join details",
        "meeting_id": meeting_id,
        "platform": meeting.try_get::<String, _>("platform").unwrap_or_default(),
        "join_url": meeting.try_get::<String, _>("meeting_url").ok(),
        "access_code": meeting.try_get::<String, _>("access_code").ok(),
        "display_name": student_name
    })))
}

// ============================================================================
// Enhanced Assignment & Notification Features
// ============================================================================

#[derive(Debug, Serialize)]
pub struct AssignmentDetail {
    pub id: Uuid,
    pub assignment_type: String,
    pub title: String,
    pub subject_name: String,
    pub teacher_name: String,
    pub description: Option<String>,
    pub due_date: NaiveDate,
    pub weight_percentage: Option<f64>,
    pub submission_status: String,
    pub marks_obtained: Option<f64>,
    pub max_marks: Option<f64>,
    pub feedback: Option<String>,
    pub submission_date: Option<DateTime<Utc>>,
    pub is_late: bool,
}

/// Get all assignments with details for the student
pub async fn get_my_assignments(
    State(state): State<Arc<AppState>>,
    axum::Extension(auth_user): axum::Extension<AuthUser>,
    Query(params): Query<std::collections::HashMap<String, String>>,
) -> Result<Json<Vec<AssignmentDetail>>, StatusCode> {
    let user_id = auth_user.user_id.parse::<Uuid>().map_err(|_| StatusCode::BAD_REQUEST)?;

    let student_row = sqlx::query("SELECT id FROM students WHERE user_id = $1 AND status = 'active'")
        .bind(user_id)
        .fetch_optional(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
        .ok_or(StatusCode::NOT_FOUND)?;
    let student_id: Uuid = student_row.try_get("id").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    let assignments = match sqlx::query(
        "SELECT h.id, h.title, s.name as subject_name, st.full_name as teacher_name,
                h.description, h.due_date, h.weight_percentage, h.max_marks,
                COALESCE(hs.status::text, CASE WHEN h.due_date < CURRENT_DATE THEN 'overdue' ELSE 'pending' END) as submission_status,
                hs.marks_obtained, hs.feedback, hs.submitted_at,
                CASE WHEN hs.submitted_at > h.due_date THEN true ELSE false END as is_late
         FROM homework h
         JOIN subjects s ON h.subject_id = s.id
         JOIN staff st ON h.teacher_id = st.id
         JOIN students stud ON h.class_id = stud.class_id AND (h.section_id IS NULL OR h.section_id = stud.section_id)
         LEFT JOIN homework_submissions hs ON h.id = hs.homework_id AND hs.student_id = stud.id
         WHERE stud.id = $1
         AND h.created_at >= CURRENT_DATE - INTERVAL '90 days'
         ORDER BY h.due_date DESC"
    )
    .bind(student_id)
    .fetch_all(&state.db)
    .await {
        Ok(rows) => rows.into_iter().map(|r| AssignmentDetail {
            id: r.try_get("id").unwrap_or(Uuid::nil()),
            assignment_type: "homework".to_string(),
            title: r.try_get("title").unwrap_or_default(),
            subject_name: r.try_get("subject_name").unwrap_or_default(),
            teacher_name: r.try_get("teacher_name").unwrap_or_default(),
            description: r.try_get("description").ok(),
            due_date: r.try_get("due_date").unwrap_or(NaiveDate::MIN),
            weight_percentage: r.try_get("weight_percentage").ok(),
            submission_status: r.try_get("submission_status").unwrap_or_default(),
            marks_obtained: r.try_get("marks_obtained").ok(),
            max_marks: r.try_get("max_marks").ok(),
            feedback: r.try_get("feedback").ok(),
            submission_date: r.try_get("submitted_at").ok(),
            is_late: r.try_get("is_late").unwrap_or(false),
        }).collect(),
        Err(_) => vec![],
    };

    Ok(Json(assignments))
}

#[derive(Debug, Serialize)]
pub struct UpcomingTest {
    pub test_id: Uuid,
    pub test_name: String,
    pub subject_name: String,
    pub test_date: NaiveDate,
    pub start_time: String,
    pub end_time: String,
    pub max_marks: f64,
    pub syllabus: Option<String>,
}

/// Get upcoming class tests for the student
pub async fn get_my_upcoming_tests(
    State(state): State<Arc<AppState>>,
    axum::Extension(auth_user): axum::Extension<AuthUser>,
) -> Result<Json<Vec<UpcomingTest>>, StatusCode> {
    let user_id = auth_user.user_id.parse::<Uuid>().map_err(|_| StatusCode::BAD_REQUEST)?;

    let student_row = sqlx::query("SELECT id FROM students WHERE user_id = $1 AND status = 'active'")
        .bind(user_id)
        .fetch_optional(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
        .ok_or(StatusCode::NOT_FOUND)?;
    let student_id: Uuid = student_row.try_get("id").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    let tests = match sqlx::query(
        "SELECT e.id as test_id, e.name as test_name, s.name as subject_name,
                es.exam_date as test_date, es.start_time::text as start_time,
                es.end_time::text as end_time, es.total_marks as max_marks, es.syllabus
         FROM exam_schedules es
         JOIN exams e ON es.exam_id = e.id
         JOIN subjects s ON es.subject_id = s.id
         JOIN students stud ON es.class_id = stud.class_id AND (es.section_id IS NULL OR es.section_id = stud.section_id)
         WHERE stud.id = $1
         AND es.exam_date BETWEEN CURRENT_DATE AND CURRENT_DATE + INTERVAL '30 days'
         ORDER BY es.exam_date, es.start_time"
    )
    .bind(student_id)
    .fetch_all(&state.db)
    .await {
        Ok(rows) => rows.into_iter().map(|r| UpcomingTest {
            test_id: r.try_get("test_id").unwrap_or(Uuid::nil()),
            test_name: r.try_get("test_name").unwrap_or_default(),
            subject_name: r.try_get("subject_name").unwrap_or_default(),
            test_date: r.try_get("test_date").unwrap_or(NaiveDate::MIN),
            start_time: r.try_get("start_time").unwrap_or_default(),
            end_time: r.try_get("end_time").unwrap_or_default(),
            max_marks: r.try_get("max_marks").unwrap_or(0.0),
            syllabus: r.try_get("syllabus").ok(),
        }).collect(),
        Err(_) => vec![],
    };

    Ok(Json(tests))
}

#[derive(Debug, Serialize)]
pub struct NotificationItem {
    pub id: Uuid,
    pub title: String,
    pub message: String,
    pub notification_type: String,
    pub is_read: bool,
    pub created_at: DateTime<Utc>,
    pub related_id: Option<Uuid>,
}

/// Get all notifications for the student
pub async fn get_my_notifications(
    State(state): State<Arc<AppState>>,
    axum::Extension(auth_user): axum::Extension<AuthUser>,
    Query(params): Query<std::collections::HashMap<String, String>>,
) -> Result<Json<Vec<NotificationItem>>, StatusCode> {
    let user_id = auth_user.user_id.parse::<Uuid>().map_err(|_| StatusCode::BAD_REQUEST)?;

    let limit = params.get("limit").and_then(|l| l.parse::<i64>().ok()).unwrap_or(20);
    let unread_only = params.get("unread_only").map(|v| v == "true").unwrap_or(false);

    let notifications = if unread_only {
        sqlx::query(
            "SELECT n.id, n.title, n.message, n.notification_type::text as notification_type,
                    un.is_read, n.created_at, n.target_class_id as related_id
             FROM notifications n
             JOIN user_notifications un ON n.id = un.notification_id
             WHERE un.user_id = $1 AND un.is_read = false
             ORDER BY n.created_at DESC
             LIMIT $2"
        )
        .bind(user_id)
        .bind(limit)
        .fetch_all(&state.db)
        .await
    } else {
        sqlx::query(
            "SELECT n.id, n.title, n.message, n.notification_type::text as notification_type,
                    un.is_read, n.created_at, n.target_class_id as related_id
             FROM notifications n
             JOIN user_notifications un ON n.id = un.notification_id
             WHERE un.user_id = $1
             ORDER BY n.created_at DESC
             LIMIT $2"
        )
        .bind(user_id)
        .bind(limit)
        .fetch_all(&state.db)
        .await
    }
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    let items: Vec<NotificationItem> = notifications.into_iter().map(|r| NotificationItem {
        id: r.try_get("id").unwrap_or(Uuid::nil()),
        title: r.try_get("title").unwrap_or_default(),
        message: r.try_get("message").unwrap_or_default(),
        notification_type: r.try_get("notification_type").unwrap_or_default(),
        is_read: r.try_get("is_read").unwrap_or(false),
        created_at: r.try_get("created_at").unwrap_or(DateTime::UNIX_EPOCH),
        related_id: r.try_get("related_id").ok(),
    }).collect();

    Ok(Json(items))
}

/// Mark notification as read
pub async fn mark_notification_read(
    State(state): State<Arc<AppState>>,
    axum::Extension(auth_user): axum::Extension<AuthUser>,
    Path(notification_id): Path<Uuid>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let user_id = auth_user.user_id.parse::<Uuid>().map_err(|_| StatusCode::BAD_REQUEST)?;

    sqlx::query(
        "UPDATE user_notifications SET is_read = true WHERE user_id = $1 AND notification_id = $2"
    )
    .bind(user_id)
    .bind(notification_id)
    .execute(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(serde_json::json!({
        "message": "Notification marked as read",
        "notification_id": notification_id
    })))
}

#[derive(Debug, Serialize)]
pub struct AssignmentGradeDetail {
    pub assignment_title: String,
    pub subject_name: String,
    pub marks_obtained: f64,
    pub max_marks: f64,
    pub weight_percentage: f64,
    pub weighted_marks: f64,
    pub submission_status: String,
    pub feedback: Option<String>,
}

/// Get detailed grade breakdown from assignments
pub async fn get_my_assignment_grades(
    State(state): State<Arc<AppState>>,
    axum::Extension(auth_user): axum::Extension<AuthUser>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let user_id = auth_user.user_id.parse::<Uuid>().map_err(|_| StatusCode::BAD_REQUEST)?;

    let student_row = sqlx::query("SELECT id FROM students WHERE user_id = $1 AND status = 'active'")
        .bind(user_id)
        .fetch_optional(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
        .ok_or(StatusCode::NOT_FOUND)?;
    let student_id: Uuid = student_row.try_get("id").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    let grades = match sqlx::query(
        "SELECT h.title as assignment_title, s.name as subject_name,
                COALESCE(hs.marks_obtained, 0) as marks_obtained,
                COALESCE(h.max_marks, 100) as max_marks,
                COALESCE(h.weight_percentage, 0) as weight_percentage,
                COALESCE((hs.marks_obtained * h.weight_percentage) / NULLIF(h.max_marks, 0), 0) as weighted_marks,
                COALESCE(hs.status::text, 'not_done') as submission_status,
                hs.feedback
         FROM homework h
         JOIN subjects s ON h.subject_id = s.id
         JOIN students stud ON h.class_id = stud.class_id AND (h.section_id IS NULL OR h.section_id = stud.section_id)
         LEFT JOIN homework_submissions hs ON h.id = hs.homework_id AND hs.student_id = stud.id
         WHERE stud.id = $1
         AND h.weight_percentage IS NOT NULL
         ORDER BY h.due_date DESC"
    )
    .bind(student_id)
    .fetch_all(&state.db)
    .await {
        Ok(rows) => rows.into_iter().map(|r| AssignmentGradeDetail {
            assignment_title: r.try_get("assignment_title").unwrap_or_default(),
            subject_name: r.try_get("subject_name").unwrap_or_default(),
            marks_obtained: r.try_get("marks_obtained").unwrap_or(0.0),
            max_marks: r.try_get("max_marks").unwrap_or(0.0),
            weight_percentage: r.try_get("weight_percentage").unwrap_or(0.0),
            weighted_marks: r.try_get("weighted_marks").unwrap_or(0.0),
            submission_status: r.try_get("submission_status").unwrap_or_default(),
            feedback: r.try_get("feedback").ok(),
        }).collect::<Vec<_>>(),
        Err(_) => vec![],
    };

    // Calculate overall grade
    let total_weighted: f64 = grades.iter().map(|g| g.weighted_marks).sum();
    let total_weight: f64 = grades.iter().map(|g| g.weight_percentage).sum();
    let overall_percentage = if total_weight > 0.0 {
        (total_weighted / total_weight) * 100.0
    } else {
        0.0
    };

    Ok(Json(serde_json::json!({
        "grades": grades,
        "total_assignments": grades.len(),
        "total_weighted_marks": total_weighted,
        "total_weight": total_weight,
        "overall_percentage": overall_percentage,
        "overall_grade": calculate_letter_grade(overall_percentage)
    })))
}

fn calculate_letter_grade(percentage: f64) -> String {
    match percentage {
        p if p >= 90.0 => "A+".to_string(),
        p if p >= 80.0 => "A".to_string(),
        p if p >= 70.0 => "B".to_string(),
        p if p >= 60.0 => "C".to_string(),
        p if p >= 50.0 => "D".to_string(),
        _ => "F".to_string(),
    }
}

// ============================================================================
// 18.17 Student Digital ID Card
// ============================================================================

/// Digital ID Card response
#[derive(Debug, Clone, Serialize)]
pub struct DigitalIdCard {
    pub student_id: String,
    pub full_name: String,
    pub class: String,
    pub section: String,
    pub roll_number: String,
    pub photo_url: Option<String>,
    pub school_name: String,
    pub school_logo_url: Option<String>,
    pub valid_until: DateTime<Utc>,
    pub qr_code_data: String,
}

/// Get digital ID card
pub async fn get_digital_id_card(
    State(state): State<Arc<AppState>>,
    axum::Extension(auth_user): axum::Extension<AuthUser>,
) -> Result<Json<DigitalIdCard>, StatusCode> {
    let user_id = auth_user
        .user_id
        .parse::<Uuid>()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let student_row = sqlx::query(
        "SELECT s.id, s.admission_number, s.roll_number, s.full_name, s.photo_url,
                c.name as class_name, sec.name as section_name,
                sch.name as school_name, sch.logo_url as school_logo_url,
                s.school_id, ay.end_date as academic_year_end
         FROM students s
         LEFT JOIN classes c ON s.class_id = c.id
         LEFT JOIN sections sec ON s.section_id = sec.id
         LEFT JOIN saas_schools sch ON s.school_id = sch.id
         LEFT JOIN academic_years ay ON s.academic_year_id = ay.id
         WHERE s.user_id = $1 AND s.status = 'active'"
    )
    .bind(user_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    let student_uuid: Uuid = student_row.try_get("id").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    let admission_number: String = student_row.try_get("admission_number").unwrap_or_default();
    let school_id: Uuid = student_row.try_get("school_id").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    
    // Calculate valid until (end of academic year or 1 year from now)
    let valid_until: DateTime<Utc> = student_row.try_get::<Option<NaiveDate>, _>("academic_year_end")
        .ok()
        .flatten()
        .map(|d| DateTime::from_naive_utc_and_offset(d.and_hms_opt(23, 59, 59).unwrap_or_default(), Utc))
        .unwrap_or_else(|| Utc::now() + chrono::Duration::days(365));

    // Generate QR code data (signed JWT-like format for verification)
    // Format: BASE64(student_id:school_id:timestamp:signature_hash)
    let timestamp = Utc::now().timestamp();
    let qr_payload = format!("{}:{}:{}", student_uuid, school_id, timestamp);
    let qr_signature = format!("{:x}", md5::compute(format!("{}:{}", qr_payload, "SIS_SECRET_KEY")));
    let qr_code_data = format!("SIS:{}:{}", qr_payload, qr_signature);

    Ok(Json(DigitalIdCard {
        student_id: admission_number,
        full_name: student_row.try_get("full_name").unwrap_or_default(),
        class: student_row.try_get("class_name").unwrap_or_default(),
        section: student_row.try_get("section_name").unwrap_or_default(),
        roll_number: student_row.try_get("roll_number").unwrap_or_default(),
        photo_url: student_row.try_get("photo_url").ok(),
        school_name: student_row.try_get("school_name").unwrap_or_default(),
        school_logo_url: student_row.try_get("school_logo_url").ok(),
        valid_until,
        qr_code_data,
    }))
}

// ============================================================================
// 18.18 Enhanced Attendance View
// ============================================================================

/// Subject-wise attendance summary
#[derive(Debug, Clone, Serialize)]
pub struct SubjectAttendanceSummary {
    pub subject_id: Uuid,
    pub subject_name: String,
    pub total_classes: i64,
    pub present_count: i64,
    pub absent_count: i64,
    pub late_count: i64,
    pub percentage: f64,
}

/// Attendance filter query
#[derive(Debug, Clone, Deserialize)]
pub struct AttendanceFilterQuery {
    pub start_date: Option<NaiveDate>,
    pub end_date: Option<NaiveDate>,
    pub subject_id: Option<Uuid>,
}

/// Detailed attendance record
#[derive(Debug, Clone, Serialize)]
pub struct AttendanceRecordDetail {
    pub date: NaiveDate,
    pub subject_id: Option<Uuid>,
    pub subject_name: Option<String>,
    pub status: String,
    pub marked_by: Option<String>,
    pub note: Option<String>,
    pub period_name: Option<String>,
}

/// Student attendance summary response
#[derive(Debug, Clone, Serialize)]
pub struct StudentAttendanceSummary {
    pub student_id: Uuid,
    pub student_name: String,
    pub roll_number: Option<String>,
    pub month: i32,
    pub year: i32,
    pub overall_percentage: f64,
    pub total_days: i64,
    pub present_days: i64,
    pub absent_days: i64,
    pub late_days: i64,
    pub half_day_days: i64,
    pub leave_days: i64,
    pub subject_wise: Vec<SubjectAttendanceSummary>,
    pub records: Vec<AttendanceRecordDetail>,
}

/// Get detailed attendance with subject-wise breakdown
pub async fn get_detailed_attendance(
    State(state): State<Arc<AppState>>,
    axum::Extension(auth_user): axum::Extension<AuthUser>,
    Query(params): Query<AttendanceFilterQuery>,
) -> Result<Json<StudentAttendanceSummary>, StatusCode> {
    let user_id = auth_user
        .user_id
        .parse::<Uuid>()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let student_row = sqlx::query(
        "SELECT s.id, s.full_name, s.roll_number, s.class_id, s.section_id
         FROM students s
         WHERE s.user_id = $1 AND s.status = 'active'"
    )
    .bind(user_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    let student_id: Uuid = student_row.try_get("id").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    let class_id: Option<Uuid> = student_row.try_get("class_id").ok();
    let section_id: Option<Uuid> = student_row.try_get("section_id").ok();

    let today = Utc::now().naive_utc().date();
    let start_date = params.start_date.unwrap_or_else(|| {
        NaiveDate::from_ymd_opt(today.year(), today.month(), 1).unwrap_or(today)
    });
    let end_date = params.end_date.unwrap_or(today);

    // Get overall attendance summary
    let summary_row = sqlx::query(
        "SELECT COUNT(*) as total_days,
                COUNT(*) FILTER (WHERE status = 'present') as present_days,
                COUNT(*) FILTER (WHERE status = 'absent') as absent_days,
                COUNT(*) FILTER (WHERE status = 'late') as late_days,
                COUNT(*) FILTER (WHERE status = 'half_day') as half_day_days,
                COUNT(*) FILTER (WHERE status = 'on_leave') as leave_days
         FROM attendance
         WHERE student_id = $1 
         AND attendance_date >= $2 
         AND attendance_date <= $3"
    )
    .bind(student_id)
    .bind(start_date)
    .bind(end_date)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    let total_days: i64 = summary_row.try_get("total_days").unwrap_or(0);
    let present_days: i64 = summary_row.try_get("present_days").unwrap_or(0);
    let absent_days: i64 = summary_row.try_get("absent_days").unwrap_or(0);
    let late_days: i64 = summary_row.try_get("late_days").unwrap_or(0);
    let half_day_days: i64 = summary_row.try_get("half_day_days").unwrap_or(0);

    // Calculate percentage (present + 0.5 * half_day) / total * 100
    let overall_percentage = if total_days > 0 {
        ((present_days as f64) + (half_day_days as f64 * 0.5)) / (total_days as f64) * 100.0
    } else {
        0.0
    };

    // Get subject-wise attendance if subject_attendance table exists
    let subject_wise: Vec<SubjectAttendanceSummary> = if let (Some(cid), Some(sid)) = (class_id, section_id) {
        match sqlx::query(
            "SELECT sub.id as subject_id, sub.name as subject_name,
                    COUNT(*) as total_classes,
                    COUNT(*) FILTER (WHERE sa.status = 'present') as present_count,
                    COUNT(*) FILTER (WHERE sa.status = 'absent') as absent_count,
                    COUNT(*) FILTER (WHERE sa.status = 'late') as late_count
             FROM subject_attendance sa
             JOIN subjects sub ON sa.subject_id = sub.id
             WHERE sa.student_id = $1 
             AND sa.date >= $2 
             AND sa.date <= $3
             GROUP BY sub.id, sub.name"
        )
        .bind(student_id)
        .bind(start_date)
        .bind(end_date)
        .fetch_all(&state.db)
        .await {
            Ok(rows) => rows.into_iter().map(|r| {
                let total: i64 = r.try_get("total_classes").unwrap_or(0);
                let present: i64 = r.try_get("present_count").unwrap_or(0);
                let half: i64 = r.try_get::<Option<i64>, _>("half_day_count").unwrap_or(Some(0)).unwrap_or(0);
                let percentage = if total > 0 {
                    ((present as f64) + (half as f64 * 0.5)) / (total as f64) * 100.0
                } else {
                    0.0
                };
                SubjectAttendanceSummary {
                    subject_id: r.try_get("subject_id").unwrap_or(Uuid::nil()),
                    subject_name: r.try_get("subject_name").unwrap_or_default(),
                    total_classes: total,
                    present_count: present,
                    absent_count: r.try_get("absent_count").unwrap_or(0),
                    late_count: r.try_get("late_count").unwrap_or(0),
                    percentage,
                }
            }).collect(),
            Err(_) => vec![],
        }
    } else {
        vec![]
    };

    // Get detailed attendance records
    let records = match sqlx::query(
        "SELECT a.attendance_date as date, a.status::text as status, a.note,
                st.full_name as marked_by
         FROM attendance a
         LEFT JOIN staff st ON a.marked_by = st.id
         WHERE a.student_id = $1 
         AND a.attendance_date >= $2 
         AND a.attendance_date <= $3
         ORDER BY a.attendance_date DESC"
    )
    .bind(student_id)
    .bind(start_date)
    .bind(end_date)
    .fetch_all(&state.db)
    .await {
        Ok(rows) => rows.into_iter().map(|r| AttendanceRecordDetail {
            date: r.try_get("date").unwrap_or(NaiveDate::MIN),
            subject_id: None,
            subject_name: None,
            status: r.try_get("status").unwrap_or_default(),
            marked_by: r.try_get("marked_by").ok(),
            note: r.try_get("note").ok(),
            period_name: None,
        }).collect(),
        Err(_) => vec![],
    };

    Ok(Json(StudentAttendanceSummary {
        student_id,
        student_name: student_row.try_get("full_name").unwrap_or_default(),
        roll_number: student_row.try_get("roll_number").ok(),
        month: start_date.month() as i32,
        year: start_date.year(),
        overall_percentage,
        total_days,
        present_days,
        absent_days,
        late_days,
        half_day_days,
        leave_days: summary_row.try_get("leave_days").unwrap_or(0),
        subject_wise,
        records,
    }))
}

// ============================================================================
// 18.19 Enhanced Exam Schedule View
// ============================================================================

/// Exam schedule filter
#[derive(Debug, Clone, Deserialize)]
pub struct ExamScheduleFilter {
    pub upcoming_only: Option<bool>,
    pub exam_type: Option<String>,
}

/// Detailed exam schedule item
#[derive(Debug, Clone, Serialize)]
pub struct ExamScheduleItem {
    pub exam_id: Uuid,
    pub exam_name: String,
    pub exam_type: String,
    pub subject_id: Uuid,
    pub subject: String,
    pub subject_code: Option<String>,
    pub date: NaiveDate,
    pub start_time: String,
    pub end_time: String,
    pub venue: String,
    pub max_marks: f64,
    pub passing_marks: f64,
    pub syllabus: Option<String>,
    pub instructions: Option<String>,
}

/// Grouped exam schedule
#[derive(Debug, Clone, Serialize)]
pub struct GroupedExamSchedule {
    pub exam_id: Uuid,
    pub exam_name: String,
    pub exam_type: String,
    pub start_date: NaiveDate,
    pub end_date: NaiveDate,
    pub status: String,
    pub subjects: Vec<ExamScheduleItem>,
}

/// Get student's exam schedule with filtering
pub async fn get_student_exam_schedule(
    State(state): State<Arc<AppState>>,
    axum::Extension(auth_user): axum::Extension<AuthUser>,
    Query(params): Query<ExamScheduleFilter>,
) -> Result<Json<Vec<GroupedExamSchedule>>, StatusCode> {
    let user_id = auth_user
        .user_id
        .parse::<Uuid>()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let student_row = sqlx::query(
        "SELECT s.id, s.class_id, s.section_id
         FROM students s
         WHERE s.user_id = $1 AND s.status = 'active'"
    )
    .bind(user_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    let class_id: Uuid = student_row.try_get("class_id").map_err(|_| StatusCode::NOT_FOUND)?;
    let section_id: Option<Uuid> = student_row.try_get("section_id").ok();

    let upcoming_only = params.upcoming_only.unwrap_or(false);

    // Build query based on filters
    let exams_query = format!(
        "SELECT DISTINCT e.id as exam_id, e.name as exam_name, et.name as exam_type,
                e.start_date, e.end_date, e.status::text as status
         FROM exams e
         JOIN exam_types et ON e.exam_type_id = et.id
         JOIN exam_schedules es ON es.exam_id = e.id
         WHERE es.class_id = $1 
         AND ($2::uuid IS NULL OR es.section_id = $2 OR es.section_id IS NULL)
         AND e.status IN ('published', 'ongoing', 'completed')
         {}
         ORDER BY e.start_date",
        if upcoming_only { "AND e.end_date >= CURRENT_DATE" } else { "" }
    );

    let exams = match sqlx::query(&exams_query)
        .bind(class_id)
        .bind(section_id)
        .fetch_all(&state.db)
        .await {
        Ok(rows) => rows,
        Err(_) => return Ok(Json(vec![])),
    };

    let mut result = Vec::new();

    for exam in exams {
        let exam_id: Uuid = exam.try_get("exam_id").unwrap_or(Uuid::nil());
        let exam_name: String = exam.try_get("exam_name").unwrap_or_default();
        let exam_type: String = exam.try_get("exam_type").unwrap_or_default();
        let start_date: NaiveDate = exam.try_get("start_date").unwrap_or(NaiveDate::MIN);
        let end_date: NaiveDate = exam.try_get("end_date").unwrap_or(NaiveDate::MIN);
        let status: String = exam.try_get("status").unwrap_or_default();

        let subjects = match sqlx::query(
            "SELECT es.id as schedule_id, sub.id as subject_id, sub.name as subject_name,
                    sub.code as subject_code, es.exam_date, es.start_time::text as start_time,
                    es.end_time::text as end_time, es.room_number as venue,
                    es.total_marks, es.passing_marks, es.instructions
             FROM exam_schedules es
             JOIN subjects sub ON es.subject_id = sub.id
             WHERE es.exam_id = $1 
             AND es.class_id = $2
             AND ($3::uuid IS NULL OR es.section_id = $3 OR es.section_id IS NULL)
             ORDER BY es.exam_date, es.start_time"
        )
        .bind(exam_id)
        .bind(class_id)
        .bind(section_id)
        .fetch_all(&state.db)
        .await {
            Ok(rows) => rows.into_iter().map(|r| ExamScheduleItem {
                exam_id,
                exam_name: exam_name.clone(),
                exam_type: exam_type.clone(),
                subject_id: r.try_get("subject_id").unwrap_or(Uuid::nil()),
                subject: r.try_get("subject_name").unwrap_or_default(),
                subject_code: r.try_get("subject_code").ok(),
                date: r.try_get("exam_date").unwrap_or(NaiveDate::MIN),
                start_time: r.try_get("start_time").unwrap_or_default(),
                end_time: r.try_get("end_time").unwrap_or_default(),
                venue: r.try_get("venue").unwrap_or_default(),
                max_marks: r.try_get("total_marks").unwrap_or(100.0),
                passing_marks: r.try_get("passing_marks").unwrap_or(40.0),
                syllabus: None, // Could be added to exam_schedules table
                instructions: r.try_get("instructions").ok(),
            }).collect(),
            Err(_) => vec![],
        };

        result.push(GroupedExamSchedule {
            exam_id,
            exam_name,
            exam_type,
            start_date,
            end_date,
            status,
            subjects,
        });
    }

    Ok(Json(result))
}

// ============================================================================
// 18.20 Enhanced Student Profile
// ============================================================================

/// Student profile update request
#[derive(Debug, Clone, Deserialize)]
pub struct UpdateStudentProfileRequest {
    pub email: Option<String>,
    pub phone: Option<String>,
    pub address: Option<String>,
    pub city: Option<String>,
    pub state: Option<String>,
    pub country: Option<String>,
    pub postal_code: Option<String>,
    pub photo_url: Option<String>,
}

/// Update student profile (editable fields only)
pub async fn update_student_profile(
    State(state): State<Arc<AppState>>,
    axum::Extension(auth_user): axum::Extension<AuthUser>,
    Json(req): Json<UpdateStudentProfileRequest>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let user_id = auth_user
        .user_id
        .parse::<Uuid>()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let student_row = sqlx::query("SELECT id FROM students WHERE user_id = $1 AND status = 'active'")
        .bind(user_id)
        .fetch_optional(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
        .ok_or(StatusCode::NOT_FOUND)?;
    
    let student_id: Uuid = student_row.try_get("id").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    sqlx::query(
        "UPDATE students SET
            email = COALESCE($1, email),
            phone = COALESCE($2, phone),
            address = COALESCE($3, address),
            city = COALESCE($4, city),
            state = COALESCE($5, state),
            country = COALESCE($6, country),
            postal_code = COALESCE($7, postal_code),
            photo_url = COALESCE($8, photo_url),
            updated_at = NOW()
         WHERE id = $9"
    )
    .bind(&req.email)
    .bind(&req.phone)
    .bind(&req.address)
    .bind(&req.city)
    .bind(&req.state)
    .bind(&req.country)
    .bind(&req.postal_code)
    .bind(&req.photo_url)
    .bind(student_id)
    .execute(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(serde_json::json!({
        "message": "Profile updated successfully",
        "student_id": student_id
    })))
}

// ============================================================================
// 18.21 Enhanced Leave Request System
// ============================================================================

/// Leave type info
#[derive(Debug, Clone, Serialize)]
pub struct LeaveTypeInfo {
    pub id: Uuid,
    pub name: String,
    pub code: String,
    pub description: Option<String>,
    pub max_days_per_year: i32,
    pub requires_document: bool,
    pub requires_approval: bool,
}

/// Leave request detail
#[derive(Debug, Clone, Serialize)]
pub struct LeaveRequestDetail {
    pub id: Uuid,
    pub leave_type_id: Uuid,
    pub leave_type_name: String,
    pub start_date: NaiveDate,
    pub end_date: NaiveDate,
    pub reason: String,
    pub document_url: Option<String>,
    pub status: String,
    pub applied_at: DateTime<Utc>,
    pub reviewed_by: Option<String>,
    pub reviewed_at: Option<DateTime<Utc>>,
    pub review_remarks: Option<String>,
    pub approved_by: Option<String>,
    pub approved_at: Option<DateTime<Utc>>,
    pub approval_remarks: Option<String>,
    pub days_count: i64,
}

/// Create leave request
#[derive(Debug, Clone, Deserialize)]
pub struct CreateLeaveRequest {
    pub leave_type_id: Uuid,
    pub start_date: NaiveDate,
    pub end_date: NaiveDate,
    pub reason: String,
    pub document_url: Option<String>,
}

/// Get available leave types for student's school
pub async fn get_leave_types(
    State(state): State<Arc<AppState>>,
    axum::Extension(auth_user): axum::Extension<AuthUser>,
) -> Result<Json<Vec<LeaveTypeInfo>>, StatusCode> {
    let user_id = auth_user
        .user_id
        .parse::<Uuid>()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let student_row = sqlx::query(
        "SELECT s.school_id FROM students s WHERE s.user_id = $1 AND s.status = 'active'"
    )
    .bind(user_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    let school_id: Uuid = student_row.try_get("school_id").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    let leave_types = match sqlx::query(
        "SELECT id, name, code, description, max_days_per_year, 
                requires_document, requires_approval
         FROM student_leave_types
         WHERE school_id = $1 AND is_active = true
         ORDER BY name"
    )
    .bind(school_id)
    .fetch_all(&state.db)
    .await {
        Ok(rows) => rows.into_iter().map(|r| LeaveTypeInfo {
            id: r.try_get("id").unwrap_or(Uuid::nil()),
            name: r.try_get("name").unwrap_or_default(),
            code: r.try_get("code").unwrap_or_default(),
            description: r.try_get("description").ok(),
            max_days_per_year: r.try_get("max_days_per_year").unwrap_or(0),
            requires_document: r.try_get("requires_document").unwrap_or(false),
            requires_approval: r.try_get("requires_approval").unwrap_or(true),
        }).collect(),
        Err(_) => vec![],
    };

    Ok(Json(leave_types))
}

/// Get my leave requests with details
pub async fn get_my_leave_requests(
    State(state): State<Arc<AppState>>,
    axum::Extension(auth_user): axum::Extension<AuthUser>,
) -> Result<Json<Vec<LeaveRequestDetail>>, StatusCode> {
    let user_id = auth_user
        .user_id
        .parse::<Uuid>()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let student_row = sqlx::query("SELECT id FROM students WHERE user_id = $1 AND status = 'active'")
        .bind(user_id)
        .fetch_optional(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
        .ok_or(StatusCode::NOT_FOUND)?;
    
    let student_id: Uuid = student_row.try_get("id").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    let leaves = match sqlx::query(
        "SELECT sl.id, sl.leave_type_id, slt.name as leave_type_name, 
                sl.start_date, sl.end_date, sl.reason, sl.document_url, sl.status,
                sl.applied_at, sl.reviewed_at, sl.review_remarks,
                sl.approved_at, sl.approval_remarks,
                r.full_name as reviewed_by, a.full_name as approved_by
         FROM student_leaves sl
         JOIN student_leave_types slt ON sl.leave_type_id = slt.id
         LEFT JOIN staff r ON sl.reviewed_by = r.id
         LEFT JOIN staff a ON sl.approved_by = a.id
         WHERE sl.student_id = $1
         ORDER BY sl.applied_at DESC"
    )
    .bind(student_id)
    .fetch_all(&state.db)
    .await {
        Ok(rows) => rows.into_iter().map(|r| {
            let start_date: NaiveDate = r.try_get("start_date").unwrap_or(NaiveDate::MIN);
            let end_date: NaiveDate = r.try_get("end_date").unwrap_or(NaiveDate::MIN);
            let days_count = (end_date - start_date).num_days() + 1;
            
            LeaveRequestDetail {
                id: r.try_get("id").unwrap_or(Uuid::nil()),
                leave_type_id: r.try_get("leave_type_id").unwrap_or(Uuid::nil()),
                leave_type_name: r.try_get("leave_type_name").unwrap_or_default(),
                start_date,
                end_date,
                reason: r.try_get("reason").unwrap_or_default(),
                document_url: r.try_get("document_url").ok(),
                status: r.try_get("status").unwrap_or_default(),
                applied_at: r.try_get("applied_at").unwrap_or(DateTime::UNIX_EPOCH),
                reviewed_by: r.try_get("reviewed_by").ok(),
                reviewed_at: r.try_get("reviewed_at").ok(),
                review_remarks: r.try_get("review_remarks").ok(),
                approved_by: r.try_get("approved_by").ok(),
                approved_at: r.try_get("approved_at").ok(),
                approval_remarks: r.try_get("approval_remarks").ok(),
                days_count,
            }
        }).collect(),
        Err(_) => vec![],
    };

    Ok(Json(leaves))
}

/// Submit new leave request
pub async fn submit_leave_request(
    State(state): State<Arc<AppState>>,
    axum::Extension(auth_user): axum::Extension<AuthUser>,
    Json(req): Json<CreateLeaveRequest>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let user_id = auth_user
        .user_id
        .parse::<Uuid>()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let student_row = sqlx::query(
        "SELECT s.id, s.school_id FROM students s WHERE s.user_id = $1 AND s.status = 'active'"
    )
    .bind(user_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;
    
    let student_id: Uuid = student_row.try_get("id").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    let school_id: Uuid = student_row.try_get("school_id").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    // Validate dates
    if req.end_date < req.start_date {
        return Ok(Json(serde_json::json!({
            "error": "End date cannot be before start date"
        })));
    }

    let leave_id = Uuid::new_v4();
    sqlx::query(
        "INSERT INTO student_leaves (id, school_id, student_id, leave_type_id, start_date, end_date, 
            reason, document_url, status, applied_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'pending', NOW())"
    )
    .bind(leave_id)
    .bind(school_id)
    .bind(student_id)
    .bind(req.leave_type_id)
    .bind(req.start_date)
    .bind(req.end_date)
    .bind(&req.reason)
    .bind(&req.document_url)
    .execute(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(serde_json::json!({
        "message": "Leave request submitted successfully",
        "leave_id": leave_id,
        "status": "pending"
    })))
}

/// Get leave request detail
pub async fn get_leave_request_detail(
    State(state): State<Arc<AppState>>,
    axum::Extension(auth_user): axum::Extension<AuthUser>,
    Path(leave_id): Path<Uuid>,
) -> Result<Json<LeaveRequestDetail>, StatusCode> {
    let user_id = auth_user
        .user_id
        .parse::<Uuid>()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let student_row = sqlx::query("SELECT id FROM students WHERE user_id = $1 AND status = 'active'")
        .bind(user_id)
        .fetch_optional(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
        .ok_or(StatusCode::NOT_FOUND)?;
    
    let student_id: Uuid = student_row.try_get("id").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    let leave = sqlx::query(
        "SELECT sl.id, sl.leave_type_id, slt.name as leave_type_name, 
                sl.start_date, sl.end_date, sl.reason, sl.document_url, sl.status,
                sl.applied_at, sl.reviewed_at, sl.review_remarks,
                sl.approved_at, sl.approval_remarks,
                r.full_name as reviewed_by, a.full_name as approved_by
         FROM student_leaves sl
         JOIN student_leave_types slt ON sl.leave_type_id = slt.id
         LEFT JOIN staff r ON sl.reviewed_by = r.id
         LEFT JOIN staff a ON sl.approved_by = a.id
         WHERE sl.id = $1 AND sl.student_id = $2"
    )
    .bind(leave_id)
    .bind(student_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    let start_date: NaiveDate = leave.try_get("start_date").unwrap_or(NaiveDate::MIN);
    let end_date: NaiveDate = leave.try_get("end_date").unwrap_or(NaiveDate::MIN);
    let days_count = (end_date - start_date).num_days() + 1;

    Ok(Json(LeaveRequestDetail {
        id: leave.try_get("id").unwrap_or(Uuid::nil()),
        leave_type_id: leave.try_get("leave_type_id").unwrap_or(Uuid::nil()),
        leave_type_name: leave.try_get("leave_type_name").unwrap_or_default(),
        start_date,
        end_date,
        reason: leave.try_get("reason").unwrap_or_default(),
        document_url: leave.try_get("document_url").ok(),
        status: leave.try_get("status").unwrap_or_default(),
        applied_at: leave.try_get("applied_at").unwrap_or(DateTime::UNIX_EPOCH),
        reviewed_by: leave.try_get("reviewed_by").ok(),
        reviewed_at: leave.try_get("reviewed_at").ok(),
        review_remarks: leave.try_get("review_remarks").ok(),
        approved_by: leave.try_get("approved_by").ok(),
        approved_at: leave.try_get("approved_at").ok(),
        approval_remarks: leave.try_get("approval_remarks").ok(),
        days_count,
    }))
}

/// Cancel leave request
pub async fn cancel_leave_request(
    State(state): State<Arc<AppState>>,
    axum::Extension(auth_user): axum::Extension<AuthUser>,
    Path(leave_id): Path<Uuid>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let user_id = auth_user
        .user_id
        .parse::<Uuid>()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let student_row = sqlx::query("SELECT id FROM students WHERE user_id = $1 AND status = 'active'")
        .bind(user_id)
        .fetch_optional(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
        .ok_or(StatusCode::NOT_FOUND)?;
    
    let student_id: Uuid = student_row.try_get("id").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    // Check if leave request exists and belongs to student
    let leave = sqlx::query(
        "SELECT status FROM student_leaves WHERE id = $1 AND student_id = $2"
    )
    .bind(leave_id)
    .bind(student_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    let status: String = leave.try_get("status").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    
    // Only pending requests can be cancelled
    if status != "pending" {
        return Ok(Json(serde_json::json!({
            "error": "Only pending leave requests can be cancelled"
        })));
    }

    sqlx::query(
        "UPDATE student_leaves SET 
            status = 'cancelled',
            cancelled_at = NOW(),
            updated_at = NOW()
         WHERE id = $1 AND student_id = $2"
    )
    .bind(leave_id)
    .bind(student_id)
    .execute(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(serde_json::json!({
        "message": "Leave request cancelled successfully",
        "leave_id": leave_id,
        "status": "cancelled"
    })))
}

// ============================================================================
// 18.22 Enhanced Dashboard Data
// ============================================================================

/// Dashboard upcoming item
#[derive(Debug, Clone, Serialize)]
pub struct DashboardUpcomingItem {
    pub item_type: String, // "assignment", "exam", "class"
    pub id: Uuid,
    pub title: String,
    pub subject: Option<String>,
    pub date: NaiveDate,
    pub time: Option<String>,
    pub status: String,
}

/// Get enhanced dashboard data
pub async fn get_enhanced_dashboard(
    State(state): State<Arc<AppState>>,
    axum::Extension(auth_user): axum::Extension<AuthUser>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let user_id = auth_user
        .user_id
        .parse::<Uuid>()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let student_row = sqlx::query(
        "SELECT s.id, s.class_id, s.section_id, s.full_name, s.roll_number,
                c.name as class_name, sec.name as section_name,
                s.photo_url, s.admission_number
         FROM students s
         LEFT JOIN classes c ON s.class_id = c.id
         LEFT JOIN sections sec ON s.section_id = sec.id
         WHERE s.user_id = $1 AND s.status = 'active'"
    )
    .bind(user_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    let student_id: Uuid = student_row.try_get("id").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    let class_id: Option<Uuid> = student_row.try_get("class_id").ok();
    let section_id: Option<Uuid> = student_row.try_get("section_id").ok();

    let today = Utc::now().naive_utc().date();

    // Get upcoming assignments (next 7 days)
    let upcoming_assignments = match sqlx::query(
        "SELECT h.id, h.title, s.name as subject, h.due_date,
                COALESCE(hs.status::text, 'pending') as status
         FROM homework h
         JOIN subjects s ON h.subject_id = s.id
         JOIN students stud ON h.class_id = stud.class_id 
             AND (h.section_id IS NULL OR h.section_id = stud.section_id)
         LEFT JOIN homework_submissions hs ON h.id = hs.homework_id AND hs.student_id = stud.id
         WHERE stud.id = $1
         AND h.due_date BETWEEN CURRENT_DATE AND CURRENT_DATE + INTERVAL '7 days'
         AND (hs.id IS NULL OR hs.status != 'submitted')
         ORDER BY h.due_date
         LIMIT 5"
    )
    .bind(student_id)
    .fetch_all(&state.db)
    .await {
        Ok(rows) => rows.into_iter().map(|r| DashboardUpcomingItem {
            item_type: "assignment".to_string(),
            id: r.try_get("id").unwrap_or(Uuid::nil()),
            title: r.try_get("title").unwrap_or_default(),
            subject: r.try_get("subject").ok(),
            date: r.try_get("due_date").unwrap_or(NaiveDate::MIN),
            time: None,
            status: r.try_get("status").unwrap_or_else(|_| "pending".to_string()),
        }).collect::<Vec<_>>(),
        Err(_) => vec![],
    };

    // Get upcoming exams (next 30 days)
    let upcoming_exams = if let (Some(cid), Some(_)) = (class_id, section_id) {
        match sqlx::query(
            "SELECT e.id, e.name as title, s.name as subject, es.exam_date as date,
                    es.start_time::text as time
             FROM exam_schedules es
             JOIN exams e ON es.exam_id = e.id
             JOIN subjects s ON es.subject_id = s.id
             WHERE es.class_id = $1 
             AND es.exam_date BETWEEN CURRENT_DATE AND CURRENT_DATE + INTERVAL '30 days'
             ORDER BY es.exam_date, es.start_time
             LIMIT 5"
        )
        .bind(cid)
        .fetch_all(&state.db)
        .await {
            Ok(rows) => rows.into_iter().map(|r| DashboardUpcomingItem {
                item_type: "exam".to_string(),
                id: r.try_get("id").unwrap_or(Uuid::nil()),
                title: r.try_get("title").unwrap_or_default(),
                subject: r.try_get("subject").ok(),
                date: r.try_get("date").unwrap_or(NaiveDate::MIN),
                time: r.try_get("time").ok(),
                status: "upcoming".to_string(),
            }).collect::<Vec<_>>(),
            Err(_) => vec![],
        }
    } else {
        vec![]
    };

    // Get today's classes
    let current_day = today.weekday().num_days_from_monday() as i32;
    let todays_classes = if let (Some(cid), Some(sid)) = (class_id, section_id) {
        match sqlx::query(
            "SELECT cr.id, s.name as subject, cp.name as period_name,
                    cp.start_time::text as start_time, cp.end_time::text as end_time,
                    st.full_name as teacher_name, cr.room_number
             FROM class_routines cr
             JOIN class_periods cp ON cr.period_id = cp.id
             JOIN subjects s ON cr.subject_id = s.id
             LEFT JOIN staff st ON cr.teacher_id = st.id
             WHERE cr.class_id = $1 AND cr.section_id = $2 
             AND cr.day_of_week = $3 AND cr.is_active = true
             ORDER BY cp.start_time"
        )
        .bind(cid)
        .bind(sid)
        .bind(current_day)
        .fetch_all(&state.db)
        .await {
            Ok(rows) => rows.into_iter().map(|r| serde_json::json!({
                "id": r.try_get::<Uuid, _>("id").unwrap_or(Uuid::nil()),
                "subject": r.try_get::<String, _>("subject").unwrap_or_default(),
                "period": r.try_get::<String, _>("period_name").unwrap_or_default(),
                "start_time": r.try_get::<String, _>("start_time").unwrap_or_default(),
                "end_time": r.try_get::<String, _>("end_time").unwrap_or_default(),
                "teacher": r.try_get::<String, _>("teacher_name").unwrap_or_default(),
                "room": r.try_get::<String, _>("room_number").unwrap_or_default(),
            })).collect::<Vec<_>>(),
            Err(_) => vec![],
        }
    } else {
        vec![]
    };

    // Get current month attendance summary
    let start_of_month = NaiveDate::from_ymd_opt(today.year(), today.month(), 1).unwrap_or(today);
    let attendance_summary = match sqlx::query(
        "SELECT COUNT(*) FILTER (WHERE status = 'present') as present_days,
                COUNT(*) FILTER (WHERE status = 'absent') as absent_days,
                COUNT(*) FILTER (WHERE status = 'late') as late_days,
                COUNT(*) FILTER (WHERE status = 'half_day') as half_days,
                COUNT(*) as total_days
         FROM attendance
         WHERE student_id = $1 
         AND attendance_date >= $2 
         AND attendance_date <= $3"
    )
    .bind(student_id)
    .bind(start_of_month)
    .bind(today)
    .fetch_one(&state.db)
    .await {
        Ok(row) => serde_json::json!({
            "present_days": row.try_get::<i64, _>("present_days").unwrap_or(0),
            "absent_days": row.try_get::<i64, _>("absent_days").unwrap_or(0),
            "late_days": row.try_get::<i64, _>("late_days").unwrap_or(0),
            "half_days": row.try_get::<i64, _>("half_days").unwrap_or(0),
            "total_days": row.try_get::<i64, _>("total_days").unwrap_or(0),
        }),
        Err(_) => serde_json::json!({
            "present_days": 0,
            "absent_days": 0,
            "late_days": 0,
            "half_days": 0,
            "total_days": 0,
        }),
    };

    Ok(Json(serde_json::json!({
        "student": {
            "id": student_id,
            "name": student_row.try_get::<String, _>("full_name").unwrap_or_default(),
            "roll_number": student_row.try_get::<String, _>("roll_number").ok(),
            "admission_number": student_row.try_get::<String, _>("admission_number").unwrap_or_default(),
            "class": student_row.try_get::<String, _>("class_name").unwrap_or_default(),
            "section": student_row.try_get::<String, _>("section_name").unwrap_or_default(),
            "photo_url": student_row.try_get::<String, _>("photo_url").ok(),
        },
        "todays_classes": todays_classes,
        "upcoming_assignments": upcoming_assignments,
        "upcoming_exams": upcoming_exams,
        "attendance_summary": attendance_summary,
    })))
}


// ============================================================================
// 18.14 Student Syllabus Progress View
// ============================================================================

#[derive(Debug, Clone, Serialize)]
pub struct StudentSyllabusView {
    pub subject_id: Uuid,
    pub subject_name: String,
    pub total_topics: i64,
    pub completed_topics: i64,
    pub completion_percentage: f64,
    pub chapters: Vec<StudentChapterView>,
}

#[derive(Debug, Clone, Serialize)]
pub struct StudentChapterView {
    pub chapter_id: Uuid,
    pub chapter_name: String,
    pub chapter_order: i32,
    pub topics: Vec<StudentTopicView>,
}

#[derive(Debug, Clone, Serialize, FromRow)]
pub struct StudentTopicView {
    pub topic_id: Uuid,
    pub topic_name: String,
    pub topic_order: i32,
    pub status: String, // "completed", "in_progress", "upcoming"
    pub completion_percentage: i32,
    pub expected_week: Option<i32>,
    pub estimated_hours: Option<i32>,
}

/// GET /student/syllabus/progress - View syllabus progress for my class
pub async fn get_my_syllabus_progress(
    State(state): State<Arc<AppState>>,
    axum::Extension(auth_user): axum::Extension<AuthUser>,
) -> Result<Json<Vec<StudentSyllabusView>>, StatusCode> {
    let user_id = auth_user
        .user_id
        .parse::<Uuid>()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    // Get student's class and section
    let student_row = sqlx::query(
        "SELECT s.id, s.class_id, s.section_id, csm.syllabus_grade_id
         FROM students s
         LEFT JOIN class_syllabus_mappings csm ON s.class_id = csm.class_id 
             AND (s.section_id IS NULL OR csm.section_id = s.section_id)
         WHERE s.user_id = $1 AND s.status = 'active'"
    )
    .bind(user_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    let student_id: Uuid = student_row.try_get("id").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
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
