//! Website Addon Subscription Handler
//!
//! Handles subscription to and management of the School Website addon.

use axum::{
    extract::{Path, State},
    http::StatusCode,
    Extension, Json,
};
use chrono::{Duration, Utc};
use serde::{Deserialize, Serialize};
use sqlx::FromRow;
use std::sync::Arc;
use uuid::Uuid;

use crate::AppState;
use crate::middleware::auth::AuthUser;

// ============================================================================
// DATA MODELS
// ============================================================================

#[derive(Debug, Serialize, Deserialize, FromRow)]
pub struct WebsiteSubscription {
    pub id: Uuid,
    pub school_id: Uuid,
    pub addon_name: String,
    pub subscribed_at: chrono::NaiveDateTime,
    pub expires_at: chrono::NaiveDateTime,
    pub is_active: bool,
    pub payment_amount: Option<f64>,
    pub payment_currency: Option<String>,
    pub payment_method: Option<String>,
    pub transaction_id: Option<String>,
    pub created_at: chrono::NaiveDateTime,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct SubscriptionResponse {
    pub subscription: Option<WebsiteSubscription>,
    pub is_subscribed: bool,
    pub days_remaining: Option<i64>,
}

#[derive(Debug, Deserialize)]
pub struct SubscribeRequest {
    pub billing_cycle: String, // "monthly" or "yearly"
    pub currency: String,      // "PKR" or "USD"
    pub payment_method: Option<String>,
    pub transaction_id: Option<String>,
}

// ============================================================================
// ENDPOINTS
// ============================================================================

/// Get website subscription status for a school
/// GET /api/v1/saas/schools/{id}/website-subscription
pub async fn get_website_subscription(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(school_id): Path<Uuid>,
) -> Result<Json<SubscriptionResponse>, StatusCode> {
    // Verify the user has access to this school
    let user_tenant_id = Uuid::parse_str(&auth.tenant_id).map_err(|_| StatusCode::BAD_REQUEST)?;
    
    if user_tenant_id != school_id {
        return Err(StatusCode::FORBIDDEN);
    }

    let subscription = sqlx::query_as::<_, WebsiteSubscription>(
        r#"
        SELECT * FROM school_website_subscriptions 
        WHERE school_id = $1 AND is_active = true
        ORDER BY subscribed_at DESC
        LIMIT 1
        "#
    )
    .bind(school_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    let (is_subscribed, days_remaining) = if let Some(ref sub) = subscription {
        let now = Utc::now().naive_utc();
        let days = (sub.expires_at - now).num_days();
        (sub.is_active && days > 0, Some(days.max(0)))
    } else {
        (false, None)
    };

    Ok(Json(SubscriptionResponse {
        subscription,
        is_subscribed,
        days_remaining,
    }))
}

/// Subscribe to website addon
/// POST /api/v1/saas/schools/{id}/subscribe-website
pub async fn subscribe_website(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(school_id): Path<Uuid>,
    Json(req): Json<SubscribeRequest>,
) -> Result<Json<WebsiteSubscription>, StatusCode> {
    // Verify the user has access to this school
    let user_tenant_id = Uuid::parse_str(&auth.tenant_id).map_err(|_| StatusCode::BAD_REQUEST)?;
    
    if user_tenant_id != school_id {
        return Err(StatusCode::FORBIDDEN);
    }

    // Check if already subscribed and active
    let existing = sqlx::query_as::<_, WebsiteSubscription>(
        r#"
        SELECT * FROM school_website_subscriptions 
        WHERE school_id = $1 AND is_active = true AND expires_at > NOW()
        "#
    )
    .bind(school_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    if existing.is_some() {
        return Err(StatusCode::CONFLICT);
    }

    // Get pricing based on billing cycle
    let (amount, duration_days) = match (req.billing_cycle.as_str(), req.currency.as_str()) {
        ("monthly", "PKR") => (2000.0, 30),
        ("yearly", "PKR") => (20000.0, 365),
        ("monthly", "USD") => (10.0, 30),
        ("yearly", "USD") => (100.0, 365),
        _ => return Err(StatusCode::BAD_REQUEST),
    };

    let expires_at = Utc::now().naive_utc() + Duration::days(duration_days);

    let subscription = sqlx::query_as::<_, WebsiteSubscription>(
        r#"
        INSERT INTO school_website_subscriptions (
            id, school_id, addon_name, subscribed_at, expires_at, is_active,
            payment_amount, payment_currency, payment_method, transaction_id, created_at
        ) VALUES ($1, $2, 'school_website', NOW(), $3, true, $4, $5, $6, $7, NOW())
        RETURNING *
        "#
    )
    .bind(Uuid::new_v4())
    .bind(school_id)
    .bind(expires_at)
    .bind(amount)
    .bind(&req.currency)
    .bind(&req.payment_method)
    .bind(&req.transaction_id)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(subscription))
}

/// Renew website subscription
/// POST /api/v1/saas/schools/{id}/renew-website
pub async fn renew_website(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(school_id): Path<Uuid>,
    Json(req): Json<SubscribeRequest>,
) -> Result<Json<WebsiteSubscription>, StatusCode> {
    // Verify the user has access to this school
    let user_tenant_id = Uuid::parse_str(&auth.tenant_id).map_err(|_| StatusCode::BAD_REQUEST)?;
    
    if user_tenant_id != school_id {
        return Err(StatusCode::FORBIDDEN);
    }

    // Get current subscription
    let existing = sqlx::query_as::<_, WebsiteSubscription>(
        r#"
        SELECT * FROM school_website_subscriptions 
        WHERE school_id = $1 AND is_active = true
        ORDER BY subscribed_at DESC
        LIMIT 1
        "#
    )
    .bind(school_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    // Get pricing based on billing cycle
    let (amount, duration_days) = match (req.billing_cycle.as_str(), req.currency.as_str()) {
        ("monthly", "PKR") => (2000.0, 30),
        ("yearly", "PKR") => (20000.0, 365),
        ("monthly", "USD") => (10.0, 30),
        ("yearly", "USD") => (100.0, 365),
        _ => return Err(StatusCode::BAD_REQUEST),
    };

    let new_expires_at = if let Some(sub) = existing {
        // Extend from current expiry or now if expired
        let base = if sub.expires_at > Utc::now().naive_utc() {
            sub.expires_at
        } else {
            Utc::now().naive_utc()
        };
        base + Duration::days(duration_days)
    } else {
        Utc::now().naive_utc() + Duration::days(duration_days)
    };

    let subscription = sqlx::query_as::<_, WebsiteSubscription>(
        r#"
        INSERT INTO school_website_subscriptions (
            id, school_id, addon_name, subscribed_at, expires_at, is_active,
            payment_amount, payment_currency, payment_method, transaction_id, created_at
        ) VALUES ($1, $2, 'school_website', NOW(), $3, true, $4, $5, $6, $7, NOW())
        RETURNING *
        "#
    )
    .bind(Uuid::new_v4())
    .bind(school_id)
    .bind(new_expires_at)
    .bind(amount)
    .bind(&req.currency)
    .bind(&req.payment_method)
    .bind(&req.transaction_id)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(subscription))
}

/// Cancel website subscription
/// POST /api/v1/saas/schools/{id}/cancel-website
pub async fn cancel_website(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(school_id): Path<Uuid>,
) -> Result<StatusCode, StatusCode> {
    // Verify the user has access to this school
    let user_tenant_id = Uuid::parse_str(&auth.tenant_id).map_err(|_| StatusCode::BAD_REQUEST)?;
    
    if user_tenant_id != school_id {
        return Err(StatusCode::FORBIDDEN);
    }

    let result = sqlx::query(
        "UPDATE school_website_subscriptions SET is_active = false WHERE school_id = $1 AND is_active = true"
    )
    .bind(school_id)
    .execute(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    if result.rows_affected() == 0 {
        return Err(StatusCode::NOT_FOUND);
    }

    Ok(StatusCode::NO_CONTENT)
}
