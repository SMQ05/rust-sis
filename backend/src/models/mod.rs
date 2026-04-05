//! Models Module

// Shared type alias for Decimal
pub type Decimal = bigdecimal::BigDecimal;

// Library Management Models
pub mod library;
pub use library::*;

pub mod academic;
pub mod academic_calendar;
pub mod exam;
pub mod exam_records;
pub mod fees;
pub mod notification;
pub mod payroll;
pub mod phase4;
pub mod phase5;
pub mod phase6;
pub mod phase7;
pub mod phase8;
pub mod saas;
pub mod staff;
pub mod student;
pub mod student_records;
pub mod tenant;
pub mod user;

// Shared type alias for Decimal

pub use academic::*;
pub use academic_calendar::*;
pub use exam::*;
pub use exam_records::*;
pub use fees::*;
pub use notification::{
    CreateNotification, Notification, NotificationCategory, NotificationPreference,
    NotificationPriority, NotificationSource,
};
pub use payroll::*;
pub use phase4::*;
pub use phase5::*;
pub use phase6::*;
pub use phase7::*;
pub use phase8::*;
pub use saas::*;
pub use staff::*;
pub use student::*;
pub use student_records::*;
pub use tenant::*;
pub use user::*;

// InfixEdu Missing Features - New Models
pub mod subject_attendance;
pub mod admission_queries;
pub mod visitors;
pub mod todo_lists;
pub mod class_rooms;
pub mod merit_lists;
pub mod fee_carry_forward;
pub mod base_setup;
pub mod teacher_evaluation;
