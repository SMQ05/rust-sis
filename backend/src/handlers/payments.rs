//! Payment Gateway Integration Handlers

use axum::{
    extract::{Path, Query, State},
    http::StatusCode,
    Extension, Json,
};
use chrono::NaiveDateTime;
use serde::{Deserialize, Serialize};
use sqlx::FromRow;
use std::sync::Arc;
use uuid::Uuid;
use validator::Validate;

use crate::AppState;
use crate::middleware::auth::AuthUser;

// ==================== STRIPE ====================

#[derive(Debug, Serialize, Deserialize, FromRow)]
pub struct StripeCustomer {
    pub id: Uuid,
    pub tenant_id: Uuid,
    pub user_id: Uuid,
    pub stripe_customer_id: String,
    pub email: String,
    pub name: Option<String>,
    pub created_at: NaiveDateTime,
}

#[derive(Debug, Serialize, Deserialize, FromRow)]
pub struct StripeSubscription {
    pub id: Uuid,
    pub tenant_id: Uuid,
    pub stripe_subscription_id: String,
    pub stripe_customer_id: String,
    pub plan_id: String,
    pub status: String,
    pub current_period_start: NaiveDateTime,
    pub current_period_end: NaiveDateTime,
    pub cancel_at_period_end: bool,
    pub canceled_at: Option<NaiveDateTime>,
    pub created_at: NaiveDateTime,
}

#[derive(Debug, Deserialize, Validate)]
pub struct CreateStripeCustomerRequest {
    pub user_id: String,
    pub email: String,
    pub name: Option<String>,
}

#[derive(Debug, Deserialize, Validate)]
pub struct CreateStripeSubscriptionRequest {
    pub customer_id: String,
    pub price_id: String,
}

#[derive(Debug, Deserialize, Validate)]
pub struct ProcessStripePaymentRequest {
    pub customer_id: String,
    #[validate(range(min = 0.01))]
    pub amount: f64,
    pub currency: String,
    pub description: Option<String>,
}

/// Create Stripe Customer
pub async fn create_stripe_customer(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(req): Json<CreateStripeCustomerRequest>,
) -> Result<(StatusCode, Json<StripeCustomer>), StatusCode> {
    let tenant_id = Uuid::parse_str(&auth.tenant_id).map_err(|_| StatusCode::BAD_REQUEST)?;
    let user_id = Uuid::parse_str(&req.user_id).map_err(|_| StatusCode::BAD_REQUEST)?;

    // Generate Stripe customer ID (in real implementation, call Stripe API)
    let stripe_customer_id = format!("cus_{}", Uuid::new_v4().to_string().replace("-", ""));

    let customer = sqlx::query_as::<_, StripeCustomer>(r#"
        INSERT INTO stripe_customers (id, tenant_id, user_id, stripe_customer_id, email, name)
        VALUES ($1, $2, $3, $4, $5, $6)
        RETURNING *
        "#)
    .bind(Uuid::new_v4())
    .bind(tenant_id)
    .bind(user_id)
    .bind(&stripe_customer_id)
    .bind(&req.email)
    .bind(&req.name)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok((StatusCode::CREATED, Json(customer)))
}

/// List Stripe Customers
pub async fn list_stripe_customers(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
) -> Result<Json<Vec<StripeCustomer>>, StatusCode> {
    let tenant_id = Uuid::parse_str(&auth.tenant_id).map_err(|_| StatusCode::BAD_REQUEST)?;

    let customers = sqlx::query_as::<_, StripeCustomer>("SELECT * FROM stripe_customers WHERE tenant_id = $1 ORDER BY created_at DESC")
    .bind(tenant_id)
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(customers))
}

