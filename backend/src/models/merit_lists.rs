use serde::{Deserialize, Serialize};
use sqlx::FromRow;
use uuid::Uuid;
use chrono::{NaiveDate, NaiveDateTime};
use bigdecimal::BigDecimal as Decimal;
use serde_json::Value as JsonValue;

#[derive(Debug, Serialize, Deserialize, FromRow, Clone)]
pub struct MeritList {
    pub id: Uuid,
    pub school_id: Uuid,
    pub academic_year_id: Uuid,
    pub list_name: String,
    pub description: Option<String>,
    pub exam_id: Option<Uuid>,
    pub class_id: Option<Uuid>,
    pub section_id: Option<Uuid>,
    pub merit_type: String,
    pub sort_by: String,
    pub generated_at: NaiveDateTime,
    pub generated_by: Uuid,
    pub pdf_url: Option<String>,
    pub excel_url: Option<String>,
    pub created_at: NaiveDateTime,
    pub updated_at: NaiveDateTime,
}

#[derive(Debug, Serialize, Deserialize, FromRow, Clone)]
pub struct MeritListEntry {
    pub id: Uuid,
    pub school_id: Uuid,
    pub merit_list_id: Uuid,
    pub academic_year_id: Uuid,
    pub student_id: Uuid,
    pub admission_number: Option<String>,
    pub roll_number: Option<String>,
    pub student_name: Option<String>,
    pub class_id: Option<Uuid>,
    pub section_id: Option<Uuid>,
    pub class_name: Option<String>,
    pub section_name: Option<String>,
    pub total_marks_obtained: Option<Decimal>,
    pub total_max_marks: Option<Decimal>,
    pub percentage: Option<Decimal>,
    pub grade: Option<String>,
    pub grade_point: Option<Decimal>,
    pub rank_in_class: Option<i32>,
    pub rank_in_section: Option<i32>,
    pub rank_overall: Option<i32>,
    pub subject_marks: Option<JsonValue>,
    pub remarks: Option<String>,
    pub created_at: NaiveDateTime,
    pub updated_at: NaiveDateTime,
}

#[derive(Debug, Serialize, Deserialize, FromRow, Clone)]
pub struct TabulationSheet {
    pub id: Uuid,
    pub school_id: Uuid,
    pub academic_year_id: Uuid,
    pub sheet_name: String,
    pub description: Option<String>,
    pub class_id: Uuid,
    pub section_id: Option<Uuid>,
    pub exam_ids: Vec<Uuid>,
    pub generated_at: NaiveDateTime,
    pub generated_by: Uuid,
    pub pdf_url: Option<String>,
    pub excel_url: Option<String>,
    pub created_at: NaiveDateTime,
    pub updated_at: NaiveDateTime,
}

#[derive(Debug, Serialize, Deserialize, FromRow, Clone)]
pub struct TabulationSheetEntry {
    pub id: Uuid,
    pub school_id: Uuid,
    pub tabulation_sheet_id: Uuid,
    pub academic_year_id: Uuid,
    pub student_id: Uuid,
    pub admission_number: Option<String>,
    pub roll_number: Option<String>,
    pub student_name: Option<String>,
    pub section_id: Option<Uuid>,
    pub section_name: Option<String>,
    pub exam_results: Option<JsonValue>,
    pub subject_results: Option<JsonValue>,
    pub grand_total_obtained: Option<Decimal>,
    pub grand_total_max: Option<Decimal>,
    pub overall_percentage: Option<Decimal>,
    pub overall_grade: Option<String>,
    pub rank_in_class: Option<i32>,
    pub rank_in_section: Option<i32>,
    pub result_status: String,
    pub created_at: NaiveDateTime,
    pub updated_at: NaiveDateTime,
}

// Request DTOs
#[derive(Debug, Deserialize)]
pub struct GenerateMeritListRequest {
    pub academic_year_id: Uuid,
    pub list_name: String,
    pub description: Option<String>,
    pub exam_id: Option<Uuid>,
    pub class_id: Option<Uuid>,
    pub section_id: Option<Uuid>,
    pub merit_type: String,
    pub sort_by: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct GenerateTabulationSheetRequest {
    pub academic_year_id: Uuid,
    pub sheet_name: String,
    pub description: Option<String>,
    pub class_id: Uuid,
    pub section_id: Option<Uuid>,
    pub exam_ids: Vec<Uuid>,
}

// Response DTOs
#[derive(Debug, Serialize)]
pub struct MeritListResponse {
    pub id: Uuid,
    pub list_name: String,
    pub description: Option<String>,
    pub exam_id: Option<Uuid>,
    pub exam_name: Option<String>,
    pub class_id: Option<Uuid>,
    pub class_name: Option<String>,
    pub section_id: Option<Uuid>,
    pub section_name: Option<String>,
    pub merit_type: String,
    pub sort_by: String,
    pub generated_at: NaiveDateTime,
    pub generated_by: Uuid,
    pub generated_by_name: String,
    pub total_students: i64,
    pub pdf_url: Option<String>,
    pub excel_url: Option<String>,
}

#[derive(Debug, Serialize)]
pub struct MeritListEntryResponse {
    pub id: Uuid,
    pub student_id: Uuid,
    pub admission_number: Option<String>,
    pub roll_number: Option<String>,
    pub student_name: Option<String>,
    pub class_name: Option<String>,
    pub section_name: Option<String>,
    pub total_marks_obtained: Option<Decimal>,
    pub total_max_marks: Option<Decimal>,
    pub percentage: Option<Decimal>,
    pub grade: Option<String>,
    pub rank_in_class: Option<i32>,
    pub rank_in_section: Option<i32>,
    pub subject_marks: Option<JsonValue>,
}

#[derive(Debug, Serialize)]
pub struct TabulationSheetResponse {
    pub id: Uuid,
    pub sheet_name: String,
    pub description: Option<String>,
    pub class_id: Uuid,
    pub class_name: String,
    pub section_id: Option<Uuid>,
    pub section_name: Option<String>,
    pub exam_ids: Vec<Uuid>,
    pub exam_names: Vec<String>,
    pub generated_at: NaiveDateTime,
    pub generated_by: Uuid,
    pub generated_by_name: String,
    pub total_students: i64,
    pub pdf_url: Option<String>,
    pub excel_url: Option<String>,
}
