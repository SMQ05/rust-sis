use axum::{
    middleware,
    routing::{delete, get, post, put},
    Router,
};
use std::sync::Arc;

use crate::handlers;
use crate::middleware::auth::auth_middleware;
use crate::middleware::feature_flags::require_module;
use crate::middleware::rbac::require_role;
use crate::AppState;

/// Build all API routes under /api/v1.
pub fn api_routes(state: Arc<AppState>) -> Router<Arc<AppState>> {
    // ── ZKTeco ADMS routes (no JWT – device talks directly via serial number) ──
    let zkteco_public_routes = Router::new()
        .route(
            "/iclock/getrequest",
            get(handlers::zkteco_adms::get_request),
        )
        .route(
            "/iclock/cdata",
            post(handlers::zkteco_adms::cdata),
        )
        .route(
            "/iclock/deviceinfo",
            post(handlers::zkteco_adms::device_info),
        );

    let public_routes = Router::new()
        .route("/auth/login", post(handlers::auth::login))
        .route("/auth/forgot-password", post(handlers::auth::forgot_password))
        .route("/auth/reset-password", post(handlers::auth::reset_password))
        .route("/health", get(health_check))
        // Public Results Search (Phase 3)
        .route(
            "/public/results/search",
            post(handlers::public_results::search_public_result),
        )
        .route(
            "/public/results/exam/{exam_code}/roll/{roll_number}",
            get(handlers::public_results::get_exam_result_by_roll),
        )
        .route(
            "/public/exams",
            get(handlers::public_results::list_public_exams),
        )
        .route(
            "/public/results/verify",
            post(handlers::public_results::verify_result_authenticity),
        )
        .route(
            "/public/results/{id}/marksheet.pdf",
            get(handlers::public_results::download_public_marksheet),
        )
        // School Website Public Routes
        .route(
            "/public/school/{subdomain}",
            get(handlers::school_website::get_school_website),
        )
        .route(
            "/public/school/{subdomain}/pages",
            get(handlers::school_website::get_school_pages),
        )
        .route(
            "/public/school/{subdomain}/page/{slug}",
            get(handlers::school_website::get_school_page),
        )
        .route(
            "/public/school/{subdomain}/media",
            get(handlers::school_website::get_school_media),
        )
        .route(
            "/public/school/{subdomain}/apply",
            get(handlers::school_website::get_admission_config)
                .post(handlers::school_website::submit_admission_application),
        )
        .route(
            "/public/school/{subdomain}/status/{app_number}",
            get(handlers::school_website::check_application_status),
        );

    // Shared routes accessible by all authenticated users
    let shared_routes = Router::new()
        // Auth
        .route("/auth/me", get(handlers::auth::me))
        .route("/auth/login-history", get(handlers::auth::get_my_login_history))
        // Base setups - lookup data for dropdowns
        .route("/base-setups", get(handlers::base_setups::get_base_setups))
        .route(
            "/base-setups/types",
            get(handlers::base_setups::get_base_setup_types),
        )
        .route(
            "/base-setups/all",
            get(handlers::base_setups::get_all_base_setups),
        )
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
        )
        // Feature Flags Runtime Check (any authenticated user can check)
        .route(
            "/feature-flags/check",
            post(crate::middleware::feature_flags::check_feature_flags),
        )
        .route(
            "/feature-flags/status",
            get(crate::middleware::feature_flags::get_tenant_feature_status),
        )
        // Tenant Features (module enforcement query endpoints)
        .route(
            "/tenant/features",
            get(handlers::tenant_features::get_tenant_features),
        )
        .route(
            "/tenant/features/check",
            post(handlers::tenant_features::check_tenant_features),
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
            get(handlers::attendance::get_attendance_summary),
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
            "institute_owner",
        ])));

    // Finance routes – Bursar, Admin
    let finance_routes = Router::new()
        .route(
            "/invoices",
            get(handlers::finance::list_invoices).post(handlers::finance::create_invoice),
        )
        .route("/payments", get(handlers::finance::list_payments))
        .route_layer(middleware::from_fn_with_state(
            state.clone(),
            |state, req, next| require_module(state, req, next, "fee_management"),
        ))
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
        .route_layer(middleware::from_fn_with_state(
            state.clone(),
            |state, req, next| require_module(state, req, next, "health_records"),
        ))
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
        .route_layer(middleware::from_fn_with_state(
            state.clone(),
            |state, req, next| require_module(state, req, next, "library"),
        ))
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
        .route_layer(middleware::from_fn_with_state(
            state.clone(),
            |state, req, next| require_module(state, req, next, "front_office"),
        ))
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
        .route_layer(middleware::from_fn_with_state(
            state.clone(),
            |state, req, next| require_module(state, req, next, "transport"),
        ))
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
        .route_layer(middleware::from_fn_with_state(
            state.clone(),
            |state, req, next| require_module(state, req, next, "health_records"),
        ))
        .layer(middleware::from_fn(require_role(&[
            "super_admin",
            "admin",
            "counselor",
        ])));

    // HR routes (includes payroll)
    let hr_routes = Router::new()
        .route("/hr/employees", get(handlers::hr::list_employees))
        .route("/hr/leave-requests", get(handlers::hr::list_leave_requests))
        .route("/hr/payroll", get(handlers::hr::payroll_summary))
        .route("/hr/stats", get(handlers::hr::hr_stats))
        .route_layer(middleware::from_fn_with_state(
            state.clone(),
            |state, req, next| require_module(state, req, next, "payroll"),
        ))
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
        .route_layer(middleware::from_fn_with_state(
            state.clone(),
            |state, req, next| require_module(state, req, next, "inventory"),
        ))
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

    // Admin Portal routes – Restricted Admin only (NOT full access)
    let admin_portal_routes = Router::new()
        // Dashboard
        .route(
            "/admin/dashboard",
            get(handlers::admin_portal::get_dashboard),
        )
        // Staff management
        .route(
            "/admin/staff",
            get(handlers::admin_portal::list_staff).post(handlers::admin_portal::create_staff),
        )
        .route(
            "/admin/staff/{id}",
            get(handlers::admin_portal::get_staff_detail).put(handlers::admin_portal::update_staff),
        )
        .route(
            "/admin/staff/{id}/status",
            put(handlers::admin_portal::update_staff_status),
        )
        .route(
            "/admin/staff/{id}/request-termination",
            post(handlers::admin_portal::request_staff_termination),
        )
        .route(
            "/admin/staff/{id}/timeline",
            get(handlers::admin_portal::get_staff_timeline),
        )
        // Bulk staff operations
        .route(
            "/admin/staff/bulk-import",
            post(handlers::admin_portal::bulk_import_staff),
        )
        .route(
            "/admin/staff/bulk-import/validate",
            post(handlers::admin_portal::validate_bulk_import),
        )
        .route(
            "/admin/staff/bulk-suspend",
            post(handlers::admin_portal::bulk_suspend),
        )
        // Role management
        .route("/admin/roles", get(handlers::admin_portal::list_roles))
        .route(
            "/admin/roles/custom",
            post(handlers::admin_portal::create_custom_role),
        )
        .route(
            "/admin/roles/assign",
            post(handlers::admin_portal::assign_role),
        )
        .route(
            "/admin/roles/revoke",
            post(handlers::admin_portal::revoke_role),
        )
        // Protected role assignment with approval workflow
        .route(
            "/admin/roles/request-assignment",
            post(handlers::admin_portal::request_role_assignment),
        )
        .route(
            "/admin/roles/pending-requests",
            get(handlers::admin_portal::list_pending_role_requests),
        )
        // Bulk role operations
        .route(
            "/admin/roles/bulk-assign",
            post(handlers::admin_portal::bulk_assign_role),
        )
        // Sub-admin management
        .route(
            "/admin/sub-admins",
            get(handlers::admin_portal::list_sub_admins)
                .post(handlers::admin_portal::create_sub_admin),
        )
        .route(
            "/admin/sub-admins/{id}/disable",
            put(handlers::admin_portal::disable_sub_admin),
        )
        // Department management
        .route(
            "/admin/departments",
            get(handlers::admin_portal::list_departments)
                .post(handlers::admin_portal::create_department),
        )
        .route(
            "/admin/departments/{id}",
            put(handlers::admin_portal::update_department)
                .delete(handlers::admin_portal::delete_department),
        )
        // Approval requests
        .route(
            "/admin/approvals",
            get(handlers::admin_portal::list_my_approvals)
                .post(handlers::admin_portal::submit_approval_request),
        )
        .route(
            "/admin/approvals/{id}",
            axum::routing::delete(handlers::admin_portal::cancel_approval_request),
        )
        // Notifications
        .route(
            "/admin/notifications/send",
            post(handlers::admin_portal::send_notification),
        )
        .route(
            "/admin/notifications/preview",
            post(handlers::admin_portal::preview_notification),
        )
        // Bulk notifications
        .route(
            "/admin/notifications/bulk-send",
            post(handlers::admin_portal::bulk_send_notification),
        )
        // Invitations
        .route(
            "/admin/invitations",
            get(handlers::admin_portal::list_invitations)
                .post(handlers::admin_portal::create_invitation),
        )
        .route(
            "/admin/invitations/{id}",
            axum::routing::delete(handlers::admin_portal::cancel_invitation),
        )
        // Rate limits
        .route(
            "/admin/rate-limits",
            get(handlers::admin_portal::get_rate_limits),
        )
        // Analytics & Reporting
        .route(
            "/admin/analytics/dashboard",
            get(handlers::admin_portal::get_analytics_dashboard),
        )
        .route(
            "/admin/analytics/staff-activity",
            get(handlers::admin_portal::get_staff_activity_summary),
        )
        .route(
            "/admin/analytics/syllabus",
            get(handlers::admin_portal::get_syllabus_coverage),
        )
        .route(
            "/admin/analytics/ai-usage",
            get(handlers::admin_portal::get_ai_usage_analytics),
        )
        // Reports
        .route(
            "/admin/reports/staff",
            get(handlers::admin_portal::generate_staff_report),
        )
        .route(
            "/admin/reports/export",
            post(handlers::admin_portal::export_data),
        )
        // Student tracking for admin
        .route(
            "/admin/students/attendance",
            get(handlers::admin_portal::get_student_attendance_overview),
        )
        .route(
            "/admin/students/assignments",
            get(handlers::admin_portal::get_assignment_status),
        )
        .route(
            "/admin/students/syllabus-progress",
            get(handlers::admin_portal::get_syllabus_progress),
        )
        .route(
            "/admin/students/leave-requests",
            get(handlers::admin_portal::get_leave_requests),
        )
        // WhatsApp Gateway Proxy (admin/institute_owner)
        .route(
            "/admin/whatsapp/connect",
            post(handlers::communication::start_whatsapp_session),
        )
        .route(
            "/admin/whatsapp/qr",
            get(handlers::communication::get_whatsapp_qr),
        )
        .route(
            "/admin/whatsapp/status",
            get(handlers::communication::get_whatsapp_status),
        )
        .route(
            "/admin/whatsapp/disconnect",
            post(handlers::communication::disconnect_whatsapp),
        )
        .layer(middleware::from_fn(require_role(&["super_admin", "admin", "sub_admin", "institute_owner"])));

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

    // Multi-Campus Head routes
    let multi_campus_routes = Router::new()
        // Campus Management
        .route(
            "/multi-campus/campuses",
            get(handlers::multi_campus::list_campuses).post(handlers::multi_campus::create_campus),
        )
        .route(
            "/multi-campus/campuses/{id}",
            get(handlers::multi_campus::get_campus)
                .put(handlers::multi_campus::update_campus)
                .delete(handlers::multi_campus::deactivate_campus),
        )
        // Campus Leadership
        .route(
            "/multi-campus/campuses/{id}/owners",
            get(handlers::multi_campus::list_campus_owners)
                .post(handlers::multi_campus::assign_owner),
        )
        .route(
            "/multi-campus/campuses/{id}/owners/{user_id}",
            put(handlers::multi_campus::replace_owner),
        )
        .route(
            "/multi-campus/campuses/{id}/owners/{user_id}/suspend",
            post(handlers::multi_campus::suspend_owner),
        )
        // Cross-Campus Analytics
        .route(
            "/multi-campus/dashboard",
            get(handlers::multi_campus::get_dashboard),
        )
        .route(
            "/multi-campus/analytics/performance",
            get(handlers::multi_campus::get_performance_analytics),
        )
        .route(
            "/multi-campus/analytics/financial",
            get(handlers::multi_campus::get_financial_analytics),
        )
        // Policy Management
        .route(
            "/multi-campus/policies",
            get(handlers::multi_campus::list_policies).post(handlers::multi_campus::create_policy),
        )
        .route(
            "/multi-campus/policies/{id}",
            get(handlers::multi_campus::get_policy)
                .put(handlers::multi_campus::update_policy)
                .delete(handlers::multi_campus::delete_policy),
        )
        // Staff Overview
        .route(
            "/multi-campus/staff",
            get(handlers::multi_campus::get_staff_overview),
        )
        // Student Insights
        .route(
            "/multi-campus/students",
            get(handlers::multi_campus::get_student_insights),
        )
        // Audit Logs
        .route(
            "/multi-campus/audit-logs",
            get(handlers::multi_campus::get_audit_logs),
        )
        // Notifications
        .route(
            "/multi-campus/notifications",
            get(handlers::multi_campus::list_notifications)
                .post(handlers::multi_campus::send_notification),
        )
        // Emergency Controls
        .route(
            "/multi-campus/emergency/freeze-financial",
            post(handlers::multi_campus::freeze_financial),
        )
        .route(
            "/multi-campus/emergency/suspend-leadership",
            post(handlers::multi_campus::suspend_leadership),
        )
        .route(
            "/multi-campus/emergency/disable-role-changes",
            post(handlers::multi_campus::disable_role_changes),
        )
        // Legacy routes (backward compatibility)
        .route(
            "/multi-campus/admins",
            get(handlers::multi_campus::list_campus_admins),
        )
        .route(
            "/multi-campus/transfers",
            get(handlers::multi_campus::list_transfers)
                .post(handlers::multi_campus::create_transfer),
        )
        // Settings
        .route(
            "/multi-campus/settings",
            get(handlers::multi_campus::get_settings)
                .put(handlers::multi_campus::update_settings),
        )
        // Billing Overview (MCH)
        .route(
            "/billing/overview",
            get(handlers::saas::billing::get_mch_billing_overview),
        )
        // Multi-Campus Syllabus Monitoring
        .route(
            "/multi-campus/syllabus/overview",
            get(handlers::syllabus_monitoring::get_monitoring_overview),
        )
        .route(
            "/multi-campus/syllabus/campuses/{id}",
            get(handlers::syllabus_monitoring::list_classes_progress),
        )
        .layer(middleware::from_fn(require_role(&[
            "super_admin",
            "multi_campus_head",
        ])));

    // Institute Owner routes
    let institute_owner_routes = Router::new()
        // Dashboard & Analytics
        .route(
            "/institute-owner/dashboard",
            get(handlers::institute_owner::get_dashboard),
        )
        .route(
            "/institute-owner/analytics/financial",
            get(handlers::institute_owner::get_financial_analytics),
        )
        .route(
            "/institute-owner/analytics/academic",
            get(handlers::institute_owner::get_academic_analytics),
        )
        .route(
            "/institute-owner/analytics/staff",
            get(handlers::institute_owner::get_staff_analytics),
        )
        .route(
            "/institute-owner/analytics/students",
            get(handlers::institute_owner::get_student_analytics),
        )
        // Approval Workflow
        .route(
            "/institute-owner/approvals",
            get(handlers::institute_owner::list_approvals)
                .post(handlers::institute_owner::create_approval_request),
        )
        .route(
            "/institute-owner/approvals/history",
            get(handlers::institute_owner::get_approval_history),
        )
        .route(
            "/institute-owner/approvals/{id}",
            get(handlers::institute_owner::get_approval_detail),
        )
        .route(
            "/institute-owner/approvals/{id}/approve",
            post(handlers::institute_owner::approve_request),
        )
        .route(
            "/institute-owner/approvals/{id}/reject",
            post(handlers::institute_owner::reject_request),
        )
        // Emergency Controls
        .route(
            "/institute-owner/emergency/status",
            get(handlers::institute_owner::get_emergency_status),
        )
        .route(
            "/institute-owner/emergency/freeze-financial",
            post(handlers::institute_owner::freeze_financial),
        )
        .route(
            "/institute-owner/emergency/unfreeze-financial",
            post(handlers::institute_owner::unfreeze_financial),
        )
        .route(
            "/institute-owner/emergency/disable-role-changes",
            post(handlers::institute_owner::disable_role_changes),
        )
        .route(
            "/institute-owner/emergency/enable-role-changes",
            post(handlers::institute_owner::enable_role_changes),
        )
        .route(
            "/institute-owner/emergency/lock-exam-modifications",
            post(handlers::institute_owner::lock_exam_modifications),
        )
        .route(
            "/institute-owner/emergency/unlock-exam-modifications",
            post(handlers::institute_owner::unlock_exam_modifications),
        )
        .route(
            "/institute-owner/emergency/disable-notifications",
            post(handlers::institute_owner::disable_notifications),
        )
        .route(
            "/institute-owner/emergency/enable-notifications",
            post(handlers::institute_owner::enable_notifications),
        )
        // Policy Management
        .route(
            "/institute-owner/policies",
            get(handlers::institute_owner::list_policies)
                .post(handlers::institute_owner::create_policy),
        )
        .route(
            "/institute-owner/policies/types",
            get(handlers::institute_owner::get_policy_types),
        )
        .route(
            "/institute-owner/policies/{id}",
            get(handlers::institute_owner::get_policy)
                .put(handlers::institute_owner::update_policy)
                .delete(handlers::institute_owner::delete_policy),
        )
        // Data Exports
        .route(
            "/institute-owner/exports/formats",
            get(handlers::institute_owner::get_export_formats),
        )
        .route(
            "/institute-owner/exports/students",
            post(handlers::institute_owner::export_students),
        )
        .route(
            "/institute-owner/exports/financial",
            post(handlers::institute_owner::export_financial),
        )
        .route(
            "/institute-owner/exports/exams",
            post(handlers::institute_owner::export_exams),
        )
        .route(
            "/institute-owner/exports/staff",
            post(handlers::institute_owner::export_staff),
        )
        .route(
            "/institute-owner/exports/audit",
            post(handlers::institute_owner::export_audit),
        )
        // Extended Features - Staff Management
        .route(
            "/institute-owner/staff/{id}",
            delete(handlers::institute_owner::delete_staff_permanently),
        )
        .route(
            "/institute-owner/staff/{id}/reinstate",
            post(handlers::institute_owner::reinstate_staff),
        )
        .route(
            "/institute-owner/staff/{id}/override",
            post(handlers::institute_owner::override_staff_decision),
        )
        // Extended Features - Student Lifecycle
        .route(
            "/institute-owner/students/{id}/status",
            put(handlers::institute_owner::update_student_status),
        )
        .route(
            "/institute-owner/students/{id}/reinstate",
            post(handlers::institute_owner::reinstate_student),
        )
        .route(
            "/institute-owner/students/{id}/override-disciplinary",
            post(handlers::institute_owner::override_disciplinary),
        )
        // Extended Features - Financial Governance
        .route(
            "/institute-owner/finance/refunds/{id}/approve",
            post(handlers::institute_owner::approve_refund_owner),
        )
        .route(
            "/institute-owner/finance/disbursements",
            post(handlers::institute_owner::approve_disbursement),
        )
        .route(
            "/institute-owner/finance/fee-structure-changes",
            post(handlers::institute_owner::approve_fee_structure_change),
        )
        .route(
            "/institute-owner/finance/scholarships",
            post(handlers::institute_owner::approve_scholarship),
        )
        // Extended Features - Academic Oversight
        .route(
            "/institute-owner/exams/{id}/approve-structure",
            post(handlers::institute_owner::approve_exam_structure),
        )
        .route(
            "/institute-owner/exams/grade-disputes/{id}/resolve",
            post(handlers::institute_owner::resolve_grade_dispute),
        )
        .route(
            "/institute-owner/exams/curriculum-changes",
            post(handlers::institute_owner::approve_curriculum_change),
        )
        .route(
            "/institute-owner/exams/{id}/approve-schedule",
            post(handlers::institute_owner::approve_exam_schedule),
        )
        // Extended Features - Role Governance
        .route(
            "/institute-owner/roles/override-assignment",
            post(handlers::institute_owner::override_role_assignment),
        )
        .route(
            "/institute-owner/roles/suspend",
            post(handlers::institute_owner::suspend_role),
        )
        .route(
            "/institute-owner/roles/{id}/authority-level",
            put(handlers::institute_owner::change_role_authority),
        )
        // Extended Features - Audit
        .route(
            "/institute-owner/audit/logs",
            get(handlers::institute_owner::get_audit_logs),
        )
        .route(
            "/institute-owner/audit/export",
            get(handlers::institute_owner::export_audit_logs),
        )
        // Extended Features - Notifications
        .route(
            "/institute-owner/notifications/broadcast",
            post(handlers::institute_owner::broadcast_notification),
        )
        // Extended Features - Department Oversight
        .route(
            "/institute-owner/departments/merge",
            post(handlers::institute_owner::merge_departments),
        )
        .route(
            "/institute-owner/departments/{id}/head",
            post(handlers::institute_owner::assign_department_head),
        )
        // Billing Overview (IO)
        .route(
            "/billing/my-invoices",
            get(handlers::saas::billing::get_io_billing_overview),
        )
        // School Website Management
        .route(
            "/school/website/config",
            get(handlers::school_website::get_website_theme)
                .post(handlers::school_website::save_website_theme),
        )
        .route(
            "/school/website/pages",
            get(handlers::school_website::list_website_pages)
                .post(handlers::school_website::create_website_page),
        )
        .route(
            "/school/website/pages/{id}",
            put(handlers::school_website::update_website_page)
                .delete(handlers::school_website::delete_website_page),
        )
        .route(
            "/school/website/sections/{id}",
            get(handlers::school_website::list_page_sections)
                .put(handlers::school_website::update_section)
                .delete(handlers::school_website::delete_section),
        )
        .route(
            "/school/website/sections",
            post(handlers::school_website::create_section),
        )
        .route(
            "/school/website/media",
            get(handlers::school_website::list_media)
                .post(handlers::school_website::upload_media),
        )
        .route(
            "/school/website/media/{id}",
            delete(handlers::school_website::delete_media),
        )
        .route(
            "/school/website/applications",
            get(handlers::school_website::list_applications),
        )
        .route(
            "/school/website/applications/{id}",
            get(handlers::school_website::get_application),
        )
        .route(
            "/school/website/applications/{id}/status",
            put(handlers::school_website::update_application_status),
        )
        // Website Addon Subscription
        .route(
            "/saas/schools/{id}/website-subscription",
            get(handlers::website_addon::get_website_subscription),
        )
        .route(
            "/saas/schools/{id}/subscribe-website",
            post(handlers::website_addon::subscribe_website),
        )
        .route(
            "/saas/schools/{id}/renew-website",
            post(handlers::website_addon::renew_website),
        )
        .route(
            "/saas/schools/{id}/cancel-website",
            post(handlers::website_addon::cancel_website),
        )
        .layer(middleware::from_fn(require_role(&[
            "super_admin",
            "institute_owner",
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
        .merge(admin_portal_routes)
        // DeepSeek AI Chat Route (module-gated: ai_reports)
        .merge(
            Router::new()
                .route(
                    "/ai-ml/deepseek/chat",
                    post(handlers::ai_ml::deepseek_chat),
                )
                // AI Admin Weekly Report (admin-only)
                .route(
                    "/ai/admin/weekly-report",
                    post(handlers::ai_ml::generate_admin_weekly_report),
                )
                // AI Student Topic Explanation (student/teacher)
                .route(
                    "/ai/student/explain-topic",
                    post(handlers::ai_ml::student_topic_explanation),
                )
                // AI Teacher MCQ Generation (teacher-only)
                .route(
                    "/ai/teacher/generate-mcqs",
                    post(handlers::ai_ml::generate_teacher_mcqs),
                )
                // AI At-Risk Students (admin-only)
                .route(
                    "/ai/admin/at-risk-students",
                    get(handlers::ai_ml::predict_at_risk_students),
                )
                .route_layer(middleware::from_fn_with_state(
                    state.clone(),
                    |state, req, next| require_module(state, req, next, "ai_reports"),
                ))
        )
        // Parent Portal Routes (module-gated: parent_portal)
        .merge(
            Router::new()
                .route(
                    "/parent/profile",
                    get(handlers::parent_portal::get_parent_profile)
                        .put(handlers::parent_portal::update_parent_profile),
                )
                .route(
                    "/parent/dashboard",
                    get(handlers::parent_portal::get_parent_dashboard),
                )
                .route(
                    "/parent/children",
                    get(handlers::parent_portal::get_parent_children),
                )
                .route(
                    "/parent/children/{id}",
                    get(handlers::parent_portal::view_child_profile),
                )
                .route(
                    "/parent/children/{id}/academic",
                    get(handlers::parent_portal::get_child_academic_info),
                )
                .route(
                    "/parent/children/{id}/attendance",
                    get(handlers::parent_portal::view_child_attendance),
                )
                .route(
                    "/parent/children/{id}/attendance/calendar",
                    get(handlers::parent_portal::get_attendance_calendar),
                )
                .route(
                    "/parent/children/{id}/attendance/summary",
                    get(handlers::parent_portal::get_attendance_summary),
                )
                .route(
                    "/parent/children/{id}/attendance/detailed",
                    get(handlers::parent_portal::get_child_attendance_detailed),
                )
                .route(
                    "/parent/children/{id}/fees",
                    get(handlers::parent_portal::view_child_fees),
                )
                .route(
                    "/parent/children/{id}/exam-schedule",
                    get(handlers::parent_portal::view_exam_schedule),
                )
                .route(
                    "/parent/children/{id}/results",
                    get(handlers::parent_portal::view_results),
                )
                .route(
                    "/parent/children/{id}/exam-results",
                    get(handlers::parent_portal::get_child_exam_results_detailed),
                )
                .route(
                    "/parent/children/{id}/performance-trend",
                    get(handlers::parent_portal::get_child_performance_trend),
                )
                .route(
                    "/parent/children/{id}/homework",
                    get(handlers::parent_portal::view_child_homework),
                )
                .route(
                    "/parent/children/{id}/routine",
                    get(handlers::parent_portal::view_child_routine),
                )
                .route(
                    "/parent/children/{id}/books",
                    get(handlers::parent_portal::view_issued_books),
                )
                .route(
                    "/parent/children/{id}/transport",
                    get(handlers::parent_portal::get_transport_details),
                )
                .route(
                    "/parent/children/{id}/dormitory",
                    get(handlers::parent_portal::get_dormitory_details),
                )
                .route(
                    "/parent/children/{id}/leave-history",
                    get(handlers::parent_portal::get_child_leave_history),
                )
                .route(
                    "/parent/notices",
                    get(handlers::parent_portal::view_notices),
                )
                .route(
                    "/parent/notices/{id}",
                    get(handlers::parent_portal::get_notice_detail),
                )
                .route("/parent/events", get(handlers::parent_portal::view_events))
                .route(
                    "/parent/events/{id}",
                    get(handlers::parent_portal::get_event_detail),
                )
                .route(
                    "/parent/payment-history",
                    get(handlers::parent_portal::view_payment_history),
                )
                .route(
                    "/parent/receipts/{id}/download",
                    get(handlers::parent_portal::download_receipt),
                )
                .route(
                    "/parent/assignments",
                    get(handlers::parent_assignments::get_all_children_assignments),
                )
                .route(
                    "/parent/assignments/stats",
                    get(handlers::parent_assignments::get_assignment_statistics),
                )
                .route(
                    "/parent/children/{id}/assignments",
                    get(handlers::parent_assignments::get_child_assignments),
                )
                .route(
                    "/parent/children/{id}/documents",
                    get(handlers::parent_documents::get_child_documents),
                )
                .route(
                    "/parent/children/{id}/documents/types",
                    get(handlers::parent_documents::get_document_types),
                )
                .route(
                    "/parent/documents/{id}",
                    get(handlers::parent_documents::get_document_detail),
                )
                .route(
                    "/parent/documents/{id}/download",
                    get(handlers::parent_documents::download_document),
                )
                .route(
                    "/parent/leave-requests",
                    get(handlers::parent_leave::list_leave_requests)
                        .post(handlers::parent_leave::create_leave_request),
                )
                .route(
                    "/parent/leave-requests/{id}",
                    get(handlers::parent_leave::get_leave_request_detail)
                        .delete(handlers::parent_leave::cancel_leave_request),
                )
                .route(
                    "/parent/leave-types",
                    get(handlers::parent_leave::get_leave_types),
                )
                .route("/parent/fees", get(handlers::parent_fees::get_fee_overview))
                .route(
                    "/parent/fees/history",
                    get(handlers::parent_fees::get_payment_history),
                )
                .route(
                    "/parent/fees/receipts/{id}",
                    get(handlers::parent_fees::get_receipt),
                )
                // Note: /parent/children/{id}/fees route already defined above in parent_portal
                .route(
                    "/parent/children/{id}/fees/stats",
                    get(handlers::parent_fees::get_fee_statistics),
                )
                .route(
                    "/parent/announcements",
                    get(handlers::parent_announcements::get_announcements),
                )
                .route(
                    "/parent/announcements/{id}",
                    get(handlers::parent_announcements::get_announcement_detail),
                )
                .route(
                    "/parent/announcements/{id}/read",
                    post(handlers::parent_announcements::mark_announcement_read),
                )
                .route(
                    "/parent/announcements/unread-count",
                    get(handlers::parent_announcements::get_unread_count),
                )
                .route(
                    "/parent/announcements/categories",
                    get(handlers::parent_announcements::get_categories),
                )
                .route(
                    "/parent/children/{id}/behavior",
                    get(handlers::parent_behavior::get_child_behavior),
                )
                .route(
                    "/parent/children/{id}/behavior/rewards",
                    get(handlers::parent_behavior::get_child_rewards),
                )
                .route(
                    "/parent/children/{id}/behavior/summary",
                    get(handlers::parent_behavior::get_behavior_summary),
                )
                .route(
                    "/parent/behavior/categories",
                    get(handlers::parent_behavior::get_behavior_categories),
                )
                .route(
                    "/parent/teachers",
                    get(handlers::parent_messaging::get_teachers),
                )
                .route(
                    "/parent/messages",
                    get(handlers::parent_messaging::get_message_threads)
                        .post(handlers::parent_messaging::send_message),
                )
                .route(
                    "/parent/messages/unread-count",
                    get(handlers::parent_messaging::get_unread_count),
                )
                .route(
                    "/parent/messages/{id}",
                    get(handlers::parent_messaging::get_thread_messages),
                )
                .route(
                    "/parent/messages/{id}/reply",
                    post(handlers::parent_messaging::reply_to_thread),
                )
                .route(
                    "/parent/children/{id}/syllabus",
                    get(handlers::parent_portal::view_child_syllabus),
                )
                // Online Fee Payment
                .route(
                    "/parent/fees/pay",
                    post(handlers::parent_portal::pay_fees_online),
                )
                .route_layer(middleware::from_fn_with_state(
                    state.clone(),
                    |state, req, next| require_module(state, req, next, "parent_portal"),
                ))
        )
        // Finance Module routes (module-gated: fee_management)
        .merge(
            Router::new()
                .route(
                    "/finance/dashboard",
                    get(handlers::finance_module::get_finance_dashboard),
                )
                .route(
                    "/finance/fee-categories",
                    get(handlers::finance_module::list_fee_categories)
                        .post(handlers::finance_module::create_fee_category),
                )
                .route(
                    "/finance/fee-structures",
                    get(handlers::finance_module::list_fee_structures)
                        .post(handlers::finance_module::create_fee_structure),
                )
                .route(
                    "/finance/student-fees",
                    get(handlers::finance_module::list_student_fees),
                )
                .route(
                    "/finance/student-fees/{id}/schedules",
                    get(handlers::finance_module::get_student_fee_schedules),
                )
                .route(
                    "/finance/payments",
                    get(handlers::finance_module::list_payments)
                        .post(handlers::finance_module::create_payment),
                )
                .route(
                    "/finance/refunds",
                    get(handlers::finance_module::list_refunds)
                        .post(handlers::finance_module::create_refund_request),
                )
                .route(
                    "/finance/refunds/{id}/approve",
                    post(handlers::finance_module::approve_refund),
                )
                .route(
                    "/finance/expenses",
                    get(handlers::finance_module::list_expenses)
                        .post(handlers::finance_module::create_expense),
                )
                .route(
                    "/finance/budgets",
                    get(handlers::finance_module::list_budgets),
                )
                .route(
                    "/finance/reports",
                    get(handlers::finance_module::generate_financial_report),
                )
                .route_layer(middleware::from_fn_with_state(
                    state.clone(),
                    |state, req, next| require_module(state, req, next, "fee_management"),
                ))
        )
        // Exam Module routes (module-gated: exam_management)
        .merge(
            Router::new()
                .route(
                    "/exams/dashboard",
                    get(handlers::exam_module::get_exam_dashboard),
                )
                .route(
                    "/exams",
                    get(handlers::exam_module::list_exams).post(handlers::exam_module::create_exam),
                )
                .route(
                    "/exams/{id}/subjects",
                    get(handlers::exam_module::get_exam_subjects)
                        .post(handlers::exam_module::add_exam_subject),
                )
                .route(
                    "/exams/{exam_id}/subjects/{subject_id}/marks",
                    get(handlers::exam_module::get_marks_for_entry),
                )
                .route("/exams/marks", post(handlers::exam_module::enter_marks))
                .route(
                    "/exams/{id}/results",
                    get(handlers::exam_module::get_exam_results),
                )
                .route(
                    "/exams/{id}/publish",
                    post(handlers::exam_module::publish_results),
                )
                .route(
                    "/exams/report-cards",
                    get(handlers::exam_module::list_report_cards),
                )
                .route(
                    "/exams/{id}/generate-report-cards",
                    post(handlers::exam_module::generate_report_cards),
                )
                .route(
                    "/exams/analytics",
                    get(handlers::exam_module::get_exam_analytics),
                )
                .route_layer(middleware::from_fn_with_state(
                    state.clone(),
                    |state, req, next| require_module(state, req, next, "exam_management"),
                ))
        )
        // Student Portal routes (module-gated: student_portal)
        .merge(
            Router::new()
                .route(
                    "/student/dashboard",
                    get(handlers::student_portal::get_enhanced_dashboard),
                )
                .route(
                    "/student/profile",
                    get(handlers::student_portal::view_my_profile)
                        .put(handlers::student_portal::update_student_profile),
                )
                .route(
                    "/student/digital-id",
                    get(handlers::student_portal::get_digital_id_card),
                )
                .route(
                    "/student/attendance",
                    get(handlers::student_portal::get_detailed_attendance),
                )
                .route(
                    "/student/attendance/calendar",
                    get(handlers::student_portal::get_my_attendance_calendar),
                )
                .route(
                    "/student/exams/schedule",
                    get(handlers::student_portal::get_student_exam_schedule),
                )
                .route(
                    "/student/exams/results",
                    get(handlers::student_portal::view_my_results),
                )
                .route(
                    "/student/grades",
                    get(handlers::student_portal::get_my_assignment_grades),
                )
                .route(
                    "/student/assignments",
                    get(handlers::student_portal::get_my_assignments),
                )
                .route("/student/fees", get(handlers::student_portal::view_my_fees))
                .route(
                    "/student/fees/payments",
                    get(handlers::student_portal::view_my_payment_history),
                )
                .route(
                    "/student/routine",
                    get(handlers::student_portal::view_my_routine),
                )
                .route(
                    "/student/leaves/types",
                    get(handlers::student_portal::get_leave_types),
                )
                .route(
                    "/student/leaves",
                    get(handlers::student_portal::get_my_leave_requests)
                        .post(handlers::student_portal::submit_leave_request),
                )
                .route(
                    "/student/leaves/{id}",
                    get(handlers::student_portal::get_leave_request_detail)
                        .delete(handlers::student_portal::cancel_leave_request),
                )
                .route(
                    "/student/documents",
                    get(handlers::student_portal::get_my_documents),
                )
                .route(
                    "/student/notifications",
                    get(handlers::student_portal::get_my_notifications),
                )
                .route(
                    "/student/notifications/{id}/read",
                    put(handlers::student_portal::mark_notification_read),
                )
                .route(
                    "/student/syllabus/progress",
                    get(handlers::student_portal::get_my_syllabus_progress),
                )
                // Assignment Submission
                .route(
                    "/student/assignments/{id}/submit",
                    post(handlers::student_portal::submit_homework),
                )
                // Learning Materials
                .route(
                    "/student/learning-materials",
                    get(handlers::student_portal::view_study_materials),
                )
                .route(
                    "/student/learning-materials/{id}/download",
                    get(handlers::student_portal::download_content),
                )
                // Performance Insights (reuses get_enhanced_dashboard)
                .route(
                    "/student/performance-insights",
                    get(handlers::student_portal::get_enhanced_dashboard),
                )
                .route_layer(middleware::from_fn_with_state(
                    state.clone(),
                    |state, req, next| require_module(state, req, next, "student_portal"),
                ))
        )
        // Syllabus/Curriculum System (module-gated: lesson_planning)
        .merge(
            Router::new()
                // Admin Routes
                .route(
                    "/admin/syllabus/years",
                    get(handlers::syllabus_admin::list_years)
                        .post(handlers::syllabus_admin::create_year),
                )
                .route(
                    "/admin/syllabus/years/{id}",
                    get(handlers::syllabus_admin::get_year)
                        .put(handlers::syllabus_admin::update_year)
                        .delete(handlers::syllabus_admin::delete_year),
                )
                .route(
                    "/admin/syllabus/years/{id}/complete",
                    get(handlers::syllabus_admin::get_complete_syllabus),
                )
                .route(
                    "/admin/syllabus/years/{id}/grades",
                    get(handlers::syllabus_admin::list_grades),
                )
                .route(
                    "/admin/syllabus/grades",
                    post(handlers::syllabus_admin::create_grade),
                )
                .route(
                    "/admin/syllabus/grades/{id}",
                    put(handlers::syllabus_admin::update_grade)
                        .delete(handlers::syllabus_admin::delete_grade),
                )
                .route(
                    "/admin/syllabus/grades/{id}/subjects",
                    get(handlers::syllabus_admin::list_subjects),
                )
                .route(
                    "/admin/syllabus/subjects",
                    post(handlers::syllabus_admin::create_subject),
                )
                .route(
                    "/admin/syllabus/subjects/{id}",
                    put(handlers::syllabus_admin::update_subject)
                        .delete(handlers::syllabus_admin::delete_subject),
                )
                .route(
                    "/admin/syllabus/subjects/{id}/chapters",
                    get(handlers::syllabus_admin::list_chapters),
                )
                .route(
                    "/admin/syllabus/subjects/{id}/teachers",
                    get(handlers::syllabus_admin::list_subject_teachers),
                )
                .route(
                    "/admin/syllabus/subjects/assign-teacher",
                    post(handlers::syllabus_admin::assign_teacher),
                )
                .route(
                    "/admin/syllabus/subjects/{id}/teachers/{teacher_id}",
                    delete(handlers::syllabus_admin::remove_teacher),
                )
                .route(
                    "/admin/syllabus/chapters",
                    post(handlers::syllabus_admin::create_chapter),
                )
                .route(
                    "/admin/syllabus/chapters/{id}",
                    put(handlers::syllabus_admin::update_chapter)
                        .delete(handlers::syllabus_admin::delete_chapter),
                )
                .route(
                    "/admin/syllabus/chapters/{id}/topics",
                    get(handlers::syllabus_admin::list_topics),
                )
                .route(
                    "/admin/syllabus/topics",
                    post(handlers::syllabus_admin::create_topic),
                )
                .route(
                    "/admin/syllabus/topics/{id}",
                    put(handlers::syllabus_admin::update_topic)
                        .delete(handlers::syllabus_admin::delete_topic),
                )
                .route(
                    "/admin/syllabus/topics/reorder",
                    post(handlers::syllabus_admin::reorder_topics),
                )
                // Monitoring Routes
                .route(
                    "/admin/syllabus/monitoring/overview",
                    get(handlers::syllabus_monitoring::get_monitoring_overview),
                )
                .route(
                    "/admin/syllabus/monitoring/classes",
                    get(handlers::syllabus_monitoring::list_classes_progress),
                )
                .route(
                    "/admin/syllabus/monitoring/classes/{id}",
                    get(handlers::syllabus_monitoring::get_class_detail_progress),
                )
                .route(
                    "/admin/syllabus/monitoring/teachers",
                    get(handlers::syllabus_monitoring::list_teacher_stats),
                )
                .route(
                    "/admin/syllabus/delays",
                    get(handlers::syllabus_monitoring::list_delayed_topics),
                )
                .route(
                    "/admin/syllabus/reports/weekly",
                    get(handlers::syllabus_monitoring::get_weekly_report),
                )
                .route(
                    "/admin/syllabus/reports/weekly/send",
                    post(handlers::syllabus_monitoring::send_weekly_report),
                )
                .route(
                    "/admin/syllabus/exam-alignment/{exam_id}",
                    get(handlers::syllabus_monitoring::get_exam_alignment),
                )
                // Teacher Routes
                .route(
                    "/teacher/syllabus",
                    get(handlers::syllabus_teacher::list_my_syllabus),
                )
                .route(
                    "/teacher/syllabus/classes/{id}/progress",
                    get(handlers::syllabus_teacher::get_class_progress),
                )
                .route(
                    "/teacher/syllabus/topics/{id}/progress",
                    post(handlers::syllabus_teacher::update_topic_progress),
                )
                .route(
                    "/teacher/teaching-logs",
                    get(handlers::syllabus_teacher::list_teaching_logs)
                        .post(handlers::syllabus_teacher::create_teaching_log),
                )
                .route(
                    "/teacher/teaching-logs/{id}",
                    put(handlers::syllabus_teacher::update_teaching_log)
                        .delete(handlers::syllabus_teacher::delete_teaching_log),
                )
                .route(
                    "/teacher/teaching-logs/weekly-report",
                    get(handlers::syllabus_teacher::get_weekly_report),
                )
                .route_layer(middleware::from_fn_with_state(
                    state.clone(),
                    |state, req, next| require_module(state, req, next, "lesson_planning"),
                ))
        )
        // Registration – only privileged roles can create new users
        .route("/auth/register", post(handlers::auth::register))
        .merge(tenant_routes)
        .merge(integration_routes)
        .merge(multi_campus_routes)
        .merge(institute_owner_routes)
        .layer(middleware::from_fn_with_state(
            state.clone(),
            auth_middleware,
        ));

    // ── Attendance Device Management routes (protected, multi-role) ──
    let attendance_device_routes = Router::new()
        // Settings
        .route(
            "/attendance/settings",
            get(handlers::attendance_device::get_attendance_settings)
                .put(handlers::attendance_device::update_attendance_settings),
        )
        // Devices
        .route(
            "/attendance/devices",
            get(handlers::attendance_device::list_devices)
                .post(handlers::attendance_device::create_device),
        )
        .route(
            "/attendance/devices/{id}",
            put(handlers::attendance_device::update_device)
                .delete(handlers::attendance_device::delete_device),
        )
        // Biometric mappings
        .route(
            "/attendance/biometric-mappings",
            get(handlers::attendance_device::list_biometric_mappings)
                .post(handlers::attendance_device::create_biometric_mapping),
        )
        .route(
            "/attendance/biometric-mappings/{id}",
            delete(handlers::attendance_device::delete_biometric_mapping),
        )
        // Manual attendance marking
        .route(
            "/attendance/mark",
            post(handlers::attendance_device::mark_attendance_manual),
        )
        // Reports
        .route(
            "/attendance/report",
            get(handlers::attendance_device::get_attendance_report),
        )
        .route(
            "/attendance/staff-monthly-report",
            get(handlers::attendance_device::get_staff_monthly_report),
        )
        // Punch log viewer
        .route(
            "/attendance/punch-log",
            get(handlers::attendance_device::get_punch_log),
        )
        .layer(middleware::from_fn_with_state(state.clone(), auth_middleware));

    // SaaS / Super Admin routes (own auth layer inside saas_routes)
    let saas_routes = handlers::saas::saas_routes(state.clone());

    Router::new()
        .merge(zkteco_public_routes)   // ADMS: no JWT, device talks directly
        .merge(public_routes)
        .merge(protected_routes)
        .merge(attendance_device_routes)
        .merge(saas_routes)
}

/// GET /api/v1/health - Health check endpoint.
async fn health_check() -> &'static str {
    "OK"
}
