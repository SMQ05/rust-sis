//! SaaS Modules Management Handlers
//!
//! Handles module management for the SaaS platform including:
//! - Listing all available modules
//! - Managing module assignments to plans
//! - Enabling/disabling modules for schools
//! - Module dependencies and pricing

use axum::{
    extract::{Path, Query, State},
    http::StatusCode,
    Extension, Json,
};
use serde::Deserialize;
use std::sync::Arc;
use uuid::Uuid;

use crate::{
    middleware::auth::AuthUser,
    models::saas::{
        ModuleCategory, PlanModule, SaasModule, SchoolModule, UpdateModuleStatusRequest,
    },
    AppState,
};

// ============================================================================
// Query Parameters
// ============================================================================

#[derive(Debug, Deserialize)]
pub struct ListModulesQuery {
    pub category: Option<ModuleCategory>,
    pub is_active: Option<bool>,
    pub is_premium: Option<bool>,
    pub search: Option<String>,
}

// ============================================================================
// Module Management Endpoints
// ============================================================================

/// List all available modules
pub async fn list_modules(
    State(state): State<Arc<AppState>>,
    Query(query): Query<ListModulesQuery>,
) -> Result<Json<Vec<SaasModule>>, StatusCode> {
    let mut sql = String::from(
        "SELECT * FROM saas_modules WHERE 1=1"
    );
    
    if let Some(category) = &query.category {
        sql.push_str(&format!(" AND category = '{}'", format!("{:?}", category).to_lowercase()));
    }
    
    if let Some(is_active) = query.is_active {
        sql.push_str(&format!(" AND is_active = {}", is_active));
    }
    
    if let Some(is_premium) = query.is_premium {
        sql.push_str(&format!(" AND is_premium = {}", is_premium));
    }
    
    if let Some(search) = &query.search {
        sql.push_str(&format!(
            " AND (name ILIKE '%{}%' OR code ILIKE '%{}%' OR description ILIKE '%{}%')",
            search, search, search
        ));
    }
    
    sql.push_str(" ORDER BY category, display_order");
    
    let modules: Vec<SaasModule> = sqlx::query_as(&sql)
        .fetch_all(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    
    Ok(Json(modules))
}

/// Get a single module by ID
pub async fn get_module(
    State(state): State<Arc<AppState>>,
    Path(id): Path<Uuid>,
) -> Result<Json<SaasModule>, StatusCode> {
    let module: SaasModule = sqlx::query_as(
        "SELECT * FROM saas_modules WHERE id = $1"
    )
    .bind(id)
    .fetch_one(&state.db)
    .await
    .map_err(|e| match e {
        sqlx::Error::RowNotFound => StatusCode::NOT_FOUND,
        _ => StatusCode::INTERNAL_SERVER_ERROR,
    })?;
    
    Ok(Json(module))
}

/// Get modules for a specific school
pub async fn get_school_modules(
    State(state): State<Arc<AppState>>,
    Path(school_id): Path<Uuid>,
) -> Result<Json<Vec<SchoolModule>>, StatusCode> {
    let modules: Vec<SchoolModule> = sqlx::query_as(
        r#"
        SELECT sm.* FROM school_modules sm
        INNER JOIN saas_modules m ON sm.module_id = m.id
        WHERE sm.school_id = $1
        ORDER BY m.category, m.display_order
        "#
    )
    .bind(school_id)
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    
    Ok(Json(modules))
}

/// Enable/disable a module for a school
pub async fn update_school_module(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path((school_id, module_id)): Path<(Uuid, Uuid)>,
    Json(req): Json<UpdateModuleStatusRequest>,
) -> Result<Json<SchoolModule>, StatusCode> {
    // Get admin_id from auth context
    let admin_id = Uuid::parse_str(&auth.user_id).map_err(|_| StatusCode::BAD_REQUEST)?;
    // Check if the module exists
    let module: SaasModule = sqlx::query_as(
        "SELECT * FROM saas_modules WHERE id = $1 AND is_active = true"
    )
    .bind(module_id)
    .fetch_one(&state.db)
    .await
    .map_err(|e| match e {
        sqlx::Error::RowNotFound => StatusCode::NOT_FOUND,
        _ => StatusCode::INTERNAL_SERVER_ERROR,
    })?;
    
    // Core modules cannot be disabled
    if module.is_core_module && !req.is_enabled {
        return Err(StatusCode::BAD_REQUEST);
    }
    
    // Check dependencies if enabling
    if req.is_enabled {
        let dependencies: Vec<String> = serde_json::from_value(module.dependencies)
            .unwrap_or_default();
        
        for dep_code in dependencies {
            let dep_enabled: bool = sqlx::query_scalar(
                r#"
                SELECT COALESCE(sm.is_enabled, false) 
                FROM saas_modules m
                LEFT JOIN school_modules sm ON sm.module_id = m.id AND sm.school_id = $1
                WHERE m.code = $2
                "#
            )
            .bind(school_id)
            .bind(&dep_code)
            .fetch_one(&state.db)
            .await
            .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
            
            if !dep_enabled {
                return Err(StatusCode::BAD_REQUEST);
            }
        }
    }
    
    // Upsert the school module record
    let school_module: SchoolModule = sqlx::query_as(
        r#"
        INSERT INTO school_modules (
            school_id, module_id, is_enabled, enabled_at, enabled_by, settings, updated_at
        ) VALUES (
            $1, $2, $3, 
            CASE WHEN $3 THEN NOW() ELSE NULL END,
            CASE WHEN $3 THEN $4 ELSE NULL END,
            COALESCE($5, '{}'),
            NOW()
        )
        ON CONFLICT (school_id, module_id) 
        DO UPDATE SET 
            is_enabled = $3,
            enabled_at = CASE WHEN $3 AND EXCLUDED.is_enabled != school_modules.is_enabled 
                THEN NOW() ELSE school_modules.enabled_at END,
            enabled_by = CASE WHEN $3 AND EXCLUDED.is_enabled != school_modules.is_enabled 
                THEN $4 ELSE school_modules.enabled_by END,
            settings = COALESCE($5, school_modules.settings),
            updated_at = NOW()
        RETURNING *
        "#
    )
    .bind(school_id)
    .bind(module_id)
    .bind(req.is_enabled)
    .bind(admin_id)
    .bind(req.settings)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    
    Ok(Json(school_module))
}

/// Get plan modules (modules included in a plan)
pub async fn get_plan_modules(
    State(state): State<Arc<AppState>>,
    Path(plan_id): Path<Uuid>,
) -> Result<Json<Vec<PlanModule>>, StatusCode> {
    let plan_modules: Vec<PlanModule> = sqlx::query_as(
        r#"
        SELECT pm.* FROM plan_modules pm
        INNER JOIN saas_modules m ON pm.module_id = m.id
        WHERE pm.plan_id = $1
        ORDER BY m.category, m.display_order
        "#
    )
    .bind(plan_id)
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    
    Ok(Json(plan_modules))
}

/// Update which modules are included in a plan
pub async fn update_plan_module(
    State(state): State<Arc<AppState>>,
    Path((plan_id, module_id)): Path<(Uuid, Uuid)>,
    Json(req): Json<serde_json::Value>,
) -> Result<Json<PlanModule>, StatusCode> {
    let is_included = req.get("is_included")
        .and_then(|v| v.as_bool())
        .unwrap_or(true);
    
    let max_students = req.get("max_students")
        .and_then(|v| v.as_i64())
        .map(|v| v as i32);
    
    let max_staff = req.get("max_staff")
        .and_then(|v| v.as_i64())
        .map(|v| v as i32);
    
    let max_storage_gb = req.get("max_storage_gb")
        .and_then(|v| v.as_i64())
        .map(|v| v as i32);
    
    let plan_module: PlanModule = sqlx::query_as(
        r#"
        INSERT INTO plan_modules (
            plan_id, module_id, is_included, max_students, max_staff, max_storage_gb
        ) VALUES ($1, $2, $3, $4, $5, $6)
        ON CONFLICT (plan_id, module_id) 
        DO UPDATE SET 
            is_included = $3,
            max_students = COALESCE($4, plan_modules.max_students),
            max_staff = COALESCE($5, plan_modules.max_staff),
            max_storage_gb = COALESCE($6, plan_modules.max_storage_gb),
            updated_at = NOW()
        RETURNING *
        "#
    )
    .bind(plan_id)
    .bind(module_id)
    .bind(is_included)
    .bind(max_students)
    .bind(max_staff)
    .bind(max_storage_gb)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    
    Ok(Json(plan_module))
}

/// Get available modules for a school (based on plan)
pub async fn get_available_modules_for_school(
    State(state): State<Arc<AppState>>,
    Path(school_id): Path<Uuid>,
) -> Result<Json<Vec<serde_json::Value>>, StatusCode> {
    let modules: Vec<serde_json::Value> = sqlx::query_scalar::<_, serde_json::Value>(
        r#"
        SELECT COALESCE(json_agg(
            json_build_object(
                'id', m.id,
                'name', m.name,
                'code', m.code,
                'description', m.description,
                'category', m.category,
                'icon', m.icon,
                'is_core_module', m.is_core_module,
                'is_premium', m.is_premium,
                'additional_price', m.additional_price,
                'is_enabled', COALESCE(sm.is_enabled, m.is_enabled_by_default AND pm.is_included),
                'is_included_in_plan', COALESCE(pm.is_included, false),
                'max_students', pm.max_students,
                'dependencies', m.dependencies
            ) ORDER BY m.category, m.display_order
        ), '[]'::json)
        FROM saas_modules m
        LEFT JOIN plan_modules pm ON pm.module_id = m.id 
            AND pm.plan_id = (SELECT plan_id FROM saas_schools WHERE id = $1)
        LEFT JOIN school_modules sm ON sm.module_id = m.id AND sm.school_id = $1
        WHERE m.is_active = true
        "#
    )
    .bind(school_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .and_then(|v| serde_json::from_value(v).ok())
    .unwrap_or_default();
    
    Ok(Json(modules))
}
