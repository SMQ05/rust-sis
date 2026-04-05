use axum::{Extension, Json, extract::State, http::StatusCode};
use chrono::Utc;
use jsonwebtoken::{EncodingKey, Header, encode};
use serde::{Deserialize, Serialize};
use sqlx::Row;
use std::sync::Arc;
use uuid::Uuid;
use validator::Validate;

use crate::AppState;
use crate::config::{Claims, JWT_EXPIRY_HOURS};
use crate::email::{generate_confirmation_token, get_password_reset_email_html, send_email};
use crate::middleware::auth::AuthUser;

#[derive(Debug, Deserialize, Validate)]
pub struct LoginRequest {
    #[validate(email)]
    pub email: String,
    #[validate(length(min = 8))]
    pub password: String,
}

#[derive(Debug, Serialize)]
pub struct LoginResponse {
    pub token: String,
    pub user: UserInfo,
}

#[derive(Debug, Serialize)]
pub struct UserInfo {
    pub id: String,
    pub email: String,
    pub first_name: String,
    pub last_name: String,
    pub role: String,
    pub tenant_id: String,
}

/// POST /api/v1/auth/login - Authenticate user and return JWT token.
pub async fn login(
    State(state): State<Arc<AppState>>,
    Json(payload): Json<LoginRequest>,
) -> Result<Json<LoginResponse>, StatusCode> {
    payload.validate().map_err(|_| StatusCode::BAD_REQUEST)?;

    let user = sqlx::query_as::<_, crate::models::User>(
        "SELECT * FROM users WHERE email = $1 AND is_active = true",
    )
    .bind(&payload.email)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::UNAUTHORIZED)?;

    // Verify password using Argon2 (constant-time comparison)
    let parsed_hash = argon2::password_hash::PasswordHash::new(&user.password_hash)
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    if let Err(_) = argon2::password_hash::PasswordVerifier::verify_password(
        &argon2::Argon2::default(),
        payload.password.as_bytes(),
        &parsed_hash,
    ) {
        // Record failed login attempt (best effort)
        sqlx::query(
            r#"INSERT INTO user_login_history (user_id, tenant_id, login_at, success, failure_reason)
               VALUES ($1, $2, NOW(), false, 'invalid_password')"#,
        )
        .bind(user.id)
        .bind(user.tenant_id)
        .execute(&state.db)
        .await
        .ok();
        return Err(StatusCode::UNAUTHORIZED);
    }

    let now = Utc::now();
    let claims = Claims {
        sub: user.id.to_string(),
        tenant_id: user.tenant_id.to_string(),
        role: user.role.clone(),
        iat: now.timestamp() as usize,
        exp: (now + chrono::Duration::hours(JWT_EXPIRY_HOURS)).timestamp() as usize,
    };

    let token = encode(
        &Header::default(),
        &claims,
        &EncodingKey::from_secret(state.jwt_secret.as_bytes()),
    )
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    // Record successful login in history (best effort, don't fail login if this errors)
    sqlx::query(
        r#"INSERT INTO user_login_history (user_id, tenant_id, login_at, success)
           VALUES ($1, $2, NOW(), true)"#,
    )
    .bind(user.id)
    .bind(user.tenant_id)
    .execute(&state.db)
    .await
    .ok();

    Ok(Json(LoginResponse {
        token,
        user: UserInfo {
            id: user.id.to_string(),
            email: user.email,
            first_name: user.first_name,
            last_name: user.last_name,
            role: user.role,
            tenant_id: user.tenant_id.to_string(),
        },
    }))
}

#[derive(Debug, Deserialize, Validate)]
pub struct RegisterRequest {
    #[validate(email)]
    pub email: String,
    #[validate(length(min = 8, max = 128))]
    pub password: String,
    #[validate(length(min = 1, max = 100))]
    pub first_name: String,
    #[validate(length(min = 1, max = 100))]
    pub last_name: String,
    pub role: String,
    pub tenant_id: String,
}

