//! Hostel Management Handlers

use axum::{
    extract::{Path, Query, State},
    http::StatusCode,
    Extension, Json,
};
use chrono::{NaiveDate, NaiveDateTime, NaiveTime};
use serde::{Deserialize, Serialize};
use sqlx::{FromRow, Row};
use std::sync::Arc;
use uuid::Uuid;

use crate::middleware::auth::AuthUser;
use crate::AppState;

// ============================================================================
// Building Models
// ============================================================================

#[derive(Debug, Serialize, Deserialize, FromRow)]
pub struct HostelBuilding {
    pub id: Uuid,
    pub tenant_id: Uuid,
    pub name: String,
    pub code: String,
    pub address: Option<String>,
    pub floors: i32,
    pub warden_id: Option<Uuid>,
    pub contact_phone: Option<String>,
    pub status: String,
    pub created_at: NaiveDateTime,
}

#[derive(Debug, Deserialize)]
pub struct CreateBuildingRequest {
    pub name: String,
    pub code: String,
    pub address: Option<String>,
    pub floors: i32,
    pub warden_id: Option<Uuid>,
    pub contact_phone: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct UpdateBuildingRequest {
    pub name: Option<String>,
    pub address: Option<String>,
    pub floors: Option<i32>,
    pub warden_id: Option<Uuid>,
    pub contact_phone: Option<String>,
    pub status: Option<String>,
}

// ============================================================================
// Room Type Models
// ============================================================================

#[derive(Debug, Serialize, Deserialize, FromRow)]
pub struct RoomType {
    pub id: Uuid,
    pub tenant_id: Uuid,
    pub name: String,
    pub code: String,
    pub description: Option<String>,
    pub capacity: i32,
    pub base_rent: Option<bigdecimal::BigDecimal>,
    pub amenities: Option<serde_json::Value>,
    pub created_at: NaiveDateTime,
}

#[derive(Debug, Deserialize)]
pub struct CreateRoomTypeRequest {
    pub name: String,
    pub code: String,
    pub description: Option<String>,
    pub capacity: i32,
    pub base_rent: Option<f64>,
    pub amenities: Option<Vec<String>>,
}

#[derive(Debug, Deserialize)]
pub struct UpdateRoomTypeRequest {
    pub name: Option<String>,
    pub description: Option<String>,
    pub capacity: Option<i32>,
    pub base_rent: Option<f64>,
    pub amenities: Option<Vec<String>>,
}

// ============================================================================
// Room Models
// ============================================================================

#[derive(Debug, Serialize, Deserialize, FromRow)]
pub struct HostelRoom {
    pub id: Uuid,
    pub tenant_id: Uuid,
    pub building_id: Uuid,
    pub room_type_id: Uuid,
    pub room_number: String,
    pub floor: i32,
    pub bed_count: i32,
    pub occupied_beds: i32,
    pub status: String,
    pub created_at: NaiveDateTime,
}

#[derive(Debug, Serialize, FromRow)]
pub struct HostelRoomDetail {
    pub id: Uuid,
    pub building_id: Uuid,
    pub building_name: String,
    pub room_type_id: Uuid,
    pub room_type_name: String,
    pub room_number: String,
    pub floor: i32,
    pub bed_count: i32,
    pub occupied_beds: i32,
    pub status: String,
    pub base_rent: Option<bigdecimal::BigDecimal>,
}

#[derive(Debug, Deserialize)]
pub struct CreateRoomRequest {
    pub building_id: Uuid,
    pub room_type_id: Uuid,
    pub room_number: String,
    pub floor: i32,
    pub bed_count: i32,
}

#[derive(Debug, Deserialize)]
pub struct UpdateRoomRequest {
    pub room_type_id: Option<Uuid>,
    pub bed_count: Option<i32>,
    pub status: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct RoomFilter {
    pub building_id: Option<Uuid>,
    pub floor: Option<i32>,
    pub status: Option<String>,
    pub available_only: Option<bool>,
}

// ============================================================================
// Allocation Models
// ============================================================================

#[derive(Debug, Serialize, Deserialize, FromRow)]
pub struct RoomAllocation {
    pub id: Uuid,
    pub tenant_id: Uuid,
    pub student_id: Uuid,
    pub room_id: Uuid,
    pub bed_number: Option<i32>,
    pub allocation_date: NaiveDate,
    pub expected_checkout: Option<NaiveDate>,
    pub actual_checkout: Option<NaiveDate>,
    pub status: String,
    pub created_at: NaiveDateTime,
}

#[derive(Debug, Serialize, FromRow)]
pub struct AllocationDetail {
    pub id: Uuid,
    pub student_id: Uuid,
    pub student_name: String,
    pub admission_number: String,
    pub room_id: Uuid,
    pub room_number: String,
    pub building_name: String,
    pub bed_number: Option<i32>,
    pub allocation_date: NaiveDate,
    pub expected_checkout: Option<NaiveDate>,
    pub actual_checkout: Option<NaiveDate>,
    pub status: String,
}

#[derive(Debug, Deserialize)]
pub struct AllocateStudentRequest {
    pub student_id: Uuid,
    pub room_id: Uuid,
    pub bed_number: Option<i32>,
    pub expected_checkout: Option<NaiveDate>,
}

#[derive(Debug, Deserialize)]
pub struct CheckoutRequest {
    pub checkout_date: Option<NaiveDate>,
    pub reason: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct TransferRequest {
    pub new_room_id: Uuid,
    pub new_bed_number: Option<i32>,
    pub transfer_date: NaiveDate,
    pub reason: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct AllocationFilter {
    pub room_id: Option<Uuid>,
    pub student_id: Option<Uuid>,
    pub status: Option<String>,
}

// ============================================================================
// Fee Models
// ============================================================================

#[derive(Debug, Serialize, Deserialize, FromRow)]
pub struct HostelFee {
    pub id: Uuid,
    pub tenant_id: Uuid,
    pub student_id: Uuid,
    pub allocation_id: Uuid,
    pub fee_type: String,
    pub amount: bigdecimal::BigDecimal,
    pub due_date: NaiveDate,
    pub paid_amount: Option<bigdecimal::BigDecimal>,
    pub paid_date: Option<NaiveDate>,
    pub status: String,
    pub created_at: NaiveDateTime,
}

#[derive(Debug, Serialize, FromRow)]
pub struct HostelFeeDetail {
    pub id: Uuid,
    pub student_id: Uuid,
    pub student_name: String,
    pub admission_number: String,
    pub room_number: String,
    pub fee_type: String,
    pub amount: bigdecimal::BigDecimal,
    pub due_date: NaiveDate,
    pub paid_amount: Option<bigdecimal::BigDecimal>,
    pub paid_date: Option<NaiveDate>,
    pub status: String,
}

#[derive(Debug, Deserialize)]
pub struct RecordPaymentRequest {
    pub fee_id: Uuid,
    pub amount: f64,
    pub payment_date: Option<NaiveDate>,
    pub payment_method: String,
    pub reference_number: Option<String>,
    pub notes: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct FeeFilter {
    pub student_id: Option<Uuid>,
    pub status: Option<String>,
    pub fee_type: Option<String>,
}

// ============================================================================
// Visitor Models
// ============================================================================

#[derive(Debug, Serialize, Deserialize, FromRow)]
pub struct Visitor {
    pub id: Uuid,
    pub tenant_id: Uuid,
    pub student_id: Uuid,
    pub visitor_name: String,
    pub visitor_phone: Option<String>,
    pub relation: String,
    pub visit_purpose: Option<String>,
    pub check_in_time: NaiveDateTime,
    pub check_out_time: Option<NaiveDateTime>,
    pub id_proof_type: Option<String>,
    pub id_proof_number: Option<String>,
    pub approved_by: Option<Uuid>,
    pub status: String,
}

#[derive(Debug, Serialize, FromRow)]
pub struct VisitorDetail {
    pub id: Uuid,
    pub student_id: Uuid,
    pub student_name: String,
    pub room_number: String,
    pub visitor_name: String,
    pub visitor_phone: Option<String>,
    pub relation: String,
    pub visit_purpose: Option<String>,
    pub check_in_time: NaiveDateTime,
    pub check_out_time: Option<NaiveDateTime>,
    pub status: String,
}

#[derive(Debug, Deserialize)]
pub struct VisitorCheckInRequest {
    pub student_id: Uuid,
    pub visitor_name: String,
    pub visitor_phone: Option<String>,
    pub relation: String,
    pub visit_purpose: Option<String>,
    pub id_proof_type: Option<String>,
    pub id_proof_number: Option<String>,
}

// ============================================================================
// Leave Request Models
// ============================================================================

#[derive(Debug, Serialize, Deserialize, FromRow)]
pub struct LeaveRequest {
    pub id: Uuid,
    pub tenant_id: Uuid,
    pub student_id: Uuid,
    pub leave_type: String,
    pub from_date: NaiveDate,
    pub to_date: NaiveDate,
    pub reason: String,
    pub destination: Option<String>,
    pub contact_while_away: Option<String>,
    pub status: String,
    pub approved_by: Option<Uuid>,
    pub approved_at: Option<NaiveDateTime>,
    pub remarks: Option<String>,
    pub created_at: NaiveDateTime,
}

#[derive(Debug, Serialize, FromRow)]
pub struct LeaveRequestDetail {
    pub id: Uuid,
    pub student_id: Uuid,
    pub student_name: String,
    pub room_number: String,
    pub leave_type: String,
    pub from_date: NaiveDate,
    pub to_date: NaiveDate,
    pub reason: String,
    pub destination: Option<String>,
    pub contact_while_away: Option<String>,
    pub status: String,
    pub approved_by_name: Option<String>,
    pub approved_at: Option<NaiveDateTime>,
    pub remarks: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct SubmitLeaveRequest {
    pub student_id: Uuid,
    pub leave_type: String,
    pub from_date: NaiveDate,
    pub to_date: NaiveDate,
    pub reason: String,
    pub destination: Option<String>,
    pub contact_while_away: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct ApproveLeaveRequest {
    pub approved: bool,
    pub remarks: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct LeaveFilter {
    pub student_id: Option<Uuid>,
    pub status: Option<String>,
    pub from_date: Option<NaiveDate>,
    pub to_date: Option<NaiveDate>,
}

// ============================================================================
// Attendance Models
// ============================================================================

#[derive(Debug, Serialize, Deserialize, FromRow)]
pub struct HostelAttendance {
    pub id: Uuid,
    pub tenant_id: Uuid,
    pub student_id: Uuid,
    pub date: NaiveDate,
    pub status: String,
    pub check_in_time: Option<NaiveTime>,
    pub check_out_time: Option<NaiveTime>,
    pub marked_by: Uuid,
    pub notes: Option<String>,
    pub created_at: NaiveDateTime,
}

#[derive(Debug, Serialize, FromRow)]
pub struct AttendanceDetail {
    pub id: Uuid,
    pub student_id: Uuid,
    pub student_name: String,
    pub room_number: String,
    pub date: NaiveDate,
    pub status: String,
    pub check_in_time: Option<NaiveTime>,
    pub check_out_time: Option<NaiveTime>,
    pub marked_by_name: String,
    pub notes: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct MarkAttendanceRequest {
    pub student_id: Uuid,
    pub date: NaiveDate,
    pub status: String,
    pub check_in_time: Option<String>,
    pub check_out_time: Option<String>,
    pub notes: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct AttendanceFilter {
    pub student_id: Option<Uuid>,
    pub date: Option<NaiveDate>,
    pub from_date: Option<NaiveDate>,
    pub to_date: Option<NaiveDate>,
    pub status: Option<String>,
}

#[derive(Debug, Serialize)]
pub struct AttendanceSummary {
    pub total_students: i64,
    pub present: i64,
    pub absent: i64,
    pub on_leave: i64,
    pub not_marked: i64,
}

// ============================================================================
// Complaint Models
// ============================================================================

#[derive(Debug, Serialize, Deserialize, FromRow)]
pub struct HostelComplaint {
    pub id: Uuid,
    pub tenant_id: Uuid,
    pub student_id: Uuid,
    pub room_id: Option<Uuid>,
    pub category: String,
    pub subject: String,
    pub description: String,
    pub priority: String,
    pub status: String,
    pub assigned_to: Option<Uuid>,
    pub resolved_at: Option<NaiveDateTime>,
    pub resolution_notes: Option<String>,
    pub created_at: NaiveDateTime,
}

#[derive(Debug, Serialize, FromRow)]
pub struct ComplaintDetail {
    pub id: Uuid,
    pub student_id: Uuid,
    pub student_name: String,
    pub room_number: Option<String>,
    pub category: String,
    pub subject: String,
    pub description: String,
    pub priority: String,
    pub status: String,
    pub assigned_to: Option<Uuid>,
    pub assigned_to_name: Option<String>,
    pub resolved_at: Option<NaiveDateTime>,
    pub resolution_notes: Option<String>,
    pub created_at: NaiveDateTime,
}

#[derive(Debug, Deserialize)]
pub struct SubmitComplaintRequest {
    pub student_id: Uuid,
    pub room_id: Option<Uuid>,
    pub category: String,
    pub subject: String,
    pub description: String,
    pub priority: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct AssignComplaintRequest {
    pub assigned_to: Uuid,
}

#[derive(Debug, Deserialize)]
pub struct ResolveComplaintRequest {
    pub resolution_notes: String,
}

#[derive(Debug, Deserialize)]
pub struct ComplaintFilter {
    pub student_id: Option<Uuid>,
    pub category: Option<String>,
    pub priority: Option<String>,
    pub status: Option<String>,
    pub assigned_to: Option<Uuid>,
}

// ============================================================================
// Building Handlers
// ============================================================================

/// List all hostel buildings
pub async fn list_buildings(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
) -> Result<Json<Vec<HostelBuilding>>, StatusCode> {
    let tenant_id = parse_tenant_id(&auth)?;

    let buildings = sqlx::query_as::<_, HostelBuilding>(
        "SELECT * FROM hostel_buildings WHERE tenant_id = $1 ORDER BY name"
    )
    .bind(tenant_id)
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(buildings))
}

/// Create a new hostel building
pub async fn create_building(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(req): Json<CreateBuildingRequest>,
) -> Result<Json<HostelBuilding>, StatusCode> {
    let tenant_id = parse_tenant_id(&auth)?;

    let building = sqlx::query_as::<_, HostelBuilding>(
        r#"INSERT INTO hostel_buildings (tenant_id, name, code, address, floors, warden_id, contact_phone, status)
           VALUES ($1, $2, $3, $4, $5, $6, $7, 'active')
           RETURNING *"#
    )
    .bind(tenant_id)
    .bind(&req.name)
    .bind(&req.code)
    .bind(&req.address)
    .bind(req.floors)
    .bind(req.warden_id)
    .bind(&req.contact_phone)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(building))
}

/// Update a hostel building
pub async fn update_building(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
    Json(req): Json<UpdateBuildingRequest>,
) -> Result<Json<HostelBuilding>, StatusCode> {
    let tenant_id = parse_tenant_id(&auth)?;

    let building = sqlx::query_as::<_, HostelBuilding>(
        r#"UPDATE hostel_buildings SET
           name = COALESCE($1, name),
           address = COALESCE($2, address),
           floors = COALESCE($3, floors),
           warden_id = COALESCE($4, warden_id),
           contact_phone = COALESCE($5, contact_phone),
           status = COALESCE($6, status)
           WHERE id = $7 AND tenant_id = $8
           RETURNING *"#
    )
    .bind(req.name)
    .bind(req.address)
    .bind(req.floors)
    .bind(req.warden_id)
    .bind(req.contact_phone)
    .bind(req.status)
    .bind(id)
    .bind(tenant_id)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(building))
}

/// Delete a hostel building
pub async fn delete_building(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let tenant_id = parse_tenant_id(&auth)?;

    sqlx::query("DELETE FROM hostel_buildings WHERE id = $1 AND tenant_id = $2")
        .bind(id)
        .bind(tenant_id)
        .execute(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(serde_json::json!({"message": "Building deleted"})))
}

// ============================================================================
// Room Type Handlers
// ============================================================================

/// List all room types
pub async fn list_room_types(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
) -> Result<Json<Vec<RoomType>>, StatusCode> {
    let tenant_id = parse_tenant_id(&auth)?;

    let types = sqlx::query_as::<_, RoomType>(
        "SELECT * FROM hostel_room_types WHERE tenant_id = $1 ORDER BY name"
    )
    .bind(tenant_id)
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(types))
}

/// Create a new room type
pub async fn create_room_type(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(req): Json<CreateRoomTypeRequest>,
) -> Result<Json<RoomType>, StatusCode> {
    let tenant_id = parse_tenant_id(&auth)?;

    let amenities_json = req.amenities.map(|a| serde_json::json!(a));

    let room_type = sqlx::query_as::<_, RoomType>(
        r#"INSERT INTO hostel_room_types (tenant_id, name, code, description, capacity, base_rent, amenities)
           VALUES ($1, $2, $3, $4, $5, $6, $7)
           RETURNING *"#
    )
    .bind(tenant_id)
    .bind(&req.name)
    .bind(&req.code)
    .bind(&req.description)
    .bind(req.capacity)
    .bind(req.base_rent)
    .bind(amenities_json)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(room_type))
}

/// Update a room type
pub async fn update_room_type(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
    Json(req): Json<UpdateRoomTypeRequest>,
) -> Result<Json<RoomType>, StatusCode> {
    let tenant_id = parse_tenant_id(&auth)?;

    let amenities_json = req.amenities.map(|a| serde_json::json!(a));

    let room_type = sqlx::query_as::<_, RoomType>(
        r#"UPDATE hostel_room_types SET
           name = COALESCE($1, name),
           description = COALESCE($2, description),
           capacity = COALESCE($3, capacity),
           base_rent = COALESCE($4, base_rent),
           amenities = COALESCE($5, amenities)
           WHERE id = $6 AND tenant_id = $7
           RETURNING *"#
    )
    .bind(req.name)
    .bind(req.description)
    .bind(req.capacity)
    .bind(req.base_rent)
    .bind(amenities_json)
    .bind(id)
    .bind(tenant_id)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(room_type))
}

// ============================================================================
// Room Handlers
// ============================================================================

/// List rooms by building with filters
pub async fn list_rooms(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Query(filter): Query<RoomFilter>,
) -> Result<Json<Vec<HostelRoomDetail>>, StatusCode> {
    let tenant_id = parse_tenant_id(&auth)?;

    let rooms = sqlx::query_as::<_, HostelRoomDetail>(
        r#"SELECT 
           r.id, r.building_id, b.name as building_name, 
           r.room_type_id, rt.name as room_type_name,
           r.room_number, r.floor, r.bed_count, r.occupied_beds, r.status,
           rt.base_rent
           FROM hostel_rooms r
           JOIN hostel_buildings b ON r.building_id = b.id
           JOIN hostel_room_types rt ON r.room_type_id = rt.id
           WHERE r.tenant_id = $1
           AND ($2::uuid IS NULL OR r.building_id = $2)
           AND ($3::int IS NULL OR r.floor = $3)
           AND ($4::text IS NULL OR r.status = $4)
           AND ($5::bool IS NULL OR ($5 = true AND r.occupied_beds < r.bed_count))
           ORDER BY b.name, r.room_number"#
    )
    .bind(tenant_id)
    .bind(filter.building_id)
    .bind(filter.floor)
    .bind(filter.status)
    .bind(filter.available_only)
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(rooms))
}

/// Create a new room
pub async fn create_room(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(req): Json<CreateRoomRequest>,
) -> Result<Json<HostelRoom>, StatusCode> {
    let tenant_id = parse_tenant_id(&auth)?;

    let room = sqlx::query_as::<_, HostelRoom>(
        r#"INSERT INTO hostel_rooms (tenant_id, building_id, room_type_id, room_number, floor, bed_count, occupied_beds, status)
           VALUES ($1, $2, $3, $4, $5, $6, 0, 'available')
           RETURNING *"#
    )
    .bind(tenant_id)
    .bind(req.building_id)
    .bind(req.room_type_id)
    .bind(&req.room_number)
    .bind(req.floor)
    .bind(req.bed_count)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(room))
}

/// Update a room
pub async fn update_room(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
    Json(req): Json<UpdateRoomRequest>,
) -> Result<Json<HostelRoom>, StatusCode> {
    let tenant_id = parse_tenant_id(&auth)?;

    let room = sqlx::query_as::<_, HostelRoom>(
        r#"UPDATE hostel_rooms SET
           room_type_id = COALESCE($1, room_type_id),
           bed_count = COALESCE($2, bed_count),
           status = COALESCE($3, status)
           WHERE id = $4 AND tenant_id = $5
           RETURNING *"#
    )
    .bind(req.room_type_id)
    .bind(req.bed_count)
    .bind(req.status)
    .bind(id)
    .bind(tenant_id)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(room))
}

/// Get room availability summary
pub async fn get_room_availability(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let tenant_id = parse_tenant_id(&auth)?;

    let row = sqlx::query(
        r#"SELECT 
           COUNT(*) as total_rooms,
           COALESCE(SUM(bed_count), 0) as total_beds,
           COALESCE(SUM(occupied_beds), 0) as occupied_beds,
           COALESCE(SUM(bed_count - occupied_beds), 0) as available_beds
           FROM hostel_rooms
           WHERE tenant_id = $1"#
    )
    .bind(tenant_id)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    let total_rooms: i64 = row.try_get("total_rooms").unwrap_or(0);
    let total_beds: i64 = row.try_get("total_beds").unwrap_or(0);
    let occupied_beds: i64 = row.try_get("occupied_beds").unwrap_or(0);
    let available_beds: i64 = row.try_get("available_beds").unwrap_or(0);

    Ok(Json(serde_json::json!({
        "total_rooms": total_rooms,
        "total_beds": total_beds,
        "occupied_beds": occupied_beds,
        "available_beds": available_beds,
    })))
}

// ============================================================================
// Allocation Handlers
// ============================================================================

/// List room allocations
pub async fn list_allocations(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Query(filter): Query<AllocationFilter>,
) -> Result<Json<Vec<AllocationDetail>>, StatusCode> {
    let tenant_id = parse_tenant_id(&auth)?;

    let allocations = sqlx::query_as::<_, AllocationDetail>(
        r#"SELECT 
           a.id, a.student_id, s.full_name as student_name, s.admission_number,
           a.room_id, r.room_number, b.name as building_name,
           a.bed_number, a.allocation_date, a.expected_checkout, a.actual_checkout, a.status
           FROM hostel_allocations a
           JOIN students s ON a.student_id = s.id
           JOIN hostel_rooms r ON a.room_id = r.id
           JOIN hostel_buildings b ON r.building_id = b.id
           WHERE a.tenant_id = $1
           AND ($2::uuid IS NULL OR a.room_id = $2)
           AND ($3::uuid IS NULL OR a.student_id = $3)
           AND ($4::text IS NULL OR a.status = $4)
           ORDER BY a.allocation_date DESC"#
    )
    .bind(tenant_id)
    .bind(filter.room_id)
    .bind(filter.student_id)
    .bind(filter.status)
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(allocations))
}

/// Allocate student to room
pub async fn allocate_student(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(req): Json<AllocateStudentRequest>,
) -> Result<Json<RoomAllocation>, StatusCode> {
    let tenant_id = parse_tenant_id(&auth)?;

    // Check room availability
    let row = sqlx::query(
        "SELECT bed_count, occupied_beds FROM hostel_rooms WHERE id = $1 AND tenant_id = $2"
    )
    .bind(req.room_id)
    .bind(tenant_id)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::NOT_FOUND)?;

