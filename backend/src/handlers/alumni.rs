//! Alumni Management Handlers
//!
//! Handles alumni profiles, events, donations, connections, and groups.

use axum::{
    extract::{Path, Query, State},
    http::StatusCode,
    Json,
};
use chrono::{Datelike, NaiveDate, Utc};
use serde::{Deserialize, Serialize};
use serde_json::json;
use std::sync::Arc;
use uuid::Uuid;

use crate::{
    models::{
        AlumniConnection, AlumniDonation, AlumniEvent, AlumniEventRegistration, AlumniGroup,
        AlumniGroupMember, AlumniProfile, Decimal,
    },
    AppState,
};
use bigdecimal::FromPrimitive;
use sqlx::Row;

// ============================================================================
// Request/Response Types
// ============================================================================

#[derive(Debug, Clone, Deserialize)]
pub struct CreateAlumniProfileRequest {
    pub former_student_id: Uuid,
    pub graduation_year: i32,
    pub graduation_class_id: Option<Uuid>,
    pub current_occupation: Option<String>,
    pub company_name: Option<String>,
    pub job_title: Option<String>,
    pub work_location: Option<String>,
    pub linkedin_url: Option<String>,
    pub email: Option<String>,
    pub phone: Option<String>,
    pub address: Option<String>,
    pub bio: Option<String>,
    pub achievements: Option<serde_json::Value>,
    pub profile_visibility: Option<String>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct UpdateAlumniProfileRequest {
    pub current_occupation: Option<String>,
    pub company_name: Option<String>,
    pub job_title: Option<String>,
    pub work_location: Option<String>,
    pub linkedin_url: Option<String>,
    pub email: Option<String>,
    pub phone: Option<String>,
    pub address: Option<String>,
    pub bio: Option<String>,
    pub achievements: Option<serde_json::Value>,
    pub is_active: Option<bool>,
    pub profile_visibility: Option<String>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct AlumniProfileFilter {
    pub graduation_year: Option<i32>,
    pub graduation_class_id: Option<Uuid>,
    pub search: Option<String>,
    pub is_active: Option<bool>,
    pub page: Option<i32>,
    pub limit: Option<i32>,
}

#[derive(Debug, Clone, Serialize, FromRow)]
pub struct AlumniProfileDetail {
    pub id: Uuid,
    pub former_student_id: Uuid,
    pub graduation_year: i32,
    pub graduation_class_id: Option<Uuid>,
    pub class_name: Option<String>,
    pub full_name: Option<String>,
    pub current_occupation: Option<String>,
    pub company_name: Option<String>,
    pub job_title: Option<String>,
    pub work_location: Option<String>,
    pub linkedin_url: Option<String>,
    pub email: Option<String>,
    pub phone: Option<String>,
    pub address: Option<String>,
    pub bio: Option<String>,
    pub achievements: Option<serde_json::Value>,
    pub is_active: Option<bool>,
    pub profile_visibility: Option<String>,
    pub created_at: Option<chrono::DateTime<Utc>>,
}

#[derive(Debug, Clone, Serialize, FromRow)]
pub struct AlumniProfileListItem {
    pub id: Uuid,
    pub former_student_id: Uuid,
    pub graduation_year: i32,
    pub graduation_class_id: Option<Uuid>,
    pub class_name: Option<String>,
    pub full_name: Option<String>,
    pub current_occupation: Option<String>,
    pub company_name: Option<String>,
    pub job_title: Option<String>,
    pub work_location: Option<String>,
    pub linkedin_url: Option<String>,
    pub email: Option<String>,
    pub phone: Option<String>,
    pub address: Option<String>,
    pub bio: Option<String>,
    pub achievements: serde_json::Value,
    pub is_active: Option<bool>,
    pub profile_visibility: Option<String>,
    pub created_at: Option<chrono::DateTime<Utc>>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct CreateAlumniEventRequest {
    pub event_name: String,
    pub event_type: String,
    pub description: Option<String>,
    pub event_date: chrono::DateTime<Utc>,
    pub venue: Option<String>,
    pub max_attendees: Option<i32>,
    pub registration_fee: Option<f64>,
    pub registration_deadline: Option<chrono::DateTime<Utc>>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct UpdateAlumniEventRequest {
    pub event_name: Option<String>,
    pub event_type: Option<String>,
    pub description: Option<String>,
    pub event_date: Option<chrono::DateTime<Utc>>,
    pub venue: Option<String>,
    pub max_attendees: Option<i32>,
    pub registration_fee: Option<f64>,
    pub registration_deadline: Option<chrono::DateTime<Utc>>,
    pub status: Option<String>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct AlumniEventFilter {
    pub event_type: Option<String>,
    pub status: Option<String>,
    pub from_date: Option<chrono::DateTime<Utc>>,
    pub to_date: Option<chrono::DateTime<Utc>>,
    pub page: Option<i32>,
    pub limit: Option<i32>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct CreateEventRegistrationRequest {
    pub alumni_id: Uuid,
    pub attendees_count: Option<i32>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct MarkAttendanceRequest {
    pub attended: bool,
    pub feedback: Option<String>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct RecordDonationRequest {
    pub alumni_id: Uuid,
    pub donation_type: String,
    pub amount: f64,
    pub currency: Option<String>,
    pub purpose: Option<String>,
    pub payment_method: Option<String>,
    pub transaction_id: Option<String>,
    pub donation_date: NaiveDate,
    pub tax_deductible: Option<bool>,
    pub notes: Option<String>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct DonationFilter {
    pub alumni_id: Option<Uuid>,
    pub donation_type: Option<String>,
    pub from_date: Option<NaiveDate>,
    pub to_date: Option<NaiveDate>,
    pub page: Option<i32>,
    pub limit: Option<i32>,
}

#[derive(Debug, Clone, Serialize)]
pub struct DonationSummary {
    pub total_donations: i64,
    pub total_amount: Option<Decimal>,
    pub this_year_amount: Option<Decimal>,
    pub last_year_amount: Option<Decimal>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct SendConnectionRequest {
    pub recipient_id: Uuid,
    pub message: Option<String>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct RespondConnectionRequest {
    pub accept: bool,
}

#[derive(Debug, Clone, Deserialize)]
pub struct ConnectionFilter {
    pub status: Option<String>,
    pub page: Option<i32>,
    pub limit: Option<i32>,
}

#[derive(Debug, Clone, Serialize, FromRow)]
pub struct AlumniConnectionDetail {
    pub id: Uuid,
    pub requester_id: Uuid,
    pub requester_name: Option<String>,
    pub recipient_id: Uuid,
    pub recipient_name: Option<String>,
    pub status: Option<String>,
    pub request_date: Option<chrono::DateTime<Utc>>,
    pub response_date: Option<chrono::DateTime<Utc>>,
    pub message: Option<String>,
    pub created_at: Option<chrono::DateTime<Utc>>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct CreateAlumniGroupRequest {
    pub group_name: String,
    pub description: Option<String>,
    pub group_type: String,
}

#[derive(Debug, Clone, Deserialize)]
pub struct AlumniGroupFilter {
    pub group_type: Option<String>,
    pub is_active: Option<bool>,
    pub page: Option<i32>,
    pub limit: Option<i32>,
}

#[derive(Debug, Clone, Serialize, FromRow)]
pub struct AlumniGroupMemberDetail {
    pub id: Uuid,
    pub alumni_id: Uuid,
    pub full_name: Option<String>,
    pub graduation_year: i32,
    pub joined_at: Option<chrono::DateTime<Utc>>,
    pub role: Option<String>,
}

use sqlx::FromRow;

// ============================================================================
// Alumni Profile Handlers
// ============================================================================

/// List Alumni Profiles
pub async fn list_alumni_profiles(
    State(state): State<Arc<AppState>>,
    Query(params): Query<AlumniProfileFilter>,
) -> Result<Json<Vec<AlumniProfileListItem>>, StatusCode> {
    let limit = params.limit.unwrap_or(50);
    let offset = ((params.page.unwrap_or(1) - 1) * limit) as i64;

    let rows = sqlx::query_as::<_, AlumniProfileListItem>(
        r#"
        SELECT 
            ap.id,
            ap.former_student_id,
            ap.graduation_year,
            ap.graduation_class_id,
            c.name as class_name,
            s.full_name,
            ap.current_occupation,
            ap.company_name,
            ap.job_title,
            ap.work_location,
            ap.linkedin_url,
            ap.email,
            ap.phone,
            ap.address,
            ap.bio,
            ap.achievements,
            ap.is_active,
            ap.profile_visibility,
            ap.created_at
        FROM alumni_profiles ap
        JOIN students s ON ap.former_student_id = s.id
        LEFT JOIN classes c ON ap.graduation_class_id = c.id
        WHERE ($1::int IS NULL OR ap.graduation_year = $1)
        AND ($2::uuid IS NULL OR ap.graduation_class_id = $2)
        AND ($3::bool IS NULL OR ap.is_active = $3)
        AND ($4::text IS NULL OR s.full_name ILIKE $4 OR ap.company_name ILIKE $4)
        ORDER BY ap.graduation_year DESC, s.full_name
        LIMIT $5 OFFSET $6
        "#
    )
    .bind(params.graduation_year)
    .bind(params.graduation_class_id)
    .bind(params.is_active)
    .bind(params.search.map(|s| format!("%{}%", s)))
    .bind(limit as i64)
    .bind(offset)
    .fetch_all(&state.db)
    .await
    .map_err(|e| {
        tracing::error!("Failed to list alumni profiles: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    Ok(Json(rows))
}

/// Get Alumni Profile by ID
pub async fn get_alumni_profile(
    State(state): State<Arc<AppState>>,
    Path(id): Path<Uuid>,
) -> Result<Json<AlumniProfileDetail>, StatusCode> {
    let row = sqlx::query_as::<_, AlumniProfileDetail>(
        r#"
        SELECT 
            ap.id,
            ap.former_student_id,
            ap.graduation_year,
            ap.graduation_class_id,
            c.name as class_name,
            s.full_name,
            ap.current_occupation,
            ap.company_name,
            ap.job_title,
            ap.work_location,
            ap.linkedin_url,
            ap.email,
            ap.phone,
            ap.address,
            ap.bio,
            ap.achievements,
            ap.is_active,
            ap.profile_visibility,
            ap.created_at
        FROM alumni_profiles ap
        JOIN students s ON ap.former_student_id = s.id
        LEFT JOIN classes c ON ap.graduation_class_id = c.id
        WHERE ap.id = $1
        "#
    )
    .bind(id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    Ok(Json(row))
}

/// Create Alumni Profile
pub async fn create_alumni_profile(
    State(state): State<Arc<AppState>>,
    Json(req): Json<CreateAlumniProfileRequest>,
) -> Result<Json<AlumniProfile>, StatusCode> {
    let row = sqlx::query_as::<_, AlumniProfile>(
        r#"
        INSERT INTO alumni_profiles (
            school_id, former_student_id, graduation_year, graduation_class_id,
            current_occupation, company_name, job_title, work_location,
            linkedin_url, email, phone, address, bio, achievements,
            is_active, profile_visibility
        ) VALUES (
            (SELECT id FROM saas_schools LIMIT 1), $1, $2, $3,
            $4, $5, $6, $7,
            $8, $9, $10, $11, $12, COALESCE($13, '[]'::jsonb),
            true, COALESCE($14, 'public')
        )
        RETURNING 
            id, school_id, former_student_id, graduation_year, graduation_class_id,
            current_occupation, company_name, job_title, work_location,
            linkedin_url, email, phone, address, bio, achievements,
            is_active, profile_visibility, created_at, updated_at
        "#
    )
    .bind(req.former_student_id)
    .bind(req.graduation_year)
    .bind(req.graduation_class_id)
    .bind(req.current_occupation)
    .bind(req.company_name)
    .bind(req.job_title)
    .bind(req.work_location)
    .bind(req.linkedin_url)
    .bind(req.email)
    .bind(req.phone)
    .bind(req.address)
    .bind(req.bio)
    .bind(req.achievements)
    .bind(req.profile_visibility)
    .fetch_one(&state.db)
    .await
    .map_err(|e| {
        tracing::error!("Failed to create alumni profile: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    Ok(Json(row))
}

/// Update Alumni Profile
pub async fn update_alumni_profile(
    State(state): State<Arc<AppState>>,
    Path(id): Path<Uuid>,
    Json(req): Json<UpdateAlumniProfileRequest>,
) -> Result<Json<AlumniProfile>, StatusCode> {
    sqlx::query(
        r#"
        UPDATE alumni_profiles SET
            current_occupation = COALESCE($1, current_occupation),
            company_name = COALESCE($2, company_name),
            job_title = COALESCE($3, job_title),
            work_location = COALESCE($4, work_location),
            linkedin_url = COALESCE($5, linkedin_url),
            email = COALESCE($6, email),
            phone = COALESCE($7, phone),
            address = COALESCE($8, address),
            bio = COALESCE($9, bio),
            achievements = COALESCE($10, achievements),
            is_active = COALESCE($11, is_active),
            profile_visibility = COALESCE($12, profile_visibility),
            updated_at = NOW()
        WHERE id = $13
        "#
    )
    .bind(req.current_occupation)
    .bind(req.company_name)
    .bind(req.job_title)
    .bind(req.work_location)
    .bind(req.linkedin_url)
    .bind(req.email)
    .bind(req.phone)
    .bind(req.address)
    .bind(req.bio)
    .bind(req.achievements)
    .bind(req.is_active)
    .bind(req.profile_visibility)
    .bind(id)
    .execute(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    let row = sqlx::query_as::<_, AlumniProfile>(
        r#"
        SELECT 
            id, school_id, former_student_id, graduation_year, graduation_class_id,
            current_occupation, company_name, job_title, work_location,
            linkedin_url, email, phone, address, bio, achievements,
            is_active, profile_visibility, created_at, updated_at
        FROM alumni_profiles WHERE id = $1
        "#
    )
    .bind(id)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(row))
}

/// Search Alumni Profiles
pub async fn search_alumni_profiles(
    State(state): State<Arc<AppState>>,
    Query(params): Query<AlumniProfileFilter>,
) -> Result<Json<Vec<AlumniProfileDetail>>, StatusCode> {
    let search_term = params.search.as_ref().map(|s| format!("%{}%", s));
    
    let rows = sqlx::query_as::<_, AlumniProfileDetail>(
        r#"
        SELECT 
            ap.id,
            ap.former_student_id,
            ap.graduation_year,
            ap.graduation_class_id,
            c.name as class_name,
            s.full_name,
            ap.current_occupation,
            ap.company_name,
            ap.job_title,
            ap.work_location,
            ap.linkedin_url,
            ap.email,
            ap.phone,
            ap.address,
            ap.bio,
            ap.achievements,
            ap.is_active,
            ap.profile_visibility,
            ap.created_at
        FROM alumni_profiles ap
        JOIN students s ON ap.former_student_id = s.id
        LEFT JOIN classes c ON ap.graduation_class_id = c.id
        WHERE (
            $1::text IS NULL OR 
            s.full_name ILIKE $1 OR 
            ap.company_name ILIKE $1 OR
            ap.current_occupation ILIKE $1 OR
            ap.work_location ILIKE $1
        )
        AND ap.is_active = true
        ORDER BY ap.graduation_year DESC
        LIMIT $2
        "#
    )
    .bind(search_term)
    .bind(params.limit.unwrap_or(20) as i64)
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(rows))
}

// ============================================================================
// Alumni Event Handlers
// ============================================================================

/// List Alumni Events
pub async fn list_alumni_events(
    State(state): State<Arc<AppState>>,
    Query(params): Query<AlumniEventFilter>,
) -> Result<Json<Vec<AlumniEvent>>, StatusCode> {
    let limit = params.limit.unwrap_or(50);
    let offset = ((params.page.unwrap_or(1) - 1) * limit) as i64;

    let rows = sqlx::query_as::<_, AlumniEvent>(
        r#"
        SELECT 
            id, school_id, event_name, event_type, description,
            event_date, venue, organizer_id, max_attendees,
            registration_fee, registration_deadline,
            status, created_at, updated_at
        FROM alumni_events
        WHERE ($1::text IS NULL OR event_type = $1)
        AND ($2::text IS NULL OR status = $2)
        AND ($3::timestamptz IS NULL OR event_date >= $3)
        AND ($4::timestamptz IS NULL OR event_date <= $4)
        ORDER BY event_date DESC
        LIMIT $5 OFFSET $6
        "#
    )
    .bind(params.event_type)
    .bind(params.status)
    .bind(params.from_date)
    .bind(params.to_date)
    .bind(limit as i64)
    .bind(offset)
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(rows))
}

/// Get Alumni Event by ID
pub async fn get_alumni_event(
    State(state): State<Arc<AppState>>,
    Path(id): Path<Uuid>,
) -> Result<Json<AlumniEvent>, StatusCode> {
    let row = sqlx::query_as::<_, AlumniEvent>(
        r#"
        SELECT 
            id, school_id, event_name, event_type, description,
            event_date, venue, organizer_id, max_attendees,
            registration_fee, registration_deadline,
            status, created_at, updated_at
        FROM alumni_events WHERE id = $1
        "#
    )
    .bind(id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    Ok(Json(row))
}

/// Create Alumni Event
pub async fn create_alumni_event(
    State(state): State<Arc<AppState>>,
    Json(req): Json<CreateAlumniEventRequest>,
) -> Result<Json<AlumniEvent>, StatusCode> {
    let row = sqlx::query_as::<_, AlumniEvent>(
        r#"
        INSERT INTO alumni_events (
            school_id, event_name, event_type, description,
            event_date, venue, max_attendees,
            registration_fee, registration_deadline, status
        ) VALUES (
            (SELECT id FROM saas_schools LIMIT 1), $1, $2, $3,
            $4, $5, $6,
            $7, $8, 'upcoming'
        )
        RETURNING 
            id, school_id, event_name, event_type, description,
            event_date, venue, organizer_id, max_attendees,
            registration_fee, registration_deadline,
            status, created_at, updated_at
        "#
    )
    .bind(req.event_name)
    .bind(req.event_type)
    .bind(req.description)
    .bind(req.event_date)
    .bind(req.venue)
    .bind(req.max_attendees)
    .bind(req.registration_fee.and_then(Decimal::from_f64))
    .bind(req.registration_deadline)
    .fetch_one(&state.db)
    .await
    .map_err(|e| {
        tracing::error!("Failed to create alumni event: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    Ok(Json(row))
}

/// Update Alumni Event
pub async fn update_alumni_event(
    State(state): State<Arc<AppState>>,
    Path(id): Path<Uuid>,
    Json(req): Json<UpdateAlumniEventRequest>,
) -> Result<Json<AlumniEvent>, StatusCode> {
    sqlx::query(
        r#"
        UPDATE alumni_events SET
            event_name = COALESCE($1, event_name),
            event_type = COALESCE($2, event_type),
            description = COALESCE($3, description),
            event_date = COALESCE($4, event_date),
            venue = COALESCE($5, venue),
            max_attendees = COALESCE($6, max_attendees),
            registration_fee = COALESCE($7, registration_fee),
            registration_deadline = COALESCE($8, registration_deadline),
            status = COALESCE($9, status),
            updated_at = NOW()
        WHERE id = $10
        "#
    )
    .bind(req.event_name)
    .bind(req.event_type)
    .bind(req.description)
    .bind(req.event_date)
    .bind(req.venue)
    .bind(req.max_attendees)
    .bind(req.registration_fee.and_then(Decimal::from_f64))
    .bind(req.registration_deadline)
    .bind(req.status)
    .bind(id)
    .execute(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    get_alumni_event(State(state), Path(id)).await
}

/// Cancel Alumni Event
pub async fn cancel_alumni_event(
    State(state): State<Arc<AppState>>,
    Path(id): Path<Uuid>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    sqlx::query(
        "UPDATE alumni_events SET status = 'cancelled', updated_at = NOW() WHERE id = $1"
    )
    .bind(id)
    .execute(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(json!({"message": "Event cancelled"})))
}

// ============================================================================
// Event Registration Handlers
// ============================================================================

/// Register for Event
pub async fn register_for_event(
    State(state): State<Arc<AppState>>,
    Path(event_id): Path<Uuid>,
    Json(req): Json<CreateEventRegistrationRequest>,
) -> Result<Json<AlumniEventRegistration>, StatusCode> {
    let row = sqlx::query_as::<_, AlumniEventRegistration>(
        r#"
        INSERT INTO alumni_event_registrations (
            school_id, event_id, alumni_id, registration_date,
            attendees_count, payment_status, attended
        ) VALUES (
            (SELECT id FROM saas_schools LIMIT 1), $1, $2, NOW(),
            COALESCE($3, 1), 'pending', false
        )
        ON CONFLICT (event_id, alumni_id) DO UPDATE SET
            attendees_count = COALESCE($3, alumni_event_registrations.attendees_count),
            updated_at = NOW()
        RETURNING 
            id, school_id, event_id, alumni_id, registration_date,
            attendees_count, payment_status, payment_amount, payment_date,
            attended, feedback, created_at, updated_at
        "#
    )
    .bind(event_id)
    .bind(req.alumni_id)
    .bind(req.attendees_count)
    .fetch_one(&state.db)
    .await
    .map_err(|e| {
        tracing::error!("Failed to register for event: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    Ok(Json(row))
}

/// List Registrations by Event
pub async fn list_event_registrations(
    State(state): State<Arc<AppState>>,
    Path(event_id): Path<Uuid>,
) -> Result<Json<Vec<AlumniEventRegistration>>, StatusCode> {
    let rows = sqlx::query_as::<_, AlumniEventRegistration>(
        r#"
        SELECT 
            id, school_id, event_id, alumni_id, registration_date,
            attendees_count, payment_status, payment_amount, payment_date,
            attended, feedback, created_at, updated_at
        FROM alumni_event_registrations
        WHERE event_id = $1
        ORDER BY registration_date DESC
        "#
    )
    .bind(event_id)
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(rows))
}

/// Mark Attendance
pub async fn mark_attendance(
    State(state): State<Arc<AppState>>,
    Path((event_id, alumni_id)): Path<(Uuid, Uuid)>,
    Json(req): Json<MarkAttendanceRequest>,
) -> Result<Json<AlumniEventRegistration>, StatusCode> {
    let row = sqlx::query_as::<_, AlumniEventRegistration>(
        r#"
        UPDATE alumni_event_registrations SET
            attended = $1,
            feedback = COALESCE($2, feedback),
            updated_at = NOW()
        WHERE event_id = $3 AND alumni_id = $4
        RETURNING 
            id, school_id, event_id, alumni_id, registration_date,
            attendees_count, payment_status, payment_amount, payment_date,
            attended, feedback, created_at, updated_at
        "#
    )
    .bind(req.attended)
    .bind(req.feedback)
    .bind(event_id)
    .bind(alumni_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    Ok(Json(row))
}

// ============================================================================
// Donation Handlers
// ============================================================================

/// Record Donation
pub async fn record_donation(
    State(state): State<Arc<AppState>>,
    Json(req): Json<RecordDonationRequest>,
) -> Result<Json<AlumniDonation>, StatusCode> {
    let donation_number = format!(
        "DON{:06}",
        Uuid::new_v4().as_u128() as u32 % 1000000
    );

    let row = sqlx::query_as::<_, AlumniDonation>(
        r#"
        INSERT INTO alumni_donations (
            school_id, donation_number, alumni_id, donation_type,
            amount, currency, purpose, payment_method, transaction_id,
            donation_date, receipt_issued, tax_deductible, notes
        ) VALUES (
            (SELECT id FROM saas_schools LIMIT 1), $1, $2, $3,
            $4, COALESCE($5, 'USD'), $6, $7, $8,
            $9, false, COALESCE($10, false), $11
        )
        RETURNING 
            id, school_id, donation_number, alumni_id, donation_type,
            amount, currency, purpose, payment_method, transaction_id,
            donation_date, receipt_issued, receipt_number, tax_deductible, notes,
            created_at, updated_at
        "#
    )
    .bind(donation_number)
    .bind(req.alumni_id)
    .bind(req.donation_type)
    .bind(Decimal::from_f64(req.amount).unwrap_or_default())
    .bind(req.currency)
    .bind(req.purpose)
    .bind(req.payment_method)
    .bind(req.transaction_id)
    .bind(req.donation_date)
    .bind(req.tax_deductible)
    .bind(req.notes)
    .fetch_one(&state.db)
    .await
    .map_err(|e| {
        tracing::error!("Failed to record donation: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    Ok(Json(row))
}

/// List Donations
pub async fn list_donations(
    State(state): State<Arc<AppState>>,
    Query(params): Query<DonationFilter>,
) -> Result<Json<Vec<AlumniDonation>>, StatusCode> {
    let limit = params.limit.unwrap_or(50);
    let offset = ((params.page.unwrap_or(1) - 1) * limit) as i64;

    let rows = sqlx::query_as::<_, AlumniDonation>(
        r#"
        SELECT 
            id, school_id, donation_number, alumni_id, donation_type,
            amount, currency, purpose, payment_method, transaction_id,
            donation_date, receipt_issued, receipt_number, tax_deductible, notes,
            created_at, updated_at
        FROM alumni_donations
        WHERE ($1::uuid IS NULL OR alumni_id = $1)
        AND ($2::text IS NULL OR donation_type = $2)
        AND ($3::date IS NULL OR donation_date >= $3)
        AND ($4::date IS NULL OR donation_date <= $4)
        ORDER BY donation_date DESC
        LIMIT $5 OFFSET $6
        "#
    )
    .bind(params.alumni_id)
    .bind(params.donation_type)
    .bind(params.from_date)
    .bind(params.to_date)
    .bind(limit as i64)
    .bind(offset)
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(rows))
}

/// Get Donation Summary
pub async fn get_donation_summary(
    State(state): State<Arc<AppState>>,
) -> Result<Json<DonationSummary>, StatusCode> {
    let now = Utc::now();
    let current_year: i32 = now.naive_local().year();
    let last_year = current_year - 1;

    let row = sqlx::query(
        r#"
        SELECT 
            COUNT(*) as total_donations,
            COALESCE(SUM(amount), 0) as total_amount,
            (SELECT COALESCE(SUM(amount), 0) FROM alumni_donations 
             WHERE EXTRACT(YEAR FROM donation_date) = $1::int) as this_year_amount,
            (SELECT COALESCE(SUM(amount), 0) FROM alumni_donations 
             WHERE EXTRACT(YEAR FROM donation_date) = $2::int) as last_year_amount
        FROM alumni_donations
        "#
    )
    .bind(current_year)
    .bind(last_year)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    let summary = DonationSummary {
        total_donations: row.try_get("total_donations").unwrap_or(0),
        total_amount: row.try_get("total_amount").ok(),
        this_year_amount: row.try_get("this_year_amount").ok(),
        last_year_amount: row.try_get("last_year_amount").ok(),
    };

    Ok(Json(summary))
}

// ============================================================================
// Connection Handlers
// ============================================================================

/// Send Connection Request
pub async fn send_connection_request(
    State(state): State<Arc<AppState>>,
    Path(alumni_id): Path<Uuid>,
    Json(req): Json<SendConnectionRequest>,
) -> Result<Json<AlumniConnection>, StatusCode> {
    let row = sqlx::query_as::<_, AlumniConnection>(
        r#"
        INSERT INTO alumni_connections (
            school_id, requester_id, recipient_id,
            status, request_date, message
        ) VALUES (
            (SELECT id FROM saas_schools LIMIT 1), $1, $2,
            'pending', NOW(), $3
        )
        RETURNING 
            id, school_id, requester_id, recipient_id,
            status, request_date, response_date, message,
            created_at, updated_at
        "#
    )
    .bind(alumni_id)
    .bind(req.recipient_id)
    .bind(req.message)
    .fetch_one(&state.db)
    .await
    .map_err(|e| {
        tracing::error!("Failed to send connection request: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    Ok(Json(row))
}

/// Respond to Connection Request
pub async fn respond_connection_request(
    State(state): State<Arc<AppState>>,
    Path(connection_id): Path<Uuid>,
    Json(req): Json<RespondConnectionRequest>,
) -> Result<Json<AlumniConnection>, StatusCode> {
    let status = if req.accept { "accepted" } else { "rejected" };

    let row = sqlx::query_as::<_, AlumniConnection>(
        r#"
        UPDATE alumni_connections SET
            status = $1,
            response_date = NOW(),
            updated_at = NOW()
        WHERE id = $2
        RETURNING 
            id, school_id, requester_id, recipient_id,
            status, request_date, response_date, message,
            created_at, updated_at
        "#
    )
    .bind(status)
    .bind(connection_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    Ok(Json(row))
}

/// List Connections
pub async fn list_connections(
    State(state): State<Arc<AppState>>,
    Path(alumni_id): Path<Uuid>,
    Query(params): Query<ConnectionFilter>,
) -> Result<Json<Vec<AlumniConnectionDetail>>, StatusCode> {
    let limit = params.limit.unwrap_or(50);
    let offset = ((params.page.unwrap_or(1) - 1) * limit) as i64;

    let rows = sqlx::query_as::<_, AlumniConnectionDetail>(
        r#"
        SELECT 
            ac.id,
            ac.requester_id,
            ar.full_name as requester_name,
            ac.recipient_id,
            rec.full_name as recipient_name,
            ac.status,
            ac.request_date,
            ac.response_date,
            ac.message,
            ac.created_at
        FROM alumni_connections ac
        JOIN alumni_profiles ap1 ON ac.requester_id = ap1.id
        JOIN students ar ON ap1.former_student_id = ar.id
        JOIN alumni_profiles ap2 ON ac.recipient_id = ap2.id
        JOIN students rec ON ap2.former_student_id = rec.id
        WHERE (ac.requester_id = $1 OR ac.recipient_id = $1)
        AND ($2::text IS NULL OR ac.status = $2)
        ORDER BY ac.request_date DESC
        LIMIT $3 OFFSET $4
        "#
    )
    .bind(alumni_id)
    .bind(params.status)
    .bind(limit as i64)
    .bind(offset)
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(rows))
}

// ============================================================================
// Group Handlers
// ============================================================================

/// List Alumni Groups
pub async fn list_alumni_groups(
    State(state): State<Arc<AppState>>,
    Query(params): Query<AlumniGroupFilter>,
) -> Result<Json<Vec<AlumniGroup>>, StatusCode> {
    let limit = params.limit.unwrap_or(50);
    let offset = ((params.page.unwrap_or(1) - 1) * limit) as i64;

    let rows = sqlx::query_as::<_, AlumniGroup>(
        r#"
        SELECT 
            id, school_id, group_name, description, group_type,
            created_by, is_active, created_at, updated_at
        FROM alumni_groups
        WHERE ($1::text IS NULL OR group_type = $1)
        AND ($2::bool IS NULL OR is_active = $2)
        ORDER BY created_at DESC
        LIMIT $3 OFFSET $4
        "#
    )
    .bind(params.group_type)
    .bind(params.is_active)
    .bind(limit as i64)
    .bind(offset)
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(rows))
}

/// Get Alumni Group by ID
pub async fn get_alumni_group(
    State(state): State<Arc<AppState>>,
    Path(id): Path<Uuid>,
) -> Result<Json<AlumniGroup>, StatusCode> {
    let row = sqlx::query_as::<_, AlumniGroup>(
        r#"
        SELECT 
            id, school_id, group_name, description, group_type,
            created_by, is_active, created_at, updated_at
        FROM alumni_groups WHERE id = $1
        "#
    )
    .bind(id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    Ok(Json(row))
}

/// Create Alumni Group
pub async fn create_alumni_group(
    State(state): State<Arc<AppState>>,
    Path(alumni_id): Path<Uuid>,
    Json(req): Json<CreateAlumniGroupRequest>,
) -> Result<Json<AlumniGroup>, StatusCode> {
    let row = sqlx::query_as::<_, AlumniGroup>(
        r#"
        INSERT INTO alumni_groups (
            school_id, group_name, description, group_type,
            created_by, is_active
        ) VALUES (
            (SELECT id FROM saas_schools LIMIT 1), $1, $2, $3,
            $4, true
        )
        RETURNING 
            id, school_id, group_name, description, group_type,
            created_by, is_active, created_at, updated_at
        "#
    )
    .bind(req.group_name)
    .bind(req.description)
    .bind(req.group_type)
    .bind(alumni_id)
    .fetch_one(&state.db)
    .await
    .map_err(|e| {
        tracing::error!("Failed to create alumni group: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    Ok(Json(row))
}

/// Join Alumni Group
pub async fn join_alumni_group(
    State(state): State<Arc<AppState>>,
    Path((group_id, alumni_id)): Path<(Uuid, Uuid)>,
) -> Result<Json<AlumniGroupMember>, StatusCode> {
    let row = sqlx::query_as::<_, AlumniGroupMember>(
        r#"
        INSERT INTO alumni_group_members (
            school_id, group_id, alumni_id, joined_at, role
        ) VALUES (
            (SELECT id FROM saas_schools LIMIT 1), $1, $2, NOW(), 'member'
        )
        ON CONFLICT (group_id, alumni_id) DO UPDATE SET
            role = 'member',
            updated_at = NOW()
        RETURNING 
            id, school_id, group_id, alumni_id, joined_at, role,
            created_at, updated_at
        "#
    )
    .bind(group_id)
    .bind(alumni_id)
    .fetch_one(&state.db)
    .await
    .map_err(|e| {
        tracing::error!("Failed to join alumni group: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    Ok(Json(row))
}

/// Leave Alumni Group
pub async fn leave_alumni_group(
    State(state): State<Arc<AppState>>,
    Path((group_id, alumni_id)): Path<(Uuid, Uuid)>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    sqlx::query(
        "DELETE FROM alumni_group_members WHERE group_id = $1 AND alumni_id = $2"
    )
    .bind(group_id)
    .bind(alumni_id)
    .execute(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(json!({"message": "Left group successfully"})))
}

/// List Group Members
pub async fn list_group_members(
    State(state): State<Arc<AppState>>,
    Path(group_id): Path<Uuid>,
) -> Result<Json<Vec<AlumniGroupMemberDetail>>, StatusCode> {
    let rows = sqlx::query_as::<_, AlumniGroupMemberDetail>(
        r#"
        SELECT 
            agm.id,
            agm.alumni_id,
            s.full_name,
            ap.graduation_year,
            agm.joined_at,
            agm.role
        FROM alumni_group_members agm
        JOIN alumni_profiles ap ON agm.alumni_id = ap.id
        JOIN students s ON ap.former_student_id = s.id
        WHERE agm.group_id = $1
        ORDER BY agm.joined_at DESC
        "#
    )
    .bind(group_id)
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(rows))
}

/// Delete Alumni Group
pub async fn delete_alumni_group(
    State(state): State<Arc<AppState>>,
    Path(id): Path<Uuid>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    sqlx::query("DELETE FROM alumni_groups WHERE id = $1")
        .bind(id)
        .execute(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(json!({"message": "Group deleted"})))
}
