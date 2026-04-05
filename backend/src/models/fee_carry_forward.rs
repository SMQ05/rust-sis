use serde::{Deserialize, Serialize};
use sqlx::FromRow;
use uuid::Uuid;
use chrono::{NaiveDate, NaiveDateTime};
use bigdecimal::BigDecimal as Decimal;

#[derive(Debug, Serialize, Deserialize, FromRow, Clone)]
pub struct FeeCarryForward {
    pub id: Uuid,
    pub school_id: Uuid,
    pub student_id: Uuid,
    pub from_academic_year_id: Uuid,
    pub to_academic_year_id: Uuid,
    pub total_carry_forward_amount: Decimal,
    pub status: String,
    pub waived_amount: Decimal,
    pub waived_by: Option<Uuid>,
    pub waived_at: Option<NaiveDateTime>,
    pub waive_reason: Option<String>,
    pub notes: Option<String>,
    pub created_by: Uuid,
    pub created_at: NaiveDateTime,
    pub updated_at: NaiveDateTime,
}

#[derive(Debug, Serialize, Deserialize, FromRow, Clone)]
pub struct FeeCarryForwardDetail {
    pub id: Uuid,
    pub school_id: Uuid,
    pub carry_forward_id: Uuid,
    pub original_fee_installment_id: Option<Uuid>,
    pub fee_type_id: Option<Uuid>,
    pub amount: Decimal,
    pub paid_amount: Decimal,
    pub balance_amount: Decimal,
    pub status: String,
    pub notes: Option<String>,
    pub created_at: NaiveDateTime,
    pub updated_at: NaiveDateTime,
}

#[derive(Debug, Serialize, Deserialize, FromRow, Clone)]
pub struct FeeFine {
    pub id: Uuid,
    pub school_id: Uuid,
    pub academic_year_id: Uuid,
    pub fee_installment_id: Uuid,
    pub fee_collection_id: Option<Uuid>,
    pub fine_type: String,
    pub fine_amount: Decimal,
    pub days_late: Option<i32>,
    pub fine_rate: Option<Decimal>,
    pub status: String,
    pub paid_amount: Decimal,
    pub paid_at: Option<NaiveDateTime>,
    pub waived_amount: Decimal,
    pub waived_by: Option<Uuid>,
    pub waived_at: Option<NaiveDateTime>,
    pub waive_reason: Option<String>,
    pub remarks: Option<String>,
    pub created_by: Uuid,
    pub created_at: NaiveDateTime,
    pub updated_at: NaiveDateTime,
}

// Request DTOs
#[derive(Debug, Deserialize)]
pub struct CreateFeeCarryForwardRequest {
    pub student_id: Uuid,
    pub from_academic_year_id: Uuid,
    pub to_academic_year_id: Uuid,
    pub notes: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct WaiveFeeCarryForwardRequest {
    pub waive_amount: Decimal,
    pub waive_reason: String,
}

#[derive(Debug, Deserialize)]
pub struct CreateFeeFineRequest {
    pub fee_installment_id: Uuid,
    pub fine_type: String,
    pub fine_amount: Decimal,
    pub days_late: Option<i32>,
    pub fine_rate: Option<Decimal>,
    pub remarks: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct WaiveFeeFineRequest {
    pub waive_amount: Decimal,
    pub waive_reason: String,
}

// Response DTOs
#[derive(Debug, Serialize)]
pub struct FeeCarryForwardResponse {
    pub id: Uuid,
    pub student_id: Uuid,
    pub student_name: String,
    pub admission_number: String,
    pub from_academic_year_id: Uuid,
    pub from_academic_year_name: String,
    pub to_academic_year_id: Uuid,
    pub to_academic_year_name: String,
    pub total_carry_forward_amount: Decimal,
    pub status: String,
    pub waived_amount: Decimal,
    pub created_at: NaiveDateTime,
}

#[derive(Debug, Serialize)]
pub struct FeeFineResponse {
    pub id: Uuid,
    pub student_id: Uuid,
    pub student_name: String,
    pub admission_number: String,
    pub academic_year_id: Uuid,
    pub academic_year_name: String,
    pub fee_type_id: Uuid,
    pub fee_type_name: String,
    pub fine_type: String,
    pub fine_amount: Decimal,
    pub days_late: Option<i32>,
    pub status: String,
    pub paid_amount: Decimal,
    pub created_at: NaiveDateTime,
}

#[derive(Debug, Serialize)]
pub struct FeeFineSummary {
    pub total_fines: Decimal,
    pub total_paid: Decimal,
    pub total_waived: Decimal,
    pub total_pending: Decimal,
    pub breakdown: serde_json::Value,
}