    let bed_count: i32 = row.try_get("bed_count").unwrap_or(0);
    let occupied_beds: i32 = row.try_get("occupied_beds").unwrap_or(0);

    if occupied_beds >= bed_count {
        return Err(StatusCode::CONFLICT);
    }

    let allocation = sqlx::query_as::<_, RoomAllocation>(
        r#"INSERT INTO hostel_allocations (tenant_id, student_id, room_id, bed_number, allocation_date, expected_checkout, status)
           VALUES ($1, $2, $3, $4, CURRENT_DATE, $5, 'active')
           RETURNING *"#
    )
    .bind(tenant_id)
    .bind(req.student_id)
    .bind(req.room_id)
    .bind(req.bed_number)
    .bind(req.expected_checkout)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    // Update room occupancy
    sqlx::query("UPDATE hostel_rooms SET occupied_beds = occupied_beds + 1 WHERE id = $1")
        .bind(req.room_id)
        .execute(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(allocation))
}

/// Checkout student from room
pub async fn checkout_student(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
    Json(req): Json<CheckoutRequest>,
) -> Result<Json<RoomAllocation>, StatusCode> {
    let tenant_id = parse_tenant_id(&auth)?;
    let checkout_date = req.checkout_date.unwrap_or_else(|| chrono::Local::now().naive_local().date());

    let allocation = sqlx::query_as::<_, RoomAllocation>(
        r#"UPDATE hostel_allocations SET
           actual_checkout = $1,
           status = 'checked_out'
           WHERE id = $2 AND tenant_id = $3 AND status = 'active'
           RETURNING *"#
    )
    .bind(checkout_date)
    .bind(id)
    .bind(tenant_id)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    // Update room occupancy
    sqlx::query("UPDATE hostel_rooms SET occupied_beds = occupied_beds - 1 WHERE id = $1")
        .bind(allocation.room_id)
        .execute(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(allocation))
}

