use axum::{extract::Request, http::StatusCode, middleware::Next, response::Response};

use super::auth::AuthUser;

/// Middleware factory that enforces role-based access control.
/// Only allows requests from users with the specified roles.
pub fn require_role(
    allowed_roles: &'static [&'static str],
) -> impl Fn(
    Request,
    Next,
)
    -> std::pin::Pin<Box<dyn std::future::Future<Output = Result<Response, StatusCode>> + Send>>
+ Clone {
    move |req: Request, next: Next| {
        let allowed = allowed_roles.to_vec();
        Box::pin(async move {
            let auth_user = req
                .extensions()
                .get::<AuthUser>()
                .ok_or(StatusCode::UNAUTHORIZED)?;

            if !allowed.contains(&auth_user.role.as_str()) {
                return Err(StatusCode::FORBIDDEN);
            }

            Ok(next.run(req).await)
        })
    }
}
