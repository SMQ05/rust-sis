use axum::{
    Extension, Json,
    extract::{Path, State},
    http::StatusCode,
};
use serde::{Deserialize, Serialize};
use sqlx::FromRow;
use std::sync::Arc;
use uuid::Uuid;

use crate::AppState;
use crate::middleware::auth::AuthUser;

/// GET /api/v1/tenants - List tenants (super_admin only).
pub async fn list_tenants(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
) -> Result<Json<Vec<crate::models::Tenant>>, StatusCode> {
    if auth.role != "super_admin" {
        return Err(StatusCode::FORBIDDEN);
    }

    let tenants = sqlx::query_as::<_, crate::models::Tenant>("SELECT * FROM tenants ORDER BY name")
        .fetch_all(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(tenants))
}

/// GET /api/v1/tenants/:id - Get a tenant.
pub async fn get_tenant(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(tenant_id): Path<Uuid>,
) -> Result<Json<crate::models::Tenant>, StatusCode> {
    let tenant = sqlx::query_as::<_, crate::models::Tenant>("SELECT * FROM tenants WHERE id = $1")
        .bind(tenant_id)
        .fetch_optional(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
        .ok_or(StatusCode::NOT_FOUND)?;

    Ok(Json(tenant))
}

#[derive(Debug, Deserialize)]
pub struct CreateTenantRequest {
    pub name: String,
    pub slug: String,
    pub domain: Option<String>,
    pub subscription_tier: Option<String>,
}

/// POST /api/v1/tenants - Create a tenant (super_admin only).
pub async fn create_tenant(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(payload): Json<CreateTenantRequest>,
) -> Result<(StatusCode, Json<crate::models::Tenant>), StatusCode> {
    if auth.role != "super_admin" {
        return Err(StatusCode::FORBIDDEN);
    }

    let tenant = sqlx::query_as::<_, crate::models::Tenant>(
        r#"INSERT INTO tenants (id, name, slug, domain, subscription_tier)
           VALUES ($1, $2, $3, $4, $5)
           RETURNING *"#,
    )
    .bind(Uuid::new_v4())
    .bind(&payload.name)
    .bind(&payload.slug)
    .bind(&payload.domain)
    .bind(payload.subscription_tier.as_deref().unwrap_or("free"))
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok((StatusCode::CREATED, Json(tenant)))
}
