//! Student Management Models

use chrono::{DateTime, Utc, NaiveDate};
use serde::{Deserialize, Serialize};
use sqlx::FromRow;
use uuid::Uuid;

// ============================================================================
// Student
// ============================================================================

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct Student {
    pub id: Uuid,
    pub user_id: Option<Uuid>,
    pub school_id: Uuid,
    pub campus_id: Option<Uuid>,
    
    // IDs
    pub admission_number: String,
    pub roll_number: Option<String>,
    
    // Admission Info
    pub admission_date: NaiveDate,
    
    // Academic Info
    pub class_id: Option<Uuid>,
    pub section_id: Option<Uuid>,
    pub academic_year_id: Option<Uuid>,
    
    // Personal Info
    pub first_name: String,
    pub last_name: String,
    pub full_name: String,
    pub date_of_birth: Option<NaiveDate>,
    pub gender: Option<String>,
    pub blood_group: Option<String>,
    pub religion: Option<String>,
    pub nationality: Option<String>,
    
    // Contact Info
    pub email: Option<String>,
    pub phone: Option<String>,
    pub address: Option<String>,
    pub city: Option<String>,
    pub state: Option<String>,
    pub country: Option<String>,
    pub postal_code: Option<String>,
    
    // Emergency Contact
    pub emergency_contact_name: Option<String>,
    pub emergency_contact_phone: Option<String>,
    pub emergency_contact_relation: Option<String>,
    
    // Documents
    pub photo_url: Option<String>,
    pub documents: Option<serde_json::Value>,
    
    // Status
    pub status: StudentStatus,
    
    pub created_at: Option<DateTime<Utc>>,
    pub updated_at: Option<DateTime<Utc>>,
}

