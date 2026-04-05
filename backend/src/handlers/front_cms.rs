//! Front CMS (Website Builder) Handlers

use axum::{
    extract::{Path, Query, State},
    http::StatusCode,
    Extension, Json,
};
use chrono::{NaiveDateTime, Utc};
use serde::{Deserialize, Serialize};
use sqlx::FromRow;
use std::sync::Arc;
use uuid::Uuid;
use validator::Validate;

use crate::AppState;
use crate::middleware::auth::AuthUser;

// ==================== PAGES ====================

#[derive(Debug, Serialize, Deserialize, FromRow)]
pub struct Page {
    pub id: Uuid,
    pub tenant_id: Uuid,
    pub title: String,
    pub slug: String,
    pub content: Option<serde_json::Value>,
    pub meta_title: Option<String>,
    pub meta_description: Option<String>,
    pub meta_keywords: Option<String>,
    pub is_published: bool,
    pub published_at: Option<NaiveDateTime>,
    pub template_id: Option<Uuid>,
    pub parent_id: Option<Uuid>,
    pub sort_order: i32,
    pub created_by: Uuid,
    pub created_at: NaiveDateTime,
    pub updated_at: NaiveDateTime,
}

#[derive(Debug, Deserialize, Validate)]
pub struct CreatePageRequest {
    #[validate(length(min = 1, max = 200))]
    pub title: String,
    #[validate(length(min = 1, max = 200))]
    pub slug: String,
    pub content: Option<serde_json::Value>,
    pub meta_title: Option<String>,
    pub meta_description: Option<String>,
    pub meta_keywords: Option<String>,
    pub template_id: Option<String>,
    pub parent_id: Option<String>,
}

