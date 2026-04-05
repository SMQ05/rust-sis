//! SaaS Handlers Module
//! 
//! This module contains all HTTP handlers for the SaaS infrastructure:
//! - Super Admin Authentication
//! - School Management
//! - Subscription Plans
//! - Dashboard & Analytics
//! - Support Tickets
//! - Module Management
//! - Payment Gateway Management
//! - System Settings
//! - Billing & Invoicing
//! - Audit Logging
//! - System Health Monitoring
//! - Multi-School Analytics

pub mod addons;
pub mod analytics;
pub mod audit;
pub mod auth;
pub mod billing;
pub mod communications;
pub mod dashboard;
pub mod feature_flags;
pub mod health;
pub mod models;
pub mod modules;
pub mod payment_gateways;
pub mod plans;
pub mod public;
pub mod schools;
pub mod settings;
pub mod support;
pub mod users;

use std::sync::Arc;
use axum::{
    routing::{delete, get, post, put},
    Router,
};

use axum::{
    middleware,
};
use crate::middleware::auth::auth_middleware;
use crate::AppState;

/// Creates the SaaS router with all super admin endpoints
pub fn saas_routes(state: Arc<AppState>) -> Router<Arc<AppState>> {
    let public_routes = Router::new()
        // Public routes (no auth required)
        .route("/saas/public/register", post(public::register_school))
        .route("/saas/public/verify-email", post(public::verify_email))
        .route("/saas/public/resend-verification", post(public::resend_verification))
        .route("/saas/public/forgot-password", post(public::forgot_password))
        .route("/saas/public/reset-password", post(public::reset_password))
        .route("/saas/public/set-password", post(public::set_password))

        // Auth routes - separate from regular app auth (public - no auth required)
        .route("/saas/auth/login", post(auth::super_admin_login));

    let semi_protected_routes = Router::new()
        // Auth routes that need auth
        .route("/saas/auth/me", get(auth::get_current_admin))
        .route("/saas/auth/refresh", post(auth::refresh_token));

    let protected_routes = Router::new()
        // Dashboard routes
        .route("/saas/dashboard/stats", get(dashboard::get_dashboard_stats))
        .route("/saas/dashboard/revenue-chart", get(dashboard::get_revenue_chart))
        .route("/saas/dashboard/recent-schools", get(dashboard::get_recent_schools))
        .route("/saas/dashboard/recent-tickets", get(dashboard::get_recent_tickets))
        .route("/saas/dashboard/growth-chart", get(dashboard::get_school_growth_chart))
        .route("/saas/dashboard/churn-metrics", get(dashboard::get_churn_metrics))

        // Audit Logging routes
        .route("/saas/audit-logs", get(audit::list_audit_logs))
        .route("/saas/audit-logs/{id}", get(audit::get_audit_log_detail))
        .route("/saas/audit-logs/summary", get(audit::get_audit_summary))

        // System Health routes
        .route("/saas/system-health", get(health::get_system_health))
        .route("/saas/system-health/metrics", get(health::get_system_metrics))
        .route("/saas/system-health/services", get(health::get_service_status))
        .route("/saas/system-health/incidents", get(health::get_recent_incidents))

        // Feature Flags routes (global)
        .route("/saas/feature-flags", get(feature_flags::list_feature_flags).post(feature_flags::create_feature_flag))
        .route("/saas/feature-flags/{id}", get(feature_flags::get_feature_flag).put(feature_flags::update_feature_flag).delete(feature_flags::delete_feature_flag))
        .route("/saas/feature-flags/{id}/toggle", post(feature_flags::toggle_feature_flag))
        // Feature Flags per-school routes
        .route("/saas/feature-flags/school/{school_id}", get(feature_flags::get_school_feature_flags))
        .route("/saas/feature-flags/school/{school_id}/{flag_id}", put(feature_flags::set_school_feature_flag).delete(feature_flags::remove_school_feature_flag))
        .route("/saas/feature-flags/sync-subscription", post(feature_flags::sync_subscription_flags))
        // Feature Flags per-plan routes
        .route("/saas/plans/{plan_id}/feature-flags", get(feature_flags::get_plan_feature_flags))
        .route("/saas/plans/{plan_id}/feature-flags/{flag_id}", put(feature_flags::set_plan_feature_flag))

        // Multi-School Analytics routes
        .route("/saas/analytics/enrollment", get(analytics::get_enrollment_analytics))
        .route("/saas/analytics/attendance", get(analytics::get_attendance_analytics))
        .route("/saas/analytics/assignments", get(analytics::get_assignment_analytics))
        .route("/saas/analytics/academic", get(analytics::get_academic_analytics))

        // School routes
        .route("/saas/schools", get(schools::list_schools).post(schools::create_school))
        .route("/saas/schools/{id}", get(schools::get_school).put(schools::update_school).delete(schools::delete_school))
        .route("/saas/schools/{id}/suspend", post(schools::suspend_school))
        .route("/saas/schools/{id}/activate", post(schools::activate_school))
        .route("/saas/schools/{id}/impersonate", post(schools::impersonate_school))
        .route("/saas/impersonation-log", get(schools::list_impersonation_logs))
        .route("/saas/schools/{id}/reset-password", post(schools::reset_password))
        .route("/saas/schools/{id}/subscription", get(schools::get_subscription).put(schools::update_subscription))

        // User routes (all schools)
        .route("/saas/users", get(users::list_users))

        .route("/saas/schools/{id}/modules", get(modules::get_school_modules))
        .route("/saas/schools/{id}/modules/{module_id}", put(modules::update_school_module))
        .route("/saas/schools/{id}/available-modules", get(modules::get_available_modules_for_school))
        .route("/saas/schools/{id}/payment-gateways", get(payment_gateways::get_school_gateways))

        // School Add-on routes
        .route("/saas/schools/{school_id}/addons", get(addons::list_school_addons).post(addons::create_school_addon))
        .route("/saas/schools/{school_id}/addons/{addon_id}", put(addons::update_school_addon).delete(addons::delete_school_addon))

        // Plan routes
        .route("/saas/plans", get(plans::list_plans).post(plans::create_plan))
        .route("/saas/plans/{id}", get(plans::get_plan).put(plans::update_plan).delete(plans::delete_plan))
        .route("/saas/plans/{id}/toggle-featured", post(plans::toggle_featured))
        .route("/saas/plans/{id}/modules", get(modules::get_plan_modules))
        .route("/saas/plans/{id}/modules/{module_id}", put(modules::update_plan_module))

        // Module routes (global)
        .route("/saas/modules", get(modules::list_modules))
        .route("/saas/modules/{id}", get(modules::get_module))

        // Support ticket routes
        .route("/saas/tickets", get(support::list_tickets).post(support::create_ticket))
        .route("/saas/tickets/{id}", get(support::get_ticket).put(support::update_ticket))
        .route("/saas/tickets/{id}/reply", post(support::reply_to_ticket))
        .route("/saas/tickets/{id}/assign", post(support::assign_ticket))
        .route("/saas/tickets/{id}/close", post(support::close_ticket))

        // Payment Gateway routes
        .route("/saas/payment-gateways", get(payment_gateways::list_gateways))
        .route("/saas/payment-gateways/{id}", get(payment_gateways::get_gateway).put(payment_gateways::update_gateway))
        .route("/saas/payment-gateways/{id}/test", post(payment_gateways::test_gateway))
        .route("/saas/payment-gateways/{gateway_id}/schools/{school_id}", put(payment_gateways::configure_school_gateway))

        // Payment Transaction routes
        .route("/saas/transactions", get(payment_gateways::list_transactions))
        .route("/saas/transactions/stats", get(payment_gateways::get_transaction_stats))
        .route("/saas/transactions/{id}", get(payment_gateways::get_transaction))

        // System Settings routes
        .route("/saas/settings", get(settings::get_system_config))
        .route("/saas/settings/list", get(settings::list_settings))
        .route("/saas/settings/bulk-update", put(settings::bulk_update_settings))
        .route("/saas/settings/{category}", get(settings::get_settings_by_category))
        .route("/saas/settings/{category}/{key}", get(settings::get_setting).put(settings::update_setting))

        // Email Template routes
        .route("/saas/email-templates", get(settings::list_email_templates))
        .route("/saas/email-templates/{id}", get(settings::get_email_template).put(settings::update_email_template))
        .route("/saas/email-templates/{id}/preview", post(settings::preview_email_template))

        // SMS Template routes
        .route("/saas/sms-templates", get(settings::list_sms_templates))
        .route("/saas/sms-templates/{id}", get(settings::get_sms_template).put(settings::update_sms_template))

        // SMS Provider routes
        .route("/saas/sms-providers", get(settings::list_sms_providers))
        .route("/saas/sms-providers/{id}", put(settings::update_sms_provider))

        // Communication Integrations (WhatsApp/SMS per school)
        .route("/saas/integrations", get(communications::list_integrations))
        .route("/saas/integrations/{id}", get(communications::get_integration).delete(communications::delete_integration))
        .route("/saas/integrations/schools", get(communications::get_schools_for_integration))
        .route("/saas/schools/{school_id}/whatsapp", get(communications::get_whatsapp).post(communications::upsert_whatsapp))
        .route("/saas/schools/{school_id}/sms", get(communications::get_sms).post(communications::upsert_sms))
        // AI Integration
        .route("/saas/schools/{school_id}/ai", get(communications::get_ai).post(communications::upsert_ai))

        // Invoice routes (manual)
        .route("/saas/invoices", post(billing::create_manual_invoice))
        .route("/saas/invoices/{id}", put(billing::update_invoice).delete(billing::delete_invoice))
        .route("/saas/invoices/{id}/pdf", get(billing::download_invoice_pdf))
        .route("/saas/invoices/{id}/send-email", post(billing::send_invoice_email))

        // Billing routes (Phase 2C – MCH/IO invoicing)
        .route("/saas/billing/invoices/generate", post(billing::generate_invoice))
        .route("/saas/billing/invoices", get(billing::list_billing_invoices))
        .route("/saas/billing/invoices/{invoice_id}", get(billing::get_billing_invoice_detail))
        .route("/saas/billing/invoices/{invoice_id}/payments", post(billing::record_billing_payment))
        .route("/saas/billing/invoices/{invoice_id}/send-email", post(billing::send_billing_invoice_email))
        .route("/saas/billing/invoices/{invoice_id}/send-whatsapp", post(billing::send_billing_invoice_whatsapp))
        .route("/saas/billing/invoices/{invoice_id}/resend", post(billing::resend_billing_invoice))
        .route("/saas/billing/summary", get(billing::get_billing_summary))

        // Tax settings routes
        .route("/saas/tax-settings", get(billing::get_tax_settings).put(billing::update_tax_settings))

        // System update routes
        .route("/saas/system/updates", get(billing::check_for_updates))
        .route("/saas/system/version-history", get(billing::get_version_history))
        .layer(middleware::from_fn_with_state(state.clone(), auth_middleware));

    // Semi-protected routes that need auth (like /me and /refresh)
    let semi_protected_routes = Router::new()
        .route("/saas/auth/me", get(auth::get_current_admin))
        .route("/saas/auth/refresh", post(auth::refresh_token))
        .layer(middleware::from_fn_with_state(state.clone(), auth_middleware));

    public_routes.merge(protected_routes).merge(semi_protected_routes)
}
