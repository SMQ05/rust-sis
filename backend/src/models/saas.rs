//! SaaS Infrastructure Models
//! 
//! This module contains all the data models for the multi-tenant SaaS infrastructure
//! including schools, plans, subscriptions, invoices, and super admin entities.

use crate::models::Decimal;
use chrono::{DateTime, Utc, NaiveDate};
use serde::{Deserialize, Serialize};
use sqlx::FromRow;
use uuid::Uuid;

// Type aliases for database compatibility

// ============================================================================
// SaaS Plans Models
// ============================================================================

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct SaasPlan {
    pub id: Uuid,
    pub name: String,
    pub slug: String,
    pub description: Option<String>,
    pub billing_type: BillingType,
    pub base_price: Decimal,
    pub per_student_price: Decimal,
    /// Price per student in USD (international)
    pub price_usd: Option<Decimal>,
    /// Price per student in PKR (Pakistan)
    pub price_pkr: Option<Decimal>,
    /// Default display currency ("USD" or "PKR")
    pub currency: Option<String>,
    pub billing_cycle: BillingCycle,
    pub max_students: Option<i32>,
    pub max_campuses: i32,
    pub max_staff: Option<i32>,
    pub storage_limit_gb: i32,
    pub features: serde_json::Value,
    pub modules: serde_json::Value,
    pub is_active: bool,
    pub is_featured: bool,
    pub trial_days: i32,
    pub is_custom: bool,
    pub custom_for_school_id: Option<Uuid>,
    /// Tier level: 1 = Basic, 2 = Premium
    pub tier_level: Option<i32>,
    /// SMS integration type: "none", "generic", "branded_verified"
    pub sms_type: Option<String>,
    /// WhatsApp integration type: "none", "generic", "branded_verified"
    pub whatsapp_type: Option<String>,
    pub max_sms_per_month: Option<i32>,
    pub max_whatsapp_per_month: Option<i32>,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize, Deserialize, sqlx::Type)]
#[sqlx(type_name = "VARCHAR", rename_all = "snake_case")]
#[serde(rename_all = "snake_case")]
pub enum BillingType {
    PerStudent,
    PerSchool,
    Hybrid,
}

impl Default for BillingType {
    fn default() -> Self {
        BillingType::PerStudent
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, sqlx::Type)]
#[sqlx(type_name = "VARCHAR", rename_all = "snake_case")]
#[serde(rename_all = "snake_case")]
pub enum BillingCycle {
    Monthly,
    Quarterly,
    Yearly,
}

impl Default for BillingCycle {
    fn default() -> Self {
        BillingCycle::Monthly
    }
}

