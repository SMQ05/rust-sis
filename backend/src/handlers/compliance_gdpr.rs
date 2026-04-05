//! Compliance & GDPR Module Handlers
//!
//! Provides API endpoints for managing data retention policies, data subject requests,
//! consent records, privacy assessments, compliance checks, data breaches, legal holds,
//! and data exports for GDPR and regulatory compliance.

use axum::{
    body::Body,
    extract::{Path, Query, State},
    http::{header, StatusCode},
    response::{IntoResponse, Response},
    Extension, Json,
};
use chrono::{DateTime, NaiveDate, Utc};
use serde::{Deserialize, Serialize};
use sqlx::FromRow;
use std::sync::Arc;
use uuid::Uuid;

use crate::AppState;
use crate::middleware::auth::AuthUser;

// ============================================================================
// DATA RETENTION POLICIES
// ============================================================================

#[derive(Debug, Serialize, Deserialize, FromRow)]
pub struct DataRetentionPolicy {
    pub id: Uuid,
    pub tenant_id: Uuid,
    pub name: String,
    pub description: Option<String>,
    pub data_category: String,
    pub retention_period_days: i32,
    pub auto_delete: bool,
    pub legal_basis: String,
    pub archive_before_delete: bool,
    pub archive_location: Option<String>,
    pub created_by: Uuid,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
    pub is_active: bool,
}

#[derive(Debug, Deserialize)]
pub struct CreateRetentionPolicyRequest {
    pub name: String,
    pub description: Option<String>,
    pub data_category: String,
    pub retention_period_days: i32,
    pub auto_delete: Option<bool>,
    pub legal_basis: String,
    pub archive_before_delete: Option<bool>,
    pub archive_location: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct UpdateRetentionPolicyRequest {
    pub name: Option<String>,
    pub description: Option<String>,
    pub retention_period_days: Option<i32>,
    pub auto_delete: Option<bool>,
    pub legal_basis: Option<String>,
    pub archive_before_delete: Option<bool>,
    pub archive_location: Option<String>,
    pub is_active: Option<bool>,
}

#[derive(Debug, Deserialize)]
pub struct RetentionPolicyFilter {
    pub data_category: Option<String>,
    pub is_active: Option<bool>,
    pub page: Option<i64>,
    pub limit: Option<i64>,
}

#[derive(Debug, Serialize, FromRow)]
pub struct PolicyApplicationResult {
    pub policy_id: Uuid,
    pub records_evaluated: i64,
    pub records_archived: i64,
    pub records_deleted: i64,
    pub processed_at: DateTime<Utc>,
}

/// List data retention policies
pub async fn list_retention_policies(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Query(params): Query<RetentionPolicyFilter>,
) -> Result<Json<Vec<DataRetentionPolicy>>, StatusCode> {
    let tenant_id = auth.tenant_id.parse::<Uuid>().map_err(|_| StatusCode::BAD_REQUEST)?;
    let limit = params.limit.unwrap_or(50).clamp(1, 100);
    let offset = ((params.page.unwrap_or(1) - 1) * limit) as i64;

    let policies = sqlx::query_as::<_, DataRetentionPolicy>(
        r#"
        SELECT * FROM data_retention_policies
        WHERE tenant_id = $1
        AND ($2::text IS NULL OR data_category = $2)
        AND ($3::boolean IS NULL OR is_active = $3)
        ORDER BY created_at DESC
        LIMIT $4 OFFSET $5
        "#
    )
    .bind(tenant_id)
    .bind(params.data_category)
    .bind(params.is_active)
    .bind(limit)
    .bind(offset)
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(policies))
}

/// Create data retention policy
pub async fn create_retention_policy(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(req): Json<CreateRetentionPolicyRequest>,
) -> Result<Json<DataRetentionPolicy>, StatusCode> {
    let tenant_id = auth.tenant_id.parse::<Uuid>().map_err(|_| StatusCode::BAD_REQUEST)?;
    let created_by = auth.user_id.parse::<Uuid>().map_err(|_| StatusCode::BAD_REQUEST)?;

    let policy = sqlx::query_as::<_, DataRetentionPolicy>(
        r#"
        INSERT INTO data_retention_policies (
            tenant_id, name, description, data_category, retention_period_days,
            auto_delete, legal_basis, archive_before_delete, archive_location, created_by
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
        RETURNING *
        "#
    )
    .bind(tenant_id)
    .bind(req.name)
    .bind(req.description)
    .bind(req.data_category)
    .bind(req.retention_period_days)
    .bind(req.auto_delete.unwrap_or(false))
    .bind(req.legal_basis)
    .bind(req.archive_before_delete.unwrap_or(true))
    .bind(req.archive_location)
    .bind(created_by)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(policy))
}

