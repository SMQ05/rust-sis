//! Approval Workflow Engine for Institute Owner
//! 
//! Handles approval requests from Admin and other roles for sensitive actions
//! like staff termination, protected role assignments, student dismissals, etc.

use axum::{
    extract::{Path, Query, State},
    http::StatusCode,
    Extension, Json,
};
use chrono::{DateTime, NaiveDate, Utc};
use serde::{Deserialize, Serialize};
use sqlx::{FromRow, Row};
use std::sync::Arc;
use tracing::{error, info, warn};
use uuid::Uuid;

use crate::{middleware::auth::AuthUser, AppState};

// =============================================================================
// Data Models
// =============================================================================

/// Approval request status
#[derive(Debug, Clone, Serialize, Deserialize, sqlx::Type)]
#[sqlx(type_name = "VARCHAR", rename_all = "snake_case")]
#[serde(rename_all = "snake_case")]
pub enum ApprovalStatus {
    Pending,
    Approved,
    Rejected,
    Cancelled,
}

/// Action types that require approval
#[derive(Debug, Clone, Serialize, Deserialize, sqlx::Type)]
#[sqlx(type_name = "VARCHAR", rename_all = "snake_case")]
#[serde(rename_all = "snake_case")]
pub enum ActionType {
    StaffTermination,
    ProtectedRoleAssignment,
    StudentDismissal,
    FinancialDisbursement,
    InstitutionNotification,
    StaffDeletion,
    FeeStructureChange,
    ExamStructureChange,
    CurriculumChange,
}

/// Approval request entity
#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct ApprovalRequest {
    pub id: Uuid,
    pub requester_id: Uuid,
    pub requester_name: String,
    pub requester_role: String,
    pub action_type: String,
    pub target_id: Uuid,
    pub target_name: String,
    pub target_type: String,
    pub reason: String,
    pub details: serde_json::Value,
    pub status: String,
    pub created_at: DateTime<Utc>,
    pub reviewed_by: Option<Uuid>,
    pub reviewed_by_name: Option<String>,
    pub review_note: Option<String>,
    pub reviewed_at: Option<DateTime<Utc>>,
}

/// Approval request detail response
#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ApprovalRequestDetail {
    pub id: Uuid,
    pub request_type: String,
    pub request_type_display: String,
    pub requested_by: String,
    pub requester_role: String,
    pub target_type: String,
    pub target_description: String,
    pub request_data: serde_json::Value,
    pub reason: String,
    pub status: String,
    pub created_at: DateTime<Utc>,
    pub reviewed_by: Option<String>,
    pub review_note: Option<String>,
    pub reviewed_at: Option<DateTime<Utc>>,
}

/// Request to approve an action
#[derive(Debug, Clone, Deserialize)]
pub struct ApprovalDecision {
    pub notes: Option<String>,
}

/// Request to reject an action
#[derive(Debug, Clone, Deserialize)]
pub struct RejectionDecision {
    pub reason: String,
}

/// Query parameters for listing approvals
#[derive(Debug, Clone, Deserialize)]
pub struct ApprovalQuery {
    pub status: Option<String>,
    pub action_type: Option<String>,
    pub page: Option<i32>,
    pub limit: Option<i32>,
}

// =============================================================================
// Helper Functions
// =============================================================================

/// Get display name for action type
fn get_action_type_display(action_type: &str) -> String {
    match action_type {
        "staff_termination" => "Staff Termination".to_string(),
        "protected_role_assignment" => "Assign Protected Role".to_string(),
        "student_dismissal" => "Student Dismissal".to_string(),
        "financial_disbursement" => "Financial Disbursement".to_string(),
        "institution_notification" => "Institution Notification".to_string(),
        "staff_deletion" => "Staff Deletion".to_string(),
        "fee_structure_change" => "Fee Structure Change".to_string(),
        "exam_structure_change" => "Exam Structure Change".to_string(),
        "curriculum_change" => "Curriculum Change".to_string(),
        _ => action_type.replace("_", " ").to_title_case(),
    }
}

/// Trait for title case conversion
trait TitleCase {
    fn to_title_case(&self) -> String;
}

