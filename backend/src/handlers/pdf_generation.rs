//! PDF Generation Module
//!
//! Provides PDF generation for all documents in the Kynex SIS system:
//! - Fee Receipts
//! - Payslips
//! - Marksheets
//! - ID Cards
//! - Certificates
//! - Admit Cards
//! - Invoices (SaaS Billing)

use axum::{
    extract::{Path, Query, State},
    http::StatusCode,
    Extension, Json,
};
use chrono::{DateTime, NaiveDate, Utc};
use serde::{Deserialize, Serialize};
use sqlx::FromRow;
use std::sync::Arc;
use uuid::Uuid;

use crate::AppState;
use crate::middleware::auth::AuthUser;
use crate::models::Decimal;

// ============================================================================
// PDF Generation Response Types
// ============================================================================

/// PDF generation result - can return actual bytes or a placeholder for now
#[derive(Debug, Clone, Serialize)]
pub struct PdfGenerationResponse {
    pub success: bool,
    pub pdf_data: Option<String>, // Base64 encoded PDF
    pub download_url: Option<String>,
    pub file_name: String,
    pub file_size: Option<i64>,
    pub generated_at: DateTime<Utc>,
    pub pdf_generation_status: String,
    pub metadata: Option<serde_json::Value>,
}

/// Helper function to create a placeholder PDF response
fn placeholder_pdf_response(file_name: &str) -> PdfGenerationResponse {
    PdfGenerationResponse {
        success: true,
        pdf_data: None,
        download_url: None,
        file_name: file_name.to_string(),
        file_size: None,
        generated_at: Utc::now(),
        pdf_generation_status: "pending".to_string(),
        metadata: Some(serde_json::json!({
            "pdf_generation": "pending",
            "message": "PDF generation will be implemented with printpdf crate"
        })),
    }
}

// ============================================================================
// 1. Fee Receipt PDF
// ============================================================================

/// Fee receipt PDF request
#[derive(Debug, Clone, Deserialize)]
pub struct GenerateFeeReceiptRequest {
    pub payment_id: Uuid,
    pub include_signature: Option<bool>,
    pub include_watermark: Option<bool>,
}

/// Fee receipt data structure
#[derive(Debug, Clone, Serialize, FromRow)]
pub struct FeeReceiptData {
    pub receipt_no: String,
    pub payment_date: NaiveDate,
    pub payment_mode: Option<String>,
    pub total_amount: Decimal,
    pub bank_name: Option<String>,
    pub cheque_no: Option<String>,
    pub transaction_id: Option<String>,
    pub gateway_name: Option<String>,
    pub remarks: Option<String>,
    pub student_name: String,
    pub admission_number: String,
    pub roll_number: Option<String>,
    pub class_name: Option<String>,
    pub section_name: Option<String>,
    pub school_name: String,
    pub school_address: Option<String>,
    pub school_phone: Option<String>,
    pub school_email: Option<String>,
    pub school_logo_url: Option<String>,
    pub collected_by_name: Option<String>,
}

