//! Certificates & ID Cards Module Handlers
//!
//! Handles certificate templates, certificate issues, ID card templates, ID cards,
//! and print logs for the school management system.

use axum::{
    Json,
    extract::{Path, Query, State},
    http::StatusCode,
};
use chrono::{DateTime, Utc};
use serde::{Deserialize, Serialize};
use sqlx::{FromRow, Row};
use std::sync::Arc;
use uuid::Uuid;

use crate::{
    AppState,
    models::{CertificateIssue, CertificateTemplate, IdCard, IdCardTemplate},
};

// ============================================================================
// Certificate Templates
// ============================================================================

/// Filter parameters for listing certificate templates
#[derive(Debug, Clone, Deserialize)]
pub struct CertificateTemplateFilter {
    pub certificate_type: Option<String>,
    pub is_active: Option<bool>,
    pub search: Option<String>,
    pub page: Option<i32>,
    pub limit: Option<i32>,
}

/// Request to create a new certificate template
#[derive(Debug, Clone, Deserialize)]
pub struct CreateCertificateTemplateRequest {
    pub template_name: String,
    pub template_code: String,
    pub certificate_type: String,
    pub template_html: String,
    pub css_styles: Option<String>,
    pub header_image_url: Option<String>,
    pub footer_image_url: Option<String>,
    pub watermark_image_url: Option<String>,
    pub variables: Option<serde_json::Value>,
    pub paper_size: Option<String>,
    pub orientation: Option<String>,
    pub margin_settings: Option<serde_json::Value>,
}

/// Request to update a certificate template
#[derive(Debug, Clone, Deserialize)]
pub struct UpdateCertificateTemplateRequest {
    pub template_name: Option<String>,
    pub certificate_type: Option<String>,
    pub template_html: Option<String>,
    pub css_styles: Option<String>,
    pub header_image_url: Option<String>,
    pub footer_image_url: Option<String>,
    pub watermark_image_url: Option<String>,
    pub variables: Option<serde_json::Value>,
    pub paper_size: Option<String>,
    pub orientation: Option<String>,
    pub margin_settings: Option<serde_json::Value>,
    pub is_active: Option<bool>,
}

/// Preview request for certificate template
#[derive(Debug, Clone, Deserialize)]
pub struct PreviewCertificateRequest {
    pub template_id: Uuid,
    pub sample_data: serde_json::Value,
}

/// Response for certificate preview
#[derive(Debug, Clone, Serialize)]
pub struct CertificatePreviewResponse {
    pub rendered_html: String,
    pub preview_url: Option<String>,
}

/// List certificate templates
pub async fn list_certificate_templates(
    State(state): State<Arc<AppState>>,
    Query(params): Query<CertificateTemplateFilter>,
) -> Result<Json<Vec<CertificateTemplate>>, StatusCode> {
    let limit = params.limit.unwrap_or(50);
    let offset = ((params.page.unwrap_or(1) - 1) * limit) as i64;

    let rows: Vec<CertificateTemplate> = sqlx::query_as(
        r#"
        SELECT 
            id, school_id, template_name, template_code, certificate_type,
            template_html, css_styles, header_image_url, footer_image_url,
            watermark_image_url, variables,
            paper_size, orientation, margin_settings,
            is_active, created_at, updated_at
        FROM certificate_templates
        WHERE ($1::text IS NULL OR certificate_type = $1)
        AND ($2::bool IS NULL OR is_active = $2)
        AND ($3::text IS NULL OR template_name ILIKE $3 OR template_code ILIKE $3)
        ORDER BY created_at DESC
        LIMIT $4 OFFSET $5
        "#,
    )
    .bind(params.certificate_type)
    .bind(params.is_active)
    .bind(params.search.map(|s| format!("%{}%", s)))
    .bind(limit as i64)
    .bind(offset)
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(rows))
}

/// Create a new certificate template
pub async fn create_certificate_template(
    State(state): State<Arc<AppState>>,
    Json(req): Json<CreateCertificateTemplateRequest>,
) -> Result<Json<CertificateTemplate>, StatusCode> {
    let row: CertificateTemplate = sqlx::query_as(
        r#"
        INSERT INTO certificate_templates (
            school_id, template_name, template_code, certificate_type,
            template_html, css_styles, header_image_url, footer_image_url,
            watermark_image_url, variables, paper_size, orientation, margin_settings
        ) VALUES (
            (SELECT id FROM saas_schools LIMIT 1), $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12
        )
        RETURNING 
            id, school_id, template_name, template_code, certificate_type,
            template_html, css_styles, header_image_url, footer_image_url,
            watermark_image_url, variables,
            paper_size, orientation, margin_settings,
            is_active, created_at, updated_at
        "#,
    )
    .bind(req.template_name)
    .bind(req.template_code)
    .bind(req.certificate_type)
    .bind(req.template_html)
    .bind(req.css_styles)
    .bind(req.header_image_url)
    .bind(req.footer_image_url)
    .bind(req.watermark_image_url)
    .bind(req.variables.unwrap_or_else(|| serde_json::json!({})))
    .bind(req.paper_size)
    .bind(req.orientation)
    .bind(req.margin_settings.unwrap_or_else(|| serde_json::json!({})))
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(row))
}

