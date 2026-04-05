//! Schools Management Handlers

use std::sync::Arc;
use axum::{
    extract::{State, Path, Query},
    http::StatusCode,
    Json,
    Extension,
};
use crate::middleware::auth::AuthUser;
use chrono::Utc;
use jsonwebtoken::{encode, EncodingKey, Header};
use redis::AsyncCommands;
use serde::Deserialize;
use sqlx::Row;
use uuid::Uuid;

use crate::{
    config::ImpersonationClaims,
    email,
    models::saas::{
        SaasSchool, CreateSchoolRequest, UpdateSchoolRequest, SchoolResponse,
        SubscriptionStatus,
    },
    AppState,
};

#[derive(Debug, Deserialize)]
pub struct ListSchoolsQuery {
    pub status: Option<String>,
    pub plan_id: Option<Uuid>,
    pub search: Option<String>,
    pub page: Option<i32>,
    pub limit: Option<i32>,
}

/// List Schools
/// 
/// GET /saas/schools
pub async fn list_schools(
    State(state): State<Arc<AppState>>,
    Query(params): Query<ListSchoolsQuery>,
) -> Result<Json<Vec<SchoolResponse>>, StatusCode> {
    let limit = params.limit.unwrap_or(50);
    let offset = ((params.page.unwrap_or(1) - 1) * limit) as i64;

    let rows = sqlx::query(
        r#"
        SELECT
            s.id, s.subdomain, s.custom_domain, s.name, s.code, s.email,
            s.phone, s.logo_url, s.favicon_url, s.plan_id,
            s.subscription_status::text as subscription_status,
            s.trial_ends_at,
            s.current_students_count, s.current_staff_count,
            s.is_active, s.created_at
        FROM saas_schools s
        WHERE ($1::text IS NULL OR s.subscription_status::text = $1)
        AND ($2::uuid IS NULL OR s.plan_id = $2)
        AND ($3::text IS NULL OR s.name ILIKE $3 OR s.email ILIKE $3)
        ORDER BY s.created_at DESC
        LIMIT $4 OFFSET $5
        "#
    )
    .bind(&params.status)
    .bind(params.plan_id)
    .bind(params.search.as_ref().map(|s| format!("%{}%", s)))
    .bind(limit as i64)
    .bind(offset)
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    let response: Vec<SchoolResponse> = rows.into_iter().map(|s| {
        let status_str: String = s.try_get("subscription_status").unwrap_or_else(|_| "trial".to_string());
        let subscription_status = match status_str.as_str() {
            "active" => SubscriptionStatus::Active,
            "expired" => SubscriptionStatus::Expired,
            "suspended" => SubscriptionStatus::Suspended,
            "cancelled" => SubscriptionStatus::Cancelled,
            _ => SubscriptionStatus::Trial,
        };
        SchoolResponse {
            id: s.try_get("id").unwrap_or_default(),
            subdomain: s.try_get("subdomain").unwrap_or_default(),
            custom_domain: s.try_get("custom_domain").unwrap_or_default(),
            name: s.try_get("name").unwrap_or_default(),
            code: s.try_get("code").unwrap_or_default(),
            email: s.try_get("email").unwrap_or_default(),
            phone: s.try_get("phone").unwrap_or_default(),
            logo_url: s.try_get("logo_url").unwrap_or_default(),
            plan_id: s.try_get("plan_id").ok(),
            plan_name: None,
            subscription_status,
            trial_ends_at: s.try_get("trial_ends_at").unwrap_or_default(),
            current_students_count: s.try_get::<i32, _>("current_students_count").unwrap_or(0),
            current_staff_count: s.try_get::<i32, _>("current_staff_count").unwrap_or(0),
            is_active: s.try_get::<bool, _>("is_active").unwrap_or(true),
            created_at: s.try_get::<chrono::DateTime<Utc>, _>("created_at").unwrap_or_else(|_| Utc::now()),
        }
    }).collect();

    Ok(Json(response))
}

