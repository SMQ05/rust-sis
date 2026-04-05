//! Library Management Models

use chrono::{NaiveDate, NaiveDateTime};
use serde::{Deserialize, Serialize};
use sqlx::FromRow;
use uuid::Uuid;

use crate::models::Decimal;

/// Book Category
#[derive(Debug, Serialize, Deserialize, FromRow)]
pub struct BookCategory {
    pub id: Uuid,
    pub tenant_id: Uuid,
    pub name: String,
    pub description: Option<String>,
    pub created_at: NaiveDateTime,
    pub updated_at: NaiveDateTime,
    pub deleted_at: Option<NaiveDateTime>,
}

/// Book Status
#[derive(Debug, Serialize, Deserialize, sqlx::Type)]
#[sqlx(type_name = "book_status", rename_all = "lowercase")]
pub enum BookStatus {
    Available,
    Issued,
    Reserved,
    Lost,
    Damaged,
    Maintenance,
}

/// Book
#[derive(Debug, Serialize, Deserialize, FromRow)]
pub struct Book {
    pub id: Uuid,
    pub tenant_id: Uuid,
    pub category_id: Uuid,
    pub isbn: Option<String>,
    pub title: String,
    pub author: String,
    pub publisher: Option<String>,
    pub publication_year: Option<i32>,
    pub edition: Option<String>,
    pub quantity: i32,
    pub available_quantity: i32,
    pub price: Option<Decimal>,
    pub location: Option<String>,
    pub description: Option<String>,
    pub status: BookStatus,
    pub created_at: NaiveDateTime,
    pub updated_at: NaiveDateTime,
    pub deleted_at: Option<NaiveDateTime>,
}

/// Book with category name
#[derive(Debug, Serialize, Deserialize, FromRow)]
pub struct BookDetail {
    pub id: Uuid,
    pub tenant_id: Uuid,
    pub category_id: Uuid,
    pub category_name: Option<String>,
    pub isbn: Option<String>,
    pub title: String,
    pub author: String,
    pub publisher: Option<String>,
    pub publication_year: Option<i32>,
    pub edition: Option<String>,
    pub quantity: i32,
    pub available_quantity: i32,
    pub price: Option<Decimal>,
    pub location: Option<String>,
    pub description: Option<String>,
    pub status: BookStatus,
    pub created_at: NaiveDateTime,
    pub updated_at: NaiveDateTime,
}

/// Book Issuance Status
#[derive(Debug, Serialize, Deserialize, sqlx::Type)]
#[sqlx(type_name = "issuance_status", rename_all = "lowercase")]
pub enum IssuanceStatus {
    Active,
    Returned,
    Overdue,
    Renewed,
    Lost,
}

/// Book Issuance / Checkout
#[derive(Debug, Serialize, Deserialize, FromRow)]
pub struct BookIssuance {
    pub id: Uuid,
    pub tenant_id: Uuid,
    pub book_id: Uuid,
    pub borrower_type: String, // "student" or "staff"
    pub student_id: Option<Uuid>,
    pub staff_id: Option<Uuid>,
    pub issued_by: Uuid,
    pub issue_date: NaiveDate,
    pub due_date: NaiveDate,
    pub return_date: Option<NaiveDate>,
    pub status: IssuanceStatus,
    pub renewal_count: i32,
    pub notes: Option<String>,
    pub fine_amount: Option<Decimal>,
    pub created_at: NaiveDateTime,
    pub updated_at: NaiveDateTime,
}

/// Book Issuance with details
#[derive(Debug, Serialize, Deserialize, FromRow)]
pub struct BookIssuanceDetail {
    pub id: Uuid,
    pub tenant_id: Uuid,
    pub book_id: Uuid,
    pub book_title: Option<String>,
    pub book_author: Option<String>,
    pub book_isbn: Option<String>,
    pub borrower_type: String,
    pub student_id: Option<Uuid>,
    pub student_name: Option<String>,
    pub student_admission_number: Option<String>,
    pub staff_id: Option<Uuid>,
    pub staff_name: Option<String>,
    pub staff_employee_id: Option<String>,
    pub issued_by: Uuid,
    pub issuer_name: Option<String>,
    pub issue_date: NaiveDate,
    pub due_date: NaiveDate,
    pub return_date: Option<NaiveDate>,
    pub status: IssuanceStatus,
    pub renewal_count: i32,
    pub notes: Option<String>,
    pub fine_amount: Option<Decimal>,
    pub created_at: NaiveDateTime,
}