impl TitleCase for str {
    fn to_title_case(&self) -> String {
        self.split_whitespace()
            .map(|word| {
                let mut chars = word.chars();
                match chars.next() {
                    None => String::new(),
                    Some(first) => first.to_uppercase().collect::<String>() + &chars.as_str().to_lowercase(),
                }
            })
            .collect::<Vec<_>>()
            .join(" ")
    }
}

/// Execute the approved action
async fn execute_approved_action(
    state: &AppState,
    approval: &ApprovalRequest,
) -> Result<(), String> {
    match approval.action_type.as_str() {
        "staff_termination" => {
            sqlx::query(
                r#"UPDATE staff SET status = 'terminated', updated_at = NOW() WHERE id = $1"#
            )
            .bind(approval.target_id)
            .execute(&state.db)
            .await
            .map_err(|e| format!("Failed to terminate staff: {}", e))?;
            
            // Deactivate user account
            sqlx::query(
                r#"UPDATE users SET is_active = false, updated_at = NOW() 
                   WHERE id = (SELECT user_id FROM staff WHERE id = $1)"#
            )
            .bind(approval.target_id)
            .execute(&state.db)
            .await
            .map_err(|e| format!("Failed to deactivate user: {}", e))?;
            
            Ok(())
        }
        "protected_role_assignment" => {
            let role_name = approval.details
                .get("role_name")
                .and_then(|v| v.as_str())
                .ok_or("Missing role_name in approval details")?;
            
            let user_id = approval.details
                .get("user_id")
                .and_then(|v| v.as_str())
                .ok_or("Missing user_id in approval details")?;
            
            let user_uuid = Uuid::parse_str(user_id).map_err(|e| format!("Invalid user_id: {}", e))?;
            
            sqlx::query(
                r#"UPDATE users SET role = $1, updated_at = NOW() WHERE id = $2"#
            )
            .bind(role_name)
            .bind(user_uuid)
            .execute(&state.db)
            .await
            .map_err(|e| format!("Failed to assign role: {}", e))?;
            
            Ok(())
        }
        "student_dismissal" => {
            sqlx::query(
                r#"UPDATE students SET status = 'dropped', updated_at = NOW() WHERE id = $1"#
            )
            .bind(approval.target_id)
            .execute(&state.db)
            .await
            .map_err(|e| format!("Failed to dismiss student: {}", e))?;
            
            Ok(())
        }
        "staff_deletion" => {
            // Archive staff first (soft delete)
            sqlx::query(
                r#"UPDATE staff SET status = 'terminated', updated_at = NOW() WHERE id = $1"#
            )
            .bind(approval.target_id)
            .execute(&state.db)
            .await
            .map_err(|e| format!("Failed to archive staff: {}", e))?;
            
            Ok(())
        }
        "fee_structure_change" => {
            // Fee structure changes would be applied here
            info!("Fee structure change approved for target: {}", approval.target_id);
            Ok(())
        }
        "exam_structure_change" => {
            // Exam structure changes would be applied here
            info!("Exam structure change approved for target: {}", approval.target_id);
            Ok(())
        }
        "curriculum_change" => {
            // Curriculum changes would be applied here
            info!("Curriculum change approved for target: {}", approval.target_id);
            Ok(())
        }
        _ => {
            warn!("Unknown action type for execution: {}", approval.action_type);
            Ok(())
        }
    }
}

/// Log approval action to audit log
async fn log_approval_action(
    state: &AppState,
    auth_user: &AuthUser,
    approval_id: Uuid,
    action: &str,
    details: &str,
) -> Result<(), sqlx::Error> {
    let tenant_id = Uuid::parse_str(&auth_user.tenant_id).unwrap_or_default();
    let user_id = Uuid::parse_str(&auth_user.user_id).unwrap_or_default();
    
    sqlx::query(
        r#"INSERT INTO audit_logs (school_id, performed_by, action, entity_type, entity_id, details, ip_address, created_at)
           VALUES ($1, $2, $3, 'approval_request', $4, $5, NULL, NOW())"#
    )
    .bind(tenant_id)
    .bind(user_id)
    .bind(action)
    .bind(approval_id)
    .bind(details)
    .execute(&state.db)
    .await?;
    
    Ok(())
}

