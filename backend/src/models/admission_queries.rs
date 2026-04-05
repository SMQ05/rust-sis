use serde::{Deserialize, Serialize};
use sqlx::FromRow;
use uuid::Uuid;
use chrono::{NaiveDate, NaiveDateTime, NaiveTime};
use bigdecimal::BigDecimal as Decimal;

#[derive(Debug, Serialize, Deserialize, FromRow, Clone)]
pub struct AdmissionQuery {
    pub id: Uuid,
    pub school_id: Uuid,
    pub academic_year_id: Uuid,
    pub first_name: String,
    pub last_name: String,
    pub email: Option<String>,
    pub phone: String,
    pub alternative_phone: Option<String>,
    pub address: Option<String>,
    pub city: Option<String>,
    pub state: Option<String>,
    pub country: Option<String>,
    pub student_name: String,
    pub student_dob: Option<NaiveDate>,
    pub gender: Option<String>,
    pub blood_group: Option<String>,
    pub current_school: Option<String>,
    pub current_class: Option<String>,
    pub previous_marks_percentage: Option<Decimal>,
    pub interested_class_id: Option<Uuid>,
    pub interested_stream: Option<String>,
    pub interested_academic_year_id: Option<Uuid>,
    pub source: Option<String>,
    pub referred_by: Option<String>,
    pub status: String,
    pub priority: String,
    pub query: Option<String>,
    pub notes: Option<String>,
    pub assigned_to: Option<Uuid>,
    pub follow_up_date: Option<NaiveDate>,
    pub document_id: Option<Uuid>,
    pub converted_to_student_id: Option<Uuid>,
    pub converted_at: Option<NaiveDateTime>,
    pub created_by: Uuid,
    pub created_at: NaiveDateTime,
    pub updated_at: NaiveDateTime,
}

#[derive(Debug, Serialize, Deserialize, FromRow, Clone)]
pub struct AdmissionQueryFollowup {
    pub id: Uuid,
    pub school_id: Uuid,
    pub query_id: Uuid,
    pub follow_up_date: NaiveDate,
    pub follow_up_time: Option<NaiveTime>,
    pub notes: Option<String>,
    pub response: Option<String>,
    pub next_follow_up_date: Option<NaiveDate>,
    pub status: String,
    pub created_by: Uuid,
    pub created_at: NaiveDateTime,
}

#[derive(Debug, Serialize, Deserialize, FromRow, Clone)]
pub struct AdmissionQuerySource {
    pub id: Uuid,
    pub school_id: Uuid,
    pub source_name: String,
    pub description: Option<String>,
    pub is_active: bool,
    pub created_at: NaiveDateTime,
}

// Request DTOs
#[derive(Debug, Deserialize)]
pub struct CreateAdmissionQueryRequest {
    pub academic_year_id: Uuid,
    pub first_name: String,
    pub last_name: String,
    pub email: Option<String>,
    pub phone: String,
    pub alternative_phone: Option<String>,
    pub address: Option<String>,
    pub city: Option<String>,
    pub state: Option<String>,
    pub country: Option<String>,
    pub student_name: String,
    pub student_dob: Option<NaiveDate>,
    pub gender: Option<String>,
    pub blood_group: Option<String>,
    pub current_school: Option<String>,
    pub current_class: Option<String>,
    pub previous_marks_percentage: Option<Decimal>,
    pub interested_class_id: Option<Uuid>,
    pub interested_stream: Option<String>,
    pub interested_academic_year_id: Option<Uuid>,
    pub source: Option<String>,
    pub referred_by: Option<String>,
    pub query: Option<String>,
    pub priority: Option<String>,
    pub assigned_to: Option<Uuid>,
    pub follow_up_date: Option<NaiveDate>,
}

#[derive(Debug, Deserialize)]
pub struct UpdateAdmissionQueryRequest {
    pub first_name: Option<String>,
    pub last_name: Option<String>,
    pub email: Option<String>,
    pub phone: Option<String>,
    pub student_name: Option<String>,
    pub interested_class_id: Option<Uuid>,
    pub status: Option<String>,
    pub priority: Option<String>,
    pub notes: Option<String>,
    pub assigned_to: Option<Uuid>,
    pub follow_up_date: Option<NaiveDate>,
}

#[derive(Debug, Deserialize)]
pub struct CreateFollowupRequest {
    pub query_id: Uuid,
    pub follow_up_date: NaiveDate,
    pub follow_up_time: Option<NaiveTime>,
    pub notes: Option<String>,
    pub response: Option<String>,
    pub next_follow_up_date: Option<NaiveDate>,
}

#[derive(Debug, Deserialize)]
pub struct ConvertToAdmissionRequest {
    pub query_id: Uuid,
    pub admission_date: NaiveDate,
    pub class_id: Uuid,
    pub section_id: Uuid,
}

// Response DTOs
#[derive(Debug, Serialize)]
pub struct AdmissionQueryResponse {
    pub id: Uuid,
    pub academic_year_id: Uuid,
    pub first_name: String,
    pub last_name: String,
    pub email: Option<String>,
    pub phone: String,
    pub address: Option<String>,
    pub city: Option<String>,
    pub student_name: String,
    pub student_dob: Option<NaiveDate>,
    pub gender: Option<String>,
    pub current_school: Option<String>,
    pub current_class: Option<String>,
    pub interested_class_id: Option<Uuid>,
    pub interested_class_name: Option<String>,
    pub interested_stream: Option<String>,
    pub source: Option<String>,
    pub status: String,
    pub priority: String,
    pub query: Option<String>,
    pub notes: Option<String>,
    pub assigned_to: Option<Uuid>,
    pub assigned_to_name: Option<String>,
    pub follow_up_date: Option<NaiveDate>,
    pub converted_to_student_id: Option<Uuid>,
    pub created_at: NaiveDateTime,
    pub updated_at: NaiveDateTime,
}

#[derive(Debug, Serialize)]
pub struct AdmissionQueryDashboardStats {
    pub total_queries: i64,
    pub pending_queries: i64,
    pub in_progress_queries: i64,
    pub converted_queries: i64,
    pub rejected_queries: i64,
    pub today_followups: i64,
    pub overdue_followups: i64,
    pub conversion_rate: Decimal,
}
