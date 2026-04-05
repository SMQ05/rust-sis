//! Financial Accounting Module Handlers
//! 
//! This module provides comprehensive double-entry accounting functionality including:
//! - Accounting Periods management
//! - Chart of Accounts
//! - Journal Entries with double-entry validation
//! - General Ledger
//! - Bank Reconciliation
//! - Budget Management
//! - Cost Center Tracking

use axum::{
    Extension, Json,
    extract::{Path, Query, State},
    http::StatusCode,
};
use chrono::{NaiveDate, NaiveDateTime, Utc};
use serde::{Deserialize, Serialize};
use sqlx::FromRow;
use std::sync::Arc;
use uuid::Uuid;
use validator::Validate;
use bigdecimal::BigDecimal;
use std::str::FromStr;

use crate::AppState;
use crate::middleware::auth::AuthUser;

// =============================================================================
// Accounting Period Models
// =============================================================================

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct AccountingPeriod {
    pub id: Uuid,
    pub tenant_id: Uuid,
    pub name: String,
    pub start_date: NaiveDate,
    pub end_date: NaiveDate,
    pub status: PeriodStatus,
    pub fiscal_year: i32,
    pub is_closed: bool,
    pub is_locked: bool,
    pub closed_at: Option<NaiveDateTime>,
    pub closed_by: Option<Uuid>,
    pub created_at: NaiveDateTime,
    pub updated_at: NaiveDateTime,
}

#[derive(Debug, Clone, Serialize, Deserialize, sqlx::Type)]
#[sqlx(type_name = "VARCHAR", rename_all = "snake_case")]
#[serde(rename_all = "snake_case")]
pub enum PeriodStatus {
    Open,
    Closing,
    Closed,
    Locked,
}

#[derive(Debug, Deserialize, Validate)]
pub struct CreatePeriodRequest {
    #[validate(length(min = 1, max = 100))]
    pub name: String,
    pub start_date: String,
    pub end_date: String,
    pub fiscal_year: i32,
}

#[derive(Debug, Deserialize)]
pub struct PeriodQuery {
    pub status: Option<String>,
    pub fiscal_year: Option<i32>,
}

// =============================================================================
// Chart of Accounts Models
// =============================================================================

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct Account {
    pub id: Uuid,
    pub tenant_id: Uuid,
    pub account_code: String,
    pub account_name: String,
    pub account_type: AccountType,
    pub parent_id: Option<Uuid>,
    pub level: i32,
    pub is_posting: bool,
    pub is_active: bool,
    pub description: Option<String>,
    pub bank_account_id: Option<Uuid>,
    pub created_at: NaiveDateTime,
    pub updated_at: NaiveDateTime,
}

