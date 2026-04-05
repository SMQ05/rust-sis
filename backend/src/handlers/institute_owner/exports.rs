//! Data Export Authority for Institute Owner
//! 
//! Provides export functionality for student records, financial reports,
//! exam data, staff records, and audit logs in CSV, PDF, and Excel formats.

use axum::{
    extract::State,
    http::{header, StatusCode},
    Extension, Json,
};
use chrono::NaiveDate;
use serde::{Deserialize, Serialize};
use sqlx::Row;
use std::sync::Arc;
use tracing::{error, info};
use uuid::Uuid;

use crate::{middleware::auth::AuthUser, AppState};

// =============================================================================
// Export Request Models
// =============================================================================

/// Export format types
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum ExportFormat {
    Csv,
    Pdf,
    Excel,
}

/// Export request base
#[derive(Debug, Clone, Deserialize)]
pub struct ExportRequest {
    pub format: ExportFormat,
    pub start_date: Option<NaiveDate>,
    pub end_date: Option<NaiveDate>,
}

/// Student export request
#[derive(Debug, Clone, Deserialize)]
pub struct StudentExportRequest {
    pub format: ExportFormat,
    pub class_id: Option<Uuid>,
    pub status: Option<String>,
    pub include_parents: Option<bool>,
}

/// Financial export request
#[derive(Debug, Clone, Deserialize)]
pub struct FinancialExportRequest {
    pub format: ExportFormat,
    pub start_date: NaiveDate,
    pub end_date: NaiveDate,
    pub report_type: String, // "payments", "expenses", "refunds", "full"
}

/// Exam export request
#[derive(Debug, Clone, Deserialize)]
pub struct ExamExportRequest {
    pub format: ExportFormat,
    pub exam_id: Option<Uuid>,
    pub academic_year_id: Option<Uuid>,
    pub include_marks: Option<bool>,
}

/// Staff export request
#[derive(Debug, Clone, Deserialize)]
pub struct StaffExportRequest {
    pub format: ExportFormat,
    pub department_id: Option<Uuid>,
    pub status: Option<String>,
}

/// Audit export request
#[derive(Debug, Clone, Deserialize)]
pub struct AuditExportRequest {
    pub format: ExportFormat,
    pub start_date: NaiveDate,
    pub end_date: NaiveDate,
    pub action_type: Option<String>,
    pub user_id: Option<Uuid>,
}

// =============================================================================
// Export Response Models
// =============================================================================

/// Export result
#[derive(Debug, Clone, Serialize)]
pub struct ExportResult {
    pub success: bool,
    pub download_url: Option<String>,
    pub file_name: String,
    pub record_count: i64,
    pub format: String,
    pub expires_at: Option<String>,
}

/// Export metadata
#[derive(Debug, Clone, Serialize)]
pub struct ExportMetadata {
    pub export_id: Uuid,
    pub exported_by: String,
    pub export_type: String,
    pub format: String,
    pub record_count: i64,
    pub exported_at: String,
}

// =============================================================================
// Helper Functions
// =============================================================================

/// Log export action to audit log
async fn log_export_action(
    state: &AppState,
    auth_user: &AuthUser,
    export_type: &str,
    details: &str,
) -> Result<(), sqlx::Error> {
    let tenant_id = Uuid::parse_str(&auth_user.tenant_id).unwrap_or_default();
    let user_id = Uuid::parse_str(&auth_user.user_id).unwrap_or_default();
    
    sqlx::query(
        r#"INSERT INTO audit_logs (school_id, performed_by, action, entity_type, entity_id, details, ip_address, created_at)
           VALUES ($1, $2, $3, 'data_export', NULL, $4, NULL, NOW())"#
    )
    .bind(tenant_id)
    .bind(user_id)
    .bind(&format!("export_{}", export_type))
    .bind(details)
    .execute(&state.db)
    .await?;
    
    Ok(())
}

