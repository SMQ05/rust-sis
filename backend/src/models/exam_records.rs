//! Exam Attendance, Transcripts, and Reports Models
use crate::models::Decimal;

use chrono::{DateTime, Utc, NaiveDate};
use serde::{Deserialize, Serialize};
use sqlx::FromRow;
use uuid::Uuid;


// ============================================================================
// Exam Attendance
// ============================================================================

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct ExamAttendance {
    pub id: Uuid,
    pub school_id: Uuid,
    pub exam_schedule_id: Uuid,
    pub student_id: Uuid,
    pub status: ExamAttendanceStatus,
    pub absent_reason: Option<String>,
    pub invigilator_id: Option<Uuid>,
    pub remarks: Option<String>,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize, Deserialize, sqlx::Type)]
#[sqlx(type_name = "VARCHAR", rename_all = "snake_case")]
#[serde(rename_all = "snake_case")]
pub enum ExamAttendanceStatus {
    Present,
    Absent,
    Medical,
    OnDuty,
    Expelled,
    Debarred,
}

// ============================================================================
// Student Transcripts
// ============================================================================

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct StudentTranscript {
    pub id: Uuid,
    pub school_id: Uuid,
    pub student_id: Uuid,
    pub transcript_no: String,
    pub from_academic_year_id: Option<Uuid>,
    pub to_academic_year_id: Option<Uuid>,
    pub issue_date: Option<NaiveDate>,
    pub purpose: Option<String>,
    pub file_url: Option<String>,
    pub file_name: Option<String>,
    pub status: TranscriptStatus,
    pub generated_by: Option<Uuid>,
    pub generated_at: Option<DateTime<Utc>>,
    pub approved_by: Option<Uuid>,
    pub approved_at: Option<DateTime<Utc>>,
    pub issued_by: Option<Uuid>,
    pub issued_at: Option<DateTime<Utc>>,
    pub remarks: Option<String>,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize, Deserialize, sqlx::Type)]
#[sqlx(type_name = "VARCHAR", rename_all = "snake_case")]
#[serde(rename_all = "snake_case")]
pub enum TranscriptStatus {
    Draft,
    Generated,
    Approved,
    Issued,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct TranscriptAcademicRecord {
    pub id: Uuid,
    pub transcript_id: Uuid,
    pub academic_year_id: Option<Uuid>,
    pub class_id: Option<Uuid>,
    pub total_marks: Option<Decimal>,
    pub obtained_marks: Option<Decimal>,
    pub percentage: Option<Decimal>,
    pub grade: Option<String>,
    pub working_days: Option<i32>,
    pub days_present: Option<i32>,
    pub class_rank: Option<i32>,
    pub section_rank: Option<i32>,
    pub created_at: DateTime<Utc>,
}

// ============================================================================
// Tabulation Sheets
// ============================================================================

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct TabulationSheet {
    pub id: Uuid,
    pub school_id: Uuid,
    pub exam_id: Uuid,
    pub class_id: Uuid,
    pub section_id: Option<Uuid>,
    pub sheet_no: String,
    pub generated_by: Option<Uuid>,
    pub generated_at: Option<DateTime<Utc>>,
    pub file_url: Option<String>,
    pub file_name: Option<String>,
    pub total_students: i32,
    pub passed_students: i32,
    pub failed_students: i32,
    pub highest_marks: Option<Decimal>,
    pub lowest_marks: Option<Decimal>,
    pub average_marks: Option<Decimal>,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct TabulationSheetEntry {
    pub id: Uuid,
    pub tabulation_sheet_id: Uuid,
    pub student_id: Uuid,
    pub roll_number: Option<i32>,
    pub subject_marks: serde_json::Value,
    pub total_max_marks: Option<Decimal>,
    pub total_obtained_marks: Option<Decimal>,
    pub percentage: Option<Decimal>,
    pub grade: Option<String>,
    pub is_passed: bool,
    pub division: Option<String>,
    pub class_rank: Option<i32>,
    pub section_rank: Option<i32>,
    pub remarks: Option<String>,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

// ============================================================================
// Merit Lists
// ============================================================================

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct MeritList {
    pub id: Uuid,
    pub school_id: Uuid,
    pub exam_id: Uuid,
    pub list_type: String,
    pub class_id: Option<Uuid>,
    pub section_id: Option<Uuid>,
    pub criteria: String,
    pub subject_id: Option<Uuid>,
    pub generated_by: Option<Uuid>,
    pub generated_at: Option<DateTime<Utc>>,
    pub file_url: Option<String>,
    pub file_name: Option<String>,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct MeritListEntry {
    pub id: Uuid,
    pub merit_list_id: Uuid,
    pub student_id: Uuid,
    pub rank: i32,
    pub total_marks: Option<Decimal>,
    pub obtained_marks: Option<Decimal>,
    pub percentage: Option<Decimal>,
    pub grade: Option<String>,
    pub created_at: DateTime<Utc>,
}

// ============================================================================
// Failed Students
// ============================================================================

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct FailedStudent {
    pub id: Uuid,
    pub school_id: Uuid,
    pub exam_id: Uuid,
    pub student_id: Uuid,
    pub failed_subjects: serde_json::Value,
    pub total_marks: Option<Decimal>,
    pub obtained_marks: Option<Decimal>,
    pub percentage: Option<Decimal>,
    pub grace_marks: Option<Decimal>,
    pub is_eligible_for_compartment: bool,
    pub compartment_exam_date: Option<NaiveDate>,
    pub compartment_result: Option<String>,
    pub action_taken: Option<String>,
    pub parent_notified_at: Option<DateTime<Utc>>,
    pub parent_acknowledgment: Option<String>,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}