/// Book Reservation Status
#[derive(Debug, Serialize, Deserialize, sqlx::Type)]
#[sqlx(type_name = "reservation_status", rename_all = "lowercase")]
pub enum ReservationStatus {
    Pending,
    Fulfilled,
    Cancelled,
    Expired,
}

/// Book Reservation
#[derive(Debug, Serialize, Deserialize, FromRow)]
pub struct BookReservation {
    pub id: Uuid,
    pub tenant_id: Uuid,
    pub book_id: Uuid,
    pub reserver_type: String, // "student" or "staff"
    pub student_id: Option<Uuid>,
    pub staff_id: Option<Uuid>,
    pub reservation_date: NaiveDate,
    pub expiry_date: NaiveDate,
    pub status: ReservationStatus,
    pub fulfilled_at: Option<NaiveDateTime>,
    pub notes: Option<String>,
    pub created_at: NaiveDateTime,
    pub updated_at: NaiveDateTime,
}

/// Book Reservation with details
#[derive(Debug, Serialize, Deserialize, FromRow)]
pub struct BookReservationDetail {
    pub id: Uuid,
    pub tenant_id: Uuid,
    pub book_id: Uuid,
    pub book_title: Option<String>,
    pub book_author: Option<String>,
    pub book_isbn: Option<String>,
    pub reserver_type: String,
    pub student_id: Option<Uuid>,
    pub student_name: Option<String>,
    pub staff_id: Option<Uuid>,
    pub staff_name: Option<String>,
    pub reservation_date: NaiveDate,
    pub expiry_date: NaiveDate,
    pub status: ReservationStatus,
    pub fulfilled_at: Option<NaiveDateTime>,
    pub notes: Option<String>,
    pub created_at: NaiveDateTime,
}

/// Fine Status
#[derive(Debug, Serialize, Deserialize, sqlx::Type)]
#[sqlx(type_name = "fine_status", rename_all = "lowercase")]
pub enum FineStatus {
    Pending,
    Paid,
    Waived,
}

/// Library Fine
#[derive(Debug, Serialize, Deserialize, FromRow)]
pub struct LibraryFine {
    pub id: Uuid,
    pub tenant_id: Uuid,
    pub issuance_id: Uuid,
    pub book_id: Uuid,
    pub borrower_type: String,
    pub student_id: Option<Uuid>,
    pub staff_id: Option<Uuid>,
    pub fine_amount: Decimal,
    pub paid_amount: Option<Decimal>,
    pub fine_reason: String,
    pub status: FineStatus,
    pub paid_at: Option<NaiveDateTime>,
    pub waived_by: Option<Uuid>,
    pub waived_at: Option<NaiveDateTime>,
    pub waiver_reason: Option<String>,
    pub notes: Option<String>,
    pub created_at: NaiveDateTime,
    pub updated_at: NaiveDateTime,
}

/// Library Fine with details
#[derive(Debug, Serialize, Deserialize, FromRow)]
pub struct LibraryFineDetail {
    pub id: Uuid,
    pub tenant_id: Uuid,
    pub issuance_id: Uuid,
    pub book_id: Uuid,
    pub book_title: Option<String>,
    pub borrower_type: String,
    pub student_id: Option<Uuid>,
    pub student_name: Option<String>,
    pub staff_id: Option<Uuid>,
    pub staff_name: Option<String>,
    pub fine_amount: Decimal,
    pub paid_amount: Option<Decimal>,
    pub fine_reason: String,
    pub status: FineStatus,
    pub paid_at: Option<NaiveDateTime>,
    pub waived_by: Option<Uuid>,
    pub waived_by_name: Option<String>,
    pub waived_at: Option<NaiveDateTime>,
    pub waiver_reason: Option<String>,
    pub notes: Option<String>,
    pub created_at: NaiveDateTime,
}

