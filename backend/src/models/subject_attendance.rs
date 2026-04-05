use serde::{Deserialize, Serialize};
use sqlx::FromRow;
use uuid::Uuid;
use chrono::{NaiveDate, NaiveDateTime, NaiveTime};
use bigdecimal::BigDecimal;

#[derive(Debug, Serialize, Deserialize, FromRow, Clone)]
pub struct SubjectAttendance {
    pub id: Uuid,
    pub school_id: Uuid,
    pub academic_year_id: Uuid,
    pub class_id: Uuid,
    pub section_id: Uuid,
    pub subject_id: Uuid,
    pub teacher_id: Uuid,
    pub student_id: Uuid,
    pub attendance_date: NaiveDate,
    pub status: String,
    pub remarks: Option<String>,
    pub created_by: Uuid,
    pub created_at: NaiveDateTime,
    pub updated_at: NaiveDateTime,
}

#[derive(Debug, Serialize, Deserialize, FromRow, Clone)]
pub struct SubjectAttendanceSummary {
    pub id: Uuid,
    pub school_id: Uuid,
    pub academic_year_id: Uuid,
    pub class_id: Uuid,
    pub section_id: Uuid,
    pub subject_id: Uuid,
    pub student_id: Uuid,
    pub total_classes: i32,
    pub present_count: i32,
    pub absent_count: i32,
    pub late_count: i32,
    pub half_day_count: i32,
    pub excused_count: i32,
    pub attendance_percentage: BigDecimal,
    pub created_at: NaiveDateTime,
    pub updated_at: NaiveDateTime,
}

#[derive(Debug, Serialize, Deserialize, FromRow, Clone)]
pub struct SubjectAssignment {
    pub id: Uuid,
    pub school_id: Uuid,
    pub academic_year_id: Uuid,
    pub class_id: Uuid,
    pub section_id: Uuid,
    pub subject_id: Uuid,
    pub teacher_id: Uuid,
    pub is_primary: bool,
    pub created_at: NaiveDateTime,
    pub updated_at: NaiveDateTime,
}

// Request DTOs
#[derive(Debug, Deserialize)]
pub struct CreateSubjectAttendanceRequest {
    pub academic_year_id: Uuid,
    pub class_id: Uuid,
    pub section_id: Uuid,
    pub subject_id: Uuid,
    pub teacher_id: Uuid,
    pub attendance_date: NaiveDate,
    pub attendance_records: Vec<StudentAttendanceRecord>,
}

#[derive(Debug, Deserialize)]
pub struct StudentAttendanceRecord {
    pub student_id: Uuid,
    pub status: String,
    pub remarks: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct UpdateSubjectAttendanceRequest {
    pub status: String,
    pub remarks: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct CreateSubjectAssignmentRequest {
    pub academic_year_id: Uuid,
    pub class_id: Uuid,
    pub section_id: Uuid,
    pub subject_id: Uuid,
    pub teacher_id: Uuid,
    pub is_primary: Option<bool>,
}

#[derive(Debug, Deserialize)]
pub struct UpdateSubjectAssignmentRequest {
    pub teacher_id: Option<Uuid>,
    pub is_primary: Option<bool>,
}

// Response DTOs
#[derive(Debug, Serialize)]
pub struct SubjectAttendanceResponse {
    pub id: Uuid,
    pub school_id: Uuid,
    pub academic_year_id: Uuid,
    pub class_id: Uuid,
    pub section_id: Uuid,
    pub subject_id: Uuid,
    pub subject_name: String,
    pub teacher_id: Uuid,
    pub teacher_name: String,
    pub student_id: Uuid,
    pub student_name: String,
    pub admission_number: String,
    pub roll_number: String,
    pub attendance_date: NaiveDate,
    pub status: String,
    pub remarks: Option<String>,
    pub created_at: NaiveDateTime,
}

#[derive(Debug, Serialize)]
pub struct SubjectAttendanceSummaryResponse {
    pub id: Uuid,
    pub student_id: Uuid,
    pub student_name: String,
    pub admission_number: String,
    pub roll_number: String,
    pub subject_id: Uuid,
    pub subject_name: String,
    pub total_classes: i32,
    pub present_count: i32,
    pub absent_count: i32,
    pub late_count: i32,
    pub half_day_count: i32,
    pub excused_count: i32,
    pub attendance_percentage: BigDecimal,
}

#[derive(Debug, Serialize)]
pub struct SubjectAssignmentResponse {
    pub id: Uuid,
    pub class_id: Uuid,
    pub class_name: String,
    pub section_id: Uuid,
    pub section_name: String,
    pub subject_id: Uuid,
    pub subject_name: String,
    pub subject_code: String,
    pub teacher_id: Uuid,
    pub teacher_name: String,
    pub teacher_employee_id: String,
    pub is_primary: bool,
    pub created_at: NaiveDateTime,
}

// Report DTOs
#[derive(Debug, Deserialize)]
pub struct SubjectAttendanceReportRequest {
    pub academic_year_id: Option<Uuid>,
    pub class_id: Option<Uuid>,
    pub section_id: Option<Uuid>,
    pub subject_id: Option<Uuid>,
    pub student_id: Option<Uuid>,
    pub from_date: NaiveDate,
    pub to_date: NaiveDate,
}

#[derive(Debug, Serialize)]
pub struct SubjectAttendanceReportResponse {
    pub subject_id: Uuid,
    pub subject_name: String,
    pub class_id: Uuid,
    pub class_name: String,
    pub section_id: Uuid,
    pub section_name: String,
    pub total_classes: i32,
    pub total_students: i32,
    pub average_attendance: BigDecimal,
    pub student_attendances: Vec<SubjectAttendanceSummaryResponse>,
}