/// Generate PDF receipt for fee payment
/// POST /api/v1/pdfs/fee-receipt/:payment_id
pub async fn generate_fee_receipt_pdf(
    State(state): State<Arc<AppState>>,
    Path(payment_id): Path<Uuid>,
    Query(params): Query<GenerateFeeReceiptRequest>,
) -> Result<Json<PdfGenerationResponse>, StatusCode> {
    // Fetch fee collection data with student and school info
    let receipt_data: FeeReceiptData = sqlx::query_as(
        r#"
        SELECT 
            fc.receipt_no,
            fc.payment_date,
            fc.payment_mode,
            fc.total_amount,
            fc.bank_name,
            fc.cheque_no,
            fc.transaction_id,
            fc.gateway_name,
            fc.remarks,
            s.full_name as student_name,
            s.admission_number,
            s.roll_number,
            c.name as class_name,
            sec.name as section_name,
            sch.name as school_name,
            sch.address as school_address,
            sch.phone as school_phone,
            sch.email as school_email,
            sch.logo_url as school_logo_url,
            u.full_name as collected_by_name
        FROM fee_collections fc
        JOIN students s ON fc.student_id = s.id
        LEFT JOIN classes c ON s.class_id = c.id
        LEFT JOIN sections sec ON s.section_id = sec.id
        JOIN saas_schools sch ON fc.school_id = sch.id
        LEFT JOIN users u ON fc.collected_by = u.id
        WHERE fc.id = $1
        "#,
    )
    .bind(payment_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    // Fetch fee details for this collection
    let fee_details: Vec<FeeDetailRow> = sqlx::query_as(
        r#"
        SELECT 
            ft.name as fee_type_name,
            fcd.amount
        FROM fee_collection_details fcd
        JOIN student_fees sf ON fcd.student_fee_id = sf.id
        JOIN fee_types ft ON sf.fee_type_id = ft.id
        WHERE fcd.collection_id = $1
        "#,
    )
    .bind(payment_id)
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    // For now, return a placeholder response
    // In production, this would generate actual PDF using printpdf
    let file_name = format!("receipt_{}_{}.pdf", receipt_data.receipt_no, Utc::now().format("%Y%m%d"));
    let mut response = placeholder_pdf_response(&file_name);
    
    response.metadata = Some(serde_json::json!({
        "pdf_generation": "pending",
        "receipt_no": receipt_data.receipt_no,
        "student_name": receipt_data.student_name,
        "payment_date": receipt_data.payment_date,
        "amount": receipt_data.total_amount,
        "payment_mode": receipt_data.payment_mode,
        "fee_details": fee_details,
        "school_name": receipt_data.school_name,
        "include_signature": params.include_signature.unwrap_or(true),
        "include_watermark": params.include_watermark.unwrap_or(false),
    }));

    Ok(Json(response))
}

#[derive(Debug, Clone, Serialize, FromRow)]
pub struct FeeDetailRow {
    pub fee_type_name: String,
    pub amount: Decimal,
}

// ============================================================================
// 2. Payslip PDF
// ============================================================================

/// Payslip PDF request
#[derive(Debug, Clone, Deserialize)]
pub struct GeneratePayslipRequest {
    pub payroll_entry_id: Uuid,
    pub include_bank_details: Option<bool>,
}

/// Payslip data structure
#[derive(Debug, Clone, Serialize, FromRow)]
pub struct PayslipData {
    pub payslip_no: Option<String>,
    pub year: i32,
    pub month: i32,
    pub staff_name: String,
    pub employee_id: String,
    pub department_name: Option<String>,
    pub designation_name: Option<String>,
    pub joining_date: Option<NaiveDate>,
    pub working_days: i32,
    pub present_days: i32,
    pub absent_days: i32,
    pub leave_days: i32,
    pub basic_salary: Decimal,
    pub total_allowances: Decimal,
    pub gross_salary: Decimal,
    pub total_deductions: Decimal,
    pub net_salary: Decimal,
    pub allowance_details: serde_json::Value,
    pub deduction_details: serde_json::Value,
    pub bank_name: Option<String>,
    pub account_holder_name: Option<String>,
    pub account_number: Option<String>,
    pub ifsc_code: Option<String>,
    pub branch_name: Option<String>,
    pub school_name: String,
    pub school_address: Option<String>,
    pub school_logo_url: Option<String>,
    pub pay_date: Option<NaiveDate>,
}

/// Generate payslip PDF
/// POST /api/v1/pdfs/payslip/:payroll_entry_id
pub async fn generate_payslip_pdf(
    State(state): State<Arc<AppState>>,
    Path(payroll_entry_id): Path<Uuid>,
    Query(params): Query<GeneratePayslipRequest>,
) -> Result<Json<PdfGenerationResponse>, StatusCode> {
    // Fetch payroll entry data with staff and school info
    let payslip_data: PayslipData = sqlx::query_as(
        r#"
        SELECT 
            p.payslip_no,
            pp.year,
            pp.month,
            s.full_name as staff_name,
            s.employee_id,
            d.name as department_name,
            des.name as designation_name,
            s.joining_date,
            pe.working_days,
            pe.present_days,
            pe.absent_days,
            pe.leave_days,
            pe.basic_salary,
            COALESCE(pe.total_allowances, 0) as total_allowances,
            COALESCE(pe.gross_salary, 0) as gross_salary,
            COALESCE(pe.total_deductions, 0) as total_deductions,
            COALESCE(pe.net_salary, 0) as net_salary,
            pe.allowance_details,
            pe.deduction_details,
            ss.bank_name,
            ss.account_holder_name,
            ss.account_number,
            ss.ifsc_code,
            ss.branch_name,
            sch.name as school_name,
            sch.address as school_address,
            sch.logo_url as school_logo_url,
            pp.pay_date
        FROM payroll_entries pe
        JOIN staff s ON pe.staff_id = s.id
        JOIN payroll_periods pp ON pe.payroll_period_id = pp.id
        LEFT JOIN payslips p ON pe.id = p.payroll_entry_id
        LEFT JOIN departments d ON s.department_id = d.id
        LEFT JOIN designations des ON s.designation_id = des.id
        LEFT JOIN staff_salaries ss ON pe.staff_salary_id = ss.id
        JOIN saas_schools sch ON pe.school_id = sch.id
        WHERE pe.id = $1
        "#,
    )
    .bind(payroll_entry_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    let month_name = match payslip_data.month {
        1 => "January",
        2 => "February",
        3 => "March",
        4 => "April",
        5 => "May",
        6 => "June",
        7 => "July",
        8 => "August",
        9 => "September",
        10 => "October",
        11 => "November",
        12 => "December",
        _ => "Unknown",
    };

    let file_name = format!("payslip_{}_{}_{}_{}.pdf", 
        payslip_data.employee_id,
        payslip_data.year,
        month_name.to_lowercase(),
        Utc::now().format("%Y%m%d")
    );
    
    let mut response = placeholder_pdf_response(&file_name);
    
    response.metadata = Some(serde_json::json!({
        "pdf_generation": "pending",
        "payslip_no": payslip_data.payslip_no,
        "staff_name": payslip_data.staff_name,
        "employee_id": payslip_data.employee_id,
        "period": format!("{} {}", month_name, payslip_data.year),
        "working_days": payslip_data.working_days,
        "present_days": payslip_data.present_days,
        "basic_salary": payslip_data.basic_salary,
        "total_allowances": payslip_data.total_allowances,
        "gross_salary": payslip_data.gross_salary,
        "total_deductions": payslip_data.total_deductions,
        "net_salary": payslip_data.net_salary,
        "allowance_details": payslip_data.allowance_details,
        "deduction_details": payslip_data.deduction_details,
        "bank_name": if params.include_bank_details.unwrap_or(true) { payslip_data.bank_name } else { None },
        "account_number": if params.include_bank_details.unwrap_or(true) { 
            payslip_data.account_number.as_ref().map(|acc| {
                // Mask account number
                if acc.len() > 4 {
                    format!("****{}", &acc[acc.len()-4..])
                } else {
                    acc.clone()
                }
            })
        } else { None },
        "school_name": payslip_data.school_name,
    }));

    Ok(Json(response))
}

// ============================================================================
// 3. Marksheet PDF
// ============================================================================

/// Marksheet PDF request
#[derive(Debug, Clone, Deserialize)]
pub struct GenerateMarksheetRequest {
    pub student_id: Uuid,
    pub exam_id: Uuid,
    pub include_photo: Option<bool>,
    pub include_rank: Option<bool>,
}

/// Marksheet data structure
#[derive(Debug, Clone, Serialize, FromRow)]
pub struct MarksheetData {
    pub student_name: String,
    pub admission_number: String,
    pub roll_number: Option<String>,
    pub date_of_birth: Option<NaiveDate>,
    pub gender: Option<String>,
    pub father_name: Option<String>,
    pub mother_name: Option<String>,
    pub class_name: String,
    pub section_name: Option<String>,
    pub academic_year: Option<String>,
    pub exam_name: String,
    pub exam_code: Option<String>,
    pub photo_url: Option<String>,
    pub total_obtained_marks: Option<Decimal>,
    pub total_maximum_marks: Option<Decimal>,
    pub overall_percentage: Option<Decimal>,
    pub overall_grade: Option<String>,
    pub result_status: Option<String>,
    pub class_rank: Option<i32>,
    pub section_rank: Option<i32>,
    pub class_teacher_remarks: Option<String>,
    pub principal_remarks: Option<String>,
    pub school_name: String,
    pub school_address: Option<String>,
    pub school_phone: Option<String>,
    pub school_email: Option<String>,
    pub school_logo_url: Option<String>,
    pub school_principal_name: Option<String>,
    pub result_publish_date: Option<DateTime<Utc>>,
}

/// Subject marks for marksheet
#[derive(Debug, Clone, Serialize, FromRow)]
pub struct SubjectMark {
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

/// Generate student marksheet PDF
/// POST /api/v1/pdfs/marksheet
pub async fn generate_marksheet_pdf(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(req): Json<GenerateMarksheetRequest>,
) -> Result<Json<PdfGenerationResponse>, StatusCode> {
    // Check authorization
    let school_id = Uuid::parse_str(&auth.tenant_id).map_err(|_| StatusCode::BAD_REQUEST)?;

    // Fetch marksheet data
    let marksheet_data: MarksheetData = sqlx::query_as(
        r#"
        SELECT 
            s.full_name as student_name,
            s.admission_number,
            s.roll_number,
            s.date_of_birth,
            s.gender,
            s.father_name,
            s.mother_name,
            c.name as class_name,
            sec.name as section_name,
            ay.title as academic_year,
            e.name as exam_name,
            e.code as exam_code,
            s.photo_url,
            rc.total_obtained_marks,
            rc.total_maximum_marks,
            rc.overall_percentage,
            rc.overall_grade,
            rc.result_status,
            rc.class_rank,
            rc.section_rank,
            rc.class_teacher_remarks,
            rc.principal_remarks,
            sch.name as school_name,
            sch.address as school_address,
            sch.phone as school_phone,
            sch.email as school_email,
            sch.logo_url as school_logo_url,
            sch.principal_name as school_principal_name,
            e.result_publish_date
        FROM students s
        JOIN classes c ON s.class_id = c.id
        LEFT JOIN sections sec ON s.section_id = sec.id
        LEFT JOIN academic_years ay ON s.academic_year_id = ay.id
        JOIN report_cards rc ON s.id = rc.student_id
        JOIN exams e ON rc.exam_id = e.id
        JOIN saas_schools sch ON s.school_id = sch.id
        WHERE s.id = $1 
        AND e.id = $2
        AND s.school_id = $3
        AND rc.is_published = true
        "#,
    )
    .bind(req.student_id)
    .bind(req.exam_id)
    .bind(school_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    // Fetch subject-wise marks
    let subject_marks: Vec<SubjectMark> = sqlx::query_as(
        r#"
        SELECT 
            sub.name as subject_name,
            sub.code as subject_code,
            m.theory_marks,
            m.practical_marks,
            m.total_marks,
            es.total_marks as max_marks,
            m.percentage,
            m.grade,
            m.is_passed,
            m.is_absent
        FROM marks m
        JOIN subjects sub ON m.subject_id = sub.id
        LEFT JOIN exam_schedules es ON m.exam_schedule_id = es.id
        WHERE m.student_id = $1 
        AND m.exam_id = $2
        ORDER BY sub.display_order, sub.name
        "#,
    )
    .bind(req.student_id)
    .bind(req.exam_id)
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    let file_name = format!("marksheet_{}_{}_{}.pdf", 
        marksheet_data.admission_number,
        marksheet_data.exam_name.replace(" ", "_").to_lowercase(),
        Utc::now().format("%Y%m%d")
    );
    
    let mut response = placeholder_pdf_response(&file_name);
    
    response.metadata = Some(serde_json::json!({
        "pdf_generation": "pending",
        "student_name": marksheet_data.student_name,
        "admission_number": marksheet_data.admission_number,
        "class": marksheet_data.class_name,
        "section": marksheet_data.section_name,
        "exam_name": marksheet_data.exam_name,
        "academic_year": marksheet_data.academic_year,
        "total_obtained": marksheet_data.total_obtained_marks,
        "total_maximum": marksheet_data.total_maximum_marks,
        "percentage": marksheet_data.overall_percentage,
        "grade": marksheet_data.overall_grade,
        "result_status": marksheet_data.result_status,
        "class_rank": if req.include_rank.unwrap_or(true) { marksheet_data.class_rank } else { None },
        "section_rank": if req.include_rank.unwrap_or(true) { marksheet_data.section_rank } else { None },
        "subject_marks": subject_marks,
        "school_name": marksheet_data.school_name,
        "principal_remarks": marksheet_data.principal_remarks,
        "include_photo": req.include_photo.unwrap_or(true),
    }));

    Ok(Json(response))
}

// ============================================================================
// 4. ID Card PDF
// ============================================================================

/// ID Card PDF request
#[derive(Debug, Clone, Deserialize)]
pub struct GenerateIdCardRequest {
    pub person_type: String, // "student" or "staff"
    pub person_id: Uuid,
    pub template_id: Option<Uuid>,
    pub include_qr: Option<bool>,
    pub include_barcode: Option<bool>,
}

/// ID Card data structure
#[derive(Debug, Clone, Serialize)]
pub struct IdCardData {
    pub card_number: String,
    pub holder_type: String,
    pub holder_name: String,
    pub id_number: String, // admission_number or employee_id
    pub photo_url: Option<String>,
    pub class_or_department: Option<String>,
    pub section_or_designation: Option<String>,
    pub roll_number: Option<String>,
    pub blood_group: Option<String>,
    pub date_of_birth: Option<NaiveDate>,
    pub valid_from: NaiveDate,
    pub valid_until: NaiveDate,
    pub barcode_data: Option<String>,
    pub qr_code_data: Option<String>,
    pub emergency_contact: Option<String>,
    pub school_name: String,
    pub school_address: Option<String>,
    pub school_phone: Option<String>,
    pub school_email: Option<String>,
    pub school_logo_url: Option<String>,
    pub template_html: Option<String>,
    pub template_css: Option<String>,
}

/// Generate student/staff ID card PDF
/// POST /api/v1/pdfs/id-card/:student_id
pub async fn generate_id_card_pdf(
    State(state): State<Arc<AppState>>,
    Path(person_id): Path<Uuid>,
    Query(params): Query<GenerateIdCardRequest>,
) -> Result<Json<PdfGenerationResponse>, StatusCode> {
    let id_card_data = if params.person_type == "student" {
        // Fetch student ID card data
        let data: StudentIdCardRow = sqlx::query_as(
            r#"
            SELECT 
                s.full_name as holder_name,
                s.admission_number as id_number,
                s.photo_url,
                c.name as class_name,
                sec.name as section_name,
                s.roll_number,
                s.blood_group,
                s.date_of_birth,
                sch.name as school_name,
                sch.address as school_address,
                sch.phone as school_phone,
                sch.email as school_email,
                sch.logo_url as school_logo_url,
                p.phone as emergency_contact
            FROM students s
            LEFT JOIN classes c ON s.class_id = c.id
            LEFT JOIN sections sec ON s.section_id = sec.id
            JOIN saas_schools sch ON s.school_id = sch.id
            LEFT JOIN student_parents sp ON s.id = sp.student_id AND sp.is_primary_contact = true
            LEFT JOIN parents p ON sp.parent_id = p.id
            WHERE s.id = $1
            "#,
        )
        .bind(person_id)
        .fetch_optional(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
        .ok_or(StatusCode::NOT_FOUND)?;

        IdCardData {
            card_number: format!("STU-{}", data.id_number),
            holder_type: "student".to_string(),
            holder_name: data.holder_name,
            id_number: data.id_number,
            photo_url: data.photo_url,
            class_or_department: data.class_name,
            section_or_designation: data.section_name,
            roll_number: data.roll_number,
            blood_group: data.blood_group,
            date_of_birth: data.date_of_birth,
            valid_from: Utc::now().date_naive(),
            valid_until: Utc::now().date_naive() + chrono::Duration::days(365),
            barcode_data: Some(format!("STU{}", Uuid::new_v4().as_simple())),
            qr_code_data: Some(format!("https://verify.kynex.school/student/{}", person_id)),
            emergency_contact: data.emergency_contact,
            school_name: data.school_name,
            school_address: data.school_address,
            school_phone: data.school_phone,
            school_email: data.school_email,
            school_logo_url: data.school_logo_url,
            template_html: None,
            template_css: None,
        }
    } else {
        // Fetch staff ID card data
        let data: StaffIdCardRow = sqlx::query_as(
            r#"
            SELECT 
                s.full_name as holder_name,
                s.employee_id as id_number,
                s.photo_url,
                d.name as department_name,
                des.name as designation_name,
                s.blood_group,
                s.joining_date,
                s.phone as contact_phone,
                sch.name as school_name,
                sch.address as school_address,
                sch.phone as school_phone,
                sch.email as school_email,
                sch.logo_url as school_logo_url
            FROM staff s
            LEFT JOIN departments d ON s.department_id = d.id
            LEFT JOIN designations des ON s.designation_id = des.id
            JOIN saas_schools sch ON s.school_id = sch.id
            WHERE s.id = $1
            "#,
        )
        .bind(person_id)
        .fetch_optional(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
        .ok_or(StatusCode::NOT_FOUND)?;

        IdCardData {
            card_number: format!("STF-{}", data.id_number),
            holder_type: "staff".to_string(),
            holder_name: data.holder_name,
            id_number: data.id_number,
            photo_url: data.photo_url,
            class_or_department: data.department_name,
            section_or_designation: data.designation_name,
            roll_number: None,
            blood_group: data.blood_group,
            date_of_birth: None,
            valid_from: Utc::now().date_naive(),
            valid_until: Utc::now().date_naive() + chrono::Duration::days(365 * 2), // 2 years for staff
            barcode_data: Some(format!("STF{}", Uuid::new_v4().as_simple())),
            qr_code_data: Some(format!("https://verify.kynex.school/staff/{}", person_id)),
            emergency_contact: data.contact_phone,
            school_name: data.school_name,
            school_address: data.school_address,
            school_phone: data.school_phone,
            school_email: data.school_email,
            school_logo_url: data.school_logo_url,
            template_html: None,
            template_css: None,
        }
    };

    let file_name = format!("id_card_{}_{}.pdf", 
        id_card_data.id_number.to_lowercase(),
        Utc::now().format("%Y%m%d")
    );
    
    let mut response = placeholder_pdf_response(&file_name);
    
    response.metadata = Some(serde_json::json!({
        "pdf_generation": "pending",
        "card_number": id_card_data.card_number,
        "holder_type": id_card_data.holder_type,
        "holder_name": id_card_data.holder_name,
        "id_number": id_card_data.id_number,
        "class_or_department": id_card_data.class_or_department,
        "section_or_designation": id_card_data.section_or_designation,
        "valid_from": id_card_data.valid_from,
        "valid_until": id_card_data.valid_until,
        "barcode_data": if params.include_barcode.unwrap_or(true) { id_card_data.barcode_data } else { None },
        "qr_code_data": if params.include_qr.unwrap_or(true) { id_card_data.qr_code_data } else { None },
        "school_name": id_card_data.school_name,
        "card_dimensions": {
            "width": "85.6mm",  // Standard CR80 card size
            "height": "54mm",
            "orientation": "landscape"
        },
    }));

    Ok(Json(response))
}

#[derive(Debug, Clone, FromRow)]
pub struct StudentIdCardRow {
    pub holder_name: String,
    pub id_number: String,
    pub photo_url: Option<String>,
    pub class_name: Option<String>,
    pub section_name: Option<String>,
    pub roll_number: Option<String>,
    pub blood_group: Option<String>,
    pub date_of_birth: Option<NaiveDate>,
    pub school_name: String,
    pub school_address: Option<String>,
    pub school_phone: Option<String>,
    pub school_email: Option<String>,
    pub school_logo_url: Option<String>,
    pub emergency_contact: Option<String>,
}

#[derive(Debug, Clone, FromRow)]
pub struct StaffIdCardRow {
    pub holder_name: String,
    pub id_number: String,
    pub photo_url: Option<String>,
    pub department_name: Option<String>,
    pub designation_name: Option<String>,
    pub blood_group: Option<String>,
    pub joining_date: Option<NaiveDate>,
    pub contact_phone: Option<String>,
    pub school_name: String,
    pub school_address: Option<String>,
    pub school_phone: Option<String>,
    pub school_email: Option<String>,
    pub school_logo_url: Option<String>,
}

// ============================================================================
// 5. Certificate PDF
// ============================================================================

/// Certificate PDF request
#[derive(Debug, Clone, Deserialize)]
pub struct GenerateCertificateRequest {
    pub issue_id: Uuid,
    pub include_signatures: Option<bool>,
    pub include_seal: Option<bool>,
}

/// Certificate data structure
#[derive(Debug, Clone, Serialize, FromRow)]
pub struct CertificateData {
    pub certificate_number: String,
    pub template_name: String,
    pub template_html: String,
    pub css_styles: Option<String>,
    pub certificate_type: String,
    pub recipient_type: String,
    pub recipient_name: String,
    pub recipient_id: String, // admission_number or employee_id
    pub issue_date: NaiveDate,
    pub valid_from: Option<NaiveDate>,
    pub valid_until: Option<NaiveDate>,
    pub variables_data: serde_json::Value,
    pub purpose: Option<String>,
    pub header_image_url: Option<String>,
    pub footer_image_url: Option<String>,
    pub watermark_image_url: Option<String>,
    pub school_name: String,
    pub school_address: Option<String>,
    pub school_phone: Option<String>,
    pub school_email: Option<String>,
    pub school_logo_url: Option<String>,
    pub principal_name: Option<String>,
    pub principal_signature_url: Option<String>,
}

/// Generate certificate PDF (completion, merit, etc.)
/// POST /api/v1/pdfs/certificate/:issue_id
pub async fn generate_certificate_pdf(
    State(state): State<Arc<AppState>>,
    Path(issue_id): Path<Uuid>,
    Query(params): Query<GenerateCertificateRequest>,
) -> Result<Json<PdfGenerationResponse>, StatusCode> {
    // Fetch certificate data
    let cert_data: CertificateData = sqlx::query_as(
        r#"
        SELECT 
            ci.certificate_number,
            ct.template_name,
            ct.template_html,
            ct.css_styles,
            ct.certificate_type,
            ci.recipient_type,
            CASE 
                WHEN ci.recipient_type = 'student' THEN s.full_name
                WHEN ci.recipient_type = 'staff' THEN st.full_name
                ELSE 'Unknown'
            END as recipient_name,
            CASE 
                WHEN ci.recipient_type = 'student' THEN s.admission_number
                WHEN ci.recipient_type = 'staff' THEN st.employee_id
                ELSE ''
            END as recipient_id,
            ci.issue_date,
            ci.valid_from,
            ci.valid_until,
            ci.variables_data,
            ci.purpose,
            ct.header_image_url,
            ct.footer_image_url,
            ct.watermark_image_url,
            sch.name as school_name,
            sch.address as school_address,
            sch.phone as school_phone,
            sch.email as school_email,
            sch.logo_url as school_logo_url,
            sch.principal_name,
            sch.principal_signature_url
        FROM certificate_issues ci
        JOIN certificate_templates ct ON ci.template_id = ct.id
        LEFT JOIN students s ON ci.recipient_type = 'student' AND ci.recipient_id = s.id
        LEFT JOIN staff st ON ci.recipient_type = 'staff' AND ci.recipient_id = st.id
        JOIN saas_schools sch ON ci.school_id = sch.id
        WHERE ci.id = $1 AND ci.status = 'active'
        "#,
    )
    .bind(issue_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    let file_name = format!("certificate_{}_{}.pdf", 
        cert_data.certificate_number.to_lowercase().replace("-", "_"),
        Utc::now().format("%Y%m%d")
    );
    
    let mut response = placeholder_pdf_response(&file_name);
    
    response.metadata = Some(serde_json::json!({
        "pdf_generation": "pending",
        "certificate_number": cert_data.certificate_number,
        "template_name": cert_data.template_name,
        "certificate_type": cert_data.certificate_type,
        "recipient_type": cert_data.recipient_type,
        "recipient_name": cert_data.recipient_name,
        "recipient_id": cert_data.recipient_id,
        "issue_date": cert_data.issue_date,
        "valid_from": cert_data.valid_from,
        "valid_until": cert_data.valid_until,
        "variables_data": cert_data.variables_data,
        "purpose": cert_data.purpose,
        "school_name": cert_data.school_name,
        "principal_name": cert_data.principal_name,
        "include_signatures": params.include_signatures.unwrap_or(true),
        "include_seal": params.include_seal.unwrap_or(true),
        "paper_size": "A4",
        "orientation": "landscape",
    }));

    Ok(Json(response))
}

// ============================================================================
// 6. Admit Card PDF
// ============================================================================

/// Admit Card PDF request
#[derive(Debug, Clone, Deserialize)]
pub struct GenerateAdmitCardRequest {
    pub admit_card_id: Uuid,
    pub include_photo: Option<bool>,
    pub include_instructions: Option<bool>,
}

/// Admit card data structure
#[derive(Debug, Clone, Serialize, FromRow)]
pub struct AdmitCardData {
    pub card_number: String,
    pub student_name: String,
    pub admission_number: String,
    pub roll_number: Option<String>,
    pub photo_url: Option<String>,
    pub class_name: String,
    pub section_name: Option<String>,
    pub exam_name: String,
    pub exam_code: Option<String>,
    pub exam_start_date: NaiveDate,
    pub exam_end_date: NaiveDate,
    pub exam_center: Option<String>,
    pub room_number: Option<String>,
    pub seat_number: Option<String>,
    pub school_name: String,
    pub school_address: Option<String>,
    pub school_phone: Option<String>,
    pub school_email: Option<String>,
    pub school_logo_url: Option<String>,
    pub principal_signature_url: Option<String>,
}

/// Exam schedule for admit card
#[derive(Debug, Clone, Serialize, FromRow)]
pub struct ExamScheduleRow {
    pub subject_name: String,
    pub subject_code: Option<String>,
    pub exam_date: NaiveDate,
    pub start_time: chrono::NaiveTime,
    pub end_time: chrono::NaiveTime,
    pub room_number: Option<String>,
}

/// Generate exam admit card PDF
/// POST /api/v1/pdfs/admit-card/:admit_card_id
pub async fn generate_admit_card_pdf(
    State(state): State<Arc<AppState>>,
    Path(admit_card_id): Path<Uuid>,
    Query(params): Query<GenerateAdmitCardRequest>,
) -> Result<Json<PdfGenerationResponse>, StatusCode> {
    // Fetch admit card data
    let admit_card: AdmitCardData = sqlx::query_as(
        r#"
        SELECT 
            ac.card_number,
            s.full_name as student_name,
            s.admission_number,
            s.roll_number,
            s.photo_url,
            c.name as class_name,
            sec.name as section_name,
            e.name as exam_name,
            e.code as exam_code,
            e.start_date as exam_start_date,
            e.end_date as exam_end_date,
            acn.name as exam_center,
            sa.room_number,
            sa.seat_number,
            sch.name as school_name,
            sch.address as school_address,
            sch.phone as school_phone,
            sch.email as school_email,
            sch.logo_url as school_logo_url,
            sch.principal_signature_url
        FROM admit_cards ac
        JOIN students s ON ac.student_id = s.id
        JOIN classes c ON s.class_id = c.id
        LEFT JOIN sections sec ON s.section_id = sec.id
        JOIN exams e ON ac.exam_id = e.id
        JOIN saas_schools sch ON ac.school_id = sch.id
        LEFT JOIN exam_centers acn ON ac.center_id = acn.id
        LEFT JOIN seat_allocations sa ON ac.student_id = sa.student_id AND sa.exam_id = ac.exam_id
        WHERE ac.id = $1 AND ac.status = 'active'
        "#,
    )
    .bind(admit_card_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    // Fetch exam schedule
    let exam_schedule: Vec<ExamScheduleRow> = sqlx::query_as(
        r#"
        SELECT 
            sub.name as subject_name,
            sub.code as subject_code,
            es.exam_date,
            es.start_time,
            es.end_time,
            es.room_number
        FROM exam_schedules es
        JOIN subjects sub ON es.subject_id = sub.id
        JOIN admit_cards ac ON es.exam_id = ac.exam_id AND es.class_id = (
            SELECT class_id FROM students WHERE id = ac.student_id
        )
        WHERE ac.id = $1
        ORDER BY es.exam_date, es.start_time
        "#,
    )
    .bind(admit_card_id)
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    let file_name = format!("admit_card_{}_{}.pdf", 
        admit_card.admission_number,
        admit_card.exam_name.replace(" ", "_").to_lowercase()
    );
    
    let mut response = placeholder_pdf_response(&file_name);
    
    response.metadata = Some(serde_json::json!({
        "pdf_generation": "pending",
        "card_number": admit_card.card_number,
        "student_name": admit_card.student_name,
        "admission_number": admit_card.admission_number,
        "roll_number": admit_card.roll_number,
        "class": admit_card.class_name,
        "section": admit_card.section_name,
        "exam_name": admit_card.exam_name,
        "exam_period": format!("{} to {}", admit_card.exam_start_date, admit_card.exam_end_date),
        "exam_center": admit_card.exam_center,
        "room_number": admit_card.room_number,
        "seat_number": admit_card.seat_number,
        "exam_schedule": exam_schedule,
        "school_name": admit_card.school_name,
        "include_photo": params.include_photo.unwrap_or(true),
        "include_instructions": params.include_instructions.unwrap_or(true),
        "standard_instructions": [
            "Students must carry this admit card to the examination hall.",
            "Students should arrive at the examination center 30 minutes before the exam.",
            "No electronic devices are allowed in the examination hall.",
            "Students must bring their own stationery.",
            "Any form of malpractice will lead to disqualification."
        ],
    }));

    Ok(Json(response))
}

// ============================================================================
// 7. Invoice PDF (SaaS Billing)
// ============================================================================

/// Invoice PDF request
#[derive(Debug, Clone, Deserialize)]
pub struct GenerateInvoiceRequest {
    pub invoice_id: Uuid,
    pub include_payment_instructions: Option<bool>,
    pub include_tax_breakdown: Option<bool>,
}

/// Invoice data structure
#[derive(Debug, Clone, Serialize, FromRow)]
pub struct InvoiceData {
    pub invoice_number: String,
    pub issue_date: NaiveDate,
    pub due_date: NaiveDate,
    pub status: String,
    pub subtotal: Decimal,
    pub tax_amount: Decimal,
    pub total_amount: Decimal,
    pub amount_paid: Decimal,
    pub balance_due: Decimal,
    pub notes: Option<String>,
    pub school_name: String,
    pub school_subdomain: String,
    pub school_email: String,
    pub school_phone: Option<String>,
    pub school_address: Option<String>,
    pub billing_email: Option<String>,
    pub billing_address: Option<String>,
    pub plan_name: String,
    pub billing_cycle: String,
    pub period_start: NaiveDate,
    pub period_end: NaiveDate,
}

/// Invoice line item
#[derive(Debug, Clone, Serialize, FromRow)]
pub struct InvoiceLineItem {
    pub description: String,
    pub quantity: i32,
    pub unit_price: Decimal,
    pub total_price: Decimal,
}

/// Generate invoice PDF for SaaS billing
/// POST /api/v1/pdfs/invoice/:invoice_id
pub async fn generate_invoice_pdf(
    State(state): State<Arc<AppState>>,
    Path(invoice_id): Path<Uuid>,
    Query(params): Query<GenerateInvoiceRequest>,
) -> Result<Json<PdfGenerationResponse>, StatusCode> {
    // Fetch invoice data
    let invoice: InvoiceData = sqlx::query_as(
        r#"
        SELECT 
            i.invoice_number,
            i.issue_date,
            i.due_date,
            i.status::text as status,
            i.subtotal,
            i.tax_amount,
            i.total_amount,
            i.amount_paid,
            i.balance_due,
            i.notes,
            sch.name as school_name,
            sch.subdomain as school_subdomain,
            sch.email as school_email,
            sch.phone as school_phone,
            sch.address as school_address,
            sch.billing_email,
            sch.billing_address,
            sp.name as plan_name,
            sch.billing_cycle::text as billing_cycle,
            i.period_start,
            i.period_end
        FROM saas_invoices i
        JOIN saas_schools sch ON i.school_id = sch.id
        JOIN saas_plans sp ON sch.plan_id = sp.id
        WHERE i.id = $1
        "#,
    )
    .bind(invoice_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    // Fetch invoice line items
    let line_items: Vec<InvoiceLineItem> = sqlx::query_as(
        r#"
        SELECT 
            description,
            quantity,
            unit_price,
            total_price
        FROM invoice_line_items
        WHERE invoice_id = $1
        ORDER BY id
        "#,
    )
    .bind(invoice_id)
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    let file_name = format!("invoice_{}_{}.pdf", 
        invoice.invoice_number.to_lowercase().replace("-", "_"),
        Utc::now().format("%Y%m%d")
    );
    
    let mut response = placeholder_pdf_response(&file_name);
    
    response.metadata = Some(serde_json::json!({
        "pdf_generation": "pending",
        "invoice_number": invoice.invoice_number,
        "issue_date": invoice.issue_date,
        "due_date": invoice.due_date,
        "status": invoice.status,
        "kynex_logo": "https://kynex.school/assets/logo.png",
        "kynex_address": "Kynex Technologies Pvt. Ltd., Tech Park, Bangalore, India",
        "kynex_email": "billing@kynex.school",
        "kynex_phone": "+91-80-XXXX-XXXX",
        "bill_to": {
            "school_name": invoice.school_name,
            "subdomain": invoice.school_subdomain,
            "email": invoice.billing_email.as_ref().unwrap_or(&invoice.school_email),
            "address": invoice.billing_address.as_ref().or(invoice.school_address.as_ref()),
        },
        "line_items": line_items,
        "subtotal": invoice.subtotal,
        "tax_amount": if params.include_tax_breakdown.unwrap_or(true) { Some(invoice.tax_amount) } else { None },
        "total_amount": invoice.total_amount,
        "amount_paid": invoice.amount_paid,
        "balance_due": invoice.balance_due,
        "plan_name": invoice.plan_name,
        "billing_cycle": invoice.billing_cycle,
        "period": format!("{} to {}", invoice.period_start, invoice.period_end),
        "notes": invoice.notes,
        "payment_instructions": if params.include_payment_instructions.unwrap_or(true) {
            Some(serde_json::json!({
                "bank_transfer": "Account Name: Kynex Technologies Pvt. Ltd.\nBank: HDFC Bank\nAccount: 5XXXXXXXXXXX\nIFSC: HDFC0000XXX",
                "online_payment": "Pay online at https://kynex.school/billing",
                "upi": "kynex@upi"
            }))
        } else { None::<serde_json::Value> },
    }));

    Ok(Json(response))
}

// ============================================================================
// Batch PDF Generation
// ============================================================================

/// Batch PDF generation request
#[derive(Debug, Clone, Deserialize)]
pub struct BatchGeneratePdfRequest {
    pub pdf_type: String, // "marksheet", "admit_card", "certificate", "id_card"
    pub ids: Vec<Uuid>,
}

/// Batch PDF generation response
#[derive(Debug, Clone, Serialize)]
pub struct BatchGeneratePdfResponse {
    pub total: usize,
    pub successful: usize,
    pub failed: usize,
    pub results: Vec<BatchPdfResult>,
}

#[derive(Debug, Clone, Serialize)]
pub struct BatchPdfResult {
    pub id: Uuid,
    pub success: bool,
    pub file_name: Option<String>,
    pub error: Option<String>,
}

/// Batch generate PDFs
/// POST /api/v1/pdfs/batch-generate
pub async fn batch_generate_pdfs(
    State(_state): State<Arc<AppState>>,
    Json(req): Json<BatchGeneratePdfRequest>,
) -> Result<Json<BatchGeneratePdfResponse>, StatusCode> {
    // For now, return placeholder results
    let results: Vec<BatchPdfResult> = req
        .ids
        .iter()
        .map(|id| BatchPdfResult {
            id: *id,
            success: true,
            file_name: Some(format!("{}_{}.pdf", req.pdf_type, id)),
            error: None,
        })
        .collect();

    let total = results.len();
    let successful = results.iter().filter(|r| r.success).count();
    let failed = total - successful;

    Ok(Json(BatchGeneratePdfResponse {
        total,
        successful,
        failed,
        results,
    }))
}

// ============================================================================
// PDF Template Management
// ============================================================================

/// List available PDF templates
/// GET /api/v1/pdfs/templates
pub async fn list_pdf_templates(
    State(_state): State<Arc<AppState>>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let templates = serde_json::json!({
        "templates": [
            {
                "id": "fee_receipt_default",
                "name": "Default Fee Receipt",
                "type": "fee_receipt",
                "description": "Standard fee receipt template with school header"
            },
            {
                "id": "payslip_default",
                "name": "Default Payslip",
                "type": "payslip",
                "description": "Standard payslip with earnings and deductions breakdown"
            },
            {
                "id": "marksheet_board",
                "name": "Board Style Marksheet",
                "type": "marksheet",
                "description": "Board examination style marksheet"
            },
            {
                "id": "id_card_standard",
                "name": "Standard ID Card",
                "type": "id_card",
                "description": "CR80 standard size ID card"
            },
            {
                "id": "certificate_landscape",
                "name": "Landscape Certificate",
                "type": "certificate",
                "description": "A4 landscape certificate with decorative border"
            },
            {
                "id": "admit_card_default",
                "name": "Default Admit Card",
                "type": "admit_card",
                "description": "Exam admit card with schedule"
            },
            {
                "id": "invoice_professional",
                "name": "Professional Invoice",
                "type": "invoice",
                "description": "Professional SaaS billing invoice"
            }
        ]
    });

    Ok(Json(templates))
}

/// Get PDF generation status
/// GET /api/v1/pdfs/status
pub async fn get_pdf_generation_status() -> Result<Json<serde_json::Value>, StatusCode> {
    Ok(Json(serde_json::json!({
        "status": "operational",
        "pdf_engine": "placeholder",
        "supported_formats": ["pdf"],
        "queued_jobs": 0,
        "generation_mode": "placeholder - printpdf integration pending"
    })))
}
