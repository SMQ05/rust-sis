pub mod config;
pub mod email;
pub mod feature_flags;
pub mod handlers;
pub mod middleware;
pub mod models;
pub mod notifications;
pub mod routes;
pub mod ws;

use anyhow::Result;
use axum::Router;
use axum::http::HeaderValue;
use sqlx::PgPool;
use std::sync::Arc;
use tower_http::cors::{Any, CorsLayer, AllowOrigin};
use tower_http::trace::TraceLayer;

/// Shared application state available to all handlers.
#[derive(Clone)]
pub struct AppState {
    pub db: PgPool,
    pub redis: redis::aio::ConnectionManager,
    pub jwt_secret: String,
    pub r2_bucket: Option<String>,
    pub resend_api_key: Option<String>,
    pub email_from: String,
}

/// Build the complete Axum application router with all middleware.
pub async fn build_app(state: Arc<AppState>) -> Router {
    // Read allowed origins from env var (comma-separated)
    // Falls back to localhost:3000 and common development origins
    let allowed_origins_str = std::env::var("ALLOWED_ORIGINS")
        .unwrap_or_else(|_| "http://localhost:3000,http://192.168.10.7:3000,http://127.0.0.1:3000".to_string());
    let origins: Vec<HeaderValue> = allowed_origins_str
        .split(',')
        .filter_map(|s| s.trim().parse().ok())
        .collect();

    let cors = CorsLayer::new()
        .allow_origin(AllowOrigin::mirror_request())
        .allow_methods([
            axum::http::Method::GET,
            axum::http::Method::POST,
            axum::http::Method::PUT,
            axum::http::Method::DELETE,
            axum::http::Method::PATCH,
            axum::http::Method::OPTIONS,
        ])
        .allow_headers([
            axum::http::header::CONTENT_TYPE,
            axum::http::header::AUTHORIZATION,
            axum::http::header::ACCEPT,
            axum::http::header::ORIGIN,
        ])
        .allow_credentials(true);

    // Spawn background notification worker (in-app WebSocket push)
    {
        let worker_state = state.clone();
        tokio::spawn(async move {
            notifications::notification_worker(worker_state).await;
        });
    }

    // Spawn SMS/WhatsApp notification queue worker (staggered 10-40s between sends)
    {
        let worker_state = state.clone();
        tokio::spawn(async move {
            handlers::zkteco_adms::notification_queue_worker(worker_state).await;
        });
    }

    Router::new()
        .nest("/api/v1", routes::api_routes(state.clone()))
        .nest("/ws", ws::ws_routes(state.clone()))
        .layer(TraceLayer::new_for_http())
        .layer(cors)
        .with_state(state)
}

/// Initialize the database connection pool.
pub async fn init_db(database_url: &str) -> Result<PgPool> {
    let pool = sqlx::postgres::PgPoolOptions::new()
        .max_connections(20)
        .connect(database_url)
        .await?;
    // Run migrations if RUN_MIGRATIONS=true
    let run_migrations = std::env::var("RUN_MIGRATIONS")
        .map(|v| v == "true")
        .unwrap_or(false);
    if run_migrations {
        tracing::info!("Running database migrations...");
        sqlx::migrate!("./migrations").run(&pool).await?;
        tracing::info!("Migrations complete.");
    }
    Ok(pool)
}

/// Initialize Redis connection manager.
pub async fn init_redis(redis_url: &str) -> Result<redis::aio::ConnectionManager> {
    let client = redis::Client::open(redis_url)?;
    let manager = redis::aio::ConnectionManager::new(client).await?;
    Ok(manager)
}