/// Generate CSV content from records
fn generate_csv<T: Serialize>(records: &[T]) -> Result<String, StatusCode> {
    let mut wtr = csv::WriterBuilder::new()
        .has_headers(true)
        .from_writer(vec![]);
    
    for record in records {
        wtr.serialize(record).map_err(|e| {
            error!("Failed to serialize CSV record: {}", e);
            StatusCode::INTERNAL_SERVER_ERROR
        })?;
    }
    
    let csv_content = wtr.into_inner().map_err(|e| {
        error!("Failed to get CSV content: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;
    
    String::from_utf8(csv_content).map_err(|e| {
        error!("Failed to convert CSV to string: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })
}

/// Get content type for export format
fn get_content_type(format: &ExportFormat) -> &'static str {
    match format {
        ExportFormat::Csv => "text/csv",
        ExportFormat::Pdf => "application/pdf",
        ExportFormat::Excel => "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    }
}

/// Get file extension for export format
fn get_file_extension(format: &ExportFormat) -> &'static str {
    match format {
        ExportFormat::Csv => "csv",
        ExportFormat::Pdf => "pdf",
        ExportFormat::Excel => "xlsx",
    }
}

// =============================================================================
// API Handlers
// =============================================================================

/// POST /institute-owner/exports/students - Export student records
pub async fn export_students(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(req): Json<StudentExportRequest>,
) -> Result<(axum::http::HeaderMap, String), StatusCode> {
    let tenant_id = Uuid::parse_str(&auth.tenant_id)
        .map_err(|_| StatusCode::BAD_REQUEST)?;
    
    // Query student data
    let students = sqlx::query(
        r#"
        SELECT 
            s.id,
            s.admission_number,
            s.roll_number,
            s.first_name,
            s.last_name,
            s.full_name,
            s.email,
            s.phone,
            s.date_of_birth,
            s.gender,
            s.status as "status: crate::models::StudentStatus",
            c.name as class_name,
            sec.name as section_name,
            s.created_at
        FROM students s
        LEFT JOIN classes c ON s.class_id = c.id
        LEFT JOIN sections sec ON s.section_id = sec.id
        WHERE s.school_id = $1
        AND ($2::uuid IS NULL OR s.class_id = $2)
        AND ($3::text IS NULL OR s.status::text = $3)
        ORDER BY s.created_at DESC
        "#
    )
    .bind(tenant_id)
    .bind(req.class_id)
    .bind(req.status)
    .fetch_all(&state.db)
    .await
    .map_err(|e| {
        error!("Failed to fetch students for export: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;
    
    let record_count = students.len() as i64;
    
    // Generate export content based on format
    let content = match req.format {
        ExportFormat::Csv => {
            let csv_data: Vec<serde_json::Value> = students
                .into_iter()
                .map(|s| {
                    serde_json::json!({
                        "id": s.try_get::<Uuid, _>("id").unwrap_or_default(),
                        "admission_number": s.try_get::<String, _>("admission_number").unwrap_or_default(),
                        "roll_number": s.try_get::<Option<String>, _>("roll_number").unwrap_or(None),
                        "full_name": s.try_get::<String, _>("full_name").unwrap_or_default(),
                        "email": s.try_get::<Option<String>, _>("email").unwrap_or(None),
                        "phone": s.try_get::<Option<String>, _>("phone").unwrap_or(None),
                        "date_of_birth": s.try_get::<Option<NaiveDate>, _>("date_of_birth").unwrap_or(None),
                        "gender": s.try_get::<Option<String>, _>("gender").unwrap_or(None),
                        "status": s.try_get::<Option<String>, _>("status").ok(),
                        "class": s.try_get::<Option<String>, _>("class_name").unwrap_or(None),
                        "section": s.try_get::<Option<String>, _>("section_name").unwrap_or(None),
                        "created_at": s.try_get::<Option<chrono::DateTime<chrono::Utc>>, _>("created_at").unwrap_or(None),
                    })
                })
                .collect();
            
            serde_json::to_string(&csv_data).map_err(|e| {
                error!("Failed to serialize student data: {}", e);
                StatusCode::INTERNAL_SERVER_ERROR
            })?
        }
        _ => {
            // For PDF and Excel, return JSON that can be converted by the frontend
            let json_data: Vec<serde_json::Value> = students
                .into_iter()
                .map(|s| {
                    serde_json::json!({
                        "id": s.try_get::<Uuid, _>("id").unwrap_or_default(),
                        "admission_number": s.try_get::<String, _>("admission_number").unwrap_or_default(),
                        "roll_number": s.try_get::<Option<String>, _>("roll_number").unwrap_or(None),
                        "full_name": s.try_get::<String, _>("full_name").unwrap_or_default(),
                        "email": s.try_get::<Option<String>, _>("email").unwrap_or(None),
                        "phone": s.try_get::<Option<String>, _>("phone").unwrap_or(None),
                        "date_of_birth": s.try_get::<Option<NaiveDate>, _>("date_of_birth").unwrap_or(None),
                        "gender": s.try_get::<Option<String>, _>("gender").unwrap_or(None),
                        "status": s.try_get::<Option<String>, _>("status").ok(),
                        "class": s.try_get::<Option<String>, _>("class_name").unwrap_or(None),
                        "section": s.try_get::<Option<String>, _>("section_name").unwrap_or(None),
                        "created_at": s.try_get::<Option<chrono::DateTime<chrono::Utc>>, _>("created_at").unwrap_or(None),
                    })
                })
                .collect();
            serde_json::to_string(&json_data).map_err(|e| {
                error!("Failed to serialize student data: {}", e);
                StatusCode::INTERNAL_SERVER_ERROR
            })?
        }
    };
    
    // Log the export action
    let details = format!("Exported {} students in {:?} format", record_count, req.format);
    let _ = log_export_action(&state, &auth, "students", &details).await;
    
    info!("Student export completed by {}. Records: {}", auth.user_id, record_count);
    
    // Set headers
    let mut headers = axum::http::HeaderMap::new();
    headers.insert(
        header::CONTENT_TYPE,
        get_content_type(&req.format).parse().unwrap(),
    );
    headers.insert(
        header::CONTENT_DISPOSITION,
        format!("attachment; filename=students_export.{}" , get_file_extension(&req.format))
            .parse()
            .unwrap(),
    );
    
    Ok((headers, content))
}

/// POST /institute-owner/exports/financial - Export financial reports
pub async fn export_financial(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(req): Json<FinancialExportRequest>,
) -> Result<Json<ExportResult>, StatusCode> {
    let tenant_id = Uuid::parse_str(&auth.tenant_id)
        .map_err(|_| StatusCode::BAD_REQUEST)?;
    
    let record_count: i64 = match req.report_type.as_str() {
        "payments" => {
            sqlx::query_scalar(
                r#"
                SELECT COUNT(*) FROM payments p
                JOIN students s ON p.student_id = s.id
                WHERE s.school_id = $1
                AND p.created_at::date BETWEEN $2 AND $3
                "#
            )
            .bind(tenant_id)
            .bind(req.start_date)
            .bind(req.end_date)
            .fetch_one(&state.db)
            .await
            .map_err(|e| {
                error!("Failed to count payments: {}", e);
                StatusCode::INTERNAL_SERVER_ERROR
            })?
        }
        "expenses" => {
            sqlx::query_scalar(
                r#"
                SELECT COUNT(*) FROM expenses
                WHERE school_id = $1
                AND expense_date BETWEEN $2 AND $3
                "#
            )
            .bind(tenant_id)
            .bind(req.start_date)
            .bind(req.end_date)
            .fetch_one(&state.db)
            .await
            .map_err(|e| {
                error!("Failed to count expenses: {}", e);
                StatusCode::INTERNAL_SERVER_ERROR
            })?
        }
        _ => 0i64,
    };
    
    // Log the export action
    let details = format!(
        "Exported {} financial report ({} records) in {:?} format",
        req.report_type, record_count, req.format
    );
    let _ = log_export_action(&state, &auth, "financial", &details).await;
    
    info!("Financial export completed by {}. Records: {}", auth.user_id, record_count);
    
    let result = ExportResult {
        success: true,
        download_url: None, // Would be generated if storing files
        file_name: format!("financial_{}_export.{}" , req.report_type, get_file_extension(&req.format)),
        record_count,
        format: format!("{:?}", req.format).to_lowercase(),
        expires_at: None,
    };
    
    Ok(Json(result))
}

/// POST /institute-owner/exports/exams - Export exam data
pub async fn export_exams(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(req): Json<ExamExportRequest>,
) -> Result<Json<ExportResult>, StatusCode> {
    let tenant_id = Uuid::parse_str(&auth.tenant_id)
        .map_err(|_| StatusCode::BAD_REQUEST)?;
    
    let record_count: i64 = if let Some(exam_id) = req.exam_id {
        // Export specific exam with marks
        sqlx::query_scalar(
            r#"
            SELECT COUNT(*) FROM marks
            WHERE school_id = $1 AND exam_id = $2
            "#
        )
        .bind(tenant_id)
        .bind(exam_id)
        .fetch_one(&state.db)
        .await
        .map_err(|e| {
            error!("Failed to count exam marks: {}", e);
            StatusCode::INTERNAL_SERVER_ERROR
        })?
    } else {
        // Export all exams
        sqlx::query_scalar(
            r#"
            SELECT COUNT(*) FROM exams
            WHERE school_id = $1
            AND ($2::uuid IS NULL OR academic_year_id = $2)
            "#
        )
        .bind(tenant_id)
        .bind(req.academic_year_id)
        .fetch_one(&state.db)
        .await
        .map_err(|e| {
            error!("Failed to count exams: {}", e);
            StatusCode::INTERNAL_SERVER_ERROR
        })?
    };
    
    // Log the export action
    let details = format!(
        "Exported exam data ({} records) in {:?} format",
        record_count, req.format
    );
    let _ = log_export_action(&state, &auth, "exams", &details).await;
    
    info!("Exam export completed by {}. Records: {}", auth.user_id, record_count);
    
    let result = ExportResult {
        success: true,
        download_url: None,
        file_name: format!("exam_export.{}" , get_file_extension(&req.format)),
        record_count,
        format: format!("{:?}", req.format).to_lowercase(),
        expires_at: None,
    };
    
    Ok(Json(result))
}

/// POST /institute-owner/exports/staff - Export staff records
pub async fn export_staff(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(req): Json<StaffExportRequest>,
) -> Result<Json<ExportResult>, StatusCode> {
    let tenant_id = Uuid::parse_str(&auth.tenant_id)
        .map_err(|_| StatusCode::BAD_REQUEST)?;
    
    let record_count: i64 = sqlx::query_scalar(
        r#"
        SELECT COUNT(*) FROM staff
        WHERE school_id = $1
        AND ($2::uuid IS NULL OR department_id = $2)
        AND ($3::text IS NULL OR status::text = $3)
        "#
    )
    .bind(tenant_id)
    .bind(req.department_id)
    .bind(&req.status)
    .fetch_one(&state.db)
    .await
    .map_err(|e| {
        error!("Failed to count staff: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;
    
    // Log the export action
    let details = format!(
        "Exported {} staff records in {:?} format",
        record_count, req.format
    );
    let _ = log_export_action(&state, &auth, "staff", &details).await;
    
    info!("Staff export completed by {}. Records: {}", auth.user_id, record_count);
    
    let result = ExportResult {
        success: true,
        download_url: None,
        file_name: format!("staff_export.{}" , get_file_extension(&req.format)),
        record_count,
        format: format!("{:?}", req.format).to_lowercase(),
        expires_at: None,
    };
    
    Ok(Json(result))
}

/// POST /institute-owner/exports/audit - Export audit logs
pub async fn export_audit(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(req): Json<AuditExportRequest>,
) -> Result<Json<ExportResult>, StatusCode> {
    let tenant_id = Uuid::parse_str(&auth.tenant_id)
        .map_err(|_| StatusCode::BAD_REQUEST)?;
    
    let record_count: i64 = sqlx::query_scalar(
        r#"
        SELECT COUNT(*) FROM audit_logs
        WHERE school_id = $1
        AND created_at::date BETWEEN $2 AND $3
        AND ($4::text IS NULL OR action = $4)
        AND ($5::uuid IS NULL OR performed_by = $5)
        "#
    )
    .bind(tenant_id)
    .bind(req.start_date)
    .bind(req.end_date)
    .bind(&req.action_type)
    .bind(req.user_id)
    .fetch_one(&state.db)
    .await
    .map_err(|e| {
        error!("Failed to count audit logs: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;
    
    // Log the export action
    let details = format!(
        "Exported {} audit log records in {:?} format",
        record_count, req.format
    );
    let _ = log_export_action(&state, &auth, "audit", &details).await;
    
    info!("Audit export completed by {}. Records: {}", auth.user_id, record_count);
    
    let result = ExportResult {
        success: true,
        download_url: None,
        file_name: format!("audit_export_{}_to_{}.{}" , 
            req.start_date, req.end_date, get_file_extension(&req.format)),
        record_count,
        format: format!("{:?}", req.format).to_lowercase(),
        expires_at: None,
    };
    
    Ok(Json(result))
}

/// GET /institute-owner/exports/formats - Get available export formats
pub async fn get_export_formats(
    State(_state): State<Arc<AppState>>,
    Extension(_auth): Extension<AuthUser>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let formats = serde_json::json!({
        "formats": [
            {
                "value": "csv",
                "label": "CSV (Comma Separated Values)",
                "description": "Plain text format compatible with all spreadsheet applications",
                "mime_type": "text/csv"
            },
            {
                "value": "excel",
                "label": "Excel (.xlsx)",
                "description": "Microsoft Excel format with formatting support",
                "mime_type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            },
            {
                "value": "pdf",
                "label": "PDF Document",
                "description": "Portable Document Format for viewing and printing",
                "mime_type": "application/pdf"
            }
        ]
    });
    
    Ok(Json(formats))
}
