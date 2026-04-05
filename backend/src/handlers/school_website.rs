//! School Website and Public Admission Portal Handlers
//!
//! This module handles all public-facing school website endpoints and
//! admin management of school websites.

use axum::{
    extract::{Path, Query, State},
    http::StatusCode,
    Extension, Json,
};
use chrono::{NaiveDateTime, Utc};
use serde::{Deserialize, Serialize};
use sqlx::FromRow;
use std::sync::Arc;
use uuid::Uuid;
use validator::Validate;

use crate::AppState;
use crate::middleware::auth::AuthUser;

// ============================================================================
// DATA MODELS
// ============================================================================

#[derive(Debug, Serialize, Deserialize, FromRow)]
pub struct SchoolWebsiteTheme {
    pub id: Uuid,
    pub school_id: Uuid,
    pub theme_name: String,
    pub primary_color: String,
    pub secondary_color: String,
    pub accent_color: String,
    pub logo_url: Option<String>,
    pub favicon_url: Option<String>,
    pub school_name: Option<String>,
    pub tagline: Option<String>,
    pub address: Option<String>,
    pub phone: Option<String>,
    pub email: Option<String>,
    pub facebook_url: Option<String>,
    pub instagram_url: Option<String>,
    pub youtube_url: Option<String>,
    pub twitter_url: Option<String>,
    pub is_live: bool,
    pub updated_at: NaiveDateTime,
}

#[derive(Debug, Serialize, Deserialize, FromRow)]
pub struct SchoolWebsitePage {
    pub id: Uuid,
    pub school_id: Uuid,
    pub page_slug: String,
    pub page_title: String,
    pub is_published: bool,
    pub published_at: Option<NaiveDateTime>,
    pub display_order: i32,
    pub meta_title: Option<String>,
    pub meta_description: Option<String>,
    pub created_at: NaiveDateTime,
    pub updated_at: NaiveDateTime,
}

#[derive(Debug, Serialize, Deserialize, FromRow)]
pub struct SchoolWebsiteSection {
    pub id: Uuid,
    pub page_id: Uuid,
    pub section_type: String,
    pub section_title: Option<String>,
    pub section_content: serde_json::Value,
    pub display_order: i32,
    pub is_enabled: bool,
    pub background_color: Option<String>,
    pub text_color: Option<String>,
    pub created_at: NaiveDateTime,
    pub updated_at: NaiveDateTime,
}

#[derive(Debug, Serialize, Deserialize, FromRow)]
pub struct SchoolWebsiteMedia {
    pub id: Uuid,
    pub school_id: Uuid,
    pub file_name: String,
    pub file_url: String,
    pub file_type: String,
    pub file_size: Option<i32>,
    pub alt_text: Option<String>,
    pub caption: Option<String>,
    pub gallery_category: Option<String>,
    pub is_active: bool,
    pub uploaded_at: NaiveDateTime,
}

#[derive(Debug, Serialize, Deserialize, FromRow)]
pub struct PublicAdmissionApplication {
    pub id: Uuid,
    pub school_id: Uuid,
    pub application_number: String,
    pub first_name: String,
    pub last_name: String,
    pub date_of_birth: chrono::NaiveDate,
    pub gender: String,
    pub email: Option<String>,
    pub phone: String,
    pub guardian_name: String,
    pub guardian_phone: String,
    pub guardian_email: Option<String>,
    pub current_school: Option<String>,
    pub applying_grade: String,
    pub message: Option<String>,
    pub status: String,
    pub rejection_reason: Option<String>,
    pub submitted_at: NaiveDateTime,
    pub updated_at: NaiveDateTime,
}

