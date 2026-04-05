//! Phase 8 Complete Module Models
//! Front CMS, Payment Gateway, Multi-Campus, Theme Management, Cloud Storage,
//! Fee Installments, Lesson Planning, 2FA

use chrono::{DateTime, NaiveDate, Utc};
use serde::{Deserialize, Serialize};
use sqlx::FromRow;
use uuid::Uuid;

use crate::models::Decimal;

// ==================== FRONT CMS MODELS ====================

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct CmsPage {
    pub id: Uuid,
    pub school_id: Uuid,
    pub page_title: String,
    pub page_slug: String,
    pub page_content: Option<String>,
    pub page_excerpt: Option<String>,
    pub featured_image: Option<String>,
    pub meta_title: Option<String>,
    pub meta_description: Option<String>,
    pub meta_keywords: Option<String>,
    pub template_id: Option<Uuid>,
    pub parent_page_id: Option<Uuid>,
    pub page_order: i32,
    pub is_published: bool,
    pub is_homepage: bool,
    pub is_in_menu: bool,
    pub requires_auth: bool,
    pub allowed_roles: Option<Vec<String>>,
    pub published_at: Option<DateTime<Utc>>,
    pub created_by: Uuid,
    pub updated_by: Option<Uuid>,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct CmsPost {
    pub id: Uuid,
    pub school_id: Uuid,
    pub post_title: String,
    pub post_slug: String,
    pub post_content: Option<String>,
    pub post_excerpt: Option<String>,
    pub featured_image: Option<String>,
    pub meta_title: Option<String>,
    pub meta_description: Option<String>,
    pub category_id: Option<Uuid>,
    pub author_id: Uuid,
    pub post_status: String,
    pub post_type: String,
    pub tags: Option<Vec<String>>,
    pub view_count: i32,
    pub allow_comments: bool,
    pub published_at: Option<DateTime<Utc>>,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct CmsCategory {
    pub id: Uuid,
    pub school_id: Uuid,
    pub category_name: String,
    pub category_slug: String,
    pub category_description: Option<String>,
    pub parent_category_id: Option<Uuid>,
    pub category_order: i32,
    pub is_active: bool,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct CmsGallery {
    pub id: Uuid,
    pub school_id: Uuid,
    pub gallery_name: String,
    pub gallery_slug: String,
    pub gallery_description: Option<String>,
    pub cover_image: Option<String>,
    pub gallery_type: String,
    pub is_active: bool,
    pub created_by: Uuid,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct CmsGalleryItem {
    pub id: Uuid,
    pub gallery_id: Uuid,
    pub item_type: String,
    pub file_url: String,
    pub thumbnail_url: Option<String>,
    pub item_title: Option<String>,
    pub item_description: Option<String>,
    pub item_order: i32,
    pub is_active: bool,
    pub uploaded_by: Uuid,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct CmsMenu {
    pub id: Uuid,
    pub school_id: Uuid,
    pub menu_name: String,
    pub menu_location: String,
    pub menu_items: serde_json::Value,
    pub is_active: bool,
    pub created_by: Uuid,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct CmsTemplate {
    pub id: Uuid,
    pub school_id: Option<Uuid>,
    pub template_name: String,
    pub template_type: String,
    pub template_content: String,
    pub template_variables: Option<serde_json::Value>,
    pub is_default: bool,
    pub is_active: bool,
    pub created_by: Uuid,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct CmsSlider {
    pub id: Uuid,
    pub school_id: Uuid,
    pub slider_name: String,
    pub slider_key: String,
    pub slider_items: serde_json::Value,
    pub auto_play: bool,
    pub slide_interval: Option<i32>,
    pub transition_effect: Option<String>,
    pub is_active: bool,
    pub created_by: Uuid,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

// ==================== PAYMENT GATEWAY MODELS ====================

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct SchoolPaymentTransaction {
    pub id: Uuid,
    pub school_id: Uuid,
    pub transaction_reference: String,
    pub external_transaction_id: Option<String>,
    pub payment_gateway: String,
    pub entity_type: String,
    pub entity_id: Uuid,
    pub user_id: Uuid,
    pub amount: Decimal,
    pub currency: String,
    pub status: String,
    pub payment_method: String,
    pub description: Option<String>,
    pub gateway_response: Option<serde_json::Value>,
    pub error_code: Option<String>,
    pub error_message: Option<String>,
    pub processed_at: Option<DateTime<Utc>>,
    pub refunded_at: Option<DateTime<Utc>>,
    pub refund_amount: Option<Decimal>,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct PaymentMethod {
    pub id: Uuid,
    pub school_id: Uuid,
    pub method_name: String,
    pub method_type: String,
    pub gateway_provider: String,
    pub is_active: bool,
    pub is_default: bool,
    pub configuration: Option<serde_json::Value>,
    pub supported_currencies: Vec<String>,
    pub processing_fee_percent: Option<Decimal>,
    pub processing_fee_fixed: Option<Decimal>,
    pub display_order: i32,
    pub created_by: Uuid,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct StripeCustomer {
    pub id: Uuid,
    pub school_id: Uuid,
    pub user_id: Uuid,
    pub stripe_customer_id: String,
    pub email: Option<String>,
    pub name: Option<String>,
    pub phone: Option<String>,
    pub default_payment_method: Option<String>,
    pub metadata: Option<serde_json::Value>,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct StripeSubscription {
    pub id: Uuid,
    pub school_id: Uuid,
    pub stripe_customer_id: Uuid,
    pub stripe_subscription_id: String,
    pub plan_id: String,
    pub status: String,
    pub current_period_start: DateTime<Utc>,
    pub current_period_end: DateTime<Utc>,
    pub cancel_at_period_end: bool,
    pub canceled_at: Option<DateTime<Utc>>,
    pub trial_start: Option<DateTime<Utc>>,
    pub trial_end: Option<DateTime<Utc>>,
    pub quantity: i32,
    pub amount: Decimal,
    pub currency: String,
    pub metadata: Option<serde_json::Value>,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct PaypalOrder {
    pub id: Uuid,
    pub school_id: Uuid,
    pub user_id: Uuid,
    pub paypal_order_id: String,
    pub intent: String,
    pub status: String,
    pub amount: Decimal,
    pub currency: String,
    pub payer_email: Option<String>,
    pub payer_id: Option<String>,
    pub payer_country: Option<String>,
    pub capture_id: Option<String>,
    pub captured_at: Option<DateTime<Utc>>,
    pub refunded_at: Option<DateTime<Utc>>,
    pub refund_amount: Option<Decimal>,
    pub description: Option<String>,
    pub custom_id: Option<String>,
    pub metadata: Option<serde_json::Value>,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct PaymentWebhook {
    pub id: Uuid,
    pub school_id: Option<Uuid>,
    pub gateway_provider: String,
    pub webhook_event_id: String,
    pub event_type: String,
    pub payload: serde_json::Value,
    pub headers: Option<serde_json::Value>,
    pub processed: bool,
    pub processed_at: Option<DateTime<Utc>>,
    pub processing_result: Option<String>,
    pub error_message: Option<String>,
    pub received_at: DateTime<Utc>,
    pub created_at: DateTime<Utc>,
}

// ==================== MULTI-CAMPUS MODELS ====================

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct CampusAdmin {
    pub id: Uuid,
    pub school_id: Uuid,
    pub campus_id: Uuid,
    pub user_id: Uuid,
    pub admin_role: String,
    pub permissions: Vec<String>,
    pub is_primary: bool,
    pub can_access_all_campuses: bool,
    pub assigned_at: DateTime<Utc>,
    pub assigned_by: Uuid,
    pub is_active: bool,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct CampusSetting {
    pub id: Uuid,
    pub school_id: Uuid,
    pub campus_id: Uuid,
    pub setting_key: String,
    pub setting_value: serde_json::Value,
    pub setting_type: String,
    pub is_editable: bool,
    pub created_by: Uuid,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct InterCampusTransfer {
    pub id: Uuid,
    pub school_id: Uuid,
    pub student_id: Uuid,
    pub from_campus_id: Uuid,
    pub to_campus_id: Uuid,
    pub from_class_id: Uuid,
    pub to_class_id: Uuid,
    pub from_section_id: Option<Uuid>,
    pub to_section_id: Option<Uuid>,
    pub transfer_type: String,
    pub transfer_reason: Option<String>,
    pub status: String,
    pub requested_by: Uuid,
    pub requested_at: DateTime<Utc>,
    pub approved_by: Option<Uuid>,
    pub approved_at: Option<DateTime<Utc>>,  
    pub effective_date: NaiveDate,
    pub notes: Option<String>,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct CampusResource {
    pub id: Uuid,
    pub school_id: Uuid,
    pub campus_id: Uuid,
    pub resource_type: String,
    pub resource_name: String,
    pub resource_code: Option<String>,
    pub description: Option<String>,
    pub capacity: Option<i32>,
    pub location: Option<String>,
    pub facilities: Option<serde_json::Value>,
    pub is_shared: bool,
    pub shared_with_campuses: Option<Vec<Uuid>>,
    pub is_active: bool,
    pub created_by: Uuid,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

// ==================== THEME MANAGEMENT MODELS ====================

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct Theme {
    pub id: Uuid,
    pub theme_name: String,
    pub theme_key: String,
    pub theme_version: String,
    pub theme_author: Option<String>,
    pub theme_description: Option<String>,
    pub screenshot_url: Option<String>,
    pub is_system_theme: bool,
    pub is_active: bool,
    pub is_default: bool,
    pub parent_theme_id: Option<Uuid>,
    pub assets_path: Option<String>,
    pub created_by: Option<Uuid>,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct ThemeSetting {
    pub id: Uuid,
    pub school_id: Uuid,
    pub theme_id: Uuid,
    pub setting_key: String,
    pub setting_value: serde_json::Value,
    pub setting_type: String,
    pub customizable: bool,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct MenuItem {
    pub id: Uuid,
    pub menu_id: Uuid,
    pub parent_item_id: Option<Uuid>,
    pub item_label: String,
    pub item_url: Option<String>,
    pub item_icon: Option<String>,
    pub item_target: Option<String>,
    pub item_order: i32,
    pub requires_auth: bool,
    pub allowed_roles: Option<Vec<String>>,
    pub is_active: bool,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

// ==================== CLOUD STORAGE MODELS ====================

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct StorageConfig {
    pub id: Uuid,
    pub school_id: Uuid,
    pub provider: String,
    pub config_name: String,
    pub is_default: bool,
    pub is_active: bool,
    pub credentials: serde_json::Value,
    pub bucket_name: Option<String>,
    pub region: Option<String>,
    pub endpoint_url: Option<String>,
    pub public_url_base: Option<String>,
    pub max_file_size: i64,
    pub allowed_file_types: Vec<String>,
    pub created_by: Uuid,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct FileUpload {
    pub id: Uuid,
    pub school_id: Uuid,
    pub storage_config_id: Uuid,
    pub uploaded_by: Uuid,
    pub file_name: String,
    pub original_file_name: String,
    pub file_path: String,
    pub file_url: String,
    pub file_size: i64,
    pub mime_type: String,
    pub file_extension: String,
    pub checksum: Option<String>,
    pub entity_type: Option<String>,
    pub entity_id: Option<Uuid>,
    pub is_public: bool,
    pub access_count: i32,
    pub last_accessed_at: Option<DateTime<Utc>>,
    pub expires_at: Option<DateTime<Utc>>,
    pub metadata: Option<serde_json::Value>,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

// ==================== FEE INSTALLMENTS MODELS ====================

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct FeeInstallmentPlan {
    pub id: Uuid,
    pub school_id: Uuid,
    pub plan_name: String,
    pub plan_description: Option<String>,
    pub fee_type_id: Uuid,
    pub total_installments: i32,
    pub interval_type: String,
    pub interval_days: Option<i32>,
    pub late_fee_applicable: bool,
    pub late_fee_amount: Option<Decimal>,
    pub late_fee_percent: Option<Decimal>,
    pub grace_period_days: Option<i32>,
    pub is_active: bool,
    pub created_by: Uuid,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct FeeInstallment {
    pub id: Uuid,
    pub school_id: Uuid,
    pub plan_id: Uuid,
    pub student_id: Uuid,
    pub fee_assignment_id: Uuid,
    pub installment_number: i32,
    pub amount: Decimal,
    pub due_date: NaiveDate,
    pub paid_amount: Decimal,
    pub balance_amount: Decimal,
    pub status: String,
    pub paid_at: Option<DateTime<Utc>>,
    pub payment_method: Option<String>,
    pub transaction_id: Option<String>,
    pub late_fee_charged: Decimal,
    pub reminder_sent: bool,
    pub last_reminder_at: Option<DateTime<Utc>>,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct FeeCarryForward {
    pub id: Uuid,
    pub school_id: Uuid,
    pub student_id: Uuid,
    pub from_academic_year_id: Uuid,
    pub to_academic_year_id: Uuid,
    pub from_fee_type_id: Uuid,
    pub amount: Decimal,
    pub description: Option<String>,
    pub is_paid: bool,
    pub paid_amount: Decimal,
    pub paid_at: Option<DateTime<Utc>>,
    pub created_by: Uuid,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct FeeReminder {
    pub id: Uuid,
    pub school_id: Uuid,
    pub installment_id: Option<Uuid>,
    pub student_id: Uuid,
    pub guardian_id: Option<Uuid>,
    pub reminder_type: String,
    pub reminder_channel: String,
    pub reminder_content: String,
    pub sent_at: DateTime<Utc>,
    pub sent_by: Uuid,
    pub delivery_status: String,
    pub delivery_response: Option<serde_json::Value>,
    pub opened_at: Option<DateTime<Utc>>,
    pub created_at: DateTime<Utc>,
}

// ==================== LESSON PLANNING MODELS ====================

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct LessonPlanTopic {
    pub id: Uuid,
    pub school_id: Uuid,
    pub subject_id: Uuid,
    pub class_id: Uuid,
    pub academic_year_id: Uuid,
    pub topic_name: String,
    pub topic_code: Option<String>,
    pub topic_description: Option<String>,
    pub estimated_periods: i32,
    pub sequence_order: i32,
    pub learning_objectives: Option<Vec<String>>,
    pub prerequisites: Option<Vec<String>>,
    pub created_by: Uuid,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct LessonPlanSubtopic {
    pub id: Uuid,
    pub school_id: Uuid,
    pub topic_id: Uuid,
    pub subtopic_name: String,
    pub subtopic_code: Option<String>,
    pub subtopic_description: Option<String>,
    pub estimated_periods: i32,
    pub sequence_order: i32,
    pub teaching_methods: Option<Vec<String>>,
    pub materials_needed: Option<Vec<String>>,
    pub homework_assignment: Option<String>,
    pub created_by: Uuid,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct LessonResource {
    pub id: Uuid,
    pub school_id: Uuid,
    pub resource_name: String,
    pub resource_type: String,
    pub resource_url: Option<String>,
    pub file_upload_id: Option<Uuid>,
    pub description: Option<String>,
    pub subject_id: Option<Uuid>,
    pub grade_level: Option<String>,
    pub tags: Option<Vec<String>>,
    pub is_shareable: bool,
    pub is_active: bool,
    pub uploaded_by: Uuid,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

// ==================== 2FA MODELS ====================

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct User2faSetting {
    pub id: Uuid,
    pub user_id: Uuid,
    pub is_enabled: bool,
    pub method_type: String,
    pub secret_key: Option<String>,
    pub backup_codes_generated: bool,
    pub backup_codes_generated_at: Option<DateTime<Utc>>,
    pub verified_at: Option<DateTime<Utc>>,
    pub recovery_email: Option<String>,
    pub recovery_phone: Option<String>,
    pub last_used_at: Option<DateTime<Utc>>,
    pub failed_attempts: i32,
    pub locked_until: Option<DateTime<Utc>>,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct User2faBackupCode {
    pub id: Uuid,
    pub user_id: Uuid,
    pub backup_code_hash: String,
    pub is_used: bool,
    pub used_at: Option<DateTime<Utc>>,
    pub created_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct TwoFactorAttempt {
    pub id: Uuid,
    pub user_id: Uuid,
    pub attempt_type: String,
    pub ip_address: Option<String>,
    pub user_agent: Option<String>,
    pub success: bool,
    pub failure_reason: Option<String>,
    pub attempted_at: DateTime<Utc>,
    pub created_at: DateTime<Utc>,
}

// ==================== PARENT PORTAL MODELS ====================

/// Parent dashboard overview response
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ParentDashboardResponse {
    pub children_count: i64,
    pub children_with_attendance_issues: i64,
    pub pending_fee_payments: i64,
    pub unread_notices: i64,
    pub upcoming_events: Vec<ParentPortalEvent>,
    pub homework_pending: i64,
}

/// Child profile information for parent portal
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ChildProfileResponse {
    pub id: Uuid,
    pub admission_number: String,
    pub full_name: String,
    pub class_name: Option<String>,
    pub section_name: Option<String>,
    pub roll_number: Option<String>,
    pub admission_date: NaiveDate,
    pub photo_url: Option<String>,
    pub email: Option<String>,
    pub phone: Option<String>,
    pub date_of_birth: Option<NaiveDate>,
    pub gender: Option<String>,
    pub blood_group: Option<String>,
    pub address: Option<String>,
}

/// Child academic information summary
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ChildAcademicInfoResponse {
    pub student_id: Uuid,
    pub student_name: String,
    pub current_class: String,
    pub current_section: String,
    pub overall_grade: Option<String>,
    pub overall_percentage: Option<f64>,
    pub attendance_percentage: Option<f64>,
    pub recent_exam_results: Vec<ExamResultSummary>,
}

/// Exam result summary for parent portal
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ExamResultSummary {
    pub exam_id: Uuid,
    pub exam_name: String,
    pub exam_date: NaiveDate,
    pub total_marks: f64,
    pub obtained_marks: f64,
    pub percentage: f64,
    pub grade: String,
    pub rank: Option<i32>,
}

/// Fee details for a child
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ChildFeeDetailsResponse {
    pub student_id: Uuid,
    pub student_name: String,
    pub total_due: f64,
    pub total_paid: f64,
    pub total_balance: f64,
    pub due_fees: Vec<FeeInvoiceItem>,
    pub paid_fees: Vec<FeePaymentItem>,
    pub upcoming_payments: Vec<UpcomingPayment>,
}

/// Individual fee invoice item
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct FeeInvoiceItem {
    pub invoice_id: Uuid,
    pub fee_type: String,
    pub amount: f64,
    pub due_date: NaiveDate,
    pub status: String,
    pub late_fee: f64,
}

/// Individual fee payment record
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct FeePaymentItem {
    pub payment_id: Uuid,
    pub amount: f64,
    pub payment_date: NaiveDate,
    pub payment_method: String,
    pub transaction_id: Option<String>,
    pub receipt_number: Option<String>,
}

/// Upcoming payment schedule
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct UpcomingPayment {
    pub installment_id: Option<Uuid>,
    pub fee_type: String,
    pub amount: f64,
    pub due_date: NaiveDate,
}

/// Payment history for parent
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PaymentHistoryResponse {
    pub payments: Vec<ParentPaymentRecord>,
    pub total_paid: f64,
}

/// Individual payment record in history
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ParentPaymentRecord {
    pub payment_id: Uuid,
    pub student_id: Uuid,
    pub student_name: String,
    pub amount: f64,
    pub payment_date: NaiveDate,
    pub payment_method: String,
    pub transaction_id: Option<String>,
    pub status: String,
    pub receipt_url: Option<String>,
}

/// Fee payment request
#[derive(Debug, Clone, Deserialize)]
pub struct PayFeesRequest {
    pub invoice_ids: Vec<Uuid>,
    pub payment_method: String,
    pub amount: f64,
}

/// Attendance calendar entry
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AttendanceCalendarEntry {
    pub date: NaiveDate,
    pub status: String, // present, absent, late, half_day, on_leave, holiday
    pub note: Option<String>,
}

/// Attendance summary for a child
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ChildAttendanceSummary {
    pub student_id: Uuid,
    pub month: i32,
    pub year: i32,
    pub total_days: i32,
    pub present_days: i32,
    pub absent_days: i32,
    pub late_days: i32,
    pub leave_days: i32,
    pub attendance_percentage: f64,
    pub calendar: Vec<AttendanceCalendarEntry>,
}

/// Exam schedule entry for parent portal
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ParentExamSchedule {
    pub schedule_id: Uuid,
    pub exam_id: Uuid,
    pub exam_name: String,
    pub subject_id: Uuid,
    pub subject_name: String,
    pub exam_date: NaiveDate,
    pub start_time: String,
    pub end_time: String,
    pub room_number: Option<String>,
    pub total_marks: f64,
    pub passing_marks: f64,
}

/// Detailed exam result with subject marks
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ParentExamResult {
    pub exam_id: Uuid,
    pub exam_name: String,
    pub student_id: Uuid,
    pub student_name: String,
    pub total_obtained: f64,
    pub total_maximum: f64,
    pub overall_percentage: f64,
    pub overall_grade: String,
    pub class_rank: Option<i32>,
    pub section_rank: Option<i32>,
    pub subject_results: Vec<SubjectResult>,
}

/// Individual subject result
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SubjectResult {
    pub subject_id: Uuid,
    pub subject_name: String,
    pub theory_marks: Option<f64>,
    pub practical_marks: Option<f64>,
    pub total_marks: f64,
    pub max_marks: f64,
    pub percentage: f64,
    pub grade: String,
    pub is_passed: bool,
}

/// Homework item for parent portal
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ParentHomeworkItem {
    pub homework_id: Uuid,
    pub title: String,
    pub description: Option<String>,
    pub subject_name: String,
    pub teacher_name: String,
    pub assigned_date: NaiveDate,
    pub due_date: NaiveDate,
    pub total_marks: f64,
    pub submission_status: String, // pending, submitted, graded
    pub marks_obtained: Option<f64>,
    pub attachments: Vec<HomeworkAttachment>,
}

/// Homework attachment
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct HomeworkAttachment {
    pub url: String,
    pub name: String,
    pub file_type: String,
}

/// Class routine/timetable entry
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ClassRoutineItem {
    pub routine_id: Uuid,
    pub day_of_week: i32,
    pub day_name: String,
    pub period_id: Uuid,
    pub period_name: String,
    pub start_time: String,
    pub end_time: String,
    pub subject_name: String,
    pub teacher_name: Option<String>,
    pub room_number: Option<String>,
}

/// Notice item for parent portal
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ParentNotice {
    pub notice_id: Uuid,
    pub title: String,
    pub content: String,
    pub category: String,
    pub notice_type: String,
    pub is_pinned: bool,
    pub publish_date: NaiveDate,
    pub expiry_date: Option<NaiveDate>,
    pub attachment_url: Option<String>,
    pub is_read: bool,
}

/// Event item for parent portal
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ParentPortalEvent {
    pub event_id: Uuid,
    pub title: String,
    pub description: Option<String>,
    pub event_type: String,
    pub event_date: NaiveDate,
    pub start_time: Option<String>,
    pub end_time: Option<String>,
    pub location: Option<String>,
    pub banner_image_url: Option<String>,
}

/// Library book issuance for parent portal
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ChildLibraryBook {
    pub issuance_id: Uuid,
    pub book_id: Uuid,
    pub book_title: String,
    pub book_author: String,
    pub isbn: Option<String>,
    pub issued_date: NaiveDate,
    pub due_date: NaiveDate,
    pub return_date: Option<NaiveDate>,
    pub status: String,
    pub fine_amount: f64,
    pub days_overdue: i32,
}

/// Transport details for a child
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ChildTransportDetails {
    pub assignment_id: Uuid,
    pub route_id: Uuid,
    pub route_name: String,
    pub route_code: String,
    pub stop_name: Option<String>,
    pub pickup_time: Option<String>,
    pub drop_time: Option<String>,
    pub vehicle_number: Option<String>,
    pub vehicle_type: Option<String>,
    pub driver_name: Option<String>,
    pub driver_phone: Option<String>,
    pub fare_amount: f64,
    pub status: String,
}

/// Dormitory/Hostel details for a child
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ChildDormitoryDetails {
    pub allocation_id: Uuid,
    pub building_id: Uuid,
    pub building_name: String,
    pub building_code: String,
    pub building_type: String,
    pub room_id: Uuid,
    pub room_number: String,
    pub room_type: String,
    pub floor_number: i32,
    pub bed_number: i32,
    pub warden_name: Option<String>,
    pub warden_phone: Option<String>,
    pub rent_amount: f64,
    pub allocation_date: NaiveDate,
    pub expected_departure: Option<NaiveDate>,
}

/// Leave application request
#[derive(Debug, Clone, Deserialize)]
pub struct ApplyLeaveRequest {
    pub leave_type_id: Uuid,
    pub start_date: NaiveDate,
    pub end_date: NaiveDate,
    pub reason: String,
    pub document_url: Option<String>,
}

/// Leave application for parent portal
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ChildLeaveApplication {
    pub leave_id: Uuid,
    pub leave_type: String,
    pub start_date: NaiveDate,
    pub end_date: NaiveDate,
    pub reason: String,
    pub status: String,
    pub applied_at: DateTime<Utc>,
    pub approved_by: Option<String>,
    pub approved_at: Option<DateTime<Utc>>,
    pub document_url: Option<String>,
}

/// Teacher evaluation request
#[derive(Debug, Clone, Deserialize)]
pub struct TeacherEvaluationRequest {
    pub evaluations: Vec<SingleTeacherEvaluation>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct SingleTeacherEvaluation {
    pub teacher_id: Uuid,
    pub rating: i32,
    pub comments: Option<String>,
}

/// Month query parameter for attendance
#[derive(Debug, Clone, Deserialize)]
pub struct MonthQuery {
    pub month: Option<i32>,
    pub year: Option<i32>,
}

/// Pagination query parameters
#[derive(Debug, Clone, Deserialize)]
pub struct PaginationQuery {
    pub page: Option<i32>,
    pub limit: Option<i32>,
}
