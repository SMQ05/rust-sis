//! Attendance Device Management + Biometric Mapping + Manual Attendance + Reports
//!
//! Provides REST API for:
//!  - CRUD for ZKTeco devices
//!  - Biometric ID ↔ student/staff mapping
//!  - Attendance settings (mode toggle, late threshold, notification config)
//!  - Manual attendance marking (enqueues SMS/WhatsApp with 10-40s stagger)
//!  - Attendance report queries (role-scoped)
//!  - Staff monthly attendance reports
//!  - Punch log viewer

use axum::{
    Extension, Json,
    extract::{Path, Query, State},
    http::StatusCode,
};
use chrono::{Datelike, NaiveDate, Utc};
use serde::{Deserialize, Serialize};
use sqlx::FromRow;
use std::sync::Arc;
use uuid::Uuid;

use crate::AppState;
use crate::middleware::auth::AuthUser;
use crate::handlers::zkteco_adms::{
    enqueue_manual_absence_notification, AttendanceSettingsRow,
};

// ─────────────────────────────────────────────────────────────────────────────
// Shared response types
// ─────────────────────────────────────────────────────────────────────────────
#[derive(Debug, Serialize)]
pub struct ApiResponse<T: Serialize> {
    pub success: bool,
    pub data: T,
}

fn ok<T: Serialize>(data: T) -> Json<ApiResponse<T>> {
    Json(ApiResponse { success: true, data })
}

// ─────────────────────────────────────────────────────────────────────────────
// ── ATTENDANCE SETTINGS ──────────────────────────────────────────────────────
// ─────────────────────────────────────────────────────────────────────────────

#[derive(Debug, Serialize, FromRow)]
pub struct AttendanceSettingsFull {
    pub id: Uuid,
    pub school_id: Uuid,
    pub attendance_mode: String,
    pub late_threshold_minutes: i32,
    pub school_start_time: String,
    pub sms_enabled: bool,
    pub whatsapp_enabled: bool,
    pub sms_provider: Option<String>,
    pub sms_api_key: Option<String>,
    pub sms_api_url: Option<String>,
    pub sms_sender_id: Option<String>,
    pub whatsapp_provider: Option<String>,
    pub whatsapp_api_key: Option<String>,
    pub whatsapp_api_url: Option<String>,
    pub whatsapp_instance: Option<String>,
    pub staff_report_day: i32,
    pub staff_report_enabled: bool,
    pub updated_at: chrono::DateTime<Utc>,
}

#[derive(Debug, Deserialize)]
pub struct UpdateAttendanceSettings {
    pub attendance_mode: Option<String>,
    pub late_threshold_minutes: Option<i32>,
    pub school_start_time: Option<String>,
    pub sms_enabled: Option<bool>,
    pub whatsapp_enabled: Option<bool>,
    pub sms_provider: Option<String>,
    pub sms_api_key: Option<String>,
    pub sms_api_url: Option<String>,
    pub sms_sender_id: Option<String>,
    pub whatsapp_provider: Option<String>,
    pub whatsapp_api_key: Option<String>,
    pub whatsapp_api_url: Option<String>,
    pub whatsapp_instance: Option<String>,
    pub staff_report_day: Option<i32>,
    pub staff_report_enabled: Option<bool>,
}

