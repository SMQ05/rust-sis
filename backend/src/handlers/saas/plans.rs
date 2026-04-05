//! Subscription Plans Handlers
//!
//! Supports:
//!  - Listing / getting plans
//!  - Creating standard and custom per-school plans
//!  - Dual-currency pricing (price_usd + price_pkr)
//!  - Updating / deleting plans
//!  - Toggling featured status

use std::sync::Arc;
use axum::{
    extract::{State, Path},
    http::StatusCode,
    Json,
};
use chrono::Utc;
use sqlx::Row;
use uuid::Uuid;

use crate::{
    models::saas::{
        SaasPlan, CreatePlanRequest, UpdatePlanRequest, BillingType, BillingCycle,
    },
    AppState,
};

// ─── Row mapper ──────────────────────────────────────────────────────────────

/// Map a sqlx [`PgRow`](sqlx::postgres::PgRow) to [`SaasPlan`].
fn row_to_plan(r: &sqlx::postgres::PgRow) -> SaasPlan {
    SaasPlan {
        id: r.try_get("id").unwrap_or_default(),
        name: r.try_get("name").unwrap_or_default(),
        slug: r.try_get("slug").unwrap_or_default(),
        description: r.try_get("description").unwrap_or_default(),
        billing_type: r.try_get("billing_type").unwrap_or_default(),
        base_price: r
            .try_get::<bigdecimal::BigDecimal, _>("base_price")
            .unwrap_or_else(|_| bigdecimal::BigDecimal::from(0)),
        per_student_price: r
            .try_get::<bigdecimal::BigDecimal, _>("per_student_price")
            .unwrap_or_else(|_| bigdecimal::BigDecimal::from(0)),
        // Dual-currency fields (added by migration 20260319300000)
        price_usd: r
            .try_get::<Option<bigdecimal::BigDecimal>, _>("price_usd")
            .unwrap_or_default(),
        price_pkr: r
            .try_get::<Option<bigdecimal::BigDecimal>, _>("price_pkr")
            .unwrap_or_default(),
        currency: r.try_get::<Option<String>, _>("currency").unwrap_or_default(),
        billing_cycle: r.try_get("billing_cycle").unwrap_or_default(),
        max_students: r.try_get("max_students").unwrap_or_default(),
        max_campuses: r.try_get::<i32, _>("max_campuses").unwrap_or(1),
        max_staff: r.try_get("max_staff").unwrap_or_default(),
        storage_limit_gb: r.try_get::<i32, _>("storage_limit_gb").unwrap_or(10),
        features: r.try_get("features").unwrap_or_default(),
        modules: r.try_get("modules").unwrap_or_default(),
        is_active: r.try_get::<bool, _>("is_active").unwrap_or(true),
        is_featured: r.try_get::<bool, _>("is_featured").unwrap_or(false),
        trial_days: r.try_get::<i32, _>("trial_days").unwrap_or(14),
        is_custom: r.try_get::<bool, _>("is_custom").unwrap_or(false),
        custom_for_school_id: r
            .try_get::<Option<Uuid>, _>("custom_for_school_id")
            .unwrap_or(None),
        tier_level: r.try_get::<Option<i32>, _>("tier_level").unwrap_or_default(),
        sms_type: r.try_get::<Option<String>, _>("sms_type").unwrap_or_default(),
        whatsapp_type: r
            .try_get::<Option<String>, _>("whatsapp_type")
            .unwrap_or_default(),
        max_sms_per_month: r
            .try_get::<Option<i32>, _>("max_sms_per_month")
            .unwrap_or_default(),
        max_whatsapp_per_month: r
            .try_get::<Option<i32>, _>("max_whatsapp_per_month")
            .unwrap_or_default(),
        created_at: r
            .try_get::<chrono::DateTime<Utc>, _>("created_at")
            .unwrap_or_else(|_| Utc::now()),
        updated_at: r
            .try_get::<chrono::DateTime<Utc>, _>("updated_at")
            .unwrap_or_else(|_| Utc::now()),
    }
}

// ─── SELECT fragment (reused in list + get) ───────────────────────────────────

const SELECT_COLS: &str = r#"
    id, name, slug, description,
    billing_type,
    base_price, per_student_price,
    price_usd, price_pkr, currency,
    billing_cycle,
    max_students, max_campuses, max_staff, storage_limit_gb,
    features, modules,
    is_active, is_featured, trial_days,
    COALESCE(is_custom, false)          AS is_custom,
    custom_for_school_id,
    tier_level, sms_type, whatsapp_type,
    max_sms_per_month, max_whatsapp_per_month,
    created_at, updated_at
