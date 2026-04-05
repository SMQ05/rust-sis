//! Phase 5 Complete Module Models - Part 2
//! Inventory & Asset Management, Front Office, Alumni, Health Records, Certificates & ID Cards

use chrono::{DateTime, Utc, NaiveDate};
use serde::{Deserialize, Serialize};
use sqlx::FromRow;
use uuid::Uuid;

use crate::models::Decimal;

// ==================== INVENTORY & ASSET MANAGEMENT ====================

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct InventoryCategory {
    pub id: Uuid,
    pub name: String,
    pub description: Option<String>,
    pub parent_category_id: Option<Uuid>,
    pub is_active: bool,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct InventorySupplier {
    pub id: Uuid,
    pub supplier_code: String,
    pub name: String,
    pub contact_person: Option<String>,
    pub email: Option<String>,
    pub phone: Option<String>,
    pub address: Option<String>,
    pub tax_id: Option<String>,
    pub payment_terms: Option<String>,
    pub is_active: bool,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct InventoryItem {
    pub id: Uuid,
    pub category_id: Uuid,
    pub item_code: String,
    pub item_name: String,
    pub description: Option<String>,
    pub unit_of_measure: String,
    pub reorder_level: i32,
    pub reorder_quantity: i32,
    pub unit_price: Decimal,
    pub supplier_id: Option<Uuid>,
    pub barcode: Option<String>,
    pub specifications: serde_json::Value,
    pub is_active: bool,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct InventoryStock {
    pub id: Uuid,
    pub item_id: Uuid,
    pub quantity_on_hand: i32,
    pub quantity_reserved: i32,
    pub quantity_available: i32,
    pub warehouse_location: Option<String>,
    pub last_counted_at: Option<DateTime<Utc>>,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct InventoryTransaction {
    pub id: Uuid,
    pub item_id: Uuid,
    pub transaction_type: String,
    pub quantity: i32,
    pub reference_type: Option<String>,
    pub reference_id: Option<Uuid>,
    pub notes: Option<String>,
    pub performed_by: Uuid,
    pub created_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct InventoryPurchaseOrder {
    pub id: Uuid,
    pub po_number: String,
    pub supplier_id: Uuid,
    pub order_date: NaiveDate,
    pub expected_delivery: Option<NaiveDate>,
    pub total_amount: Decimal,
    pub status: String,
    pub approved_by: Option<Uuid>,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct InventoryPoItem {
    pub id: Uuid,
    pub po_id: Uuid,
    pub item_id: Uuid,
    pub quantity: i32,
    pub unit_price: Decimal,
    pub received_quantity: i32,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct InventoryStockAdjustment {
    pub id: Uuid,
    pub item_id: Uuid,
    pub adjustment_type: String,
    pub quantity: i32,
    pub reason: String,
    pub approved_by: Option<Uuid>,
    pub adjustment_date: NaiveDate,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct AssetRegister {
    pub id: Uuid,
    pub asset_tag: String,
    pub item_id: Option<Uuid>,
    pub acquisition_date: NaiveDate,
    pub acquisition_cost: Decimal,
    pub depreciation_method: Option<String>,
    pub useful_life_years: Option<i32>,
    pub salvage_value: Decimal,
    pub current_value: Decimal,
    pub location: Option<String>,
    pub custodian_id: Option<Uuid>,
    pub status: String,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

// ==================== FRONT OFFICE ====================

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct FrontOfficeEnquiry {
    pub id: i64,
    pub enquiry_number: String,
    pub enquiry_date: NaiveDate,
    pub source: String,
    pub student_name: String,
    pub parent_name: Option<String>,
    pub contact_number: Option<String>,
    pub email: Option<String>,
    pub address: Option<String>,
    pub interested_class_id: Option<i64>,
    pub interested_academic_year_id: Option<i64>,
    pub previous_school: Option<String>,
    pub enquiry_details: Option<String>,
    pub follow_up_date: Option<NaiveDate>,
    pub assigned_to: Option<i64>,
    pub status: String,
    pub converted_to_student_id: Option<i64>,
    pub remarks: Option<String>,
    pub created_at: Option<DateTime<Utc>>,
    pub updated_at: Option<DateTime<Utc>>,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct FrontOfficeComplaint {
    pub id: i64,
    pub complaint_number: String,
    pub complaint_date: NaiveDate,
    pub complainant_type: String,
    pub complainant_name: String,
    pub contact_number: Option<String>,
    pub email: Option<String>,
    pub category: String,
    pub description: String,
    pub priority: String,
    pub assigned_to: Option<i64>,
    pub status: String,
    pub resolution: Option<String>,
    pub resolved_at: Option<DateTime<Utc>>,
    pub created_by: Option<i64>,
    pub created_at: Option<DateTime<Utc>>,
    pub updated_at: Option<DateTime<Utc>>,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct FrontOfficeVisitorPass {
    pub id: i64,
    pub pass_number: String,
    pub visitor_name: String,
    pub visitor_type: String,
    pub contact_number: Option<String>,
    pub id_proof_type: Option<String>,
    pub id_proof_number: Option<String>,
    pub whom_to_meet: Option<String>,
    pub purpose: String,
    pub entry_time: DateTime<Utc>,
    pub exit_time: Option<DateTime<Utc>>,
    pub vehicle_number: Option<String>,
    pub belongings: Option<String>,
    pub photo_url: Option<String>,
    pub issued_by: Option<i64>,
    pub created_at: Option<DateTime<Utc>>,
    pub updated_at: Option<DateTime<Utc>>,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct FrontOfficeCall {
    pub id: i64,
    pub call_date: NaiveDate,
    pub call_type: String,
    pub caller_name: Option<String>,
    pub caller_number: Option<String>,
    pub related_to: String,
    pub related_id: Option<i64>,
    pub subject: Option<String>,
    pub notes: Option<String>,
    pub follow_up_required: Option<bool>,
    pub follow_up_date: Option<NaiveDate>,
    pub handled_by: Option<i64>,
    pub duration_minutes: Option<i32>,
    pub created_at: Option<DateTime<Utc>>,
    pub updated_at: Option<DateTime<Utc>>,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct FrontOfficePostalRecord {
    pub id: i64,
    pub record_type: String,
    pub record_date: NaiveDate,
    pub sender_name: String,
    pub recipient_name: String,
    pub subject: Option<String>,
    pub reference_number: Option<String>,
    pub dispatch_mode: Option<String>,
    pub tracking_number: Option<String>,
    pub contents_description: Option<String>,
    pub handled_by: Option<i64>,
    pub created_at: Option<DateTime<Utc>>,
    pub updated_at: Option<DateTime<Utc>>,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct FrontOfficeSettings {
    pub id: i64,
    pub enquiry_auto_number: Option<bool>,
    pub enquiry_number_prefix: Option<String>,
    pub enquiry_number_start: Option<i32>,
    pub visitor_pass_prefix: Option<String>,
    pub visitor_pass_start: Option<i32>,
    pub complaint_auto_number: Option<bool>,
    pub complaint_number_prefix: Option<String>,
    pub complaint_number_start: Option<i32>,
    pub default_follow_up_days: Option<i32>,
    pub default_enquiry_status: Option<String>,
    pub default_complaint_priority: Option<String>,
    pub organization_name: Option<String>,
    pub organization_address: Option<String>,
    pub organization_contact: Option<String>,
    pub organization_email: Option<String>,
    pub created_at: Option<DateTime<Utc>>,
    pub updated_at: Option<DateTime<Utc>>,
}

// ==================== ALUMNI ====================

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct AlumniProfile {
    pub id: Uuid,
    pub school_id: Uuid,
    pub former_student_id: Uuid,
    pub graduation_year: i32,
    pub graduation_class_id: Option<Uuid>,
    pub current_occupation: Option<String>,
    pub company_name: Option<String>,
    pub job_title: Option<String>,
    pub work_location: Option<String>,
    pub linkedin_url: Option<String>,
    pub email: Option<String>,
    pub phone: Option<String>,
    pub address: Option<String>,
    pub bio: Option<String>,
    pub achievements: serde_json::Value,
    pub is_active: Option<bool>,
    pub profile_visibility: Option<String>,
    pub created_at: Option<DateTime<Utc>>,
    pub updated_at: Option<DateTime<Utc>>,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct AlumniEvent {
    pub id: Uuid,
    pub school_id: Uuid,
    pub event_name: String,
    pub event_type: String,
    pub description: Option<String>,
    pub event_date: DateTime<Utc>,
    pub venue: Option<String>,
    pub organizer_id: Option<Uuid>,
    pub max_attendees: Option<i32>,
    pub registration_fee: Option<Decimal>,
    pub registration_deadline: Option<DateTime<Utc>>,
    pub status: Option<String>,
    pub created_at: Option<DateTime<Utc>>,
    pub updated_at: Option<DateTime<Utc>>,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct AlumniEventRegistration {
    pub id: Uuid,
    pub school_id: Uuid,
    pub event_id: Uuid,
    pub alumni_id: Uuid,
    pub registration_date: Option<DateTime<Utc>>,
    pub attendees_count: Option<i32>,
    pub payment_status: Option<String>,
    pub payment_amount: Option<Decimal>,
    pub payment_date: Option<DateTime<Utc>>,
    pub attended: Option<bool>,
    pub feedback: Option<String>,
    pub created_at: Option<DateTime<Utc>>,
    pub updated_at: Option<DateTime<Utc>>,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct AlumniDonation {
    pub id: Uuid,
    pub school_id: Uuid,
    pub donation_number: String,
    pub alumni_id: Uuid,
    pub donation_type: String,
    pub amount: Decimal,
    pub currency: Option<String>,
    pub purpose: Option<String>,
    pub payment_method: Option<String>,
    pub transaction_id: Option<String>,
    pub donation_date: NaiveDate,
    pub receipt_issued: Option<bool>,
    pub receipt_number: Option<String>,
    pub tax_deductible: Option<bool>,
    pub notes: Option<String>,
    pub created_at: Option<DateTime<Utc>>,
    pub updated_at: Option<DateTime<Utc>>,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct AlumniConnection {
    pub id: Uuid,
    pub school_id: Uuid,
    pub requester_id: Uuid,
    pub recipient_id: Uuid,
    pub status: Option<String>,
    pub request_date: Option<DateTime<Utc>>,
    pub response_date: Option<DateTime<Utc>>,
    pub message: Option<String>,
    pub created_at: Option<DateTime<Utc>>,
    pub updated_at: Option<DateTime<Utc>>,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct AlumniGroup {
    pub id: Uuid,
    pub school_id: Uuid,
    pub group_name: String,
    pub description: Option<String>,
    pub group_type: String,
    pub created_by: Uuid,
    pub is_active: Option<bool>,
    pub created_at: Option<DateTime<Utc>>,
    pub updated_at: Option<DateTime<Utc>>,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct AlumniGroupMember {
    pub id: Uuid,
    pub school_id: Uuid,
    pub group_id: Uuid,
    pub alumni_id: Uuid,
    pub joined_at: Option<DateTime<Utc>>,
    pub role: Option<String>,
    pub created_at: Option<DateTime<Utc>>,
    pub updated_at: Option<DateTime<Utc>>,
}

// ==================== HEALTH RECORDS ====================

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct HealthRecord {
    pub id: Uuid,
    pub student_id: Uuid,
    pub blood_group: Option<String>,
    pub height_cm: Option<Decimal>,
    pub weight_kg: Option<Decimal>,
    pub allergies: serde_json::Value,
    pub chronic_conditions: serde_json::Value,
    pub medications: serde_json::Value,
    pub emergency_contact_name: Option<String>,
    pub emergency_contact_phone: Option<String>,
    pub insurance_provider: Option<String>,
    pub insurance_policy_number: Option<String>,
    pub medical_notes: Option<String>,
    pub last_checkup_date: Option<NaiveDate>,
    pub created_at: Option<DateTime<Utc>>,
    pub updated_at: Option<DateTime<Utc>>,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct HealthVisit {
    pub id: Uuid,
    pub student_id: Uuid,
    pub visit_date: DateTime<Utc>,
    pub visit_type: String,
    pub chief_complaint: Option<String>,
    pub diagnosis: Option<String>,
    pub treatment_given: Option<String>,
    pub medications_prescribed: serde_json::Value,
    pub referred_to_hospital: Option<bool>,
    pub hospital_name: Option<String>,
    pub follow_up_required: Option<bool>,
    pub follow_up_date: Option<NaiveDate>,
    pub attended_by: Option<Uuid>,
    pub notes: Option<String>,
    pub created_at: Option<DateTime<Utc>>,
    pub updated_at: Option<DateTime<Utc>>,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct HealthImmunization {
    pub id: Uuid,
    pub student_id: Uuid,
    pub vaccine_name: String,
    pub vaccine_type: Option<String>,
    pub dose_number: Option<i32>,
    pub total_doses_required: Option<i32>,
    pub administered_date: NaiveDate,
    pub administered_by: Option<String>,
    pub batch_number: Option<String>,
    pub expiry_date: Option<NaiveDate>,
    pub side_effects: Option<String>,
    pub next_due_date: Option<NaiveDate>,
    pub verified_by: Option<Uuid>,
    pub created_at: Option<DateTime<Utc>>,
    pub updated_at: Option<DateTime<Utc>>,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct HealthScreening {
    pub id: Uuid,
    pub student_id: Uuid,
    pub screening_date: NaiveDate,
    pub screening_type: String,
    pub results: serde_json::Value,
    pub recommendations: Option<String>,
    pub follow_up_required: Option<bool>,
    pub referred_to_specialist: Option<bool>,
    pub status: Option<String>,
    pub conducted_by: Option<Uuid>,
    pub created_at: Option<DateTime<Utc>>,
    pub updated_at: Option<DateTime<Utc>>,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct HealthCertificate {
    pub id: Uuid,
    pub student_id: Uuid,
    pub certificate_type: String,
    pub issued_date: NaiveDate,
    pub valid_from: NaiveDate,
    pub valid_until: Option<NaiveDate>,
    pub issuing_doctor: Option<String>,
    pub hospital_clinic_name: Option<String>,
    pub certificate_details: Option<String>,
    pub document_url: Option<String>,
    pub is_active: Option<bool>,
    pub created_at: Option<DateTime<Utc>>,
    pub updated_at: Option<DateTime<Utc>>,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct HealthMedicationLog {
    pub id: Uuid,
    pub student_id: Uuid,
    pub medication_name: String,
    pub dosage: Option<String>,
    pub frequency: Option<String>,
    pub prescribed_by: Option<String>,
    pub prescribed_date: Option<NaiveDate>,
    pub start_date: Option<NaiveDate>,
    pub end_date: Option<NaiveDate>,
    pub administration_time: Option<DateTime<Utc>>,
    pub administered_by: Option<Uuid>,
    pub notes: Option<String>,
    pub created_at: Option<DateTime<Utc>>,
    pub updated_at: Option<DateTime<Utc>>,
}

// ==================== CERTIFICATES & ID CARDS ====================

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct CertificateTemplate {
    pub id: Uuid,
    pub school_id: Uuid,
    pub template_name: String,
    pub template_code: String,
    pub certificate_type: String,
    pub template_html: String,
    pub css_styles: Option<String>,
    pub header_image_url: Option<String>,
    pub footer_image_url: Option<String>,
    pub watermark_image_url: Option<String>,
    pub variables: serde_json::Value,
    pub paper_size: Option<String>,
    pub orientation: Option<String>,
    pub margin_settings: serde_json::Value,
    pub is_active: Option<bool>,
    pub created_at: Option<DateTime<Utc>>,
    pub updated_at: Option<DateTime<Utc>>,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct CertificateIssue {
    pub id: Uuid,
    pub school_id: Uuid,
    pub certificate_number: String,
    pub template_id: Uuid,
    pub recipient_type: String,
    pub recipient_id: Uuid,
    pub issue_date: NaiveDate,
    pub valid_from: Option<NaiveDate>,
    pub valid_until: Option<NaiveDate>,
    pub variables_data: serde_json::Value,
    pub issued_by: Option<Uuid>,
    pub purpose: Option<String>,
    pub status: Option<String>,
    pub revoked_at: Option<DateTime<Utc>>,
    pub revoke_reason: Option<String>,
    pub pdf_url: Option<String>,
    pub created_at: Option<DateTime<Utc>>,
    pub updated_at: Option<DateTime<Utc>>,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct IdCardTemplate {
    pub id: Uuid,
    pub school_id: Uuid,
    pub template_name: String,
    pub template_code: String,
    pub card_type: String,
    pub template_html: String,
    pub css_styles: Option<String>,
    pub front_image_url: Option<String>,
    pub back_image_url: Option<String>,
    pub fields_mapping: serde_json::Value,
    pub card_dimensions: serde_json::Value,
    pub is_active: Option<bool>,
    pub created_at: Option<DateTime<Utc>>,
    pub updated_at: Option<DateTime<Utc>>,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct IdCard {
    pub id: Uuid,
    pub school_id: Uuid,
    pub card_number: String,
    pub template_id: Uuid,
    pub holder_type: String,
    pub holder_id: Uuid,
    pub issue_date: NaiveDate,
    pub expiry_date: Option<NaiveDate>,
    pub photo_url: Option<String>,
    pub barcode_data: Option<String>,
    pub qr_code_data: Option<String>,
    pub additional_data: serde_json::Value,
    pub printed_count: Option<i32>,
    pub last_printed_at: Option<DateTime<Utc>>,
    pub status: Option<String>,
    pub replaced_by_card_id: Option<Uuid>,
    pub created_at: Option<DateTime<Utc>>,
    pub updated_at: Option<DateTime<Utc>>,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct IdCardPrintLog {
    pub id: Uuid,
    pub card_id: Uuid,
    pub printed_at: DateTime<Utc>,
    pub printed_by: Option<Uuid>,
    pub print_reason: String,
    pub previous_card_id: Option<Uuid>,
    pub created_at: Option<DateTime<Utc>>,
}
