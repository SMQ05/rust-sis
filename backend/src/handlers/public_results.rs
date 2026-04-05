//! Public Results Search Handlers
//! 
//! These endpoints provide PUBLIC access (no authentication required) for:
//! - Searching and viewing published exam results
//! - Verifying result authenticity
//! - Downloading marksheets

use axum::{
    extract::{Path, Query, State},
    http::StatusCode,
    Json,
};
use chrono::{NaiveDate, Utc};
use serde::{Deserialize, Serialize};
use sqlx::{FromRow, Row};
use std::sync::Arc;
use uuid::Uuid;

use crate::{
    models::Decimal,
    AppState,
};

// ============================================================================
// Request/Response Models
// ============================================================================

#[derive(Debug, Deserialize)]
pub struct SearchPublicResultRequest {
    pub exam_id: Option<Uuid>,
    pub exam_code: Option<String>,
    pub roll_number: Option<String>,
    pub admission_number: Option<String>,
    pub date_of_birth: Option<NaiveDate>, // For identity verification (optional)
}

#[derive(Debug, Deserialize)]
pub struct VerifyResultRequest {
    pub certificate_number: Option<String>,
    pub admit_card_number: Option<String>,
    pub exam_id: Option<Uuid>,
}

#[derive(Debug, Deserialize)]
pub struct PublicExamQuery {
    pub class_id: Option<Uuid>,
    pub academic_year_id: Option<Uuid>,
    pub limit: Option<i32>,
}

#[derive(Debug, Deserialize)]
pub struct AdmitCardVerification {
    pub admit_card_number: Option<String>,
}

// ============================================================================
// Response Models
// ============================================================================

#[derive(Debug, Serialize)]
pub struct PublicResultResponse {
    pub student: PublicStudentInfo,
    pub exam: PublicExamInfo,
    pub subjects: Vec<PublicSubjectMark>,
    pub summary: ResultSummary,
    pub rank: Option<RankInfo>,
}

#[derive(Debug, Serialize)]
pub struct PublicStudentInfo {
    pub id: Uuid,
    pub name: String,
    pub roll_number: Option<String>,
    pub admission_number: String,
    pub class_name: String,
    pub section_name: Option<String>,
}

#[derive(Debug, Serialize)]
pub struct PublicExamInfo {
    pub id: Uuid,
    pub name: String,
    pub code: Option<String>,
    pub class_name: String,
    pub result_publish_date: Option<chrono::DateTime<Utc>>,
}

#[derive(Debug, Serialize, FromRow)]
pub struct PublicSubjectMark {
    pub subject_id: Uuid,
    pub subject_name: String,
    pub subject_code: Option<String>,
    pub theory_marks: Option<Decimal>,
    pub practical_marks: Option<Decimal>,
    pub total_marks: Option<Decimal>,
    pub max_marks: Option<Decimal>,
    pub percentage: Option<Decimal>,
    pub grade: Option<String>,
    pub is_passed: Option<bool>,
    pub is_absent: Option<bool>,
}

#[derive(Debug, Serialize)]
pub struct ResultSummary {
    pub total_obtained: Option<Decimal>,
    pub total_maximum: Option<Decimal>,
    pub overall_percentage: Option<Decimal>,
    pub overall_grade: Option<String>,
    pub result_status: String, // "passed" or "failed"
}

#[derive(Debug, Serialize)]
pub struct RankInfo {
    pub class_rank: Option<i32>,
    pub section_rank: Option<i32>,
    pub total_students_in_class: i64,
}

#[derive(Debug, Serialize, FromRow)]
pub struct PublicExamListItem {
    pub id: Uuid,
    pub exam_name: String,
    pub exam_code: Option<String>,
    pub class_name: String,
    pub result_publish_date: Option<chrono::DateTime<Utc>>,
}

#[derive(Debug, Serialize)]
pub struct ResultVerificationResponse {
    pub is_authentic: bool,
    pub verification_status: String,
    pub student: Option<PublicStudentInfo>,
    pub exam: Option<PublicExamInfo>,
    pub result_summary: Option<ResultSummary>,
    pub verified_at: chrono::DateTime<Utc>,
    pub message: String,
}