#[derive(Debug, Serialize, Deserialize, FromRow)]
pub struct SchoolWebsiteSubscription {
    pub id: Uuid,
    pub school_id: Uuid,
    pub addon_name: String,
    pub subscribed_at: NaiveDateTime,
    pub expires_at: NaiveDateTime,
    pub is_active: bool,
    pub payment_amount: Option<f64>,
    pub payment_currency: Option<String>,
    pub payment_method: Option<String>,
    pub transaction_id: Option<String>,
    pub created_at: NaiveDateTime,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct PageWithSections {
    pub page: SchoolWebsitePage,
    pub sections: Vec<SchoolWebsiteSection>,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct SchoolWebsiteConfig {
    pub theme: Option<SchoolWebsiteTheme>,
    pub pages: Vec<SchoolWebsitePage>,
}

// ============================================================================
// REQUEST/RESPONSE MODELS
// ============================================================================

#[derive(Debug, Deserialize, Validate)]
pub struct CreateThemeRequest {
    pub theme_name: Option<String>,
    pub primary_color: Option<String>,
    pub secondary_color: Option<String>,
    pub accent_color: Option<String>,
    pub logo_url: Option<String>,
    pub favicon_url: Option<String>,
    pub school_name: Option<String>,
    pub tagline: Option<String>,
    pub address: Option<String>,
    pub phone: Option<String>,
    pub email: Option<String>,
    pub facebook_url: Option<String>,
    pub instagram_url: Option<String>,
    pub youtube_url: Option<String>,
    pub twitter_url: Option<String>,
}

#[derive(Debug, Deserialize, Validate)]
pub struct UpdateThemeRequest {
    pub theme_name: Option<String>,
    pub primary_color: Option<String>,
    pub secondary_color: Option<String>,
    pub accent_color: Option<String>,
    pub logo_url: Option<String>,
    pub favicon_url: Option<String>,
    pub school_name: Option<String>,
    pub tagline: Option<String>,
    pub address: Option<String>,
    pub phone: Option<String>,
    pub email: Option<String>,
    pub facebook_url: Option<String>,
    pub instagram_url: Option<String>,
    pub youtube_url: Option<String>,
    pub twitter_url: Option<String>,
    pub is_live: Option<bool>,
}

#[derive(Debug, Deserialize, Validate)]
pub struct CreatePageRequest {
    pub page_slug: String,
    pub page_title: String,
    pub display_order: Option<i32>,
    pub meta_title: Option<String>,
    pub meta_description: Option<String>,
}

#[derive(Debug, Deserialize, Validate)]
pub struct UpdatePageRequest {
    pub page_title: Option<String>,
    pub is_published: Option<bool>,
    pub display_order: Option<i32>,
    pub meta_title: Option<String>,
    pub meta_description: Option<String>,
}

#[derive(Debug, Deserialize, Validate)]
pub struct CreateSectionRequest {
    pub page_id: String,
    pub section_type: String,
    pub section_title: Option<String>,
    pub section_content: Option<serde_json::Value>,
    pub display_order: Option<i32>,
    pub is_enabled: Option<bool>,
    pub background_color: Option<String>,
    pub text_color: Option<String>,
}

#[derive(Debug, Deserialize, Validate)]
pub struct UpdateSectionRequest {
    pub section_type: Option<String>,
    pub section_title: Option<String>,
    pub section_content: Option<serde_json::Value>,
    pub display_order: Option<i32>,
    pub is_enabled: Option<bool>,
    pub background_color: Option<String>,
    pub text_color: Option<String>,
}

#[derive(Debug, Deserialize, Validate)]
pub struct CreateMediaRequest {
    pub file_name: String,
    pub file_url: String,
    pub file_type: String,
    pub file_size: Option<i32>,
    pub alt_text: Option<String>,
    pub caption: Option<String>,
    pub gallery_category: Option<String>,
}

#[derive(Debug, Deserialize, Validate)]
pub struct PublicApplicationRequest {
    pub first_name: String,
    pub last_name: String,
    pub date_of_birth: String,
    pub gender: String,
    pub email: Option<String>,
    pub phone: String,
    pub guardian_name: String,
    pub guardian_phone: String,
    pub guardian_email: Option<String>,
    pub current_school: Option<String>,
    pub applying_grade: String,
    pub message: Option<String>,
}

#[derive(Debug, Deserialize, Validate)]
pub struct UpdateApplicationStatusRequest {
    pub status: String,
    pub rejection_reason: Option<String>,
}

// ============================================================================
// QUERY MODELS
// ============================================================================

#[derive(Debug, Deserialize)]
pub struct PageQuery {
    pub is_published: Option<bool>,
    pub limit: Option<i32>,
    pub page: Option<i32>,
}

#[derive(Debug, Deserialize)]
pub struct MediaQuery {
    pub category: Option<String>,
    pub is_active: Option<bool>,
    pub file_type: Option<String>,
    pub limit: Option<i32>,
    pub page: Option<i32>,
}

#[derive(Debug, Deserialize)]
pub struct ApplicationQuery {
    pub status: Option<String>,
    pub search: Option<String>,
    pub limit: Option<i32>,
    pub page: Option<i32>,
}

// ============================================================================
// PUBLIC ENDPOINTS (No Authentication)
// ============================================================================

/// Get school website config by subdomain
/// GET /public/school/{subdomain}
pub async fn get_school_website(
    State(state): State<Arc<AppState>>,
    Path(subdomain): Path<String>,
) -> Result<Json<SchoolWebsiteConfig>, StatusCode> {
    // First find the school by subdomain
    let school: Option<(Uuid, String)> = sqlx::query_as(
        "SELECT id, name FROM saas_schools WHERE subdomain = $1 AND is_active = true"
    )
    .bind(&subdomain)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    let (school_id, _school_name) = school.ok_or(StatusCode::NOT_FOUND)?;

    // Get theme
    let theme = sqlx::query_as::<_, SchoolWebsiteTheme>(
        "SELECT * FROM school_website_themes WHERE school_id = $1"
    )
    .bind(school_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    // Get published pages
    let pages = sqlx::query_as::<_, SchoolWebsitePage>(
        "SELECT * FROM school_website_pages WHERE school_id = $1 AND is_published = true ORDER BY display_order ASC"
    )
    .bind(school_id)
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(SchoolWebsiteConfig { theme, pages }))
}

/// Get published pages for a school
/// GET /public/school/{subdomain}/pages
pub async fn get_school_pages(
    State(state): State<Arc<AppState>>,
    Path(subdomain): Path<String>,
) -> Result<Json<Vec<SchoolWebsitePage>>, StatusCode> {
    let school: Option<Uuid> = sqlx::query_scalar(
        "SELECT id FROM saas_schools WHERE subdomain = $1 AND is_active = true"
    )
    .bind(&subdomain)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    let school_id = school.ok_or(StatusCode::NOT_FOUND)?;

    let pages = sqlx::query_as::<_, SchoolWebsitePage>(
        "SELECT * FROM school_website_pages WHERE school_id = $1 AND is_published = true ORDER BY display_order ASC"
    )
    .bind(school_id)
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(pages))
}

/// Get single page with sections
/// GET /public/school/{subdomain}/page/{slug}
pub async fn get_school_page(
    State(state): State<Arc<AppState>>,
    Path((subdomain, slug)): Path<(String, String)>,
) -> Result<Json<PageWithSections>, StatusCode> {
    let school: Option<Uuid> = sqlx::query_scalar(
        "SELECT id FROM saas_schools WHERE subdomain = $1 AND is_active = true"
    )
    .bind(&subdomain)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    let school_id = school.ok_or(StatusCode::NOT_FOUND)?;

    let page = sqlx::query_as::<_, SchoolWebsitePage>(
        "SELECT * FROM school_website_pages WHERE school_id = $1 AND page_slug = $2 AND is_published = true"
    )
    .bind(school_id)
    .bind(&slug)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    let page = page.ok_or(StatusCode::NOT_FOUND)?;

    let sections = sqlx::query_as::<_, SchoolWebsiteSection>(
        "SELECT * FROM school_website_sections WHERE page_id = $1 AND is_enabled = true ORDER BY display_order ASC"
    )
    .bind(page.id)
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(PageWithSections { page, sections }))
}

