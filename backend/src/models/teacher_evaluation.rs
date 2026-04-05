use serde::{Deserialize, Serialize};
use sqlx::FromRow;
use uuid::Uuid;
use chrono::{NaiveDate, NaiveDateTime, NaiveTime};
use bigdecimal::BigDecimal as Decimal;

#[derive(Debug, Serialize, Deserialize, FromRow, Clone)]
pub struct TeacherEvaluationCriteria {
    pub id: Uuid,
    pub school_id: Uuid,
    pub criteria_name: String,
    pub description: Option<String>,
    pub max_marks: i32,
    pub weightage: Decimal,
    pub category: String,
    pub is_active: bool,
    pub display_order: i32,
    pub created_by: Uuid,
    pub created_at: NaiveDateTime,
    pub updated_at: NaiveDateTime,
}

#[derive(Debug, Serialize, Deserialize, FromRow, Clone)]
pub struct TeacherEvaluation {
    pub id: Uuid,
    pub school_id: Uuid,
    pub academic_year_id: Uuid,
    pub teacher_id: Uuid,
    pub evaluation_type: String,
    pub evaluated_by: Option<Uuid>,
    pub evaluation_date: NaiveDate,
    pub evaluation_period_from: Option<NaiveDate>,
    pub evaluation_period_to: Option<NaiveDate>,
    pub total_score: Option<Decimal>,
    pub max_possible_score: Option<Decimal>,
    pub percentage: Option<Decimal>,
    pub grade: Option<String>,
    pub status: String,
    pub strengths: Option<String>,
    pub areas_of_improvement: Option<String>,
    pub general_comments: Option<String>,
    pub created_at: NaiveDateTime,
    pub updated_at: NaiveDateTime,
}

#[derive(Debug, Serialize, Deserialize, FromRow, Clone)]
pub struct TeacherEvaluationDetail {
    pub id: Uuid,
    pub school_id: Uuid,
    pub evaluation_id: Uuid,
    pub criteria_id: Uuid,
    pub marks_obtained: Decimal,
    pub max_marks: i32,
    pub comments: Option<String>,
    pub created_at: NaiveDateTime,
}

#[derive(Debug, Serialize, Deserialize, FromRow, Clone)]
pub struct StudentTeacherFeedback {
    pub id: Uuid,
    pub school_id: Uuid,
    pub academic_year_id: Uuid,
    pub student_id: Uuid,
    pub class_id: Uuid,
    pub section_id: Uuid,
    pub teacher_id: Uuid,
    pub subject_id: Option<Uuid>,
    pub rating: i32,
    pub feedback_text: Option<String>,
    pub is_anonymous: bool,
    pub status: String,
    pub created_at: NaiveDateTime,
    pub updated_at: NaiveDateTime,
}

#[derive(Debug, Serialize, Deserialize, FromRow, Clone)]
pub struct AcademicCalendarEvent {
    pub id: Uuid,
    pub school_id: Uuid,
    pub academic_year_id: Uuid,
    pub event_title: String,
    pub description: Option<String>,
    pub event_type: String,
    pub event_date: NaiveDate,
    pub start_time: Option<NaiveTime>,
    pub end_time: Option<NaiveTime>,
    pub is_all_day: bool,
    pub is_recurring: bool,
    pub recurrence_pattern: Option<String>,
    pub recurrence_end_date: Option<NaiveDate>,
    pub applicable_to: String,
    pub applicable_class_ids: Option<Vec<Uuid>>,
    pub applicable_section_ids: Option<Vec<Uuid>>,
    pub location: Option<String>,
    pub send_notification: bool,
    pub notification_before_days: i32,
    pub status: String,
    pub created_by: Uuid,
    pub created_at: NaiveDateTime,
    pub updated_at: NaiveDateTime,
}

#[derive(Debug, Serialize, Deserialize, FromRow, Clone)]
pub struct Holiday {
    pub id: Uuid,
    pub school_id: Uuid,
    pub academic_year_id: Uuid,
    pub holiday_name: String,
    pub description: Option<String>,
    pub holiday_date: NaiveDate,
    pub is_recurring_yearly: bool,
    pub holiday_type: String,
    pub applicable_to: String,
    pub is_active: bool,
    pub created_by: Uuid,
    pub created_at: NaiveDateTime,
    pub updated_at: NaiveDateTime,
}

// Request DTOs
#[derive(Debug, Deserialize)]
pub struct CreateEvaluationCriteriaRequest {
    pub criteria_name: String,
    pub description: Option<String>,
    pub max_marks: Option<i32>,
    pub weightage: Option<Decimal>,
    pub category: String,
    pub display_order: Option<i32>,
}

#[derive(Debug, Deserialize)]
pub struct CreateTeacherEvaluationRequest {
    pub academic_year_id: Uuid,
    pub teacher_id: Uuid,
    pub evaluation_type: String,
    pub evaluation_date: NaiveDate,
    pub evaluation_period_from: Option<NaiveDate>,
    pub evaluation_period_to: Option<NaiveDate>,
    pub criteria_scores: Vec<CriteriaScore>,
    pub strengths: Option<String>,
    pub areas_of_improvement: Option<String>,
    pub general_comments: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct CriteriaScore {
    pub criteria_id: Uuid,
    pub marks_obtained: Decimal,
    pub comments: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct CreateStudentFeedbackRequest {
    pub academic_year_id: Uuid,
    pub teacher_id: Uuid,
    pub subject_id: Option<Uuid>,
    pub rating: i32,
    pub feedback_text: Option<String>,
    pub is_anonymous: Option<bool>,
}

#[derive(Debug, Deserialize)]
pub struct CreateCalendarEventRequest {
    pub academic_year_id: Uuid,
    pub event_title: String,
    pub description: Option<String>,
    pub event_type: String,
    pub event_date: NaiveDate,
    pub start_time: Option<NaiveTime>,
    pub end_time: Option<NaiveTime>,
    pub is_all_day: Option<bool>,
    pub applicable_to: Option<String>,
    pub applicable_class_ids: Option<Vec<Uuid>>,
    pub applicable_section_ids: Option<Vec<Uuid>>,
    pub location: Option<String>,
    pub send_notification: Option<bool>,
    pub notification_before_days: Option<i32>,
}

#[derive(Debug, Deserialize)]
pub struct CreateHolidayRequest {
    pub academic_year_id: Uuid,
    pub holiday_name: String,
    pub description: Option<String>,
    pub holiday_date: NaiveDate,
    pub is_recurring_yearly: Option<bool>,
    pub holiday_type: Option<String>,
    pub applicable_to: Option<String>,
}
