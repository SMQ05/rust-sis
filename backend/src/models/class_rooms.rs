use serde::{Deserialize, Serialize};
use sqlx::FromRow;
use uuid::Uuid;
use chrono::{NaiveDate, NaiveDateTime, NaiveTime};
use bigdecimal::BigDecimal as Decimal;

#[derive(Debug, Serialize, Deserialize, FromRow, Clone)]
pub struct Building {
    pub id: Uuid,
    pub school_id: Uuid,
    pub building_name: String,
    pub building_code: Option<String>,
    pub description: Option<String>,
    pub floors: i32,
    pub address: Option<String>,
    pub is_active: bool,
    pub created_at: NaiveDateTime,
    pub updated_at: NaiveDateTime,
}

#[derive(Debug, Serialize, Deserialize, FromRow, Clone)]
pub struct ClassRoom {
    pub id: Uuid,
    pub school_id: Uuid,
    pub room_name: String,
    pub room_number: String,
    pub building_id: Option<Uuid>,
    pub floor: i32,
    pub capacity: i32,
    pub room_type: String,
    pub has_projector: bool,
    pub has_smart_board: bool,
    pub has_ac: bool,
    pub has_internet: bool,
    pub has_audio_system: bool,
    pub has_whiteboard: bool,
    pub length: Option<Decimal>,
    pub width: Option<Decimal>,
    pub area: Option<Decimal>,
    pub status: String,
    pub description: Option<String>,
    pub created_at: NaiveDateTime,
    pub updated_at: NaiveDateTime,
}

#[derive(Debug, Serialize, Deserialize, FromRow, Clone)]
pub struct RoomAllocation {
    pub id: Uuid,
    pub school_id: Uuid,
    pub academic_year_id: Uuid,
    pub class_id: Uuid,
    pub section_id: Uuid,
    pub room_id: Uuid,
    pub is_primary: bool,
    pub effective_from: NaiveDate,
    pub effective_to: Option<NaiveDate>,
    pub notes: Option<String>,
    pub created_by: Uuid,
    pub created_at: NaiveDateTime,
    pub updated_at: NaiveDateTime,
}

#[derive(Debug, Serialize, Deserialize, FromRow, Clone)]
pub struct RoomBooking {
    pub id: Uuid,
    pub school_id: Uuid,
    pub room_id: Uuid,
    pub booking_date: NaiveDate,
    pub start_time: NaiveTime,
    pub end_time: NaiveTime,
    pub purpose: String,
    pub description: Option<String>,
    pub booked_by: Uuid,
    pub booked_for_type: Option<String>,
    pub booked_for_id: Option<Uuid>,
    pub status: String,
    pub approved_by: Option<Uuid>,
    pub approved_at: Option<NaiveDateTime>,
    pub rejection_reason: Option<String>,
    pub created_at: NaiveDateTime,
    pub updated_at: NaiveDateTime,
}

#[derive(Debug, Serialize, Deserialize, FromRow, Clone)]
pub struct RoomMaintenance {
    pub id: Uuid,
    pub school_id: Uuid,
    pub room_id: Uuid,
    pub maintenance_type: String,
    pub description: String,
    pub start_date: NaiveDate,
    pub end_date: Option<NaiveDate>,
    pub status: String,
    pub cost: Option<Decimal>,
    pub vendor_name: Option<String>,
    pub vendor_contact: Option<String>,
    pub notes: Option<String>,
    pub created_by: Uuid,
    pub created_at: NaiveDateTime,
    pub updated_at: NaiveDateTime,
}

// Request DTOs
#[derive(Debug, Deserialize)]
pub struct CreateBuildingRequest {
    pub building_name: String,
    pub building_code: Option<String>,
    pub description: Option<String>,
    pub floors: Option<i32>,
    pub address: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct CreateClassRoomRequest {
    pub room_name: String,
    pub room_number: String,
    pub building_id: Option<Uuid>,
    pub floor: Option<i32>,
    pub capacity: Option<i32>,
    pub room_type: Option<String>,
    pub has_projector: Option<bool>,
    pub has_smart_board: Option<bool>,
    pub has_ac: Option<bool>,
    pub has_internet: Option<bool>,
    pub has_audio_system: Option<bool>,
    pub has_whiteboard: Option<bool>,
    pub length: Option<Decimal>,
    pub width: Option<Decimal>,
    pub description: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct CreateRoomAllocationRequest {
    pub academic_year_id: Uuid,
    pub class_id: Uuid,
    pub section_id: Uuid,
    pub room_id: Uuid,
    pub is_primary: Option<bool>,
    pub effective_from: Option<NaiveDate>,
    pub notes: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct CreateRoomBookingRequest {
    pub room_id: Uuid,
    pub booking_date: NaiveDate,
    pub start_time: NaiveTime,
    pub end_time: NaiveTime,
    pub purpose: String,
    pub description: Option<String>,
    pub booked_for_type: Option<String>,
    pub booked_for_id: Option<Uuid>,
}

// Response DTOs
#[derive(Debug, Serialize)]
pub struct ClassRoomResponse {
    pub id: Uuid,
    pub room_name: String,
    pub room_number: String,
    pub building_id: Option<Uuid>,
    pub building_name: Option<String>,
    pub floor: i32,
    pub capacity: i32,
    pub room_type: String,
    pub has_projector: bool,
    pub has_smart_board: bool,
    pub has_ac: bool,
    pub has_internet: bool,
    pub status: String,
    pub created_at: NaiveDateTime,
}

#[derive(Debug, Serialize)]
pub struct RoomAllocationResponse {
    pub id: Uuid,
    pub class_id: Uuid,
    pub class_name: String,
    pub section_id: Uuid,
    pub section_name: String,
    pub room_id: Uuid,
    pub room_name: String,
    pub room_number: String,
    pub is_primary: bool,
    pub effective_from: NaiveDate,
    pub effective_to: Option<NaiveDate>,
    pub created_at: NaiveDateTime,
}

#[derive(Debug, Serialize)]
pub struct RoomStats {
    pub total_rooms: i64,
    pub available_rooms: i64,
    pub occupied_rooms: i64,
    pub under_maintenance: i64,
    pub total_capacity: i64,
}