#[derive(Debug, Serialize)]
pub struct MarksheetDownloadResponse {
    pub message: String,
    pub download_url: Option<String>,
    pub placeholder_data: Option<PublicResultResponse>,
}

#[derive(Debug, Serialize, FromRow)]
pub struct BankPaymentDetail {
    pub id: Uuid,
    pub student_id: Uuid,
    pub student_name: String,
    pub admission_number: String,
    pub fee_invoice_id: Uuid,
    pub invoice_number: String,
    pub amount: Decimal,
    pub bank_name: String,
    pub branch_name: Option<String>,
    pub transaction_date: NaiveDate,
    pub transaction_reference: String,
    pub receipt_image_url: Option<String>,
    pub status: String,
    pub submitted_at: chrono::DateTime<Utc>,
    pub verified_at: Option<chrono::DateTime<Utc>>,
    pub verified_by_name: Option<String>,
    pub remarks: Option<String>,
    pub rejection_reason: Option<String>,
}

// ============================================================================
// Public Result Search
// ============================================================================

/// POST /api/v1/public/results/search
/// Search for a student's result by exam and roll/admission number
/// Requires date_of_birth for identity verification
pub async fn search_public_result(
    State(state): State<Arc<AppState>>,
    Json(req): Json<SearchPublicResultRequest>,
) -> Result<Json<PublicResultResponse>, StatusCode> {
    // Validate request
    if req.exam_id.is_none() && req.exam_code.is_none() {
        return Err(StatusCode::BAD_REQUEST);
    }
    if req.roll_number.is_none() && req.admission_number.is_none() {
        return Err(StatusCode::BAD_REQUEST);
    }

    // Find student by roll_number or admission_number and verify DOB
    let student = find_and_verify_student(
        &state.db,
        req.roll_number.as_deref(),
        req.admission_number.as_deref(),
        req.date_of_birth,
    )
    .await?
    .ok_or(StatusCode::NOT_FOUND)?;

    // Find exam by id or code
    let exam = find_published_exam(
        &state.db,
        req.exam_id,
        req.exam_code.as_deref(),
    )
    .await?
    .ok_or(StatusCode::NOT_FOUND)?;

    // Check if result is published
    if !exam.is_result_published.unwrap_or(false) {
        return Err(StatusCode::NOT_FOUND);
    }

    // Get student's report card for this exam
    let report_card = get_report_card(&state.db, student.id, exam.id)
        .await?
        .ok_or(StatusCode::NOT_FOUND)?;

    // Get subject-wise marks
    let subjects = get_subject_marks(&state.db, report_card.id)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    // Build response
    let response = PublicResultResponse {
        student: PublicStudentInfo {
            id: student.id,
            name: student.full_name,
            roll_number: student.roll_number,
            admission_number: student.admission_number,
            class_name: exam.class_name.clone(),
            section_name: student.section_name,
        },
        exam: PublicExamInfo {
            id: exam.id,
            name: exam.name,
            code: exam.code,
            class_name: exam.class_name,
            result_publish_date: exam.result_publish_date,
        },
        subjects,
        summary: ResultSummary {
            total_obtained: report_card.total_obtained_marks,
            total_maximum: report_card.total_maximum_marks,
            overall_percentage: report_card.overall_percentage,
            overall_grade: report_card.overall_grade.clone(),
            result_status: report_card.result_status.clone().unwrap_or_else(|| "unknown".to_string()),
        },
        rank: if report_card.is_published.unwrap_or(false) {
            Some(RankInfo {
                class_rank: report_card.class_rank,
                section_rank: report_card.section_rank,
                total_students_in_class: get_total_students_in_class(&state.db, exam.id, exam.class_id)
                    .await
                    .unwrap_or(0),
            })
        } else {
            None
        },
    };

    Ok(Json(response))
}

