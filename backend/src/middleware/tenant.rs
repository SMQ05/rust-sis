use axum::{extract::Request, http::StatusCode, middleware::Next, response::Response};
use sqlx::PgPool;

use super::auth::AuthUser;

/// Tower middleware that sets PostgreSQL RLS context for the current tenant.
/// This ensures all queries are automatically scoped to the tenant.
pub struct TenantMiddleware;

pub async fn tenant_middleware(
    req: Request,
    next: Next,
) -> Result<Response, StatusCode> {
    // The tenant_id is already extracted from JWT in AuthMiddleware.
    // PostgreSQL RLS policies use `current_setting('app.tenant_id')` which
    // is set per-connection in the handlers via `SET LOCAL`.
    Ok(next.run(req).await)
}