/// Transfer student to another room
pub async fn transfer_student(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
    Json(req): Json<TransferRequest>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let tenant_id = parse_tenant_id(&auth)?;

    // Get current allocation
    let current_row = sqlx::query(
        "SELECT room_id, student_id FROM hostel_allocations WHERE id = $1 AND tenant_id = $2 AND status = 'active'"
    )
    .bind(id)
    .bind(tenant_id)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::NOT_FOUND)?;

    let current_room_id: Uuid = current_row.try_get("room_id").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    let student_id: Uuid = current_row.try_get("student_id").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    // Check new room availability
    let room_row = sqlx::query(
        "SELECT bed_count, occupied_beds FROM hostel_rooms WHERE id = $1 AND tenant_id = $2"
    )
    .bind(req.new_room_id)
    .bind(tenant_id)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::NOT_FOUND)?;

    let bed_count: i32 = room_row.try_get("bed_count").unwrap_or(0);
    let occupied_beds: i32 = room_row.try_get("occupied_beds").unwrap_or(0);

    if occupied_beds >= bed_count {
        return Err(StatusCode::CONFLICT);
    }

    // Checkout from current room
    sqlx::query(
        "UPDATE hostel_allocations SET actual_checkout = $1, status = 'transferred' WHERE id = $2"
    )
    .bind(req.transfer_date)
    .bind(id)
    .execute(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    // Decrement old room occupancy
    sqlx::query("UPDATE hostel_rooms SET occupied_beds = occupied_beds - 1 WHERE id = $1")
        .bind(current_room_id)
        .execute(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    // Create new allocation
    sqlx::query(
        r#"INSERT INTO hostel_allocations (tenant_id, student_id, room_id, bed_number, allocation_date, status)
           VALUES ($1, $2, $3, $4, $5, 'active')"#
    )
    .bind(tenant_id)
    .bind(student_id)
    .bind(req.new_room_id)
    .bind(req.new_bed_number)
    .bind(req.transfer_date)
    .execute(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    // Increment new room occupancy
    sqlx::query("UPDATE hostel_rooms SET occupied_beds = occupied_beds + 1 WHERE id = $1")
        .bind(req.new_room_id)
        .execute(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(serde_json::json!({"message": "Student transferred successfully"})))
}

// ============================================================================
// Fee Handlers
// ============================================================================

/// List hostel fees
pub async fn list_hostel_fees(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Query(filter): Query<FeeFilter>,
) -> Result<Json<Vec<HostelFeeDetail>>, StatusCode> {
    let tenant_id = parse_tenant_id(&auth)?;

    let fees = sqlx::query_as::<_, HostelFeeDetail>(
        r#"SELECT 
           f.id, f.student_id, s.full_name as student_name, s.admission_number,
           r.room_number, f.fee_type, f.amount, f.due_date, f.paid_amount, f.paid_date, f.status
           FROM hostel_fees f
           JOIN students s ON f.student_id = s.id
           JOIN hostel_allocations a ON f.allocation_id = a.id
           JOIN hostel_rooms r ON a.room_id = r.id
           WHERE f.tenant_id = $1
           AND ($2::uuid IS NULL OR f.student_id = $2)
           AND ($3::text IS NULL OR f.status = $3)
           AND ($4::text IS NULL OR f.fee_type = $4)
           ORDER BY f.due_date DESC"#
    )
    .bind(tenant_id)
    .bind(filter.student_id)
    .bind(filter.status)
    .bind(filter.fee_type)
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(fees))
}

/// Record payment for hostel fee
pub async fn record_payment(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(req): Json<RecordPaymentRequest>,
) -> Result<Json<HostelFee>, StatusCode> {
    let tenant_id = parse_tenant_id(&auth)?;
    let payment_date = req.payment_date.unwrap_or_else(|| chrono::Local::now().naive_local().date());
    let amount_decimal = bigdecimal::BigDecimal::try_from(req.amount).unwrap_or_default();

    let fee = sqlx::query_as::<_, HostelFee>(
        r#"UPDATE hostel_fees SET
           paid_amount = COALESCE(paid_amount, 0) + $1,
           paid_date = $2,
           status = CASE WHEN (COALESCE(paid_amount, 0) + $1) >= amount THEN 'paid' ELSE 'partial' END
           WHERE id = $3 AND tenant_id = $4
           RETURNING *"#
    )
    .bind(&amount_decimal)
    .bind(payment_date)
    .bind(req.fee_id)
    .bind(tenant_id)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(fee))
}