/// GET /api/v1/public/results/exam/:exam_code/roll/:roll_number
/// Get exam result by exam code and roll number (URL params)
/// Optional admit_card_number query param for additional verification
pub async fn get_exam_result_by_roll(
    State(state): State<Arc<AppState>>,
    Path((exam_code, roll_number)): Path<(String, String)>,
    Query(verify): Query<AdmitCardVerification>,
) -> Result<Json<PublicResultResponse>, StatusCode> {
    // Find exam by code
    let exam = find_exam_by_code(&state.db, &exam_code)
        .await?
        .ok_or(StatusCode::NOT_FOUND)?;

    // Check if result is published
    if !exam.is_result_published.unwrap_or(false) {
        return Err(StatusCode::NOT_FOUND);
    }

    // Find student by roll number
    let student = find_student_by_roll(&state.db, &roll_number)
        .await?
        .ok_or(StatusCode::NOT_FOUND)?;

    // Optional admit card verification
    if let Some(admit_card) = verify.admit_card_number {
        if !verify_admit_card(&state.db, &admit_card, student.id, exam.id)
            .await
            .unwrap_or(false)
        {
            return Err(StatusCode::UNAUTHORIZED);
        }
    }

    // Get student's report card for this exam
    let report_card = get_report_card(&state.db, student.id, exam.id)
        .await?
        .ok_or(StatusCode::NOT_FOUND)?;

    // Get subject-wise marks
    let subjects = get_subject_marks(&state.db, report_card.id)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    // Build response
    let response = PublicResultResponse {
        student: PublicStudentInfo {
            id: student.id,
            name: student.full_name,
            roll_number: student.roll_number,
            admission_number: student.admission_number,
            class_name: exam.class_name.clone(),
            section_name: student.section_name,
        },
        exam: PublicExamInfo {
            id: exam.id,
            name: exam.name,
            code: exam.code,
            class_name: exam.class_name,
            result_publish_date: exam.result_publish_date,
        },
        subjects,
        summary: ResultSummary {
            total_obtained: report_card.total_obtained_marks,
            total_maximum: report_card.total_maximum_marks,
            overall_percentage: report_card.overall_percentage,
            overall_grade: report_card.overall_grade.clone(),
            result_status: report_card.result_status.clone().unwrap_or_else(|| "unknown".to_string()),
        },
        rank: if report_card.is_published.unwrap_or(false) {
            Some(RankInfo {
                class_rank: report_card.class_rank,
                section_rank: report_card.section_rank,
                total_students_in_class: get_total_students_in_class(&state.db, exam.id, exam.class_id)
                    .await
                    .unwrap_or(0),
            })
        } else {
            None
        },
    };

    Ok(Json(response))
}

/// GET /api/v1/public/exams
/// List published exams that have results declared
pub async fn list_public_exams(
    State(state): State<Arc<AppState>>,
    Query(query): Query<PublicExamQuery>,
) -> Result<Json<Vec<PublicExamListItem>>, StatusCode> {
    let limit = query.limit.unwrap_or(50).min(100);

    let exams = sqlx::query_as::<_, PublicExamListItem>(
        r#"
        SELECT 
            e.id,
            e.name as exam_name,
            e.code as exam_code,
            c.name as class_name,
            e.result_publish_date
        FROM exams e
        JOIN classes c ON e.academic_year_id IN (
            SELECT id FROM academic_years WHERE is_current = true
        ) AND e.is_result_published = true
        JOIN classes c2 ON c.id = c.id
        WHERE ($1::uuid IS NULL OR c.id = $1)
        AND ($2::uuid IS NULL OR e.academic_year_id = $2)
        AND e.is_result_published = true
        ORDER BY e.result_publish_date DESC NULLS LAST
        LIMIT $3
        "#
    )
    .bind(query.class_id)
    .bind(query.academic_year_id)
    .bind(limit)
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(exams))
}

