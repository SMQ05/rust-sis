//! Wallet System Handlers
//!
//! Digital wallet for students and parents

use axum::{
    extract::{Extension, Path, Query, State},
    http::StatusCode,
    Json,
};
use std::sync::Arc;
use uuid::Uuid;

use crate::{
    middleware::auth::AuthUser,
    models::{WalletAccount, WalletTransaction},
    AppState,
};

// ============================================================================
// Wallet Account Endpoints
// ============================================================================

/// Get wallet by student or parent
pub async fn get_wallet(
    State(state): State<Arc<AppState>>,
    Query(params): Query<std::collections::HashMap<String, String>>,
) -> Result<Json<WalletAccount>, StatusCode> {
    let mut sql = String::from("SELECT * FROM wallet_accounts WHERE school_id IN (SELECT id FROM saas_schools LIMIT 1)");
    
    if let Some(student_id) = params.get("student_id") {
        if let Ok(id) = Uuid::parse_str(student_id) {
            sql.push_str(&format!(" AND student_id = '{}'", id));
        }
    }
    
    if let Some(parent_id) = params.get("parent_id") {
        if let Ok(id) = Uuid::parse_str(parent_id) {
            sql.push_str(&format!(" AND parent_id = '{}'", id));
        }
    }
    
    let wallet: WalletAccount = sqlx::query_as(&sql)
        .fetch_one(&state.db)
        .await
        .map_err(|e| match e {
            sqlx::Error::RowNotFound => StatusCode::NOT_FOUND,
            _ => StatusCode::INTERNAL_SERVER_ERROR,
        })?;
    
    Ok(Json(wallet))
}

/// Create wallet account
pub async fn create_wallet(
    State(state): State<Arc<AppState>>,
    Json(req): Json<serde_json::Value>,
) -> Result<Json<WalletAccount>, StatusCode> {
    let owner_type = req.get("owner_type").and_then(|v| v.as_str()).unwrap_or("student");
    
    let wallet: WalletAccount = sqlx::query_as(
        r#"
        INSERT INTO wallet_accounts (
            school_id, owner_type, student_id, parent_id, wallet_code, status
        ) VALUES (
            (SELECT id FROM saas_schools LIMIT 1), $1, $2, $3, 
            'WAL-' || EXTRACT(YEAR FROM NOW())::text || '-' || LPAD(NEXTVAL('wallet_seq')::text, 6, '0'),
            'active'
        ) RETURNING *
        "#
    )
    .bind(owner_type)
    .bind(req.get("student_id").and_then(|v| v.as_str()).map(|s| Uuid::parse_str(s).ok()).flatten())
    .bind(req.get("parent_id").and_then(|v| v.as_str()).map(|s| Uuid::parse_str(s).ok()).flatten())
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    
    Ok(Json(wallet))
}

// ============================================================================
// Wallet Transactions
// ============================================================================

/// Get wallet transactions
pub async fn get_transactions(
    State(state): State<Arc<AppState>>,
    Path(wallet_id): Path<Uuid>,
) -> Result<Json<Vec<WalletTransaction>>, StatusCode> {
    let transactions: Vec<WalletTransaction> = sqlx::query_as(
        "SELECT * FROM wallet_transactions WHERE wallet_id = $1 ORDER BY created_at DESC"
    )
    .bind(wallet_id)
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    
    Ok(Json(transactions))
}

/// Deposit to wallet
pub async fn deposit(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(wallet_id): Path<Uuid>,
    Json(req): Json<serde_json::Value>,
) -> Result<Json<WalletTransaction>, StatusCode> {
    // Get user_id from auth context
    let user_id = Uuid::parse_str(&auth.user_id).map_err(|_| StatusCode::BAD_REQUEST)?;
    let amount = req.get("amount").and_then(|v| v.as_f64()).unwrap_or(0.0);
    
    if amount <= 0.0 {
        return Err(StatusCode::BAD_REQUEST);
    }
    
    let transaction: WalletTransaction = sqlx::query_as(
        r#"
        WITH updated_wallet AS (
            UPDATE wallet_accounts 
            SET current_balance = current_balance + $2, total_deposited = total_deposited + $2
            WHERE id = $1
            RETURNING current_balance
        )
        INSERT INTO wallet_transactions (
            school_id, wallet_id, transaction_type, transaction_code, amount,
            balance_before, balance_after, payment_method, payment_reference,
            description, status, processed_by
        ) VALUES (
            (SELECT school_id FROM wallet_accounts WHERE id = $1), $1, 'deposit',
            'DEP-' || TO_CHAR(NOW(), 'YYYYMMDD') || '-' || LPAD(NEXTVAL('trans_seq')::text, 6, '0'),
            $2, (SELECT current_balance - $2 FROM updated_wallet), (SELECT current_balance FROM updated_wallet),
            $3, $4, $5, 'completed', $6
        ) RETURNING *
        "#
    )
    .bind(wallet_id)
    .bind(amount)
    .bind(req.get("payment_method").and_then(|v| v.as_str()))
    .bind(req.get("payment_reference").and_then(|v| v.as_str()))
    .bind(req.get("description").and_then(|v| v.as_str()).unwrap_or("Wallet deposit"))
    .bind(user_id) // processed_by from auth context
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    
    Ok(Json(transaction))
}