/// Get pending fees summary
pub async fn get_pending_fees(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let tenant_id = parse_tenant_id(&auth)?;

    let row = sqlx::query(
        r#"SELECT 
           COUNT(*) as pending_count,
           COALESCE(SUM(amount - COALESCE(paid_amount, 0)), 0) as total_pending
           FROM hostel_fees
           WHERE tenant_id = $1 AND status IN ('pending', 'partial', 'overdue')"#
    )
    .bind(tenant_id)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    let pending_count: i64 = row.try_get("pending_count").unwrap_or(0);
    let total_pending: bigdecimal::BigDecimal = row.try_get("total_pending").unwrap_or_default();

    Ok(Json(serde_json::json!({
        "pending_count": pending_count,
        "total_pending": total_pending,
    })))
}

// ============================================================================
// Visitor Handlers
// ============================================================================

/// List visitors by student
pub async fn list_visitors(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(student_id): Path<Uuid>,
) -> Result<Json<Vec<VisitorDetail>>, StatusCode> {
    let tenant_id = parse_tenant_id(&auth)?;

    let visitors = sqlx::query_as::<_, VisitorDetail>(
        r#"SELECT 
           v.id, v.student_id, s.full_name as student_name,
           r.room_number, v.visitor_name, v.visitor_phone, v.relation,
           v.visit_purpose, v.check_in_time, v.check_out_time, v.status
           FROM hostel_visitors v
           JOIN students s ON v.student_id = s.id
           JOIN hostel_allocations a ON s.id = a.student_id AND a.status = 'active'
           JOIN hostel_rooms r ON a.room_id = r.id
           WHERE v.tenant_id = $1 AND v.student_id = $2
           ORDER BY v.check_in_time DESC"#
    )
    .bind(tenant_id)
    .bind(student_id)
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(visitors))
}

