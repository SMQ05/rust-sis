use axum::{extract::State, Json};
use serde_json::{json, Value};
use std::sync::Arc;

use crate::AppState;

/// GET /api/v1/integrations/lms - Get LMS integration status.
pub async fn status(
    State(_state): State<Arc<AppState>>,
) -> Json<Value> {
    // Stub: In production, integrate with Canvas, Moodle, Blackboard, Google Classroom
    Json(json!({
        "integrations": [
            { "provider": "canvas", "enabled": false, "sync_status": "not_configured" },
            { "provider": "moodle", "enabled": false, "sync_status": "not_configured" },
            { "provider": "google_classroom", "enabled": false, "sync_status": "not_configured" },
            { "provider": "blackboard", "enabled": false, "sync_status": "not_configured" }
        ],
        "message": "LMS integration stub — configure API keys to enable sync"
    }))
}

/// POST /api/v1/integrations/lms/sync - Trigger LMS sync.
pub async fn sync(
    State(_state): State<Arc<AppState>>,
) -> Json<Value> {
    Json(json!({
        "status": "queued",
        "job_id": format!("lms-sync-{}", uuid::Uuid::new_v4()),
        "message": "LMS sync job queued — stub implementation"
    }))
}
