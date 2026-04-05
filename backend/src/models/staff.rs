//! Staff Management Models

use crate::models::Decimal;
use chrono::{DateTime, Utc, NaiveDate};
use serde::{Deserialize, Serialize};
use sqlx::FromRow;
use uuid::Uuid;


// ============================================================================
// Staff
// ============================================================================

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct Staff {
    pub id: Uuid,
    pub user_id: Option<Uuid>,
    pub school_id: Uuid,
    pub campus_id: Option<Uuid>,
    
    pub employee_id: String,
    
    pub first_name: String,
    pub last_name: String,
    pub full_name: String,
    
    pub email: String,
    pub phone: Option<String>,
    
    // Professional Info
    pub qualification: Option<String>,
    pub specialization: Option<String>,
    pub experience_years: Option<i32>,
    
    // Department & Designation
    pub department_id: Option<Uuid>,
    pub designation_id: Option<Uuid>,
    
    // Joining Info
    pub joining_date: Option<NaiveDate>,
    
    // Salary
    pub basic_salary: Option<Decimal>,
    
    // Documents
    pub photo_url: Option<String>,
    pub documents: Option<serde_json::Value>,
    
    // Status
    pub status: StaffStatus,
    
    pub created_at: Option<DateTime<Utc>>,
    pub updated_at: Option<DateTime<Utc>>,
}

#[derive(Debug, Clone, Serialize, Deserialize, sqlx::Type)]
#[sqlx(type_name = "VARCHAR", rename_all = "snake_case")]
#[serde(rename_all = "snake_case")]
pub enum StaffStatus {
    Active,
    Inactive,
    Resigned,
    Terminated,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct StaffDetail {
    pub id: Uuid,
    pub employee_id: String,
    pub full_name: String,
    pub email: String,
    pub phone: Option<String>,
    pub photo_url: Option<String>,
    pub status: Option<StaffStatus>,
    
    pub department_id: Option<Uuid>,
    pub department_name: Option<String>,
    pub designation_id: Option<Uuid>,
    pub designation_name: Option<String>,
    
    pub joining_date: Option<NaiveDate>,
    
    pub created_at: Option<DateTime<Utc>>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct CreateStaffRequest {
    pub campus_id: Option<Uuid>,
    pub employee_id: Option<String>, // Auto-generated if not provided
    
    pub first_name: String,
    pub last_name: String,
    pub email: String,
    pub phone: Option<String>,
    
    pub qualification: Option<String>,
    pub specialization: Option<String>,
    pub experience_years: Option<i32>,
    
    pub department_id: Option<Uuid>,
    pub designation_id: Option<Uuid>,
    
    pub joining_date: Option<NaiveDate>,
    pub basic_salary: Option<Decimal>,
    
    pub photo_url: Option<String>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct UpdateStaffRequest {
    pub first_name: Option<String>,
    pub last_name: Option<String>,
    pub email: Option<String>,
    pub phone: Option<String>,
    
    pub qualification: Option<String>,
    pub specialization: Option<String>,
    pub experience_years: Option<i32>,
    
    pub department_id: Option<Uuid>,
    pub designation_id: Option<Uuid>,
    
    pub joining_date: Option<NaiveDate>,
    pub basic_salary: Option<Decimal>,
    
    pub photo_url: Option<String>,
    pub status: Option<StaffStatus>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct StaffFilter {
    pub department_id: Option<Uuid>,
    pub designation_id: Option<Uuid>,
    pub status: Option<StaffStatus>,
    pub search: Option<String>,
    pub page: Option<i32>,
    pub limit: Option<i32>,
}

// ============================================================================
// Attendance
// ============================================================================

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct Attendance {
    pub id: Uuid,
    pub school_id: Uuid,
    pub campus_id: Option<Uuid>,
    
    pub attendance_date: NaiveDate,
    
    // For student attendance
    pub student_id: Option<Uuid>,
    pub class_id: Option<Uuid>,
    pub section_id: Option<Uuid>,
    
    // For staff attendance
    pub staff_id: Option<Uuid>,
    
    pub status: AttendanceStatus,
    pub note: Option<String>,
    pub marked_by: Option<Uuid>,
    
    pub check_in_time: Option<DateTime<Utc>>,
    pub check_out_time: Option<DateTime<Utc>>,
    
    pub created_at: Option<DateTime<Utc>>,
    pub updated_at: Option<DateTime<Utc>>,
}

#[derive(Debug, Clone, Serialize, Deserialize, sqlx::Type)]
#[sqlx(type_name = "VARCHAR", rename_all = "snake_case")]
#[serde(rename_all = "snake_case")]
pub enum AttendanceStatus {
    Present,
    Absent,
    Late,
    HalfDay,
    OnLeave,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct AttendanceDetail {
    pub id: Uuid,
    pub attendance_date: NaiveDate,
    pub status: AttendanceStatus,
    pub note: Option<String>,
    
    // Student info
    pub student_id: Option<Uuid>,
    pub student_name: Option<String>,
    pub roll_number: Option<String>,
    
    // Staff info
    pub staff_id: Option<Uuid>,
    pub staff_name: Option<String>,
    pub employee_id: Option<String>,
    
    // Class info
    pub class_name: Option<String>,
    pub section_name: Option<String>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct MarkAttendanceRequest {
    pub attendance_date: NaiveDate,
    pub student_id: Option<Uuid>,
    pub staff_id: Option<Uuid>,
    pub class_id: Option<Uuid>,
    pub section_id: Option<Uuid>,
    pub status: AttendanceStatus,
    pub note: Option<String>,
    pub marked_by: Option<Uuid>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct BulkAttendanceRequest {
    pub attendance_date: NaiveDate,
    pub class_id: Option<Uuid>,
    pub section_id: Option<Uuid>,
    pub records: Vec<AttendanceRecord>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct AttendanceRecord {
    pub student_id: Uuid,
    pub status: AttendanceStatus,
    pub note: Option<String>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct AttendanceFilter {
    pub date: Option<NaiveDate>,
    pub class_id: Option<Uuid>,
    pub section_id: Option<Uuid>,
    pub student_id: Option<Uuid>,
    pub staff_id: Option<Uuid>,
    pub status: Option<AttendanceStatus>,
    pub start_date: Option<NaiveDate>,
    pub end_date: Option<NaiveDate>,
}

#[derive(Debug, Clone, Serialize)]
pub struct AttendanceSummary {
    pub total_days: Option<i64>,
    pub present_days: Option<i64>,
    pub absent_days: Option<i64>,
    pub late_days: Option<i64>,
    pub half_days: Option<i64>,
    pub leave_days: Option<i64>,
    pub percentage: Option<bigdecimal::BigDecimal>,
}

#[derive(Debug, Clone, Serialize)]
pub struct DailyAttendanceStats {
    pub date: NaiveDate,
    pub total: i64,
    pub present: i64,
    pub absent: i64,
    pub late: i64,
}

#[derive(Debug, Clone, Serialize)]
pub struct AttendanceReport {
    pub summary: Option<AttendanceSummary>,
    pub records: Vec<Attendance>,
}
