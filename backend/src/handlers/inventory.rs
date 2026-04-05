use axum::{
    Extension, Json,
    extract::{Path, Query, State},
    http::StatusCode,
};
use chrono::{NaiveDate, NaiveDateTime};
use serde::{Deserialize, Serialize};
use sqlx::FromRow;
use std::sync::Arc;
use uuid::Uuid;
use validator::Validate;

use crate::AppState;
use crate::middleware::auth::AuthUser;

// =============================================================================
// Inventory Category Models (Hierarchical)
// =============================================================================

#[derive(Debug, Serialize, Deserialize, FromRow)]
pub struct InventoryCategory {
    pub id: Uuid,
    pub tenant_id: Uuid,
    pub name: String,
    pub description: Option<String>,
    pub parent_id: Option<Uuid>,
    pub level: i32,
    pub created_at: NaiveDateTime,
    pub updated_at: NaiveDateTime,
}

#[derive(Debug, Deserialize, Validate)]
pub struct CreateCategoryRequest {
    #[validate(length(min = 1, max = 100))]
    pub name: String,
    pub description: Option<String>,
    pub parent_id: Option<String>,
}

#[derive(Debug, Deserialize, Validate)]
pub struct UpdateCategoryRequest {
    #[validate(length(min = 1, max = 100))]
    pub name: Option<String>,
    pub description: Option<String>,
    pub parent_id: Option<String>,
}

// =============================================================================
// Supplier Models
// =============================================================================

#[derive(Debug, Serialize, Deserialize, FromRow)]
pub struct Supplier {
    pub id: Uuid,
    pub tenant_id: Uuid,
    pub name: String,
    pub contact_person: Option<String>,
    pub email: Option<String>,
    pub phone: Option<String>,
    pub address: Option<String>,
    pub tax_id: Option<String>,
    pub payment_terms: Option<String>,
    pub status: String,
    pub created_at: NaiveDateTime,
    pub updated_at: NaiveDateTime,
}

#[derive(Debug, Deserialize, Validate)]
pub struct CreateSupplierRequest {
    #[validate(length(min = 1, max = 200))]
    pub name: String,
    pub contact_person: Option<String>,
    #[validate(email)]
    pub email: Option<String>,
    pub phone: Option<String>,
    pub address: Option<String>,
    pub tax_id: Option<String>,
    pub payment_terms: Option<String>,
}

#[derive(Debug, Deserialize, Validate)]
pub struct UpdateSupplierRequest {
    #[validate(length(min = 1, max = 200))]
    pub name: Option<String>,
    pub contact_person: Option<String>,
    #[validate(email)]
    pub email: Option<String>,
    pub phone: Option<String>,
    pub address: Option<String>,
    pub tax_id: Option<String>,
    pub payment_terms: Option<String>,
    pub status: Option<String>,
}

// =============================================================================
// Inventory Item Models
// =============================================================================

#[derive(Debug, Serialize, Deserialize, FromRow)]
pub struct InventoryItem {
    pub id: Uuid,
    pub tenant_id: Uuid,
    pub sku: String,
    pub name: String,
    pub description: Option<String>,
    pub category_id: Option<Uuid>,
    pub unit_of_measure: String,
    pub reorder_level: i32,
    pub reorder_quantity: i32,
    pub unit_cost: Option<f64>,
    pub selling_price: Option<f64>,
    pub is_active: bool,
    pub created_at: NaiveDateTime,
    pub updated_at: NaiveDateTime,
}

#[derive(Debug, Serialize, Deserialize, FromRow)]
pub struct InventoryItemWithStock {
    #[sqlx(flatten)]
    pub item: InventoryItem,
    pub current_stock: i32,
    pub reserved_stock: i32,
    pub available_stock: i32,
}

#[derive(Debug, Deserialize, Validate)]
pub struct CreateItemRequest {
    #[validate(length(min = 1, max = 50))]
    pub sku: String,
    #[validate(length(min = 1, max = 200))]
    pub name: String,
    pub description: Option<String>,
    pub category_id: Option<String>,
    #[validate(length(min = 1, max = 50))]
    pub unit_of_measure: String,
    pub reorder_level: Option<i32>,
    pub reorder_quantity: Option<i32>,
    pub unit_cost: Option<f64>,
    pub selling_price: Option<f64>,
}

#[derive(Debug, Deserialize, Validate)]
pub struct UpdateItemRequest {
    pub sku: Option<String>,
    #[validate(length(min = 1, max = 200))]
    pub name: Option<String>,
    pub description: Option<String>,
    pub category_id: Option<String>,
    pub unit_of_measure: Option<String>,
    pub reorder_level: Option<i32>,
    pub reorder_quantity: Option<i32>,
    pub unit_cost: Option<f64>,
    pub selling_price: Option<f64>,
    pub is_active: Option<bool>,
}

// =============================================================================
// Stock Models
// =============================================================================

#[derive(Debug, Serialize, Deserialize, FromRow)]
pub struct StockLevel {
    pub id: Uuid,
    pub tenant_id: Uuid,
    pub item_id: Uuid,
    pub warehouse_location: Option<String>,
    pub quantity_on_hand: i32,
    pub quantity_reserved: i32,
    pub quantity_available: i32,
    pub last_counted_at: Option<NaiveDateTime>,
    pub updated_at: NaiveDateTime,
}