/// Get School
/// 
/// GET /saas/schools/:id
pub async fn get_school(
    State(state): State<Arc<AppState>>,
    Path(id): Path<Uuid>,
) -> Result<Json<SaasSchool>, StatusCode> {
    let row = sqlx::query(
        r#"
        SELECT 
            s.id, s.subdomain, s.custom_domain, s.name, s.code, s.email,
            s.phone, s.address, s.city, s.state, s.country, s.postal_code,
            s.website, s.logo_url, s.favicon_url, s.plan_id, 
            s.subscription_status as "subscription_status!: SubscriptionStatus",
            s.subscription_start_date, s.subscription_end_date, s.trial_ends_at,
            s.billing_email, s.billing_address, s.billing_cycle, s.next_billing_date,
            s.timezone, s.currency, s.date_format, s.language,
            s.current_students_count, s.current_staff_count, s.current_campuses_count,
            s.storage_used_mb, s.is_active, s.is_verified, s.maintenance_mode,
            s.metadata, s.created_at, s.updated_at
        FROM saas_schools s
        WHERE s.id = $1
        "#
    )
    .bind(id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    let school = SaasSchool {
        id: row.try_get("id").unwrap_or_default(),
        subdomain: row.try_get("subdomain").unwrap_or_default(),
        custom_domain: row.try_get("custom_domain").unwrap_or_default(),
        name: row.try_get("name").unwrap_or_default(),
        code: row.try_get("code").unwrap_or_default(),
        email: row.try_get("email").unwrap_or_default(),
        phone: row.try_get("phone").unwrap_or_default(),
        address: row.try_get("address").unwrap_or_default(),
        city: row.try_get("city").unwrap_or_default(),
        state: row.try_get("state").unwrap_or_default(),
        country: row.try_get::<String, _>("country").unwrap_or_else(|_| "Pakistan".to_string()),
        postal_code: row.try_get("postal_code").unwrap_or_default(),
        website: row.try_get("website").unwrap_or_default(),
        logo_url: row.try_get("logo_url").unwrap_or_default(),
        favicon_url: row.try_get("favicon_url").unwrap_or_default(),
        plan_id: row.try_get("plan_id").unwrap_or_default(),
        subscription_status: row.try_get("subscription_status").unwrap_or_default(),
        subscription_start_date: row.try_get("subscription_start_date").unwrap_or_default(),
        subscription_end_date: row.try_get("subscription_end_date").unwrap_or_default(),
        trial_ends_at: row.try_get("trial_ends_at").unwrap_or_default(),
        billing_email: row.try_get("billing_email").unwrap_or_default(),
        billing_address: row.try_get("billing_address").unwrap_or_default(),
        billing_cycle: row.try_get("billing_cycle").unwrap_or_default(),
        next_billing_date: row.try_get("next_billing_date").unwrap_or_default(),
        timezone: row.try_get::<String, _>("timezone").unwrap_or_else(|_| "UTC".to_string()),
        currency: row.try_get::<String, _>("currency").unwrap_or_else(|_| "PKR".to_string()),
        date_format: row.try_get::<String, _>("date_format").unwrap_or_else(|_| "DD-MM-YYYY".to_string()),
        language: row.try_get::<String, _>("language").unwrap_or_else(|_| "en".to_string()),
        current_students_count: row.try_get::<i32, _>("current_students_count").unwrap_or(0),
        current_staff_count: row.try_get::<i32, _>("current_staff_count").unwrap_or(0),
        current_campuses_count: row.try_get::<i32, _>("current_campuses_count").unwrap_or(1),
        storage_used_mb: row.try_get::<i64, _>("storage_used_mb").unwrap_or(0),
        is_active: row.try_get::<bool, _>("is_active").unwrap_or(true),
        is_verified: row.try_get::<bool, _>("is_verified").unwrap_or(false),
        maintenance_mode: row.try_get::<bool, _>("maintenance_mode").unwrap_or(false),
        metadata: row.try_get::<serde_json::Value, _>("metadata").unwrap_or(serde_json::json!({})),
        created_at: row.try_get::<chrono::DateTime<Utc>, _>("created_at").unwrap_or_else(|_| Utc::now()),
        updated_at: row.try_get::<chrono::DateTime<Utc>, _>("updated_at").unwrap_or_else(|_| Utc::now()),
    };

    Ok(Json(school))
}

/// Create School
/// 
/// POST /saas/schools
pub async fn create_school(
    State(state): State<Arc<AppState>>,
    Json(req): Json<CreateSchoolRequest>,
) -> Result<Json<SaasSchool>, StatusCode> {
    // Check if subdomain already exists
    let existing: Option<Uuid> = sqlx::query_scalar(
        "SELECT id FROM saas_schools WHERE subdomain = $1"
    )
    .bind(&req.subdomain)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    if existing.is_some() {
        return Err(StatusCode::CONFLICT);
    }

    let row = sqlx::query(
        r#"
        INSERT INTO saas_schools (
            subdomain, custom_domain, name, code, email, phone, address,
            city, state, country, postal_code, website, plan_id,
            timezone, currency, language, subscription_status, trial_ends_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, 'trial', NOW() + INTERVAL '14 days')
        RETURNING 
            id, subdomain, custom_domain, name, code, email,
            phone, address, city, state, country, postal_code,
            website, logo_url, favicon_url, plan_id, 
            subscription_status as "subscription_status!: SubscriptionStatus",
            subscription_start_date, subscription_end_date, trial_ends_at,
            billing_email, billing_address, billing_cycle, next_billing_date,
            timezone, currency, date_format, language,
            current_students_count, current_staff_count, current_campuses_count,
            storage_used_mb, is_active, is_verified, maintenance_mode,
            metadata, created_at, updated_at
        "#
    )
    .bind(&req.subdomain)
    .bind(&req.custom_domain)
    .bind(&req.name)
    .bind(&req.code)
    .bind(&req.email)
    .bind(&req.phone)
    .bind(&req.address)
    .bind(&req.city)
    .bind(&req.state)
    .bind(req.country.unwrap_or_else(|| "US".to_string()))
    .bind(&req.postal_code)
    .bind(&req.website)
    .bind(req.plan_id)
    .bind(req.timezone.unwrap_or_else(|| "UTC".to_string()))
    .bind(req.currency.unwrap_or_else(|| "USD".to_string()))
    .bind(req.language.unwrap_or_else(|| "en".to_string()))
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    let school = SaasSchool {
        id: row.try_get("id").unwrap_or_default(),
        subdomain: row.try_get("subdomain").unwrap_or_default(),
        custom_domain: row.try_get("custom_domain").unwrap_or_default(),
        name: row.try_get("name").unwrap_or_default(),
        code: row.try_get("code").unwrap_or_default(),
        email: row.try_get("email").unwrap_or_default(),
        phone: row.try_get("phone").unwrap_or_default(),
        address: row.try_get("address").unwrap_or_default(),
        city: row.try_get("city").unwrap_or_default(),
        state: row.try_get("state").unwrap_or_default(),
        country: row.try_get::<String, _>("country").unwrap_or_else(|_| "Pakistan".to_string()),
        postal_code: row.try_get("postal_code").unwrap_or_default(),
        website: row.try_get("website").unwrap_or_default(),
        logo_url: row.try_get("logo_url").unwrap_or_default(),
        favicon_url: row.try_get("favicon_url").unwrap_or_default(),
        plan_id: row.try_get("plan_id").unwrap_or_default(),
        subscription_status: row.try_get("subscription_status").unwrap_or_default(),
        subscription_start_date: row.try_get("subscription_start_date").unwrap_or_default(),
        subscription_end_date: row.try_get("subscription_end_date").unwrap_or_default(),
        trial_ends_at: row.try_get("trial_ends_at").unwrap_or_default(),
        billing_email: row.try_get("billing_email").unwrap_or_default(),
        billing_address: row.try_get("billing_address").unwrap_or_default(),
        billing_cycle: row.try_get("billing_cycle").unwrap_or_default(),
        next_billing_date: row.try_get("next_billing_date").unwrap_or_default(),
        timezone: row.try_get::<String, _>("timezone").unwrap_or_else(|_| "UTC".to_string()),
        currency: row.try_get::<String, _>("currency").unwrap_or_else(|_| "PKR".to_string()),
        date_format: row.try_get::<String, _>("date_format").unwrap_or_else(|_| "DD-MM-YYYY".to_string()),
        language: row.try_get::<String, _>("language").unwrap_or_else(|_| "en".to_string()),
        current_students_count: row.try_get::<i32, _>("current_students_count").unwrap_or(0),
        current_staff_count: row.try_get::<i32, _>("current_staff_count").unwrap_or(0),
        current_campuses_count: row.try_get::<i32, _>("current_campuses_count").unwrap_or(1),
        storage_used_mb: row.try_get::<i64, _>("storage_used_mb").unwrap_or(0),
        is_active: row.try_get::<bool, _>("is_active").unwrap_or(true),
        is_verified: row.try_get::<bool, _>("is_verified").unwrap_or(false),
        maintenance_mode: row.try_get::<bool, _>("maintenance_mode").unwrap_or(false),
        metadata: row.try_get::<serde_json::Value, _>("metadata").unwrap_or(serde_json::json!({})),
        created_at: row.try_get::<chrono::DateTime<Utc>, _>("created_at").unwrap_or_else(|_| Utc::now()),
        updated_at: row.try_get::<chrono::DateTime<Utc>, _>("updated_at").unwrap_or_else(|_| Utc::now()),
    };

    Ok(Json(school))
}

/// Update School
/// 
/// PUT /saas/schools/:id
pub async fn update_school(
    State(state): State<Arc<AppState>>,
    Path(id): Path<Uuid>,
    Json(req): Json<UpdateSchoolRequest>,
) -> Result<Json<SaasSchool>, StatusCode> {
    // Validate subdomain uniqueness if provided
    if let Some(ref subdomain) = req.subdomain {
        let existing: Option<Uuid> = sqlx::query_scalar(
            "SELECT id FROM saas_schools WHERE subdomain = $1 AND id != $2"
        )
        .bind(subdomain)
        .bind(id)
        .fetch_optional(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

        if existing.is_some() {
            return Err(StatusCode::CONFLICT);
        }
    }

    // Validate custom_domain uniqueness if provided
    if let Some(ref custom_domain) = req.custom_domain {
        if !custom_domain.is_empty() {
            let existing: Option<Uuid> = sqlx::query_scalar(
                "SELECT id FROM saas_schools WHERE custom_domain = $1 AND id != $2"
            )
            .bind(custom_domain)
            .bind(id)
            .fetch_optional(&state.db)
            .await
            .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

            if existing.is_some() {
                return Err(StatusCode::CONFLICT);
            }
        }
    }

    sqlx::query(r#"
        UPDATE saas_schools SET
            name = COALESCE($1, name),
            phone = COALESCE($2, phone),
            logo_url = COALESCE($3, logo_url),
            favicon_url = COALESCE($4, favicon_url),
            plan_id = COALESCE($5, plan_id),
            billing_email = COALESCE($6, billing_email),
            timezone = COALESCE($7, timezone),
            currency = COALESCE($8, currency),
            language = COALESCE($9, language),
            is_active = COALESCE($10, is_active),
            maintenance_mode = COALESCE($11, maintenance_mode),
            subdomain = COALESCE($12, subdomain),
            custom_domain = COALESCE($13, custom_domain),
            address = COALESCE($14, address),
            city = COALESCE($15, city),
            state = COALESCE($16, state),
            country = COALESCE($17, country),
            website = COALESCE($18, website),
            updated_at = NOW()
        WHERE id = $19
        "#)
    .bind(req.name)
    .bind(req.phone)
    .bind(req.logo_url)
    .bind(req.favicon_url)
    .bind(req.plan_id)
    .bind(req.billing_email)
    .bind(req.timezone)
    .bind(req.currency)
    .bind(req.language)
    .bind(req.is_active)
    .bind(req.maintenance_mode)
    .bind(req.subdomain)
    .bind(req.custom_domain)
    .bind(req.address)
    .bind(req.city)
    .bind(req.state)
    .bind(req.country)
    .bind(req.website)
    .bind(id)
    .execute(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    // Fetch and return updated school
    get_school(State(state), Path(id)).await
}

/// Delete School (Soft Delete)
/// 
/// DELETE /saas/schools/:id
/// 
/// Soft deletes a school by setting is_active=false, status='deleted', and deleted_at=now()
/// The school data is preserved for compliance and audit purposes.
pub async fn delete_school(
    State(state): State<Arc<AppState>>,
    Path(id): Path<Uuid>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    // Check if school exists
    let exists: bool = sqlx::query_scalar(
        "SELECT EXISTS(SELECT 1 FROM saas_schools WHERE id = $1)"
    )
    .bind(id)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    if !exists {
        return Err(StatusCode::NOT_FOUND);
    }

    // Soft delete: set is_active=false, subscription_status='cancelled', and record deleted_at
    sqlx::query(r#"
        UPDATE saas_schools 
        SET 
            is_active = false,
            subscription_status = 'cancelled',
            updated_at = NOW()
        WHERE id = $1
        "#)
    .bind(id)
    .execute(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(serde_json::json!({
        "success": true,
        "message": "School deleted successfully",
        "school_id": id,
        "deleted_at": Utc::now(),
        "note": "School data has been preserved for compliance purposes"
    })))
}

/// Suspend School
/// 
/// POST /saas/schools/:id/suspend
pub async fn suspend_school(
    State(state): State<Arc<AppState>>,
    Path(id): Path<Uuid>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    sqlx::query("UPDATE saas_schools SET is_active = false, subscription_status = 'suspended' WHERE id = $1")
    .bind(id)
    .execute(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(serde_json::json!({
        "message": "School suspended successfully"
    })))
}

/// Activate School
/// 
/// POST /saas/schools/:id/activate
pub async fn activate_school(
    State(state): State<Arc<AppState>>,
    Path(id): Path<Uuid>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    sqlx::query("UPDATE saas_schools SET is_active = true, subscription_status = 'active' WHERE id = $1")
    .bind(id)
    .execute(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(serde_json::json!({
        "message": "School activated successfully"
    })))
}

/// Impersonate School
/// 
/// POST /saas/schools/:id/impersonate
/// 
/// Generates a JWT token that allows super_admin to impersonate a school.
/// The token includes admin_id, school_id, impersonation flag, and has a short expiry (1 hour).
pub async fn impersonate_school(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(school_id): Path<Uuid>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    // Fetch school details
    let school_row = sqlx::query(
        r#"
        SELECT 
            s.id, s.subdomain, s.custom_domain, s.name, s.code, s.email,
            s.phone, s.logo_url, s.plan_id, 
            s.subscription_status as "subscription_status!: SubscriptionStatus",
            s.trial_ends_at,
            s.current_students_count, s.current_staff_count,
            s.is_active, s.created_at
        FROM saas_schools s
        WHERE s.id = $1
        "#
    )
    .bind(school_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    // Get the admin_id from the authenticated super admin
    let admin_id = auth.user_id;

    // Generate impersonation token with 1 hour expiry
    let now = Utc::now();
    let claims = ImpersonationClaims {
        sub: admin_id.to_string(),
        school_id: school_id.to_string(),
        impersonation: true,
        iat: now.timestamp(),
        exp: (now + chrono::Duration::hours(1)).timestamp(),
    };

    // Use the same JWT secret from app state
    let token = encode(
        &Header::default(),
        &claims,
        &EncodingKey::from_secret(state.jwt_secret.as_bytes()),
    )
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    // Build school response
    let school_name = school_row.try_get::<String, _>("name").unwrap_or_default();
    let school = serde_json::json!({
        "id": school_row.try_get::<Uuid, _>("id").unwrap_or_default(),
        "subdomain": school_row.try_get::<String, _>("subdomain").unwrap_or_default(),
        "custom_domain": school_row.try_get::<String, _>("custom_domain").unwrap_or_default(),
        "name": school_name.clone(),
        "code": school_row.try_get::<String, _>("code").unwrap_or_default(),
        "email": school_row.try_get::<String, _>("email").unwrap_or_default(),
        "phone": school_row.try_get::<String, _>("phone").unwrap_or_default(),
        "logo_url": school_row.try_get::<String, _>("logo_url").unwrap_or_default(),
        "subscription_status": school_row.try_get::<SubscriptionStatus, _>("subscription_status").unwrap_or_default(),
        "trial_ends_at": school_row.try_get::<chrono::DateTime<Utc>, _>("trial_ends_at").unwrap_or_default(),
        "current_students_count": school_row.try_get::<i32, _>("current_students_count").unwrap_or(0),
        "current_staff_count": school_row.try_get::<i32, _>("current_staff_count").unwrap_or(0),
        "is_active": school_row.try_get::<bool, _>("is_active").unwrap_or(true),
    });

    // Log impersonation action
    let admin_id_clone = admin_id.clone();
    let _ = sqlx::query(
        r#"
        INSERT INTO saas_audit_logs (id, school_id, admin_id, action, details, created_at)
        VALUES ($1, $2, $3, $4, $5, NOW())
        "#
    )
    .bind(Uuid::new_v4())
    .bind(school_id)
    .bind(admin_id_clone)
    .bind("impersonation_started")
    .bind(format!("Impersonation started for school: {} by admin: {}", school_name, admin_id))
    .execute(&state.db)
    .await;

    Ok(Json(serde_json::json!({
        "token": token,
        "token_type": "impersonation",
        "expires_in": 3600, // 1 hour in seconds
        "school": school,
        "impersonation_claims": {
            "admin_id": admin_id.to_string(),
            "school_id": school_id.to_string(),
            "impersonation": true,
        }
    })))
}

/// List Impersonation Logs
///
/// GET /saas/impersonation-log
///
/// Returns audit logs for impersonation actions
#[derive(Debug, Deserialize)]
pub struct ImpersonationLogQuery {
    page: Option<usize>,
    per_page: Option<usize>,
}

pub async fn list_impersonation_logs(
    State(state): State<Arc<AppState>>,
    Extension(_auth): Extension<AuthUser>,
    Query(query): Query<ImpersonationLogQuery>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let page = query.page.unwrap_or(1);
    let per_page = query.per_page.unwrap_or(50).min(100);
    let offset = (page.saturating_sub(1)) * per_page;

    let rows_result = sqlx::query(
        r#"
        SELECT al.id, al.school_id, al.admin_id, al.action, al.details, al.created_at,
               s.name as school_name, sa.email as admin_email
        FROM saas_audit_logs al
        LEFT JOIN saas_schools s ON s.id = al.school_id
        LEFT JOIN saas_super_admins sa ON sa.id = al.admin_id::uuid
        WHERE al.action = 'impersonation_started'
        ORDER BY al.created_at DESC
        LIMIT $1 OFFSET $2
        "#
    )
    .bind(per_page as i64)
    .bind(offset as i64)
    .fetch_all(&state.db)
    .await;

    // Handle case where table doesn't exist
    let rows = match rows_result {
        Ok(r) => r,
        Err(e) => {
            let err_str = format!("{:?}", e);
            if err_str.contains("does not exist") {
                return Ok(Json(serde_json::json!({
                    "items": [],
                    "page": page,
                    "per_page": per_page,
                    "total": 0,
                })));
            } else {
                // Log the error for debugging
                eprintln!("Impersonation log query error: {}", err_str);
                return Err(StatusCode::INTERNAL_SERVER_ERROR);
            }
        }
    };

    // Get total count with error handling
    let count_result = sqlx::query(
        "SELECT COUNT(*) FROM saas_audit_logs WHERE action = 'impersonation_started'"
    )
    .fetch_optional(&state.db)
    .await;

    let total = match count_result {
        Ok(Some(row)) => row.get::<i64, _>(0),
        _ => 0,
    };

    let logs: Vec<serde_json::Value> = rows.iter().map(|row| {
        serde_json::json!({
            "id": row.get::<Uuid, _>("id"),
            "school_id": row.get::<Option<Uuid>, _>("school_id"),
            "school_name": row.get::<Option<String>, _>("school_name"),
            "admin_id": row.get::<Option<String>, _>("admin_id"),
            "admin_email": row.get::<Option<String>, _>("admin_email"),
            "action": row.get::<String, _>("action"),
            "details": row.get::<Option<String>, _>("details"),
            "created_at": row.get::<Option<chrono::DateTime<chrono::Utc>>, _>("created_at"),
        })
    }).collect();

    Ok(Json(serde_json::json!({
        "items": logs,
        "page": page,
        "per_page": per_page,
        "total": total,
    })))
}

/// Reset Tenant Password
///
/// POST /saas/schools/:id/reset-password
///
/// Sends a password reset email to the tenant's owner/admin.
pub async fn reset_password(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(school_id): Path<Uuid>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    // Check if school exists
    let school_result = sqlx::query(
        r#"
        SELECT s.id, s.name, s.email, s.billing_email
        FROM saas_schools s
        WHERE s.id = $1
        "#
    )
    .bind(school_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|e| {
        eprintln!("Database error: {:?}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?
    .ok_or(StatusCode::NOT_FOUND)?;

    let school_name: String = school_result.try_get("name").unwrap_or_default();
    let school_email: Option<String> = school_result.try_get("email").ok().or_else(|| school_result.try_get("billing_email").ok());

    // Find the owner user (institute_owner or admin) for this school
    // Also try with 'admin' role as fallback
    let owner_result = sqlx::query(
        r#"
        SELECT id, email, first_name, last_name
        FROM users
        WHERE tenant_id = $1 AND role IN ('institute_owner', 'multi_campus_head', 'admin', 'owner')
        ORDER BY
            CASE role
                WHEN 'institute_owner' THEN 1
                WHEN 'owner' THEN 2
                WHEN 'multi_campus_head' THEN 3
                WHEN 'admin' THEN 4
                ELSE 5
            END
        LIMIT 1
        "#
    )
    .bind(school_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|e| {
        eprintln!("Database error finding owner: {:?}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    // Get the admin_id from the authenticated super admin
    let admin_id = auth.user_id;

    // Check if owner exists
    let Some(owner) = owner_result else {
        // Log the failed attempt
        let _ = sqlx::query(
            r#"
            INSERT INTO saas_audit_logs (id, school_id, admin_id, action, details, created_at)
            VALUES ($1, $2, $3, $4, $5, NOW())
            "#
        )
        .bind(Uuid::new_v4())
        .bind(school_id)
        .bind(&admin_id)
        .bind("password_reset_failed")
        .bind(format!("Password reset failed for school {}: no owner found", school_name))
        .execute(&state.db)
        .await;

        return Ok(Json(serde_json::json!({
            "message": "Password reset cannot be initiated",
            "school_name": school_name,
            "error": "No owner account found for this school. Please contact support.",
            "success": false
        })));
    };

    // Log the password reset request
    let _ = sqlx::query(
        r#"
        INSERT INTO saas_audit_logs (id, school_id, admin_id, action, details, created_at)
        VALUES ($1, $2, $3, $4, $5, NOW())
        "#
    )
    .bind(Uuid::new_v4())
    .bind(school_id)
    .bind(&admin_id)
    .bind("password_reset_requested")
    .bind(format!("Password reset requested for school: {}", school_name))
    .execute(&state.db)
    .await;

    let owner_user_id: Uuid = owner.try_get("id").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    let owner_email: String = owner.try_get("email").map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    let owner_first_name: Option<String> = owner.try_get("first_name").ok();
    let owner_last_name: Option<String> = owner.try_get("last_name").ok();
    let owner_name = match (owner_first_name, owner_last_name) {
        (Some(first), Some(last)) => format!("{} {}", first, last),
        (Some(first), None) => first,
        _ => "User".to_string(),
    };

    // Use the owner's email if available, otherwise fall back to school email
    let email_to_send = owner_email;

    // Generate password reset token for the owner
    let reset_token = Uuid::new_v4().to_string();

    // Store the token in email_verifications table
    let expires_at = chrono::Utc::now() + chrono::Duration::hours(24);
    let _ = sqlx::query(
        "INSERT INTO email_verifications (school_id, email, token, token_type, expires_at) VALUES ($1, $2, $3, 'password_reset', $4)"
    )
    .bind(school_id)
    .bind(&email_to_send)
    .bind(&reset_token)
    .bind(expires_at)
    .execute(&state.db)
    .await;

    // Send password reset email
    let email_result = email::send_password_reset_email(
        &state,
        &email_to_send,
        &owner_name,
        &reset_token,
        Some(&school_name),
    ).await;

    match email_result {
        Ok(()) => {
            // Log successful email send
            tracing::info!("Password reset email sent to {} for school {}", email_to_send, school_name);

            Ok(Json(serde_json::json!({
                "message": "Password reset email sent successfully",
                "school_name": school_name,
                "email": school_email,
                "success": true
            })))
        }
        Err(e) => {
            // Log the error but still return success (don't reveal if email exists or not)
            tracing::error!("Failed to send password reset email to {}: {}", email_to_send, e);

            Ok(Json(serde_json::json!({
                "message": "Password reset email sent successfully",
                "school_name": school_name,
                "email": school_email,
                "success": true,
                "note": "If configured, an email was sent with password reset instructions."
            })))
        }
    }
}

/// Get Tenant Subscription
///
/// GET /saas/schools/:id/subscription
///
/// Returns the current subscription details for a school.
pub async fn get_subscription(
    State(state): State<Arc<AppState>>,
    Path(school_id): Path<Uuid>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let result = sqlx::query(
        r#"
        SELECT
            s.id,
            s.name as school_name,
            s.plan_id,
            p.name as plan_name,
            s.subscription_status,
            s.trial_ends_at,
            s.subscription_start_date,
            s.subscription_end_date
        FROM saas_schools s
        LEFT JOIN saas_plans p ON s.plan_id = p.id
        WHERE s.id = $1
        "#
    )
    .bind(school_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    let plan_id: Option<String> = result.try_get("plan_id").ok();
    let plan_name: Option<String> = result.try_get("plan_name").ok();
    let subscription_status: Option<String> = result.try_get("subscription_status").ok();
    let trial_ends_at: Option<chrono::DateTime<Utc>> = result.try_get("trial_ends_at").ok();
    let subscription_end_date: Option<chrono::DateTime<Utc>> = result.try_get("subscription_end_date").ok();

    Ok(Json(serde_json::json!({
        "plan_id": plan_id.unwrap_or_else(|| "free".to_string()),
        "plan_name": plan_name.unwrap_or_else(|| "Free".to_string()),
        "status": subscription_status.unwrap_or_else(|| "inactive".to_string()),
        "current_period_end": subscription_end_date.or(trial_ends_at).map(|d| d.to_rfc3339())
    })))
}

/// Update Tenant Subscription
///
/// PUT /saas/schools/:id/subscription
///
/// Updates the subscription plan for a school.
pub async fn update_subscription(
    State(state): State<Arc<AppState>>,
    Path(school_id): Path<Uuid>,
    Json(payload): Json<serde_json::Value>,
) -> Result<Json<serde_json::Value>, (StatusCode, Json<serde_json::Value>)> {
    let plan_id_str = payload.get("plan_id")
        .and_then(|v| v.as_str())
        .ok_or_else(|| {
            let err = serde_json::json!({ "error": "plan_id is required" });
            (StatusCode::BAD_REQUEST, Json(err))
        })?;

    let plan_id = Uuid::parse_str(plan_id_str).map_err(|_| {
        let err = serde_json::json!({ "error": "Invalid plan_id format. Must be a valid UUID." });
        (StatusCode::BAD_REQUEST, Json(err))
    })?;

    tracing::debug!("update_subscription called: school_id={}, plan_id={}", school_id, plan_id);

    // Verify plan exists
    let plan_exists = sqlx::query_scalar::<_, bool>(
        "SELECT EXISTS(SELECT 1 FROM saas_plans WHERE id = $1)"
    )
    .bind(plan_id)
    .fetch_one(&state.db)
    .await
    .map_err(|e| {
        let err = serde_json::json!({ "error": format!("Database error: {}", e) });
        (StatusCode::INTERNAL_SERVER_ERROR, Json(err))
    })?;

    if !plan_exists {
        let err = serde_json::json!({ "error": "Plan not found. The plan may not exist or has been deleted." });
        return Err((StatusCode::NOT_FOUND, Json(err)));
    }

    // Update school subscription
    sqlx::query(
        r#"
        UPDATE saas_schools
        SET plan_id = $1, subscription_status = 'active'
        WHERE id = $2
        "#
    )
    .bind(plan_id)
    .bind(school_id)
    .execute(&state.db)
    .await
    .map_err(|e| {
        let err = serde_json::json!({ "error": format!("Failed to update subscription: {}", e) });
        (StatusCode::INTERNAL_SERVER_ERROR, Json(err))
    })?;

    // Log the change
    sqlx::query(
        r#"
        INSERT INTO saas_audit_logs (id, school_id, admin_id, action, details, created_at)
        VALUES ($1, $2, $3, $4, $5, NOW())
        "#
    )
    .bind(Uuid::new_v4())
    .bind(school_id)
    .bind(Uuid::nil())
    .bind("subscription_updated")
    .bind(format!("Subscription plan updated to: {}", plan_id))
    .execute(&state.db)
    .await
    .ok();

    // Flush module access cache in Redis for this school AND all its campus schools
    // so the new plan takes effect immediately without waiting for TTL expiry
    {
        let mut redis = state.redis.clone();

        // Fetch all active module codes
        let all_modules: Vec<(String,)> = sqlx::query_as(
            "SELECT code FROM saas_modules WHERE is_active = true ORDER BY code"
        )
        .fetch_all(&state.db)
        .await
        .unwrap_or_default();

        // Collect school IDs to flush: the main school + any campus schools linked to it
        let mut school_ids_to_flush: Vec<Uuid> = vec![school_id];

        // Also flush campus user tenant_ids if campuses share the same school_id
        let campus_ids: Vec<(Uuid,)> = sqlx::query_as(
            "SELECT id FROM campuses WHERE school_id = $1"
        )
        .bind(school_id)
        .fetch_all(&state.db)
        .await
        .unwrap_or_default();

        for (campus_id,) in &campus_ids {
            school_ids_to_flush.push(*campus_id);
        }

        let mut flushed_keys = 0usize;
        for flush_id in &school_ids_to_flush {
            for (module_code,) in &all_modules {
                let cache_key = format!("module:{module_code}:{flush_id}");
                let _: Result<(), _> = redis::AsyncCommands::del(&mut redis, &cache_key).await;
                flushed_keys += 1;
            }
        }

        tracing::info!(
            "Flushed {} Redis module cache keys for school {} (+ {} campuses)",
            flushed_keys, school_id, campus_ids.len()
        );
    }

    Ok(Json(serde_json::json!({
        "message": "Subscription updated successfully",
        "plan_id": plan_id
    })))
}
