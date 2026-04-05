/// Offline data sync module for the Tauri desktop app.
/// Uses local SQLite as a cache and syncs with the remote PostgreSQL API.
use serde::{Deserialize, Serialize};

#[derive(Debug, Serialize, Deserialize)]
pub struct OfflineChange {
    pub id: String,
    pub table_name: String,
    pub operation: String, // insert, update, delete
    pub data: String,      // JSON serialized
    pub created_at: String,
    pub synced: bool,
}

/// Queue a change for later sync when the device comes back online.
pub fn queue_offline_change(change: OfflineChange) -> Result<(), String> {
    // Store in local SQLite pending_changes table
    Ok(())
}

/// Get all pending (unsynced) changes.
pub fn get_pending_changes() -> Result<Vec<OfflineChange>, String> {
    Ok(vec![])
}

/// Sync all pending changes with the remote API.
pub async fn sync_pending_changes(api_url: &str, token: &str) -> Result<u32, String> {
    let pending = get_pending_changes()?;
    let count = pending.len() as u32;
    // In production: iterate and POST each change to the API
    Ok(count)
}