/// Visitor check-in
pub async fn visitor_checkin(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(req): Json<VisitorCheckInRequest>,
) -> Result<Json<Visitor>, StatusCode> {
    let tenant_id = parse_tenant_id(&auth)?;
    let approved_by = parse_user_id(&auth)?;

    let visitor = sqlx::query_as::<_, Visitor>(
        r#"INSERT INTO hostel_visitors (tenant_id, student_id, visitor_name, visitor_phone, relation, 
           visit_purpose, check_in_time, id_proof_type, id_proof_number, approved_by, status)
           VALUES ($1, $2, $3, $4, $5, $6, NOW(), $7, $8, $9, 'checked_in')
           RETURNING *"#
    )
    .bind(tenant_id)
    .bind(req.student_id)
    .bind(&req.visitor_name)
    .bind(&req.visitor_phone)
    .bind(&req.relation)
    .bind(&req.visit_purpose)
    .bind(&req.id_proof_type)
    .bind(&req.id_proof_number)
    .bind(approved_by)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(visitor))
}

/// Visitor check-out
pub async fn visitor_checkout(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
) -> Result<Json<Visitor>, StatusCode> {
    let tenant_id = parse_tenant_id(&auth)?;

    let visitor = sqlx::query_as::<_, Visitor>(
        r#"UPDATE hostel_visitors SET
           check_out_time = NOW(),
           status = 'checked_out'
           WHERE id = $1 AND tenant_id = $2 AND status = 'checked_in'
           RETURNING *"#
    )
    .bind(id)
    .bind(tenant_id)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(visitor))
}

