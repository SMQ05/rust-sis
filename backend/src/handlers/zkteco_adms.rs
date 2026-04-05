//! ZKTeco ADMS Protocol Handler
//!
//! Implements the ZKTeco ADMS (Attendance Data Management System) HTTP protocol.
//! The physical ZKTeco device is configured to push data to:
//!   GET  /iclock/getrequest   – device polls for pending commands
//!   POST /iclock/cdata        – device pushes raw attendance punches
//!   POST /iclock/deviceinfo   – device sends its metadata/heartbeat
//!
//! Authentication: the device serial number in query/header identifies the tenant.
//! No bearer token is used – device talks plain HTTP/HTTPS.
//!
//! Notification rate-limiting: Messages are enqueued into Redis with a 10-40 second
//! random delay between sends to prevent carrier spam-detection and API throttling.

use axum::{
    extract::{Query, State},
    http::StatusCode,
    response::{IntoResponse, Response},
};
use chrono::{DateTime, NaiveDateTime, Timelike, Utc};
use redis::AsyncCommands;
use serde::{Deserialize, Serialize};
use serde_json::Value;
use sqlx::FromRow;
use std::sync::Arc;
use uuid::Uuid;

use crate::AppState;

// ─────────────────────────────────────────────────────────────────────────────
// Query params sent by every ZKTeco HTTP request
// ─────────────────────────────────────────────────────────────────────────────
#[derive(Debug, Deserialize)]
pub struct AdmsQuery {
    #[serde(rename = "SN")]
    pub sn: Option<String>,
    #[serde(rename = "table")]
    pub table: Option<String>,
    #[serde(rename = "Stamp")]
    pub stamp: Option<String>,
}

// ─────────────────────────────────────────────────────────────────────────────
// Internal row types
// ─────────────────────────────────────────────────────────────────────────────
#[derive(Debug, FromRow)]
struct DeviceRow {
    id: Uuid,
    school_id: Uuid,
}

#[derive(Debug, FromRow, Clone)]
pub struct AttendanceSettingsRow {
    pub attendance_mode: String,
    pub late_threshold_minutes: i32,
    pub school_start_time: String,
    pub sms_enabled: bool,
    pub whatsapp_enabled: bool,
    /// SMS provider: "smsgate" | "twilio" | "custom"
    pub sms_provider: Option<String>,
    /// SMS-Gate: "username:password" — Twilio: "ACCOUNT_SID:AUTH_TOKEN"
    pub sms_api_key: Option<String>,
    /// Optional API URL override (self-hosted SMS-Gate, custom gateway)
    pub sms_api_url: Option<String>,
    pub sms_sender_id: Option<String>,
    /// WhatsApp provider: "evolution" | "whatsapp_official"
    pub whatsapp_provider: Option<String>,
    /// Evolution: apikey header value — Official: Bearer access token
    pub whatsapp_api_key: Option<String>,
    /// Evolution: base URL (e.g. https://evo.example.com) — Official: unused
    pub whatsapp_api_url: Option<String>,
    /// Evolution: instance name — Official: phone_number_id
    pub whatsapp_instance: Option<String>,
}

#[derive(Debug, FromRow)]
struct BiometricMappingRow {
    id: Uuid,
    person_type: String,
    student_id: Option<Uuid>,
    staff_id: Option<Uuid>,
}

#[derive(Debug, FromRow)]
struct StudentParentRow {
    student_id: Uuid,
    student_name: String,
    parent_id: Option<Uuid>,
    parent_phone: Option<String>,
    parent_name: Option<String>,
    class_name: Option<String>,
    section_name: Option<String>,
    class_id: Option<Uuid>,
    section_id: Option<Uuid>,
}

// ─────────────────────────────────────────────────────────────────────────────
// Notification Queue Item (stored in Redis list: sis:notification_queue)
// ─────────────────────────────────────────────────────────────────────────────
#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct NotificationQueueItem {
    pub id: String,           // UUID for dedup
    pub school_id: String,
    pub student_id: Option<String>,
    pub staff_id: Option<String>,
    pub parent_id: Option<String>,
    pub attendance_id: Option<String>,
    pub notification_type: String,   // "absent" | "late" | "monthly_report"
    pub phone: String,
    pub message: String,
    pub send_sms: bool,
    pub send_whatsapp: bool,
    // SMS-Gate credentials (provider = "smsgate" | "twilio" | "custom")
    pub sms_provider: Option<String>,
    pub sms_api_key: Option<String>,     // For SMS-Gate: "username:password"
    pub sms_api_url: Option<String>,     // Override API URL (optional)
    pub sms_sender_id: Option<String>,   // Sender ID / from number
    // WhatsApp credentials (provider = "evolution" | "whatsapp_official")
    pub whatsapp_provider: Option<String>,
    pub whatsapp_api_url: Option<String>,   // Evolution: base URL; Official: ignored (uses graph.facebook.com)
    pub whatsapp_api_key: Option<String>,   // Evolution: apikey header; Official: Bearer access token
    pub whatsapp_instance: Option<String>,  // Evolution: instance name; Official: phone_number_id
    pub enqueued_at: i64,     // Unix timestamp ms
}

