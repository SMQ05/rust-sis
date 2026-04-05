//! School Add-on Management Handlers
//!
//! CRUD endpoints for managing per-school feature add-ons.
//! These allow the SaaS admin to grant individual schools access
//! to modules beyond what their plan includes, with optional pricing.

use std::sync::Arc;
use axum::{
    extract::{State, Path},
    http::StatusCode,
    Json,
};
use chrono::Utc;
use sqlx::Row;
use uuid::Uuid;

use crate::{
    models::saas::{SchoolAddon, CreateSchoolAddonRequest, UpdateSchoolAddonRequest},
    AppState,
};

/// Helper: map a sqlx Row to SchoolAddon
fn row_to_addon(r: &sqlx::postgres::PgRow) -> SchoolAddon {
    SchoolAddon {
        id: r.try_get("id").unwrap_or_default(),
        school_id: r.try_get("school_id").unwrap_or_default(),
        module_key: r.try_get("module_key").unwrap_or_default(),
        is_enabled: r.try_get::<bool, _>("is_enabled").unwrap_or(true),
        additional_price: r
            .try_get::<bigdecimal::BigDecimal, _>("additional_price")
            .unwrap_or_else(|_| bigdecimal::BigDecimal::from(0)),
        valid_from: r
            .try_get::<Option<chrono::DateTime<Utc>>, _>("valid_from")
            .unwrap_or(None),
        valid_until: r
            .try_get::<Option<chrono::DateTime<Utc>>, _>("valid_until")
            .unwrap_or(None),
        notes: r.try_get("notes").unwrap_or_default(),
        created_at: r
            .try_get::<chrono::DateTime<Utc>, _>("created_at")
            .unwrap_or_else(|_| Utc::now()),
        updated_at: r
            .try_get::<chrono::DateTime<Utc>, _>("updated_at")
            .unwrap_or_else(|_| Utc::now()),
    }
}

/// List Add-ons for a School
///
/// GET /saas/schools/:school_id/addons
pub async fn list_school_addons(
    State(state): State<Arc<AppState>>,
    Path(school_id): Path<Uuid>,
) -> Result<Json<Vec<SchoolAddon>>, StatusCode> {
    // Verify school exists
    let exists: Option<Uuid> =
        sqlx::query_scalar("SELECT id FROM saas_schools WHERE id = $1")
            .bind(school_id)
            .fetch_optional(&state.db)
            .await
            .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    if exists.is_none() {
        return Err(StatusCode::NOT_FOUND);
    }

    let rows = sqlx::query(
        r#"
        SELECT id, school_id, module_key, is_enabled, additional_price,
               valid_from, valid_until, notes, created_at, updated_at
        FROM school_addons
        WHERE school_id = $1
        ORDER BY module_key ASC
        "#,
    )
    .bind(school_id)
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    let addons: Vec<SchoolAddon> = rows.iter().map(|r| row_to_addon(r)).collect();

    Ok(Json(addons))
}

/// Create Add-on for a School
///
/// POST /saas/schools/:school_id/addons
pub async fn create_school_addon(
    State(state): State<Arc<AppState>>,
    Path(school_id): Path<Uuid>,
    Json(req): Json<CreateSchoolAddonRequest>,
) -> Result<(StatusCode, Json<SchoolAddon>), StatusCode> {
    // Verify school exists
    let exists: Option<Uuid> =
        sqlx::query_scalar("SELECT id FROM saas_schools WHERE id = $1")
            .bind(school_id)
            .fetch_optional(&state.db)
            .await
            .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    if exists.is_none() {
        return Err(StatusCode::NOT_FOUND);
    }

    let row = sqlx::query(
        r#"
        INSERT INTO school_addons (
            school_id, module_key, is_enabled, additional_price,
            valid_from, valid_until, notes
        ) VALUES ($1, $2, $3, $4, $5, $6, $7)
        ON CONFLICT (school_id, module_key) DO UPDATE SET
            is_enabled = EXCLUDED.is_enabled,
            additional_price = EXCLUDED.additional_price,
            valid_from = EXCLUDED.valid_from,
            valid_until = EXCLUDED.valid_until,
            notes = EXCLUDED.notes,
            updated_at = NOW()
        RETURNING id, school_id, module_key, is_enabled, additional_price,
                  valid_from, valid_until, notes, created_at, updated_at
        "#,
    )
    .bind(school_id)
    .bind(&req.module_key)
    .bind(req.is_enabled.unwrap_or(true))
    .bind(
        req.additional_price
            .unwrap_or_else(|| bigdecimal::BigDecimal::from(0)),
    )
    .bind(req.valid_from)
    .bind(req.valid_until)
    .bind(&req.notes)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok((StatusCode::CREATED, Json(row_to_addon(&row))))
}

/// Update Add-on for a School
///
/// PUT /saas/schools/:school_id/addons/:addon_id
pub async fn update_school_addon(
    State(state): State<Arc<AppState>>,
    Path((school_id, addon_id)): Path<(Uuid, Uuid)>,
    Json(req): Json<UpdateSchoolAddonRequest>,
) -> Result<Json<SchoolAddon>, StatusCode> {
    sqlx::query(
        r#"
        UPDATE school_addons SET
            is_enabled = COALESCE($1, is_enabled),
            additional_price = COALESCE($2, additional_price),
            valid_from = COALESCE($3, valid_from),
            valid_until = COALESCE($4, valid_until),
            notes = COALESCE($5, notes),
            updated_at = NOW()
        WHERE id = $6 AND school_id = $7
        "#,
    )
    .bind(req.is_enabled)
    .bind(req.additional_price)
    .bind(req.valid_from)
    .bind(req.valid_until)
    .bind(req.notes)
    .bind(addon_id)
    .bind(school_id)
    .execute(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    // Fetch and return the updated addon
    let row = sqlx::query(
        r#"
        SELECT id, school_id, module_key, is_enabled, additional_price,
               valid_from, valid_until, notes, created_at, updated_at
        FROM school_addons
        WHERE id = $1 AND school_id = $2
        "#,
    )
    .bind(addon_id)
    .bind(school_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    Ok(Json(row_to_addon(&row)))
}

/// Delete Add-on for a School
///
/// DELETE /saas/schools/:school_id/addons/:addon_id
pub async fn delete_school_addon(
    State(state): State<Arc<AppState>>,
    Path((school_id, addon_id)): Path<(Uuid, Uuid)>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let result = sqlx::query("DELETE FROM school_addons WHERE id = $1 AND school_id = $2")
        .bind(addon_id)
        .bind(school_id)
        .execute(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    if result.rows_affected() == 0 {
        return Err(StatusCode::NOT_FOUND);
    }

    Ok(Json(serde_json::json!({
        "message": "Add-on removed successfully"
    })))
}