#[derive(Debug, Clone, Serialize, Deserialize, sqlx::Type)]
#[sqlx(type_name = "VARCHAR", rename_all = "snake_case")]
#[serde(rename_all = "snake_case")]
pub enum StudentStatus {
    Active,
    Inactive,
    Transferred,
    Graduated,
    Dropped,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct StudentDetail {
    pub id: Uuid,
    pub admission_number: String,
    pub roll_number: Option<String>,
    pub first_name: String,
    pub last_name: String,
    pub full_name: String,
    pub email: Option<String>,
    pub phone: Option<String>,
    pub date_of_birth: Option<NaiveDate>,
    pub gender: Option<String>,
    pub photo_url: Option<String>,
    pub status: StudentStatus,
    
    // Class Info
    pub class_id: Option<Uuid>,
    pub class_name: Option<String>,
    pub section_id: Option<Uuid>,
    pub section_name: Option<String>,
    
    // Parents
    pub parents: Option<serde_json::Value>,
    
    pub created_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct CreateStudentRequest {
    pub campus_id: Option<Uuid>,
    pub admission_number: Option<String>, // Auto-generated if not provided
    pub roll_number: Option<String>,
    pub admission_date: Option<NaiveDate>,
    
    pub class_id: Option<Uuid>,
    pub section_id: Option<Uuid>,
    
    pub first_name: String,
    pub last_name: String,
    pub date_of_birth: Option<NaiveDate>,
    pub gender: Option<String>,
    pub blood_group: Option<String>,
    pub religion: Option<String>,
    pub nationality: Option<String>,
    
    pub email: Option<String>,
    pub phone: Option<String>,
    pub address: Option<String>,
    pub city: Option<String>,
    pub state: Option<String>,
    pub country: Option<String>,
    pub postal_code: Option<String>,
    
    pub emergency_contact_name: Option<String>,
    pub emergency_contact_phone: Option<String>,
    pub emergency_contact_relation: Option<String>,
    
    pub photo_url: Option<String>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct UpdateStudentRequest {
    pub roll_number: Option<String>,
    pub class_id: Option<Uuid>,
    pub section_id: Option<Uuid>,
    
    pub first_name: Option<String>,
    pub last_name: Option<String>,
    pub date_of_birth: Option<NaiveDate>,
    pub gender: Option<String>,
    pub blood_group: Option<String>,
    pub religion: Option<String>,
    pub nationality: Option<String>,
    
    pub email: Option<String>,
    pub phone: Option<String>,
    pub address: Option<String>,
    pub city: Option<String>,
    pub state: Option<String>,
    pub country: Option<String>,
    pub postal_code: Option<String>,
    
    pub emergency_contact_name: Option<String>,
    pub emergency_contact_phone: Option<String>,
    pub emergency_contact_relation: Option<String>,
    
    pub photo_url: Option<String>,
    pub status: Option<StudentStatus>,
}

// ============================================================================
// Parent
// ============================================================================

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct Parent {
    pub id: Uuid,
    pub user_id: Option<Uuid>,
    pub school_id: Uuid,
    
    pub first_name: String,
    pub last_name: String,
    pub full_name: String,
    
    pub email: Option<String>,
    pub phone: Option<String>,
    
    pub occupation: Option<String>,
    pub company_name: Option<String>,
    pub annual_income: Option<crate::models::Decimal>,
    
    pub address: Option<String>,
    pub city: Option<String>,
    pub state: Option<String>,
    pub country: Option<String>,
    
    pub is_active: Option<bool>,
    
    pub created_at: Option<DateTime<Utc>>,
    pub updated_at: Option<DateTime<Utc>>,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct StudentParent {
    pub id: Uuid,
    pub student_id: Uuid,
    pub parent_id: Uuid,
    pub relation: String,
    pub is_primary_contact: bool,
    pub can_pickup: bool,
    pub created_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct ParentWithRelation {
    pub id: Uuid,
    pub first_name: String,
    pub last_name: String,
    pub full_name: String,
    pub email: Option<String>,
    pub phone: String,
    pub relation: String,
    pub is_primary_contact: bool,
}

#[derive(Debug, Clone, Deserialize)]
pub struct CreateParentRequest {
    pub first_name: String,
    pub last_name: String,
    pub email: Option<String>,
    pub phone: String,
    pub occupation: Option<String>,
    pub company_name: Option<String>,
    pub annual_income: Option<f64>,
    pub address: Option<String>,
    pub city: Option<String>,
    pub state: Option<String>,
    pub country: Option<String>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct LinkParentRequest {
    pub parent_id: Option<Uuid>, // If linking existing parent
    pub relation: String,
    pub is_primary_contact: Option<bool>,
    pub can_pickup: Option<bool>,
    // New parent fields (if creating new)
    pub first_name: Option<String>,
    pub last_name: Option<String>,
    pub email: Option<String>,
    pub phone: Option<String>,
}

// ============================================================================
// Student Filters & Lists
// ============================================================================

#[derive(Debug, Clone, Deserialize)]
pub struct StudentFilter {
    pub class_id: Option<Uuid>,
    pub section_id: Option<Uuid>,
    pub status: Option<StudentStatus>,
    pub gender: Option<String>,
    pub search: Option<String>,
    pub page: Option<i32>,
    pub limit: Option<i32>,
}

#[derive(Debug, Clone, Serialize)]
pub struct StudentListResponse {
    pub students: Vec<StudentDetail>,
    pub total: i64,
    pub page: i32,
    pub limit: i32,
}

// ============================================================================
// Student Promotion
// ============================================================================

#[derive(Debug, Clone, Deserialize)]
pub struct PromoteStudentRequest {
    pub target_class_id: Uuid,
    pub target_section_id: Option<Uuid>,
    pub academic_year_id: Uuid,
}

#[derive(Debug, Clone, Deserialize)]
pub struct BulkPromoteRequest {
    pub student_ids: Vec<Uuid>,
    pub target_class_id: Uuid,
    pub target_section_id: Option<Uuid>,
    pub academic_year_id: Uuid,
}