#[derive(Debug, Deserialize, Validate)]
pub struct UpdatePageRequest {
    pub title: Option<String>,
    pub slug: Option<String>,
    pub content: Option<serde_json::Value>,
    pub meta_title: Option<String>,
    pub meta_description: Option<String>,
    pub meta_keywords: Option<String>,
    pub template_id: Option<String>,
    pub parent_id: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct PageQuery {
    pub is_published: Option<bool>,
    pub parent_id: Option<String>,
    pub search: Option<String>,
    pub limit: Option<i32>,
    pub page: Option<i32>,
}

/// List Pages
pub async fn list_pages(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Query(query): Query<PageQuery>,
) -> Result<Json<Vec<Page>>, StatusCode> {
    let tenant_id = Uuid::parse_str(&auth.tenant_id).map_err(|_| StatusCode::BAD_REQUEST)?;
    let limit = query.limit.unwrap_or(50);
    let offset = ((query.page.unwrap_or(1) - 1) * limit) as i64;

    let pages = sqlx::query_as::<_, Page>(r#"
        SELECT * FROM cms_pages 
        WHERE tenant_id = $1
        AND ($2::boolean IS NULL OR is_published = $2)
        AND ($3::uuid IS NULL OR parent_id = $3)
        AND ($4::text IS NULL OR title ILIKE $4 OR slug ILIKE $4)
        ORDER BY sort_order ASC, created_at DESC
        LIMIT $5 OFFSET $6
        "#)
    .bind(tenant_id)
    .bind(query.is_published)
    .bind(query.parent_id.as_ref().and_then(|id| Uuid::parse_str(id).ok()))
    .bind(query.search.map(|s| format!("%{}%", s)))
    .bind(limit)
    .bind(offset)
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(pages))
}

/// Create Page
pub async fn create_page(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(req): Json<CreatePageRequest>,
) -> Result<(StatusCode, Json<Page>), StatusCode> {
    let tenant_id = Uuid::parse_str(&auth.tenant_id).map_err(|_| StatusCode::BAD_REQUEST)?;
    let user_id = Uuid::parse_str(&auth.user_id).map_err(|_| StatusCode::BAD_REQUEST)?;

    let page = sqlx::query_as::<_, Page>(r#"
        INSERT INTO cms_pages (id, tenant_id, title, slug, content, meta_title, meta_description, meta_keywords, 
                               template_id, parent_id, is_published, sort_order, created_by)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, false, 0, $11)
        RETURNING *
        "#)
    .bind(Uuid::new_v4())
    .bind(tenant_id)
    .bind(&req.title)
    .bind(&req.slug)
    .bind(&req.content)
    .bind(&req.meta_title)
    .bind(&req.meta_description)
    .bind(&req.meta_keywords)
    .bind(req.template_id.as_ref().and_then(|id| Uuid::parse_str(id).ok()))
    .bind(req.parent_id.as_ref().and_then(|id| Uuid::parse_str(id).ok()))
    .bind(user_id)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok((StatusCode::CREATED, Json(page)))
}

/// Get Page
pub async fn get_page(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
) -> Result<Json<Page>, StatusCode> {
    let tenant_id = Uuid::parse_str(&auth.tenant_id).map_err(|_| StatusCode::BAD_REQUEST)?;

    let page = sqlx::query_as::<_, Page>("SELECT * FROM cms_pages WHERE id = $1 AND tenant_id = $2")
    .bind(id)
    .bind(tenant_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    Ok(Json(page))
}

/// Update Page
pub async fn update_page(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
    Json(req): Json<UpdatePageRequest>,
) -> Result<Json<Page>, StatusCode> {
    let tenant_id = Uuid::parse_str(&auth.tenant_id).map_err(|_| StatusCode::BAD_REQUEST)?;

    sqlx::query(r#"
        UPDATE cms_pages SET
            title = COALESCE($1, title),
            slug = COALESCE($2, slug),
            content = COALESCE($3, content),
            meta_title = COALESCE($4, meta_title),
            meta_description = COALESCE($5, meta_description),
            meta_keywords = COALESCE($6, meta_keywords),
            template_id = COALESCE($7, template_id),
            parent_id = COALESCE($8, parent_id),
            updated_at = NOW()
        WHERE id = $9 AND tenant_id = $10
        "#)
    .bind(&req.title)
    .bind(&req.slug)
    .bind(&req.content)
    .bind(&req.meta_title)
    .bind(&req.meta_description)
    .bind(&req.meta_keywords)
    .bind(req.template_id.as_ref().and_then(|id| Uuid::parse_str(id).ok()))
    .bind(req.parent_id.as_ref().and_then(|id| Uuid::parse_str(id).ok()))
    .bind(id)
    .bind(tenant_id)
    .execute(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    get_page(State(state), Extension(auth), Path(id)).await
}

/// Delete Page
pub async fn delete_page(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let tenant_id = Uuid::parse_str(&auth.tenant_id).map_err(|_| StatusCode::BAD_REQUEST)?;

    sqlx::query("DELETE FROM cms_pages WHERE id = $1 AND tenant_id = $2")
        .bind(id)
        .bind(tenant_id)
        .execute(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(serde_json::json!({"message": "Page deleted"})))
}

/// Publish Page
pub async fn publish_page(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
) -> Result<Json<Page>, StatusCode> {
    let tenant_id = Uuid::parse_str(&auth.tenant_id).map_err(|_| StatusCode::BAD_REQUEST)?;

    let page = sqlx::query_as::<_, Page>(r#"
        UPDATE cms_pages 
        SET is_published = true, published_at = NOW(), updated_at = NOW()
        WHERE id = $1 AND tenant_id = $2
        RETURNING *
        "#)
    .bind(id)
    .bind(tenant_id)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(page))
}

/// Unpublish Page
pub async fn unpublish_page(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
) -> Result<Json<Page>, StatusCode> {
    let tenant_id = Uuid::parse_str(&auth.tenant_id).map_err(|_| StatusCode::BAD_REQUEST)?;

    let page = sqlx::query_as::<_, Page>(r#"
        UPDATE cms_pages 
        SET is_published = false, published_at = NULL, updated_at = NOW()
        WHERE id = $1 AND tenant_id = $2
        RETURNING *
        "#)
    .bind(id)
    .bind(tenant_id)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(page))
}

// ==================== POSTS/BLOG ====================

#[derive(Debug, Serialize, Deserialize, FromRow)]
pub struct Post {
    pub id: Uuid,
    pub tenant_id: Uuid,
    pub title: String,
    pub slug: String,
    pub excerpt: Option<String>,
    pub content: Option<serde_json::Value>,
    pub featured_image: Option<String>,
    pub author_id: Uuid,
    pub category_id: Option<Uuid>,
    pub is_published: bool,
    pub published_at: Option<NaiveDateTime>,
    pub meta_title: Option<String>,
    pub meta_description: Option<String>,
    pub view_count: i32,
    pub created_at: NaiveDateTime,
    pub updated_at: NaiveDateTime,
}

#[derive(Debug, Serialize, Deserialize, FromRow)]
pub struct PostCategory {
    pub id: Uuid,
    pub tenant_id: Uuid,
    pub name: String,
    pub slug: String,
    pub description: Option<String>,
    pub created_at: NaiveDateTime,
}

#[derive(Debug, Deserialize, Validate)]
pub struct CreatePostRequest {
    #[validate(length(min = 1, max = 200))]
    pub title: String,
    #[validate(length(min = 1, max = 200))]
    pub slug: String,
    pub excerpt: Option<String>,
    pub content: Option<serde_json::Value>,
    pub featured_image: Option<String>,
    pub category_id: Option<String>,
    pub meta_title: Option<String>,
    pub meta_description: Option<String>,
}

#[derive(Debug, Deserialize, Validate)]
pub struct CreateCategoryRequest {
    #[validate(length(min = 1, max = 100))]
    pub name: String,
    #[validate(length(min = 1, max = 100))]
    pub slug: String,
    pub description: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct PostQuery {
    pub is_published: Option<bool>,
    pub category_id: Option<String>,
    pub author_id: Option<String>,
    pub search: Option<String>,
    pub limit: Option<i32>,
    pub page: Option<i32>,
}

/// List Posts
pub async fn list_posts(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Query(query): Query<PostQuery>,
) -> Result<Json<Vec<Post>>, StatusCode> {
    let tenant_id = Uuid::parse_str(&auth.tenant_id).map_err(|_| StatusCode::BAD_REQUEST)?;
    let limit = query.limit.unwrap_or(50);
    let offset = ((query.page.unwrap_or(1) - 1) * limit) as i64;

    let posts = sqlx::query_as::<_, Post>(r#"
        SELECT * FROM cms_posts 
        WHERE tenant_id = $1
        AND ($2::boolean IS NULL OR is_published = $2)
        AND ($3::uuid IS NULL OR category_id = $3)
        AND ($4::uuid IS NULL OR author_id = $4)
        AND ($5::text IS NULL OR title ILIKE $5 OR excerpt ILIKE $5)
        ORDER BY created_at DESC
        LIMIT $6 OFFSET $7
        "#)
    .bind(tenant_id)
    .bind(query.is_published)
    .bind(query.category_id.as_ref().and_then(|id| Uuid::parse_str(id).ok()))
    .bind(query.author_id.as_ref().and_then(|id| Uuid::parse_str(id).ok()))
    .bind(query.search.map(|s| format!("%{}%", s)))
    .bind(limit)
    .bind(offset)
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(posts))
}

/// Create Post
pub async fn create_post(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(req): Json<CreatePostRequest>,
) -> Result<(StatusCode, Json<Post>), StatusCode> {
    let tenant_id = Uuid::parse_str(&auth.tenant_id).map_err(|_| StatusCode::BAD_REQUEST)?;
    let author_id = Uuid::parse_str(&auth.user_id).map_err(|_| StatusCode::BAD_REQUEST)?;

    let post = sqlx::query_as::<_, Post>(r#"
        INSERT INTO cms_posts (id, tenant_id, title, slug, excerpt, content, featured_image, author_id, category_id, 
                               meta_title, meta_description, is_published, view_count)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, false, 0)
        RETURNING *
        "#)
    .bind(Uuid::new_v4())
    .bind(tenant_id)
    .bind(&req.title)
    .bind(&req.slug)
    .bind(&req.excerpt)
    .bind(&req.content)
    .bind(&req.featured_image)
    .bind(author_id)
    .bind(req.category_id.as_ref().and_then(|id| Uuid::parse_str(id).ok()))
    .bind(&req.meta_title)
    .bind(&req.meta_description)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok((StatusCode::CREATED, Json(post)))
}

/// Get Post
pub async fn get_post(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
) -> Result<Json<Post>, StatusCode> {
    let tenant_id = Uuid::parse_str(&auth.tenant_id).map_err(|_| StatusCode::BAD_REQUEST)?;

    let post = sqlx::query_as::<_, Post>("SELECT * FROM cms_posts WHERE id = $1 AND tenant_id = $2")
    .bind(id)
    .bind(tenant_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    Ok(Json(post))
}

/// Update Post
pub async fn update_post(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
    Json(req): Json<CreatePostRequest>,
) -> Result<Json<Post>, StatusCode> {
    let tenant_id = Uuid::parse_str(&auth.tenant_id).map_err(|_| StatusCode::BAD_REQUEST)?;

    sqlx::query(r#"
        UPDATE cms_posts SET
            title = COALESCE($1, title),
            slug = COALESCE($2, slug),
            excerpt = COALESCE($3, excerpt),
            content = COALESCE($4, content),
            featured_image = COALESCE($5, featured_image),
            category_id = COALESCE($6, category_id),
            meta_title = COALESCE($7, meta_title),
            meta_description = COALESCE($8, meta_description),
            updated_at = NOW()
        WHERE id = $9 AND tenant_id = $10
        "#)
    .bind(&req.title)
    .bind(&req.slug)
    .bind(&req.excerpt)
    .bind(&req.content)
    .bind(&req.featured_image)
    .bind(req.category_id.as_ref().and_then(|id| Uuid::parse_str(id).ok()))
    .bind(&req.meta_title)
    .bind(&req.meta_description)
    .bind(id)
    .bind(tenant_id)
    .execute(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    get_post(State(state), Extension(auth), Path(id)).await
}

/// Delete Post
pub async fn delete_post(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let tenant_id = Uuid::parse_str(&auth.tenant_id).map_err(|_| StatusCode::BAD_REQUEST)?;

    sqlx::query("DELETE FROM cms_posts WHERE id = $1 AND tenant_id = $2")
        .bind(id)
        .bind(tenant_id)
        .execute(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(serde_json::json!({"message": "Post deleted"})))
}

/// List Categories
pub async fn list_categories(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
) -> Result<Json<Vec<PostCategory>>, StatusCode> {
    let tenant_id = Uuid::parse_str(&auth.tenant_id).map_err(|_| StatusCode::BAD_REQUEST)?;

    let categories = sqlx::query_as::<_, PostCategory>("SELECT * FROM cms_post_categories WHERE tenant_id = $1 ORDER BY name ASC")
    .bind(tenant_id)
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(categories))
}

/// Create Category
pub async fn create_category(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(req): Json<CreateCategoryRequest>,
) -> Result<(StatusCode, Json<PostCategory>), StatusCode> {
    let tenant_id = Uuid::parse_str(&auth.tenant_id).map_err(|_| StatusCode::BAD_REQUEST)?;

    let category = sqlx::query_as::<_, PostCategory>(r#"
        INSERT INTO cms_post_categories (id, tenant_id, name, slug, description)
        VALUES ($1, $2, $3, $4, $5)
        RETURNING *
        "#)
    .bind(Uuid::new_v4())
    .bind(tenant_id)
    .bind(&req.name)
    .bind(&req.slug)
    .bind(&req.description)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok((StatusCode::CREATED, Json(category)))
}

// ==================== GALLERIES ====================

#[derive(Debug, Serialize, Deserialize, FromRow)]
pub struct Gallery {
    pub id: Uuid,
    pub tenant_id: Uuid,
    pub name: String,
    pub description: Option<String>,
    pub cover_image: Option<String>,
    pub is_public: bool,
    pub created_at: NaiveDateTime,
    pub updated_at: NaiveDateTime,
}

#[derive(Debug, Serialize, Deserialize, FromRow)]
pub struct GalleryItem {
    pub id: Uuid,
    pub gallery_id: Uuid,
    pub title: Option<String>,
    pub file_url: String,
    pub thumbnail_url: Option<String>,
    pub file_type: String,
    pub sort_order: i32,
    pub created_at: NaiveDateTime,
}

#[derive(Debug, Deserialize, Validate)]
pub struct CreateGalleryRequest {
    #[validate(length(min = 1, max = 200))]
    pub name: String,
    pub description: Option<String>,
    pub cover_image: Option<String>,
    pub is_public: Option<bool>,
}

#[derive(Debug, Deserialize)]
pub struct AddGalleryItemRequest {
    pub title: Option<String>,
    pub file_url: String,
    pub thumbnail_url: Option<String>,
    pub file_type: String,
}

/// List Galleries
pub async fn list_galleries(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
) -> Result<Json<Vec<Gallery>>, StatusCode> {
    let tenant_id = Uuid::parse_str(&auth.tenant_id).map_err(|_| StatusCode::BAD_REQUEST)?;

    let galleries = sqlx::query_as::<_, Gallery>("SELECT * FROM cms_galleries WHERE tenant_id = $1 ORDER BY created_at DESC")
    .bind(tenant_id)
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(galleries))
}

/// Create Gallery
pub async fn create_gallery(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(req): Json<CreateGalleryRequest>,
) -> Result<(StatusCode, Json<Gallery>), StatusCode> {
    let tenant_id = Uuid::parse_str(&auth.tenant_id).map_err(|_| StatusCode::BAD_REQUEST)?;

    let gallery = sqlx::query_as::<_, Gallery>(r#"
        INSERT INTO cms_galleries (id, tenant_id, name, description, cover_image, is_public)
        VALUES ($1, $2, $3, $4, $5, COALESCE($6, true))
        RETURNING *
        "#)
    .bind(Uuid::new_v4())
    .bind(tenant_id)
    .bind(&req.name)
    .bind(&req.description)
    .bind(&req.cover_image)
    .bind(req.is_public)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok((StatusCode::CREATED, Json(gallery)))
}

/// Get Gallery
pub async fn get_gallery(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
) -> Result<Json<Gallery>, StatusCode> {
    let tenant_id = Uuid::parse_str(&auth.tenant_id).map_err(|_| StatusCode::BAD_REQUEST)?;

    let gallery = sqlx::query_as::<_, Gallery>("SELECT * FROM cms_galleries WHERE id = $1 AND tenant_id = $2")
    .bind(id)
    .bind(tenant_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    Ok(Json(gallery))
}

/// Update Gallery
pub async fn update_gallery(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
    Json(req): Json<CreateGalleryRequest>,
) -> Result<Json<Gallery>, StatusCode> {
    let tenant_id = Uuid::parse_str(&auth.tenant_id).map_err(|_| StatusCode::BAD_REQUEST)?;

    sqlx::query(r#"
        UPDATE cms_galleries SET
            name = COALESCE($1, name),
            description = COALESCE($2, description),
            cover_image = COALESCE($3, cover_image),
            is_public = COALESCE($4, is_public),
            updated_at = NOW()
        WHERE id = $5 AND tenant_id = $6
        "#)
    .bind(&req.name)
    .bind(&req.description)
    .bind(&req.cover_image)
    .bind(req.is_public)
    .bind(id)
    .bind(tenant_id)
    .execute(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    get_gallery(State(state), Extension(auth), Path(id)).await
}

/// Delete Gallery
pub async fn delete_gallery(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let tenant_id = Uuid::parse_str(&auth.tenant_id).map_err(|_| StatusCode::BAD_REQUEST)?;

    sqlx::query("DELETE FROM cms_galleries WHERE id = $1 AND tenant_id = $2")
        .bind(id)
        .bind(tenant_id)
        .execute(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(serde_json::json!({"message": "Gallery deleted"})))
}

/// List Gallery Items
pub async fn list_gallery_items(
    State(state): State<Arc<AppState>>,
    Path(id): Path<Uuid>,
) -> Result<Json<Vec<GalleryItem>>, StatusCode> {
    let items = sqlx::query_as::<_, GalleryItem>("SELECT * FROM cms_gallery_items WHERE gallery_id = $1 ORDER BY sort_order ASC")
    .bind(id)
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(items))
}

/// Add Gallery Item
pub async fn add_gallery_item(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
    Json(req): Json<AddGalleryItemRequest>,
) -> Result<(StatusCode, Json<GalleryItem>), StatusCode> {
    let tenant_id = Uuid::parse_str(&auth.tenant_id).map_err(|_| StatusCode::BAD_REQUEST)?;

    // Verify gallery belongs to tenant
    let _: Gallery = sqlx::query_as::<_, Gallery>("SELECT * FROM cms_galleries WHERE id = $1 AND tenant_id = $2")
    .bind(id)
    .bind(tenant_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    let item = sqlx::query_as::<_, GalleryItem>(r#"
        INSERT INTO cms_gallery_items (id, gallery_id, title, file_url, thumbnail_url, file_type, sort_order)
        VALUES ($1, $2, $3, $4, $5, $6, (SELECT COALESCE(MAX(sort_order), 0) + 1 FROM cms_gallery_items WHERE gallery_id = $2))
        RETURNING *
        "#)
    .bind(Uuid::new_v4())
    .bind(id)
    .bind(&req.title)
    .bind(&req.file_url)
    .bind(&req.thumbnail_url)
    .bind(&req.file_type)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok((StatusCode::CREATED, Json(item)))
}

/// Remove Gallery Item
pub async fn remove_gallery_item(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path((gallery_id, item_id)): Path<(Uuid, Uuid)>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    sqlx::query("DELETE FROM cms_gallery_items WHERE id = $1 AND gallery_id = $2")
    .bind(item_id)
    .bind(gallery_id)
    .execute(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(serde_json::json!({"message": "Gallery item removed"})))
}

// ==================== MENUS ====================

#[derive(Debug, Serialize, Deserialize, FromRow)]
pub struct Menu {
    pub id: Uuid,
    pub tenant_id: Uuid,
    pub name: String,
    pub location: String,
    pub created_at: NaiveDateTime,
    pub updated_at: NaiveDateTime,
}

#[derive(Debug, Serialize, Deserialize, FromRow)]
pub struct MenuItem {
    pub id: Uuid,
    pub menu_id: Uuid,
    pub label: String,
    pub url: String,
    pub target: Option<String>,
    pub icon: Option<String>,
    pub parent_id: Option<Uuid>,
    pub sort_order: i32,
}

#[derive(Debug, Deserialize, Validate)]
pub struct CreateMenuRequest {
    #[validate(length(min = 1, max = 100))]
    pub name: String,
    #[validate(length(min = 1, max = 50))]
    pub location: String,
}

#[derive(Debug, Deserialize, Validate)]
pub struct UpdateMenuRequest {
    #[validate(length(min = 1, max = 100))]
    pub name: String,
    #[validate(length(min = 1, max = 50))]
    pub location: String,
}

/// List Menus
pub async fn list_menus(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
) -> Result<Json<Vec<Menu>>, StatusCode> {
    let tenant_id = Uuid::parse_str(&auth.tenant_id).map_err(|_| StatusCode::BAD_REQUEST)?;

    let menus = sqlx::query_as::<_, Menu>("SELECT * FROM cms_menus WHERE tenant_id = $1 ORDER BY name ASC")
    .bind(tenant_id)
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(menus))
}

/// Create Menu
pub async fn create_menu(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(req): Json<CreateMenuRequest>,
) -> Result<(StatusCode, Json<Menu>), StatusCode> {
    let tenant_id = Uuid::parse_str(&auth.tenant_id).map_err(|_| StatusCode::BAD_REQUEST)?;

    let menu = sqlx::query_as::<_, Menu>(r#"
        INSERT INTO cms_menus (id, tenant_id, name, location)
        VALUES ($1, $2, $3, $4)
        RETURNING *
        "#)
    .bind(Uuid::new_v4())
    .bind(tenant_id)
    .bind(&req.name)
    .bind(&req.location)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok((StatusCode::CREATED, Json(menu)))
}

/// Update Menu
pub async fn update_menu(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
    Json(req): Json<UpdateMenuRequest>,
) -> Result<Json<Menu>, StatusCode> {
    let tenant_id = Uuid::parse_str(&auth.tenant_id).map_err(|_| StatusCode::BAD_REQUEST)?;

    let menu = sqlx::query_as::<_, Menu>(r#"
        UPDATE cms_menus SET
            name = $1,
            location = $2,
            updated_at = NOW()
        WHERE id = $3 AND tenant_id = $4
        RETURNING *
        "#)
    .bind(&req.name)
    .bind(&req.location)
    .bind(id)
    .bind(tenant_id)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(menu))
}

/// Delete Menu
pub async fn delete_menu(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let tenant_id = Uuid::parse_str(&auth.tenant_id).map_err(|_| StatusCode::BAD_REQUEST)?;

    sqlx::query("DELETE FROM cms_menus WHERE id = $1 AND tenant_id = $2")
        .bind(id)
        .bind(tenant_id)
        .execute(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(serde_json::json!({"message": "Menu deleted"})))
}

// ==================== TEMPLATES ====================

#[derive(Debug, Serialize, Deserialize, FromRow)]
pub struct Template {
    pub id: Uuid,
    pub tenant_id: Uuid,
    pub name: String,
    pub description: Option<String>,
    pub thumbnail: Option<String>,
    pub content: serde_json::Value,
    pub is_default: bool,
    pub created_at: NaiveDateTime,
    pub updated_at: NaiveDateTime,
}

#[derive(Debug, Deserialize, Validate)]
pub struct CreateTemplateRequest {
    #[validate(length(min = 1, max = 200))]
    pub name: String,
    pub description: Option<String>,
    pub thumbnail: Option<String>,
    pub content: serde_json::Value,
    pub is_default: Option<bool>,
}

#[derive(Debug, Deserialize)]
pub struct UpdateTemplateRequest {
    pub name: Option<String>,
    pub description: Option<String>,
    pub thumbnail: Option<String>,
    pub content: Option<serde_json::Value>,
    pub is_default: Option<bool>,
}

/// List Templates
pub async fn list_templates(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
) -> Result<Json<Vec<Template>>, StatusCode> {
    let tenant_id = Uuid::parse_str(&auth.tenant_id).map_err(|_| StatusCode::BAD_REQUEST)?;

    let templates = sqlx::query_as::<_, Template>("SELECT * FROM cms_templates WHERE tenant_id = $1 OR is_default = true ORDER BY is_default DESC, name ASC")
    .bind(tenant_id)
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(templates))
}

/// Create Template
pub async fn create_template(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(req): Json<CreateTemplateRequest>,
) -> Result<(StatusCode, Json<Template>), StatusCode> {
    let tenant_id = Uuid::parse_str(&auth.tenant_id).map_err(|_| StatusCode::BAD_REQUEST)?;

    let template = sqlx::query_as::<_, Template>(r#"
        INSERT INTO cms_templates (id, tenant_id, name, description, thumbnail, content, is_default)
        VALUES ($1, $2, $3, $4, $5, $6, COALESCE($7, false))
        RETURNING *
        "#)
    .bind(Uuid::new_v4())
    .bind(tenant_id)
    .bind(&req.name)
    .bind(&req.description)
    .bind(&req.thumbnail)
    .bind(&req.content)
    .bind(req.is_default)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok((StatusCode::CREATED, Json(template)))
}

/// Get Template
pub async fn get_template(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
) -> Result<Json<Template>, StatusCode> {
    let tenant_id = Uuid::parse_str(&auth.tenant_id).map_err(|_| StatusCode::BAD_REQUEST)?;

    let template = sqlx::query_as::<_, Template>("SELECT * FROM cms_templates WHERE id = $1 AND (tenant_id = $2 OR is_default = true)")
    .bind(id)
    .bind(tenant_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    Ok(Json(template))
}

/// Update Template
pub async fn update_template(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
    Json(req): Json<UpdateTemplateRequest>,
) -> Result<Json<Template>, StatusCode> {
    let tenant_id = Uuid::parse_str(&auth.tenant_id).map_err(|_| StatusCode::BAD_REQUEST)?;

    sqlx::query(r#"
        UPDATE cms_templates SET
            name = COALESCE($1, name),
            description = COALESCE($2, description),
            thumbnail = COALESCE($3, thumbnail),
            content = COALESCE($4, content),
            is_default = COALESCE($5, is_default),
            updated_at = NOW()
        WHERE id = $6 AND tenant_id = $7
        "#)
    .bind(&req.name)
    .bind(&req.description)
    .bind(&req.thumbnail)
    .bind(&req.content)
    .bind(req.is_default)
    .bind(id)
    .bind(tenant_id)
    .execute(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    get_template(State(state), Extension(auth), Path(id)).await
}

/// Delete Template
pub async fn delete_template(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let tenant_id = Uuid::parse_str(&auth.tenant_id).map_err(|_| StatusCode::BAD_REQUEST)?;

    sqlx::query("DELETE FROM cms_templates WHERE id = $1 AND tenant_id = $2")
        .bind(id)
        .bind(tenant_id)
        .execute(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(serde_json::json!({"message": "Template deleted"})))
}

// ==================== SLIDERS ====================

#[derive(Debug, Serialize, Deserialize, FromRow)]
pub struct Slider {
    pub id: Uuid,
    pub tenant_id: Uuid,
    pub name: String,
    pub slug: String,
    pub is_active: bool,
    pub created_at: NaiveDateTime,
    pub updated_at: NaiveDateTime,
}

#[derive(Debug, Serialize, Deserialize, FromRow)]
pub struct SliderSlide {
    pub id: Uuid,
    pub slider_id: Uuid,
    pub title: Option<String>,
    pub subtitle: Option<String>,
    pub image_url: String,
    pub button_text: Option<String>,
    pub button_url: Option<String>,
    pub sort_order: i32,
}

#[derive(Debug, Deserialize, Validate)]
pub struct CreateSliderRequest {
    #[validate(length(min = 1, max = 200))]
    pub name: String,
    #[validate(length(min = 1, max = 200))]
    pub slug: String,
}

#[derive(Debug, Deserialize)]
pub struct CreateSlideRequest {
    pub title: Option<String>,
    pub subtitle: Option<String>,
    pub image_url: String,
    pub button_text: Option<String>,
    pub button_url: Option<String>,
}

/// List Sliders
pub async fn list_sliders(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
) -> Result<Json<Vec<Slider>>, StatusCode> {
    let tenant_id = Uuid::parse_str(&auth.tenant_id).map_err(|_| StatusCode::BAD_REQUEST)?;

    let sliders = sqlx::query_as::<_, Slider>("SELECT * FROM cms_sliders WHERE tenant_id = $1 ORDER BY name ASC")
    .bind(tenant_id)
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(sliders))
}

/// Create Slider
pub async fn create_slider(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(req): Json<CreateSliderRequest>,
) -> Result<(StatusCode, Json<Slider>), StatusCode> {
    let tenant_id = Uuid::parse_str(&auth.tenant_id).map_err(|_| StatusCode::BAD_REQUEST)?;

    let slider = sqlx::query_as::<_, Slider>(r#"
        INSERT INTO cms_sliders (id, tenant_id, name, slug, is_active)
        VALUES ($1, $2, $3, $4, true)
        RETURNING *
        "#)
    .bind(Uuid::new_v4())
    .bind(tenant_id)
    .bind(&req.name)
    .bind(&req.slug)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok((StatusCode::CREATED, Json(slider)))
}

/// Update Slider
pub async fn update_slider(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
    Json(req): Json<CreateSliderRequest>,
) -> Result<Json<Slider>, StatusCode> {
    let tenant_id = Uuid::parse_str(&auth.tenant_id).map_err(|_| StatusCode::BAD_REQUEST)?;

    let slider = sqlx::query_as::<_, Slider>(r#"
        UPDATE cms_sliders SET
            name = $1,
            slug = $2,
            updated_at = NOW()
        WHERE id = $3 AND tenant_id = $4
        RETURNING *
        "#)
    .bind(&req.name)
    .bind(&req.slug)
    .bind(id)
    .bind(tenant_id)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(slider))
}

/// Delete Slider
pub async fn delete_slider(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let tenant_id = Uuid::parse_str(&auth.tenant_id).map_err(|_| StatusCode::BAD_REQUEST)?;

    sqlx::query("DELETE FROM cms_sliders WHERE id = $1 AND tenant_id = $2")
        .bind(id)
        .bind(tenant_id)
        .execute(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(serde_json::json!({"message": "Slider deleted"})))
}

/// List Slider Slides
pub async fn list_slider_slides(
    State(state): State<Arc<AppState>>,
    Path(id): Path<Uuid>,
) -> Result<Json<Vec<SliderSlide>>, StatusCode> {
    let slides = sqlx::query_as::<_, SliderSlide>("SELECT * FROM cms_slider_slides WHERE slider_id = $1 ORDER BY sort_order ASC")
    .bind(id)
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(slides))
}

/// Add Slide
pub async fn add_slide(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
    Json(req): Json<CreateSlideRequest>,
) -> Result<(StatusCode, Json<SliderSlide>), StatusCode> {
    let tenant_id = Uuid::parse_str(&auth.tenant_id).map_err(|_| StatusCode::BAD_REQUEST)?;

    // Verify slider belongs to tenant
    let _: Slider = sqlx::query_as::<_, Slider>("SELECT * FROM cms_sliders WHERE id = $1 AND tenant_id = $2")
    .bind(id)
    .bind(tenant_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    let slide = sqlx::query_as::<_, SliderSlide>(r#"
        INSERT INTO cms_slider_slides (id, slider_id, title, subtitle, image_url, button_text, button_url, sort_order)
        VALUES ($1, $2, $3, $4, $5, $6, $7, (SELECT COALESCE(MAX(sort_order), 0) + 1 FROM cms_slider_slides WHERE slider_id = $2))
        RETURNING *
        "#)
    .bind(Uuid::new_v4())
    .bind(id)
    .bind(&req.title)
    .bind(&req.subtitle)
    .bind(&req.image_url)
    .bind(&req.button_text)
    .bind(&req.button_url)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok((StatusCode::CREATED, Json(slide)))
}

/// Remove Slide
pub async fn remove_slide(
    State(state): State<Arc<AppState>>,
    Path((slider_id, slide_id)): Path<(Uuid, Uuid)>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    sqlx::query("DELETE FROM cms_slider_slides WHERE id = $1 AND slider_id = $2")
    .bind(slide_id)
    .bind(slider_id)
    .execute(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(serde_json::json!({"message": "Slide removed"})))
}

// ==================== PUBLIC ROUTES ====================

#[derive(Debug, Serialize)]
pub struct PublicPageResponse {
    pub id: Uuid,
    pub title: String,
    pub slug: String,
    pub content: Option<serde_json::Value>,
    pub meta_title: Option<String>,
    pub meta_description: Option<String>,
    pub meta_keywords: Option<String>,
    pub published_at: Option<NaiveDateTime>,
}

#[derive(Debug, Serialize)]
pub struct PublicPostResponse {
    pub id: Uuid,
    pub title: String,
    pub slug: String,
    pub excerpt: Option<String>,
    pub content: Option<serde_json::Value>,
    pub featured_image: Option<String>,
    pub category: Option<PostCategory>,
    pub published_at: Option<NaiveDateTime>,
    pub view_count: i32,
}

/// Get Page by Slug (Public)
pub async fn get_page_by_slug(
    State(state): State<Arc<AppState>>,
    Path((tenant_slug, slug)): Path<(String, String)>,
) -> Result<Json<PublicPageResponse>, StatusCode> {
    // First get tenant_id from slug
    let tenant_id: Uuid = sqlx::query_scalar(
        "SELECT id FROM tenants WHERE slug = $1 AND is_active = true",
    )
    .bind(&tenant_slug)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    let page = sqlx::query_as::<_, Page>("SELECT * FROM cms_pages WHERE tenant_id = $1 AND slug = $2 AND is_published = true")
    .bind(tenant_id)
    .bind(&slug)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    Ok(Json(PublicPageResponse {
        id: page.id,
        title: page.title,
        slug: page.slug,
        content: page.content,
        meta_title: page.meta_title,
        meta_description: page.meta_description,
        meta_keywords: page.meta_keywords,
        published_at: page.published_at,
    }))
}

/// Get Post by Slug (Public)
pub async fn get_post_by_slug(
    State(state): State<Arc<AppState>>,
    Path((tenant_slug, slug)): Path<(String, String)>,
) -> Result<Json<PublicPostResponse>, StatusCode> {
    // First get tenant_id from slug
    let tenant_id: Uuid = sqlx::query_scalar(
        "SELECT id FROM tenants WHERE slug = $1 AND is_active = true",
    )
    .bind(&tenant_slug)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    let post = sqlx::query_as::<_, Post>("SELECT * FROM cms_posts WHERE tenant_id = $1 AND slug = $2 AND is_published = true")
    .bind(tenant_id)
    .bind(&slug)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    // Increment view count
    sqlx::query("UPDATE cms_posts SET view_count = view_count + 1 WHERE id = $1")
        .bind(post.id)
        .execute(&state.db)
        .await
        .ok();

    // Get category if exists
    let category = if let Some(cat_id) = post.category_id {
        sqlx::query_as::<_, PostCategory>("SELECT * FROM cms_post_categories WHERE id = $1")
        .bind(cat_id)
        .fetch_optional(&state.db)
        .await
        .ok()
        .flatten()
    } else {
        None
    };

    Ok(Json(PublicPostResponse {
        id: post.id,
        title: post.title,
        slug: post.slug,
        excerpt: post.excerpt,
        content: post.content,
        featured_image: post.featured_image,
        category,
        published_at: post.published_at,
        view_count: post.view_count + 1,
    }))
}

/// List Published Posts (Public)
#[derive(Debug, Deserialize)]
pub struct PublicPostQuery {
    pub category_slug: Option<String>,
    pub limit: Option<i32>,
    pub page: Option<i32>,
}

pub async fn list_published_posts(
    State(state): State<Arc<AppState>>,
    Path(tenant_slug): Path<String>,
    Query(query): Query<PublicPostQuery>,
) -> Result<Json<Vec<PublicPostResponse>>, StatusCode> {
    // First get tenant_id from slug
    let tenant_id: Uuid = sqlx::query_scalar(
        "SELECT id FROM tenants WHERE slug = $1 AND is_active = true",
    )
    .bind(&tenant_slug)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    let limit = query.limit.unwrap_or(20).min(100);
    let offset = ((query.page.unwrap_or(1) - 1) * limit) as i64;

    // Get category_id if category_slug provided
    let category_id = if let Some(slug) = query.category_slug {
        sqlx::query_scalar::<_, Uuid>(
            "SELECT id FROM cms_post_categories WHERE tenant_id = $1 AND slug = $2",
        )
        .bind(tenant_id)
        .bind(&slug)
        .fetch_optional(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    } else {
        None
    };

    let posts = sqlx::query_as::<_, Post>(r#"
        SELECT * FROM cms_posts 
        WHERE tenant_id = $1 AND is_published = true
        AND ($2::uuid IS NULL OR category_id = $2)
        ORDER BY published_at DESC NULLS LAST
        LIMIT $3 OFFSET $4
        "#)
    .bind(tenant_id)
    .bind(category_id)
    .bind(limit)
    .bind(offset)
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    let mut responses = Vec::new();
    for post in posts {
        let category = if let Some(cat_id) = post.category_id {
            sqlx::query_as::<_, PostCategory>("SELECT * FROM cms_post_categories WHERE id = $1")
            .bind(cat_id)
            .fetch_optional(&state.db)
            .await
            .ok()
            .flatten()
        } else {
            None
        };

        responses.push(PublicPostResponse {
            id: post.id,
            title: post.title,
            slug: post.slug,
            excerpt: post.excerpt,
            content: None, // Don't return full content in list
            featured_image: post.featured_image,
            category,
            published_at: post.published_at,
            view_count: post.view_count,
        });
    }

    Ok(Json(responses))
}