const NOTIFICATION_QUEUE_KEY: &str = "sis:notification_queue";

/// Push a notification to the Redis queue so the background worker
/// sends it with a staggered delay (10-40 seconds apart).
pub async fn enqueue_notification(
    redis: &mut redis::aio::ConnectionManager,
    item: NotificationQueueItem,
) {
    match serde_json::to_string(&item) {
        Ok(payload) => {
            let _: Result<(), _> = redis.rpush(NOTIFICATION_QUEUE_KEY, payload).await;
        }
        Err(e) => tracing::error!("Failed to serialise notification queue item: {}", e),
    }
}

// ─────────────────────────────────────────────────────────────────────────────
// Background Notification Worker
// Spawned once in lib.rs; reads from the Redis queue and sends notifications
// with a random 10-40 second delay between each message.
// ─────────────────────────────────────────────────────────────────────────────
pub async fn notification_queue_worker(state: Arc<AppState>) {
    use rand::Rng;
    tracing::info!("Notification queue worker started");

    loop {
        // BLPOP with 5-second timeout so the loop can exit cleanly on shutdown
        let result: Option<(String, String)> = {
            let mut redis = state.redis.clone();
            redis
                .blpop(NOTIFICATION_QUEUE_KEY, 5.0)
                .await
                .unwrap_or(None)
        };

        if let Some((_, payload)) = result {
            match serde_json::from_str::<NotificationQueueItem>(&payload) {
                Ok(item) => {
                    // Random delay 10-40 seconds between sends
                    let delay_secs: u64 = rand::thread_rng().gen_range(10..=40);
                    tracing::info!(
                        "Notification worker: sending in {}s → {} ({})",
                        delay_secs,
                        item.phone,
                        item.notification_type
                    );
                    tokio::time::sleep(tokio::time::Duration::from_secs(delay_secs)).await;

                    send_queued_notification(&state, &item).await;
                }
                Err(e) => {
                    tracing::error!("Failed to parse notification queue item: {}", e);
                }
            }
        }
        // Brief pause before next BLPOP
        tokio::time::sleep(tokio::time::Duration::from_millis(200)).await;
    }
}

/// Actually send an individual queued notification and log the result.
async fn send_queued_notification(state: &Arc<AppState>, item: &NotificationQueueItem) {
    let school_id: Uuid = item.school_id.parse().unwrap_or_default();
    let student_id: Option<Uuid> = item.student_id.as_deref().and_then(|id| id.parse().ok());
    let staff_id: Option<Uuid> = item.staff_id.as_deref().and_then(|id| id.parse().ok());
    let parent_id: Option<Uuid> = item.parent_id.as_deref().and_then(|id| id.parse().ok());
    let attendance_id: Option<Uuid> = item.attendance_id.as_deref().and_then(|id| id.parse().ok());

    let mut sms_sent = false;
    let mut sms_error: Option<String> = None;
    let mut whatsapp_sent = false;
    let mut whatsapp_error: Option<String> = None;

    if item.send_sms {
        match send_sms(
            item.sms_provider.as_deref().unwrap_or("smsgate"),
            item.sms_api_key.as_deref().unwrap_or(""),
            item.sms_api_url.as_deref(),
            item.sms_sender_id.as_deref(),
            &item.phone,
            &item.message,
        )
        .await
        {
            Ok(_) => {
                sms_sent = true;
                tracing::info!("SMS sent to {}", item.phone);
            }
            Err(e) => {
                sms_error = Some(e.to_string());
                tracing::warn!("SMS failed to {}: {}", item.phone, e);
            }
        }
    }

    if item.send_whatsapp {
        let wa_provider = item.whatsapp_provider.as_deref().unwrap_or("evolution");
        let wa_result = match wa_provider {
            "whatsapp_official" => {
                send_whatsapp_official(
                    item.whatsapp_api_key.as_deref().unwrap_or(""),   // Bearer token
                    item.whatsapp_instance.as_deref().unwrap_or(""),  // phone_number_id
                    &item.phone,
                    &item.message,
                )
                .await
            }
            _ => {
                // Default: Evolution API
                send_whatsapp_evolution(
                    item.whatsapp_api_url.as_deref().unwrap_or(""),
                    item.whatsapp_api_key.as_deref().unwrap_or(""),
                    item.whatsapp_instance.as_deref().unwrap_or(""),
                    &item.phone,
                    &item.message,
                )
                .await
            }
        };
        match wa_result {
            Ok(_) => {
                whatsapp_sent = true;
                tracing::info!("WhatsApp ({}) sent to {}", wa_provider, item.phone);
            }
            Err(e) => {
                whatsapp_error = Some(e.to_string());
                tracing::warn!("WhatsApp ({}) failed to {}: {}", wa_provider, item.phone, e);
            }
        }
    }

    // Log to DB
    let _ = sqlx::query(
        r#"INSERT INTO attendance_notification_log
           (school_id, attendance_id, student_id, staff_id, parent_id, notification_type,
            sms_sent, sms_sent_at, sms_phone, sms_error,
            whatsapp_sent, whatsapp_sent_at, whatsapp_phone, whatsapp_error,
            message_body)
           VALUES ($1,$2,$3,$4,$5,$6,
                   $7, CASE WHEN $7 THEN NOW() ELSE NULL END, $8, $9,
                   $10, CASE WHEN $10 THEN NOW() ELSE NULL END, $8, $11,
                   $12)"#,
    )
    .bind(school_id)
    .bind(attendance_id)
    .bind(student_id)
    .bind(staff_id)
    .bind(parent_id)
    .bind(&item.notification_type)
    .bind(sms_sent)
    .bind(&item.phone)
    .bind(sms_error)
    .bind(whatsapp_sent)
    .bind(whatsapp_error)
    .bind(&item.message)
    .execute(&state.db)
    .await;
}

