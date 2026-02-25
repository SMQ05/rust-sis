use axum::{
    Router, middleware,
    routing::{get, post, put},
};
use std::sync::Arc;

use crate::AppState;
use crate::handlers;
use crate::middleware::auth::auth_middleware;
use crate::middleware::rbac::require_role;

/// Build all API routes under /api/v1.
pub fn api_routes(state: Arc<AppState>) -> Router<Arc<AppState>> {
    let public_routes = Router::new()
        .route("/auth/login", post(handlers::auth::login))
        .route("/auth/register", post(handlers::auth::register))
        .route("/health", get(health_check));

    // Shared routes accessible by all authenticated users
    let shared_routes = Router::new()
        // Auth
        .route("/auth/me", get(handlers::auth::me))
        // Notifications
        .route(
            "/notifications",
            get(handlers::notifications::list_notifications),
        )
        .route(
            "/notifications/unread-count",
            get(handlers::notifications::get_unread_count),
        )
        .route(
            "/notifications/{id}/read",
            put(handlers::notifications::mark_read),
        )
        .route(
            "/notifications/read-all",
            put(handlers::notifications::mark_all_read),
        )
        .route(
            "/notifications/send",
            post(handlers::notifications::send_manual_notification),
        )
        .route(
            "/notifications/preferences",
            get(handlers::notifications::get_preferences)
                .put(handlers::notifications::update_preferences),
        )
        // Roles
        .route("/roles", get(handlers::roles::list_roles))
        .route(
            "/roles/permissions",
            get(handlers::roles::permission_matrix),
        );

    // Student/Course/Attendance/Grade routes – accessible by admin, teacher, registrar, and read by students/parents
    let academic_routes = Router::new()
        .route(
            "/students",
            get(handlers::students::list_students).post(handlers::students::create_student),
        )
        .route("/students/{id}", get(handlers::students::get_student))
        .route(
            "/courses",
            get(handlers::courses::list_courses).post(handlers::courses::create_course),
        )
        .route("/courses/{id}", get(handlers::courses::get_course))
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
        .route(
            "/grades",
            get(handlers::grades::list_grades).post(handlers::grades::create_grade),
        )
        .layer(middleware::from_fn(require_role(&[
            "super_admin",
            "admin",
            "teacher",
            "registrar",
            "attendance_clerk",
            "student",
            "parent",
        ])));

    // Finance routes – Bursar, Admin
    let finance_routes = Router::new()
        .route(
            "/invoices",
            get(handlers::finance::list_invoices).post(handlers::finance::create_invoice),
        )
        .route("/payments", get(handlers::finance::list_payments))
        .layer(middleware::from_fn(require_role(&[
            "super_admin",
            "admin",
            "bursar",
            "parent",
        ])));

    // Health routes – Nurse, Counselor, Admin
    let health_routes = Router::new()
        .route(
            "/health-records",
            get(handlers::health::list_health_records),
        )
        .layer(middleware::from_fn(require_role(&[
            "super_admin",
            "admin",
            "nurse",
            "counselor",
        ])));

    // Library routes
    let library_routes = Router::new()
        .route("/library/books", get(handlers::library::list_books))
        .route("/library/checkouts", get(handlers::library::list_checkouts))
        .layer(middleware::from_fn(require_role(&[
            "super_admin",
            "admin",
            "librarian",
            "teacher",
            "student",
            "parent",
        ])));

    // Admissions routes – Admin, Registrar
    let admissions_routes = Router::new()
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
        .layer(middleware::from_fn(require_role(&[
            "super_admin",
            "admin",
            "registrar",
        ])));

    // Registrar routes
    let registrar_routes = Router::new()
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
        .layer(middleware::from_fn(require_role(&[
            "super_admin",
            "admin",
            "registrar",
        ])));

    // Transport routes
    let transport_routes = Router::new()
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
        .layer(middleware::from_fn(require_role(&[
            "super_admin",
            "admin",
            "transport_manager",
            "teacher",
            "parent",
        ])));

    // Counselor routes
    let counselor_routes = Router::new()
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
        .layer(middleware::from_fn(require_role(&[
            "super_admin",
            "admin",
            "counselor",
        ])));

    // HR routes
    let hr_routes = Router::new()
        .route("/hr/employees", get(handlers::hr::list_employees))
        .route("/hr/leave-requests", get(handlers::hr::list_leave_requests))
        .route("/hr/payroll", get(handlers::hr::payroll_summary))
        .route("/hr/stats", get(handlers::hr::hr_stats))
        .layer(middleware::from_fn(require_role(&[
            "super_admin",
            "admin",
            "hr_manager",
            "attendance_clerk",
        ])));

    // Cafeteria routes
    let cafeteria_routes = Router::new()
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
        .layer(middleware::from_fn(require_role(&[
            "super_admin",
            "admin",
            "cafeteria_manager",
            "bursar",
            "teacher",
            "parent",
            "student",
        ])));

    // Audit routes – Admin only
    let audit_routes = Router::new()
        .route("/audit/logs", get(handlers::audit::list_audit_logs))
        .layer(middleware::from_fn(require_role(&["super_admin", "admin"])));

    // Tenant routes – Super Admin, Admin
    let tenant_routes = Router::new()
        .route(
            "/tenants",
            get(handlers::tenants::list_tenants).post(handlers::tenants::create_tenant),
        )
        .route("/tenants/{id}", get(handlers::tenants::get_tenant))
        .layer(middleware::from_fn(require_role(&["super_admin", "admin"])));

    // Integration routes – Admin, Teacher
    let integration_routes = Router::new()
        .route(
            "/integrations/video/start",
            post(handlers::integrations::video::start_session),
        )
        .route(
            "/integrations/video/providers",
            get(handlers::integrations::video::list_providers),
        )
        .route(
            "/integrations/lms",
            get(handlers::integrations::lms::status),
        )
        .route(
            "/integrations/lms/sync",
            post(handlers::integrations::lms::sync),
        )
        .route(
            "/integrations/ocr/process",
            post(handlers::integrations::ocr::process_document),
        )
        .route(
            "/integrations/ocr/status",
            get(handlers::integrations::ocr::job_status),
        )
        .layer(middleware::from_fn(require_role(&[
            "super_admin",
            "admin",
            "teacher",
            "registrar",
        ])));

    let protected_routes = Router::new()
        .merge(shared_routes)
        .merge(academic_routes)
        .merge(finance_routes)
        .merge(health_routes)
        .merge(library_routes)
        .merge(admissions_routes)
        .merge(registrar_routes)
        .merge(transport_routes)
        .merge(counselor_routes)
        .merge(hr_routes)
        .merge(cafeteria_routes)
        .merge(audit_routes)
        .merge(tenant_routes)
        .merge(integration_routes)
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
