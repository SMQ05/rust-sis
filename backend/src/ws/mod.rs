use axum::{
    Router,
    extract::{
        State, WebSocketUpgrade,
        ws::{Message, WebSocket},
    },
    response::IntoResponse,
    routing::get,
};
use redis::AsyncCommands;
use std::sync::Arc;

use crate::AppState;

/// WebSocket routes for real-time updates.
pub fn ws_routes(_state: Arc<AppState>) -> Router<Arc<AppState>> {
    Router::new().route("/live", get(ws_handler))
}

/// Upgrade HTTP connection to WebSocket.
async fn ws_handler(ws: WebSocketUpgrade, State(state): State<Arc<AppState>>) -> impl IntoResponse {
    ws.on_upgrade(move |socket| handle_socket(socket, state))
}

/// Handle individual WebSocket connection with Redis pub/sub for real-time updates.
async fn handle_socket(mut socket: WebSocket, state: Arc<AppState>) {
    // Send welcome message
    if socket
        .send(Message::Text(
            serde_json::json!({
                "type": "connected",
                "message": "Connected to SIS real-time updates"
            })
            .to_string()
            .into(),
        ))
        .await
        .is_err()
    {
        return;
    }

    // Subscribe to Redis pub/sub channel for real-time broadcasts
    let mut redis = state.redis.clone();
    if let Err(e) = redis
        .publish::<_, _, ()>("sis:connections", "new_client")
        .await
    {
        tracing::warn!("Failed to publish connection event to Redis: {e}");
    }

    // Listen for messages and route through Redis pub/sub
    while let Some(Ok(msg)) = socket.recv().await {
        match msg {
            Message::Text(text) => {
                // Parse the incoming message and publish to Redis
                if let Ok(parsed) = serde_json::from_str::<serde_json::Value>(text.as_str()) {
                    let channel = parsed
                        .get("channel")
                        .and_then(|c| c.as_str())
                        .unwrap_or("sis:general");

                    if let Err(e) = redis.publish::<_, _, ()>(channel, text.as_str()).await {
                        tracing::warn!("Failed to publish message to Redis channel {channel}: {e}");
                    }
                }

                // Acknowledge the message back to the sender
                let _ = socket
                    .send(Message::Text(
                        serde_json::json!({
                            "type": "ack",
                            "data": text.as_str()
                        })
                        .to_string()
                        .into(),
                    ))
                    .await;
            }
            Message::Close(_) => break,
            _ => {}
        }
    }
}
