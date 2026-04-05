use serde::{Deserialize, Serialize};
use sqlx::FromRow;
use uuid::Uuid;
use chrono::{NaiveDate, NaiveDateTime, NaiveTime};

#[derive(Debug, Serialize, Deserialize, FromRow, Clone)]
pub struct TodoList {
    pub id: Uuid,
    pub school_id: Uuid,
    pub title: String,
    pub description: Option<String>,
    pub assigned_to: Uuid,
    pub assigned_by: Option<Uuid>,
    pub category: Option<String>,
    pub priority: String,
    pub related_type: Option<String>,
    pub related_id: Option<Uuid>,
    pub due_date: Option<NaiveDate>,
    pub due_time: Option<NaiveTime>,
    pub completed_at: Option<NaiveDateTime>,
    pub reminder_at: Option<NaiveDateTime>,
    pub reminder_sent: bool,
    pub status: String,
    pub completion_notes: Option<String>,
    pub created_at: NaiveDateTime,
    pub updated_at: NaiveDateTime,
}

#[derive(Debug, Serialize, Deserialize, FromRow, Clone)]
pub struct TodoCategory {
    pub id: Uuid,
    pub school_id: Uuid,
    pub category_name: String,
    pub color: String,
    pub icon: Option<String>,
    pub description: Option<String>,
    pub is_active: bool,
    pub created_at: NaiveDateTime,
}

// Request DTOs
#[derive(Debug, Deserialize)]
pub struct CreateTodoRequest {
    pub title: String,
    pub description: Option<String>,
    pub assigned_to: Uuid,
    pub category: Option<String>,
    pub priority: Option<String>,
    pub related_type: Option<String>,
    pub related_id: Option<Uuid>,
    pub due_date: Option<NaiveDate>,
    pub due_time: Option<NaiveTime>,
    pub reminder_at: Option<NaiveDateTime>,
}

#[derive(Debug, Deserialize)]
pub struct UpdateTodoRequest {
    pub title: Option<String>,
    pub description: Option<String>,
    pub category: Option<String>,
    pub priority: Option<String>,
    pub due_date: Option<NaiveDate>,
    pub due_time: Option<NaiveTime>,
    pub reminder_at: Option<NaiveDateTime>,
    pub status: Option<String>,
    pub completion_notes: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct CreateTodoCategoryRequest {
    pub category_name: String,
    pub color: Option<String>,
    pub icon: Option<String>,
    pub description: Option<String>,
}

// Response DTOs
#[derive(Debug, Serialize)]
pub struct TodoResponse {
    pub id: Uuid,
    pub title: String,
    pub description: Option<String>,
    pub assigned_to: Uuid,
    pub assigned_to_name: String,
    pub assigned_by: Option<Uuid>,
    pub assigned_by_name: Option<String>,
    pub category: Option<String>,
    pub priority: String,
    pub related_type: Option<String>,
    pub related_id: Option<Uuid>,
    pub due_date: Option<NaiveDate>,
    pub due_time: Option<NaiveTime>,
    pub completed_at: Option<NaiveDateTime>,
    pub status: String,
    pub created_at: NaiveDateTime,
}

#[derive(Debug, Serialize)]
pub struct TodoStats {
    pub total_tasks: i64,
    pub pending_tasks: i64,
    pub in_progress_tasks: i64,
    pub completed_tasks: i64,
    pub overdue_tasks: i64,
}
