use axum::{
    extract::{State, Query},
    http::StatusCode,
    response::Json,
};
use serde::{Deserialize, Serialize};
use std::sync::Arc;

use crate::AppState;

#[derive(Debug, Serialize, sqlx::FromRow)]
pub struct BaseSetup {
    pub id: i32,
    pub name: String,
    pub code: String,
    pub description: Option<String>,
}

#[derive(Debug, Serialize)]
pub struct BaseSetupListResponse {
    pub data: Vec<BaseSetup>,
}

#[derive(Debug, Deserialize)]
pub struct BaseSetupQuery {
    #[serde(rename = "type")]
    pub setup_type: String,
}

/// Get base setups by type (gender, blood_group, religion, etc.)
pub async fn get_base_setups(
    State(state): State<Arc<AppState>>,
    Query(query): Query<BaseSetupQuery>,
) -> Result<Json<BaseSetupListResponse>, StatusCode> {
    let setups: Vec<BaseSetup> = sqlx::query_as::<_, BaseSetup>(
        r#"
        SELECT id, name, code, description
        FROM base_setups
        WHERE type = $1
        AND is_active = true
        ORDER BY sort_order, name
        "# 
    )
    .bind(&query.setup_type)
    .fetch_all(&state.db)
    .await
    .map_err(|e| {
        eprintln!("Database error: {:?}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;
    
    Ok(Json(BaseSetupListResponse { data: setups }))
}

/// Get all base setup types available
pub async fn get_base_setup_types(
    State(state): State<Arc<AppState>>,
) -> Result<Json<Vec<String>>, StatusCode> {
    let types: Vec<String> = sqlx::query_scalar(
        r#"
        SELECT DISTINCT type
        FROM base_setups
        WHERE is_active = true
        ORDER BY type
        "# 
    )
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    
    Ok(Json(types))
}

/// Get all base setups grouped by type
pub async fn get_all_base_setups(
    State(state): State<Arc<AppState>>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    #[derive(sqlx::FromRow)]
    struct BaseSetupRow {
        #[sqlx(rename = "type")]
        type_: String,
        id: i32,
        name: String,
        code: String,
    }
    
    let rows: Vec<BaseSetupRow> = sqlx::query_as::<_, BaseSetupRow>(
        r#"
        SELECT type, id, name, code
        FROM base_setups
        WHERE is_active = true
        ORDER BY type, sort_order, name
        "# 
    )
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    
    // Group by type
    let mut result: serde_json::Map<String, serde_json::Value> = serde_json::Map::new();
    
    for row in rows {
        let entry = result.entry(row.type_).or_insert_with(|| {
            serde_json::Value::Array(vec![])
        });
        
        if let serde_json::Value::Array(arr) = entry {
            arr.push(serde_json::json!({
                "id": row.id,
                "name": row.name,
                "code": row.code
            }));
        }
    }
    
    Ok(Json(serde_json::Value::Object(result)))
}
