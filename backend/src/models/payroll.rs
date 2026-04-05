//! Payroll and Leave Management Models
use crate::models::Decimal;

use chrono::{DateTime, Utc, NaiveDate};
use serde::{Deserialize, Serialize};
use sqlx::FromRow;
use uuid::Uuid;


// ============================================================================
// Leave Types
// ============================================================================

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct LeaveType {
    pub id: Uuid,
    pub school_id: Uuid,
    pub name: String,
    pub code: String,
    pub description: Option<String>,
    pub category: LeaveCategory,
    pub days_per_year: i32,
    pub is_carry_forward_allowed: bool,
    pub max_carry_forward_days: i32,
    pub applicable_gender: Option<String>,
    pub requires_approval: bool,
    pub document_required: bool,
    pub document_description: Option<String>,
    pub display_order: i32,
    pub is_active: bool,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize, Deserialize, sqlx::Type)]
#[sqlx(type_name = "VARCHAR", rename_all = "snake_case")]
#[serde(rename_all = "snake_case")]
pub enum LeaveCategory {
    Paid,
    Unpaid,
    Sick,
    Casual,
    Annual,
    Maternity,
    Paternity,
    Bereavement,
    Study,
    Other,
}

// ============================================================================
// Leave Allocations
// ============================================================================

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct LeaveAllocation {
    pub id: Uuid,
    pub school_id: Uuid,
    pub staff_id: Uuid,
    pub leave_type_id: Uuid,
    pub academic_year_id: Option<Uuid>,
    pub allocated_days: i32,
    pub used_days: i32,
    pub carried_forward_days: i32,
    pub remaining_days: Option<i32>,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

// ============================================================================
// Leave Applications
// ============================================================================

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct LeaveApplication {
    pub id: Uuid,
    pub school_id: Uuid,
    pub staff_id: Uuid,
    pub leave_type_id: Uuid,
    pub application_no: String,
    pub start_date: NaiveDate,
    pub end_date: NaiveDate,
    pub days_requested: i32,
    pub reason: String,
    pub document_url: Option<String>,
    pub status: LeaveStatus,
    pub applied_at: Option<DateTime<Utc>>,
    pub applied_by: Option<Uuid>,
    pub approved_by: Option<Uuid>,
    pub approved_at: Option<DateTime<Utc>>,
    pub approval_remarks: Option<String>,
    pub rejected_by: Option<Uuid>,
    pub rejected_at: Option<DateTime<Utc>>,
    pub rejection_reason: Option<String>,
    pub is_half_day: bool,
    pub half_day_type: Option<String>,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize, Deserialize, sqlx::Type)]
#[sqlx(type_name = "VARCHAR", rename_all = "snake_case")]
#[serde(rename_all = "snake_case")]
pub enum LeaveStatus {
    Pending,
    Approved,
    Rejected,
    Cancelled,
}

// ============================================================================
// Salary Templates
// ============================================================================

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct SalaryTemplate {
    pub id: Uuid,
    pub school_id: Uuid,
    pub name: String,
    pub code: String,
    pub description: Option<String>,
    pub basic_salary: Decimal,
    pub allowances: serde_json::Value,
    pub deductions: serde_json::Value,
    pub total_allowances: Option<Decimal>,
    pub total_deductions: Option<Decimal>,
    pub net_salary: Option<Decimal>,
    pub is_active: bool,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

// ============================================================================
// Staff Salaries
// ============================================================================

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct StaffSalary {
    pub id: Uuid,
    pub school_id: Uuid,
    pub staff_id: Uuid,
    pub salary_template_id: Option<Uuid>,
    pub basic_salary: Option<Decimal>,
    pub allowances: serde_json::Value,
    pub deductions: serde_json::Value,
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

// ============================================================================
// Payroll Periods
// ============================================================================

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct PayrollPeriod {
    pub id: Uuid,
    pub school_id: Uuid,
    pub year: i32,
    pub month: i32,
    pub start_date: NaiveDate,
    pub end_date: NaiveDate,
    pub pay_date: Option<NaiveDate>,
    pub status: PayrollPeriodStatus,
    pub working_days: i32,
    pub remarks: Option<String>,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize, Deserialize, sqlx::Type)]
#[sqlx(type_name = "VARCHAR", rename_all = "snake_case")]
#[serde(rename_all = "snake_case")]
pub enum PayrollPeriodStatus {
    Draft,
    Processing,
    Completed,
    Closed,
}

// ============================================================================
// Payroll Entries
// ============================================================================

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct PayrollEntry {
    pub id: Uuid,
    pub school_id: Uuid,
    pub payroll_period_id: Uuid,
    pub staff_id: Uuid,
    pub staff_salary_id: Option<Uuid>,
    pub working_days: i32,
    pub present_days: i32,
    pub absent_days: i32,
    pub leave_days: i32,
    pub basic_salary: Decimal,
    pub total_allowances: Option<Decimal>,
    pub gross_salary: Option<Decimal>,
    pub total_deductions: Option<Decimal>,
    pub net_salary: Option<Decimal>,
    pub allowance_details: serde_json::Value,
    pub deduction_details: serde_json::Value,
    pub status: PayrollEntryStatus,
    pub approved_by: Option<Uuid>,
    pub approved_at: Option<DateTime<Utc>>,
    pub paid_at: Option<DateTime<Utc>>,
    pub payment_reference: Option<String>,
    pub remarks: Option<String>,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize, Deserialize, sqlx::Type)]
#[sqlx(type_name = "VARCHAR", rename_all = "snake_case")]
#[serde(rename_all = "snake_case")]
pub enum PayrollEntryStatus {
    Draft,
    Approved,
    Paid,
    Hold,
}

// ============================================================================
// Payslips
// ============================================================================

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct Payslip {
    pub id: Uuid,
    pub school_id: Uuid,
    pub payroll_entry_id: Uuid,
    pub staff_id: Uuid,
    pub payslip_no: String,
    pub year: i32,
    pub month: i32,
    pub file_url: Option<String>,
    pub file_name: Option<String>,
    pub generated_at: Option<DateTime<Utc>>,
    pub generated_by: Option<Uuid>,
    pub viewed_at: Option<DateTime<Utc>>,
    pub downloaded_at: Option<DateTime<Utc>>,
    pub created_at: DateTime<Utc>,
}

// ============================================================================
// Staff Documents
// ============================================================================

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct StaffDocument {
    pub id: Uuid,
    pub school_id: Uuid,
    pub staff_id: Uuid,
    pub document_type: String,
    pub title: String,
    pub description: Option<String>,
    pub file_url: String,
    pub file_name: Option<String>,
    pub file_size: Option<i32>,
    pub file_type: Option<String>,
    pub is_verified: bool,
    pub verified_by: Option<Uuid>,
    pub verified_at: Option<DateTime<Utc>>,
    pub expiry_date: Option<NaiveDate>,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}
