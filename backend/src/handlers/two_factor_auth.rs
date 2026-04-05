//! Two-Factor Authentication (2FA) Handlers

use axum::{
    extract::{Path, State},
    http::StatusCode,
    Extension, Json,
};
use chrono::{DateTime, Duration, Utc};
use serde::{Deserialize, Serialize};
use sqlx::FromRow;
use std::sync::Arc;
use uuid::Uuid;
use validator::Validate;
use redis::AsyncCommands;
use totp_rs::{Algorithm, Secret, TOTP};
use argon2::{
    password_hash::{rand_core::OsRng, PasswordHasher, SaltString},
    Argon2,
};

use crate::AppState;
use crate::middleware::auth::AuthUser;

// ==================== CONSTANTS ====================

const REDIS_2FA_SETUP_PREFIX: &str = "2fa:setup:";
const REDIS_2FA_CODE_PREFIX: &str = "2fa:code:";
const SETUP_EXPIRY_SECONDS: u64 = 600; // 10 minutes
const CODE_EXPIRY_SECONDS: u64 = 600; // 10 minutes
const BACKUP_CODE_COUNT: usize = 10;
const TRUSTED_DEVICE_DAYS: i64 = 30;
const TOTP_ISSUER: &str = "Kynex SIS";
const TOTP_DIGITS: usize = 6;
const TOTP_PERIOD: u64 = 30;

// ==================== ERROR HANDLING ====================

#[derive(Debug, Serialize)]
pub struct ErrorResponse {
    pub error: String,
    pub message: String,
}

#[derive(Debug, Serialize)]
pub struct SuccessResponse {
    pub success: bool,
    pub message: String,
}

// ==================== 2FA SETTINGS ====================

#[derive(Debug, Serialize, Deserialize, FromRow)]
pub struct User2faSetting {
    pub id: Uuid,
    pub user_id: Uuid,
    pub is_enabled: bool,
    pub method: String,
    pub secret: Option<String>,
    pub backup_codes: Option<String>,
    pub verified_at: Option<DateTime<Utc>>,
    pub created_at: DateTime<Utc>,
}

#[derive(Debug, Serialize)]
pub struct TwoFactorStatusResponse {
    pub is_enabled: bool,
    pub method: String,
    pub verified_at: Option<DateTime<Utc>>,
    pub backup_codes_viewed: bool,
    pub trusted_devices_count: i64,
}

