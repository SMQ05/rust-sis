//! Import/Export Module Handlers
//!
//! Handles data import, export, bulk operations, validation rules, and API integrations.

use axum::{
    extract::{Path, Query, State},
    http::StatusCode,
    Extension, Json,
};
use chrono::{DateTime, Utc};
use serde::{Deserialize, Serialize};
use serde_json::Value as JsonValue;
use sqlx::Row;
use std::sync::Arc;
use uuid::Uuid;

use crate::{
    middleware::auth::AuthUser,
    AppState,
};

// ============================================================================
// Request/Response Models
// ============================================================================

/// Import file upload request
#[derive(Debug, Deserialize)]
pub struct UploadImportRequest {
    pub file_name: String,
    pub file_content: String, // base64 encoded
    pub file_type: String,    // csv, xlsx, json
    pub target_entity: String, // students, staff, courses, etc.
    pub mapping_config: Option<JsonValue>,
}

/// Import job response
#[derive(Debug, Serialize)]
pub struct ImportJob {
    pub id: Uuid,
    pub file_name: String,
    pub file_type: String,
    pub target_entity: String,
    pub status: String,
    pub total_rows: i64,
    pub processed_rows: i64,
    pub success_rows: i64,
    pub error_rows: i64,
    pub created_by: Uuid,
    pub created_at: DateTime<Utc>,
    pub completed_at: Option<DateTime<Utc>>,
    pub error_log: Option<JsonValue>,
}

/// Export job request
#[derive(Debug, Deserialize)]
pub struct CreateExportRequest {
    pub entity_type: String, // students, staff, fees, etc.
    pub export_format: String, // csv, xlsx, pdf, json
    pub filters: Option<JsonValue>,
    pub columns: Option<Vec<String>>,
    pub include_headers: Option<bool>,
}

/// Export job response
#[derive(Debug, Serialize)]
pub struct ExportJob {
    pub id: Uuid,
    pub entity_type: String,
    pub export_format: String,
    pub status: String,
    pub file_url: Option<String>,
    pub file_size: Option<i64>,
    pub total_records: Option<i64>,
    pub created_by: Uuid,
    pub created_at: DateTime<Utc>,
    pub expires_at: DateTime<Utc>,
}

/// Data template
#[derive(Debug, Serialize)]
pub struct DataTemplate {
    pub id: Uuid,
    pub name: String,
    pub entity_type: String,
    pub description: Option<String>,
    pub file_url: String,
    pub file_format: String,
    pub columns: JsonValue,
    pub sample_data: Option<JsonValue>,
    pub created_at: DateTime<Utc>,
}

/// Bulk operation request
#[derive(Debug, Deserialize)]
pub struct BulkOperationRequest {
    pub operation_type: String, // update, delete, promote, transfer
    pub target_entity: String,
    pub filters: JsonValue,
    pub updates: Option<JsonValue>,
    pub reason: Option<String>,
}

/// Bulk operation response
#[derive(Debug, Serialize)]
pub struct BulkOperation {
    pub id: Uuid,
    pub operation_type: String,
    pub target_entity: String,
    pub status: String,
    pub total_records: i64,
    pub processed_records: i64,
    pub success_count: i64,
    pub error_count: i64,
    pub created_by: Uuid,
    pub created_at: DateTime<Utc>,
    pub completed_at: Option<DateTime<Utc>>,
    pub result_summary: Option<JsonValue>,
}

/// Validation rule
#[derive(Debug, Serialize)]
pub struct ValidationRule {
    pub id: Uuid,
    pub entity_type: String,
    pub field_name: String,
    pub rule_type: String, // required, format, range, unique, custom
    pub rule_config: JsonValue,
    pub error_message: String,
    pub is_active: bool,
    pub priority: i32,
    pub created_at: DateTime<Utc>,
}

/// API integration
#[derive(Debug, Serialize)]
pub struct ApiIntegration {
    pub id: Uuid,
    pub name: String,
    pub integration_type: String, // lms, payment, sms, email, etc.
    pub provider: String,
    pub base_url: String,
    pub auth_type: String, // api_key, oauth, basic
    pub config: JsonValue,
    pub is_active: bool,
    pub last_sync_at: Option<DateTime<Utc>>,
    pub sync_status: Option<String>,
    pub created_at: DateTime<Utc>,
}

/// Create/update API integration request
#[derive(Debug, Deserialize)]
pub struct ApiIntegrationRequest {
    pub name: String,
    pub integration_type: String,
    pub provider: String,
    pub base_url: String,
    pub auth_type: String,
    pub config: JsonValue,
    pub credentials: JsonValue,
    pub is_active: bool,
}

