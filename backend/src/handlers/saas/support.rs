//! Support Ticket Handlers

use std::sync::Arc;
use axum::{
    extract::{State, Path, Query},
    http::StatusCode,
    Json,
};
use chrono::Utc;
use serde::Deserialize;
use sqlx::Row;
use uuid::Uuid;

use crate::{
    models::saas::{
        SupportTicket, TicketCategory, TicketPriority, TicketStatus,
    },
    AppState,
};

#[derive(Debug, Deserialize)]
pub struct ListTicketsQuery {
    pub status: Option<String>,
    pub category: Option<String>,
    pub priority: Option<String>,
    pub page: Option<i32>,
    pub limit: Option<i32>,
}

#[derive(Debug, Deserialize)]
pub struct CreateTicketRequest {
    pub school_id: Uuid,
    pub subject: String,
    pub description: String,
    pub category: TicketCategory,
    pub priority: Option<TicketPriority>,
}

#[derive(Debug, Deserialize)]
pub struct UpdateTicketRequest {
    pub status: Option<TicketStatus>,
    pub priority: Option<TicketPriority>,
    pub assigned_to: Option<Uuid>,
}

#[derive(Debug, Deserialize)]
pub struct ReplyRequest {
    pub message: String,
    pub is_internal_note: Option<bool>,
}

/// List Tickets
/// 
/// GET /saas/tickets
pub async fn list_tickets(
    State(state): State<Arc<AppState>>,
    Query(params): Query<ListTicketsQuery>,
) -> Result<Json<Vec<serde_json::Value>>, StatusCode> {
    let limit = params.limit.unwrap_or(50);
    let offset = ((params.page.unwrap_or(1) - 1) * limit) as i64;

    let rows = sqlx::query(
        r#"
        SELECT 
            t.id, t.ticket_number, t.subject, t.description,
            t.category as "category!: TicketCategory",
            t.priority as "priority!: TicketPriority",
            t.status as "status!: TicketStatus",
            t.assigned_to, t.opened_at, t.resolved_at, t.closed_at,
            t.created_at, s.name as school_name
        FROM support_tickets t
        JOIN saas_schools s ON t.school_id = s.id
        WHERE ($1::text IS NULL OR t.status::text = $1)
        AND ($2::text IS NULL OR t.category::text = $2)
        AND ($3::text IS NULL OR t.priority::text = $3)
        ORDER BY t.created_at DESC
        LIMIT $4 OFFSET $5
        "#
    )
    .bind(&params.status)
    .bind(&params.category)
    .bind(&params.priority)
    .bind(limit as i64)
    .bind(offset)
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    let response: Vec<serde_json::Value> = rows.into_iter().map(|t| {
        serde_json::json!({
            "id": t.try_get::<Uuid, _>("id").unwrap_or_default(),
            "ticket_number": t.try_get::<String, _>("ticket_number").unwrap_or_default(),
            "subject": t.try_get::<String, _>("subject").unwrap_or_default(),
            "category": t.try_get::<TicketCategory, _>("category").unwrap_or_default(),
            "priority": t.try_get::<TicketPriority, _>("priority").unwrap_or_default(),
            "status": t.try_get::<TicketStatus, _>("status").unwrap_or_default(),
            "assigned_to": t.try_get::<Uuid, _>("assigned_to").unwrap_or_default(),
            "opened_at": t.try_get::<chrono::DateTime<Utc>, _>("opened_at").unwrap_or_default(),
            "resolved_at": t.try_get::<chrono::DateTime<Utc>, _>("resolved_at").unwrap_or_default(),
            "closed_at": t.try_get::<chrono::DateTime<Utc>, _>("closed_at").unwrap_or_default(),
            "created_at": t.try_get::<chrono::DateTime<Utc>, _>("created_at").unwrap_or_else(|_| Utc::now()),
            "school_name": t.try_get::<String, _>("school_name").unwrap_or_default(),
        })
    }).collect();

    Ok(Json(response))
}