/// POST /api/v1/auth/register - Create a new user account.
pub async fn register(
    State(state): State<Arc<AppState>>,
    Json(payload): Json<RegisterRequest>,
) -> Result<Json<UserInfo>, StatusCode> {
    payload.validate().map_err(|_| StatusCode::BAD_REQUEST)?;

    // Hash password with Argon2
    let salt =
        argon2::password_hash::SaltString::generate(&mut argon2::password_hash::rand_core::OsRng);
    let password_hash = argon2::password_hash::PasswordHasher::hash_password(
        &argon2::Argon2::default(),
        payload.password.as_bytes(),
        &salt,
    )
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .to_string();

    let tenant_id: uuid::Uuid = payload
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let user_id = uuid::Uuid::new_v4();
    sqlx::query(
        r#"INSERT INTO users (id, tenant_id, email, password_hash, first_name, last_name, role, is_active, mfa_enabled)
           VALUES ($1, $2, $3, $4, $5, $6, $7, true, false)"#,
    )
    .bind(user_id)
    .bind(tenant_id)
    .bind(&payload.email)
    .bind(&password_hash)
    .bind(&payload.first_name)
    .bind(&payload.last_name)
    .bind(&payload.role)
    .execute(&state.db)
    .await
    .map_err(|_| StatusCode::CONFLICT)?;

    Ok(Json(UserInfo {
        id: user_id.to_string(),
        email: payload.email,
        first_name: payload.first_name,
        last_name: payload.last_name,
        role: payload.role,
        tenant_id: payload.tenant_id,
    }))
}

/// GET /api/v1/auth/me - Return current user info from JWT + school name.
pub async fn me(
    State(state): State<Arc<AppState>>,
    auth_user: axum::Extension<AuthUser>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    // Optionally enrich with school name from saas_schools
    let school_name: Option<String> = if let Ok(tid) = Uuid::parse_str(&auth_user.tenant_id) {
        sqlx::query_scalar::<_, String>("SELECT name FROM saas_schools WHERE id = $1")
            .bind(tid)
            .fetch_optional(&state.db)
            .await
            .unwrap_or(None)
    } else {
        None
    };

    Ok(Json(serde_json::json!({
        "user_id": auth_user.user_id,
        "tenant_id": auth_user.tenant_id,
        "role": auth_user.role,
        "school_name": school_name,
    })))
}

// =============================================================================
// FORGOT PASSWORD - Request password reset
// =============================================================================

#[derive(Debug, Deserialize)]
pub struct ForgotPasswordRequest {
    pub email: String,
}

/// POST /api/v1/auth/forgot-password
/// Send password reset email to user
pub async fn forgot_password(
    State(state): State<Arc<AppState>>,
    Json(req): Json<ForgotPasswordRequest>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let email = req.email.trim().to_lowercase();

    // Find user by email
    let user = sqlx::query(
        "SELECT id, email, tenant_id FROM users WHERE LOWER(email) = $1"
    )
    .bind(&email)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    // Always return success to prevent email enumeration
    if let Some(row) = user {
        let user_id: Uuid = row.get("id");
        let _tenant_id: Uuid = row.get("tenant_id");

        // Generate reset token
        let reset_token = generate_confirmation_token();
        let expires_at = Utc::now() + chrono::Duration::hours(24);

        // Store reset token
        sqlx::query(
            r#"
            INSERT INTO email_verification_tokens (id, user_id, token, token_type, expires_at, created_at)
            VALUES ($1, $2, $3, 'password_reset', $4, NOW())
            "#
        )
        .bind(Uuid::new_v4())
        .bind(user_id)
        .bind(&reset_token)
        .bind(expires_at)
        .execute(&state.db)
        .await
        .ok();

        // Send reset email
        let frontend_url = std::env::var("FRONTEND_URL").unwrap_or_else(|_| "http://localhost:3000".to_string());
        let reset_link = format!("{}/forgot-password/reset?token={}", frontend_url, reset_token);

        let html = get_password_reset_email_html("Your Account", &reset_link);
        let email_result = send_email(&state, &email, "Reset your password", &html).await;

        if let Err(e) = email_result {
            tracing::error!("Failed to send password reset email: {}", e);
        }

        tracing::info!("[FORGOT_PASSWORD] Password reset email sent to {}", email);
    }

    Ok(Json(serde_json::json!({
        "success": true,
        "message": "If an account exists with this email, a password reset link has been sent."
    })))
}

