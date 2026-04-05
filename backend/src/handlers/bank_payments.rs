//! Bank Payment Verification Handlers
//!
//! These endpoints handle the bank payment workflow:
//! - Students/Parents submit bank payment receipts
//! - Admin/Bursar verifies bank payments
//! - Fee invoices are updated upon verification

use axum::{
    extract::{Path, Query, State},
    http::StatusCode,
    Extension, Json,
};
use chrono::{NaiveDate, Utc};
use serde::{Deserialize, Serialize};
use sqlx::{FromRow, Row};
use std::sync::Arc;
use uuid::Uuid;
use validator::Validate;

use crate::{
    models::Decimal,
    AppState,
};
use crate::middleware::auth::AuthUser;

// ============================================================================
// Models
// ============================================================================

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct BankPayment {
    pub id: Uuid,
    pub school_id: Uuid,
    pub student_id: Uuid,
    pub invoice_id: Uuid,
    pub amount: Decimal,
    pub bank_name: String,
    pub branch_name: Option<String>,
    pub transaction_date: NaiveDate,
    pub transaction_reference: String,
    pub receipt_image_url: Option<String>,
    pub status: String, // 'pending', 'verified', 'rejected'
    pub verified_by: Option<Uuid>,
    pub verified_at: Option<chrono::DateTime<Utc>>,
    pub remarks: Option<String>,
    pub rejection_reason: Option<String>,
    pub created_at: chrono::DateTime<Utc>,
    pub updated_at: chrono::DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct BankPaymentDetail {
    pub id: Uuid,
    pub student_id: Uuid,
    pub student_name: String,
    pub admission_number: String,
    pub class_name: String,
    pub section_name: Option<String>,
    pub invoice_id: Uuid,
    pub invoice_number: String,
    pub invoice_amount: Decimal,
    pub amount_paid: Decimal,
    pub amount: Decimal,
    pub bank_name: String,
    pub branch_name: Option<String>,
    pub transaction_date: NaiveDate,
    pub transaction_reference: String,
    pub receipt_image_url: Option<String>,
    pub status: String,
    pub submitted_by: Option<String>,
    pub submitted_at: chrono::DateTime<Utc>,
    pub verified_at: Option<chrono::DateTime<Utc>>,
    pub verified_by_name: Option<String>,
    pub remarks: Option<String>,
    pub rejection_reason: Option<String>,
}

#[derive(Debug, Clone, Serialize)]
pub struct BankPaymentStats {
    pub total_pending: i64,
    pub pending_amount: Option<Decimal>,
    pub approved_today: i64,
    pub approved_today_amount: Option<Decimal>,
    pub rejected_today: i64,
    pub rejected_today_amount: Option<Decimal>,
}

// ============================================================================
// Request Models
// ============================================================================

#[derive(Debug, Deserialize, Validate)]
pub struct SubmitBankPaymentRequest {
    #[validate(length(min = 1))]
    pub student_id: String,
    #[validate(length(min = 1))]
    pub invoice_id: String,
    #[validate(range(min = 0.01))]
    pub amount: f64,
    #[validate(length(min = 1))]
    pub bank_name: String,
    pub branch_name: Option<String>,
    pub transaction_date: String, // YYYY-MM-DD format
    #[validate(length(min = 1))]
    pub transaction_reference: String,
    pub receipt_image_url: Option<String>,
}

#[derive(Debug, Deserialize, Validate)]
pub struct VerifyBankPaymentRequest {
    pub verification_status: String, // 'approved' or 'rejected'
    pub remarks: Option<String>,
}

#[derive(Debug, Deserialize, Validate)]
pub struct RejectBankPaymentRequest {
    #[validate(length(min = 1))]
    pub rejection_reason: String,
    pub remarks: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct BulkVerifyRequest {
    pub payment_ids: Vec<Uuid>,
    pub verification_status: String, // 'approved' or 'rejected'
    pub remarks: Option<String>,
    pub rejection_reason: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct BankPaymentQuery {
    pub status: Option<String>,
    pub bank: Option<String>,
    pub date_from: Option<NaiveDate>,
    pub date_to: Option<NaiveDate>,
    pub student_id: Option<String>,
    pub page: Option<i32>,
    pub limit: Option<i32>,
}

#[derive(Debug, Deserialize)]
pub struct BankPaymentHistoryQuery {
    pub page: Option<i32>,
    pub limit: Option<i32>,
}

#[derive(Debug, Serialize)]
pub struct BulkVerifyResponse {
    pub processed: usize,
    pub approved: i64,
    pub rejected: i64,
    pub failed: Vec<FailedVerification>,
}

#[derive(Debug, Serialize)]
pub struct FailedVerification {
    pub payment_id: Uuid,
    pub reason: String,
}

// ============================================================================
// Student/Parent: Submit Bank Payment
// ============================================================================

/// POST /api/v1/bank-payments
/// Student/Parent submits bank payment receipt
pub async fn submit_bank_payment(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(req): Json<SubmitBankPaymentRequest>,
) -> Result<(StatusCode, Json<BankPayment>), StatusCode> {
    req.validate().map_err(|_| StatusCode::BAD_REQUEST)?;

    let tenant_id = Uuid::parse_str(&auth.tenant_id).map_err(|_| StatusCode::BAD_REQUEST)?;
    let student_id = Uuid::parse_str(&req.student_id).map_err(|_| StatusCode::BAD_REQUEST)?;
    let invoice_id = Uuid::parse_str(&req.invoice_id).map_err(|_| StatusCode::BAD_REQUEST)?;
    let amount = Decimal::try_from(req.amount).map_err(|_| StatusCode::BAD_REQUEST)?;
    
    let transaction_date = NaiveDate::parse_from_str(&req.transaction_date, "%Y-%m-%d")
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    // Verify the invoice exists and belongs to the student
    let invoice_row = sqlx::query(r#"
        SELECT id, total_amount as total, status FROM saas_invoices 
        WHERE id = $1 AND school_id = $2
        "#).bind(invoice_id).bind(student_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    // Check if invoice is still pending or partially paid
    let invoice_status: String = invoice_row.try_get("status").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    if invoice_status != "pending" && invoice_status != "partial" {
        return Err(StatusCode::BAD_REQUEST);
    }

    // Check if there's already a pending payment for this invoice
    let existing_pending: Option<bool> = sqlx::query_scalar(
        r#"
        SELECT EXISTS(
            SELECT 1 FROM bank_payments 
            WHERE invoice_id = $1 AND status = 'pending'
        )
        "#
    )
    .bind(invoice_id)
    .fetch_one(&state.db)
    .await
    .unwrap_or(Some(false));

    if existing_pending.unwrap_or(false) {
        return Err(StatusCode::CONFLICT);
    }

    // Create bank payment record
    let payment_result = sqlx::query(
        r#"
        INSERT INTO bank_payments (
            school_id, student_id, invoice_id, amount, bank_name, branch_name,
            transaction_date, transaction_reference, receipt_image_url, status, created_at, updated_at
        ) VALUES (
            (SELECT id FROM saas_schools LIMIT 1), $1, $2, $3, $4, $5, $6, $7, $8, 'pending', NOW(), NOW()
        )
        RETURNING id, school_id, student_id, invoice_id, amount, bank_name, branch_name,
                  transaction_date, transaction_reference, receipt_image_url, status, 
                  verified_by, verified_at, remarks, rejection_reason, created_at, updated_at
        "#
    )
    .bind(student_id)
    .bind(invoice_id)
    .bind(amount)
    .bind(&req.bank_name)
    .bind(&req.branch_name)
    .bind(transaction_date)
    .bind(&req.transaction_reference)
    .bind(&req.receipt_image_url)
    .fetch_one(&state.db)
    .await;

    let row = payment_result.map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    let payment = BankPayment {
        id: row.try_get("id").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?,
        school_id: row.try_get("school_id").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?,
        student_id: row.try_get("student_id").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?,
        invoice_id: row.try_get("invoice_id").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?,
        amount: row.try_get("amount").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?,
        bank_name: row.try_get("bank_name").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?,
        branch_name: row.try_get("branch_name").ok(),
        transaction_date: row.try_get("transaction_date").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?,
        transaction_reference: row.try_get("transaction_reference").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?,
        receipt_image_url: row.try_get("receipt_image_url").ok(),
        status: row.try_get("status").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?,
        verified_by: row.try_get("verified_by").ok(),
        verified_at: row.try_get("verified_at").ok(),
        remarks: row.try_get("remarks").ok(),
        rejection_reason: row.try_get("rejection_reason").ok(),
        created_at: row.try_get("created_at").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?,
        updated_at: row.try_get("updated_at").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?,
    };

    // Send notification to admin/bursar about new pending payment
    // This would trigger a notification in a real implementation

    Ok((StatusCode::CREATED, Json(payment)))
}

// ============================================================================
// Admin/Bursar: List Pending Bank Payments
// ============================================================================

/// GET /api/v1/bank-payments
/// List all pending bank payment verifications (for admin/bursar)
pub async fn list_pending_bank_payments(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Query(query): Query<BankPaymentQuery>,
) -> Result<Json<Vec<BankPaymentDetail>>, StatusCode> {
    // Check if user has appropriate role
    let allowed_roles = ["super_admin", "admin", "bursar"];
    if !allowed_roles.contains(&auth.role.as_str()) {
        return Err(StatusCode::FORBIDDEN);
    }

    let tenant_id = Uuid::parse_str(&auth.tenant_id).map_err(|_| StatusCode::BAD_REQUEST)?;
    let limit = query.limit.unwrap_or(50).min(100);
    let offset = ((query.page.unwrap_or(1) - 1) * limit) as i64;

    let payments = sqlx::query_as::<_, BankPaymentDetail>(
        r#"
        SELECT 
            bp.id,
            bp.student_id,
            s.full_name as student_name,
            s.admission_number,
            c.name as class_name,
            sec.name as section_name,
            bp.invoice_id,
            i.invoice_number,
            i.total as invoice_amount,
            COALESCE(
                (SELECT SUM(amount) FROM payments WHERE invoice_id = i.id AND status = 'completed'),
                0
            ) as amount_paid,
            bp.amount,
            bp.bank_name,
            bp.branch_name,
            bp.transaction_date,
            bp.transaction_reference,
            bp.receipt_image_url,
            bp.status,
            u.full_name as submitted_by,
            bp.created_at as submitted_at,
            bp.verified_at,
            v.full_name as verified_by_name,
            bp.remarks,
            bp.rejection_reason
        FROM bank_payments bp
        JOIN students s ON bp.student_id = s.id
        JOIN invoices i ON bp.invoice_id = i.id
        JOIN classes c ON s.class_id = c.id
        LEFT JOIN sections sec ON s.section_id = sec.id
        LEFT JOIN users u ON s.user_id = u.id
        LEFT JOIN users v ON bp.verified_by = v.id
        WHERE i.tenant_id = $1
        AND ($2::text IS NULL OR bp.status = $2)
        AND ($3::text IS NULL OR bp.bank_name ILIKE $3)
        AND ($4::date IS NULL OR bp.transaction_date >= $4)
        AND ($5::date IS NULL OR bp.transaction_date <= $5)
        AND ($6::uuid IS NULL OR bp.student_id = $6)
        ORDER BY bp.created_at DESC
        LIMIT $7 OFFSET $8
        "#
    )
    .bind(tenant_id)
    .bind(query.status.as_deref().unwrap_or("pending"))
    .bind(query.bank.as_ref().map(|b| format!("%{}%", b)))
    .bind(query.date_from)
    .bind(query.date_to)
    .bind(query.student_id.as_ref().and_then(|id| Uuid::parse_str(id).ok()))
    .bind(limit)
    .bind(offset)
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(payments))
}

// ============================================================================
// Admin/Bursar: Verify Bank Payment
// ============================================================================

/// POST /api/v1/bank-payments/:id/verify
/// Admin verifies a bank payment and creates actual fee payment
pub async fn verify_bank_payment(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
    Json(req): Json<VerifyBankPaymentRequest>,
) -> Result<Json<BankPayment>, StatusCode> {
    // Check if user has appropriate role
    let allowed_roles = ["super_admin", "admin", "bursar"];
    if !allowed_roles.contains(&auth.role.as_str()) {
        return Err(StatusCode::FORBIDDEN);
    }

    let tenant_id = Uuid::parse_str(&auth.tenant_id).map_err(|_| StatusCode::BAD_REQUEST)?;
    let verifier_id = Uuid::parse_str(&auth.user_id).map_err(|_| StatusCode::BAD_REQUEST)?;

    // Get the bank payment record
    let payment_row = sqlx::query("SELECT * FROM bank_payments WHERE id = $1")
        .bind(id)
        .fetch_optional(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    
    let payment = match payment_row {
        Some(row) => BankPayment {
            id: row.try_get("id").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?,
            school_id: row.try_get("school_id").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?,
            student_id: row.try_get("student_id").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?,
            invoice_id: row.try_get("invoice_id").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?,
            amount: row.try_get("amount").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?,
            bank_name: row.try_get("bank_name").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?,
            branch_name: row.try_get("branch_name").ok(),
            transaction_date: row.try_get("transaction_date").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?,
            transaction_reference: row.try_get("transaction_reference").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?,
            receipt_image_url: row.try_get("receipt_image_url").ok(),
            status: row.try_get("status").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?,
            verified_by: row.try_get("verified_by").ok(),
            verified_at: row.try_get("verified_at").ok(),
            remarks: row.try_get("remarks").ok(),
            rejection_reason: row.try_get("rejection_reason").ok(),
            created_at: row.try_get("created_at").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?,
            updated_at: row.try_get("updated_at").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?,
        },
        None => return Err(StatusCode::NOT_FOUND),
    };

    // Check if already processed
    if payment.status != "pending" {
        return Err(StatusCode::CONFLICT);
    }

    let new_status = match req.verification_status.as_str() {
        "approved" => "verified",
        "rejected" => "rejected",
        _ => return Err(StatusCode::BAD_REQUEST),
    };

    let verified_at = Some(Utc::now());

    // Update bank payment status
    let update_result = sqlx::query(
        r#"
        UPDATE bank_payments SET
            status = $1,
            verified_by = $2,
            verified_at = $3,
            remarks = $4,
            updated_at = NOW()
        WHERE id = $5
        RETURNING id, school_id, student_id, invoice_id, amount, bank_name, branch_name,
                  transaction_date, transaction_reference, receipt_image_url, status, 
                  verified_by, verified_at, remarks, rejection_reason, created_at, updated_at
        "#
    )
    .bind(new_status)
    .bind(verifier_id)
    .bind(verified_at)
    .bind(&req.remarks)
    .bind(id)
    .fetch_one(&state.db)
    .await;

    let row = update_result.map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    let updated_payment = BankPayment {
        id: row.try_get("id").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?,
        school_id: row.try_get("school_id").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?,
        student_id: row.try_get("student_id").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?,
        invoice_id: row.try_get("invoice_id").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?,
        amount: row.try_get("amount").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?,
        bank_name: row.try_get("bank_name").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?,
        branch_name: row.try_get("branch_name").ok(),
        transaction_date: row.try_get("transaction_date").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?,
        transaction_reference: row.try_get("transaction_reference").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?,
        receipt_image_url: row.try_get("receipt_image_url").ok(),
        status: row.try_get("status").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?,
        verified_by: row.try_get("verified_by").ok(),
        verified_at: row.try_get("verified_at").ok(),
        remarks: row.try_get("remarks").ok(),
        rejection_reason: row.try_get("rejection_reason").ok(),
        created_at: row.try_get("created_at").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?,
        updated_at: row.try_get("updated_at").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?,
    };

    // If approved, create actual fee payment and update invoice
    if new_status == "verified" {
        // Get student and invoice details
        let student_info_result = sqlx::query(
            r#"
            SELECT s.school_id, i.id as invoice_id, i.tenant_id, i.total, bp.student_id
            FROM bank_payments bp
            JOIN students s ON bp.student_id = s.id
            JOIN invoices i ON bp.invoice_id = i.id
            WHERE bp.id = $1
            "#
        )
        .bind(id)
        .fetch_one(&state.db)
        .await;

        let student_info = student_info_result.map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

        // Create payment record
        let receipt_no = format!("RCPT-{}", chrono::Utc::now().format("%Y%m%d%H%M%S"));
        let school_id: Uuid = student_info.try_get("school_id").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
        let invoice_id: Uuid = student_info.try_get("invoice_id").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
        let student_id: Uuid = student_info.try_get("student_id").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
        let total: Decimal = student_info.try_get("total").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
        
        sqlx::query(
            r#"
            INSERT INTO fee_collections (
                school_id, receipt_no, student_id, payment_date, payment_mode,
                bank_name, transaction_id, total_amount, collected_by, remarks, created_at, updated_at
            ) VALUES ($1, $2, $3, $4, 'bank_transfer', $5, $6, $7, $8, $9, NOW(), NOW())
            "#
        )
        .bind(school_id)
        .bind(&receipt_no)
        .bind(student_id)
        .bind(payment.transaction_date)
        .bind(&payment.bank_name)
        .bind(&payment.transaction_reference)
        .bind(payment.amount)
        .bind(verifier_id)
        .bind(&req.remarks)
        .execute(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

        // Update invoice status
        let current_paid: Option<Decimal> = sqlx::query_scalar(
            r#"
            SELECT COALESCE(SUM(total_amount), 0) 
            FROM fee_collections 
            WHERE student_id = $1 AND receipt_no = $2
            "#
        )
        .bind(student_id)
        .bind(&receipt_no)
        .fetch_one(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

        let total_paid = current_paid.unwrap_or_else(|| Decimal::from(0));
        let total_due = total;

        let new_status = if total_paid >= total_due {
            "paid"
        } else {
            "partial"
        };

        sqlx::query("UPDATE invoices SET status = $1, paid_at = NOW() WHERE id = $2")
            .bind(new_status)
            .bind(invoice_id)
            .execute(&state.db)
            .await
            .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

        // Send notification to student/parent about successful verification
        // This would trigger a notification in a real implementation
    }

    Ok(Json(updated_payment))
}

// ============================================================================
// Admin/Bursar: Reject Bank Payment
// ============================================================================

/// POST /api/v1/bank-payments/:id/reject
/// Reject a bank payment with reason
pub async fn reject_bank_payment(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
    Json(req): Json<RejectBankPaymentRequest>,
) -> Result<Json<BankPayment>, StatusCode> {
    req.validate().map_err(|_| StatusCode::BAD_REQUEST)?;

    // Check if user has appropriate role
    let allowed_roles = ["super_admin", "admin", "bursar"];
    if !allowed_roles.contains(&auth.role.as_str()) {
        return Err(StatusCode::FORBIDDEN);
    }

    let verifier_id = Uuid::parse_str(&auth.user_id).map_err(|_| StatusCode::BAD_REQUEST)?;

    // Get the bank payment record
    let payment_row = sqlx::query("SELECT * FROM bank_payments WHERE id = $1")
        .bind(id)
        .fetch_optional(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    
    let payment = match payment_row {
        Some(row) => BankPayment {
            id: row.try_get("id").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?,
            school_id: row.try_get("school_id").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?,
            student_id: row.try_get("student_id").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?,
            invoice_id: row.try_get("invoice_id").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?,
            amount: row.try_get("amount").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?,
            bank_name: row.try_get("bank_name").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?,
            branch_name: row.try_get("branch_name").ok(),
            transaction_date: row.try_get("transaction_date").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?,
            transaction_reference: row.try_get("transaction_reference").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?,
            receipt_image_url: row.try_get("receipt_image_url").ok(),
            status: row.try_get("status").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?,
            verified_by: row.try_get("verified_by").ok(),
            verified_at: row.try_get("verified_at").ok(),
            remarks: row.try_get("remarks").ok(),
            rejection_reason: row.try_get("rejection_reason").ok(),
            created_at: row.try_get("created_at").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?,
            updated_at: row.try_get("updated_at").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?,
        },
        None => return Err(StatusCode::NOT_FOUND),
    };

    // Check if already processed
    if payment.status != "pending" {
        return Err(StatusCode::CONFLICT);
    }

    // Update bank payment status to rejected
    let update_result = sqlx::query(
        r#"
        UPDATE bank_payments SET
            status = 'rejected',
            verified_by = $1,
            verified_at = NOW(),
            rejection_reason = $2,
            remarks = $3,
            updated_at = NOW()
        WHERE id = $4
        RETURNING id, school_id, student_id, invoice_id, amount, bank_name, branch_name,
                  transaction_date, transaction_reference, receipt_image_url, status, 
                  verified_by, verified_at, remarks, rejection_reason, created_at, updated_at
        "#
    )
    .bind(verifier_id)
    .bind(&req.rejection_reason)
    .bind(&req.remarks)
    .bind(id)
    .fetch_one(&state.db)
    .await;

    let row = update_result.map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    let updated_payment = BankPayment {
        id: row.try_get("id").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?,
        school_id: row.try_get("school_id").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?,
        student_id: row.try_get("student_id").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?,
        invoice_id: row.try_get("invoice_id").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?,
        amount: row.try_get("amount").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?,
        bank_name: row.try_get("bank_name").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?,
        branch_name: row.try_get("branch_name").ok(),
        transaction_date: row.try_get("transaction_date").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?,
        transaction_reference: row.try_get("transaction_reference").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?,
        receipt_image_url: row.try_get("receipt_image_url").ok(),
        status: row.try_get("status").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?,
        verified_by: row.try_get("verified_by").ok(),
        verified_at: row.try_get("verified_at").ok(),
        remarks: row.try_get("remarks").ok(),
        rejection_reason: row.try_get("rejection_reason").ok(),
        created_at: row.try_get("created_at").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?,
        updated_at: row.try_get("updated_at").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?,
    };

    // Send notification to student/parent about rejection
    // This would trigger a notification in a real implementation

    Ok(Json(updated_payment))
}

// ============================================================================
// Get Bank Payment Details
// ============================================================================

/// GET /api/v1/bank-payments/:id
/// Get detailed information about a bank payment including receipt
pub async fn get_bank_payment_details(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
) -> Result<Json<BankPaymentDetail>, StatusCode> {
    let tenant_id = Uuid::parse_str(&auth.tenant_id).map_err(|_| StatusCode::BAD_REQUEST)?;

    let payment = sqlx::query_as::<_, BankPaymentDetail>(
        r#"
        SELECT 
            bp.id,
            bp.student_id,
            s.full_name as student_name,
            s.admission_number,
            c.name as class_name,
            sec.name as section_name,
            bp.invoice_id,
            i.invoice_number,
            i.total as invoice_amount,
            COALESCE(
                (SELECT SUM(amount) FROM payments WHERE invoice_id = i.id AND status = 'completed'),
                0
            ) as amount_paid,
            bp.amount,
            bp.bank_name,
            bp.branch_name,
            bp.transaction_date,
            bp.transaction_reference,
            bp.receipt_image_url,
            bp.status,
            u.full_name as submitted_by,
            bp.created_at as submitted_at,
            bp.verified_at,
            v.full_name as verified_by_name,
            bp.remarks,
            bp.rejection_reason
        FROM bank_payments bp
        JOIN students s ON bp.student_id = s.id
        JOIN invoices i ON bp.invoice_id = i.id
        JOIN classes c ON s.class_id = c.id
        LEFT JOIN sections sec ON s.section_id = sec.id
        LEFT JOIN users u ON s.user_id = u.id
        LEFT JOIN users v ON bp.verified_by = v.id
        WHERE bp.id = $1 AND i.tenant_id = $2
        "#
    )
    .bind(id)
    .bind(tenant_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    Ok(Json(payment))
}

// ============================================================================
// Student/Parent: List Bank Payment History
// ============================================================================

/// GET /api/v1/bank-payments/history
/// Get bank payment history for a student
pub async fn list_bank_payment_history(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Query(query): Query<BankPaymentHistoryQuery>,
) -> Result<Json<Vec<BankPaymentDetail>>, StatusCode> {
    let tenant_id = Uuid::parse_str(&auth.tenant_id).map_err(|_| StatusCode::BAD_REQUEST)?;
    let user_id = Uuid::parse_str(&auth.user_id).map_err(|_| StatusCode::BAD_REQUEST)?;

    let limit = query.limit.unwrap_or(20).min(50);
    let offset = ((query.page.unwrap_or(1) - 1) * limit) as i64;

    // Get student_id from user_id (for student/parent users)
    let student_ids: Vec<Uuid> = sqlx::query_scalar(
        r#"
        SELECT s.id FROM students s
        WHERE s.user_id = $1
        UNION
        SELECT sp.student_id FROM student_parents sp
        JOIN parents p ON sp.parent_id = p.id
        WHERE p.user_id = $1
        "#
    )
    .bind(user_id)
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    if student_ids.is_empty() {
        return Err(StatusCode::FORBIDDEN);
    }

    let payments = sqlx::query_as::<_, BankPaymentDetail>(
        r#"
        SELECT 
            bp.id,
            bp.student_id,
            s.full_name as student_name,
            s.admission_number,
            c.name as class_name,
            sec.name as section_name,
            bp.invoice_id,
            i.invoice_number,
            i.total as invoice_amount,
            COALESCE(
                (SELECT SUM(amount) FROM payments WHERE invoice_id = i.id AND status = 'completed'),
                0
            ) as amount_paid,
            bp.amount,
            bp.bank_name,
            bp.branch_name,
            bp.transaction_date,
            bp.transaction_reference,
            bp.receipt_image_url,
            bp.status,
            u.full_name as submitted_by,
            bp.created_at as submitted_at,
            bp.verified_at,
            v.full_name as verified_by_name,
            bp.remarks,
            bp.rejection_reason
        FROM bank_payments bp
        JOIN students s ON bp.student_id = s.id
        JOIN invoices i ON bp.invoice_id = i.id
        JOIN classes c ON s.class_id = c.id
        LEFT JOIN sections sec ON s.section_id = sec.id
        LEFT JOIN users u ON s.user_id = u.id
        LEFT JOIN users v ON bp.verified_by = v.id
        WHERE bp.student_id = ANY($1) AND i.tenant_id = $2
        ORDER BY bp.created_at DESC
        LIMIT $3 OFFSET $4
        "#
    )
    .bind(&student_ids)
    .bind(tenant_id)
    .bind(limit)
    .bind(offset)
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(payments))
}

// ============================================================================
// Admin/Bursar: Get Bank Payment Stats
// ============================================================================

/// GET /api/v1/bank-payments/stats
/// Get statistics for admin dashboard
pub async fn get_bank_payment_stats(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
) -> Result<Json<BankPaymentStats>, StatusCode> {
    // Check if user has appropriate role
    let allowed_roles = ["super_admin", "admin", "bursar"];
    if !allowed_roles.contains(&auth.role.as_str()) {
        return Err(StatusCode::FORBIDDEN);
    }

    let tenant_id = Uuid::parse_str(&auth.tenant_id).map_err(|_| StatusCode::BAD_REQUEST)?;
    let today = Utc::now().date_naive();

    // Get pending stats
    let pending_stats_result = sqlx::query(
        r#"
        SELECT 
            COUNT(*) as count,
            COALESCE(SUM(bp.amount), 0) as total
        FROM bank_payments bp
        JOIN invoices i ON bp.invoice_id = i.id
        WHERE i.tenant_id = $1 AND bp.status = 'pending'
        "#
    )
    .bind(tenant_id)
    .fetch_one(&state.db)
    .await;

    let pending_stats = pending_stats_result.map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    let pending_count: i64 = pending_stats.try_get("count").unwrap_or(0);
    let pending_total: Option<Decimal> = pending_stats.try_get("total").ok();

    // Get approved today stats
    let approved_stats_result = sqlx::query(
        r#"
        SELECT 
            COUNT(*) as count,
            COALESCE(SUM(bp.amount), 0) as total
        FROM bank_payments bp
        JOIN invoices i ON bp.invoice_id = i.id
        WHERE i.tenant_id = $1 
        AND bp.status = 'verified'
        AND DATE(bp.verified_at) = $2
        "#
    )
    .bind(tenant_id)
    .bind(today)
    .fetch_one(&state.db)
    .await;

    let approved_stats = approved_stats_result.map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    let approved_count: i64 = approved_stats.try_get("count").unwrap_or(0);
    let approved_total: Option<Decimal> = approved_stats.try_get("total").ok();

    // Get rejected today stats
    let rejected_stats_result = sqlx::query(
        r#"
        SELECT 
            COUNT(*) as count,
            COALESCE(SUM(bp.amount), 0) as total
        FROM bank_payments bp
        JOIN invoices i ON bp.invoice_id = i.id
        WHERE i.tenant_id = $1 
        AND bp.status = 'rejected'
        AND DATE(bp.verified_at) = $2
        "#
    )
    .bind(tenant_id)
    .bind(today)
    .fetch_one(&state.db)
    .await;

    let rejected_stats = rejected_stats_result.map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    let rejected_count: i64 = rejected_stats.try_get("count").unwrap_or(0);
    let rejected_total: Option<Decimal> = rejected_stats.try_get("total").ok();

    let stats = BankPaymentStats {
        total_pending: pending_count,
        pending_amount: pending_total,
        approved_today: approved_count,
        approved_today_amount: approved_total,
        rejected_today: rejected_count,
        rejected_today_amount: rejected_total,
    };

    Ok(Json(stats))
}

// ============================================================================
// Admin/Bursar: Bulk Verify Bank Payments
// ============================================================================

/// POST /api/v1/bank-payments/bulk-verify
/// Bulk approve or reject bank payments
pub async fn bulk_verify_bank_payments(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(req): Json<BulkVerifyRequest>,
) -> Result<Json<BulkVerifyResponse>, StatusCode> {
    // Check if user has appropriate role
    let allowed_roles = ["super_admin", "admin", "bursar"];
    if !allowed_roles.contains(&auth.role.as_str()) {
        return Err(StatusCode::FORBIDDEN);
    }

    let tenant_id = Uuid::parse_str(&auth.tenant_id).map_err(|_| StatusCode::BAD_REQUEST)?;
    let verifier_id = Uuid::parse_str(&auth.user_id).map_err(|_| StatusCode::BAD_REQUEST)?;

    let new_status = match req.verification_status.as_str() {
        "approved" => "verified",
        "rejected" => "rejected",
        _ => return Err(StatusCode::BAD_REQUEST),
    };

    let mut approved = 0i64;
    let mut rejected = 0i64;
    let mut failed = Vec::new();

    for payment_id in &req.payment_ids {
        // Verify payment belongs to tenant and is pending
        let payment_exists: Option<bool> = sqlx::query_scalar(
            "SELECT EXISTS(SELECT 1 FROM bank_payments bp JOIN invoices i ON bp.invoice_id = i.id WHERE bp.id = $1 AND i.tenant_id = $2 AND bp.status = 'pending')"
        )
        .bind(payment_id)
        .bind(tenant_id)
        .fetch_one(&state.db)
        .await
        .ok()
        .flatten();

        if !payment_exists.unwrap_or(false) {
            failed.push(FailedVerification {
                payment_id: *payment_id,
                reason: "Payment not found or already processed".to_string(),
            });
            continue;
        }

        // Update payment status
        let result = sqlx::query(
            r#"
            UPDATE bank_payments SET
                status = $1,
                verified_by = $2,
                verified_at = NOW(),
                remarks = $3,
                rejection_reason = $4,
                updated_at = NOW()
            WHERE id = $5
            RETURNING id
            "#
        )
        .bind(new_status)
        .bind(verifier_id)
        .bind(&req.remarks)
        .bind(&req.rejection_reason)
        .bind(payment_id)
        .fetch_one(&state.db)
        .await;

        match result {
            Ok(_) => {
                if new_status == "verified" {
                    approved += 1;
                    // Process the approval (similar to single verify)
                    // This could be refactored to share code with verify_bank_payment
                } else {
                    rejected += 1;
                }
            }
            Err(e) => {
                failed.push(FailedVerification {
                    payment_id: *payment_id,
                    reason: format!("Database error: {}", e),
                });
            }
        }
    }

    Ok(Json(BulkVerifyResponse {
        processed: req.payment_ids.len(),
        approved,
        rejected,
        failed,
    }))
}
