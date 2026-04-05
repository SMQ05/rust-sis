//! Phase 4 Advanced Modules Models
//! Online Exams, Homework, Wallet, Behavior Records, Bulk Print, Download Center, Video, 2FA

use chrono::{DateTime, Utc, NaiveDate};
use serde::{Deserialize, Serialize};
use sqlx::FromRow;
use uuid::Uuid;

use crate::models::Decimal;

// ============================================================================
// ONLINE EXAM MODULE
// ============================================================================

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct QuestionCategory {
    pub id: Uuid,
    pub school_id: Uuid,
    pub subject_id: Option<Uuid>,
    pub class_id: Option<Uuid>,
    pub name: String,
    pub code: Option<String>,
    pub description: Option<String>,
    pub parent_category_id: Option<Uuid>,
    pub display_order: i32,
    pub is_active: bool,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct QuestionBank {
    pub id: Uuid,
    pub school_id: Uuid,
    pub question_text: String,
    pub question_html: Option<String>,
    pub question_type: QuestionType,
    pub subject_id: Option<Uuid>,
    pub class_id: Option<Uuid>,
    pub category_id: Option<Uuid>,
    pub difficulty: Option<String>,
    pub marks: Decimal,
    pub negative_marks: Decimal,
    pub options: serde_json::Value,
    pub correct_answer: Option<String>,
    pub acceptable_answers: serde_json::Value,
    pub answer_explanation: Option<String>,
    pub answer_explanation_html: Option<String>,
    pub hint: Option<String>,
    pub tags: Option<Vec<String>>,
    pub times_used: i32,
    pub times_correctly_answered: i32,
    pub question_image_url: Option<String>,
    pub explanation_image_url: Option<String>,
    pub status: String,
    pub created_by: Option<Uuid>,
    pub verified_by: Option<Uuid>,
    pub verified_at: Option<DateTime<Utc>>,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize, Deserialize, sqlx::Type)]
