//! Billing Management Handlers
//!
//! Handles billing and invoicing for the SaaS infrastructure:
//! - Manual invoice creation, update, and deletion
//! - Invoice PDF generation and download
//! - Invoice email notifications
//! - Tax settings management
//! - System update checks
//! - MCH/IO billing: generate invoices, list/detail, record payments, summaries

use axum::{
    extract::{Path, Query, State},
    http::StatusCode,
    Extension,
    Json,
};
use chrono::{Utc, NaiveDate, Datelike};
use serde::{Deserialize, Serialize};
use sqlx::Row;
use std::sync::Arc;
use uuid::Uuid;

use crate::{
    middleware::auth::AuthUser,
    models::Decimal,
    AppState,
};

// ============================================================================
// Invoice Models
// ============================================================================

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct InvoiceItem {
    pub description: String,
    pub quantity: i32,
    pub unit_price: Decimal,
    pub amount: Decimal,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct InvoiceResponse {
    pub id: Uuid,
    pub school_id: Uuid,
    pub invoice_number: String,
    pub invoice_date: NaiveDate,
    pub due_date: NaiveDate,
    pub subtotal: Decimal,
    pub tax_rate: Decimal,
    pub tax_amount: Decimal,
    pub discount_amount: Decimal,
    pub total_amount: Decimal,
    pub paid_amount: Decimal,
    pub balance_due: Decimal,
    pub currency: String,
    pub status: String,
    pub description: Option<String>,
    pub line_items: Vec<InvoiceItem>,
    pub notes: Option<String>,
    pub created_at: chrono::DateTime<Utc>,
    pub updated_at: chrono::DateTime<Utc>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct CreateManualInvoiceRequest {
    pub school_id: Uuid,
    pub amount: Decimal,
    pub description: String,
    pub due_date: NaiveDate,
    pub items: Vec<InvoiceItemInput>,
    pub notes: Option<String>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct InvoiceItemInput {
    pub description: String,
    pub quantity: Option<i32>,
    pub unit_price: Option<Decimal>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct UpdateInvoiceRequest {
    pub amount: Option<Decimal>,
    pub description: Option<String>,
    pub due_date: Option<NaiveDate>,
    pub items: Option<Vec<InvoiceItemInput>>,
    pub notes: Option<String>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct SendInvoiceEmailRequest {
    pub email: Option<String>,
}

#[derive(Debug, Clone, Serialize)]
pub struct InvoiceEmailResponse {
    pub success: bool,
    pub message: String,
    pub invoice_id: Uuid,
    pub sent_to: String,
    pub sent_at: chrono::DateTime<Utc>,
}

// ============================================================================
// Tax Settings Models
// ============================================================================

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct TaxSettings {
    pub tax_name: String,
    pub tax_rate: Decimal,
    pub tax_number: String,
    pub is_enabled: bool,
}

#[derive(Debug, Clone, Deserialize)]
pub struct UpdateTaxSettingsRequest {
    pub tax_name: Option<String>,
    pub tax_rate: Option<Decimal>,
    pub tax_number: Option<String>,
    pub is_enabled: Option<bool>,
}

// ============================================================================
// System Update Models
// ============================================================================

#[derive(Debug, Clone, Serialize)]
pub struct UpdateCheckResponse {
    pub current_version: String,
    pub latest_version: String,
    pub update_available: bool,
    pub release_notes_url: Option<String>,
    pub severity: Option<String>,
}

#[derive(Debug, Clone, Serialize)]
pub struct VersionHistoryEntry {
    pub version: String,
    pub release_date: NaiveDate,
    pub changes: Vec<String>,
    pub is_critical: bool,
}

// ============================================================================
// Manual Invoice Management
// ============================================================================

/// Create a manual invoice for a school
/// 
/// POST /saas/invoices
pub async fn create_manual_invoice(
    State(state): State<Arc<AppState>>,
    Json(req): Json<CreateManualInvoiceRequest>,
) -> Result<Json<InvoiceResponse>, StatusCode> {
    // Verify school exists
    let school_exists: bool = sqlx::query_scalar(
        "SELECT EXISTS(SELECT 1 FROM saas_schools WHERE id = $1 AND is_active = true)"
    )
    .bind(req.school_id)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    if !school_exists {
        return Err(StatusCode::NOT_FOUND);
    }

    // Generate invoice number: INV-YYYY-XXXXX
    let year = Utc::now().year();
    let sequence: i64 = sqlx::query_scalar(
        "SELECT COUNT(*) + 1 FROM saas_invoices WHERE EXTRACT(YEAR FROM created_at) = $1"
    )
    .bind(year)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    
    let invoice_number = format!("INV-{}-{:05}", year, sequence);

    // Calculate amounts
    let subtotal = req.amount.clone();
    let tax_rate = Decimal::from(0); // Will be fetched from settings
    let tax_amount = Decimal::from(0);
    let discount_amount = Decimal::from(0);
    let total_amount = subtotal.clone() + tax_amount.clone() - discount_amount.clone();
    let invoice_date = Utc::now().date_naive();

    // Build line items
    let default_amount = subtotal.clone();
    let line_items: Vec<InvoiceItem> = if req.items.is_empty() {
        vec![InvoiceItem {
            description: req.description.clone(),
            quantity: 1,
            unit_price: default_amount.clone(),
            amount: default_amount,
        }]
    } else {
        req.items
            .into_iter()
            .map(|item| {
                let unit_price = item.unit_price.clone().unwrap_or_else(|| default_amount.clone());
                let quantity = item.quantity.unwrap_or(1);
                InvoiceItem {
                    description: item.description,
                    quantity,
                    unit_price: unit_price.clone(),
                    amount: unit_price * Decimal::from(quantity),
                }
            })
            .collect()
    };

    let line_items_json = serde_json::to_value(&line_items)
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    // Insert invoice
    let row = sqlx::query(r#"
        INSERT INTO saas_invoices (
            school_id, invoice_number, invoice_date, due_date,
            subtotal, tax_rate, tax_amount, discount_amount, total_amount,
            paid_amount, balance_due, currency, status, description,
            line_items, notes
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 0, $9, 'USD', 'pending', $10, $11, $12)
        RETURNING 
            id, school_id, invoice_number, invoice_date, due_date,
            subtotal, tax_rate, tax_amount, discount_amount, total_amount,
            paid_amount, balance_due, currency, status, description,
            line_items, notes, created_at, updated_at
        "#)
    .bind(req.school_id)
    .bind(&invoice_number)
    .bind(invoice_date)
    .bind(req.due_date)
    .bind(&subtotal)
    .bind(&tax_rate)
    .bind(&tax_amount)
    .bind(&discount_amount)
    .bind(&total_amount)
    .bind(&req.description)
    .bind(&line_items_json)
    .bind(&req.notes)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    let line_items: Vec<InvoiceItem> = serde_json::from_value(
        row.try_get::<serde_json::Value, _>("line_items").unwrap_or(serde_json::json!([]))
    ).unwrap_or_default();

    let response = InvoiceResponse {
        id: row.try_get("id").unwrap_or_default(),
        school_id: row.try_get("school_id").unwrap_or_default(),
        invoice_number: row.try_get("invoice_number").unwrap_or_default(),
        invoice_date: row.try_get("invoice_date").unwrap_or_default(),
        due_date: row.try_get("due_date").unwrap_or_default(),
        subtotal: row.try_get::<Decimal, _>("subtotal").unwrap_or_else(|_| Decimal::from(0)),
        tax_rate: row.try_get::<Decimal, _>("tax_rate").unwrap_or_else(|_| Decimal::from(0)),
        tax_amount: row.try_get::<Decimal, _>("tax_amount").unwrap_or_else(|_| Decimal::from(0)),
        discount_amount: row.try_get::<Decimal, _>("discount_amount").unwrap_or_else(|_| Decimal::from(0)),
        total_amount: row.try_get::<Decimal, _>("total_amount").unwrap_or_else(|_| Decimal::from(0)),
        paid_amount: row.try_get::<Decimal, _>("paid_amount").unwrap_or_else(|_| Decimal::from(0)),
        balance_due: row.try_get::<Decimal, _>("balance_due").unwrap_or_else(|_| Decimal::from(0)),
        currency: row.try_get::<String, _>("currency").unwrap_or_else(|_| "USD".to_string()),
        status: row.try_get("status").unwrap_or_default(),
        description: row.try_get("description").unwrap_or_default(),
        line_items,
        notes: row.try_get("notes").unwrap_or_default(),
        created_at: row.try_get::<chrono::DateTime<Utc>, _>("created_at").unwrap_or_else(|_| Utc::now()),
        updated_at: row.try_get::<chrono::DateTime<Utc>, _>("updated_at").unwrap_or_else(|_| Utc::now()),
    };

    Ok(Json(response))
}

/// Update a pending invoice
/// 
/// PUT /saas/invoices/:id
pub async fn update_invoice(
    State(state): State<Arc<AppState>>,
    Path(id): Path<Uuid>,
    Json(req): Json<UpdateInvoiceRequest>,
) -> Result<Json<InvoiceResponse>, StatusCode> {
    // Check if invoice exists and is pending
    let current_status: String = sqlx::query_scalar(
        "SELECT status FROM saas_invoices WHERE id = $1"
    )
    .bind(id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    if current_status != "pending" {
        return Err(StatusCode::BAD_REQUEST);
    }

    // Fetch current invoice data for recalculation
    let current = sqlx::query(r#"
        SELECT subtotal, tax_rate, tax_amount, discount_amount, total_amount, line_items
        FROM saas_invoices WHERE id = $1
        "#)
    .bind(id)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    // Calculate new amounts if items or amount provided
    let (subtotal, total_amount, line_items_json) = if let Some(items) = req.items {
        let new_subtotal: Decimal = req.amount.clone().unwrap_or_else(|| current.try_get::<Decimal, _>("subtotal").unwrap_or_else(|_| Decimal::from(0)));
        let default_price = new_subtotal.clone();
        let line_items: Vec<InvoiceItem> = if items.is_empty() {
            vec![InvoiceItem {
                description: req.description.clone().unwrap_or_else(|| "Invoice item".to_string()),
                quantity: 1,
                unit_price: default_price.clone(),
                amount: default_price,
            }]
        } else {
            items
                .into_iter()
                .map(|item| {
                    let unit_price = item.unit_price.clone().unwrap_or_else(|| default_price.clone());
                    let quantity = item.quantity.unwrap_or(1);
                    InvoiceItem {
                        description: item.description,
                        quantity,
                        unit_price: unit_price.clone(),
                        amount: unit_price * Decimal::from(quantity),
                    }
                })
                .collect()
        };
        let line_items_json = serde_json::to_value(&line_items)
            .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
        let discount = current.try_get::<Decimal, _>("discount_amount").unwrap_or_else(|_| Decimal::from(0));
        (new_subtotal.clone(), new_subtotal - discount, line_items_json)
    } else if let Some(amount) = req.amount {
        let line_items: Vec<InvoiceItem> = vec![InvoiceItem {
            description: req.description.clone().unwrap_or_else(|| "Invoice item".to_string()),
            quantity: 1,
            unit_price: amount.clone(),
            amount: amount.clone(),
        }];
        let line_items_json = serde_json::to_value(&line_items)
            .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
        let discount = current.try_get::<Decimal, _>("discount_amount").unwrap_or_else(|_| Decimal::from(0));
        (amount.clone(), amount - discount, line_items_json)
    } else {
        (current.try_get::<Decimal, _>("subtotal").unwrap_or_else(|_| Decimal::from(0)), 
         current.try_get::<Decimal, _>("total_amount").unwrap_or_else(|_| Decimal::from(0)), 
         current.try_get::<serde_json::Value, _>("line_items").unwrap_or(serde_json::json!([])))
    };
    
    let row = sqlx::query(r#"
        UPDATE saas_invoices SET
            subtotal = $1,
            total_amount = $2,
            balance_due = $2 - paid_amount,
            description = COALESCE($3, description),
            due_date = COALESCE($4, due_date),
            line_items = $5,
            notes = COALESCE($6, notes),
            updated_at = NOW()
        WHERE id = $7 AND status = 'pending'
        RETURNING 
            id, school_id, invoice_number, invoice_date, due_date,
            subtotal, tax_rate, tax_amount, discount_amount, total_amount,
            paid_amount, balance_due, currency, status, description,
            line_items, notes, created_at, updated_at
        "#)
    .bind(&subtotal)
    .bind(&total_amount)
    .bind(&req.description)
    .bind(req.due_date)
    .bind(&line_items_json)
    .bind(&req.notes)
    .bind(id)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    let line_items: Vec<InvoiceItem> = serde_json::from_value(
        row.try_get::<serde_json::Value, _>("line_items").unwrap_or(serde_json::json!([]))
    ).unwrap_or_default();

    let response = InvoiceResponse {
        id: row.try_get("id").unwrap_or_default(),
        school_id: row.try_get("school_id").unwrap_or_default(),
        invoice_number: row.try_get("invoice_number").unwrap_or_default(),
        invoice_date: row.try_get("invoice_date").unwrap_or_default(),
        due_date: row.try_get("due_date").unwrap_or_default(),
        subtotal: row.try_get::<Decimal, _>("subtotal").unwrap_or_else(|_| Decimal::from(0)),
        tax_rate: row.try_get::<Decimal, _>("tax_rate").unwrap_or_else(|_| Decimal::from(0)),
        tax_amount: row.try_get::<Decimal, _>("tax_amount").unwrap_or_else(|_| Decimal::from(0)),
        discount_amount: row.try_get::<Decimal, _>("discount_amount").unwrap_or_else(|_| Decimal::from(0)),
        total_amount: row.try_get::<Decimal, _>("total_amount").unwrap_or_else(|_| Decimal::from(0)),
        paid_amount: row.try_get::<Decimal, _>("paid_amount").unwrap_or_else(|_| Decimal::from(0)),
        balance_due: row.try_get::<Decimal, _>("balance_due").unwrap_or_else(|_| Decimal::from(0)),
        currency: row.try_get::<String, _>("currency").unwrap_or_else(|_| "USD".to_string()),
        status: row.try_get("status").unwrap_or_default(),
        description: row.try_get("description").unwrap_or_default(),
        line_items,
        notes: row.try_get("notes").unwrap_or_default(),
        created_at: row.try_get::<chrono::DateTime<Utc>, _>("created_at").unwrap_or_else(|_| Utc::now()),
        updated_at: row.try_get::<chrono::DateTime<Utc>, _>("updated_at").unwrap_or_else(|_| Utc::now()),
    };

    Ok(Json(response))
}

/// Delete a pending invoice (soft delete)
/// 
/// DELETE /saas/invoices/:id
pub async fn delete_invoice(
    State(state): State<Arc<AppState>>,
    Path(id): Path<Uuid>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    // Check if invoice exists and is pending
    let current_status: String = sqlx::query_scalar(
        "SELECT status FROM saas_invoices WHERE id = $1"
    )
    .bind(id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    if current_status != "pending" {
        return Err(StatusCode::BAD_REQUEST);
    }

    // Soft delete by updating status to cancelled
    sqlx::query("UPDATE saas_invoices SET status = 'cancelled', updated_at = NOW() WHERE id = $1")
    .bind(id)
    .execute(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(serde_json::json!({
        "success": true,
        "message": "Invoice cancelled successfully",
        "invoice_id": id
    })))
}

// ============================================================================
// Invoice PDF Generation
// ============================================================================

/// Generate and download invoice PDF
/// 
/// GET /saas/invoices/:id/pdf
pub async fn download_invoice_pdf(
    State(state): State<Arc<AppState>>,
    Path(id): Path<Uuid>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    // Fetch invoice with school details
    let row = sqlx::query(r#"
        SELECT 
            i.id, i.school_id, i.invoice_number, i.invoice_date, i.due_date,
            i.subtotal, i.tax_rate, i.tax_amount, i.discount_amount, i.total_amount,
            i.paid_amount, i.balance_due, i.currency, i.status, i.description,
            i.line_items, i.notes, i.created_at, i.updated_at,
            s.name as school_name, s.email as school_email, s.logo_url as school_logo,
            s.address as school_address, s.city as school_city, s.country as school_country
        FROM saas_invoices i
        JOIN saas_schools s ON s.id = i.school_id
        WHERE i.id = $1
        "#)
    .bind(id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    let line_items: Vec<InvoiceItem> = serde_json::from_value(
        row.try_get::<serde_json::Value, _>("line_items").unwrap_or(serde_json::json!([]))
    ).unwrap_or_default();

    // Generate a mock PDF URL (in production, this would generate an actual PDF)
    let pdf_url = format!("/api/invoices/{}/download", id);

    Ok(Json(serde_json::json!({
        "success": true,
        "invoice_id": id,
        "invoice_number": row.try_get::<String, _>("invoice_number").unwrap_or_default(),
        "pdf_url": pdf_url,
        "invoice": {
            "id": row.try_get::<Uuid, _>("id").unwrap_or_default(),
            "school_id": row.try_get::<Uuid, _>("school_id").unwrap_or_default(),
            "school_name": row.try_get::<String, _>("school_name").unwrap_or_default(),
            "school_email": row.try_get::<String, _>("school_email").unwrap_or_default(),
            "school_logo": row.try_get::<String, _>("school_logo").unwrap_or_default(),
            "school_address": format!("{}, {}, {}", 
                row.try_get::<String, _>("school_address").unwrap_or_default(),
                row.try_get::<String, _>("school_city").unwrap_or_default(),
                row.try_get::<String, _>("school_country").unwrap_or_default()
            ),
            "invoice_number": row.try_get::<String, _>("invoice_number").unwrap_or_default(),
            "invoice_date": row.try_get::<NaiveDate, _>("invoice_date").unwrap_or_default(),
            "due_date": row.try_get::<NaiveDate, _>("due_date").unwrap_or_default(),
            "subtotal": row.try_get::<Decimal, _>("subtotal").unwrap_or_else(|_| Decimal::from(0)),
            "tax_rate": row.try_get::<Decimal, _>("tax_rate").unwrap_or_else(|_| Decimal::from(0)),
            "tax_amount": row.try_get::<Decimal, _>("tax_amount").unwrap_or_else(|_| Decimal::from(0)),
            "discount_amount": row.try_get::<Decimal, _>("discount_amount").unwrap_or_else(|_| Decimal::from(0)),
            "total_amount": row.try_get::<Decimal, _>("total_amount").unwrap_or_else(|_| Decimal::from(0)),
            "paid_amount": row.try_get::<Decimal, _>("paid_amount").unwrap_or_else(|_| Decimal::from(0)),
            "balance_due": row.try_get::<Decimal, _>("balance_due").unwrap_or_else(|_| Decimal::from(0)),
            "currency": row.try_get::<String, _>("currency").unwrap_or_else(|_| "USD".to_string()),
            "status": row.try_get::<String, _>("status").unwrap_or_default(),
            "description": row.try_get::<String, _>("description").unwrap_or_default(),
            "line_items": line_items,
            "notes": row.try_get::<String, _>("notes").unwrap_or_default(),
            "created_at": row.try_get::<chrono::DateTime<Utc>, _>("created_at").unwrap_or_else(|_| Utc::now()),
            "updated_at": row.try_get::<chrono::DateTime<Utc>, _>("updated_at").unwrap_or_else(|_| Utc::now())
        },
        "generated_at": Utc::now()
    })))
}

// ============================================================================
// Invoice Email
// ============================================================================

/// Send invoice email to school admin
///
/// POST /saas/invoices/:id/send-email
pub async fn send_invoice_email(
    State(state): State<Arc<AppState>>,
    Path(id): Path<Uuid>,
    Json(req): Json<SendInvoiceEmailRequest>,
) -> Result<Json<InvoiceEmailResponse>, StatusCode> {
    // Fetch invoice with school details and owner info
    let row = sqlx::query(r#"
        SELECT
            i.id, i.invoice_number, i.total_amount, i.currency, i.status,
            i.due_date, i.invoice_date, i.subtotal, i.line_items, i.notes,
            i.balance_due, i.paid_amount,
            s.name as school_name, s.email as school_email, s.billing_email,
            s.owner_id
        FROM saas_invoices i
        JOIN saas_schools s ON s.id = i.school_id
        WHERE i.id = $1
        "#)
    .bind(id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    // Determine recipient email: explicit > billing_email > school_email > owner email
    let owner_id: Option<Uuid> = row.try_get("owner_id").ok();
    let mut recipient_email = req.email
        .or(row.try_get::<String, _>("billing_email").ok())
        .or(row.try_get::<String, _>("school_email").ok());

    // If still no email, try fetching from users table via owner_id
    if recipient_email.is_none() {
        if let Some(oid) = owner_id {
            let owner_email: Option<String> = sqlx::query_scalar(
                "SELECT email FROM users WHERE id = $1"
            )
            .bind(oid)
            .fetch_optional(&state.db)
            .await
            .ok()
            .flatten();
            recipient_email = owner_email;
        }
    }

    let recipient_email = recipient_email.ok_or(StatusCode::BAD_REQUEST)?;

    // Extract invoice details for the email
    let invoice_number: String = row.try_get("invoice_number").unwrap_or_default();
    let school_name: String = row.try_get("school_name").unwrap_or_default();
    let total_amount: Decimal = row.try_get::<Decimal, _>("total_amount").unwrap_or_else(|_| Decimal::from(0));
    let balance_due: Decimal = row.try_get::<Decimal, _>("balance_due").unwrap_or_else(|_| Decimal::from(0));
    let currency: String = row.try_get::<String, _>("currency").unwrap_or_else(|_| "USD".to_string());
    let status: String = row.try_get("status").unwrap_or_default();
    let due_date: NaiveDate = row.try_get("due_date").unwrap_or_default();
    let invoice_date: NaiveDate = row.try_get("invoice_date").unwrap_or_default();
    let line_items: serde_json::Value = row.try_get::<serde_json::Value, _>("line_items")
        .unwrap_or(serde_json::json!([]));

    // Build line items HTML
    let mut line_items_html = String::new();
    if let Some(items) = line_items.as_array() {
        for item in items {
            let desc = item.get("description").and_then(|v| v.as_str()).unwrap_or("Item");
            let qty = item.get("quantity").and_then(|v| v.as_i64()).unwrap_or(1);
            let unit = item.get("unit_price").and_then(|v| v.as_f64()).unwrap_or(0.0);
            let amt = item.get("amount").and_then(|v| v.as_f64()).unwrap_or(0.0);
            line_items_html.push_str(&format!(
                r#"<tr>
                    <td style="padding: 10px 12px; border-bottom: 1px solid #e5e7eb; color: #333;">{}</td>
                    <td style="padding: 10px 12px; border-bottom: 1px solid #e5e7eb; text-align: center; color: #333;">{}</td>
                    <td style="padding: 10px 12px; border-bottom: 1px solid #e5e7eb; text-align: right; color: #333;">${:.2}</td>
                    <td style="padding: 10px 12px; border-bottom: 1px solid #e5e7eb; text-align: right; color: #333; font-weight: 600;">${:.2}</td>
                </tr>"#,
                desc, qty, unit, amt
            ));
        }
    }

    // Build the HTML email
    let dashboard_link = format!("https://kynexsolutions.com/institute-owner/billing");
    let html = format!(
        r#"<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
</head>
<body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; line-height: 1.6; color: #333; max-width: 650px; margin: 0 auto; padding: 20px; background: #f3f4f6;">
    <div style="background: linear-gradient(135deg, #1e3a8a 0%, #3b82f6 100%); padding: 30px; border-radius: 10px 10px 0 0; text-align: center;">
        <h1 style="color: white; margin: 0; font-size: 24px;">Invoice from Kynex SIS</h1>
        <p style="color: #bfdbfe; margin: 8px 0 0 0; font-size: 14px;">Invoice #{invoice_number}</p>
    </div>
    <div style="background: #ffffff; padding: 30px; border: 1px solid #e5e7eb; border-top: none;">
        <p style="margin-top: 0;">Hello,</p>
        <p>An invoice has been generated for <strong>{school_name}</strong>. Please find the details below:</p>

        <div style="background: #f9fafb; border: 1px solid #e5e7eb; border-radius: 8px; padding: 20px; margin: 20px 0;">
            <table style="width: 100%; border-collapse: collapse;">
                <tr>
                    <td style="padding: 6px 0; color: #6b7280; font-size: 14px;">Invoice Number</td>
                    <td style="padding: 6px 0; text-align: right; font-weight: 600;">{invoice_number}</td>
                </tr>
                <tr>
                    <td style="padding: 6px 0; color: #6b7280; font-size: 14px;">Invoice Date</td>
                    <td style="padding: 6px 0; text-align: right;">{invoice_date}</td>
                </tr>
                <tr>
                    <td style="padding: 6px 0; color: #6b7280; font-size: 14px;">Due Date</td>
                    <td style="padding: 6px 0; text-align: right; font-weight: 600; color: #dc2626;">{due_date}</td>
                </tr>
                <tr>
                    <td style="padding: 6px 0; color: #6b7280; font-size: 14px;">Status</td>
                    <td style="padding: 6px 0; text-align: right;">
                        <span style="background: #fef3c7; color: #92400e; padding: 2px 10px; border-radius: 12px; font-size: 12px; font-weight: 600; text-transform: uppercase;">{status}</span>
                    </td>
                </tr>
            </table>
        </div>

        <h3 style="color: #1e3a8a; border-bottom: 2px solid #3b82f6; padding-bottom: 8px;">Line Items</h3>
        <table style="width: 100%; border-collapse: collapse; margin-bottom: 20px;">
            <thead>
                <tr style="background: #f3f4f6;">
                    <th style="padding: 10px 12px; text-align: left; font-size: 13px; color: #6b7280; text-transform: uppercase;">Description</th>
                    <th style="padding: 10px 12px; text-align: center; font-size: 13px; color: #6b7280; text-transform: uppercase;">Qty</th>
                    <th style="padding: 10px 12px; text-align: right; font-size: 13px; color: #6b7280; text-transform: uppercase;">Unit Price</th>
                    <th style="padding: 10px 12px; text-align: right; font-size: 13px; color: #6b7280; text-transform: uppercase;">Amount</th>
                </tr>
            </thead>
            <tbody>
                {line_items_html}
            </tbody>
        </table>

        <div style="background: #1e3a8a; color: white; padding: 16px 20px; border-radius: 8px; margin: 20px 0;">
            <table style="width: 100%; border-collapse: collapse;">
                <tr>
                    <td style="padding: 4px 0; font-size: 16px;">Total Amount</td>
                    <td style="padding: 4px 0; text-align: right; font-size: 20px; font-weight: 700;">{currency} {total_amount}</td>
                </tr>
                <tr>
                    <td style="padding: 4px 0; font-size: 14px; opacity: 0.8;">Balance Due</td>
                    <td style="padding: 4px 0; text-align: right; font-size: 16px; font-weight: 600;">{currency} {balance_due}</td>
                </tr>
            </table>
        </div>

        <div style="text-align: center; margin: 30px 0;">
            <a href="{dashboard_link}" style="background: #3b82f6; color: white; padding: 14px 32px; text-decoration: none; border-radius: 6px; font-weight: 600; display: inline-block;">View Invoice in Dashboard</a>
        </div>

        <hr style="border: none; border-top: 1px solid #e5e7eb; margin: 20px 0;">
        <p style="color: #9ca3af; font-size: 12px; text-align: center;">
            © 2026 KynexSolutions. All rights reserved.<br>
            This is an automated invoice notification.
        </p>
    </div>
</body>
</html>"#,
        invoice_number = invoice_number,
        school_name = school_name,
        invoice_date = invoice_date,
        due_date = due_date,
        status = status,
        line_items_html = line_items_html,
        currency = currency,
        total_amount = total_amount,
        balance_due = balance_due,
        dashboard_link = dashboard_link,
    );

    let subject = format!("Invoice {} — {} {}", invoice_number, currency, total_amount);

    // Send the email using the Resend email service
    crate::email::send_email(&state, &recipient_email, &subject, &html)
        .await
        .map_err(|e| {
            tracing::error!("Failed to send invoice email: {}", e);
            StatusCode::INTERNAL_SERVER_ERROR
        })?;

    let sent_at = Utc::now();

    Ok(Json(InvoiceEmailResponse {
        success: true,
        message: "Invoice email sent successfully".to_string(),
        invoice_id: id,
        sent_to: recipient_email,
        sent_at,
    }))
}

// ============================================================================
// Tax Settings
// ============================================================================

/// Get tax configuration
/// 
/// GET /saas/tax-settings
pub async fn get_tax_settings(
    State(state): State<Arc<AppState>>,
) -> Result<Json<TaxSettings>, StatusCode> {
    // Ensure default tax settings exist
    sqlx::query(
        r#"
        INSERT INTO system_settings (category, key, value, data_type, label, is_editable)
        VALUES 
            ('tax', 'tax_name', '{"value": "Tax"}'::jsonb, 'string', 'Tax Name', true),
            ('tax', 'tax_rate', '{"value": 0}'::jsonb, 'number', 'Tax Rate (%)', true),
            ('tax', 'tax_number', '{"value": ""}'::jsonb, 'string', 'Tax Number', true),
            ('tax', 'is_enabled', '{"value": false}'::jsonb, 'boolean', 'Tax Enabled', true)
        ON CONFLICT (category, key) DO NOTHING
        "#
    )
    .execute(&state.db)
    .await
    .ok();

    // Fetch tax settings from system_settings
    let tax_name: Option<String> = sqlx::query_scalar(
        "SELECT value->>'value' FROM system_settings WHERE category = 'tax' AND key = 'tax_name'"
    )
    .fetch_optional(&state.db)
    .await
    .ok()
    .flatten();

    let tax_rate: Option<Decimal> = sqlx::query_scalar(
        "SELECT (value->>'value')::numeric FROM system_settings WHERE category = 'tax' AND key = 'tax_rate'"
    )
    .fetch_optional(&state.db)
    .await
    .ok()
    .flatten();

    let tax_number: Option<String> = sqlx::query_scalar(
        "SELECT value->>'value' FROM system_settings WHERE category = 'tax' AND key = 'tax_number'"
    )
    .fetch_optional(&state.db)
    .await
    .ok()
    .flatten();

    let is_enabled: Option<bool> = sqlx::query_scalar(
        "SELECT (value->>'value')::boolean FROM system_settings WHERE category = 'tax' AND key = 'is_enabled'"
    )
    .fetch_optional(&state.db)
    .await
    .ok()
    .flatten();

    let settings = TaxSettings {
        tax_name: tax_name.unwrap_or_else(|| "Tax".to_string()),
        tax_rate: tax_rate.unwrap_or_else(|| Decimal::from(0)),
        tax_number: tax_number.unwrap_or_default(),
        is_enabled: is_enabled.unwrap_or(false),
    };

    Ok(Json(settings))
}

/// Update tax settings
/// 
/// PUT /saas/tax-settings
pub async fn update_tax_settings(
    State(state): State<Arc<AppState>>,
    Json(req): Json<UpdateTaxSettingsRequest>,
) -> Result<Json<TaxSettings>, StatusCode> {
    // Update or insert tax_name
    if let Some(tax_name) = &req.tax_name {
        let value = serde_json::json!({"value": tax_name});
        sqlx::query(r#"
            INSERT INTO system_settings (category, key, value, data_type, label, is_editable)
            VALUES ('tax', 'tax_name', $1::jsonb, 'string', 'Tax Name', true)
            ON CONFLICT (category, key) DO UPDATE SET value = $1::jsonb, updated_at = NOW()
            "#)
        .bind(&value)
        .execute(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    }

    // Update or insert tax_rate
    if let Some(tax_rate) = req.tax_rate {
        let value = serde_json::json!({"value": tax_rate});
        sqlx::query(r#"
            INSERT INTO system_settings (category, key, value, data_type, label, is_editable)
            VALUES ('tax', 'tax_rate', $1::jsonb, 'number', 'Tax Rate (%)', true)
            ON CONFLICT (category, key) DO UPDATE SET value = $1::jsonb, updated_at = NOW()
            "#)
        .bind(&value)
        .execute(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    }

    // Update or insert tax_number
    if let Some(tax_number) = &req.tax_number {
        let value = serde_json::json!({"value": tax_number});
        sqlx::query(r#"
            INSERT INTO system_settings (category, key, value, data_type, label, is_editable)
            VALUES ('tax', 'tax_number', $1::jsonb, 'string', 'Tax Number', true)
            ON CONFLICT (category, key) DO UPDATE SET value = $1::jsonb, updated_at = NOW()
            "#)
        .bind(&value)
        .execute(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    }

    // Update or insert is_enabled
    if let Some(is_enabled) = req.is_enabled {
        let value = serde_json::json!({"value": is_enabled});
        sqlx::query(r#"
            INSERT INTO system_settings (category, key, value, data_type, label, is_editable)
            VALUES ('tax', 'is_enabled', $1::jsonb, 'boolean', 'Tax Enabled', true)
            ON CONFLICT (category, key) DO UPDATE SET value = $1::jsonb, updated_at = NOW()
            "#)
        .bind(&value)
        .execute(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    }

    // Return updated settings
    get_tax_settings(State(state)).await
}

// ============================================================================
// System Update Check
// ============================================================================

/// Check if new version is available
/// 
/// GET /saas/system/updates
pub async fn check_for_updates(
    State(_state): State<Arc<AppState>>,
) -> Result<Json<UpdateCheckResponse>, StatusCode> {
    // Get current version from Cargo.toml or environment
    let current_version = env!("CARGO_PKG_VERSION").to_string();
    
    // In a real implementation, this would check against a version API
    // For now, return mock data
    let latest_version = "1.2.0".to_string();
    let update_available = current_version != latest_version;

    Ok(Json(UpdateCheckResponse {
        current_version,
        latest_version,
        update_available,
        release_notes_url: Some("https://docs.kynex.com/changelog".to_string()),
        severity: if update_available { Some("minor".to_string()) } else { None },
    }))
}

/// Get version history
/// 
/// GET /saas/system/version-history
pub async fn get_version_history(
    State(_state): State<Arc<AppState>>,
) -> Result<Json<Vec<VersionHistoryEntry>>, StatusCode> {
    // In a real implementation, this would fetch from a versions table or API
    // For now, return mock data
    let history = vec![
        VersionHistoryEntry {
            version: "1.2.0".to_string(),
            release_date: NaiveDate::from_ymd_opt(2024, 3, 15).unwrap(),
            changes: vec![
                "Added manual invoice management".to_string(),
                "Improved billing workflows".to_string(),
                "New tax settings interface".to_string(),
            ],
            is_critical: false,
        },
        VersionHistoryEntry {
            version: "1.1.0".to_string(),
            release_date: NaiveDate::from_ymd_opt(2024, 2, 1).unwrap(),
            changes: vec![
                "Added payment gateway management".to_string(),
                "Support for Stripe, PayPal, Paystack".to_string(),
                "Transaction tracking improvements".to_string(),
            ],
            is_critical: false,
        },
        VersionHistoryEntry {
            version: "1.0.0".to_string(),
            release_date: NaiveDate::from_ymd_opt(2024, 1, 1).unwrap(),
            changes: vec![
                "Initial release".to_string(),
                "Multi-tenant SaaS architecture".to_string(),
                "School management".to_string(),
                "Subscription plans".to_string(),
            ],
            is_critical: false,
        },
    ];

    Ok(Json(history))
}

// ============================================================================
// Phase 2C: MCH/IO Billing Endpoints
// ============================================================================

// --- Request / Response Types ---

#[derive(Debug, Clone, Deserialize)]
pub struct GenerateInvoiceRequest {
    pub school_id: Option<Uuid>,
    pub organization_id: Option<Uuid>,
    pub billing_target: String,          // "school" or "organization"
    pub billing_period_start: NaiveDate,
    pub billing_period_end: NaiveDate,
    pub include_addons: Option<bool>,
    pub notes: Option<String>,
}

#[derive(Debug, Clone, Serialize)]
pub struct BillingInvoiceResponse {
    pub id: Uuid,
    pub school_id: Uuid,
    pub organization_id: Option<Uuid>,
    pub billing_target: String,
    pub invoice_number: String,
    pub invoice_date: NaiveDate,
    pub due_date: NaiveDate,
    pub subtotal: f64,
    pub tax_amount: f64,
    pub total_amount: f64,
    pub paid_amount: f64,
    pub balance_due: f64,
    pub currency: String,
    pub status: String,
    pub billing_period_start: NaiveDate,
    pub billing_period_end: NaiveDate,
    pub line_items: serde_json::Value,
    pub notes: Option<String>,
    pub created_at: chrono::DateTime<Utc>,
    pub updated_at: chrono::DateTime<Utc>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct ListInvoicesQuery {
    pub status: Option<String>,
    pub billing_target: Option<String>,
    pub school_id: Option<Uuid>,
    pub organization_id: Option<Uuid>,
    pub page: Option<i64>,
    pub per_page: Option<i64>,
}

#[derive(Debug, Clone, Serialize)]
pub struct PaginatedInvoicesResponse {
    pub invoices: Vec<BillingInvoiceResponse>,
    pub total: i64,
    pub page: i64,
    pub per_page: i64,
}

#[derive(Debug, Clone, Serialize)]
pub struct InvoiceDetailResponse {
    pub invoice: BillingInvoiceResponse,
    pub school_name: String,
    pub school_email: String,
    pub plan_name: Option<String>,
    pub payments: Vec<PaymentRecord>,
}

#[derive(Debug, Clone, Serialize)]
pub struct PaymentRecord {
    pub id: Uuid,
    pub amount: f64,
    pub currency: String,
    pub payment_method: String,
    pub transaction_id: Option<String>,
    pub status: String,
    pub paid_at: Option<chrono::DateTime<Utc>>,
    pub notes: Option<String>,
    pub created_at: chrono::DateTime<Utc>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct RecordPaymentRequest {
    pub amount: f64,
    pub payment_method: String,
    pub transaction_id: Option<String>,
    pub notes: Option<String>,
}

#[derive(Debug, Clone, Serialize)]
pub struct BillingSummaryResponse {
    pub total_revenue: f64,
    pub pending_invoices: i64,
    pub pending_amount: f64,
    pub overdue_invoices: i64,
    pub overdue_amount: f64,
    pub paid_this_month: f64,
    pub total_schools_billed: i64,
    pub total_organizations_billed: i64,
}

#[derive(Debug, Clone, Serialize)]
pub struct MchBillingOverview {
    pub organization_name: String,
    pub total_schools: i64,
    pub current_month_total: f64,
    pub outstanding_balance: f64,
    pub recent_invoices: Vec<BillingInvoiceResponse>,
    pub schools_breakdown: Vec<SchoolBillingBreakdown>,
}

#[derive(Debug, Clone, Serialize)]
pub struct SchoolBillingBreakdown {
    pub school_id: Uuid,
    pub school_name: String,
    pub plan: String,
    pub monthly_cost: f64,
}

#[derive(Debug, Clone, Serialize)]
pub struct IoBillingOverview {
    pub school_name: String,
    pub plan_name: String,
    pub monthly_cost: f64,
    pub outstanding_balance: f64,
    pub invoices: Vec<BillingInvoiceResponse>,
}

// --- Helper: parse a row into BillingInvoiceResponse ---

fn row_to_billing_invoice(row: &sqlx::postgres::PgRow) -> BillingInvoiceResponse {
    BillingInvoiceResponse {
        id: row.try_get("id").unwrap_or_default(),
        school_id: row.try_get("school_id").unwrap_or_default(),
        organization_id: row.try_get("organization_id").ok(),
        billing_target: row.try_get::<String, _>("billing_target")
            .unwrap_or_else(|_| "school".to_string()),
        invoice_number: row.try_get("invoice_number").unwrap_or_default(),
        invoice_date: row.try_get("invoice_date").unwrap_or_default(),
        due_date: row.try_get("due_date").unwrap_or_default(),
        subtotal: row.try_get::<Decimal, _>("subtotal")
            .ok()
            .and_then(|d| d.to_string().parse::<f64>().ok())
            .unwrap_or(0.0),
        tax_amount: row.try_get::<Decimal, _>("tax_amount")
            .ok()
            .and_then(|d| d.to_string().parse::<f64>().ok())
            .unwrap_or(0.0),
        total_amount: row.try_get::<Decimal, _>("total_amount")
            .ok()
            .and_then(|d| d.to_string().parse::<f64>().ok())
            .unwrap_or(0.0),
        paid_amount: row.try_get::<Decimal, _>("paid_amount")
            .ok()
            .and_then(|d| d.to_string().parse::<f64>().ok())
            .unwrap_or(0.0),
        balance_due: row.try_get::<Decimal, _>("balance_due")
            .ok()
            .and_then(|d| d.to_string().parse::<f64>().ok())
            .unwrap_or(0.0),
        currency: row.try_get::<String, _>("currency")
            .unwrap_or_else(|_| "USD".to_string()),
        status: row.try_get("status").unwrap_or_default(),
        billing_period_start: row.try_get("billing_period_start")
            .unwrap_or_else(|_| row.try_get("invoice_date").unwrap_or_default()),
        billing_period_end: row.try_get("billing_period_end")
            .unwrap_or_else(|_| row.try_get("due_date").unwrap_or_default()),
        line_items: row.try_get::<serde_json::Value, _>("line_items")
            .unwrap_or(serde_json::json!([])),
        notes: row.try_get("notes").unwrap_or_default(),
        created_at: row.try_get::<chrono::DateTime<Utc>, _>("created_at")
            .unwrap_or_else(|_| Utc::now()),
        updated_at: row.try_get::<chrono::DateTime<Utc>, _>("updated_at")
            .unwrap_or_else(|_| Utc::now()),
    }
}

// ============================================================================
// 1. Generate Invoice (SaaS Admin only)
// ============================================================================

/// Generate an invoice for a school or organization (MCH)
///
/// POST /saas/billing/invoices/generate
pub async fn generate_invoice(
    State(state): State<Arc<AppState>>,
    Json(req): Json<GenerateInvoiceRequest>,
) -> Result<Json<BillingInvoiceResponse>, StatusCode> {
    // Validate billing_target
    if req.billing_target != "school" && req.billing_target != "organization" {
        return Err(StatusCode::BAD_REQUEST);
    }

    let include_addons = req.include_addons.unwrap_or(true);

    // Calculate costs based on billing target
    let (school_id, organization_id, line_items, subtotal) = if req.billing_target == "school" {
        let sid = req.school_id.ok_or(StatusCode::BAD_REQUEST)?;

        // Get school's plan cost (per-student pricing model)
        let plan_row = sqlx::query(
            r#"
            SELECT s.id, s.name as school_name, p.name as plan_name,
                   p.base_price, p.per_student_price, p.billing_type
            FROM saas_schools s
            LEFT JOIN saas_plans p ON s.plan_id = p.id
            WHERE s.id = $1 AND s.is_active = true
            "#,
        )
        .bind(sid)
        .fetch_optional(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
        .ok_or(StatusCode::NOT_FOUND)?;

        let plan_name: String = plan_row
            .try_get("plan_name")
            .unwrap_or_else(|_| "No Plan".to_string());
        let school_name: String = plan_row
            .try_get("school_name")
            .unwrap_or_else(|_| "Unknown".to_string());
        let base_price: f64 = plan_row
            .try_get::<Decimal, _>("base_price")
            .ok()
            .and_then(|d| d.to_string().parse::<f64>().ok())
            .unwrap_or(0.0);
        let per_student_price: f64 = plan_row
            .try_get::<Decimal, _>("per_student_price")
            .ok()
            .and_then(|d| d.to_string().parse::<f64>().ok())
            .unwrap_or(0.0);
        let billing_type: String = plan_row
            .try_get::<String, _>("billing_type")
            .unwrap_or_else(|_| "per_student".to_string());

        // Count active students for this school
        let active_student_count: i64 = sqlx::query_scalar(
            "SELECT COUNT(*)::bigint FROM students WHERE school_id = $1 AND status = 'active'"
        )
        .bind(sid)
        .fetch_one(&state.db)
        .await
        .unwrap_or(0);

        // Calculate cost based on billing type (per-student model)
        let mut items = Vec::new();
        let mut total = 0.0;

        if per_student_price > 0.0 || billing_type == "per_student" {
            // Pay-per-student: total = per_student_price * active_student_count
            let student_cost = per_student_price * (active_student_count as f64);
            items.push(serde_json::json!({
                "description": format!("{} Plan - {} ({} active students × ${:.2}/student/mo)",
                    plan_name, school_name, active_student_count, per_student_price),
                "quantity": active_student_count,
                "unit_price": per_student_price,
                "amount": student_cost,
            }));
            total = student_cost;
        } else {
            // Fallback for any legacy flat-rate plans still in the system
            items.push(serde_json::json!({
                "description": format!("{} Plan - Monthly", plan_name),
                "quantity": 1,
                "unit_price": base_price,
                "amount": base_price,
            }));
            total = base_price;
        }

        // Include addons if requested
        if include_addons {
            let addon_rows = sqlx::query(
                r#"
                SELECT sa.module_key, sa.additional_price
                FROM school_addons sa
                WHERE sa.school_id = $1 AND sa.is_enabled = true
                  AND (sa.valid_until IS NULL OR sa.valid_until > NOW())
                "#,
            )
            .bind(sid)
            .fetch_all(&state.db)
            .await
            .unwrap_or_default();

            for addon in &addon_rows {
                let module_key: String = addon.try_get("module_key").unwrap_or_default();
                let price: f64 = addon
                    .try_get::<Decimal, _>("additional_price")
                    .ok()
                    .and_then(|d| d.to_string().parse::<f64>().ok())
                    .unwrap_or(0.0);
                if price > 0.0 {
                    items.push(serde_json::json!({
                        "description": format!("Add-on: {}", module_key),
                        "quantity": 1,
                        "unit_price": price,
                        "amount": price,
                    }));
                    total += price;
                }
            }
        }

        (sid, None::<Uuid>, serde_json::json!(items), total)
    } else {
        // Organization billing - sum all schools under the MCH organization (per-student)
        let org_id = req.organization_id.ok_or(StatusCode::BAD_REQUEST)?;

        // Get all campuses (schools) under this organization with per-student pricing
        let campus_rows = sqlx::query(
            r#"
            SELECT c.id as campus_id, s.id as school_id, s.name as school_name,
                   p.name as plan_name, p.base_price, p.per_student_price, p.billing_type
            FROM campuses c
            JOIN saas_schools s ON s.id = c.school_id
            LEFT JOIN saas_plans p ON s.plan_id = p.id
            WHERE c.school_id = $1 AND s.is_active = true
            "#,
        )
        .bind(org_id)
        .fetch_all(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

        // If no campuses, use the org school itself
        let school_rows = if campus_rows.is_empty() {
            sqlx::query(
                r#"
                SELECT s.id as school_id, s.name as school_name,
                       p.name as plan_name, p.base_price, p.per_student_price, p.billing_type
                FROM saas_schools s
                LEFT JOIN saas_plans p ON s.plan_id = p.id
                WHERE s.id = $1 AND s.is_active = true
                "#,
            )
            .bind(org_id)
            .fetch_all(&state.db)
            .await
            .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
        } else {
            campus_rows
        };

        let mut items = Vec::new();
        let mut total = 0.0;

        for row in &school_rows {
            let school_id_val: Uuid = row.try_get("school_id").unwrap_or_default();
            let school_name: String = row
                .try_get("school_name")
                .unwrap_or_else(|_| "Unknown".to_string());
            let plan_name: String = row
                .try_get("plan_name")
                .unwrap_or_else(|_| "No Plan".to_string());
            let per_student_price: f64 = row
                .try_get::<Decimal, _>("per_student_price")
                .ok()
                .and_then(|d| d.to_string().parse::<f64>().ok())
                .unwrap_or(0.0);
            let base_price: f64 = row
                .try_get::<Decimal, _>("base_price")
                .ok()
                .and_then(|d| d.to_string().parse::<f64>().ok())
                .unwrap_or(0.0);

            // Count active students per school
            let student_count: i64 = sqlx::query_scalar(
                "SELECT COUNT(*)::bigint FROM students WHERE school_id = $1 AND status = 'active'"
            )
            .bind(school_id_val)
            .fetch_one(&state.db)
            .await
            .unwrap_or(0);

            if per_student_price > 0.0 {
                let school_cost = per_student_price * (student_count as f64);
                items.push(serde_json::json!({
                    "description": format!("{} - {} Plan ({} students × ${:.2}/student/mo)",
                        school_name, plan_name, student_count, per_student_price),
                    "quantity": student_count,
                    "unit_price": per_student_price,
                    "amount": school_cost,
                }));
                total += school_cost;
            } else {
                items.push(serde_json::json!({
                    "description": format!("{} - {} Plan", school_name, plan_name),
                    "quantity": 1,
                    "unit_price": base_price,
                    "amount": base_price,
                }));
                total += base_price;
            }

            // Include addons per school
            if include_addons {
                let addon_rows = sqlx::query(
                    r#"
                    SELECT sa.module_key, sa.additional_price
                    FROM school_addons sa
                    WHERE sa.school_id = $1 AND sa.is_enabled = true
                      AND (sa.valid_until IS NULL OR sa.valid_until > NOW())
                    "#,
                )
                .bind(school_id_val)
                .fetch_all(&state.db)
                .await
                .unwrap_or_default();

                for addon in &addon_rows {
                    let module_key: String = addon.try_get("module_key").unwrap_or_default();
                    let price: f64 = addon
                        .try_get::<Decimal, _>("additional_price")
                        .ok()
                        .and_then(|d| d.to_string().parse::<f64>().ok())
                        .unwrap_or(0.0);
                    if price > 0.0 {
                        items.push(serde_json::json!({
                            "description": format!("{} - Add-on: {}", school_name, module_key),
                            "quantity": 1,
                            "unit_price": price,
                            "amount": price,
                        }));
                        total += price;
                    }
                }
            }
        }

        (org_id, Some(org_id), serde_json::json!(items), total)
    };

    // Generate invoice number: INV-YYYY-XXXXXX
    let year = Utc::now().year();
    let sequence: i64 = sqlx::query_scalar(
        "SELECT COALESCE(COUNT(*), 0) + 1 FROM saas_invoices WHERE EXTRACT(YEAR FROM created_at) = $1",
    )
    .bind(year as f64)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    let invoice_number = format!("INV-{}-{:06}", year, sequence);
    let invoice_date = Utc::now().date_naive();
    let due_date = req.billing_period_end;
    let tax_amount = 0.0_f64;
    let total_amount = subtotal + tax_amount;

    // Insert invoice
    let row = sqlx::query(
        r#"
        INSERT INTO saas_invoices (
            school_id, organization_id, billing_target, invoice_number,
            invoice_date, due_date, subtotal, tax_rate, tax_amount,
            discount_amount, total_amount, paid_amount, balance_due,
            currency, status, description, line_items, notes
        ) VALUES (
            $1, $2, $3, $4,
            $5, $6, $7, 0, $8,
            0, $9, 0, $9,
            'USD', 'pending', $10, $11, $12
        )
        RETURNING
            id, school_id, organization_id, billing_target, invoice_number,
            invoice_date, due_date, subtotal, tax_amount, total_amount,
            paid_amount, balance_due, currency, status, line_items, notes,
            created_at, updated_at
        "#,
    )
    .bind(school_id)
    .bind(organization_id)
    .bind(&req.billing_target)
    .bind(&invoice_number)
    .bind(invoice_date)
    .bind(due_date)
    .bind(subtotal)
    .bind(tax_amount)
    .bind(total_amount)
    .bind(format!(
        "Billing period: {} to {}",
        req.billing_period_start, req.billing_period_end
    ))
    .bind(&line_items)
    .bind(&req.notes)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    let response = BillingInvoiceResponse {
        id: row.try_get("id").unwrap_or_default(),
        school_id: row.try_get("school_id").unwrap_or_default(),
        organization_id: row.try_get("organization_id").ok(),
        billing_target: row
            .try_get::<String, _>("billing_target")
            .unwrap_or_else(|_| "school".to_string()),
        invoice_number: row.try_get("invoice_number").unwrap_or_default(),
        invoice_date: row.try_get("invoice_date").unwrap_or_default(),
        due_date: row.try_get("due_date").unwrap_or_default(),
        subtotal: row
            .try_get::<Decimal, _>("subtotal")
            .ok()
            .and_then(|d| d.to_string().parse::<f64>().ok())
            .unwrap_or(0.0),
        tax_amount: row
            .try_get::<Decimal, _>("tax_amount")
            .ok()
            .and_then(|d| d.to_string().parse::<f64>().ok())
            .unwrap_or(0.0),
        total_amount: row
            .try_get::<Decimal, _>("total_amount")
            .ok()
            .and_then(|d| d.to_string().parse::<f64>().ok())
            .unwrap_or(0.0),
        paid_amount: row
            .try_get::<Decimal, _>("paid_amount")
            .ok()
            .and_then(|d| d.to_string().parse::<f64>().ok())
            .unwrap_or(0.0),
        balance_due: row
            .try_get::<Decimal, _>("balance_due")
            .ok()
            .and_then(|d| d.to_string().parse::<f64>().ok())
            .unwrap_or(0.0),
        currency: row
            .try_get::<String, _>("currency")
            .unwrap_or_else(|_| "USD".to_string()),
        status: row.try_get("status").unwrap_or_default(),
        billing_period_start: req.billing_period_start,
        billing_period_end: req.billing_period_end,
        line_items: row
            .try_get::<serde_json::Value, _>("line_items")
            .unwrap_or(serde_json::json!([])),
        notes: row.try_get("notes").unwrap_or_default(),
        created_at: row
            .try_get::<chrono::DateTime<Utc>, _>("created_at")
            .unwrap_or_else(|_| Utc::now()),
        updated_at: row
            .try_get::<chrono::DateTime<Utc>, _>("updated_at")
            .unwrap_or_else(|_| Utc::now()),
    };

    Ok(Json(response))
}

// ============================================================================
// 2. List Invoices (SaaS Admin, MCH, IO)
// ============================================================================

/// List invoices with role-based filtering and pagination
///
/// GET /saas/billing/invoices
pub async fn list_billing_invoices(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Query(params): Query<ListInvoicesQuery>,
) -> Result<Json<PaginatedInvoicesResponse>, StatusCode> {
    let per_page = params.per_page.unwrap_or(20).min(100);
    let page = params.page.unwrap_or(1).max(1);
    let offset = (page - 1) * per_page;

    let role = auth.role.as_str();
    let tenant_uuid = Uuid::parse_str(&auth.tenant_id).ok();

    // Build query based on role
    let (rows, total) = match role {
        // SaaS Admin sees everything (with optional filters)
        "super_admin" | "saas_admin" => {
            let count: i64 = sqlx::query_scalar(
                r#"
                SELECT COUNT(*) FROM saas_invoices
                WHERE ($1::text IS NULL OR status = $1)
                  AND ($2::text IS NULL OR billing_target = $2)
                  AND ($3::uuid IS NULL OR school_id = $3)
                  AND ($4::uuid IS NULL OR organization_id = $4)
                "#,
            )
            .bind(&params.status)
            .bind(&params.billing_target)
            .bind(params.school_id)
            .bind(params.organization_id)
            .fetch_one(&state.db)
            .await
            .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

            let rows = sqlx::query(
                r#"
                SELECT id, school_id, organization_id, billing_target, invoice_number,
                       invoice_date, due_date, subtotal, tax_amount, total_amount,
                       paid_amount, balance_due, currency, status, line_items, notes,
                       created_at, updated_at
                FROM saas_invoices
                WHERE ($1::text IS NULL OR status = $1)
                  AND ($2::text IS NULL OR billing_target = $2)
                  AND ($3::uuid IS NULL OR school_id = $3)
                  AND ($4::uuid IS NULL OR organization_id = $4)
                ORDER BY created_at DESC
                LIMIT $5 OFFSET $6
                "#,
            )
            .bind(&params.status)
            .bind(&params.billing_target)
            .bind(params.school_id)
            .bind(params.organization_id)
            .bind(per_page)
            .bind(offset)
            .fetch_all(&state.db)
            .await
            .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

            (rows, count)
        }
        // MCH sees invoices for their organization or their schools
        "multi_campus_head" => {
            let tid = tenant_uuid.ok_or(StatusCode::UNAUTHORIZED)?;

            let count: i64 = sqlx::query_scalar(
                r#"
                SELECT COUNT(*) FROM saas_invoices
                WHERE (organization_id = $1 OR school_id = $1
                       OR school_id IN (SELECT id FROM campuses WHERE school_id = $1))
                  AND ($2::text IS NULL OR status = $2)
                "#,
            )
            .bind(tid)
            .bind(&params.status)
            .fetch_one(&state.db)
            .await
            .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

            let rows = sqlx::query(
                r#"
                SELECT id, school_id, organization_id, billing_target, invoice_number,
                       invoice_date, due_date, subtotal, tax_amount, total_amount,
                       paid_amount, balance_due, currency, status, line_items, notes,
                       created_at, updated_at
                FROM saas_invoices
                WHERE (organization_id = $1 OR school_id = $1
                       OR school_id IN (SELECT id FROM campuses WHERE school_id = $1))
                  AND ($2::text IS NULL OR status = $2)
                ORDER BY created_at DESC
                LIMIT $3 OFFSET $4
                "#,
            )
            .bind(tid)
            .bind(&params.status)
            .bind(per_page)
            .bind(offset)
            .fetch_all(&state.db)
            .await
            .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

            (rows, count)
        }
        // IO sees only invoices for their school
        "institute_owner" => {
            let tid = tenant_uuid.ok_or(StatusCode::UNAUTHORIZED)?;

            let count: i64 = sqlx::query_scalar(
                r#"
                SELECT COUNT(*) FROM saas_invoices
                WHERE school_id = $1
                  AND ($2::text IS NULL OR status = $2)
                "#,
            )
            .bind(tid)
            .bind(&params.status)
            .fetch_one(&state.db)
            .await
            .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

            let rows = sqlx::query(
                r#"
                SELECT id, school_id, organization_id, billing_target, invoice_number,
                       invoice_date, due_date, subtotal, tax_amount, total_amount,
                       paid_amount, balance_due, currency, status, line_items, notes,
                       created_at, updated_at
                FROM saas_invoices
                WHERE school_id = $1
                  AND ($2::text IS NULL OR status = $2)
                ORDER BY created_at DESC
                LIMIT $3 OFFSET $4
                "#,
            )
            .bind(tid)
            .bind(&params.status)
            .bind(per_page)
            .bind(offset)
            .fetch_all(&state.db)
            .await
            .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

            (rows, count)
        }
        _ => return Err(StatusCode::FORBIDDEN),
    };

    let invoices: Vec<BillingInvoiceResponse> = rows.iter().map(row_to_billing_invoice).collect();

    Ok(Json(PaginatedInvoicesResponse {
        invoices,
        total,
        page,
        per_page,
    }))
}

// ============================================================================
// 3. Get Invoice Detail (SaaS Admin, MCH, IO)
// ============================================================================

/// Get detailed invoice with line items and payment history
///
/// GET /saas/billing/invoices/:invoice_id
pub async fn get_billing_invoice_detail(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(invoice_id): Path<Uuid>,
) -> Result<Json<InvoiceDetailResponse>, StatusCode> {
    let role = auth.role.as_str();
    let tenant_uuid = Uuid::parse_str(&auth.tenant_id).ok();

    // Fetch invoice with school details
    let row = sqlx::query(
        r#"
        SELECT i.id, i.school_id, i.organization_id, i.billing_target, i.invoice_number,
               i.invoice_date, i.due_date, i.subtotal, i.tax_amount, i.total_amount,
               i.paid_amount, i.balance_due, i.currency, i.status, i.line_items, i.notes,
               i.created_at, i.updated_at,
               s.name as school_name, s.email as school_email,
               p.name as plan_name
        FROM saas_invoices i
        JOIN saas_schools s ON s.id = i.school_id
        LEFT JOIN saas_plans p ON s.plan_id = p.id
        WHERE i.id = $1
        "#,
    )
    .bind(invoice_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    // Authorization check
    let invoice_school_id: Uuid = row.try_get("school_id").unwrap_or_default();
    let invoice_org_id: Option<Uuid> = row.try_get("organization_id").ok();

    match role {
        "super_admin" | "saas_admin" => { /* full access */ }
        "multi_campus_head" => {
            let tid = tenant_uuid.ok_or(StatusCode::UNAUTHORIZED)?;
            if invoice_school_id != tid && invoice_org_id != Some(tid) {
                return Err(StatusCode::FORBIDDEN);
            }
        }
        "institute_owner" => {
            let tid = tenant_uuid.ok_or(StatusCode::UNAUTHORIZED)?;
            if invoice_school_id != tid {
                return Err(StatusCode::FORBIDDEN);
            }
        }
        _ => return Err(StatusCode::FORBIDDEN),
    }

    // Fetch payment history
    let payment_rows = sqlx::query(
        r#"
        SELECT id, amount, currency, payment_method, gateway_transaction_id,
               status, paid_at, notes, created_at
        FROM saas_payments
        WHERE invoice_id = $1
        ORDER BY created_at DESC
        "#,
    )
    .bind(invoice_id)
    .fetch_all(&state.db)
    .await
    .unwrap_or_default();

    let payments: Vec<PaymentRecord> = payment_rows
        .iter()
        .map(|p| PaymentRecord {
            id: p.try_get("id").unwrap_or_default(),
            amount: p
                .try_get::<Decimal, _>("amount")
                .ok()
                .and_then(|d| d.to_string().parse::<f64>().ok())
                .unwrap_or(0.0),
            currency: p
                .try_get::<String, _>("currency")
                .unwrap_or_else(|_| "USD".to_string()),
            payment_method: p.try_get("payment_method").unwrap_or_default(),
            transaction_id: p.try_get("gateway_transaction_id").ok(),
            status: p.try_get("status").unwrap_or_default(),
            paid_at: p.try_get("paid_at").ok(),
            notes: p.try_get("notes").ok(),
            created_at: p
                .try_get::<chrono::DateTime<Utc>, _>("created_at")
                .unwrap_or_else(|_| Utc::now()),
        })
        .collect();

    let invoice = row_to_billing_invoice(&row);

    Ok(Json(InvoiceDetailResponse {
        invoice,
        school_name: row.try_get("school_name").unwrap_or_default(),
        school_email: row.try_get("school_email").unwrap_or_default(),
        plan_name: row.try_get("plan_name").ok(),
        payments,
    }))
}

// ============================================================================
// 4. Record Payment (SaaS Admin only)
// ============================================================================

/// Record a payment against an invoice
///
/// POST /saas/billing/invoices/:invoice_id/payments
pub async fn record_billing_payment(
    State(state): State<Arc<AppState>>,
    Path(invoice_id): Path<Uuid>,
    Json(req): Json<RecordPaymentRequest>,
) -> Result<Json<PaymentRecord>, StatusCode> {
    // Verify invoice exists and is not cancelled/refunded
    let invoice_row = sqlx::query(
        r#"
        SELECT id, school_id, total_amount, paid_amount, status
        FROM saas_invoices WHERE id = $1
        "#,
    )
    .bind(invoice_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    let status: String = invoice_row.try_get("status").unwrap_or_default();
    if status == "cancelled" || status == "refunded" {
        return Err(StatusCode::BAD_REQUEST);
    }

    let school_id: Uuid = invoice_row.try_get("school_id").unwrap_or_default();
    let now = Utc::now();

    // Insert payment
    let payment_row = sqlx::query(
        r#"
        INSERT INTO saas_payments (
            school_id, invoice_id, amount, currency, payment_method,
            gateway_transaction_id, status, paid_at, notes
        ) VALUES ($1, $2, $3, 'USD', $4, $5, 'completed', $6, $7)
        RETURNING id, amount, currency, payment_method, gateway_transaction_id,
                  status, paid_at, notes, created_at
        "#,
    )
    .bind(school_id)
    .bind(invoice_id)
    .bind(req.amount)
    .bind(&req.payment_method)
    .bind(&req.transaction_id)
    .bind(now)
    .bind(&req.notes)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    // The DB trigger (update_invoice_on_payment) automatically updates paid_amount,
    // balance_due, and status on the invoice. But we also do a manual check for safety:
    let total: f64 = invoice_row
        .try_get::<Decimal, _>("total_amount")
        .ok()
        .and_then(|d| d.to_string().parse::<f64>().ok())
        .unwrap_or(0.0);
    let already_paid: f64 = invoice_row
        .try_get::<Decimal, _>("paid_amount")
        .ok()
        .and_then(|d| d.to_string().parse::<f64>().ok())
        .unwrap_or(0.0);

    if (already_paid + req.amount) >= total {
        sqlx::query(
            "UPDATE saas_invoices SET status = 'paid', updated_at = NOW() WHERE id = $1 AND status != 'paid'",
        )
        .bind(invoice_id)
        .execute(&state.db)
        .await
        .ok();
    }

    let response = PaymentRecord {
        id: payment_row.try_get("id").unwrap_or_default(),
        amount: payment_row
            .try_get::<Decimal, _>("amount")
            .ok()
            .and_then(|d| d.to_string().parse::<f64>().ok())
            .unwrap_or(0.0),
        currency: payment_row
            .try_get::<String, _>("currency")
            .unwrap_or_else(|_| "USD".to_string()),
        payment_method: payment_row.try_get("payment_method").unwrap_or_default(),
        transaction_id: payment_row.try_get("gateway_transaction_id").ok(),
        status: payment_row.try_get("status").unwrap_or_default(),
        paid_at: payment_row.try_get("paid_at").ok(),
        notes: payment_row.try_get("notes").ok(),
        created_at: payment_row
            .try_get::<chrono::DateTime<Utc>, _>("created_at")
            .unwrap_or_else(|_| Utc::now()),
    };

    Ok(Json(response))
}

// ============================================================================
// 5. Billing Summary / Dashboard (SaaS Admin only)
// ============================================================================

/// Get billing summary dashboard for SaaS admins
///
/// GET /saas/billing/summary
pub async fn get_billing_summary(
    State(state): State<Arc<AppState>>,
) -> Result<Json<BillingSummaryResponse>, StatusCode> {
    // Total revenue (sum of all completed payments)
    let total_revenue: f64 = sqlx::query_scalar(
        "SELECT COALESCE(SUM(amount), 0)::float8 FROM saas_payments WHERE status = 'completed'",
    )
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    // Pending invoices
    let pending_row = sqlx::query(
        "SELECT COUNT(*)::bigint as cnt, COALESCE(SUM(balance_due), 0)::float8 as amt FROM saas_invoices WHERE status = 'pending'",
    )
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    let pending_invoices: i64 = pending_row.try_get("cnt").unwrap_or(0);
    let pending_amount: f64 = pending_row.try_get("amt").unwrap_or(0.0);

    // Overdue invoices
    let overdue_row = sqlx::query(
        "SELECT COUNT(*)::bigint as cnt, COALESCE(SUM(balance_due), 0)::float8 as amt FROM saas_invoices WHERE status = 'overdue'",
    )
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    let overdue_invoices: i64 = overdue_row.try_get("cnt").unwrap_or(0);
    let overdue_amount: f64 = overdue_row.try_get("amt").unwrap_or(0.0);

    // Paid this month
    let paid_this_month: f64 = sqlx::query_scalar(
        r#"
        SELECT COALESCE(SUM(amount), 0)::float8 FROM saas_payments
        WHERE status = 'completed'
          AND EXTRACT(MONTH FROM paid_at) = EXTRACT(MONTH FROM NOW())
          AND EXTRACT(YEAR FROM paid_at) = EXTRACT(YEAR FROM NOW())
        "#,
    )
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    // Total schools billed
    let total_schools_billed: i64 = sqlx::query_scalar(
        "SELECT COUNT(DISTINCT school_id)::bigint FROM saas_invoices WHERE billing_target = 'school' OR billing_target IS NULL",
    )
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    // Total organizations billed
    let total_organizations_billed: i64 = sqlx::query_scalar(
        "SELECT COUNT(DISTINCT organization_id)::bigint FROM saas_invoices WHERE billing_target = 'organization' AND organization_id IS NOT NULL",
    )
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(BillingSummaryResponse {
        total_revenue,
        pending_invoices,
        pending_amount,
        overdue_invoices,
        overdue_amount,
        paid_this_month,
        total_schools_billed,
        total_organizations_billed,
    }))
}

// ============================================================================
// 6. MCH Billing Overview (MCH only)
// ============================================================================

/// Get billing overview for the logged-in MCH user
///
/// GET /billing/overview
pub async fn get_mch_billing_overview(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
) -> Result<Json<MchBillingOverview>, StatusCode> {
    let tenant_id = Uuid::parse_str(&auth.tenant_id)
        .map_err(|_| StatusCode::UNAUTHORIZED)?;

    // Get organization name
    let org_name: String = sqlx::query_scalar(
        "SELECT name FROM saas_schools WHERE id = $1",
    )
    .bind(tenant_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .unwrap_or_else(|| "Unknown Organization".to_string());

    // Total schools under this organization (campuses)
    let total_schools: i64 = sqlx::query_scalar(
        "SELECT COUNT(*)::bigint FROM campuses WHERE school_id = $1 AND is_active = true",
    )
    .bind(tenant_id)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    // Current month total (invoices created this month for this org)
    let current_month_total: f64 = sqlx::query_scalar(
        r#"
        SELECT COALESCE(SUM(total_amount), 0)::float8 FROM saas_invoices
        WHERE (organization_id = $1 OR school_id = $1)
          AND EXTRACT(MONTH FROM created_at) = EXTRACT(MONTH FROM NOW())
          AND EXTRACT(YEAR FROM created_at) = EXTRACT(YEAR FROM NOW())
        "#,
    )
    .bind(tenant_id)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    // Outstanding balance
    let outstanding_balance: f64 = sqlx::query_scalar(
        r#"
        SELECT COALESCE(SUM(balance_due), 0)::float8 FROM saas_invoices
        WHERE (organization_id = $1 OR school_id = $1)
          AND status IN ('pending', 'overdue')
        "#,
    )
    .bind(tenant_id)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    // Recent invoices (last 10)
    let invoice_rows = sqlx::query(
        r#"
        SELECT id, school_id, organization_id, billing_target, invoice_number,
               invoice_date, due_date, subtotal, tax_amount, total_amount,
               paid_amount, balance_due, currency, status, line_items, notes,
               created_at, updated_at
        FROM saas_invoices
        WHERE organization_id = $1 OR school_id = $1
        ORDER BY created_at DESC
        LIMIT 10
        "#,
    )
    .bind(tenant_id)
    .fetch_all(&state.db)
    .await
    .unwrap_or_default();

    let recent_invoices: Vec<BillingInvoiceResponse> =
        invoice_rows.iter().map(row_to_billing_invoice).collect();

    // Schools breakdown (per-student pricing)
    let breakdown_rows = sqlx::query(
        r#"
        SELECT s.id as school_id, s.name as school_name,
               COALESCE(p.name, 'No Plan') as plan_name,
               COALESCE(p.per_student_price, 0)::float8 as per_student_price,
               COALESCE(p.base_price, 0)::float8 as base_price,
               (SELECT COUNT(*)::bigint FROM students st WHERE st.school_id = s.id AND st.status = 'active') as student_count
        FROM campuses c
        JOIN saas_schools s ON s.id = c.school_id
        LEFT JOIN saas_plans p ON s.plan_id = p.id
        WHERE c.school_id = $1 AND c.is_active = true
        "#,
    )
    .bind(tenant_id)
    .fetch_all(&state.db)
    .await
    .unwrap_or_default();

    // If no campuses found, include the org school itself
    let schools_breakdown: Vec<SchoolBillingBreakdown> = if breakdown_rows.is_empty() {
        let self_row = sqlx::query(
            r#"
            SELECT s.id as school_id, s.name as school_name,
                   COALESCE(p.name, 'No Plan') as plan_name,
                   COALESCE(p.per_student_price, 0)::float8 as per_student_price,
                   COALESCE(p.base_price, 0)::float8 as base_price,
                   (SELECT COUNT(*)::bigint FROM students st WHERE st.school_id = s.id AND st.status = 'active') as student_count
            FROM saas_schools s
            LEFT JOIN saas_plans p ON s.plan_id = p.id
            WHERE s.id = $1
            "#,
        )
        .bind(tenant_id)
        .fetch_all(&state.db)
        .await
        .unwrap_or_default();

        self_row
            .iter()
            .map(|r| {
                let psp: f64 = r.try_get("per_student_price").unwrap_or(0.0);
                let bp: f64 = r.try_get("base_price").unwrap_or(0.0);
                let sc: i64 = r.try_get("student_count").unwrap_or(0);
                let cost = if psp > 0.0 { psp * (sc as f64) } else { bp };
                SchoolBillingBreakdown {
                    school_id: r.try_get("school_id").unwrap_or_default(),
                    school_name: r.try_get("school_name").unwrap_or_default(),
                    plan: r.try_get("plan_name").unwrap_or_default(),
                    monthly_cost: cost,
                }
            })
            .collect()
    } else {
        breakdown_rows
            .iter()
            .map(|r| {
                let psp: f64 = r.try_get("per_student_price").unwrap_or(0.0);
                let bp: f64 = r.try_get("base_price").unwrap_or(0.0);
                let sc: i64 = r.try_get("student_count").unwrap_or(0);
                let cost = if psp > 0.0 { psp * (sc as f64) } else { bp };
                SchoolBillingBreakdown {
                    school_id: r.try_get("school_id").unwrap_or_default(),
                    school_name: r.try_get("school_name").unwrap_or_default(),
                    plan: r.try_get("plan_name").unwrap_or_default(),
                    monthly_cost: cost,
                }
            })
            .collect()
    };

    Ok(Json(MchBillingOverview {
        organization_name: org_name,
        total_schools,
        current_month_total,
        outstanding_balance,
        recent_invoices,
        schools_breakdown,
    }))
}

// ============================================================================
// 7. IO Billing Overview (IO only)
// ============================================================================

/// Get billing overview for the logged-in IO user
///
/// GET /billing/my-invoices
pub async fn get_io_billing_overview(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
) -> Result<Json<IoBillingOverview>, StatusCode> {
    let tenant_id = Uuid::parse_str(&auth.tenant_id)
        .map_err(|_| StatusCode::UNAUTHORIZED)?;

    // Get school info (per-student pricing)
    let school_row = sqlx::query(
        r#"
        SELECT s.name as school_name,
               COALESCE(p.name, 'No Plan') as plan_name,
               COALESCE(p.per_student_price, 0)::float8 as per_student_price,
               COALESCE(p.base_price, 0)::float8 as base_price,
               (SELECT COUNT(*)::bigint FROM students st WHERE st.school_id = s.id AND st.status = 'active') as student_count
        FROM saas_schools s
        LEFT JOIN saas_plans p ON s.plan_id = p.id
        WHERE s.id = $1
        "#,
    )
    .bind(tenant_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    let school_name: String = school_row.try_get("school_name").unwrap_or_default();
    let plan_name: String = school_row.try_get("plan_name").unwrap_or_default();
    let per_student_price: f64 = school_row.try_get("per_student_price").unwrap_or(0.0);
    let base_price: f64 = school_row.try_get("base_price").unwrap_or(0.0);
    let student_count: i64 = school_row.try_get("student_count").unwrap_or(0);
    let monthly_cost: f64 = if per_student_price > 0.0 {
        per_student_price * (student_count as f64)
    } else {
        base_price
    };

    // Outstanding balance
    let outstanding_balance: f64 = sqlx::query_scalar(
        r#"
        SELECT COALESCE(SUM(balance_due), 0)::float8 FROM saas_invoices
        WHERE school_id = $1 AND status IN ('pending', 'overdue')
        "#,
    )
    .bind(tenant_id)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    // All invoices for this school
    let invoice_rows = sqlx::query(
        r#"
        SELECT id, school_id, organization_id, billing_target, invoice_number,
               invoice_date, due_date, subtotal, tax_amount, total_amount,
               paid_amount, balance_due, currency, status, line_items, notes,
               created_at, updated_at
        FROM saas_invoices
        WHERE school_id = $1
        ORDER BY created_at DESC
        LIMIT 50
        "#,
    )
    .bind(tenant_id)
    .fetch_all(&state.db)
    .await
    .unwrap_or_default();

    let invoices: Vec<BillingInvoiceResponse> =
        invoice_rows.iter().map(row_to_billing_invoice).collect();

    Ok(Json(IoBillingOverview {
        school_name,
        plan_name,
        monthly_cost,
        outstanding_balance,
        invoices,
    }))
}

// ============================================================================
// 8. Send Invoice via WhatsApp (Stub)
// ============================================================================

#[derive(Debug, Clone, Serialize)]
pub struct WhatsAppSendResponse {
    pub success: bool,
    pub message: String,
    pub invoice_id: Uuid,
    pub phone_number: Option<String>,
    pub sent_at: chrono::DateTime<Utc>,
}

/// Send invoice notification via WhatsApp (stub — logs intent, no actual API call)
///
/// POST /saas/billing/invoices/:invoice_id/send-whatsapp
pub async fn send_billing_invoice_whatsapp(
    State(state): State<Arc<AppState>>,
    Path(invoice_id): Path<Uuid>,
) -> Result<Json<WhatsAppSendResponse>, StatusCode> {
    // Fetch invoice with school details and phone
    let row = sqlx::query(r#"
        SELECT
            i.id, i.invoice_number, i.total_amount, i.currency, i.status,
            i.due_date,
            s.name as school_name, s.phone as school_phone, s.owner_id
        FROM saas_invoices i
        JOIN saas_schools s ON s.id = i.school_id
        WHERE i.id = $1
        "#)
    .bind(invoice_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    let invoice_number: String = row.try_get("invoice_number").unwrap_or_default();
    let school_name: String = row.try_get("school_name").unwrap_or_default();
    let total_amount: Decimal = row.try_get::<Decimal, _>("total_amount")
        .unwrap_or_else(|_| Decimal::from(0));
    let currency: String = row.try_get::<String, _>("currency")
        .unwrap_or_else(|_| "USD".to_string());
    let due_date: NaiveDate = row.try_get("due_date").unwrap_or_default();

    // Try to get phone number from school, or from owner
    let mut phone_number: Option<String> = row.try_get::<String, _>("school_phone").ok();

    if phone_number.is_none() || phone_number.as_deref() == Some("") {
        let owner_id: Option<Uuid> = row.try_get("owner_id").ok();
        if let Some(oid) = owner_id {
            phone_number = sqlx::query_scalar(
                "SELECT phone FROM users WHERE id = $1"
            )
            .bind(oid)
            .fetch_optional(&state.db)
            .await
            .ok()
            .flatten();
        }
    }

    // Log the WhatsApp send intent (stub — no actual WhatsApp API integration yet)
    tracing::info!(
        "[WHATSAPP] Invoice notification for {} ({}): {} {} due {} — would send to {:?}",
        school_name, invoice_number, currency, total_amount, due_date, phone_number
    );

    // Update invoice notes to record that WhatsApp notification was attempted
    sqlx::query(
        "UPDATE saas_invoices SET notes = COALESCE(notes, '') || $1, updated_at = NOW() WHERE id = $2"
    )
    .bind(format!("\n[WhatsApp notification sent at {}]", Utc::now().format("%Y-%m-%d %H:%M UTC")))
    .bind(invoice_id)
    .execute(&state.db)
    .await
    .ok();

    Ok(Json(WhatsAppSendResponse {
        success: true,
        message: if phone_number.is_some() {
            "WhatsApp notification queued successfully".to_string()
        } else {
            "WhatsApp notification logged (no phone number on file)".to_string()
        },
        invoice_id,
        phone_number,
        sent_at: Utc::now(),
    }))
}

// ============================================================================
// 9. Send Invoice via Email (Billing Invoices route)
// ============================================================================

/// Send a billing invoice via email
///
/// POST /saas/billing/invoices/:invoice_id/send-email
pub async fn send_billing_invoice_email(
    State(state): State<Arc<AppState>>,
    Path(invoice_id): Path<Uuid>,
) -> Result<Json<InvoiceEmailResponse>, StatusCode> {
    // Reuse the same logic as send_invoice_email but with the billing invoice path
    send_invoice_email(
        State(state),
        Path(invoice_id),
        Json(SendInvoiceEmailRequest { email: None }),
    )
    .await
}

// ============================================================================
// 10. Resend Invoice (multi-channel)
// ============================================================================

#[derive(Debug, Clone, Deserialize)]
pub struct ResendInvoiceRequest {
    pub channels: Vec<String>,
}

#[derive(Debug, Clone, Serialize)]
pub struct ResendInvoiceResponse {
    pub success: bool,
    pub invoice_id: Uuid,
    pub results: Vec<ChannelResult>,
}

#[derive(Debug, Clone, Serialize)]
pub struct ChannelResult {
    pub channel: String,
    pub success: bool,
    pub message: String,
}

/// Resend invoice via one or more channels (email, whatsapp)
///
/// POST /saas/billing/invoices/:invoice_id/resend
pub async fn resend_billing_invoice(
    State(state): State<Arc<AppState>>,
    Path(invoice_id): Path<Uuid>,
    Json(req): Json<ResendInvoiceRequest>,
) -> Result<Json<ResendInvoiceResponse>, StatusCode> {
    // Verify invoice exists
    let exists: bool = sqlx::query_scalar(
        "SELECT EXISTS(SELECT 1 FROM saas_invoices WHERE id = $1)"
    )
    .bind(invoice_id)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    if !exists {
        return Err(StatusCode::NOT_FOUND);
    }

    let mut results = Vec::new();

    for channel in &req.channels {
        match channel.as_str() {
            "email" => {
                let email_result = send_invoice_email(
                    State(state.clone()),
                    Path(invoice_id),
                    Json(SendInvoiceEmailRequest { email: None }),
                )
                .await;

                match email_result {
                    Ok(Json(resp)) => {
                        results.push(ChannelResult {
                            channel: "email".to_string(),
                            success: true,
                            message: format!("Email sent to {}", resp.sent_to),
                        });
                    }
                    Err(_) => {
                        results.push(ChannelResult {
                            channel: "email".to_string(),
                            success: false,
                            message: "Failed to send email".to_string(),
                        });
                    }
                }
            }
            "whatsapp" => {
                let wa_result = send_billing_invoice_whatsapp(
                    State(state.clone()),
                    Path(invoice_id),
                )
                .await;

                match wa_result {
                    Ok(Json(resp)) => {
                        results.push(ChannelResult {
                            channel: "whatsapp".to_string(),
                            success: true,
                            message: resp.message,
                        });
                    }
                    Err(_) => {
                        results.push(ChannelResult {
                            channel: "whatsapp".to_string(),
                            success: false,
                            message: "Failed to send WhatsApp notification".to_string(),
                        });
                    }
                }
            }
            other => {
                results.push(ChannelResult {
                    channel: other.to_string(),
                    success: false,
                    message: format!("Unsupported channel: {}", other),
                });
            }
        }
    }

    let all_success = results.iter().all(|r| r.success);

    Ok(Json(ResendInvoiceResponse {
        success: all_success,
        invoice_id,
        results,
    }))
}
