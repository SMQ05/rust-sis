use axum::{
    Extension, Json,
    extract::{Query, State},
    http::StatusCode,
};
use chrono::NaiveDateTime;
use serde::{Deserialize, Serialize};
use sqlx::FromRow;
use std::sync::Arc;
use uuid::Uuid;
use validator::Validate;

use crate::AppState;
use crate::middleware::auth::AuthUser;

#[derive(Debug, Serialize, Deserialize, FromRow)]
pub struct Invoice {
    pub id: Uuid,
    pub tenant_id: Uuid,
    pub student_id: Uuid,
    pub invoice_number: String,
    pub description: String,
    pub amount: f64,
    pub tax: f64,
    pub total: f64,
    pub status: String,
    pub due_date: chrono::NaiveDate,
    pub paid_at: Option<NaiveDateTime>,
    pub created_at: NaiveDateTime,
}

#[derive(Debug, Serialize, Deserialize, FromRow)]
pub struct Payment {
    pub id: Uuid,
    pub tenant_id: Uuid,
    pub invoice_id: Uuid,
    pub amount: f64,
    pub method: String,
    pub reference_number: Option<String>,
    pub status: String,
    pub processed_at: NaiveDateTime,
}

#[derive(Debug, Deserialize, Validate)]
pub struct CreateInvoiceRequest {
    pub student_id: String,
    #[validate(length(min = 1))]
    pub description: String,
    #[validate(range(min = 0.01))]
    pub amount: f64,
    pub tax: Option<f64>,
    pub due_date: String,
}

#[derive(Debug, Deserialize)]
pub struct FinanceQuery {
    pub student_id: Option<String>,
    pub status: Option<String>,
}

/// GET /api/v1/invoices - List invoices.
pub async fn list_invoices(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Query(_query): Query<FinanceQuery>,
) -> Result<Json<Vec<Invoice>>, StatusCode> {
    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let invoices = sqlx::query_as::<_, Invoice>(
        "SELECT * FROM invoices WHERE tenant_id = $1 ORDER BY created_at DESC LIMIT 100",
    )
    .bind(tenant_id)
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(invoices))
}

/// POST /api/v1/invoices - Create a new invoice.
pub async fn create_invoice(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(payload): Json<CreateInvoiceRequest>,
) -> Result<(StatusCode, Json<Invoice>), StatusCode> {
    payload.validate().map_err(|_| StatusCode::BAD_REQUEST)?;
    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;
    let student_id: Uuid = payload
        .student_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;
    let tax = payload.tax.unwrap_or(0.0);
    let total = payload.amount + tax;
    let due_date = chrono::NaiveDate::parse_from_str(&payload.due_date, "%Y-%m-%d")
        .map_err(|_| StatusCode::BAD_REQUEST)?;
    let invoice_number = format!("INV-{}", chrono::Utc::now().format("%Y%m%d%H%M%S"));

    let invoice = sqlx::query_as::<_, Invoice>(
        r#"INSERT INTO invoices (id, tenant_id, student_id, invoice_number, description, amount, tax, total, status, due_date)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'pending', $9)
           RETURNING *"#,
    )
    .bind(Uuid::new_v4())
    .bind(tenant_id)
    .bind(student_id)
    .bind(&invoice_number)
    .bind(&payload.description)
    .bind(payload.amount)
    .bind(tax)
    .bind(total)
    .bind(due_date)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok((StatusCode::CREATED, Json(invoice)))
}

/// GET /api/v1/payments - List payments.
pub async fn list_payments(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
) -> Result<Json<Vec<Payment>>, StatusCode> {
    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let payments = sqlx::query_as::<_, Payment>(
        "SELECT * FROM payments WHERE tenant_id = $1 ORDER BY processed_at DESC LIMIT 100",
    )
    .bind(tenant_id)
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(payments))
}
