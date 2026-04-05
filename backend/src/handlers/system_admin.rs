//! System Administration Module
//!
//! Provides comprehensive system administration functionality including:
//! - System Settings management
//! - Backup Management
//! - Maintenance Windows
//! - System Logs
//! - Audit Trail
//! - Security Incidents
//! - Performance Metrics
//! - Feature Flags

use axum::{
    extract::{Path, Query, State},
    http::StatusCode,
    Extension, Json,
};
use chrono::{NaiveDate, NaiveDateTime, Utc};
use serde::{Deserialize, Serialize};
use sqlx::FromRow;
use std::sync::Arc;
use uuid::Uuid;
use validator::Validate;

use crate::middleware::auth::AuthUser;
use crate::AppState;

// =============================================================================
// Admin Role Check Helper
// =============================================================================

fn require_admin(auth: &AuthUser) -> Result<(), StatusCode> {
    if auth.role != "admin" && auth.role != "super_admin" {
        return Err(StatusCode::FORBIDDEN);
    }
    Ok(())
}

// =============================================================================
// System Settings
// =============================================================================

#[derive(Debug, Serialize, Deserialize, FromRow)]
pub struct SystemSetting {
    pub id: Uuid,
    pub tenant_id: Option<Uuid>,
    pub setting_key: String,
    pub setting_value: String,
    pub setting_type: String,
    pub description: Option<String>,
    pub is_editable: bool,
    pub is_sensitive: bool,
    pub category: String,
    pub created_at: NaiveDateTime,
    pub updated_at: NaiveDateTime,
}

#[derive(Debug, Deserialize, Validate)]
pub struct UpdateSettingRequest {
    #[validate(length(min = 1))]
    pub setting_value: String,
}

#[derive(Debug, Deserialize)]
pub struct SettingQuery {
    pub category: Option<String>,
    pub key: Option<String>,
}

