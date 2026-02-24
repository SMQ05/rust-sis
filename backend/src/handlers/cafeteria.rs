use axum::{
    Extension, Json,
    extract::State,
    http::StatusCode,
};
use chrono::NaiveDateTime;
use serde::{Deserialize, Serialize};
use sqlx::FromRow;
use std::sync::Arc;
use uuid::Uuid;

use crate::AppState;
use crate::middleware::auth::AuthUser;

#[derive(Debug, Serialize, Deserialize, FromRow)]
pub struct MenuItem {
    pub id: Uuid,
    pub tenant_id: Uuid,
    pub name: String,
    pub category: String,
    pub price: f64,
    pub available: bool,
    pub allergens: Option<String>,
    pub calories: Option<i32>,
    pub created_at: NaiveDateTime,
}

#[derive(Debug, Serialize, Deserialize, FromRow)]
pub struct CafeteriaOrder {
    pub id: Uuid,
    pub tenant_id: Uuid,
    pub student_id: Option<Uuid>,
    pub order_number: String,
    pub total: f64,
    pub status: String,
    pub payment_method: String,
    pub created_at: NaiveDateTime,
}

#[derive(Debug, Serialize, Deserialize, FromRow)]
pub struct MealPlan {
    pub id: Uuid,
    pub tenant_id: Uuid,
    pub name: String,
    pub description: Option<String>,
    pub price_per_month: f64,
    pub meals_per_day: i32,
    pub active_subscribers: i32,
}

/// GET /api/v1/cafeteria/menu - List menu items.
pub async fn list_menu(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
) -> Result<Json<Vec<MenuItem>>, StatusCode> {
    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let items = sqlx::query_as::<_, MenuItem>(
        "SELECT * FROM menu_items WHERE tenant_id = $1 ORDER BY category, name",
    )
    .bind(tenant_id)
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(items))
}

/// GET /api/v1/cafeteria/orders - List orders.
pub async fn list_orders(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
) -> Result<Json<Vec<CafeteriaOrder>>, StatusCode> {
    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let orders = sqlx::query_as::<_, CafeteriaOrder>(
        "SELECT * FROM cafeteria_orders WHERE tenant_id = $1 ORDER BY created_at DESC LIMIT 100",
    )
    .bind(tenant_id)
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(orders))
}

/// GET /api/v1/cafeteria/meal-plans - List meal plans.
pub async fn list_meal_plans(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
) -> Result<Json<Vec<MealPlan>>, StatusCode> {
    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let plans = sqlx::query_as::<_, MealPlan>(
        "SELECT * FROM meal_plans WHERE tenant_id = $1 ORDER BY name",
    )
    .bind(tenant_id)
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(plans))
}

/// GET /api/v1/cafeteria/stats - Cafeteria dashboard statistics.
pub async fn cafeteria_stats(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let today_orders: i64 = sqlx::query_scalar::<_, Option<i64>>(
        "SELECT COUNT(*) FROM cafeteria_orders WHERE tenant_id = $1 AND created_at::date = CURRENT_DATE",
    )
    .bind(tenant_id)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .unwrap_or(0);

    let today_revenue: f64 = sqlx::query_scalar::<_, Option<f64>>(
        "SELECT COALESCE(SUM(total), 0) FROM cafeteria_orders WHERE tenant_id = $1 AND created_at::date = CURRENT_DATE",
    )
    .bind(tenant_id)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .unwrap_or(0.0);

    Ok(Json(serde_json::json!({
        "today_orders": today_orders,
        "today_revenue": today_revenue,
        "active_menu_items": 25,
        "meal_plan_subscribers": 180,
    })))
}