#[derive(Debug, Clone, Deserialize)]
pub struct CreatePlanRequest {
    pub name: String,
    pub slug: String,
    pub description: Option<String>,
    pub billing_type: BillingType,
    pub base_price: Decimal,
    pub per_student_price: Decimal,
    /// Price per student in USD
    pub price_usd: Option<Decimal>,
    /// Price per student in PKR
    pub price_pkr: Option<Decimal>,
    pub currency: Option<String>,
    pub billing_cycle: BillingCycle,
    pub max_students: Option<i32>,
    pub max_campuses: i32,
    pub max_staff: Option<i32>,
    pub storage_limit_gb: i32,
    pub features: serde_json::Value,
    pub modules: serde_json::Value,
    pub is_active: Option<bool>,
    pub is_featured: Option<bool>,
    pub trial_days: Option<i32>,
    pub is_custom: Option<bool>,
    pub custom_for_school_id: Option<Uuid>,
    pub tier_level: Option<i32>,
    pub sms_type: Option<String>,
    pub whatsapp_type: Option<String>,
    pub max_sms_per_month: Option<i32>,
    pub max_whatsapp_per_month: Option<i32>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct UpdatePlanRequest {
    pub name: Option<String>,
    pub description: Option<String>,
    pub base_price: Option<Decimal>,
    pub per_student_price: Option<Decimal>,
    /// Price per student in USD
    pub price_usd: Option<Decimal>,
    /// Price per student in PKR
    pub price_pkr: Option<Decimal>,
    pub currency: Option<String>,
    pub billing_cycle: Option<BillingCycle>,
    pub max_students: Option<i32>,
    pub max_campuses: Option<i32>,
    pub max_staff: Option<i32>,
    pub storage_limit_gb: Option<i32>,
    pub features: Option<serde_json::Value>,
    pub modules: Option<serde_json::Value>,
    pub is_active: Option<bool>,
    pub is_featured: Option<bool>,
    pub trial_days: Option<i32>,
    pub is_custom: Option<bool>,
    pub custom_for_school_id: Option<Uuid>,
    pub tier_level: Option<i32>,
    pub sms_type: Option<String>,
    pub whatsapp_type: Option<String>,
    pub max_sms_per_month: Option<i32>,
    pub max_whatsapp_per_month: Option<i32>,
}

// ============================================================================
// School Add-on Models
// ============================================================================

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SchoolAddon {
    pub id: Uuid,
    pub school_id: Uuid,
    pub module_key: String,
    pub is_enabled: bool,
    pub additional_price: Decimal,
    pub valid_from: Option<DateTime<Utc>>,
    pub valid_until: Option<DateTime<Utc>>,
    pub notes: Option<String>,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct CreateSchoolAddonRequest {
    pub module_key: String,
    pub is_enabled: Option<bool>,
    pub additional_price: Option<Decimal>,
    pub valid_from: Option<DateTime<Utc>>,
    pub valid_until: Option<DateTime<Utc>>,
    pub notes: Option<String>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct UpdateSchoolAddonRequest {
    pub is_enabled: Option<bool>,
    pub additional_price: Option<Decimal>,
    pub valid_from: Option<DateTime<Utc>>,
    pub valid_until: Option<DateTime<Utc>>,
    pub notes: Option<String>,
}

// ============================================================================
// SaaS Schools (Tenants) Models
// ============================================================================

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct SaasSchool {
    pub id: Uuid,
    pub subdomain: String,
    pub custom_domain: Option<String>,
    pub name: String,
    pub code: Option<String>,
    pub email: String,
    pub phone: Option<String>,
    pub address: Option<String>,
    pub city: Option<String>,
    pub state: Option<String>,
    pub country: String,
    pub postal_code: Option<String>,
    pub website: Option<String>,
    pub logo_url: Option<String>,
    pub favicon_url: Option<String>,
    pub plan_id: Option<Uuid>,
    pub subscription_status: SubscriptionStatus,
    pub subscription_start_date: Option<NaiveDate>,
    pub subscription_end_date: Option<NaiveDate>,
    pub trial_ends_at: Option<DateTime<Utc>>,
    pub billing_email: Option<String>,
    pub billing_address: Option<String>,
    pub billing_cycle: Option<String>,
    pub next_billing_date: Option<NaiveDate>,
    pub timezone: String,
    pub currency: String,
    pub date_format: String,
    pub language: String,
    pub current_students_count: i32,
    pub current_staff_count: i32,
    pub current_campuses_count: i32,
    pub storage_used_mb: i64,
    pub is_active: bool,
    pub is_verified: bool,
    pub maintenance_mode: bool,
    pub metadata: serde_json::Value,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize, Deserialize, sqlx::Type)]
#[sqlx(type_name = "VARCHAR", rename_all = "snake_case")]
#[serde(rename_all = "snake_case")]
pub enum SubscriptionStatus {
    Trial,
    Active,
    Expired,
    Suspended,
    Cancelled,
}

impl Default for SubscriptionStatus {
    fn default() -> Self {
        SubscriptionStatus::Trial
    }
}

#[derive(Debug, Clone, Deserialize)]
pub struct CreateSchoolRequest {
    pub subdomain: String,
    pub custom_domain: Option<String>,
    pub name: String,
    pub code: Option<String>,
    pub email: String,
    pub phone: Option<String>,
    pub address: Option<String>,
    pub city: Option<String>,
    pub state: Option<String>,
    pub country: Option<String>,
    pub postal_code: Option<String>,
    pub website: Option<String>,
    pub plan_id: Option<Uuid>,
    pub timezone: Option<String>,
    pub currency: Option<String>,
    pub language: Option<String>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct UpdateSchoolRequest {
    pub name: Option<String>,
    pub phone: Option<String>,
    pub address: Option<String>,
    pub city: Option<String>,
    pub state: Option<String>,
    pub country: Option<String>,
    pub postal_code: Option<String>,
    pub website: Option<String>,
    pub logo_url: Option<String>,
    pub favicon_url: Option<String>,
    pub plan_id: Option<Uuid>,
    pub billing_email: Option<String>,
    pub billing_address: Option<String>,
    pub timezone: Option<String>,
    pub currency: Option<String>,
    pub language: Option<String>,
    pub is_active: Option<bool>,
    pub maintenance_mode: Option<bool>,
    pub subdomain: Option<String>,
    pub custom_domain: Option<String>,
}

#[derive(Debug, Clone, Serialize)]
pub struct SchoolResponse {
    pub id: Uuid,
    pub subdomain: String,
    pub custom_domain: Option<String>,
    pub name: String,
    pub code: Option<String>,
    pub email: String,
    pub phone: Option<String>,
    pub logo_url: Option<String>,
    pub plan_id: Option<Uuid>,
    pub plan_name: Option<String>,
    pub subscription_status: SubscriptionStatus,
    pub trial_ends_at: Option<DateTime<Utc>>,
    pub current_students_count: i32,
    pub current_staff_count: i32,
    pub is_active: bool,
    pub created_at: DateTime<Utc>,
}

// ============================================================================
// SaaS Super Admin Models
// ============================================================================

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct SaasSuperAdmin {
    pub id: Uuid,
    pub email: String,
    pub password_hash: String,
    pub first_name: String,
    pub last_name: String,
    pub full_name: String,
    pub phone: Option<String>,
    pub avatar_url: Option<String>,
    pub role: SuperAdminRole,
    pub is_active: bool,
    pub last_login_at: Option<DateTime<Utc>>,
    pub last_login_ip: Option<ipnetwork::IpNetwork>,
    pub two_factor_enabled: bool,
    pub two_factor_secret: Option<String>,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize, Deserialize, sqlx::Type)]
#[sqlx(type_name = "VARCHAR", rename_all = "snake_case")]
#[serde(rename_all = "snake_case")]
pub enum SuperAdminRole {
    SuperAdmin,
    Admin,
    Support,
}

impl Default for SuperAdminRole {
    fn default() -> Self {
        SuperAdminRole::Support
    }
}

#[derive(Debug, Clone, Deserialize)]
pub struct SuperAdminLoginRequest {
    pub email: String,
    pub password: String,
}

#[derive(Debug, Clone, Serialize)]
pub struct SuperAdminLoginResponse {
    pub token: String,
    pub admin: SuperAdminProfile,
}

#[derive(Debug, Clone, Serialize)]
pub struct SuperAdminProfile {
    pub id: Uuid,
    pub email: String,
    pub first_name: String,
    pub last_name: String,
    pub full_name: String,
    pub phone: Option<String>,
    pub avatar_url: Option<String>,
    pub role: SuperAdminRole,
}

impl From<SaasSuperAdmin> for SuperAdminProfile {
    fn from(admin: SaasSuperAdmin) -> Self {
        Self {
            id: admin.id,
            email: admin.email,
            first_name: admin.first_name,
            last_name: admin.last_name,
            full_name: admin.full_name,
            phone: admin.phone,
            avatar_url: admin.avatar_url,
            role: admin.role,
        }
    }
}

// ============================================================================
// Dashboard & Statistics Models
// ============================================================================

#[derive(Debug, Clone, Serialize)]
pub struct SaasDashboardStats {
    pub total_schools: i64,
    pub active_schools: i64,
    pub trial_schools: i64,
    pub expired_schools: i64,
    pub total_students: i64,
    pub total_staff: i64,
    pub monthly_recurring_revenue: f64,
    pub total_revenue_this_month: f64,
    pub total_revenue_last_month: f64,
    pub new_schools_this_month: i64,
    pub new_schools_last_month: i64,
    pub pending_support_tickets: i64,
}

#[derive(Debug, Clone, Serialize)]
pub struct RevenueChartData {
    pub labels: Vec<String>,
    pub revenue: Vec<f64>,
    pub schools: Vec<i64>,
}

// ============================================================================
// Support Ticket Models
// ============================================================================

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct SupportTicket {
    pub id: Uuid,
    pub school_id: Uuid,
    pub ticket_number: String,
    pub subject: String,
    pub description: String,
    pub category: TicketCategory,
    pub priority: TicketPriority,
    pub status: TicketStatus,
    pub assigned_to: Option<Uuid>,
    pub opened_at: DateTime<Utc>,
    pub resolved_at: Option<DateTime<Utc>>,
    pub closed_at: Option<DateTime<Utc>>,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize, Deserialize, sqlx::Type)]
#[sqlx(type_name = "VARCHAR", rename_all = "snake_case")]
#[serde(rename_all = "snake_case")]
pub enum TicketCategory {
    Billing,
    Technical,
    FeatureRequest,
    General,
    BugReport,
}

impl Default for TicketCategory {
    fn default() -> Self {
        TicketCategory::General
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, sqlx::Type)]
#[sqlx(type_name = "VARCHAR", rename_all = "snake_case")]
#[serde(rename_all = "snake_case")]
pub enum TicketPriority {
    Low,
    Medium,
    High,
    Urgent,
}

impl Default for TicketPriority {
    fn default() -> Self {
        TicketPriority::Medium
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, sqlx::Type)]
#[sqlx(type_name = "VARCHAR", rename_all = "snake_case")]
#[serde(rename_all = "snake_case")]
pub enum TicketStatus {
    Open,
    InProgress,
    WaitingCustomer,
    Resolved,
    Closed,
}

impl Default for TicketStatus {
    fn default() -> Self {
        TicketStatus::Open
    }
}

// ============================================================================
// SaaS Modules Models
// ============================================================================

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct SaasModule {
    pub id: Uuid,
    pub name: String,
    pub code: String,
    pub description: Option<String>,
    pub category: ModuleCategory,
    pub icon: Option<String>,
    pub display_order: i32,
    pub dependencies: serde_json::Value,
    pub is_enabled_by_default: bool,
    pub is_core_module: bool,
    pub is_premium: bool,
    pub additional_price: Decimal,
    pub is_active: bool,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize, Deserialize, sqlx::Type)]