// ============================================================================
// Leave Request Handlers
// ============================================================================

/// List leave requests
pub async fn list_leave_requests(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Query(filter): Query<LeaveFilter>,
) -> Result<Json<Vec<LeaveRequestDetail>>, StatusCode> {
    let tenant_id = parse_tenant_id(&auth)?;

    let leaves = sqlx::query_as::<_, LeaveRequestDetail>(
        r#"SELECT 
           l.id, l.student_id, s.full_name as student_name,
           r.room_number, l.leave_type, l.from_date, l.to_date, l.reason,
           l.destination, l.contact_while_away, l.status,
           COALESCE(st.full_name, st.first_name || ' ' || st.last_name) as approved_by_name,
           l.approved_at, l.remarks
           FROM hostel_leave_requests l
           JOIN students s ON l.student_id = s.id
           LEFT JOIN hostel_allocations a ON s.id = a.student_id AND a.status = 'active'
           LEFT JOIN hostel_rooms r ON a.room_id = r.id
           LEFT JOIN staff st ON l.approved_by = st.id
           WHERE l.tenant_id = $1
           AND ($2::uuid IS NULL OR l.student_id = $2)
           AND ($3::text IS NULL OR l.status = $3)
           AND ($4::date IS NULL OR l.from_date >= $4)
           AND ($5::date IS NULL OR l.to_date <= $5)
           ORDER BY l.created_at DESC"#
    )
    .bind(tenant_id)
    .bind(filter.student_id)
    .bind(filter.status)
    .bind(filter.from_date)
    .bind(filter.to_date)
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(leaves))
}

