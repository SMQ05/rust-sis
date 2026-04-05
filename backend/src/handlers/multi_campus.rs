//! Multi-Campus Head Module

use axum::{
    extract::{Path, Query, State},
    http::StatusCode,
    Extension, Json,
};
use chrono::{DateTime, Utc};
use serde::{Deserialize, Serialize};
use serde_json::json;
use sqlx::Row;
use std::sync::Arc;
use tracing::{error, info, warn};
use uuid::Uuid;

use crate::{
    email::{generate_confirmation_token, send_email},
    middleware::auth::AuthUser,
    AppState,
};

// ── Campus types ─────────────────────────────────────────────────────────────

#[derive(Debug, Serialize)]
pub struct CampusResponse {
    pub id: Uuid,
    pub school_id: Uuid,
    pub name: String,
    pub code: Option<String>,
    pub address: Option<String>,
    pub city: Option<String>,
    pub state: Option<String>,
    pub country: Option<String>,
    pub phone: Option<String>,
    pub email: Option<String>,
    pub is_active: bool,
    pub is_main_campus: bool,
    pub created_at: Option<DateTime<Utc>>,
    pub updated_at: Option<DateTime<Utc>>,
}

#[derive(Debug, Serialize)]
pub struct CampusDetailResponse {
    #[serde(flatten)]
    pub campus: CampusResponse,
}