/// Pay fee from wallet
pub async fn pay_fee(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(wallet_id): Path<Uuid>,
    Json(req): Json<serde_json::Value>,
) -> Result<Json<WalletTransaction>, StatusCode> {
    // Get user_id from auth context
    let user_id = Uuid::parse_str(&auth.user_id).map_err(|_| StatusCode::BAD_REQUEST)?;
    let amount = req.get("amount").and_then(|v| v.as_f64()).unwrap_or(0.0);
    let fee_collection_id = req.get("fee_collection_id").and_then(|v| v.as_str())
        .map(|s| Uuid::parse_str(s).ok())
        .flatten()
        .ok_or(StatusCode::BAD_REQUEST)?;
    
    // Check balance
    let balance: f64 = sqlx::query_scalar("SELECT current_balance FROM wallet_accounts WHERE id = $1")
        .bind(wallet_id)
        .fetch_one(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    
    if balance < amount {
        return Err(StatusCode::BAD_REQUEST);
    }
    
    let transaction: WalletTransaction = sqlx::query_as(
        r#"
        WITH updated_wallet AS (
            UPDATE wallet_accounts 
            SET current_balance = current_balance - $2, total_spent = total_spent + $2
            WHERE id = $1
            RETURNING current_balance
        )
        INSERT INTO wallet_transactions (
            school_id, wallet_id, transaction_type, transaction_code, amount,
            balance_before, balance_after, fee_collection_id, related_type,
            description, status, processed_by
        ) VALUES (
            (SELECT school_id FROM wallet_accounts WHERE id = $1), $1, 'fee_payment',
            'PAY-' || TO_CHAR(NOW(), 'YYYYMMDD') || '-' || LPAD(NEXTVAL('trans_seq')::text, 6, '0'),
            $2, (SELECT current_balance + $2 FROM updated_wallet), (SELECT current_balance FROM updated_wallet),
            $3, 'fee_payment', 'Fee payment from wallet', 'completed', $4
        ) RETURNING *
        "#
    )
    .bind(wallet_id)
    .bind(amount)
    .bind(fee_collection_id)
    .bind(user_id) // processed_by from auth context
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    
    Ok(Json(transaction))
}

/// Transfer between wallets
pub async fn transfer(
    State(state): State<Arc<AppState>>,
    Path(from_wallet_id): Path<Uuid>,
    Json(req): Json<serde_json::Value>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let amount = req.get("amount").and_then(|v| v.as_f64()).unwrap_or(0.0);
    let to_wallet_id = req.get("to_wallet_id").and_then(|v| v.as_str())
        .map(|s| Uuid::parse_str(s).ok())
        .flatten()
        .ok_or(StatusCode::BAD_REQUEST)?;
    
    // Deduct from source
    let from_tx: WalletTransaction = sqlx::query_as(
        r#"
        WITH updated_wallet AS (
            UPDATE wallet_accounts 
            SET current_balance = current_balance - $2
            WHERE id = $1 AND current_balance >= $2
            RETURNING current_balance
        )
        INSERT INTO wallet_transactions (
            school_id, wallet_id, transaction_type, transaction_code, amount,
            balance_before, balance_after, destination_wallet_id, description, status
        ) VALUES (
            (SELECT school_id FROM wallet_accounts WHERE id = $1), $1, 'transfer_out',
            'TRF-' || TO_CHAR(NOW(), 'YYYYMMDD') || '-' || LPAD(NEXTVAL('trans_seq')::text, 6, '0'),
            $2, (SELECT current_balance + $2 FROM updated_wallet), (SELECT current_balance FROM updated_wallet),
            $3, 'Wallet transfer', 'completed'
        ) RETURNING *
        "#
    )
    .bind(from_wallet_id)
    .bind(amount)
    .bind(to_wallet_id)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    
    // Add to destination
    let to_tx: WalletTransaction = sqlx::query_as(
        r#"
        WITH updated_wallet AS (
            UPDATE wallet_accounts 
            SET current_balance = current_balance + $2
            WHERE id = $1
            RETURNING current_balance
        )
        INSERT INTO wallet_transactions (
            school_id, wallet_id, transaction_type, transaction_code, amount,
            balance_before, balance_after, source_wallet_id, description, status
        ) VALUES (
            (SELECT school_id FROM wallet_accounts WHERE id = $1), $1, 'transfer_in',
            'TRF-' || TO_CHAR(NOW(), 'YYYYMMDD') || '-' || LPAD(NEXTVAL('trans_seq')::text, 6, '0'),
            $2, (SELECT current_balance - $2 FROM updated_wallet), (SELECT current_balance FROM updated_wallet),
            $3, 'Wallet transfer received', 'completed'
        ) RETURNING *
        "#
    )
    .bind(to_wallet_id)
    .bind(amount)
    .bind(from_wallet_id)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    
    Ok(Json(serde_json::json!({
        "from_transaction": from_tx,
        "to_transaction": to_tx
    })))
}
