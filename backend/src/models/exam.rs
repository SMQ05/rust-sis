//! Examination Management Models

use crate::models::Decimal;
use chrono::{DateTime, NaiveDate, NaiveTime, Utc};
use serde::{Deserialize, Serialize};
use sqlx::FromRow;
use uuid::Uuid;


// ============================================================================
// Exam Type
// ============================================================================

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct ExamType {
    pub id: Uuid,
    pub school_id: Uuid,
    pub name: String,
    pub code: Option<String>,
    pub description: Option<String>,
    pub weightage: Option<Decimal>,
    pub is_active: Option<bool>,
    pub created_at: Option<DateTime<Utc>>,
    pub updated_at: Option<DateTime<Utc>>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct CreateExamTypeRequest {
    pub name: String,
    pub code: Option<String>,
    pub description: Option<String>,
    pub weightage: Option<Decimal>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct UpdateExamTypeRequest {
    pub name: Option<String>,
    pub code: Option<String>,
    pub description: Option<String>,
    pub weightage: Option<Decimal>,
    pub is_active: Option<bool>,
}

// ============================================================================
// Exam
// ============================================================================

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct Exam {
    pub id: Uuid,
    pub school_id: Uuid,
    pub campus_id: Option<Uuid>,
    pub academic_year_id: Option<Uuid>,
    pub exam_type_id: Uuid,
    pub name: String,
    pub code: Option<String>,
    pub description: Option<String>,
    pub start_date: NaiveDate,
    pub end_date: NaiveDate,
    pub status: ExamStatus,
    pub result_publish_date: Option<DateTime<Utc>>,
    pub result_published_by: Option<Uuid>,
    pub is_result_published: Option<bool>,
    pub pass_percentage: Option<Decimal>,
    pub created_by: Option<Uuid>,
    pub created_at: Option<DateTime<Utc>>,
    pub updated_at: Option<DateTime<Utc>>,
}

#[derive(Debug, Clone, Serialize, Deserialize, sqlx::Type)]
#[sqlx(type_name = "VARCHAR", rename_all = "snake_case")]
#[serde(rename_all = "snake_case")]
pub enum ExamStatus {
    Draft,
    Published,
    Ongoing,
    Completed,
    Cancelled,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct ExamDetail {
    pub id: Uuid,
    pub name: String,
    pub code: Option<String>,
    pub description: Option<String>,
    pub start_date: NaiveDate,
    pub end_date: NaiveDate,
    pub status: ExamStatus,
    pub is_result_published: Option<bool>,
    pub pass_percentage: Option<Decimal>,
    
    pub exam_type_id: Uuid,
    pub exam_type_name: String,
    
    pub academic_year_id: Option<Uuid>,
    pub academic_year_title: Option<String>,
    
    pub created_by: Option<Uuid>,
    pub created_by_name: Option<String>,
    
    pub created_at: Option<DateTime<Utc>>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct CreateExamRequest {
    pub campus_id: Option<Uuid>,
    pub academic_year_id: Option<Uuid>,
    pub exam_type_id: Uuid,
    pub name: String,
    pub code: Option<String>,
    pub description: Option<String>,
    pub start_date: NaiveDate,
    pub end_date: NaiveDate,
    pub pass_percentage: Option<Decimal>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct UpdateExamRequest {
    pub name: Option<String>,
    pub code: Option<String>,
    pub description: Option<String>,
    pub start_date: Option<NaiveDate>,
    pub end_date: Option<NaiveDate>,
    pub status: Option<ExamStatus>,
    pub pass_percentage: Option<Decimal>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct ExamFilter {
    pub academic_year_id: Option<Uuid>,
    pub exam_type_id: Option<Uuid>,
    pub status: Option<ExamStatus>,
    pub search: Option<String>,
    pub page: Option<i32>,
    pub limit: Option<i32>,
}

// ============================================================================
// Exam Schedule
// ============================================================================

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct ExamSchedule {
    pub id: Uuid,
    pub school_id: Uuid,
    pub exam_id: Uuid,
    pub class_id: Uuid,
    pub section_id: Option<Uuid>,
    pub subject_id: Uuid,
    pub exam_date: NaiveDate,
    pub start_time: NaiveTime,
    pub end_time: NaiveTime,
    pub room_number: Option<String>,
    pub invigilator_id: Option<Uuid>,
    pub total_marks: Option<Decimal>,
    pub passing_marks: Option<Decimal>,
    pub instructions: Option<String>,
    pub created_at: Option<DateTime<Utc>>,
    pub updated_at: Option<DateTime<Utc>>,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct ExamScheduleDetail {
    pub id: Uuid,
    pub exam_id: Uuid,
    pub exam_name: String,
    pub class_id: Uuid,
    pub class_name: String,
    pub section_id: Option<Uuid>,
    pub section_name: Option<String>,
    pub subject_id: Uuid,
    pub subject_name: String,
    pub subject_code: Option<String>,
    pub exam_date: NaiveDate,
    pub start_time: NaiveTime,
    pub end_time: NaiveTime,
    pub room_number: Option<String>,
    pub invigilator_id: Option<Uuid>,
    pub invigilator_name: Option<String>,
    pub total_marks: Option<Decimal>,
    pub passing_marks: Option<Decimal>,
    pub instructions: Option<String>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct CreateExamScheduleRequest {
    pub exam_id: Uuid,
    pub class_id: Uuid,
    pub section_id: Option<Uuid>,
    pub subject_id: Uuid,
    pub exam_date: NaiveDate,
    pub start_time: String, // HH:MM format
    pub end_time: String,
    pub room_number: Option<String>,
    pub invigilator_id: Option<Uuid>,
    pub total_marks: Option<Decimal>,
    pub passing_marks: Option<Decimal>,
    pub instructions: Option<String>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct UpdateExamScheduleRequest {
    pub exam_date: Option<NaiveDate>,
    pub start_time: Option<String>,
    pub end_time: Option<String>,
    pub room_number: Option<String>,
    pub invigilator_id: Option<Uuid>,
    pub total_marks: Option<Decimal>,
    pub passing_marks: Option<Decimal>,
    pub instructions: Option<String>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct ExamScheduleFilter {
    pub exam_id: Option<Uuid>,
    pub class_id: Option<Uuid>,
    pub section_id: Option<Uuid>,
    pub subject_id: Option<Uuid>,
    pub date_from: Option<NaiveDate>,
    pub date_to: Option<NaiveDate>,
}

// ============================================================================
// Grade Scale
// ============================================================================

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct GradeScale {
    pub id: Uuid,
    pub school_id: Uuid,
    pub name: String,
    pub grade_point: Decimal,
    pub min_percentage: Decimal,
    pub max_percentage: Decimal,
    pub description: Option<String>,
    pub is_passing_grade: Option<bool>,
    pub is_active: Option<bool>,
    pub display_order: Option<i32>,
    pub created_at: Option<DateTime<Utc>>,
    pub updated_at: Option<DateTime<Utc>>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct CreateGradeScaleRequest {
    pub name: String,
    pub grade_point: Decimal,
    pub min_percentage: Decimal,
    pub max_percentage: Decimal,
    pub description: Option<String>,
    pub is_passing_grade: Option<bool>,
    pub display_order: Option<i32>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct UpdateGradeScaleRequest {
    pub name: Option<String>,
    pub grade_point: Option<Decimal>,
    pub min_percentage: Option<Decimal>,
    pub max_percentage: Option<Decimal>,
    pub description: Option<String>,
    pub is_passing_grade: Option<bool>,
    pub is_active: Option<bool>,
    pub display_order: Option<i32>,
}

// ============================================================================
// Marks/Grades
// ============================================================================

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct Mark {
    pub id: Uuid,
    pub school_id: Uuid,
    pub campus_id: Option<Uuid>,
    pub exam_id: Uuid,
    pub exam_schedule_id: Option<Uuid>,
    pub student_id: Uuid,
    pub class_id: Uuid,
    pub section_id: Option<Uuid>,
    pub subject_id: Uuid,
    pub theory_marks: Option<Decimal>,
    pub practical_marks: Option<Decimal>,
    pub total_marks: Option<Decimal>,
    pub percentage: Option<Decimal>,
    pub grade: Option<String>,
    pub grade_point: Option<Decimal>,
    pub is_passed: Option<bool>,
    pub is_absent: Option<bool>,
    pub remarks: Option<String>,
    pub entered_by: Option<Uuid>,
    pub entered_at: Option<DateTime<Utc>>,
    pub verified_by: Option<Uuid>,
    pub verified_at: Option<DateTime<Utc>>,
    pub created_at: Option<DateTime<Utc>>,
    pub updated_at: Option<DateTime<Utc>>,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct MarkDetail {
    pub id: Uuid,
    pub exam_id: Uuid,
    pub exam_name: String,
    pub student_id: Uuid,
    pub student_name: String,
    pub admission_number: String,
    pub roll_number: Option<String>,
    pub class_id: Uuid,
    pub class_name: String,
    pub section_id: Option<Uuid>,
    pub section_name: Option<String>,
    pub subject_id: Uuid,
    pub subject_name: String,
    pub subject_code: Option<String>,
    pub total_marks: Option<Decimal>,
    pub percentage: Option<Decimal>,
    pub grade: Option<String>,
    pub grade_point: Option<Decimal>,
    pub is_passed: Option<bool>,
    pub is_absent: Option<bool>,
    pub remarks: Option<String>,
    pub entered_by: Option<Uuid>,
    pub entered_by_name: Option<String>,
    pub verified_by: Option<Uuid>,
    pub verified_by_name: Option<String>,
    pub entered_at: Option<DateTime<Utc>>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct CreateMarkRequest {
    pub exam_schedule_id: Option<Uuid>,
    pub student_id: Uuid,
    pub class_id: Option<Uuid>,
    pub section_id: Option<Uuid>,
    pub subject_id: Uuid,
    pub theory_marks: Option<Decimal>,
    pub practical_marks: Option<Decimal>,
    pub total_marks: Decimal,
    pub remarks: Option<String>,
    pub is_absent: Option<bool>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct UpdateMarkRequest {
    pub theory_marks: Option<Decimal>,
    pub practical_marks: Option<Decimal>,
    pub total_marks: Option<Decimal>,
    pub remarks: Option<String>,
    pub is_absent: Option<bool>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct BulkMarkEntry {
    pub student_id: Uuid,
    pub theory_marks: Option<Decimal>,
    pub practical_marks: Option<Decimal>,
    pub total_marks: Decimal,
    pub remarks: Option<String>,
    pub is_absent: Option<bool>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct BulkMarkRequest {
    pub exam_id: Uuid,
    pub subject_id: Uuid,
    pub class_id: Uuid,
    pub section_id: Option<Uuid>,
    pub marks: Vec<BulkMarkEntry>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct MarkFilter {
    pub exam_id: Option<Uuid>,
    pub student_id: Option<Uuid>,
    pub subject_id: Option<Uuid>,
    pub class_id: Option<Uuid>,
    pub section_id: Option<Uuid>,
}

// ============================================================================
// Report Card
// ============================================================================

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct ReportCard {
    pub id: Uuid,
    pub school_id: Uuid,
    pub campus_id: Option<Uuid>,
    pub academic_year_id: Option<Uuid>,
    pub student_id: Uuid,
    pub class_id: Uuid,
    pub section_id: Option<Uuid>,
    pub exam_id: Uuid,
    pub total_obtained_marks: Option<Decimal>,
    pub total_maximum_marks: Option<Decimal>,
    pub overall_percentage: Option<Decimal>,
    pub overall_grade: Option<String>,
    pub overall_grade_point: Option<Decimal>,
    pub result_status: Option<String>,
    pub class_rank: Option<i32>,
    pub section_rank: Option<i32>,
    pub class_teacher_remarks: Option<String>,
    pub principal_remarks: Option<String>,
    pub attendance_percentage: Option<Decimal>,
    pub is_published: Option<bool>,
    pub published_at: Option<DateTime<Utc>>,
    pub published_by: Option<Uuid>,
    pub parent_acknowledged: Option<bool>,
    pub parent_acknowledged_at: Option<DateTime<Utc>>,
    pub created_at: Option<DateTime<Utc>>,
    pub updated_at: Option<DateTime<Utc>>,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct ReportCardDetail {
    pub id: Uuid,
    pub student_id: Uuid,
    pub student_name: String,
    pub admission_number: String,
    pub roll_number: Option<String>,
    pub class_id: Uuid,
    pub class_name: String,
    pub section_id: Option<Uuid>,
    pub section_name: Option<String>,
    pub exam_id: Uuid,
    pub exam_name: String,
    pub total_obtained_marks: Option<Decimal>,
    pub total_maximum_marks: Option<Decimal>,
    pub overall_percentage: Option<Decimal>,
    pub overall_grade: Option<String>,
    pub overall_grade_point: Option<Decimal>,
    pub result_status: Option<String>,
    pub class_rank: Option<i32>,
    pub section_rank: Option<i32>,
    pub class_teacher_remarks: Option<String>,
    pub principal_remarks: Option<String>,
    pub attendance_percentage: Option<Decimal>,
    pub is_published: Option<bool>,
    pub subjects: Option<serde_json::Value>, // JSON array of ReportCardSubject
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct ReportCardSubject {
    pub subject_id: Uuid,
    pub subject_name: String,
    pub subject_code: Option<String>,
    pub theory_marks: Option<Decimal>,
    pub practical_marks: Option<Decimal>,
    pub total_marks: Option<Decimal>,
    pub max_marks: Option<Decimal>,
    pub percentage: Option<Decimal>,
    pub grade: Option<String>,
    pub grade_point: Option<Decimal>,
    pub is_passed: Option<bool>,
    pub is_absent: Option<bool>,
    pub remarks: Option<String>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct GenerateReportCardRequest {
    pub exam_id: Uuid,
    pub class_id: Uuid,
    pub section_id: Option<Uuid>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct UpdateReportCardRequest {
    pub class_teacher_remarks: Option<String>,
    pub principal_remarks: Option<String>,
    pub attendance_percentage: Option<Decimal>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct PublishResultRequest {
    pub publish_date: Option<DateTime<Utc>>,
}

#[derive(Debug, Clone, Serialize)]
pub struct ExamSummary {
    pub total_students: i64,
    pub appeared_students: i64,
    pub passed_students: i64,
    pub failed_students: i64,
    pub pass_percentage: Decimal,
    pub average_marks: Decimal,
}

#[derive(Debug, Clone, Serialize)]
pub struct SubjectStatistics {
    pub subject_id: Uuid,
    pub subject_name: String,
    pub total_students: i64,
    pub appeared_students: i64,
    pub passed_students: i64,
    pub failed_students: i64,
    pub highest_marks: Decimal,
    pub lowest_marks: Decimal,
    pub average_marks: Decimal,
}