// =============================================================================
// RESET PASSWORD - Reset password with token
// =============================================================================

#[derive(Debug, Deserialize)]
pub struct ResetPasswordRequest {
    pub token: String,
    pub password: String,
}

/// POST /api/v1/auth/reset-password
/// Validate token and update password
pub async fn reset_password(
    State(state): State<Arc<AppState>>,
    Json(req): Json<ResetPasswordRequest>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let token = req.token.trim();
    let new_password = req.password;

    // Validate password
    if new_password.len() < 6 {
        return Ok(Json(serde_json::json!({
            "success": false,
            "error": "Password must be at least 6 characters"
        })));
    }

    // Find token
    let token_row = sqlx::query(
        "SELECT id, user_id, expires_at, used_at FROM email_verification_tokens WHERE token = $1 AND token_type = 'password_reset'"
    )
    .bind(token)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    if let Some(row) = token_row {
        let token_id: Uuid = row.get("id");
        let user_id: Uuid = row.get("user_id");
        let expires_at: chrono::DateTime<Utc> = row.get("expires_at");
        let used_at: Option<chrono::DateTime<Utc>> = row.get("used_at");

        if used_at.is_some() {
            return Ok(Json(serde_json::json!({
                "success": false,
                "error": "This reset link has already been used"
            })));
        }

        if Utc::now() > expires_at {
            return Ok(Json(serde_json::json!({
                "success": false,
                "error": "This reset link has expired"
            })));
        }

        // Hash new password
        let salt = argon2::password_hash::SaltString::generate(&mut argon2::password_hash::rand_core::OsRng);
        let password_hash = argon2::password_hash::PasswordHasher::hash_password(
            &argon2::Argon2::default(),
            new_password.as_bytes(),
            &salt,
        )
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
        .to_string();

        // Update password
        sqlx::query("UPDATE users SET password_hash = $1, updated_at = NOW() WHERE id = $2")
            .bind(&password_hash)
            .bind(user_id)
            .execute(&state.db)
            .await
            .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

        // Mark token used
        sqlx::query("UPDATE email_verification_tokens SET used_at = NOW() WHERE id = $1")
            .bind(token_id)
            .execute(&state.db)
            .await
            .ok();

        tracing::info!("[RESET_PASSWORD] Password reset successful for user {}", user_id);

        Ok(Json(serde_json::json!({
            "success": true,
            "message": "Password reset successfully! You can now login."
        })))
    } else {
        Ok(Json(serde_json::json!({
            "success": false,
            "error": "Invalid reset token"
        })))
    }
}

// =============================================================================
// LOGIN HISTORY - View login history for current user
// =============================================================================

#[derive(Debug, serde::Serialize, sqlx::FromRow)]
pub struct LoginHistoryEntry {
    pub id: i64,
    pub user_id: Uuid,
    pub tenant_id: Option<Uuid>,
    pub ip_address: Option<String>,
    pub user_agent: Option<String>,
    pub login_at: chrono::DateTime<Utc>,
    pub logout_at: Option<chrono::DateTime<Utc>>,
    pub success: bool,
    pub failure_reason: Option<String>,
}

/// GET /api/v1/auth/login-history - Get current user's login history
pub async fn get_my_login_history(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let user_id: Uuid = auth.user_id.parse().map_err(|_| StatusCode::BAD_REQUEST)?;

    let history = sqlx::query_as::<_, LoginHistoryEntry>(
        r#"SELECT id, user_id, tenant_id,
                  host(ip_address)::text as ip_address, user_agent,
                  login_at, logout_at, success, failure_reason
           FROM user_login_history
           WHERE user_id = $1
           ORDER BY login_at DESC
           LIMIT 50"#,
    )
    .bind(user_id)
    .fetch_all(&state.db)
    .await
    .map_err(|e| {
        tracing::error!("Failed to fetch login history: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    Ok(Json(serde_json::json!({
        "login_history": history,
        "total": history.len()
    })))
}
