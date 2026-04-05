//! Parent Portal - Fee Management Module
//!
//! Handles fee viewing and payment functionality for parents.

use axum::{
    extract::{Path, Query, State},
    http::StatusCode,
    Json,
};
use chrono::{NaiveDate, NaiveDateTime, Utc};
use serde::{Deserialize, Serialize};
use sqlx::FromRow;
use std::sync::Arc;
use uuid::Uuid;
use crate::models::Decimal;

use crate::AppState;
use crate::middleware::auth::AuthUser;
use sqlx::Row;

/// Child fee summary
#[derive(Debug, Serialize)]
pub struct ChildFeeSummary {
    pub student_id: Uuid,
    pub student_name: String,
    pub class_name: Option<String>,
    pub total_fees: Decimal,
    pub paid_amount: Decimal,
    pub balance: Decimal,
    pub pending_invoices: i64,
}

/// Fee overview for parent
#[derive(Debug, Serialize)]
pub struct ParentFeeOverview {
    pub total_fees: Decimal,
    pub total_paid: Decimal,
    pub outstanding_balance: Decimal,
    pub upcoming_due_date: Option<NaiveDate>,
    pub children_fees: Vec<ChildFeeSummary>,
}

/// Fee invoice detail
#[derive(Debug, Serialize, FromRow)]
pub struct FeeInvoice {
    pub id: Uuid,
    pub student_id: Uuid,
    pub student_name: String,
    pub fee_type: String,
    pub amount: Decimal,
    pub paid_amount: Decimal,
    pub balance: Decimal,
    pub due_date: NaiveDate,
    pub status: String,
    pub fee_month: Option<i32>,
    pub fee_year: Option<i32>,
}

/// Payment history entry
#[derive(Debug, Serialize, FromRow)]
pub struct PaymentHistoryEntry {
    pub id: Uuid,
    pub receipt_no: String,
    pub student_id: Uuid,
    pub student_name: String,
    pub payment_date: NaiveDate,
    pub amount: Decimal,
    pub payment_mode: String,
    pub transaction_id: Option<String>,
    pub status: String,
}

/// Query parameters for fee filtering
#[derive(Debug, Deserialize)]
pub struct FeeFilter {
    pub student_id: Option<Uuid>,
    pub status: Option<String>,
}

