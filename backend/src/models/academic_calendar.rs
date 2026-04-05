//! Academic Calendar, Syllabus, and Lesson Planning Models

use chrono::{DateTime, Utc, NaiveDate, NaiveTime};
use serde::{Deserialize, Serialize};
use sqlx::FromRow;
use uuid::Uuid;

// ============================================================================
// Academic Calendar Events
// ============================================================================

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct AcademicCalendarEvent {
    pub id: Uuid,
    pub school_id: Uuid,
    pub title: String,
    pub description: Option<String>,
    pub event_type: EventType,
    pub holiday_type: Option<String>,
    pub start_date: NaiveDate,
    pub end_date: Option<NaiveDate>,
    pub start_time: Option<NaiveTime>,
    pub end_time: Option<NaiveTime>,
    pub is_all_day: bool,
    pub is_recurring: bool,
    pub recurrence_pattern: Option<String>,
    pub recurrence_end_date: Option<NaiveDate>,
    pub location: Option<String>,
    pub exam_id: Option<Uuid>,
    pub applicable_to: Option<String>,
    pub target_classes: serde_json::Value,
    pub send_notification: bool,
    pub notification_days_before: i32,
    pub is_active: bool,
    pub created_by: Option<Uuid>,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize, Deserialize, sqlx::Type)]
#[sqlx(type_name = "VARCHAR", rename_all = "snake_case")]
#[serde(rename_all = "snake_case")]
pub enum EventType {
    Holiday,
    Exam,
    Admission,
    Event,
    Meeting,
    Deadline,
    Sports,
    Cultural,
    Other,
}

// ============================================================================
// Academic Terms
// ============================================================================

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct AcademicTerm {
    pub id: Uuid,
    pub school_id: Uuid,
    pub academic_year_id: Uuid,
    pub name: String,
    pub term_no: i32,
    pub start_date: NaiveDate,
    pub end_date: NaiveDate,
    pub exam_start_date: Option<NaiveDate>,
    pub exam_end_date: Option<NaiveDate>,
    pub result_publish_date: Option<NaiveDate>,
    pub is_active: bool,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

// ============================================================================
// Syllabus
// ============================================================================

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct Syllabus {
    pub id: Uuid,
    pub school_id: Uuid,
    pub subject_id: Uuid,
    pub class_id: Uuid,
    pub academic_year_id: Option<Uuid>,
    pub title: String,
    pub description: Option<String>,
    pub file_url: Option<String>,
    pub file_name: Option<String>,
    pub file_size: Option<i32>,
    pub file_type: Option<String>,
    pub status: SyllabusStatus,
    pub published_by: Option<Uuid>,
    pub published_at: Option<DateTime<Utc>>,
    pub created_by: Option<Uuid>,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize, Deserialize, sqlx::Type)]
#[sqlx(type_name = "VARCHAR", rename_all = "snake_case")]
#[serde(rename_all = "snake_case")]
pub enum SyllabusStatus {
    Draft,
    Published,
    Archived,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct SyllabusTopic {
    pub id: Uuid,
    pub syllabus_id: Uuid,
    pub title: String,
    pub description: Option<String>,
    pub display_order: i32,
    pub estimated_hours: Option<i32>,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

// ============================================================================
// Lesson Plans
// ============================================================================

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct LessonPlan {
    pub id: Uuid,
    pub school_id: Uuid,
    pub teacher_id: Uuid,
    pub subject_id: Uuid,
    pub class_id: Uuid,
    pub section_id: Option<Uuid>,
    pub academic_year_id: Option<Uuid>,
    pub title: String,
    pub description: Option<String>,
    pub objectives: Option<String>,
    pub materials_needed: Option<String>,
    pub teaching_methods: Option<String>,
    pub planned_date: Option<NaiveDate>,
    pub duration_minutes: i32,
    pub status: LessonPlanStatus,
    pub completed_at: Option<DateTime<Utc>>,
    pub completion_notes: Option<String>,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize, Deserialize, sqlx::Type)]
#[sqlx(type_name = "VARCHAR", rename_all = "snake_case")]
#[serde(rename_all = "snake_case")]
pub enum LessonPlanStatus {
    Planned,
    Completed,
    Cancelled,
    Postponed,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct LessonPlanTopic {
    pub id: Uuid,
    pub lesson_plan_id: Uuid,
    pub topic_name: String,
    pub description: Option<String>,
    pub display_order: i32,
    pub is_completed: bool,
    pub completed_at: Option<DateTime<Utc>>,
    pub created_at: DateTime<Utc>,
}

// ============================================================================
// Teacher Assignments
// ============================================================================

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct TeacherSubject {
    pub id: Uuid,
    pub school_id: Uuid,
    pub teacher_id: Uuid,
    pub subject_id: Uuid,
    pub class_id: Uuid,
    pub section_id: Option<Uuid>,
    pub academic_year_id: Option<Uuid>,
    pub is_primary: bool,
    pub effective_from: Option<NaiveDate>,
    pub effective_to: Option<NaiveDate>,
    pub is_active: bool,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct ClassTeacher {
    pub id: Uuid,
    pub school_id: Uuid,
    pub teacher_id: Uuid,
    pub class_id: Uuid,
    pub section_id: Uuid,
    pub academic_year_id: Option<Uuid>,
    pub effective_from: Option<NaiveDate>,
    pub effective_to: Option<NaiveDate>,
    pub is_active: bool,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}