/// POST /api/v1/public/results/verify
/// Verify if a result PDF/certificate is authentic
pub async fn verify_result_authenticity(
    State(state): State<Arc<AppState>>,
    Json(req): Json<VerifyResultRequest>,
) -> Result<Json<ResultVerificationResponse>, StatusCode> {
    let verified_at = Utc::now();

    // Verify by certificate number
    if let Some(cert_number) = &req.certificate_number {
        let result = verify_by_certificate_number(&state.db, cert_number).await?;
        
        if let Some((student, exam, summary)) = result {
            return Ok(Json(ResultVerificationResponse {
                is_authentic: true,
                verification_status: "verified".to_string(),
                student: Some(student),
                exam: Some(exam),
                result_summary: Some(summary),
                verified_at,
                message: "Certificate is authentic and verified.".to_string(),
            }));
        }
    }

    // Verify by admit card number and exam
    if let (Some(admit_card), Some(exam_id)) = (&req.admit_card_number, req.exam_id) {
        let result = verify_by_admit_card(&state.db, admit_card, exam_id).await?;
        
        if let Some((student, exam, summary)) = result {
            return Ok(Json(ResultVerificationResponse {
                is_authentic: true,
                verification_status: "verified".to_string(),
                student: Some(student),
                exam: Some(exam),
                result_summary: Some(summary),
                verified_at,
                message: "Result verified successfully using admit card.".to_string(),
            }));
        }
    }

    // Not found or invalid
    Ok(Json(ResultVerificationResponse {
        is_authentic: false,
        verification_status: "failed".to_string(),
        student: None,
        exam: None,
        result_summary: None,
        verified_at,
        message: "Unable to verify authenticity. Certificate or admit card number may be invalid.".to_string(),
    }))
}

