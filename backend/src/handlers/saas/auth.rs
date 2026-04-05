//! Super Admin Authentication Handlers

use std::sync::Arc;
use axum::{
    extract::State,
    http::StatusCode,
    Extension, Json,
};
use serde_json::json;
use sqlx::Row;
use uuid::Uuid;

use crate::{
    middleware::auth::AuthUser,
    models::saas::{
        SuperAdminLoginRequest, SuperAdminLoginResponse, SuperAdminProfile,
        SuperAdminRole,
    },
    AppState,
};

// Simple JWT token creation for super admin
fn create_super_admin_token(
    admin_id: uuid::Uuid,
    email: &str,
    role: &SuperAdminRole,
    jwt_secret: &str,
) -> Result<String, StatusCode> {
    use jsonwebtoken::{encode, EncodingKey, Header};
    use serde::{Serialize, Deserialize};
    use chrono::{Utc, Duration};

    // Use the same Claims struct as the rest of the app
    // tenant_id is empty for super admins since they don't belong to a tenant
    #[derive(Debug, Serialize, Deserialize)]
    struct Claims {
        sub: String,
        tenant_id: String,
        role: String,
        exp: i64,
        iat: i64,
    }

    let now = Utc::now();
    let claims = Claims {
        sub: admin_id.to_string(),
        tenant_id: String::new(), // Super admins don't belong to a tenant
        role: format!("{:?}", role).to_lowercase(),
        iat: now.timestamp(),
        exp: (now + Duration::hours(24)).timestamp(),
    };

    encode(
        &Header::default(),
        &claims,
        &EncodingKey::from_secret(jwt_secret.as_bytes()),
    )
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)
}

/// Super Admin Login
/// 
/// POST /saas/auth/login
/// 
/// Authenticates a super admin and returns a JWT token
pub async fn super_admin_login(
    State(state): State<Arc<AppState>>,
    Json(req): Json<SuperAdminLoginRequest>,
) -> Result<Json<SuperAdminLoginResponse>, StatusCode> {
    // For now, implement a simple authentication
    // In production, this should verify the password hash
    
    let row = sqlx::query(
        r#"
        SELECT
            id, email, password_hash, first_name, last_name, full_name,
            phone, avatar_url, role,
            is_active, last_login_at, last_login_ip,
            two_factor_enabled, two_factor_secret,
            created_at, updated_at
        FROM saas_super_admins
        WHERE email = $1 AND is_active = true
        "#
    )
    .bind(&req.email)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    let row = row.ok_or(StatusCode::UNAUTHORIZED)?;

    // Verify password hash using Argon2
    let password_hash: String = row.try_get("password_hash").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    let parsed_hash = argon2::password_hash::PasswordHash::new(&password_hash)
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    
    argon2::password_hash::PasswordVerifier::verify_password(
        &argon2::Argon2::default(),
        req.password.as_bytes(),
        &parsed_hash,
    )
    .map_err(|_| StatusCode::UNAUTHORIZED)?;

    let admin_id: Uuid = row.try_get("id").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    let email: String = row.try_get("email").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    let role_str: String = row.try_get("role").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    let role = match role_str.as_str() {
        "super_admin" => SuperAdminRole::SuperAdmin,
        "admin" => SuperAdminRole::Admin,
        _ => SuperAdminRole::Support,
    };

    // Update last login
    sqlx::query("UPDATE saas_super_admins SET last_login_at = NOW() WHERE id = $1")
    .bind(admin_id)
    .execute(&state.db)
    .await
    .ok();

    // Generate JWT token
    let token = create_super_admin_token(admin_id, &email, &role, &state.jwt_secret)
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    let profile = SuperAdminProfile {
        id: admin_id,
        email: email.clone(),
        first_name: row.try_get("first_name").unwrap_or_default(),
        last_name: row.try_get("last_name").unwrap_or_default(),
        full_name: row.try_get::<String, _>("full_name").unwrap_or_default(),
        phone: row.try_get("phone").unwrap_or_default(),
        avatar_url: row.try_get("avatar_url").unwrap_or_default(),
        role,
    };

    let response = SuperAdminLoginResponse {
        token,
        admin: profile,
    };

    Ok(Json(response))
}

/// Get Current Admin
/// 
/// GET /saas/auth/me
/// 
/// Returns the currently authenticated super admin's profile
pub async fn get_current_admin(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
) -> Result<Json<SuperAdminProfile>, StatusCode> {
    // Parse user_id from auth context
    let admin_id = Uuid::parse_str(&auth.user_id).map_err(|_| StatusCode::BAD_REQUEST)?;
    
    // Fetch the authenticated admin
    let row = sqlx::query(
        r#"
        SELECT
            id, email, password_hash, first_name, last_name, full_name,
            phone, avatar_url, role,
            is_active, last_login_at, last_login_ip,
            two_factor_enabled, two_factor_secret,
            created_at, updated_at
        FROM saas_super_admins
        WHERE id = $1
        "#
    )
    .bind(admin_id)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    let role_str: String = row.try_get("role").unwrap_or_else(|_| "super_admin".to_string());
    let role = match role_str.as_str() {
        "super_admin" => SuperAdminRole::SuperAdmin,
        "admin" => SuperAdminRole::Admin,
        _ => SuperAdminRole::Support,
    };

    let profile = SuperAdminProfile {
        id: row.try_get("id").unwrap_or_default(),
        email: row.try_get("email").unwrap_or_default(),
        first_name: row.try_get("first_name").unwrap_or_default(),
        last_name: row.try_get("last_name").unwrap_or_default(),
        full_name: row.try_get::<String, _>("full_name").unwrap_or_default(),
        phone: row.try_get("phone").unwrap_or_default(),
        avatar_url: row.try_get("avatar_url").unwrap_or_default(),
        role,
    };

    Ok(Json(profile))
}

/// Refresh Token
/// 
/// POST /saas/auth/refresh
/// 
/// Refreshes the JWT token for a super admin
pub async fn refresh_token(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    // Parse user_id from auth context
    let admin_id = Uuid::parse_str(&auth.user_id).map_err(|_| StatusCode::BAD_REQUEST)?;
    
    // Fetch admin details to create new token
    let row = sqlx::query(
        r#"
        SELECT
            id, email, role, is_active
        FROM saas_super_admins
        WHERE id = $1
        "#
    )
    .bind(admin_id)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    
    let is_active: bool = row.try_get("is_active").unwrap_or(false);
    if !is_active {
        return Err(StatusCode::FORBIDDEN);
    }
    
    let email: String = row.try_get("email").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    let role_str: String = row.try_get("role").unwrap_or_else(|_| "super_admin".to_string());
    let role = match role_str.as_str() {
        "super_admin" => SuperAdminRole::SuperAdmin,
        "admin" => SuperAdminRole::Admin,
        _ => SuperAdminRole::Support,
    };
    let id: Uuid = row.try_get("id").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    
    // Generate new JWT token
    let new_token = create_super_admin_token(id, &email, &role, &state.jwt_secret)
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    
    Ok(Json(json!({
        "token": new_token,
        "message": "Token refreshed successfully"
    })))
}
