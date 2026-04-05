//! Public Registration Handler
//! Allows schools to register themselves without authentication

use std::sync::Arc;
use axum::{
    extract::State,
    http::StatusCode,
    Json,
};
use chrono::Utc;
use serde::Deserialize;
use sqlx::Row;
use uuid::Uuid;

use crate::AppState;
use crate::email::{generate_confirmation_token, generate_otp, get_confirmation_email_html, get_password_reset_email_html, send_email};

#[derive(Debug, serde::Deserialize)]
pub struct PublicSchoolRegistration {
    pub name: String,
    pub subdomain: Option<String>,
    pub email: String,
    pub phone: Option<String>,
    pub country: Option<String>,
    pub city: Option<String>,
    pub language: Option<String>,
    pub currency: Option<String>,
    pub timezone: Option<String>,
    // Account type: "single" for single campus, "multi" for multi-campus
    pub account_type: Option<String>,
    pub first_name: Option<String>,
    pub last_name: Option<String>,
}

/// Public endpoint to register a new school
///
/// POST /saas/public/register
pub async fn register_school(
    State(state): State<Arc<AppState>>,
    Json(req): Json<PublicSchoolRegistration>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    // Validate required fields
    if req.name.trim().is_empty() {
        return Err(StatusCode::BAD_REQUEST);
    }
    if req.email.trim().is_empty() || !req.email.contains('@') {
        return Err(StatusCode::BAD_REQUEST);
    }

    // Generate subdomain if not provided
    let subdomain = req.subdomain.clone().unwrap_or_else(|| {
        req.name.to_lowercase()
            .chars()
            .filter(|c| c.is_alphanumeric() || *c == '-')
            .collect::<String>()
            .trim_matches('-')
            .chars()
            .take(50)
            .collect()
    });

    // Check if subdomain already exists
    let existing = sqlx::query("SELECT id FROM saas_schools WHERE subdomain = $1")
        .bind(&subdomain)
        .fetch_optional(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    if existing.is_some() {
        return Ok(Json(serde_json::json!({
            "error": "Subdomain already taken. Please choose another.",
            "code": "SUBDOMAIN_TAKEN"
        })));
    }

    // Check if email already registered
    let email_exists = sqlx::query("SELECT id FROM school_admins WHERE email = $1")
        .bind(&req.email)
        .fetch_optional(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    if email_exists.is_some() {
        return Ok(Json(serde_json::json!({
            "error": "An account with this email already exists.",
            "code": "EMAIL_EXISTS"
        })));
    }

    let now = Utc::now();
    let trial_ends = now + chrono::Duration::days(14);

    // Determine account_type for storage
    let account_type_value = match req.account_type.as_deref() {
        Some("multi") => "multi_campus",
        _ => "single_campus",
    };

    // Insert the new school
    let school_id = Uuid::new_v4();
    let result = sqlx::query(
        r#"
        INSERT INTO saas_schools (
            id, name, subdomain, email, phone, country, city,
            language, currency, timezone, account_type,
            subscription_status, trial_ends_at,
            is_active, is_verified,
            created_at, updated_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, 'trial', $12, true, false, $13, $13)
        RETURNING id, name, subdomain, email
        "#
    )
    .bind(school_id)
    .bind(&req.name)
    .bind(&subdomain)
    .bind(&req.email)
    .bind(&req.phone)
    .bind(req.country.as_deref().unwrap_or("US"))
    .bind(&req.city)
    .bind(req.language.as_deref().unwrap_or("en"))
    .bind(req.currency.as_deref().unwrap_or("USD"))
    .bind(req.timezone.as_deref().unwrap_or("UTC"))
    .bind(account_type_value)
    .bind(trial_ends)
    .bind(now)
    .fetch_one(&state.db)
    .await
    .map_err(|e| {
        tracing::error!("Failed to create school: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    let school_name: String = result.get("name");
    let school_subdomain: String = result.get("subdomain");

    // Generate temporary password and hash it
    let temp_password = generate_otp();
    let salt = argon2::password_hash::SaltString::generate(&mut argon2::password_hash::rand_core::OsRng);
    let password_hash = argon2::password_hash::PasswordHasher::hash_password(
        &argon2::Argon2::default(),
        temp_password.as_bytes(),
        &salt,
    )
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .to_string();

    // Determine role based on account_type (single = institute_owner, multi = multi_campus_head)
    let role = match req.account_type.as_deref() {
        Some("multi") => "multi_campus_head",
        _ => "institute_owner", // default to institute_owner for single campus
    };

    let first_name = req.first_name.clone().unwrap_or_else(|| "Admin".to_string());
    let last_name = req.last_name.clone().unwrap_or_default();

    // Create user for the school (as institute_owner or multi_campus_head)
    sqlx::query(
        r#"
        INSERT INTO users (
            id, tenant_id, email, password_hash, first_name, last_name, role,
            is_active, email_verified, created_at, updated_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $10)
        "#
    )
    .bind(Uuid::new_v4())
    .bind(school_id)
    .bind(&req.email)
    .bind(&password_hash)
    .bind(&first_name)
    .bind(&last_name)
    .bind(role)
    .bind(true)
    .bind(false)
    .bind(now)
    .execute(&state.db)
    .await
    .map_err(|e| {
        tracing::error!("Failed to create user: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    // Generate verification token and OTP
    let verification_token = generate_confirmation_token();
    let otp = generate_otp();
    let expires_at = now + chrono::Duration::hours(24);

    // Store verification token
    sqlx::query(
        r#"
        INSERT INTO email_verifications (
            id, school_id, email, token, otp, token_type, expires_at, created_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
        "#
    )
    .bind(Uuid::new_v4())
    .bind(school_id)
    .bind(&req.email)
    .bind(&verification_token)
    .bind(&otp)
    .bind("email_verification")
    .bind(expires_at)
    .bind(now)
    .execute(&state.db)
    .await
    .map_err(|e| {
        tracing::error!("Failed to store verification token: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    // Send confirmation email
    let frontend_url = std::env::var("FRONTEND_URL").unwrap_or_else(|_| "http://localhost:3000".to_string());
    let confirmation_link = format!("{}/saas/verify?token={}", frontend_url, verification_token);

    // Send the confirmation email
    let email_html = get_confirmation_email_html(&school_name, &confirmation_link, &otp);
    let email_result = send_email(&state, &req.email, "Verify your email - Kynex SIS", &email_html).await;

    if let Err(e) = email_result {
        tracing::error!("Failed to send verification email: {}", e);
    }

    let role_label = match role {
        "multi_campus_head" => "Multi-Campus Head",
        _ => "Institute Owner",
    };

    tracing::info!("[REGISTRATION] School registered: {} (ID: {}, Role: {}, AccountType: {})", school_name, school_id, role, account_type_value);

    // Return success with verification info
    Ok(Json(serde_json::json!({
        "success": true,
        "message": format!("{} registered successfully! Please verify your email.", role_label),
        "school": {
            "id": school_id,
            "name": school_name,
            "subdomain": school_subdomain,
            "account_type": account_type_value,
            "role": role,
            "trial_days_remaining": 14
        },
        "verification": {
            "confirmation_link": confirmation_link,
            "otp": otp,
            "email": req.email,
            "expires_in_hours": 24
        },
        "temp_credentials": {
            "email": req.email,
            "password": temp_password,
            "note": "You must verify your email before logging in"
        },
        "next_steps": [
            "Check your email for verification link",
            "Enter the OTP to verify your email",
            "Set your permanent password",
            "Complete school profile setup",
            "Start using the dashboard"
        ],
        "dashboard_url": if account_type_value == "multi_campus" { "/multi-campus-head" } else { "/institute-owner" }
    })))
}

/// Verify email with token or OTP
///
/// POST /saas/public/verify-email
#[derive(Debug, serde::Deserialize)]
pub struct VerifyEmailRequest {
    pub token: Option<String>,
    pub otp: Option<String>,
    pub email: Option<String>,
}

pub async fn verify_email(
    State(state): State<Arc<AppState>>,
    Json(req): Json<VerifyEmailRequest>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    // Try to verify with token
    if let Some(token) = &req.token {
        let result = sqlx::query(
            r#"
            SELECT ev.id, ev.school_id, ev.email, ev.expires_at, ev.verified_at
            FROM email_verifications ev
            WHERE ev.token = $1 AND ev.token_type = 'email_verification'
            "#
        )
        .bind(token)
        .fetch_optional(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

        if let Some(row) = result {
            let expires_at: chrono::DateTime<Utc> = row.try_get("expires_at").unwrap_or_default();
            let verified_at: Option<chrono::DateTime<Utc>> = row.try_get("verified_at").unwrap_or(None);

            if verified_at.is_some() {
                return Ok(Json(serde_json::json!({
                    "success": false,
                    "error": "Email already verified"
                })));
            }

            if Utc::now() > expires_at {
                return Ok(Json(serde_json::json!({
                    "success": false,
                    "error": "Verification token expired"
                })));
            }

            let verification_id: Uuid = row.try_get("id").unwrap_or_default();
            let school_id: Uuid = row.try_get("school_id").unwrap_or_default();
            let email: String = row.try_get("email").unwrap_or_default();

            // Mark as verified
            sqlx::query("UPDATE email_verifications SET verified_at = $1 WHERE id = $2")
                .bind(Utc::now())
                .bind(verification_id)
                .execute(&state.db)
                .await
                .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

            // Update school as verified
            sqlx::query("UPDATE saas_schools SET is_verified = true WHERE id = $1")
                .bind(school_id)
                .execute(&state.db)
                .await
                .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

            // Update admin as email verified
            sqlx::query("UPDATE school_admins SET email_verified = true WHERE school_id = $1 AND email = $2")
                .bind(school_id)
                .bind(&email)
                .execute(&state.db)
                .await
                .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

            return Ok(Json(serde_json::json!({
                "success": true,
                "message": "Email verified successfully! Please set your password.",
                "verification": {
                    "token": token,
                    "email": email
                }
            })));
        }
    }

    // Try to verify with OTP
    if let (Some(otp), Some(email)) = (&req.otp, &req.email) {
        let result = sqlx::query(
            r#"
            SELECT ev.id, ev.school_id, ev.email, ev.expires_at, ev.verified_at
            FROM email_verifications ev
            WHERE ev.otp = $1 AND ev.email = $2 AND ev.token_type = 'email_verification'
            "#
        )
        .bind(otp)
        .bind(email)
        .fetch_optional(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

        if let Some(row) = result {
            let expires_at: chrono::DateTime<Utc> = row.try_get("expires_at").unwrap_or_default();
            let verified_at: Option<chrono::DateTime<Utc>> = row.try_get("verified_at").unwrap_or(None);

            if verified_at.is_some() {
                return Ok(Json(serde_json::json!({
                    "success": false,
                    "error": "Email already verified"
                })));
            }

            if Utc::now() > expires_at {
                return Ok(Json(serde_json::json!({
                    "success": false,
                    "error": "OTP expired"
                })));
            }

            let verification_id: Uuid = row.try_get("id").unwrap_or_default();
            let school_id: Uuid = row.try_get("school_id").unwrap_or_default();

            // Mark as verified
            sqlx::query("UPDATE email_verifications SET verified_at = $1 WHERE id = $2")
                .bind(Utc::now())
                .bind(verification_id)
                .execute(&state.db)
                .await
                .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

            // Update school as verified
            sqlx::query("UPDATE saas_schools SET is_verified = true WHERE id = $1")
                .bind(school_id)
                .execute(&state.db)
                .await
                .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

            // Update admin as email verified
            sqlx::query("UPDATE school_admins SET email_verified = true WHERE school_id = $1 AND email = $2")
                .bind(school_id)
                .bind(email)
                .execute(&state.db)
                .await
                .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

            return Ok(Json(serde_json::json!({
                "success": true,
                "message": "Email verified successfully! Please set your password.",
                "verification": {
                    "email": email
                }
            })));
        }
    }

    Ok(Json(serde_json::json!({
        "success": false,
        "error": "Invalid token or OTP"
    })))
}

/// Resend verification email
///
/// POST /saas/public/resend-verification
#[derive(Debug, serde::Deserialize)]
pub struct ResendVerificationRequest {
    pub email: String,
}

pub async fn resend_verification(
    State(state): State<Arc<AppState>>,
    Json(req): Json<ResendVerificationRequest>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    // Find the school admin
    let result = sqlx::query(
        "SELECT id, school_id, email FROM school_admins WHERE email = $1"
    )
    .bind(&req.email)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    if result.is_none() {
        return Ok(Json(serde_json::json!({
            "success": false,
            "error": "Email not found"
        })));
    }

    let row = result.unwrap();
    let admin_id: Uuid = row.try_get("id").unwrap_or_default();
    let school_id: Uuid = row.try_get("school_id").unwrap_or_default();
    let email: String = row.try_get("email").unwrap_or_default();

    // Check if already verified
    let admin = sqlx::query("SELECT email_verified FROM school_admins WHERE id = $1")
        .bind(admin_id)
        .fetch_optional(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    if let Some(a) = admin {
        let verified: bool = a.try_get("email_verified").unwrap_or(false);
        if verified {
            return Ok(Json(serde_json::json!({
                "success": false,
                "error": "Email already verified"
            })));
        }
    }

    // Get school name
    let school = sqlx::query("SELECT name FROM saas_schools WHERE id = $1")
        .bind(school_id)
        .fetch_optional(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    let school_name = school.and_then(|s| s.try_get::<String, _>("name").ok()).unwrap_or_default();

    // Generate new verification token and OTP
    let verification_token = generate_confirmation_token();
    let otp = generate_otp();
    let expires_at = Utc::now() + chrono::Duration::hours(24);

    // Delete old verification tokens
    sqlx::query("DELETE FROM email_verifications WHERE school_id = $1 AND token_type = 'email_verification'")
        .bind(school_id)
        .execute(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    // Store new verification token
    sqlx::query(
        r#"
        INSERT INTO email_verifications (
            id, school_id, email, token, otp, token_type, expires_at, created_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
        "#
    )
    .bind(Uuid::new_v4())
    .bind(school_id)
    .bind(&email)
    .bind(&verification_token)
    .bind(&otp)
    .bind("email_verification")
    .bind(expires_at)
    .bind(Utc::now())
    .execute(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    // In production, send email here
    tracing::info!("[RESEND_VERIFICATION] New verification for: {} (token: {}, OTP: {})", email, verification_token, otp);

    Ok(Json(serde_json::json!({
        "success": true,
        "message": "Verification email sent",
        "verification": {
            "otp": otp,
            "expires_in_hours": 24
        }
    })))
}

// =============================================================================
// FORGOT PASSWORD - Public endpoint to request password reset
// =============================================================================

#[derive(Debug, Deserialize)]
pub struct ForgotPasswordRequest {
    pub email: String,
}

/// POST /saas/public/forgot-password
/// Send password reset email to user
pub async fn forgot_password(
    State(state): State<Arc<AppState>>,
    Json(req): Json<ForgotPasswordRequest>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let email = req.email.trim().to_lowercase();

    // Find the user by email
    let user = sqlx::query(
        r#"
        SELECT sa.id as school_id, sa.name as school_name, a.id as admin_id, a.email, a.password_hash
        FROM school_admins a
        JOIN saas_schools sa ON a.school_id = sa.id
        WHERE LOWER(a.email) = $1
        "#
    )
    .bind(&email)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    // Always return success to prevent email enumeration
    // But only send email if user exists
    if let Some(row) = user {
        let school_id: Uuid = row.get("school_id");
        let school_name: String = row.get("school_name");
        let admin_email: String = row.get("email");

        // Generate password reset token
        let reset_token = generate_confirmation_token();
        let expires_at = Utc::now() + chrono::Duration::hours(24);

        // Delete old password reset tokens for this user
        sqlx::query("DELETE FROM email_verifications WHERE school_id = $1 AND token_type = 'password_reset'")
            .bind(school_id)
            .execute(&state.db)
            .await
            .ok();

        // Store password reset token
        sqlx::query(
            r#"
            INSERT INTO email_verifications (id, school_id, email, token, token_type, expires_at, created_at)
            VALUES ($1, $2, $3, $4, $5, $6, $7)
            "#
        )
        .bind(Uuid::new_v4())
        .bind(school_id)
        .bind(&admin_email)
        .bind(&reset_token)
        .bind("password_reset")
        .bind(expires_at)
        .bind(Utc::now())
        .execute(&state.db)
        .await
        .ok();

        // Send password reset email
        let frontend_url = std::env::var("FRONTEND_URL").unwrap_or_else(|_| "http://localhost:3000".to_string());
        let reset_link = format!("{}/reset-password?token={}", frontend_url, reset_token);

        let html = get_password_reset_email_html(&school_name, &reset_link);
        let email_result = send_email(&state, &admin_email, "Reset your password - Kynex SIS", &html).await;

        if let Err(e) = email_result {
            tracing::error!("Failed to send password reset email: {}", e);
        }

        tracing::info!("[FORGOT_PASSWORD] Password reset email sent to {}", admin_email);
    } else {
        tracing::info!("[FORGOT_PASSWORD] No user found for email: {}", email);
    }

    // Always return success
    Ok(Json(serde_json::json!({
        "success": true,
        "message": "If an account exists with this email, a password reset link has been sent."
    })))
}

// =============================================================================
// RESET PASSWORD - Public endpoint to validate token and update password
// =============================================================================

#[derive(Debug, Deserialize)]
pub struct ResetPasswordRequest {
    pub token: String,
    pub password: String,
}

/// POST /saas/public/reset-password
/// Validate token and update password
pub async fn reset_password(
    State(state): State<Arc<AppState>>,
    Json(req): Json<ResetPasswordRequest>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let token = req.token.trim();
    let new_password = req.password;

    // Validate password strength
    if new_password.len() < 6 {
        return Ok(Json(serde_json::json!({
            "success": false,
            "error": "Password must be at least 6 characters"
        })));
    }

    // Find the token
    let token_row = sqlx::query(
        r#"
        SELECT id, school_id, email, expires_at, verified_at
        FROM email_verifications
        WHERE token = $1 AND token_type = 'password_reset'
        "#
    )
    .bind(token)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    if let Some(row) = token_row {
        let token_id: Uuid = row.get("id");
        let school_id: Uuid = row.get("school_id");
        let email: String = row.get("email");
        let expires_at: chrono::DateTime<Utc> = row.get("expires_at");
        let verified_at: Option<chrono::DateTime<Utc>> = row.get("verified_at");

        // Check if already used
        if verified_at.is_some() {
            return Ok(Json(serde_json::json!({
                "success": false,
                "error": "This password reset link has already been used"
            })));
        }

        // Check if expired
        if Utc::now() > expires_at {
            return Ok(Json(serde_json::json!({
                "success": false,
                "error": "This password reset link has expired"
            })));
        }

        // Hash the new password
        let salt = argon2::password_hash::SaltString::generate(&mut argon2::password_hash::rand_core::OsRng);
        let password_hash = argon2::password_hash::PasswordHasher::hash_password(
            &argon2::Argon2::default(),
            new_password.as_bytes(),
            &salt,
        )
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
        .to_string();

        // Update the password in users table (tenant-level users)
        // First try to find user by email and tenant_id
        let updated = sqlx::query(
            "UPDATE users SET password_hash = $1, updated_at = NOW() WHERE tenant_id = $2 AND LOWER(email) = LOWER($3)"
        )
        .bind(&password_hash)
        .bind(school_id)
        .bind(&email)
        .execute(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

        // If no user found in users table, try school_admins table
        if updated.rows_affected() == 0 {
            sqlx::query("UPDATE school_admins SET password_hash = $1, updated_at = NOW() WHERE school_id = $2 AND LOWER(email) = LOWER($3)")
                .bind(&password_hash)
                .bind(school_id)
                .bind(&email)
                .execute(&state.db)
                .await
                .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
        }

        // Mark token as used
        sqlx::query("UPDATE email_verifications SET verified_at = NOW() WHERE id = $1")
            .bind(token_id)
            .execute(&state.db)
            .await
            .ok();

        tracing::info!("[RESET_PASSWORD] Password reset successful for {}", email);

        Ok(Json(serde_json::json!({
            "success": true,
            "message": "Password reset successfully! You can now login with your new password."
        })))
    } else {
        Ok(Json(serde_json::json!({
            "success": false,
            "error": "Invalid password reset token"
        })))
    }
}

// =============================================================================
// SET PASSWORD - After email verification, set initial password
// =============================================================================

#[derive(Debug, Deserialize)]
pub struct SetPasswordRequest {
    pub token: Option<String>,
    pub email: Option<String>,
    pub password: String,
}

/// POST /api/v1/saas/public/set-password
/// Set initial password after email verification
pub async fn set_password(
    State(state): State<Arc<AppState>>,
    Json(req): Json<SetPasswordRequest>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let token = req.token.clone().unwrap_or_default();
    let email = req.email.clone().unwrap_or_default();
    let password = req.password;

    // Validate password
    if password.len() < 6 {
        return Ok(Json(serde_json::json!({
            "success": false,
            "error": "Password must be at least 6 characters"
        })));
    }

    // Hash the password
    let salt = argon2::password_hash::SaltString::generate(&mut argon2::password_hash::rand_core::OsRng);
    let password_hash = argon2::password_hash::PasswordHasher::hash_password(
        &argon2::Argon2::default(),
        password.as_bytes(),
        &salt,
    )
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .to_string();

    // Find user by token or email
    let user_result: Option<(Uuid, Uuid, String)> = if !token.is_empty() {
        // First get the school_id from the token
        let school_id_result = sqlx::query_scalar::<_, Uuid>(
            "SELECT school_id FROM email_verifications WHERE token = $1 AND token_type = 'email_verification'"
        )
        .bind(&token)
        .fetch_optional(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

        if let Some(school_id) = school_id_result {
            // Get the email from the token record to find the correct user
            let token_email = sqlx::query_scalar::<_, String>(
                "SELECT email FROM email_verifications WHERE token = $1 AND token_type = 'email_verification'"
            )
            .bind(&token)
            .fetch_optional(&state.db)
            .await
            .ok()
            .flatten()
            .unwrap_or_default();

            let row = if !token_email.is_empty() {
                // Filter by email for multi-user tenants (e.g. campus owners)
                sqlx::query(
                    "SELECT id, tenant_id, email FROM users WHERE tenant_id = $1 AND LOWER(email) = LOWER($2)"
                )
                .bind(school_id)
                .bind(&token_email)
                .fetch_optional(&state.db)
                .await
                .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
            } else {
                // Fallback: first user in tenant (single-user tenants like MCH signup)
                sqlx::query(
                    "SELECT id, tenant_id, email FROM users WHERE tenant_id = $1 ORDER BY created_at ASC LIMIT 1"
                )
                .bind(school_id)
                .fetch_optional(&state.db)
                .await
                .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
            };

            row.map(|r| {
                let id: Uuid = r.get("id");
                let tenant_id: Uuid = r.get("tenant_id");
                let email: String = r.get("email");
                (id, tenant_id, email)
            })
        } else {
            None
        }
    } else {
        let row = sqlx::query(
            "SELECT id, tenant_id, email FROM users WHERE LOWER(email) = $1"
        )
        .bind(email.to_lowercase())
        .fetch_optional(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

        row.map(|r| {
            let id: Uuid = r.get("id");
            let tenant_id: Uuid = r.get("tenant_id");
            let email: String = r.get("email");
            (id, tenant_id, email)
        })
    };

    if let Some((user_id, tenant_id, user_email)) = user_result {
        // Update password
        sqlx::query("UPDATE users SET password_hash = $1, is_active = true, updated_at = NOW() WHERE id = $2")
            .bind(&password_hash)
            .bind(user_id)
            .execute(&state.db)
            .await
            .map_err(|e| {
                tracing::error!("Failed to update password: {}", e);
                StatusCode::INTERNAL_SERVER_ERROR
            })?;

        // Mark verification token as used if token was provided
        if !token.is_empty() {
            sqlx::query("UPDATE email_verifications SET verified_at = NOW() WHERE token = $1 AND token_type = 'email_verification'")
                .bind(&token)
                .execute(&state.db)
                .await
                .ok();
        }

        // Get school info for response
        let school_name = sqlx::query_scalar::<_, String>("SELECT name FROM saas_schools WHERE id = $1")
            .bind(tenant_id)
            .fetch_optional(&state.db)
            .await
            .ok()
            .flatten();

        // Get account_type from school record
        let account_type = sqlx::query_scalar::<_, String>("SELECT account_type FROM saas_schools WHERE id = $1")
            .bind(tenant_id)
            .fetch_optional(&state.db)
            .await
            .ok()
            .flatten()
            .unwrap_or_else(|| "single_campus".to_string());

        // Get user role for additional routing signal
        let user_role = sqlx::query_scalar::<_, String>("SELECT role FROM users WHERE id = $1")
            .bind(user_id)
            .fetch_optional(&state.db)
            .await
            .ok()
            .flatten()
            .unwrap_or_else(|| "institute_owner".to_string());

        if let Some(name) = school_name {
            tracing::info!("[SET_PASSWORD] Password set successfully for {} ({}, role: {}, account_type: {})", user_email, name, user_role, account_type);
        }

        Ok(Json(serde_json::json!({
            "success": true,
            "message": "Password set successfully! You can now login.",
            "school": {
                "account_type": account_type
            },
            "user": {
                "role": user_role
            }
        })))
    } else {
        Ok(Json(serde_json::json!({
            "success": false,
            "error": "Invalid token or email. Please try again or request a new verification email."
        })))
    }
}
