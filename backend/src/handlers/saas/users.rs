use crate::AppState;
use axum::{
    extract::{Query, State},
    Json,
};
use serde::Deserialize;
use std::sync::Arc;

#[derive(Debug, Deserialize)]
pub struct ListUsersQuery {
    #[serde(default)]
    pub page: usize,
    #[serde(default = "default_per_page")]
    pub per_page: usize,
    pub search: Option<String>,
}

fn default_per_page() -> usize { 50 }

#[derive(Debug, sqlx::FromRow, serde::Deserialize)]
struct UserRow {
    id: uuid::Uuid,
    email: String,
    first_name: Option<String>,
    last_name: Option<String>,
    role: String,
    is_active: bool,
    tenant_id: Option<uuid::Uuid>,
    created_at: Option<chrono::DateTime<chrono::Utc>>,
}

/// List users across all schools (super_admin only)
///
/// GET /saas/users
pub async fn list_users(
    State(state): State<Arc<AppState>>,
    Query(query): Query<ListUsersQuery>,
) -> Result<Json<serde_json::Value>, axum::http::StatusCode> {
    let offset = (query.page.saturating_sub(1)) * query.per_page;

    let search_filter = query.search.as_ref()
        .map(|s| format!("AND (u.email ILIKE '%{}%' OR u.first_name ILIKE '%{}%' OR u.last_name ILIKE '%{}%')", s, s, s))
        .unwrap_or_default();

    let rows = sqlx::query_as::<_, UserRow>(&format!(
        r#"
        SELECT
            u.id, u.email, u.first_name, u.last_name,
            u.role, u.is_active, u.tenant_id,
            u.created_at
        FROM users u
        WHERE 1=1 {}
        ORDER BY u.created_at DESC
        LIMIT {} OFFSET {}
        "#,
        search_filter, query.per_page, offset
    ))
    .fetch_all(&state.db)
    .await
    .map_err(|e| {
        tracing::error!("Failed to fetch users: {}", e);
        axum::http::StatusCode::INTERNAL_SERVER_ERROR
    })?;

    let users: Vec<serde_json::Value> = rows.iter().map(|u| {
        serde_json::json!({
            "id": u.id,
            "email": u.email,
            "first_name": u.first_name,
            "last_name": u.last_name,
            "name": format!("{} {}", u.first_name.clone().unwrap_or_default(), u.last_name.clone().unwrap_or_default()).trim(),
            "role": u.role,
            "is_active": u.is_active,
            "tenant_id": u.tenant_id,
            "created_at": u.created_at,
        })
    }).collect();

    // Get total count
    let count_row: (i64,) = sqlx::query_as(&format!(
        "SELECT COUNT(*) FROM users u WHERE 1=1 {}",
        search_filter
    ))
    .fetch_one(&state.db)
    .await
    .map_err(|_| axum::http::StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(serde_json::json!({
        "items": users,
        "total": count_row.0,
        "page": query.page,
        "per_page": query.per_page,
    })))
}
