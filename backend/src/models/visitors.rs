use serde::{Deserialize, Serialize};
use sqlx::FromRow;
use uuid::Uuid;
use chrono::{NaiveDate, NaiveDateTime, NaiveTime};
use serde_json::Value as JsonValue;

#[derive(Debug, Serialize, Deserialize, FromRow, Clone)]
pub struct Visitor {
    pub id: Uuid,
    pub school_id: Uuid,
    pub name: String,
    pub email: Option<String>,
    pub phone: Option<String>,
    pub id_card_type: Option<String>,
    pub id_card_number: Option<String>,
    pub address: Option<String>,
    pub organization: Option<String>,
    pub purpose: String,
    pub purpose_category: Option<String>,
    pub meet_with_id: Option<Uuid>,
    pub meet_with_name: Option<String>,
    pub visit_date: NaiveDate,
    pub check_in_time: NaiveDateTime,
    pub check_out_time: Option<NaiveDateTime>,
    pub expected_duration: Option<i32>,
    pub vehicle_number: Option<String>,
    pub vehicle_type: Option<String>,
    pub belongings: Option<JsonValue>,
    pub id_card_image_id: Option<Uuid>,
    pub visitor_photo_id: Option<Uuid>,
    pub status: String,
    pub remarks: Option<String>,
    pub created_by: Uuid,
    pub created_at: NaiveDateTime,
    pub updated_at: NaiveDateTime,
}

#[derive(Debug, Serialize, Deserialize, FromRow, Clone)]
pub struct VisitorPurpose {
    pub id: Uuid,
    pub school_id: Uuid,
    pub purpose_name: String,
    pub description: Option<String>,
    pub is_active: bool,
    pub created_at: NaiveDateTime,
}

#[derive(Debug, Serialize, Deserialize, FromRow, Clone)]
pub struct PreApprovedVisitor {
    pub id: Uuid,
    pub school_id: Uuid,
    pub name: String,
    pub email: Option<String>,
    pub phone: Option<String>,
    pub organization: Option<String>,
    pub purpose: String,
    pub meet_with_id: Uuid,
    pub expected_date: NaiveDate,
    pub expected_time: Option<NaiveTime>,
    pub status: String,
    pub requested_by: Uuid,
    pub approved_by: Option<Uuid>,
    pub approved_at: Option<NaiveDateTime>,
    pub remarks: Option<String>,
    pub created_at: NaiveDateTime,
    pub updated_at: NaiveDateTime,
}

#[derive(Debug, Serialize, Deserialize, FromRow, Clone)]
pub struct VisitorBlacklist {
    pub id: Uuid,
    pub school_id: Uuid,
    pub name: String,
    pub email: Option<String>,
    pub phone: Option<String>,
    pub id_card_number: Option<String>,
    pub reason: String,
    pub blacklisted_at: NaiveDateTime,
    pub blacklisted_by: Uuid,
    pub is_active: bool,
    pub created_at: NaiveDateTime,
}

// Request DTOs
#[derive(Debug, Deserialize)]
pub struct CreateVisitorRequest {
    pub name: String,
    pub email: Option<String>,
    pub phone: Option<String>,
    pub id_card_type: Option<String>,
    pub id_card_number: Option<String>,
    pub address: Option<String>,
    pub organization: Option<String>,
    pub purpose: String,
    pub purpose_category: Option<String>,
    pub meet_with_id: Option<Uuid>,
    pub meet_with_name: Option<String>,
    pub expected_duration: Option<i32>,
    pub vehicle_number: Option<String>,
    pub vehicle_type: Option<String>,
    pub belongings: Option<JsonValue>,
    pub remarks: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct UpdateVisitorRequest {
    pub check_out_time: Option<NaiveDateTime>,
    pub status: Option<String>,
    pub remarks: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct CreateVisitorPurposeRequest {
    pub purpose_name: String,
    pub description: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct CreatePreApprovedVisitorRequest {
    pub name: String,
    pub email: Option<String>,
    pub phone: Option<String>,
    pub organization: Option<String>,
    pub purpose: String,
    pub meet_with_id: Uuid,
    pub expected_date: NaiveDate,
    pub expected_time: Option<NaiveTime>,
    pub remarks: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct ApprovePreApprovedVisitorRequest {
    pub status: String,
    pub rejection_reason: Option<String>,
}

// Response DTOs
#[derive(Debug, Serialize)]
pub struct VisitorResponse {
    pub id: Uuid,
    pub name: String,
    pub email: Option<String>,
    pub phone: Option<String>,
    pub organization: Option<String>,
    pub purpose: String,
    pub purpose_category: Option<String>,
    pub meet_with_id: Option<Uuid>,
    pub meet_with_name: Option<String>,
    pub visit_date: NaiveDate,
    pub check_in_time: NaiveDateTime,
    pub check_out_time: Option<NaiveDateTime>,
    pub status: String,
    pub remarks: Option<String>,
    pub created_at: NaiveDateTime,
}

#[derive(Debug, Serialize)]
pub struct VisitorStats {
    pub today_visitors: i64,
    pub current_visitors: i64,
    pub weekly_visitors: i64,
    pub monthly_visitors: i64,
}