/// GET /api/v1/admin/settings - List system settings
pub async fn list_settings(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Query(query): Query<SettingQuery>,
) -> Result<Json<Vec<SystemSetting>>, StatusCode> {
    require_admin(&auth)?;

    let tenant_id: Option<Uuid> = auth.tenant_id.parse().ok();

    let settings = if let Some(category) = query.category {
        sqlx::query_as::<_, SystemSetting>("SELECT * FROM system_settings 
             WHERE (tenant_id = $1 OR tenant_id IS NULL) AND category = $2
             ORDER BY setting_key")
        .bind(tenant_id)
        .bind(category)
        .fetch_all(&state.db)
        .await
    } else if let Some(key) = query.key {
        sqlx::query_as::<_, SystemSetting>("SELECT * FROM system_settings 
             WHERE (tenant_id = $1 OR tenant_id IS NULL) AND setting_key ILIKE $2
             ORDER BY setting_key")
        .bind(tenant_id)
        .bind(format!("%{}%", key))
        .fetch_all(&state.db)
        .await
    } else {
        sqlx::query_as::<_, SystemSetting>("SELECT * FROM system_settings 
             WHERE tenant_id = $1 OR tenant_id IS NULL
             ORDER BY category, setting_key")
        .bind(tenant_id)
        .fetch_all(&state.db)
        .await
    }
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(settings))
}

/// GET /api/v1/admin/settings/:key - Get a specific setting
pub async fn get_setting(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(key): Path<String>,
) -> Result<Json<SystemSetting>, StatusCode> {
    require_admin(&auth)?;

    let tenant_id: Option<Uuid> = auth.tenant_id.parse().ok();

    let setting = sqlx::query_as::<_, SystemSetting>("SELECT * FROM system_settings 
         WHERE setting_key = $1 AND (tenant_id = $2 OR tenant_id IS NULL)
         ORDER BY tenant_id NULLS LAST
         LIMIT 1")
    .bind(&key)
    .bind(tenant_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    Ok(Json(setting))
}

/// PUT /api/v1/admin/settings/:key - Update a setting
pub async fn update_setting(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(key): Path<String>,
    Json(payload): Json<UpdateSettingRequest>,
) -> Result<Json<SystemSetting>, StatusCode> {
    require_admin(&auth)?;

    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let setting = sqlx::query_as::<_, SystemSetting>(r#"UPDATE system_settings 
           SET setting_value = $1, updated_at = NOW()
           WHERE setting_key = $2 AND (tenant_id = $3 OR tenant_id IS NULL) AND is_editable = true
           RETURNING *"#)
    .bind(&payload.setting_value)
    .bind(&key)
    .bind(tenant_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    Ok(Json(setting))
}

/// POST /api/v1/admin/settings/:key/reset - Reset a setting to default
pub async fn reset_setting(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(key): Path<String>,
) -> Result<Json<SystemSetting>, StatusCode> {
    require_admin(&auth)?;

    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    // Get the default value from the system setting (tenant_id IS NULL)
    let default_setting: SystemSetting = sqlx::query_as(
        "SELECT * FROM system_settings WHERE setting_key = $1 AND tenant_id IS NULL",
    )
    .bind(&key)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    // Update tenant-specific setting to match default
    let setting = sqlx::query_as::<_, SystemSetting>(r#"UPDATE system_settings 
           SET setting_value = $1, updated_at = NOW()
           WHERE setting_key = $2 AND tenant_id = $3 AND is_editable = true
           RETURNING *"#)
    .bind(&default_setting.setting_value)
    .bind(&key)
    .bind(tenant_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    Ok(Json(setting))
}

// =============================================================================
// Backup Management
// =============================================================================

#[derive(Debug, Serialize, Deserialize, FromRow)]
pub struct BackupConfig {
    pub id: Uuid,
    pub tenant_id: Uuid,
    pub name: String,
    pub backup_type: String,
    pub schedule: Option<String>,
    pub storage_location: String,
    pub retention_days: i32,
    pub include_attachments: bool,
    pub is_active: bool,
    pub last_run_at: Option<NaiveDateTime>,
    pub created_by: Uuid,
    pub created_at: NaiveDateTime,
    pub updated_at: NaiveDateTime,
}

#[derive(Debug, Serialize, Deserialize, FromRow)]
pub struct BackupLog {
    pub id: Uuid,
    pub config_id: Uuid,
    pub backup_name: String,
    pub status: String,
    pub file_path: Option<String>,
    pub file_size: Option<i64>,
    pub started_at: NaiveDateTime,
    pub completed_at: Option<NaiveDateTime>,
    pub error_message: Option<String>,
    pub created_by: Uuid,
}

#[derive(Debug, Deserialize, Validate)]
pub struct CreateBackupConfigRequest {
    #[validate(length(min = 1, max = 200))]
    pub name: String,
    #[validate(length(min = 1))]
    pub backup_type: String,
    pub schedule: Option<String>,
    pub storage_location: String,
    pub retention_days: i32,
    pub include_attachments: bool,
}

#[derive(Debug, Deserialize, Validate)]
pub struct UpdateBackupConfigRequest {
    pub name: Option<String>,
    pub schedule: Option<String>,
    pub storage_location: Option<String>,
    pub retention_days: Option<i32>,
    pub include_attachments: Option<bool>,
    pub is_active: Option<bool>,
}

#[derive(Debug, Deserialize)]
pub struct BackupLogQuery {
    pub config_id: Option<String>,
    pub status: Option<String>,
    pub limit: Option<i64>,
}

/// GET /api/v1/admin/backups/configs - List backup configurations
pub async fn list_backup_configs(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
) -> Result<Json<Vec<BackupConfig>>, StatusCode> {
    require_admin(&auth)?;

    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let configs = sqlx::query_as::<_, BackupConfig>("SELECT * FROM backup_configs WHERE tenant_id = $1 ORDER BY created_at DESC")
    .bind(tenant_id)
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(configs))
}

/// POST /api/v1/admin/backups/configs - Create backup configuration
pub async fn create_backup_config(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(payload): Json<CreateBackupConfigRequest>,
) -> Result<(StatusCode, Json<BackupConfig>), StatusCode> {
    require_admin(&auth)?;
    payload.validate().map_err(|_| StatusCode::BAD_REQUEST)?;

    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;
    let user_id: Uuid = auth.user_id.parse().map_err(|_| StatusCode::BAD_REQUEST)?;

    let config = sqlx::query_as::<_, BackupConfig>(r#"INSERT INTO backup_configs 
           (id, tenant_id, name, backup_type, schedule, storage_location, 
            retention_days, include_attachments, is_active, created_by, created_at, updated_at)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, true, $9, NOW(), NOW())
           RETURNING *"#)
    .bind(Uuid::new_v4())
    .bind(tenant_id)
    .bind(&payload.name)
    .bind(&payload.backup_type)
    .bind(&payload.schedule)
    .bind(&payload.storage_location)
    .bind(payload.retention_days)
    .bind(payload.include_attachments)
    .bind(user_id)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok((StatusCode::CREATED, Json(config)))
}

/// PUT /api/v1/admin/backups/configs/:id - Update backup configuration
pub async fn update_backup_config(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
    Json(payload): Json<UpdateBackupConfigRequest>,
) -> Result<Json<BackupConfig>, StatusCode> {
    require_admin(&auth)?;

    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let config = sqlx::query_as::<_, BackupConfig>(r#"UPDATE backup_configs 
           SET name = COALESCE($1, name),
               schedule = COALESCE($2, schedule),
               storage_location = COALESCE($3, storage_location),
               retention_days = COALESCE($4, retention_days),
               include_attachments = COALESCE($5, include_attachments),
               is_active = COALESCE($6, is_active),
               updated_at = NOW()
           WHERE id = $7 AND tenant_id = $8
           RETURNING *"#)
    .bind(&payload.name)
    .bind(&payload.schedule)
    .bind(&payload.storage_location)
    .bind(payload.retention_days)
    .bind(payload.include_attachments)
    .bind(payload.is_active)
    .bind(id)
    .bind(tenant_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    Ok(Json(config))
}

/// DELETE /api/v1/admin/backups/configs/:id - Delete backup configuration
pub async fn delete_backup_config(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
) -> Result<StatusCode, StatusCode> {
    require_admin(&auth)?;

    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let result = sqlx::query("DELETE FROM backup_configs WHERE id = $1 AND tenant_id = $2")
    .bind(id)
    .bind(tenant_id)
    .execute(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    if result.rows_affected() == 0 {
        return Err(StatusCode::NOT_FOUND);
    }

    Ok(StatusCode::NO_CONTENT)
}

/// POST /api/v1/admin/backups/run/:config_id - Trigger a backup
pub async fn create_backup(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(config_id): Path<Uuid>,
) -> Result<(StatusCode, Json<BackupLog>), StatusCode> {
    require_admin(&auth)?;

    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;
    let user_id: Uuid = auth.user_id.parse().map_err(|_| StatusCode::BAD_REQUEST)?;

    // Verify config exists and belongs to tenant
    let config: BackupConfig = sqlx::query_as(
        "SELECT * FROM backup_configs WHERE id = $1 AND tenant_id = $2",
    )
    .bind(config_id)
    .bind(tenant_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    let backup_name = format!(
        "{}_{}",
        config.name,
        Utc::now().format("%Y%m%d_%H%M%S")
    );

    let log = sqlx::query_as::<_, BackupLog>(r#"INSERT INTO backup_logs 
           (id, config_id, backup_name, status, started_at, created_by)
           VALUES ($1, $2, $3, 'running', NOW(), $4)
           RETURNING *"#)
    .bind(Uuid::new_v4())
    .bind(config_id)
    .bind(&backup_name)
    .bind(user_id)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    // In a real implementation, this would trigger a background job

    Ok((StatusCode::CREATED, Json(log)))
}

/// POST /api/v1/admin/backups/:id/restore - Restore from backup
pub async fn restore_backup(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    require_admin(&auth)?;

    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    // Verify backup exists and belongs to tenant
    let backup: BackupLog = sqlx::query_as(
        r#"SELECT bl.* FROM backup_logs bl
           JOIN backup_configs bc ON bl.config_id = bc.id
           WHERE bl.id = $1 AND bc.tenant_id = $2 AND bl.status = 'completed'"#,
    )
    .bind(id)
    .bind(tenant_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    // In a real implementation, this would trigger a restore process

    Ok(Json(serde_json::json!({
        "message": "Restore process initiated",
        "backup_id": backup.id,
        "backup_name": backup.backup_name,
        "status": "queued"
    })))
}

/// GET /api/v1/admin/backups/logs - List backup logs
pub async fn list_backup_logs(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Query(query): Query<BackupLogQuery>,
) -> Result<Json<Vec<BackupLog>>, StatusCode> {
    require_admin(&auth)?;

    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;
    let limit: i64 = query.limit.unwrap_or(50).clamp(1, 100) as i64;

    let logs = if let Some(config_id) = query.config_id {
        let config_uuid: Uuid = config_id.parse().map_err(|_| StatusCode::BAD_REQUEST)?;
        sqlx::query_as::<_, BackupLog>(r#"SELECT bl.* FROM backup_logs bl
               JOIN backup_configs bc ON bl.config_id = bc.id
               WHERE bc.tenant_id = $1 AND bl.config_id = $2
               ORDER BY bl.started_at DESC
               LIMIT $3"#)
        .bind(tenant_id)
        .bind(config_uuid)
        .bind(limit)
        .fetch_all(&state.db)
        .await
    } else if let Some(status) = query.status {
        sqlx::query_as::<_, BackupLog>(r#"SELECT bl.* FROM backup_logs bl
               JOIN backup_configs bc ON bl.config_id = bc.id
               WHERE bc.tenant_id = $1 AND bl.status = $2
               ORDER BY bl.started_at DESC
               LIMIT $3"#)
        .bind(tenant_id)
        .bind(status)
        .bind(limit)
        .fetch_all(&state.db)
        .await
    } else {
        sqlx::query_as::<_, BackupLog>(r#"SELECT bl.* FROM backup_logs bl
               JOIN backup_configs bc ON bl.config_id = bc.id
               WHERE bc.tenant_id = $1
               ORDER BY bl.started_at DESC
               LIMIT $2"#)
        .bind(tenant_id)
        .bind(limit)
        .fetch_all(&state.db)
        .await
    }
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(logs))
}

/// GET /api/v1/admin/backups/:id/download - Download backup file
pub async fn download_backup(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    require_admin(&auth)?;

    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let backup: BackupLog = sqlx::query_as(
        r#"SELECT bl.* FROM backup_logs bl
           JOIN backup_configs bc ON bl.config_id = bc.id
           WHERE bl.id = $1 AND bc.tenant_id = $2 AND bl.status = 'completed'"#,
    )
    .bind(id)
    .bind(tenant_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    Ok(Json(serde_json::json!({
        "backup_id": backup.id,
        "backup_name": backup.backup_name,
        "download_url": backup.file_path,
        "file_size": backup.file_size,
        "expires_at": Utc::now().timestamp() + 3600 // 1 hour
    })))
}

// =============================================================================
// Maintenance Windows
// =============================================================================

#[derive(Debug, Serialize, Deserialize, FromRow)]
pub struct MaintenanceWindow {
    pub id: Uuid,
    pub tenant_id: Option<Uuid>,
    pub title: String,
    pub description: Option<String>,
    pub start_time: NaiveDateTime,
    pub end_time: NaiveDateTime,
    pub status: String,
    pub affected_services: Vec<String>,
    pub created_by: Uuid,
    pub created_at: NaiveDateTime,
    pub updated_at: NaiveDateTime,
}

#[derive(Debug, Deserialize, Validate)]
pub struct CreateMaintenanceRequest {
    #[validate(length(min = 1, max = 200))]
    pub title: String,
    pub description: Option<String>,
    pub start_time: String,
    pub end_time: String,
    pub affected_services: Vec<String>,
}

#[derive(Debug, Deserialize, Validate)]
pub struct UpdateMaintenanceRequest {
    pub title: Option<String>,
    pub description: Option<String>,
    pub start_time: Option<String>,
    pub end_time: Option<String>,
    pub status: Option<String>,
    pub affected_services: Option<Vec<String>>,
}

#[derive(Debug, Deserialize)]
pub struct MaintenanceQuery {
    pub status: Option<String>,
    pub upcoming: Option<bool>,
}

/// GET /api/v1/admin/maintenance - List maintenance windows
pub async fn list_maintenance_windows(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Query(query): Query<MaintenanceQuery>,
) -> Result<Json<Vec<MaintenanceWindow>>, StatusCode> {
    require_admin(&auth)?;

    let tenant_id: Option<Uuid> = auth.tenant_id.parse().ok();

    let windows = if query.upcoming == Some(true) {
        sqlx::query_as::<_, MaintenanceWindow>(r#"SELECT * FROM maintenance_windows 
               WHERE (tenant_id = $1 OR tenant_id IS NULL) 
               AND start_time > NOW()
               ORDER BY start_time"#)
        .bind(tenant_id)
        .fetch_all(&state.db)
        .await
    } else if let Some(status) = query.status {
        sqlx::query_as::<_, MaintenanceWindow>("SELECT * FROM maintenance_windows 
             WHERE (tenant_id = $1 OR tenant_id IS NULL) AND status = $2
             ORDER BY start_time DESC")
        .bind(tenant_id)
        .bind(status)
        .fetch_all(&state.db)
        .await
    } else {
        sqlx::query_as::<_, MaintenanceWindow>("SELECT * FROM maintenance_windows 
             WHERE tenant_id = $1 OR tenant_id IS NULL
             ORDER BY start_time DESC")
        .bind(tenant_id)
        .fetch_all(&state.db)
        .await
    }
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(windows))
}

/// POST /api/v1/admin/maintenance - Create maintenance window
pub async fn create_maintenance_window(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(payload): Json<CreateMaintenanceRequest>,
) -> Result<(StatusCode, Json<MaintenanceWindow>), StatusCode> {
    require_admin(&auth)?;
    payload.validate().map_err(|_| StatusCode::BAD_REQUEST)?;

    let tenant_id: Option<Uuid> = auth.tenant_id.parse().ok();
    let user_id: Uuid = auth.user_id.parse().map_err(|_| StatusCode::BAD_REQUEST)?;

    let start_time = NaiveDateTime::parse_from_str(&payload.start_time, "%Y-%m-%dT%H:%M:%S")
        .map_err(|_| StatusCode::BAD_REQUEST)?;
    let end_time = NaiveDateTime::parse_from_str(&payload.end_time, "%Y-%m-%dT%H:%M:%S")
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let window = sqlx::query_as::<_, MaintenanceWindow>(r#"INSERT INTO maintenance_windows 
           (id, tenant_id, title, description, start_time, end_time, status, 
            affected_services, created_by, created_at, updated_at)
           VALUES ($1, $2, $3, $4, $5, $6, 'scheduled', $7, $8, NOW(), NOW())
           RETURNING *"#)
    .bind(Uuid::new_v4())
    .bind(tenant_id)
    .bind(&payload.title)
    .bind(&payload.description)
    .bind(start_time)
    .bind(end_time)
    .bind(&payload.affected_services)
    .bind(user_id)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok((StatusCode::CREATED, Json(window)))
}

/// PUT /api/v1/admin/maintenance/:id - Update maintenance window
pub async fn update_maintenance_window(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
    Json(payload): Json<UpdateMaintenanceRequest>,
) -> Result<Json<MaintenanceWindow>, StatusCode> {
    require_admin(&auth)?;

    let tenant_id: Option<Uuid> = auth.tenant_id.parse().ok();

    let start_time = payload
        .start_time
        .as_ref()
        .map(|s| NaiveDateTime::parse_from_str(s, "%Y-%m-%dT%H:%M:%S").ok())
        .flatten();
    let end_time = payload
        .end_time
        .as_ref()
        .map(|s| NaiveDateTime::parse_from_str(s, "%Y-%m-%dT%H:%M:%S").ok())
        .flatten();

    let window = sqlx::query_as::<_, MaintenanceWindow>(r#"UPDATE maintenance_windows 
           SET title = COALESCE($1, title),
               description = COALESCE($2, description),
               start_time = COALESCE($3, start_time),
               end_time = COALESCE($4, end_time),
               status = COALESCE($5, status),
               affected_services = COALESCE($6, affected_services),
               updated_at = NOW()
           WHERE id = $7 AND (tenant_id = $8 OR tenant_id IS NULL)
           RETURNING *"#)
    .bind(&payload.title)
    .bind(&payload.description)
    .bind(start_time)
    .bind(end_time)
    .bind(&payload.status)
    .bind(&payload.affected_services)
    .bind(id)
    .bind(tenant_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    Ok(Json(window))
}

/// DELETE /api/v1/admin/maintenance/:id - Delete maintenance window
pub async fn delete_maintenance_window(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
) -> Result<StatusCode, StatusCode> {
    require_admin(&auth)?;

    let tenant_id: Option<Uuid> = auth.tenant_id.parse().ok();

    let result = sqlx::query("DELETE FROM maintenance_windows WHERE id = $1 AND (tenant_id = $2 OR tenant_id IS NULL)")
    .bind(id)
    .bind(tenant_id)
    .execute(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    if result.rows_affected() == 0 {
        return Err(StatusCode::NOT_FOUND);
    }

    Ok(StatusCode::NO_CONTENT)
}

// =============================================================================
// System Logs
// =============================================================================

#[derive(Debug, Serialize, Deserialize, FromRow)]
pub struct SystemLog {
    pub id: Uuid,
    pub tenant_id: Option<Uuid>,
    pub log_level: String,
    pub component: String,
    pub message: String,
    pub context: Option<serde_json::Value>,
    pub user_id: Option<Uuid>,
    pub ip_address: Option<String>,
    pub user_agent: Option<String>,
    pub created_at: NaiveDateTime,
}

#[derive(Debug, Deserialize)]
pub struct SystemLogQuery {
    pub level: Option<String>,
    pub component: Option<String>,
    pub date_from: Option<String>,
    pub date_to: Option<String>,
    pub search: Option<String>,
    pub limit: Option<i64>,
}

/// GET /api/v1/admin/logs - List system logs
pub async fn list_system_logs(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Query(query): Query<SystemLogQuery>,
) -> Result<Json<Vec<SystemLog>>, StatusCode> {
    require_admin(&auth)?;

    let tenant_id: Option<Uuid> = auth.tenant_id.parse().ok();
    let limit = query.limit.unwrap_or(100).clamp(1, 500);

    let mut logs = if let Some(level) = query.level {
        sqlx::query_as::<_, SystemLog>("SELECT * FROM system_logs 
             WHERE (tenant_id = $1 OR tenant_id IS NULL) AND log_level = $2
             ORDER BY created_at DESC
             LIMIT $3")
        .bind(tenant_id)
        .bind(level)
        .bind(limit)
        .fetch_all(&state.db)
        .await
    } else if let Some(component) = query.component {
        sqlx::query_as::<_, SystemLog>("SELECT * FROM system_logs 
             WHERE (tenant_id = $1 OR tenant_id IS NULL) AND component = $2
             ORDER BY created_at DESC
             LIMIT $3")
        .bind(tenant_id)
        .bind(component)
        .bind(limit)
        .fetch_all(&state.db)
        .await
    } else {
        sqlx::query_as::<_, SystemLog>("SELECT * FROM system_logs 
             WHERE tenant_id = $1 OR tenant_id IS NULL
             ORDER BY created_at DESC
             LIMIT $2")
        .bind(tenant_id)
        .bind(limit)
        .fetch_all(&state.db)
        .await
    }
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    // Apply date filters if provided
    if let Some(date_from) = query.date_from {
        if let Ok(date) = NaiveDate::parse_from_str(&date_from, "%Y-%m-%d") {
            let datetime = date.and_hms_opt(0, 0, 0).unwrap();
            logs.retain(|log| log.created_at >= datetime);
        }
    }

    if let Some(date_to) = query.date_to {
        if let Ok(date) = NaiveDate::parse_from_str(&date_to, "%Y-%m-%d") {
            let datetime = date.and_hms_opt(23, 59, 59).unwrap();
            logs.retain(|log| log.created_at <= datetime);
        }
    }

    if let Some(search) = query.search {
        let search_lower = search.to_lowercase();
        logs.retain(|log| {
            log.message.to_lowercase().contains(&search_lower)
                || log.component.to_lowercase().contains(&search_lower)
        });
    }

    Ok(Json(logs))
}

/// GET /api/v1/admin/logs/filter - Filter system logs with advanced criteria
pub async fn filter_system_logs(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Query(query): Query<SystemLogQuery>,
) -> Result<Json<Vec<SystemLog>>, StatusCode> {
    require_admin(&auth)?;

    let tenant_id: Option<Uuid> = auth.tenant_id.parse().ok();
    let limit = query.limit.unwrap_or(100).clamp(1, 500);

    // Build dynamic query based on filters
    let mut sql = String::from(
        "SELECT * FROM system_logs WHERE (tenant_id = $1 OR tenant_id IS NULL)"
    );
    let mut param_idx = 2;

    if query.level.is_some() {
        sql.push_str(&format!(" AND log_level = ${}", param_idx));
        param_idx += 1;
    }
    if query.component.is_some() {
        sql.push_str(&format!(" AND component = ${}", param_idx));
        param_idx += 1;
    }
    if query.date_from.is_some() {
        sql.push_str(&format!(" AND created_at >= ${}", param_idx));
        param_idx += 1;
    }
    if query.date_to.is_some() {
        sql.push_str(&format!(" AND created_at <= ${}", param_idx));
        param_idx += 1;
    }
    if query.search.is_some() {
        sql.push_str(&format!(" AND message ILIKE ${}", param_idx));
    }

    sql.push_str(&format!(" ORDER BY created_at DESC LIMIT ${}", param_idx));

    let mut q = sqlx::query_as::<_, SystemLog>(&sql).bind(tenant_id);

    if let Some(level) = query.level {
        q = q.bind(level);
    }
    if let Some(component) = query.component {
        q = q.bind(component);
    }
    if let Some(date_from) = query.date_from {
        if let Ok(date) = NaiveDate::parse_from_str(&date_from, "%Y-%m-%d") {
            q = q.bind(date.and_hms_opt(0, 0, 0).unwrap());
        }
    }
    if let Some(date_to) = query.date_to {
        if let Ok(date) = NaiveDate::parse_from_str(&date_to, "%Y-%m-%d") {
            q = q.bind(date.and_hms_opt(23, 59, 59).unwrap());
        }
    }
    if let Some(search) = query.search {
        q = q.bind(format!("%{}%", search));
    }

    let logs = q.bind(limit).fetch_all(&state.db).await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(logs))
}

/// GET /api/v1/admin/logs/export - Export system logs
pub async fn export_system_logs(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Query(query): Query<SystemLogQuery>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    require_admin(&auth)?;

    let tenant_id: Option<Uuid> = auth.tenant_id.parse().ok();

    let logs = sqlx::query_as::<_, SystemLog>("SELECT * FROM system_logs 
         WHERE tenant_id = $1 OR tenant_id IS NULL
         ORDER BY created_at DESC
         LIMIT 10000")
    .bind(tenant_id)
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    let export_filename = format!("system_logs_{}.json", Utc::now().format("%Y%m%d_%H%M%S"));

    Ok(Json(serde_json::json!({
        "filename": export_filename,
        "total_records": logs.len(),
        "generated_at": Utc::now().to_rfc3339(),
        "logs": logs
    })))
}

// =============================================================================
// Audit Trail
// =============================================================================

#[derive(Debug, Serialize, Deserialize, FromRow)]
pub struct AuditTrailEntry {
    pub id: Uuid,
    pub tenant_id: Uuid,
    pub user_id: Uuid,
    pub user_email: String,
    pub action: String,
    pub resource_type: String,
    pub resource_id: Option<String>,
    pub old_values: Option<serde_json::Value>,
    pub new_values: Option<serde_json::Value>,
    pub ip_address: Option<String>,
    pub user_agent: Option<String>,
    pub created_at: NaiveDateTime,
}

#[derive(Debug, Deserialize)]
pub struct AuditTrailQuery {
    pub user_id: Option<String>,
    pub action: Option<String>,
    pub resource_type: Option<String>,
    pub resource_id: Option<String>,
    pub date_from: Option<String>,
    pub date_to: Option<String>,
    pub page: Option<i64>,
    pub per_page: Option<i64>,
}

/// GET /api/v1/admin/audit-trail - List audit trail entries
pub async fn list_audit_trail(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Query(query): Query<AuditTrailQuery>,
) -> Result<Json<Vec<AuditTrailEntry>>, StatusCode> {
    require_admin(&auth)?;

    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;
    let limit = query.per_page.unwrap_or(50).clamp(1, 100);
    let offset = (query.page.unwrap_or(1).saturating_sub(1) * limit) as i64;

    let entries = sqlx::query_as::<_, AuditTrailEntry>(r#"SELECT at.*, u.email as user_email FROM audit_trail at
           JOIN users u ON at.user_id = u.id
           WHERE at.tenant_id = $1
           ORDER BY at.created_at DESC
           LIMIT $2 OFFSET $3"#)
    .bind(tenant_id)
    .bind(limit)
    .bind(offset)
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(entries))
}

/// GET /api/v1/admin/audit-trail/filter - Filter audit trail with criteria
pub async fn filter_audit_trail(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Query(query): Query<AuditTrailQuery>,
) -> Result<Json<Vec<AuditTrailEntry>>, StatusCode> {
    require_admin(&auth)?;

    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;
    let limit = query.per_page.unwrap_or(50).clamp(1, 100);
    let offset = (query.page.unwrap_or(1).saturating_sub(1) * limit) as i64;

    let mut sql = String::from(
        r#"SELECT at.*, u.email as user_email FROM audit_trail at
           JOIN users u ON at.user_id = u.id
           WHERE at.tenant_id = $1"#
    );
    let mut param_idx = 2;

    if query.user_id.is_some() {
        sql.push_str(&format!(" AND at.user_id = ${}", param_idx));
        param_idx += 1;
    }
    if query.action.is_some() {
        sql.push_str(&format!(" AND at.action = ${}", param_idx));
        param_idx += 1;
    }
    if query.resource_type.is_some() {
        sql.push_str(&format!(" AND at.resource_type = ${}", param_idx));
        param_idx += 1;
    }
    if query.resource_id.is_some() {
        sql.push_str(&format!(" AND at.resource_id = ${}", param_idx));
        param_idx += 1;
    }
    if query.date_from.is_some() {
        sql.push_str(&format!(" AND at.created_at >= ${}", param_idx));
        param_idx += 1;
    }
    if query.date_to.is_some() {
        sql.push_str(&format!(" AND at.created_at <= ${}", param_idx));
        param_idx += 1;
    }

    sql.push_str(&format!(" ORDER BY at.created_at DESC LIMIT ${} OFFSET ${}", param_idx, param_idx + 1));

    let mut q = sqlx::query_as::<_, AuditTrailEntry>(&sql).bind(tenant_id);

    if let Some(user_id) = query.user_id {
        let user_uuid: Uuid = user_id.parse().map_err(|_| StatusCode::BAD_REQUEST)?;
        q = q.bind(user_uuid);
    }
    if let Some(action) = query.action {
        q = q.bind(action);
    }
    if let Some(resource_type) = query.resource_type {
        q = q.bind(resource_type);
    }
    if let Some(resource_id) = query.resource_id {
        q = q.bind(resource_id);
    }
    if let Some(date_from) = query.date_from {
        if let Ok(date) = NaiveDate::parse_from_str(&date_from, "%Y-%m-%d") {
            q = q.bind(date.and_hms_opt(0, 0, 0).unwrap());
        }
    }
    if let Some(date_to) = query.date_to {
        if let Ok(date) = NaiveDate::parse_from_str(&date_to, "%Y-%m-%d") {
            q = q.bind(date.and_hms_opt(23, 59, 59).unwrap());
        }
    }

    let entries = q.bind(limit).bind(offset).fetch_all(&state.db).await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(entries))
}

/// GET /api/v1/admin/audit-trail/export - Export audit trail
pub async fn export_audit_trail(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Query(query): Query<AuditTrailQuery>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    require_admin(&auth)?;

    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let entries = sqlx::query_as::<_, AuditTrailEntry>(r#"SELECT at.*, u.email as user_email FROM audit_trail at
           JOIN users u ON at.user_id = u.id
           WHERE at.tenant_id = $1
           ORDER BY at.created_at DESC
           LIMIT 10000"#)
    .bind(tenant_id)
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    let export_filename = format!("audit_trail_{}.json", Utc::now().format("%Y%m%d_%H%M%S"));

    Ok(Json(serde_json::json!({
        "filename": export_filename,
        "total_records": entries.len(),
        "generated_at": Utc::now().to_rfc3339(),
        "entries": entries
    })))
}

// =============================================================================
// Security Incidents
// =============================================================================

#[derive(Debug, Serialize, Deserialize, FromRow)]
pub struct SecurityIncident {
    pub id: Uuid,
    pub tenant_id: Option<Uuid>,
    pub incident_type: String,
    pub severity: String,
    pub title: String,
    pub description: Option<String>,
    pub status: String,
    pub detected_at: NaiveDateTime,
    pub resolved_at: Option<NaiveDateTime>,
    pub resolved_by: Option<Uuid>,
    pub affected_user_id: Option<Uuid>,
    pub ip_address: Option<String>,
    pub user_agent: Option<String>,
    pub metadata: Option<serde_json::Value>,
    pub created_at: NaiveDateTime,
    pub updated_at: NaiveDateTime,
}

#[derive(Debug, Deserialize)]
pub struct IncidentQuery {
    pub status: Option<String>,
    pub severity: Option<String>,
    pub incident_type: Option<String>,
}

#[derive(Debug, Deserialize, Validate)]
pub struct UpdateIncidentStatusRequest {
    pub status: String,
    pub resolution_notes: Option<String>,
}

#[derive(Debug, Deserialize, Validate)]
pub struct ResolveIncidentRequest {
    pub resolution_notes: String,
}

/// GET /api/v1/admin/security/incidents - List security incidents
pub async fn list_security_incidents(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Query(query): Query<IncidentQuery>,
) -> Result<Json<Vec<SecurityIncident>>, StatusCode> {
    require_admin(&auth)?;

    let tenant_id: Option<Uuid> = auth.tenant_id.parse().ok();

    let incidents = if let Some(status) = query.status {
        sqlx::query_as::<_, SecurityIncident>("SELECT * FROM security_incidents 
             WHERE (tenant_id = $1 OR tenant_id IS NULL) AND status = $2
             ORDER BY detected_at DESC")
        .bind(tenant_id)
        .bind(status)
        .fetch_all(&state.db)
        .await
    } else if let Some(severity) = query.severity {
        sqlx::query_as::<_, SecurityIncident>("SELECT * FROM security_incidents 
             WHERE (tenant_id = $1 OR tenant_id IS NULL) AND severity = $2
             ORDER BY detected_at DESC")
        .bind(tenant_id)
        .bind(severity)
        .fetch_all(&state.db)
        .await
    } else if let Some(incident_type) = query.incident_type {
        sqlx::query_as::<_, SecurityIncident>("SELECT * FROM security_incidents 
             WHERE (tenant_id = $1 OR tenant_id IS NULL) AND incident_type = $2
             ORDER BY detected_at DESC")
        .bind(tenant_id)
        .bind(incident_type)
        .fetch_all(&state.db)
        .await
    } else {
        sqlx::query_as::<_, SecurityIncident>("SELECT * FROM security_incidents 
             WHERE tenant_id = $1 OR tenant_id IS NULL
             ORDER BY detected_at DESC")
        .bind(tenant_id)
        .fetch_all(&state.db)
        .await
    }
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(incidents))
}

/// GET /api/v1/admin/security/incidents/:id - Get a specific incident
pub async fn get_security_incident(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
) -> Result<Json<SecurityIncident>, StatusCode> {
    require_admin(&auth)?;

    let tenant_id: Option<Uuid> = auth.tenant_id.parse().ok();

    let incident = sqlx::query_as::<_, SecurityIncident>("SELECT * FROM security_incidents 
         WHERE id = $1 AND (tenant_id = $2 OR tenant_id IS NULL)")
    .bind(id)
    .bind(tenant_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    Ok(Json(incident))
}

/// PUT /api/v1/admin/security/incidents/:id/status - Update incident status
pub async fn update_incident_status(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
    Json(payload): Json<UpdateIncidentStatusRequest>,
) -> Result<Json<SecurityIncident>, StatusCode> {
    require_admin(&auth)?;

    let tenant_id: Option<Uuid> = auth.tenant_id.parse().ok();

    let incident = sqlx::query_as::<_, SecurityIncident>(r#"UPDATE security_incidents 
           SET status = $1,
               updated_at = NOW()
           WHERE id = $2 AND (tenant_id = $3 OR tenant_id IS NULL)
           RETURNING *"#)
    .bind(&payload.status)
    .bind(id)
    .bind(tenant_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    Ok(Json(incident))
}

/// POST /api/v1/admin/security/incidents/:id/resolve - Resolve an incident
pub async fn resolve_incident(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
    Json(payload): Json<ResolveIncidentRequest>,
) -> Result<Json<SecurityIncident>, StatusCode> {
    require_admin(&auth)?;

    let tenant_id: Option<Uuid> = auth.tenant_id.parse().ok();
    let user_id: Uuid = auth.user_id.parse().map_err(|_| StatusCode::BAD_REQUEST)?;

    let incident = sqlx::query_as::<_, SecurityIncident>(r#"UPDATE security_incidents 
           SET status = 'resolved',
               resolved_at = NOW(),
               resolved_by = $1,
               updated_at = NOW()
           WHERE id = $2 AND (tenant_id = $3 OR tenant_id IS NULL)
           RETURNING *"#)
    .bind(user_id)
    .bind(id)
    .bind(tenant_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    // Store resolution notes in metadata
    let _ = sqlx::query("UPDATE security_incidents 
         SET metadata = jsonb_set(COALESCE(metadata, '{}'::jsonb), '{resolution_notes}', $1::jsonb)
         WHERE id = $2")
    .bind(serde_json::json!(payload.resolution_notes))
    .bind(id)
    .execute(&state.db)
    .await;

    Ok(Json(incident))
}

// =============================================================================
// Performance Metrics
// =============================================================================

#[derive(Debug, Serialize, Deserialize, FromRow)]
pub struct PerformanceMetric {
    pub id: Uuid,
    pub tenant_id: Option<Uuid>,
    pub metric_name: String,
    pub metric_value: f64,
    pub metric_unit: Option<String>,
    pub component: String,
    pub labels: Option<serde_json::Value>,
    pub recorded_at: NaiveDateTime,
}

#[derive(Debug, Serialize, Deserialize, FromRow)]
pub struct PerformanceSummary {
    pub metric_name: String,
    pub avg_value: f64,
    pub min_value: f64,
    pub max_value: f64,
    pub count: i64,
}

#[derive(Debug, Deserialize)]
pub struct MetricQuery {
    pub name: Option<String>,
    pub component: Option<String>,
    pub date_from: Option<String>,
    pub date_to: Option<String>,
    pub limit: Option<i64>,
}

/// GET /api/v1/admin/metrics - List performance metrics
pub async fn list_performance_metrics(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Query(query): Query<MetricQuery>,
) -> Result<Json<Vec<PerformanceMetric>>, StatusCode> {
    require_admin(&auth)?;

    let tenant_id: Option<Uuid> = auth.tenant_id.parse().ok();
    let limit = query.limit.unwrap_or(100).clamp(1, 500);

    let metrics = if let Some(name) = query.name {
        sqlx::query_as::<_, PerformanceMetric>("SELECT * FROM performance_metrics 
             WHERE (tenant_id = $1 OR tenant_id IS NULL) AND metric_name = $2
             ORDER BY recorded_at DESC
             LIMIT $3")
        .bind(tenant_id)
        .bind(name)
        .bind(limit)
        .fetch_all(&state.db)
        .await
    } else if let Some(component) = query.component {
        sqlx::query_as::<_, PerformanceMetric>("SELECT * FROM performance_metrics 
             WHERE (tenant_id = $1 OR tenant_id IS NULL) AND component = $2
             ORDER BY recorded_at DESC
             LIMIT $3")
        .bind(tenant_id)
        .bind(component)
        .bind(limit)
        .fetch_all(&state.db)
        .await
    } else {
        sqlx::query_as::<_, PerformanceMetric>("SELECT * FROM performance_metrics 
             WHERE tenant_id = $1 OR tenant_id IS NULL
             ORDER BY recorded_at DESC
             LIMIT $2")
        .bind(tenant_id)
        .bind(limit)
        .fetch_all(&state.db)
        .await
    }
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(metrics))
}

/// GET /api/v1/admin/metrics/summary - Get performance metrics summary
pub async fn get_metrics_summary(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Query(query): Query<MetricQuery>,
) -> Result<Json<Vec<PerformanceSummary>>, StatusCode> {
    require_admin(&auth)?;

    let tenant_id: Option<Uuid> = auth.tenant_id.parse().ok();

    let date_from = query
        .date_from
        .as_ref()
        .and_then(|d| NaiveDate::parse_from_str(d, "%Y-%m-%d").ok())
        .map(|d| d.and_hms_opt(0, 0, 0).unwrap());

    let date_to = query
        .date_to
        .as_ref()
        .and_then(|d| NaiveDate::parse_from_str(d, "%Y-%m-%d").ok())
        .map(|d| d.and_hms_opt(23, 59, 59).unwrap());

    let summary = sqlx::query_as::<_, PerformanceSummary>(r#"SELECT 
            metric_name,
            AVG(metric_value) as avg_value,
            MIN(metric_value) as min_value,
            MAX(metric_value) as max_value,
            COUNT(*) as count
           FROM performance_metrics 
           WHERE (tenant_id = $1 OR tenant_id IS NULL)
           AND ($2::timestamp IS NULL OR recorded_at >= $2)
           AND ($3::timestamp IS NULL OR recorded_at <= $3)
           GROUP BY metric_name
           ORDER BY metric_name"#)
    .bind(tenant_id)
    .bind(date_from)
    .bind(date_to)
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(summary))
}

/// GET /api/v1/admin/metrics/dashboard - Get dashboard statistics
pub async fn get_dashboard_stats(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    require_admin(&auth)?;

    let tenant_id: Option<Uuid> = auth.tenant_id.parse().ok();

    // Get various system statistics
    let total_users: i64 = sqlx::query_scalar(
        "SELECT COUNT(*) FROM users WHERE tenant_id = $1 OR $1 IS NULL",
    )
    .bind(tenant_id)
    .fetch_one(&state.db)
    .await
    .unwrap_or(0);

    let active_users_24h: i64 = sqlx::query_scalar(
        "SELECT COUNT(DISTINCT user_id) FROM audit_logs WHERE created_at > NOW() - INTERVAL '24 hours' AND tenant_id = $1",
    )
    .bind(tenant_id.unwrap_or(Uuid::nil()))
    .fetch_one(&state.db)
    .await
    .unwrap_or(0);

    let total_students: i64 = sqlx::query_scalar(
        "SELECT COUNT(*) FROM students WHERE tenant_id = $1",
    )
    .bind(tenant_id.unwrap_or(Uuid::nil()))
    .fetch_one(&state.db)
    .await
    .unwrap_or(0);

    let error_logs_24h: i64 = sqlx::query_scalar(
        "SELECT COUNT(*) FROM system_logs WHERE log_level = 'error' AND created_at > NOW() - INTERVAL '24 hours' AND (tenant_id = $1 OR tenant_id IS NULL)",
    )
    .bind(tenant_id)
    .fetch_one(&state.db)
    .await
    .unwrap_or(0);

    let pending_incidents: i64 = sqlx::query_scalar(
        "SELECT COUNT(*) FROM security_incidents WHERE status IN ('open', 'investigating') AND (tenant_id = $1 OR tenant_id IS NULL)",
    )
    .bind(tenant_id)
    .fetch_one(&state.db)
    .await
    .unwrap_or(0);

    let db_size_mb: f64 = sqlx::query_scalar(
        "SELECT pg_database_size(current_database()) / 1024.0 / 1024.0",
    )
    .fetch_one(&state.db)
    .await
    .unwrap_or(0.0);

    Ok(Json(serde_json::json!({
        "users": {
            "total": total_users,
            "active_24h": active_users_24h
        },
        "students": {
            "total": total_students
        },
        "system_health": {
            "error_logs_24h": error_logs_24h,
            "pending_security_incidents": pending_incidents,
            "database_size_mb": db_size_mb
        },
        "generated_at": Utc::now().to_rfc3339()
    })))
}

// =============================================================================
// Feature Flags
// =============================================================================

#[derive(Debug, Serialize, Deserialize, FromRow)]
pub struct FeatureFlag {
    pub id: Uuid,
    pub flag_key: String,
    pub flag_name: String,
    pub description: Option<String>,
    pub is_enabled: bool,
    pub is_tenant_specific: bool,
    pub tenant_id: Option<Uuid>,
    pub rollout_percentage: i32,
    pub allowed_tenants: Option<Vec<String>>,
    pub created_at: NaiveDateTime,
    pub updated_at: NaiveDateTime,
}

#[derive(Debug, Deserialize, Validate)]
pub struct CreateFeatureFlagRequest {
    #[validate(length(min = 1, max = 100))]
    pub flag_key: String,
    #[validate(length(min = 1, max = 200))]
    pub flag_name: String,
    pub description: Option<String>,
    pub is_enabled: bool,
    pub is_tenant_specific: bool,
    pub rollout_percentage: Option<i32>,
    pub allowed_tenants: Option<Vec<String>>,
}

#[derive(Debug, Deserialize, Validate)]
pub struct UpdateFeatureFlagRequest {
    pub flag_name: Option<String>,
    pub description: Option<String>,
    pub is_enabled: Option<bool>,
    pub rollout_percentage: Option<i32>,
    pub allowed_tenants: Option<Vec<String>>,
}

#[derive(Debug, Deserialize)]
pub struct FeatureFlagQuery {
    pub enabled: Option<bool>,
}

/// GET /api/v1/admin/feature-flags - List feature flags
pub async fn list_feature_flags(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Query(query): Query<FeatureFlagQuery>,
) -> Result<Json<Vec<FeatureFlag>>, StatusCode> {
    require_admin(&auth)?;

    let tenant_id: Option<Uuid> = auth.tenant_id.parse().ok();

    let flags = if let Some(enabled) = query.enabled {
        sqlx::query_as::<_, FeatureFlag>("SELECT * FROM feature_flags 
             WHERE (tenant_id = $1 OR tenant_id IS NULL) AND is_enabled = $2
             ORDER BY flag_key")
        .bind(tenant_id)
        .bind(enabled)
        .fetch_all(&state.db)
        .await
    } else {
        sqlx::query_as::<_, FeatureFlag>("SELECT * FROM feature_flags 
             WHERE tenant_id = $1 OR tenant_id IS NULL
             ORDER BY flag_key")
        .bind(tenant_id)
        .fetch_all(&state.db)
        .await
    }
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(flags))
}

/// POST /api/v1/admin/feature-flags - Create feature flag
pub async fn create_feature_flag(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(payload): Json<CreateFeatureFlagRequest>,
) -> Result<(StatusCode, Json<FeatureFlag>), StatusCode> {
    require_admin(&auth)?;
    payload.validate().map_err(|_| StatusCode::BAD_REQUEST)?;

    let tenant_id: Option<Uuid> = if payload.is_tenant_specific {
        auth.tenant_id.parse().ok()
    } else {
        None
    };

    let flag = sqlx::query_as::<_, FeatureFlag>(r#"INSERT INTO feature_flags 
           (id, flag_key, flag_name, description, is_enabled, is_tenant_specific, tenant_id,
            rollout_percentage, allowed_tenants, created_at, updated_at)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, NOW(), NOW())
           RETURNING *"#)
    .bind(Uuid::new_v4())
    .bind(&payload.flag_key)
    .bind(&payload.flag_name)
    .bind(&payload.description)
    .bind(payload.is_enabled)
    .bind(payload.is_tenant_specific)
    .bind(tenant_id)
    .bind(payload.rollout_percentage.unwrap_or(100).clamp(0, 100))
    .bind(&payload.allowed_tenants)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    // Also update Redis cache
    let redis_key = if payload.is_tenant_specific {
        format!("feature:{}:{}", payload.flag_key, tenant_id.unwrap())
    } else {
        format!("feature:{}", payload.flag_key)
    };

    // Update Redis cache
    let mut redis = state.redis.clone();
    let redis_value = if payload.is_enabled { "true" } else { "false" };
    let _: Result<(), _> = redis::AsyncCommands::set::<_, _, ()>(&mut redis, &redis_key, redis_value).await;

    Ok((StatusCode::CREATED, Json(flag)))
}

/// PUT /api/v1/admin/feature-flags/:key - Update feature flag
pub async fn update_feature_flag(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(key): Path<String>,
    Json(payload): Json<UpdateFeatureFlagRequest>,
) -> Result<Json<FeatureFlag>, StatusCode> {
    require_admin(&auth)?;

    let tenant_id: Option<Uuid> = auth.tenant_id.parse().ok();

    let flag = sqlx::query_as::<_, FeatureFlag>(r#"UPDATE feature_flags 
           SET flag_name = COALESCE($1, flag_name),
               description = COALESCE($2, description),
               is_enabled = COALESCE($3, is_enabled),
               rollout_percentage = COALESCE($4, rollout_percentage),
               allowed_tenants = COALESCE($5, allowed_tenants),
               updated_at = NOW()
           WHERE flag_key = $6 AND (tenant_id = $7 OR tenant_id IS NULL)
           RETURNING *"#)
    .bind(&payload.flag_name)
    .bind(&payload.description)
    .bind(payload.is_enabled)
    .bind(payload.rollout_percentage.map(|p| p.clamp(0, 100)))
    .bind(&payload.allowed_tenants)
    .bind(&key)
    .bind(tenant_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    // Update Redis cache
    if let Some(enabled) = payload.is_enabled {
        let redis_key = if flag.is_tenant_specific {
            format!("feature:{}:{}", key, tenant_id.unwrap())
        } else {
            format!("feature:{}", key)
        };

        // Update Redis cache
        let mut redis = state.redis.clone();
        let redis_value = if enabled { "true" } else { "false" };
        let _: Result<(), _> = redis::AsyncCommands::set::<_, _, ()>(&mut redis, &redis_key, redis_value).await;
    }

    Ok(Json(flag))
}

/// POST /api/v1/admin/feature-flags/:key/toggle - Toggle feature flag
pub async fn toggle_feature_flag(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(key): Path<String>,
) -> Result<Json<FeatureFlag>, StatusCode> {
    require_admin(&auth)?;

    let tenant_id: Option<Uuid> = auth.tenant_id.parse().ok();

    let flag = sqlx::query_as::<_, FeatureFlag>(r#"UPDATE feature_flags 
           SET is_enabled = NOT is_enabled,
               updated_at = NOW()
           WHERE flag_key = $1 AND (tenant_id = $2 OR tenant_id IS NULL)
           RETURNING *"#)
    .bind(&key)
    .bind(tenant_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    // Update Redis cache
    let redis_key = if flag.is_tenant_specific {
        format!("feature:{}:{}", key, tenant_id.unwrap())
    } else {
        format!("feature:{}", key)
    };

    // Update Redis cache
    let mut redis = state.redis.clone();
    let redis_value = if flag.is_enabled { "false" } else { "true" };
    let _: Result<(), _> = redis::AsyncCommands::set::<_, _, ()>(&mut redis, &redis_key, redis_value).await;

    Ok(Json(flag))
}

/// DELETE /api/v1/admin/feature-flags/:key - Delete feature flag
pub async fn delete_feature_flag(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(key): Path<String>,
) -> Result<StatusCode, StatusCode> {
    require_admin(&auth)?;

    let tenant_id: Option<Uuid> = auth.tenant_id.parse().ok();

    let flag: FeatureFlag = sqlx::query_as(
        "DELETE FROM feature_flags WHERE flag_key = $1 AND (tenant_id = $2 OR tenant_id IS NULL) RETURNING *",
    )
    .bind(&key)
    .bind(tenant_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    // Remove from Redis cache
    let redis_key = if flag.is_tenant_specific {
        format!("feature:{}:{}", key, tenant_id.unwrap())
    } else {
        format!("feature:{}", key)
    };

    // Remove from Redis cache
    let mut redis = state.redis.clone();
    let _: Result<(), _> = redis::AsyncCommands::del::<_, ()>(&mut redis, &redis_key).await;

    Ok(StatusCode::NO_CONTENT)
}
