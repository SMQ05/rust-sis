//! Academic Management Routes

use axum::{
    routing::{get, post, put, delete},
    Router,
};
use std::sync::Arc;

use crate::{
    handlers::{
        classes, students, staff, attendance,
    },
    AppState,
};

pub fn routes() -> Router<Arc<AppState>> {
    // Class & Academic Structure Routes
    let class_routes = Router::new()
        .route("/classes", get(classes::list_classes))
        .route("/classes", post(classes::create_class))
        .route("/classes/:id", put(classes::update_class))
        .route("/classes/:id/sections", get(classes::list_sections))
        .route("/sections", post(classes::create_section))
        .route("/subjects", get(classes::list_subjects))
        .route("/subjects", post(classes::create_subject));

    // Student Routes
    let student_routes = Router::new()
        .route("/students", get(students::list_students))
        .route("/students", post(students::create_student))
        .route("/students/:id", get(students::get_student))
        .route("/students/:id", put(students::update_student))
        .route("/students/:id", delete(students::delete_student))
        .route("/students/:id/parents", post(students::link_parent))
        .route("/students/:id/promote", post(students::promote_student));

    // Staff Routes
    let staff_routes = Router::new()
        .route("/staff", get(staff::list_staff))
        .route("/staff", post(staff::create_staff))
        .route("/staff/:id", get(staff::get_staff))
        .route("/staff/:id", put(staff::update_staff))
        .route("/staff/:id", delete(staff::delete_staff))
        .route("/departments", get(classes::list_departments))
        .route("/departments", post(classes::create_department))
        .route("/designations", get(classes::list_designations))
        .route("/designations", post(classes::create_designation));

    // Attendance Routes
    let attendance_routes = Router::new()
        .route("/attendance", get(attendance::list_attendance))
        .route("/attendance", post(attendance::mark_attendance))
        .route("/attendance/bulk", post(attendance::bulk_mark_attendance))
        .route("/attendance/summary", get(attendance::get_attendance_summary))
        .route("/attendance/report", get(attendance::get_monthly_report));

    // Timetable Routes
    let timetable_routes = Router::new()
        .route("/routines", get(classes::list_routines))
        .route("/routines", post(classes::create_routine));

    Router::new()
        .merge(class_routes)
        .merge(student_routes)
        .merge(staff_routes)
        .merge(attendance_routes)
        .merge(timetable_routes)
}