/// Get 2FA Settings
pub async fn get_2fa_settings(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
) -> Result<Json<TwoFactorStatusResponse>, StatusCode> {
    let user_id = Uuid::parse_str(&auth.user_id).map_err(|_| StatusCode::BAD_REQUEST)?;

    let settings = sqlx::query_as::<_, User2faSetting>("SELECT * FROM user_2fa_settings WHERE user_id = $1")
    .bind(user_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    // Count trusted devices
    let trusted_devices_count: i64 = sqlx::query_scalar(
        "SELECT COUNT(*) FROM trusted_devices 
         WHERE user_id = $1 AND is_revoked = FALSE AND expires_at > NOW()"
    )
    .bind(user_id)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    let response = if let Some(s) = settings {
        TwoFactorStatusResponse {
            is_enabled: s.is_enabled,
            method: s.method,
            verified_at: s.verified_at,
            backup_codes_viewed: s.backup_codes.is_some(),
            trusted_devices_count,
        }
    } else {
        TwoFactorStatusResponse {
            is_enabled: false,
            method: "none".to_string(),
            verified_at: None,
            backup_codes_viewed: false,
            trusted_devices_count,
        }
    };

    Ok(Json(response))
}

// ==================== SETUP REQUEST/RESPONSE ====================

#[derive(Debug, Deserialize, Validate)]
pub struct SetupMethodRequest {
    #[validate(length(min = 1, max = 20))]
    pub method: String, // app, email, sms
}

#[derive(Debug, Serialize)]
pub struct Setup2faResponse {
    pub method: String,
    pub secret: String,
    pub qr_code_url: String,
    pub manual_entry_key: String,
    pub backup_codes: Vec<String>,
    pub message: String,
}

#[derive(Debug, Deserialize, Validate)]
pub struct VerifySetupRequest {
    #[validate(length(min = 4, max = 10))]
    pub code: String,
}

#[derive(Debug, Serialize)]
pub struct VerifySetupResponse {
    pub verified: bool,
    pub message: String,
}

// ==================== SETUP 2FA ====================

/// Setup 2FA - Main entry point that routes to appropriate method
pub async fn setup_2fa(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(req): Json<SetupMethodRequest>,
) -> Result<Json<Setup2faResponse>, (StatusCode, Json<ErrorResponse>)> {
    req.validate().map_err(|e| {
        (
            StatusCode::BAD_REQUEST,
            Json(ErrorResponse {
                error: "validation_error".to_string(),
                message: format!("Validation error: {}", e),
            }),
        )
    })?;

    match req.method.as_str() {
        "app" => setup_2fa_app(State(state), Extension(auth)).await,
        "email" => setup_2fa_email(State(state), Extension(auth)).await,
        "sms" => setup_2fa_sms(State(state), Extension(auth)).await,
        _ => Err((
            StatusCode::BAD_REQUEST,
            Json(ErrorResponse {
                error: "invalid_method".to_string(),
                message: "Invalid 2FA method. Use 'app', 'email', or 'sms'".to_string(),
            }),
        )),
    }
}

/// Setup 2FA with Authenticator App (TOTP)
pub async fn setup_2fa_app(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
) -> Result<Json<Setup2faResponse>, (StatusCode, Json<ErrorResponse>)> {
    let user_id = Uuid::parse_str(&auth.user_id)
        .map_err(|_| {
            (
                StatusCode::BAD_REQUEST,
                Json(ErrorResponse {
                    error: "invalid_user_id".to_string(),
                    message: "Invalid user ID format".to_string(),
                }),
            )
        })?;

    // Check if 2FA is already enabled
    let existing = sqlx::query_as::<_, User2faSetting>("SELECT * FROM user_2fa_settings WHERE user_id = $1 AND is_enabled = true")
    .bind(user_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|e| {
        (
            StatusCode::INTERNAL_SERVER_ERROR,
            Json(ErrorResponse {
                error: "database_error".to_string(),
                message: format!("Database error: {}", e),
            }),
        )
    })?;

    if existing.is_some() {
        return Err((
            StatusCode::CONFLICT,
            Json(ErrorResponse {
                error: "already_enabled".to_string(),
                message: "2FA is already enabled for this user".to_string(),
            }),
        ));
    }

    // Get user email for the TOTP label
    let email: String = sqlx::query_scalar("SELECT email FROM users WHERE id = $1")
        .bind(user_id)
        .fetch_one(&state.db)
        .await
        .map_err(|e| {
            (
                StatusCode::INTERNAL_SERVER_ERROR,
                Json(ErrorResponse {
                    error: "database_error".to_string(),
                    message: format!("Failed to get user email: {}", e),
                }),
            )
        })?;

    // Generate TOTP secret using totp-rs
    let secret = Secret::generate_secret();
    let secret_bytes = secret.to_bytes().map_err(|_| {
        (
            StatusCode::INTERNAL_SERVER_ERROR,
            Json(ErrorResponse {
                error: "totp_error".to_string(),
                message: "Failed to generate TOTP secret".to_string(),
            }),
        )
    })?;
    let secret_base32 = secret.to_encoded().to_string();

    // Create TOTP instance
    let totp = TOTP::new(
        Algorithm::SHA1,
        TOTP_DIGITS,
        1, // skew
        TOTP_PERIOD,
        secret_bytes,
        Some(TOTP_ISSUER.to_string()),
        email.clone(),
    )
    .map_err(|_| {
        (
            StatusCode::INTERNAL_SERVER_ERROR,
            Json(ErrorResponse {
                error: "totp_error".to_string(),
                message: "Failed to initialize TOTP".to_string(),
            }),
        )
    })?;

    // Generate provisioning URI for QR code
    let qr_code_url = totp.get_url();

    // Generate backup codes
    let backup_codes = generate_backup_codes_list();

    // Store secret temporarily in Redis with 10-minute expiry
    let redis_key = format!("{}{}", REDIS_2FA_SETUP_PREFIX, user_id);
    let setup_data = serde_json::json!({
        "secret": secret_base32,
        "method": "app",
        "backup_codes": &backup_codes,
        "created_at": Utc::now().to_rfc3339(),
    });

    let mut redis = state.redis.clone();
    let _: () = redis
        .set_ex(&redis_key, setup_data.to_string(), SETUP_EXPIRY_SECONDS)
        .await
        .map_err(|e| {
            (
                StatusCode::INTERNAL_SERVER_ERROR,
                Json(ErrorResponse {
                    error: "redis_error".to_string(),
                    message: format!("Failed to store setup data: {}", e),
                }),
            )
        })?;

    // Log security event
    log_security_event(&state, user_id, "2fa_setup_initiated", Some("app"), None).await;

    Ok(Json(Setup2faResponse {
        method: "app".to_string(),
        secret: secret_base32.clone(),
        qr_code_url,
        manual_entry_key: secret_base32,
        backup_codes,
        message: "Scan the QR code with your authenticator app and verify the code to complete setup. Save these backup codes in a secure location.".to_string(),
    }))
}

/// Setup 2FA with Email
pub async fn setup_2fa_email(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
) -> Result<Json<Setup2faResponse>, (StatusCode, Json<ErrorResponse>)> {
    let user_id = Uuid::parse_str(&auth.user_id)
        .map_err(|_| {
            (
                StatusCode::BAD_REQUEST,
                Json(ErrorResponse {
                    error: "invalid_user_id".to_string(),
                    message: "Invalid user ID format".to_string(),
                }),
            )
        })?;

    // Get user email
    let email: String = sqlx::query_scalar("SELECT email FROM users WHERE id = $1")
        .bind(user_id)
        .fetch_one(&state.db)
        .await
        .map_err(|e| {
            (
                StatusCode::INTERNAL_SERVER_ERROR,
                Json(ErrorResponse {
                    error: "database_error".to_string(),
                    message: format!("Failed to get user email: {}", e),
                }),
            )
        })?;

    // Generate backup codes
    let backup_codes = generate_backup_codes_list();

    // Store in Redis temporarily
    let redis_key = format!("{}{}", REDIS_2FA_SETUP_PREFIX, user_id);
    let setup_data = serde_json::json!({
        "secret": Option::<String>::None,
        "method": "email",
        "backup_codes": &backup_codes,
        "created_at": Utc::now().to_rfc3339(),
    });

    let mut redis = state.redis.clone();
    let _: () = redis
        .set_ex(&redis_key, setup_data.to_string(), SETUP_EXPIRY_SECONDS)
        .await
        .map_err(|e| {
            (
                StatusCode::INTERNAL_SERVER_ERROR,
                Json(ErrorResponse {
                    error: "redis_error".to_string(),
                    message: format!("Failed to store setup data: {}", e),
                }),
            )
        })?;

    // Send verification code via email (simulated)
    let code = generate_6_digit_code();
    let code_redis_key = format!("{}{}", REDIS_2FA_CODE_PREFIX, user_id);
    
    let _: () = redis
        .set_ex(&code_redis_key, &code, CODE_EXPIRY_SECONDS)
        .await
        .map_err(|e| {
            (
                StatusCode::INTERNAL_SERVER_ERROR,
                Json(ErrorResponse {
                    error: "redis_error".to_string(),
                    message: format!("Failed to store verification code: {}", e),
                }),
            )
        })?;

    tracing::info!("2FA setup code for {}: {}", email, code);

    // Log security event
    log_security_event(&state, user_id, "2fa_setup_initiated", Some("email"), None).await;

    Ok(Json(Setup2faResponse {
        method: "email".to_string(),
        secret: String::new(),
        qr_code_url: String::new(),
        manual_entry_key: String::new(),
        backup_codes,
        message: format!("A verification code has been sent to {}. Please enter the code to complete setup.", email),
    }))
}

/// Setup 2FA with SMS
pub async fn setup_2fa_sms(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
) -> Result<Json<Setup2faResponse>, (StatusCode, Json<ErrorResponse>)> {
    let user_id = Uuid::parse_str(&auth.user_id)
        .map_err(|_| {
            (
                StatusCode::BAD_REQUEST,
                Json(ErrorResponse {
                    error: "invalid_user_id".to_string(),
                    message: "Invalid user ID format".to_string(),
                }),
            )
        })?;

    // Get user phone (from users table or related staff/student record)
    let phone: Option<String> = sqlx::query_scalar(
        "SELECT phone FROM users WHERE id = $1"
    )
    .bind(user_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|e| {
        (
            StatusCode::INTERNAL_SERVER_ERROR,
            Json(ErrorResponse {
                error: "database_error".to_string(),
                message: format!("Failed to get user phone: {}", e),
            }),
        )
    })?;

    let phone = phone.ok_or_else(|| {
        (
            StatusCode::BAD_REQUEST,
            Json(ErrorResponse {
                error: "no_phone".to_string(),
                message: "No phone number associated with this account".to_string(),
            }),
        )
    })?;

    // Generate backup codes
    let backup_codes = generate_backup_codes_list();

    // Store in Redis temporarily
    let redis_key = format!("{}{}", REDIS_2FA_SETUP_PREFIX, user_id);
    let setup_data = serde_json::json!({
        "secret": Option::<String>::None,
        "method": "sms",
        "backup_codes": &backup_codes,
        "created_at": Utc::now().to_rfc3339(),
    });

    let mut redis = state.redis.clone();
    let _: () = redis
        .set_ex(&redis_key, setup_data.to_string(), SETUP_EXPIRY_SECONDS)
        .await
        .map_err(|e| {
            (
                StatusCode::INTERNAL_SERVER_ERROR,
                Json(ErrorResponse {
                    error: "redis_error".to_string(),
                    message: format!("Failed to store setup data: {}", e),
                }),
            )
        })?;

    // Send verification code via SMS (simulated)
    let code = generate_6_digit_code();
    let code_redis_key = format!("{}{}", REDIS_2FA_CODE_PREFIX, user_id);
    
    let _: () = redis
        .set_ex(&code_redis_key, &code, CODE_EXPIRY_SECONDS)
        .await
        .map_err(|e| {
            (
                StatusCode::INTERNAL_SERVER_ERROR,
                Json(ErrorResponse {
                    error: "redis_error".to_string(),
                    message: format!("Failed to store verification code: {}", e),
                }),
            )
        })?;

    tracing::info!("SMS 2FA setup code for {}: {}", phone, code);

    // Log security event
    log_security_event(&state, user_id, "2fa_setup_initiated", Some("sms"), None).await;

    Ok(Json(Setup2faResponse {
        method: "sms".to_string(),
        secret: String::new(),
        qr_code_url: String::new(),
        manual_entry_key: String::new(),
        backup_codes,
        message: format!("A verification code has been sent to {}. Please enter the code to complete setup.", phone),
    }))
}

// ==================== VERIFY SETUP CODE ====================

/// Verify Setup Code and enable 2FA
pub async fn verify_setup_code(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(req): Json<VerifySetupRequest>,
) -> Result<Json<VerifySetupResponse>, (StatusCode, Json<ErrorResponse>)> {
    req.validate().map_err(|e| {
        (
            StatusCode::BAD_REQUEST,
            Json(ErrorResponse {
                error: "validation_error".to_string(),
                message: format!("Validation error: {}", e),
            }),
        )
    })?;

    let user_id = Uuid::parse_str(&auth.user_id)
        .map_err(|_| {
            (
                StatusCode::BAD_REQUEST,
                Json(ErrorResponse {
                    error: "invalid_user_id".to_string(),
                    message: "Invalid user ID format".to_string(),
                }),
            )
        })?;

    // Get temporary setup data from Redis
    let redis_key = format!("{}{}", REDIS_2FA_SETUP_PREFIX, user_id);
    let mut redis = state.redis.clone();
    
    let setup_data_str: Option<String> = redis
        .get(&redis_key)
        .await
        .map_err(|e| {
            (
                StatusCode::INTERNAL_SERVER_ERROR,
                Json(ErrorResponse {
                    error: "redis_error".to_string(),
                    message: format!("Failed to retrieve setup data: {}", e),
                }),
            )
        })?;

    let setup_data_str = setup_data_str.ok_or_else(|| {
        (
            StatusCode::BAD_REQUEST,
            Json(ErrorResponse {
                error: "setup_expired".to_string(),
                message: "Setup session expired or not found. Please start setup again.".to_string(),
            }),
        )
    })?;

    let setup_data: serde_json::Value = serde_json::from_str(&setup_data_str)
        .map_err(|e| {
            (
                StatusCode::INTERNAL_SERVER_ERROR,
                Json(ErrorResponse {
                    error: "parse_error".to_string(),
                    message: format!("Failed to parse setup data: {}", e),
                }),
            )
        })?;

    let method = setup_data["method"].as_str().unwrap_or("app");
    let verified = match method {
        "app" => {
            // Verify TOTP code
            let secret = setup_data["secret"].as_str().ok_or_else(|| {
                (
                    StatusCode::INTERNAL_SERVER_ERROR,
                    Json(ErrorResponse {
                        error: "missing_secret".to_string(),
                        message: "TOTP secret not found in setup data".to_string(),
                    }),
                )
            })?;
            verify_totp_code(secret, &req.code)?
        }
        "email" | "sms" => {
            // Verify email/SMS code from Redis
            let code_key = format!("{}{}", REDIS_2FA_CODE_PREFIX, user_id);
            let stored_code: Option<String> = redis
                .get(&code_key)
                .await
                .map_err(|e| {
                    (
                        StatusCode::INTERNAL_SERVER_ERROR,
                        Json(ErrorResponse {
                            error: "redis_error".to_string(),
                            message: format!("Failed to retrieve verification code: {}", e),
                        }),
                    )
                })?;
            
            match stored_code {
                Some(code) => code == req.code,
                None => false,
            }
        }
        _ => false,
    };

    if !verified {
        // Log failed attempt
        log_security_event(&state, user_id, "2fa_setup_verification_failed", Some(method), None).await;
        
        return Err((
            StatusCode::UNAUTHORIZED,
            Json(ErrorResponse {
                error: "invalid_code".to_string(),
                message: "Invalid verification code".to_string(),
            }),
        ));
    }

    // Get backup codes from setup data
    let backup_codes: Vec<String> = setup_data["backup_codes"]
        .as_array()
        .map(|arr| {
            arr.iter()
                .filter_map(|v| v.as_str().map(|s| s.to_string()))
                .collect()
        })
        .unwrap_or_default();

    // Hash and store backup codes
    store_backup_codes(&state, user_id, &backup_codes).await.map_err(|e| {
        (
            StatusCode::INTERNAL_SERVER_ERROR,
            Json(ErrorResponse {
                error: "backup_code_error".to_string(),
                message: format!("Failed to store backup codes: {}", e),
            }),
        )
    })?;

    // Store 2FA settings in database
    let secret = setup_data["secret"].as_str();
    let encrypted_secret = secret.map(|s| encrypt_secret(s));

    sqlx::query(r#"
        INSERT INTO user_2fa_settings (id, user_id, is_enabled, method, secret, verified_at, created_at)
        VALUES ($1, $2, true, $3, $4, NOW(), NOW())
        ON CONFLICT (user_id) DO UPDATE SET
            is_enabled = true,
            method = $3,
            secret = $4,
            verified_at = NOW()
        "#)
    .bind(Uuid::new_v4())
    .bind(user_id)
    .bind(method)
    .bind(encrypted_secret)
    .execute(&state.db)
    .await
    .map_err(|e| {
        (
            StatusCode::INTERNAL_SERVER_ERROR,
            Json(ErrorResponse {
                error: "database_error".to_string(),
                message: format!("Failed to store 2FA settings: {}", e),
            }),
        )
    })?;

    // Update user's mfa_enabled flag
    sqlx::query("UPDATE users SET mfa_enabled = true WHERE id = $1")
        .bind(user_id)
        .execute(&state.db)
        .await
        .map_err(|e| {
            (
                StatusCode::INTERNAL_SERVER_ERROR,
                Json(ErrorResponse {
                    error: "database_error".to_string(),
                    message: format!("Failed to update user: {}", e),
                }),
            )
        })?;

    // Clear Redis temp data
    let _: () = redis
        .del(&redis_key)
        .await
        .map_err(|e| {
            (
                StatusCode::INTERNAL_SERVER_ERROR,
                Json(ErrorResponse {
                    error: "redis_error".to_string(),
                    message: format!("Failed to clear Redis data: {}", e),
                }),
            )
        })?;
    
    // Also clear verification code if it was email/SMS
    if method != "app" {
        let code_key = format!("{}{}", REDIS_2FA_CODE_PREFIX, user_id);
        let _: () = redis
            .del(&code_key)
            .await
            .map_err(|e| {
                (
                    StatusCode::INTERNAL_SERVER_ERROR,
                    Json(ErrorResponse {
                        error: "redis_error".to_string(),
                        message: format!("Failed to clear verification code: {}", e),
                    }),
                )
            })?;
    }

    // Log security event
    log_security_event(&state, user_id, "2fa_setup_completed", Some(method), None).await;

    Ok(Json(VerifySetupResponse {
        verified: true,
        message: "2FA has been successfully enabled".to_string(),
    }))
}

// ==================== ENABLE/DISABLE 2FA ====================

#[derive(Debug, Deserialize, Validate)]
pub struct Disable2faRequest {
    #[validate(length(min = 4, max = 10))]
    pub code: String,
    #[validate(length(min = 8))]
    pub password: Option<String>,
}

/// Enable 2FA (alias for users who already have settings but disabled)
pub async fn enable_2fa(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
) -> Result<Json<SuccessResponse>, (StatusCode, Json<ErrorResponse>)> {
    let user_id = Uuid::parse_str(&auth.user_id)
        .map_err(|_| {
            (
                StatusCode::BAD_REQUEST,
                Json(ErrorResponse {
                    error: "invalid_user_id".to_string(),
                    message: "Invalid user ID format".to_string(),
                }),
            )
        })?;

    // Check if settings exist but not enabled
    let settings = sqlx::query_as::<_, User2faSetting>("SELECT * FROM user_2fa_settings WHERE user_id = $1")
    .bind(user_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|e| {
        (
            StatusCode::INTERNAL_SERVER_ERROR,
            Json(ErrorResponse {
                error: "database_error".to_string(),
                message: format!("Database error: {}", e),
            }),
        )
    })?;

    match settings {
        Some(s) if !s.is_enabled => {
            // Re-enable 2FA
            sqlx::query(
                "UPDATE user_2fa_settings SET is_enabled = true WHERE user_id = $1"
            )
            .bind(user_id)
            .execute(&state.db)
            .await
            .map_err(|e| {
                (
                    StatusCode::INTERNAL_SERVER_ERROR,
                    Json(ErrorResponse {
                        error: "database_error".to_string(),
                        message: format!("Failed to enable 2FA: {}", e),
                    }),
                )
            })?;

            // Update user's mfa_enabled flag
            sqlx::query("UPDATE users SET mfa_enabled = true WHERE id = $1")
                .bind(user_id)
                .execute(&state.db)
                .await
                .map_err(|e| {
                    (
                        StatusCode::INTERNAL_SERVER_ERROR,
                        Json(ErrorResponse {
                            error: "database_error".to_string(),
                            message: format!("Failed to enable 2FA: {}", e),
                        }),
                    )
                })?;

            log_security_event(&state, user_id, "2fa_re_enabled", Some(&s.method), None).await;

            Ok(Json(SuccessResponse {
                success: true,
                message: "2FA has been re-enabled".to_string(),
            }))
        }
        Some(s) if s.is_enabled => Err((
            StatusCode::CONFLICT,
            Json(ErrorResponse {
                error: "already_enabled".to_string(),
                message: "2FA is already enabled".to_string(),
            }),
        )),
        _ => Err((
            StatusCode::BAD_REQUEST,
            Json(ErrorResponse {
                error: "not_configured".to_string(),
                message: "2FA is not configured. Please run setup first.".to_string(),
            }),
        )),
    }
}

/// Disable 2FA
pub async fn disable_2fa(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(req): Json<Disable2faRequest>,
) -> Result<Json<SuccessResponse>, (StatusCode, Json<ErrorResponse>)> {
    req.validate().map_err(|e| {
        (
            StatusCode::BAD_REQUEST,
            Json(ErrorResponse {
                error: "validation_error".to_string(),
                message: format!("Validation error: {}", e),
            }),
        )
    })?;

    let user_id = Uuid::parse_str(&auth.user_id)
        .map_err(|_| {
            (
                StatusCode::BAD_REQUEST,
                Json(ErrorResponse {
                    error: "invalid_user_id".to_string(),
                    message: "Invalid user ID format".to_string(),
                }),
            )
        })?;

    // If password provided, verify it first
    if let Some(password) = &req.password {
        let password_hash: String = sqlx::query_scalar("SELECT password_hash FROM users WHERE id = $1")
            .bind(user_id)
            .fetch_one(&state.db)
            .await
            .map_err(|e| {
                (
                    StatusCode::INTERNAL_SERVER_ERROR,
                    Json(ErrorResponse {
                        error: "database_error".to_string(),
                        message: format!("Failed to get password hash: {}", e),
                    }),
                )
            })?;

        let parsed_hash = argon2::password_hash::PasswordHash::new(&password_hash)
            .map_err(|_| {
                (
                    StatusCode::INTERNAL_SERVER_ERROR,
                    Json(ErrorResponse {
                        error: "password_error".to_string(),
                        message: "Failed to parse password hash".to_string(),
                    }),
                )
            })?;

        argon2::password_hash::PasswordVerifier::verify_password(
            &argon2::Argon2::default(),
            password.as_bytes(),
            &parsed_hash,
        )
        .map_err(|_| {
            (
                StatusCode::UNAUTHORIZED,
                Json(ErrorResponse {
                    error: "invalid_password".to_string(),
                    message: "Invalid password".to_string(),
                }),
            )
        })?;
    } else {
        // Verify TOTP code
        let valid = verify_2fa_code(&state, user_id, &req.code)
            .await
            .map_err(|e| {
                (
                    e,
                    Json(ErrorResponse {
                        error: "verification_failed".to_string(),
                        message: "Failed to verify 2FA code".to_string(),
                    }),
                )
            })?;

        if !valid {
            log_security_event(&state, user_id, "2fa_disable_verification_failed", None, None).await;
            
            return Err((
                StatusCode::UNAUTHORIZED,
                Json(ErrorResponse {
                    error: "invalid_code".to_string(),
                    message: "Invalid 2FA code".to_string(),
                }),
            ));
        }
    }

    // Delete 2FA settings
    sqlx::query("DELETE FROM user_2fa_settings WHERE user_id = $1")
        .bind(user_id)
        .execute(&state.db)
        .await
        .map_err(|e| {
            (
                StatusCode::INTERNAL_SERVER_ERROR,
                Json(ErrorResponse {
                    error: "database_error".to_string(),
                    message: format!("Failed to disable 2FA: {}", e),
                }),
            )
        })?;

    // Delete backup codes
    sqlx::query("DELETE FROM user_2fa_backup_codes WHERE user_id = $1")
        .bind(user_id)
        .execute(&state.db)
        .await
        .ok();

    // Revoke all trusted devices
    sqlx::query("UPDATE trusted_devices SET is_revoked = true, revoked_at = NOW() WHERE user_id = $1")
        .bind(user_id)
        .execute(&state.db)
        .await
        .ok();

    // Update user's mfa_enabled flag
    sqlx::query("UPDATE users SET mfa_enabled = false WHERE id = $1")
        .bind(user_id)
        .execute(&state.db)
        .await
        .map_err(|e| {
            (
                StatusCode::INTERNAL_SERVER_ERROR,
                Json(ErrorResponse {
                    error: "database_error".to_string(),
                    message: format!("Failed to update user: {}", e),
                }),
            )
        })?;

    // Log security event
    log_security_event(&state, user_id, "2fa_disabled", None, None).await;

    Ok(Json(SuccessResponse {
        success: true,
        message: "2FA has been disabled".to_string(),
    }))
}

// ==================== BACKUP CODES ====================

#[derive(Debug, Serialize)]
pub struct BackupCodesResponse {
    pub codes: Vec<String>,
    pub message: String,
    pub viewed_at: DateTime<Utc>,
}

/// Generate Backup Codes
pub async fn generate_backup_codes(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
) -> Result<Json<BackupCodesResponse>, (StatusCode, Json<ErrorResponse>)> {
    let user_id = Uuid::parse_str(&auth.user_id)
        .map_err(|_| {
            (
                StatusCode::BAD_REQUEST,
                Json(ErrorResponse {
                    error: "invalid_user_id".to_string(),
                    message: "Invalid user ID format".to_string(),
                }),
            )
        })?;

    // Verify 2FA is set up
    let settings = sqlx::query_as::<_, User2faSetting>("SELECT * FROM user_2fa_settings WHERE user_id = $1")
    .bind(user_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|e| {
        (
            StatusCode::INTERNAL_SERVER_ERROR,
            Json(ErrorResponse {
                error: "database_error".to_string(),
                message: format!("Database error: {}", e),
            }),
        )
    })?;

    let settings = settings.ok_or_else(|| {
        (
            StatusCode::BAD_REQUEST,
            Json(ErrorResponse {
                error: "not_configured".to_string(),
                message: "2FA is not configured".to_string(),
            }),
        )
    })?;

    if !settings.is_enabled {
        return Err((
            StatusCode::BAD_REQUEST,
            Json(ErrorResponse {
                error: "not_enabled".to_string(),
                message: "2FA is not enabled".to_string(),
            }),
        ));
    }

    // Delete old backup codes
    sqlx::query("DELETE FROM user_2fa_backup_codes WHERE user_id = $1")
        .bind(user_id)
        .execute(&state.db)
        .await
        .map_err(|e| {
            (
                StatusCode::INTERNAL_SERVER_ERROR,
                Json(ErrorResponse {
                    error: "database_error".to_string(),
                    message: format!("Failed to delete old backup codes: {}", e),
                }),
            )
        })?;

    // Generate new backup codes
    let codes = generate_backup_codes_list();
    
    // Hash and store backup codes
    store_backup_codes(&state, user_id, &codes).await.map_err(|e| {
        (
            StatusCode::INTERNAL_SERVER_ERROR,
            Json(ErrorResponse {
                error: "backup_code_error".to_string(),
                message: format!("Failed to store backup codes: {}", e),
            }),
        )
    })?;

    // Update backup_codes_viewed timestamp
    let viewed_at = Utc::now();
    sqlx::query(
        "UPDATE user_2fa_settings SET backup_codes = $2 WHERE user_id = $1"
    )
    .bind(user_id)
    .bind(viewed_at.to_rfc3339())
    .execute(&state.db)
    .await
    .map_err(|e| {
        (
            StatusCode::INTERNAL_SERVER_ERROR,
            Json(ErrorResponse {
                error: "database_error".to_string(),
                message: format!("Failed to update settings: {}", e),
            }),
        )
    })?;

    // Log security event
    log_security_event(&state, user_id, "backup_codes_regenerated", None, None).await;

    Ok(Json(BackupCodesResponse {
        codes,
        message: "Save these backup codes in a secure location. They will not be shown again.".to_string(),
        viewed_at,
    }))
}

// ==================== VERIFY 2FA CODE ====================

/// Verify 2FA Code (internal helper, also used for login)
pub async fn verify_2fa_code(
    state: &AppState,
    user_id: Uuid,
    code: &str,
) -> Result<bool, StatusCode> {
    // First try to verify as TOTP/app code
    let settings = sqlx::query_as::<_, User2faSetting>("SELECT * FROM user_2fa_settings WHERE user_id = $1 AND is_enabled = true")
    .bind(user_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    if let Some(s) = settings {
        // Try TOTP verification for app-based 2FA
        if s.method == "app" {
            if let Some(encrypted_secret) = s.secret {
                let secret = decrypt_secret(&encrypted_secret);
                if let Ok(valid) = verify_totp_code(&secret, code) {
                    if valid {
                        log_security_event(state, user_id, "2fa_verification_success", Some("totp"), None).await;
                        return Ok(true);
                    }
                }
            }
        }

        // Try backup code verification
        if verify_backup_code_internal(state, user_id, code).await? {
            log_security_event(state, user_id, "2fa_verification_success", Some("backup_code"), None).await;
            return Ok(true);
        }

        // Log failed attempt
        log_security_event(state, user_id, "2fa_verification_failed", Some(&s.method), None).await;
    }

    Ok(false)
}

// ==================== TRUSTED DEVICES ====================

#[derive(Debug, Serialize, FromRow)]
pub struct TrustedDevice {
    pub id: Uuid,
    pub device_name: String,
    pub ip_address: Option<String>,
    pub last_used_at: DateTime<Utc>,
    pub created_at: DateTime<Utc>,
    pub expires_at: DateTime<Utc>,
}

/// List Trusted Devices
pub async fn list_trusted_devices(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
) -> Result<Json<Vec<TrustedDevice>>, (StatusCode, Json<ErrorResponse>)> {
    let user_id = Uuid::parse_str(&auth.user_id)
        .map_err(|_| {
            (
                StatusCode::BAD_REQUEST,
                Json(ErrorResponse {
                    error: "invalid_user_id".to_string(),
                    message: "Invalid user ID format".to_string(),
                }),
            )
        })?;

    let devices = sqlx::query_as::<_, TrustedDevice>(
        r#"
        SELECT 
            id,
            device_name,
            ip_address,
            last_used_at,
            created_at,
            expires_at
        FROM trusted_devices 
        WHERE user_id = $1 AND is_revoked = FALSE AND expires_at > NOW()
        ORDER BY last_used_at DESC
        "#
    )
    .bind(user_id)
    .fetch_all(&state.db)
    .await
    .map_err(|e| {
        (
            StatusCode::INTERNAL_SERVER_ERROR,
            Json(ErrorResponse {
                error: "database_error".to_string(),
                message: format!("Failed to fetch trusted devices: {}", e),
            }),
        )
    })?;

    Ok(Json(devices))
}

/// Revoke Trusted Device
pub async fn revoke_trusted_device(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(device_id): Path<Uuid>,
) -> Result<Json<SuccessResponse>, (StatusCode, Json<ErrorResponse>)> {
    let user_id = Uuid::parse_str(&auth.user_id)
        .map_err(|_| {
            (
                StatusCode::BAD_REQUEST,
                Json(ErrorResponse {
                    error: "invalid_user_id".to_string(),
                    message: "Invalid user ID format".to_string(),
                }),
            )
        })?;

    let result = sqlx::query(
        "UPDATE trusted_devices SET is_revoked = true, revoked_at = NOW() 
         WHERE id = $1 AND user_id = $2"
    )
    .bind(device_id)
    .bind(user_id)
    .execute(&state.db)
    .await
    .map_err(|e| {
        (
            StatusCode::INTERNAL_SERVER_ERROR,
            Json(ErrorResponse {
                error: "database_error".to_string(),
                message: format!("Failed to revoke device: {}", e),
            }),
        )
    })?;

    if result.rows_affected() == 0 {
        return Err((
            StatusCode::NOT_FOUND,
            Json(ErrorResponse {
                error: "not_found".to_string(),
                message: "Device not found or already revoked".to_string(),
            }),
        ));
    }

    // Log security event
    log_security_event(&state, user_id, "trusted_device_revoked", None, Some(&device_id.to_string())).await;

    Ok(Json(SuccessResponse {
        success: true,
        message: "Device has been revoked".to_string(),
    }))
}

// ==================== RESEND 2FA CODE ====================

#[derive(Debug, Serialize)]
pub struct ResendCodeResponse {
    pub message: String,
    pub method: String,
}

/// Resend 2FA Code (for email/SMS methods)
pub async fn resend_2fa_code(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
) -> Result<Json<ResendCodeResponse>, (StatusCode, Json<ErrorResponse>)> {
    let user_id = Uuid::parse_str(&auth.user_id)
        .map_err(|_| {
            (
                StatusCode::BAD_REQUEST,
                Json(ErrorResponse {
                    error: "invalid_user_id".to_string(),
                    message: "Invalid user ID format".to_string(),
                }),
            )
        })?;

    let settings = sqlx::query_as::<_, User2faSetting>("SELECT * FROM user_2fa_settings WHERE user_id = $1 AND is_enabled = true")
    .bind(user_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|e| {
        (
            StatusCode::INTERNAL_SERVER_ERROR,
            Json(ErrorResponse {
                error: "database_error".to_string(),
                message: format!("Database error: {}", e),
            }),
        )
    })?;

    let settings = settings.ok_or_else(|| {
        (
            StatusCode::BAD_REQUEST,
            Json(ErrorResponse {
                error: "not_enabled".to_string(),
                message: "2FA is not enabled".to_string(),
            }),
        )
    })?;

    if settings.method != "email" && settings.method != "sms" {
        return Err((
            StatusCode::BAD_REQUEST,
            Json(ErrorResponse {
                error: "invalid_method".to_string(),
                message: "Resend is only available for email or SMS 2FA".to_string(),
            }),
        ));
    }

    // Generate new code
    let code = generate_6_digit_code();
    let code_redis_key = format!("{}{}", REDIS_2FA_CODE_PREFIX, user_id);
    
    let mut redis = state.redis.clone();
    let _: () = redis
        .set_ex(&code_redis_key, &code, CODE_EXPIRY_SECONDS)
        .await
        .map_err(|e| {
            (
                StatusCode::INTERNAL_SERVER_ERROR,
                Json(ErrorResponse {
                    error: "redis_error".to_string(),
                    message: format!("Failed to store verification code: {}", e),
                }),
            )
        })?;

    // Send code via appropriate channel (simulated)
    match settings.method.as_str() {
        "email" => {
            let email: String = sqlx::query_scalar("SELECT email FROM users WHERE id = $1")
                .bind(user_id)
                .fetch_one(&state.db)
                .await
                .map_err(|e| {
                    (
                        StatusCode::INTERNAL_SERVER_ERROR,
                        Json(ErrorResponse {
                            error: "database_error".to_string(),
                            message: format!("Failed to get user email: {}", e),
                        }),
                    )
                })?;
            tracing::info!("2FA code resent to email {}: {}", email, code);
        }
        "sms" => {
            tracing::info!("2FA code resent via SMS to user {}: {}", user_id, code);
        }
        _ => {}
    }

    // Log security event
    log_security_event(&state, user_id, "2fa_code_resent", Some(&settings.method), None).await;

    Ok(Json(ResendCodeResponse {
        message: "Verification code has been resent".to_string(),
        method: settings.method,
    }))
}

// ==================== LOGIN 2FA VERIFICATION ====================

#[derive(Debug, Deserialize)]
pub struct Login2FARequest {
    pub user_id: String,
    pub code: String,
    #[serde(default)]
    pub trust_device: bool,
    pub device_name: Option<String>,
    pub device_fingerprint: Option<String>,
    pub ip_address: Option<String>,
    pub user_agent: Option<String>,
}

#[derive(Debug, Serialize)]
pub struct Login2FAResponse {
    pub verified: bool,
    pub token: Option<String>,
    pub requires_backup_code: bool,
    pub message: String,
}

/// Verify 2FA During Login
pub async fn verify_2fa_login(
    State(state): State<Arc<AppState>>,
    Json(req): Json<Login2FARequest>,
) -> Result<Json<Login2FAResponse>, (StatusCode, Json<ErrorResponse>)> {
    let user_id = Uuid::parse_str(&req.user_id)
        .map_err(|_| {
            (
                StatusCode::BAD_REQUEST,
                Json(ErrorResponse {
                    error: "invalid_user_id".to_string(),
                    message: "Invalid user ID format".to_string(),
                }),
            )
        })?;

    // Try to verify as TOTP/App code
    let valid = verify_2fa_code(&state, user_id, &req.code)
        .await
        .map_err(|_| {
            (
                StatusCode::INTERNAL_SERVER_ERROR,
                Json(ErrorResponse {
                    error: "verification_error".to_string(),
                    message: "Failed to verify 2FA code".to_string(),
                }),
            )
        })?;

    if valid {
        // If device trust requested, add to trusted devices
        if req.trust_device {
            if let (Some(device_name), Some(fingerprint)) = (req.device_name, req.device_fingerprint) {
                add_trusted_device(
                    &state,
                    user_id,
                    &device_name,
                    &fingerprint,
                    req.ip_address.as_deref(),
                    req.user_agent.as_deref(),
                )
                .await
                .ok();
            }
        }

        return Ok(Json(Login2FAResponse {
            verified: true,
            token: Some("jwt_token_placeholder".to_string()), // Actual JWT generation happens in auth handler
            requires_backup_code: false,
            message: "2FA verification successful".to_string(),
        }));
    }

    Ok(Json(Login2FAResponse {
        verified: false,
        token: None,
        requires_backup_code: false,
        message: "Invalid 2FA code".to_string(),
    }))
}

// ==================== HELPER FUNCTIONS ====================

/// Generate a list of random backup codes
fn generate_backup_codes_list() -> Vec<String> {
    let mut rng = rand::thread_rng();
    let mut codes = Vec::with_capacity(BACKUP_CODE_COUNT);
    
    for _ in 0..BACKUP_CODE_COUNT {
        // Format: XXXX-XXXX-XXXX
        let parts: Vec<String> = (0..3)
            .map(|_| format!("{:04X}", rand::Rng::r#gen::<u32>(&mut rng) % 0x10000u32))
            .collect();
        codes.push(parts.join("-"));
    }
    
    codes
}

/// Generate a random 6-digit code
fn generate_6_digit_code() -> String {
    let mut rng = rand::thread_rng();
    format!("{:06}", rand::Rng::r#gen::<u32>(&mut rng) % 1_000_000)
}

/// Hash a backup code using Argon2
fn hash_backup_code(code: &str) -> String {
    let salt = SaltString::generate(&mut OsRng);
    let argon2 = Argon2::default();
    
    argon2
        .hash_password(code.as_bytes(), &salt)
        .map(|h| h.to_string())
        .unwrap_or_else(|_| {
            // Fallback to simple hashing if Argon2 fails
            use std::collections::hash_map::DefaultHasher;
            use std::hash::{Hash, Hasher};
            
            let mut hasher = DefaultHasher::new();
            code.hash(&mut hasher);
            format!("{:x}", hasher.finish())
        })
}

/// Store backup codes in database
async fn store_backup_codes(
    state: &AppState,
    user_id: Uuid,
    codes: &[String],
) -> Result<(), sqlx::Error> {
    let expires_at = Utc::now() + Duration::days(365);

    for code in codes {
        let hashed = hash_backup_code(code);
        
        sqlx::query("INSERT INTO user_2fa_backup_codes (id, user_id, code_hash, expires_at) VALUES ($1, $2, $3, $4)")
        .bind(Uuid::new_v4())
        .bind(user_id)
        .bind(&hashed)
        .bind(expires_at)
        .execute(&state.db)
        .await?;
    }

    Ok(())
}

/// Verify a backup code
async fn verify_backup_code_internal(
    state: &AppState,
    user_id: Uuid,
    code: &str,
) -> Result<bool, StatusCode> {
    let hashed = hash_backup_code(code);

    // Find and mark the used backup code
    let updated: Option<Uuid> = sqlx::query_scalar(
        "UPDATE user_2fa_backup_codes 
         SET is_used = true, used_at = NOW() 
         WHERE user_id = $1 AND code_hash = $2 AND is_used = false AND expires_at > NOW()
         RETURNING id",
    )
    .bind(user_id)
    .bind(&hashed)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(updated.is_some())
}

/// Verify TOTP code
fn verify_totp_code(secret: &str, code: &str) -> Result<bool, (StatusCode, Json<ErrorResponse>)> {
    let secret_bytes = Secret::Encoded(secret.to_string())
        .to_bytes()
        .map_err(|_| {
            (
                StatusCode::INTERNAL_SERVER_ERROR,
                Json(ErrorResponse {
                    error: "secret_error".to_string(),
                    message: "Failed to decode TOTP secret".to_string(),
                }),
            )
        })?;

    let totp = TOTP::new(
        Algorithm::SHA1,
        TOTP_DIGITS,
        1, // skew
        TOTP_PERIOD,
        secret_bytes,
        None, // issuer not needed for verification
        String::new(), // account_name not needed for verification
    )
    .map_err(|_| {
        (
            StatusCode::INTERNAL_SERVER_ERROR,
            Json(ErrorResponse {
                error: "totp_error".to_string(),
                message: "Failed to create TOTP verifier".to_string(),
            }),
        )
    })?;

    Ok(totp.check(code, std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).unwrap_or_default().as_secs()))
}

/// Encrypt TOTP secret (simple XOR with env key - in production, use proper encryption)
fn encrypt_secret(secret: &str) -> String {
    // In production, use AES-GCM or similar with key from environment
    // This is a placeholder implementation
    let key = std::env::var("TOTP_ENCRYPTION_KEY").unwrap_or_else(|_| "default_key_32_bytes_long!!!!!".to_string());
    let encrypted: Vec<u8> = secret
        .bytes()
        .zip(key.bytes().cycle())
        .map(|(a, b)| a ^ b)
        .collect();
    base64::encode(&encrypted)
}

/// Decrypt TOTP secret
fn decrypt_secret(encrypted: &str) -> String {
    let key = std::env::var("TOTP_ENCRYPTION_KEY").unwrap_or_else(|_| "default_key_32_bytes_long!!!!!".to_string());
    let decoded = base64::decode(encrypted).unwrap_or_default();
    let decrypted: Vec<u8> = decoded
        .iter()
        .zip(key.bytes().cycle())
        .map(|(a, b)| *a ^ b)
        .collect();
    String::from_utf8(decrypted).unwrap_or_default()
}

/// Add a trusted device
async fn add_trusted_device(
    state: &AppState,
    user_id: Uuid,
    device_name: &str,
    fingerprint: &str,
    ip_address: Option<&str>,
    user_agent: Option<&str>,
) -> Result<(), sqlx::Error> {
    let expires_at = Utc::now() + Duration::days(TRUSTED_DEVICE_DAYS);
    
    let ip: Option<std::net::IpAddr> = ip_address.and_then(|ip| ip.parse().ok());

    sqlx::query(r#"
        INSERT INTO trusted_devices (id, user_id, device_name, device_fingerprint, ip_address, user_agent, expires_at)
        VALUES ($1, $2, $3, $4, $5, $6, $7)
        ON CONFLICT (user_id, device_fingerprint) DO UPDATE SET
            device_name = $3,
            ip_address = $5,
            user_agent = $6,
            expires_at = $7,
            is_revoked = FALSE,
            revoked_at = NULL,
            last_used_at = NOW()
        "#)
    .bind(Uuid::new_v4())
    .bind(user_id)
    .bind(device_name)
    .bind(fingerprint)
    .bind(ip)
    .bind(user_agent)
    .bind(expires_at)
    .execute(&state.db)
    .await?;

    Ok(())
}

/// Log security event
async fn log_security_event(
    state: &AppState,
    user_id: Uuid,
    event_type: &str,
    method: Option<&str>,
    details: Option<&str>,
) {
    let _ = sqlx::query(
        "INSERT INTO two_factor_attempts (id, user_id, attempt_code, is_successful, created_at) 
         VALUES ($1, $2, $3, $4, NOW())"
    )
    .bind(Uuid::new_v4())
    .bind(user_id)
    .bind(format!("{}:{}:{}", event_type, method.unwrap_or("-"), details.unwrap_or("-")))
    .bind(event_type.contains("success") || event_type.contains("completed"))
    .execute(&state.db)
    .await;
}

// ==================== LEGACY/COMPATIBILITY FUNCTIONS ====================

/// Check if Login Requires 2FA
pub async fn check_2fa_required(
    State(state): State<Arc<AppState>>,
    Path(user_id): Path<Uuid>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let settings = sqlx::query_as::<_, User2faSetting>("SELECT * FROM user_2fa_settings WHERE user_id = $1 AND is_enabled = true")
    .bind(user_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    if let Some(s) = settings {
        Ok(Json(serde_json::json!({
            "required": true,
            "method": s.method
        })))
    } else {
        Ok(Json(serde_json::json!({
            "required": false,
            "method": null
        })))
    }
}

/// Verify Backup Code (legacy endpoint)
pub async fn verify_backup_code(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(req): Json<VerifySetupRequest>,
) -> Result<Json<VerifySetupResponse>, (StatusCode, Json<ErrorResponse>)> {
    let user_id = Uuid::parse_str(&auth.user_id)
        .map_err(|_| {
            (
                StatusCode::BAD_REQUEST,
                Json(ErrorResponse {
                    error: "invalid_user_id".to_string(),
                    message: "Invalid user ID format".to_string(),
                }),
            )
        })?;

    let valid = verify_backup_code_internal(&state, user_id, &req.code)
        .await
        .map_err(|_| {
            (
                StatusCode::INTERNAL_SERVER_ERROR,
                Json(ErrorResponse {
                    error: "verification_error".to_string(),
                    message: "Failed to verify backup code".to_string(),
                }),
            )
        })?;

    if valid {
        Ok(Json(VerifySetupResponse {
            verified: true,
            message: "Backup code accepted".to_string(),
        }))
    } else {
        Err((
            StatusCode::UNAUTHORIZED,
            Json(ErrorResponse {
                error: "invalid_code".to_string(),
                message: "Invalid or already used backup code".to_string(),
            }),
        ))
    }
}

/// Get 2FA Attempts (audit log)
pub async fn get_2fa_attempts(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
) -> Result<Json<Vec<serde_json::Value>>, StatusCode> {
    let user_id = Uuid::parse_str(&auth.user_id).map_err(|_| StatusCode::BAD_REQUEST)?;

    let attempts = sqlx::query_as::<_, (Uuid, Option<String>, bool, DateTime<Utc>)>(
        "SELECT id, attempt_code, is_successful, created_at FROM two_factor_attempts 
         WHERE user_id = $1 ORDER BY created_at DESC LIMIT 50",
    )
    .bind(user_id)
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    let result: Vec<serde_json::Value> = attempts
        .into_iter()
        .map(|(id, code, success, created_at)| {
            serde_json::json!({
                "id": id,
                "attempt_code": code,
                "is_successful": success,
                "created_at": created_at
            })
        })
        .collect();

    Ok(Json(result))
}

// base64 encode/decode helpers for simple encryption
mod base64 {
    pub fn encode(input: &[u8]) -> String {
        const CHARSET: &[u8] = b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
        let mut result = String::new();
        
        for chunk in input.chunks(3) {
            let mut buf = [0u8; 3];
            for (i, &byte) in chunk.iter().enumerate() {
                buf[i] = byte;
            }
            
            let b = ((buf[0] as u32) << 16) | ((buf[1] as u32) << 8) | (buf[2] as u32);
            
            for i in (0..4).rev() {
                let idx = ((b >> (i * 6)) & 0x3F) as usize;
                if chunk.len() * 8 >= (4 - i) * 6 {
                    result.push(CHARSET[idx] as char);
                } else {
                    result.push('=');
                }
            }
        }
        
        result
    }
    
    pub fn decode(input: &str) -> Result<Vec<u8>, ()> {
        let mut result = Vec::new();
        let mut buf = 0u32;
        let mut buf_len = 0;
        
        for c in input.chars() {
            if c == '=' {
                break;
            }
            
            let val = match c {
                'A'..='Z' => c as u8 - b'A',
                'a'..='z' => c as u8 - b'a' + 26,
                '0'..='9' => c as u8 - b'0' + 52,
                '+' => 62,
                '/' => 63,
                _ => return Err(()),
            };
            
            buf = (buf << 6) | val as u32;
            buf_len += 6;
            
            if buf_len >= 8 {
                buf_len -= 8;
                result.push((buf >> buf_len) as u8);
                buf &= (1 << buf_len) - 1;
            }
        }
        
        Ok(result)
    }
}