#[sqlx(type_name = "VARCHAR", rename_all = "snake_case")]
#[serde(rename_all = "snake_case")]
pub enum ModuleCategory {
    Core,
    Academic,
    Administrative,
    Financial,
    Communication,
    Advanced,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct SchoolModule {
    pub id: Uuid,
    pub school_id: Uuid,
    pub module_id: Uuid,
    pub is_enabled: bool,
    pub enabled_at: Option<DateTime<Utc>>,
    pub enabled_by: Option<Uuid>,
    pub settings: serde_json::Value,
    pub billing_starts_at: Option<DateTime<Utc>>,
    pub billing_ends_at: Option<DateTime<Utc>>,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct PlanModule {
    pub id: Uuid,
    pub plan_id: Uuid,
    pub module_id: Uuid,
    pub is_included: bool,
    pub max_students: Option<i32>,
    pub max_staff: Option<i32>,
    pub max_storage_gb: Option<i32>,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct UpdateModuleStatusRequest {
    pub is_enabled: bool,
    pub settings: Option<serde_json::Value>,
}

// ============================================================================
// Payment Gateway Models
// ============================================================================

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct PaymentGateway {
    pub id: Uuid,
    pub name: String,
    pub code: String,
    pub description: Option<String>,
    pub gateway_type: GatewayType,
    pub config: serde_json::Value,
    pub supported_currencies: serde_json::Value,
    pub is_test_mode: bool,
    pub transaction_fee_percentage: Decimal,
    pub transaction_fee_fixed: Decimal,
    pub display_name: Option<String>,
    pub logo_url: Option<String>,
    pub description_for_customers: Option<String>,
    pub is_active: bool,
    pub is_default: bool,
    pub webhook_url: Option<String>,
    pub last_tested_at: Option<DateTime<Utc>>,
    pub last_test_status: Option<String>,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize, Deserialize, sqlx::Type)]
#[sqlx(type_name = "VARCHAR", rename_all = "snake_case")]
#[serde(rename_all = "snake_case")]
pub enum GatewayType {
    International,
    Local,
    BankTransfer,
    Crypto,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct SchoolPaymentGateway {
    pub id: Uuid,
    pub school_id: Uuid,
    pub gateway_id: Uuid,
    pub config_override: Option<serde_json::Value>,
    pub is_enabled: bool,
    pub display_order: i32,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct UpdateGatewayConfigRequest {
    pub config: serde_json::Value,
    pub is_test_mode: Option<bool>,
    pub is_active: Option<bool>,
    pub is_default: Option<bool>,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct PaymentTransaction {
    pub id: Uuid,
    pub transaction_id: String,
    pub gateway_transaction_id: Option<String>,
    pub school_id: Option<Uuid>,
    pub invoice_id: Option<Uuid>,
    pub gateway_id: Option<Uuid>,
    pub gateway_name: Option<String>,
    pub amount: Decimal,
    pub currency: String,
    pub fee_amount: Decimal,
    pub net_amount: Option<Decimal>,
    pub payer_name: Option<String>,
    pub payer_email: Option<String>,
    pub payer_phone: Option<String>,
    pub payer_address: Option<serde_json::Value>,
    pub payment_method: Option<String>,
    pub payment_method_details: Option<serde_json::Value>,
    pub status: TransactionStatus,
    pub gateway_request: Option<serde_json::Value>,
    pub gateway_response: Option<serde_json::Value>,
    pub error_message: Option<String>,
    pub error_code: Option<String>,
    pub initiated_at: DateTime<Utc>,
    pub completed_at: Option<DateTime<Utc>>,
    pub refunded_at: Option<DateTime<Utc>>,
    pub ip_address: Option<ipnetwork::IpNetwork>,
    pub user_agent: Option<String>,
    pub metadata: Option<serde_json::Value>,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize, Deserialize, sqlx::Type)]
#[sqlx(type_name = "VARCHAR", rename_all = "snake_case")]
#[serde(rename_all = "snake_case")]
pub enum TransactionStatus {
    Pending,
    Processing,
    Completed,
    Failed,
    Refunded,
    Disputed,
}

// ============================================================================
// System Settings Models
// ============================================================================

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct SystemSetting {
    pub id: Uuid,
    pub category: String,
    pub key: String,
    pub value: serde_json::Value,
    pub data_type: String,
    pub label: Option<String>,
    pub description: Option<String>,
    pub is_editable: bool,
    pub is_visible: bool,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct EmailTemplate {
    pub id: Uuid,
    pub name: String,
    pub code: String,
    pub description: Option<String>,
    pub template_type: TemplateType,
    pub subject: String,
    pub body_html: Option<String>,
    pub body_text: Option<String>,
    pub available_variables: serde_json::Value,
    pub from_name: Option<String>,
    pub from_email: Option<String>,
    pub reply_to_email: Option<String>,
    pub is_active: bool,
    pub is_default: bool,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize, Deserialize, sqlx::Type)]
#[sqlx(type_name = "VARCHAR", rename_all = "snake_case")]
#[serde(rename_all = "snake_case")]
pub enum TemplateType {
    Transactional,
    Marketing,
    Notification,
    Alert,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct SmsTemplate {
    pub id: Uuid,
    pub name: String,
    pub code: String,
    pub description: Option<String>,
    pub template_type: SmsTemplateType,
    pub body: String,
    pub available_variables: serde_json::Value,
    pub twilio_template_sid: Option<String>,
    pub is_active: bool,
    pub is_default: bool,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize, Deserialize, sqlx::Type)]
#[sqlx(type_name = "VARCHAR", rename_all = "snake_case")]
#[serde(rename_all = "snake_case")]
pub enum SmsTemplateType {
    Transactional,
    Promotional,
    Alert,
    Otp,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct SmsProvider {
    pub id: Uuid,
    pub name: String,
    pub code: String,
    pub config: serde_json::Value,
    pub is_active: bool,
    pub is_default: bool,
    pub rate_limit_per_minute: i32,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct UpdateSettingRequest {
    pub value: serde_json::Value,
}

#[derive(Debug, Clone, Deserialize)]
pub struct UpdateTemplateRequest {
    pub subject: Option<String>,
    pub body_html: Option<String>,
    pub body_text: Option<String>,
    pub is_active: Option<bool>,
}

// ============================================================================
// Billing Workflow Models
// ============================================================================

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct SubscriptionEvent {
    pub id: Uuid,
    pub subscription_id: Option<Uuid>,
    pub school_id: Option<Uuid>,
    pub event_type: String,
    pub description: Option<String>,
    pub metadata: Option<serde_json::Value>,
    pub old_plan_id: Option<Uuid>,
    pub new_plan_id: Option<Uuid>,
    pub old_status: Option<String>,
    pub new_status: Option<String>,
    pub triggered_by: Option<String>,
    pub triggered_by_id: Option<Uuid>,
    pub created_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct BillingSchedule {
    pub id: Uuid,
    pub school_id: Uuid,
    pub subscription_id: Option<Uuid>,
    pub schedule_type: String,
    pub billing_period_start: NaiveDate,
    pub billing_period_end: NaiveDate,
    pub amount: Decimal,
    pub currency: String,
    pub scheduled_date: NaiveDate,
    pub status: String,
    pub invoice_id: Option<Uuid>,
    pub retry_count: i32,
    pub max_retries: i32,
    pub last_error: Option<String>,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct UsageMetric {
    pub id: Uuid,
    pub school_id: Uuid,
    pub metric_type: String,
    pub metric_value: Decimal,
    pub metric_unit: Option<String>,
    pub recorded_at: DateTime<Utc>,
    pub period_start: Option<NaiveDate>,
    pub period_end: Option<NaiveDate>,
    pub recorded_by: Option<String>,
    pub created_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct NotificationQueue {
    pub id: Uuid,
    pub school_id: Option<Uuid>,
    pub user_id: Option<Uuid>,
    pub notification_type: String,
    pub template_code: Option<String>,
    pub subject: Option<String>,
    pub content: Option<String>,
    pub template_variables: serde_json::Value,
    pub status: String,
    pub scheduled_at: DateTime<Utc>,
    pub sent_at: Option<DateTime<Utc>>,
    pub retry_count: i32,
    pub max_retries: i32,
    pub last_error: Option<String>,
    pub external_id: Option<String>,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}
