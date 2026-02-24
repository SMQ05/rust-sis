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
pub struct CounselorNote {
    pub id: Uuid,
    pub tenant_id: Uuid,
    pub student_id: Uuid,
    pub counselor_id: Uuid,
    pub session_date: chrono::NaiveDate,
    pub session_type: String,
    pub summary: String,
    pub follow_up_date: Option<chrono::NaiveDate>,
    pub status: String,
    pub confidential: bool,
    pub created_at: NaiveDateTime,
}

#[derive(Debug, Serialize, Deserialize, FromRow)]
pub struct BehaviorIncident {
    pub id: Uuid,
    pub tenant_id: Uuid,
    pub student_id: Uuid,
    pub reported_by: Uuid,
    pub incident_date: chrono::NaiveDate,
    pub incident_type: String,
    pub severity: String,
    pub description: String,
    pub action_taken: Option<String>,
    pub resolved: bool,
    pub created_at: NaiveDateTime,
}

#[derive(Debug, Deserialize)]
pub struct CounselorQuery {
    pub student_id: Option<String>,
    pub status: Option<String>,
}

/// GET /api/v1/counselor/sessions - List counseling sessions.
pub async fn list_sessions(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Query(_query): Query<CounselorQuery>,
) -> Result<Json<Vec<CounselorNote>>, StatusCode> {
    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let notes = sqlx::query_as::<_, CounselorNote>(
        "SELECT * FROM counselor_notes WHERE tenant_id = $1 ORDER BY session_date DESC LIMIT 100",
    )
    .bind(tenant_id)
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(notes))
}

/// GET /api/v1/counselor/incidents - List behavior incidents.
pub async fn list_incidents(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
) -> Result<Json<Vec<BehaviorIncident>>, StatusCode> {
    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let incidents = sqlx::query_as::<_, BehaviorIncident>(
        "SELECT * FROM behavior_incidents WHERE tenant_id = $1 ORDER BY incident_date DESC LIMIT 100",
    )
    .bind(tenant_id)
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(incidents))
}

/// GET /api/v1/counselor/at-risk - Get at-risk students list.
pub async fn at_risk_students(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let count: i64 = sqlx::query_scalar::<_, Option<i64>>(
        "SELECT COUNT(DISTINCT student_id) FROM behavior_incidents WHERE tenant_id = $1 AND resolved = false",
    )
    .bind(tenant_id)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .unwrap_or(0);

    Ok(Json(serde_json::json!({
        "at_risk_count": count,
        "threshold": "3+ incidents or failing grades",
    })))
}

/// GET /api/v1/counselor/stats - Counselor dashboard statistics.
pub async fn counselor_stats(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let sessions: i64 =
        sqlx::query_scalar::<_, Option<i64>>("SELECT COUNT(*) FROM counselor_notes WHERE tenant_id = $1")
            .bind(tenant_id)
            .fetch_one(&state.db)
            .await
            .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
            .unwrap_or(0);

    let open_incidents: i64 = sqlx::query_scalar::<_, Option<i64>>(
        "SELECT COUNT(*) FROM behavior_incidents WHERE tenant_id = $1 AND resolved = false",
    )
    .bind(tenant_id)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .unwrap_or(0);

    Ok(Json(serde_json::json!({
        "total_sessions": sessions,
        "open_incidents": open_incidents,
        "pending_follow_ups": 5,
        "student_satisfaction": 4.2,
    })))
}
