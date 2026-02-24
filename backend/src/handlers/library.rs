use axum::{
    Extension, Json,
    extract::{Path, Query, State},
    http::StatusCode,
};
use chrono::NaiveDateTime;
use serde::{Deserialize, Serialize};
use sqlx::FromRow;
use std::sync::Arc;
use uuid::Uuid;
use validator::Validate;

use crate::AppState;
use crate::middleware::auth::AuthUser;

#[derive(Debug, Serialize, Deserialize, FromRow)]
pub struct Book {
    pub id: Uuid,
    pub tenant_id: Uuid,
    pub isbn: Option<String>,
    pub title: String,
    pub author: String,
    pub category: Option<String>,
    pub copies_total: i32,
    pub copies_available: i32,
    pub location: Option<String>,
    pub created_at: NaiveDateTime,
}

#[derive(Debug, Serialize, Deserialize, FromRow)]
pub struct BookCheckout {
    pub id: Uuid,
    pub tenant_id: Uuid,
    pub book_id: Uuid,
    pub student_id: Uuid,
    pub checked_out_at: NaiveDateTime,
    pub due_date: chrono::NaiveDate,
    pub returned_at: Option<NaiveDateTime>,
    pub status: String,
}

#[derive(Debug, Deserialize)]
pub struct LibraryQuery {
    pub search: Option<String>,
    pub category: Option<String>,
}

/// GET /api/v1/library/books - List library books.
pub async fn list_books(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Query(_query): Query<LibraryQuery>,
) -> Result<Json<Vec<Book>>, StatusCode> {
    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let books = sqlx::query_as::<_, Book>(
        "SELECT * FROM library_books WHERE tenant_id = $1 ORDER BY title LIMIT 100",
    )
    .bind(tenant_id)
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(books))
}

/// GET /api/v1/library/checkouts - List book checkouts.
pub async fn list_checkouts(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
) -> Result<Json<Vec<BookCheckout>>, StatusCode> {
    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let checkouts = sqlx::query_as::<_, BookCheckout>(
        "SELECT * FROM book_checkouts WHERE tenant_id = $1 ORDER BY checked_out_at DESC LIMIT 100",
    )
    .bind(tenant_id)
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(checkouts))
}