#[derive(Debug, Serialize, Deserialize, FromRow)]
pub struct StockTransaction {
    pub id: Uuid,
    pub tenant_id: Uuid,
    pub item_id: Uuid,
    pub transaction_type: String,
    pub quantity: i32,
    pub reference_type: Option<String>,
    pub reference_id: Option<Uuid>,
    pub notes: Option<String>,
    pub created_by: Uuid,
    pub created_at: NaiveDateTime,
}

#[derive(Debug, Deserialize, Validate)]
pub struct StockAdjustmentRequest {
    pub item_id: String,
    pub warehouse_location: Option<String>,
    pub adjustment_quantity: i32,
    pub reason: String,
    pub notes: Option<String>,
}

// =============================================================================
// Purchase Order Models
// =============================================================================

#[derive(Debug, Serialize, Deserialize, FromRow)]
pub struct PurchaseOrder {
    pub id: Uuid,
    pub tenant_id: Uuid,
    pub po_number: String,
    pub supplier_id: Uuid,
    pub order_date: NaiveDate,
    pub expected_delivery_date: Option<NaiveDate>,
    pub status: String,
    pub total_amount: f64,
    pub tax_amount: f64,
    pub grand_total: f64,
    pub notes: Option<String>,
    pub approved_by: Option<Uuid>,
    pub approved_at: Option<NaiveDateTime>,
    pub created_by: Uuid,
    pub created_at: NaiveDateTime,
    pub updated_at: NaiveDateTime,
}

#[derive(Debug, Serialize, Deserialize, FromRow)]
pub struct PurchaseOrderItem {
    pub id: Uuid,
    pub po_id: Uuid,
    pub item_id: Uuid,
    pub quantity: i32,
    pub unit_price: f64,
    pub total_price: f64,
    pub quantity_received: i32,
}

#[derive(Debug, Deserialize, Validate)]
pub struct CreatePurchaseOrderRequest {
    pub supplier_id: String,
    pub expected_delivery_date: Option<String>,
    pub notes: Option<String>,
    pub items: Vec<PurchaseOrderLineItem>,
}

#[derive(Debug, Deserialize, Validate)]
pub struct PurchaseOrderLineItem {
    pub item_id: String,
    pub quantity: i32,
    pub unit_price: f64,
}

// =============================================================================
// Stock Adjustment Approval Models
// =============================================================================

#[derive(Debug, Serialize, Deserialize, FromRow)]
pub struct StockAdjustment {
    pub id: Uuid,
    pub tenant_id: Uuid,
    pub adjustment_number: String,
    pub item_id: Uuid,
    pub warehouse_location: Option<String>,
    pub current_stock: i32,
    pub adjusted_stock: i32,
    pub difference: i32,
    pub reason: String,
    pub notes: Option<String>,
    pub status: String,
    pub requested_by: Uuid,
    pub requested_at: NaiveDateTime,
    pub approved_by: Option<Uuid>,
    pub approved_at: Option<NaiveDateTime>,
}

#[derive(Debug, Deserialize)]
pub struct ApproveAdjustmentRequest {
    pub approved: bool,
    pub rejection_reason: Option<String>,
}

// =============================================================================
// Asset Models
// =============================================================================

#[derive(Debug, Serialize, Deserialize, FromRow)]
pub struct Asset {
    pub id: Uuid,
    pub tenant_id: Uuid,
    pub asset_tag: String,
    pub name: String,
    pub description: Option<String>,
    pub category: String,
    pub location: Option<String>,
    pub purchase_date: Option<NaiveDate>,
    pub purchase_cost: Option<f64>,
    pub current_value: Option<f64>,
    pub salvage_value: Option<f64>,
    pub useful_life_years: Option<i32>,
    pub depreciation_method: Option<String>,
    pub status: String,
    pub assigned_to: Option<Uuid>,
    pub assigned_at: Option<NaiveDateTime>,
    pub created_at: NaiveDateTime,
    pub updated_at: NaiveDateTime,
}

#[derive(Debug, Serialize, Deserialize, FromRow)]
pub struct DepreciationEntry {
    pub id: Uuid,
    pub tenant_id: Uuid,
    pub asset_id: Uuid,
    pub period_start: NaiveDate,
    pub period_end: NaiveDate,
    pub depreciation_amount: f64,
    pub accumulated_depreciation: f64,
    pub book_value: f64,
    pub created_at: NaiveDateTime,
}

#[derive(Debug, Deserialize, Validate)]
pub struct RegisterAssetRequest {
    #[validate(length(min = 1, max = 50))]
    pub asset_tag: String,
    #[validate(length(min = 1, max = 200))]
    pub name: String,
    pub description: Option<String>,
    #[validate(length(min = 1, max = 100))]
    pub category: String,
    pub location: Option<String>,
    pub purchase_date: Option<String>,
    pub purchase_cost: Option<f64>,
    pub salvage_value: Option<f64>,
    pub useful_life_years: Option<i32>,
    pub depreciation_method: Option<String>,
}