// ─────────────────────────────────────────────────────────────────────────────
// ZKTeco text protocol parser
// ─────────────────────────────────────────────────────────────────────────────
#[derive(Debug, Clone)]
pub struct ZkPunch {
    pub machine_user_id: String,
    pub punch_time: DateTime<Utc>,
    pub verify_type: String,
    pub punch_state: String,
    pub work_code: String,
}

fn parse_verify_type(code: &str) -> &'static str {
    match code {
        "0" => "fingerprint",
        "1" => "rfid",
        "15" => "face",
        _ => "unknown",
    }
}

fn parse_zkteco_text_body(body: &str) -> Vec<ZkPunch> {
    let mut punches = Vec::new();
    for line in body.lines() {
        let line = line.trim();
        if line.is_empty() || line.starts_with("SN=") {
            continue;
        }
        // PIN\tDate Time\tStatus\tVerify\tWorkCode\t...
        let parts: Vec<&str> = line.split('\t').collect();
        if parts.len() < 4 {
            continue;
        }
        let machine_user_id = parts[0].trim().to_string();
        let time_str = parts[1].trim();
        let punch_state = parts.get(2).unwrap_or(&"0").trim().to_string();
        let verify_code = parts.get(3).unwrap_or(&"0").trim();
        let work_code = parts.get(4).unwrap_or(&"0").trim().to_string();

        let punch_time = NaiveDateTime::parse_from_str(time_str, "%Y-%m-%d %H:%M:%S")
            .map(|ndt| DateTime::<Utc>::from_naive_utc_and_offset(ndt, Utc))
            .ok();

        if let Some(punch_time) = punch_time {
            punches.push(ZkPunch {
                machine_user_id,
                punch_time,
                verify_type: parse_verify_type(verify_code).to_string(),
                punch_state,
                work_code,
            });
        }
    }
    punches
}

fn parse_zkteco_json_body(json: &Value) -> Vec<ZkPunch> {
    let mut punches = Vec::new();
    let records = json
        .get("ATTLOG")
        .or_else(|| json.get("records"))
        .and_then(|v| v.as_array());

    if let Some(records) = records {
        for record in records {
            let machine_user_id = record
                .get("PIN")
                .or_else(|| record.get("user_id"))
                .and_then(|v| v.as_str())
                .map(String::from)
                .unwrap_or_default();

            let time_str = record
                .get("DateTime")
                .or_else(|| record.get("punch_time"))
                .and_then(|v| v.as_str())
                .unwrap_or("");

            let verify_code = record
                .get("Verify")
                .and_then(|v| v.as_str())
                .unwrap_or("0");

            let punch_state = record
                .get("Status")
                .and_then(|v| v.as_str())
                .unwrap_or("0")
                .to_string();

            let work_code = record
                .get("WorkCode")
                .and_then(|v| v.as_str())
                .unwrap_or("0")
                .to_string();

            if machine_user_id.is_empty() || time_str.is_empty() {
                continue;
            }

            let punch_time = NaiveDateTime::parse_from_str(time_str, "%Y-%m-%d %H:%M:%S")
                .map(|ndt| DateTime::<Utc>::from_naive_utc_and_offset(ndt, Utc))
                .ok();

            if let Some(punch_time) = punch_time {
                punches.push(ZkPunch {
                    machine_user_id,
                    punch_time,
                    verify_type: parse_verify_type(verify_code).to_string(),
                    punch_state,
                    work_code,
                });
            }
        }
    }
    punches
}

