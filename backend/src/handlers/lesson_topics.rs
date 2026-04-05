//! Lesson Topics - Redirected to Syllabus System
//! 
//! This module has been replaced by the comprehensive Curriculum & Syllabus System.
//! The new system is implemented in:
//! - syllabus_admin.rs: Admin curriculum management
//! - syllabus_teacher.rs: Teacher progress tracking
//! - syllabus_monitoring.rs: Management monitoring
//!
//! This file is kept for backward compatibility and re-exports key types.

pub use super::syllabus_admin::{
    SyllabusYear, SyllabusGrade, SyllabusSubject, 
    SyllabusChapter, SyllabusTopic
};

// NOTE: All lesson topic endpoints should now use the syllabus_* handlers
// The old stub endpoints have been removed in favor of the full implementation