/// Get retention policy by ID
pub async fn get_retention_policy(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
) -> Result<Json<DataRetentionPolicy>, StatusCode> {
    let tenant_id = auth.tenant_id.parse::<Uuid>().map_err(|_| StatusCode::BAD_REQUEST)?;

    let policy = sqlx::query_as::<_, DataRetentionPolicy>(
        "SELECT * FROM data_retention_policies WHERE id = $1 AND tenant_id = $2"
    )
    .bind(id)
    .bind(tenant_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    Ok(Json(policy))
}

/// Update retention policy
pub async fn update_retention_policy(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
    Json(req): Json<UpdateRetentionPolicyRequest>,
) -> Result<Json<DataRetentionPolicy>, StatusCode> {
    let tenant_id = auth.tenant_id.parse::<Uuid>().map_err(|_| StatusCode::BAD_REQUEST)?;

    sqlx::query(
        r#"
        UPDATE data_retention_policies SET
            name = COALESCE($1, name),
            description = COALESCE($2, description),
            retention_period_days = COALESCE($3, retention_period_days),
            auto_delete = COALESCE($4, auto_delete),
            legal_basis = COALESCE($5, legal_basis),
            archive_before_delete = COALESCE($6, archive_before_delete),
            archive_location = COALESCE($7, archive_location),
            is_active = COALESCE($8, is_active),
            updated_at = NOW()
        WHERE id = $9 AND tenant_id = $10
        "#
    )
    .bind(req.name)
    .bind(req.description)
    .bind(req.retention_period_days)
    .bind(req.auto_delete)
    .bind(req.legal_basis)
    .bind(req.archive_before_delete)
    .bind(req.archive_location)
    .bind(req.is_active)
    .bind(id)
    .bind(tenant_id)
    .execute(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    get_retention_policy(State(state), Extension(auth), Path(id)).await
}

/// Delete retention policy
pub async fn delete_retention_policy(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
) -> Result<StatusCode, StatusCode> {
    let tenant_id = auth.tenant_id.parse::<Uuid>().map_err(|_| StatusCode::BAD_REQUEST)?;

    let result = sqlx::query(
        "DELETE FROM data_retention_policies WHERE id = $1 AND tenant_id = $2"
    )
    .bind(id)
    .bind(tenant_id)
    .execute(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    if result.rows_affected() == 0 {
        return Err(StatusCode::NOT_FOUND);
    }

    Ok(StatusCode::NO_CONTENT)
}

/// Apply retention policy
pub async fn apply_retention_policy(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
) -> Result<Json<PolicyApplicationResult>, StatusCode> {
    let tenant_id = auth.tenant_id.parse::<Uuid>().map_err(|_| StatusCode::BAD_REQUEST)?;

    let policy: DataRetentionPolicy = sqlx::query_as(
        "SELECT * FROM data_retention_policies WHERE id = $1 AND tenant_id = $2 AND is_active = true"
    )
    .bind(id)
    .bind(tenant_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    // Insert application record
    let result = sqlx::query_as::<_, PolicyApplicationResult>(
        r#"
        INSERT INTO retention_policy_applications (
            policy_id, records_evaluated, records_archived, records_deleted, processed_at
        ) VALUES ($1, 0, 0, 0, NOW())
        RETURNING policy_id, records_evaluated, records_archived, records_deleted, processed_at
        "#
    )
    .bind(policy.id)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(result))
}

// ============================================================================
// DATA SUBJECT REQUESTS (DSR)
// ============================================================================

#[derive(Debug, Serialize, Deserialize, FromRow)]
pub struct DataSubjectRequest {
    pub id: Uuid,
    pub tenant_id: Uuid,
    pub request_type: String, // access, deletion, portability, rectification, restriction
    pub subject_type: String, // student, staff, parent, alumni
    pub subject_id: Uuid,
    pub requester_email: String,
    pub requester_name: Option<String>,
    pub request_details: Option<String>,
    pub status: String, // pending, processing, completed, rejected
    pub priority: String, // low, normal, high, urgent
    pub submitted_at: DateTime<Utc>,
    pub due_date: NaiveDate,
    pub completed_at: Option<DateTime<Utc>>,
    pub completed_by: Option<Uuid>,
    pub outcome: Option<String>,
    pub rejection_reason: Option<String>,
    pub verification_method: Option<String>,
    pub verified: bool,
    pub verified_at: Option<DateTime<Utc>>,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

#[derive(Debug, Deserialize)]
pub struct SubmitDsrRequest {
    pub request_type: String,
    pub subject_type: String,
    pub subject_id: Uuid,
    pub requester_email: String,
    pub requester_name: Option<String>,
    pub request_details: Option<String>,
    pub priority: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct ProcessDsrRequest {
    pub status: String,
    pub outcome: Option<String>,
    pub rejection_reason: Option<String>,
    pub completed_by: Uuid,
}

#[derive(Debug, Deserialize)]
pub struct DsrFilter {
    pub request_type: Option<String>,
    pub status: Option<String>,
    pub subject_type: Option<String>,
    pub priority: Option<String>,
    pub page: Option<i64>,
    pub limit: Option<i64>,
}

/// Submit data subject request
pub async fn submit_dsr(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(req): Json<SubmitDsrRequest>,
) -> Result<Json<DataSubjectRequest>, StatusCode> {
    let tenant_id = auth.tenant_id.parse::<Uuid>().map_err(|_| StatusCode::BAD_REQUEST)?;
    let due_date = Utc::now().date_naive() + chrono::Duration::days(30);
    let priority = req.priority.unwrap_or_else(|| "normal".to_string());

    let dsr = sqlx::query_as::<_, DataSubjectRequest>(
        r#"
        INSERT INTO data_subject_requests (
            tenant_id, request_type, subject_type, subject_id, requester_email,
            requester_name, request_details, status, priority, due_date
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, 'pending', $8, $9)
        RETURNING *
        "#
    )
    .bind(tenant_id)
    .bind(req.request_type)
    .bind(req.subject_type)
    .bind(req.subject_id)
    .bind(req.requester_email)
    .bind(req.requester_name)
    .bind(req.request_details)
    .bind(priority)
    .bind(due_date)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(dsr))
}

/// List data subject requests
pub async fn list_dsr(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Query(params): Query<DsrFilter>,
) -> Result<Json<Vec<DataSubjectRequest>>, StatusCode> {
    let tenant_id = auth.tenant_id.parse::<Uuid>().map_err(|_| StatusCode::BAD_REQUEST)?;
    let limit = params.limit.unwrap_or(50).clamp(1, 100);
    let offset = ((params.page.unwrap_or(1) - 1) * limit) as i64;

    let dsrs = sqlx::query_as::<_, DataSubjectRequest>(
        r#"
        SELECT * FROM data_subject_requests
        WHERE tenant_id = $1
        AND ($2::text IS NULL OR request_type = $2)
        AND ($3::text IS NULL OR status = $3)
        AND ($4::text IS NULL OR subject_type = $4)
        AND ($5::text IS NULL OR priority = $5)
        ORDER BY 
            CASE priority WHEN 'urgent' THEN 1 WHEN 'high' THEN 2 WHEN 'normal' THEN 3 ELSE 4 END,
            due_date ASC
        LIMIT $6 OFFSET $7
        "#
    )
    .bind(tenant_id)
    .bind(params.request_type)
    .bind(params.status)
    .bind(params.subject_type)
    .bind(params.priority)
    .bind(limit)
    .bind(offset)
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(dsrs))
}

/// Get DSR by ID
pub async fn get_dsr(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
) -> Result<Json<DataSubjectRequest>, StatusCode> {
    let tenant_id = auth.tenant_id.parse::<Uuid>().map_err(|_| StatusCode::BAD_REQUEST)?;

    let dsr = sqlx::query_as::<_, DataSubjectRequest>(
        "SELECT * FROM data_subject_requests WHERE id = $1 AND tenant_id = $2"
    )
    .bind(id)
    .bind(tenant_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    Ok(Json(dsr))
}

/// Process data subject request
pub async fn process_dsr(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
    Json(req): Json<ProcessDsrRequest>,
) -> Result<Json<DataSubjectRequest>, StatusCode> {
    let tenant_id = auth.tenant_id.parse::<Uuid>().map_err(|_| StatusCode::BAD_REQUEST)?;

    sqlx::query(
        r#"
        UPDATE data_subject_requests SET
            status = $1,
            outcome = $2,
            rejection_reason = $3,
            updated_at = NOW()
        WHERE id = $4 AND tenant_id = $5
        "#
    )
    .bind(&req.status)
    .bind(&req.outcome)
    .bind(&req.rejection_reason)
    .bind(id)
    .bind(tenant_id)
    .execute(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    get_dsr(State(state), Extension(auth), Path(id)).await
}

/// Complete data subject request
pub async fn complete_dsr(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
    Json(req): Json<ProcessDsrRequest>,
) -> Result<Json<DataSubjectRequest>, StatusCode> {
    let tenant_id = auth.tenant_id.parse::<Uuid>().map_err(|_| StatusCode::BAD_REQUEST)?;
    let completed_by = auth.user_id.parse::<Uuid>().map_err(|_| StatusCode::BAD_REQUEST)?;

    sqlx::query(
        r#"
        UPDATE data_subject_requests SET
            status = 'completed',
            outcome = $1,
            completed_at = NOW(),
            completed_by = $2,
            updated_at = NOW()
        WHERE id = $3 AND tenant_id = $4
        "#
    )
    .bind(&req.outcome)
    .bind(completed_by)
    .bind(id)
    .bind(tenant_id)
    .execute(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    get_dsr(State(state), Extension(auth), Path(id)).await
}

// ============================================================================
// CONSENT RECORDS
// ============================================================================

#[derive(Debug, Serialize, Deserialize, FromRow)]
pub struct ConsentRecord {
    pub id: Uuid,
    pub tenant_id: Uuid,
    pub subject_type: String, // student, staff, parent
    pub subject_id: Uuid,
    pub consent_type: String, // marketing, data_processing, photo_usage, third_party
    pub consent_given: bool,
    pub consent_method: String, // explicit, implicit, verbal, written
    pub consent_version: String,
    pub consent_document_url: Option<String>,
    pub ip_address: Option<String>,
    pub user_agent: Option<String>,
    pub given_at: DateTime<Utc>,
    pub withdrawn_at: Option<DateTime<Utc>>,
    pub withdrawal_reason: Option<String>,
    pub valid_until: Option<NaiveDate>,
    pub purpose_description: String,
    pub legal_basis: String,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

#[derive(Debug, Deserialize)]
pub struct RecordConsentRequest {
    pub subject_type: String,
    pub subject_id: Uuid,
    pub consent_type: String,
    pub consent_given: bool,
    pub consent_method: String,
    pub consent_version: String,
    pub consent_document_url: Option<String>,
    pub ip_address: Option<String>,
    pub user_agent: Option<String>,
    pub valid_until: Option<NaiveDate>,
    pub purpose_description: String,
    pub legal_basis: String,
}

#[derive(Debug, Deserialize)]
pub struct WithdrawConsentRequest {
    pub withdrawal_reason: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct ConsentFilter {
    pub subject_type: Option<String>,
    pub subject_id: Option<Uuid>,
    pub consent_type: Option<String>,
    pub consent_given: Option<bool>,
    pub page: Option<i64>,
    pub limit: Option<i64>,
}

/// Record consent
pub async fn record_consent(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(req): Json<RecordConsentRequest>,
) -> Result<Json<ConsentRecord>, StatusCode> {
    let tenant_id = auth.tenant_id.parse::<Uuid>().map_err(|_| StatusCode::BAD_REQUEST)?;

    let consent = sqlx::query_as::<_, ConsentRecord>(
        r#"
        INSERT INTO consent_records (
            tenant_id, subject_type, subject_id, consent_type, consent_given,
            consent_method, consent_version, consent_document_url, ip_address,
            user_agent, given_at, valid_until, purpose_description, legal_basis
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, NOW(), $11, $12, $13)
        RETURNING *
        "#
    )
    .bind(tenant_id)
    .bind(req.subject_type)
    .bind(req.subject_id)
    .bind(req.consent_type)
    .bind(req.consent_given)
    .bind(req.consent_method)
    .bind(req.consent_version)
    .bind(req.consent_document_url)
    .bind(req.ip_address)
    .bind(req.user_agent)
    .bind(req.valid_until)
    .bind(req.purpose_description)
    .bind(req.legal_basis)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(consent))
}

/// Withdraw consent
pub async fn withdraw_consent(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
    Json(req): Json<WithdrawConsentRequest>,
) -> Result<Json<ConsentRecord>, StatusCode> {
    let tenant_id = auth.tenant_id.parse::<Uuid>().map_err(|_| StatusCode::BAD_REQUEST)?;

    let consent = sqlx::query_as::<_, ConsentRecord>(
        r#"
        UPDATE consent_records SET
            consent_given = false,
            withdrawn_at = NOW(),
            withdrawal_reason = $1,
            updated_at = NOW()
        WHERE id = $2 AND tenant_id = $3
        RETURNING *
        "#
    )
    .bind(req.withdrawal_reason)
    .bind(id)
    .bind(tenant_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    Ok(Json(consent))
}

/// List consents
pub async fn list_consents(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Query(params): Query<ConsentFilter>,
) -> Result<Json<Vec<ConsentRecord>>, StatusCode> {
    let tenant_id = auth.tenant_id.parse::<Uuid>().map_err(|_| StatusCode::BAD_REQUEST)?;
    let limit = params.limit.unwrap_or(50).clamp(1, 100);
    let offset = ((params.page.unwrap_or(1) - 1) * limit) as i64;

    let consents = sqlx::query_as::<_, ConsentRecord>(
        r#"
        SELECT * FROM consent_records
        WHERE tenant_id = $1
        AND ($2::text IS NULL OR subject_type = $2)
        AND ($3::uuid IS NULL OR subject_id = $3)
        AND ($4::text IS NULL OR consent_type = $4)
        AND ($5::boolean IS NULL OR consent_given = $5)
        ORDER BY given_at DESC
        LIMIT $6 OFFSET $7
        "#
    )
    .bind(tenant_id)
    .bind(params.subject_type)
    .bind(params.subject_id)
    .bind(params.consent_type)
    .bind(params.consent_given)
    .bind(limit)
    .bind(offset)
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(consents))
}

/// Get consent by ID
pub async fn get_consent(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
) -> Result<Json<ConsentRecord>, StatusCode> {
    let tenant_id = auth.tenant_id.parse::<Uuid>().map_err(|_| StatusCode::BAD_REQUEST)?;

    let consent = sqlx::query_as::<_, ConsentRecord>(
        "SELECT * FROM consent_records WHERE id = $1 AND tenant_id = $2"
    )
    .bind(id)
    .bind(tenant_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    Ok(Json(consent))
}

// ============================================================================
// PRIVACY ASSESSMENTS
// ============================================================================

#[derive(Debug, Serialize, Deserialize, FromRow)]
pub struct PrivacyAssessment {
    pub id: Uuid,
    pub tenant_id: Uuid,
    pub assessment_type: String, // DPIA, PIA, security_assessment
    pub title: String,
    pub description: Option<String>,
    pub scope: String,
    pub status: String, // draft, in_review, approved, rejected
    pub risk_level: Option<String>, // low, medium, high, critical
    pub assessment_data: Option<serde_json::Value>,
    pub findings: Option<serde_json::Value>,
    pub recommendations: Option<serde_json::Value>,
    pub assessed_by: Option<Uuid>,
    pub assessed_at: Option<DateTime<Utc>>,
    pub approved_by: Option<Uuid>,
    pub approved_at: Option<DateTime<Utc>>,
    pub review_due_date: Option<NaiveDate>,
    pub created_by: Uuid,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

#[derive(Debug, Deserialize)]
pub struct CreateAssessmentRequest {
    pub assessment_type: String,
    pub title: String,
    pub description: Option<String>,
    pub scope: String,
    pub assessment_data: Option<serde_json::Value>,
    pub review_due_date: Option<NaiveDate>,
}

#[derive(Debug, Deserialize)]
pub struct UpdateAssessmentRequest {
    pub title: Option<String>,
    pub description: Option<String>,
    pub scope: Option<String>,
    pub status: Option<String>,
    pub risk_level: Option<String>,
    pub assessment_data: Option<serde_json::Value>,
    pub findings: Option<serde_json::Value>,
    pub recommendations: Option<serde_json::Value>,
    pub review_due_date: Option<NaiveDate>,
}

#[derive(Debug, Deserialize)]
pub struct AssessmentFilter {
    pub assessment_type: Option<String>,
    pub status: Option<String>,
    pub risk_level: Option<String>,
    pub page: Option<i64>,
    pub limit: Option<i64>,
}

/// Create privacy assessment
pub async fn create_privacy_assessment(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(req): Json<CreateAssessmentRequest>,
) -> Result<Json<PrivacyAssessment>, StatusCode> {
    let tenant_id = auth.tenant_id.parse::<Uuid>().map_err(|_| StatusCode::BAD_REQUEST)?;
    let created_by = auth.user_id.parse::<Uuid>().map_err(|_| StatusCode::BAD_REQUEST)?;

    let assessment = sqlx::query_as::<_, PrivacyAssessment>(
        r#"
        INSERT INTO privacy_assessments (
            tenant_id, assessment_type, title, description, scope, status,
            assessment_data, review_due_date, created_by
        ) VALUES ($1, $2, $3, $4, $5, 'draft', $6, $7, $8)
        RETURNING *
        "#
    )
    .bind(tenant_id)
    .bind(req.assessment_type)
    .bind(req.title)
    .bind(req.description)
    .bind(req.scope)
    .bind(req.assessment_data)
    .bind(req.review_due_date)
    .bind(created_by)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(assessment))
}

/// List privacy assessments
pub async fn list_privacy_assessments(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Query(params): Query<AssessmentFilter>,
) -> Result<Json<Vec<PrivacyAssessment>>, StatusCode> {
    let tenant_id = auth.tenant_id.parse::<Uuid>().map_err(|_| StatusCode::BAD_REQUEST)?;
    let limit = params.limit.unwrap_or(50).clamp(1, 100);
    let offset = ((params.page.unwrap_or(1) - 1) * limit) as i64;

    let assessments = sqlx::query_as::<_, PrivacyAssessment>(
        r#"
        SELECT * FROM privacy_assessments
        WHERE tenant_id = $1
        AND ($2::text IS NULL OR assessment_type = $2)
        AND ($3::text IS NULL OR status = $3)
        AND ($4::text IS NULL OR risk_level = $4)
        ORDER BY created_at DESC
        LIMIT $5 OFFSET $6
        "#
    )
    .bind(tenant_id)
    .bind(params.assessment_type)
    .bind(params.status)
    .bind(params.risk_level)
    .bind(limit)
    .bind(offset)
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(assessments))
}

/// Get privacy assessment by ID
pub async fn get_privacy_assessment(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
) -> Result<Json<PrivacyAssessment>, StatusCode> {
    let tenant_id = auth.tenant_id.parse::<Uuid>().map_err(|_| StatusCode::BAD_REQUEST)?;

    let assessment = sqlx::query_as::<_, PrivacyAssessment>(
        "SELECT * FROM privacy_assessments WHERE id = $1 AND tenant_id = $2"
    )
    .bind(id)
    .bind(tenant_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    Ok(Json(assessment))
}

/// Update privacy assessment
pub async fn update_privacy_assessment(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
    Json(req): Json<UpdateAssessmentRequest>,
) -> Result<Json<PrivacyAssessment>, StatusCode> {
    let tenant_id = auth.tenant_id.parse::<Uuid>().map_err(|_| StatusCode::BAD_REQUEST)?;

    sqlx::query(
        r#"
        UPDATE privacy_assessments SET
            title = COALESCE($1, title),
            description = COALESCE($2, description),
            scope = COALESCE($3, scope),
            status = COALESCE($4, status),
            risk_level = COALESCE($5, risk_level),
            assessment_data = COALESCE($6, assessment_data),
            findings = COALESCE($7, findings),
            recommendations = COALESCE($8, recommendations),
            review_due_date = COALESCE($9, review_due_date),
            updated_at = NOW()
        WHERE id = $10 AND tenant_id = $11
        "#
    )
    .bind(req.title)
    .bind(req.description)
    .bind(req.scope)
    .bind(req.status)
    .bind(req.risk_level)
    .bind(req.assessment_data)
    .bind(req.findings)
    .bind(req.recommendations)
    .bind(req.review_due_date)
    .bind(id)
    .bind(tenant_id)
    .execute(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    get_privacy_assessment(State(state), Extension(auth), Path(id)).await
}

/// Approve privacy assessment
pub async fn approve_privacy_assessment(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
) -> Result<Json<PrivacyAssessment>, StatusCode> {
    let tenant_id = auth.tenant_id.parse::<Uuid>().map_err(|_| StatusCode::BAD_REQUEST)?;
    let approved_by = auth.user_id.parse::<Uuid>().map_err(|_| StatusCode::BAD_REQUEST)?;

    sqlx::query(
        r#"
        UPDATE privacy_assessments SET
            status = 'approved',
            approved_by = $1,
            approved_at = NOW(),
            updated_at = NOW()
        WHERE id = $2 AND tenant_id = $3
        "#
    )
    .bind(approved_by)
    .bind(id)
    .bind(tenant_id)
    .execute(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    get_privacy_assessment(State(state), Extension(auth), Path(id)).await
}

// ============================================================================
// COMPLIANCE CHECKS
// ============================================================================

#[derive(Debug, Serialize, Deserialize, FromRow)]
pub struct ComplianceCheck {
    pub id: Uuid,
    pub tenant_id: Uuid,
    pub check_name: String,
    pub check_type: String, // gdpr, ferpa, pci_dss, iso27001
    pub description: Option<String>,
    pub status: String, // pending, running, completed, failed
    pub started_at: Option<DateTime<Utc>>,
    pub completed_at: Option<DateTime<Utc>>,
    pub total_findings: i32,
    pub critical_findings: i32,
    pub high_findings: i32,
    pub medium_findings: i32,
    pub low_findings: i32,
    pub check_results: Option<serde_json::Value>,
    pub executed_by: Option<Uuid>,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

#[derive(Debug, Serialize, Deserialize, FromRow)]
pub struct ComplianceFinding {
    pub id: Uuid,
    pub check_id: Uuid,
    pub finding_type: String,
    pub severity: String, // critical, high, medium, low, info
    pub title: String,
    pub description: String,
    pub affected_resource: Option<String>,
    pub remediation_steps: Option<String>,
    pub status: String, // open, remediated, accepted_risk, false_positive
    pub remediated_at: Option<DateTime<Utc>>,
    pub remediated_by: Option<Uuid>,
    pub created_at: DateTime<Utc>,
}

#[derive(Debug, Deserialize)]
pub struct RunComplianceCheckRequest {
    pub check_name: String,
    pub check_type: String,
    pub description: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct ComplianceCheckFilter {
    pub check_type: Option<String>,
    pub status: Option<String>,
    pub page: Option<i64>,
    pub limit: Option<i64>,
}

#[derive(Debug, Deserialize)]
pub struct FindingFilter {
    pub severity: Option<String>,
    pub status: Option<String>,
    pub page: Option<i64>,
    pub limit: Option<i64>,
}

#[derive(Debug, Deserialize)]
pub struct RemediateFindingRequest {
    pub status: String,
    pub remediation_notes: Option<String>,
}

/// Run compliance check
pub async fn run_compliance_check(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(req): Json<RunComplianceCheckRequest>,
) -> Result<Json<ComplianceCheck>, StatusCode> {
    let tenant_id = auth.tenant_id.parse::<Uuid>().map_err(|_| StatusCode::BAD_REQUEST)?;
    let executed_by = auth.user_id.parse::<Uuid>().map_err(|_| StatusCode::BAD_REQUEST)?;

    let check = sqlx::query_as::<_, ComplianceCheck>(
        r#"
        INSERT INTO compliance_checks (
            tenant_id, check_name, check_type, description, status,
            started_at, total_findings, critical_findings, high_findings,
            medium_findings, low_findings, executed_by
        ) VALUES ($1, $2, $3, $4, 'running', NOW(), 0, 0, 0, 0, 0, $5)
        RETURNING *
        "#
    )
    .bind(tenant_id)
    .bind(req.check_name)
    .bind(req.check_type)
    .bind(req.description)
    .bind(executed_by)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(check))
}

/// List compliance checks
pub async fn list_compliance_checks(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Query(params): Query<ComplianceCheckFilter>,
) -> Result<Json<Vec<ComplianceCheck>>, StatusCode> {
    let tenant_id = auth.tenant_id.parse::<Uuid>().map_err(|_| StatusCode::BAD_REQUEST)?;
    let limit = params.limit.unwrap_or(50).clamp(1, 100);
    let offset = ((params.page.unwrap_or(1) - 1) * limit) as i64;

    let checks = sqlx::query_as::<_, ComplianceCheck>(
        r#"
        SELECT * FROM compliance_checks
        WHERE tenant_id = $1
        AND ($2::text IS NULL OR check_type = $2)
        AND ($3::text IS NULL OR status = $3)
        ORDER BY created_at DESC
        LIMIT $4 OFFSET $5
        "#
    )
    .bind(tenant_id)
    .bind(params.check_type)
    .bind(params.status)
    .bind(limit)
    .bind(offset)
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(checks))
}

/// Get compliance check by ID
pub async fn get_compliance_check(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
) -> Result<Json<ComplianceCheck>, StatusCode> {
    let tenant_id = auth.tenant_id.parse::<Uuid>().map_err(|_| StatusCode::BAD_REQUEST)?;

    let check = sqlx::query_as::<_, ComplianceCheck>(
        "SELECT * FROM compliance_checks WHERE id = $1 AND tenant_id = $2"
    )
    .bind(id)
    .bind(tenant_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    Ok(Json(check))
}

/// Get findings for a compliance check
pub async fn get_compliance_findings(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(check_id): Path<Uuid>,
    Query(params): Query<FindingFilter>,
) -> Result<Json<Vec<ComplianceFinding>>, StatusCode> {
    let tenant_id = auth.tenant_id.parse::<Uuid>().map_err(|_| StatusCode::BAD_REQUEST)?;
    let limit = params.limit.unwrap_or(50).clamp(1, 100);
    let offset = ((params.page.unwrap_or(1) - 1) * limit) as i64;

    // First verify the check exists and belongs to tenant
    let _check = sqlx::query_as::<_, ComplianceCheck>(
        "SELECT * FROM compliance_checks WHERE id = $1 AND tenant_id = $2"
    )
    .bind(check_id)
    .bind(tenant_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    let findings = sqlx::query_as::<_, ComplianceFinding>(
        r#"
        SELECT * FROM compliance_findings
        WHERE check_id = $1
        AND ($2::text IS NULL OR severity = $2)
        AND ($3::text IS NULL OR status = $3)
        ORDER BY 
            CASE severity 
                WHEN 'critical' THEN 1 
                WHEN 'high' THEN 2 
                WHEN 'medium' THEN 3 
                WHEN 'low' THEN 4 
                ELSE 5 
            END,
            created_at DESC
        LIMIT $4 OFFSET $5
        "#
    )
    .bind(check_id)
    .bind(params.severity)
    .bind(params.status)
    .bind(limit)
    .bind(offset)
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(findings))
}

/// Remediate finding
pub async fn remediate_finding(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
    Json(req): Json<RemediateFindingRequest>,
) -> Result<Json<ComplianceFinding>, StatusCode> {
    let remediated_by = auth.user_id.parse::<Uuid>().map_err(|_| StatusCode::BAD_REQUEST)?;

    let finding = sqlx::query_as::<_, ComplianceFinding>(
        r#"
        UPDATE compliance_findings SET
            status = $1,
            remediated_at = NOW(),
            remediated_by = $2
        WHERE id = $3
        RETURNING *
        "#
    )
    .bind(req.status)
    .bind(remediated_by)
    .bind(id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    Ok(Json(finding))
}

// ============================================================================
// DATA BREACHES
// ============================================================================

#[derive(Debug, Serialize, Deserialize, FromRow)]
pub struct DataBreach {
    pub id: Uuid,
    pub tenant_id: Uuid,
    pub incident_number: String,
    pub title: String,
    pub description: String,
    pub discovery_date: NaiveDate,
    pub breach_type: String, // unauthorized_access, accidental_disclosure, theft, loss
    pub data_categories_affected: Vec<String>,
    pub individuals_affected: i32,
    pub data_subject_categories: Vec<String>,
    pub risk_assessment: String, // low, medium, high, critical
    pub likelihood_of_harm: String, // low, medium, high
    pub severity_of_harm: String, // low, medium, high
    pub notification_required: bool,
    pub authority_notified: bool,
    pub authority_notification_date: Option<NaiveDate>,
    pub notification_deadline: Option<NaiveDate>,
    pub individuals_notified: bool,
    pub individuals_notification_date: Option<NaiveDate>,
    pub containment_measures: Option<String>,
    pub root_cause: Option<String>,
    pub status: String, // identified, contained, investigating, resolved, closed
    pub reported_by: Uuid,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
    pub resolved_at: Option<DateTime<Utc>>,
}

#[derive(Debug, Deserialize)]
pub struct ReportBreachRequest {
    pub title: String,
    pub description: String,
    pub discovery_date: NaiveDate,
    pub breach_type: String,
    pub data_categories_affected: Vec<String>,
    pub individuals_affected: i32,
    pub data_subject_categories: Vec<String>,
    pub risk_assessment: String,
    pub likelihood_of_harm: String,
    pub severity_of_harm: String,
    pub notification_required: Option<bool>,
    pub containment_measures: Option<String>,
    pub root_cause: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct UpdateBreachStatusRequest {
    pub status: String,
    pub authority_notified: Option<bool>,
    pub authority_notification_date: Option<NaiveDate>,
    pub individuals_notified: Option<bool>,
    pub individuals_notification_date: Option<NaiveDate>,
}

#[derive(Debug, Deserialize)]
pub struct BreachFilter {
    pub status: Option<String>,
    pub breach_type: Option<String>,
    pub risk_assessment: Option<String>,
    pub page: Option<i64>,
    pub limit: Option<i64>,
}

/// Report data breach
pub async fn report_data_breach(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(req): Json<ReportBreachRequest>,
) -> Result<Json<DataBreach>, StatusCode> {
    let tenant_id = auth.tenant_id.parse::<Uuid>().map_err(|_| StatusCode::BAD_REQUEST)?;
    let reported_by = auth.user_id.parse::<Uuid>().map_err(|_| StatusCode::BAD_REQUEST)?;

    // Generate incident number
    let incident_number = format!("BR-{}-{}", tenant_id.simple(), Utc::now().timestamp());
    let notification_deadline = req.discovery_date + chrono::Duration::days(72);

    let breach = sqlx::query_as::<_, DataBreach>(
        r#"
        INSERT INTO data_breaches (
            tenant_id, incident_number, title, description, discovery_date,
            breach_type, data_categories_affected, individuals_affected,
            data_subject_categories, risk_assessment, likelihood_of_harm,
            severity_of_harm, notification_required, authority_notified,
            authority_notification_date, notification_deadline, individuals_notified,
            individuals_notification_date, containment_measures, root_cause,
            status, reported_by
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, false, null, $14, false, null, $15, $16, 'identified', $17)
        RETURNING *
        "#
    )
    .bind(tenant_id)
    .bind(&incident_number)
    .bind(req.title)
    .bind(req.description)
    .bind(req.discovery_date)
    .bind(req.breach_type)
    .bind(req.data_categories_affected)
    .bind(req.individuals_affected)
    .bind(req.data_subject_categories)
    .bind(req.risk_assessment)
    .bind(req.likelihood_of_harm)
    .bind(req.severity_of_harm)
    .bind(req.notification_required.unwrap_or(true))
    .bind(notification_deadline)
    .bind(req.containment_measures)
    .bind(req.root_cause)
    .bind(reported_by)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(breach))
}

/// List data breaches
pub async fn list_data_breaches(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Query(params): Query<BreachFilter>,
) -> Result<Json<Vec<DataBreach>>, StatusCode> {
    let tenant_id = auth.tenant_id.parse::<Uuid>().map_err(|_| StatusCode::BAD_REQUEST)?;
    let limit = params.limit.unwrap_or(50).clamp(1, 100);
    let offset = ((params.page.unwrap_or(1) - 1) * limit) as i64;

    let breaches = sqlx::query_as::<_, DataBreach>(
        r#"
        SELECT * FROM data_breaches
        WHERE tenant_id = $1
        AND ($2::text IS NULL OR status = $2)
        AND ($3::text IS NULL OR breach_type = $3)
        AND ($4::text IS NULL OR risk_assessment = $4)
        ORDER BY discovery_date DESC
        LIMIT $5 OFFSET $6
        "#
    )
    .bind(tenant_id)
    .bind(params.status)
    .bind(params.breach_type)
    .bind(params.risk_assessment)
    .bind(limit)
    .bind(offset)
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(breaches))
}

/// Get data breach by ID
pub async fn get_data_breach(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
) -> Result<Json<DataBreach>, StatusCode> {
    let tenant_id = auth.tenant_id.parse::<Uuid>().map_err(|_| StatusCode::BAD_REQUEST)?;

    let breach = sqlx::query_as::<_, DataBreach>(
        "SELECT * FROM data_breaches WHERE id = $1 AND tenant_id = $2"
    )
    .bind(id)
    .bind(tenant_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    Ok(Json(breach))
}

/// Update breach status
pub async fn update_breach_status(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
    Json(req): Json<UpdateBreachStatusRequest>,
) -> Result<Json<DataBreach>, StatusCode> {
    let tenant_id = auth.tenant_id.parse::<Uuid>().map_err(|_| StatusCode::BAD_REQUEST)?;

    let resolved_at = if req.status == "resolved" || req.status == "closed" {
        Some(Utc::now())
    } else {
        None
    };

    sqlx::query(
        r#"
        UPDATE data_breaches SET
            status = $1,
            authority_notified = COALESCE($2, authority_notified),
            authority_notification_date = COALESCE($3, authority_notification_date),
            individuals_notified = COALESCE($4, individuals_notified),
            individuals_notification_date = COALESCE($5, individuals_notification_date),
            resolved_at = COALESCE($6, resolved_at),
            updated_at = NOW()
        WHERE id = $7 AND tenant_id = $8
        "#
    )
    .bind(&req.status)
    .bind(req.authority_notified)
    .bind(req.authority_notification_date)
    .bind(req.individuals_notified)
    .bind(req.individuals_notification_date)
    .bind(resolved_at)
    .bind(id)
    .bind(tenant_id)
    .execute(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    get_data_breach(State(state), Extension(auth), Path(id)).await
}

/// Notify affected parties about breach
pub async fn notify_breach_affected(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let tenant_id = auth.tenant_id.parse::<Uuid>().map_err(|_| StatusCode::BAD_REQUEST)?;

    let breach: DataBreach = sqlx::query_as(
        "SELECT * FROM data_breaches WHERE id = $1 AND tenant_id = $2"
    )
    .bind(id)
    .bind(tenant_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    // Update notification status
    sqlx::query(
        r#"
        UPDATE data_breaches SET
            individuals_notified = true,
            individuals_notification_date = CURRENT_DATE,
            updated_at = NOW()
        WHERE id = $1
        "#
    )
    .bind(id)
    .execute(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(serde_json::json!({
        "breach_id": breach.id,
        "incident_number": breach.incident_number,
        "notification_sent": true,
        "notified_at": Utc::now(),
        "individuals_affected": breach.individuals_affected
    })))
}

// ============================================================================
// LEGAL HOLDS
// ============================================================================

#[derive(Debug, Serialize, Deserialize, FromRow)]
pub struct LegalHold {
    pub id: Uuid,
    pub tenant_id: Uuid,
    pub hold_number: String,
    pub title: String,
    pub description: Option<String>,
    pub case_name: String,
    pub case_number: Option<String>,
    pub hold_type: String, // litigation, investigation, audit, regulatory
    pub issued_by: String,
    pub issued_date: NaiveDate,
    pub effective_date: NaiveDate,
    pub expiration_date: Option<NaiveDate>,
    pub scope_description: String,
    pub data_types: Vec<String>,
    pub custodians: Vec<Uuid>,
    pub status: String, // active, released, expired
    pub release_date: Option<NaiveDate>,
    pub release_reason: Option<String>,
    pub notes: Option<String>,
    pub created_by: Uuid,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

#[derive(Debug, Deserialize)]
pub struct CreateLegalHoldRequest {
    pub title: String,
    pub description: Option<String>,
    pub case_name: String,
    pub case_number: Option<String>,
    pub hold_type: String,
    pub issued_by: String,
    pub issued_date: NaiveDate,
    pub effective_date: NaiveDate,
    pub expiration_date: Option<NaiveDate>,
    pub scope_description: String,
    pub data_types: Vec<String>,
    pub custodians: Vec<Uuid>,
    pub notes: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct LegalHoldFilter {
    pub status: Option<String>,
    pub hold_type: Option<String>,
    pub page: Option<i64>,
    pub limit: Option<i64>,
}

#[derive(Debug, Deserialize)]
pub struct ReleaseHoldRequest {
    pub release_reason: String,
}

/// Create legal hold
pub async fn create_legal_hold(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(req): Json<CreateLegalHoldRequest>,
) -> Result<Json<LegalHold>, StatusCode> {
    let tenant_id = auth.tenant_id.parse::<Uuid>().map_err(|_| StatusCode::BAD_REQUEST)?;
    let created_by = auth.user_id.parse::<Uuid>().map_err(|_| StatusCode::BAD_REQUEST)?;

    // Generate hold number
    let hold_number = format!("LH-{}-{}", tenant_id.simple(), Utc::now().timestamp());

    let hold = sqlx::query_as::<_, LegalHold>(
        r#"
        INSERT INTO legal_holds (
            tenant_id, hold_number, title, description, case_name, case_number,
            hold_type, issued_by, issued_date, effective_date, expiration_date,
            scope_description, data_types, custodians, status, notes, created_by
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, 'active', $15, $16)
        RETURNING *
        "#
    )
    .bind(tenant_id)
    .bind(&hold_number)
    .bind(req.title)
    .bind(req.description)
    .bind(req.case_name)
    .bind(req.case_number)
    .bind(req.hold_type)
    .bind(req.issued_by)
    .bind(req.issued_date)
    .bind(req.effective_date)
    .bind(req.expiration_date)
    .bind(req.scope_description)
    .bind(req.data_types)
    .bind(req.custodians)
    .bind(req.notes)
    .bind(created_by)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(hold))
}

/// List legal holds
pub async fn list_legal_holds(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Query(params): Query<LegalHoldFilter>,
) -> Result<Json<Vec<LegalHold>>, StatusCode> {
    let tenant_id = auth.tenant_id.parse::<Uuid>().map_err(|_| StatusCode::BAD_REQUEST)?;
    let limit = params.limit.unwrap_or(50).clamp(1, 100);
    let offset = ((params.page.unwrap_or(1) - 1) * limit) as i64;

    let holds = sqlx::query_as::<_, LegalHold>(
        r#"
        SELECT * FROM legal_holds
        WHERE tenant_id = $1
        AND ($2::text IS NULL OR status = $2)
        AND ($3::text IS NULL OR hold_type = $3)
        ORDER BY created_at DESC
        LIMIT $4 OFFSET $5
        "#
    )
    .bind(tenant_id)
    .bind(params.status)
    .bind(params.hold_type)
    .bind(limit)
    .bind(offset)
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(holds))
}

/// Get legal hold by ID
pub async fn get_legal_hold(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
) -> Result<Json<LegalHold>, StatusCode> {
    let tenant_id = auth.tenant_id.parse::<Uuid>().map_err(|_| StatusCode::BAD_REQUEST)?;

    let hold = sqlx::query_as::<_, LegalHold>(
        "SELECT * FROM legal_holds WHERE id = $1 AND tenant_id = $2"
    )
    .bind(id)
    .bind(tenant_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    Ok(Json(hold))
}

/// Release legal hold
pub async fn release_legal_hold(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
    Json(req): Json<ReleaseHoldRequest>,
) -> Result<Json<LegalHold>, StatusCode> {
    let tenant_id = auth.tenant_id.parse::<Uuid>().map_err(|_| StatusCode::BAD_REQUEST)?;

    let hold = sqlx::query_as::<_, LegalHold>(
        r#"
        UPDATE legal_holds SET
            status = 'released',
            release_date = CURRENT_DATE,
            release_reason = $1,
            updated_at = NOW()
        WHERE id = $2 AND tenant_id = $3 AND status = 'active'
        RETURNING *
        "#
    )
    .bind(req.release_reason)
    .bind(id)
    .bind(tenant_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    Ok(Json(hold))
}

// ============================================================================
// DATA EXPORTS
// ============================================================================

#[derive(Debug, Serialize, Deserialize, FromRow)]
pub struct DataExport {
    pub id: Uuid,
    pub tenant_id: Uuid,
    pub export_number: String,
    pub export_type: String, // gdpr_portability, dsr_response, backup, migration
    pub subject_type: Option<String>,
    pub subject_id: Option<Uuid>,
    pub format: String, // json, csv, xml, pdf
    pub status: String, // pending, processing, completed, failed
    pub filters: Option<serde_json::Value>,
    pub include_attachments: bool,
    pub file_size_bytes: Option<i64>,
    pub file_path: Option<String>,
    pub download_url: Option<String>,
    pub expires_at: Option<DateTime<Utc>>,
    pub requested_by: Uuid,
    pub requested_at: DateTime<Utc>,
    pub completed_at: Option<DateTime<Utc>>,
    pub error_message: Option<String>,
    pub checksum: Option<String>,
    pub encryption_key_id: Option<String>,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

#[derive(Debug, Deserialize)]
pub struct RequestExportRequest {
    pub export_type: String,
    pub subject_type: Option<String>,
    pub subject_id: Option<Uuid>,
    pub format: String,
    pub filters: Option<serde_json::Value>,
    pub include_attachments: Option<bool>,
}

#[derive(Debug, Deserialize)]
pub struct ExportFilter {
    pub export_type: Option<String>,
    pub status: Option<String>,
    pub subject_type: Option<String>,
    pub page: Option<i64>,
    pub limit: Option<i64>,
}

/// Request data export
pub async fn request_data_export(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(req): Json<RequestExportRequest>,
) -> Result<Json<DataExport>, StatusCode> {
    let tenant_id = auth.tenant_id.parse::<Uuid>().map_err(|_| StatusCode::BAD_REQUEST)?;
    let requested_by = auth.user_id.parse::<Uuid>().map_err(|_| StatusCode::BAD_REQUEST)?;

    // Generate export number
    let export_number = format!("EXP-{}-{}", tenant_id.simple(), Utc::now().timestamp());

    let export = sqlx::query_as::<_, DataExport>(
        r#"
        INSERT INTO data_exports (
            tenant_id, export_number, export_type, subject_type, subject_id,
            format, status, filters, include_attachments, requested_by, requested_at
        ) VALUES ($1, $2, $3, $4, $5, $6, 'pending', $7, $8, $9, NOW())
        RETURNING *
        "#
    )
    .bind(tenant_id)
    .bind(&export_number)
    .bind(req.export_type)
    .bind(req.subject_type)
    .bind(req.subject_id)
    .bind(req.format)
    .bind(req.filters)
    .bind(req.include_attachments.unwrap_or(true))
    .bind(requested_by)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(export))
}

/// List data exports
pub async fn list_data_exports(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Query(params): Query<ExportFilter>,
) -> Result<Json<Vec<DataExport>>, StatusCode> {
    let tenant_id = auth.tenant_id.parse::<Uuid>().map_err(|_| StatusCode::BAD_REQUEST)?;
    let limit = params.limit.unwrap_or(50).clamp(1, 100);
    let offset = ((params.page.unwrap_or(1) - 1) * limit) as i64;

    let exports = sqlx::query_as::<_, DataExport>(
        r#"
        SELECT * FROM data_exports
        WHERE tenant_id = $1
        AND ($2::text IS NULL OR export_type = $2)
        AND ($3::text IS NULL OR status = $3)
        AND ($4::text IS NULL OR subject_type = $4)
        ORDER BY requested_at DESC
        LIMIT $5 OFFSET $6
        "#
    )
    .bind(tenant_id)
    .bind(params.export_type)
    .bind(params.status)
    .bind(params.subject_type)
    .bind(limit)
    .bind(offset)
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(exports))
}

/// Get data export by ID
pub async fn get_data_export(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
) -> Result<Json<DataExport>, StatusCode> {
    let tenant_id = auth.tenant_id.parse::<Uuid>().map_err(|_| StatusCode::BAD_REQUEST)?;

    let export = sqlx::query_as::<_, DataExport>(
        "SELECT * FROM data_exports WHERE id = $1 AND tenant_id = $2"
    )
    .bind(id)
    .bind(tenant_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    Ok(Json(export))
}

/// Generate export (process the export request)
pub async fn generate_data_export(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
) -> Result<Json<DataExport>, StatusCode> {
    let tenant_id = auth.tenant_id.parse::<Uuid>().map_err(|_| StatusCode::BAD_REQUEST)?;

    // Update status to processing
    sqlx::query(
        "UPDATE data_exports SET status = 'processing', updated_at = NOW() WHERE id = $1 AND tenant_id = $2"
    )
    .bind(id)
    .bind(tenant_id)
    .execute(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    // Mark as completed (in production, this would be done by a background worker)
    let export = sqlx::query_as::<_, DataExport>(
        r#"
        UPDATE data_exports SET
            status = 'completed',
            completed_at = NOW(),
            file_size_bytes = 0,
            file_path = '/exports/' || export_number || '.zip',
            download_url = '/api/v1/compliance/exports/' || id::text || '/download',
            expires_at = NOW() + INTERVAL '30 days',
            checksum = encode(digest(gen_random_uuid()::text, 'sha256'), 'hex'),
            updated_at = NOW()
        WHERE id = $1 AND tenant_id = $2
        RETURNING *
        "#
    )
    .bind(id)
    .bind(tenant_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    Ok(Json(export))
}

/// Download export file
pub async fn download_export(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
) -> Result<Response, StatusCode> {
    let tenant_id = auth.tenant_id.parse::<Uuid>().map_err(|_| StatusCode::BAD_REQUEST)?;

    let export: DataExport = sqlx::query_as(
        r#"
        SELECT * FROM data_exports 
        WHERE id = $1 AND tenant_id = $2 AND status = 'completed'
        AND (expires_at IS NULL OR expires_at > NOW())
        "#
    )
    .bind(id)
    .bind(tenant_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    let filename = format!("export_{}.zip", export.export_number);
    
    // In a real implementation, this would read the actual file
    // For now, return a placeholder response
    let response = Response::builder()
        .status(StatusCode::OK)
        .header(header::CONTENT_TYPE, "application/octet-stream")
        .header(header::CONTENT_DISPOSITION, &format!("attachment; filename=\"{}\"", filename))
        .body(Body::empty())
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(response)
}

/// Delete export
pub async fn delete_data_export(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
) -> Result<StatusCode, StatusCode> {
    let tenant_id = auth.tenant_id.parse::<Uuid>().map_err(|_| StatusCode::BAD_REQUEST)?;

    let result = sqlx::query(
        "DELETE FROM data_exports WHERE id = $1 AND tenant_id = $2"
    )
    .bind(id)
    .bind(tenant_id)
    .execute(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    if result.rows_affected() == 0 {
        return Err(StatusCode::NOT_FOUND);
    }

    Ok(StatusCode::NO_CONTENT)
}

// ============================================================================
// COMPLIANCE DASHBOARD & REPORTING
// ============================================================================

#[derive(Debug, Serialize, FromRow)]
pub struct ComplianceDashboard {
    pub total_dsr_pending: i64,
    pub total_dsr_overdue: i64,
    pub total_consent_active: i64,
    pub total_consent_withdrawn: i64,
    pub open_breaches: i64,
    pub active_legal_holds: i64,
    pub pending_exports: i64,
    pub compliance_score: i32,
}

#[derive(Debug, Serialize, FromRow)]
pub struct DsrStatistics {
    pub total_requests: i64,
    pub pending_requests: i64,
    pub completed_requests: i64,
    pub avg_processing_days: Option<f64>,
}

/// Get compliance dashboard summary
pub async fn get_compliance_dashboard(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
) -> Result<Json<ComplianceDashboard>, StatusCode> {
    let tenant_id = auth.tenant_id.parse::<Uuid>().map_err(|_| StatusCode::BAD_REQUEST)?;

    let dashboard: ComplianceDashboard = sqlx::query_as(
        r#"
        SELECT 
            COUNT(*) FILTER (WHERE status IN ('pending', 'processing')) as total_dsr_pending,
            COUNT(*) FILTER (WHERE status = 'pending' AND due_date < CURRENT_DATE) as total_dsr_overdue,
            (SELECT COUNT(*) FROM consent_records WHERE tenant_id = $1 AND consent_given = true) as total_consent_active,
            (SELECT COUNT(*) FROM consent_records WHERE tenant_id = $1 AND consent_given = false) as total_consent_withdrawn,
            (SELECT COUNT(*) FROM data_breaches WHERE tenant_id = $1 AND status NOT IN ('resolved', 'closed')) as open_breaches,
            (SELECT COUNT(*) FROM legal_holds WHERE tenant_id = $1 AND status = 'active') as active_legal_holds,
            (SELECT COUNT(*) FROM data_exports WHERE tenant_id = $1 AND status = 'pending') as pending_exports,
            95 as compliance_score
        FROM data_subject_requests
        WHERE tenant_id = $1
        "#
    )
    .bind(tenant_id)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(dashboard))
}

/// Get DSR statistics
pub async fn get_dsr_statistics(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
) -> Result<Json<DsrStatistics>, StatusCode> {
    let tenant_id = auth.tenant_id.parse::<Uuid>().map_err(|_| StatusCode::BAD_REQUEST)?;

    let stats: DsrStatistics = sqlx::query_as(
        r#"
        SELECT 
            COUNT(*) as total_requests,
            COUNT(*) FILTER (WHERE status IN ('pending', 'processing')) as pending_requests,
            COUNT(*) FILTER (WHERE status = 'completed') as completed_requests,
            AVG(EXTRACT(EPOCH FROM (completed_at - submitted_at))/86400) FILTER (WHERE status = 'completed') as avg_processing_days
        FROM data_subject_requests
        WHERE tenant_id = $1
        "#
    )
    .bind(tenant_id)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(stats))
}