/// Get fee overview for all children
pub async fn get_fee_overview(
    State(state): State<Arc<AppState>>,
    axum::Extension(auth_user): axum::Extension<AuthUser>,
) -> Result<Json<ParentFeeOverview>, StatusCode> {
    let user_id = auth_user.user_id.parse::<Uuid>().map_err(|_| StatusCode::BAD_REQUEST)?;
    
    // Get parent_id from user_id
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
    .ok_or(StatusCode::FORBIDDEN)?;

    // Get aggregated fee data
    let overview = sqlx::query(
        "SELECT 
            COALESCE(SUM(sf.amount), 0) as total_fees,
            COALESCE(SUM(sf.paid_amount), 0) as total_paid,
            COALESCE(SUM(sf.due_amount), 0) as outstanding_balance,
            MIN(CASE WHEN sf.due_amount > 0 THEN sf.due_date END) as upcoming_due_date
         FROM student_fees sf
         JOIN student_parents sp ON sf.student_id = sp.student_id
         WHERE sp.parent_id = $1
         AND sf.status IN ('unpaid', 'partial')"
    )
    .bind(parent_id)
    .fetch_one(&state.db)
    .await
    .map_err(|e| {
        tracing::error!("Database error fetching fee overview: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    let total_fees: Decimal = overview.try_get("total_fees").unwrap_or(Decimal::from(0));
    let total_paid: Decimal = overview.try_get("total_paid").unwrap_or(Decimal::from(0));
    let outstanding_balance: Decimal = overview.try_get("outstanding_balance").unwrap_or(Decimal::from(0));
    let upcoming_due_date: Option<NaiveDate> = overview.try_get("upcoming_due_date").ok();

    // Get per-child fee summary
    let children_rows = sqlx::query(
        "SELECT 
            s.id as student_id,
            s.full_name as student_name,
            c.name as class_name,
            COALESCE(SUM(sf.amount), 0) as total_fees,
            COALESCE(SUM(sf.paid_amount), 0) as paid_amount,
            COALESCE(SUM(sf.due_amount), 0) as balance,
            COUNT(CASE WHEN sf.status IN ('unpaid', 'partial') THEN 1 END) as pending_invoices
         FROM students s
         JOIN student_parents sp ON s.id = sp.student_id
         LEFT JOIN classes c ON s.class_id = c.id
         LEFT JOIN student_fees sf ON s.id = sf.student_id
         WHERE sp.parent_id = $1
         GROUP BY s.id, s.full_name, c.name
         ORDER BY s.full_name"
    )
    .bind(parent_id)
    .fetch_all(&state.db)
    .await
    .map_err(|e| {
        tracing::error!("Database error fetching children fees: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    let children_fees: Vec<ChildFeeSummary> = children_rows
        .into_iter()
        .map(|row| ChildFeeSummary {
            student_id: row.try_get("student_id").unwrap_or(Uuid::nil()),
            student_name: row.try_get("student_name").unwrap_or_default(),
            class_name: row.try_get("class_name").ok(),
            total_fees: row.try_get("total_fees").unwrap_or(Decimal::from(0)),
            paid_amount: row.try_get("paid_amount").unwrap_or(Decimal::from(0)),
            balance: row.try_get("balance").unwrap_or(Decimal::from(0)),
            pending_invoices: row.try_get("pending_invoices").unwrap_or(0),
        })
        .collect();

    Ok(Json(ParentFeeOverview {
        total_fees,
        total_paid,
        outstanding_balance,
        upcoming_due_date,
        children_fees,
    }))
}

/// Get fee details for a specific child
pub async fn get_child_fees(
    State(state): State<Arc<AppState>>,
    axum::Extension(auth_user): axum::Extension<AuthUser>,
    Path(student_id): Path<Uuid>,
    Query(params): Query<FeeFilter>,
) -> Result<Json<Vec<FeeInvoice>>, StatusCode> {
    let user_id = auth_user.user_id.parse::<Uuid>().map_err(|_| StatusCode::BAD_REQUEST)?;
    
    // Get parent_id from user_id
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
    .ok_or(StatusCode::FORBIDDEN)?;

    // Verify parent has access to this child
    let has_access: bool = sqlx::query_scalar(
        "SELECT EXISTS(SELECT 1 FROM student_parents WHERE parent_id = $1 AND student_id = $2)"
    )
    .bind(parent_id)
    .bind(student_id)
    .fetch_one(&state.db)
    .await
    .map_err(|e| {
        tracing::error!("Database error checking access: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    if !has_access {
        return Err(StatusCode::FORBIDDEN);
    }

    // Build query
    let mut query = String::from(
        "SELECT 
            sf.id,
            sf.student_id,
            s.full_name as student_name,
            ft.name as fee_type,
            sf.amount,
            sf.paid_amount,
            sf.due_amount as balance,
            sf.due_date,
            sf.status::text as status,
            sf.fee_month,
            sf.fee_year
         FROM student_fees sf
         JOIN students s ON sf.student_id = s.id
         JOIN fee_types ft ON sf.fee_type_id = ft.id
         WHERE sf.student_id = $1"
    );

    if params.status.is_some() {
        query.push_str(" AND sf.status::text = $2");
    }

    query.push_str(" ORDER BY sf.due_date");

    // Execute query
    let mut db_query = sqlx::query_as::<_, FeeInvoice>(&query).bind(student_id);
    
    if let Some(status) = &params.status {
        db_query = db_query.bind(status);
    }

    let invoices = db_query
        .fetch_all(&state.db)
        .await
        .map_err(|e| {
            tracing::error!("Database error fetching fee invoices: {}", e);
            StatusCode::INTERNAL_SERVER_ERROR
        })?;

    Ok(Json(invoices))
}

/// Get payment history
pub async fn get_payment_history(
    State(state): State<Arc<AppState>>,
    axum::Extension(auth_user): axum::Extension<AuthUser>,
    Query(params): Query<FeeFilter>,
) -> Result<Json<Vec<PaymentHistoryEntry>>, StatusCode> {
    let user_id = auth_user.user_id.parse::<Uuid>().map_err(|_| StatusCode::BAD_REQUEST)?;
    
    // Get parent_id from user_id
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
    .ok_or(StatusCode::FORBIDDEN)?;

    // Build query
    let mut query = String::from(
        "SELECT 
            fc.id,
            fc.receipt_no,
            fc.student_id,
            s.full_name as student_name,
            fc.payment_date,
            fc.total_amount as amount,
            fc.payment_mode,
            fc.transaction_id,
            'completed' as status
         FROM fee_collections fc
         JOIN students s ON fc.student_id = s.id
         JOIN student_parents sp ON s.id = sp.student_id
         WHERE sp.parent_id = $1"
    );

    if params.student_id.is_some() {
        query.push_str(" AND fc.student_id = $2");
    }

    query.push_str(" ORDER BY fc.payment_date DESC");

    // Execute query
    let mut db_query = sqlx::query_as::<_, PaymentHistoryEntry>(&query).bind(parent_id);
    
    if let Some(student_id) = &params.student_id {
        db_query = db_query.bind(student_id);
    }

    let payments = db_query
        .fetch_all(&state.db)
        .await
        .map_err(|e| {
            tracing::error!("Database error fetching payment history: {}", e);
            StatusCode::INTERNAL_SERVER_ERROR
        })?;

    Ok(Json(payments))
}

/// Get receipt details
pub async fn get_receipt(
    State(state): State<Arc<AppState>>,
    axum::Extension(auth_user): axum::Extension<AuthUser>,
    Path(payment_id): Path<Uuid>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let user_id = auth_user.user_id.parse::<Uuid>().map_err(|_| StatusCode::BAD_REQUEST)?;
    
    // Get parent_id from user_id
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
    .ok_or(StatusCode::FORBIDDEN)?;

    // Get payment with verification
    let payment = sqlx::query(
        "SELECT 
            fc.id,
            fc.receipt_no,
            fc.student_id,
            s.full_name as student_name,
            s.admission_number,
            c.name as class_name,
            sec.name as section_name,
            fc.payment_date,
            fc.total_amount,
            fc.payment_mode,
            fc.transaction_id,
            fc.bank_name,
            fc.cheque_no,
            fc.remarks,
            fc.created_at
         FROM fee_collections fc
         JOIN students s ON fc.student_id = s.id
         JOIN student_parents sp ON s.id = sp.student_id
         LEFT JOIN classes c ON s.class_id = c.id
         LEFT JOIN sections sec ON s.section_id = sec.id
         WHERE fc.id = $1 AND sp.parent_id = $2"
    )
    .bind(payment_id)
    .bind(parent_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|e| {
        tracing::error!("Database error fetching receipt: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?
    .ok_or(StatusCode::NOT_FOUND)?;

    // Get fee collection details
    let details = sqlx::query(
        "SELECT 
            fcd.id,
            ft.name as fee_type,
            fcd.amount
         FROM fee_collection_details fcd
         JOIN student_fees sf ON fcd.student_fee_id = sf.id
         JOIN fee_types ft ON sf.fee_type_id = ft.id
         WHERE fcd.collection_id = $1"
    )
    .bind(payment_id)
    .fetch_all(&state.db)
    .await
    .map_err(|e| {
        tracing::error!("Database error fetching receipt details: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    let details_json: Vec<serde_json::Value> = details
        .into_iter()
        .map(|row| {
            serde_json::json!({
                "id": row.try_get::<Uuid, _>("id").unwrap_or(Uuid::nil()),
                "fee_type": row.try_get::<String, _>("fee_type").unwrap_or_default(),
                "amount": row.try_get::<Decimal, _>("amount").unwrap_or(Decimal::from(0)),
            })
        })
        .collect();

    Ok(Json(serde_json::json!({
        "id": payment.try_get::<Uuid, _>("id").unwrap_or(Uuid::nil()),
        "receipt_no": payment.try_get::<String, _>("receipt_no").unwrap_or_default(),
        "student": {
            "id": payment.try_get::<Uuid, _>("student_id").unwrap_or(Uuid::nil()),
            "name": payment.try_get::<String, _>("student_name").unwrap_or_default(),
            "admission_number": payment.try_get::<String, _>("admission_number").unwrap_or_default(),
            "class": payment.try_get::<String, _>("class_name").ok(),
            "section": payment.try_get::<String, _>("section_name").ok(),
        },
        "payment_date": payment.try_get::<NaiveDate, _>("payment_date").ok(),
        "total_amount": payment.try_get::<Decimal, _>("total_amount").unwrap_or(Decimal::from(0)),
        "payment_mode": payment.try_get::<String, _>("payment_mode").unwrap_or_default(),
        "transaction_id": payment.try_get::<String, _>("transaction_id").ok(),
        "bank_name": payment.try_get::<String, _>("bank_name").ok(),
        "cheque_no": payment.try_get::<String, _>("cheque_no").ok(),
        "remarks": payment.try_get::<String, _>("remarks").ok(),
        "details": details_json,
        "receipt_url": format!("/api/v1/pdfs/fee-receipt/{}", payment_id),
    })))
}

/// Get fee statistics for a child
pub async fn get_fee_statistics(
    State(state): State<Arc<AppState>>,
    axum::Extension(auth_user): axum::Extension<AuthUser>,
    Path(student_id): Path<Uuid>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let user_id = auth_user.user_id.parse::<Uuid>().map_err(|_| StatusCode::BAD_REQUEST)?;
    
    // Get parent_id from user_id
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
    .ok_or(StatusCode::FORBIDDEN)?;

    // Verify parent has access to this child
    let has_access: bool = sqlx::query_scalar(
        "SELECT EXISTS(SELECT 1 FROM student_parents WHERE parent_id = $1 AND student_id = $2)"
    )
    .bind(parent_id)
    .bind(student_id)
    .fetch_one(&state.db)
    .await
    .map_err(|e| {
        tracing::error!("Database error checking access: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    if !has_access {
        return Err(StatusCode::FORBIDDEN);
    }

    let stats = sqlx::query(
        "SELECT 
            COUNT(*) as total_invoices,
            COUNT(CASE WHEN status = 'paid' THEN 1 END) as paid_count,
            COUNT(CASE WHEN status IN ('unpaid', 'partial') THEN 1 END) as pending_count,
            COALESCE(SUM(amount), 0) as total_amount,
            COALESCE(SUM(paid_amount), 0) as total_paid,
            COALESCE(SUM(due_amount), 0) as total_due
         FROM student_fees
         WHERE student_id = $1"
    )
    .bind(student_id)
    .fetch_one(&state.db)
    .await
    .map_err(|e| {
        tracing::error!("Database error fetching fee statistics: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    Ok(Json(serde_json::json!({
        "total_invoices": stats.try_get::<i64, _>("total_invoices").unwrap_or(0),
        "paid_count": stats.try_get::<i64, _>("paid_count").unwrap_or(0),
        "pending_count": stats.try_get::<i64, _>("pending_count").unwrap_or(0),
        "total_amount": stats.try_get::<Decimal, _>("total_amount").unwrap_or(Decimal::from(0)),
        "total_paid": stats.try_get::<Decimal, _>("total_paid").unwrap_or(Decimal::from(0)),
        "total_due": stats.try_get::<Decimal, _>("total_due").unwrap_or(Decimal::from(0)),
    })))
}