#[sqlx(type_name = "VARCHAR", rename_all = "snake_case")]
#[serde(rename_all = "snake_case")]
pub enum QuestionType {
    McqSingle,
    McqMultiple,
    TrueFalse,
    FillBlank,
    ShortAnswer,
    Essay,
    Matching,
    Ordering,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct OnlineExam {
    pub id: Uuid,
    pub school_id: Uuid,
    pub title: String,
    pub description: Option<String>,
    pub instructions: Option<String>,
    pub exam_id: Option<Uuid>,
    pub class_id: Option<Uuid>,
    pub section_id: Option<Uuid>,
    pub subject_id: Option<Uuid>,
    pub duration_minutes: i32,
    pub start_time: DateTime<Utc>,
    pub end_time: DateTime<Utc>,
    pub passing_percentage: Decimal,
    pub total_marks: Decimal,
    pub shuffle_questions: bool,
    pub shuffle_options: bool,
    pub questions_per_page: i32,
    pub max_attempts: i32,
    pub allow_multiple_attempts: bool,
    pub show_result_immediately: bool,
    pub show_correct_answers: bool,
    pub show_explanation: bool,
    pub release_result_after: Option<DateTime<Utc>>,
    pub enable_fullscreen_mode: bool,
    pub enable_tab_switch_detection: bool,
    pub enable_copy_paste_prevention: bool,
    pub enable_camera_proctoring: bool,
    pub max_tab_switches_allowed: i32,
    pub enable_negative_marking: bool,
    pub status: String,
    pub created_by: Option<Uuid>,
    pub published_by: Option<Uuid>,
    pub published_at: Option<DateTime<Utc>>,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct OnlineExamQuestion {
    pub id: Uuid,
    pub exam_id: Uuid,
    pub question_id: Uuid,
    pub display_order: i32,
    pub marks: Decimal,
    pub created_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct StudentExamAttempt {
    pub id: Uuid,
    pub school_id: Uuid,
    pub exam_id: Uuid,
    pub student_id: Uuid,
    pub attempt_number: i32,
    pub started_at: Option<DateTime<Utc>>,
    pub submitted_at: Option<DateTime<Utc>>,
    pub auto_submitted: bool,
    pub ip_address: Option<std::net::IpAddr>,
    pub user_agent: Option<String>,
    pub device_info: Option<serde_json::Value>,
    pub tab_switch_count: i32,
    pub fullscreen_exits: i32,
    pub violations: serde_json::Value,
    pub total_marks: Option<Decimal>,
    pub obtained_marks: Option<Decimal>,
    pub percentage: Option<Decimal>,
    pub grade: Option<String>,
    pub is_passed: Option<bool>,
    pub total_questions: Option<i32>,
    pub answered_count: i32,
    pub correct_count: i32,
    pub wrong_count: i32,
    pub skipped_count: i32,
    pub status: String,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct StudentExamAnswer {
    pub id: Uuid,
    pub attempt_id: Uuid,
    pub question_id: Uuid,
    pub answer_text: Option<String>,
    pub selected_options: serde_json::Value,
    pub uploaded_file_url: Option<String>,
    pub marks_obtained: Option<Decimal>,
    pub is_correct: Option<bool>,
    pub time_spent_seconds: Option<i32>,
    pub answered_at: Option<DateTime<Utc>>,
    pub graded_by: Option<Uuid>,
    pub graded_at: Option<DateTime<Utc>>,
    pub grading_remarks: Option<String>,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

// ============================================================================
// HOMEWORK MODULE
// ============================================================================

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct Homework {
    pub id: Uuid,
    pub school_id: Uuid,
    pub title: String,
    pub description: Option<String>,
    pub description_html: Option<String>,
    pub subject_id: Uuid,
    pub class_id: Uuid,
    pub section_id: Option<Uuid>,
    pub teacher_id: Uuid,
    pub due_date: NaiveDate,
    pub due_time: Option<chrono::NaiveTime>,
    pub attachments: serde_json::Value,
    pub homework_type: Option<String>,
    pub total_marks: Decimal,
    pub allow_late_submission: bool,
    pub late_submission_penalty: Decimal,
    pub submission_type: Option<String>,
    pub max_file_uploads: i32,
    pub max_file_size_mb: i32,
    pub allowed_file_types: Option<Vec<String>>,
    pub grading_criteria: Option<String>,
    pub status: String,
    pub published_at: Option<DateTime<Utc>>,
    pub total_students: i32,
    pub submitted_count: i32,
    pub graded_count: i32,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct HomeworkSubmission {
    pub id: Uuid,
    pub school_id: Uuid,
    pub homework_id: Uuid,
    pub student_id: Uuid,
    pub submission_text: Option<String>,
    pub submission_html: Option<String>,
    pub attachments: serde_json::Value,
    pub submitted_at: DateTime<Utc>,
    pub is_late: bool,
    pub days_late: i32,
    pub marks_obtained: Option<Decimal>,
    pub grade: Option<String>,
    pub percentage: Option<Decimal>,
    pub teacher_feedback: Option<String>,
    pub teacher_feedback_html: Option<String>,
    pub graded_by: Option<Uuid>,
    pub graded_at: Option<DateTime<Utc>>,
    pub status: String,
    pub acknowledged_by_parent: bool,
    pub acknowledged_at: Option<DateTime<Utc>>,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

// ============================================================================
// WALLET MODULE
// ============================================================================

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct WalletAccount {
    pub id: Uuid,
    pub school_id: Uuid,
    pub owner_type: String,
    pub student_id: Option<Uuid>,
    pub parent_id: Option<Uuid>,
    pub wallet_code: String,
    pub current_balance: Decimal,
    pub total_deposited: Decimal,
    pub total_spent: Decimal,
    pub total_refunded: Decimal,
    pub daily_transaction_limit: Decimal,
    pub monthly_transaction_limit: Decimal,
    pub max_balance_limit: Decimal,
    pub status: String,
    pub suspended_reason: Option<String>,
    pub suspended_at: Option<DateTime<Utc>>,
    pub suspended_by: Option<Uuid>,
    pub pin_hash: Option<String>,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct WalletTransaction {
    pub id: Uuid,
    pub school_id: Uuid,
    pub wallet_id: Uuid,
    pub transaction_type: String,
    pub transaction_code: String,
    pub amount: Decimal,
    pub balance_before: Decimal,
    pub balance_after: Decimal,
    pub related_id: Option<Uuid>,
    pub related_type: Option<String>,
    pub fee_collection_id: Option<Uuid>,
    pub source_wallet_id: Option<Uuid>,
    pub destination_wallet_id: Option<Uuid>,
    pub payment_method: Option<String>,
    pub payment_reference: Option<String>,
    pub bank_name: Option<String>,
    pub account_number: Option<String>,
    pub status: String,
    pub failure_reason: Option<String>,
    pub description: Option<String>,
    pub processed_by: Option<Uuid>,
    pub processed_at: DateTime<Utc>,
    pub ip_address: Option<std::net::IpAddr>,
    pub user_agent: Option<String>,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

// ============================================================================
// BEHAVIOR RECORDS MODULE
// ============================================================================

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct BehaviorCategory {
    pub id: Uuid,
    pub school_id: Uuid,
    pub name: String,
    pub code: String,
    pub description: Option<String>,
    pub category_type: Option<String>,
    pub points: i32,
    pub default_severity: Option<String>,
    pub requires_parent_notification: bool,
    pub requires_counselor_notification: bool,
    pub requires_principal_notification: bool,
    pub requires_follow_up: bool,
    pub default_follow_up_days: Option<i32>,
    pub display_order: i32,
    pub is_active: bool,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct BehaviorIncident {
    pub id: Uuid,
    pub school_id: Uuid,
    pub student_id: Uuid,
    pub category_id: Option<Uuid>,
    pub title: String,
    pub description: String,
    pub incident_date: NaiveDate,
    pub incident_time: Option<chrono::NaiveTime>,
    pub location: Option<String>,
    pub severity: String,
    pub reported_by: Uuid,
    pub reported_at: Option<DateTime<Utc>>,
    pub witnesses: serde_json::Value,
    pub other_students_involved: serde_json::Value,
    pub action_taken: Option<String>,
    pub disciplinary_action: Option<String>,
    pub suspension_start_date: Option<NaiveDate>,
    pub suspension_end_date: Option<NaiveDate>,
    pub suspension_days: Option<i32>,
    pub resolution_notes: Option<String>,
    pub resolved_by: Option<Uuid>,
    pub resolved_at: Option<DateTime<Utc>>,
    pub is_resolved: bool,
    pub parent_notified: bool,
    pub parent_notified_at: Option<DateTime<Utc>>,
    pub parent_notification_method: Option<String>,
    pub parent_acknowledgment: Option<String>,
    pub parent_acknowledged_at: Option<DateTime<Utc>>,
    pub requires_follow_up: bool,
    pub follow_up_date: Option<NaiveDate>,
    pub follow_up_notes: Option<String>,
    pub follow_up_completed: bool,
    pub follow_up_completed_at: Option<DateTime<Utc>>,
    pub attachments: serde_json::Value,
    pub is_confidential: bool,
    pub status: String,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct BehaviorReward {
    pub id: Uuid,
    pub school_id: Uuid,
    pub student_id: Uuid,
    pub category_id: Option<Uuid>,
    pub title: String,
    pub description: Option<String>,
    pub points: i32,
    pub awarded_by: Uuid,
    pub awarded_at: Option<DateTime<Utc>>,
    pub recognition_type: Option<String>,
    pub display_on_notice_board: bool,
    pub notify_parents: bool,
    pub certificate_url: Option<String>,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

// ============================================================================
// BULK PRINT MODULE
// ============================================================================

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct PrintTemplate {
    pub id: Uuid,
    pub school_id: Uuid,
    pub category_id: Option<Uuid>,
    pub name: String,
    pub code: String,
    pub description: Option<String>,
    pub template_type: String,
    pub template_html: Option<String>,
    pub template_css: Option<String>,
    pub page_size: String,
    pub page_orientation: String,
    pub page_width_mm: Option<Decimal>,
    pub page_height_mm: Option<Decimal>,
    pub margin_top_mm: Decimal,
    pub margin_bottom_mm: Decimal,
    pub margin_left_mm: Decimal,
    pub margin_right_mm: Decimal,
    pub background_image_url: Option<String>,
    pub background_color: String,
    pub header_html: Option<String>,
    pub footer_html: Option<String>,
    pub show_header_on_first_page: bool,
    pub show_footer: bool,
    pub available_variables: serde_json::Value,
    pub sample_data: serde_json::Value,
    pub is_system_template: bool,
    pub is_default: bool,
    pub status: String,
    pub created_by: Option<Uuid>,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct BulkPrintJob {
    pub id: Uuid,
    pub school_id: Uuid,
    pub job_name: String,
    pub job_code: String,
    pub template_id: Uuid,
    pub print_type: String,
    pub target_type: Option<String>,
    pub class_id: Option<Uuid>,
    pub section_id: Option<Uuid>,
    pub target_ids: serde_json::Value,
    pub data_source_type: Option<String>,
    pub uploaded_csv_url: Option<String>,
    pub filters: serde_json::Value,
    pub additional_data: serde_json::Value,
    pub generated_pdf_url: Option<String>,
    pub generated_pdf_count: i32,
    pub individual_files: serde_json::Value,
    pub print_quality: String,
    pub duplex_printing: bool,
    pub copies_per_record: i32,
    pub status: String,
    pub total_records: i32,
    pub processed_records: i32,
    pub failed_records: i32,
    pub error_message: Option<String>,
    pub created_by: Option<Uuid>,
    pub started_at: Option<DateTime<Utc>>,
    pub completed_at: Option<DateTime<Utc>>,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

// ============================================================================
// DOWNLOAD CENTER MODULE
// ============================================================================

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct DownloadItem {
    pub id: Uuid,
    pub school_id: Uuid,
    pub category_id: Option<Uuid>,
    pub title: String,
    pub description: Option<String>,
    pub file_url: String,
    pub file_name: Option<String>,
    pub file_size: Option<i64>,
    pub file_type: Option<String>,
    pub file_extension: Option<String>,
    pub thumbnail_url: Option<String>,
    pub target_audience: Option<String>,
    pub class_id: Option<Uuid>,
    pub section_id: Option<Uuid>,
    pub subject_id: Option<Uuid>,
    pub is_public: bool,
    pub allowed_roles: serde_json::Value,
    pub download_count: i32,
    pub last_downloaded_at: Option<DateTime<Utc>>,
    pub valid_from: Option<NaiveDate>,
    pub valid_until: Option<NaiveDate>,
    pub status: String,
    pub uploaded_by: Option<Uuid>,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

// ============================================================================
// VIDEO LESSONS MODULE
// ============================================================================

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct VideoLesson {
    pub id: Uuid,
    pub school_id: Uuid,
    pub category_id: Option<Uuid>,
    pub title: String,
    pub description: Option<String>,
    pub video_source: Option<String>,
    pub video_url: String,
    pub video_embed_code: Option<String>,
    pub video_file_url: Option<String>,
    pub video_file_name: Option<String>,
    pub video_duration_seconds: Option<i32>,
    pub video_size_mb: Option<Decimal>,
    pub thumbnail_url: Option<String>,
    pub subject_id: Option<Uuid>,
    pub class_id: Option<Uuid>,
    pub section_id: Option<Uuid>,
    pub teacher_id: Option<Uuid>,
    pub is_public: bool,
    pub allowed_student_ids: serde_json::Value,
    pub allow_download: bool,
    pub allow_speed_control: bool,
    pub require_completion: bool,
    pub view_count: i32,
    pub total_watch_time_seconds: i32,
    pub average_completion_percentage: Decimal,
    pub publish_date: Option<NaiveDate>,
    pub expiry_date: Option<NaiveDate>,
    pub status: String,
    pub published_by: Option<Uuid>,
    pub published_at: Option<DateTime<Utc>>,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct StudentVideoProgress {
    pub id: Uuid,
    pub video_id: Uuid,
    pub student_id: Uuid,
    pub watched_seconds: i32,
    pub total_duration_seconds: Option<i32>,
    pub completion_percentage: Decimal,
    pub watched_segments: serde_json::Value,
    pub is_completed: bool,
    pub completed_at: Option<DateTime<Utc>>,
    pub last_watched_at: Option<DateTime<Utc>>,
    pub last_position_seconds: i32,
    pub device_type: Option<String>,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

// ============================================================================
// TWO-FACTOR AUTHENTICATION MODULE
// ============================================================================

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct User2faSettings {
    pub id: Uuid,
    pub school_id: Option<Uuid>,
    pub user_type: String,
    pub student_id: Option<Uuid>,
    pub parent_id: Option<Uuid>,
    pub staff_id: Option<Uuid>,
    pub super_admin_id: Option<Uuid>,
    pub method: String,
    pub secret_key: Option<String>,
    pub qr_code_url: Option<String>,
    pub phone_number: Option<String>,
    pub email: Option<String>,
    pub backup_codes: serde_json::Value,
    pub backup_codes_used: serde_json::Value,
    pub is_enabled: bool,
    pub verified: bool,
    pub enabled_at: Option<DateTime<Utc>>,
    pub last_used_at: Option<DateTime<Utc>>,
    pub recovery_email: Option<String>,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct School2faSettings {
    pub id: Uuid,
    pub school_id: Uuid,
    pub require_2fa_for_staff: bool,
    pub require_2fa_for_teachers: bool,
    pub require_2fa_for_students: bool,
    pub require_2fa_for_parents: bool,
    pub allow_email_2fa: bool,
    pub allow_sms_2fa: bool,
    pub allow_authenticator_app: bool,
    pub code_validity_minutes: i32,
    pub max_failed_attempts: i32,
    pub lockout_duration_minutes: i32,
    pub allow_remember_device: bool,
    pub remember_device_days: i32,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}