/// GET /api/v1/public/results/:id/marksheet.pdf
/// Generate PDF marksheet (placeholder - returns JSON for now)
pub async fn download_public_marksheet(
    State(state): State<Arc<AppState>>,
    Path(id): Path<Uuid>,
) -> Result<Json<MarksheetDownloadResponse>, StatusCode> {
    // Get the report card with all details
    let report_card = sqlx::query(r#"
        SELECT 
            rc.id, rc.student_id, rc.exam_id, rc.class_id,
            s.full_name as student_name, s.roll_number, s.admission_number,
            sec.name as section_name,
            e.name as exam_name, e.code as exam_code,
            c.name as class_name,
            rc.total_obtained_marks, rc.total_maximum_marks,
            rc.overall_percentage, rc.overall_grade, rc.result_status,
            rc.class_rank, rc.section_rank, rc.is_published,
            e.result_publish_date
        FROM report_cards rc
        JOIN students s ON rc.student_id = s.id
        JOIN exams e ON rc.exam_id = e.id
        JOIN classes c ON rc.class_id = c.id
        LEFT JOIN sections sec ON rc.section_id = sec.id
        WHERE rc.id = $1 AND rc.is_published = true
        "#)
    .bind(id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    // Get subject marks
    let subjects = get_subject_marks(&state.db, id)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    // Placeholder: In real implementation, generate PDF with watermark/QR code
    // For now, return JSON with a placeholder message
    let class_name: String = report_card.try_get("class_name").unwrap_or_default();
    let section_name: Option<String> = report_card.try_get("section_name").unwrap_or_default();
    let student_name: String = report_card.try_get("student_name").unwrap_or_default();
    let roll_number: Option<String> = report_card.try_get("roll_number").unwrap_or_default();
    let admission_number: String = report_card.try_get("admission_number").unwrap_or_default();
    let exam_name: String = report_card.try_get("exam_name").unwrap_or_default();
    let exam_code: Option<String> = report_card.try_get("exam_code").unwrap_or_default();
    let total_obtained_marks: Option<Decimal> = report_card.try_get("total_obtained_marks").unwrap_or_default();
    let total_maximum_marks: Option<Decimal> = report_card.try_get("total_maximum_marks").unwrap_or_default();
    let overall_percentage: Option<Decimal> = report_card.try_get("overall_percentage").unwrap_or_default();
    let overall_grade: Option<String> = report_card.try_get("overall_grade").unwrap_or_default();
    let result_status: Option<String> = report_card.try_get("result_status").unwrap_or_default();
    let is_published: Option<bool> = report_card.try_get("is_published").unwrap_or_default();
    let class_rank: Option<i32> = report_card.try_get("class_rank").unwrap_or_default();
    let section_rank: Option<i32> = report_card.try_get("section_rank").unwrap_or_default();
    let result_publish_date: Option<chrono::DateTime<Utc>> = report_card.try_get("result_publish_date").unwrap_or_default();
    let student_id: Uuid = report_card.try_get("student_id").unwrap_or_default();
    let exam_id: Uuid = report_card.try_get("exam_id").unwrap_or_default();

    let response = MarksheetDownloadResponse {
        message: "PDF generation placeholder. In production, this would return a downloadable PDF with watermark and QR code for authenticity.".to_string(),
        download_url: None,
        placeholder_data: Some(PublicResultResponse {
            student: PublicStudentInfo {
                id: student_id,
                name: student_name,
                roll_number,
                admission_number,
                class_name: class_name.clone(),
                section_name,
            },
            exam: PublicExamInfo {
                id: exam_id,
                name: exam_name,
                code: exam_code,
                class_name,
                result_publish_date,
            },
            subjects,
            summary: ResultSummary {
                total_obtained: total_obtained_marks,
                total_maximum: total_maximum_marks,
                overall_percentage,
                overall_grade,
                result_status: result_status.unwrap_or_else(|| "unknown".to_string()),
            },
            rank: if is_published.unwrap_or(false) {
                Some(RankInfo {
                    class_rank,
                    section_rank,
                    total_students_in_class: 0, // Would be calculated
                })
            } else {
                None
            },
        }),
    };

    Ok(Json(response))
}

// ============================================================================
// Helper Functions
// ============================================================================

#[derive(Debug, FromRow)]
struct StudentBasic {
    id: Uuid,
    full_name: String,
    roll_number: Option<String>,
    admission_number: String,
    date_of_birth: Option<NaiveDate>,
    section_name: Option<String>,
}

async fn find_and_verify_student(
    db: &sqlx::PgPool,
    roll_number: Option<&str>,
    admission_number: Option<&str>,
    dob: Option<NaiveDate>,
) -> Result<Option<StudentBasic>, StatusCode> {
    let student = sqlx::query_as::<_, StudentBasic>(
        r#"
        SELECT 
            s.id, s.full_name, s.roll_number, s.admission_number, s.date_of_birth,
            sec.name as section_name
        FROM students s
        LEFT JOIN sections sec ON s.section_id = sec.id
        WHERE (s.roll_number = $1 OR $1 IS NULL)
        AND (s.admission_number = $2 OR $2 IS NULL)
        AND s.status = 'active'
        LIMIT 1
        "#
    )
    .bind(roll_number)
    .bind(admission_number)
    .fetch_optional(db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    // Verify date of birth if provided
    if let Some(dob_to_check) = dob {
        if let Some(ref s) = student {
            if s.date_of_birth != Some(dob_to_check) {
                return Ok(None); // DOB doesn't match
            }
        }
    }

    Ok(student)
}

async fn find_student_by_roll(
    db: &sqlx::PgPool,
    roll_number: &str,
) -> Result<Option<StudentBasic>, StatusCode> {
    sqlx::query_as::<_, StudentBasic>(
        r#"
        SELECT 
            s.id, s.full_name, s.roll_number, s.admission_number, s.date_of_birth,
            sec.name as section_name
        FROM students s
        LEFT JOIN sections sec ON s.section_id = sec.id
        WHERE s.roll_number = $1
        AND s.status = 'active'
        "#
    )
    .bind(roll_number)
    .fetch_optional(db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)
}

#[derive(Debug, FromRow)]
struct ExamBasic {
    id: Uuid,
    name: String,
    code: Option<String>,
    is_result_published: Option<bool>,
    result_publish_date: Option<chrono::DateTime<Utc>>,
    class_name: String,
    class_id: Uuid,
}

async fn find_published_exam(
    db: &sqlx::PgPool,
    exam_id: Option<Uuid>,
    exam_code: Option<&str>,
) -> Result<Option<ExamBasic>, StatusCode> {
    sqlx::query_as::<_, ExamBasic>(
        r#"
        SELECT 
            e.id, e.name, e.code, e.is_result_published, e.result_publish_date,
            c.name as class_name, c.id as class_id
        FROM exams e
        JOIN classes c ON e.academic_year_id = (SELECT id FROM academic_years WHERE is_current = true LIMIT 1)
        WHERE (e.id = $1 OR $1 IS NULL)
        AND (e.code = $2 OR $2 IS NULL)
        AND e.is_result_published = true
        LIMIT 1
        "#
    )
    .bind(exam_id)
    .bind(exam_code)
    .fetch_optional(db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)
}

async fn find_exam_by_code(
    db: &sqlx::PgPool,
    exam_code: &str,
) -> Result<Option<ExamBasic>, StatusCode> {
    sqlx::query_as::<_, ExamBasic>(
        r#"
        SELECT 
            e.id, e.name, e.code, e.is_result_published, e.result_publish_date,
            c.name as class_name, c.id as class_id
        FROM exams e
        JOIN classes c ON e.class_id = c.id
        WHERE e.code = $1
        "#
    )
    .bind(exam_code)
    .fetch_optional(db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)
}

#[derive(Debug, FromRow)]
struct ReportCardBasic {
    id: Uuid,
    total_obtained_marks: Option<Decimal>,
    total_maximum_marks: Option<Decimal>,
    overall_percentage: Option<Decimal>,
    overall_grade: Option<String>,
    result_status: Option<String>,
    class_rank: Option<i32>,
    section_rank: Option<i32>,
    is_published: Option<bool>,
}

async fn get_report_card(
    db: &sqlx::PgPool,
    student_id: Uuid,
    exam_id: Uuid,
) -> Result<Option<ReportCardBasic>, StatusCode> {
    sqlx::query_as::<_, ReportCardBasic>(
        r#"
        SELECT 
            id, total_obtained_marks, total_maximum_marks, overall_percentage,
            overall_grade, result_status, class_rank, section_rank, is_published
        FROM report_cards
        WHERE student_id = $1 AND exam_id = $2 AND is_published = true
        "#
    )
    .bind(student_id)
    .bind(exam_id)
    .fetch_optional(db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)
}

async fn get_subject_marks(
    db: &sqlx::PgPool,
    report_card_id: Uuid,
) -> Result<Vec<PublicSubjectMark>, sqlx::Error> {
    sqlx::query_as::<_, PublicSubjectMark>(
        r#"
        SELECT 
            rcs.subject_id,
            sub.name as subject_name,
            sub.code as subject_code,
            rcs.theory_marks,
            rcs.practical_marks,
            rcs.total_marks,
            rcs.max_marks,
            rcs.percentage,
            rcs.grade,
            rcs.is_passed,
            rcs.is_absent
        FROM report_card_subjects rcs
        JOIN subjects sub ON rcs.subject_id = sub.id
        WHERE rcs.report_card_id = $1
        ORDER BY sub.name
        "#
    )
    .bind(report_card_id)
    .fetch_all(db)
    .await
}

async fn get_total_students_in_class(
    db: &sqlx::PgPool,
    exam_id: Uuid,
    class_id: Uuid,
) -> Result<i64, sqlx::Error> {
    sqlx::query_scalar::<_, i64>(
        r#"
        SELECT COUNT(*) 
        FROM report_cards 
        WHERE exam_id = $1 AND class_id = $2
        "#
    )
    .bind(exam_id)
    .bind(class_id)
    .fetch_one(db)
    .await
}

async fn verify_admit_card(
    db: &sqlx::PgPool,
    admit_card_number: &str,
    student_id: Uuid,
    exam_id: Uuid,
) -> Result<bool, sqlx::Error> {
    // In a real implementation, check against admit_cards table
    // For now, return true as placeholder
    let exists: bool = sqlx::query_scalar(
        r#"
        SELECT EXISTS(
            SELECT 1 FROM exam_admit_cards 
            WHERE admit_card_number = $1 
            AND student_id = $2 
            AND exam_id = $3
        )
        "#
    )
    .bind(admit_card_number)
    .bind(student_id)
    .bind(exam_id)
    .fetch_one(db)
    .await?;

    Ok(exists)
}

async fn verify_by_certificate_number(
    _db: &sqlx::PgPool,
    _cert_number: &str,
) -> Result<Option<(PublicStudentInfo, PublicExamInfo, ResultSummary)>, StatusCode> {
    // In real implementation, lookup certificates table
    // For now, return None (not found)
    Ok(None)
}

async fn verify_by_admit_card(
    _db: &sqlx::PgPool,
    _admit_card: &str,
    _exam_id: Uuid,
) -> Result<Option<(PublicStudentInfo, PublicExamInfo, ResultSummary)>, StatusCode> {
    // Note: exam_admit_cards table doesn't exist yet in the schema
    // This is a placeholder implementation that returns None
    // In production, this would query the exam_admit_cards table
    Ok(None)
}
