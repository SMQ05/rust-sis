use axum::{
    Extension, Json,
    extract::{Path, Query, State},
    http::StatusCode,
};
use chrono::NaiveDateTime;
use serde::{Deserialize, Serialize};
use sqlx::FromRow;
use std::sync::Arc;
use uuid::Uuid;
use validator::Validate;

use crate::AppState;
use crate::middleware::auth::AuthUser;

/// Helper: create a parent account (user + parent record + link) for a newly admitted student.
/// Called after admission approval (stage = "enrolled").
/// Safe to call multiple times — checks for existing parent email before creating.
pub async fn create_parent_account_for_student(
    state: &AppState,
    tenant_id: Uuid,
    student_id: Uuid,
    parent_name: &str,
    parent_email: &str,
    parent_phone: Option<&str>,
) -> Result<(), StatusCode> {
    // Split parent_name into first/last
    let mut parts = parent_name.splitn(2, ' ');
    let first_name = parts.next().unwrap_or(parent_name);
    let last_name = parts.next().unwrap_or("");

    // Get school_id from tenant
    let school_id: Option<Uuid> = sqlx::query_scalar::<_, Uuid>(
        "SELECT id FROM saas_schools WHERE id = $1 LIMIT 1"
    )
    .bind(tenant_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    let school_id = match school_id {
        Some(id) => id,
        None => return Ok(()), // No school found, skip silently
    };

    // Check if a user with this email already exists
    let existing_user: Option<Uuid> = sqlx::query_scalar::<_, Uuid>(
        "SELECT id FROM users WHERE email = $1 AND tenant_id = $2 LIMIT 1"
    )
    .bind(parent_email)
    .bind(tenant_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    let parent_user_id = if let Some(uid) = existing_user {
        // Parent user already exists — just ensure parent_student_links record
        uid
    } else {
        // Create user account with temporary password (parent must reset)
        let temp_password = format!("Welcome@{}", &Uuid::new_v4().to_string()[..8]);
        let salt = argon2::password_hash::SaltString::generate(
            &mut argon2::password_hash::rand_core::OsRng
        );
        let password_hash = argon2::password_hash::PasswordHasher::hash_password(
            &argon2::Argon2::default(),
            temp_password.as_bytes(),
            &salt,
        )
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
        .to_string();

        let new_user_id = Uuid::new_v4();
        sqlx::query(
            r#"INSERT INTO users (id, tenant_id, email, password_hash, first_name, last_name, role, is_active, mfa_enabled)
               VALUES ($1, $2, $3, $4, $5, $6, 'parent', true, false)"#,
        )
        .bind(new_user_id)
        .bind(tenant_id)
        .bind(parent_email)
        .bind(&password_hash)
        .bind(first_name)
        .bind(last_name)
        .execute(&state.db)
        .await
        .map_err(|e| {
            tracing::error!("Failed to create parent user: {}", e);
            StatusCode::INTERNAL_SERVER_ERROR
        })?;

        // Create parent record
        let parent_id = Uuid::new_v4();
        sqlx::query(
            r#"INSERT INTO parents (id, user_id, school_id, first_name, last_name, email, phone, is_active)
               VALUES ($1, $2, $3, $4, $5, $6, $7, true)
               ON CONFLICT DO NOTHING"#,
        )
        .bind(parent_id)
        .bind(new_user_id)
        .bind(school_id)
        .bind(first_name)
        .bind(last_name)
        .bind(parent_email)
        .bind(parent_phone.unwrap_or(""))
        .execute(&state.db)
        .await
        .map_err(|e| {
            tracing::error!("Failed to create parent record: {}", e);
            StatusCode::INTERNAL_SERVER_ERROR
        })?;

        tracing::info!(
            "Created parent account for {} (user_id: {})",
            parent_email,
            new_user_id
        );
        new_user_id
    };

    // Create parent_student_links record if not already present
    sqlx::query(
        r#"INSERT INTO parent_student_links
           (school_id, parent_user_id, student_id, relationship, is_primary_contact, has_portal_access)
           VALUES ($1, $2, $3, 'guardian', true, true)
           ON CONFLICT DO NOTHING"#,
    )
    .bind(school_id)
    .bind(parent_user_id)
    .bind(student_id)
    .execute(&state.db)
    .await
    .map_err(|e| {
        tracing::error!("Failed to create parent_student_links: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    tracing::info!(
        "Linked parent user {} to student {}",
        parent_user_id,
        student_id
    );
    Ok(())
}

#[derive(Debug, Serialize, Deserialize, FromRow)]
pub struct Application {
    pub id: Uuid,
    pub tenant_id: Uuid,
    pub student_first_name: String,
    pub student_last_name: String,
    pub parent_name: String,
    pub parent_email: String,
    pub parent_phone: Option<String>,
    pub grade_applying: String,
    pub previous_school: Option<String>,
    pub source: String,
    pub stage: String,
    pub priority: String,
    pub assigned_to: Option<Uuid>,
    pub documents_complete: bool,
    pub fee_paid: bool,
    pub notes: Option<String>,
    pub created_at: NaiveDateTime,
    pub updated_at: NaiveDateTime,
}

#[derive(Debug, Deserialize, Validate)]
pub struct CreateApplicationRequest {
    #[validate(length(min = 1, max = 100))]
    pub student_first_name: String,
    #[validate(length(min = 1, max = 100))]
    pub student_last_name: String,
    #[validate(length(min = 1))]
    pub parent_name: String,
    #[validate(email)]
    pub parent_email: String,
    pub parent_phone: Option<String>,
    pub grade_applying: String,
    pub previous_school: Option<String>,
    pub source: Option<String>,
    pub notes: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct ApplicationQuery {
    pub stage: Option<String>,
    pub page: Option<i64>,
    pub per_page: Option<i64>,
}

#[derive(Debug, Deserialize)]
pub struct UpdateStageRequest {
    pub stage: String,
    pub notes: Option<String>,
}

/// GET /api/v1/admissions/applications - List admission applications.
pub async fn list_applications(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Query(query): Query<ApplicationQuery>,
) -> Result<Json<Vec<Application>>, StatusCode> {
    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;
    let limit = query.per_page.unwrap_or(50).clamp(1, 100);

    let apps = sqlx::query_as::<_, Application>(
        "SELECT * FROM applications WHERE tenant_id = $1 ORDER BY created_at DESC LIMIT $2",
    )
    .bind(tenant_id)
    .bind(limit)
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(apps))
}

/// POST /api/v1/admissions/applications - Create a new application.
pub async fn create_application(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(payload): Json<CreateApplicationRequest>,
) -> Result<(StatusCode, Json<Application>), StatusCode> {
    payload.validate().map_err(|_| StatusCode::BAD_REQUEST)?;
    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let app = sqlx::query_as::<_, Application>(
        r#"INSERT INTO applications
           (id, tenant_id, student_first_name, student_last_name, parent_name, parent_email,
            parent_phone, grade_applying, previous_school, source, stage, priority, documents_complete, fee_paid, notes)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, 'submitted', 'normal', false, false, $11)
           RETURNING *"#,
    )
    .bind(Uuid::new_v4())
    .bind(tenant_id)
    .bind(&payload.student_first_name)
    .bind(&payload.student_last_name)
    .bind(&payload.parent_name)
    .bind(&payload.parent_email)
    .bind(&payload.parent_phone)
    .bind(&payload.grade_applying)
    .bind(&payload.previous_school)
    .bind(payload.source.as_deref().unwrap_or("website"))
    .bind(&payload.notes)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok((StatusCode::CREATED, Json(app)))
}

/// PUT /api/v1/admissions/applications/:id/stage - Update application stage.
pub async fn update_application_stage(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(app_id): Path<Uuid>,
    Json(payload): Json<UpdateStageRequest>,
) -> Result<Json<Application>, StatusCode> {
    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let app = sqlx::query_as::<_, Application>(
        "UPDATE applications SET stage = $1, notes = COALESCE($2, notes), updated_at = NOW() WHERE id = $3 AND tenant_id = $4 RETURNING *",
    )
    .bind(&payload.stage)
    .bind(&payload.notes)
    .bind(app_id)
    .bind(tenant_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    // When application is enrolled/admitted, auto-create parent account if parent info exists
    if payload.stage == "enrolled" || payload.stage == "admitted" {
        // Look up a student record linked to this application by parent email
        let student_id: Option<Uuid> = sqlx::query_scalar::<_, Uuid>(
            "SELECT id FROM students WHERE guardian_email = $1 AND school_id = (SELECT id FROM saas_schools WHERE id = $2 LIMIT 1) LIMIT 1"
        )
        .bind(&app.parent_email)
        .bind(tenant_id)
        .fetch_optional(&state.db)
        .await
        .unwrap_or(None);

        if let Some(sid) = student_id {
            if let Err(e) = create_parent_account_for_student(
                &state,
                tenant_id,
                sid,
                &app.parent_name,
                &app.parent_email,
                app.parent_phone.as_deref(),
            )
            .await
            {
                tracing::warn!(
                    "Failed to auto-create parent account for application {}: {:?}",
                    app_id,
                    e
                );
            }
        }
    }

    Ok(Json(app))
}

/// GET /api/v1/admissions/stats - Get admissions statistics.
pub async fn admissions_stats(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let total: i64 = sqlx::query_scalar::<_, Option<i64>>(
        "SELECT COUNT(*) FROM applications WHERE tenant_id = $1",
    )
    .bind(tenant_id)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .unwrap_or(0);

    let by_stage: Vec<(String, i64)> = sqlx::query_as(
        "SELECT stage, COUNT(*) as cnt FROM applications WHERE tenant_id = $1 GROUP BY stage",
    )
    .bind(tenant_id)
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    let stages: serde_json::Value = by_stage
        .iter()
        .map(|(s, c)| serde_json::json!({"stage": s, "count": c}))
        .collect();

    Ok(Json(serde_json::json!({
        "total_applications": total,
        "by_stage": stages,
    })))
}
