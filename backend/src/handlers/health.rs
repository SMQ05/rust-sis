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

use crate::AppState;
use crate::middleware::auth::AuthUser;

#[derive(Debug, Serialize, Deserialize, FromRow)]
pub struct HealthRecord {
    pub id: Uuid,
    pub tenant_id: Uuid,
    pub student_id: Uuid,
    pub record_type: String,
    pub description: String,
    pub date: chrono::NaiveDate,
    pub provider: Option<String>,
    pub notes: Option<String>,
    pub recorded_by: Uuid,
    pub created_at: NaiveDateTime,
}

#[derive(Debug, Deserialize)]
pub struct HealthQuery {
    pub student_id: Option<String>,
    pub record_type: Option<String>,
}

/// GET /api/v1/health-records - List health records.
pub async fn list_health_records(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Query(_query): Query<HealthQuery>,
) -> Result<Json<Vec<HealthRecord>>, StatusCode> {
    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let records = sqlx::query_as::<_, HealthRecord>(
        "SELECT * FROM health_records WHERE tenant_id = $1 ORDER BY date DESC LIMIT 100",
    )
    .bind(tenant_id)
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(records))
}
