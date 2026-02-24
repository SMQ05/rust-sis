use axum::{
    extract::{
        ws::{Message, WebSocket},
        State, WebSocketUpgrade,
    },
    response::IntoResponse,
    routing::get,
    Router,
};
use std::sync::Arc;

use crate::AppState;

/// WebSocket routes for real-time updates.
pub fn ws_routes(state: Arc<AppState>) -> Router<Arc<AppState>> {
    Router::new().route("/live", get(ws_handler))
}

/// Upgrade HTTP connection to WebSocket.
async fn ws_handler(
    ws: WebSocketUpgrade,
    State(_state): State<Arc<AppState>>,
) -> impl IntoResponse {
    ws.on_upgrade(handle_socket)
}

/// Handle individual WebSocket connection with real-time notifications.
async fn handle_socket(mut socket: WebSocket) {
    // Send welcome message
    if socket
        .send(Message::Text(
            serde_json::json!({
                "type": "connected",
                "message": "Connected to SIS real-time updates"
            })
            .to_string().into(),
        ))
        .await
        .is_err()
    {
        return;
    }

    // Listen for messages and broadcast updates
    while let Some(Ok(msg)) = socket.recv().await {
        match msg {
            Message::Text(text) => {
                // Echo back for now; in production, route to Redis pub/sub
                let _ = socket
                    .send(Message::Text(
                        serde_json::json!({
                            "type": "ack",
                            "data": text.to_string()
                        })
                        .to_string().into(),
                    ))
                    .await;
            }
            Message::Close(_) => break,
            _ => {}
        }
    }
}