/// Get gallery media
/// GET /public/school/{subdomain}/media
pub async fn get_school_media(
    State(state): State<Arc<AppState>>,
    Path(subdomain): Path<String>,
    Query(query): Query<MediaQuery>,
) -> Result<Json<Vec<SchoolWebsiteMedia>>, StatusCode> {
    let school: Option<Uuid> = sqlx::query_scalar(
        "SELECT id FROM saas_schools WHERE subdomain = $1 AND is_active = true"
    )
    .bind(&subdomain)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    let school_id = school.ok_or(StatusCode::NOT_FOUND)?;
    let limit = query.limit.unwrap_or(50);

    let media = sqlx::query_as::<_, SchoolWebsiteMedia>(
        r#"
        SELECT * FROM school_website_media 
        WHERE school_id = $1 
        AND is_active = true
        AND ($2::text IS NULL OR gallery_category = $2)
        AND ($3::text IS NULL OR file_type = $3)
        ORDER BY uploaded_at DESC
        LIMIT $4
        "#
    )
    .bind(school_id)
    .bind(&query.category)
    .bind(&query.file_type)
    .bind(limit)
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(media))
}

/// Submit admission application
/// POST /public/school/{subdomain}/apply
pub async fn submit_admission_application(
    State(state): State<Arc<AppState>>,
    Path(subdomain): Path<String>,
    Json(req): Json<PublicApplicationRequest>,
) -> Result<Json<PublicAdmissionApplication>, StatusCode> {
    // Validate the request
    req.validate().map_err(|_| StatusCode::BAD_REQUEST)?;

    // Find school
    let school: Option<Uuid> = sqlx::query_scalar(
        "SELECT id FROM saas_schools WHERE subdomain = $1 AND is_active = true"
    )
    .bind(&subdomain)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    let school_id = school.ok_or(StatusCode::NOT_FOUND)?;

    // Generate application number
    let year = Utc::now().format("%Y").to_string();
    // Generate random 5-digit number using timestamp and random
    let timestamp_part = Utc::now().timestamp() % 100000;
    let random_part = ((timestamp_part * 17) % 89999) + 10000; // Ensure 5 digits
    let application_number = format!("APP-{}-{}", year, random_part);

    // Parse date of birth
    let dob = chrono::NaiveDate::parse_from_str(&req.date_of_birth, "%Y-%m-%d")
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let application = sqlx::query_as::<_, PublicAdmissionApplication>(
        r#"
        INSERT INTO public_admission_applications (
            id, school_id, application_number, first_name, last_name,
            date_of_birth, gender, email, phone, guardian_name,
            guardian_phone, guardian_email, current_school, applying_grade,
            message, status, submitted_at, updated_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, 'submitted', NOW(), NOW())
        RETURNING *
        "#
    )
    .bind(Uuid::new_v4())
    .bind(school_id)
    .bind(&application_number)
    .bind(&req.first_name)
    .bind(&req.last_name)
    .bind(dob)
    .bind(&req.gender)
    .bind(&req.email)
    .bind(&req.phone)
    .bind(&req.guardian_name)
    .bind(&req.guardian_phone)
    .bind(&req.guardian_email)
    .bind(&req.current_school)
    .bind(&req.applying_grade)
    .bind(&req.message)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(application))
}

