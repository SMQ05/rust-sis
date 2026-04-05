//! Fee Management Models
use crate::models::Decimal;

use chrono::{DateTime, Utc, NaiveDate};
use serde::{Deserialize, Serialize};
use sqlx::FromRow;
use uuid::Uuid;


// ============================================================================
// Fee Groups
// ============================================================================

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct FeeGroup {
    pub id: Uuid,
    pub school_id: Uuid,
    pub name: String,
    pub code: String,
    pub description: Option<String>,
    pub display_order: i32,
    pub is_active: bool,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct CreateFeeGroupRequest {
    pub name: String,
    pub code: String,
    pub description: Option<String>,
    pub display_order: Option<i32>,
}

// ============================================================================
// Fee Types
// ============================================================================

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct FeeType {
    pub id: Uuid,
    pub school_id: Uuid,
    pub fee_group_id: Option<Uuid>,
    pub name: String,
    pub code: String,
    pub description: Option<String>,
    pub fee_type: FeeCalculationType,
    pub amount: Decimal,
    pub percentage_of: Option<String>,
    pub percentage_value: Option<Decimal>,
    pub recurrence: Option<String>,
    pub due_day: Option<i32>,
    pub is_mandatory: bool,
    pub applicable_to: Option<String>,
    pub display_order: i32,
    pub is_active: bool,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize, Deserialize, sqlx::Type)]
#[sqlx(type_name = "VARCHAR", rename_all = "snake_case")]
#[serde(rename_all = "snake_case")]
pub enum FeeCalculationType {
    Fixed,
    Variable,
    Percentage,
}

#[derive(Debug, Clone, Deserialize)]
pub struct CreateFeeTypeRequest {
    pub name: String,
    pub code: String,
    pub description: Option<String>,
    pub fee_group_id: Option<Uuid>,
    pub fee_type: FeeCalculationType,
    pub amount: Option<Decimal>,
    pub recurrence: Option<String>,
    pub due_day: Option<i32>,
    pub is_mandatory: Option<bool>,
}

// ============================================================================
// Fee Master
// ============================================================================

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct FeeMaster {
    pub id: Uuid,
    pub school_id: Uuid,
    pub fee_type_id: Uuid,
    pub academic_year_id: Option<Uuid>,
    pub class_id: Option<Uuid>,
    pub section_id: Option<Uuid>,
    pub amount: Option<Decimal>,
    pub effective_from: Option<NaiveDate>,
    pub effective_to: Option<NaiveDate>,
    pub is_active: bool,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

// ============================================================================
// Student Fees
// ============================================================================

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct StudentFee {
    pub id: Uuid,
    pub school_id: Uuid,
    pub student_id: Uuid,
    pub fee_type_id: Uuid,
    pub academic_year_id: Option<Uuid>,
    pub amount: Decimal,
    pub paid_amount: Decimal,
    pub due_amount: Option<Decimal>,
    pub due_date: NaiveDate,
    pub status: FeeStatus,
    pub fee_month: Option<i32>,
    pub fee_year: Option<i32>,
    pub remarks: Option<String>,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize, Deserialize, sqlx::Type)]
#[sqlx(type_name = "VARCHAR", rename_all = "snake_case")]
#[serde(rename_all = "snake_case")]
pub enum FeeStatus {
    Unpaid,
    Partial,
    Paid,
    Waived,
    Cancelled,
}

// ============================================================================
// Fee Collections
// ============================================================================

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct FeeCollection {
    pub id: Uuid,
    pub school_id: Uuid,
    pub receipt_no: String,
    pub student_id: Uuid,
    pub payment_date: NaiveDate,
    pub payment_mode: Option<String>,
    pub total_amount: Decimal,
    pub bank_name: Option<String>,
    pub cheque_no: Option<String>,
    pub cheque_date: Option<NaiveDate>,
    pub transaction_id: Option<String>,
    pub gateway_name: Option<String>,
    pub collected_by: Option<Uuid>,
    pub remarks: Option<String>,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct FeeCollectionDetail {
    pub id: Uuid,
    pub collection_id: Uuid,
    pub student_fee_id: Uuid,
    pub amount: Decimal,
    pub created_at: DateTime<Utc>,
}

// ============================================================================
// Fee Discounts
// ============================================================================

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct FeeDiscount {
    pub id: Uuid,
    pub school_id: Uuid,
    pub name: String,
    pub code: String,
    pub description: Option<String>,
    pub discount_type: DiscountType,
    pub percentage: Option<Decimal>,
    pub amount: Option<Decimal>,
    pub sibling_number: Option<i32>,
    pub is_active: bool,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize, Deserialize, sqlx::Type)]
#[sqlx(type_name = "VARCHAR", rename_all = "snake_case")]
#[serde(rename_all = "snake_case")]
pub enum DiscountType {
    Percentage,
    FixedAmount,
    Sibling,
    StaffChild,
    Scholarship,
}

// ============================================================================
// Bank Payments
// ============================================================================

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct BankPayment {
    pub id: Uuid,
    pub school_id: Uuid,
    pub student_id: Uuid,
    pub bank_name: String,
    pub branch_name: Option<String>,
    pub account_no: Option<String>,
    pub deposit_date: NaiveDate,
    pub deposit_slip_no: Option<String>,
    pub amount: Decimal,
    pub slip_image_url: Option<String>,
    pub status: BankPaymentStatus,
    pub verified_by: Option<Uuid>,
    pub verified_at: Option<DateTime<Utc>>,
    pub rejection_reason: Option<String>,
    pub collection_id: Option<Uuid>,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize, Deserialize, sqlx::Type)]
#[sqlx(type_name = "VARCHAR", rename_all = "snake_case")]
#[serde(rename_all = "snake_case")]
pub enum BankPaymentStatus {
    Pending,
    Verified,
    Rejected,
}