"#;

// ─── Handlers ─────────────────────────────────────────────────────────────────

/// List Plans
///
/// GET /saas/plans
pub async fn list_plans(
    State(state): State<Arc<AppState>>,
) -> Result<Json<Vec<SaasPlan>>, StatusCode> {
    // Only return active, standard (non-custom) plans.
    // Custom per-school plans are managed separately.
    let query = format!(
        "SELECT {} FROM saas_plans WHERE is_active = true AND (is_custom = false OR is_custom IS NULL) ORDER BY COALESCE(tier_level, 99), base_price ASC",
        SELECT_COLS
    );

    let rows = sqlx::query(&query)
        .fetch_all(&state.db)
        .await
        .map_err(|e| {
            tracing::error!("list_plans DB error: {e}");
            StatusCode::INTERNAL_SERVER_ERROR
        })?;

    let plans: Vec<SaasPlan> = rows.iter().map(|r| row_to_plan(r)).collect();
    Ok(Json(plans))
}

/// Get Plan
///
/// GET /saas/plans/:id
pub async fn get_plan(
    State(state): State<Arc<AppState>>,
    Path(id): Path<Uuid>,
) -> Result<Json<SaasPlan>, StatusCode> {
    let query = format!(
        "SELECT {} FROM saas_plans WHERE id = $1",
        SELECT_COLS
    );

    let row = sqlx::query(&query)
        .bind(id)
        .fetch_optional(&state.db)
        .await
        .map_err(|e| {
            tracing::error!("get_plan DB error: {e}");
            StatusCode::INTERNAL_SERVER_ERROR
        })?
        .ok_or(StatusCode::NOT_FOUND)?;

    Ok(Json(row_to_plan(&row)))
}

/// Create Plan
///
/// POST /saas/plans
///
/// Supports creating:
/// - Standard plans (is_custom = false)
/// - Custom per-school plans (is_custom = true, custom_for_school_id = <uuid>)
///
/// Dual-currency: pass `price_usd` and `price_pkr` for per-student pricing
/// in both currencies.  If omitted they default to `per_student_price`.
pub async fn create_plan(
    State(state): State<Arc<AppState>>,
    Json(req): Json<CreatePlanRequest>,
) -> Result<Json<SaasPlan>, StatusCode> {
    // Derive slug from name if not supplied explicitly (caller may pass slug)
    let slug = req.slug.clone();

    // Fall back price_usd/pkr to per_student_price when not set
    let price_usd = req
        .price_usd
        .clone()
        .unwrap_or_else(|| req.per_student_price.clone());
    let price_pkr = req
        .price_pkr
        .clone()
        .unwrap_or_else(|| req.per_student_price.clone());

    let query = format!(
        r#"
        INSERT INTO saas_plans (
            name, slug, description, billing_type,
            base_price, per_student_price,
            price_usd, price_pkr, currency,
            billing_cycle,
            max_students, max_campuses, max_staff, storage_limit_gb,
            features, modules,
            is_active, is_featured, trial_days,
            is_custom, custom_for_school_id,
            tier_level, sms_type, whatsapp_type,
            max_sms_per_month, max_whatsapp_per_month
        ) VALUES (
            $1,  $2,  $3,  $4,
            $5,  $6,
            $7,  $8,  $9,
            $10,
            $11, $12, $13, $14,
            $15, $16,
            $17, $18, $19,
            $20, $21,
            $22, $23, $24,
            $25, $26
        )
        RETURNING {}
        "#,
        SELECT_COLS
    );

    let row = sqlx::query(&query)
        .bind(&req.name)
        .bind(&slug)
        .bind(&req.description)
        .bind(req.billing_type as BillingType)
        .bind(&req.base_price)
        .bind(&req.per_student_price)
        .bind(&price_usd)
        .bind(&price_pkr)
        .bind(req.currency.as_deref().unwrap_or("USD"))
        .bind(req.billing_cycle as BillingCycle)
        .bind(req.max_students)
        .bind(req.max_campuses)
        .bind(req.max_staff)
        .bind(req.storage_limit_gb)
        .bind(&req.features)
        .bind(&req.modules)
        .bind(req.is_active.unwrap_or(true))
        .bind(req.is_featured.unwrap_or(false))
        .bind(req.trial_days.unwrap_or(14))
        .bind(req.is_custom.unwrap_or(false))
        .bind(req.custom_for_school_id)
        .bind(req.tier_level.unwrap_or(1))
        .bind(req.sms_type.as_deref().unwrap_or("none"))
        .bind(req.whatsapp_type.as_deref().unwrap_or("none"))
        .bind(req.max_sms_per_month.unwrap_or(0))
        .bind(req.max_whatsapp_per_month.unwrap_or(0))
        .fetch_one(&state.db)
        .await
        .map_err(|e| {
            tracing::error!("create_plan DB error: {e}");
            StatusCode::INTERNAL_SERVER_ERROR
        })?;

    Ok(Json(row_to_plan(&row)))
}