/// Check application status
/// GET /public/school/{subdomain}/status/{app_number}
pub async fn check_application_status(
    State(state): State<Arc<AppState>>,
    Path((subdomain, app_number)): Path<(String, String)>,
) -> Result<Json<PublicAdmissionApplication>, StatusCode> {
    // Find school
    let school: Option<Uuid> = sqlx::query_scalar(
        "SELECT id FROM saas_schools WHERE subdomain = $1 AND is_active = true"
    )
    .bind(&subdomain)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    let school_id = school.ok_or(StatusCode::NOT_FOUND)?;

    let application = sqlx::query_as::<_, PublicAdmissionApplication>(
        "SELECT * FROM public_admission_applications WHERE school_id = $1 AND application_number = $2"
    )
    .bind(school_id)
    .bind(&app_number)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    application.ok_or(StatusCode::NOT_FOUND).map(Json)
}

/// Get admission form config
/// GET /public/school/{subdomain}/apply
pub async fn get_admission_config(
    State(state): State<Arc<AppState>>,
    Path(subdomain): Path<String>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let school: Option<Uuid> = sqlx::query_scalar(
        "SELECT id FROM saas_schools WHERE subdomain = $1 AND is_active = true"
    )
    .bind(&subdomain)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    let _school_id = school.ok_or(StatusCode::NOT_FOUND)?;

    // Return admission configuration
    // This could be expanded to include grade options, requirements, etc. from database
    let config = serde_json::json!({
        "is_open": true,
        "grades": ["Nursery", "KG", "1", "2", "3", "4", "5", "6", "7", "8", "9", "10", "11", "12"],
        "required_fields": [
            "first_name", "last_name", "date_of_birth", "gender", "phone",
            "guardian_name", "guardian_phone", "applying_grade"
        ],
        "optional_fields": ["email", "guardian_email", "current_school", "message"]
    });

    Ok(Json(config))
}

// ============================================================================
// ADMIN ENDPOINTS (Authentication Required)
// ============================================================================

/// Get website theme for admin
/// GET /api/v1/school/website/config
pub async fn get_website_theme(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
) -> Result<Json<Option<SchoolWebsiteTheme>>, StatusCode> {
    let school_id = Uuid::parse_str(&auth.tenant_id).map_err(|_| StatusCode::BAD_REQUEST)?;

    let theme = sqlx::query_as::<_, SchoolWebsiteTheme>(
        "SELECT * FROM school_website_themes WHERE school_id = $1"
    )
    .bind(school_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(theme))
}