#[derive(Debug, Clone, Serialize, Deserialize, sqlx::Type)]
#[sqlx(type_name = "VARCHAR", rename_all = "snake_case")]
#[serde(rename_all = "snake_case")]
pub enum AccountType {
    Asset,
    Liability,
    Equity,
    Revenue,
    Expense,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct AccountBalance {
    pub account_id: Uuid,
    pub account_code: String,
    pub account_name: String,
    pub account_type: AccountType,
    pub debit_balance: BigDecimal,
    pub credit_balance: BigDecimal,
    pub net_balance: BigDecimal,
    pub as_of_date: NaiveDate,
}

#[derive(Debug, Deserialize, Validate)]
pub struct CreateAccountRequest {
    #[validate(length(min = 1, max = 20))]
    pub account_code: String,
    #[validate(length(min = 1, max = 200))]
    pub account_name: String,
    pub account_type: AccountType,
    pub parent_id: Option<String>,
    pub is_posting: Option<bool>,
    pub description: Option<String>,
    pub bank_account_id: Option<String>,
}

#[derive(Debug, Deserialize, Validate)]
pub struct UpdateAccountRequest {
    #[validate(length(min = 1, max = 200))]
    pub account_name: Option<String>,
    pub is_posting: Option<bool>,
    pub is_active: Option<bool>,
    pub description: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct AccountQuery {
    pub account_type: Option<String>,
    pub is_active: Option<bool>,
    pub parent_id: Option<String>,
}

// =============================================================================
// Journal Entry Models
// =============================================================================

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct JournalEntry {
    pub id: Uuid,
    pub tenant_id: Uuid,
    pub entry_number: String,
    pub entry_date: NaiveDate,
    pub reference: Option<String>,
    pub description: String,
    pub status: JournalStatus,
    pub period_id: Uuid,
    pub total_debit: BigDecimal,
    pub total_credit: BigDecimal,
    pub reversed_from_id: Option<Uuid>,
    pub posted_at: Option<NaiveDateTime>,
    pub posted_by: Option<Uuid>,
    pub created_by: Uuid,
    pub created_at: NaiveDateTime,
    pub updated_at: NaiveDateTime,
}

#[derive(Debug, Clone, Serialize, Deserialize, sqlx::Type)]
#[sqlx(type_name = "VARCHAR", rename_all = "snake_case")]
#[serde(rename_all = "snake_case")]
pub enum JournalStatus {
    Draft,
    Posted,
    Reversed,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct JournalEntryLine {
    pub id: Uuid,
    pub journal_entry_id: Uuid,
    pub account_id: Uuid,
    pub account_code: String,
    pub account_name: String,
    pub description: Option<String>,
    pub debit_amount: BigDecimal,
    pub credit_amount: BigDecimal,
    pub cost_center_id: Option<Uuid>,
    pub line_number: i32,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct JournalEntryLineRequest {
    pub account_id: String,
    pub description: Option<String>,
    pub debit_amount: Option<f64>,
    pub credit_amount: Option<f64>,
    pub cost_center_id: Option<String>,
}

#[derive(Debug, Deserialize, Validate)]
pub struct CreateJournalEntryRequest {
    pub entry_date: String,
    pub reference: Option<String>,
    #[validate(length(min = 1))]
    pub description: String,
    pub period_id: String,
    #[validate(length(min = 2))]
    pub lines: Vec<JournalEntryLineRequest>,
}

#[derive(Debug, Deserialize)]
pub struct JournalQuery {
    pub status: Option<String>,
    pub from_date: Option<String>,
    pub to_date: Option<String>,
    pub account_id: Option<String>,
    pub period_id: Option<String>,
}

#[derive(Debug, Serialize)]
pub struct JournalEntryDetail {
    #[serde(flatten)]
    pub entry: JournalEntry,
    pub lines: Vec<JournalEntryLine>,
}

// =============================================================================
// General Ledger Models
// =============================================================================

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct LedgerEntry {
    pub id: Uuid,
    pub account_id: Uuid,
    pub journal_entry_id: Uuid,
    pub entry_number: String,
    pub entry_date: NaiveDate,
    pub description: String,
    pub reference: Option<String>,
    pub debit_amount: BigDecimal,
    pub credit_amount: BigDecimal,
    pub running_balance: BigDecimal,
    pub period_id: Uuid,
    pub cost_center_id: Option<Uuid>,
    pub created_at: NaiveDateTime,
}

#[derive(Debug, Deserialize)]
pub struct LedgerQuery {
    pub account_id: String,
    pub from_date: Option<String>,
    pub to_date: Option<String>,
    pub cost_center_id: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct TrialBalanceRow {
    pub account_id: Uuid,
    pub account_code: String,
    pub account_name: String,
    pub account_type: AccountType,
    pub opening_debit: BigDecimal,
    pub opening_credit: BigDecimal,
    pub period_debit: BigDecimal,
    pub period_credit: BigDecimal,
    pub closing_debit: BigDecimal,
    pub closing_credit: BigDecimal,
}

#[derive(Debug, Deserialize)]
pub struct TrialBalanceQuery {
    pub period_id: String,
    pub as_of_date: Option<String>,
}

#[derive(Debug, Serialize)]
pub struct TrialBalanceReport {
    pub period_id: Uuid,
    pub period_name: String,
    pub as_of_date: NaiveDate,
    pub accounts: Vec<TrialBalanceRow>,
    pub total_debits: BigDecimal,
    pub total_credits: BigDecimal,
}

// =============================================================================
// Bank Reconciliation Models
// =============================================================================

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct BankReconciliation {
    pub id: Uuid,
    pub tenant_id: Uuid,
    pub account_id: Uuid,
    pub statement_date: NaiveDate,
    pub statement_balance: BigDecimal,
    pub book_balance: BigDecimal,
    pub reconciled_balance: BigDecimal,
    pub status: ReconciliationStatus,
    pub started_at: NaiveDateTime,
    pub completed_at: Option<NaiveDateTime>,
    pub started_by: Uuid,
    pub completed_by: Option<Uuid>,
    pub notes: Option<String>,
    pub created_at: NaiveDateTime,
    pub updated_at: NaiveDateTime,
}

#[derive(Debug, Clone, Serialize, Deserialize, sqlx::Type)]
#[sqlx(type_name = "VARCHAR", rename_all = "snake_case")]
#[serde(rename_all = "snake_case")]
pub enum ReconciliationStatus {
    InProgress,
    Completed,
    Cancelled,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct ReconciliationItem {
    pub id: Uuid,
    pub reconciliation_id: Uuid,
    pub ledger_entry_id: Option<Uuid>,
    pub transaction_date: NaiveDate,
    pub description: String,
    pub reference: Option<String>,
    pub amount: BigDecimal,
    pub transaction_type: String,
    pub is_matched: bool,
    pub matched_at: Option<NaiveDateTime>,
    pub statement_sequence: Option<i32>,
}

#[derive(Debug, Deserialize, Validate)]
pub struct StartReconciliationRequest {
    pub account_id: String,
    pub statement_date: String,
    #[validate(range(min = 0.0))]
    pub statement_balance: f64,
}

#[derive(Debug, Deserialize)]
pub struct MatchItemRequest {
    pub ledger_entry_id: String,
    pub statement_item_id: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct CompleteReconciliationRequest {
    pub notes: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct ReconciliationQuery {
    pub account_id: Option<String>,
    pub status: Option<String>,
}

// =============================================================================
// Budget Models
// =============================================================================

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct Budget {
    pub id: Uuid,
    pub tenant_id: Uuid,
    pub name: String,
    pub fiscal_year: i32,
    pub period_id: Uuid,
    pub description: Option<String>,
    pub total_budgeted: BigDecimal,
    pub total_actual: BigDecimal,
    pub status: BudgetStatus,
    pub created_by: Uuid,
    pub created_at: NaiveDateTime,
    pub updated_at: NaiveDateTime,
}

#[derive(Debug, Clone, Serialize, Deserialize, sqlx::Type)]
#[sqlx(type_name = "VARCHAR", rename_all = "snake_case")]
#[serde(rename_all = "snake_case")]
pub enum BudgetStatus {
    Draft,
    Active,
    Closed,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct BudgetLine {
    pub id: Uuid,
    pub budget_id: Uuid,
    pub account_id: Uuid,
    pub account_code: String,
    pub account_name: String,
    pub budgeted_amount: BigDecimal,
    pub actual_amount: BigDecimal,
    pub variance: BigDecimal,
    pub variance_percentage: Option<f64>,
    pub notes: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct BudgetLineRequest {
    pub account_id: String,
    pub budgeted_amount: f64,
    pub notes: Option<String>,
}

#[derive(Debug, Deserialize, Validate)]
pub struct CreateBudgetRequest {
    #[validate(length(min = 1, max = 200))]
    pub name: String,
    pub fiscal_year: i32,
    pub period_id: String,
    pub description: Option<String>,
    #[validate(length(min = 1))]
    pub lines: Vec<BudgetLineRequest>,
}

#[derive(Debug, Deserialize, Validate)]
pub struct UpdateBudgetRequest {
    #[validate(length(min = 1, max = 200))]
    pub name: Option<String>,
    pub description: Option<String>,
    pub status: Option<BudgetStatus>,
    pub lines: Option<Vec<BudgetLineRequest>>,
}

#[derive(Debug, Deserialize)]
pub struct BudgetQuery {
    pub fiscal_year: Option<i32>,
    pub status: Option<String>,
}

#[derive(Debug, Serialize)]
pub struct BudgetVarianceReport {
    pub budget_id: Uuid,
    pub budget_name: String,
    pub fiscal_year: i32,
    pub total_budgeted: BigDecimal,
    pub total_actual: BigDecimal,
    pub total_variance: BigDecimal,
    pub variance_percentage: f64,
    pub lines: Vec<BudgetLine>,
}

// =============================================================================
// Cost Center Models
// =============================================================================

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct CostCenter {
    pub id: Uuid,
    pub tenant_id: Uuid,
    pub code: String,
    pub name: String,
    pub description: Option<String>,
    pub parent_id: Option<Uuid>,
    pub department_id: Option<Uuid>,
    pub manager_id: Option<Uuid>,
    pub is_active: bool,
    pub created_at: NaiveDateTime,
    pub updated_at: NaiveDateTime,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct CostCenterExpense {
    pub account_id: Uuid,
    pub account_code: String,
    pub account_name: String,
    pub total_debit: BigDecimal,
    pub total_credit: BigDecimal,
    pub net_expense: BigDecimal,
    pub transaction_count: i64,
}

#[derive(Debug, Deserialize, Validate)]
pub struct CreateCostCenterRequest {
    #[validate(length(min = 1, max = 20))]
    pub code: String,
    #[validate(length(min = 1, max = 200))]
    pub name: String,
    pub description: Option<String>,
    pub parent_id: Option<String>,
    pub department_id: Option<String>,
    pub manager_id: Option<String>,
}

#[derive(Debug, Deserialize, Validate)]
pub struct UpdateCostCenterRequest {
    #[validate(length(min = 1, max = 200))]
    pub name: Option<String>,
    pub description: Option<String>,
    pub manager_id: Option<String>,
    pub is_active: Option<bool>,
}

#[derive(Debug, Deserialize)]
pub struct CostCenterQuery {
    pub is_active: Option<bool>,
    pub department_id: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct CostCenterExpenseQuery {
    pub from_date: Option<String>,
    pub to_date: Option<String>,
    pub account_id: Option<String>,
}

// Helper function to convert f64 to BigDecimal
fn to_bigdecimal(value: f64) -> BigDecimal {
    BigDecimal::from_str(&value.to_string()).unwrap_or_else(|_| BigDecimal::from(0))
}

// Helper function to generate entry number
fn generate_entry_number(prefix: &str) -> String {
    let timestamp = Utc::now().timestamp_millis();
    let random_suffix = (timestamp % 1000000) as u32;
    format!("{}-{}-{:06}", prefix, Utc::now().format("%Y%m%d"), random_suffix)
}

// =============================================================================
// Accounting Periods Handlers
// =============================================================================

/// GET /api/v1/accounting/periods - List accounting periods.
pub async fn list_accounting_periods(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Query(query): Query<PeriodQuery>,
) -> Result<Json<Vec<AccountingPeriod>>, StatusCode> {
    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let mut sql = String::from(
        "SELECT * FROM accounting_periods WHERE tenant_id = $1"
    );
    let mut params: Vec<String> = vec![];
    let mut param_idx = 2;

    if let Some(status) = query.status {
        sql.push_str(&format!(" AND status = ${}", param_idx));
        params.push(status);
        param_idx += 1;
    }

    if let Some(year) = query.fiscal_year {
        sql.push_str(&format!(" AND fiscal_year = ${}", param_idx));
        params.push(year.to_string());
        param_idx += 1;
    }

    sql.push_str(" ORDER BY start_date DESC");

    let mut query_builder = sqlx::query_as::<_, AccountingPeriod>(&sql)
        .bind(tenant_id);

    for param in params {
        query_builder = query_builder.bind(param);
    }

    let periods = query_builder
        .fetch_all(&state.db)
        .await
        .map_err(|e| {
            tracing::error!("Failed to fetch accounting periods: {:?}", e);
            StatusCode::INTERNAL_SERVER_ERROR
        })?;

    Ok(Json(periods))
}

/// POST /api/v1/accounting/periods - Create a new accounting period.
pub async fn create_accounting_period(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(payload): Json<CreatePeriodRequest>,
) -> Result<(StatusCode, Json<AccountingPeriod>), StatusCode> {
    payload.validate().map_err(|_| StatusCode::BAD_REQUEST)?;
    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let start_date = NaiveDate::parse_from_str(&payload.start_date, "%Y-%m-%d")
        .map_err(|_| StatusCode::BAD_REQUEST)?;
    let end_date = NaiveDate::parse_from_str(&payload.end_date, "%Y-%m-%d")
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    // Validate date range
    if end_date <= start_date {
        return Err(StatusCode::BAD_REQUEST);
    }

    let period = sqlx::query_as::<_, AccountingPeriod>(r#"INSERT INTO accounting_periods 
           (id, tenant_id, name, start_date, end_date, status, fiscal_year, is_closed, is_locked)
           VALUES ($1, $2, $3, $4, $5, 'open', $6, false, false)
           RETURNING *"#)
    .bind(Uuid::new_v4())
    .bind(tenant_id)
    .bind(&payload.name)
    .bind(start_date)
    .bind(end_date)
    .bind(payload.fiscal_year)
    .fetch_one(&state.db)
    .await
    .map_err(|e| {
        tracing::error!("Failed to create accounting period: {:?}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    Ok((StatusCode::CREATED, Json(period)))
}

/// POST /api/v1/accounting/periods/{id}/close - Close an accounting period.
pub async fn close_accounting_period(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<String>,
) -> Result<Json<AccountingPeriod>, StatusCode> {
    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;
    let period_id: Uuid = id.parse().map_err(|_| StatusCode::BAD_REQUEST)?;
    let user_id: Uuid = auth
        .user_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    // Verify all journal entries are posted
    let unposted_count: i64 = sqlx::query_scalar(
        "SELECT COUNT(*) FROM journal_entries 
         WHERE tenant_id = $1 AND period_id = $2 AND status != 'posted'"
    )
    .bind(tenant_id)
    .bind(period_id)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    if unposted_count > 0 {
        return Err(StatusCode::CONFLICT);
    }

    let period = sqlx::query_as::<_, AccountingPeriod>(r#"UPDATE accounting_periods 
           SET status = 'closed', is_closed = true, closed_at = NOW(), 
               closed_by = $1, updated_at = NOW()
           WHERE id = $2 AND tenant_id = $3
           RETURNING *"#)
    .bind(user_id)
    .bind(period_id)
    .bind(tenant_id)
    .fetch_one(&state.db)
    .await
    .map_err(|e| {
        tracing::error!("Failed to close accounting period: {:?}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    Ok(Json(period))
}

/// POST /api/v1/accounting/periods/{id}/lock - Lock a closed accounting period.
pub async fn lock_accounting_period(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<String>,
) -> Result<Json<AccountingPeriod>, StatusCode> {
    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;
    let period_id: Uuid = id.parse().map_err(|_| StatusCode::BAD_REQUEST)?;

    let period = sqlx::query_as::<_, AccountingPeriod>(r#"UPDATE accounting_periods 
           SET status = 'locked', is_locked = true, updated_at = NOW()
           WHERE id = $1 AND tenant_id = $2 AND is_closed = true
           RETURNING *"#)
    .bind(period_id)
    .bind(tenant_id)
    .fetch_one(&state.db)
    .await
    .map_err(|e| {
        tracing::error!("Failed to lock accounting period: {:?}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    Ok(Json(period))
}

/// POST /api/v1/accounting/periods/{id}/open - Reopen a closed accounting period.
pub async fn open_accounting_period(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<String>,
) -> Result<Json<AccountingPeriod>, StatusCode> {
    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;
    let period_id: Uuid = id.parse().map_err(|_| StatusCode::BAD_REQUEST)?;

    let period = sqlx::query_as::<_, AccountingPeriod>(r#"UPDATE accounting_periods 
           SET status = 'open', is_closed = false, is_locked = false, 
               closed_at = NULL, closed_by = NULL, updated_at = NOW()
           WHERE id = $1 AND tenant_id = $2 AND is_locked = false
           RETURNING *"#)
    .bind(period_id)
    .bind(tenant_id)
    .fetch_one(&state.db)
    .await
    .map_err(|e| {
        tracing::error!("Failed to open accounting period: {:?}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    Ok(Json(period))
}

// =============================================================================
// Chart of Accounts Handlers
// =============================================================================

/// GET /api/v1/accounting/accounts - List chart of accounts.
pub async fn list_accounts(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Query(query): Query<AccountQuery>,
) -> Result<Json<Vec<Account>>, StatusCode> {
    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let mut sql = String::from("SELECT * FROM chart_of_accounts WHERE tenant_id = $1");
    let mut param_idx = 2;

    if let Some(ref account_type) = query.account_type {
        sql.push_str(&format!(" AND account_type = ${}", param_idx));
        param_idx += 1;
    }

    if let Some(is_active) = query.is_active {
        sql.push_str(&format!(" AND is_active = ${}", param_idx));
        param_idx += 1;
    }

    if let Some(ref parent_id) = query.parent_id {
        if parent_id == "null" {
            sql.push_str(" AND parent_id IS NULL");
        } else {
            sql.push_str(&format!(" AND parent_id = ${}", param_idx));
            param_idx += 1;
        }
    }

    sql.push_str(" ORDER BY account_code");

    let mut query_builder = sqlx::query_as::<_, Account>(&sql).bind(tenant_id);

    if let Some(ref account_type) = query.account_type {
        query_builder = query_builder.bind(account_type);
    }
    if let Some(is_active) = query.is_active {
        query_builder = query_builder.bind(is_active);
    }
    if let Some(ref parent_id) = query.parent_id {
        if parent_id != "null" {
            let parent_uuid: Uuid = parent_id.parse().map_err(|_| StatusCode::BAD_REQUEST)?;
            query_builder = query_builder.bind(parent_uuid);
        }
    }

    let accounts = query_builder
        .fetch_all(&state.db)
        .await
        .map_err(|e| {
            tracing::error!("Failed to fetch accounts: {:?}", e);
            StatusCode::INTERNAL_SERVER_ERROR
        })?;

    Ok(Json(accounts))
}

/// POST /api/v1/accounting/accounts - Create a new account.
pub async fn create_account(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(payload): Json<CreateAccountRequest>,
) -> Result<(StatusCode, Json<Account>), StatusCode> {
    payload.validate().map_err(|_| StatusCode::BAD_REQUEST)?;
    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let parent_id: Option<Uuid> = payload
        .parent_id
        .map(|id| id.parse())
        .transpose()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let bank_account_id: Option<Uuid> = payload
        .bank_account_id
        .map(|id| id.parse())
        .transpose()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    // Determine account level based on parent
    let level = if let Some(parent) = parent_id {
        let parent_level: i32 = sqlx::query_scalar(
            "SELECT level FROM chart_of_accounts WHERE id = $1 AND tenant_id = $2"
        )
        .bind(parent)
        .bind(tenant_id)
        .fetch_one(&state.db)
        .await
        .map_err(|_| StatusCode::BAD_REQUEST)?;
        parent_level + 1
    } else {
        1
    };

    let account = sqlx::query_as::<_, Account>(r#"INSERT INTO accounts 
           (id, tenant_id, account_code, account_name, account_type, parent_id, level, 
            is_posting, is_active, description, bank_account_id)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, true, $9, $10)
           RETURNING *"#)
    .bind(Uuid::new_v4())
    .bind(tenant_id)
    .bind(&payload.account_code)
    .bind(&payload.account_name)
    .bind(payload.account_type)
    .bind(parent_id)
    .bind(level)
    .bind(payload.is_posting.unwrap_or(true))
    .bind(&payload.description)
    .bind(bank_account_id)
    .fetch_one(&state.db)
    .await
    .map_err(|e| {
        tracing::error!("Failed to create account: {:?}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    Ok((StatusCode::CREATED, Json(account)))
}

/// PUT /api/v1/accounting/accounts/{id} - Update an account.
pub async fn update_account(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<String>,
    Json(payload): Json<UpdateAccountRequest>,
) -> Result<Json<Account>, StatusCode> {
    payload.validate().map_err(|_| StatusCode::BAD_REQUEST)?;
    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;
    let account_id: Uuid = id.parse().map_err(|_| StatusCode::BAD_REQUEST)?;

    let account = sqlx::query_as::<_, Account>(r#"UPDATE accounts 
           SET account_name = COALESCE($1, account_name),
               is_posting = COALESCE($2, is_posting),
               is_active = COALESCE($3, is_active),
               description = COALESCE($4, description),
               updated_at = NOW()
           WHERE id = $5 AND tenant_id = $6
           RETURNING *"#)
    .bind(payload.account_name)
    .bind(payload.is_posting)
    .bind(payload.is_active)
    .bind(payload.description)
    .bind(account_id)
    .bind(tenant_id)
    .fetch_one(&state.db)
    .await
    .map_err(|e| {
        tracing::error!("Failed to update account: {:?}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    Ok(Json(account))
}

/// GET /api/v1/accounting/accounts/{id}/balance - Get account balance.
pub async fn get_account_balance(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<String>,
    Query(params): Query<std::collections::HashMap<String, String>>,
) -> Result<Json<AccountBalance>, StatusCode> {
    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;
    let account_id: Uuid = id.parse().map_err(|_| StatusCode::BAD_REQUEST)?;

    let as_of_date = params
        .get("as_of_date")
        .and_then(|d| NaiveDate::parse_from_str(d, "%Y-%m-%d").ok())
        .unwrap_or_else(|| Utc::now().naive_utc().date());

    let balance = sqlx::query_as::<_, AccountBalance>(r#"SELECT 
            a.id as account_id,
            a.account_code,
            a.account_name,
            a.account_type,
            COALESCE(SUM(le.debit_amount), 0) as debit_balance,
            COALESCE(SUM(le.credit_amount), 0) as credit_balance,
            CASE 
                WHEN a.account_type IN ('asset', 'expense') THEN
                    COALESCE(SUM(le.debit_amount), 0) - COALESCE(SUM(le.credit_amount), 0)
                ELSE
                    COALESCE(SUM(le.credit_amount), 0) - COALESCE(SUM(le.debit_amount), 0)
            END as net_balance,
            $3::date as as_of_date
           FROM chart_of_accounts a
           LEFT JOIN ledger_entries le ON a.id = le.account_id AND le.entry_date <= $3
           WHERE a.id = $1 AND a.tenant_id = $2
           GROUP BY a.id, a.account_code, a.account_name, a.account_type"#)
    .bind(account_id)
    .bind(tenant_id)
    .bind(as_of_date)
    .fetch_one(&state.db)
    .await
    .map_err(|e| {
        tracing::error!("Failed to fetch account balance: {:?}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    Ok(Json(balance))
}

// =============================================================================
// Journal Entries Handlers
// =============================================================================

/// GET /api/v1/accounting/journal-entries - List journal entries.
pub async fn list_journal_entries(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Query(query): Query<JournalQuery>,
) -> Result<Json<Vec<JournalEntry>>, StatusCode> {
    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let mut sql = String::from("SELECT * FROM journal_entries WHERE tenant_id = $1");
    let mut param_idx = 2;

    if let Some(ref status) = query.status {
        sql.push_str(&format!(" AND status = ${}", param_idx));
        param_idx += 1;
    }

    if let Some(ref from_date) = query.from_date {
        sql.push_str(&format!(" AND entry_date >= ${}", param_idx));
        param_idx += 1;
    }

    if let Some(ref to_date) = query.to_date {
        sql.push_str(&format!(" AND entry_date <= ${}", param_idx));
        param_idx += 1;
    }

    if let Some(ref period_id) = query.period_id {
        sql.push_str(&format!(" AND period_id = ${}", param_idx));
        param_idx += 1;
    }

    sql.push_str(" ORDER BY entry_date DESC, created_at DESC");

    let mut query_builder = sqlx::query_as::<_, JournalEntry>(&sql).bind(tenant_id);

    if let Some(ref status) = query.status {
        query_builder = query_builder.bind(status);
    }
    if let Some(ref from_date) = query.from_date {
        let date = NaiveDate::parse_from_str(from_date, "%Y-%m-%d")
            .map_err(|_| StatusCode::BAD_REQUEST)?;
        query_builder = query_builder.bind(date);
    }
    if let Some(ref to_date) = query.to_date {
        let date = NaiveDate::parse_from_str(to_date, "%Y-%m-%d")
            .map_err(|_| StatusCode::BAD_REQUEST)?;
        query_builder = query_builder.bind(date);
    }
    if let Some(ref period_id) = query.period_id {
        let pid: Uuid = period_id.parse().map_err(|_| StatusCode::BAD_REQUEST)?;
        query_builder = query_builder.bind(pid);
    }

    let entries = query_builder
        .fetch_all(&state.db)
        .await
        .map_err(|e| {
            tracing::error!("Failed to fetch journal entries: {:?}", e);
            StatusCode::INTERNAL_SERVER_ERROR
        })?;

    Ok(Json(entries))
}

/// GET /api/v1/accounting/journal-entries/{id} - Get journal entry detail.
pub async fn get_journal_entry_detail(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<String>,
) -> Result<Json<JournalEntryDetail>, StatusCode> {
    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;
    let entry_id: Uuid = id.parse().map_err(|_| StatusCode::BAD_REQUEST)?;

    let entry = sqlx::query_as::<_, JournalEntry>(
        "SELECT * FROM journal_entries WHERE id = $1 AND tenant_id = $2"
    )
    .bind(entry_id)
    .bind(tenant_id)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::NOT_FOUND)?;

    let lines = sqlx::query_as::<_, JournalEntryLine>(r#"SELECT 
            jel.*,
            a.account_code,
            a.account_name
           FROM journal_entry_lines jel
           JOIN accounts a ON jel.account_id = a.id
           WHERE jel.journal_entry_id = $1
           ORDER BY jel.line_number"#)
    .bind(entry_id)
    .fetch_all(&state.db)
    .await
    .map_err(|e| {
        tracing::error!("Failed to fetch journal entry lines: {:?}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    Ok(Json(JournalEntryDetail { entry, lines }))
}

/// POST /api/v1/accounting/journal-entries - Create a journal entry.
pub async fn create_journal_entry(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(payload): Json<CreateJournalEntryRequest>,
) -> Result<(StatusCode, Json<JournalEntryDetail>), StatusCode> {
    payload.validate().map_err(|_| StatusCode::BAD_REQUEST)?;
    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;
    let user_id: Uuid = auth
        .user_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let entry_date = NaiveDate::parse_from_str(&payload.entry_date, "%Y-%m-%d")
        .map_err(|_| StatusCode::BAD_REQUEST)?;
    let period_id: Uuid = payload.period_id.parse().map_err(|_| StatusCode::BAD_REQUEST)?;

    // Validate period is open
    let period_status: String = sqlx::query_scalar(
        "SELECT status::text FROM accounting_periods WHERE id = $1 AND tenant_id = $2"
    )
    .bind(period_id)
    .bind(tenant_id)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::BAD_REQUEST)?;

    if period_status != "open" {
        return Err(StatusCode::CONFLICT);
    }

    // Validate double-entry: total debits must equal total credits
    let mut total_debits: f64 = 0.0;
    let mut total_credits: f64 = 0.0;

    for line in &payload.lines {
        let debit = line.debit_amount.unwrap_or(0.0);
        let credit = line.credit_amount.unwrap_or(0.0);
        
        if debit > 0.0 && credit > 0.0 {
            return Err(StatusCode::BAD_REQUEST);
        }
        
        total_debits += debit;
        total_credits += credit;
    }

    if (total_debits - total_credits).abs() > 0.001 {
        return Err(StatusCode::BAD_REQUEST);
    }

    if total_debits == 0.0 {
        return Err(StatusCode::BAD_REQUEST);
    }

    // Generate entry number
    let entry_number = generate_entry_number("JE");
    let entry_id = Uuid::new_v4();

    // Start transaction
    let mut tx = state.db.begin().await.map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    // Create journal entry
    let entry = sqlx::query_as::<_, JournalEntry>(r#"INSERT INTO journal_entries 
           (id, tenant_id, entry_number, entry_date, reference, description, status, 
            period_id, total_debit, total_credit, created_by)
           VALUES ($1, $2, $3, $4, $5, $6, 'draft', $7, $8, $9, $10)
           RETURNING *"#)
    .bind(entry_id)
    .bind(tenant_id)
    .bind(&entry_number)
    .bind(entry_date)
    .bind(&payload.reference)
    .bind(&payload.description)
    .bind(period_id)
    .bind(to_bigdecimal(total_debits))
    .bind(to_bigdecimal(total_credits))
    .bind(user_id)
    .fetch_one(&mut *tx)
    .await
    .map_err(|e| {
        tracing::error!("Failed to create journal entry: {:?}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    // Create journal entry lines
    let mut lines: Vec<JournalEntryLine> = vec![];
    for (idx, line_req) in payload.lines.iter().enumerate() {
        let account_id: Uuid = line_req.account_id.parse().map_err(|_| StatusCode::BAD_REQUEST)?;
        let cost_center_id: Option<Uuid> = line_req
            .cost_center_id
            .as_ref()
            .map(|id| id.parse())
            .transpose()
            .map_err(|_| StatusCode::BAD_REQUEST)?;

        // Get account details
        let account: Account = sqlx::query_as::<_, Account>(
            "SELECT * FROM chart_of_accounts WHERE id = $1 AND tenant_id = $2"
        )
        .bind(account_id)
        .bind(tenant_id)
        .fetch_one(&mut *tx)
        .await
        .map_err(|_| StatusCode::BAD_REQUEST)?;

        let debit_amount = to_bigdecimal(line_req.debit_amount.unwrap_or(0.0));
        let credit_amount = to_bigdecimal(line_req.credit_amount.unwrap_or(0.0));

        let line = sqlx::query_as::<_, JournalEntryLine>(r#"INSERT INTO journal_entry_lines 
               (id, journal_entry_id, account_id, description, debit_amount, credit_amount, 
                cost_center_id, line_number)
               VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
               RETURNING *, $9 as account_code, $10 as account_name"#)
        .bind(Uuid::new_v4())
        .bind(entry_id)
        .bind(account_id)
        .bind(&line_req.description)
        .bind(&debit_amount)
        .bind(&credit_amount)
        .bind(cost_center_id)
        .bind((idx + 1) as i32)
        .bind(&account.account_code)
        .bind(&account.account_name)
        .fetch_one(&mut *tx)
        .await
        .map_err(|e| {
            tracing::error!("Failed to create journal entry line: {:?}", e);
            StatusCode::INTERNAL_SERVER_ERROR
        })?;

        lines.push(line);
    }

    tx.commit().await.map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok((StatusCode::CREATED, Json(JournalEntryDetail { entry, lines })))
}

/// POST /api/v1/accounting/journal-entries/{id}/post - Post a journal entry.
pub async fn post_journal_entry(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<String>,
) -> Result<Json<JournalEntry>, StatusCode> {
    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;
    let entry_id: Uuid = id.parse().map_err(|_| StatusCode::BAD_REQUEST)?;
    let user_id: Uuid = auth
        .user_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let mut tx = state.db.begin().await.map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    // Verify entry is in draft status and period is open
    let entry = sqlx::query_as::<_, JournalEntry>(r#"SELECT je.* FROM journal_entries je
           JOIN accounting_periods ap ON je.period_id = ap.id
           WHERE je.id = $1 AND je.tenant_id = $2 
           AND je.status = 'draft' AND ap.status = 'open'"#)
    .bind(entry_id)
    .bind(tenant_id)
    .fetch_one(&mut *tx)
    .await
    .map_err(|_| StatusCode::CONFLICT)?;

    // Update journal entry status
    let posted_entry = sqlx::query_as::<_, JournalEntry>(r#"UPDATE journal_entries 
           SET status = 'posted', posted_at = NOW(), posted_by = $1, updated_at = NOW()
           WHERE id = $2
           RETURNING *"#)
    .bind(user_id)
    .bind(entry_id)
    .fetch_one(&mut *tx)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    // Create ledger entries
    let lines = sqlx::query_as::<_, JournalEntryLine>(
        "SELECT * FROM journal_entry_lines WHERE journal_entry_id = $1"
    )
    .bind(entry_id)
    .fetch_all(&mut *tx)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    for line in lines {
        sqlx::query(r#"INSERT INTO ledger_entries 
               (id, account_id, journal_entry_id, entry_number, entry_date, description, 
                reference, debit_amount, credit_amount, running_balance, period_id, cost_center_id)
               SELECT 
                $1, $2, $3, $4, $5, $6, $7, $8, $9,
                COALESCE((
                    SELECT running_balance FROM ledger_entries 
                    WHERE account_id = $2 ORDER BY entry_date DESC, created_at DESC LIMIT 1
                ), 0) + $8 - $9,
                $10, $11"#)
        .bind(Uuid::new_v4())
        .bind(line.account_id)
        .bind(entry_id)
        .bind(&entry.entry_number)
        .bind(entry.entry_date)
        .bind(line.description.as_ref().unwrap_or(&entry.description))
        .bind(&entry.reference)
        .bind(&line.debit_amount)
        .bind(&line.credit_amount)
        .bind(entry.period_id)
        .bind(line.cost_center_id)
        .execute(&mut *tx)
        .await
        .map_err(|e| {
            tracing::error!("Failed to create ledger entry: {:?}", e);
            StatusCode::INTERNAL_SERVER_ERROR
        })?;
    }

    tx.commit().await.map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(posted_entry))
}

/// POST /api/v1/accounting/journal-entries/{id}/reverse - Reverse a journal entry.
pub async fn reverse_journal_entry(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<String>,
) -> Result<Json<JournalEntry>, StatusCode> {
    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;
    let entry_id: Uuid = id.parse().map_err(|_| StatusCode::BAD_REQUEST)?;
    let user_id: Uuid = auth
        .user_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let mut tx = state.db.begin().await.map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    // Get original entry
    let original = sqlx::query_as::<_, JournalEntry>(
        "SELECT * FROM journal_entries WHERE id = $1 AND tenant_id = $2 AND status = 'posted'"
    )
    .bind(entry_id)
    .bind(tenant_id)
    .fetch_one(&mut *tx)
    .await
    .map_err(|_| StatusCode::NOT_FOUND)?;

    // Mark original as reversed
    sqlx::query(
        "UPDATE journal_entries SET status = 'reversed', updated_at = NOW() WHERE id = $1"
    )
    .bind(entry_id)
    .execute(&mut *tx)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    // Create reversing entry
    let reversal_number = generate_entry_number("REV");

    let reversal_entry = sqlx::query_as::<_, JournalEntry>(r#"INSERT INTO journal_entries 
           (id, tenant_id, entry_number, entry_date, reference, description, status, 
            period_id, total_debit, total_credit, reversed_from_id, created_by, posted_at, posted_by)
           VALUES ($1, $2, $3, CURRENT_DATE, $4, $5, 'posted', $6, $7, $8, $9, $10, NOW(), $10)
           RETURNING *"#)
    .bind(Uuid::new_v4())
    .bind(tenant_id)
    .bind(&reversal_number)
    .bind(format!("Reversal of {}", original.entry_number))
    .bind(format!("Reversal: {}", original.description))
    .bind(original.period_id)
    .bind(&original.total_credit) // Swapped: credits become debits
    .bind(&original.total_debit)
    .bind(entry_id)
    .bind(user_id)
    .fetch_one(&mut *tx)
    .await
    .map_err(|e| {
        tracing::error!("Failed to create reversal entry: {:?}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    // Get original lines and create reversing lines
    let lines = sqlx::query_as::<_, JournalEntryLine>(
        "SELECT * FROM journal_entry_lines WHERE journal_entry_id = $1"
    )
    .bind(entry_id)
    .fetch_all(&mut *tx)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    for line in lines {
        // Swap debits and credits
        sqlx::query(r#"INSERT INTO journal_entry_lines 
               (id, journal_entry_id, account_id, description, debit_amount, credit_amount, 
                cost_center_id, line_number)
               VALUES ($1, $2, $3, $4, $5, $6, $7, $8)"#)
        .bind(Uuid::new_v4())
        .bind(reversal_entry.id)
        .bind(line.account_id)
        .bind(line.description)
        .bind(&line.credit_amount) // Swapped
        .bind(&line.debit_amount)
        .bind(line.cost_center_id)
        .bind(line.line_number)
        .execute(&mut *tx)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

        // Create ledger entries for reversal
        sqlx::query(r#"INSERT INTO ledger_entries 
               (id, account_id, journal_entry_id, entry_number, entry_date, description, 
                reference, debit_amount, credit_amount, running_balance, period_id, cost_center_id)
               SELECT 
                $1, $2, $3, $4, CURRENT_DATE, $5, $6, $7, $8,
                COALESCE((
                    SELECT running_balance FROM ledger_entries 
                    WHERE account_id = $2 ORDER BY entry_date DESC, created_at DESC LIMIT 1
                ), 0) + $7 - $8,
                $9, $10"#)
        .bind(Uuid::new_v4())
        .bind(line.account_id)
        .bind(reversal_entry.id)
        .bind(&reversal_number)
        .bind(format!("Reversal: {}", original.description))
        .bind(&reversal_number)
        .bind(&line.credit_amount) // Swapped
        .bind(&line.debit_amount)
        .bind(original.period_id)
        .bind(line.cost_center_id)
        .execute(&mut *tx)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    }

    tx.commit().await.map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(reversal_entry))
}

// =============================================================================
// General Ledger Handlers
// =============================================================================

/// GET /api/v1/accounting/ledger - View general ledger by account.
pub async fn view_general_ledger(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Query(query): Query<LedgerQuery>,
) -> Result<Json<Vec<LedgerEntry>>, StatusCode> {
    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;
    let account_id: Uuid = query.account_id.parse().map_err(|_| StatusCode::BAD_REQUEST)?;

    // Verify account belongs to tenant
    let _: Account = sqlx::query_as::<_, Account>(
        "SELECT * FROM chart_of_accounts WHERE id = $1 AND tenant_id = $2"
    )
    .bind(account_id)
    .bind(tenant_id)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::NOT_FOUND)?;

    let mut sql = String::from(
        "SELECT * FROM ledger_entries WHERE account_id = $1"
    );
    let mut param_idx = 2;

    if let Some(ref from_date) = query.from_date {
        sql.push_str(&format!(" AND entry_date >= ${}", param_idx));
        param_idx += 1;
    }

    if let Some(ref to_date) = query.to_date {
        sql.push_str(&format!(" AND entry_date <= ${}", param_idx));
        param_idx += 1;
    }

    if let Some(ref cost_center_id) = query.cost_center_id {
        sql.push_str(&format!(" AND cost_center_id = ${}", param_idx));
        param_idx += 1;
    }

    sql.push_str(" ORDER BY entry_date, created_at");

    let mut query_builder = sqlx::query_as::<_, LedgerEntry>(&sql).bind(account_id);

    if let Some(ref from_date) = query.from_date {
        let date = NaiveDate::parse_from_str(from_date, "%Y-%m-%d")
            .map_err(|_| StatusCode::BAD_REQUEST)?;
        query_builder = query_builder.bind(date);
    }
    if let Some(ref to_date) = query.to_date {
        let date = NaiveDate::parse_from_str(to_date, "%Y-%m-%d")
            .map_err(|_| StatusCode::BAD_REQUEST)?;
        query_builder = query_builder.bind(date);
    }
    if let Some(ref cost_center_id) = query.cost_center_id {
        let cc_id: Uuid = cost_center_id.parse().map_err(|_| StatusCode::BAD_REQUEST)?;
        query_builder = query_builder.bind(cc_id);
    }

    let entries = query_builder
        .fetch_all(&state.db)
        .await
        .map_err(|e| {
            tracing::error!("Failed to fetch ledger entries: {:?}", e);
            StatusCode::INTERNAL_SERVER_ERROR
        })?;

    Ok(Json(entries))
}

/// GET /api/v1/accounting/trial-balance - Get trial balance report.
pub async fn get_trial_balance(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Query(query): Query<TrialBalanceQuery>,
) -> Result<Json<TrialBalanceReport>, StatusCode> {
    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;
    let period_id: Uuid = query.period_id.parse().map_err(|_| StatusCode::BAD_REQUEST)?;

    // Get period details
    let period: AccountingPeriod = sqlx::query_as::<_, AccountingPeriod>(
        "SELECT * FROM accounting_periods WHERE id = $1 AND tenant_id = $2"
    )
    .bind(period_id)
    .bind(tenant_id)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::NOT_FOUND)?;

    let as_of_date = query
        .as_of_date
        .and_then(|d| NaiveDate::parse_from_str(&d, "%Y-%m-%d").ok())
        .unwrap_or(period.end_date);

    // Calculate trial balance
    let rows = sqlx::query_as::<_, TrialBalanceRow>(r#"SELECT 
            a.id as account_id,
            a.account_code,
            a.account_name,
            a.account_type,
            COALESCE(ob.opening_debit, 0) as opening_debit,
            COALESCE(ob.opening_credit, 0) as opening_credit,
            COALESCE(p.period_debit, 0) as period_debit,
            COALESCE(p.period_credit, 0) as period_credit,
            COALESCE(ob.opening_debit, 0) + COALESCE(p.period_debit, 0) as closing_debit,
            COALESCE(ob.opening_credit, 0) + COALESCE(p.period_credit, 0) as closing_credit
           FROM chart_of_accounts a
           LEFT JOIN (
               SELECT 
                account_id,
                SUM(debit_amount) as opening_debit,
                SUM(credit_amount) as opening_credit
               FROM ledger_entries
               WHERE entry_date < $1
               GROUP BY account_id
           ) ob ON a.id = ob.account_id
           LEFT JOIN (
               SELECT 
                account_id,
                SUM(debit_amount) as period_debit,
                SUM(credit_amount) as period_credit
               FROM ledger_entries
               WHERE entry_date BETWEEN $1 AND $2
               GROUP BY account_id
           ) p ON a.id = p.account_id
           WHERE a.tenant_id = $3 AND a.is_active = true
           ORDER BY a.account_code"#)
    .bind(period.start_date)
    .bind(as_of_date)
    .bind(tenant_id)
    .fetch_all(&state.db)
    .await
    .map_err(|e| {
        tracing::error!("Failed to fetch trial balance: {:?}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    let total_debits: BigDecimal = rows
        .iter()
        .map(|r| r.closing_debit.clone())
        .sum();
    let total_credits: BigDecimal = rows
        .iter()
        .map(|r| r.closing_credit.clone())
        .sum();

    Ok(Json(TrialBalanceReport {
        period_id,
        period_name: period.name,
        as_of_date,
        accounts: rows,
        total_debits,
        total_credits,
    }))
}

// =============================================================================
// Bank Reconciliation Handlers
// =============================================================================

/// GET /api/v1/accounting/bank-reconciliations - List bank reconciliations.
pub async fn list_bank_reconciliations(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Query(query): Query<ReconciliationQuery>,
) -> Result<Json<Vec<BankReconciliation>>, StatusCode> {
    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let mut sql = String::from(
        "SELECT * FROM bank_reconciliations WHERE tenant_id = $1"
    );
    let mut param_idx = 2;

    if let Some(ref account_id) = query.account_id {
        sql.push_str(&format!(" AND account_id = ${}", param_idx));
        param_idx += 1;
    }

    if let Some(ref status) = query.status {
        sql.push_str(&format!(" AND status = ${}", param_idx));
        param_idx += 1;
    }

    sql.push_str(" ORDER BY started_at DESC");

    let mut query_builder = sqlx::query_as::<_, BankReconciliation>(&sql).bind(tenant_id);

    if let Some(ref account_id) = query.account_id {
        let acc_id: Uuid = account_id.parse().map_err(|_| StatusCode::BAD_REQUEST)?;
        query_builder = query_builder.bind(acc_id);
    }
    if let Some(ref status) = query.status {
        query_builder = query_builder.bind(status);
    }

    let reconciliations = query_builder
        .fetch_all(&state.db)
        .await
        .map_err(|e| {
            tracing::error!("Failed to fetch bank reconciliations: {:?}", e);
            StatusCode::INTERNAL_SERVER_ERROR
        })?;

    Ok(Json(reconciliations))
}

/// POST /api/v1/accounting/bank-reconciliations - Start bank reconciliation.
pub async fn start_reconciliation(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(payload): Json<StartReconciliationRequest>,
) -> Result<(StatusCode, Json<BankReconciliation>), StatusCode> {
    payload.validate().map_err(|_| StatusCode::BAD_REQUEST)?;
    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;
    let user_id: Uuid = auth
        .user_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let account_id: Uuid = payload.account_id.parse().map_err(|_| StatusCode::BAD_REQUEST)?;
    let statement_date = NaiveDate::parse_from_str(&payload.statement_date, "%Y-%m-%d")
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    // Verify account is a bank account
    let _: Account = sqlx::query_as::<_, Account>(r#"SELECT * FROM chart_of_accounts 
           WHERE id = $1 AND tenant_id = $2 AND bank_account_id IS NOT NULL"#)
    .bind(account_id)
    .bind(tenant_id)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::BAD_REQUEST)?;

    // Get book balance as of statement date
    let book_balance: Option<BigDecimal> = sqlx::query_scalar(
        r#"SELECT 
            COALESCE(SUM(debit_amount - credit_amount), 0)
           FROM ledger_entries
           WHERE account_id = $1 AND entry_date <= $2"#,
    )
    .bind(account_id)
    .bind(statement_date)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    let statement_balance = to_bigdecimal(payload.statement_balance);

    let reconciliation = sqlx::query_as::<_, BankReconciliation>(r#"INSERT INTO bank_reconciliations 
           (id, tenant_id, account_id, statement_date, statement_balance, book_balance, 
            reconciled_balance, status, started_at, started_by)
           VALUES ($1, $2, $3, $4, $5, $6, 0, 'in_progress', NOW(), $7)
           RETURNING *"#)
    .bind(Uuid::new_v4())
    .bind(tenant_id)
    .bind(account_id)
    .bind(statement_date)
    .bind(&statement_balance)
    .bind(book_balance.clone().unwrap_or_else(|| BigDecimal::from(0)))
    .bind(user_id)
    .fetch_one(&state.db)
    .await
    .map_err(|e| {
        tracing::error!("Failed to start reconciliation: {:?}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    // Populate reconciliation items from uncleared ledger entries
    sqlx::query(r#"INSERT INTO reconciliation_items 
           (id, reconciliation_id, ledger_entry_id, transaction_date, description, 
            reference, amount, transaction_type, is_matched)
           SELECT 
            gen_random_uuid(), $1, le.id, le.entry_date, le.description,
            le.reference, 
            CASE WHEN le.debit_amount > 0 THEN le.debit_amount ELSE le.credit_amount END,
            CASE WHEN le.debit_amount > 0 THEN 'debit' ELSE 'credit' END,
            false
           FROM ledger_entries le
           LEFT JOIN reconciliation_items ri ON le.id = ri.ledger_entry_id AND ri.is_matched = true
           WHERE le.account_id = $2 
           AND le.entry_date <= $3
           AND ri.id IS NULL"#)
    .bind(reconciliation.id)
    .bind(account_id)
    .bind(statement_date)
    .execute(&state.db)
    .await
    .map_err(|e| {
        tracing::error!("Failed to populate reconciliation items: {:?}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    Ok((StatusCode::CREATED, Json(reconciliation)))
}

/// POST /api/v1/accounting/bank-reconciliations/{id}/match - Match reconciliation items.
pub async fn match_reconciliation_items(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<String>,
    Json(payload): Json<Vec<MatchItemRequest>>,
) -> Result<Json<BankReconciliation>, StatusCode> {
    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;
    let reconciliation_id: Uuid = id.parse().map_err(|_| StatusCode::BAD_REQUEST)?;

    // Verify reconciliation belongs to tenant and is in progress
    let reconciliation: BankReconciliation = sqlx::query_as::<_, BankReconciliation>(r#"SELECT * FROM bank_reconciliations 
           WHERE id = $1 AND tenant_id = $2 AND status = 'in_progress'"#)
    .bind(reconciliation_id)
    .bind(tenant_id)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::NOT_FOUND)?;

    let mut total_matched = BigDecimal::from(0);

    for item in payload {
        let ledger_entry_id: Uuid = item.ledger_entry_id.parse().map_err(|_| StatusCode::BAD_REQUEST)?;
        
        let amount: BigDecimal = sqlx::query_scalar(
            "SELECT amount FROM reconciliation_items WHERE ledger_entry_id = $1 AND reconciliation_id = $2"
        )
        .bind(ledger_entry_id)
        .bind(reconciliation_id)
        .fetch_one(&state.db)
        .await
        .map_err(|_| StatusCode::BAD_REQUEST)?;

        sqlx::query(
            "UPDATE reconciliation_items SET is_matched = true, matched_at = NOW() 
             WHERE ledger_entry_id = $1 AND reconciliation_id = $2"
        )
        .bind(ledger_entry_id)
        .bind(reconciliation_id)
        .execute(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

        total_matched += amount;
    }

    // Update reconciled balance
    let updated = sqlx::query_as::<_, BankReconciliation>(r#"UPDATE bank_reconciliations 
           SET reconciled_balance = reconciled_balance + $1, updated_at = NOW()
           WHERE id = $2
           RETURNING *"#)
    .bind(&total_matched)
    .bind(reconciliation_id)
    .fetch_one(&state.db)
    .await
    .map_err(|e| {
        tracing::error!("Failed to update reconciliation: {:?}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    Ok(Json(updated))
}

/// POST /api/v1/accounting/bank-reconciliations/{id}/complete - Complete reconciliation.
pub async fn complete_reconciliation(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<String>,
    Json(payload): Json<CompleteReconciliationRequest>,
) -> Result<Json<BankReconciliation>, StatusCode> {
    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;
    let reconciliation_id: Uuid = id.parse().map_err(|_| StatusCode::BAD_REQUEST)?;
    let user_id: Uuid = auth
        .user_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let reconciliation = sqlx::query_as::<_, BankReconciliation>(r#"UPDATE bank_reconciliations 
           SET status = 'completed', completed_at = NOW(), completed_by = $1, 
               notes = COALESCE($2, notes), updated_at = NOW()
           WHERE id = $3 AND tenant_id = $4 AND status = 'in_progress'
           RETURNING *"#)
    .bind(user_id)
    .bind(&payload.notes)
    .bind(reconciliation_id)
    .bind(tenant_id)
    .fetch_one(&state.db)
    .await
    .map_err(|e| {
        tracing::error!("Failed to complete reconciliation: {:?}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    Ok(Json(reconciliation))
}

// =============================================================================
// Budget Handlers
// =============================================================================

/// GET /api/v1/accounting/budgets - List budgets.
pub async fn list_budgets(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Query(query): Query<BudgetQuery>,
) -> Result<Json<Vec<Budget>>, StatusCode> {
    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let mut sql = String::from("SELECT * FROM budgets WHERE tenant_id = $1");
    let mut param_idx = 2;

    if let Some(year) = query.fiscal_year {
        sql.push_str(&format!(" AND fiscal_year = ${}", param_idx));
        param_idx += 1;
    }

    if let Some(ref status) = query.status {
        sql.push_str(&format!(" AND status = ${}", param_idx));
        param_idx += 1;
    }

    sql.push_str(" ORDER BY fiscal_year DESC, created_at DESC");

    let mut query_builder = sqlx::query_as::<_, Budget>(&sql).bind(tenant_id);

    if let Some(year) = query.fiscal_year {
        query_builder = query_builder.bind(year);
    }
    if let Some(ref status) = query.status {
        query_builder = query_builder.bind(status);
    }

    let budgets = query_builder
        .fetch_all(&state.db)
        .await
        .map_err(|e| {
            tracing::error!("Failed to fetch budgets: {:?}", e);
            StatusCode::INTERNAL_SERVER_ERROR
        })?;

    Ok(Json(budgets))
}

/// GET /api/v1/accounting/budgets/{id} - Get budget detail with variance report.
pub async fn get_budget_variance(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<String>,
) -> Result<Json<BudgetVarianceReport>, StatusCode> {
    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;
    let budget_id: Uuid = id.parse().map_err(|_| StatusCode::BAD_REQUEST)?;

    let budget: Budget = sqlx::query_as::<_, Budget>(
        "SELECT * FROM budgets WHERE id = $1 AND tenant_id = $2"
    )
    .bind(budget_id)
    .bind(tenant_id)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::NOT_FOUND)?;

    let lines = sqlx::query_as::<_, BudgetLine>(r#"SELECT 
            bl.*,
            a.account_code,
            a.account_name,
            bl.budgeted_amount - bl.actual_amount as variance,
            CASE 
                WHEN bl.budgeted_amount > 0 THEN 
                    ((bl.actual_amount - bl.budgeted_amount) / bl.budgeted_amount * 100)::float
                ELSE NULL 
            END as variance_percentage
           FROM budget_lines bl
           JOIN accounts a ON bl.account_id = a.id
           WHERE bl.budget_id = $1
           ORDER BY a.account_code"#)
    .bind(budget_id)
    .fetch_all(&state.db)
    .await
    .map_err(|e| {
        tracing::error!("Failed to fetch budget lines: {:?}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    let total_variance = budget.total_budgeted.clone() - budget.total_actual.clone();
    let variance_percentage = if budget.total_budgeted > BigDecimal::from(0) {
        ((budget.total_actual.clone() - budget.total_budgeted.clone()) / budget.total_budgeted.clone() * BigDecimal::from(100))
            .to_string()
            .parse::<f64>()
            .unwrap_or(0.0)
    } else {
        0.0
    };

    Ok(Json(BudgetVarianceReport {
        budget_id,
        budget_name: budget.name,
        fiscal_year: budget.fiscal_year,
        total_budgeted: budget.total_budgeted,
        total_actual: budget.total_actual,
        total_variance,
        variance_percentage,
        lines,
    }))
}

/// POST /api/v1/accounting/budgets - Create a budget.
pub async fn create_budget(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(payload): Json<CreateBudgetRequest>,
) -> Result<(StatusCode, Json<Budget>), StatusCode> {
    payload.validate().map_err(|_| StatusCode::BAD_REQUEST)?;
    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;
    let user_id: Uuid = auth
        .user_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let period_id: Uuid = payload.period_id.parse().map_err(|_| StatusCode::BAD_REQUEST)?;

    let total_budgeted: f64 = payload.lines.iter().map(|l| l.budgeted_amount).sum();

    let mut tx = state.db.begin().await.map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    let budget = sqlx::query_as::<_, Budget>(r#"INSERT INTO budgets 
           (id, tenant_id, name, fiscal_year, period_id, description, total_budgeted, 
            total_actual, status, created_by)
           VALUES ($1, $2, $3, $4, $5, $6, $7, 0, 'draft', $8)
           RETURNING *"#)
    .bind(Uuid::new_v4())
    .bind(tenant_id)
    .bind(&payload.name)
    .bind(payload.fiscal_year)
    .bind(period_id)
    .bind(&payload.description)
    .bind(to_bigdecimal(total_budgeted))
    .bind(user_id)
    .fetch_one(&mut *tx)
    .await
    .map_err(|e| {
        tracing::error!("Failed to create budget: {:?}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    for line in payload.lines {
        let account_id: Uuid = line.account_id.parse().map_err(|_| StatusCode::BAD_REQUEST)?;

        sqlx::query(r#"INSERT INTO budget_lines 
               (id, budget_id, account_id, budgeted_amount, actual_amount, notes)
               VALUES ($1, $2, $3, $4, 0, $5)"#)
        .bind(Uuid::new_v4())
        .bind(budget.id)
        .bind(account_id)
        .bind(to_bigdecimal(line.budgeted_amount))
        .bind(&line.notes)
        .execute(&mut *tx)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    }

    tx.commit().await.map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok((StatusCode::CREATED, Json(budget)))
}

/// PUT /api/v1/accounting/budgets/{id} - Update a budget.
pub async fn update_budget(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<String>,
    Json(payload): Json<UpdateBudgetRequest>,
) -> Result<Json<Budget>, StatusCode> {
    payload.validate().map_err(|_| StatusCode::BAD_REQUEST)?;
    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;
    let budget_id: Uuid = id.parse().map_err(|_| StatusCode::BAD_REQUEST)?;

    let mut tx = state.db.begin().await.map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    // Check if budget is in draft status for line updates
    if payload.lines.is_some() {
        let status: String = sqlx::query_scalar(
            "SELECT status::text FROM budgets WHERE id = $1 AND tenant_id = $2"
        )
        .bind(budget_id)
        .bind(tenant_id)
        .fetch_one(&mut *tx)
        .await
        .map_err(|_| StatusCode::NOT_FOUND)?;

        if status != "draft" {
            return Err(StatusCode::CONFLICT);
        }

        // Delete existing lines and recreate
        sqlx::query("DELETE FROM budget_lines WHERE budget_id = $1")
            .bind(budget_id)
            .execute(&mut *tx)
            .await
            .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

        if let Some(lines) = payload.lines {
            let mut total_budgeted: f64 = 0.0;
            for line in lines {
                let account_id: Uuid = line.account_id.parse().map_err(|_| StatusCode::BAD_REQUEST)?;
                total_budgeted += line.budgeted_amount;

                sqlx::query(r#"INSERT INTO budget_lines 
                       (id, budget_id, account_id, budgeted_amount, actual_amount, notes)
                       VALUES ($1, $2, $3, $4, 0, $5)"#)
                .bind(Uuid::new_v4())
                .bind(budget_id)
                .bind(account_id)
                .bind(to_bigdecimal(line.budgeted_amount))
                .bind(&line.notes)
                .execute(&mut *tx)
                .await
                .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
            }

            // Update total
            sqlx::query(
                "UPDATE budgets SET total_budgeted = $1 WHERE id = $2"
            )
            .bind(to_bigdecimal(total_budgeted))
            .bind(budget_id)
            .execute(&mut *tx)
            .await
            .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
        }
    }

    let budget = sqlx::query_as::<_, Budget>(r#"UPDATE budgets 
           SET name = COALESCE($1, name),
               description = COALESCE($2, description),
               status = COALESCE($3, status),
               updated_at = NOW()
           WHERE id = $4 AND tenant_id = $5
           RETURNING *"#)
    .bind(payload.name)
    .bind(payload.description)
    .bind(payload.status)
    .bind(budget_id)
    .bind(tenant_id)
    .fetch_one(&mut *tx)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    tx.commit().await.map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(budget))
}

// =============================================================================
// Cost Center Handlers
// =============================================================================

/// GET /api/v1/accounting/cost-centers - List cost centers.
pub async fn list_cost_centers(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Query(query): Query<CostCenterQuery>,
) -> Result<Json<Vec<CostCenter>>, StatusCode> {
    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let mut sql = String::from("SELECT * FROM cost_centers WHERE tenant_id = $1");
    let mut param_idx = 2;

    if let Some(is_active) = query.is_active {
        sql.push_str(&format!(" AND is_active = ${}", param_idx));
        param_idx += 1;
    }

    if let Some(ref department_id) = query.department_id {
        sql.push_str(&format!(" AND department_id = ${}", param_idx));
        param_idx += 1;
    }

    sql.push_str(" ORDER BY code");

    let mut query_builder = sqlx::query_as::<_, CostCenter>(&sql).bind(tenant_id);

    if let Some(is_active) = query.is_active {
        query_builder = query_builder.bind(is_active);
    }
    if let Some(ref department_id) = query.department_id {
        let dept_id: Uuid = department_id.parse().map_err(|_| StatusCode::BAD_REQUEST)?;
        query_builder = query_builder.bind(dept_id);
    }

    let centers = query_builder
        .fetch_all(&state.db)
        .await
        .map_err(|e| {
            tracing::error!("Failed to fetch cost centers: {:?}", e);
            StatusCode::INTERNAL_SERVER_ERROR
        })?;

    Ok(Json(centers))
}

/// POST /api/v1/accounting/cost-centers - Create a cost center.
pub async fn create_cost_center(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(payload): Json<CreateCostCenterRequest>,
) -> Result<(StatusCode, Json<CostCenter>), StatusCode> {
    payload.validate().map_err(|_| StatusCode::BAD_REQUEST)?;
    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let parent_id: Option<Uuid> = payload
        .parent_id
        .map(|id| id.parse())
        .transpose()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let department_id: Option<Uuid> = payload
        .department_id
        .map(|id| id.parse())
        .transpose()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let manager_id: Option<Uuid> = payload
        .manager_id
        .map(|id| id.parse())
        .transpose()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let center = sqlx::query_as::<_, CostCenter>(r#"INSERT INTO cost_centers 
           (id, tenant_id, code, name, description, parent_id, department_id, manager_id, is_active)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, true)
           RETURNING *"#)
    .bind(Uuid::new_v4())
    .bind(tenant_id)
    .bind(&payload.code)
    .bind(&payload.name)
    .bind(&payload.description)
    .bind(parent_id)
    .bind(department_id)
    .bind(manager_id)
    .fetch_one(&state.db)
    .await
    .map_err(|e| {
        tracing::error!("Failed to create cost center: {:?}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    Ok((StatusCode::CREATED, Json(center)))
}

/// PUT /api/v1/accounting/cost-centers/{id} - Update a cost center.
pub async fn update_cost_center(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<String>,
    Json(payload): Json<UpdateCostCenterRequest>,
) -> Result<Json<CostCenter>, StatusCode> {
    payload.validate().map_err(|_| StatusCode::BAD_REQUEST)?;
    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;
    let center_id: Uuid = id.parse().map_err(|_| StatusCode::BAD_REQUEST)?;

    let manager_id: Option<Uuid> = payload
        .manager_id
        .map(|id| id.parse())
        .transpose()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let center = sqlx::query_as::<_, CostCenter>(r#"UPDATE cost_centers 
           SET name = COALESCE($1, name),
               description = COALESCE($2, description),
               manager_id = COALESCE($3, manager_id),
               is_active = COALESCE($4, is_active),
               updated_at = NOW()
           WHERE id = $5 AND tenant_id = $6
           RETURNING *"#)
    .bind(payload.name)
    .bind(payload.description)
    .bind(manager_id)
    .bind(payload.is_active)
    .bind(center_id)
    .bind(tenant_id)
    .fetch_one(&state.db)
    .await
    .map_err(|e| {
        tracing::error!("Failed to update cost center: {:?}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    Ok(Json(center))
}

/// GET /api/v1/accounting/cost-centers/{id}/expenses - Get cost center expenses.
pub async fn get_cost_center_expenses(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<String>,
    Query(query): Query<CostCenterExpenseQuery>,
) -> Result<Json<Vec<CostCenterExpense>>, StatusCode> {
    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;
    let center_id: Uuid = id.parse().map_err(|_| StatusCode::BAD_REQUEST)?;

    // Verify cost center belongs to tenant
    let _: CostCenter = sqlx::query_as::<_, CostCenter>(
        "SELECT * FROM cost_centers WHERE id = $1 AND tenant_id = $2"
    )
    .bind(center_id)
    .bind(tenant_id)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::NOT_FOUND)?;

    let mut sql = String::from(
        r#"SELECT 
            a.id as account_id,
            a.account_code,
            a.account_name,
            COALESCE(SUM(le.debit_amount), 0) as total_debit,
            COALESCE(SUM(le.credit_amount), 0) as total_credit,
            COALESCE(SUM(le.debit_amount - le.credit_amount), 0) as net_expense,
            COUNT(le.id) as transaction_count
           FROM chart_of_accounts a
           JOIN ledger_entries le ON a.id = le.account_id
           WHERE le.cost_center_id = $1 AND a.account_type = 'expense'"#
    );
    let mut param_idx = 2;

    if let Some(ref from_date) = query.from_date {
        sql.push_str(&format!(" AND le.entry_date >= ${}", param_idx));
        param_idx += 1;
    }

    if let Some(ref to_date) = query.to_date {
        sql.push_str(&format!(" AND le.entry_date <= ${}", param_idx));
        param_idx += 1;
    }

    if let Some(ref account_id) = query.account_id {
        sql.push_str(&format!(" AND a.id = ${}", param_idx));
        param_idx += 1;
    }

    sql.push_str(" GROUP BY a.id, a.account_code, a.account_name ORDER BY a.account_code");

    let mut query_builder = sqlx::query_as::<_, CostCenterExpense>(&sql).bind(center_id);

    if let Some(ref from_date) = query.from_date {
        let date = NaiveDate::parse_from_str(from_date, "%Y-%m-%d")
            .map_err(|_| StatusCode::BAD_REQUEST)?;
        query_builder = query_builder.bind(date);
    }
    if let Some(ref to_date) = query.to_date {
        let date = NaiveDate::parse_from_str(to_date, "%Y-%m-%d")
            .map_err(|_| StatusCode::BAD_REQUEST)?;
        query_builder = query_builder.bind(date);
    }
    if let Some(ref account_id) = query.account_id {
        let acc_id: Uuid = account_id.parse().map_err(|_| StatusCode::BAD_REQUEST)?;
        query_builder = query_builder.bind(acc_id);
    }

    let expenses = query_builder
        .fetch_all(&state.db)
        .await
        .map_err(|e| {
            tracing::error!("Failed to fetch cost center expenses: {:?}", e);
            StatusCode::INTERNAL_SERVER_ERROR
        })?;

    Ok(Json(expenses))
}