#[derive(Debug, Deserialize, Validate)]
pub struct UpdateAssetRequest {
    pub name: Option<String>,
    pub description: Option<String>,
    pub category: Option<String>,
    pub location: Option<String>,
    pub status: Option<String>,
    pub assigned_to: Option<String>,
}

// =============================================================================
// Query Parameters
// =============================================================================

#[derive(Debug, Deserialize)]
pub struct InventoryQuery {
    pub search: Option<String>,
    pub category_id: Option<String>,
    pub status: Option<String>,
    pub supplier_id: Option<String>,
}

// =============================================================================
// Category Handlers
// =============================================================================

/// GET /api/v1/inventory/categories - List inventory categories (hierarchical).
pub async fn list_categories(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Query(query): Query<InventoryQuery>,
) -> Result<Json<Vec<InventoryCategory>>, StatusCode> {
    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let categories = if let Some(parent_id) = query.category_id {
        let parent_uuid: Uuid = parent_id.parse().map_err(|_| StatusCode::BAD_REQUEST)?;
        sqlx::query_as::<_, InventoryCategory>("SELECT * FROM inventory_categories 
             WHERE tenant_id = $1 AND parent_id = $2 
             ORDER BY level, name")
        .bind(tenant_id)
        .bind(parent_uuid)
        .fetch_all(&state.db)
        .await
    } else {
        sqlx::query_as::<_, InventoryCategory>("SELECT * FROM inventory_categories 
             WHERE tenant_id = $1 
             ORDER BY level, name")
        .bind(tenant_id)
        .fetch_all(&state.db)
        .await
    }
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(categories))
}

/// POST /api/v1/inventory/categories - Create a new category.
pub async fn create_category(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(payload): Json<CreateCategoryRequest>,
) -> Result<(StatusCode, Json<InventoryCategory>), StatusCode> {
    payload.validate().map_err(|_| StatusCode::BAD_REQUEST)?;
    
    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let parent_id: Option<Uuid> = payload
        .parent_id
        .map(|id| id.parse().map_err(|_| StatusCode::BAD_REQUEST))
        .transpose()?;

    let level = if let Some(pid) = parent_id {
        let parent_level: i32 = sqlx::query_scalar(
            "SELECT level FROM inventory_categories WHERE id = $1 AND tenant_id = $2",
        )
        .bind(pid)
        .bind(tenant_id)
        .fetch_one(&state.db)
        .await
        .map_err(|_| StatusCode::BAD_REQUEST)?;
        parent_level + 1
    } else {
        0
    };

    let category = sqlx::query_as::<_, InventoryCategory>(r#"INSERT INTO inventory_categories 
           (id, tenant_id, name, description, parent_id, level, created_at, updated_at)
           VALUES ($1, $2, $3, $4, $5, $6, NOW(), NOW())
           RETURNING *"#)
    .bind(Uuid::new_v4())
    .bind(tenant_id)
    .bind(&payload.name)
    .bind(&payload.description)
    .bind(parent_id)
    .bind(level)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok((StatusCode::CREATED, Json(category)))
}

/// PUT /api/v1/inventory/categories/:id - Update a category.
pub async fn update_category(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
    Json(payload): Json<UpdateCategoryRequest>,
) -> Result<Json<InventoryCategory>, StatusCode> {
    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let parent_id: Option<Uuid> = payload
        .parent_id
        .map(|id| id.parse().map_err(|_| StatusCode::BAD_REQUEST))
        .transpose()?;

    let category = sqlx::query_as::<_, InventoryCategory>(r#"UPDATE inventory_categories 
           SET name = COALESCE($1, name),
               description = COALESCE($2, description),
               parent_id = COALESCE($3, parent_id),
               updated_at = NOW()
           WHERE id = $4 AND tenant_id = $5
           RETURNING *"#)
    .bind(&payload.name)
    .bind(&payload.description)
    .bind(parent_id)
    .bind(id)
    .bind(tenant_id)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(category))
}

// =============================================================================
// Supplier Handlers
// =============================================================================

/// GET /api/v1/inventory/suppliers - List suppliers.
pub async fn list_suppliers(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Query(query): Query<InventoryQuery>,
) -> Result<Json<Vec<Supplier>>, StatusCode> {
    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let suppliers = if let Some(search) = query.search {
        sqlx::query_as::<_, Supplier>("SELECT * FROM suppliers 
             WHERE tenant_id = $1 AND (name ILIKE $2 OR contact_person ILIKE $2)
             ORDER BY name LIMIT 100")
        .bind(tenant_id)
        .bind(format!("%{}%", search))
        .fetch_all(&state.db)
        .await
    } else {
        sqlx::query_as::<_, Supplier>("SELECT * FROM suppliers WHERE tenant_id = $1 ORDER BY name LIMIT 100")
        .bind(tenant_id)
        .fetch_all(&state.db)
        .await
    }
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(suppliers))
}

/// POST /api/v1/inventory/suppliers - Create a new supplier.
pub async fn create_supplier(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(payload): Json<CreateSupplierRequest>,
) -> Result<(StatusCode, Json<Supplier>), StatusCode> {
    payload.validate().map_err(|_| StatusCode::BAD_REQUEST)?;
    
    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let supplier = sqlx::query_as::<_, Supplier>(r#"INSERT INTO suppliers 
           (id, tenant_id, name, contact_person, email, phone, address, tax_id, payment_terms, status, created_at, updated_at)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 'active', NOW(), NOW())
           RETURNING *"#)
    .bind(Uuid::new_v4())
    .bind(tenant_id)
    .bind(&payload.name)
    .bind(&payload.contact_person)
    .bind(&payload.email)
    .bind(&payload.phone)
    .bind(&payload.address)
    .bind(&payload.tax_id)
    .bind(&payload.payment_terms)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok((StatusCode::CREATED, Json(supplier)))
}

/// PUT /api/v1/inventory/suppliers/:id - Update a supplier.
pub async fn update_supplier(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
    Json(payload): Json<UpdateSupplierRequest>,
) -> Result<Json<Supplier>, StatusCode> {
    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let supplier = sqlx::query_as::<_, Supplier>(r#"UPDATE suppliers 
           SET name = COALESCE($1, name),
               contact_person = COALESCE($2, contact_person),
               email = COALESCE($3, email),
               phone = COALESCE($4, phone),
               address = COALESCE($5, address),
               tax_id = COALESCE($6, tax_id),
               payment_terms = COALESCE($7, payment_terms),
               status = COALESCE($8, status),
               updated_at = NOW()
           WHERE id = $9 AND tenant_id = $10
           RETURNING *"#)
    .bind(&payload.name)
    .bind(&payload.contact_person)
    .bind(&payload.email)
    .bind(&payload.phone)
    .bind(&payload.address)
    .bind(&payload.tax_id)
    .bind(&payload.payment_terms)
    .bind(&payload.status)
    .bind(id)
    .bind(tenant_id)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(supplier))
}

// =============================================================================
// Item Handlers
// =============================================================================

/// GET /api/v1/inventory/items - List inventory items.
pub async fn list_items(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Query(query): Query<InventoryQuery>,
) -> Result<Json<Vec<InventoryItem>>, StatusCode> {
    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let items = if let Some(search) = query.search {
        sqlx::query_as::<_, InventoryItem>("SELECT * FROM inventory_items 
             WHERE tenant_id = $1 AND (name ILIKE $2 OR sku ILIKE $2)
             ORDER BY name LIMIT 100")
        .bind(tenant_id)
        .bind(format!("%{}%", search))
        .fetch_all(&state.db)
        .await
    } else if let Some(category_id) = query.category_id {
        let cat_uuid: Uuid = category_id.parse().map_err(|_| StatusCode::BAD_REQUEST)?;
        sqlx::query_as::<_, InventoryItem>("SELECT * FROM inventory_items 
             WHERE tenant_id = $1 AND category_id = $2
             ORDER BY name LIMIT 100")
        .bind(tenant_id)
        .bind(cat_uuid)
        .fetch_all(&state.db)
        .await
    } else {
        sqlx::query_as::<_, InventoryItem>("SELECT * FROM inventory_items WHERE tenant_id = $1 ORDER BY name LIMIT 100")
        .bind(tenant_id)
        .fetch_all(&state.db)
        .await
    }
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(items))
}

/// POST /api/v1/inventory/items - Create a new inventory item.
pub async fn create_item(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(payload): Json<CreateItemRequest>,
) -> Result<(StatusCode, Json<InventoryItem>), StatusCode> {
    payload.validate().map_err(|_| StatusCode::BAD_REQUEST)?;
    
    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let category_id: Option<Uuid> = payload
        .category_id
        .map(|id| id.parse().map_err(|_| StatusCode::BAD_REQUEST))
        .transpose()?;

    let item = sqlx::query_as::<_, InventoryItem>(r#"INSERT INTO inventory_items 
           (id, tenant_id, sku, name, description, category_id, unit_of_measure, 
            reorder_level, reorder_quantity, unit_cost, selling_price, is_active, created_at, updated_at)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, true, NOW(), NOW())
           RETURNING *"#)
    .bind(Uuid::new_v4())
    .bind(tenant_id)
    .bind(&payload.sku)
    .bind(&payload.name)
    .bind(&payload.description)
    .bind(category_id)
    .bind(&payload.unit_of_measure)
    .bind(payload.reorder_level.unwrap_or(0))
    .bind(payload.reorder_quantity.unwrap_or(0))
    .bind(payload.unit_cost)
    .bind(payload.selling_price)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok((StatusCode::CREATED, Json(item)))
}

/// PUT /api/v1/inventory/items/:id - Update an inventory item.
pub async fn update_item(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
    Json(payload): Json<UpdateItemRequest>,
) -> Result<Json<InventoryItem>, StatusCode> {
    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let category_id: Option<Uuid> = payload
        .category_id
        .map(|id| id.parse().map_err(|_| StatusCode::BAD_REQUEST))
        .transpose()?;

    let item = sqlx::query_as::<_, InventoryItem>(r#"UPDATE inventory_items 
           SET sku = COALESCE($1, sku),
               name = COALESCE($2, name),
               description = COALESCE($3, description),
               category_id = COALESCE($4, category_id),
               unit_of_measure = COALESCE($5, unit_of_measure),
               reorder_level = COALESCE($6, reorder_level),
               reorder_quantity = COALESCE($7, reorder_quantity),
               unit_cost = COALESCE($8, unit_cost),
               selling_price = COALESCE($9, selling_price),
               is_active = COALESCE($10, is_active),
               updated_at = NOW()
           WHERE id = $11 AND tenant_id = $12
           RETURNING *"#)
    .bind(&payload.sku)
    .bind(&payload.name)
    .bind(&payload.description)
    .bind(category_id)
    .bind(&payload.unit_of_measure)
    .bind(payload.reorder_level)
    .bind(payload.reorder_quantity)
    .bind(payload.unit_cost)
    .bind(payload.selling_price)
    .bind(payload.is_active)
    .bind(id)
    .bind(tenant_id)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(item))
}

/// GET /api/v1/inventory/items/:id/stock - Get stock level for an item.
pub async fn get_item_stock(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
) -> Result<Json<StockLevel>, StatusCode> {
    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let stock = sqlx::query_as::<_, StockLevel>("SELECT * FROM stock_levels WHERE tenant_id = $1 AND item_id = $2")
    .bind(tenant_id)
    .bind(id)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::NOT_FOUND)?;

    Ok(Json(stock))
}

// =============================================================================
// Stock Handlers
// =============================================================================

/// GET /api/v1/inventory/stock - View stock levels.
pub async fn view_stock(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Query(query): Query<InventoryQuery>,
) -> Result<Json<Vec<StockLevel>>, StatusCode> {
    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let stock = if let Some(search) = query.search {
        sqlx::query_as::<_, StockLevel>(r#"SELECT s.* FROM stock_levels s
               JOIN inventory_items i ON s.item_id = i.id
               WHERE s.tenant_id = $1 AND (i.name ILIKE $2 OR i.sku ILIKE $2)
               ORDER BY i.name LIMIT 100"#)
        .bind(tenant_id)
        .bind(format!("%{}%", search))
        .fetch_all(&state.db)
        .await
    } else {
        sqlx::query_as::<_, StockLevel>("SELECT * FROM stock_levels WHERE tenant_id = $1 ORDER BY updated_at DESC LIMIT 100")
        .bind(tenant_id)
        .fetch_all(&state.db)
        .await
    }
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(stock))
}

/// POST /api/v1/inventory/stock/adjust - Adjust stock quantity.
pub async fn adjust_stock(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(payload): Json<StockAdjustmentRequest>,
) -> Result<(StatusCode, Json<StockTransaction>), StatusCode> {
    payload.validate().map_err(|_| StatusCode::BAD_REQUEST)?;
    
    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;
    
    let user_id: Uuid = auth
        .user_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let item_id: Uuid = payload.item_id.parse().map_err(|_| StatusCode::BAD_REQUEST)?;

    let transaction = sqlx::query_as::<_, StockTransaction>(r#"INSERT INTO stock_transactions 
           (id, tenant_id, item_id, transaction_type, quantity, reference_type, notes, created_by, created_at)
           VALUES ($1, $2, $3, 'adjustment', $4, 'manual_adjustment', $5, $6, NOW())
           RETURNING *"#)
    .bind(Uuid::new_v4())
    .bind(tenant_id)
    .bind(item_id)
    .bind(payload.adjustment_quantity)
    .bind(&payload.notes)
    .bind(user_id)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok((StatusCode::CREATED, Json(transaction)))
}

/// GET /api/v1/inventory/stock/transactions - Get stock transaction history.
pub async fn list_stock_transactions(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Query(query): Query<InventoryQuery>,
) -> Result<Json<Vec<StockTransaction>>, StatusCode> {
    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let transactions = if let Some(item_id) = query.search {
        let item_uuid: Uuid = item_id.parse().map_err(|_| StatusCode::BAD_REQUEST)?;
        sqlx::query_as::<_, StockTransaction>("SELECT * FROM stock_transactions 
             WHERE tenant_id = $1 AND item_id = $2
             ORDER BY created_at DESC LIMIT 100")
        .bind(tenant_id)
        .bind(item_uuid)
        .fetch_all(&state.db)
        .await
    } else {
        sqlx::query_as::<_, StockTransaction>("SELECT * FROM stock_transactions 
             WHERE tenant_id = $1
             ORDER BY created_at DESC LIMIT 100")
        .bind(tenant_id)
        .fetch_all(&state.db)
        .await
    }
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(transactions))
}

// =============================================================================
// Purchase Order Handlers
// =============================================================================

/// GET /api/v1/inventory/purchase-orders - List purchase orders.
pub async fn list_purchase_orders(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Query(query): Query<InventoryQuery>,
) -> Result<Json<Vec<PurchaseOrder>>, StatusCode> {
    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let pos = if let Some(status) = query.status {
        sqlx::query_as::<_, PurchaseOrder>("SELECT * FROM purchase_orders 
             WHERE tenant_id = $1 AND status = $2
             ORDER BY created_at DESC LIMIT 100")
        .bind(tenant_id)
        .bind(status)
        .fetch_all(&state.db)
        .await
    } else {
        sqlx::query_as::<_, PurchaseOrder>("SELECT * FROM purchase_orders 
             WHERE tenant_id = $1
             ORDER BY created_at DESC LIMIT 100")
        .bind(tenant_id)
        .fetch_all(&state.db)
        .await
    }
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(pos))
}

/// POST /api/v1/inventory/purchase-orders - Create a purchase order.
pub async fn create_purchase_order(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(payload): Json<CreatePurchaseOrderRequest>,
) -> Result<(StatusCode, Json<PurchaseOrder>), StatusCode> {
    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;
    
    let user_id: Uuid = auth
        .user_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let supplier_id: Uuid = payload.supplier_id.parse().map_err(|_| StatusCode::BAD_REQUEST)?;
    
    let expected_delivery = payload
        .expected_delivery_date
        .map(|d| NaiveDate::parse_from_str(&d, "%Y-%m-%d").ok())
        .flatten();

    let po_number = format!("PO-{}", chrono::Utc::now().format("%Y%m%d%H%M%S"));

    let mut total_amount = 0.0;
    for item in &payload.items {
        total_amount += item.quantity as f64 * item.unit_price;
    }
    let tax_amount = total_amount * 0.1; // 10% tax
    let grand_total = total_amount + tax_amount;

    let po = sqlx::query_as::<_, PurchaseOrder>(r#"INSERT INTO purchase_orders 
           (id, tenant_id, po_number, supplier_id, order_date, expected_delivery_date, 
            status, total_amount, tax_amount, grand_total, notes, created_by, created_at, updated_at)
           VALUES ($1, $2, $3, $4, CURRENT_DATE, $5, 'draft', $6, $7, $8, $9, $10, NOW())
           RETURNING *"#)
    .bind(Uuid::new_v4())
    .bind(tenant_id)
    .bind(&po_number)
    .bind(supplier_id)
    .bind(expected_delivery)
    .bind(total_amount)
    .bind(tax_amount)
    .bind(grand_total)
    .bind(&payload.notes)
    .bind(user_id)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok((StatusCode::CREATED, Json(po)))
}

/// POST /api/v1/inventory/purchase-orders/:id/approve - Approve a purchase order.
pub async fn approve_purchase_order(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
) -> Result<Json<PurchaseOrder>, StatusCode> {
    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;
    
    let user_id: Uuid = auth
        .user_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let po = sqlx::query_as::<_, PurchaseOrder>(r#"UPDATE purchase_orders 
           SET status = 'approved',
               approved_by = $1,
               approved_at = NOW(),
               updated_at = NOW()
           WHERE id = $2 AND tenant_id = $3 AND status = 'draft'
           RETURNING *"#)
    .bind(user_id)
    .bind(id)
    .bind(tenant_id)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(po))
}

/// POST /api/v1/inventory/purchase-orders/:id/receive - Receive items from a PO.
pub async fn receive_purchase_order(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
    Json(items_received): Json<Vec<(Uuid, i32)>>, // (po_item_id, quantity_received)
) -> Result<Json<PurchaseOrder>, StatusCode> {
    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    for (item_id, qty) in items_received {
        sqlx::query("UPDATE purchase_order_items SET quantity_received = quantity_received + $1 WHERE id = $2")
        .bind(qty)
        .bind(item_id)
        .execute(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    }

    let po = sqlx::query_as::<_, PurchaseOrder>(r#"UPDATE purchase_orders 
           SET status = CASE 
               WHEN (SELECT SUM(quantity) FROM purchase_order_items WHERE po_id = $1) = 
                    (SELECT SUM(quantity_received) FROM purchase_order_items WHERE po_id = $1)
               THEN 'received'
               ELSE 'partially_received'
           END,
           updated_at = NOW()
           WHERE id = $1 AND tenant_id = $2
           RETURNING *"#)
    .bind(id)
    .bind(tenant_id)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(po))
}

// =============================================================================
// Stock Adjustment Handlers
// =============================================================================

/// GET /api/v1/inventory/stock-adjustments - List stock adjustments.
pub async fn list_stock_adjustments(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Query(query): Query<InventoryQuery>,
) -> Result<Json<Vec<StockAdjustment>>, StatusCode> {
    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let adjustments = if let Some(status) = query.status {
        sqlx::query_as::<_, StockAdjustment>("SELECT * FROM stock_adjustments 
             WHERE tenant_id = $1 AND status = $2
             ORDER BY requested_at DESC LIMIT 100")
        .bind(tenant_id)
        .bind(status)
        .fetch_all(&state.db)
        .await
    } else {
        sqlx::query_as::<_, StockAdjustment>("SELECT * FROM stock_adjustments 
             WHERE tenant_id = $1
             ORDER BY requested_at DESC LIMIT 100")
        .bind(tenant_id)
        .fetch_all(&state.db)
        .await
    }
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(adjustments))
}

/// POST /api/v1/inventory/stock-adjustments - Create a stock adjustment.
pub async fn create_stock_adjustment(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(payload): Json<StockAdjustmentRequest>,
) -> Result<(StatusCode, Json<StockAdjustment>), StatusCode> {
    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;
    
    let user_id: Uuid = auth
        .user_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let item_id: Uuid = payload.item_id.parse().map_err(|_| StatusCode::BAD_REQUEST)?;

    let current_stock: i32 = sqlx::query_scalar(
        "SELECT COALESCE(SUM(quantity_on_hand), 0) FROM stock_levels WHERE item_id = $1 AND tenant_id = $2",
    )
    .bind(item_id)
    .bind(tenant_id)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    let adjusted_stock = current_stock + payload.adjustment_quantity;
    let adjustment_number = format!("ADJ-{}", chrono::Utc::now().format("%Y%m%d%H%M%S"));

    let adjustment = sqlx::query_as::<_, StockAdjustment>(r#"INSERT INTO stock_adjustments 
           (id, tenant_id, adjustment_number, item_id, warehouse_location, current_stock, 
            adjusted_stock, difference, reason, notes, status, requested_by, requested_at)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, 'pending', $11, NOW())
           RETURNING *"#)
    .bind(Uuid::new_v4())
    .bind(tenant_id)
    .bind(&adjustment_number)
    .bind(item_id)
    .bind(&payload.warehouse_location)
    .bind(current_stock)
    .bind(adjusted_stock)
    .bind(payload.adjustment_quantity)
    .bind(&payload.reason)
    .bind(&payload.notes)
    .bind(user_id)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok((StatusCode::CREATED, Json(adjustment)))
}

/// POST /api/v1/inventory/stock-adjustments/:id/approve - Approve/reject adjustment.
pub async fn approve_stock_adjustment(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
    Json(payload): Json<ApproveAdjustmentRequest>,
) -> Result<Json<StockAdjustment>, StatusCode> {
    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;
    
    let user_id: Uuid = auth
        .user_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let status = if payload.approved { "approved" } else { "rejected" };

    let adjustment = sqlx::query_as::<_, StockAdjustment>(r#"UPDATE stock_adjustments 
           SET status = $1,
               approved_by = $2,
               approved_at = NOW()
           WHERE id = $3 AND tenant_id = $4 AND status = 'pending'
           RETURNING *"#)
    .bind(status)
    .bind(user_id)
    .bind(id)
    .bind(tenant_id)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(adjustment))
}

// =============================================================================
// Asset Handlers
// =============================================================================

/// GET /api/v1/inventory/assets - List assets.
pub async fn list_assets(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Query(query): Query<InventoryQuery>,
) -> Result<Json<Vec<Asset>>, StatusCode> {
    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let assets = if let Some(search) = query.search {
        sqlx::query_as::<_, Asset>("SELECT * FROM assets 
             WHERE tenant_id = $1 AND (name ILIKE $2 OR asset_tag ILIKE $2)
             ORDER BY name LIMIT 100")
        .bind(tenant_id)
        .bind(format!("%{}%", search))
        .fetch_all(&state.db)
        .await
    } else if let Some(category) = query.category_id {
        sqlx::query_as::<_, Asset>("SELECT * FROM assets 
             WHERE tenant_id = $1 AND category = $2
             ORDER BY name LIMIT 100")
        .bind(tenant_id)
        .bind(category)
        .fetch_all(&state.db)
        .await
    } else if let Some(status) = query.status {
        sqlx::query_as::<_, Asset>("SELECT * FROM assets 
             WHERE tenant_id = $1 AND status = $2
             ORDER BY name LIMIT 100")
        .bind(tenant_id)
        .bind(status)
        .fetch_all(&state.db)
        .await
    } else {
        sqlx::query_as::<_, Asset>("SELECT * FROM assets WHERE tenant_id = $1 ORDER BY name LIMIT 100")
        .bind(tenant_id)
        .fetch_all(&state.db)
        .await
    }
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(assets))
}

/// POST /api/v1/inventory/assets - Register a new asset.
pub async fn register_asset(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(payload): Json<RegisterAssetRequest>,
) -> Result<(StatusCode, Json<Asset>), StatusCode> {
    payload.validate().map_err(|_| StatusCode::BAD_REQUEST)?;
    
    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let purchase_date = payload
        .purchase_date
        .map(|d| NaiveDate::parse_from_str(&d, "%Y-%m-%d").ok())
        .flatten();

    let current_value = payload.purchase_cost;

    let asset = sqlx::query_as::<_, Asset>(r#"INSERT INTO assets 
           (id, tenant_id, asset_tag, name, description, category, location, purchase_date, 
            purchase_cost, current_value, salvage_value, useful_life_years, depreciation_method, 
            status, created_at, updated_at)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, 'active', NOW(), NOW())
           RETURNING *"#)
    .bind(Uuid::new_v4())
    .bind(tenant_id)
    .bind(&payload.asset_tag)
    .bind(&payload.name)
    .bind(&payload.description)
    .bind(&payload.category)
    .bind(&payload.location)
    .bind(purchase_date)
    .bind(payload.purchase_cost)
    .bind(current_value)
    .bind(payload.salvage_value)
    .bind(payload.useful_life_years)
    .bind(&payload.depreciation_method)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok((StatusCode::CREATED, Json(asset)))
}

/// PUT /api/v1/inventory/assets/:id - Update an asset.
pub async fn update_asset(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
    Json(payload): Json<UpdateAssetRequest>,
) -> Result<Json<Asset>, StatusCode> {
    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let assigned_to: Option<Uuid> = payload
        .assigned_to
        .map(|id| id.parse().map_err(|_| StatusCode::BAD_REQUEST))
        .transpose()?;

    let asset = sqlx::query_as::<_, Asset>(r#"UPDATE assets 
           SET name = COALESCE($1, name),
               description = COALESCE($2, description),
               category = COALESCE($3, category),
               location = COALESCE($4, location),
               status = COALESCE($5, status),
               assigned_to = COALESCE($6, assigned_to),
               assigned_at = CASE WHEN $6 IS NOT NULL THEN NOW() ELSE assigned_at END,
               updated_at = NOW()
           WHERE id = $7 AND tenant_id = $8
           RETURNING *"#)
    .bind(&payload.name)
    .bind(&payload.description)
    .bind(&payload.category)
    .bind(&payload.location)
    .bind(&payload.status)
    .bind(assigned_to)
    .bind(id)
    .bind(tenant_id)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(asset))
}

/// GET /api/v1/inventory/assets/:id/depreciation - Get asset depreciation history.
pub async fn get_asset_depreciation(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
) -> Result<Json<Vec<DepreciationEntry>>, StatusCode> {
    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let entries = sqlx::query_as::<_, DepreciationEntry>("SELECT * FROM depreciation_entries 
         WHERE tenant_id = $1 AND asset_id = $2
         ORDER BY period_start DESC")
    .bind(tenant_id)
    .bind(id)
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(entries))
}

/// POST /api/v1/inventory/assets/:id/depreciate - Calculate depreciation for an asset.
pub async fn calculate_depreciation(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
) -> Result<Json<DepreciationEntry>, StatusCode> {
    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let asset: Asset = sqlx::query_as::<_, Asset>("SELECT * FROM assets WHERE id = $1 AND tenant_id = $2")
    .bind(id)
    .bind(tenant_id)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::NOT_FOUND)?;

    let purchase_cost = asset.purchase_cost.unwrap_or(0.0);
    let salvage_value = asset.salvage_value.unwrap_or(0.0);
    let useful_life = asset.useful_life_years.unwrap_or(1) as f64;

    let annual_depreciation = (purchase_cost - salvage_value) / useful_life;
    let monthly_depreciation = annual_depreciation / 12.0;

    let period_start = chrono::Local::now().naive_local().date();
    let period_end = period_start + chrono::Months::new(1);

    let accumulated: f64 = sqlx::query_scalar(
        "SELECT COALESCE(SUM(depreciation_amount), 0) FROM depreciation_entries WHERE asset_id = $1",
    )
    .bind(id)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    let new_accumulated = accumulated + monthly_depreciation;
    let book_value = purchase_cost - new_accumulated;

    let entry = sqlx::query_as::<_, DepreciationEntry>(r#"INSERT INTO depreciation_entries 
           (id, tenant_id, asset_id, period_start, period_end, depreciation_amount, 
            accumulated_depreciation, book_value, created_at)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW())
           RETURNING *"#)
    .bind(Uuid::new_v4())
    .bind(tenant_id)
    .bind(id)
    .bind(period_start)
    .bind(period_end)
    .bind(monthly_depreciation)
    .bind(new_accumulated)
    .bind(book_value)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    sqlx::query("UPDATE assets SET current_value = $1, updated_at = NOW() WHERE id = $2")
    .bind(book_value)
    .bind(id)
    .execute(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(entry))
}

// =============================================================================
// Inventory Dashboard Stats
// =============================================================================

/// GET /api/v1/inventory/stats - Get inventory dashboard statistics.
pub async fn inventory_stats(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let total_items: i64 = sqlx::query_scalar::<_, Option<i64>>(
        "SELECT COUNT(*) FROM inventory_items WHERE tenant_id = $1 AND is_active = true",
    )
    .bind(tenant_id)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .unwrap_or(0);

    let low_stock_items: i64 = sqlx::query_scalar::<_, Option<i64>>(
        r#"SELECT COUNT(*) FROM stock_levels sl
           JOIN inventory_items i ON sl.item_id = i.id
           WHERE sl.tenant_id = $1 AND sl.quantity_available <= i.reorder_level"#,
    )
    .bind(tenant_id)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .unwrap_or(0);

    let total_assets: i64 = sqlx::query_scalar::<_, Option<i64>>(
        "SELECT COUNT(*) FROM assets WHERE tenant_id = $1",
    )
    .bind(tenant_id)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .unwrap_or(0);

    let pending_pos: i64 = sqlx::query_scalar::<_, Option<i64>>(
        "SELECT COUNT(*) FROM purchase_orders WHERE tenant_id = $1 AND status IN ('draft', 'approved')",
    )
    .bind(tenant_id)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .unwrap_or(0);

    let total_inventory_value: f64 = sqlx::query_scalar::<_, Option<f64>>(
        r#"SELECT COALESCE(SUM(sl.quantity_on_hand * i.unit_cost), 0) 
           FROM stock_levels sl
           JOIN inventory_items i ON sl.item_id = i.id
           WHERE sl.tenant_id = $1"#,
    )
    .bind(tenant_id)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .unwrap_or(0.0);

    Ok(Json(serde_json::json!({
        "total_items": total_items,
        "low_stock_items": low_stock_items,
        "total_assets": total_assets,
        "pending_purchase_orders": pending_pos,
        "total_inventory_value": total_inventory_value,
    })))
}
