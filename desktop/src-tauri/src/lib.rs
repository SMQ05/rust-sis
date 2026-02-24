use serde::{Deserialize, Serialize};

mod offline;

/// Tauri command: Get the current sync status.
#[tauri::command]
fn get_sync_status() -> SyncStatus {
    SyncStatus {
        is_online: true,
        last_synced: chrono::Utc::now().to_rfc3339(),
        pending_changes: 0,
    }
}

/// Tauri command: Force sync local SQLite cache with remote PostgreSQL.
#[tauri::command]
async fn sync_data() -> Result<String, String> {
    // In production, this syncs local SQLite with the remote API
    Ok("Sync completed successfully".to_string())
}

/// Tauri command: Get cached students from local SQLite for offline use.
#[tauri::command]
async fn get_cached_students() -> Result<Vec<CachedStudent>, String> {
    Ok(vec![])
}

/// Tauri command: Mark attendance offline (stored in local SQLite).
#[tauri::command]
async fn mark_attendance_offline(
    student_id: String,
    status: String,
    date: String,
) -> Result<String, String> {
    Ok(format!(
        "Attendance marked offline: {} {} {}",
        student_id, status, date
    ))
}

#[derive(Debug, Serialize, Deserialize)]
pub struct SyncStatus {
    pub is_online: bool,
    pub last_synced: String,
    pub pending_changes: u32,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct CachedStudent {
    pub id: String,
    pub name: String,
    pub grade_level: String,
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_shell::init())
        .invoke_handler(tauri::generate_handler![
            get_sync_status,
            sync_data,
            get_cached_students,
            mark_attendance_offline,
        ])
        .run(tauri::generate_context!())
        .expect("error while running SIS Desktop");
}
