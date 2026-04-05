use serde::{Deserialize, Serialize};
use sqlx::FromRow;
use uuid::Uuid;
use chrono::{NaiveDate, NaiveDateTime, NaiveTime};
use serde_json::Value as JsonValue;

#[derive(Debug, Serialize, Deserialize, FromRow, Clone)]
pub struct BloodGroup {
    pub id: Uuid,
    pub school_id: Uuid,
    pub blood_group: String,
    pub description: Option<String>,
    pub is_active: bool,
    pub display_order: i32,
    pub created_at: NaiveDateTime,
}

#[derive(Debug, Serialize, Deserialize, FromRow, Clone)]
pub struct Religion {
    pub id: Uuid,
    pub school_id: Uuid,
    pub religion_name: String,
    pub description: Option<String>,
    pub is_active: bool,
    pub display_order: i32,
    pub created_at: NaiveDateTime,
}

#[derive(Debug, Serialize, Deserialize, FromRow, Clone)]
pub struct Caste {
    pub id: Uuid,
    pub school_id: Uuid,
    pub caste_name: String,
    pub category: Option<String>,
    pub description: Option<String>,
    pub is_active: bool,
    pub display_order: i32,
    pub created_at: NaiveDateTime,
}

#[derive(Debug, Serialize, Deserialize, FromRow, Clone)]
pub struct StudentCategory {
    pub id: Uuid,
    pub school_id: Uuid,
    pub category_name: String,
    pub category_code: Option<String>,
    pub description: Option<String>,
    pub is_active: bool,
    pub display_order: i32,
    pub created_at: NaiveDateTime,
}

#[derive(Debug, Serialize, Deserialize, FromRow, Clone)]
pub struct CustomField {
    pub id: Uuid,
    pub school_id: Uuid,
    pub field_name: String,
    pub field_label: String,
    pub field_type: String,
    pub field_options: Option<JsonValue>,
    pub applies_to: String,
    pub is_required: bool,
    pub validation_rules: Option<JsonValue>,
    pub display_order: i32,
    pub is_active: bool,
    pub created_at: NaiveDateTime,
    pub updated_at: NaiveDateTime,
}

#[derive(Debug, Serialize, Deserialize, FromRow, Clone)]
pub struct CustomFieldValue {
    pub id: Uuid,
    pub school_id: Uuid,
    pub custom_field_id: Uuid,
    pub record_type: String,
    pub record_id: Uuid,
    pub field_value: Option<String>,
    pub created_at: NaiveDateTime,
    pub updated_at: NaiveDateTime,
}

#[derive(Debug, Serialize, Deserialize, FromRow, Clone)]
pub struct SchoolShift {
    pub id: Uuid,
    pub school_id: Uuid,
    pub shift_name: String,
    pub shift_code: Option<String>,
    pub start_time: NaiveTime,
    pub end_time: NaiveTime,
    pub grace_time: i32,
    pub applicable_class_ids: Option<Vec<Uuid>>,
    pub description: Option<String>,
    pub is_active: bool,
    pub created_by: Uuid,
    pub created_at: NaiveDateTime,
    pub updated_at: NaiveDateTime,
}

// Request DTOs
#[derive(Debug, Deserialize)]
pub struct CreateBloodGroupRequest {
    pub blood_group: String,
    pub description: Option<String>,
    pub display_order: Option<i32>,
}

#[derive(Debug, Deserialize)]
pub struct CreateReligionRequest {
    pub religion_name: String,
    pub description: Option<String>,
    pub display_order: Option<i32>,
}

#[derive(Debug, Deserialize)]
pub struct CreateCasteRequest {
    pub caste_name: String,
    pub category: Option<String>,
    pub description: Option<String>,
    pub display_order: Option<i32>,
}

#[derive(Debug, Deserialize)]
pub struct CreateStudentCategoryRequest {
    pub category_name: String,
    pub category_code: Option<String>,
    pub description: Option<String>,
    pub display_order: Option<i32>,
}

#[derive(Debug, Deserialize)]
pub struct CreateCustomFieldRequest {
    pub field_name: String,
    pub field_label: String,
    pub field_type: String,
    pub field_options: Option<JsonValue>,
    pub applies_to: String,
    pub is_required: Option<bool>,
    pub validation_rules: Option<JsonValue>,
    pub display_order: Option<i32>,
}

#[derive(Debug, Deserialize)]
pub struct CreateSchoolShiftRequest {
    pub shift_name: String,
    pub shift_code: Option<String>,
    pub start_time: NaiveTime,
    pub end_time: NaiveTime,
    pub grace_time: Option<i32>,
    pub applicable_class_ids: Option<Vec<Uuid>>,
    pub description: Option<String>,
}