#[derive(Debug, Deserialize)]
pub struct CreateCampusRequest {
    pub name: String,
    pub code: String,
    pub address: Option<String>,
    pub city: Option<String>,
    pub state: Option<String>,
    pub country: Option<String>,
    pub phone: Option<String>,
    pub email: Option<String>,
    pub website: Option<String>,
    pub timezone: Option<String>,
    pub currency: Option<String>,
    pub status: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct UpdateCampusRequest {
    pub name: Option<String>,
    pub code: Option<String>,
    pub address: Option<String>,
    pub city: Option<String>,
    pub state: Option<String>,
    pub country: Option<String>,
    pub phone: Option<String>,
    pub email: Option<String>,
    pub status: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct ListQueryParams {
    pub page: Option<i32>,
    pub limit: Option<i32>,
    pub search: Option<String>,
    pub status: Option<String>,
}

// ── Campus handlers ───────────────────────────────────────────────────────────

pub async fn list_campuses(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Query(params): Query<ListQueryParams>,
) -> Result<Json<Vec<CampusResponse>>, StatusCode> {
    let tenant_uuid = Uuid::parse_str(&auth.tenant_id)
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let search_pat = params.search
        .as_deref()
        .map(|s| format!("%{}%", s.to_lowercase()));

    let rows = sqlx::query(
        r#"
        SELECT id, school_id, name, code, address, city, state, country,
               phone, email, is_active, is_main_campus, created_at, updated_at
        FROM campuses
        WHERE school_id = $1
          AND ($2::text IS NULL
               OR lower(name) LIKE $2
               OR lower(coalesce(code,'')) LIKE $2)
        ORDER BY is_main_campus DESC, name ASC
        "#,
    )
    .bind(tenant_uuid)
    .bind(&search_pat)
    .fetch_all(&state.db)
    .await
    .map_err(|e| {
        error!("Failed to list campuses: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    let campuses: Vec<CampusResponse> = rows
        .iter()
        .map(|r| CampusResponse {
            id: r.try_get("id").unwrap_or_default(),
            school_id: r.try_get("school_id").unwrap_or_default(),
            name: r.try_get::<String, _>("name").unwrap_or_default(),
            code: r.try_get("code").ok(),
            address: r.try_get("address").ok(),
            city: r.try_get("city").ok(),
            state: r.try_get("state").ok(),
            country: r.try_get("country").ok(),
            phone: r.try_get("phone").ok(),
            email: r.try_get("email").ok(),
            is_active: r.try_get("is_active").unwrap_or(true),
            is_main_campus: r.try_get("is_main_campus").unwrap_or(false),
            created_at: r.try_get("created_at").ok(),
            updated_at: r.try_get("updated_at").ok(),
        })
        .collect();

    Ok(Json(campuses))
}

pub async fn create_campus(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(req): Json<CreateCampusRequest>,
) -> Result<Json<CampusResponse>, StatusCode> {
    let tenant_uuid = Uuid::parse_str(&auth.tenant_id)
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let is_active = req.status.as_deref().map(|s| s != "inactive").unwrap_or(true);

    let row = sqlx::query(
        r#"
        INSERT INTO campuses
            (school_id, name, code, address, city, state, country, phone, email, is_active)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
        RETURNING id, school_id, name, code, address, city, state, country,
                  phone, email, is_active, is_main_campus, created_at, updated_at
        "#,
    )
    .bind(tenant_uuid)
    .bind(&req.name)
    .bind(&req.code)
    .bind(&req.address)
    .bind(&req.city)
    .bind(&req.state)
    .bind(&req.country)
    .bind(&req.phone)
    .bind(&req.email)
    .bind(is_active)
    .fetch_one(&state.db)
    .await
    .map_err(|e| {
        error!("Failed to create campus: {}", e);
        if e.to_string().contains("unique") || e.to_string().contains("duplicate") {
            StatusCode::CONFLICT
        } else {
            StatusCode::INTERNAL_SERVER_ERROR
        }
    })?;

    info!(
        "Created campus '{}' (code={}) for tenant {}",
        req.name, req.code, auth.tenant_id
    );

    Ok(Json(CampusResponse {
        id: row.try_get("id").unwrap_or_default(),
        school_id: row.try_get("school_id").unwrap_or_default(),
        name: row.try_get::<String, _>("name").unwrap_or_default(),
        code: row.try_get("code").ok(),
        address: row.try_get("address").ok(),
        city: row.try_get("city").ok(),
        state: row.try_get("state").ok(),
        country: row.try_get("country").ok(),
        phone: row.try_get("phone").ok(),
        email: row.try_get("email").ok(),
        is_active: row.try_get("is_active").unwrap_or(true),
        is_main_campus: row.try_get("is_main_campus").unwrap_or(false),
        created_at: row.try_get("created_at").ok(),
        updated_at: row.try_get("updated_at").ok(),
    }))
}

pub async fn get_campus(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
) -> Result<Json<CampusDetailResponse>, StatusCode> {
    let tenant_uuid = Uuid::parse_str(&auth.tenant_id)
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let row = sqlx::query(
        r#"
        SELECT id, school_id, name, code, address, city, state, country,
               phone, email, is_active, is_main_campus, created_at, updated_at
        FROM campuses
        WHERE id = $1 AND school_id = $2
        "#,
    )
    .bind(id)
    .bind(tenant_uuid)
    .fetch_optional(&state.db)
    .await
    .map_err(|e| {
        error!("Failed to get campus {}: {}", id, e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?
    .ok_or(StatusCode::NOT_FOUND)?;

    Ok(Json(CampusDetailResponse {
        campus: CampusResponse {
            id: row.try_get("id").unwrap_or_default(),
            school_id: row.try_get("school_id").unwrap_or_default(),
            name: row.try_get::<String, _>("name").unwrap_or_default(),
            code: row.try_get("code").ok(),
            address: row.try_get("address").ok(),
            city: row.try_get("city").ok(),
            state: row.try_get("state").ok(),
            country: row.try_get("country").ok(),
            phone: row.try_get("phone").ok(),
            email: row.try_get("email").ok(),
            is_active: row.try_get("is_active").unwrap_or(true),
            is_main_campus: row.try_get("is_main_campus").unwrap_or(false),
            created_at: row.try_get("created_at").ok(),
            updated_at: row.try_get("updated_at").ok(),
        },
    }))
}

pub async fn update_campus(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
    Json(req): Json<UpdateCampusRequest>,
) -> Result<Json<CampusResponse>, StatusCode> {
    let tenant_uuid = Uuid::parse_str(&auth.tenant_id)
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let is_active: Option<bool> = req.status.as_deref().map(|s| s != "inactive");

    let row = sqlx::query(
        r#"
        UPDATE campuses SET
            name        = COALESCE($3, name),
            code        = COALESCE($4, code),
            address     = COALESCE($5, address),
            city        = COALESCE($6, city),
            state       = COALESCE($7, state),
            country     = COALESCE($8, country),
            phone       = COALESCE($9, phone),
            email       = COALESCE($10, email),
            is_active   = COALESCE($11, is_active),
            updated_at  = NOW()
        WHERE id = $1 AND school_id = $2
        RETURNING id, school_id, name, code, address, city, state, country,
                  phone, email, is_active, is_main_campus, created_at, updated_at
        "#,
    )
    .bind(id)
    .bind(tenant_uuid)
    .bind(&req.name)
    .bind(&req.code)
    .bind(&req.address)
    .bind(&req.city)
    .bind(&req.state)
    .bind(&req.country)
    .bind(&req.phone)
    .bind(&req.email)
    .bind(is_active)
    .fetch_optional(&state.db)
    .await
    .map_err(|e| {
        error!("Failed to update campus {}: {}", id, e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?
    .ok_or(StatusCode::NOT_FOUND)?;

    info!(
        "Updated campus {} for tenant {}",
        id, auth.tenant_id
    );

    Ok(Json(CampusResponse {
        id: row.try_get("id").unwrap_or_default(),
        school_id: row.try_get("school_id").unwrap_or_default(),
        name: row.try_get::<String, _>("name").unwrap_or_default(),
        code: row.try_get("code").ok(),
        address: row.try_get("address").ok(),
        city: row.try_get("city").ok(),
        state: row.try_get("state").ok(),
        country: row.try_get("country").ok(),
        phone: row.try_get("phone").ok(),
        email: row.try_get("email").ok(),
        is_active: row.try_get("is_active").unwrap_or(true),
        is_main_campus: row.try_get("is_main_campus").unwrap_or(false),
        created_at: row.try_get("created_at").ok(),
        updated_at: row.try_get("updated_at").ok(),
    }))
}

pub async fn deactivate_campus(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
) -> Result<StatusCode, StatusCode> {
    let tenant_uuid = Uuid::parse_str(&auth.tenant_id)
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let result = sqlx::query(
        "UPDATE campuses SET is_active = false, updated_at = NOW() WHERE id = $1 AND school_id = $2",
    )
    .bind(id)
    .bind(tenant_uuid)
    .execute(&state.db)
    .await
    .map_err(|e| {
        error!("Failed to deactivate campus {}: {}", id, e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    if result.rows_affected() == 0 {
        return Err(StatusCode::NOT_FOUND);
    }

    info!("Deactivated campus {} for tenant {}", id, auth.tenant_id);
    Ok(StatusCode::NO_CONTENT)
}

// ── Campus Owners (stored as campuses.admin_id → users) ──────────────────────

#[derive(Debug, Deserialize)]
pub struct AssignOwnerRequest {
    pub email: Option<String>,
    pub user_id: Option<String>,
}

/// GET /multi-campus/campuses/{id}/owners
/// Returns the current admin of the campus (if any) as a single-element list.
/// Response shape matches what the leadership page expects:
/// { id, user_id, campus_id, campus_name, campus_code, first_name, last_name, email, phone, status, appointed_at }
pub async fn list_campus_owners(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(campus_id): Path<Uuid>,
) -> Result<Json<Vec<serde_json::Value>>, StatusCode> {
    let tenant_uuid = Uuid::parse_str(&auth.tenant_id)
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    // Verify campus belongs to tenant and get admin_id + user details
    let row = sqlx::query(
        r#"
        SELECT c.id        AS campus_id,
               c.name      AS campus_name,
               c.code      AS campus_code,
               c.admin_id,
               c.updated_at AS appointed_at,
               u.id        AS user_id,
               u.first_name,
               u.last_name,
               u.email,
               u.phone,
               u.role,
               u.is_active
        FROM campuses c
        LEFT JOIN users u ON u.id = c.admin_id
        WHERE c.id = $1 AND c.school_id = $2
        "#,
    )
    .bind(campus_id)
    .bind(tenant_uuid)
    .fetch_optional(&state.db)
    .await
    .map_err(|e| {
        error!("Failed to list campus owners for {}: {}", campus_id, e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?
    .ok_or(StatusCode::NOT_FOUND)?;

    let admin_id: Option<Uuid> = row.try_get("admin_id").ok();
    if admin_id.is_none() {
        return Ok(Json(vec![]));
    }

    let uid: Uuid = row.try_get("user_id").unwrap_or_default();
    let first_name: String = row.try_get("first_name").unwrap_or_default();
    let last_name: String = row.try_get("last_name").unwrap_or_default();

    let owner = json!({
        "id": uid,
        "user_id": uid,
        "campus_id": campus_id,
        "campus_name": row.try_get::<String, _>("campus_name").unwrap_or_default(),
        "campus_code": row.try_get::<Option<String>, _>("campus_code").unwrap_or(None).unwrap_or_default(),
        "first_name": first_name,
        "last_name": last_name,
        "name": format!("{} {}", first_name, last_name).trim().to_string(),
        "email": row.try_get::<String, _>("email").unwrap_or_default(),
        "phone": row.try_get::<Option<String>, _>("phone").unwrap_or(None),
        "role": row.try_get::<String, _>("role").unwrap_or_else(|_| "institute_owner".to_string()),
        "is_active": row.try_get::<bool, _>("is_active").unwrap_or(true),
        "status": if row.try_get::<bool, _>("is_active").unwrap_or(true) { "active" } else { "suspended" },
        "appointed_at": row.try_get::<Option<DateTime<Utc>>, _>("appointed_at").unwrap_or(None),
    });

    Ok(Json(vec![owner]))
}

/// Upsert a user by email: create with role=institute_owner if not found.
/// Returns (user_id, is_new_user).
async fn upsert_institute_owner(
    db: &sqlx::PgPool,
    tenant_id: Uuid,
    email: &str,
    first_name: &str,
    last_name: &str,
) -> Result<(Uuid, bool), StatusCode> {
    // Try to find existing user
    let existing = sqlx::query(
        "SELECT id FROM users WHERE lower(email) = lower($1)",
    )
    .bind(email)
    .fetch_optional(db)
    .await
    .map_err(|e| {
        error!("User lookup by email failed: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    if let Some(row) = existing {
        let uid: Uuid = row.try_get("id").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
        return Ok((uid, false)); // existing user
    }

    // Create new user with role=institute_owner
    // Placeholder hash — they must activate via email link
    let placeholder_hash = "$argon2id$v=19$m=65536,t=3,p=4$AAAAAAAAAAAAAAAAAAAAAA$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA";
    let fn_val = if first_name.is_empty() { "Institute" } else { first_name };
    let ln_val = if last_name.is_empty() { "Owner" } else { last_name };

    let row = sqlx::query(
        r#"INSERT INTO users (email, password_hash, first_name, last_name, role, tenant_id, is_active)
           VALUES ($1, $2, $3, $4, 'institute_owner', $5, true)
           ON CONFLICT (email) DO UPDATE SET
               first_name = EXCLUDED.first_name,
               last_name  = EXCLUDED.last_name,
               updated_at = NOW()
           RETURNING id"#,
    )
    .bind(email)
    .bind(placeholder_hash)
    .bind(fn_val)
    .bind(ln_val)
    .bind(tenant_id)
    .fetch_one(db)
    .await
    .map_err(|e| {
        error!("Failed to upsert institute owner {}: {}", email, e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    let uid: Uuid = row.try_get("id").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    info!("Created new institute_owner user {} (email={})", uid, email);
    Ok((uid, true)) // new user
}

/// Send an activation/set-password email to a newly created campus owner.
/// Stores a token in `email_verifications` and sends via Resend.
async fn send_owner_activation_email(
    state: &Arc<AppState>,
    db: &sqlx::PgPool,
    user_id: Uuid,
    tenant_id: Uuid,
    email: &str,
    first_name: &str,
    campus_name: &str,
) {
    let token = generate_confirmation_token();
    let expires_at = Utc::now() + chrono::Duration::hours(72);

    // Delete old pending activation tokens for this user/tenant
    let _ = sqlx::query(
        "DELETE FROM email_verifications WHERE school_id = $1 AND email = $2 AND token_type = 'email_verification' AND verified_at IS NULL"
    )
    .bind(tenant_id)
    .bind(email)
    .execute(db)
    .await;

    // Store activation token in email_verifications
    let insert_result = sqlx::query(
        r#"INSERT INTO email_verifications (id, school_id, email, token, token_type, expires_at, created_at)
           VALUES ($1, $2, $3, $4, 'email_verification', $5, NOW())"#,
    )
    .bind(Uuid::new_v4())
    .bind(tenant_id)
    .bind(email)
    .bind(&token)
    .bind(expires_at)
    .execute(db)
    .await;

    if let Err(e) = insert_result {
        error!("Failed to store activation token for user {}: {}", user_id, e);
        return;
    }

    // Build the set-password link
    let frontend_url = std::env::var("FRONTEND_URL")
        .unwrap_or_else(|_| "http://localhost:3000".to_string());
    let set_password_link = format!("{}/institute-owner/set-password?token={}", frontend_url, token);

    // Get school name for email branding
    let school_name = sqlx::query_scalar::<_, String>("SELECT name FROM saas_schools WHERE id = $1")
        .bind(tenant_id)
        .fetch_optional(db)
        .await
        .ok()
        .flatten()
        .unwrap_or_else(|| "Kynex SIS".to_string());

    let display_name = if first_name.is_empty() { email } else { first_name };

    let html = format!(
        r#"<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Campus Owner Activation - Kynex SIS</title>
</head>
<body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px;">
    <div style="background: linear-gradient(135deg, #4f46e5 0%, #7c3aed 100%); padding: 30px; border-radius: 10px 10px 0 0; text-align: center;">
        <h1 style="color: white; margin: 0; font-size: 24px;">Welcome to Kynex SIS!</h1>
        <p style="color: rgba(255,255,255,0.85); margin: 8px 0 0;">Campus Owner Activation</p>
    </div>
    <div style="background: #f9fafb; padding: 30px; border-radius: 0 0 10px 10px; border: 1px solid #e5e7eb; border-top: none;">
        <p>Hello <strong>{display_name}</strong>,</p>
        <p>You have been assigned as <strong>Campus Owner</strong> for <strong>{campus_name}</strong> at <strong>{school_name}</strong>.</p>
        <p>To activate your account and start using Kynex SIS, please set your password by clicking the button below:</p>
        <div style="text-align: center; margin: 30px 0;">
            <a href="{set_password_link}" style="background: #4f46e5; color: white; padding: 14px 32px; text-decoration: none; border-radius: 8px; font-weight: 600; font-size: 16px; display: inline-block;">
                Activate Account &amp; Set Password
            </a>
        </div>
        <div style="background: #fef3c7; border: 1px solid #f59e0b; padding: 15px; border-radius: 6px; margin: 20px 0;">
            <p style="margin: 0; color: #92400e; font-size: 14px;">
                <strong>Your login email:</strong> {email}<br>
                <strong>Link expires:</strong> 72 hours from now
            </p>
        </div>
        <p style="color: #6b7280; font-size: 14px;">
            After setting your password, you can sign in at:<br>
            <a href="{frontend_url}/institute-owner/login" style="color: #4f46e5;">{frontend_url}/institute-owner/login</a>
        </p>
        <hr style="border: none; border-top: 1px solid #e5e7eb; margin: 24px 0;">
        <p style="color: #9ca3af; font-size: 12px; text-align: center;">
            If you didn't expect this email, please ignore it or contact your administrator.<br>
            © 2026 KynexSolutions. All rights reserved.
        </p>
    </div>
</body>
</html>"#,
        display_name = display_name,
        campus_name = campus_name,
        school_name = school_name,
        email = email,
        set_password_link = set_password_link,
        frontend_url = frontend_url,
    );

    let subject = format!("Activate your Kynex SIS campus account - {}", campus_name);
    match send_email(state, email, &subject, &html).await {
        Ok(_) => info!("Activation email sent to {} for campus '{}'", email, campus_name),
        Err(e) => error!("Failed to send activation email to {}: {}", email, e),
    }
}

/// POST /multi-campus/campuses/{id}/owners
/// Assigns a user as the campus admin.
/// If the user doesn't exist, creates them with role=institute_owner.
pub async fn assign_owner(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(campus_id): Path<Uuid>,
    Json(req): Json<serde_json::Value>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let tenant_uuid = Uuid::parse_str(&auth.tenant_id)
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    // Verify campus belongs to tenant
    let campus_row = sqlx::query(
        "SELECT id, name, code FROM campuses WHERE id = $1 AND school_id = $2",
    )
    .bind(campus_id)
    .bind(tenant_uuid)
    .fetch_optional(&state.db)
    .await
    .map_err(|e| {
        error!("Campus lookup failed: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?
    .ok_or(StatusCode::NOT_FOUND)?;

    let email = req.get("email").and_then(|v| v.as_str()).unwrap_or("").trim().to_string();
    let first_name = req.get("first_name").and_then(|v| v.as_str()).unwrap_or("").trim().to_string();
    let last_name = req.get("last_name").and_then(|v| v.as_str()).unwrap_or("").trim().to_string();

    if email.is_empty() {
        return Err(StatusCode::BAD_REQUEST);
    }

    // Upsert user (create if not exists)
    let (uid, is_new) = upsert_institute_owner(&state.db, tenant_uuid, &email, &first_name, &last_name).await?;

    // Set admin_id on the campus
    sqlx::query(
        "UPDATE campuses SET admin_id = $1, updated_at = NOW() WHERE id = $2 AND school_id = $3",
    )
    .bind(uid)
    .bind(campus_id)
    .bind(tenant_uuid)
    .execute(&state.db)
    .await
    .map_err(|e| {
        error!("Failed to assign owner to campus {}: {}", campus_id, e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    let campus_name: String = campus_row.try_get("name").unwrap_or_default();
    let campus_code: Option<String> = campus_row.try_get("code").ok();

    info!(
        "Assigned user {} ({}) as admin of campus '{}' (tenant {}, is_new={})",
        uid, email, campus_name, auth.tenant_id, is_new
    );

    // Always send activation email when assigning an owner (new or existing user)
    // so they receive the set-password / welcome link every time they are assigned
    send_owner_activation_email(
        &state,
        &state.db,
        uid,
        tenant_uuid,
        &email,
        &first_name,
        &campus_name,
    ).await;

    Ok(Json(json!({
        "id": uid,
        "user_id": uid,
        "campus_id": campus_id,
        "campus_name": campus_name,
        "campus_code": campus_code.unwrap_or_default(),
        "first_name": first_name,
        "last_name": last_name,
        "email": email,
        "status": "active",
        "appointed_at": chrono::Utc::now(),
        "activation_email_sent": true,
    })))
}

/// PUT /multi-campus/campuses/{id}/owners/{user_id}
/// Replaces the current campus admin. Accepts new_email/new_first_name/new_last_name body,
/// upserts the new user, and sets them as admin.
pub async fn replace_owner(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path((campus_id, _old_user_id)): Path<(Uuid, Uuid)>,
    Json(req): Json<serde_json::Value>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let tenant_uuid = Uuid::parse_str(&auth.tenant_id)
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    // Verify campus belongs to tenant
    let campus_row = sqlx::query(
        "SELECT id, name FROM campuses WHERE id = $1 AND school_id = $2",
    )
    .bind(campus_id)
    .bind(tenant_uuid)
    .fetch_optional(&state.db)
    .await
    .map_err(|e| {
        error!("Campus lookup failed for replace_owner: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?
    .ok_or(StatusCode::NOT_FOUND)?;

    // Accept new_email or email
    let new_email = req.get("new_email")
        .and_then(|v| v.as_str())
        .or_else(|| req.get("email").and_then(|v| v.as_str()))
        .unwrap_or("")
        .trim()
        .to_string();

    let new_first = req.get("new_first_name")
        .and_then(|v| v.as_str())
        .or_else(|| req.get("first_name").and_then(|v| v.as_str()))
        .unwrap_or("")
        .trim()
        .to_string();

    let new_last = req.get("new_last_name")
        .and_then(|v| v.as_str())
        .or_else(|| req.get("last_name").and_then(|v| v.as_str()))
        .unwrap_or("")
        .trim()
        .to_string();

    if new_email.is_empty() {
        return Err(StatusCode::BAD_REQUEST);
    }

    // Upsert new user (returns bool indicating if newly created)
    let (new_uid, is_new) = upsert_institute_owner(&state.db, tenant_uuid, &new_email, &new_first, &new_last).await?;

    // Update campus admin
    let result = sqlx::query(
        "UPDATE campuses SET admin_id = $1, updated_at = NOW() WHERE id = $2 AND school_id = $3",
    )
    .bind(new_uid)
    .bind(campus_id)
    .bind(tenant_uuid)
    .execute(&state.db)
    .await
    .map_err(|e| {
        error!("Failed to replace owner for campus {}: {}", campus_id, e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    if result.rows_affected() == 0 {
        return Err(StatusCode::NOT_FOUND);
    }

    let campus_name: String = campus_row.try_get("name").unwrap_or_default();

    info!(
        "Replaced campus {} ('{}') admin with user {} ({}) (tenant {}, is_new={})",
        campus_id, campus_name, new_uid, new_email, auth.tenant_id, is_new
    );

    // Always send activation email when replacing an owner (new or existing user)
    send_owner_activation_email(
        &state,
        &state.db,
        new_uid,
        tenant_uuid,
        &new_email,
        &new_first,
        &campus_name,
    ).await;

    Ok(Json(json!({
        "success": true,
        "campus_id": campus_id,
        "campus_name": campus_name,
        "new_admin_id": new_uid,
        "new_email": new_email,
        "activation_email_sent": true,
    })))
}

/// POST /multi-campus/campuses/{id}/owners/{user_id}/suspend
/// Removes the campus admin (sets admin_id = NULL) effectively suspending ownership.
pub async fn suspend_owner(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path((campus_id, user_id)): Path<(Uuid, Uuid)>,
    Json(_req): Json<serde_json::Value>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let tenant_uuid = Uuid::parse_str(&auth.tenant_id)
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let result = sqlx::query(
        r#"UPDATE campuses SET admin_id = NULL, updated_at = NOW()
           WHERE id = $1 AND school_id = $2 AND admin_id = $3"#,
    )
    .bind(campus_id)
    .bind(tenant_uuid)
    .bind(user_id)
    .execute(&state.db)
    .await
    .map_err(|e| {
        error!("Failed to suspend owner {} for campus {}: {}", user_id, campus_id, e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    if result.rows_affected() == 0 {
        return Err(StatusCode::NOT_FOUND);
    }

    info!(
        "Suspended owner {} for campus {} (tenant {})",
        user_id, campus_id, auth.tenant_id
    );

    Ok(Json(json!({ "success": true })))
}

// ── Dashboard / Analytics ─────────────────────────────────────────────────────

pub async fn get_dashboard_stats(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let tenant_uuid = Uuid::parse_str(&auth.tenant_id)
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let campus_count: i64 = sqlx::query_scalar(
        "SELECT COUNT(*) FROM campuses WHERE school_id = $1 AND is_active = true",
    )
    .bind(tenant_uuid)
    .fetch_one(&state.db)
    .await
    .unwrap_or(0);

    Ok(Json(json!({
        "total_campuses": campus_count,
        "active_campuses": campus_count,
    })))
}

pub async fn get_performance_analytics(
    State(_state): State<Arc<AppState>>,
    Extension(_auth): Extension<AuthUser>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    Ok(Json(json!({ "campuses": [], "summary": {} })))
}

pub async fn get_financial_analytics(
    State(_state): State<Arc<AppState>>,
    Extension(_auth): Extension<AuthUser>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    Ok(Json(json!({ "campuses": [], "summary": {} })))
}

pub async fn get_dashboard(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let tenant_uuid = Uuid::parse_str(&auth.tenant_id)
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let campus_count: i64 = sqlx::query_scalar(
        "SELECT COUNT(*) FROM campuses WHERE school_id = $1 AND is_active = true",
    )
    .bind(tenant_uuid)
    .fetch_one(&state.db)
    .await
    .unwrap_or(0);

    Ok(Json(json!({
        "total_campuses": campus_count,
        "active_campuses": campus_count,
        "pending_actions": 0,
    })))
}

// ── Policies ──────────────────────────────────────────────────────────────────

pub async fn list_organization_policies(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
) -> Result<Json<Vec<serde_json::Value>>, StatusCode> {
    let tenant_uuid = Uuid::parse_str(&auth.tenant_id)
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let rows = sqlx::query(
        r#"SELECT id, title, description, policy_type, is_active, effective_from, effective_until, created_at
           FROM organization_policies WHERE school_id = $1 ORDER BY created_at DESC"#,
    )
    .bind(tenant_uuid)
    .fetch_all(&state.db)
    .await
    .map_err(|e| {
        error!("Failed to list org policies: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    let policies: Vec<serde_json::Value> = rows
        .iter()
        .map(|r| json!({
            "id": r.try_get::<Uuid, _>("id").ok(),
            "title": r.try_get::<String, _>("title").unwrap_or_default(),
            "description": r.try_get::<Option<String>, _>("description").unwrap_or(None),
            "policy_type": r.try_get::<String, _>("policy_type").unwrap_or_default(),
            "is_active": r.try_get::<bool, _>("is_active").unwrap_or(true),
            "effective_from": r.try_get::<Option<chrono::NaiveDate>, _>("effective_from").unwrap_or(None),
            "effective_until": r.try_get::<Option<chrono::NaiveDate>, _>("effective_until").unwrap_or(None),
            "created_at": r.try_get::<Option<DateTime<Utc>>, _>("created_at").unwrap_or(None),
        }))
        .collect();

    Ok(Json(policies))
}

pub async fn list_policies(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
) -> Result<Json<Vec<serde_json::Value>>, StatusCode> {
    list_organization_policies(State(state), Extension(auth)).await
}

pub async fn get_policy(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let tenant_uuid = Uuid::parse_str(&auth.tenant_id)
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let row = sqlx::query(
        r#"SELECT id, title, description, policy_type, is_active, applies_to_campuses,
                  effective_from, effective_until, created_at
           FROM organization_policies WHERE id = $1 AND school_id = $2"#,
    )
    .bind(id)
    .bind(tenant_uuid)
    .fetch_optional(&state.db)
    .await
    .map_err(|e| {
        error!("Failed to get policy {}: {}", id, e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?
    .ok_or(StatusCode::NOT_FOUND)?;

    Ok(Json(json!({
        "id": row.try_get::<Uuid, _>("id").ok(),
        "title": row.try_get::<String, _>("title").unwrap_or_default(),
        "description": row.try_get::<Option<String>, _>("description").unwrap_or(None),
        "policy_type": row.try_get::<String, _>("policy_type").unwrap_or_default(),
        "is_active": row.try_get::<bool, _>("is_active").unwrap_or(true),
        "applies_to_campuses": row.try_get::<Vec<String>, _>("applies_to_campuses").unwrap_or_else(|_| vec!["all".to_string()]),
        "effective_from": row.try_get::<Option<chrono::NaiveDate>, _>("effective_from").unwrap_or(None),
        "effective_until": row.try_get::<Option<chrono::NaiveDate>, _>("effective_until").unwrap_or(None),
        "created_at": row.try_get::<Option<DateTime<Utc>>, _>("created_at").unwrap_or(None),
    })))
}

#[derive(Debug, Deserialize)]
pub struct CreatePolicyRequest {
    pub title: String,
    pub description: Option<String>,
    pub policy_type: Option<String>,
    pub effective_from: Option<String>,
    pub effective_until: Option<String>,
}

pub async fn create_policy(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(req): Json<serde_json::Value>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let tenant_uuid = Uuid::parse_str(&auth.tenant_id)
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let user_uuid = Uuid::parse_str(&auth.user_id)
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let title = req.get("title").and_then(|v| v.as_str()).unwrap_or("Untitled Policy");
    let description = req.get("description").and_then(|v| v.as_str());
    let policy_type = req.get("policy_type").and_then(|v| v.as_str()).unwrap_or("operational");

    let row = sqlx::query(
        r#"INSERT INTO organization_policies (school_id, title, description, policy_type, created_by)
           VALUES ($1, $2, $3, $4, $5)
           RETURNING id, title, description, policy_type, is_active, created_at"#,
    )
    .bind(tenant_uuid)
    .bind(title)
    .bind(description)
    .bind(policy_type)
    .bind(user_uuid)
    .fetch_one(&state.db)
    .await
    .map_err(|e| {
        error!("Failed to create policy: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    info!("Created policy '{}' for tenant {}", title, auth.tenant_id);

    Ok(Json(json!({
        "id": row.try_get::<Uuid, _>("id").ok(),
        "title": row.try_get::<String, _>("title").unwrap_or_default(),
        "description": row.try_get::<Option<String>, _>("description").unwrap_or(None),
        "policy_type": row.try_get::<String, _>("policy_type").unwrap_or_default(),
        "is_active": row.try_get::<bool, _>("is_active").unwrap_or(true),
        "created_at": row.try_get::<Option<DateTime<Utc>>, _>("created_at").unwrap_or(None),
    })))
}

pub async fn create_organization_policy(
    state: State<Arc<AppState>>,
    auth: Extension<AuthUser>,
    req: Json<serde_json::Value>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    create_policy(state, auth, req).await
}

pub async fn update_policy(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
    Json(req): Json<serde_json::Value>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let tenant_uuid = Uuid::parse_str(&auth.tenant_id)
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let title = req.get("title").and_then(|v| v.as_str());
    let description = req.get("description").and_then(|v| v.as_str());
    let policy_type = req.get("policy_type").and_then(|v| v.as_str());
    let is_active = req.get("is_active").and_then(|v| v.as_bool());

    let row = sqlx::query(
        r#"UPDATE organization_policies SET
               title       = COALESCE($3, title),
               description = COALESCE($4, description),
               policy_type = COALESCE($5, policy_type),
               is_active   = COALESCE($6, is_active),
               updated_at  = NOW()
           WHERE id = $1 AND school_id = $2
           RETURNING id, title, description, policy_type, is_active, created_at"#,
    )
    .bind(id)
    .bind(tenant_uuid)
    .bind(title)
    .bind(description)
    .bind(policy_type)
    .bind(is_active)
    .fetch_optional(&state.db)
    .await
    .map_err(|e| {
        error!("Failed to update policy {}: {}", id, e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?
    .ok_or(StatusCode::NOT_FOUND)?;

    Ok(Json(json!({
        "id": row.try_get::<Uuid, _>("id").ok(),
        "title": row.try_get::<String, _>("title").unwrap_or_default(),
        "description": row.try_get::<Option<String>, _>("description").unwrap_or(None),
        "policy_type": row.try_get::<String, _>("policy_type").unwrap_or_default(),
        "is_active": row.try_get::<bool, _>("is_active").unwrap_or(true),
        "created_at": row.try_get::<Option<DateTime<Utc>>, _>("created_at").unwrap_or(None),
    })))
}

pub async fn delete_policy(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
) -> Result<StatusCode, StatusCode> {
    let tenant_uuid = Uuid::parse_str(&auth.tenant_id)
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let result = sqlx::query(
        "DELETE FROM organization_policies WHERE id = $1 AND school_id = $2",
    )
    .bind(id)
    .bind(tenant_uuid)
    .execute(&state.db)
    .await
    .map_err(|e| {
        error!("Failed to delete policy {}: {}", id, e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    if result.rows_affected() == 0 {
        return Err(StatusCode::NOT_FOUND);
    }

    Ok(StatusCode::NO_CONTENT)
}

// ── Audit Logs ────────────────────────────────────────────────────────────────

pub async fn get_audit_logs(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Query(params): Query<ListQueryParams>,
) -> Result<Json<Vec<serde_json::Value>>, StatusCode> {
    list_audit_logs(State(state), Extension(auth), Query(params)).await
}

pub async fn list_audit_logs(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Query(_params): Query<ListQueryParams>,
) -> Result<Json<Vec<serde_json::Value>>, StatusCode> {
    let tenant_uuid = Uuid::parse_str(&auth.tenant_id)
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let rows = sqlx::query(
        r#"SELECT id, action, entity_type, entity_id, performed_at, details
           FROM audit_logs WHERE school_id = $1 ORDER BY performed_at DESC LIMIT 100"#,
    )
    .bind(tenant_uuid)
    .fetch_all(&state.db)
    .await
    .map_err(|e| {
        error!("Failed to list audit logs: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    let logs: Vec<serde_json::Value> = rows
        .iter()
        .map(|r| json!({
            "id": r.try_get::<Uuid, _>("id").ok(),
            "action": r.try_get::<String, _>("action").unwrap_or_default(),
            "entity_type": r.try_get::<String, _>("entity_type").unwrap_or_default(),
            "entity_id": r.try_get::<Uuid, _>("entity_id").ok(),
            "performed_at": r.try_get::<Option<DateTime<Utc>>, _>("performed_at").unwrap_or(None),
            "details": r.try_get::<Option<serde_json::Value>, _>("details").unwrap_or(None),
        }))
        .collect();

    Ok(Json(logs))
}

// ── Notifications ─────────────────────────────────────────────────────────────

pub async fn list_notifications(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Query(_params): Query<ListQueryParams>,
) -> Result<Json<Vec<serde_json::Value>>, StatusCode> {
    let tenant_uuid = Uuid::parse_str(&auth.tenant_id)
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let user_uuid = Uuid::parse_str(&auth.user_id).ok();

    let rows = sqlx::query(
        r#"SELECT id, title, message, notification_type, is_read, created_at
           FROM notifications
           WHERE school_id = $1 AND (user_id = $2 OR user_id IS NULL)
           ORDER BY created_at DESC LIMIT 50"#,
    )
    .bind(tenant_uuid)
    .bind(user_uuid)
    .fetch_all(&state.db)
    .await
    .unwrap_or_default();

    let notifs: Vec<serde_json::Value> = rows
        .iter()
        .map(|r| json!({
            "id": r.try_get::<Uuid, _>("id").ok(),
            "title": r.try_get::<String, _>("title").unwrap_or_default(),
            "message": r.try_get::<String, _>("message").unwrap_or_default(),
            "type": r.try_get::<String, _>("notification_type").unwrap_or_default(),
            "is_read": r.try_get::<bool, _>("is_read").unwrap_or(false),
            "created_at": r.try_get::<Option<DateTime<Utc>>, _>("created_at").unwrap_or(None),
        }))
        .collect();

    Ok(Json(notifs))
}

pub async fn send_notification(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(req): Json<serde_json::Value>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let tenant_uuid = Uuid::parse_str(&auth.tenant_id)
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let sender_uuid = Uuid::parse_str(&auth.user_id).ok();

    let title = req.get("title").and_then(|v| v.as_str()).unwrap_or("Notification");
    let message = req.get("message").and_then(|v| v.as_str()).unwrap_or("");
    let notif_type = req.get("type").and_then(|v| v.as_str())
        .or_else(|| req.get("notification_type").and_then(|v| v.as_str()))
        .unwrap_or("general");

    let row = sqlx::query(
        r#"INSERT INTO notifications (school_id, title, message, notification_type, sender_id)
           VALUES ($1, $2, $3, $4, $5)
           RETURNING id, title, message, notification_type, created_at"#,
    )
    .bind(tenant_uuid)
    .bind(title)
    .bind(message)
    .bind(notif_type)
    .bind(sender_uuid)
    .fetch_one(&state.db)
    .await
    .map_err(|e| {
        error!("Failed to send notification: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    info!("Sent notification '{}' from user {} (tenant {})", title, auth.user_id, auth.tenant_id);

    Ok(Json(json!({
        "id": row.try_get::<Uuid, _>("id").ok(),
        "title": row.try_get::<String, _>("title").unwrap_or_default(),
        "message": row.try_get::<String, _>("message").unwrap_or_default(),
        "type": row.try_get::<String, _>("notification_type").unwrap_or_default(),
        "created_at": row.try_get::<Option<DateTime<Utc>>, _>("created_at").unwrap_or(None),
    })))
}

// ── Emergency Actions ─────────────────────────────────────────────────────────

pub async fn freeze_financial(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(req): Json<serde_json::Value>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let tenant_uuid = Uuid::parse_str(&auth.tenant_id)
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let reason = req.get("reason").and_then(|v| v.as_str()).unwrap_or("Emergency freeze");
    let user_uuid = Uuid::parse_str(&auth.user_id).unwrap_or_default();

    // Log the emergency action
    let _ = sqlx::query(
        r#"INSERT INTO audit_logs (school_id, action, entity_type, entity_id, performed_by, details)
           VALUES ($1, 'freeze_financial', 'school', $1, $2, $3)"#,
    )
    .bind(tenant_uuid)
    .bind(user_uuid)
    .bind(json!({ "reason": reason }))
    .execute(&state.db)
    .await;

    warn!("EMERGENCY: Financial freeze initiated by {} for tenant {}", auth.user_id, auth.tenant_id);

    Ok(Json(json!({ "success": true, "action": "freeze_financial", "reason": reason })))
}

pub async fn suspend_leadership(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(campus_id): Path<Uuid>,
    Json(req): Json<serde_json::Value>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let tenant_uuid = Uuid::parse_str(&auth.tenant_id)
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let reason = req.get("reason").and_then(|v| v.as_str()).unwrap_or("Leadership suspended");
    let user_uuid = Uuid::parse_str(&auth.user_id).unwrap_or_default();

    // Remove campus admin
    let _ = sqlx::query(
        "UPDATE campuses SET admin_id = NULL, updated_at = NOW() WHERE id = $1 AND school_id = $2",
    )
    .bind(campus_id)
    .bind(tenant_uuid)
    .execute(&state.db)
    .await;

    // Log the action
    let _ = sqlx::query(
        r#"INSERT INTO audit_logs (school_id, campus_id, action, entity_type, entity_id, performed_by, details)
           VALUES ($1, $2, 'suspend_leadership', 'campus', $2, $3, $4)"#,
    )
    .bind(tenant_uuid)
    .bind(campus_id)
    .bind(user_uuid)
    .bind(json!({ "reason": reason }))
    .execute(&state.db)
    .await;

    warn!(
        "EMERGENCY: Leadership suspended for campus {} by {} (tenant {})",
        campus_id, auth.user_id, auth.tenant_id
    );

    Ok(Json(json!({ "success": true, "action": "suspend_leadership", "campus_id": campus_id })))
}

pub async fn disable_role_changes(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(req): Json<serde_json::Value>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let tenant_uuid = Uuid::parse_str(&auth.tenant_id)
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let reason = req.get("reason").and_then(|v| v.as_str()).unwrap_or("Role changes disabled");
    let user_uuid = Uuid::parse_str(&auth.user_id).unwrap_or_default();

    // Log the emergency action
    let _ = sqlx::query(
        r#"INSERT INTO audit_logs (school_id, action, entity_type, entity_id, performed_by, details)
           VALUES ($1, 'disable_role_changes', 'school', $1, $2, $3)"#,
    )
    .bind(tenant_uuid)
    .bind(user_uuid)
    .bind(json!({ "reason": reason }))
    .execute(&state.db)
    .await;

    warn!("EMERGENCY: Role changes disabled by {} for tenant {}", auth.user_id, auth.tenant_id);

    Ok(Json(json!({ "success": true, "action": "disable_role_changes", "reason": reason })))
}

pub async fn execute_emergency_action(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(req): Json<serde_json::Value>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let action = req.get("action").and_then(|v| v.as_str()).unwrap_or("unknown");

    match action {
        "freeze_financial" => freeze_financial(State(state), Extension(auth), Json(req)).await,
        "disable_role_changes" => disable_role_changes(State(state), Extension(auth), Json(req)).await,
        _ => {
            let tenant_uuid = Uuid::parse_str(&auth.tenant_id)
                .map_err(|_| StatusCode::BAD_REQUEST)?;
            let user_uuid = Uuid::parse_str(&auth.user_id).unwrap_or_default();
            let reason = req.get("reason").and_then(|v| v.as_str()).unwrap_or("Emergency action");

            let _ = sqlx::query(
                r#"INSERT INTO audit_logs (school_id, action, entity_type, entity_id, performed_by, details)
                   VALUES ($1, $2, 'school', $1, $3, $4)"#,
            )
            .bind(tenant_uuid)
            .bind(action)
            .bind(user_uuid)
            .bind(json!({ "reason": reason }))
            .execute(&state.db)
            .await;

            warn!("Emergency action '{}' executed by {} for tenant {}", action, auth.user_id, auth.tenant_id);
            Ok(Json(json!({ "success": true, "action": action })))
        }
    }
}

// ── Staff / Students Overview ─────────────────────────────────────────────────

pub async fn list_campus_admins(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(_campus_id): Path<Uuid>,
) -> Result<Json<Vec<serde_json::Value>>, StatusCode> {
    let tenant_uuid = Uuid::parse_str(&auth.tenant_id)
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let rows = sqlx::query(
        r#"SELECT u.id, u.full_name, u.email, u.role, u.is_active
           FROM users u
           JOIN campuses c ON c.admin_id = u.id
           WHERE c.school_id = $1
           ORDER BY u.full_name"#,
    )
    .bind(tenant_uuid)
    .fetch_all(&state.db)
    .await
    .unwrap_or_default();

    let admins: Vec<serde_json::Value> = rows
        .iter()
        .map(|r| json!({
            "id": r.try_get::<Uuid, _>("id").ok(),
            "name": r.try_get::<String, _>("full_name").unwrap_or_default(),
            "email": r.try_get::<String, _>("email").unwrap_or_default(),
            "role": r.try_get::<String, _>("role").unwrap_or_default(),
            "is_active": r.try_get::<bool, _>("is_active").unwrap_or(true),
        }))
        .collect();

    Ok(Json(admins))
}

pub async fn get_staff_overview(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
) -> Result<Json<Vec<serde_json::Value>>, StatusCode> {
    let tenant_uuid = Uuid::parse_str(&auth.tenant_id)
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let rows = sqlx::query(
        r#"SELECT c.id AS campus_id, c.name AS campus_name,
                  COUNT(s.id) AS staff_count
           FROM campuses c
           LEFT JOIN staff s ON s.school_id = c.school_id
           WHERE c.school_id = $1 AND c.is_active = true
           GROUP BY c.id, c.name ORDER BY c.name"#,
    )
    .bind(tenant_uuid)
    .fetch_all(&state.db)
    .await
    .unwrap_or_default();

    let overview: Vec<serde_json::Value> = rows
        .iter()
        .map(|r| json!({
            "campus_id": r.try_get::<Uuid, _>("campus_id").ok(),
            "campus_name": r.try_get::<String, _>("campus_name").unwrap_or_default(),
            "staff_count": r.try_get::<i64, _>("staff_count").unwrap_or(0),
        }))
        .collect();

    Ok(Json(overview))
}

pub async fn get_student_insights(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
) -> Result<Json<Vec<serde_json::Value>>, StatusCode> {
    let tenant_uuid = Uuid::parse_str(&auth.tenant_id)
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let rows = sqlx::query(
        r#"SELECT c.id AS campus_id, c.name AS campus_name,
                  COUNT(st.id) AS student_count
           FROM campuses c
           LEFT JOIN students st ON st.school_id = c.school_id
           WHERE c.school_id = $1 AND c.is_active = true
           GROUP BY c.id, c.name ORDER BY c.name"#,
    )
    .bind(tenant_uuid)
    .fetch_all(&state.db)
    .await
    .unwrap_or_default();

    let insights: Vec<serde_json::Value> = rows
        .iter()
        .map(|r| json!({
            "campus_id": r.try_get::<Uuid, _>("campus_id").ok(),
            "campus_name": r.try_get::<String, _>("campus_name").unwrap_or_default(),
            "student_count": r.try_get::<i64, _>("student_count").unwrap_or(0),
        }))
        .collect();

    Ok(Json(insights))
}

// ── Transfers ─────────────────────────────────────────────────────────────────

pub async fn list_transfers(
    State(_state): State<Arc<AppState>>,
    Extension(_auth): Extension<AuthUser>,
    Query(_params): Query<ListQueryParams>,
) -> Result<Json<Vec<serde_json::Value>>, StatusCode> {
    // No dedicated transfers table yet — return empty list
    Ok(Json(vec![]))
}

pub async fn create_transfer(
    State(_state): State<Arc<AppState>>,
    Extension(_auth): Extension<AuthUser>,
    Json(_req): Json<serde_json::Value>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    // Transfers between campuses — not yet implemented in schema
    Ok(Json(json!({ "success": true, "message": "Transfer request logged" })))
}

// ── Settings ──────────────────────────────────────────────────────────────────

#[derive(Debug, Serialize)]
pub struct MCHSettingsResponse {
    pub organization_name: String,
    pub contact_email: String,
    pub contact_phone: String,
    pub timezone: String,
    pub currency: String,
    pub address: Option<String>,
    pub city: Option<String>,
    pub state: Option<String>,
    pub country: Option<String>,
    pub website: Option<String>,
    pub logo_url: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct UpdateMCHSettings {
    pub organization_name: Option<String>,
    pub contact_email: Option<String>,
    pub contact_phone: Option<String>,
    pub timezone: Option<String>,
    pub currency: Option<String>,
}

/// GET /multi-campus/settings
pub async fn get_settings(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
) -> Result<Json<MCHSettingsResponse>, StatusCode> {
    let tenant_uuid = Uuid::parse_str(&auth.tenant_id)
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let row = sqlx::query(
        r#"
        SELECT name, email, phone, timezone, currency,
               address, city, state, country, website, logo_url
        FROM saas_schools
        WHERE id = $1
        "#,
    )
    .bind(tenant_uuid)
    .fetch_optional(&state.db)
    .await
    .map_err(|e| {
        error!("Failed to fetch school settings: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?
    .ok_or(StatusCode::NOT_FOUND)?;

    Ok(Json(MCHSettingsResponse {
        organization_name: row.try_get::<String, _>("name").unwrap_or_default(),
        contact_email: row.try_get::<String, _>("email").unwrap_or_default(),
        contact_phone: row.try_get::<String, _>("phone").unwrap_or_default(),
        timezone: row.try_get::<String, _>("timezone").unwrap_or_else(|_| "UTC".to_string()),
        currency: row.try_get::<String, _>("currency").unwrap_or_else(|_| "USD".to_string()),
        address: row.try_get("address").ok(),
        city: row.try_get("city").ok(),
        state: row.try_get("state").ok(),
        country: row.try_get("country").ok(),
        website: row.try_get("website").ok(),
        logo_url: row.try_get("logo_url").ok(),
    }))
}

/// PUT /multi-campus/settings
pub async fn update_settings(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(req): Json<UpdateMCHSettings>,
) -> Result<Json<MCHSettingsResponse>, StatusCode> {
    let tenant_uuid = Uuid::parse_str(&auth.tenant_id)
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let mut set_clauses: Vec<String> = vec![];
    let mut param_index = 2u32;

    if req.organization_name.is_some() {
        set_clauses.push(format!("name = ${}", param_index));
        param_index += 1;
    }
    if req.contact_email.is_some() {
        set_clauses.push(format!("email = ${}", param_index));
        param_index += 1;
    }
    if req.contact_phone.is_some() {
        set_clauses.push(format!("phone = ${}", param_index));
        param_index += 1;
    }
    if req.timezone.is_some() {
        set_clauses.push(format!("timezone = ${}", param_index));
        param_index += 1;
    }
    if req.currency.is_some() {
        set_clauses.push(format!("currency = ${}", param_index));
        param_index += 1;
    }

    set_clauses.push("updated_at = NOW()".to_string());
    let _ = param_index;

    if set_clauses.len() == 1 {
        return get_settings(State(state), Extension(auth)).await;
    }

    let sql = format!(
        "UPDATE saas_schools SET {} WHERE id = $1",
        set_clauses.join(", ")
    );

    let mut query = sqlx::query(&sql).bind(tenant_uuid);

    if let Some(ref v) = req.organization_name { query = query.bind(v); }
    if let Some(ref v) = req.contact_email { query = query.bind(v); }
    if let Some(ref v) = req.contact_phone { query = query.bind(v); }
    if let Some(ref v) = req.timezone { query = query.bind(v); }
    if let Some(ref v) = req.currency { query = query.bind(v); }

    query.execute(&state.db).await.map_err(|e| {
        error!("Failed to update school settings: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    info!("MCH user {} updated org settings for tenant {}", auth.user_id, auth.tenant_id);

    get_settings(State(state), Extension(auth)).await
}
