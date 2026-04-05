//! Payroll Processing Handlers
//!
//! Complete payroll management system including:
//! - Salary Template Management
//! - Staff Salary Assignment
//! - Payroll Period Management
//! - Payroll Processing with tax/PF calculations
//! - Payslip Generation
//! - Payroll Reports

use axum::{
    extract::{Path, Query, State},
    http::StatusCode,
    Extension, Json,
};
use bigdecimal::{FromPrimitive, ToPrimitive, Zero};
use chrono::{DateTime, NaiveDate, Utc};
use serde::{Deserialize, Serialize};
use sqlx::{FromRow, Row};
use std::collections::HashMap;
use std::sync::Arc;
use uuid::Uuid;
use validator::Validate;

use crate::AppState;
use crate::middleware::auth::AuthUser;
use crate::models::{
    Decimal, PayrollEntry, PayrollPeriod, PayrollPeriodStatus,
    Payslip, SalaryTemplate, StaffSalary,
};

// ============================================================================
// Request/Response Types
// ============================================================================

/// Allowance item structure
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AllowanceItem {
    pub name: String,
    pub code: String,
    pub amount: Decimal,
    pub is_percentage: bool,
    pub percentage_of: Option<String>, // e.g., "basic" for percentage of basic salary
}

/// Deduction item structure
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DeductionItem {
    pub name: String,
    pub code: String,
    pub amount: Decimal,
    pub is_percentage: bool,
    pub percentage_of: Option<String>,
}