/// Query parameters
#[derive(Debug, Deserialize)]
pub struct ListImportJobsQuery {
    pub page: Option<i64>,
    pub per_page: Option<i64>,
    pub status: Option<String>,
    pub target_entity: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct ListExportJobsQuery {
    pub page: Option<i64>,
    pub per_page: Option<i64>,
    pub status: Option<String>,
    pub entity_type: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct ListBulkOperationsQuery {
    pub page: Option<i64>,
    pub per_page: Option<i64>,
    pub status: Option<String>,
    pub target_entity: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct ListValidationRulesQuery {
    pub entity_type: Option<String>,
    pub is_active: Option<bool>,
}

#[derive(Debug, Deserialize)]
pub struct ListApiIntegrationsQuery {
    pub integration_type: Option<String>,
    pub is_active: Option<bool>,
}

#[derive(Debug, Deserialize)]
pub struct TestValidationRequest {
    pub entity_type: String,
    pub data: JsonValue,
}

#[derive(Debug, Deserialize)]
pub struct PreviewBulkRequest {
    pub operation_type: String,
    pub target_entity: String,
    pub filters: JsonValue,
    pub updates: Option<JsonValue>,
}

#[derive(Debug, Serialize)]
pub struct PreviewBulkResult {
    pub total_affected: i64,
    pub sample_records: Vec<JsonValue>,
    pub warnings: Vec<String>,
}

#[derive(Debug, Deserialize)]
pub struct ImportValidationRequest {
    pub import_job_id: Uuid,
}

#[derive(Debug, Deserialize)]
pub struct ImportPreviewRequest {
    pub import_job_id: Uuid,
    pub max_rows: Option<i64>,
}

#[derive(Debug, Serialize)]
pub struct ImportPreviewResult {
    pub total_rows: i64,
    pub headers: Vec<String>,
    pub sample_rows: Vec<JsonValue>,
    pub validation_errors: Vec<ValidationError>,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct ValidationError {
    pub row_number: i64,
    pub field: String,
    pub error: String,
}

// ============================================================================
// Helper Functions
// ============================================================================

fn parse_tenant_id(auth: &AuthUser) -> Result<Uuid, StatusCode> {
    auth.tenant_id.parse().map_err(|_| StatusCode::UNAUTHORIZED)
}

fn parse_user_id(auth: &AuthUser) -> Result<Uuid, StatusCode> {
    auth.user_id.parse().map_err(|_| StatusCode::UNAUTHORIZED)
}


// ============================================================================
// Import Job Handlers
// ============================================================================

/// Upload import file - creates a new import job
pub async fn upload_import_file(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(req): Json<UploadImportRequest>,
) -> Result<(StatusCode, Json<ImportJob>), StatusCode> {
    let tenant_id = parse_tenant_id(&auth)?;
    let user_id = parse_user_id(&auth)?;

    let row = sqlx::query(
        r#"INSERT INTO import_jobs (
            id, tenant_id, file_name, file_type, target_entity,
            file_content, mapping_config, status, total_rows,
            processed_rows, success_rows, error_rows,
            created_by, created_at, error_log
        ) VALUES (
            $1, $2, $3, $4, $5, $6, $7, 'pending', 0, 0, 0, 0,
            $8, NOW(), NULL
        ) RETURNING 
            id, file_name, file_type, target_entity, status,
            total_rows, processed_rows, success_rows, error_rows,
            created_by, created_at, completed_at, error_log"#
    )
    .bind(Uuid::new_v4())
    .bind(tenant_id)
    .bind(&req.file_name)
    .bind(&req.file_type)
    .bind(&req.target_entity)
    .bind(&req.file_content)
    .bind(req.mapping_config)
    .bind(user_id)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    let job = ImportJob {
        id: row.get("id"),
        file_name: row.get("file_name"),
        file_type: row.get("file_type"),
        target_entity: row.get("target_entity"),
        status: row.get("status"),
        total_rows: row.get("total_rows"),
        processed_rows: row.get("processed_rows"),
        success_rows: row.get("success_rows"),
        error_rows: row.get("error_rows"),
        created_by: row.get("created_by"),
        created_at: row.get("created_at"),
        completed_at: row.get("completed_at"),
        error_log: row.get("error_log"),
    };

    Ok((StatusCode::CREATED, Json(job)))
}

/// Validate import file
pub async fn validate_import(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(req): Json<ImportValidationRequest>,
) -> Result<Json<ImportJob>, StatusCode> {
    let tenant_id = parse_tenant_id(&auth)?;

    // Update status to validating
    sqlx::query(
        "UPDATE import_jobs SET status = 'validating', updated_at = NOW() 
         WHERE id = $1 AND tenant_id = $2"
    )
    .bind(req.import_job_id)
    .bind(tenant_id)
    .execute(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    // Get import job details
    let row = sqlx::query(
        r#"SELECT 
            id, file_name, file_type, target_entity, status,
            total_rows, processed_rows, success_rows, error_rows,
            created_by, created_at, completed_at, error_log
         FROM import_jobs 
         WHERE id = $1 AND tenant_id = $2"#
    )
    .bind(req.import_job_id)
    .bind(tenant_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    let job = ImportJob {
        id: row.get("id"),
        file_name: row.get("file_name"),
        file_type: row.get("file_type"),
        target_entity: row.get("target_entity"),
        status: row.get("status"),
        total_rows: row.get("total_rows"),
        processed_rows: row.get("processed_rows"),
        success_rows: row.get("success_rows"),
        error_rows: row.get("error_rows"),
        created_by: row.get("created_by"),
        created_at: row.get("created_at"),
        completed_at: row.get("completed_at"),
        error_log: row.get("error_log"),
    };

    Ok(Json(job))
}

/// Get import preview
pub async fn preview_import(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Query(req): Query<ImportPreviewRequest>,
) -> Result<Json<ImportPreviewResult>, StatusCode> {
    let tenant_id = parse_tenant_id(&auth)?;
    let max_rows = req.max_rows.unwrap_or(10).clamp(1, 100);

    // Fetch total rows from import job
    let row = sqlx::query(
        "SELECT total_rows FROM import_jobs WHERE id = $1 AND tenant_id = $2"
    )
    .bind(req.import_job_id)
    .bind(tenant_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    let total_rows: i64 = row.get("total_rows");

    // Fetch sample rows
    let samples = sqlx::query_scalar::<_, JsonValue>(
        r#"SELECT COALESCE(
            json_agg(row_data) FILTER (WHERE row_number <= $2),
            '[]'::json
        )
        FROM (
            SELECT json_build_object('row', row_number, 'data', preview_data) as row_data,
                   row_number
            FROM import_preview_rows 
            WHERE import_job_id = $1 
        ) t"#
    )
    .bind(req.import_job_id)
    .bind(max_rows)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    let sample_records = samples.as_array().map(|a| a.clone()).unwrap_or_default();

    // Fetch validation errors
    let errors = sqlx::query_scalar::<_, JsonValue>(
        r#"SELECT COALESCE(
            json_agg(json_build_object('row_number', row_number, 'field', field_name, 'error', error_message)),
            '[]'::json
        )
        FROM import_validation_errors 
        WHERE import_job_id = $1"#
    )
    .bind(req.import_job_id)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    let validation_errors: Vec<ValidationError> = serde_json::from_value(errors).unwrap_or_default();

    let preview = ImportPreviewResult {
        total_rows,
        headers: vec![],
        sample_rows: sample_records,
        validation_errors,
    };

    Ok(Json(preview))
}

/// Execute import job
pub async fn execute_import(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
) -> Result<Json<ImportJob>, StatusCode> {
    let tenant_id = parse_tenant_id(&auth)?;

    // Update status to importing
    sqlx::query(
        "UPDATE import_jobs SET status = 'importing', updated_at = NOW() 
         WHERE id = $1 AND tenant_id = $2 AND status IN ('pending', 'validated')"
    )
    .bind(id)
    .bind(tenant_id)
    .execute(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    let row = sqlx::query(
        r#"SELECT 
            id, file_name, file_type, target_entity, status,
            total_rows, processed_rows, success_rows, error_rows,
            created_by, created_at, completed_at, error_log
         FROM import_jobs 
         WHERE id = $1 AND tenant_id = $2"#
    )
    .bind(id)
    .bind(tenant_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    let job = ImportJob {
        id: row.get("id"),
        file_name: row.get("file_name"),
        file_type: row.get("file_type"),
        target_entity: row.get("target_entity"),
        status: row.get("status"),
        total_rows: row.get("total_rows"),
        processed_rows: row.get("processed_rows"),
        success_rows: row.get("success_rows"),
        error_rows: row.get("error_rows"),
        created_by: row.get("created_by"),
        created_at: row.get("created_at"),
        completed_at: row.get("completed_at"),
        error_log: row.get("error_log"),
    };

    Ok(Json(job))
}

/// List import jobs
pub async fn list_import_jobs(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Query(query): Query<ListImportJobsQuery>,
) -> Result<Json<Vec<ImportJob>>, StatusCode> {
    let tenant_id = parse_tenant_id(&auth)?;
    let per_page = query.per_page.unwrap_or(50).clamp(1, 100);
    let offset = ((query.page.unwrap_or(1) - 1) * per_page) as i64;

    let rows = sqlx::query(
        r#"SELECT 
            id, file_name, file_type, target_entity, status,
            total_rows, processed_rows, success_rows, error_rows,
            created_by, created_at, completed_at, error_log
         FROM import_jobs 
         WHERE tenant_id = $1
         AND ($2::text IS NULL OR status = $2)
         AND ($3::text IS NULL OR target_entity = $3)
         ORDER BY created_at DESC
         LIMIT $4 OFFSET $5"#
    )
    .bind(tenant_id)
    .bind(query.status)
    .bind(query.target_entity)
    .bind(per_page)
    .bind(offset)
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    let jobs: Vec<ImportJob> = rows.iter().map(|row| ImportJob {
        id: row.get("id"),
        file_name: row.get("file_name"),
        file_type: row.get("file_type"),
        target_entity: row.get("target_entity"),
        status: row.get("status"),
        total_rows: row.get("total_rows"),
        processed_rows: row.get("processed_rows"),
        success_rows: row.get("success_rows"),
        error_rows: row.get("error_rows"),
        created_by: row.get("created_by"),
        created_at: row.get("created_at"),
        completed_at: row.get("completed_at"),
        error_log: row.get("error_log"),
    }).collect();

    Ok(Json(jobs))
}

/// Get import errors
pub async fn get_import_errors(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
) -> Result<Json<JsonValue>, StatusCode> {
    let tenant_id = parse_tenant_id(&auth)?;

    let errors = sqlx::query_scalar::<_, JsonValue>(
        r#"SELECT COALESCE(
            (SELECT json_agg(json_build_object(
                'row_number', row_number,
                'field', field_name,
                'error', error_message,
                'raw_value', raw_value
            ))
            FROM import_validation_errors 
            WHERE import_job_id = $1),
            '[]'::json
        )"#
    )
    .bind(id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    Ok(Json(errors))
}

/// Cancel import job
pub async fn cancel_import(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
) -> Result<Json<ImportJob>, StatusCode> {
    let tenant_id = parse_tenant_id(&auth)?;

    let row = sqlx::query(
        r#"UPDATE import_jobs 
         SET status = 'cancelled', updated_at = NOW()
         WHERE id = $1 AND tenant_id = $2 AND status IN ('pending', 'validating')
         RETURNING 
            id, file_name, file_type, target_entity, status,
            total_rows, processed_rows, success_rows, error_rows,
            created_by, created_at, completed_at, error_log"#
    )
    .bind(id)
    .bind(tenant_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    let job = ImportJob {
        id: row.get("id"),
        file_name: row.get("file_name"),
        file_type: row.get("file_type"),
        target_entity: row.get("target_entity"),
        status: row.get("status"),
        total_rows: row.get("total_rows"),
        processed_rows: row.get("processed_rows"),
        success_rows: row.get("success_rows"),
        error_rows: row.get("error_rows"),
        created_by: row.get("created_by"),
        created_at: row.get("created_at"),
        completed_at: row.get("completed_at"),
        error_log: row.get("error_log"),
    };

    Ok(Json(job))
}

/// Get import job by ID
pub async fn get_import_job(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
) -> Result<Json<ImportJob>, StatusCode> {
    let tenant_id = parse_tenant_id(&auth)?;

    let row = sqlx::query(
        r#"SELECT 
            id, file_name, file_type, target_entity, status,
            total_rows, processed_rows, success_rows, error_rows,
            created_by, created_at, completed_at, error_log
         FROM import_jobs 
         WHERE id = $1 AND tenant_id = $2"#
    )
    .bind(id)
    .bind(tenant_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    let job = ImportJob {
        id: row.get("id"),
        file_name: row.get("file_name"),
        file_type: row.get("file_type"),
        target_entity: row.get("target_entity"),
        status: row.get("status"),
        total_rows: row.get("total_rows"),
        processed_rows: row.get("processed_rows"),
        success_rows: row.get("success_rows"),
        error_rows: row.get("error_rows"),
        created_by: row.get("created_by"),
        created_at: row.get("created_at"),
        completed_at: row.get("completed_at"),
        error_log: row.get("error_log"),
    };

    Ok(Json(job))
}


// ============================================================================
// Export Job Handlers
// ============================================================================

/// Create export job
pub async fn create_export(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(req): Json<CreateExportRequest>,
) -> Result<(StatusCode, Json<ExportJob>), StatusCode> {
    let tenant_id = parse_tenant_id(&auth)?;
    let user_id = parse_user_id(&auth)?;

    let row = sqlx::query(
        r#"INSERT INTO export_jobs (
            id, tenant_id, entity_type, export_format, filters,
            columns, include_headers, status, file_url, file_size,
            total_records, created_by, created_at, expires_at
        ) VALUES (
            $1, $2, $3, $4, $5, $6, COALESCE($7, true), 'pending',
            NULL, NULL, NULL, $8, NOW(), NOW() + INTERVAL '7 days'
        ) RETURNING 
            id, entity_type, export_format, status,
            file_url, file_size, total_records,
            created_by, created_at, expires_at"#
    )
    .bind(Uuid::new_v4())
    .bind(tenant_id)
    .bind(&req.entity_type)
    .bind(&req.export_format)
    .bind(req.filters)
    .bind(req.columns.map(|c| serde_json::json!(c)))
    .bind(req.include_headers)
    .bind(user_id)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    let job = ExportJob {
        id: row.get("id"),
        entity_type: row.get("entity_type"),
        export_format: row.get("export_format"),
        status: row.get("status"),
        file_url: row.get("file_url"),
        file_size: row.get("file_size"),
        total_records: row.get("total_records"),
        created_by: row.get("created_by"),
        created_at: row.get("created_at"),
        expires_at: row.get("expires_at"),
    };

    Ok((StatusCode::CREATED, Json(job)))
}

/// List export jobs
pub async fn list_export_jobs(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Query(query): Query<ListExportJobsQuery>,
) -> Result<Json<Vec<ExportJob>>, StatusCode> {
    let tenant_id = parse_tenant_id(&auth)?;
    let per_page = query.per_page.unwrap_or(50).clamp(1, 100);
    let offset = ((query.page.unwrap_or(1) - 1) * per_page) as i64;

    let rows = sqlx::query(
        r#"SELECT 
            id, entity_type, export_format, status,
            file_url, file_size, total_records,
            created_by, created_at, expires_at
         FROM export_jobs 
         WHERE tenant_id = $1
         AND ($2::text IS NULL OR status = $2)
         AND ($3::text IS NULL OR entity_type = $3)
         ORDER BY created_at DESC
         LIMIT $4 OFFSET $5"#
    )
    .bind(tenant_id)
    .bind(query.status)
    .bind(query.entity_type)
    .bind(per_page)
    .bind(offset)
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    let jobs: Vec<ExportJob> = rows.iter().map(|row| ExportJob {
        id: row.get("id"),
        entity_type: row.get("entity_type"),
        export_format: row.get("export_format"),
        status: row.get("status"),
        file_url: row.get("file_url"),
        file_size: row.get("file_size"),
        total_records: row.get("total_records"),
        created_by: row.get("created_by"),
        created_at: row.get("created_at"),
        expires_at: row.get("expires_at"),
    }).collect();

    Ok(Json(jobs))
}

/// Get export job by ID
pub async fn get_export_job(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
) -> Result<Json<ExportJob>, StatusCode> {
    let tenant_id = parse_tenant_id(&auth)?;

    let row = sqlx::query(
        r#"SELECT 
            id, entity_type, export_format, status,
            file_url, file_size, total_records,
            created_by, created_at, expires_at
         FROM export_jobs 
         WHERE id = $1 AND tenant_id = $2"#
    )
    .bind(id)
    .bind(tenant_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    let job = ExportJob {
        id: row.get("id"),
        entity_type: row.get("entity_type"),
        export_format: row.get("export_format"),
        status: row.get("status"),
        file_url: row.get("file_url"),
        file_size: row.get("file_size"),
        total_records: row.get("total_records"),
        created_by: row.get("created_by"),
        created_at: row.get("created_at"),
        expires_at: row.get("expires_at"),
    };

    Ok(Json(job))
}

/// Download export file
pub async fn download_export(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let tenant_id = parse_tenant_id(&auth)?;

    let row = sqlx::query(
        r#"SELECT 
            id, entity_type, export_format, status,
            file_url, file_size, total_records,
            created_by, created_at, expires_at
         FROM export_jobs 
         WHERE id = $1 AND tenant_id = $2 AND status = 'completed'"#
    )
    .bind(id)
    .bind(tenant_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    let expires_at: DateTime<Utc> = row.get("expires_at");
    if expires_at < Utc::now() {
        return Err(StatusCode::GONE);
    }

    let file_url: Option<String> = row.get("file_url");
    let export_format: String = row.get("export_format");
    let file_name = format!("export_{}.{}", id, export_format);

    Ok(Json(serde_json::json!({
        "download_url": file_url,
        "file_name": file_name,
        "expires_at": expires_at
    })))
}

/// Delete export job
pub async fn delete_export(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
) -> Result<StatusCode, StatusCode> {
    let tenant_id = parse_tenant_id(&auth)?;

    let result = sqlx::query(
        "DELETE FROM export_jobs WHERE id = $1 AND tenant_id = $2"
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
// Data Template Handlers
// ============================================================================

/// List data templates
pub async fn list_data_templates(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Query(query): Query<ListValidationRulesQuery>,
) -> Result<Json<Vec<DataTemplate>>, StatusCode> {
    let tenant_id = parse_tenant_id(&auth)?;

    let rows = sqlx::query(
        r#"SELECT 
            id, name, entity_type, description, file_url, file_format,
            columns, sample_data, created_at
         FROM data_templates 
         WHERE (tenant_id = $1 OR tenant_id IS NULL)
         AND ($2::text IS NULL OR entity_type = $2)
         AND is_active = true
         ORDER BY entity_type, name"#
    )
    .bind(tenant_id)
    .bind(query.entity_type)
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    let templates: Vec<DataTemplate> = rows.iter().map(|row| DataTemplate {
        id: row.get("id"),
        name: row.get("name"),
        entity_type: row.get("entity_type"),
        description: row.get("description"),
        file_url: row.get("file_url"),
        file_format: row.get("file_format"),
        columns: row.get("columns"),
        sample_data: row.get("sample_data"),
        created_at: row.get("created_at"),
    }).collect();

    Ok(Json(templates))
}

/// Download template
pub async fn download_template(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let tenant_id = parse_tenant_id(&auth)?;

    let row = sqlx::query(
        r#"SELECT 
            id, name, entity_type, description, file_url, file_format,
            columns, sample_data, created_at
         FROM data_templates 
         WHERE id = $1 AND (tenant_id = $2 OR tenant_id IS NULL)"#
    )
    .bind(id)
    .bind(tenant_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    let file_url: String = row.get("file_url");
    let file_format: String = row.get("file_format");
    let columns: JsonValue = row.get("columns");
    let name: String = row.get("name");

    Ok(Json(serde_json::json!({
        "template_id": id,
        "name": name,
        "download_url": file_url,
        "format": file_format,
        "columns": columns
    })))
}

// ============================================================================
// Bulk Operations Handlers
// ============================================================================

/// Preview bulk operation
pub async fn preview_bulk_operation(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(req): Json<PreviewBulkRequest>,
) -> Result<Json<PreviewBulkResult>, StatusCode> {
    let tenant_id = parse_tenant_id(&auth)?;

    // Count affected records
    let count: i64 = sqlx::query_scalar(
        "SELECT COUNT(*) FROM preview_bulk_operation($1, $2, $3, $4)"
    )
    .bind(&req.target_entity)
    .bind(&req.operation_type)
    .bind(&req.filters)
    .bind(tenant_id)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    // Get sample records
    let samples = sqlx::query_scalar::<_, JsonValue>(
        "SELECT json_agg(row_data) FROM (
            SELECT preview_data as row_data 
            FROM preview_bulk_operation($1, $2, $3, $4) 
            LIMIT 10
        ) t"
    )
    .bind(&req.target_entity)
    .bind(&req.operation_type)
    .bind(&req.filters)
    .bind(tenant_id)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    let preview = PreviewBulkResult {
        total_affected: count,
        sample_records: samples.as_array().map(|a| a.clone()).unwrap_or_default(),
        warnings: vec![],
    };

    Ok(Json(preview))
}

/// Execute bulk operation
pub async fn execute_bulk_operation(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(req): Json<BulkOperationRequest>,
) -> Result<(StatusCode, Json<BulkOperation>), StatusCode> {
    let tenant_id = parse_tenant_id(&auth)?;
    let user_id = parse_user_id(&auth)?;

    let row = sqlx::query(
        r#"INSERT INTO bulk_operations (
            id, tenant_id, operation_type, target_entity,
            filters, updates, reason, status, total_records,
            processed_records, success_count, error_count,
            created_by, created_at
        ) VALUES (
            $1, $2, $3, $4, $5, $6, $7, 'pending', 0, 0, 0, 0,
            $8, NOW()
        ) RETURNING 
            id, operation_type, target_entity, status,
            total_records, processed_records, success_count, error_count,
            created_by, created_at, completed_at, result_summary"#
    )
    .bind(Uuid::new_v4())
    .bind(tenant_id)
    .bind(&req.operation_type)
    .bind(&req.target_entity)
    .bind(&req.filters)
    .bind(req.updates)
    .bind(req.reason)
    .bind(user_id)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    let operation = BulkOperation {
        id: row.get("id"),
        operation_type: row.get("operation_type"),
        target_entity: row.get("target_entity"),
        status: row.get("status"),
        total_records: row.get("total_records"),
        processed_records: row.get("processed_records"),
        success_count: row.get("success_count"),
        error_count: row.get("error_count"),
        created_by: row.get("created_by"),
        created_at: row.get("created_at"),
        completed_at: row.get("completed_at"),
        result_summary: row.get("result_summary"),
    };

    Ok((StatusCode::CREATED, Json(operation)))
}

/// List bulk operations
pub async fn list_bulk_operations(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Query(query): Query<ListBulkOperationsQuery>,
) -> Result<Json<Vec<BulkOperation>>, StatusCode> {
    let tenant_id = parse_tenant_id(&auth)?;
    let per_page = query.per_page.unwrap_or(50).clamp(1, 100);
    let offset = ((query.page.unwrap_or(1) - 1) * per_page) as i64;

    let rows = sqlx::query(
        r#"SELECT 
            id, operation_type, target_entity, status,
            total_records, processed_records, success_count, error_count,
            created_by, created_at, completed_at, result_summary
         FROM bulk_operations 
         WHERE tenant_id = $1
         AND ($2::text IS NULL OR status = $2)
         AND ($3::text IS NULL OR target_entity = $3)
         ORDER BY created_at DESC
         LIMIT $4 OFFSET $5"#
    )
    .bind(tenant_id)
    .bind(query.status)
    .bind(query.target_entity)
    .bind(per_page)
    .bind(offset)
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    let operations: Vec<BulkOperation> = rows.iter().map(|row| BulkOperation {
        id: row.get("id"),
        operation_type: row.get("operation_type"),
        target_entity: row.get("target_entity"),
        status: row.get("status"),
        total_records: row.get("total_records"),
        processed_records: row.get("processed_records"),
        success_count: row.get("success_count"),
        error_count: row.get("error_count"),
        created_by: row.get("created_by"),
        created_at: row.get("created_at"),
        completed_at: row.get("completed_at"),
        result_summary: row.get("result_summary"),
    }).collect();

    Ok(Json(operations))
}

/// Get bulk operation status
pub async fn get_bulk_operation_status(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
) -> Result<Json<BulkOperation>, StatusCode> {
    let tenant_id = parse_tenant_id(&auth)?;

    let row = sqlx::query(
        r#"SELECT 
            id, operation_type, target_entity, status,
            total_records, processed_records, success_count, error_count,
            created_by, created_at, completed_at, result_summary
         FROM bulk_operations 
         WHERE id = $1 AND tenant_id = $2"#
    )
    .bind(id)
    .bind(tenant_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    let operation = BulkOperation {
        id: row.get("id"),
        operation_type: row.get("operation_type"),
        target_entity: row.get("target_entity"),
        status: row.get("status"),
        total_records: row.get("total_records"),
        processed_records: row.get("processed_records"),
        success_count: row.get("success_count"),
        error_count: row.get("error_count"),
        created_by: row.get("created_by"),
        created_at: row.get("created_at"),
        completed_at: row.get("completed_at"),
        result_summary: row.get("result_summary"),
    };

    Ok(Json(operation))
}

/// Cancel bulk operation
pub async fn cancel_bulk_operation(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
) -> Result<Json<BulkOperation>, StatusCode> {
    let tenant_id = parse_tenant_id(&auth)?;

    let row = sqlx::query(
        r#"UPDATE bulk_operations 
         SET status = 'cancelled', updated_at = NOW()
         WHERE id = $1 AND tenant_id = $2 AND status IN ('preview', 'pending')
         RETURNING 
            id, operation_type, target_entity, status,
            total_records, processed_records, success_count, error_count,
            created_by, created_at, completed_at, result_summary"#
    )
    .bind(id)
    .bind(tenant_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    let operation = BulkOperation {
        id: row.get("id"),
        operation_type: row.get("operation_type"),
        target_entity: row.get("target_entity"),
        status: row.get("status"),
        total_records: row.get("total_records"),
        processed_records: row.get("processed_records"),
        success_count: row.get("success_count"),
        error_count: row.get("error_count"),
        created_by: row.get("created_by"),
        created_at: row.get("created_at"),
        completed_at: row.get("completed_at"),
        result_summary: row.get("result_summary"),
    };

    Ok(Json(operation))
}


// ============================================================================
// Validation Rules Handlers
// ============================================================================

/// List validation rules
pub async fn list_validation_rules(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Query(query): Query<ListValidationRulesQuery>,
) -> Result<Json<Vec<ValidationRule>>, StatusCode> {
    let tenant_id = parse_tenant_id(&auth)?;

    let rows = sqlx::query(
        r#"SELECT 
            id, entity_type, field_name, rule_type, rule_config,
            error_message, is_active, priority, created_at
         FROM validation_rules 
         WHERE tenant_id = $1
         AND ($2::text IS NULL OR entity_type = $2)
         AND ($3::bool IS NULL OR is_active = $3)
         ORDER BY entity_type, priority, field_name"#
    )
    .bind(tenant_id)
    .bind(query.entity_type)
    .bind(query.is_active)
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    let rules: Vec<ValidationRule> = rows.iter().map(|row| ValidationRule {
        id: row.get("id"),
        entity_type: row.get("entity_type"),
        field_name: row.get("field_name"),
        rule_type: row.get("rule_type"),
        rule_config: row.get("rule_config"),
        error_message: row.get("error_message"),
        is_active: row.get("is_active"),
        priority: row.get("priority"),
        created_at: row.get("created_at"),
    }).collect();

    Ok(Json(rules))
}

/// Test validation
pub async fn test_validation(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(req): Json<TestValidationRequest>,
) -> Result<Json<JsonValue>, StatusCode> {
    let tenant_id = parse_tenant_id(&auth)?;

    // Run validation test
    let results = sqlx::query_scalar::<_, JsonValue>(
        r#"SELECT json_agg(json_build_object(
            'field', field_name,
            'valid', is_valid,
            'error', error_message
        ))
        FROM test_validation_rules($1, $2, $3)"#
    )
    .bind(&req.entity_type)
    .bind(&req.data)
    .bind(tenant_id)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(results))
}

// ============================================================================
// API Integration Handlers
// ============================================================================

/// List API integrations
pub async fn list_api_integrations(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Query(query): Query<ListApiIntegrationsQuery>,
) -> Result<Json<Vec<ApiIntegration>>, StatusCode> {
    let tenant_id = parse_tenant_id(&auth)?;

    let rows = sqlx::query(
        r#"SELECT 
            id, name, integration_type, provider, base_url,
            auth_type, config, is_active, last_sync_at, sync_status,
            created_at
         FROM api_integrations 
         WHERE tenant_id = $1
         AND ($2::text IS NULL OR integration_type = $2)
         AND ($3::bool IS NULL OR is_active = $3)
         ORDER BY integration_type, name"#
    )
    .bind(tenant_id)
    .bind(query.integration_type)
    .bind(query.is_active)
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    let integrations: Vec<ApiIntegration> = rows.iter().map(|row| ApiIntegration {
        id: row.get("id"),
        name: row.get("name"),
        integration_type: row.get("integration_type"),
        provider: row.get("provider"),
        base_url: row.get("base_url"),
        auth_type: row.get("auth_type"),
        config: row.get("config"),
        is_active: row.get("is_active"),
        last_sync_at: row.get("last_sync_at"),
        sync_status: row.get("sync_status"),
        created_at: row.get("created_at"),
    }).collect();

    Ok(Json(integrations))
}

/// Create API integration
pub async fn create_api_integration(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(req): Json<ApiIntegrationRequest>,
) -> Result<(StatusCode, Json<ApiIntegration>), StatusCode> {
    let tenant_id = parse_tenant_id(&auth)?;

    let row = sqlx::query(
        r#"INSERT INTO api_integrations (
            id, tenant_id, name, integration_type, provider,
            base_url, auth_type, config, credentials,
            is_active, last_sync_at, sync_status, created_at
        ) VALUES (
            $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, NULL, NULL, NOW()
        ) RETURNING 
            id, name, integration_type, provider, base_url,
            auth_type, config, is_active, last_sync_at, sync_status,
            created_at"#
    )
    .bind(Uuid::new_v4())
    .bind(tenant_id)
    .bind(&req.name)
    .bind(&req.integration_type)
    .bind(&req.provider)
    .bind(&req.base_url)
    .bind(&req.auth_type)
    .bind(&req.config)
    .bind(&req.credentials)
    .bind(req.is_active)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    let integration = ApiIntegration {
        id: row.get("id"),
        name: row.get("name"),
        integration_type: row.get("integration_type"),
        provider: row.get("provider"),
        base_url: row.get("base_url"),
        auth_type: row.get("auth_type"),
        config: row.get("config"),
        is_active: row.get("is_active"),
        last_sync_at: row.get("last_sync_at"),
        sync_status: row.get("sync_status"),
        created_at: row.get("created_at"),
    };

    Ok((StatusCode::CREATED, Json(integration)))
}

/// Get API integration by ID
pub async fn get_api_integration(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
) -> Result<Json<ApiIntegration>, StatusCode> {
    let tenant_id = parse_tenant_id(&auth)?;

    let row = sqlx::query(
        r#"SELECT 
            id, name, integration_type, provider, base_url,
            auth_type, config, is_active, last_sync_at, sync_status,
            created_at
         FROM api_integrations 
         WHERE id = $1 AND tenant_id = $2"#
    )
    .bind(id)
    .bind(tenant_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    let integration = ApiIntegration {
        id: row.get("id"),
        name: row.get("name"),
        integration_type: row.get("integration_type"),
        provider: row.get("provider"),
        base_url: row.get("base_url"),
        auth_type: row.get("auth_type"),
        config: row.get("config"),
        is_active: row.get("is_active"),
        last_sync_at: row.get("last_sync_at"),
        sync_status: row.get("sync_status"),
        created_at: row.get("created_at"),
    };

    Ok(Json(integration))
}

/// Update API integration
pub async fn update_api_integration(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
    Json(req): Json<ApiIntegrationRequest>,
) -> Result<Json<ApiIntegration>, StatusCode> {
    let tenant_id = parse_tenant_id(&auth)?;

    let row = sqlx::query(
        r#"UPDATE api_integrations 
         SET name = $1,
             integration_type = $2,
             provider = $3,
             base_url = $4,
             auth_type = $5,
             config = $6,
             credentials = COALESCE($7, credentials),
             is_active = $8,
             updated_at = NOW()
         WHERE id = $9 AND tenant_id = $10
         RETURNING 
            id, name, integration_type, provider, base_url,
            auth_type, config, is_active, last_sync_at, sync_status,
            created_at"#
    )
    .bind(&req.name)
    .bind(&req.integration_type)
    .bind(&req.provider)
    .bind(&req.base_url)
    .bind(&req.auth_type)
    .bind(&req.config)
    .bind(&req.credentials)
    .bind(req.is_active)
    .bind(id)
    .bind(tenant_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    let integration = ApiIntegration {
        id: row.get("id"),
        name: row.get("name"),
        integration_type: row.get("integration_type"),
        provider: row.get("provider"),
        base_url: row.get("base_url"),
        auth_type: row.get("auth_type"),
        config: row.get("config"),
        is_active: row.get("is_active"),
        last_sync_at: row.get("last_sync_at"),
        sync_status: row.get("sync_status"),
        created_at: row.get("created_at"),
    };

    Ok(Json(integration))
}

/// Test API integration connection
pub async fn test_api_integration(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let tenant_id = parse_tenant_id(&auth)?;

    // Get integration config
    let row = sqlx::query(
        r#"SELECT 
            id, name, integration_type, provider, base_url,
            auth_type, config, is_active, last_sync_at, sync_status,
            created_at
         FROM api_integrations 
         WHERE id = $1 AND tenant_id = $2"#
    )
    .bind(id)
    .bind(tenant_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    let name: String = row.get("name");

    // Update sync status
    sqlx::query(
        "UPDATE api_integrations 
         SET sync_status = 'testing', updated_at = NOW()
         WHERE id = $1"
    )
    .bind(id)
    .execute(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(serde_json::json!({
        "integration_id": id,
        "name": name,
        "connection_test": "pending",
        "message": "Connection test initiated"
    })))
}

/// Sync API integration
pub async fn sync_api_integration(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let tenant_id = parse_tenant_id(&auth)?;
    let user_id = parse_user_id(&auth)?;

    // Get integration
    let row = sqlx::query(
        r#"SELECT 
            id, name, integration_type, provider, base_url,
            auth_type, config, is_active, last_sync_at, sync_status,
            created_at
         FROM api_integrations 
         WHERE id = $1 AND tenant_id = $2 AND is_active = true"#
    )
    .bind(id)
    .bind(tenant_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    let name: String = row.get("name");

    // Create sync job
    let sync_job_id = Uuid::new_v4();
    sqlx::query(
        r#"INSERT INTO api_sync_jobs (
            id, tenant_id, integration_id, status,
            started_by, started_at, created_at
        ) VALUES ($1, $2, $3, 'pending', $4, NOW(), NOW())"#
    )
    .bind(sync_job_id)
    .bind(tenant_id)
    .bind(id)
    .bind(user_id)
    .execute(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    // Update integration status
    sqlx::query(
        "UPDATE api_integrations 
         SET sync_status = 'syncing', updated_at = NOW()
         WHERE id = $1"
    )
    .bind(id)
    .execute(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(serde_json::json!({
        "integration_id": id,
        "name": name,
        "sync_job_id": sync_job_id,
        "status": "pending",
        "message": "Sync job created and queued"
    })))
}

/// Delete API integration
pub async fn delete_api_integration(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
) -> Result<StatusCode, StatusCode> {
    let tenant_id = parse_tenant_id(&auth)?;

    let result = sqlx::query(
        "DELETE FROM api_integrations WHERE id = $1 AND tenant_id = $2"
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