// ─────────────────────────────────────────────────────────────────────────────
// HANDLER 1: GET /iclock/getrequest
// ─────────────────────────────────────────────────────────────────────────────
pub async fn get_request(
    axum::extract::State(state): axum::extract::State<Arc<AppState>>,
    Query(params): Query<AdmsQuery>,
) -> Response {
    let sn = params.sn.as_deref().unwrap_or("");
    if sn.is_empty() {
        return (StatusCode::BAD_REQUEST, "SN required").into_response();
    }

    let _ = sqlx::query(
        "UPDATE zkteco_devices SET status = 'online', last_heartbeat = NOW() WHERE serial_number = $1",
    )
    .bind(sn)
    .execute(&state.db)
    .await;

    (StatusCode::OK, "OK").into_response()
}

// ─────────────────────────────────────────────────────────────────────────────
// HANDLER 2: POST /iclock/deviceinfo
// ─────────────────────────────────────────────────────────────────────────────
pub async fn device_info(
    axum::extract::State(state): axum::extract::State<Arc<AppState>>,
    Query(params): Query<AdmsQuery>,
    body: String,
) -> Response {
    let sn = params.sn.as_deref().unwrap_or("");
    if sn.is_empty() {
        return (StatusCode::BAD_REQUEST, "SN required").into_response();
    }

    let mut firmware = None::<String>;
    let mut ip_addr = None::<String>;
    for line in body.lines() {
        if let Some((k, v)) = line.split_once('=') {
            match k.trim() {
                "FirmVer" => firmware = Some(v.trim().to_string()),
                "IPAddress" => ip_addr = Some(v.trim().to_string()),
                _ => {}
            }
        }
    }

    let _ = sqlx::query(
        r#"UPDATE zkteco_devices
           SET status = 'online', last_heartbeat = NOW(),
               firmware_version = COALESCE($2, firmware_version),
               ip_address = COALESCE(CAST($3 AS INET), ip_address)
           WHERE serial_number = $1"#,
    )
    .bind(sn)
    .bind(firmware)
    .bind(ip_addr)
    .execute(&state.db)
    .await;

    tracing::info!("ZKTeco device_info received from SN={}", sn);
    (StatusCode::OK, "OK").into_response()
}

// ─────────────────────────────────────────────────────────────────────────────
// HANDLER 3: POST /iclock/cdata
// ─────────────────────────────────────────────────────────────────────────────
pub async fn cdata(
    axum::extract::State(state): axum::extract::State<Arc<AppState>>,
    Query(params): Query<AdmsQuery>,
    body: String,
) -> Response {
    let sn = params.sn.as_deref().unwrap_or("");
    if sn.is_empty() {
        return (StatusCode::BAD_REQUEST, "SN required").into_response();
    }

    let table = params.table.as_deref().unwrap_or("ATTLOG");
    if table != "ATTLOG" {
        tracing::debug!("ZKTeco cdata table={} (skipping)", table);
        return (StatusCode::OK, "OK").into_response();
    }

    // Look up device → school
    let device_opt = sqlx::query_as::<_, DeviceRow>(
        "SELECT id, school_id FROM zkteco_devices WHERE serial_number = $1 AND is_active = TRUE LIMIT 1",
    )
    .bind(sn)
    .fetch_optional(&state.db)
    .await
    .unwrap_or(None);

    let device = match device_opt {
        Some(d) => d,
        None => {
            tracing::warn!("ZKTeco punch from unknown device SN={}", sn);
            return (StatusCode::OK, "OK").into_response();
        }
    };

    // Update heartbeat
    let _ = sqlx::query(
        "UPDATE zkteco_devices SET status = 'online', last_heartbeat = NOW(), last_punch_at = NOW() WHERE id = $1",
    )
    .bind(device.id)
    .execute(&state.db)
    .await;

    // Parse punches
    let punches: Vec<ZkPunch> = if body.trim_start().starts_with('{') || body.trim_start().starts_with('[') {
        serde_json::from_str::<Value>(&body)
            .map(|json| parse_zkteco_json_body(&json))
            .unwrap_or_default()
    } else {
        parse_zkteco_text_body(&body)
    };

    if punches.is_empty() {
        return (StatusCode::OK, "OK").into_response();
    }

    // Load school attendance settings
    let settings_opt = sqlx::query_as::<_, AttendanceSettingsRow>(
        r#"SELECT attendance_mode, late_threshold_minutes, school_start_time,
                  sms_enabled, whatsapp_enabled,
                  sms_provider, sms_api_key, sms_api_url, sms_sender_id,
                  whatsapp_provider, whatsapp_api_key, whatsapp_api_url, whatsapp_instance
           FROM attendance_settings WHERE school_id = $1 LIMIT 1"#,
    )
    .bind(device.school_id)
    .fetch_optional(&state.db)
    .await
    .unwrap_or(None);

    let settings = match settings_opt {
        Some(s) => s,
        None => {
            tracing::warn!("No attendance settings for school {}", device.school_id);
            return (StatusCode::OK, "OK").into_response();
        }
    };

    // If manual mode, still log but don't process
    if settings.attendance_mode != "device" {
        for punch in &punches {
            let _ = sqlx::query(
                r#"INSERT INTO zkteco_punch_log
                   (device_id, serial_number, school_id, machine_user_id, punch_time,
                    verify_type, punch_state, work_code, processed, error_message)
                   VALUES ($1,$2,$3,$4,$5,$6,$7,$8,FALSE,'Mode is manual')"#,
            )
            .bind(device.id).bind(sn).bind(device.school_id)
            .bind(&punch.machine_user_id).bind(punch.punch_time)
            .bind(&punch.verify_type).bind(&punch.punch_state).bind(&punch.work_code)
            .execute(&state.db).await;
        }
        return (StatusCode::OK, "OK").into_response();
    }

    // Process each punch
    for punch in punches {
        process_punch(&state, &device, &punch, &settings, sn).await;
    }

    (StatusCode::OK, "OK").into_response()
}

