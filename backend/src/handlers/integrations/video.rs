use axum::{extract::State, Json};
use serde_json::{json, Value};
use std::sync::Arc;

use crate::AppState;

/// POST /api/v1/integrations/video/start - Start a video conference session.
pub async fn start_session(
    State(_state): State<Arc<AppState>>,
) -> Json<Value> {
    // Stub: In production, integrate with Zoom/Teams/Webex API
    Json(json!({
        "status": "created",
        "provider": "zoom",
        "meeting_id": format!("mtg-{}", uuid::Uuid::new_v4()),
        "join_url": "https://zoom.us/j/placeholder",
        "message": "Video conferencing integration stub — connect Zoom/Teams/Webex API keys to activate"
    }))
}

/// GET /api/v1/integrations/video/providers - List available video providers.
pub async fn list_providers() -> Json<Value> {
    Json(json!({
        "providers": [
            { "name": "zoom", "enabled": false, "config_required": ["ZOOM_API_KEY", "ZOOM_API_SECRET"] },
            { "name": "teams", "enabled": false, "config_required": ["TEAMS_CLIENT_ID", "TEAMS_CLIENT_SECRET"] },
            { "name": "webex", "enabled": false, "config_required": ["WEBEX_ACCESS_TOKEN"] }
        ]
    }))
}