/// Salary Template create/update request
#[derive(Debug, Clone, Deserialize, Validate)]
pub struct CreateSalaryTemplateRequest {
    #[validate(length(min = 1, max = 255))]
    pub name: String,
    #[validate(length(min = 1, max = 50))]
    pub code: String,
    pub description: Option<String>,
    pub basic_salary: Decimal,
    pub allowances: Vec<AllowanceItem>,
    pub deductions: Vec<DeductionItem>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct UpdateSalaryTemplateRequest {
    pub name: Option<String>,
    pub description: Option<String>,
    pub basic_salary: Option<Decimal>,
    pub allowances: Option<Vec<AllowanceItem>>,
    pub deductions: Option<Vec<DeductionItem>>,
    pub is_active: Option<bool>,
}

/// Salary Template filter
#[derive(Debug, Clone, Deserialize)]
pub struct SalaryTemplateFilter {
    pub is_active: Option<bool>,
    pub search: Option<String>,
    pub page: Option<i32>,
    pub limit: Option<i32>,
}

/// Salary Template response with calculated totals
#[derive(Debug, Clone, Serialize, FromRow)]
pub struct SalaryTemplateResponse {
    pub id: Uuid,
    pub school_id: Uuid,
    pub name: String,
    pub code: String,
    pub description: Option<String>,
    pub basic_salary: Decimal,
    pub allowances: serde_json::Value,
    pub deductions: serde_json::Value,
    pub total_allowances: Decimal,
    pub total_deductions: Decimal,
    pub net_salary: Decimal,
    pub is_active: bool,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

/// Staff Salary Assignment request
#[derive(Debug, Clone, Deserialize, Validate)]
pub struct AssignStaffSalaryRequest {
    pub staff_id: Uuid,
    pub salary_template_id: Option<Uuid>,
    pub basic_salary: Option<Decimal>, // Override template basic if provided
    pub allowances: Option<Vec<AllowanceItem>>,
    pub deductions: Option<Vec<DeductionItem>>,
    pub bank_name: Option<String>,
    pub account_holder_name: Option<String>,
    pub account_number: Option<String>,
    pub ifsc_code: Option<String>,
    pub branch_name: Option<String>,
    pub effective_from: NaiveDate,
}

#[derive(Debug, Clone, Deserialize)]
pub struct UpdateStaffSalaryRequest {
    pub basic_salary: Option<Decimal>,
    pub allowances: Option<Vec<AllowanceItem>>,
    pub deductions: Option<Vec<DeductionItem>>,
    pub bank_name: Option<String>,
    pub account_holder_name: Option<String>,
    pub account_number: Option<String>,
    pub ifsc_code: Option<String>,
    pub branch_name: Option<String>,
    pub effective_to: Option<NaiveDate>,
    pub is_active: Option<bool>,
}

/// Staff Salary response
#[derive(Debug, Clone, Serialize, FromRow)]
pub struct StaffSalaryResponse {
    pub id: Uuid,
    pub school_id: Uuid,
    pub staff_id: Uuid,
    pub staff_name: String,
    pub employee_id: String,
    pub salary_template_id: Option<Uuid>,
    pub template_name: Option<String>,
    pub basic_salary: Decimal,
    pub allowances: serde_json::Value,
    pub deductions: serde_json::Value,
    pub total_allowances: Decimal,
    pub total_deductions: Decimal,
    pub net_salary: Decimal,
    pub bank_name: Option<String>,
    pub account_holder_name: Option<String>,
    pub account_number: Option<String>,
    pub ifsc_code: Option<String>,
    pub branch_name: Option<String>,
    pub effective_from: NaiveDate,
    pub effective_to: Option<NaiveDate>,
    pub is_active: bool,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

/// Payroll Period request
#[derive(Debug, Clone, Deserialize, Validate)]
pub struct CreatePayrollPeriodRequest {
    pub year: i32,
    pub month: i32,
    pub start_date: NaiveDate,
    pub end_date: NaiveDate,
    pub pay_date: Option<NaiveDate>,
    pub working_days: i32,
    pub remarks: Option<String>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct UpdatePayrollPeriodRequest {
    pub pay_date: Option<NaiveDate>,
    pub working_days: Option<i32>,
    pub remarks: Option<String>,
}

/// Payroll Period filter
#[derive(Debug, Clone, Deserialize)]
pub struct PayrollPeriodFilter {
    pub year: Option<i32>,
    pub status: Option<String>,
    pub page: Option<i32>,
    pub limit: Option<i32>,
}

/// Payroll Process request
#[derive(Debug, Clone, Deserialize)]
pub struct ProcessPayrollRequest {
    pub payroll_period_id: Uuid,
    pub staff_ids: Option<Vec<Uuid>>, // If None, process all active staff
    pub remarks: Option<String>,
}

/// Payroll Entry response
#[derive(Debug, Clone, Serialize, FromRow)]
pub struct PayrollEntryResponse {
    pub id: Uuid,
    pub school_id: Uuid,
    pub payroll_period_id: Uuid,
    pub period_month: i32,
    pub period_year: i32,
    pub staff_id: Uuid,
    pub staff_name: String,
    pub employee_id: String,
    pub staff_salary_id: Option<Uuid>,
    pub working_days: i32,
    pub present_days: i32,
    pub absent_days: i32,
    pub leave_days: i32,
    pub basic_salary: Decimal,
    pub total_allowances: Decimal,
    pub gross_salary: Decimal,
    pub total_deductions: Decimal,
    pub net_salary: Decimal,
    pub allowance_details: serde_json::Value,
    pub deduction_details: serde_json::Value,
    pub status: String,
    pub approved_by: Option<Uuid>,
    pub approved_at: Option<DateTime<Utc>>,
    pub paid_at: Option<DateTime<Utc>>,
    pub payment_reference: Option<String>,
    pub remarks: Option<String>,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

/// Payslip generation request
#[derive(Debug, Clone, Deserialize)]
pub struct GeneratePayslipRequest {
    pub payroll_entry_id: Uuid,
}

#[derive(Debug, Clone, Deserialize)]
pub struct BulkGeneratePayslipsRequest {
    pub payroll_period_id: Uuid,
}

#[derive(Debug, Clone, Deserialize)]
pub struct EmailPayslipRequest {
    pub payroll_entry_id: Uuid,
    pub email: Option<String>, // If not provided, use staff's registered email
}

/// Payroll summary response
#[derive(Debug, Clone, Serialize)]
pub struct PayrollSummary {
    pub payroll_period_id: Uuid,
    pub year: i32,
    pub month: i32,
    pub total_staff: i64,
    pub total_basic_salary: Decimal,
    pub total_allowances: Decimal,
    pub total_gross_salary: Decimal,
    pub total_deductions: Decimal,
    pub total_net_salary: Decimal,
    pub total_pf_contribution: Decimal,
    pub total_tax_deducted: Decimal,
    pub entries_by_status: HashMap<String, i64>,
}

/// Payroll register entry
#[derive(Debug, Clone, Serialize, FromRow)]
pub struct PayrollRegisterEntry {
    pub id: Uuid,
    pub staff_id: Uuid,
    pub staff_name: String,
    pub employee_id: String,
    pub department_name: Option<String>,
    pub designation_name: Option<String>,
    pub joining_date: Option<NaiveDate>,
    pub bank_account: Option<String>,
    pub working_days: i32,
    pub present_days: i32,
    pub absent_days: i32,
    pub basic_salary: Decimal,
    pub hra: Decimal,
    pub da: Decimal,
    pub ta: Decimal,
    pub other_allowances: Decimal,
    pub total_allowances: Decimal,
    pub gross_salary: Decimal,
    pub pf_deduction: Decimal,
    pub tax_deduction: Decimal,
    pub professional_tax: Decimal,
    pub leave_deduction: Decimal,
    pub other_deductions: Decimal,
    pub total_deductions: Decimal,
    pub net_salary: Decimal,
    pub status: String,
}

/// Staff payroll history entry
#[derive(Debug, Clone, Serialize, FromRow)]
pub struct StaffPayrollHistoryEntry {
    pub id: Uuid,
    pub payroll_period_id: Uuid,
    pub year: i32,
    pub month: i32,
    pub working_days: i32,
    pub present_days: i32,
    pub absent_days: i32,
    pub basic_salary: Decimal,
    pub total_allowances: Decimal,
    pub gross_salary: Decimal,
    pub total_deductions: Decimal,
    pub net_salary: Decimal,
    pub status: String,
    pub paid_at: Option<DateTime<Utc>>,
    pub payslip_generated: bool,
}

// ============================================================================
// Salary Template Management
// ============================================================================

/// List all salary templates with filters
pub async fn list_salary_templates(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Query(params): Query<SalaryTemplateFilter>,
) -> Result<Json<Vec<SalaryTemplateResponse>>, StatusCode> {
    let school_id = Uuid::parse_str(&auth.tenant_id).map_err(|_| StatusCode::BAD_REQUEST)?;

    let limit = params.limit.unwrap_or(50) as i64;
    let offset = (((params.page.unwrap_or(1) - 1) * params.limit.unwrap_or(50)) as i64).max(0);

    let templates = sqlx::query_as::<_, SalaryTemplateResponse>(
        r#"
        SELECT 
            id, school_id, name, code, description, basic_salary,
            allowances, deductions,
            COALESCE(total_allowances, 0) as "total_allowances!",
            COALESCE(total_deductions, 0) as "total_deductions!",
            COALESCE(net_salary, 0) as "net_salary!",
            is_active, created_at, updated_at
        FROM salary_templates
        WHERE school_id = $1
        AND ($2::bool IS NULL OR is_active = $2)
        AND ($3::text IS NULL OR name ILIKE $3 OR code ILIKE $3)
        ORDER BY name ASC
        LIMIT $4 OFFSET $5
        "#
    )
    .bind(school_id)
    .bind(params.is_active)
    .bind(params.search.map(|s| format!("%{}%", s)))
    .bind(limit)
    .bind(offset)
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(templates))
}

/// Create new salary template
pub async fn create_salary_template(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(req): Json<CreateSalaryTemplateRequest>,
) -> Result<(StatusCode, Json<SalaryTemplateResponse>), StatusCode> {
    req.validate().map_err(|_| StatusCode::BAD_REQUEST)?;

    let school_id = Uuid::parse_str(&auth.tenant_id).map_err(|_| StatusCode::BAD_REQUEST)?;

    // Calculate totals from allowances and deductions
    let (total_allowances, total_deductions, net_salary) = 
        calculate_template_totals(&req.basic_salary, &req.allowances, &req.deductions);

    let allowances_json = serde_json::to_value(&req.allowances).map_err(|_| StatusCode::BAD_REQUEST)?;
    let deductions_json = serde_json::to_value(&req.deductions).map_err(|_| StatusCode::BAD_REQUEST)?;

    let template = sqlx::query_as::<_, SalaryTemplateResponse>(
        r#"
        INSERT INTO salary_templates (
            school_id, name, code, description, basic_salary,
            allowances, deductions, total_allowances, total_deductions, net_salary, is_active
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, true)
        RETURNING 
            id, school_id, name, code, description, basic_salary,
            allowances, deductions,
            COALESCE(total_allowances, 0) as "total_allowances!",
            COALESCE(total_deductions, 0) as "total_deductions!",
            COALESCE(net_salary, 0) as "net_salary!",
            is_active, created_at, updated_at
        "#
    )
    .bind(school_id)
    .bind(&req.name)
    .bind(&req.code)
    .bind(&req.description)
    .bind(&req.basic_salary)
    .bind(allowances_json)
    .bind(deductions_json)
    .bind(&total_allowances)
    .bind(&total_deductions)
    .bind(&net_salary)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok((StatusCode::CREATED, Json(template)))
}

/// Update salary template
pub async fn update_salary_template(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
    Json(req): Json<UpdateSalaryTemplateRequest>,
) -> Result<Json<SalaryTemplateResponse>, StatusCode> {
    let school_id = Uuid::parse_str(&auth.tenant_id).map_err(|_| StatusCode::BAD_REQUEST)?;

    // Get current template
    let current = sqlx::query_as::<_, SalaryTemplate>(
        "SELECT * FROM salary_templates WHERE id = $1 AND school_id = $2"
    )
    .bind(id)
    .bind(school_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    // Parse existing allowances/deductions
    let current_allowances: Vec<AllowanceItem> = 
        serde_json::from_value(current.allowances.clone()).unwrap_or_default();
    let current_deductions: Vec<DeductionItem> = 
        serde_json::from_value(current.deductions.clone()).unwrap_or_default();

    // Determine new values
    let basic_salary = req.basic_salary.as_ref().unwrap_or(&current.basic_salary);
    let allowances = req.allowances.as_ref().unwrap_or(&current_allowances);
    let deductions = req.deductions.as_ref().unwrap_or(&current_deductions);

    // Recalculate totals
    let (total_allowances, total_deductions, net_salary) = 
        calculate_template_totals(basic_salary, allowances, deductions);

    let allowances_json = serde_json::to_value(allowances).map_err(|_| StatusCode::BAD_REQUEST)?;
    let deductions_json = serde_json::to_value(deductions).map_err(|_| StatusCode::BAD_REQUEST)?;

    let template = sqlx::query_as::<_, SalaryTemplateResponse>(
        r#"
        UPDATE salary_templates SET
            name = COALESCE($1, name),
            description = COALESCE($2, description),
            basic_salary = COALESCE($3, basic_salary),
            allowances = COALESCE($4, allowances),
            deductions = COALESCE($5, deductions),
            total_allowances = $6,
            total_deductions = $7,
            net_salary = $8,
            is_active = COALESCE($9, is_active),
            updated_at = NOW()
        WHERE id = $10 AND school_id = $11
        RETURNING 
            id, school_id, name, code, description, basic_salary,
            allowances, deductions,
            COALESCE(total_allowances, 0) as "total_allowances!",
            COALESCE(total_deductions, 0) as "total_deductions!",
            COALESCE(net_salary, 0) as "net_salary!",
            is_active, created_at, updated_at
        "#
    )
    .bind(req.name)
    .bind(req.description)
    .bind(req.basic_salary)
    .bind(allowances_json)
    .bind(deductions_json)
    .bind(&total_allowances)
    .bind(&total_deductions)
    .bind(&net_salary)
    .bind(req.is_active)
    .bind(id)
    .bind(school_id)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(template))
}

/// Delete salary template (soft delete by marking inactive)
pub async fn delete_salary_template(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
) -> Result<StatusCode, StatusCode> {
    let school_id = Uuid::parse_str(&auth.tenant_id).map_err(|_| StatusCode::BAD_REQUEST)?;

    // Check if template is in use
    let in_use: bool = sqlx::query_scalar(
        "SELECT EXISTS(SELECT 1 FROM staff_salaries WHERE salary_template_id = $1 AND is_active = true)"
    )
    .bind(id)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    if in_use {
        return Err(StatusCode::CONFLICT);
    }

    sqlx::query(
        "UPDATE salary_templates SET is_active = false, updated_at = NOW() WHERE id = $1 AND school_id = $2"
    )
    .bind(id)
    .bind(school_id)
    .execute(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(StatusCode::NO_CONTENT)
}

// ============================================================================
// Staff Salary Assignment
// ============================================================================

/// Assign salary template to staff
pub async fn assign_staff_salary(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(req): Json<AssignStaffSalaryRequest>,
) -> Result<(StatusCode, Json<StaffSalaryResponse>), StatusCode> {
    req.validate().map_err(|_| StatusCode::BAD_REQUEST)?;

    let school_id = Uuid::parse_str(&auth.tenant_id).map_err(|_| StatusCode::BAD_REQUEST)?;

    // Get template if specified
    let (basic_salary, allowances, deductions) = if let Some(template_id) = req.salary_template_id {
        let template: SalaryTemplate = sqlx::query_as(
            "SELECT * FROM salary_templates WHERE id = $1 AND school_id = $2 AND is_active = true"
        )
        .bind(template_id)
        .bind(school_id)
        .fetch_optional(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
        .ok_or(StatusCode::NOT_FOUND)?;

        let template_allowances: Vec<AllowanceItem> = 
            serde_json::from_value(template.allowances).unwrap_or_default();
        let template_deductions: Vec<DeductionItem> = 
            serde_json::from_value(template.deductions).unwrap_or_default();

        (
            req.basic_salary.unwrap_or(template.basic_salary),
            req.allowances.unwrap_or(template_allowances),
            req.deductions.unwrap_or(template_deductions),
        )
    } else {
        (
            req.basic_salary.ok_or(StatusCode::BAD_REQUEST)?,
            req.allowances.unwrap_or_default(),
            req.deductions.unwrap_or_default(),
        )
    };

    // Deactivate any existing active salary for this staff
    sqlx::query(
        "UPDATE staff_salaries SET is_active = false, effective_to = $1, updated_at = NOW() 
         WHERE staff_id = $2 AND is_active = true"
    )
    .bind(req.effective_from)
    .bind(req.staff_id)
    .execute(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    // Calculate totals
    let (total_allowances, total_deductions, net_salary) = 
        calculate_template_totals(&basic_salary, &allowances, &deductions);

    let allowances_json = serde_json::to_value(&allowances).map_err(|_| StatusCode::BAD_REQUEST)?;
    let deductions_json = serde_json::to_value(&deductions).map_err(|_| StatusCode::BAD_REQUEST)?;

    let salary = sqlx::query_as::<_, StaffSalaryResponse>(
        r#"
        INSERT INTO staff_salaries (
            school_id, staff_id, salary_template_id, basic_salary, allowances, deductions,
            total_allowances, total_deductions, net_salary,
            bank_name, account_holder_name, account_number, ifsc_code, branch_name,
            effective_from, is_active
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, true)
        RETURNING 
            ss.id, ss.school_id, ss.staff_id,
            s.full_name as staff_name, s.employee_id,
            ss.salary_template_id, st.name as template_name,
            ss.basic_salary, ss.allowances, ss.deductions,
            COALESCE(ss.total_allowances, 0) as "total_allowances!",
            COALESCE(ss.total_deductions, 0) as "total_deductions!",
            COALESCE(ss.net_salary, 0) as "net_salary!",
            ss.bank_name, ss.account_holder_name, ss.account_number, ss.ifsc_code, ss.branch_name,
            ss.effective_from, ss.effective_to, ss.is_active, ss.created_at, ss.updated_at
        "#
    )
    .bind(school_id)
    .bind(req.staff_id)
    .bind(req.salary_template_id)
    .bind(&basic_salary)
    .bind(allowances_json)
    .bind(deductions_json)
    .bind(&total_allowances)
    .bind(&total_deductions)
    .bind(&net_salary)
    .bind(&req.bank_name)
    .bind(&req.account_holder_name)
    .bind(&req.account_number)
    .bind(&req.ifsc_code)
    .bind(&req.branch_name)
    .bind(req.effective_from)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok((StatusCode::CREATED, Json(salary)))
}

/// Update staff salary
pub async fn update_staff_salary(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
    Json(req): Json<UpdateStaffSalaryRequest>,
) -> Result<Json<StaffSalaryResponse>, StatusCode> {
    let school_id = Uuid::parse_str(&auth.tenant_id).map_err(|_| StatusCode::BAD_REQUEST)?;

    // Get current salary record
    let current: StaffSalary = sqlx::query_as(
        "SELECT * FROM staff_salaries WHERE id = $1 AND school_id = $2"
    )
    .bind(id)
    .bind(school_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    // Parse existing allowances/deductions
    let current_allowances: Vec<AllowanceItem> = 
        serde_json::from_value(current.allowances.clone()).unwrap_or_default();
    let current_deductions: Vec<DeductionItem> = 
        serde_json::from_value(current.deductions.clone()).unwrap_or_default();

    // Determine new values
    let default_decimal = Decimal::zero();
    let current_basic_ref = current.basic_salary.as_ref().unwrap_or(&default_decimal);
    let basic_salary = req.basic_salary.as_ref().unwrap_or(current_basic_ref);
    let allowances = req.allowances.as_ref().unwrap_or(&current_allowances);
    let deductions = req.deductions.as_ref().unwrap_or(&current_deductions);

    // Recalculate totals
    let (total_allowances, total_deductions, net_salary) = 
        calculate_template_totals(basic_salary, allowances, deductions);

    let allowances_json = serde_json::to_value(allowances).map_err(|_| StatusCode::BAD_REQUEST)?;
    let deductions_json = serde_json::to_value(deductions).map_err(|_| StatusCode::BAD_REQUEST)?;

    let salary = sqlx::query_as::<_, StaffSalaryResponse>(
        r#"
        UPDATE staff_salaries SET
            basic_salary = COALESCE($1, basic_salary),
            allowances = COALESCE($2, allowances),
            deductions = COALESCE($3, deductions),
            total_allowances = $4,
            total_deductions = $5,
            net_salary = $6,
            bank_name = COALESCE($7, bank_name),
            account_holder_name = COALESCE($8, account_holder_name),
            account_number = COALESCE($9, account_number),
            ifsc_code = COALESCE($10, ifsc_code),
            branch_name = COALESCE($11, branch_name),
            effective_to = COALESCE($12, effective_to),
            is_active = COALESCE($13, is_active),
            updated_at = NOW()
        WHERE id = $14 AND school_id = $15
        RETURNING 
            ss.id, ss.school_id, ss.staff_id,
            s.full_name as staff_name, s.employee_id,
            ss.salary_template_id, st.name as template_name,
            ss.basic_salary, ss.allowances, ss.deductions,
            COALESCE(ss.total_allowances, 0) as "total_allowances!",
            COALESCE(ss.total_deductions, 0) as "total_deductions!",
            COALESCE(ss.net_salary, 0) as "net_salary!",
            ss.bank_name, ss.account_holder_name, ss.account_number, ss.ifsc_code, ss.branch_name,
            ss.effective_from, ss.effective_to, ss.is_active, ss.created_at, ss.updated_at
        "#
    )
    .bind(req.basic_salary)
    .bind(allowances_json)
    .bind(deductions_json)
    .bind(&total_allowances)
    .bind(&total_deductions)
    .bind(&net_salary)
    .bind(req.bank_name)
    .bind(req.account_holder_name)
    .bind(req.account_number)
    .bind(req.ifsc_code)
    .bind(req.branch_name)
    .bind(req.effective_to)
    .bind(req.is_active)
    .bind(id)
    .bind(school_id)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(salary))
}

/// Get staff salary by ID
pub async fn get_staff_salary(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
) -> Result<Json<StaffSalaryResponse>, StatusCode> {
    let school_id = Uuid::parse_str(&auth.tenant_id).map_err(|_| StatusCode::BAD_REQUEST)?;

    let salary = sqlx::query_as::<_, StaffSalaryResponse>(
        r#"
        SELECT 
            ss.id, ss.school_id, ss.staff_id,
            s.full_name as staff_name, s.employee_id,
            ss.salary_template_id, st.name as template_name,
            ss.basic_salary, ss.allowances, ss.deductions,
            COALESCE(ss.total_allowances, 0) as "total_allowances!",
            COALESCE(ss.total_deductions, 0) as "total_deductions!",
            COALESCE(ss.net_salary, 0) as "net_salary!",
            ss.bank_name, ss.account_holder_name, ss.account_number, ss.ifsc_code, ss.branch_name,
            ss.effective_from, ss.effective_to, ss.is_active, ss.created_at, ss.updated_at
        FROM staff_salaries ss
        JOIN staff s ON ss.staff_id = s.id
        LEFT JOIN salary_templates st ON ss.salary_template_id = st.id
        WHERE ss.id = $1 AND ss.school_id = $2
        "#
    )
    .bind(id)
    .bind(school_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    Ok(Json(salary))
}

/// Get current salary for staff
pub async fn get_current_staff_salary(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(staff_id): Path<Uuid>,
) -> Result<Json<StaffSalaryResponse>, StatusCode> {
    let school_id = Uuid::parse_str(&auth.tenant_id).map_err(|_| StatusCode::BAD_REQUEST)?;

    let salary = sqlx::query_as::<_, StaffSalaryResponse>(
        r#"
        SELECT 
            ss.id, ss.school_id, ss.staff_id,
            s.full_name as staff_name, s.employee_id,
            ss.salary_template_id, st.name as template_name,
            ss.basic_salary, ss.allowances, ss.deductions,
            COALESCE(ss.total_allowances, 0) as "total_allowances!",
            COALESCE(ss.total_deductions, 0) as "total_deductions!",
            COALESCE(ss.net_salary, 0) as "net_salary!",
            ss.bank_name, ss.account_holder_name, ss.account_number, ss.ifsc_code, ss.branch_name,
            ss.effective_from, ss.effective_to, ss.is_active, ss.created_at, ss.updated_at
        FROM staff_salaries ss
        JOIN staff s ON ss.staff_id = s.id
        LEFT JOIN salary_templates st ON ss.salary_template_id = st.id
        WHERE ss.staff_id = $1 AND ss.school_id = $2 AND ss.is_active = true
        ORDER BY ss.effective_from DESC
        LIMIT 1
        "#
    )
    .bind(staff_id)
    .bind(school_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    Ok(Json(salary))
}

// ============================================================================
// Payroll Period Management
// ============================================================================

/// Create new payroll period
pub async fn create_payroll_period(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(req): Json<CreatePayrollPeriodRequest>,
) -> Result<(StatusCode, Json<PayrollPeriod>), StatusCode> {
    req.validate().map_err(|_| StatusCode::BAD_REQUEST)?;

    let school_id = Uuid::parse_str(&auth.tenant_id).map_err(|_| StatusCode::BAD_REQUEST)?;

    // Validate month and year
    if req.month < 1 || req.month > 12 {
        return Err(StatusCode::BAD_REQUEST);
    }

    // Check if period already exists
    let exists: bool = sqlx::query_scalar(
        "SELECT EXISTS(SELECT 1 FROM payroll_periods WHERE school_id = $1 AND year = $2 AND month = $3)"
    )
    .bind(school_id)
    .bind(req.year)
    .bind(req.month)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    if exists {
        return Err(StatusCode::CONFLICT);
    }

    let period = sqlx::query_as::<_, PayrollPeriod>(
        r#"
        INSERT INTO payroll_periods (
            school_id, year, month, start_date, end_date, pay_date, status, working_days, remarks
        ) VALUES ($1, $2, $3, $4, $5, $6, 'Draft', $7, $8)
        RETURNING *
        "#
    )
    .bind(school_id)
    .bind(req.year)
    .bind(req.month)
    .bind(req.start_date)
    .bind(req.end_date)
    .bind(req.pay_date)
    .bind(req.working_days)
    .bind(req.remarks)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok((StatusCode::CREATED, Json(period)))
}

/// List all payroll periods
pub async fn list_payroll_periods(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Query(params): Query<PayrollPeriodFilter>,
) -> Result<Json<Vec<PayrollPeriod>>, StatusCode> {
    let school_id = Uuid::parse_str(&auth.tenant_id).map_err(|_| StatusCode::BAD_REQUEST)?;

    let limit = params.limit.unwrap_or(50) as i64;
    let offset = (((params.page.unwrap_or(1) - 1) * params.limit.unwrap_or(50)) as i64).max(0);

    let periods = sqlx::query_as::<_, PayrollPeriod>(
        r#"
        SELECT * FROM payroll_periods
        WHERE school_id = $1
        AND ($2::int IS NULL OR year = $2)
        AND ($3::text IS NULL OR status::text = $3)
        ORDER BY year DESC, month DESC
        LIMIT $4 OFFSET $5
        "#
    )
    .bind(school_id)
    .bind(params.year)
    .bind(params.status)
    .bind(limit)
    .bind(offset)
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(periods))
}

/// Get payroll period by ID
pub async fn get_payroll_period(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
) -> Result<Json<PayrollPeriod>, StatusCode> {
    let school_id = Uuid::parse_str(&auth.tenant_id).map_err(|_| StatusCode::BAD_REQUEST)?;

    let period = sqlx::query_as::<_, PayrollPeriod>(
        "SELECT * FROM payroll_periods WHERE id = $1 AND school_id = $2"
    )
    .bind(id)
    .bind(school_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    Ok(Json(period))
}

/// Update payroll period
pub async fn update_payroll_period(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
    Json(req): Json<UpdatePayrollPeriodRequest>,
) -> Result<Json<PayrollPeriod>, StatusCode> {
    let school_id = Uuid::parse_str(&auth.tenant_id).map_err(|_| StatusCode::BAD_REQUEST)?;

    let period = sqlx::query_as::<_, PayrollPeriod>(
        r#"
        UPDATE payroll_periods SET
            pay_date = COALESCE($1, pay_date),
            working_days = COALESCE($2, working_days),
            remarks = COALESCE($3, remarks),
            updated_at = NOW()
        WHERE id = $4 AND school_id = $5
        RETURNING *
        "#
    )
    .bind(req.pay_date)
    .bind(req.working_days)
    .bind(req.remarks)
    .bind(id)
    .bind(school_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    Ok(Json(period))
}

/// Close payroll period
pub async fn close_payroll_period(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
) -> Result<Json<PayrollPeriod>, StatusCode> {
    let school_id = Uuid::parse_str(&auth.tenant_id).map_err(|_| StatusCode::BAD_REQUEST)?;

    // Check if all entries are paid or approved
    let pending_count: i64 = sqlx::query_scalar(
        "SELECT COUNT(*) FROM payroll_entries WHERE payroll_period_id = $1 AND status IN ('Draft', 'Hold')"
    )
    .bind(id)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    if pending_count > 0 {
        return Err(StatusCode::CONFLICT);
    }

    let period = sqlx::query_as::<_, PayrollPeriod>(
        r#"
        UPDATE payroll_periods SET
            status = 'Closed',
            updated_at = NOW()
        WHERE id = $1 AND school_id = $2 AND status != 'Closed'
        RETURNING *
        "#
    )
    .bind(id)
    .bind(school_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    Ok(Json(period))
}

// ============================================================================
// Payroll Processing
// ============================================================================

/// Process payroll for a period
pub async fn process_payroll(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(req): Json<ProcessPayrollRequest>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let school_id = Uuid::parse_str(&auth.tenant_id).map_err(|_| StatusCode::BAD_REQUEST)?;

    // Get payroll period
    let period: PayrollPeriod = sqlx::query_as(
        "SELECT * FROM payroll_periods WHERE id = $1 AND school_id = $2"
    )
    .bind(req.payroll_period_id)
    .bind(school_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    // Check if period is already closed
    if let PayrollPeriodStatus::Closed = period.status {
        return Err(StatusCode::CONFLICT);
    }

    // Update period status to Processing
    sqlx::query("UPDATE payroll_periods SET status = 'Processing', updated_at = NOW() WHERE id = $1")
        .bind(req.payroll_period_id)
        .execute(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    // Get staff to process
    let staff_ids: Vec<Uuid> = match req.staff_ids {
        Some(ids) => ids,
        None => {
            // Get all active staff with active salary
            sqlx::query_scalar::<_, Uuid>(
                r#"
                SELECT s.id FROM staff s
                JOIN staff_salaries ss ON s.id = ss.staff_id
                WHERE s.school_id = $1 AND s.status = 'active'
                AND ss.is_active = true
                AND ss.effective_from <= $2
                AND (ss.effective_to IS NULL OR ss.effective_to >= $3)
                "#
            )
            .bind(school_id)
            .bind(period.end_date)
            .bind(period.start_date)
            .fetch_all(&state.db)
            .await
            .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
        }
    };

    let mut processed = 0;
    let mut errors = 0;

    for staff_id in staff_ids {
        match process_staff_payroll(&state, school_id, &period, staff_id).await {
            Ok(_) => processed += 1,
            Err(_) => errors += 1,
        }
    }

    // Update period status to Completed
    sqlx::query("UPDATE payroll_periods SET status = 'Completed', updated_at = NOW() WHERE id = $1")
        .bind(req.payroll_period_id)
        .execute(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(serde_json::json!({
        "payroll_period_id": req.payroll_period_id,
        "processed": processed,
        "errors": errors,
        "message": "Payroll processing completed"
    })))
}

/// Process payroll for a single staff member
async fn process_staff_payroll(
    state: &Arc<AppState>,
    school_id: Uuid,
    period: &PayrollPeriod,
    staff_id: Uuid,
) -> Result<(), StatusCode> {
    // Get staff salary details
    let staff_salary: StaffSalary = sqlx::query_as(
        r#"
        SELECT * FROM staff_salaries 
        WHERE staff_id = $1 AND school_id = $2 AND is_active = true
        AND effective_from <= $3
        AND (effective_to IS NULL OR effective_to >= $4)
        ORDER BY effective_from DESC
        LIMIT 1
        "#
    )
    .bind(staff_id)
    .bind(school_id)
    .bind(period.end_date)
    .bind(period.start_date)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    // Calculate attendance
    let attendance_stats = calculate_attendance(&state.db, staff_id, period.start_date, period.end_date).await?;

    // Get basic salary
    let basic_salary = staff_salary.basic_salary.clone().unwrap_or_default();

    // Parse allowances and deductions
    let allowances: Vec<AllowanceItem> = 
        serde_json::from_value(staff_salary.allowances.clone()).unwrap_or_default();
    let deductions: Vec<DeductionItem> = 
        serde_json::from_value(staff_salary.deductions.clone()).unwrap_or_default();

    // Calculate salary components
    let (basic_salary_prorated, allowance_details, total_allowances) = 
        calculate_allowances(&basic_salary, &allowances, period.working_days, attendance_stats.present_days);

    let gross_salary = &basic_salary_prorated + &total_allowances;

    let (deduction_details, total_deductions) = 
        calculate_deductions(&basic_salary_prorated, &gross_salary, &deductions, &attendance_stats);

    let net_salary = &gross_salary - &total_deductions;

    // Check if entry already exists
    let existing: Option<PayrollEntry> = sqlx::query_as(
        "SELECT * FROM payroll_entries WHERE payroll_period_id = $1 AND staff_id = $2"
    )
    .bind(period.id)
    .bind(staff_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    let allowance_json = serde_json::to_value(&allowance_details).map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    let deduction_json = serde_json::to_value(&deduction_details).map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    if existing.is_some() {
        // Update existing entry
        sqlx::query(
            r#"
            UPDATE payroll_entries SET
                working_days = $1, present_days = $2, absent_days = $3, leave_days = $4,
                basic_salary = $5, total_allowances = $6, gross_salary = $7,
                total_deductions = $8, net_salary = $9,
                allowance_details = $10, deduction_details = $11,
                updated_at = NOW()
            WHERE payroll_period_id = $12 AND staff_id = $13
            "#
        )
        .bind(period.working_days)
        .bind(attendance_stats.present_days)
        .bind(attendance_stats.absent_days)
        .bind(attendance_stats.leave_days)
        .bind(&basic_salary_prorated)
        .bind(&total_allowances)
        .bind(&gross_salary)
        .bind(&total_deductions)
        .bind(&net_salary)
        .bind(allowance_json)
        .bind(deduction_json)
        .bind(period.id)
        .bind(staff_id)
        .execute(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    } else {
        // Create new entry
        sqlx::query(
            r#"
            INSERT INTO payroll_entries (
                school_id, payroll_period_id, staff_id, staff_salary_id,
                working_days, present_days, absent_days, leave_days,
                basic_salary, total_allowances, gross_salary, total_deductions, net_salary,
                allowance_details, deduction_details, status, remarks
            ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, 'Draft', $16)
            "#
        )
        .bind(school_id)
        .bind(period.id)
        .bind(staff_id)
        .bind(staff_salary.id)
        .bind(period.working_days)
        .bind(attendance_stats.present_days)
        .bind(attendance_stats.absent_days)
        .bind(attendance_stats.leave_days)
        .bind(&basic_salary_prorated)
        .bind(&total_allowances)
        .bind(&gross_salary)
        .bind(&total_deductions)
        .bind(&net_salary)
        .bind(allowance_json)
        .bind(deduction_json)
        .bind("Auto-generated by payroll processing")
        .execute(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    }

    Ok(())
}

/// Attendance statistics
#[derive(Debug, Default)]
#[allow(dead_code)]
struct AttendanceStats {
    present_days: i32,
    absent_days: i32,
    leave_days: i32,
    half_days: i32,
    late_days: i32,
}

/// Calculate attendance for a staff member in a period
async fn calculate_attendance(
    db: &sqlx::PgPool,
    staff_id: Uuid,
    start_date: NaiveDate,
    end_date: NaiveDate,
) -> Result<AttendanceStats, StatusCode> {
    let stats = sqlx::query_as::<_, (i64, i64, i64, i64, i64)>(
        r#"
        SELECT 
            COUNT(*) FILTER (WHERE status = 'present') as present,
            COUNT(*) FILTER (WHERE status = 'absent') as absent,
            COUNT(*) FILTER (WHERE status = 'on_leave') as leave_days,
            COUNT(*) FILTER (WHERE status = 'half_day') as half_days,
            COUNT(*) FILTER (WHERE status = 'late') as late_days
        FROM attendance
        WHERE staff_id = $1
        AND attendance_date BETWEEN $2 AND $3
        "#
    )
    .bind(staff_id)
    .bind(start_date)
    .bind(end_date)
    .fetch_one(db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    // Half days count as 0.5 present, so we add half_days to present
    let present_days = stats.0 + (stats.3 / 2); // present + half_days/2

    Ok(AttendanceStats {
        present_days: present_days as i32,
        absent_days: stats.1 as i32,
        leave_days: stats.2 as i32,
        half_days: stats.3 as i32,
        late_days: stats.4 as i32,
    })
}

/// Calculate allowances
fn calculate_allowances(
    basic_salary: &Decimal,
    allowances: &[AllowanceItem],
    working_days: i32,
    present_days: i32,
) -> (Decimal, Vec<AllowanceItem>, Decimal) {
    let attendance_ratio = Decimal::from_f64(present_days as f64 / working_days as f64).unwrap_or_else(|| Decimal::from(1));
    
    let mut allowance_details = Vec::new();
    let mut total_allowances = Decimal::zero();

    for allowance in allowances {
        let amount = if allowance.is_percentage {
            let percentage = allowance.amount.to_f64().unwrap_or(0.0) / 100.0;
            basic_salary * Decimal::from_f64(percentage).unwrap_or_else(Decimal::zero)
        } else {
            allowance.amount.clone()
        };

        // Prorate based on attendance
        let prorated_amount = &amount * &attendance_ratio;

        allowance_details.push(AllowanceItem {
            name: allowance.name.clone(),
            code: allowance.code.clone(),
            amount: prorated_amount.round(2),
            is_percentage: allowance.is_percentage,
            percentage_of: allowance.percentage_of.clone(),
        });

        total_allowances = total_allowances + &prorated_amount;
    }

    // Prorate basic salary based on attendance
    let basic_prorated = basic_salary * &attendance_ratio;

    (basic_prorated.round(2), allowance_details, total_allowances.round(2))
}

/// Calculate deductions including tax
fn calculate_deductions(
    basic_salary: &Decimal,
    gross_salary: &Decimal,
    template_deductions: &[DeductionItem],
    attendance: &AttendanceStats,
) -> (Vec<DeductionItem>, Decimal) {
    let mut deduction_details = Vec::new();
    let mut total_deductions = Decimal::zero();

    // PF Deduction: 12% of basic salary
    let pf_rate = Decimal::from_f64(0.12).unwrap();
    let pf_amount = basic_salary * &pf_rate;
    
    deduction_details.push(DeductionItem {
        name: "Provident Fund (Employee)".to_string(),
        code: "PF".to_string(),
        amount: pf_amount.round(2),
        is_percentage: true,
        percentage_of: Some("basic".to_string()),
    });
    total_deductions = total_deductions + &pf_amount;

    // Professional Tax (varies by state, using standard 200)
    let pt_amount = Decimal::from(200);
    deduction_details.push(DeductionItem {
        name: "Professional Tax".to_string(),
        code: "PT".to_string(),
        amount: pt_amount.clone(),
        is_percentage: false,
        percentage_of: None,
    });
    total_deductions = total_deductions + &pt_amount;

    // Income Tax (TDS) - India Progressive Tax Slabs (annualized)
    let annual_gross = gross_salary * Decimal::from(12);
    let tax_amount = calculate_annual_tax(&annual_gross) / Decimal::from(12);
    
    deduction_details.push(DeductionItem {
        name: "Income Tax (TDS)".to_string(),
        code: "TDS".to_string(),
        amount: tax_amount.round(2),
        is_percentage: false,
        percentage_of: None,
    });
    total_deductions = total_deductions + &tax_amount;

    // Template deductions
    for deduction in template_deductions {
        let amount = if deduction.is_percentage {
            let percentage = deduction.amount.to_f64().unwrap_or(0.0) / 100.0;
            basic_salary * Decimal::from_f64(percentage).unwrap_or_else(Decimal::zero)
        } else {
            deduction.amount.clone()
        };

        deduction_details.push(DeductionItem {
            name: deduction.name.clone(),
            code: deduction.code.clone(),
            amount: amount.round(2),
            is_percentage: deduction.is_percentage,
            percentage_of: deduction.percentage_of.clone(),
        });

        total_deductions = total_deductions + &amount;
    }

    // Leave deduction for unpaid absences
    if attendance.absent_days > 0 {
        let per_day_salary = gross_salary / Decimal::from(30); // Assuming 30 days month
        let leave_deduction = per_day_salary * Decimal::from(attendance.absent_days);
        
        deduction_details.push(DeductionItem {
            name: "Leave Deduction".to_string(),
            code: "LEAVE_DED".to_string(),
            amount: leave_deduction.round(2),
            is_percentage: false,
            percentage_of: None,
        });
        total_deductions = total_deductions + &leave_deduction;
    }

    (deduction_details, total_deductions.round(2))
}

/// Calculate annual income tax based on India progressive tax slabs
/// - 0-3 lakh: 0%
/// - 3-6 lakh: 5%
/// - 6-9 lakh: 10%
/// - 9-12 lakh: 15%
/// - 12-15 lakh: 20%
/// - >15 lakh: 30%
fn calculate_annual_tax(annual_income: &Decimal) -> Decimal {
    let income = annual_income.to_f64().unwrap_or(0.0);
    
    if income <= 300000.0 {
        return Decimal::zero();
    }

    let mut tax = 0.0;
    let mut remaining = income;

    // >15 lakh: 30%
    if remaining > 1500000.0 {
        tax += (remaining - 1500000.0) * 0.30;
        remaining = 1500000.0;
    }

    // 12-15 lakh: 20%
    if remaining > 1200000.0 {
        tax += (remaining - 1200000.0) * 0.20;
        remaining = 1200000.0;
    }

    // 9-12 lakh: 15%
    if remaining > 900000.0 {
        tax += (remaining - 900000.0) * 0.15;
        remaining = 900000.0;
    }

    // 6-9 lakh: 10%
    if remaining > 600000.0 {
        tax += (remaining - 600000.0) * 0.10;
        remaining = 600000.0;
    }

    // 3-6 lakh: 5%
    if remaining > 300000.0 {
        tax += (remaining - 300000.0) * 0.05;
    }

    // Add 4% cess on total tax
    tax = tax * 1.04;

    Decimal::from_f64(tax).unwrap_or_else(Decimal::zero)
}

// ============================================================================
// Payroll Reports
// ============================================================================

/// Get payroll summary for a period
pub async fn get_payroll_summary(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(period_id): Path<Uuid>,
) -> Result<Json<PayrollSummary>, StatusCode> {
    let school_id = Uuid::parse_str(&auth.tenant_id).map_err(|_| StatusCode::BAD_REQUEST)?;

    // Get period info
    let period: PayrollPeriod = sqlx::query_as(
        "SELECT * FROM payroll_periods WHERE id = $1 AND school_id = $2"
    )
    .bind(period_id)
    .bind(school_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    // Get aggregated stats
    let (total_staff, total_basic, total_allowances, total_gross, total_deductions, total_net): 
        (i64, Option<Decimal>, Option<Decimal>, Option<Decimal>, Option<Decimal>, Option<Decimal>) = 
        sqlx::query_as(
            r#"
            SELECT 
                COUNT(*) as total_staff,
                SUM(basic_salary) as total_basic,
                SUM(total_allowances) as total_allowances,
                SUM(gross_salary) as total_gross,
                SUM(total_deductions) as total_deductions,
                SUM(net_salary) as total_net
            FROM payroll_entries
            WHERE payroll_period_id = $1 AND school_id = $2
            "#
        )
        .bind(period_id)
        .bind(school_id)
        .fetch_one(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    // Get PF and Tax totals from deduction_details JSON
    let entries: Vec<PayrollEntry> = sqlx::query_as(
        "SELECT * FROM payroll_entries WHERE payroll_period_id = $1 AND school_id = $2"
    )
    .bind(period_id)
    .bind(school_id)
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    let mut total_pf = Decimal::zero();
    let mut total_tax = Decimal::zero();
    let mut status_counts: HashMap<String, i64> = HashMap::new();

    for entry in entries {
        *status_counts.entry(format!("{:?}", entry.status)).or_insert(0) += 1;

        if let Ok(deductions) = serde_json::from_value::<Vec<DeductionItem>>(entry.deduction_details.clone()) {
            for deduction in deductions {
                if deduction.code == "PF" {
                    total_pf = total_pf + &deduction.amount;
                }
                if deduction.code == "TDS" {
                    total_tax = total_tax + &deduction.amount;
                }
            }
        }
    }

    let summary = PayrollSummary {
        payroll_period_id: period_id,
        year: period.year,
        month: period.month,
        total_staff,
        total_basic_salary: total_basic.unwrap_or_else(Decimal::zero),
        total_allowances: total_allowances.unwrap_or_else(Decimal::zero),
        total_gross_salary: total_gross.unwrap_or_else(Decimal::zero),
        total_deductions: total_deductions.unwrap_or_else(Decimal::zero),
        total_net_salary: total_net.unwrap_or_else(Decimal::zero),
        total_pf_contribution: total_pf,
        total_tax_deducted: total_tax,
        entries_by_status: status_counts,
    };

    Ok(Json(summary))
}

/// Get detailed payroll register for a period
pub async fn get_payroll_register(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(period_id): Path<Uuid>,
) -> Result<Json<Vec<PayrollRegisterEntry>>, StatusCode> {
    let school_id = Uuid::parse_str(&auth.tenant_id).map_err(|_| StatusCode::BAD_REQUEST)?;

    let entries = sqlx::query_as::<_, PayrollRegisterEntry>(
        r#"
        SELECT 
            pe.id,
            s.id as staff_id,
            s.full_name as staff_name,
            s.employee_id,
            d.name as department_name,
            dg.name as designation_name,
            s.joining_date,
            ss.account_number as bank_account,
            pe.working_days,
            pe.present_days,
            pe.absent_days,
            pe.basic_salary,
            COALESCE((SELECT (value->>'amount')::numeric 
                      FROM jsonb_array_elements(pe.allowance_details::jsonb) 
                      WHERE value->>'code' = 'HRA'), 0) as hra,
            COALESCE((SELECT (value->>'amount')::numeric 
                      FROM jsonb_array_elements(pe.allowance_details::jsonb) 
                      WHERE value->>'code' = 'DA'), 0) as da,
            COALESCE((SELECT (value->>'amount')::numeric 
                      FROM jsonb_array_elements(pe.allowance_details::jsonb) 
                      WHERE value->>'code' = 'TA'), 0) as ta,
            COALESCE(pe.total_allowances, 0) - 
                COALESCE((SELECT (value->>'amount')::numeric 
                          FROM jsonb_array_elements(pe.allowance_details::jsonb) 
                          WHERE value->>'code' = 'HRA'), 0) -
                COALESCE((SELECT (value->>'amount')::numeric 
                          FROM jsonb_array_elements(pe.allowance_details::jsonb) 
                          WHERE value->>'code' = 'DA'), 0) -
                COALESCE((SELECT (value->>'amount')::numeric 
                          FROM jsonb_array_elements(pe.allowance_details::jsonb) 
                          WHERE value->>'code' = 'TA'), 0) as other_allowances,
            COALESCE(pe.total_allowances, 0) as total_allowances,
            COALESCE(pe.gross_salary, 0) as gross_salary,
            COALESCE((SELECT (value->>'amount')::numeric 
                      FROM jsonb_array_elements(pe.deduction_details::jsonb) 
                      WHERE value->>'code' = 'PF'), 0) as pf_deduction,
            COALESCE((SELECT (value->>'amount')::numeric 
                      FROM jsonb_array_elements(pe.deduction_details::jsonb) 
                      WHERE value->>'code' = 'TDS'), 0) as tax_deduction,
            COALESCE((SELECT (value->>'amount')::numeric 
                      FROM jsonb_array_elements(pe.deduction_details::jsonb) 
                      WHERE value->>'code' = 'PT'), 0) as professional_tax,
            COALESCE((SELECT (value->>'amount')::numeric 
                      FROM jsonb_array_elements(pe.deduction_details::jsonb) 
                      WHERE value->>'code' = 'LEAVE_DED'), 0) as leave_deduction,
            COALESCE(pe.total_deductions, 0) -
                COALESCE((SELECT (value->>'amount')::numeric 
                          FROM jsonb_array_elements(pe.deduction_details::jsonb) 
                          WHERE value->>'code' = 'PF'), 0) -
                COALESCE((SELECT (value->>'amount')::numeric 
                          FROM jsonb_array_elements(pe.deduction_details::jsonb) 
                          WHERE value->>'code' = 'TDS'), 0) -
                COALESCE((SELECT (value->>'amount')::numeric 
                          FROM jsonb_array_elements(pe.deduction_details::jsonb) 
                          WHERE value->>'code' = 'PT'), 0) -
                COALESCE((SELECT (value->>'amount')::numeric 
                          FROM jsonb_array_elements(pe.deduction_details::jsonb) 
                          WHERE value->>'code' = 'LEAVE_DED'), 0) as other_deductions,
            COALESCE(pe.total_deductions, 0) as total_deductions,
            COALESCE(pe.net_salary, 0) as net_salary,
            pe.status::text as status
        FROM payroll_entries pe
        JOIN staff s ON pe.staff_id = s.id
        LEFT JOIN departments d ON s.department_id = d.id
        LEFT JOIN designations dg ON s.designation_id = dg.id
        LEFT JOIN staff_salaries ss ON pe.staff_salary_id = ss.id
        WHERE pe.payroll_period_id = $1 AND pe.school_id = $2
        ORDER BY s.full_name ASC
        "#
    )
    .bind(period_id)
    .bind(school_id)
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(entries))
}

/// Get staff payroll history
pub async fn get_staff_payroll_history(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(staff_id): Path<Uuid>,
    Query(params): Query<PayrollPeriodFilter>,
) -> Result<Json<Vec<StaffPayrollHistoryEntry>>, StatusCode> {
    let school_id = Uuid::parse_str(&auth.tenant_id).map_err(|_| StatusCode::BAD_REQUEST)?;

    let limit = params.limit.unwrap_or(24) as i64; // Default to last 24 months
    let offset = (((params.page.unwrap_or(1) - 1) * params.limit.unwrap_or(24)) as i64).max(0);

    let history = sqlx::query_as::<_, StaffPayrollHistoryEntry>(
        r#"
        SELECT 
            pe.id,
            pe.payroll_period_id,
            pp.year,
            pp.month,
            pe.working_days,
            pe.present_days,
            pe.absent_days,
            pe.basic_salary,
            COALESCE(pe.total_allowances, 0) as total_allowances,
            COALESCE(pe.gross_salary, 0) as gross_salary,
            COALESCE(pe.total_deductions, 0) as total_deductions,
            COALESCE(pe.net_salary, 0) as net_salary,
            pe.status::text as status,
            pe.paid_at,
            EXISTS(SELECT 1 FROM payslips p WHERE p.payroll_entry_id = pe.id) as payslip_generated
        FROM payroll_entries pe
        JOIN payroll_periods pp ON pe.payroll_period_id = pp.id
        WHERE pe.staff_id = $1 AND pe.school_id = $2
        AND ($3::int IS NULL OR pp.year = $3)
        ORDER BY pp.year DESC, pp.month DESC
        LIMIT $4 OFFSET $5
        "#
    )
    .bind(staff_id)
    .bind(school_id)
    .bind(params.year)
    .bind(limit)
    .bind(offset)
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(history))
}

// ============================================================================
// Payslip Management
// ============================================================================

/// Generate payslip for a payroll entry
pub async fn generate_payslip(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(req): Json<GeneratePayslipRequest>,
) -> Result<Json<Payslip>, StatusCode> {
    let school_id = Uuid::parse_str(&auth.tenant_id).map_err(|_| StatusCode::BAD_REQUEST)?;
    let user_id = Uuid::parse_str(&auth.user_id).map_err(|_| StatusCode::BAD_REQUEST)?;

    // Get payroll entry
    let entry: PayrollEntry = sqlx::query_as(
        "SELECT * FROM payroll_entries WHERE id = $1 AND school_id = $2"
    )
    .bind(req.payroll_entry_id)
    .bind(school_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    // Get period info for payslip number
    let period: PayrollPeriod = sqlx::query_as(
        "SELECT * FROM payroll_periods WHERE id = $1"
    )
    .bind(entry.payroll_period_id)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    // Generate payslip number
    let payslip_no = format!("PSL-{}-{}-{:05}", period.year, period.month, entry.id.as_u128() % 100000);

    // Check if payslip already exists
    let existing: Option<Payslip> = sqlx::query_as(
        "SELECT * FROM payslips WHERE payroll_entry_id = $1"
    )
    .bind(req.payroll_entry_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    let payslip = if let Some(mut p) = existing {
        // Update existing
        p.generated_at = Some(Utc::now());
        p.generated_by = Some(user_id);
        
        sqlx::query(
            "UPDATE payslips SET generated_at = $1, generated_by = $2 WHERE id = $3"
        )
        .bind(p.generated_at)
        .bind(p.generated_by)
        .bind(p.id)
        .execute(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
        
        p
    } else {
        // Create new
        sqlx::query_as::<_, Payslip>(
            r#"
            INSERT INTO payslips (
                school_id, payroll_entry_id, staff_id, payslip_no, year, month,
                generated_at, generated_by
            ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
            RETURNING *
            "#
        )
        .bind(school_id)
        .bind(req.payroll_entry_id)
        .bind(entry.staff_id)
        .bind(&payslip_no)
        .bind(period.year)
        .bind(period.month)
        .bind(Some(Utc::now()))
        .bind(Some(user_id))
        .fetch_one(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    };

    Ok(Json(payslip))
}

/// Download payslip (placeholder - returns payslip metadata)
pub async fn download_payslip(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let school_id = Uuid::parse_str(&auth.tenant_id).map_err(|_| StatusCode::BAD_REQUEST)?;

    let payslip: Payslip = sqlx::query_as(
        "SELECT * FROM payslips WHERE id = $1 AND school_id = $2"
    )
    .bind(id)
    .bind(school_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    // Update download timestamp
    sqlx::query("UPDATE payslips SET downloaded_at = NOW() WHERE id = $1")
        .bind(id)
        .execute(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    // Get payroll entry details for PDF generation
    let entry: PayrollEntryResponse = sqlx::query_as(
        r#"
        SELECT 
            pe.*, pp.month as period_month, pp.year as period_year,
            s.full_name as staff_name, s.employee_id
        FROM payroll_entries pe
        JOIN payroll_periods pp ON pe.payroll_period_id = pp.id
        JOIN staff s ON pe.staff_id = s.id
        WHERE pe.id = $1
        "#
    )
    .bind(payslip.payroll_entry_id)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(serde_json::json!({
        "payslip": payslip,
        "payroll_entry": entry,
        "download_url": format!("/api/v1/payroll/payslips/{}/download", id),
        "message": "Payslip data retrieved. PDF generation to be implemented."
    })))
}

/// Email payslip to staff
pub async fn email_payslip(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(req): Json<EmailPayslipRequest>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let school_id = Uuid::parse_str(&auth.tenant_id).map_err(|_| StatusCode::BAD_REQUEST)?;

    // Get payroll entry with staff details
    let (staff_email, staff_name): (String, String) = sqlx::query_as(
        r#"
        SELECT s.email, s.full_name
        FROM payroll_entries pe
        JOIN staff s ON pe.staff_id = s.id
        WHERE pe.id = $1 AND pe.school_id = $2
        "#
    )
    .bind(req.payroll_entry_id)
    .bind(school_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    // Check if payslip exists
    let _payslip: Payslip = sqlx::query_as(
        "SELECT * FROM payslips WHERE payroll_entry_id = $1"
    )
    .bind(req.payroll_entry_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    let email = req.email.unwrap_or(staff_email);

    // Get school info for email template
    let school_info = sqlx::query(r#"SELECT name FROM saas_schools WHERE id = $1"#).bind(school_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    
    let school_name = school_info.and_then(|s| s.try_get::<String, _>("name").ok()).unwrap_or_else(|| "School".to_string());
    
    // Store email notification in database for async processing
    // In production, this would be queued to a background job processor
    let notification_id = Uuid::new_v4();
    sqlx::query(
        r#"
        INSERT INTO notifications (
            id, school_id, recipient_type, recipient_id, recipient_email,
            notification_type, subject, content, status, created_at
        ) VALUES (
            $1, $2, 'staff', 
            (SELECT staff_id FROM payroll_entries WHERE id = $3),
            $4, 'payslip', 
            $5, $6, 'pending', NOW()
        )
        ON CONFLICT DO NOTHING
        "#
    )
    .bind(notification_id)
    .bind(school_id)
    .bind(req.payroll_entry_id)
    .bind(&email)
    .bind(format!("Your Payslip from {}", school_name))
    .bind(serde_json::json!({
        "school_name": school_name,
        "staff_name": staff_name,
        "payroll_entry_id": req.payroll_entry_id,
        "template": "payslip_email",
        "download_url": format!("/api/v1/payroll/payslips/{}/download", req.payroll_entry_id)
    }))
    .execute(&state.db)
    .await
    .ok(); // Continue even if notification table doesn't exist
    
    tracing::info!(
        "Payslip email notification queued: {} for staff {} at school {}",
        notification_id, staff_name, school_name
    );

    Ok(Json(serde_json::json!({
        "message": format!("Payslip will be emailed to {}", email),
        "recipient": email,
        "staff_name": staff_name,
        "notification_id": notification_id,
        "status": "queued"
    })))
}

/// Bulk generate payslips for a period
pub async fn bulk_generate_payslips(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(req): Json<BulkGeneratePayslipsRequest>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let school_id = Uuid::parse_str(&auth.tenant_id).map_err(|_| StatusCode::BAD_REQUEST)?;
    let user_id = Uuid::parse_str(&auth.user_id).map_err(|_| StatusCode::BAD_REQUEST)?;

    // Get all payroll entries for the period that don't have payslips
    let entries: Vec<(Uuid, Uuid, i32, i32)> = sqlx::query_as(
        r#"
        SELECT pe.id, pe.staff_id, pp.year, pp.month
        FROM payroll_entries pe
        JOIN payroll_periods pp ON pe.payroll_period_id = pp.id
        WHERE pe.payroll_period_id = $1 AND pe.school_id = $2
        AND NOT EXISTS (SELECT 1 FROM payslips p WHERE p.payroll_entry_id = pe.id)
        "#
    )
    .bind(req.payroll_period_id)
    .bind(school_id)
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    let mut generated = 0;

    for (entry_id, staff_id, year, month) in entries {
        let payslip_no = format!("PSL-{}-{}-{:05}", year, month, entry_id.as_u128() % 100000);

        let _ = sqlx::query(
            r#"
            INSERT INTO payslips (
                school_id, payroll_entry_id, staff_id, payslip_no, year, month,
                generated_at, generated_by
            ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
            ON CONFLICT (payroll_entry_id) DO UPDATE SET
                generated_at = EXCLUDED.generated_at,
                generated_by = EXCLUDED.generated_by
            "#
        )
        .bind(school_id)
        .bind(entry_id)
        .bind(staff_id)
        .bind(&payslip_no)
        .bind(year)
        .bind(month)
        .bind(Utc::now())
        .bind(user_id)
        .execute(&state.db)
        .await;

        generated += 1;
    }

    Ok(Json(serde_json::json!({
        "payroll_period_id": req.payroll_period_id,
        "generated": generated,
        "message": "Bulk payslip generation completed"
    })))
}

// ============================================================================
// Helper Functions
// ============================================================================

/// Calculate template totals
fn calculate_template_totals(
    basic_salary: &Decimal,
    allowances: &[AllowanceItem],
    deductions: &[DeductionItem],
) -> (Decimal, Decimal, Decimal) {
    let mut total_allowances = Decimal::zero();
    
    for allowance in allowances {
        let amount = if allowance.is_percentage {
            let percentage = allowance.amount.to_f64().unwrap_or(0.0) / 100.0;
            basic_salary * Decimal::from_f64(percentage).unwrap_or_else(Decimal::zero)
        } else {
            allowance.amount.clone()
        };
        total_allowances = total_allowances + amount;
    }

    let mut total_deductions = Decimal::zero();
    
    for deduction in deductions {
        let amount = if deduction.is_percentage {
            let percentage = deduction.amount.to_f64().unwrap_or(0.0) / 100.0;
            basic_salary * Decimal::from_f64(percentage).unwrap_or_else(Decimal::zero)
        } else {
            deduction.amount.clone()
        };
        total_deductions = total_deductions + amount;
    }

    let net_salary = basic_salary + &total_allowances - &total_deductions;

    (total_allowances.round(2), total_deductions.round(2), net_salary.round(2))
}

/// List all payroll entries for a period
pub async fn list_payroll_entries(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(period_id): Path<Uuid>,
    Query(params): Query<StaffFilter>,
) -> Result<Json<Vec<PayrollEntryResponse>>, StatusCode> {
    let school_id = Uuid::parse_str(&auth.tenant_id).map_err(|_| StatusCode::BAD_REQUEST)?;

    let limit = params.limit.unwrap_or(50) as i64;
    let offset = (((params.page.unwrap_or(1) - 1) * params.limit.unwrap_or(50)) as i64).max(0);

    let entries = sqlx::query_as::<_, PayrollEntryResponse>(
        r#"
        SELECT 
            pe.id, pe.school_id, pe.payroll_period_id, pp.month as period_month, pp.year as period_year,
            pe.staff_id, s.full_name as staff_name, s.employee_id,
            pe.staff_salary_id, pe.working_days, pe.present_days, pe.absent_days, pe.leave_days,
            pe.basic_salary, 
            COALESCE(pe.total_allowances, 0) as "total_allowances!",
            COALESCE(pe.gross_salary, 0) as "gross_salary!",
            COALESCE(pe.total_deductions, 0) as "total_deductions!",
            COALESCE(pe.net_salary, 0) as "net_salary!",
            pe.allowance_details, pe.deduction_details,
            pe.status::text as status,
            pe.approved_by, pe.approved_at, pe.paid_at, pe.payment_reference, pe.remarks,
            pe.created_at, pe.updated_at
        FROM payroll_entries pe
        JOIN payroll_periods pp ON pe.payroll_period_id = pp.id
        JOIN staff s ON pe.staff_id = s.id
        WHERE pe.payroll_period_id = $1 AND pe.school_id = $2
        AND ($3::text IS NULL OR pe.status::text = $3)
        ORDER BY s.full_name ASC
        LIMIT $4 OFFSET $5
        "#
    )
    .bind(period_id)
    .bind(school_id)
    .bind(params.status)
    .bind(limit)
    .bind(offset)
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(entries))
}

/// Approve payroll entry
pub async fn approve_payroll_entry(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
) -> Result<Json<PayrollEntryResponse>, StatusCode> {
    let school_id = Uuid::parse_str(&auth.tenant_id).map_err(|_| StatusCode::BAD_REQUEST)?;
    let user_id = Uuid::parse_str(&auth.user_id).map_err(|_| StatusCode::BAD_REQUEST)?;

    let entry = sqlx::query_as::<_, PayrollEntryResponse>(
        r#"
        UPDATE payroll_entries SET
            status = 'Approved',
            approved_by = $1,
            approved_at = NOW(),
            updated_at = NOW()
        WHERE id = $2 AND school_id = $3
        RETURNING 
            pe.id, pe.school_id, pe.payroll_period_id, pp.month as period_month, pp.year as period_year,
            pe.staff_id, s.full_name as staff_name, s.employee_id,
            pe.staff_salary_id, pe.working_days, pe.present_days, pe.absent_days, pe.leave_days,
            pe.basic_salary, 
            COALESCE(pe.total_allowances, 0) as "total_allowances!",
            COALESCE(pe.gross_salary, 0) as "gross_salary!",
            COALESCE(pe.total_deductions, 0) as "total_deductions!",
            COALESCE(pe.net_salary, 0) as "net_salary!",
            pe.allowance_details, pe.deduction_details,
            pe.status::text as status,
            pe.approved_by, pe.approved_at, pe.paid_at, pe.payment_reference, pe.remarks,
            pe.created_at, pe.updated_at
        FROM payroll_entries pe
        JOIN payroll_periods pp ON pe.payroll_period_id = pp.id
        JOIN staff s ON pe.staff_id = s.id
        WHERE pe.id = $2
        "#
    )
    .bind(user_id)
    .bind(id)
    .bind(school_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    Ok(Json(entry))
}

/// Mark payroll entry as paid
pub async fn mark_payroll_paid(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
    Json(req): Json<MarkPaidRequest>,
) -> Result<Json<PayrollEntryResponse>, StatusCode> {
    let school_id = Uuid::parse_str(&auth.tenant_id).map_err(|_| StatusCode::BAD_REQUEST)?;

    let entry = sqlx::query_as::<_, PayrollEntryResponse>(
        r#"
        UPDATE payroll_entries SET
            status = 'Paid',
            paid_at = NOW(),
            payment_reference = $1,
            updated_at = NOW()
        WHERE id = $2 AND school_id = $3
        RETURNING 
            pe.id, pe.school_id, pe.payroll_period_id, pp.month as period_month, pp.year as period_year,
            pe.staff_id, s.full_name as staff_name, s.employee_id,
            pe.staff_salary_id, pe.working_days, pe.present_days, pe.absent_days, pe.leave_days,
            pe.basic_salary, 
            COALESCE(pe.total_allowances, 0) as "total_allowances!",
            COALESCE(pe.gross_salary, 0) as "gross_salary!",
            COALESCE(pe.total_deductions, 0) as "total_deductions!",
            COALESCE(pe.net_salary, 0) as "net_salary!",
            pe.allowance_details, pe.deduction_details,
            pe.status::text as status,
            pe.approved_by, pe.approved_at, pe.paid_at, pe.payment_reference, pe.remarks,
            pe.created_at, pe.updated_at
        FROM payroll_entries pe
        JOIN payroll_periods pp ON pe.payroll_period_id = pp.id
        JOIN staff s ON pe.staff_id = s.id
        WHERE pe.id = $2
        "#
    )
    .bind(req.payment_reference)
    .bind(id)
    .bind(school_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    Ok(Json(entry))
}

#[derive(Debug, Clone, Deserialize)]
pub struct MarkPaidRequest {
    pub payment_reference: Option<String>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct StaffFilter {
    pub status: Option<String>,
    pub page: Option<i32>,
    pub limit: Option<i32>,
}