// ─────────────────────────────────────────────────────────────────────────────
// Core punch processing
// ─────────────────────────────────────────────────────────────────────────────
async fn process_punch(
    state: &Arc<AppState>,
    device: &DeviceRow,
    punch: &ZkPunch,
    settings: &AttendanceSettingsRow,
    sn: &str,
) {
    // 1. Insert raw punch log
    let punch_log_id: Option<Uuid> = sqlx::query_scalar(
        r#"INSERT INTO zkteco_punch_log
           (device_id, serial_number, school_id, machine_user_id, punch_time,
            verify_type, punch_state, work_code, processed)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,FALSE)
           RETURNING id"#,
    )
    .bind(device.id).bind(sn).bind(device.school_id)
    .bind(&punch.machine_user_id).bind(punch.punch_time)
    .bind(&punch.verify_type).bind(&punch.punch_state).bind(&punch.work_code)
    .fetch_optional(&state.db)
    .await
    .unwrap_or(None);

    // 2. Resolve biometric mapping
    let mapping_opt = sqlx::query_as::<_, BiometricMappingRow>(
        "SELECT id, person_type, student_id, staff_id FROM biometric_id_mappings WHERE school_id = $1 AND machine_user_id = $2 AND is_active = TRUE LIMIT 1",
    )
    .bind(device.school_id)
    .bind(&punch.machine_user_id)
    .fetch_optional(&state.db)
    .await
    .unwrap_or(None);

    let mapping = match mapping_opt {
        Some(m) => m,
        None => {
            tracing::warn!("No biometric mapping for machine_user_id={} school={}", punch.machine_user_id, device.school_id);
            if let Some(log_id) = punch_log_id {
                let _ = sqlx::query("UPDATE zkteco_punch_log SET error_message = 'No mapping' WHERE id = $1")
                    .bind(log_id).execute(&state.db).await;
            }
            return;
        }
    };

    // 3. Determine status
    let attendance_date = punch.punch_time.date_naive();
    let punch_time_naive = punch.punch_time.naive_utc();
    let (school_hour, school_minute) = parse_time(&settings.school_start_time);
    let arrival_minutes = school_hour * 60 + school_minute;
    let late_cutoff_minutes = arrival_minutes + settings.late_threshold_minutes as i64;
    let punch_minutes = punch_time_naive.time().hour() as i64 * 60
        + punch_time_naive.time().minute() as i64;

    let status = if punch_minutes <= arrival_minutes {
        "present"
    } else {
        "late"
    };
    let should_notify_absent = punch_minutes > late_cutoff_minutes;

    // 4. Upsert attendance
    let attendance_id: Option<Uuid> = if let Some(student_id) = mapping.student_id {
        let class_info: Option<(Option<Uuid>, Option<Uuid>)> = sqlx::query_as(
            "SELECT class_id, section_id FROM students WHERE id = $1 LIMIT 1",
        )
        .bind(student_id)
        .fetch_optional(&state.db)
        .await
        .unwrap_or(None);
        let (class_id, section_id) = class_info.unwrap_or((None, None));

        sqlx::query_scalar(
            r#"INSERT INTO attendance (school_id, student_id, class_id, section_id, attendance_date, status, check_in_time, note)
               VALUES ($1,$2,$3,$4,$5,$6,$7,'Device punch')
               ON CONFLICT (student_id, attendance_date) WHERE student_id IS NOT NULL
               DO UPDATE SET status = EXCLUDED.status, check_in_time = EXCLUDED.check_in_time, updated_at = NOW()
               RETURNING id"#,
        )
        .bind(device.school_id).bind(student_id).bind(class_id).bind(section_id)
        .bind(attendance_date).bind(status).bind(punch.punch_time)
        .fetch_optional(&state.db).await.unwrap_or(None)
    } else if let Some(staff_id) = mapping.staff_id {
        sqlx::query_scalar(
            r#"INSERT INTO attendance (school_id, staff_id, attendance_date, status, check_in_time, note)
               VALUES ($1,$2,$3,$4,$5,'Device punch')
               ON CONFLICT (staff_id, attendance_date) WHERE staff_id IS NOT NULL
               DO UPDATE SET status = EXCLUDED.status, check_in_time = EXCLUDED.check_in_time, updated_at = NOW()
               RETURNING id"#,
        )
        .bind(device.school_id).bind(staff_id).bind(attendance_date).bind(status).bind(punch.punch_time)
        .fetch_optional(&state.db).await.unwrap_or(None)
    } else {
        None
    };

    // 5. Mark punch log processed
    if let Some(log_id) = punch_log_id {
        let _ = sqlx::query(
            "UPDATE zkteco_punch_log SET processed=TRUE, processed_at=NOW(), attendance_id=$2, mapping_id=$3 WHERE id=$1",
        )
        .bind(log_id).bind(attendance_id).bind(mapping.id)
        .execute(&state.db).await;
    }

    // 6. Enqueue absence notification (will be sent with 10-40s gap by worker)
    if should_notify_absent && mapping.person_type == "student" {
        if let Some(student_id) = mapping.student_id {
            // Check if already notified today
            let already: bool = sqlx::query_scalar(
                "SELECT EXISTS(SELECT 1 FROM attendance_notification_log WHERE student_id=$1 AND notification_type IN ('absent','late') AND created_at::date=$2)",
            )
            .bind(student_id).bind(attendance_date)
            .fetch_one(&state.db).await.unwrap_or(false);

            if !already {
                enqueue_absence_notification(state, device.school_id, student_id, attendance_id, settings, &punch.punch_time, true).await;
            }
        }
    }
}