/// Create Stripe Subscription
pub async fn create_stripe_subscription(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(req): Json<CreateStripeSubscriptionRequest>,
) -> Result<(StatusCode, Json<StripeSubscription>), StatusCode> {
    let tenant_id = Uuid::parse_str(&auth.tenant_id).map_err(|_| StatusCode::BAD_REQUEST)?;

    // Verify customer exists
    let customer: StripeCustomer = sqlx::query_as::<_, StripeCustomer>("SELECT * FROM stripe_customers WHERE stripe_customer_id = $1 AND tenant_id = $2")
    .bind(&req.customer_id)
    .bind(tenant_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    // Generate Stripe subscription ID (in real implementation, call Stripe API)
    let stripe_subscription_id = format!("sub_{}", Uuid::new_v4().to_string().replace("-", ""));
    let now = chrono::Utc::now().naive_utc();
    let period_end = now + chrono::Duration::days(30);

    let subscription = sqlx::query_as::<_, StripeSubscription>(r#"
        INSERT INTO stripe_subscriptions (id, tenant_id, stripe_subscription_id, stripe_customer_id, plan_id, status, 
                                          current_period_start, current_period_end, cancel_at_period_end)
        VALUES ($1, $2, $3, $4, $5, 'active', $6, $7, false)
        RETURNING *
        "#)
    .bind(Uuid::new_v4())
    .bind(tenant_id)
    .bind(&stripe_subscription_id)
    .bind(&req.customer_id)
    .bind(&req.price_id)
    .bind(now)
    .bind(period_end)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok((StatusCode::CREATED, Json(subscription)))
}

/// List Stripe Subscriptions
pub async fn list_stripe_subscriptions(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Query(query): Query<serde_json::Value>,
) -> Result<Json<Vec<StripeSubscription>>, StatusCode> {
    let tenant_id = Uuid::parse_str(&auth.tenant_id).map_err(|_| StatusCode::BAD_REQUEST)?;

    let customer_filter = query.get("customer_id").and_then(|v| v.as_str());

    let subscriptions = sqlx::query_as::<_, StripeSubscription>(r#"
        SELECT * FROM stripe_subscriptions 
        WHERE tenant_id = $1 
        AND ($2::text IS NULL OR stripe_customer_id = $2)
        ORDER BY created_at DESC
        "#)
    .bind(tenant_id)
    .bind(customer_filter)
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(subscriptions))
}

/// Cancel Stripe Subscription
pub async fn cancel_stripe_subscription(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
) -> Result<Json<StripeSubscription>, StatusCode> {
    let tenant_id = Uuid::parse_str(&auth.tenant_id).map_err(|_| StatusCode::BAD_REQUEST)?;

    let subscription = sqlx::query_as::<_, StripeSubscription>(r#"
        UPDATE stripe_subscriptions 
        SET cancel_at_period_end = true, canceled_at = NOW(), status = 'canceled'
        WHERE id = $1 AND tenant_id = $2
        RETURNING *
        "#)
    .bind(id)
    .bind(tenant_id)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(subscription))
}

/// Process Stripe Payment
pub async fn process_stripe_payment(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(req): Json<ProcessStripePaymentRequest>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let tenant_id = Uuid::parse_str(&auth.tenant_id).map_err(|_| StatusCode::BAD_REQUEST)?;

    // Verify customer exists
    let _: StripeCustomer = sqlx::query_as::<_, StripeCustomer>("SELECT * FROM stripe_customers WHERE stripe_customer_id = $1 AND tenant_id = $2")
    .bind(&req.customer_id)
    .bind(tenant_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    // In real implementation, call Stripe PaymentIntent API
    let payment_intent_id = format!("pi_{}", Uuid::new_v4().to_string().replace("-", ""));

    Ok(Json(serde_json::json!({
        "payment_intent_id": payment_intent_id,
        "status": "requires_confirmation",
        "client_secret": format!("{}_secret_{}", payment_intent_id, Uuid::new_v4().to_string().replace("-", ""))
    })))
}

/// Handle Stripe Webhook
pub async fn stripe_webhook(
    State(state): State<Arc<AppState>>,
    Json(payload): Json<serde_json::Value>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    // In real implementation, verify webhook signature
    let event_type = payload.get("type").and_then(|v| v.as_str()).unwrap_or("unknown");
    
    match event_type {
        "payment_intent.succeeded" => {
            // Handle successful payment
            tracing::info!("Payment succeeded");
        }
        "payment_intent.payment_failed" => {
            // Handle failed payment
            tracing::info!("Payment failed");
        }
        "customer.subscription.created" => {
            tracing::info!("Subscription created");
        }
        "customer.subscription.deleted" => {
            tracing::info!("Subscription deleted");
        }
        _ => {
            tracing::info!("Unhandled Stripe event: {}", event_type);
        }
    }

    Ok(Json(serde_json::json!({"received": true, "type": event_type})))
}

// ==================== PAYPAL ====================

#[derive(Debug, Serialize, Deserialize, FromRow)]
pub struct PaypalOrder {
    pub id: Uuid,
    pub tenant_id: Uuid,
    pub paypal_order_id: String,
    pub user_id: Option<Uuid>,
    pub amount: f64,
    pub currency: String,
    pub status: String,
    pub description: Option<String>,
    pub created_at: NaiveDateTime,
    pub captured_at: Option<NaiveDateTime>,
}

#[derive(Debug, Deserialize, Validate)]
pub struct CreatePaypalOrderRequest {
    #[validate(range(min = 0.01))]
    pub amount: f64,
    pub currency: String,
    pub description: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct CapturePaypalOrderRequest {
    pub order_id: String,
}

/// Create PayPal Order
pub async fn create_paypal_order(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(req): Json<CreatePaypalOrderRequest>,
) -> Result<(StatusCode, Json<PaypalOrder>), StatusCode> {
    let tenant_id = Uuid::parse_str(&auth.tenant_id).map_err(|_| StatusCode::BAD_REQUEST)?;
    let user_id = Uuid::parse_str(&auth.user_id).ok();

    // Generate PayPal order ID (in real implementation, call PayPal API)
    let paypal_order_id = format!("PAYPAL-ORDER-{}", Uuid::new_v4().to_string().replace("-", ""));

    let order = sqlx::query_as::<_, PaypalOrder>(r#"
        INSERT INTO paypal_orders (id, tenant_id, paypal_order_id, user_id, amount, currency, status, description)
        VALUES ($1, $2, $3, $4, $5, $6, 'created', $7)
        RETURNING *
        "#)
    .bind(Uuid::new_v4())
    .bind(tenant_id)
    .bind(&paypal_order_id)
    .bind(user_id)
    .bind(req.amount)
    .bind(&req.currency)
    .bind(&req.description)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok((StatusCode::CREATED, Json(order)))
}

/// Capture PayPal Order
pub async fn capture_paypal_order(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(req): Json<CapturePaypalOrderRequest>,
) -> Result<Json<PaypalOrder>, StatusCode> {
    let tenant_id = Uuid::parse_str(&auth.tenant_id).map_err(|_| StatusCode::BAD_REQUEST)?;

    let order = sqlx::query_as::<_, PaypalOrder>(r#"
        UPDATE paypal_orders 
        SET status = 'captured', captured_at = NOW()
        WHERE paypal_order_id = $1 AND tenant_id = $2
        RETURNING *
        "#)
    .bind(&req.order_id)
    .bind(tenant_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    Ok(Json(order))
}

/// List PayPal Orders
pub async fn list_paypal_orders(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
) -> Result<Json<Vec<PaypalOrder>>, StatusCode> {
    let tenant_id = Uuid::parse_str(&auth.tenant_id).map_err(|_| StatusCode::BAD_REQUEST)?;

    let orders = sqlx::query_as::<_, PaypalOrder>("SELECT * FROM paypal_orders WHERE tenant_id = $1 ORDER BY created_at DESC")
    .bind(tenant_id)
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(orders))
}

/// Handle PayPal Webhook
pub async fn paypal_webhook(
    State(_state): State<Arc<AppState>>,
    Json(payload): Json<serde_json::Value>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    // In real implementation, verify webhook signature
    let event_type = payload.get("event_type").and_then(|v| v.as_str()).unwrap_or("unknown");
    
    match event_type {
        "CHECKOUT.ORDER.APPROVED" => {
            tracing::info!("PayPal order approved");
        }
        "CHECKOUT.ORDER.COMPLETED" => {
            tracing::info!("PayPal order completed");
        }
        "PAYMENT.CAPTURE.COMPLETED" => {
            tracing::info!("PayPal payment captured");
        }
        _ => {
            tracing::info!("Unhandled PayPal event: {}", event_type);
        }
    }

    Ok(Json(serde_json::json!({"received": true, "type": event_type})))
}

// ==================== PAYMENT METHODS ====================

#[derive(Debug, Serialize, Deserialize, FromRow)]
pub struct PaymentMethod {
    pub id: Uuid,
    pub tenant_id: Uuid,
    pub user_id: Uuid,
    pub provider: String,
    pub payment_method_id: String,
    pub card_brand: Option<String>,
    pub card_last4: Option<String>,
    pub card_exp_month: Option<i32>,
    pub card_exp_year: Option<i32>,
    pub is_default: bool,
    pub billing_name: Option<String>,
    pub billing_email: Option<String>,
    pub created_at: NaiveDateTime,
}

#[derive(Debug, Deserialize, Validate)]
pub struct AddPaymentMethodRequest {
    pub provider: String,
    pub payment_method_id: String,
    pub card_brand: Option<String>,
    pub card_last4: Option<String>,
    pub card_exp_month: Option<i32>,
    pub card_exp_year: Option<i32>,
    pub billing_name: Option<String>,
    pub billing_email: Option<String>,
    pub set_default: Option<bool>,
}

#[derive(Debug, Deserialize)]
pub struct UpdatePaymentMethodRequest {
    pub card_exp_month: Option<i32>,
    pub card_exp_year: Option<i32>,
    pub billing_name: Option<String>,
    pub billing_email: Option<String>,
}

/// List Payment Methods
pub async fn list_payment_methods(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
) -> Result<Json<Vec<PaymentMethod>>, StatusCode> {
    let tenant_id = Uuid::parse_str(&auth.tenant_id).map_err(|_| StatusCode::BAD_REQUEST)?;
    let user_id = Uuid::parse_str(&auth.user_id).map_err(|_| StatusCode::BAD_REQUEST)?;

    let methods = sqlx::query_as::<_, PaymentMethod>(r#"
        SELECT * FROM payment_methods 
        WHERE tenant_id = $1 AND user_id = $2 
        ORDER BY is_default DESC, created_at DESC
        "#)
    .bind(tenant_id)
    .bind(user_id)
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(methods))
}

/// Add Payment Method
pub async fn add_payment_method(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(req): Json<AddPaymentMethodRequest>,
) -> Result<(StatusCode, Json<PaymentMethod>), StatusCode> {
    let tenant_id = Uuid::parse_str(&auth.tenant_id).map_err(|_| StatusCode::BAD_REQUEST)?;
    let user_id = Uuid::parse_str(&auth.user_id).map_err(|_| StatusCode::BAD_REQUEST)?;

    // If setting as default, unset existing default
    if req.set_default.unwrap_or(false) {
        sqlx::query("UPDATE payment_methods SET is_default = false WHERE tenant_id = $1 AND user_id = $2")
        .bind(tenant_id)
        .bind(user_id)
        .execute(&state.db)
        .await
        .ok();
    }

    let method = sqlx::query_as::<_, PaymentMethod>(r#"
        INSERT INTO payment_methods (id, tenant_id, user_id, provider, payment_method_id, card_brand, card_last4,
                                     card_exp_month, card_exp_year, is_default, billing_name, billing_email)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
        RETURNING *
        "#)
    .bind(Uuid::new_v4())
    .bind(tenant_id)
    .bind(user_id)
    .bind(&req.provider)
    .bind(&req.payment_method_id)
    .bind(&req.card_brand)
    .bind(&req.card_last4)
    .bind(req.card_exp_month)
    .bind(req.card_exp_year)
    .bind(req.set_default.unwrap_or(false))
    .bind(&req.billing_name)
    .bind(&req.billing_email)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok((StatusCode::CREATED, Json(method)))
}

/// Update Payment Method
pub async fn update_payment_method(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
    Json(req): Json<UpdatePaymentMethodRequest>,
) -> Result<Json<PaymentMethod>, StatusCode> {
    let tenant_id = Uuid::parse_str(&auth.tenant_id).map_err(|_| StatusCode::BAD_REQUEST)?;
    let user_id = Uuid::parse_str(&auth.user_id).map_err(|_| StatusCode::BAD_REQUEST)?;

    let method = sqlx::query_as::<_, PaymentMethod>(r#"
        UPDATE payment_methods SET
            card_exp_month = COALESCE($1, card_exp_month),
            card_exp_year = COALESCE($2, card_exp_year),
            billing_name = COALESCE($3, billing_name),
            billing_email = COALESCE($4, billing_email)
        WHERE id = $5 AND tenant_id = $6 AND user_id = $7
        RETURNING *
        "#)
    .bind(req.card_exp_month)
    .bind(req.card_exp_year)
    .bind(&req.billing_name)
    .bind(&req.billing_email)
    .bind(id)
    .bind(tenant_id)
    .bind(user_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    Ok(Json(method))
}

/// Delete Payment Method
pub async fn delete_payment_method(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let tenant_id = Uuid::parse_str(&auth.tenant_id).map_err(|_| StatusCode::BAD_REQUEST)?;
    let user_id = Uuid::parse_str(&auth.user_id).map_err(|_| StatusCode::BAD_REQUEST)?;

    sqlx::query("DELETE FROM payment_methods WHERE id = $1 AND tenant_id = $2 AND user_id = $3")
    .bind(id)
    .bind(tenant_id)
    .bind(user_id)
    .execute(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(serde_json::json!({"message": "Payment method deleted"})))
}

/// Set Default Payment Method
pub async fn set_default_payment_method(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
) -> Result<Json<PaymentMethod>, StatusCode> {
    let tenant_id = Uuid::parse_str(&auth.tenant_id).map_err(|_| StatusCode::BAD_REQUEST)?;
    let user_id = Uuid::parse_str(&auth.user_id).map_err(|_| StatusCode::BAD_REQUEST)?;

    // Unset existing default
    sqlx::query("UPDATE payment_methods SET is_default = false WHERE tenant_id = $1 AND user_id = $2")
    .bind(tenant_id)
    .bind(user_id)
    .execute(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    // Set new default
    let method = sqlx::query_as::<_, PaymentMethod>(r#"
        UPDATE payment_methods SET is_default = true
        WHERE id = $1 AND tenant_id = $2 AND user_id = $3
        RETURNING *
        "#)
    .bind(id)
    .bind(tenant_id)
    .bind(user_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    Ok(Json(method))
}

// ==================== TRANSACTIONS ====================

#[derive(Debug, Serialize, Deserialize, FromRow)]
pub struct Transaction {
    pub id: Uuid,
    pub tenant_id: Uuid,
    pub user_id: Option<Uuid>,
    pub gateway: String,
    pub gateway_transaction_id: String,
    pub amount: f64,
    pub currency: String,
    pub status: String,
    pub transaction_type: String,
    pub description: Option<String>,
    pub metadata: Option<serde_json::Value>,
    pub processed_at: NaiveDateTime,
    pub created_at: NaiveDateTime,
}

#[derive(Debug, Deserialize, Validate)]
pub struct CreateRefundRequest {
    pub reason: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct TransactionQuery {
    pub user_id: Option<String>,
    pub gateway: Option<String>,
    pub status: Option<String>,
    pub limit: Option<i32>,
    pub page: Option<i32>,
}

/// List Transactions
pub async fn list_transactions(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Query(query): Query<TransactionQuery>,
) -> Result<Json<Vec<Transaction>>, StatusCode> {
    let tenant_id = Uuid::parse_str(&auth.tenant_id).map_err(|_| StatusCode::BAD_REQUEST)?;
    let limit = query.limit.unwrap_or(50);
    let offset = ((query.page.unwrap_or(1) - 1) * limit) as i64;

    let transactions = sqlx::query_as::<_, Transaction>(r#"
        SELECT * FROM payment_transactions 
        WHERE tenant_id = $1
        AND ($2::uuid IS NULL OR user_id = $2)
        AND ($3::text IS NULL OR gateway = $3)
        AND ($4::text IS NULL OR status = $4)
        ORDER BY created_at DESC
        LIMIT $5 OFFSET $6
        "#)
    .bind(tenant_id)
    .bind(query.user_id.as_ref().and_then(|id| Uuid::parse_str(id).ok()))
    .bind(&query.gateway)
    .bind(&query.status)
    .bind(limit)
    .bind(offset)
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(transactions))
}

/// Get Transaction
pub async fn get_transaction(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
) -> Result<Json<Transaction>, StatusCode> {
    let tenant_id = Uuid::parse_str(&auth.tenant_id).map_err(|_| StatusCode::BAD_REQUEST)?;

    let transaction = sqlx::query_as::<_, Transaction>("SELECT * FROM payment_transactions WHERE id = $1 AND tenant_id = $2")
    .bind(id)
    .bind(tenant_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    Ok(Json(transaction))
}

/// Process Refund
pub async fn refund_transaction(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
    Json(req): Json<CreateRefundRequest>,
) -> Result<Json<Transaction>, StatusCode> {
    let tenant_id = Uuid::parse_str(&auth.tenant_id).map_err(|_| StatusCode::BAD_REQUEST)?;

    // Get original transaction
    let original: Transaction = sqlx::query_as::<_, Transaction>("SELECT * FROM payment_transactions WHERE id = $1 AND tenant_id = $2")
    .bind(id)
    .bind(tenant_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    // In real implementation, call gateway refund API
    let refund_id = format!("ref_{}", Uuid::new_v4().to_string().replace("-", ""));

    let refund = sqlx::query_as::<_, Transaction>(r#"
        INSERT INTO payment_transactions (id, tenant_id, user_id, gateway, gateway_transaction_id, amount, currency,
                                          status, transaction_type, description, metadata, processed_at)
        VALUES ($1, $2, $3, $4, $5, $6, $7, 'completed', 'refund', $8, $9, NOW())
        RETURNING *
        "#)
    .bind(Uuid::new_v4())
    .bind(tenant_id)
    .bind(original.user_id)
    .bind(&original.gateway)
    .bind(&refund_id)
    .bind(-original.amount) // Negative amount for refund
    .bind(&original.currency)
    .bind(req.reason.unwrap_or_else(|| "Refund".to_string()))
    .bind(serde_json::json!({"original_transaction_id": id.to_string()}))
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    // Update original transaction status
    sqlx::query("UPDATE payment_transactions SET status = 'refunded' WHERE id = $1")
    .bind(id)
    .execute(&state.db)
    .await
    .ok();

    Ok(Json(refund))
}