/// Library Settings
#[derive(Debug, Serialize, Deserialize, FromRow)]
pub struct LibrarySettings {
    pub id: Uuid,
    pub tenant_id: Uuid,
    pub max_books_student: i32,
    pub max_books_staff: i32,
    pub loan_duration_days: i32,
    pub max_renewals: i32,
    pub renewal_duration_days: i32,
    pub fine_per_day: Decimal,
    pub max_fine_amount: Option<Decimal>,
    pub reservation_expiry_days: i32,
    pub allow_staff_reservation: bool,
    pub allow_student_reservation: bool,
    pub notification_before_due: i32,
    pub created_at: NaiveDateTime,
    pub updated_at: NaiveDateTime,
}

/// Request DTOs

#[derive(Debug, Deserialize)]
pub struct CreateCategoryRequest {
    pub name: String,
    pub description: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct UpdateCategoryRequest {
    pub name: Option<String>,
    pub description: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct CreateBookRequest {
    pub category_id: Uuid,
    pub isbn: Option<String>,
    pub title: String,
    pub author: String,
    pub publisher: Option<String>,
    pub publication_year: Option<i32>,
    pub edition: Option<String>,
    pub quantity: i32,
    pub price: Option<Decimal>,
    pub location: Option<String>,
    pub description: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct UpdateBookRequest {
    pub category_id: Option<Uuid>,
    pub isbn: Option<String>,
    pub title: Option<String>,
    pub author: Option<String>,
    pub publisher: Option<String>,
    pub publication_year: Option<i32>,
    pub edition: Option<String>,
    pub quantity: Option<i32>,
    pub price: Option<Decimal>,
    pub location: Option<String>,
    pub description: Option<String>,
    pub status: Option<BookStatus>,
}

#[derive(Debug, Deserialize)]
pub struct ListBooksQuery {
    pub category_id: Option<Uuid>,
    pub search: Option<String>,
    pub status: Option<String>,
    pub page: Option<i64>,
    pub per_page: Option<i64>,
}

#[derive(Debug, Deserialize)]
pub struct IssueBookRequest {
    pub book_id: Uuid,
    pub borrower_type: String, // "student" or "staff"
    pub student_id: Option<Uuid>,
    pub staff_id: Option<Uuid>,
    pub due_date: String, // ISO date
    pub notes: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct ReturnBookRequest {
    pub notes: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct RenewBookRequest {
    pub new_due_date: String, // ISO date
    pub notes: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct ListIssuanceQuery {
    pub book_id: Option<Uuid>,
    pub student_id: Option<Uuid>,
    pub staff_id: Option<Uuid>,
    pub status: Option<String>,
    pub overdue: Option<bool>,
    pub page: Option<i64>,
    pub per_page: Option<i64>,
}

#[derive(Debug, Deserialize)]
pub struct CreateReservationRequest {
    pub book_id: Uuid,
    pub reserver_type: String,
    pub student_id: Option<Uuid>,
    pub staff_id: Option<Uuid>,
    pub notes: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct CancelReservationRequest {
    pub reason: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct ListReservationsQuery {
    pub book_id: Option<Uuid>,
    pub student_id: Option<Uuid>,
    pub staff_id: Option<Uuid>,
    pub status: Option<String>,
    pub page: Option<i64>,
    pub per_page: Option<i64>,
}

#[derive(Debug, Deserialize)]
pub struct RecordFinePaymentRequest {
    pub amount: Decimal,
    pub payment_method: String,
    pub notes: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct WaiveFineRequest {
    pub reason: String,
}

#[derive(Debug, Deserialize)]
pub struct ListFinesQuery {
    pub borrower_type: Option<String>,
    pub student_id: Option<Uuid>,
    pub staff_id: Option<Uuid>,
    pub status: Option<String>,
    pub page: Option<i64>,
    pub per_page: Option<i64>,
}

#[derive(Debug, Deserialize)]
pub struct UpdateLibrarySettingsRequest {
    pub max_books_student: Option<i32>,
    pub max_books_staff: Option<i32>,
    pub loan_duration_days: Option<i32>,
    pub max_renewals: Option<i32>,
    pub renewal_duration_days: Option<i32>,
    pub fine_per_day: Option<Decimal>,
    pub max_fine_amount: Option<Decimal>,
    pub reservation_expiry_days: Option<i32>,
    pub allow_staff_reservation: Option<bool>,
    pub allow_student_reservation: Option<bool>,
    pub notification_before_due: Option<i32>,
}
