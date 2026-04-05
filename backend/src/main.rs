use anyhow::Result;
use sis_backend::{AppState, build_app, init_db, init_redis};
use std::sync::Arc;
use tracing_subscriber::{layer::SubscriberExt, util::SubscriberInitExt};

#[tokio::main]
async fn main() -> Result<()> {
    // Load .env FIRST so all env vars are available
    dotenvy::dotenv().ok();

    // Initialize Sentry for error monitoring
    let dsn = std::env::var("SENTRY_DSN").unwrap_or_default();
    let _sentry_guard = if dsn.is_empty() {
        None
    } else {
        Some(sentry::init((
            dsn,
            sentry::ClientOptions {
                release: sentry::release_name!(),
                traces_sample_rate: 0.2,
                ..Default::default()
            },
        )))
    };

    // Initialize structured logging
    tracing_subscriber::registry()
        .with(tracing_subscriber::EnvFilter::new(
            std::env::var("RUST_LOG").unwrap_or_else(|_| "info,sis_backend=debug".into()),
        ))
        .with(tracing_subscriber::fmt::layer())
        .with(sentry::integrations::tracing::layer())
        .init();

    let database_url = std::env::var("DATABASE_URL").expect("DATABASE_URL must be set");
    let redis_url = std::env::var("REDIS_URL").unwrap_or_else(|_| "redis://127.0.0.1:6379".into());
    let jwt_secret = std::env::var("JWT_SECRET").expect("JWT_SECRET must be set");
    let r2_bucket = std::env::var("R2_BUCKET").ok();

    // Email configuration (Resend)
    let resend_api_key = std::env::var("RESEND_API_KEY").ok();
    let email_from = std::env::var("EMAIL_FROM")
        .unwrap_or_else(|_| "no-reply@kynexsolutions.com".to_string());

    let db = init_db(&database_url).await?;
    let redis = init_redis(&redis_url).await?;

    let state = Arc::new(AppState {
        db,
        redis,
        jwt_secret,
        r2_bucket,
        resend_api_key,
        email_from,
    });

    let app = build_app(state).await;

    let port: u16 = std::env::var("PORT")
        .ok()
        .and_then(|p| p.parse().ok())
        .unwrap_or(8080);

    let listener = tokio::net::TcpListener::bind(format!("0.0.0.0:{port}")).await?;
    tracing::info!("SIS Backend listening on port {port}");
    axum::serve(listener, app).await?;

    Ok(())
}
