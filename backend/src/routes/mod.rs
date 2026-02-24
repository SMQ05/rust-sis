use axum::{
    middleware,
    routing::{get, post},
    Router,
};
use std::sync::Arc;

use crate::handlers;
use crate::middleware::auth::auth_middleware;
use crate::AppState;

/// Build all API routes under /api/v1.
pub fn api_routes(state: Arc<AppState>) -> Router<Arc<AppState>> {
    let public_routes = Router::new()
        .route("/auth/login", post(handlers::auth::login))
        .route("/auth/register", post(handlers::auth::register))
        .route("/health", get(health_check));

    let protected_routes = Router::new()
        // Auth
        .route("/auth/me", get(handlers::auth::me))
        // Students
        .route("/students", get(handlers::students::list_students).post(handlers::students::create_student))
        .route("/students/{id}", get(handlers::students::get_student))
        // Courses
        .route("/courses", get(handlers::courses::list_courses).post(handlers::courses::create_course))
        .route("/courses/{id}", get(handlers::courses::get_course))
        // Attendance
        .route("/attendance", get(handlers::attendance::list_attendance).post(handlers::attendance::mark_attendance))
        .route("/attendance/bulk", post(handlers::attendance::bulk_mark_attendance))
        .route("/attendance/summary", get(handlers::attendance::attendance_summary))
        // Grades
        .route("/grades", get(handlers::grades::list_grades).post(handlers::grades::create_grade))
        // Finance
        .route("/invoices", get(handlers::finance::list_invoices).post(handlers::finance::create_invoice))
        .route("/payments", get(handlers::finance::list_payments))
        // Health
        .route("/health-records", get(handlers::health::list_health_records))
        // Library
        .route("/library/books", get(handlers::library::list_books))
        .route("/library/checkouts", get(handlers::library::list_checkouts))
        // Notifications
        .route("/notifications", get(handlers::notifications::list_notifications))
        .layer(middleware::from_fn_with_state(state.clone(), auth_middleware));

    Router::new()
        .merge(public_routes)
        .merge(protected_routes)
}

/// GET /api/v1/health - Health check endpoint.
async fn health_check() -> &'static str {
    "OK"
}