/// Update Plan
///
/// PUT /saas/plans/:id
pub async fn update_plan(
    State(state): State<Arc<AppState>>,
    Path(id): Path<Uuid>,
    Json(req): Json<UpdatePlanRequest>,
) -> Result<Json<SaasPlan>, StatusCode> {
    sqlx::query(r#"
        UPDATE saas_plans SET
            name                   = COALESCE($1,  name),
            description            = COALESCE($2,  description),
            base_price             = COALESCE($3,  base_price),
            per_student_price      = COALESCE($4,  per_student_price),
            price_usd              = COALESCE($5,  price_usd),
            price_pkr              = COALESCE($6,  price_pkr),
            currency               = COALESCE($7,  currency),
            billing_cycle          = COALESCE($8,  billing_cycle),
            max_students           = COALESCE($9,  max_students),
            max_campuses           = COALESCE($10, max_campuses),
            max_staff              = COALESCE($11, max_staff),
            storage_limit_gb       = COALESCE($12, storage_limit_gb),
            features               = COALESCE($13, features),
            modules                = COALESCE($14, modules),
            is_active              = COALESCE($15, is_active),
            is_featured            = COALESCE($16, is_featured),
            trial_days             = COALESCE($17, trial_days),
            is_custom              = COALESCE($18, is_custom),
            custom_for_school_id   = COALESCE($19, custom_for_school_id),
            tier_level             = COALESCE($20, tier_level),
            sms_type               = COALESCE($21, sms_type),
            whatsapp_type          = COALESCE($22, whatsapp_type),
            max_sms_per_month      = COALESCE($23, max_sms_per_month),
            max_whatsapp_per_month = COALESCE($24, max_whatsapp_per_month),
            updated_at             = NOW()
        WHERE id = $25
    "#)
    .bind(req.name)
    .bind(req.description)
    .bind(req.base_price)
    .bind(req.per_student_price)
    .bind(req.price_usd)
    .bind(req.price_pkr)
    .bind(req.currency)
    .bind(req.billing_cycle.map(|b| match b {
        BillingCycle::Monthly   => "monthly",
        BillingCycle::Quarterly => "quarterly",
        BillingCycle::Yearly    => "yearly",
    }))
    .bind(req.max_students)
    .bind(req.max_campuses)
    .bind(req.max_staff)
    .bind(req.storage_limit_gb)
    .bind(req.features)
    .bind(req.modules)
    .bind(req.is_active)
    .bind(req.is_featured)
    .bind(req.trial_days)
    .bind(req.is_custom)
    .bind(req.custom_for_school_id)
    .bind(req.tier_level)
    .bind(req.sms_type)
    .bind(req.whatsapp_type)
    .bind(req.max_sms_per_month)
    .bind(req.max_whatsapp_per_month)
    .bind(id)
    .execute(&state.db)
    .await
    .map_err(|e| {
        tracing::error!("update_plan DB error: {e}");
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    // Return the freshly-updated plan
    get_plan(State(state), Path(id)).await
}

/// Delete Plan
///
/// DELETE /saas/plans/:id
pub async fn delete_plan(
    State(state): State<Arc<AppState>>,
    Path(id): Path<Uuid>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    sqlx::query("DELETE FROM saas_plans WHERE id = $1")
        .bind(id)
        .execute(&state.db)
        .await
        .map_err(|e| {
            tracing::error!("delete_plan DB error: {e}");
            StatusCode::INTERNAL_SERVER_ERROR
        })?;

    Ok(Json(serde_json::json!({ "message": "Plan deleted successfully" })))
}

/// Toggle Featured Status
///
/// POST /saas/plans/:id/toggle-featured
pub async fn toggle_featured(
    State(state): State<Arc<AppState>>,
    Path(id): Path<Uuid>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    sqlx::query("UPDATE saas_plans SET is_featured = NOT is_featured WHERE id = $1")
        .bind(id)
        .execute(&state.db)
        .await
        .map_err(|e| {
            tracing::error!("toggle_featured DB error: {e}");
            StatusCode::INTERNAL_SERVER_ERROR
        })?;

    Ok(Json(serde_json::json!({ "message": "Featured status toggled successfully" })))
}