/// Submit leave request
pub async fn submit_leave_request(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(req): Json<SubmitLeaveRequest>,
) -> Result<Json<LeaveRequest>, StatusCode> {
    let tenant_id = parse_tenant_id(&auth)?;

    let leave = sqlx::query_as::<_, LeaveRequest>(
        r#"INSERT INTO hostel_leave_requests (tenant_id, student_id, leave_type, from_date, to_date, 
           reason, destination, contact_while_away, status)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'pending')
           RETURNING *"#
    )
    .bind(tenant_id)
    .bind(req.student_id)
    .bind(&req.leave_type)
    .bind(req.from_date)
    .bind(req.to_date)
    .bind(&req.reason)
    .bind(&req.destination)
    .bind(&req.contact_while_away)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(leave))
}

/// Approve or reject leave request
pub async fn approve_leave_request(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
    Json(req): Json<ApproveLeaveRequest>,
) -> Result<Json<LeaveRequest>, StatusCode> {
    let tenant_id = parse_tenant_id(&auth)?;
    let approved_by = parse_user_id(&auth)?;
    let status = if req.approved { "approved" } else { "rejected" };

    let leave = sqlx::query_as::<_, LeaveRequest>(
        r#"UPDATE hostel_leave_requests SET
           status = $1,
           approved_by = $2,
           approved_at = NOW(),
           remarks = COALESCE($3, remarks)
           WHERE id = $4 AND tenant_id = $5 AND status = 'pending'
           RETURNING *"#
    )
    .bind(status)
    .bind(approved_by)
    .bind(&req.remarks)
    .bind(id)
    .bind(tenant_id)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(leave))
}

// ============================================================================
// Attendance Handlers
// ============================================================================

/// List hostel attendance records
pub async fn list_attendance(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Query(filter): Query<AttendanceFilter>,
) -> Result<Json<Vec<AttendanceDetail>>, StatusCode> {
    let tenant_id = parse_tenant_id(&auth)?;

    let records = sqlx::query_as::<_, AttendanceDetail>(
        r#"SELECT 
           a.id, a.student_id, s.full_name as student_name,
           r.room_number, a.date, a.status, a.check_in_time, a.check_out_time,
           COALESCE(st.full_name, st.first_name || ' ' || st.last_name) as marked_by_name,
           a.notes
           FROM hostel_attendance a
           JOIN students s ON a.student_id = s.id
           LEFT JOIN hostel_allocations al ON s.id = al.student_id AND al.status = 'active'
           LEFT JOIN hostel_rooms r ON al.room_id = r.id
           LEFT JOIN staff st ON a.marked_by = st.id
           WHERE a.tenant_id = $1
           AND ($2::uuid IS NULL OR a.student_id = $2)
           AND ($3::date IS NULL OR a.date = $3)
           AND ($4::date IS NULL OR a.date >= $4)
           AND ($5::date IS NULL OR a.date <= $5)
           AND ($6::text IS NULL OR a.status = $6)
           ORDER BY a.date DESC, s.full_name"#
    )
    .bind(tenant_id)
    .bind(filter.student_id)
    .bind(filter.date)
    .bind(filter.from_date)
    .bind(filter.to_date)
    .bind(filter.status)
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(records))
}

/// Mark daily attendance
pub async fn mark_attendance(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(req): Json<MarkAttendanceRequest>,
) -> Result<Json<HostelAttendance>, StatusCode> {
    let tenant_id = parse_tenant_id(&auth)?;
    let marked_by = parse_user_id(&auth)?;

    let check_in = req.check_in_time.and_then(|t| NaiveTime::parse_from_str(&t, "%H:%M").ok());
    let check_out = req.check_out_time.and_then(|t| NaiveTime::parse_from_str(&t, "%H:%M").ok());

    let attendance = sqlx::query_as::<_, HostelAttendance>(
        r#"INSERT INTO hostel_attendance (tenant_id, student_id, date, status, check_in_time, check_out_time, marked_by, notes)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
           ON CONFLICT (tenant_id, student_id, date) DO UPDATE SET
           status = $4,
           check_in_time = $5,
           check_out_time = $6,
           marked_by = $7,
           notes = $8
           RETURNING *"#
    )
    .bind(tenant_id)
    .bind(req.student_id)
    .bind(req.date)
    .bind(&req.status)
    .bind(check_in)
    .bind(check_out)
    .bind(marked_by)
    .bind(&req.notes)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(attendance))
}

