//! Phase 6 Complete Module Models
//! Advanced Scheduling, Import/Export, System Administration, Portals

use chrono::{DateTime, Utc, NaiveDate, NaiveTime};
use serde::{Deserialize, Serialize};
use sqlx::FromRow;
use uuid::Uuid;

use crate::models::Decimal;

// ==================== ADVANCED SCHEDULING ====================

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct TimetableGenerationConfig {
    pub id: Uuid,
    pub school_id: Uuid,
    pub academic_year_id: Uuid,
    pub config_name: String,
    pub working_days: Vec<String>,
    pub periods_per_day: i32,
    pub start_time: NaiveTime,
    pub period_duration_minutes: i32,
    pub break_duration_minutes: i32,
    pub lunch_break_after_period: i32,
    pub lunch_duration_minutes: i32,
    pub optimization_priority: String,
    pub constraints: serde_json::Value,
    pub is_active: bool,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct TimetableSlot {
    pub id: Uuid,
    pub school_id: Uuid,
    pub config_id: Uuid,
    pub day_of_week: i32,
    pub period_number: i32,
    pub start_time: NaiveTime,
    pub end_time: NaiveTime,
    pub is_break: bool,
    pub break_type: Option<String>,
    pub is_active: bool,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct ClassTimetable {
    pub id: Uuid,
    pub school_id: Uuid,
    pub class_id: Uuid,
    pub section_id: Option<Uuid>,
    pub academic_year_id: Uuid,
    pub slot_id: Uuid,
    pub subject_id: Uuid,
    pub teacher_id: Uuid,
    pub room_id: Option<Uuid>,
    pub is_substituted: Option<bool>,
    pub original_teacher_id: Option<Uuid>,
    pub effective_from: NaiveDate,
    pub effective_until: Option<NaiveDate>,
    pub is_active: bool,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct TeacherAvailability {
    pub id: Uuid,
    pub school_id: Uuid,
    pub teacher_id: Uuid,
    pub day_of_week: i32,
    pub start_time: NaiveTime,
    pub end_time: NaiveTime,
    pub is_available: bool,
    pub unavailable_reason: Option<String>,
    pub effective_from: NaiveDate,
    pub effective_until: Option<NaiveDate>,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct RoomBooking {
    pub id: Uuid,
    pub school_id: Uuid,
    pub room_id: Uuid,
    pub booking_date: NaiveDate,
    pub start_time: NaiveTime,
    pub end_time: NaiveTime,
    pub booked_by: Uuid,
    pub purpose: String,
    pub booking_type: String,
    pub related_entity_type: Option<String>,
    pub related_entity_id: Option<Uuid>,
    pub status: String,
    pub approved_by: Option<Uuid>,
    pub notes: Option<String>,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct SubstitutionRequest {
    pub id: Uuid,
    pub school_id: Uuid,
    pub original_teacher_id: Uuid,
    pub substitute_teacher_id: Option<Uuid>,
    pub timetable_entry_id: Uuid,
    pub substitution_date: NaiveDate,
    pub reason: String,
    pub request_status: String,
    pub requested_by: Uuid,
    pub approved_by: Option<Uuid>,
    pub approved_at: Option<DateTime<Utc>>,
    pub notes: Option<String>,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct SchedulingConflict {
    pub id: Uuid,
    pub school_id: Uuid,
    pub conflict_type: String,
    pub conflict_description: String,
    pub entity_type_1: String,
    pub entity_id_1: Uuid,
    pub entity_type_2: String,
    pub entity_id_2: Uuid,
    pub conflict_date: NaiveDate,
    pub start_time: Option<NaiveTime>,
    pub end_time: Option<NaiveTime>,
    pub severity: String,
    pub resolution_status: String,
    pub resolved_by: Option<Uuid>,
    pub resolved_at: Option<DateTime<Utc>>,
    pub resolution_notes: Option<String>,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct ExamTimetable {
    pub id: Uuid,
    pub school_id: Uuid,
    pub exam_schedule_id: Uuid,
    pub subject_id: Uuid,
    pub exam_date: NaiveDate,
    pub start_time: NaiveTime,
    pub end_time: NaiveTime,
    pub duration_minutes: i32,
    pub room_id: Option<Uuid>,
    pub max_students: Option<i32>,
    pub invigilator_id: Option<Uuid>,
    pub instructions: Option<String>,
    pub materials_required: Option<String>,
    pub status: String,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct AcademicCalendarEvent {
    pub id: Uuid,
    pub school_id: Uuid,
    pub academic_year_id: Uuid,
    pub event_name: String,
    pub event_type: String,
    pub event_category: Option<String>,
    pub description: Option<String>,
    pub start_date: NaiveDate,
    pub end_date: Option<NaiveDate>,
    pub is_recurring: bool,
    pub recurrence_pattern: Option<String>,
    pub applicable_to: Vec<String>,
    pub color_code: Option<String>,
    pub is_holiday: bool,
    pub is_instructional_day: bool,
    pub created_by: Uuid,
    pub is_active: bool,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

// ==================== IMPORT/EXPORT ====================

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct ImportJob {
    pub id: Uuid,
    pub school_id: Uuid,
    pub job_name: String,
    pub entity_type: String,
    pub file_path: String,
    pub file_format: String,
    pub total_records: Option<i32>,
    pub processed_records: Option<i32>,
    pub success_records: Option<i32>,
    pub failed_records: Option<i32>,
    pub status: String,
    pub mapping_config: serde_json::Value,
    pub validation_rules: serde_json::Value,
    pub started_at: Option<DateTime<Utc>>,
    pub completed_at: Option<DateTime<Utc>>,
    pub initiated_by: Uuid,
    pub error_log_path: Option<String>,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct ImportErrorLog {
    pub id: Uuid,
    pub import_job_id: Uuid,
    pub row_number: i32,
    pub error_type: String,
    pub error_message: String,
    pub raw_data: serde_json::Value,
    pub is_resolved: bool,
    pub resolved_by: Option<Uuid>,
    pub resolved_at: Option<DateTime<Utc>>,
    pub resolution_notes: Option<String>,
    pub created_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct ExportJob {
    pub id: Uuid,
    pub school_id: Uuid,
    pub job_name: String,
    pub entity_type: String,
    pub file_format: String,
    pub filters: serde_json::Value,
    pub selected_fields: Vec<String>,
    pub total_records: Option<i32>,
    pub file_path: Option<String>,
    pub file_size_bytes: Option<i64>,
    pub status: String,
    pub started_at: Option<DateTime<Utc>>,
    pub completed_at: Option<DateTime<Utc>>,
    pub initiated_by: Uuid,
    pub download_url: Option<String>,
    pub expires_at: Option<DateTime<Utc>>,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct DataTemplate {
    pub id: Uuid,
    pub school_id: Uuid,
    pub template_name: String,
    pub entity_type: String,
    pub description: Option<String>,
    pub column_definitions: serde_json::Value,
    pub sample_data: serde_json::Value,
    pub validation_rules: serde_json::Value,
    pub file_format: String,
    pub is_system_template: bool,
    pub is_active: bool,
    pub created_by: Uuid,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct BulkOperation {
    pub id: Uuid,
    pub school_id: Uuid,
    pub operation_name: String,
    pub operation_type: String,
    pub entity_type: String,
    pub operation_details: serde_json::Value,
    pub affected_records: Option<i32>,
    pub status: String,
    pub started_at: Option<DateTime<Utc>>,
    pub completed_at: Option<DateTime<Utc>>,
    pub initiated_by: Uuid,
    pub rollback_available: bool,
    pub rollback_completed: bool,
    pub rollback_at: Option<DateTime<Utc>>,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct DataValidationRule {
    pub id: Uuid,
    pub school_id: Uuid,
    pub rule_name: String,
    pub entity_type: String,
    pub field_name: String,
    pub rule_type: String,
    pub rule_config: serde_json::Value,
    pub error_message: String,
    pub is_required: bool,
    pub priority: i32,
    pub is_active: bool,
    pub created_by: Uuid,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct ApiIntegration {
    pub id: Uuid,
    pub school_id: Uuid,
    pub integration_name: String,
    pub provider: String,
    pub integration_type: String,
    pub base_url: String,
    pub auth_type: String,
    pub auth_credentials: serde_json::Value,
    pub headers: serde_json::Value,
    pub endpoints: serde_json::Value,
    pub mapping_config: serde_json::Value,
    pub sync_frequency: Option<String>,
    pub last_sync_at: Option<DateTime<Utc>>,
    pub last_sync_status: Option<String>,
    pub is_active: bool,
    pub created_by: Uuid,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct SyncLog {
    pub id: Uuid,
    pub integration_id: Uuid,
    pub sync_type: String,
    pub direction: String,
    pub entity_type: String,
    pub records_processed: Option<i32>,
    pub records_created: Option<i32>,
    pub records_updated: Option<i32>,
    pub records_failed: Option<i32>,
    pub status: String,
    pub error_details: Option<String>,
    pub started_at: DateTime<Utc>,
    pub completed_at: Option<DateTime<Utc>>,
    pub created_at: DateTime<Utc>,
}

// ==================== SYSTEM ADMINISTRATION ====================

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct SystemSetting {
    pub id: Uuid,
    pub setting_key: String,
    pub setting_value: String,
    pub setting_type: String,
    pub description: Option<String>,
    pub category: String,
    pub is_editable: bool,
    pub is_encrypted: bool,
    pub allowed_values: Option<String>,
    pub default_value: Option<String>,
    pub school_id: Option<Uuid>,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
    pub updated_by: Option<Uuid>,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct BackupConfig {
    pub id: Uuid,
    pub school_id: Option<Uuid>,
    pub config_name: String,
    pub backup_type: String,
    pub storage_type: String,
    pub storage_config: serde_json::Value,
    pub schedule_expression: String,
    pub retention_days: i32,
    pub include_attachments: bool,
    include_entities: Vec<String>,
    pub exclude_entities: Vec<String>,
    pub compression_enabled: bool,
    pub encryption_enabled: bool,
    pub is_active: bool,
    pub created_by: Uuid,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct BackupLog {
    pub id: Uuid,
    pub config_id: Uuid,
    pub backup_name: String,
    pub backup_type: String,
    pub status: String,
    pub file_path: Option<String>,
    pub file_size_bytes: Option<i64>,
    pub checksum: Option<String>,
    pub started_at: DateTime<Utc>,
    pub completed_at: Option<DateTime<Utc>>,
    pub records_backed_up: Option<i64>,
    pub error_message: Option<String>,
    pub initiated_by: Option<Uuid>,
    pub created_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct MaintenanceWindow {
    pub id: Uuid,
    pub window_name: String,
    pub description: Option<String>,
    pub start_time: DateTime<Utc>,
    pub end_time: DateTime<Utc>,
    pub affected_services: Vec<String>,
    pub maintenance_type: String,
    pub status: String,
    pub notification_sent: bool,
    pub notification_sent_at: Option<DateTime<Utc>>,
    pub performed_by: Option<Uuid>,
    pub completion_notes: Option<String>,
    pub created_by: Uuid,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct SystemLog {
    pub id: Uuid,
    pub log_level: String,
    pub log_category: String,
    pub message: String,
    pub source: String,
    pub user_id: Option<Uuid>,
    pub school_id: Option<Uuid>,
    pub ip_address: Option<String>,
    pub user_agent: Option<String>,
    pub request_id: Option<String>,
    pub context_data: serde_json::Value,
    pub stack_trace: Option<String>,
    pub created_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct AuditTrail {
    pub id: Uuid,
    pub school_id: Option<Uuid>,
    pub user_id: Option<Uuid>,
    pub action: String,
    pub entity_type: String,
    pub entity_id: Option<String>,
    pub old_values: serde_json::Value,
    pub new_values: serde_json::Value,
    pub changed_fields: Vec<String>,
    pub ip_address: Option<String>,
    pub user_agent: Option<String>,
    pub request_path: Option<String>,
    pub request_method: Option<String>,
    pub performed_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct SecurityIncident {
    pub id: Uuid,
    pub incident_type: String,
    pub severity: String,
    pub title: String,
    pub description: String,
    pub affected_user_id: Option<Uuid>,
    pub affected_school_id: Option<Uuid>,
    pub ip_address: Option<String>,
    pub user_agent: Option<String>,
    pub detection_source: String,
    pub status: String,
    pub investigation_notes: Option<String>,
    pub resolution: Option<String>,
    pub detected_at: DateTime<Utc>,
    pub resolved_at: Option<DateTime<Utc>>,
    pub resolved_by: Option<Uuid>,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct PerformanceMetric {
    pub id: Uuid,
    pub metric_name: String,
    pub metric_category: String,
    pub metric_value: Decimal,
    pub metric_unit: Option<String>,
    pub school_id: Option<Uuid>,
    pub entity_type: Option<String>,
    pub entity_id: Option<Uuid>,
    pub sampled_at: DateTime<Utc>,
    pub additional_data: serde_json::Value,
    pub created_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct FeatureFlag {
    pub id: Uuid,
    pub flag_key: String,
    pub flag_name: String,
    pub description: Option<String>,
    pub flag_type: String,
    pub default_value: String,
    pub allowed_values: Option<String>,
    pub school_overrides: serde_json::Value,
    pub rollout_percentage: i32,
    pub requires_permission: bool,
    pub is_active: bool,
    pub created_by: Uuid,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

// ==================== PORTALS ====================

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct PortalSession {
    pub id: Uuid,
    pub user_id: Uuid,
    pub portal_type: String,
    pub session_token: String,
    pub ip_address: Option<String>,
    pub user_agent: Option<String>,
    pub device_info: Option<String>,
    pub login_at: DateTime<Utc>,
    pub last_activity_at: DateTime<Utc>,
    pub expires_at: DateTime<Utc>,
    pub logout_at: Option<DateTime<Utc>>,
    pub logout_reason: Option<String>,
    pub is_active: bool,
    pub created_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct ParentStudentLink {
    pub id: Uuid,
    pub school_id: Uuid,
    pub parent_user_id: Uuid,
    pub student_id: Uuid,
    pub relationship: String,
    pub is_primary_contact: bool,
    pub can_view_academic: bool,
    pub can_view_attendance: bool,
    pub can_view_fees: bool,
    pub can_view_health: bool,
    pub can_view_discipline: bool,
    pub can_receive_notifications: bool,
    pub can_approve_leaves: bool,
    pub link_status: String,
    pub linked_at: DateTime<Utc>,
    pub linked_by: Uuid,
    pub expires_at: Option<DateTime<Utc>>,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct PortalAnnouncement {
    pub id: Uuid,
    pub school_id: Uuid,
    pub title: String,
    pub content: String,
    pub announcement_type: String,
    pub priority: String,
    pub target_audience: Vec<String>,
    pub target_class_ids: Option<Vec<Uuid>>,
    pub target_sections: Option<Vec<String>>,
    pub attachment_urls: Vec<String>,
    pub publish_at: DateTime<Utc>,
    pub expire_at: Option<DateTime<Utc>>,
    pub is_pinned: bool,
    pub created_by: Uuid,
    pub is_active: bool,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct PortalAnnouncementView {
    pub id: Uuid,
    pub announcement_id: Uuid,
    pub user_id: Uuid,
    pub viewed_at: DateTime<Utc>,
    pub ip_address: Option<String>,
    pub created_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct HomeworkSubmissionPortal {
    pub id: Uuid,
    pub school_id: Uuid,
    pub homework_id: Uuid,
    pub student_id: Uuid,
    pub submission_content: Option<String>,
    pub attachment_urls: Vec<String>,
    pub submitted_at: DateTime<Utc>,
    pub is_late: bool,
    pub teacher_feedback: Option<String>,
    pub feedback_attachments: Vec<String>,
    pub marks_obtained: Option<Decimal>,
    pub graded_at: Option<DateTime<Utc>>,
    pub graded_by: Option<Uuid>,
    pub status: String,
    pub resubmission_requested: bool,
    pub resubmission_deadline: Option<DateTime<Utc>>,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct StudentPortalPreference {
    pub id: Uuid,
    pub student_id: Uuid,
    pub theme: String,
    pub language: String,
    pub notification_preferences: serde_json::Value,
    pub privacy_settings: serde_json::Value,
    pub dashboard_layout: serde_json::Value,
    pub quick_links: Vec<String>,
    pub show_profile_photo: bool,
    pub show_academic_info: bool,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct ParentMeetingRequest {
    pub id: Uuid,
    pub school_id: Uuid,
    pub parent_user_id: Uuid,
    pub student_id: Uuid,
    pub teacher_id: Uuid,
    pub subject: String,
    pub description: Option<String>,
    pub preferred_dates: Vec<NaiveDate>,
    pub preferred_time_slots: Vec<String>,
    pub urgency: String,
    pub request_status: String,
    pub scheduled_date: Option<NaiveDate>,
    pub scheduled_time: Option<NaiveTime>,
    pub scheduled_duration_minutes: Option<i32>,
    pub meeting_mode: Option<String>,
    pub meeting_link: Option<String>,
    pub meeting_location: Option<String>,
    pub response_notes: Option<String>,
    pub responded_by: Option<Uuid>,
    pub responded_at: Option<DateTime<Utc>>,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct TeacherPortalTool {
    pub id: Uuid,
    pub school_id: Uuid,
    pub teacher_id: Uuid,
    pub tool_name: String,
    pub tool_category: String,
    pub tool_config: serde_json::Value,
    pub display_order: i32,
    pub is_favorite: bool,
    pub usage_count: i32,
    pub last_used_at: Option<DateTime<Utc>>,
    pub is_active: bool,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct FeePaymentPortal {
    pub id: Uuid,
    pub school_id: Uuid,
    pub student_id: Uuid,
    pub parent_user_id: Option<Uuid>,
    pub fee_structure_id: Uuid,
    pub fee_installment_id: Option<Uuid>,
    pub amount: Decimal,
    pub convenience_fee: Option<Decimal>,
    pub total_amount: Decimal,
    pub currency: String,
    pub payment_method: String,
    pub payment_gateway: String,
    pub gateway_transaction_id: Option<String>,
    pub gateway_response: Option<serde_json::Value>,
    pub status: String,
    pub paid_at: Option<DateTime<Utc>>,
    pub receipt_number: Option<String>,
    pub receipt_url: Option<String>,
    pub ip_address: Option<String>,
    pub failure_reason: Option<String>,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct StudentAchievementPortal {
    pub id: Uuid,
    pub school_id: Uuid,
    pub student_id: Uuid,
    pub achievement_type: String,
    pub title: String,
    pub description: Option<String>,
    pub achievement_date: NaiveDate,
    pub category: String,
    pub subcategory: Option<String>,
    pub level: Option<String>,
    pub organizer: Option<String>,
    pub location: Option<String>,
    pub certificate_url: Option<String>,
    pub media_urls: Vec<String>,
    pub skills_gained: Vec<String>,
    pub recognition_type: Option<String>,
    pub points_earned: Option<i32>,
    pub badge_id: Option<Uuid>,
    pub is_featured: bool,
    pub visibility: String,
    pub approved_by: Option<Uuid>,
    pub approved_at: Option<DateTime<Utc>>,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}
