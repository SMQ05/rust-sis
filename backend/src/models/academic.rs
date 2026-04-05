//! Academic Management Models

use chrono::{DateTime, Utc, NaiveDate, NaiveTime};
use serde::{Deserialize, Serialize};
use sqlx::FromRow;
use uuid::Uuid;

// ============================================================================
// Academic Year
// ============================================================================

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct AcademicYear {
    pub id: Uuid,
    pub school_id: Uuid,
    pub campus_id: Option<Uuid>,
    pub title: String,
    pub start_date: NaiveDate,
    pub end_date: NaiveDate,
    pub is_current: bool,
    pub is_active: bool,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct CreateAcademicYearRequest {
    pub campus_id: Option<Uuid>,
    pub title: String,
    pub start_date: NaiveDate,
    pub end_date: NaiveDate,
    pub is_current: Option<bool>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct UpdateAcademicYearRequest {
    pub title: Option<String>,
    pub start_date: Option<NaiveDate>,
    pub end_date: Option<NaiveDate>,
    pub is_current: Option<bool>,
    pub is_active: Option<bool>,
}

// ============================================================================
// Class
// ============================================================================

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct Class {
    pub id: Uuid,
    pub school_id: Uuid,
    pub campus_id: Option<Uuid>,
    pub name: String,
    pub code: Option<String>,
    pub level: Option<i32>,
    pub is_active: Option<bool>,
    pub created_at: Option<DateTime<Utc>>,
    pub updated_at: Option<DateTime<Utc>>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct CreateClassRequest {
    pub campus_id: Option<Uuid>,
    pub name: String,
    pub code: Option<String>,
    pub level: Option<i32>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct UpdateClassRequest {
    pub name: Option<String>,
    pub code: Option<String>,
    pub level: Option<i32>,
    pub is_active: Option<bool>,
}

// ============================================================================
// Section
// ============================================================================

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct Section {
    pub id: Uuid,
    pub school_id: Uuid,
    pub class_id: Uuid,
    pub name: String,
    pub capacity: Option<i32>,
    pub is_active: Option<bool>,
    pub created_at: Option<DateTime<Utc>>,
    pub updated_at: Option<DateTime<Utc>>,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct SectionWithClass {
    pub id: Uuid,
    pub class_id: Uuid,
    pub class_name: String,
    pub name: String,
    pub capacity: i32,
    pub is_active: bool,
    pub student_count: Option<i64>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct CreateSectionRequest {
    pub class_id: Uuid,
    pub name: String,
    pub capacity: Option<i32>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct UpdateSectionRequest {
    pub name: Option<String>,
    pub capacity: Option<i32>,
    pub is_active: Option<bool>,
}

// ============================================================================
// Subject
// ============================================================================

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct Subject {
    pub id: Uuid,
    pub school_id: Uuid,
    pub name: String,
    pub code: Option<String>,
    #[serde(rename = "type")]
    #[sqlx(rename = "type")]
    pub subject_type: Option<SubjectType>,
    pub credit_hours: Option<crate::models::Decimal>,
    pub is_active: Option<bool>,
    pub created_at: Option<DateTime<Utc>>,
    pub updated_at: Option<DateTime<Utc>>,
}

#[derive(Debug, Clone, Serialize, Deserialize, sqlx::Type)]
#[sqlx(type_name = "VARCHAR", rename_all = "snake_case")]
#[serde(rename_all = "snake_case")]
pub enum SubjectType {
    Theory,
    Practical,
    Both,
}

impl SubjectType {
    pub fn from_str(s: &str) -> Option<Self> {
        match s {
            "theory" => Some(SubjectType::Theory),
            "practical" => Some(SubjectType::Practical),
            "both" => Some(SubjectType::Both),
            _ => None,
        }
    }
}

#[derive(Debug, Clone, Deserialize)]
pub struct CreateSubjectRequest {
    pub name: String,
    pub code: Option<String>,
    pub subject_type: SubjectType,
    pub credit_hours: Option<crate::models::Decimal>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct UpdateSubjectRequest {
    pub name: Option<String>,
    pub code: Option<String>,
    pub subject_type: Option<SubjectType>,
    pub credit_hours: Option<f64>,
    pub is_active: Option<bool>,
}

// ============================================================================
// Department
// ============================================================================

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct Department {
    pub id: Uuid,
    pub school_id: Uuid,
    pub name: String,
    pub code: Option<String>,
    pub description: Option<String>,
    pub head_staff_id: Option<Uuid>,
    pub is_active: Option<bool>,
    pub created_at: Option<DateTime<Utc>>,
    pub updated_at: Option<DateTime<Utc>>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct CreateDepartmentRequest {
    pub name: String,
    pub code: Option<String>,
    pub description: Option<String>,
    pub head_staff_id: Option<Uuid>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct UpdateDepartmentRequest {
    pub name: Option<String>,
    pub code: Option<String>,
    pub description: Option<String>,
    pub head_staff_id: Option<Uuid>,
    pub is_active: Option<bool>,
}

// ============================================================================
// Designation
// ============================================================================

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct Designation {
    pub id: Uuid,
    pub school_id: Uuid,
    pub name: String,
    pub code: Option<String>,
    pub description: Option<String>,
    pub is_active: Option<bool>,
    pub created_at: Option<DateTime<Utc>>,
    pub updated_at: Option<DateTime<Utc>>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct CreateDesignationRequest {
    pub name: String,
    pub code: Option<String>,
    pub description: Option<String>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct UpdateDesignationRequest {
    pub name: Option<String>,
    pub code: Option<String>,
    pub description: Option<String>,
    pub is_active: Option<bool>,
}

// ============================================================================
// Class Period (Timetable Time Slots)
// ============================================================================

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct ClassPeriod {
    pub id: Uuid,
    pub school_id: Uuid,
    pub name: String,
    pub start_time: NaiveTime,
    pub end_time: NaiveTime,
    pub is_break: Option<bool>,
    pub display_order: Option<i32>,
    pub is_active: Option<bool>,
    pub created_at: Option<DateTime<Utc>>,
    pub updated_at: Option<DateTime<Utc>>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct CreateClassPeriodRequest {
    pub name: String,
    pub start_time: String, // HH:MM format
    pub end_time: String,
    pub is_break: Option<bool>,
    pub display_order: Option<i32>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct UpdateClassPeriodRequest {
    pub name: Option<String>,
    pub start_time: Option<String>,
    pub end_time: Option<String>,
    pub is_break: Option<bool>,
    pub display_order: Option<i32>,
    pub is_active: Option<bool>,
}

// ============================================================================
// Class Routine (Timetable)
// ============================================================================

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct ClassRoutine {
    pub id: Uuid,
    pub school_id: Uuid,
    pub campus_id: Option<Uuid>,
    pub academic_year_id: Option<Uuid>,
    pub class_id: Uuid,
    pub section_id: Uuid,
    pub day_of_week: i32,
    pub period_id: Uuid,
    pub subject_id: Uuid,
    pub teacher_id: Option<Uuid>,
    pub room_number: Option<String>,
    pub is_active: Option<bool>,
    pub created_at: Option<DateTime<Utc>>,
    pub updated_at: Option<DateTime<Utc>>,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct ClassRoutineDetail {
    pub id: Uuid,
    pub class_id: Uuid,
    pub class_name: String,
    pub section_id: Uuid,
    pub section_name: String,
    pub day_of_week: i32,
    pub period_id: Uuid,
    pub period_name: String,
    pub start_time: NaiveTime,
    pub end_time: NaiveTime,
    pub subject_id: Uuid,
    pub subject_name: String,
    pub teacher_id: Option<Uuid>,
    pub teacher_name: Option<String>,
    pub room_number: Option<String>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct CreateClassRoutineRequest {
    pub campus_id: Option<Uuid>,
    pub academic_year_id: Option<Uuid>,
    pub class_id: Uuid,
    pub section_id: Uuid,
    pub day_of_week: i32,
    pub period_id: Uuid,
    pub subject_id: Uuid,
    pub teacher_id: Option<Uuid>,
    pub room_number: Option<String>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct UpdateClassRoutineRequest {
    pub subject_id: Option<Uuid>,
    pub teacher_id: Option<Uuid>,
    pub room_number: Option<String>,
    pub is_active: Option<bool>,
}