/// Create or update website theme
/// POST /api/v1/school/website/config
pub async fn save_website_theme(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(req): Json<UpdateThemeRequest>,
) -> Result<Json<SchoolWebsiteTheme>, StatusCode> {
    let school_id = Uuid::parse_str(&auth.tenant_id).map_err(|_| StatusCode::BAD_REQUEST)?;

    // Check if theme exists
    let existing = sqlx::query_scalar::<_, Option<Uuid>>(
        "SELECT id FROM school_website_themes WHERE school_id = $1"
    )
    .bind(school_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    let theme = if existing.is_some() {
        // Update existing
        sqlx::query_as::<_, SchoolWebsiteTheme>(
            r#"
            UPDATE school_website_themes SET
                theme_name = COALESCE($2, theme_name),
                primary_color = COALESCE($3, primary_color),
                secondary_color = COALESCE($4, secondary_color),
                accent_color = COALESCE($5, accent_color),
                logo_url = COALESCE($6, logo_url),
                favicon_url = COALESCE($7, favicon_url),
                school_name = COALESCE($8, school_name),
                tagline = COALESCE($9, tagline),
                address = COALESCE($10, address),
                phone = COALESCE($11, phone),
                email = COALESCE($12, email),
                facebook_url = COALESCE($13, facebook_url),
                instagram_url = COALESCE($14, instagram_url),
                youtube_url = COALESCE($15, youtube_url),
                twitter_url = COALESCE($16, twitter_url),
                is_live = COALESCE($17, is_live),
                updated_at = NOW()
            WHERE school_id = $1
            RETURNING *
            "#
        )
        .bind(school_id)
        .bind(&req.theme_name)
        .bind(&req.primary_color)
        .bind(&req.secondary_color)
        .bind(&req.accent_color)
        .bind(&req.logo_url)
        .bind(&req.favicon_url)
        .bind(&req.school_name)
        .bind(&req.tagline)
        .bind(&req.address)
        .bind(&req.phone)
        .bind(&req.email)
        .bind(&req.facebook_url)
        .bind(&req.instagram_url)
        .bind(&req.youtube_url)
        .bind(&req.twitter_url)
        .bind(&req.is_live)
        .fetch_one(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    } else {
        // Create new
        sqlx::query_as::<_, SchoolWebsiteTheme>(
            r#"
            INSERT INTO school_website_themes (id, school_id, theme_name, primary_color, secondary_color, accent_color,
                logo_url, favicon_url, school_name, tagline, address, phone, email,
                facebook_url, instagram_url, youtube_url, twitter_url, is_live, updated_at)
            VALUES ($1, $2, COALESCE($3, 'default'), COALESCE($4, '#1e40af'), COALESCE($5, '#64748b'), COALESCE($6, '#3b82f6'),
                $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, false, NOW())
            RETURNING *
            "#
        )
        .bind(Uuid::new_v4())
        .bind(school_id)
        .bind(&req.theme_name)
        .bind(&req.primary_color)
        .bind(&req.secondary_color)
        .bind(&req.accent_color)
        .bind(&req.logo_url)
        .bind(&req.favicon_url)
        .bind(&req.school_name)
        .bind(&req.tagline)
        .bind(&req.address)
        .bind(&req.phone)
        .bind(&req.email)
        .bind(&req.facebook_url)
        .bind(&req.instagram_url)
        .bind(&req.youtube_url)
        .bind(&req.twitter_url)
        .fetch_one(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    };

    Ok(Json(theme))
}

/// List website pages
/// GET /api/v1/school/website/pages
pub async fn list_website_pages(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Query(query): Query<PageQuery>,
) -> Result<Json<Vec<SchoolWebsitePage>>, StatusCode> {
    let school_id = Uuid::parse_str(&auth.tenant_id).map_err(|_| StatusCode::BAD_REQUEST)?;
    let limit = query.limit.unwrap_or(50);

    let pages = sqlx::query_as::<_, SchoolWebsitePage>(
        r#"
        SELECT * FROM school_website_pages 
        WHERE school_id = $1
        AND ($2::boolean IS NULL OR is_published = $2)
        ORDER BY display_order ASC, created_at DESC
        LIMIT $3
        "#
    )
    .bind(school_id)
    .bind(query.is_published)
    .bind(limit)
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(pages))
}

/// Create website page
/// POST /api/v1/school/website/pages
pub async fn create_website_page(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(req): Json<CreatePageRequest>,
) -> Result<(StatusCode, Json<SchoolWebsitePage>), StatusCode> {
    req.validate().map_err(|_| StatusCode::BAD_REQUEST)?;
    let school_id = Uuid::parse_str(&auth.tenant_id).map_err(|_| StatusCode::BAD_REQUEST)?;

    // Check for duplicate slug
    let existing = sqlx::query_scalar::<_, Option<Uuid>>(
        "SELECT id FROM school_website_pages WHERE school_id = $1 AND page_slug = $2"
    )
    .bind(school_id)
    .bind(&req.page_slug)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    if existing.is_some() {
        return Err(StatusCode::CONFLICT);
    }

    let page = sqlx::query_as::<_, SchoolWebsitePage>(
        r#"
        INSERT INTO school_website_pages (id, school_id, page_slug, page_title, display_order, 
            meta_title, meta_description, created_at, updated_at)
        VALUES ($1, $2, $3, $4, COALESCE($5, 0), $6, $7, NOW(), NOW())
        RETURNING *
        "#
    )
    .bind(Uuid::new_v4())
    .bind(school_id)
    .bind(&req.page_slug)
    .bind(&req.page_title)
    .bind(&req.display_order)
    .bind(&req.meta_title)
    .bind(&req.meta_description)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok((StatusCode::CREATED, Json(page)))
}

/// Update website page
/// PUT /api/v1/school/website/pages/{id}
pub async fn update_website_page(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(page_id): Path<Uuid>,
    Json(req): Json<UpdatePageRequest>,
) -> Result<Json<SchoolWebsitePage>, StatusCode> {
    let school_id = Uuid::parse_str(&auth.tenant_id).map_err(|_| StatusCode::BAD_REQUEST)?;

    let page = sqlx::query_as::<_, SchoolWebsitePage>(
        r#"
        UPDATE school_website_pages SET
            page_title = COALESCE($3, page_title),
            is_published = COALESCE($4, is_published),
            display_order = COALESCE($5, display_order),
            meta_title = COALESCE($6, meta_title),
            meta_description = COALESCE($7, meta_description),
            published_at = CASE WHEN $4 = true AND published_at IS NULL THEN NOW() ELSE published_at END,
            updated_at = NOW()
        WHERE id = $1 AND school_id = $2
        RETURNING *
        "#
    )
    .bind(page_id)
    .bind(school_id)
    .bind(&req.page_title)
    .bind(&req.is_published)
    .bind(&req.display_order)
    .bind(&req.meta_title)
    .bind(&req.meta_description)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::NOT_FOUND)?;

    Ok(Json(page))
}

/// Delete website page
/// DELETE /api/v1/school/website/pages/{id}
pub async fn delete_website_page(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(page_id): Path<Uuid>,
) -> Result<StatusCode, StatusCode> {
    let school_id = Uuid::parse_str(&auth.tenant_id).map_err(|_| StatusCode::BAD_REQUEST)?;

    let result = sqlx::query(
        "DELETE FROM school_website_pages WHERE id = $1 AND school_id = $2"
    )
    .bind(page_id)
    .bind(school_id)
    .execute(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    if result.rows_affected() == 0 {
        return Err(StatusCode::NOT_FOUND);
    }

    Ok(StatusCode::NO_CONTENT)
}

/// List sections for a page
/// GET /api/v1/school/website/sections/{page_id}
pub async fn list_page_sections(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(page_id): Path<Uuid>,
) -> Result<Json<Vec<SchoolWebsiteSection>>, StatusCode> {
    let school_id = Uuid::parse_str(&auth.tenant_id).map_err(|_| StatusCode::BAD_REQUEST)?;

    // Verify page belongs to school
    let page_exists = sqlx::query_scalar::<_, Option<Uuid>>(
        "SELECT id FROM school_website_pages WHERE id = $1 AND school_id = $2"
    )
    .bind(page_id)
    .bind(school_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    if page_exists.is_none() {
        return Err(StatusCode::NOT_FOUND);
    }

    let sections = sqlx::query_as::<_, SchoolWebsiteSection>(
        "SELECT * FROM school_website_sections WHERE page_id = $1 ORDER BY display_order ASC"
    )
    .bind(page_id)
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(sections))
}

/// Create section
/// POST /api/v1/school/website/sections
pub async fn create_section(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(req): Json<CreateSectionRequest>,
) -> Result<(StatusCode, Json<SchoolWebsiteSection>), StatusCode> {
    req.validate().map_err(|_| StatusCode::BAD_REQUEST)?;
    let school_id = Uuid::parse_str(&auth.tenant_id).map_err(|_| StatusCode::BAD_REQUEST)?;
    let page_id = Uuid::parse_str(&req.page_id).map_err(|_| StatusCode::BAD_REQUEST)?;

    // Verify page belongs to school
    let page_exists = sqlx::query_scalar::<_, Option<Uuid>>(
        "SELECT id FROM school_website_pages WHERE id = $1 AND school_id = $2"
    )
    .bind(page_id)
    .bind(school_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    if page_exists.is_none() {
        return Err(StatusCode::NOT_FOUND);
    }

    let section = sqlx::query_as::<_, SchoolWebsiteSection>(
        r#"
        INSERT INTO school_website_sections (id, page_id, section_type, section_title, section_content,
            display_order, is_enabled, background_color, text_color, created_at, updated_at)
        VALUES ($1, $2, $3, $4, COALESCE($5, '{}'), COALESCE($6, 0), COALESCE($7, true), $8, $9, NOW(), NOW())
        RETURNING *
        "#
    )
    .bind(Uuid::new_v4())
    .bind(page_id)
    .bind(&req.section_type)
    .bind(&req.section_title)
    .bind(&req.section_content)
    .bind(&req.display_order)
    .bind(&req.is_enabled)
    .bind(&req.background_color)
    .bind(&req.text_color)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok((StatusCode::CREATED, Json(section)))
}

/// Update section
/// PUT /api/v1/school/website/sections/{id}
pub async fn update_section(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(section_id): Path<Uuid>,
    Json(req): Json<UpdateSectionRequest>,
) -> Result<Json<SchoolWebsiteSection>, StatusCode> {
    let school_id = Uuid::parse_str(&auth.tenant_id).map_err(|_| StatusCode::BAD_REQUEST)?;

    let section = sqlx::query_as::<_, SchoolWebsiteSection>(
        r#"
        UPDATE school_website_sections SET
            section_type = COALESCE($3, section_type),
            section_title = COALESCE($4, section_title),
            section_content = COALESCE($5, section_content),
            display_order = COALESCE($6, display_order),
            is_enabled = COALESCE($7, is_enabled),
            background_color = COALESCE($8, background_color),
            text_color = COALESCE($9, text_color),
            updated_at = NOW()
        WHERE id = $1 
        AND page_id IN (SELECT id FROM school_website_pages WHERE school_id = $2)
        RETURNING *
        "#
    )
    .bind(section_id)
    .bind(school_id)
    .bind(&req.section_type)
    .bind(&req.section_title)
    .bind(&req.section_content)
    .bind(&req.display_order)
    .bind(&req.is_enabled)
    .bind(&req.background_color)
    .bind(&req.text_color)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::NOT_FOUND)?;

    Ok(Json(section))
}

/// Delete section
/// DELETE /api/v1/school/website/sections/{id}
pub async fn delete_section(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(section_id): Path<Uuid>,
) -> Result<StatusCode, StatusCode> {
    let school_id = Uuid::parse_str(&auth.tenant_id).map_err(|_| StatusCode::BAD_REQUEST)?;

    let result = sqlx::query(
        r#"
        DELETE FROM school_website_sections 
        WHERE id = $1 
        AND page_id IN (SELECT id FROM school_website_pages WHERE school_id = $2)
        "#
    )
    .bind(section_id)
    .bind(school_id)
    .execute(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    if result.rows_affected() == 0 {
        return Err(StatusCode::NOT_FOUND);
    }

    Ok(StatusCode::NO_CONTENT)
}

/// List media
/// GET /api/v1/school/website/media
pub async fn list_media(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Query(query): Query<MediaQuery>,
) -> Result<Json<Vec<SchoolWebsiteMedia>>, StatusCode> {
    let school_id = Uuid::parse_str(&auth.tenant_id).map_err(|_| StatusCode::BAD_REQUEST)?;
    let limit = query.limit.unwrap_or(50);

    let media = sqlx::query_as::<_, SchoolWebsiteMedia>(
        r#"
        SELECT * FROM school_website_media 
        WHERE school_id = $1
        AND ($2::boolean IS NULL OR is_active = $2)
        AND ($3::text IS NULL OR gallery_category = $3)
        AND ($4::text IS NULL OR file_type = $4)
        ORDER BY uploaded_at DESC
        LIMIT $5
        "#
    )
    .bind(school_id)
    .bind(query.is_active)
    .bind(&query.category)
    .bind(&query.file_type)
    .bind(limit)
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(media))
}

/// Upload media
/// POST /api/v1/school/website/media
pub async fn upload_media(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(req): Json<CreateMediaRequest>,
) -> Result<(StatusCode, Json<SchoolWebsiteMedia>), StatusCode> {
    req.validate().map_err(|_| StatusCode::BAD_REQUEST)?;
    let school_id = Uuid::parse_str(&auth.tenant_id).map_err(|_| StatusCode::BAD_REQUEST)?;

    let media = sqlx::query_as::<_, SchoolWebsiteMedia>(
        r#"
        INSERT INTO school_website_media (id, school_id, file_name, file_url, file_type, file_size,
            alt_text, caption, gallery_category, is_active, uploaded_at)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, true, NOW())
        RETURNING *
        "#
    )
    .bind(Uuid::new_v4())
    .bind(school_id)
    .bind(&req.file_name)
    .bind(&req.file_url)
    .bind(&req.file_type)
    .bind(&req.file_size)
    .bind(&req.alt_text)
    .bind(&req.caption)
    .bind(&req.gallery_category)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok((StatusCode::CREATED, Json(media)))
}

/// Delete media
/// DELETE /api/v1/school/website/media/{id}
pub async fn delete_media(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(media_id): Path<Uuid>,
) -> Result<StatusCode, StatusCode> {
    let school_id = Uuid::parse_str(&auth.tenant_id).map_err(|_| StatusCode::BAD_REQUEST)?;

    let result = sqlx::query(
        "DELETE FROM school_website_media WHERE id = $1 AND school_id = $2"
    )
    .bind(media_id)
    .bind(school_id)
    .execute(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    if result.rows_affected() == 0 {
        return Err(StatusCode::NOT_FOUND);
    }

    Ok(StatusCode::NO_CONTENT)
}

/// List admission applications
/// GET /api/v1/school/website/applications
pub async fn list_applications(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Query(query): Query<ApplicationQuery>,
) -> Result<Json<Vec<PublicAdmissionApplication>>, StatusCode> {
    let school_id = Uuid::parse_str(&auth.tenant_id).map_err(|_| StatusCode::BAD_REQUEST)?;
    let limit = query.limit.unwrap_or(50);

    let applications = sqlx::query_as::<_, PublicAdmissionApplication>(
        r#"
        SELECT * FROM public_admission_applications 
        WHERE school_id = $1
        AND ($2::text IS NULL OR status = $2)
        AND ($3::text IS NULL OR first_name ILIKE $3 OR last_name ILIKE $3 OR application_number ILIKE $3)
        ORDER BY submitted_at DESC
        LIMIT $4
        "#
    )
    .bind(school_id)
    .bind(&query.status)
    .bind(query.search.as_ref().map(|s| format!("%{}%", s)))
    .bind(limit)
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(applications))
}

/// Update application status
/// PUT /api/v1/school/website/applications/{id}/status
pub async fn update_application_status(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(application_id): Path<Uuid>,
    Json(req): Json<UpdateApplicationStatusRequest>,
) -> Result<Json<PublicAdmissionApplication>, StatusCode> {
    let school_id = Uuid::parse_str(&auth.tenant_id).map_err(|_| StatusCode::BAD_REQUEST)?;

    let valid_statuses = ["submitted", "under_review", "short_listed", "rejected", "enrolled"];
    if !valid_statuses.contains(&req.status.as_str()) {
        return Err(StatusCode::BAD_REQUEST);
    }

    let application = sqlx::query_as::<_, PublicAdmissionApplication>(
        r#"
        UPDATE public_admission_applications SET
            status = $3,
            rejection_reason = CASE WHEN $3 = 'rejected' THEN $4 ELSE NULL END,
            updated_at = NOW()
        WHERE id = $1 AND school_id = $2
        RETURNING *
        "#
    )
    .bind(application_id)
    .bind(school_id)
    .bind(&req.status)
    .bind(&req.rejection_reason)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::NOT_FOUND)?;

    Ok(Json(application))
}

/// Get application details
/// GET /api/v1/school/website/applications/{id}
pub async fn get_application(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(application_id): Path<Uuid>,
) -> Result<Json<PublicAdmissionApplication>, StatusCode> {
    let school_id = Uuid::parse_str(&auth.tenant_id).map_err(|_| StatusCode::BAD_REQUEST)?;

    let application = sqlx::query_as::<_, PublicAdmissionApplication>(
        "SELECT * FROM public_admission_applications WHERE id = $1 AND school_id = $2"
    )
    .bind(application_id)
    .bind(school_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    application.ok_or(StatusCode::NOT_FOUND).map(Json)
}