/// Get attendance summary for a date
pub async fn get_attendance_summary(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(date): Path<NaiveDate>,
) -> Result<Json<AttendanceSummary>, StatusCode> {
    let tenant_id = parse_tenant_id(&auth)?;

    let row = sqlx::query(
        r#"SELECT 
           (SELECT COUNT(*) FROM hostel_allocations WHERE tenant_id = $1 AND status = 'active') as total,
           COUNT(*) FILTER (WHERE status = 'present') as present,
           COUNT(*) FILTER (WHERE status = 'absent') as absent,
           COUNT(*) FILTER (WHERE status = 'leave') as on_leave
           FROM hostel_attendance
           WHERE tenant_id = $1 AND date = $2"#
    )
    .bind(tenant_id)
    .bind(date)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    let total: i64 = row.try_get("total").unwrap_or(0);
    let present: i64 = row.try_get("present").unwrap_or(0);
    let absent: i64 = row.try_get("absent").unwrap_or(0);
    let on_leave: i64 = row.try_get("on_leave").unwrap_or(0);
    let marked = present + absent + on_leave;

    Ok(Json(AttendanceSummary {
        total_students: total,
        present,
        absent,
        on_leave,
        not_marked: total - marked,
    }))
}

// ============================================================================
// Complaint Handlers
// ============================================================================

/// List hostel complaints
pub async fn list_complaints(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Query(filter): Query<ComplaintFilter>,
) -> Result<Json<Vec<ComplaintDetail>>, StatusCode> {
    let tenant_id = parse_tenant_id(&auth)?;

    let complaints = sqlx::query_as::<_, ComplaintDetail>(
        r#"SELECT 
           c.id, c.student_id, s.full_name as student_name,
           r.room_number, c.category, c.subject, c.description, c.priority, c.status,
           c.assigned_to,
           COALESCE(st.full_name, st.first_name || ' ' || st.last_name) as assigned_to_name,
           c.resolved_at, c.resolution_notes, c.created_at
           FROM hostel_complaints c
           JOIN students s ON c.student_id = s.id
           LEFT JOIN hostel_rooms r ON c.room_id = r.id
           LEFT JOIN staff st ON c.assigned_to = st.id
           WHERE c.tenant_id = $1
           AND ($2::uuid IS NULL OR c.student_id = $2)
           AND ($3::text IS NULL OR c.category = $3)
           AND ($4::text IS NULL OR c.priority = $4)
           AND ($5::text IS NULL OR c.status = $5)
           AND ($6::uuid IS NULL OR c.assigned_to = $6)
           ORDER BY c.created_at DESC"#
    )
    .bind(tenant_id)
    .bind(filter.student_id)
    .bind(filter.category)
    .bind(filter.priority)
    .bind(filter.status)
    .bind(filter.assigned_to)
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(complaints))
}

/// Submit a complaint
pub async fn submit_complaint(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(req): Json<SubmitComplaintRequest>,
) -> Result<Json<HostelComplaint>, StatusCode> {
    let tenant_id = parse_tenant_id(&auth)?;
    let priority = req.priority.unwrap_or_else(|| "medium".to_string());

    let complaint = sqlx::query_as::<_, HostelComplaint>(
        r#"INSERT INTO hostel_complaints (tenant_id, student_id, room_id, category, subject, description, priority, status)
           VALUES ($1, $2, $3, $4, $5, $6, $7, 'open')
           RETURNING *"#
    )
    .bind(tenant_id)
    .bind(req.student_id)
    .bind(req.room_id)
    .bind(&req.category)
    .bind(&req.subject)
    .bind(&req.description)
    .bind(&priority)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(complaint))
}

/// Assign complaint to staff
pub async fn assign_complaint(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
    Json(req): Json<AssignComplaintRequest>,
) -> Result<Json<HostelComplaint>, StatusCode> {
    let tenant_id = parse_tenant_id(&auth)?;

    let complaint = sqlx::query_as::<_, HostelComplaint>(
        r#"UPDATE hostel_complaints SET
           assigned_to = $1,
           status = 'assigned'
           WHERE id = $2 AND tenant_id = $3
           RETURNING *"#
    )
    .bind(req.assigned_to)
    .bind(id)
    .bind(tenant_id)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(complaint))
}

/// Resolve a complaint
pub async fn resolve_complaint(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
    Json(req): Json<ResolveComplaintRequest>,
) -> Result<Json<HostelComplaint>, StatusCode> {
    let tenant_id = parse_tenant_id(&auth)?;

    let complaint = sqlx::query_as::<_, HostelComplaint>(
        r#"UPDATE hostel_complaints SET
           status = 'resolved',
           resolved_at = NOW(),
           resolution_notes = $1
           WHERE id = $2 AND tenant_id = $3
           RETURNING *"#
    )
    .bind(&req.resolution_notes)
    .bind(id)
    .bind(tenant_id)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(complaint))
}

// ============================================================================
// Helper Functions
// ============================================================================

fn parse_tenant_id(auth: &AuthUser) -> Result<Uuid, StatusCode> {
    auth.tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)
}

fn parse_user_id(auth: &AuthUser) -> Result<Uuid, StatusCode> {
    auth.user_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)
}