// ─────────────────────────────────────────────────────────────────────────────
// Build and enqueue an absence notification
// ─────────────────────────────────────────────────────────────────────────────
pub async fn enqueue_absence_notification(
    state: &Arc<AppState>,
    school_id: Uuid,
    student_id: Uuid,
    attendance_id: Option<Uuid>,
    settings: &AttendanceSettingsRow,
    event_time: &DateTime<Utc>,
    is_late: bool,
) {
    if !settings.sms_enabled && !settings.whatsapp_enabled {
        return;
    }

    // Load student + parent
    let student_opt = sqlx::query_as::<_, StudentParentRow>(
        r#"SELECT s.id as student_id,
                  CONCAT(s.first_name, ' ', s.last_name) as student_name,
                  p.id as parent_id,
                  p.phone as parent_phone,
                  CONCAT(p.first_name, ' ', p.last_name) as parent_name,
                  c.name as class_name, sec.name as section_name,
                  s.class_id, s.section_id
           FROM students s
           LEFT JOIN parents p ON p.id = s.parent_id
           LEFT JOIN classes c ON c.id = s.class_id
           LEFT JOIN sections sec ON sec.id = s.section_id
           WHERE s.id = $1 LIMIT 1"#,
    )
    .bind(student_id)
    .fetch_optional(&state.db)
    .await
    .unwrap_or(None);

    let student = match student_opt {
        Some(s) => s,
        None => return,
    };

    let phone = match &student.parent_phone {
        Some(p) if !p.is_empty() => p.clone(),
        _ => return,
    };

    let date_str = event_time.format("%d %b %Y").to_string();
    let time_str = event_time.format("%I:%M %p").to_string();
    let parent_name = student.parent_name.as_deref().unwrap_or("Parent/Guardian");
    let class_info = match (&student.class_name, &student.section_name) {
        (Some(c), Some(s)) => format!("{} - {}", c, s),
        (Some(c), None) => c.clone(),
        _ => "N/A".to_string(),
    };

    let message = if is_late {
        format!(
            "Dear {}, {} arrived late at school today ({}) at {}. Class: {}. Please ensure punctual arrival.",
            parent_name, student.student_name, date_str, time_str, class_info
        )
    } else {
        format!(
            "Dear {}, {} was marked absent from school today ({}). Class: {}. If incorrect, please contact the school.",
            parent_name, student.student_name, date_str, class_info
        )
    };

    let item = NotificationQueueItem {
        id: Uuid::new_v4().to_string(),
        school_id: school_id.to_string(),
        student_id: Some(student_id.to_string()),
        staff_id: None,
        parent_id: student.parent_id.map(|id| id.to_string()),
        attendance_id: attendance_id.map(|id| id.to_string()),
        notification_type: if is_late { "late".to_string() } else { "absent".to_string() },
        phone,
        message,
        send_sms: settings.sms_enabled,
        send_whatsapp: settings.whatsapp_enabled,
        sms_provider: settings.sms_provider.clone(),
        sms_api_key: settings.sms_api_key.clone(),
        sms_api_url: settings.sms_api_url.clone(),
        sms_sender_id: settings.sms_sender_id.clone(),
        whatsapp_provider: settings.whatsapp_provider.clone(),
        whatsapp_api_url: settings.whatsapp_api_url.clone(),
        whatsapp_api_key: settings.whatsapp_api_key.clone(),
        whatsapp_instance: settings.whatsapp_instance.clone(),
        enqueued_at: Utc::now().timestamp_millis(),
    };

    let mut redis = state.redis.clone();
    enqueue_notification(&mut redis, item).await;
    tracing::info!(
        "Absence notification enqueued for student {} (sms={} wa={})",
        student_id,
        settings.sms_enabled,
        settings.whatsapp_enabled
    );
}