/// Get a single certificate template
pub async fn get_certificate_template(
    State(state): State<Arc<AppState>>,
    Path(id): Path<Uuid>,
) -> Result<Json<CertificateTemplate>, StatusCode> {
    let row: CertificateTemplate = sqlx::query_as(
        r#"
        SELECT 
            id, school_id, template_name, template_code, certificate_type,
            template_html, css_styles, header_image_url, footer_image_url,
            watermark_image_url, variables,
            paper_size, orientation, margin_settings,
            is_active, created_at, updated_at
        FROM certificate_templates
        WHERE id = $1
        "#,
    )
    .bind(id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    Ok(Json(row))
}

/// Update a certificate template
pub async fn update_certificate_template(
    State(state): State<Arc<AppState>>,
    Path(id): Path<Uuid>,
    Json(req): Json<UpdateCertificateTemplateRequest>,
) -> Result<Json<CertificateTemplate>, StatusCode> {
    sqlx::query(r#"
        UPDATE certificate_templates SET
            template_name = COALESCE($1, template_name),
            certificate_type = COALESCE($2, certificate_type),
            template_html = COALESCE($3, template_html),
            css_styles = COALESCE($4, css_styles),
            header_image_url = COALESCE($5, header_image_url),
            footer_image_url = COALESCE($6, footer_image_url),
            watermark_image_url = COALESCE($7, watermark_image_url),
            variables = COALESCE($8, variables),
            paper_size = COALESCE($9, paper_size),
            orientation = COALESCE($10, orientation),
            margin_settings = COALESCE($11, margin_settings),
            is_active = COALESCE($12, is_active),
            updated_at = NOW()
        WHERE id = $13
        "#)
    .bind(req.template_name)
    .bind(req.certificate_type)
    .bind(req.template_html)
    .bind(req.css_styles)
    .bind(req.header_image_url)
    .bind(req.footer_image_url)
    .bind(req.watermark_image_url)
    .bind(req.variables)
    .bind(req.paper_size)
    .bind(req.orientation)
    .bind(req.margin_settings)
    .bind(req.is_active)
    .bind(id)
    .execute(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    get_certificate_template(State(state), Path(id)).await
}

/// Preview a certificate template with sample data
pub async fn preview_certificate_template(
    State(state): State<Arc<AppState>>,
    Json(req): Json<PreviewCertificateRequest>,
) -> Result<Json<CertificatePreviewResponse>, StatusCode> {
    // Fetch the template
    let template = sqlx::query(r#"
        SELECT template_html, css_styles
        FROM certificate_templates
        WHERE id = $1 AND is_active = true
        "#)
    .bind(req.template_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    // Simple template rendering - replace variables with sample data
    let mut rendered: String = template.try_get("template_html").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    if let serde_json::Value::Object(map) = &req.sample_data {
        for (key, value) in map {
            let placeholder = format!("{{{{{}}}}}", key);
            let replacement = value.as_str().unwrap_or("");
            rendered = rendered.replace(&placeholder, replacement);
        }
    }

    // Wrap with CSS styles if available
    let css: Option<String> = template.try_get("css_styles").ok();
    let final_html = if let Some(css) = css {
        format!("<style>{}</style>\n{}", css, rendered)
    } else {
        rendered
    };

    Ok(Json(CertificatePreviewResponse {
        rendered_html: final_html,
        preview_url: None, // Could generate a temporary PDF URL here
    }))
}

/// Delete a certificate template
pub async fn delete_certificate_template(
    State(state): State<Arc<AppState>>,
    Path(id): Path<Uuid>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    sqlx::query("DELETE FROM certificate_templates WHERE id = $1")
        .bind(id)
        .execute(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(
        serde_json::json!({"message": "Certificate template deleted"}),
    ))
}

// ============================================================================
// Certificate Issues
// ============================================================================

/// Filter parameters for listing certificate issues
#[derive(Debug, Clone, Deserialize)]
pub struct CertificateIssueFilter {
    pub template_id: Option<Uuid>,
    pub recipient_type: Option<String>,
    pub recipient_id: Option<Uuid>,
    pub status: Option<String>,
    pub search: Option<String>,
    pub page: Option<i32>,
    pub limit: Option<i32>,
}

/// Request to issue a new certificate
#[derive(Debug, Clone, Deserialize)]
pub struct IssueCertificateRequest {
    pub template_id: Uuid,
    pub recipient_type: String,
    pub recipient_id: Uuid,
    pub issue_date: Option<chrono::NaiveDate>,
    pub valid_from: Option<chrono::NaiveDate>,
    pub valid_until: Option<chrono::NaiveDate>,
    pub variables_data: Option<serde_json::Value>,
    pub purpose: Option<String>,
}

/// Request to revoke a certificate
#[derive(Debug, Clone, Deserialize)]
pub struct RevokeCertificateRequest {
    pub revoke_reason: String,
}

/// Certificate verification response
#[derive(Debug, Clone, Serialize)]
pub struct CertificateVerificationResponse {
    pub is_valid: bool,
    pub certificate: Option<CertificateIssue>,
    pub template_name: Option<String>,
    pub message: String,
}

/// List certificate issues
pub async fn list_certificate_issues(
    State(state): State<Arc<AppState>>,
    Query(params): Query<CertificateIssueFilter>,
) -> Result<Json<Vec<CertificateIssue>>, StatusCode> {
    let limit = params.limit.unwrap_or(50);
    let offset = ((params.page.unwrap_or(1) - 1) * limit) as i64;

    let rows: Vec<CertificateIssue> = sqlx::query_as(
        r#"
        SELECT 
            id, school_id, certificate_number, template_id, recipient_type, recipient_id,
            issue_date, valid_from, valid_until, variables_data,
            issued_by, purpose, status, revoked_at, revoke_reason, pdf_url,
            created_at, updated_at
        FROM certificate_issues
        WHERE ($1::uuid IS NULL OR template_id = $1)
        AND ($2::text IS NULL OR recipient_type = $2)
        AND ($3::uuid IS NULL OR recipient_id = $3)
        AND ($4::text IS NULL OR status = $4)
        AND ($5::text IS NULL OR certificate_number ILIKE $5)
        ORDER BY created_at DESC
        LIMIT $6 OFFSET $7
        "#,
    )
    .bind(params.template_id)
    .bind(params.recipient_type)
    .bind(params.recipient_id)
    .bind(params.status)
    .bind(params.search.map(|s| format!("%{}%", s)))
    .bind(limit as i64)
    .bind(offset)
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(rows))
}

/// Issue a new certificate
pub async fn issue_certificate(
    State(state): State<Arc<AppState>>,
    Json(req): Json<IssueCertificateRequest>,
) -> Result<Json<CertificateIssue>, StatusCode> {
    // Generate certificate number
    let certificate_number = format!(
        "CERT-{}-{}",
        Utc::now().format("%Y%m"),
        uuid::Uuid::new_v4()
            .as_simple()
            .to_string()
            .chars()
            .take(6)
            .collect::<String>()
    );

    let row: CertificateIssue = sqlx::query_as(
        r#"
        INSERT INTO certificate_issues (
            school_id, certificate_number, template_id, recipient_type, recipient_id,
            issue_date, valid_from, valid_until, variables_data, issued_by, purpose, status
        ) VALUES (
            (SELECT id FROM saas_schools LIMIT 1), $1, $2, $3, $4, $5, $6, $7, $8, NULL, $9, 'active'
        )
        RETURNING 
            id, school_id, certificate_number, template_id, recipient_type, recipient_id,
            issue_date, valid_from, valid_until, variables_data,
            issued_by, purpose, status, revoked_at, revoke_reason, pdf_url,
            created_at, updated_at
        "#,
    )
    .bind(certificate_number)
    .bind(req.template_id)
    .bind(req.recipient_type)
    .bind(req.recipient_id)
    .bind(req.issue_date.unwrap_or_else(|| Utc::now().date_naive()))
    .bind(req.valid_from)
    .bind(req.valid_until)
    .bind(req.variables_data.unwrap_or_else(|| serde_json::json!({})))
    .bind(req.purpose)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(row))
}

/// Get a single certificate issue
pub async fn get_certificate_issue(
    State(state): State<Arc<AppState>>,
    Path(id): Path<Uuid>,
) -> Result<Json<CertificateIssue>, StatusCode> {
    let row: CertificateIssue = sqlx::query_as(
        r#"
        SELECT 
            id, school_id, certificate_number, template_id, recipient_type, recipient_id,
            issue_date, valid_from, valid_until, variables_data,
            issued_by, purpose, status, revoked_at, revoke_reason, pdf_url,
            created_at, updated_at
        FROM certificate_issues
        WHERE id = $1
        "#,
    )
    .bind(id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    Ok(Json(row))
}

/// Revoke a certificate
pub async fn revoke_certificate(
    State(state): State<Arc<AppState>>,
    Path(id): Path<Uuid>,
    Json(req): Json<RevokeCertificateRequest>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    sqlx::query(r#"
        UPDATE certificate_issues SET
            status = 'revoked',
            revoked_at = NOW(),
            revoke_reason = $1,
            updated_at = NOW()
        WHERE id = $2
        "#)
    .bind(req.revoke_reason)
    .bind(id)
    .execute(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(
        serde_json::json!({"message": "Certificate revoked successfully"}),
    ))
}

/// Verify a certificate by certificate number
pub async fn verify_certificate(
    State(state): State<Arc<AppState>>,
    Path(certificate_number): Path<String>,
) -> Result<Json<CertificateVerificationResponse>, StatusCode> {
    let result: Option<CertificateVerificationRow> = sqlx::query_as(
        r#"
        SELECT 
            ci.id, ci.school_id, ci.certificate_number, ci.template_id, ci.recipient_type, ci.recipient_id,
            ci.issue_date, ci.valid_from, ci.valid_until, ci.variables_data,
            ci.issued_by, ci.purpose, ci.status, ci.revoked_at, ci.revoke_reason, ci.pdf_url,
            ci.created_at, ci.updated_at,
            ct.template_name
        FROM certificate_issues ci
        JOIN certificate_templates ct ON ci.template_id = ct.id
        WHERE ci.certificate_number = $1
        "#,
    )
    .bind(certificate_number)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    match result {
        Some(row) => {
            let is_valid = row.status.as_deref() == Some("active");
            let message = if is_valid {
                "Certificate is valid".to_string()
            } else {
                format!(
                    "Certificate is revoked: {}",
                    row.revoke_reason.as_deref().unwrap_or("No reason provided")
                )
            };

            let certificate = CertificateIssue {
                id: row.id,
                school_id: row.school_id,
                certificate_number: row.certificate_number,
                template_id: row.template_id,
                recipient_type: row.recipient_type,
                recipient_id: row.recipient_id,
                issue_date: row.issue_date,
                valid_from: row.valid_from,
                valid_until: row.valid_until,
                variables_data: row.variables_data,
                issued_by: row.issued_by,
                purpose: row.purpose,
                status: row.status,
                revoked_at: row.revoked_at,
                revoke_reason: row.revoke_reason,
                pdf_url: row.pdf_url,
                created_at: row.created_at,
                updated_at: row.updated_at,
            };

            Ok(Json(CertificateVerificationResponse {
                is_valid,
                certificate: Some(certificate),
                template_name: Some(row.template_name),
                message,
            }))
        }
        None => Ok(Json(CertificateVerificationResponse {
            is_valid: false,
            certificate: None,
            template_name: None,
            message: "Certificate not found".to_string(),
        })),
    }
}

// ============================================================================
// ID Card Templates
// ============================================================================

/// Filter parameters for listing ID card templates
#[derive(Debug, Clone, Deserialize)]
pub struct IdCardTemplateFilter {
    pub card_type: Option<String>,
    pub is_active: Option<bool>,
    pub page: Option<i32>,
    pub limit: Option<i32>,
}

/// Request to create a new ID card template
#[derive(Debug, Clone, Deserialize)]
pub struct CreateIdCardTemplateRequest {
    pub template_name: String,
    pub template_code: String,
    pub card_type: String,
    pub template_html: String,
    pub css_styles: Option<String>,
    pub front_image_url: Option<String>,
    pub back_image_url: Option<String>,
    pub fields_mapping: Option<serde_json::Value>,
    pub card_dimensions: Option<serde_json::Value>,
}

/// Request to update an ID card template
#[derive(Debug, Clone, Deserialize)]
pub struct UpdateIdCardTemplateRequest {
    pub template_name: Option<String>,
    pub card_type: Option<String>,
    pub template_html: Option<String>,
    pub css_styles: Option<String>,
    pub front_image_url: Option<String>,
    pub back_image_url: Option<String>,
    pub fields_mapping: Option<serde_json::Value>,
    pub card_dimensions: Option<serde_json::Value>,
    pub is_active: Option<bool>,
}

/// List ID card templates
pub async fn list_id_card_templates(
    State(state): State<Arc<AppState>>,
    Query(params): Query<IdCardTemplateFilter>,
) -> Result<Json<Vec<IdCardTemplate>>, StatusCode> {
    let limit = params.limit.unwrap_or(50);
    let offset = ((params.page.unwrap_or(1) - 1) * limit) as i64;

    let rows: Vec<IdCardTemplate> = sqlx::query_as(
        r#"
        SELECT 
            id, school_id, template_name, template_code, card_type,
            template_html, css_styles, front_image_url, back_image_url,
            fields_mapping, card_dimensions,
            is_active, created_at, updated_at
        FROM id_card_templates
        WHERE ($1::text IS NULL OR card_type = $1)
        AND ($2::bool IS NULL OR is_active = $2)
        ORDER BY created_at DESC
        LIMIT $3 OFFSET $4
        "#,
    )
    .bind(params.card_type)
    .bind(params.is_active)
    .bind(limit as i64)
    .bind(offset)
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(rows))
}

/// Create a new ID card template
pub async fn create_id_card_template(
    State(state): State<Arc<AppState>>,
    Json(req): Json<CreateIdCardTemplateRequest>,
) -> Result<Json<IdCardTemplate>, StatusCode> {
    let row: IdCardTemplate = sqlx::query_as(
        r#"
        INSERT INTO id_card_templates (
            school_id, template_name, template_code, card_type,
            template_html, css_styles, front_image_url, back_image_url,
            fields_mapping, card_dimensions
        ) VALUES (
            (SELECT id FROM saas_schools LIMIT 1), $1, $2, $3, $4, $5, $6, $7, $8, $9
        )
        RETURNING 
            id, school_id, template_name, template_code, card_type,
            template_html, css_styles, front_image_url, back_image_url,
            fields_mapping, card_dimensions,
            is_active, created_at, updated_at
        "#,
    )
    .bind(req.template_name)
    .bind(req.template_code)
    .bind(req.card_type)
    .bind(req.template_html)
    .bind(req.css_styles)
    .bind(req.front_image_url)
    .bind(req.back_image_url)
    .bind(req.fields_mapping.unwrap_or_else(|| serde_json::json!({})))
    .bind(req.card_dimensions.unwrap_or_else(|| serde_json::json!({})))
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(row))
}

/// Get a single ID card template
pub async fn get_id_card_template(
    State(state): State<Arc<AppState>>,
    Path(id): Path<Uuid>,
) -> Result<Json<IdCardTemplate>, StatusCode> {
    let row: IdCardTemplate = sqlx::query_as(
        r#"
        SELECT 
            id, school_id, template_name, template_code, card_type,
            template_html, css_styles, front_image_url, back_image_url,
            fields_mapping, card_dimensions,
            is_active, created_at, updated_at
        FROM id_card_templates
        WHERE id = $1
        "#,
    )
    .bind(id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    Ok(Json(row))
}

/// Update an ID card template
pub async fn update_id_card_template(
    State(state): State<Arc<AppState>>,
    Path(id): Path<Uuid>,
    Json(req): Json<UpdateIdCardTemplateRequest>,
) -> Result<Json<IdCardTemplate>, StatusCode> {
    sqlx::query(r#"
        UPDATE id_card_templates SET
            template_name = COALESCE($1, template_name),
            card_type = COALESCE($2, card_type),
            template_html = COALESCE($3, template_html),
            css_styles = COALESCE($4, css_styles),
            front_image_url = COALESCE($5, front_image_url),
            back_image_url = COALESCE($6, back_image_url),
            fields_mapping = COALESCE($7, fields_mapping),
            card_dimensions = COALESCE($8, card_dimensions),
            is_active = COALESCE($9, is_active),
            updated_at = NOW()
        WHERE id = $10
        "#)
    .bind(req.template_name)
    .bind(req.card_type)
    .bind(req.template_html)
    .bind(req.css_styles)
    .bind(req.front_image_url)
    .bind(req.back_image_url)
    .bind(req.fields_mapping)
    .bind(req.card_dimensions)
    .bind(req.is_active)
    .bind(id)
    .execute(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    get_id_card_template(State(state), Path(id)).await
}

/// Delete an ID card template
pub async fn delete_id_card_template(
    State(state): State<Arc<AppState>>,
    Path(id): Path<Uuid>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    sqlx::query("DELETE FROM id_card_templates WHERE id = $1")
        .bind(id)
        .execute(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(
        serde_json::json!({"message": "ID card template deleted"}),
    ))
}

// ============================================================================
// ID Cards
// ============================================================================

/// Filter parameters for listing ID cards
#[derive(Debug, Clone, Deserialize)]
pub struct IdCardFilter {
    pub template_id: Option<Uuid>,
    pub holder_type: Option<String>,
    pub holder_id: Option<Uuid>,
    pub status: Option<String>,
    pub search: Option<String>,
    pub page: Option<i32>,
    pub limit: Option<i32>,
}

/// Request to issue a new ID card
#[derive(Debug, Clone, Deserialize)]
pub struct IssueIdCardRequest {
    pub template_id: Uuid,
    pub holder_type: String,
    pub holder_id: Uuid,
    pub issue_date: Option<chrono::NaiveDate>,
    pub expiry_date: Option<chrono::NaiveDate>,
    pub photo_url: Option<String>,
    pub additional_data: Option<serde_json::Value>,
}

/// Request to reprint an ID card
#[derive(Debug, Clone, Deserialize)]
pub struct ReprintIdCardRequest {
    pub print_reason: String,
}

/// Request to replace an ID card
#[derive(Debug, Clone, Deserialize)]
pub struct ReplaceIdCardRequest {
    pub replacement_reason: String,
    pub new_photo_url: Option<String>,
}

/// Response for ID card replacement
#[derive(Debug, Clone, Serialize)]
pub struct IdCardReplacementResponse {
    pub old_card_id: Uuid,
    pub new_card: IdCard,
    pub message: String,
}

/// List ID cards
pub async fn list_id_cards(
    State(state): State<Arc<AppState>>,
    Query(params): Query<IdCardFilter>,
) -> Result<Json<Vec<IdCard>>, StatusCode> {
    let limit = params.limit.unwrap_or(50);
    let offset = ((params.page.unwrap_or(1) - 1) * limit) as i64;

    let rows: Vec<IdCard> = sqlx::query_as(
        r#"
        SELECT 
            id, school_id, card_number, template_id, holder_type, holder_id,
            issue_date, expiry_date, photo_url, barcode_data, qr_code_data,
            additional_data, printed_count, last_printed_at,
            status, replaced_by_card_id, created_at, updated_at
        FROM id_cards
        WHERE ($1::uuid IS NULL OR template_id = $1)
        AND ($2::text IS NULL OR holder_type = $2)
        AND ($3::uuid IS NULL OR holder_id = $3)
        AND ($4::text IS NULL OR status = $4)
        AND ($5::text IS NULL OR card_number ILIKE $5)
        ORDER BY created_at DESC
        LIMIT $6 OFFSET $7
        "#,
    )
    .bind(params.template_id)
    .bind(params.holder_type)
    .bind(params.holder_id)
    .bind(params.status)
    .bind(params.search.map(|s| format!("%{}%", s)))
    .bind(limit as i64)
    .bind(offset)
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(rows))
}

/// Issue a new ID card
pub async fn issue_id_card(
    State(state): State<Arc<AppState>>,
    Json(req): Json<IssueIdCardRequest>,
) -> Result<Json<IdCard>, StatusCode> {
    // Generate card number and barcode/QR data
    let card_number = format!(
        "IDC-{}-{}",
        Utc::now().format("%Y%m"),
        uuid::Uuid::new_v4()
            .as_simple()
            .to_string()
            .chars()
            .take(6)
            .collect::<String>()
    );
    let barcode_data = format!("B{}", card_number);
    let qr_code_data = format!("https://verify.school.edu/card/{}", card_number);

    let row: IdCard = sqlx::query_as(
        r#"
        INSERT INTO id_cards (
            school_id, card_number, template_id, holder_type, holder_id,
            issue_date, expiry_date, photo_url, barcode_data, qr_code_data,
            additional_data, printed_count, status
        ) VALUES (
            (SELECT id FROM saas_schools LIMIT 1), $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, 0, 'active'
        )
        RETURNING 
            id, school_id, card_number, template_id, holder_type, holder_id,
            issue_date, expiry_date, photo_url, barcode_data, qr_code_data,
            additional_data, printed_count, last_printed_at,
            status, replaced_by_card_id, created_at, updated_at
        "#,
    )
    .bind(card_number)
    .bind(req.template_id)
    .bind(req.holder_type)
    .bind(req.holder_id)
    .bind(req.issue_date.unwrap_or_else(|| Utc::now().date_naive()))
    .bind(req.expiry_date)
    .bind(req.photo_url)
    .bind(barcode_data)
    .bind(qr_code_data)
    .bind(req.additional_data.unwrap_or_else(|| serde_json::json!({})))
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(row))
}

/// Get a single ID card
pub async fn get_id_card(
    State(state): State<Arc<AppState>>,
    Path(id): Path<Uuid>,
) -> Result<Json<IdCard>, StatusCode> {
    let row: IdCard = sqlx::query_as(
        r#"
        SELECT 
            id, school_id, card_number, template_id, holder_type, holder_id,
            issue_date, expiry_date, photo_url, barcode_data, qr_code_data,
            additional_data, printed_count, last_printed_at,
            status, replaced_by_card_id, created_at, updated_at
        FROM id_cards
        WHERE id = $1
        "#,
    )
    .bind(id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    Ok(Json(row))
}

/// Reprint an ID card
pub async fn reprint_id_card(
    State(state): State<Arc<AppState>>,
    Path(id): Path<Uuid>,
    Json(req): Json<ReprintIdCardRequest>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let card = sqlx::query(r#"
        UPDATE id_cards SET
            printed_count = COALESCE(printed_count, 0) + 1,
            last_printed_at = NOW(),
            updated_at = NOW()
        WHERE id = $1
        RETURNING card_number
        "#)
    .bind(id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    let card_number: String = card.try_get("card_number").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    // Log the print action
    sqlx::query(r#"
        INSERT INTO id_card_print_logs (card_id, printed_at, print_reason, previous_card_id)
        VALUES ($1, NOW(), $2, NULL)
        "#)
    .bind(id)
    .bind(req.print_reason)
    .execute(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(serde_json::json!({
        "message": "ID card reprinted successfully",
        "card_number": card_number
    })))
}

/// Deactivate an ID card
pub async fn deactivate_id_card(
    State(state): State<Arc<AppState>>,
    Path(id): Path<Uuid>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    sqlx::query(r#"
        UPDATE id_cards SET
            status = 'inactive',
            updated_at = NOW()
        WHERE id = $1
        "#)
    .bind(id)
    .execute(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(
        serde_json::json!({"message": "ID card deactivated successfully"}),
    ))
}

/// Replace an ID card (deactivate old, create new)
pub async fn replace_id_card(
    State(state): State<Arc<AppState>>,
    Path(id): Path<Uuid>,
    Json(req): Json<ReplaceIdCardRequest>,
) -> Result<Json<IdCardReplacementResponse>, StatusCode> {
    // Get the old card details
    let old_card: CardReplacementData = sqlx::query_as(
        r#"
        SELECT template_id, holder_type, holder_id, expiry_date, photo_url, additional_data
        FROM id_cards
        WHERE id = $1 AND status = 'active'
        "#,
    )
    .bind(id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    // Deactivate the old card
    sqlx::query(r#"
        UPDATE id_cards SET
            status = 'replaced',
            updated_at = NOW()
        WHERE id = $1
        "#)
    .bind(id)
    .execute(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    // Create a new card with the same details
    let new_card_number = format!(
        "IDC-{}-{}",
        Utc::now().format("%Y%m"),
        uuid::Uuid::new_v4()
            .as_simple()
            .to_string()
            .chars()
            .take(6)
            .collect::<String>()
    );
    let barcode_data = format!("B{}", new_card_number);
    let qr_code_data = format!("https://verify.school.edu/card/{}", new_card_number);

    let new_card: IdCard = sqlx::query_as(
        r#"
        INSERT INTO id_cards (
            school_id, card_number, template_id, holder_type, holder_id,
            issue_date, expiry_date, photo_url, barcode_data, qr_code_data,
            additional_data, printed_count, status
        ) VALUES (
            (SELECT id FROM saas_schools LIMIT 1), $1, $2, $3, $4, 
            CURRENT_DATE, $5, COALESCE($6, $7), $8, $9, $10, 0, 'active'
        )
        RETURNING 
            id, school_id, card_number, template_id, holder_type, holder_id,
            issue_date, expiry_date, photo_url, barcode_data, qr_code_data,
            additional_data, printed_count, last_printed_at,
            status, replaced_by_card_id, created_at, updated_at
        "#,
    )
    .bind(new_card_number)
    .bind(old_card.template_id)
    .bind(old_card.holder_type)
    .bind(old_card.holder_id)
    .bind(old_card.expiry_date)
    .bind(req.new_photo_url)
    .bind(old_card.photo_url)
    .bind(barcode_data)
    .bind(qr_code_data)
    .bind(old_card.additional_data)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    // Update the old card with reference to new card
    sqlx::query(r#"
        UPDATE id_cards SET
            replaced_by_card_id = $1
        WHERE id = $2
        "#)
    .bind(new_card.id)
    .bind(id)
    .execute(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    // Log the replacement
    sqlx::query(r#"
        INSERT INTO id_card_print_logs (card_id, printed_at, print_reason, previous_card_id)
        VALUES ($1, NOW(), $2, $3)
        "#)
    .bind(new_card.id)
    .bind(format!("Replacement: {}", req.replacement_reason))
    .bind(id)
    .execute(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(IdCardReplacementResponse {
        old_card_id: id,
        new_card,
        message: "ID card replaced successfully".to_string(),
    }))
}

/// Verify an ID card by card number
pub async fn verify_id_card(
    State(state): State<Arc<AppState>>,
    Path(card_number): Path<String>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let result = sqlx::query(r#"
        SELECT 
            id, holder_type, holder_id, status, expiry_date
        FROM id_cards
        WHERE card_number = $1
        "#)
    .bind(card_number)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    match result {
        Some(card) => {
            let status: Option<String> = card.try_get("status").ok();
            let expiry_date: Option<chrono::NaiveDate> = card.try_get("expiry_date").ok();
            let is_valid = status.as_deref() == Some("active")
                && expiry_date.map_or(true, |exp| exp >= Utc::now().date_naive());

            Ok(Json(serde_json::json!({
                "is_valid": is_valid,
                "card_id": card.try_get::<Uuid, _>("id").ok(),
                "holder_type": card.try_get::<String, _>("holder_type").ok(),
                "holder_id": card.try_get::<Uuid, _>("holder_id").ok(),
                "status": status,
                "expiry_date": expiry_date,
            })))
        }
        None => Ok(Json(serde_json::json!({
            "is_valid": false,
            "message": "Card not found",
        }))),
    }
}

// ============================================================================
// Print Logs
// ============================================================================

/// Filter parameters for listing print logs
#[derive(Debug, Clone, Deserialize)]
pub struct PrintLogFilter {
    pub card_id: Option<Uuid>,
    pub printed_by: Option<Uuid>,
    pub start_date: Option<DateTime<Utc>>,
    pub end_date: Option<DateTime<Utc>>,
    pub page: Option<i32>,
    pub limit: Option<i32>,
}

/// Certificate verification database row
#[derive(Debug, Clone, FromRow)]
struct CertificateVerificationRow {
    pub id: Uuid,
    pub school_id: Uuid,
    pub certificate_number: String,
    pub template_id: Uuid,
    pub recipient_type: String,
    pub recipient_id: Uuid,
    pub issue_date: chrono::NaiveDate,
    pub valid_from: Option<chrono::NaiveDate>,
    pub valid_until: Option<chrono::NaiveDate>,
    pub variables_data: serde_json::Value,
    pub issued_by: Option<Uuid>,
    pub purpose: Option<String>,
    pub status: Option<String>,
    pub revoked_at: Option<DateTime<Utc>>,
    pub revoke_reason: Option<String>,
    pub pdf_url: Option<String>,
    pub created_at: Option<DateTime<Utc>>,
    pub updated_at: Option<DateTime<Utc>>,
    pub template_name: String,
}

/// Extended print log response with card details
#[derive(Debug, Clone, Serialize, FromRow)]
pub struct PrintLogWithDetails {
    pub id: Uuid,
    pub card_id: Uuid,
    pub card_number: String,
    pub holder_name: Option<String>,
    pub holder_type: String,
    pub printed_at: DateTime<Utc>,
    pub printed_by: Option<Uuid>,
    pub print_reason: String,
    pub previous_card_id: Option<Uuid>,
}

/// List print logs
pub async fn list_print_logs(
    State(state): State<Arc<AppState>>,
    Query(params): Query<PrintLogFilter>,
) -> Result<Json<Vec<PrintLogWithDetails>>, StatusCode> {
    let limit = params.limit.unwrap_or(50);
    let offset = ((params.page.unwrap_or(1) - 1) * limit) as i64;

    let rows: Vec<PrintLogWithDetails> = sqlx::query_as(
        r#"
        SELECT 
            pl.id,
            pl.card_id,
            ic.card_number,
            CASE 
                WHEN ic.holder_type = 'student' THEN s.full_name
                WHEN ic.holder_type = 'staff' THEN st.full_name
                ELSE 'Unknown'
            END as holder_name,
            ic.holder_type,
            pl.printed_at,
            pl.printed_by,
            pl.print_reason,
            pl.previous_card_id
        FROM id_card_print_logs pl
        JOIN id_cards ic ON pl.card_id = ic.id
        LEFT JOIN students s ON ic.holder_type = 'student' AND ic.holder_id = s.id
        LEFT JOIN staff st ON ic.holder_type = 'staff' AND ic.holder_id = st.id
        WHERE ($1::uuid IS NULL OR pl.card_id = $1)
        AND ($2::uuid IS NULL OR pl.printed_by = $2)
        AND ($3::timestamptz IS NULL OR pl.printed_at >= $3)
        AND ($4::timestamptz IS NULL OR pl.printed_at <= $4)
        ORDER BY pl.printed_at DESC
        LIMIT $5 OFFSET $6
        "#,
    )
    .bind(params.card_id)
    .bind(params.printed_by)
    .bind(params.start_date)
    .bind(params.end_date)
    .bind(limit as i64)
    .bind(offset)
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(rows))
}

/// Get print log statistics
pub async fn get_print_log_stats(
    State(state): State<Arc<AppState>>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let stats = sqlx::query(r#"
        SELECT 
            COUNT(*) as total_prints,
            COUNT(DISTINCT card_id) as unique_cards,
            COUNT(*) FILTER (WHERE printed_at >= CURRENT_DATE - INTERVAL '30 days') as prints_last_30_days,
            COUNT(*) FILTER (WHERE print_reason ILIKE '%replacement%') as replacement_prints
        FROM id_card_print_logs
        "#)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(serde_json::json!({
        "total_prints": stats.try_get::<i64, _>("total_prints").unwrap_or(0),
        "unique_cards": stats.try_get::<i64, _>("unique_cards").unwrap_or(0),
        "prints_last_30_days": stats.try_get::<i64, _>("prints_last_30_days").unwrap_or(0),
        "replacement_prints": stats.try_get::<i64, _>("replacement_prints").unwrap_or(0),
    })))
}

// ============================================================================
// Bulk Operations
// ============================================================================

/// Request to bulk issue certificates
#[derive(Debug, Clone, Deserialize)]
pub struct BulkIssueCertificateRequest {
    pub template_id: Uuid,
    pub recipients: Vec<BulkRecipient>,
    pub issue_date: Option<chrono::NaiveDate>,
    pub valid_from: Option<chrono::NaiveDate>,
    pub valid_until: Option<chrono::NaiveDate>,
    pub purpose: Option<String>,
}

/// Bulk recipient entry
#[derive(Debug, Clone, Deserialize)]
pub struct BulkRecipient {
    pub recipient_type: String,
    pub recipient_id: Uuid,
    pub variables_data: Option<serde_json::Value>,
}

/// Bulk issue certificates
pub async fn bulk_issue_certificates(
    State(state): State<Arc<AppState>>,
    Json(req): Json<BulkIssueCertificateRequest>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let mut issued_count = 0;

    for recipient in &req.recipients {
        let certificate_number = format!(
            "CERT-{}-{}-{}",
            Utc::now().format("%Y%m"),
            uuid::Uuid::new_v4()
                .as_simple()
                .to_string()
                .chars()
                .take(6)
                .collect::<String>(),
            issued_count
        );

        sqlx::query(r#"
            INSERT INTO certificate_issues (
                school_id, certificate_number, template_id, recipient_type, recipient_id,
                issue_date, valid_from, valid_until, variables_data, issued_by, purpose, status
            ) VALUES (
                (SELECT id FROM saas_schools LIMIT 1), $1, $2, $3, $4, $5, $6, $7, $8, NULL, $9, 'active'
            )
            "#)
        .bind(certificate_number)
        .bind(req.template_id)
        .bind(&recipient.recipient_type)
        .bind(recipient.recipient_id)
        .bind(req.issue_date.unwrap_or_else(|| Utc::now().date_naive()))
        .bind(req.valid_from)
        .bind(req.valid_until)
        .bind(recipient.variables_data.as_ref().unwrap_or(&serde_json::json!({})))
        .bind(&req.purpose)
        .execute(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

        issued_count += 1;
    }

    Ok(Json(serde_json::json!({
        "message": "Bulk certificate issuance completed",
        "issued_count": issued_count
    })))
}

/// Card data for replacement
#[derive(Debug, Clone, FromRow)]
struct CardReplacementData {
    pub template_id: Uuid,
    pub holder_type: String,
    pub holder_id: Uuid,
    pub expiry_date: Option<chrono::NaiveDate>,
    pub photo_url: Option<String>,
    pub additional_data: serde_json::Value,
}

/// Request to bulk issue ID cards
#[derive(Debug, Clone, Deserialize)]
pub struct BulkIssueIdCardRequest {
    pub template_id: Uuid,
    pub holders: Vec<BulkHolder>,
    pub expiry_date: Option<chrono::NaiveDate>,
}

/// Bulk holder entry
#[derive(Debug, Clone, Deserialize)]
pub struct BulkHolder {
    pub holder_type: String,
    pub holder_id: Uuid,
    pub photo_url: Option<String>,
    pub additional_data: Option<serde_json::Value>,
}

/// Bulk issue ID cards
pub async fn bulk_issue_id_cards(
    State(state): State<Arc<AppState>>,
    Json(req): Json<BulkIssueIdCardRequest>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let mut issued_count = 0;

    for (idx, holder) in req.holders.iter().enumerate() {
        let card_number = format!(
            "IDC-{}-{}-{}",
            Utc::now().format("%Y%m"),
            uuid::Uuid::new_v4()
                .as_simple()
                .to_string()
                .chars()
                .take(6)
                .collect::<String>(),
            idx
        );
        let barcode_data = format!("B{}", card_number);
        let qr_code_data = format!("https://verify.school.edu/card/{}", card_number);

        sqlx::query(r#"
            INSERT INTO id_cards (
                school_id, card_number, template_id, holder_type, holder_id,
                issue_date, expiry_date, photo_url, barcode_data, qr_code_data,
                additional_data, printed_count, status
            ) VALUES (
                (SELECT id FROM saas_schools LIMIT 1), $1, $2, $3, $4, CURRENT_DATE, $5, $6, $7, $8, $9, 0, 'active'
            )
            "#)
        .bind(card_number)
        .bind(req.template_id)
        .bind(&holder.holder_type)
        .bind(holder.holder_id)
        .bind(req.expiry_date)
        .bind(&holder.photo_url)
        .bind(barcode_data)
        .bind(qr_code_data)
        .bind(holder.additional_data.as_ref().unwrap_or(&serde_json::json!({})))
        .execute(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

        issued_count += 1;
    }

    Ok(Json(serde_json::json!({
        "message": "Bulk ID card issuance completed",
        "issued_count": issued_count
    })))
}
