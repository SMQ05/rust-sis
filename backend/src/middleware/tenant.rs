use axum::{extract::Request, http::StatusCode, middleware::Next, response::Response};
use sqlx::PgPool;
use uuid::Uuid;

use super::auth::AuthUser;

/// Extension type for tenant context
#[derive(Clone, Debug)]
pub struct TenantContext {
    pub tenant_id: String,
}

/// Tower middleware that validates tenant context for the current request.
/// This middleware must run AFTER auth_middleware since it reads
/// the AuthUser extension set by the auth layer.
///
/// It validates the tenant_id is a valid UUID and attaches a TenantContext
/// extension that handlers can use.
pub async fn tenant_middleware(mut req: Request, next: Next) -> Result<Response, StatusCode> {
    // The tenant_id is already extracted from JWT in auth_middleware
    // and attached as an Extension<AuthUser>.
    if let Some(auth_user) = req.extensions().get::<AuthUser>() {
        // Validate tenant_id is a valid UUID
        let tenant_uuid: Uuid = auth_user.tenant_id.parse().map_err(|_| {
            tracing::error!("Invalid tenant_id format in JWT: {}", auth_user.tenant_id);
            StatusCode::BAD_REQUEST
        })?;

        tracing::debug!(
            tenant_id = %tenant_uuid,
            user_id = %auth_user.user_id,
            "Tenant context validated"
        );

        // Attach TenantContext for handlers to use
        req.extensions_mut().insert(TenantContext {
            tenant_id: tenant_uuid.to_string(),
        });
    }
    
    Ok(next.run(req).await)
}

/// Set the PostgreSQL RLS tenant context on a database connection.
///
/// Call this at the beginning of any handler that needs tenant isolation.
/// It executes `SET LOCAL app.tenant_id = '<uuid>'` which applies to the
/// current transaction only.
///
/// # Usage
/// ```rust,ignore
/// let mut tx = state.db.begin().await.map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
/// set_tenant_context(&mut *tx, &auth_user.tenant_id).await?;
/// // ... all subsequent queries on `tx` are now tenant-scoped via RLS
/// tx.commit().await.map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
/// ```
pub async fn set_tenant_context(
    executor: &mut sqlx::PgConnection,
    tenant_id: &str,
) -> Result<(), StatusCode> {
    // Validate tenant_id to prevent SQL injection (must be a valid UUID)
    let _: Uuid = tenant_id.parse().map_err(|_| {
        tracing::error!("Invalid tenant_id format: {}", tenant_id);
        StatusCode::BAD_REQUEST
    })?;

    sqlx::query(&format!("SET LOCAL app.tenant_id = '{}'", tenant_id))
        .execute(&mut *executor)
        .await
        .map_err(|e| {
            tracing::error!("Failed to set tenant context: {:?}", e);
            StatusCode::INTERNAL_SERVER_ERROR
        })?;

    Ok(())
}

/// Helper to acquire a connection from the pool with tenant context already set.
///
/// Returns a transaction with the RLS tenant context configured.
/// The caller MUST commit the transaction when done.
pub async fn tenant_transaction<'a>(
    pool: &'a PgPool,
    tenant_id: &'a str,
) -> Result<sqlx::Transaction<'a, sqlx::Postgres>, StatusCode> {
    let mut tx = pool.begin().await.map_err(|e| {
        tracing::error!("Failed to begin transaction: {:?}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    set_tenant_context(&mut *tx, tenant_id).await?;

    Ok(tx)
}