/// Get Ticket
/// 
/// GET /saas/tickets/:id
pub async fn get_ticket(
    State(state): State<Arc<AppState>>,
    Path(id): Path<Uuid>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let row = sqlx::query(
        r#"
        SELECT 
            t.id, t.ticket_number, t.subject, t.description,
            t.category as "category!: TicketCategory",
            t.priority as "priority!: TicketPriority",
            t.status as "status!: TicketStatus",
            t.assigned_to, t.opened_at, t.resolved_at, t.closed_at,
            t.created_at, t.updated_at, s.name as school_name
        FROM support_tickets t
        JOIN saas_schools s ON t.school_id = s.id
        WHERE t.id = $1
        "#
    )
    .bind(id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    // Get replies
    let replies = sqlx::query(r#"
        SELECT id, replier_type, replier_id, message, attachment_url, is_internal_note, created_at
        FROM support_ticket_replies
        WHERE ticket_id = $1
        ORDER BY created_at ASC
        "#)
    .bind(id)
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(serde_json::json!({
        "ticket": {
            "id": row.try_get::<Uuid, _>("id").unwrap_or_default(),
            "ticket_number": row.try_get::<String, _>("ticket_number").unwrap_or_default(),
            "subject": row.try_get::<String, _>("subject").unwrap_or_default(),
            "description": row.try_get::<String, _>("description").unwrap_or_default(),
            "category": row.try_get::<TicketCategory, _>("category").unwrap_or_default(),
            "priority": row.try_get::<TicketPriority, _>("priority").unwrap_or_default(),
            "status": row.try_get::<TicketStatus, _>("status").unwrap_or_default(),
            "assigned_to": row.try_get::<Uuid, _>("assigned_to").unwrap_or_default(),
            "opened_at": row.try_get::<chrono::DateTime<Utc>, _>("opened_at").unwrap_or_default(),
            "resolved_at": row.try_get::<chrono::DateTime<Utc>, _>("resolved_at").unwrap_or_default(),
            "closed_at": row.try_get::<chrono::DateTime<Utc>, _>("closed_at").unwrap_or_default(),
            "created_at": row.try_get::<chrono::DateTime<Utc>, _>("created_at").unwrap_or_else(|_| Utc::now()),
            "updated_at": row.try_get::<chrono::DateTime<Utc>, _>("updated_at").unwrap_or_else(|_| Utc::now()),
            "school_name": row.try_get::<String, _>("school_name").unwrap_or_default()
        },
        "replies": replies.iter().map(|r| serde_json::json!({
            "id": r.try_get::<Uuid, _>("id").unwrap_or_default(),
            "replier_type": r.try_get::<String, _>("replier_type").unwrap_or_default(),
            "replier_id": r.try_get::<Uuid, _>("replier_id").unwrap_or_default(),
            "message": r.try_get::<String, _>("message").unwrap_or_default(),
            "attachment_url": r.try_get::<String, _>("attachment_url").unwrap_or_default(),
            "is_internal_note": r.try_get::<bool, _>("is_internal_note").unwrap_or(false),
            "created_at": r.try_get::<chrono::DateTime<Utc>, _>("created_at").unwrap_or_else(|_| Utc::now())
        })).collect::<Vec<_>>()
    })))
}

/// Create Ticket
/// 
/// POST /saas/tickets
pub async fn create_ticket(
    State(state): State<Arc<AppState>>,
    Json(req): Json<CreateTicketRequest>,
) -> Result<Json<SupportTicket>, StatusCode> {
    let row = sqlx::query(
        r#"
        INSERT INTO support_tickets (school_id, subject, description, category, priority)
        VALUES ($1, $2, $3, $4, $5)
        RETURNING 
            id, school_id, ticket_number, subject, description,
            category as "category!: TicketCategory",
            priority as "priority!: TicketPriority",
            status as "status!: TicketStatus",
            assigned_to, opened_at, resolved_at, closed_at,
            created_at, updated_at
        "#
    )
    .bind(req.school_id)
    .bind(&req.subject)
    .bind(&req.description)
    .bind(req.category as TicketCategory)
    .bind(req.priority.unwrap_or(TicketPriority::Medium) as TicketPriority)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    let ticket = SupportTicket {
        id: row.try_get("id").unwrap_or_default(),
        school_id: row.try_get("school_id").unwrap_or_default(),
        ticket_number: row.try_get("ticket_number").unwrap_or_default(),
        subject: row.try_get("subject").unwrap_or_default(),
        description: row.try_get("description").unwrap_or_default(),
        category: row.try_get("category").unwrap_or_default(),
        priority: row.try_get("priority").unwrap_or_default(),
        status: row.try_get("status").unwrap_or_default(),
        assigned_to: row.try_get("assigned_to").unwrap_or_default(),
        opened_at: row.try_get::<chrono::DateTime<Utc>, _>("opened_at").unwrap_or_else(|_| Utc::now()),
        resolved_at: row.try_get("resolved_at").unwrap_or_default(),
        closed_at: row.try_get("closed_at").unwrap_or_default(),
        created_at: row.try_get::<chrono::DateTime<Utc>, _>("created_at").unwrap_or_else(|_| Utc::now()),
        updated_at: row.try_get::<chrono::DateTime<Utc>, _>("updated_at").unwrap_or_else(|_| Utc::now()),
    };

    Ok(Json(ticket))
}

/// Update Ticket
/// 
/// PUT /saas/tickets/:id
pub async fn update_ticket(
    State(state): State<Arc<AppState>>,
    Path(id): Path<Uuid>,
    Json(req): Json<UpdateTicketRequest>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    sqlx::query(r#"
        UPDATE support_tickets SET
            status = COALESCE($1, status),
            priority = COALESCE($2, priority),
            assigned_to = COALESCE($3, assigned_to),
            updated_at = NOW()
        WHERE id = $4
        "#)
    .bind(req.status.map(|s| match s {
        TicketStatus::Open => "open",
        TicketStatus::InProgress => "in_progress",
        TicketStatus::Resolved => "resolved",
        TicketStatus::Closed => "closed",
        TicketStatus::WaitingCustomer => "waiting_customer"
    }))
    .bind(req.priority.map(|p| match p {
        TicketPriority::Low => "low",
        TicketPriority::Medium => "medium",
        TicketPriority::High => "high",
        TicketPriority::Urgent => "urgent"
    }))
    .bind(req.assigned_to)
    .bind(id)
    .execute(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    // Fetch and return updated ticket
    get_ticket(State(state), Path(id)).await
}

/// Reply to Ticket
/// 
/// POST /saas/tickets/:id/reply
pub async fn reply_to_ticket(
    State(state): State<Arc<AppState>>,
    Path(id): Path<Uuid>,
    Json(req): Json<ReplyRequest>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    sqlx::query(r#"
        INSERT INTO support_ticket_replies (ticket_id, replier_type, replier_id, message, is_internal_note)
        VALUES ($1, 'super_admin', (SELECT id FROM saas_super_admins LIMIT 1), $2, $3)
        "#)
    .bind(id)
    .bind(&req.message)
    .bind(req.is_internal_note.unwrap_or(false))
    .execute(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(serde_json::json!({
        "message": "Reply added successfully"
    })))
}

/// Assign Ticket
/// 
/// POST /saas/tickets/:id/assign
pub async fn assign_ticket(
    State(state): State<Arc<AppState>>,
    Path(id): Path<Uuid>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    // Assign to the first available super admin
    sqlx::query(r#"
        UPDATE support_tickets 
        SET assigned_to = (SELECT id FROM saas_super_admins WHERE is_active = true LIMIT 1),
            status = 'in_progress',
            updated_at = NOW()
        WHERE id = $1
        "#)
    .bind(id)
    .execute(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(serde_json::json!({
        "message": "Ticket assigned successfully"
    })))
}

/// Close Ticket
/// 
/// POST /saas/tickets/:id/close
pub async fn close_ticket(
    State(state): State<Arc<AppState>>,
    Path(id): Path<Uuid>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    sqlx::query(r#"
        UPDATE support_tickets 
        SET status = 'closed', closed_at = NOW(), updated_at = NOW()
        WHERE id = $1
        "#)
    .bind(id)
    .execute(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(serde_json::json!({
        "message": "Ticket closed successfully"
    })))
}