// ─────────────────────────────────────────────────────────────────────────────
// Enqueue a manual absence notification (called from attendance_device.rs)
// ─────────────────────────────────────────────────────────────────────────────
pub async fn enqueue_manual_absence_notification(
    state: &Arc<AppState>,
    school_id: Uuid,
    student_id: Uuid,
    attendance_id: Option<Uuid>,
    settings: &AttendanceSettingsRow,
    attendance_date: &chrono::NaiveDate,
) {
    // Re-use the same path but with is_late = false (manual mark = absent)
    let event_time = DateTime::<Utc>::from_naive_utc_and_offset(
        attendance_date.and_hms_opt(8, 0, 0).unwrap_or_default(),
        Utc,
    );
    enqueue_absence_notification(state, school_id, student_id, attendance_id, settings, &event_time, false).await;
}

// ─────────────────────────────────────────────────────────────────────────────
// SMS via SMS-Gate (https://sms-gate.app) / Twilio / generic HTTP
//
// SMS-Gate API docs: https://docs.sms-gate.app/integration/
//   Endpoint : POST https://api.sms-gate.app/3rdparty/v1/message
//   Auth     : HTTP Basic  (username:password)
//   Body     : { "message": "...", "phoneNumbers": ["+E164..."] }
//   Phone    : Must be in E.164 format with leading "+"
//
// Twilio API:
//   api_key  : "ACCOUNT_SID:AUTH_TOKEN"
//   sender_id: Twilio 'From' number (E.164 or alphanumeric)
//
// Custom HTTP (fallback):
//   api_url  : Full endpoint URL
//   Body     : { "api_key", "to", "message", "sender_id" }
// ─────────────────────────────────────────────────────────────────────────────
pub async fn send_sms(
    provider: &str,
    api_key: &str,
    api_url: Option<&str>,
    sender_id: Option<&str>,
    phone: &str,
    message: &str,
) -> Result<(), Box<dyn std::error::Error + Send + Sync>> {
    if api_key.is_empty() {
        return Err("SMS API key not configured".into());
    }

    let client = reqwest::Client::builder()
        .timeout(std::time::Duration::from_secs(15))
        .build()?;

    // Normalize phone to E.164 (ensure leading +)
    let e164_phone = if phone.starts_with('+') {
        phone.to_string()
    } else {
        format!("+{}", phone.trim_start_matches('0'))
    };

    match provider {
        // ── SMS-Gate.app ──────────────────────────────────────────────────────
        // api_key format: "username:password" (Basic Auth credentials)
        // Optional api_url to override the default endpoint (e.g. self-hosted)
        "smsgate" | "sms_gate" | "sms-gate" => {
            let parts: Vec<&str> = api_key.splitn(2, ':').collect();
            if parts.len() != 2 || parts[0].is_empty() || parts[1].is_empty() {
                return Err("SMS-Gate api_key must be 'username:password'".into());
            }
            let (username, password) = (parts[0], parts[1]);
            let endpoint = api_url
                .unwrap_or("https://api.sms-gate.app/3rdparty/v1/message");
            let body = serde_json::json!({
                "message": message,
                "phoneNumbers": [e164_phone],
            });
            let resp = client
                .post(endpoint)
                .basic_auth(username, Some(password))
                .header("Content-Type", "application/json")
                .json(&body)
                .send()
                .await?;
            if !resp.status().is_success() {
                let status = resp.status();
                let text = resp.text().await.unwrap_or_default();
                return Err(format!("SMS-Gate {} – {}", status, text).into());
            }
        }
        // ── Twilio ────────────────────────────────────────────────────────────
        // api_key format: "ACCOUNT_SID:AUTH_TOKEN"
        "twilio" => {
            let parts: Vec<&str> = api_key.splitn(2, ':').collect();
            if parts.len() != 2 {
                return Err("Twilio api_key must be 'ACCOUNT_SID:AUTH_TOKEN'".into());
            }
            let (account_sid, auth_token) = (parts[0], parts[1]);
            let url = format!(
                "https://api.twilio.com/2010-04-01/Accounts/{}/Messages.json",
                account_sid
            );
            let from = sender_id.unwrap_or("+15005550006");
            let params = [("To", e164_phone.as_str()), ("From", from), ("Body", message)];
            let resp = client
                .post(&url)
                .basic_auth(account_sid, Some(auth_token))
                .form(&params)
                .send()
                .await?;
            if !resp.status().is_success() {
                let status = resp.status();
                let text = resp.text().await.unwrap_or_default();
                return Err(format!("Twilio {} – {}", status, text).into());
            }
        }
        // ── Generic / Custom HTTP ─────────────────────────────────────────────
        _ => {
            let url = api_url.ok_or("No SMS API URL configured for custom provider")?;
            let body = serde_json::json!({
                "api_key": api_key,
                "to": e164_phone,
                "message": message,
                "sender_id": sender_id,
            });
            let resp = client.post(url).json(&body).send().await?;
            if !resp.status().is_success() {
                let status = resp.status();
                let text = resp.text().await.unwrap_or_default();
                return Err(format!("SMS gateway {} – {}", status, text).into());
            }
        }
    }
    Ok(())
}