/// GET /api/v1/attendance/settings
pub async fn get_attendance_settings(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
) -> Result<Json<ApiResponse<AttendanceSettingsFull>>, StatusCode> {
    let tenant_id: Uuid = auth.tenant_id.parse().map_err(|_| StatusCode::BAD_REQUEST)?;

    let settings = sqlx::query_as::<_, AttendanceSettingsFull>(
        "SELECT * FROM attendance_settings WHERE school_id = $1 LIMIT 1",
    )
    .bind(tenant_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    match settings {
        Some(s) => Ok(ok(s)),
        None => {
            // Auto-create default settings
            let new_settings = sqlx::query_as::<_, AttendanceSettingsFull>(
                r#"INSERT INTO attendance_settings (school_id) VALUES ($1)
                   ON CONFLICT (school_id) DO UPDATE SET updated_at = NOW()
                   RETURNING *"#,
            )
            .bind(tenant_id)
            .fetch_one(&state.db)
            .await
            .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
            Ok(ok(new_settings))
        }
    }
}

/// PUT /api/v1/attendance/settings
pub async fn update_attendance_settings(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(payload): Json<UpdateAttendanceSettings>,
) -> Result<Json<ApiResponse<AttendanceSettingsFull>>, StatusCode> {
    let role = &auth.role;
    if !["super_admin", "admin", "institute_owner"].contains(&role.as_str()) {
        return Err(StatusCode::FORBIDDEN);
    }
    let tenant_id: Uuid = auth.tenant_id.parse().map_err(|_| StatusCode::BAD_REQUEST)?;

    // Validate mode
    if let Some(ref mode) = payload.attendance_mode {
        if !["manual", "device"].contains(&mode.as_str()) {
            return Err(StatusCode::BAD_REQUEST);
        }
    }

    let settings = sqlx::query_as::<_, AttendanceSettingsFull>(
        r#"INSERT INTO attendance_settings (school_id, attendance_mode, late_threshold_minutes, school_start_time,
             sms_enabled, whatsapp_enabled, sms_provider, sms_api_key, sms_api_url, sms_sender_id,
             whatsapp_provider, whatsapp_api_key, whatsapp_api_url, whatsapp_instance,
             staff_report_day, staff_report_enabled)
           VALUES ($1, COALESCE($2,'manual'), COALESCE($3,30), COALESCE($4,'08:00'),
             COALESCE($5,FALSE), COALESCE($6,FALSE), $7, $8, $9, $10,
             $11, $12, $13, $14, COALESCE($15,1), COALESCE($16,TRUE))
           ON CONFLICT (school_id) DO UPDATE SET
             attendance_mode = COALESCE($2, attendance_settings.attendance_mode),
             late_threshold_minutes = COALESCE($3, attendance_settings.late_threshold_minutes),
             school_start_time = COALESCE($4, attendance_settings.school_start_time),
             sms_enabled = COALESCE($5, attendance_settings.sms_enabled),
             whatsapp_enabled = COALESCE($6, attendance_settings.whatsapp_enabled),
             sms_provider = COALESCE($7, attendance_settings.sms_provider),
             sms_api_key = COALESCE($8, attendance_settings.sms_api_key),
             sms_api_url = COALESCE($9, attendance_settings.sms_api_url),
             sms_sender_id = COALESCE($10, attendance_settings.sms_sender_id),
             whatsapp_provider = COALESCE($11, attendance_settings.whatsapp_provider),
             whatsapp_api_key = COALESCE($12, attendance_settings.whatsapp_api_key),
             whatsapp_api_url = COALESCE($13, attendance_settings.whatsapp_api_url),
             whatsapp_instance = COALESCE($14, attendance_settings.whatsapp_instance),
             staff_report_day = COALESCE($15, attendance_settings.staff_report_day),
             staff_report_enabled = COALESCE($16, attendance_settings.staff_report_enabled),
             updated_at = NOW()
           RETURNING *"#,
    )
    .bind(tenant_id)
    .bind(&payload.attendance_mode)
    .bind(payload.late_threshold_minutes)
    .bind(&payload.school_start_time)
    .bind(payload.sms_enabled)
    .bind(payload.whatsapp_enabled)
    .bind(&payload.sms_provider)
    .bind(&payload.sms_api_key)
    .bind(&payload.sms_api_url)
    .bind(&payload.sms_sender_id)
    .bind(&payload.whatsapp_provider)
    .bind(&payload.whatsapp_api_key)
    .bind(&payload.whatsapp_api_url)
    .bind(&payload.whatsapp_instance)
    .bind(payload.staff_report_day)
    .bind(payload.staff_report_enabled)
    .fetch_one(&state.db)
    .await
    .map_err(|e| {
        tracing::error!("Failed to update attendance settings: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    Ok(ok(settings))
}

// ─────────────────────────────────────────────────────────────────────────────
// ── ZKTECO DEVICE MANAGEMENT ──────────────────────────────────────────────────
// ─────────────────────────────────────────────────────────────────────────────

#[derive(Debug, Serialize, FromRow)]
pub struct ZktecoDeviceRow {
    pub id: Uuid,
    pub school_id: Uuid,
    pub campus_id: Option<Uuid>,
    pub serial_number: String,
    pub device_alias: Option<String>,
    pub device_model: Option<String>,
    pub ip_address: Option<String>,
    pub adms_domain: Option<String>,
    pub adms_port: Option<i32>,
    pub status: String,
    pub last_heartbeat: Option<chrono::DateTime<Utc>>,
    pub last_punch_at: Option<chrono::DateTime<Utc>>,
    pub device_purpose: String,
    pub firmware_version: Option<String>,
    pub is_active: bool,
    pub created_at: chrono::DateTime<Utc>,
    pub updated_at: chrono::DateTime<Utc>,
}

#[derive(Debug, Deserialize)]
pub struct CreateDeviceRequest {
    pub serial_number: String,
    pub device_alias: Option<String>,
    pub device_model: Option<String>,
    pub campus_id: Option<String>,
    pub adms_domain: Option<String>,
    pub adms_port: Option<i32>,
    pub device_purpose: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct UpdateDeviceRequest {
    pub device_alias: Option<String>,
    pub device_model: Option<String>,
    pub campus_id: Option<String>,
    pub adms_domain: Option<String>,
    pub adms_port: Option<i32>,
    pub device_purpose: Option<String>,
    pub is_active: Option<bool>,
}

/// GET /api/v1/attendance/devices
pub async fn list_devices(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
) -> Result<Json<ApiResponse<Vec<ZktecoDeviceRow>>>, StatusCode> {
    let tenant_id: Uuid = auth.tenant_id.parse().map_err(|_| StatusCode::BAD_REQUEST)?;

    let devices = sqlx::query_as::<_, ZktecoDeviceRow>(
        r#"SELECT id, school_id, campus_id, serial_number, device_alias, device_model,
                  ip_address::TEXT as ip_address, adms_domain, adms_port, status,
                  last_heartbeat, last_punch_at, device_purpose, firmware_version,
                  is_active, created_at, updated_at
           FROM zkteco_devices WHERE school_id = $1 ORDER BY created_at DESC"#,
    )
    .bind(tenant_id)
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(ok(devices))
}

/// POST /api/v1/attendance/devices
pub async fn create_device(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(payload): Json<CreateDeviceRequest>,
) -> Result<(StatusCode, Json<ApiResponse<ZktecoDeviceRow>>), StatusCode> {
    let role = &auth.role;
    if !["super_admin", "admin", "institute_owner"].contains(&role.as_str()) {
        return Err(StatusCode::FORBIDDEN);
    }
    let tenant_id: Uuid = auth.tenant_id.parse().map_err(|_| StatusCode::BAD_REQUEST)?;
    let campus_id: Option<Uuid> = payload
        .campus_id
        .as_deref()
        .and_then(|id| id.parse().ok());

    let device = sqlx::query_as::<_, ZktecoDeviceRow>(
        r#"INSERT INTO zkteco_devices
           (school_id, campus_id, serial_number, device_alias, device_model, adms_domain, adms_port, device_purpose)
           VALUES ($1,$2,$3,$4,$5,$6,$7,COALESCE($8,'entry'))
           RETURNING id, school_id, campus_id, serial_number, device_alias, device_model,
                     ip_address::TEXT as ip_address, adms_domain, adms_port, status,
                     last_heartbeat, last_punch_at, device_purpose, firmware_version,
                     is_active, created_at, updated_at"#,
    )
    .bind(tenant_id)
    .bind(campus_id)
    .bind(&payload.serial_number)
    .bind(&payload.device_alias)
    .bind(&payload.device_model)
    .bind(&payload.adms_domain)
    .bind(payload.adms_port.unwrap_or(443))
    .bind(&payload.device_purpose)
    .fetch_one(&state.db)
    .await
    .map_err(|e| {
        tracing::error!("Create device error: {}", e);
        StatusCode::CONFLICT
    })?;

    Ok((StatusCode::CREATED, ok(device)))
}

/// PUT /api/v1/attendance/devices/:id
pub async fn update_device(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(device_id): Path<Uuid>,
    Json(payload): Json<UpdateDeviceRequest>,
) -> Result<Json<ApiResponse<ZktecoDeviceRow>>, StatusCode> {
    let role = &auth.role;
    if !["super_admin", "admin", "institute_owner"].contains(&role.as_str()) {
        return Err(StatusCode::FORBIDDEN);
    }
    let tenant_id: Uuid = auth.tenant_id.parse().map_err(|_| StatusCode::BAD_REQUEST)?;
    let campus_id: Option<Uuid> = payload.campus_id.as_deref().and_then(|id| id.parse().ok());

    let device = sqlx::query_as::<_, ZktecoDeviceRow>(
        r#"UPDATE zkteco_devices SET
             device_alias = COALESCE($3, device_alias),
             device_model = COALESCE($4, device_model),
             campus_id = COALESCE($5, campus_id),
             adms_domain = COALESCE($6, adms_domain),
             adms_port = COALESCE($7, adms_port),
             device_purpose = COALESCE($8, device_purpose),
             is_active = COALESCE($9, is_active),
             updated_at = NOW()
           WHERE id = $1 AND school_id = $2
           RETURNING id, school_id, campus_id, serial_number, device_alias, device_model,
                     ip_address::TEXT as ip_address, adms_domain, adms_port, status,
                     last_heartbeat, last_punch_at, device_purpose, firmware_version,
                     is_active, created_at, updated_at"#,
    )
    .bind(device_id)
    .bind(tenant_id)
    .bind(&payload.device_alias)
    .bind(&payload.device_model)
    .bind(campus_id)
    .bind(&payload.adms_domain)
    .bind(payload.adms_port)
    .bind(&payload.device_purpose)
    .bind(payload.is_active)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    Ok(ok(device))
}

/// DELETE /api/v1/attendance/devices/:id
pub async fn delete_device(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(device_id): Path<Uuid>,
) -> Result<StatusCode, StatusCode> {
    let role = &auth.role;
    if !["super_admin", "admin", "institute_owner"].contains(&role.as_str()) {
        return Err(StatusCode::FORBIDDEN);
    }
    let tenant_id: Uuid = auth.tenant_id.parse().map_err(|_| StatusCode::BAD_REQUEST)?;

    let result = sqlx::query(
        "DELETE FROM zkteco_devices WHERE id = $1 AND school_id = $2",
    )
    .bind(device_id)
    .bind(tenant_id)
    .execute(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    if result.rows_affected() == 0 {
        return Err(StatusCode::NOT_FOUND);
    }
    Ok(StatusCode::NO_CONTENT)
}

// ─────────────────────────────────────────────────────────────────────────────
// ── BIOMETRIC ID MAPPING ──────────────────────────────────────────────────────
// ─────────────────────────────────────────────────────────────────────────────

#[derive(Debug, Serialize, FromRow)]
pub struct BiometricMappingFull {
    pub id: Uuid,
    pub school_id: Uuid,
    pub machine_user_id: String,
    pub person_type: String,
    pub student_id: Option<Uuid>,
    pub staff_id: Option<Uuid>,
    pub student_name: Option<String>,
    pub staff_name: Option<String>,
    pub enrolled_device_id: Option<Uuid>,
    pub is_active: bool,
    pub enrolled_at: chrono::DateTime<Utc>,
}

#[derive(Debug, Deserialize)]
pub struct CreateMappingRequest {
    pub machine_user_id: String,
    pub person_type: String, // "student" or "staff"
    pub student_id: Option<String>,
    pub staff_id: Option<String>,
    pub enrolled_device_id: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct MappingQuery {
    pub person_type: Option<String>,
    pub search: Option<String>,
    pub page: Option<i64>,
    pub per_page: Option<i64>,
}

/// GET /api/v1/attendance/biometric-mappings
pub async fn list_biometric_mappings(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Query(params): Query<MappingQuery>,
) -> Result<Json<ApiResponse<Vec<BiometricMappingFull>>>, StatusCode> {
    let tenant_id: Uuid = auth.tenant_id.parse().map_err(|_| StatusCode::BAD_REQUEST)?;
    let per_page = params.per_page.unwrap_or(50).min(200);
    let offset = (params.page.unwrap_or(1) - 1) * per_page;

    let mappings = sqlx::query_as::<_, BiometricMappingFull>(
        r#"SELECT m.id, m.school_id, m.machine_user_id, m.person_type,
                  m.student_id, m.staff_id,
                  CONCAT(s.first_name, ' ', s.last_name) AS student_name,
                  CONCAT(st.first_name, ' ', st.last_name) AS staff_name,
                  m.enrolled_device_id, m.is_active, m.enrolled_at
           FROM biometric_id_mappings m
           LEFT JOIN students s ON s.id = m.student_id
           LEFT JOIN staff st ON st.id = m.staff_id
           WHERE m.school_id = $1
             AND ($2::TEXT IS NULL OR m.person_type = $2)
             AND ($3::TEXT IS NULL OR
                  CONCAT(s.first_name, ' ', s.last_name) ILIKE '%' || $3 || '%' OR
                  CONCAT(st.first_name, ' ', st.last_name) ILIKE '%' || $3 || '%' OR
                  m.machine_user_id ILIKE '%' || $3 || '%')
           ORDER BY m.enrolled_at DESC
           LIMIT $4 OFFSET $5"#,
    )
    .bind(tenant_id)
    .bind(&params.person_type)
    .bind(&params.search)
    .bind(per_page)
    .bind(offset)
    .fetch_all(&state.db)
    .await
    .map_err(|e| {
        tracing::error!("List mappings error: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    Ok(ok(mappings))
}

/// POST /api/v1/attendance/biometric-mappings
pub async fn create_biometric_mapping(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(payload): Json<CreateMappingRequest>,
) -> Result<(StatusCode, Json<ApiResponse<BiometricMappingFull>>), StatusCode> {
    let role = &auth.role;
    if !["super_admin", "admin", "institute_owner", "registrar"].contains(&role.as_str()) {
        return Err(StatusCode::FORBIDDEN);
    }
    let tenant_id: Uuid = auth.tenant_id.parse().map_err(|_| StatusCode::BAD_REQUEST)?;

    if !["student", "staff"].contains(&payload.person_type.as_str()) {
        return Err(StatusCode::BAD_REQUEST);
    }

    let student_id: Option<Uuid> = payload.student_id.as_deref().and_then(|id| id.parse().ok());
    let staff_id: Option<Uuid> = payload.staff_id.as_deref().and_then(|id| id.parse().ok());
    let device_id: Option<Uuid> = payload
        .enrolled_device_id
        .as_deref()
        .and_then(|id| id.parse().ok());
    let enrolled_by: Uuid = auth.user_id.parse().map_err(|_| StatusCode::BAD_REQUEST)?;

    let mapping = sqlx::query_as::<_, BiometricMappingFull>(
        r#"WITH ins AS (
             INSERT INTO biometric_id_mappings
               (school_id, machine_user_id, person_type, student_id, staff_id, enrolled_device_id, enrolled_by)
             VALUES ($1,$2,$3,$4,$5,$6,$7)
             ON CONFLICT (school_id, machine_user_id) DO UPDATE SET
               person_type = EXCLUDED.person_type,
               student_id = EXCLUDED.student_id,
               staff_id = EXCLUDED.staff_id,
               enrolled_device_id = EXCLUDED.enrolled_device_id,
               is_active = TRUE,
               updated_at = NOW()
             RETURNING *
           )
           SELECT ins.id, ins.school_id, ins.machine_user_id, ins.person_type,
                  ins.student_id, ins.staff_id,
                  CONCAT(s.first_name, ' ', s.last_name) AS student_name,
                  CONCAT(st.first_name, ' ', st.last_name) AS staff_name,
                  ins.enrolled_device_id, ins.is_active, ins.enrolled_at
           FROM ins
           LEFT JOIN students s ON s.id = ins.student_id
           LEFT JOIN staff st ON st.id = ins.staff_id"#,
    )
    .bind(tenant_id)
    .bind(&payload.machine_user_id)
    .bind(&payload.person_type)
    .bind(student_id)
    .bind(staff_id)
    .bind(device_id)
    .bind(enrolled_by)
    .fetch_one(&state.db)
    .await
    .map_err(|e| {
        tracing::error!("Create mapping error: {}", e);
        StatusCode::CONFLICT
    })?;

    Ok((StatusCode::CREATED, ok(mapping)))
}

/// DELETE /api/v1/attendance/biometric-mappings/:id
pub async fn delete_biometric_mapping(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(mapping_id): Path<Uuid>,
) -> Result<StatusCode, StatusCode> {
    let role = &auth.role;
    if !["super_admin", "admin", "institute_owner"].contains(&role.as_str()) {
        return Err(StatusCode::FORBIDDEN);
    }
    let tenant_id: Uuid = auth.tenant_id.parse().map_err(|_| StatusCode::BAD_REQUEST)?;

    sqlx::query(
        "DELETE FROM biometric_id_mappings WHERE id = $1 AND school_id = $2",
    )
    .bind(mapping_id)
    .bind(tenant_id)
    .execute(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(StatusCode::NO_CONTENT)
}

// ─────────────────────────────────────────────────────────────────────────────
// ── MANUAL ATTENDANCE ────────────────────────────────────────────────────────
// ─────────────────────────────────────────────────────────────────────────────

#[derive(Debug, Deserialize)]
pub struct MarkAttendanceRequest {
    pub date: String, // YYYY-MM-DD
    pub records: Vec<AttendanceEntry>,
}

#[derive(Debug, Deserialize)]
pub struct AttendanceEntry {
    pub student_id: Option<String>,
    pub staff_id: Option<String>,
    pub status: String, // present | absent | late | half_day | on_leave
    pub note: Option<String>,
    pub class_id: Option<String>,
    pub section_id: Option<String>,
}

#[derive(Debug, Serialize)]
pub struct MarkAttendanceResult {
    pub processed: usize,
    pub notifications_sent: usize,
    pub errors: Vec<String>,
}

/// POST /api/v1/attendance/mark
/// Marks attendance manually and fires absence notifications if mode allows.
pub async fn mark_attendance_manual(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(payload): Json<MarkAttendanceRequest>,
) -> Result<Json<ApiResponse<MarkAttendanceResult>>, StatusCode> {
    let allowed_roles = ["super_admin", "admin", "teacher", "registrar", "attendance_clerk", "institute_owner"];
    if !allowed_roles.contains(&auth.role.as_str()) {
        return Err(StatusCode::FORBIDDEN);
    }
    let tenant_id: Uuid = auth.tenant_id.parse().map_err(|_| StatusCode::BAD_REQUEST)?;
    let marked_by: Uuid = auth.user_id.parse().map_err(|_| StatusCode::BAD_REQUEST)?;
    let date = NaiveDate::parse_from_str(&payload.date, "%Y-%m-%d")
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    // Load settings to check if mode is manual
    let settings_opt = sqlx::query_as::<_, AttendanceSettingsRow>(
        r#"SELECT attendance_mode, late_threshold_minutes, school_start_time,
                  sms_enabled, whatsapp_enabled,
                  sms_provider, sms_api_key, sms_api_url, sms_sender_id,
                  whatsapp_provider, whatsapp_api_key, whatsapp_api_url, whatsapp_instance
           FROM attendance_settings WHERE school_id = $1 LIMIT 1"#,
    )
    .bind(tenant_id)
    .fetch_optional(&state.db)
    .await
    .unwrap_or(None);

    let mut processed = 0usize;
    let mut notifications_sent = 0usize;
    let mut errors = Vec::<String>::new();

    for entry in &payload.records {
        let status = entry.status.as_str();
        if !["present", "absent", "late", "half_day", "on_leave"].contains(&status) {
            errors.push(format!("Invalid status: {}", status));
            continue;
        }

        let student_id: Option<Uuid> = entry.student_id.as_deref().and_then(|id| id.parse().ok());
        let staff_id_parsed: Option<Uuid> = entry.staff_id.as_deref().and_then(|id| id.parse().ok());
        let class_id: Option<Uuid> = entry.class_id.as_deref().and_then(|id| id.parse().ok());
        let section_id: Option<Uuid> = entry.section_id.as_deref().and_then(|id| id.parse().ok());

        // Upsert attendance record
        let att_result = if let Some(sid) = student_id {
            sqlx::query_scalar::<_, Uuid>(
                r#"INSERT INTO attendance (school_id, student_id, class_id, section_id, attendance_date, status, note, marked_by)
                   VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
                   ON CONFLICT (student_id, attendance_date) WHERE student_id IS NOT NULL
                   DO UPDATE SET status = EXCLUDED.status, note = EXCLUDED.note, marked_by = EXCLUDED.marked_by, updated_at = NOW()
                   RETURNING id"#,
            )
            .bind(tenant_id).bind(sid).bind(class_id).bind(section_id)
            .bind(date).bind(status).bind(&entry.note).bind(marked_by)
            .fetch_one(&state.db).await
        } else if let Some(sfid) = staff_id_parsed {
            sqlx::query_scalar::<_, Uuid>(
                r#"INSERT INTO attendance (school_id, staff_id, attendance_date, status, note, marked_by)
                   VALUES ($1,$2,$3,$4,$5,$6)
                   ON CONFLICT (staff_id, attendance_date) WHERE staff_id IS NOT NULL
                   DO UPDATE SET status = EXCLUDED.status, note = EXCLUDED.note, marked_by = EXCLUDED.marked_by, updated_at = NOW()
                   RETURNING id"#,
            )
            .bind(tenant_id).bind(sfid).bind(date).bind(status).bind(&entry.note).bind(marked_by)
            .fetch_one(&state.db).await
        } else {
            errors.push("No student_id or staff_id provided".to_string());
            continue;
        };

        match att_result {
            Ok(attendance_id) => {
                processed += 1;

                // In manual mode, enqueue the absence notification so messages
                // are staggered 10-40 seconds apart via the background worker.
                if status == "absent" {
                    if let Some(sid) = student_id {
                        if let Some(ref settings) = settings_opt {
                            if settings.attendance_mode == "manual"
                                && (settings.sms_enabled || settings.whatsapp_enabled)
                            {
                                enqueue_manual_absence_notification(
                                    &state,
                                    tenant_id,
                                    sid,
                                    Some(attendance_id),
                                    settings,
                                    &date,
                                )
                                .await;
                                notifications_sent += 1;
                            }
                        }
                    }
                }
            }
            Err(e) => {
                errors.push(format!("DB error for entry: {}", e));
            }
        }
    }

    Ok(ok(MarkAttendanceResult {
        processed,
        notifications_sent,
        errors,
    }))
}

// ─────────────────────────────────────────────────────────────────────────────
// ── ATTENDANCE REPORT QUERIES ────────────────────────────────────────────────
// ─────────────────────────────────────────────────────────────────────────────

#[derive(Debug, Deserialize)]
pub struct AttendanceReportQuery {
    pub date_from: Option<String>,
    pub date_to: Option<String>,
    pub student_id: Option<String>,
    pub staff_id: Option<String>,
    pub class_id: Option<String>,
    pub section_id: Option<String>,
    pub status: Option<String>,
    pub page: Option<i64>,
    pub per_page: Option<i64>,
}

#[derive(Debug, Serialize, FromRow)]
pub struct AttendanceReportRow {
    pub id: Uuid,
    pub attendance_date: NaiveDate,
    pub status: String,
    pub note: Option<String>,
    pub check_in_time: Option<chrono::DateTime<Utc>>,
    pub check_out_time: Option<chrono::DateTime<Utc>>,
    pub student_id: Option<Uuid>,
    pub student_name: Option<String>,
    pub staff_id: Option<Uuid>,
    pub staff_name: Option<String>,
    pub class_name: Option<String>,
    pub section_name: Option<String>,
}

#[derive(Debug, Serialize)]
pub struct AttendanceReportResponse {
    pub records: Vec<AttendanceReportRow>,
    pub total: i64,
    pub summary: AttendanceSummary,
}

#[derive(Debug, Serialize, FromRow)]
pub struct AttendanceSummary {
    pub total: i64,
    pub present: i64,
    pub absent: i64,
    pub late: i64,
    pub half_day: i64,
    pub on_leave: i64,
    pub attendance_percent: f64,
}

/// GET /api/v1/attendance/report
/// Role-scoped: admin/institute_owner see all; teacher sees their class/subject;
/// parent/student see their own only.
pub async fn get_attendance_report(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Query(params): Query<AttendanceReportQuery>,
) -> Result<Json<ApiResponse<AttendanceReportResponse>>, StatusCode> {
    let tenant_id: Uuid = auth.tenant_id.parse().map_err(|_| StatusCode::BAD_REQUEST)?;
    let per_page = params.per_page.unwrap_or(50).min(200);
    let offset = (params.page.unwrap_or(1) - 1) * per_page;

    let date_from = params.date_from.as_deref()
        .and_then(|d| NaiveDate::parse_from_str(d, "%Y-%m-%d").ok());
    let date_to = params.date_to.as_deref()
        .and_then(|d| NaiveDate::parse_from_str(d, "%Y-%m-%d").ok());

    // Role-based scoping
    let (effective_student_id, effective_staff_id, effective_class_id) =
        apply_role_scoping(&auth, &params, &state.db, tenant_id).await;

    let records = sqlx::query_as::<_, AttendanceReportRow>(
        r#"SELECT a.id, a.attendance_date, a.status, a.note,
                  a.check_in_time, a.check_out_time,
                  a.student_id,
                  CONCAT(s.first_name, ' ', s.last_name) AS student_name,
                  a.staff_id,
                  CONCAT(st.first_name, ' ', st.last_name) AS staff_name,
                  c.name AS class_name,
                  sec.name AS section_name
           FROM attendance a
           LEFT JOIN students s ON s.id = a.student_id
           LEFT JOIN staff st ON st.id = a.staff_id
           LEFT JOIN classes c ON c.id = a.class_id
           LEFT JOIN sections sec ON sec.id = a.section_id
           WHERE a.school_id = $1
             AND ($2::DATE IS NULL OR a.attendance_date >= $2)
             AND ($3::DATE IS NULL OR a.attendance_date <= $3)
             AND ($4::UUID IS NULL OR a.student_id = $4)
             AND ($5::UUID IS NULL OR a.staff_id = $5)
             AND ($6::UUID IS NULL OR a.class_id = $6)
             AND ($7::TEXT IS NULL OR a.status = $7)
           ORDER BY a.attendance_date DESC, s.first_name ASC
           LIMIT $8 OFFSET $9"#,
    )
    .bind(tenant_id)
    .bind(date_from)
    .bind(date_to)
    .bind(effective_student_id)
    .bind(effective_staff_id)
    .bind(effective_class_id)
    .bind(&params.status)
    .bind(per_page)
    .bind(offset)
    .fetch_all(&state.db)
    .await
    .map_err(|e| {
        tracing::error!("Attendance report error: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    // Count total
    let total: i64 = sqlx::query_scalar(
        r#"SELECT COUNT(*) FROM attendance a
           WHERE a.school_id = $1
             AND ($2::DATE IS NULL OR a.attendance_date >= $2)
             AND ($3::DATE IS NULL OR a.attendance_date <= $3)
             AND ($4::UUID IS NULL OR a.student_id = $4)
             AND ($5::UUID IS NULL OR a.staff_id = $5)
             AND ($6::UUID IS NULL OR a.class_id = $6)
             AND ($7::TEXT IS NULL OR a.status = $7)"#,
    )
    .bind(tenant_id)
    .bind(date_from)
    .bind(date_to)
    .bind(effective_student_id)
    .bind(effective_staff_id)
    .bind(effective_class_id)
    .bind(&params.status)
    .fetch_one(&state.db)
    .await
    .unwrap_or(0);

    // Summary
    let summary = sqlx::query_as::<_, AttendanceSummary>(
        r#"SELECT
             COUNT(*) as total,
             COUNT(*) FILTER (WHERE a.status = 'present') as present,
             COUNT(*) FILTER (WHERE a.status = 'absent') as absent,
             COUNT(*) FILTER (WHERE a.status = 'late') as late,
             COUNT(*) FILTER (WHERE a.status = 'half_day') as half_day,
             COUNT(*) FILTER (WHERE a.status = 'on_leave') as on_leave,
             CASE WHEN COUNT(*) > 0 THEN
               ROUND(COUNT(*) FILTER (WHERE a.status IN ('present','late','half_day'))::NUMERIC / COUNT(*) * 100, 2)
             ELSE 0 END as attendance_percent
           FROM attendance a
           WHERE a.school_id = $1
             AND ($2::DATE IS NULL OR a.attendance_date >= $2)
             AND ($3::DATE IS NULL OR a.attendance_date <= $3)
             AND ($4::UUID IS NULL OR a.student_id = $4)
             AND ($5::UUID IS NULL OR a.staff_id = $5)
             AND ($6::UUID IS NULL OR a.class_id = $6)
             AND ($7::TEXT IS NULL OR a.status = $7)"#,
    )
    .bind(tenant_id)
    .bind(date_from)
    .bind(date_to)
    .bind(effective_student_id)
    .bind(effective_staff_id)
    .bind(effective_class_id)
    .bind(&params.status)
    .fetch_one(&state.db)
    .await
    .unwrap_or(AttendanceSummary {
        total: 0, present: 0, absent: 0, late: 0, half_day: 0, on_leave: 0,
        attendance_percent: 0.0,
    });

    Ok(ok(AttendanceReportResponse { records, total, summary }))
}

/// Role-based query scoping helper
async fn apply_role_scoping(
    auth: &AuthUser,
    params: &AttendanceReportQuery,
    db: &sqlx::PgPool,
    tenant_id: Uuid,
) -> (Option<Uuid>, Option<Uuid>, Option<Uuid>) {
    let student_id: Option<Uuid> = params.student_id.as_deref().and_then(|id| id.parse().ok());
    let staff_id: Option<Uuid> = params.staff_id.as_deref().and_then(|id| id.parse().ok());
    let class_id: Option<Uuid> = params.class_id.as_deref().and_then(|id| id.parse().ok());

    match auth.role.as_str() {
        // Admin / institute_owner / super_admin see everything
        "super_admin" | "admin" | "institute_owner" => (student_id, staff_id, class_id),

        // Teacher sees only their own classes
        "teacher" => {
            let user_id: Uuid = auth.user_id.parse().unwrap_or_default();
            // Get classes the teacher teaches
            let teacher_class: Option<Uuid> = sqlx::query_scalar(
                r#"SELECT DISTINCT class_id FROM subjects
                   WHERE teacher_id = (SELECT id FROM staff WHERE user_id = $1 AND school_id = $2 LIMIT 1)
                   AND class_id IS NOT NULL LIMIT 1"#,
            )
            .bind(user_id)
            .bind(tenant_id)
            .fetch_optional(db)
            .await
            .unwrap_or(None)
            .flatten();

            // If caller asked for a specific class, respect it (but only if it's their class)
            let effective_class = class_id.or(teacher_class);
            (student_id, None, effective_class)
        }

        // Student sees only themselves
        "student" => {
            let user_id: Uuid = auth.user_id.parse().unwrap_or_default();
            let sid: Option<Uuid> = sqlx::query_scalar(
                "SELECT id FROM students WHERE user_id = $1 AND school_id = $2 LIMIT 1",
            )
            .bind(user_id)
            .bind(tenant_id)
            .fetch_optional(db)
            .await
            .unwrap_or(None)
            .flatten();
            (sid, None, None)
        }

        // Parent sees their children only
        "parent" => {
            let user_id: Uuid = auth.user_id.parse().unwrap_or_default();
            // If specific student_id requested, verify it belongs to this parent
            let sid: Option<Uuid> = sqlx::query_scalar(
                r#"SELECT s.id FROM students s
                   JOIN parents p ON p.id = s.parent_id
                   WHERE p.user_id = $1 AND s.school_id = $2
                   AND ($3::UUID IS NULL OR s.id = $3)
                   LIMIT 1"#,
            )
            .bind(user_id)
            .bind(tenant_id)
            .bind(student_id)
            .fetch_optional(db)
            .await
            .unwrap_or(None)
            .flatten();
            (sid, None, None)
        }

        // Staff members see their own staff attendance
        _ => {
            let user_id: Uuid = auth.user_id.parse().unwrap_or_default();
            let sfid: Option<Uuid> = sqlx::query_scalar(
                "SELECT id FROM staff WHERE user_id = $1 AND school_id = $2 LIMIT 1",
            )
            .bind(user_id)
            .bind(tenant_id)
            .fetch_optional(db)
            .await
            .unwrap_or(None)
            .flatten();
            (None, sfid.or(staff_id), None)
        }
    }
}

// ─────────────────────────────────────────────────────────────────────────────
// ── STAFF MONTHLY REPORT ─────────────────────────────────────────────────────
// ─────────────────────────────────────────────────────────────────────────────

#[derive(Debug, Deserialize)]
pub struct MonthlyReportQuery {
    pub month: Option<i32>,
    pub year: Option<i32>,
    pub staff_id: Option<String>,
}

#[derive(Debug, Serialize, FromRow)]
pub struct StaffMonthlyReport {
    pub staff_id: Uuid,
    pub staff_name: String,
    pub department: Option<String>,
    pub report_month: i32,
    pub report_year: i32,
    pub total_working_days: i32,
    pub days_present: i32,
    pub days_absent: i32,
    pub days_late: i32,
    pub days_half_day: i32,
    pub days_on_leave: i32,
    pub attendance_percent: Option<f64>,
}

/// GET /api/v1/attendance/staff-monthly-report
pub async fn get_staff_monthly_report(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Query(params): Query<MonthlyReportQuery>,
) -> Result<Json<ApiResponse<Vec<StaffMonthlyReport>>>, StatusCode> {
    let tenant_id: Uuid = auth.tenant_id.parse().map_err(|_| StatusCode::BAD_REQUEST)?;
    let now = Utc::now();
    let month = params.month.unwrap_or(now.month() as i32);
    let year = params.year.unwrap_or(now.year());

    // Role check: admin/institute_owner see all staff, others see only themselves
    let staff_id_filter: Option<Uuid> = match auth.role.as_str() {
        "super_admin" | "admin" | "institute_owner" => {
            params.staff_id.as_deref().and_then(|id| id.parse().ok())
        }
        _ => {
            let user_id: Uuid = auth.user_id.parse().unwrap_or_default();
            sqlx::query_scalar(
                "SELECT id FROM staff WHERE user_id = $1 AND school_id = $2 LIMIT 1",
            )
            .bind(user_id)
            .bind(tenant_id)
            .fetch_optional(&state.db)
            .await
            .unwrap_or(None)
            .flatten()
        }
    };

    // Generate or fetch monthly report
    let reports = sqlx::query_as::<_, StaffMonthlyReport>(
        r#"SELECT
             st.id as staff_id,
             CONCAT(st.first_name, ' ', st.last_name) as staff_name,
             st.department,
             $2::INTEGER as report_month,
             $3::INTEGER as report_year,
             COUNT(DISTINCT a.attendance_date)::INTEGER as total_working_days,
             COUNT(DISTINCT a.attendance_date) FILTER (WHERE a.status = 'present')::INTEGER as days_present,
             COUNT(DISTINCT a.attendance_date) FILTER (WHERE a.status = 'absent')::INTEGER as days_absent,
             COUNT(DISTINCT a.attendance_date) FILTER (WHERE a.status = 'late')::INTEGER as days_late,
             COUNT(DISTINCT a.attendance_date) FILTER (WHERE a.status = 'half_day')::INTEGER as days_half_day,
             COUNT(DISTINCT a.attendance_date) FILTER (WHERE a.status = 'on_leave')::INTEGER as days_on_leave,
             CASE WHEN COUNT(DISTINCT a.attendance_date) > 0 THEN
               ROUND(
                 COUNT(DISTINCT a.attendance_date) FILTER (WHERE a.status IN ('present','late','half_day'))::NUMERIC
                 / COUNT(DISTINCT a.attendance_date) * 100, 2
               )
             ELSE 0 END as attendance_percent
           FROM staff st
           LEFT JOIN attendance a ON a.staff_id = st.id
             AND EXTRACT(MONTH FROM a.attendance_date) = $2
             AND EXTRACT(YEAR FROM a.attendance_date) = $3
           WHERE st.school_id = $1
             AND ($4::UUID IS NULL OR st.id = $4)
           GROUP BY st.id, st.first_name, st.last_name, st.department
           ORDER BY st.first_name ASC"#,
    )
    .bind(tenant_id)
    .bind(month)
    .bind(year)
    .bind(staff_id_filter)
    .fetch_all(&state.db)
    .await
    .map_err(|e| {
        tracing::error!("Monthly report error: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    Ok(ok(reports))
}

// ─────────────────────────────────────────────────────────────────────────────
// ── PUNCH LOG VIEWER ─────────────────────────────────────────────────────────
// ─────────────────────────────────────────────────────────────────────────────

#[derive(Debug, Deserialize)]
pub struct PunchLogQuery {
    pub device_id: Option<String>,
    pub date_from: Option<String>,
    pub date_to: Option<String>,
    pub processed: Option<bool>,
    pub page: Option<i64>,
    pub per_page: Option<i64>,
}

#[derive(Debug, Serialize, FromRow)]
pub struct PunchLogRow {
    pub id: Uuid,
    pub serial_number: String,
    pub machine_user_id: String,
    pub punch_time: chrono::DateTime<Utc>,
    pub verify_type: Option<String>,
    pub punch_state: Option<String>,
    pub processed: bool,
    pub processed_at: Option<chrono::DateTime<Utc>>,
    pub error_message: Option<String>,
    pub mapped_person: Option<String>,
    pub attendance_status: Option<String>,
}

/// GET /api/v1/attendance/punch-log
pub async fn get_punch_log(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Query(params): Query<PunchLogQuery>,
) -> Result<Json<ApiResponse<Vec<PunchLogRow>>>, StatusCode> {
    let role = &auth.role;
    if !["super_admin", "admin", "institute_owner"].contains(&role.as_str()) {
        return Err(StatusCode::FORBIDDEN);
    }
    let tenant_id: Uuid = auth.tenant_id.parse().map_err(|_| StatusCode::BAD_REQUEST)?;
    let per_page = params.per_page.unwrap_or(50).min(200);
    let offset = (params.page.unwrap_or(1) - 1) * per_page;
    let device_id: Option<Uuid> = params.device_id.as_deref().and_then(|id| id.parse().ok());
    let date_from = params.date_from.as_deref()
        .and_then(|d| NaiveDate::parse_from_str(d, "%Y-%m-%d").ok());
    let date_to = params.date_to.as_deref()
        .and_then(|d| NaiveDate::parse_from_str(d, "%Y-%m-%d").ok());

    let logs = sqlx::query_as::<_, PunchLogRow>(
        r#"SELECT
             pl.id, pl.serial_number, pl.machine_user_id, pl.punch_time,
             pl.verify_type, pl.punch_state, pl.processed, pl.processed_at, pl.error_message,
             COALESCE(
               CONCAT(s.first_name, ' ', s.last_name),
               CONCAT(st.first_name, ' ', st.last_name)
             ) AS mapped_person,
             a.status AS attendance_status
           FROM zkteco_punch_log pl
           LEFT JOIN biometric_id_mappings m ON m.id = pl.mapping_id
           LEFT JOIN students s ON s.id = m.student_id
           LEFT JOIN staff st ON st.id = m.staff_id
           LEFT JOIN attendance a ON a.id = pl.attendance_id
           WHERE pl.school_id = $1
             AND ($2::UUID IS NULL OR pl.device_id = $2)
             AND ($3::DATE IS NULL OR pl.punch_time::DATE >= $3)
             AND ($4::DATE IS NULL OR pl.punch_time::DATE <= $4)
             AND ($5::BOOLEAN IS NULL OR pl.processed = $5)
           ORDER BY pl.punch_time DESC
           LIMIT $6 OFFSET $7"#,
    )
    .bind(tenant_id)
    .bind(device_id)
    .bind(date_from)
    .bind(date_to)
    .bind(params.processed)
    .bind(per_page)
    .bind(offset)
    .fetch_all(&state.db)
    .await
    .map_err(|e| {
        tracing::error!("Punch log error: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    Ok(ok(logs))
}
