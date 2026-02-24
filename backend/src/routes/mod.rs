use axum::{
    Router, middleware,
    routing::{get, post, put},
};
use std::sync::Arc;

use crate::AppState;
use crate::handlers;
use crate::middleware::auth::auth_middleware;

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
        .route(
            "/students",
            get(handlers::students::list_students).post(handlers::students::create_student),
        )
        .route("/students/{id}", get(handlers::students::get_student))
        // Courses
        .route(
            "/courses",
            get(handlers::courses::list_courses).post(handlers::courses::create_course),
        )
        .route("/courses/{id}", get(handlers::courses::get_course))
        // Attendance
        .route(
            "/attendance",
            get(handlers::attendance::list_attendance).post(handlers::attendance::mark_attendance),
        )
        .route(
            "/attendance/bulk",
            post(handlers::attendance::bulk_mark_attendance),
        )
        .route(
            "/attendance/summary",
            get(handlers::attendance::attendance_summary),
        )
        // Grades
        .route(
            "/grades",
            get(handlers::grades::list_grades).post(handlers::grades::create_grade),
        )
        // Finance
        .route(
            "/invoices",
            get(handlers::finance::list_invoices).post(handlers::finance::create_invoice),
        )
        .route("/payments", get(handlers::finance::list_payments))
        // Health
        .route(
            "/health-records",
            get(handlers::health::list_health_records),
        )
        // Library
        .route("/library/books", get(handlers::library::list_books))
        .route("/library/checkouts", get(handlers::library::list_checkouts))
        // Notifications
        .route(
            "/notifications",
            get(handlers::notifications::list_notifications),
        )
        // Admissions
        .route(
            "/admissions/applications",
            get(handlers::admissions::list_applications)
                .post(handlers::admissions::create_application),
        )
        .route(
            "/admissions/applications/{id}/stage",
            put(handlers::admissions::update_application_stage),
        )
        .route(
            "/admissions/stats",
            get(handlers::admissions::admissions_stats),
        )
        // Registrar
        .route(
            "/registrar/schedule",
            get(handlers::registrar::get_schedule),
        )
        .route(
            "/registrar/transcripts",
            get(handlers::registrar::get_transcripts),
        )
        .route(
            "/registrar/grade-overrides",
            post(handlers::registrar::grade_override),
        )
        .route(
            "/registrar/graduation-tracking",
            get(handlers::registrar::graduation_tracking),
        )
        .route(
            "/registrar/edfi-export",
            get(handlers::registrar::edfi_export),
        )
        // Transport
        .route("/transport/routes", get(handlers::transport::list_routes))
        .route(
            "/transport/routes/{id}/stops",
            get(handlers::transport::list_stops),
        )
        .route(
            "/transport/maintenance",
            get(handlers::transport::list_maintenance),
        )
        .route(
            "/transport/stats",
            get(handlers::transport::transport_stats),
        )
        // Counselor
        .route(
            "/counselor/sessions",
            get(handlers::counselor::list_sessions),
        )
        .route(
            "/counselor/incidents",
            get(handlers::counselor::list_incidents),
        )
        .route(
            "/counselor/at-risk",
            get(handlers::counselor::at_risk_students),
        )
        .route(
            "/counselor/stats",
            get(handlers::counselor::counselor_stats),
        )
        // HR
        .route("/hr/employees", get(handlers::hr::list_employees))
        .route("/hr/leave-requests", get(handlers::hr::list_leave_requests))
        .route("/hr/payroll", get(handlers::hr::payroll_summary))
        .route("/hr/stats", get(handlers::hr::hr_stats))
        // Cafeteria
        .route("/cafeteria/menu", get(handlers::cafeteria::list_menu))
        .route("/cafeteria/orders", get(handlers::cafeteria::list_orders))
        .route(
            "/cafeteria/meal-plans",
            get(handlers::cafeteria::list_meal_plans),
        )
        .route(
            "/cafeteria/stats",
            get(handlers::cafeteria::cafeteria_stats),
        )
        // Audit
        .route("/audit/logs", get(handlers::audit::list_audit_logs))
        // Tenants
        .route(
            "/tenants",
            get(handlers::tenants::list_tenants).post(handlers::tenants::create_tenant),
        )
        .route("/tenants/{id}", get(handlers::tenants::get_tenant))
        // Roles
        .route("/roles", get(handlers::roles::list_roles))
        .route(
            "/roles/permissions",
            get(handlers::roles::permission_matrix),
        )
        // Integrations - Video Conferencing
        .route(
            "/integrations/video/start",
            post(handlers::integrations::video::start_session),
        )
        .route(
            "/integrations/video/providers",
            get(handlers::integrations::video::list_providers),
        )
        // Integrations - LMS
        .route(
            "/integrations/lms",
            get(handlers::integrations::lms::status),
        )
        .route(
            "/integrations/lms/sync",
            post(handlers::integrations::lms::sync),
        )
        // Integrations - OCR / Document Processing
        .route(
            "/integrations/ocr/process",
            post(handlers::integrations::ocr::process_document),
        )
        .route(
            "/integrations/ocr/status",
            get(handlers::integrations::ocr::job_status),
        )
        .layer(middleware::from_fn_with_state(
            state.clone(),
            auth_middleware,
        ));

    Router::new().merge(public_routes).merge(protected_routes)
}

/// GET /api/v1/health - Health check endpoint.
async fn health_check() -> &'static str {
    "OK"
}
