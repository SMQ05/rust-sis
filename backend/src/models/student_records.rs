//! Student Documents, Categories, Groups, and Academic History Models
use crate::models::Decimal;

use chrono::{DateTime, Utc, NaiveDate};
use serde::{Deserialize, Serialize};
use sqlx::FromRow;
use uuid::Uuid;


// ============================================================================
// Student Categories
// ============================================================================

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct StudentCategory {
    pub id: Uuid,
    pub school_id: Uuid,
    pub name: String,
    pub code: String,
    pub description: Option<String>,
    pub category_type: CategoryType,
    pub discount_percentage: Option<Decimal>,
    pub display_order: i32,
    pub is_active: bool,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize, Deserialize, sqlx::Type)]
#[sqlx(type_name = "VARCHAR", rename_all = "snake_case")]
#[serde(rename_all = "snake_case")]
pub enum CategoryType {
    Regular,
    Scholarship,
    Transfer,
    Foreign,
    Sports,
    StaffChild,
    Other,
}

// ============================================================================
// Student Groups
// ============================================================================

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct StudentGroup {
    pub id: Uuid,
    pub school_id: Uuid,
    pub name: String,
    pub code: String,
    pub description: Option<String>,
    pub group_type: GroupType,
    pub leader_id: Option<Uuid>,
    pub in_charge_id: Option<Uuid>,
    pub is_active: bool,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize, Deserialize, sqlx::Type)]
#[sqlx(type_name = "VARCHAR", rename_all = "snake_case")]
#[serde(rename_all = "snake_case")]
pub enum GroupType {
    Academic,
    Project,
    Sports,
    Cultural,
    House,
    Other,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct StudentGroupMember {
    pub id: Uuid,
    pub group_id: Uuid,
    pub student_id: Uuid,
    pub joined_at: DateTime<Utc>,
}

// ============================================================================
// Student Documents
// ============================================================================

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct StudentDocument {
    pub id: Uuid,
    pub school_id: Uuid,
    pub student_id: Uuid,
    pub document_type: String,
    pub title: String,
    pub description: Option<String>,
    pub file_url: String,
    pub file_name: Option<String>,
    pub file_size: Option<i32>,
    pub file_type: Option<String>,
    pub certificate_no: Option<String>,
    pub issued_by: Option<String>,
    pub issued_date: Option<NaiveDate>,
    pub is_verified: bool,
    pub verified_by: Option<Uuid>,
    pub verified_at: Option<DateTime<Utc>>,
    pub valid_until: Option<NaiveDate>,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

// ============================================================================
// Student Promotions/Transfers
// ============================================================================

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct StudentPromotion {
    pub id: Uuid,
    pub school_id: Uuid,
    pub student_id: Uuid,
    pub from_academic_year_id: Option<Uuid>,
    pub from_class_id: Option<Uuid>,
    pub from_section_id: Option<Uuid>,
    pub to_academic_year_id: Option<Uuid>,
    pub to_class_id: Option<Uuid>,
    pub to_section_id: Option<Uuid>,
    pub promotion_type: PromotionType,
    pub result: Option<String>,
    pub cgpa: Option<Decimal>,
    pub percentage: Option<Decimal>,
    pub rank: Option<i32>,
    pub from_school_name: Option<String>,
    pub to_school_name: Option<String>,
    pub transfer_certificate_no: Option<String>,
    pub effective_date: NaiveDate,
    pub approved_by: Option<Uuid>,
    pub approval_date: Option<NaiveDate>,
    pub remarks: Option<String>,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize, Deserialize, sqlx::Type)]
#[sqlx(type_name = "VARCHAR", rename_all = "snake_case")]
#[serde(rename_all = "snake_case")]
pub enum PromotionType {
    Promotion,
    Detained,
    TransferIn,
    TransferOut,
    Withdrawal,
}

// ============================================================================
// Student Timeline
// ============================================================================

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct StudentTimeline {
    pub id: Uuid,
    pub school_id: Uuid,
    pub student_id: Uuid,
    pub event_type: String,
    pub event_date: NaiveDate,
    pub title: String,
    pub description: Option<String>,
    pub related_id: Option<Uuid>,
    pub related_type: Option<String>,
    pub created_by: Option<Uuid>,
    pub created_at: DateTime<Utc>,
}

// ============================================================================
// Student ID Cards
// ============================================================================

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct StudentIdCard {
    pub id: Uuid,
    pub school_id: Uuid,
    pub student_id: Uuid,
    pub academic_year_id: Option<Uuid>,
    pub card_no: String,
    pub valid_from: Option<NaiveDate>,
    pub valid_until: Option<NaiveDate>,
    pub card_photo_url: Option<String>,
    pub card_pdf_url: Option<String>,
    pub status: IdCardStatus,
    pub replaced_by: Option<Uuid>,
    pub generated_at: Option<DateTime<Utc>>,
    pub generated_by: Option<Uuid>,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize, Deserialize, sqlx::Type)]
#[sqlx(type_name = "VARCHAR", rename_all = "snake_case")]
#[serde(rename_all = "snake_case")]
pub enum IdCardStatus {
    Active,
    Expired,
    Lost,
    Replaced,
}

// ============================================================================
// Student Certificates
// ============================================================================

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct StudentCertificate {
    pub id: Uuid,
    pub school_id: Uuid,
    pub student_id: Uuid,
    pub certificate_type: String,
    pub certificate_no: String,
    pub title: Option<String>,
    pub description: Option<String>,
    pub academic_year_id: Option<Uuid>,
    pub class_id: Option<Uuid>,
    pub file_url: Option<String>,
    pub file_name: Option<String>,
    pub issued_date: Option<NaiveDate>,
    pub generated_by: Option<Uuid>,
    pub generated_at: Option<DateTime<Utc>>,
    pub signed_by: Option<Uuid>,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}