// =============================================================================
// API Handlers
// =============================================================================

/// GET /institute-owner/approvals - List all approval requests
pub async fn list_approvals(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Query(query): Query<ApprovalQuery>,
) -> Result<Json<Vec<ApprovalRequestDetail>>, StatusCode> {
    let tenant_id = Uuid::parse_str(&auth.tenant_id)
        .map_err(|_| StatusCode::BAD_REQUEST)?;
    
    let limit = query.limit.unwrap_or(50).clamp(1, 100) as i64;
    let offset = ((query.page.unwrap_or(1) - 1).max(0) as i64) * limit;
    
    let status_filter = query.status.as_deref();
    let action_type_filter = query.action_type.as_deref();
    
    let approvals = sqlx::query_as::<_, ApprovalRequest>(
        r#"
        SELECT 
            ar.id,
            ar.requested_by as requester_id,
            COALESCE(u.first_name || ' ' || u.last_name, ar.requested_by::text) as "requester_name!",
            ar.requester_role,
            ar.request_type as action_type,
            ar.target_id,
            (SELECT email FROM staff WHERE user_id = ar.target_id OR id = ar.target_id LIMIT 1) as "target_name!",
            ar.target_type,
            ar.reason,
            ar.request_data as "details: _",
            ar.status as "status!",
            ar.created_at,
            ar.reviewed_by,
            COALESCE(ru.first_name || ' ' || ru.last_name, NULL) as "reviewed_by_name?",
            ar.review_note,
            ar.reviewed_at
        FROM approval_requests ar
        LEFT JOIN users u ON ar.requested_by = u.id
        LEFT JOIN users ru ON ar.reviewed_by = ru.id
        WHERE ar.school_id = $1
        AND ($2::text IS NULL OR ar.status = $2)
        AND ($3::text IS NULL OR ar.request_type = $3)
        ORDER BY ar.created_at DESC
        LIMIT $4 OFFSET $5
        "#
    )
    .bind(tenant_id)
    .bind(status_filter)
    .bind(action_type_filter)
    .bind(limit)
    .bind(offset)
    .fetch_all(&state.db)
    .await
    .map_err(|e| {
        error!("Failed to fetch approval requests: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;
    
    let details: Vec<ApprovalRequestDetail> = approvals
        .into_iter()
        .map(|a| ApprovalRequestDetail {
            id: a.id,
            request_type: a.action_type.clone(),
            request_type_display: get_action_type_display(&a.action_type),
            requested_by: a.requester_name,
            requester_role: a.requester_role,
            target_type: a.target_type,
            target_description: a.target_name,
            request_data: a.details,
            reason: a.reason,
            status: a.status,
            created_at: a.created_at,
            reviewed_by: a.reviewed_by_name,
            review_note: a.review_note,
            reviewed_at: a.reviewed_at,
        })
        .collect();
    
    Ok(Json(details))
}

/// GET /institute-owner/approvals/{id} - Get approval request detail
pub async fn get_approval_detail(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
) -> Result<Json<ApprovalRequestDetail>, StatusCode> {
    let tenant_id = Uuid::parse_str(&auth.tenant_id)
        .map_err(|_| StatusCode::BAD_REQUEST)?;
    
    let approval = sqlx::query_as::<_, ApprovalRequest>(
        r#"
        SELECT 
            ar.id,
            ar.requested_by as requester_id,
            COALESCE(u.first_name || ' ' || u.last_name, ar.requested_by::text) as "requester_name!",
            ar.requester_role,
            ar.request_type as action_type,
            ar.target_id,
            (SELECT email FROM staff WHERE user_id = ar.target_id OR id = ar.target_id LIMIT 1) as "target_name!",
            ar.target_type,
            ar.reason,
            ar.request_data as "details: _",
            ar.status as "status!",
            ar.created_at,
            ar.reviewed_by,
            COALESCE(ru.first_name || ' ' || ru.last_name, NULL) as "reviewed_by_name?",
            ar.review_note,
            ar.reviewed_at
        FROM approval_requests ar
        LEFT JOIN users u ON ar.requested_by = u.id
        LEFT JOIN users ru ON ar.reviewed_by = ru.id
        WHERE ar.id = $1 AND ar.school_id = $2
        "#
    )
    .bind(id)
    .bind(tenant_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|e| {
        error!("Failed to fetch approval request: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?
    .ok_or(StatusCode::NOT_FOUND)?;
    
    let detail = ApprovalRequestDetail {
        id: approval.id,
        request_type: approval.action_type.clone(),
        request_type_display: get_action_type_display(&approval.action_type),
        requested_by: approval.requester_name,
        requester_role: approval.requester_role,
        target_type: approval.target_type,
        target_description: approval.target_name,
        request_data: approval.details,
        reason: approval.reason,
        status: approval.status,
        created_at: approval.created_at,
        reviewed_by: approval.reviewed_by_name,
        review_note: approval.review_note,
        reviewed_at: approval.reviewed_at,
    };
    
    Ok(Json(detail))
}

/// POST /institute-owner/approvals/{id}/approve - Approve request
pub async fn approve_request(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
    Json(decision): Json<ApprovalDecision>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let tenant_id = Uuid::parse_str(&auth.tenant_id)
        .map_err(|_| StatusCode::BAD_REQUEST)?;
    let reviewer_id = Uuid::parse_str(&auth.user_id)
        .map_err(|_| StatusCode::BAD_REQUEST)?;
    
    // Get the approval request
    let approval = sqlx::query_as::<_, ApprovalRequest>(
        r#"
        SELECT 
            ar.id,
            ar.requested_by as requester_id,
            COALESCE(u.first_name || ' ' || u.last_name, ar.requested_by::text) as "requester_name!",
            ar.requester_role,
            ar.request_type as action_type,
            ar.target_id,
            (SELECT email FROM staff WHERE user_id = ar.target_id OR id = ar.target_id LIMIT 1) as "target_name!",
            ar.target_type,
            ar.reason,
            ar.request_data as "details: _",
            ar.status as "status!",
            ar.created_at,
            ar.reviewed_by,
            COALESCE(ru.first_name || ' ' || ru.last_name, NULL) as "reviewed_by_name?",
            ar.review_note,
            ar.reviewed_at
        FROM approval_requests ar
        LEFT JOIN users u ON ar.requested_by = u.id
        LEFT JOIN users ru ON ar.reviewed_by = ru.id
        WHERE ar.id = $1 AND ar.school_id = $2 AND ar.status = 'pending'
        "#
    )
    .bind(id)
    .bind(tenant_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|e| {
        error!("Failed to fetch approval request: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?
    .ok_or(StatusCode::NOT_FOUND)?;
    
    // Execute the approved action
    if let Err(e) = execute_approved_action(&state, &approval).await {
        error!("Failed to execute approved action: {}", e);
        return Err(StatusCode::INTERNAL_SERVER_ERROR);
    }
    
    // Update approval status
    sqlx::query(
        r#"
        UPDATE approval_requests 
        SET status = 'approved', 
            reviewed_by = $1, 
            review_note = $2, 
            reviewed_at = NOW(),
            updated_at = NOW()
        WHERE id = $3
        "#
    )
    .bind(reviewer_id)
    .bind(decision.notes)
    .bind(id)
    .execute(&state.db)
    .await
    .map_err(|e| {
        error!("Failed to update approval status: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;
    
    // Log the action
    let details = format!("Approved {} for {}", approval.action_type, approval.target_name);
    let _ = log_approval_action(&state, &auth, id, "approve_request", &details).await;
    
    info!("Approval request {} approved by {}", id, auth.user_id);
    
    Ok(Json(serde_json::json!({
        "success": true,
        "message": "Request approved successfully",
        "approval_id": id
    })))
}

/// POST /institute-owner/approvals/{id}/reject - Reject request
pub async fn reject_request(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
    Json(decision): Json<RejectionDecision>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let tenant_id = Uuid::parse_str(&auth.tenant_id)
        .map_err(|_| StatusCode::BAD_REQUEST)?;
    let reviewer_id = Uuid::parse_str(&auth.user_id)
        .map_err(|_| StatusCode::BAD_REQUEST)?;
    
    // Get the approval request
    let approval = sqlx::query_as::<_, ApprovalRequest>(
        r#"
        SELECT 
            ar.id,
            ar.requested_by as requester_id,
            COALESCE(u.first_name || ' ' || u.last_name, ar.requested_by::text) as "requester_name!",
            ar.requester_role,
            ar.request_type as action_type,
            ar.target_id,
            COALESCE(s.email, st.email, p.email, ar.target_id::text) as "target_name!",
            ar.target_type,
            ar.reason,
            ar.request_data as "details: _",
            ar.status::text as "status!",
            ar.created_at,
            ar.reviewed_by,
            COALESCE(ru.first_name || ' ' || ru.last_name, NULL) as "reviewed_by_name?",
            ar.review_note,
            ar.reviewed_at
        FROM approval_requests ar
        LEFT JOIN users u ON ar.requested_by = u.id
        LEFT JOIN users ru ON ar.reviewed_by = ru.id
        LEFT JOIN staff s ON ar.target_id = s.id AND ar.target_type = 'staff'
        LEFT JOIN students st ON ar.target_id = st.id AND ar.target_type = 'student'
        LEFT JOIN parents p ON ar.target_id = p.id AND ar.target_type = 'parent'
        WHERE ar.id = $1 AND ar.school_id = $2 AND ar.status = 'pending'
        "#
    )
    .bind(id)
    .bind(tenant_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|e| {
        error!("Failed to fetch approval request: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?
    .ok_or(StatusCode::NOT_FOUND)?;
    
    // Update approval status
    sqlx::query(
        r#"
        UPDATE approval_requests 
        SET status = 'rejected', 
            reviewed_by = $1, 
            review_note = $2, 
            reviewed_at = NOW(),
            updated_at = NOW()
        WHERE id = $3
        "#
    )
    .bind(reviewer_id)
    .bind(decision.reason.clone())
    .bind(id)
    .execute(&state.db)
    .await
    .map_err(|e| {
        error!("Failed to update approval status: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;
    
    // Log the action
    let details = format!("Rejected {} for {}. Reason: {}", 
        approval.action_type, 
        approval.target_name,
        decision.reason
    );
    let _ = log_approval_action(&state, &auth, id, "reject_request", &details).await;
    
    info!("Approval request {} rejected by {}. Reason: {}", 
        id, auth.user_id, decision.reason);
    
    Ok(Json(serde_json::json!({
        "success": true,
        "message": "Request rejected successfully",
        "approval_id": id
    })))
}

/// GET /institute-owner/approvals/history - View approval history
pub async fn get_approval_history(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Query(query): Query<ApprovalQuery>,
) -> Result<Json<Vec<ApprovalRequestDetail>>, StatusCode> {
    let tenant_id = Uuid::parse_str(&auth.tenant_id)
        .map_err(|_| StatusCode::BAD_REQUEST)?;
    
    let limit = query.limit.unwrap_or(100).clamp(1, 500) as i64;
    let offset = ((query.page.unwrap_or(1) - 1).max(0) as i64) * limit;
    
    let approvals = sqlx::query_as::<_, ApprovalRequest>(
        r#"
        SELECT 
            ar.id,
            ar.requested_by as requester_id,
            COALESCE(u.first_name || ' ' || u.last_name, ar.requested_by::text) as "requester_name!",
            ar.requester_role,
            ar.request_type as action_type,
            ar.target_id,
            (SELECT email FROM staff WHERE user_id = ar.target_id OR id = ar.target_id LIMIT 1) as "target_name!",
            ar.target_type,
            ar.reason,
            ar.request_data as "details: _",
            ar.status as "status!",
            ar.created_at,
            ar.reviewed_by,
            COALESCE(ru.first_name || ' ' || ru.last_name, NULL) as "reviewed_by_name?",
            ar.review_note,
            ar.reviewed_at
        FROM approval_requests ar
        LEFT JOIN users u ON ar.requested_by = u.id
        LEFT JOIN users ru ON ar.reviewed_by = ru.id
        WHERE ar.school_id = $1
        AND ar.status IN ('approved', 'rejected', 'cancelled')
        ORDER BY ar.reviewed_at DESC NULLS LAST, ar.created_at DESC
        LIMIT $2 OFFSET $3
        "#
    )
    .bind(tenant_id)
    .bind(limit)
    .bind(offset)
    .fetch_all(&state.db)
    .await
    .map_err(|e| {
        error!("Failed to fetch approval history: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;
    
    let details: Vec<ApprovalRequestDetail> = approvals
        .into_iter()
        .map(|a| ApprovalRequestDetail {
            id: a.id,
            request_type: a.action_type.clone(),
            request_type_display: get_action_type_display(&a.action_type),
            requested_by: a.requester_name,
            requester_role: a.requester_role,
            target_type: a.target_type,
            target_description: a.target_name,
            request_data: a.details,
            reason: a.reason,
            status: a.status,
            created_at: a.created_at,
            reviewed_by: a.reviewed_by_name,
            review_note: a.review_note,
            reviewed_at: a.reviewed_at,
        })
        .collect();
    
    Ok(Json(details))
}

/// POST /institute-owner/approvals - Create a new approval request (called by Admin)
#[derive(Debug, Clone, Deserialize)]
pub struct CreateApprovalRequest {
    pub action_type: String,
    pub target_id: Uuid,
    pub target_name: String,
    pub target_type: String,
    pub reason: String,
    pub details: serde_json::Value,
}

pub async fn create_approval_request(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(req): Json<CreateApprovalRequest>,
) -> Result<Json<ApprovalRequestDetail>, StatusCode> {
    let tenant_id = Uuid::parse_str(&auth.tenant_id)
        .map_err(|_| StatusCode::BAD_REQUEST)?;
    let requester_id = Uuid::parse_str(&auth.user_id)
        .map_err(|_| StatusCode::BAD_REQUEST)?;
    
    // Get requester details
    let requester = sqlx::query(
        r#"SELECT first_name, last_name, role FROM users WHERE id = $1"#
    )
    .bind(requester_id)
    .fetch_one(&state.db)
    .await
    .map_err(|e| {
        error!("Failed to fetch requester details: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;
    
    let requester_first_name: String = requester.try_get("first_name").unwrap_or_default();
    let requester_last_name: String = requester.try_get("last_name").unwrap_or_default();
    let requester_role_from_db: String = requester.try_get("role").unwrap_or_default();
    let requester_name = format!("{} {}", requester_first_name, requester_last_name);
    
    let approval = sqlx::query_as::<_, ApprovalRequest>(
        r#"
        INSERT INTO approval_requests (
            school_id, requested_by, requester_role, request_type, 
            target_id, target_type, reason, request_data, status, created_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'pending', NOW())
        RETURNING 
            id,
            requested_by as requester_id,
            $9::text as "requester_name!",
            requester_role,
            request_type as action_type,
            target_id,
            (SELECT email FROM staff WHERE user_id = target_id OR id = target_id LIMIT 1) as "target_name!",
            target_type,
            reason,
            request_data as "details: _",
            status::text as "status!",
            created_at,
            reviewed_by,
            NULL::text as "reviewed_by_name?",
            review_note,
            reviewed_at
        "#
    )
    .bind(tenant_id)
    .bind(requester_id)
    .bind(requester_role_from_db)
    .bind(req.action_type.clone())
    .bind(req.target_id)
    .bind(req.target_type.clone())
    .bind(req.reason.clone())
    .bind(req.details.clone())
    .bind(requester_name)
    .fetch_one(&state.db)
    .await
    .map_err(|e| {
        error!("Failed to create approval request: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;
    
    // Log the action
    let details = format!("Created {} approval request for {}", 
        req.action_type, req.target_name);
    let _ = log_approval_action(&state, &auth, approval.id, "create_approval_request", &details).await;
    
    info!("Approval request {} created by {}", approval.id, auth.user_id);
    
    let detail = ApprovalRequestDetail {
        id: approval.id,
        request_type: approval.action_type.clone(),
        request_type_display: get_action_type_display(&approval.action_type),
        requested_by: approval.requester_name,
        requester_role: approval.requester_role,
        target_type: approval.target_type,
        target_description: approval.target_name,
        request_data: approval.details,
        reason: approval.reason,
        status: approval.status,
        created_at: approval.created_at,
        reviewed_by: None,
        review_note: None,
        reviewed_at: None,
    };
    
    Ok(Json(detail))
}
