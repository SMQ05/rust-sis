//! Front Office Module Handlers
//! 
//! Handles enquiries, complaints, visitor passes, calls, postal records,
//! and front office settings.

use axum::{
    Extension, Json,
    extract::{Path, Query, State},
    http::StatusCode,
};
use chrono::NaiveDateTime;
use serde::{Deserialize, Serialize};
use sqlx::FromRow;
use std::sync::Arc;
use uuid::Uuid;
use validator::Validate;

use crate::AppState;
use crate::middleware::auth::AuthUser;

// ============================================================================
// Enquiries
// ============================================================================

#[derive(Debug, Serialize, Deserialize, FromRow)]
pub struct Enquiry {
    pub id: Uuid,
    pub tenant_id: Uuid,
    pub enquiry_number: String,
    pub parent_name: String,
    pub parent_email: Option<String>,
    pub parent_phone: String,
    pub student_name: String,
    pub grade_interested: String,
    pub source: String,
    pub status: String,
    pub priority: String,
    pub assigned_to: Option<Uuid>,
    pub notes: Option<String>,
    pub follow_up_date: Option<NaiveDateTime>,
    pub converted_to_admission: bool,
    pub created_at: NaiveDateTime,
    pub updated_at: NaiveDateTime,
}

#[derive(Debug, Deserialize, Validate)]
pub struct CreateEnquiryRequest {
    #[validate(length(min = 1, max = 200))]
    pub parent_name: String,
    pub parent_email: Option<String>,
    #[validate(length(min = 1, max = 20))]
    pub parent_phone: String,
    #[validate(length(min = 1, max = 200))]
    pub student_name: String,
    #[validate(length(min = 1, max = 50))]
    pub grade_interested: String,
    pub source: Option<String>,
    pub notes: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct EnquiryQuery {
    pub status: Option<String>,
    pub priority: Option<String>,
    pub assigned_to: Option<Uuid>,
    pub page: Option<i64>,
    pub per_page: Option<i64>,
}

#[derive(Debug, Deserialize)]
pub struct UpdateEnquiryRequest {
    pub parent_name: Option<String>,
    pub parent_email: Option<String>,
    pub parent_phone: Option<String>,
    pub student_name: Option<String>,
    pub grade_interested: Option<String>,
    pub status: Option<String>,
    pub priority: Option<String>,
    pub assigned_to: Option<Uuid>,
    pub notes: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct FollowUpRequest {
    pub follow_up_date: NaiveDateTime,
    pub notes: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct ConvertToAdmissionRequest {
    pub admission_notes: Option<String>,
}

/// GET /api/v1/front-office/enquiries - List all enquiries
pub async fn list_enquiries(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Query(query): Query<EnquiryQuery>,
) -> Result<Json<Vec<Enquiry>>, StatusCode> {
    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;
    let limit = query.per_page.unwrap_or(50).clamp(1, 100);
    let offset = ((query.page.unwrap_or(1) - 1) * limit) as i64;

    let enquiries = sqlx::query_as::<_, Enquiry>(r#"SELECT * FROM enquiries 
           WHERE tenant_id = $1 
           AND ($2::text IS NULL OR status = $2)
           AND ($3::text IS NULL OR priority = $3)
           AND ($4::uuid IS NULL OR assigned_to = $4)
           ORDER BY created_at DESC 
           LIMIT $5 OFFSET $6"#)
    .bind(tenant_id)
    .bind(&query.status)
    .bind(&query.priority)
    .bind(query.assigned_to)
    .bind(limit)
    .bind(offset)
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(enquiries))
}

/// POST /api/v1/front-office/enquiries - Create a new enquiry
pub async fn create_enquiry(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(payload): Json<CreateEnquiryRequest>,
) -> Result<(StatusCode, Json<Enquiry>), StatusCode> {
    payload.validate().map_err(|_| StatusCode::BAD_REQUEST)?;
    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let enquiry_number = format!("ENQ{:06}", uuid::Uuid::new_v4().as_u128() as u32 % 1000000);

    let enquiry = sqlx::query_as::<_, Enquiry>(r#"INSERT INTO enquiries 
           (id, tenant_id, enquiry_number, parent_name, parent_email, parent_phone,
            student_name, grade_interested, source, status, priority, notes, converted_to_admission)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 'new', 'normal', $10, false)
           RETURNING *"#)
    .bind(Uuid::new_v4())
    .bind(tenant_id)
    .bind(&enquiry_number)
    .bind(&payload.parent_name)
    .bind(&payload.parent_email)
    .bind(&payload.parent_phone)
    .bind(&payload.student_name)
    .bind(&payload.grade_interested)
    .bind(payload.source.as_deref().unwrap_or("walk_in"))
    .bind(&payload.notes)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok((StatusCode::CREATED, Json(enquiry)))
}

/// PUT /api/v1/front-office/enquiries/:id - Update an enquiry
pub async fn update_enquiry(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(enquiry_id): Path<Uuid>,
    Json(payload): Json<UpdateEnquiryRequest>,
) -> Result<Json<Enquiry>, StatusCode> {
    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let enquiry = sqlx::query_as::<_, Enquiry>(r#"UPDATE enquiries SET
           parent_name = COALESCE($1, parent_name),
           parent_email = COALESCE($2, parent_email),
           parent_phone = COALESCE($3, parent_phone),
           student_name = COALESCE($4, student_name),
           grade_interested = COALESCE($5, grade_interested),
           status = COALESCE($6, status),
           priority = COALESCE($7, priority),
           assigned_to = COALESCE($8, assigned_to),
           notes = COALESCE($9, notes),
           updated_at = NOW()
           WHERE id = $10 AND tenant_id = $11
           RETURNING *"#)
    .bind(&payload.parent_name)
    .bind(&payload.parent_email)
    .bind(&payload.parent_phone)
    .bind(&payload.student_name)
    .bind(&payload.grade_interested)
    .bind(&payload.status)
    .bind(&payload.priority)
    .bind(payload.assigned_to)
    .bind(&payload.notes)
    .bind(enquiry_id)
    .bind(tenant_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    Ok(Json(enquiry))
}

/// POST /api/v1/front-office/enquiries/:id/convert - Convert enquiry to admission
pub async fn convert_enquiry_to_admission(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(enquiry_id): Path<Uuid>,
    Json(payload): Json<ConvertToAdmissionRequest>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    sqlx::query(r#"UPDATE enquiries SET
           converted_to_admission = true,
           status = 'converted',
           notes = COALESCE($1, notes),
           updated_at = NOW()
           WHERE id = $2 AND tenant_id = $3"#)
    .bind(&payload.admission_notes)
    .bind(enquiry_id)
    .bind(tenant_id)
    .execute(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    // Create admission application from enquiry
    let application_id = Uuid::new_v4();
    sqlx::query(r#"INSERT INTO applications 
           (id, tenant_id, student_first_name, student_last_name, parent_name, 
            parent_email, parent_phone, grade_applying, source, stage, priority)
           SELECT $1, tenant_id, 
                  SPLIT_PART(student_name, ' ', 1),
                  NULLIF(SPLIT_PART(student_name, ' ', 2), ''),
                  parent_name, parent_email, parent_phone, grade_interested, 
                  source, 'submitted', priority
           FROM enquiries WHERE id = $2"#)
    .bind(application_id)
    .bind(enquiry_id)
    .execute(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(serde_json::json!({
        "message": "Enquiry converted to admission",
        "application_id": application_id
    })))
}

/// POST /api/v1/front-office/enquiries/:id/follow-up - Schedule follow-up
pub async fn schedule_follow_up(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(enquiry_id): Path<Uuid>,
    Json(payload): Json<FollowUpRequest>,
) -> Result<Json<Enquiry>, StatusCode> {
    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let enquiry = sqlx::query_as::<_, Enquiry>(r#"UPDATE enquiries SET
           follow_up_date = $1,
           notes = COALESCE($2, notes),
           status = 'follow_up',
           updated_at = NOW()
           WHERE id = $3 AND tenant_id = $4
           RETURNING *"#)
    .bind(payload.follow_up_date)
    .bind(&payload.notes)
    .bind(enquiry_id)
    .bind(tenant_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    Ok(Json(enquiry))
}

/// GET /api/v1/front-office/enquiries/pending - List pending follow-ups
pub async fn list_pending_enquiries(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
) -> Result<Json<Vec<Enquiry>>, StatusCode> {
    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let enquiries = sqlx::query_as::<_, Enquiry>(r#"SELECT * FROM enquiries 
           WHERE tenant_id = $1 
           AND (follow_up_date <= NOW() OR status = 'follow_up')
           AND converted_to_admission = false
           ORDER BY follow_up_date ASC NULLS LAST"#)
    .bind(tenant_id)
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(enquiries))
}

// ============================================================================
// Complaints
// ============================================================================

#[derive(Debug, Serialize, Deserialize, FromRow)]
pub struct Complaint {
    pub id: Uuid,
    pub tenant_id: Uuid,
    pub complaint_number: String,
    pub complainant_name: String,
    pub complainant_type: String,
    pub complainant_contact: String,
    pub category: String,
    pub subject: String,
    pub description: String,
    pub severity: String,
    pub status: String,
    pub assigned_to: Option<Uuid>,
    pub resolution_notes: Option<String>,
    pub resolved_at: Option<NaiveDateTime>,
    pub escalated_to: Option<Uuid>,
    pub created_at: NaiveDateTime,
    pub updated_at: NaiveDateTime,
}

#[derive(Debug, Deserialize, Validate)]
pub struct CreateComplaintRequest {
    #[validate(length(min = 1, max = 200))]
    pub complainant_name: String,
    #[validate(length(min = 1, max = 50))]
    pub complainant_type: String,
    #[validate(length(min = 1, max = 100))]
    pub complainant_contact: String,
    #[validate(length(min = 1, max = 100))]
    pub category: String,
    #[validate(length(min = 1, max = 200))]
    pub subject: String,
    #[validate(length(min = 1))]
    pub description: String,
    pub severity: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct ComplaintQuery {
    pub status: Option<String>,
    pub category: Option<String>,
    pub severity: Option<String>,
    pub assigned_to: Option<Uuid>,
    pub page: Option<i64>,
    pub per_page: Option<i64>,
}

#[derive(Debug, Deserialize)]
pub struct UpdateComplaintRequest {
    pub category: Option<String>,
    pub subject: Option<String>,
    pub description: Option<String>,
    pub severity: Option<String>,
    pub status: Option<String>,
    pub resolution_notes: Option<String>,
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
pub struct EscalateComplaintRequest {
    pub escalated_to: Uuid,
    pub reason: String,
}

/// GET /api/v1/front-office/complaints - List all complaints
pub async fn list_complaints(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Query(query): Query<ComplaintQuery>,
) -> Result<Json<Vec<Complaint>>, StatusCode> {
    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;
    let limit = query.per_page.unwrap_or(50).clamp(1, 100);
    let offset = ((query.page.unwrap_or(1) - 1) * limit) as i64;

    let complaints = sqlx::query_as::<_, Complaint>(r#"SELECT * FROM complaints 
           WHERE tenant_id = $1 
           AND ($2::text IS NULL OR status = $2)
           AND ($3::text IS NULL OR category = $3)
           AND ($4::text IS NULL OR severity = $4)
           AND ($5::uuid IS NULL OR assigned_to = $5)
           ORDER BY created_at DESC 
           LIMIT $6 OFFSET $7"#)
    .bind(tenant_id)
    .bind(&query.status)
    .bind(&query.category)
    .bind(&query.severity)
    .bind(query.assigned_to)
    .bind(limit)
    .bind(offset)
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(complaints))
}

/// POST /api/v1/front-office/complaints - Create a new complaint
pub async fn create_complaint(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(payload): Json<CreateComplaintRequest>,
) -> Result<(StatusCode, Json<Complaint>), StatusCode> {
    payload.validate().map_err(|_| StatusCode::BAD_REQUEST)?;
    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let complaint_number = format!("CMP{:06}", uuid::Uuid::new_v4().as_u128() as u32 % 1000000);

    let complaint = sqlx::query_as::<_, Complaint>(r#"INSERT INTO complaints 
           (id, tenant_id, complaint_number, complainant_name, complainant_type,
            complainant_contact, category, subject, description, severity, status)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, 'open')
           RETURNING *"#)
    .bind(Uuid::new_v4())
    .bind(tenant_id)
    .bind(&complaint_number)
    .bind(&payload.complainant_name)
    .bind(&payload.complainant_type)
    .bind(&payload.complainant_contact)
    .bind(&payload.category)
    .bind(&payload.subject)
    .bind(&payload.description)
    .bind(payload.severity.as_deref().unwrap_or("medium"))
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok((StatusCode::CREATED, Json(complaint)))
}

/// PUT /api/v1/front-office/complaints/:id - Update a complaint
pub async fn update_complaint(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(complaint_id): Path<Uuid>,
    Json(payload): Json<UpdateComplaintRequest>,
) -> Result<Json<Complaint>, StatusCode> {
    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let complaint = sqlx::query_as::<_, Complaint>(r#"UPDATE complaints SET
           category = COALESCE($1, category),
           subject = COALESCE($2, subject),
           description = COALESCE($3, description),
           severity = COALESCE($4, severity),
           status = COALESCE($5, status),
           resolution_notes = COALESCE($6, resolution_notes),
           updated_at = NOW()
           WHERE id = $7 AND tenant_id = $8
           RETURNING *"#)
    .bind(&payload.category)
    .bind(&payload.subject)
    .bind(&payload.description)
    .bind(&payload.severity)
    .bind(&payload.status)
    .bind(&payload.resolution_notes)
    .bind(complaint_id)
    .bind(tenant_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    Ok(Json(complaint))
}

/// POST /api/v1/front-office/complaints/:id/assign - Assign complaint
pub async fn assign_complaint(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(complaint_id): Path<Uuid>,
    Json(payload): Json<AssignComplaintRequest>,
) -> Result<Json<Complaint>, StatusCode> {
    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let complaint = sqlx::query_as::<_, Complaint>(r#"UPDATE complaints SET
           assigned_to = $1,
           status = 'assigned',
           updated_at = NOW()
           WHERE id = $2 AND tenant_id = $3
           RETURNING *"#)
    .bind(payload.assigned_to)
    .bind(complaint_id)
    .bind(tenant_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    Ok(Json(complaint))
}

/// POST /api/v1/front-office/complaints/:id/resolve - Resolve complaint
pub async fn resolve_complaint(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(complaint_id): Path<Uuid>,
    Json(payload): Json<ResolveComplaintRequest>,
) -> Result<Json<Complaint>, StatusCode> {
    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let complaint = sqlx::query_as::<_, Complaint>(r#"UPDATE complaints SET
           status = 'resolved',
           resolution_notes = $1,
           resolved_at = NOW(),
           updated_at = NOW()
           WHERE id = $2 AND tenant_id = $3
           RETURNING *"#)
    .bind(&payload.resolution_notes)
    .bind(complaint_id)
    .bind(tenant_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    Ok(Json(complaint))
}

/// POST /api/v1/front-office/complaints/:id/escalate - Escalate complaint
pub async fn escalate_complaint(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(complaint_id): Path<Uuid>,
    Json(payload): Json<EscalateComplaintRequest>,
) -> Result<Json<Complaint>, StatusCode> {
    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let complaint = sqlx::query_as::<_, Complaint>(r#"UPDATE complaints SET
           escalated_to = $1,
           status = 'escalated',
           resolution_notes = COALESCE(resolution_notes, '') || '\nEscalation reason: ' || $2,
           updated_at = NOW()
           WHERE id = $3 AND tenant_id = $4
           RETURNING *"#)
    .bind(payload.escalated_to)
    .bind(&payload.reason)
    .bind(complaint_id)
    .bind(tenant_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    Ok(Json(complaint))
}

// ============================================================================
// Visitor Passes
// ============================================================================

#[derive(Debug, Serialize, Deserialize, FromRow)]
pub struct VisitorPass {
    pub id: Uuid,
    pub tenant_id: Uuid,
    pub pass_number: String,
    pub visitor_name: String,
    pub visitor_phone: Option<String>,
    pub visitor_id_type: Option<String>,
    pub visitor_id_number: Option<String>,
    pub purpose: String,
    pub person_to_meet: String,
    pub department: Option<String>,
    pub check_in_time: NaiveDateTime,
    pub check_out_time: Option<NaiveDateTime>,
    pub status: String,
    pub issued_by: Uuid,
    pub badge_number: Option<String>,
    pub vehicle_number: Option<String>,
    pub created_at: NaiveDateTime,
    pub updated_at: NaiveDateTime,
}

#[derive(Debug, Deserialize, Validate)]
pub struct IssuePassRequest {
    #[validate(length(min = 1, max = 200))]
    pub visitor_name: String,
    pub visitor_phone: Option<String>,
    pub visitor_id_type: Option<String>,
    pub visitor_id_number: Option<String>,
    #[validate(length(min = 1))]
    pub purpose: String,
    #[validate(length(min = 1, max = 200))]
    pub person_to_meet: String,
    pub department: Option<String>,
    pub vehicle_number: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct PassQuery {
    pub status: Option<String>,
    pub page: Option<i64>,
    pub per_page: Option<i64>,
}

/// GET /api/v1/front-office/visitors - List visitor passes
pub async fn list_visitor_passes(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Query(query): Query<PassQuery>,
) -> Result<Json<Vec<VisitorPass>>, StatusCode> {
    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;
    let limit = query.per_page.unwrap_or(50).clamp(1, 100);
    let offset = ((query.page.unwrap_or(1) - 1) * limit) as i64;

    let passes = sqlx::query_as::<_, VisitorPass>(r#"SELECT * FROM visitor_passes 
           WHERE tenant_id = $1 
           AND ($2::text IS NULL OR status = $2)
           ORDER BY check_in_time DESC 
           LIMIT $3 OFFSET $4"#)
    .bind(tenant_id)
    .bind(&query.status)
    .bind(limit)
    .bind(offset)
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(passes))
}

/// POST /api/v1/front-office/visitors - Issue visitor pass
pub async fn issue_visitor_pass(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(payload): Json<IssuePassRequest>,
) -> Result<(StatusCode, Json<VisitorPass>), StatusCode> {
    payload.validate().map_err(|_| StatusCode::BAD_REQUEST)?;
    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;
    let issued_by: Uuid = auth
        .user_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let pass_number = format!("VIS{:06}", uuid::Uuid::new_v4().as_u128() as u32 % 1000000);
    let badge_number = format!("B{:03}", uuid::Uuid::new_v4().as_u128() as u32 % 1000);

    let pass = sqlx::query_as::<_, VisitorPass>(r#"INSERT INTO visitor_passes 
           (id, tenant_id, pass_number, visitor_name, visitor_phone, visitor_id_type,
            visitor_id_number, purpose, person_to_meet, department, check_in_time,
            status, issued_by, badge_number, vehicle_number)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, NOW(), 'checked_in', $11, $12, $13)
           RETURNING *"#)
    .bind(Uuid::new_v4())
    .bind(tenant_id)
    .bind(&pass_number)
    .bind(&payload.visitor_name)
    .bind(&payload.visitor_phone)
    .bind(&payload.visitor_id_type)
    .bind(&payload.visitor_id_number)
    .bind(&payload.purpose)
    .bind(&payload.person_to_meet)
    .bind(&payload.department)
    .bind(issued_by)
    .bind(&badge_number)
    .bind(&payload.vehicle_number)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok((StatusCode::CREATED, Json(pass)))
}

/// POST /api/v1/front-office/visitors/:id/check-out - Check out visitor
pub async fn check_out_visitor(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(pass_id): Path<Uuid>,
) -> Result<Json<VisitorPass>, StatusCode> {
    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let pass = sqlx::query_as::<_, VisitorPass>(r#"UPDATE visitor_passes SET
           check_out_time = NOW(),
           status = 'checked_out',
           updated_at = NOW()
           WHERE id = $1 AND tenant_id = $2 AND status = 'checked_in'
           RETURNING *"#)
    .bind(pass_id)
    .bind(tenant_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    Ok(Json(pass))
}

/// GET /api/v1/front-office/visitors/active - List active visitors
pub async fn list_active_visitors(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
) -> Result<Json<Vec<VisitorPass>>, StatusCode> {
    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let passes = sqlx::query_as::<_, VisitorPass>(r#"SELECT * FROM visitor_passes 
           WHERE tenant_id = $1 
           AND status = 'checked_in'
           ORDER BY check_in_time DESC"#)
    .bind(tenant_id)
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(passes))
}

// ============================================================================
// Calls
// ============================================================================

#[derive(Debug, Serialize, Deserialize, FromRow)]
pub struct CallLog {
    pub id: Uuid,
    pub tenant_id: Uuid,
    pub call_type: String,
    pub caller_name: String,
    pub caller_number: String,
    pub recipient_name: Option<String>,
    pub recipient_department: Option<String>,
    pub purpose: String,
    pub duration_minutes: Option<i32>,
    pub notes: Option<String>,
    pub follow_up_required: bool,
    pub follow_up_date: Option<NaiveDateTime>,
    pub status: String,
    pub logged_by: Uuid,
    pub created_at: NaiveDateTime,
    pub updated_at: NaiveDateTime,
}

#[derive(Debug, Deserialize, Validate)]
pub struct LogCallRequest {
    #[validate(length(min = 1, max = 50))]
    pub call_type: String,
    #[validate(length(min = 1, max = 200))]
    pub caller_name: String,
    #[validate(length(min = 1, max = 50))]
    pub caller_number: String,
    pub recipient_name: Option<String>,
    pub recipient_department: Option<String>,
    #[validate(length(min = 1))]
    pub purpose: String,
    pub duration_minutes: Option<i32>,
    pub notes: Option<String>,
    pub follow_up_required: Option<bool>,
    pub follow_up_date: Option<NaiveDateTime>,
}

#[derive(Debug, Deserialize)]
pub struct CallQuery {
    pub call_type: Option<String>,
    pub follow_up_required: Option<bool>,
    pub page: Option<i64>,
    pub per_page: Option<i64>,
}

#[derive(Debug, Deserialize)]
pub struct ScheduleCallFollowUpRequest {
    pub follow_up_date: NaiveDateTime,
    pub notes: Option<String>,
}

/// GET /api/v1/front-office/calls - List call logs
pub async fn list_calls(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Query(query): Query<CallQuery>,
) -> Result<Json<Vec<CallLog>>, StatusCode> {
    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;
    let limit = query.per_page.unwrap_or(50).clamp(1, 100);
    let offset = ((query.page.unwrap_or(1) - 1) * limit) as i64;

    let calls = sqlx::query_as::<_, CallLog>(r#"SELECT * FROM call_logs 
           WHERE tenant_id = $1 
           AND ($2::text IS NULL OR call_type = $2)
           AND ($3::boolean IS NULL OR follow_up_required = $3)
           ORDER BY created_at DESC 
           LIMIT $4 OFFSET $5"#)
    .bind(tenant_id)
    .bind(&query.call_type)
    .bind(query.follow_up_required)
    .bind(limit)
    .bind(offset)
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(calls))
}

/// POST /api/v1/front-office/calls - Log a call
pub async fn log_call(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(payload): Json<LogCallRequest>,
) -> Result<(StatusCode, Json<CallLog>), StatusCode> {
    payload.validate().map_err(|_| StatusCode::BAD_REQUEST)?;
    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;
    let logged_by: Uuid = auth
        .user_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let call = sqlx::query_as::<_, CallLog>(r#"INSERT INTO call_logs 
           (id, tenant_id, call_type, caller_name, caller_number, recipient_name,
            recipient_department, purpose, duration_minutes, notes, follow_up_required,
            follow_up_date, status, logged_by)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, 'logged', $13)
           RETURNING *"#)
    .bind(Uuid::new_v4())
    .bind(tenant_id)
    .bind(&payload.call_type)
    .bind(&payload.caller_name)
    .bind(&payload.caller_number)
    .bind(&payload.recipient_name)
    .bind(&payload.recipient_department)
    .bind(&payload.purpose)
    .bind(payload.duration_minutes)
    .bind(&payload.notes)
    .bind(payload.follow_up_required.unwrap_or(false))
    .bind(payload.follow_up_date)
    .bind(logged_by)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok((StatusCode::CREATED, Json(call)))
}

/// POST /api/v1/front-office/calls/:id/schedule-follow-up - Schedule follow-up for call
pub async fn schedule_call_follow_up(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(call_id): Path<Uuid>,
    Json(payload): Json<ScheduleCallFollowUpRequest>,
) -> Result<Json<CallLog>, StatusCode> {
    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let call = sqlx::query_as::<_, CallLog>(r#"UPDATE call_logs SET
           follow_up_required = true,
           follow_up_date = $1,
           notes = COALESCE($2, notes),
           updated_at = NOW()
           WHERE id = $3 AND tenant_id = $4
           RETURNING *"#)
    .bind(payload.follow_up_date)
    .bind(&payload.notes)
    .bind(call_id)
    .bind(tenant_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    Ok(Json(call))
}

// ============================================================================
// Postal Records
// ============================================================================

#[derive(Debug, Serialize, Deserialize, FromRow)]
pub struct PostalRecord {
    pub id: Uuid,
    pub tenant_id: Uuid,
    pub record_type: String,
    pub tracking_number: Option<String>,
    pub sender_name: String,
    pub sender_address: Option<String>,
    pub recipient_name: String,
    pub recipient_department: Option<String>,
    pub subject: Option<String>,
    pub description: Option<String>,
    pub date_received: Option<NaiveDateTime>,
    pub date_dispatched: Option<NaiveDateTime>,
    pub status: String,
    pub recorded_by: Uuid,
    pub created_at: NaiveDateTime,
    pub updated_at: NaiveDateTime,
}

#[derive(Debug, Deserialize, Validate)]
pub struct RecordPostalRequest {
    #[validate(length(min = 1, max = 50))]
    pub record_type: String,
    pub tracking_number: Option<String>,
    #[validate(length(min = 1, max = 200))]
    pub sender_name: String,
    pub sender_address: Option<String>,
    #[validate(length(min = 1, max = 200))]
    pub recipient_name: String,
    pub recipient_department: Option<String>,
    pub subject: Option<String>,
    pub description: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct PostalQuery {
    pub record_type: Option<String>,
    pub status: Option<String>,
    pub page: Option<i64>,
    pub per_page: Option<i64>,
}

/// GET /api/v1/front-office/postal - List postal records
pub async fn list_postal_records(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Query(query): Query<PostalQuery>,
) -> Result<Json<Vec<PostalRecord>>, StatusCode> {
    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;
    let limit = query.per_page.unwrap_or(50).clamp(1, 100);
    let offset = ((query.page.unwrap_or(1) - 1) * limit) as i64;

    let records = sqlx::query_as::<_, PostalRecord>(r#"SELECT * FROM postal_records 
           WHERE tenant_id = $1 
           AND ($2::text IS NULL OR record_type = $2)
           AND ($3::text IS NULL OR status = $3)
           ORDER BY created_at DESC 
           LIMIT $4 OFFSET $5"#)
    .bind(tenant_id)
    .bind(&query.record_type)
    .bind(&query.status)
    .bind(limit)
    .bind(offset)
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(records))
}

/// POST /api/v1/front-office/postal - Record postal item
pub async fn record_postal(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(payload): Json<RecordPostalRequest>,
) -> Result<(StatusCode, Json<PostalRecord>), StatusCode> {
    payload.validate().map_err(|_| StatusCode::BAD_REQUEST)?;
    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;
    let recorded_by: Uuid = auth
        .user_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let date_field = if payload.record_type == "incoming" {
        "date_received"
    } else {
        "date_dispatched"
    };

    let record = sqlx::query_as::<_, PostalRecord>(
        &format!(
            r#"INSERT INTO postal_records 
               (id, tenant_id, record_type, tracking_number, sender_name, sender_address,
                recipient_name, recipient_department, subject, description, {}, status, recorded_by)
               VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, NOW(), 'recorded', $11)
               RETURNING *"#,
            date_field
        ),
    )
    .bind(Uuid::new_v4())
    .bind(tenant_id)
    .bind(&payload.record_type)
    .bind(&payload.tracking_number)
    .bind(&payload.sender_name)
    .bind(&payload.sender_address)
    .bind(&payload.recipient_name)
    .bind(&payload.recipient_department)
    .bind(&payload.subject)
    .bind(&payload.description)
    .bind(recorded_by)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok((StatusCode::CREATED, Json(record)))
}

// ============================================================================
// Front Office Settings
// ============================================================================

#[derive(Debug, Serialize, Deserialize, FromRow)]
pub struct FrontOfficeSettings {
    pub id: Uuid,
    pub tenant_id: Uuid,
    pub office_hours_start: String,
    pub office_hours_end: String,
    pub working_days: Vec<String>,
    pub visitor_policy: Option<String>,
    pub enquiry_auto_assign: bool,
    pub complaint_escalation_hours: i32,
    pub call_follow_up_days: i32,
    pub email_notifications: bool,
    pub sms_notifications: bool,
    pub created_at: NaiveDateTime,
    pub updated_at: NaiveDateTime,
}

#[derive(Debug, Deserialize, Validate)]
pub struct UpdateSettingsRequest {
    pub office_hours_start: Option<String>,
    pub office_hours_end: Option<String>,
    pub working_days: Option<Vec<String>>,
    pub visitor_policy: Option<String>,
    pub enquiry_auto_assign: Option<bool>,
    pub complaint_escalation_hours: Option<i32>,
    pub call_follow_up_days: Option<i32>,
    pub email_notifications: Option<bool>,
    pub sms_notifications: Option<bool>,
}

/// GET /api/v1/front-office/settings - Get front office settings
pub async fn get_settings(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
) -> Result<Json<FrontOfficeSettings>, StatusCode> {
    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let settings = sqlx::query_as::<_, FrontOfficeSettings>("SELECT * FROM front_office_settings WHERE tenant_id = $1")
    .bind(tenant_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    match settings {
        Some(s) => Ok(Json(s)),
        None => {
            // Create default settings if not exists
            let default = sqlx::query_as::<_, FrontOfficeSettings>(r#"INSERT INTO front_office_settings 
                   (id, tenant_id, office_hours_start, office_hours_end, working_days,
                    enquiry_auto_assign, complaint_escalation_hours, call_follow_up_days,
                    email_notifications, sms_notifications)
                   VALUES ($1, $2, '09:00', '17:00', ARRAY['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'],
                    false, 48, 3, true, false)
                   RETURNING *"#)
            .bind(Uuid::new_v4())
            .bind(tenant_id)
            .fetch_one(&state.db)
            .await
            .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
            Ok(Json(default))
        }
    }
}

/// PUT /api/v1/front-office/settings - Update front office settings
pub async fn update_settings(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(payload): Json<UpdateSettingsRequest>,
) -> Result<Json<FrontOfficeSettings>, StatusCode> {
    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    // Ensure settings exist
    let _ = get_settings(State(state.clone()), Extension(auth.clone())).await?;

    let settings = sqlx::query_as::<_, FrontOfficeSettings>(r#"UPDATE front_office_settings SET
           office_hours_start = COALESCE($1, office_hours_start),
           office_hours_end = COALESCE($2, office_hours_end),
           working_days = COALESCE($3, working_days),
           visitor_policy = COALESCE($4, visitor_policy),
           enquiry_auto_assign = COALESCE($5, enquiry_auto_assign),
           complaint_escalation_hours = COALESCE($6, complaint_escalation_hours),
           call_follow_up_days = COALESCE($7, call_follow_up_days),
           email_notifications = COALESCE($8, email_notifications),
           sms_notifications = COALESCE($9, sms_notifications),
           updated_at = NOW()
           WHERE tenant_id = $10
           RETURNING *"#)
    .bind(&payload.office_hours_start)
    .bind(&payload.office_hours_end)
    .bind(&payload.working_days)
    .bind(&payload.visitor_policy)
    .bind(payload.enquiry_auto_assign)
    .bind(payload.complaint_escalation_hours)
    .bind(payload.call_follow_up_days)
    .bind(payload.email_notifications)
    .bind(payload.sms_notifications)
    .bind(tenant_id)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(settings))
}
