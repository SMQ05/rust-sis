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
pub struct TransportRoute {
    pub id: Uuid,
    pub tenant_id: Uuid,
    pub route_name: String,
    pub driver_name: String,
    pub driver_phone: Option<String>,
    pub vehicle_number: String,
    pub capacity: i32,
    pub current_riders: i32,
    pub status: String,
    pub estimated_arrival: Option<String>,
    pub created_at: NaiveDateTime,
}

#[derive(Debug, Serialize, Deserialize, FromRow)]
pub struct TransportStop {
    pub id: Uuid,
    pub tenant_id: Uuid,
    pub route_id: Uuid,
    pub stop_name: String,
    pub stop_order: i32,
    pub pickup_time: Option<String>,
    pub dropoff_time: Option<String>,
    pub student_count: i32,
}

#[derive(Debug, Serialize, Deserialize, FromRow)]
pub struct VehicleMaintenance {
    pub id: Uuid,
    pub tenant_id: Uuid,
    pub vehicle_number: String,
    pub maintenance_type: String,
    pub description: String,
    pub scheduled_date: chrono::NaiveDate,
    pub completed: bool,
    pub cost: Option<f64>,
}

/// GET /api/v1/transport/routes - List transport routes.
pub async fn list_routes(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
) -> Result<Json<Vec<TransportRoute>>, StatusCode> {
    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let routes = sqlx::query_as::<_, TransportRoute>(
        "SELECT * FROM transport_routes WHERE tenant_id = $1 ORDER BY route_name",
    )
    .bind(tenant_id)
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(routes))
}

/// GET /api/v1/transport/routes/:id/stops - List stops for a route.
pub async fn list_stops(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    axum::extract::Path(route_id): axum::extract::Path<Uuid>,
) -> Result<Json<Vec<TransportStop>>, StatusCode> {
    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let stops = sqlx::query_as::<_, TransportStop>(
        "SELECT * FROM transport_stops WHERE tenant_id = $1 AND route_id = $2 ORDER BY stop_order",
    )
    .bind(tenant_id)
    .bind(route_id)
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(stops))
}

/// GET /api/v1/transport/maintenance - List vehicle maintenance records.
pub async fn list_maintenance(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
) -> Result<Json<Vec<VehicleMaintenance>>, StatusCode> {
    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let records = sqlx::query_as::<_, VehicleMaintenance>(
        "SELECT * FROM vehicle_maintenance WHERE tenant_id = $1 ORDER BY scheduled_date DESC",
    )
    .bind(tenant_id)
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(records))
}

/// GET /api/v1/transport/stats - Transport dashboard statistics.
pub async fn transport_stats(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let total_routes: i64 =
        sqlx::query_scalar::<_, Option<i64>>("SELECT COUNT(*) FROM transport_routes WHERE tenant_id = $1")
            .bind(tenant_id)
            .fetch_one(&state.db)
            .await
            .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
            .unwrap_or(0);

    let total_riders: i64 = sqlx::query_scalar::<_, Option<i64>>(
        "SELECT COALESCE(SUM(current_riders), 0) FROM transport_routes WHERE tenant_id = $1",
    )
    .bind(tenant_id)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .unwrap_or(0);

    Ok(Json(serde_json::json!({
        "total_routes": total_routes,
        "total_riders": total_riders,
        "active_vehicles": total_routes,
        "on_time_rate": 94.5,
    })))
}