// ─────────────────────────────────────────────────────────────────────────────
// WhatsApp via Evolution API (https://github.com/EvolutionAPI/evolution-api)
//
// Endpoint : POST {api_url}/message/sendText/{instance}
// Auth     : Header "apikey: {api_key}"
// Body     : { "number": "E164_without_plus", "text": "..." }
// Phone    : Strip the leading "+" — Evolution expects digits only
// ─────────────────────────────────────────────────────────────────────────────
pub async fn send_whatsapp_evolution(
    api_url: &str,
    api_key: &str,
    instance: &str,
    phone: &str,
    message: &str,
) -> Result<(), Box<dyn std::error::Error + Send + Sync>> {
    if api_url.is_empty() || api_key.is_empty() || instance.is_empty() {
        return Err("WhatsApp Evolution API: api_url, api_key and instance are all required".into());
    }

    let client = reqwest::Client::builder()
        .timeout(std::time::Duration::from_secs(15))
        .build()?;

    // Evolution expects digits only (no leading +), no spaces/dashes
    let normalized = phone.trim_start_matches('+').replace(['-', ' ', '(', ')'], "");

    let url = format!(
        "{}/message/sendText/{}",
        api_url.trim_end_matches('/'),
        instance
    );

    // Evolution API v2 body schema
    let body = serde_json::json!({
        "number": normalized,
        "text": message,
    });

    let resp = client
        .post(&url)
        .header("apikey", api_key)
        .header("Content-Type", "application/json")
        .json(&body)
        .send()
        .await?;

    if !resp.status().is_success() {
        let status = resp.status();
        let text = resp.text().await.unwrap_or_default();
        return Err(format!("Evolution API {} – {}", status, text).into());
    }
    Ok(())
}

// ─────────────────────────────────────────────────────────────────────────────
// WhatsApp via WhatsApp Business Cloud API (Official / Meta)
//
// Docs    : https://developers.facebook.com/docs/whatsapp/cloud-api/messages
// Endpoint: POST https://graph.facebook.com/v19.0/{phone_number_id}/messages
// Auth    : Bearer {access_token}
// Body    : {
//   "messaging_product": "whatsapp",
//   "to": "{E164_without_plus}",
//   "type": "text",
//   "text": { "preview_url": false, "body": "..." }
// }
//
// Params:
//   access_token    – Permanent system user token (pay-as-you-go plan)
//   phone_number_id – The WhatsApp Business phone number ID (not the number itself)
//   phone           – Recipient phone in E.164 (+ stripped internally)
// ─────────────────────────────────────────────────────────────────────────────
pub async fn send_whatsapp_official(
    access_token: &str,
    phone_number_id: &str,
    phone: &str,
    message: &str,
) -> Result<(), Box<dyn std::error::Error + Send + Sync>> {
    if access_token.is_empty() || phone_number_id.is_empty() {
        return Err("WhatsApp Official API: access_token and phone_number_id are required".into());
    }

    let client = reqwest::Client::builder()
        .timeout(std::time::Duration::from_secs(15))
        .build()?;

    // Cloud API expects E.164 without the leading "+"
    let to = phone.trim_start_matches('+').replace(['-', ' ', '(', ')'], "");

    let url = format!(
        "https://graph.facebook.com/v19.0/{}/messages",
        phone_number_id
    );

    let body = serde_json::json!({
        "messaging_product": "whatsapp",
        "to": to,
        "type": "text",
        "text": {
            "preview_url": false,
            "body": message
        }
    });

    let resp = client
        .post(&url)
        .bearer_auth(access_token)
        .header("Content-Type", "application/json")
        .json(&body)
        .send()
        .await?;

    if !resp.status().is_success() {
        let status = resp.status();
        let text = resp.text().await.unwrap_or_default();
        return Err(format!("WhatsApp Official API {} – {}", status, text).into());
    }
    Ok(())
}

// ─────────────────────────────────────────────────────────────────────────────
// Utility
// ─────────────────────────────────────────────────────────────────────────────
fn parse_time(time_str: &str) -> (i64, i64) {
    let parts: Vec<&str> = time_str.split(':').collect();
    let hour: i64 = parts.first().and_then(|h| h.parse().ok()).unwrap_or(8);
    let minute: i64 = parts.get(1).and_then(|m| m.parse().ok()).unwrap_or(0);
    (hour, minute)
}

// Re-exports for attendance_device.rs
pub use send_sms as send_sms_notification;
pub use send_whatsapp_evolution as send_whatsapp_notification;
pub use send_whatsapp_official as send_whatsapp_official_notification;
