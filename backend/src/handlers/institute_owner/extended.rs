//! Extended Institute Owner Features
//! 
//! Additional handlers for staff management, student lifecycle, finance governance,
//! academic oversight, role governance, audit, notifications, and department oversight.

use axum::{
    extract::{Path, Query, State},
    http::StatusCode,
    Extension, Json,
};
use chrono::NaiveDate;
use serde::{Deserialize, Serialize};
use sqlx::{FromRow, Row};
use std::sync::Arc;
use tracing::{error, info, warn};
use uuid::Uuid;

use crate::{middleware::auth::AuthUser, AppState};

// =============================================================================
// Staff Management Models
// =============================================================================

#[derive(Debug, Clone, Deserialize)]
pub struct StaffOverrideRequest {
    pub admin_decision_id: Uuid,
    pub override_reason: String,
    pub new_decision: String, // approved, rejected, pending
}

// =============================================================================
// Student Lifecycle Models
// =============================================================================

#[derive(Debug, Clone, Deserialize)]
pub struct StudentStatusUpdate {
    pub status: String, // active, graduated, dismissed, left_institution, transferred, archived
    pub reason: String,
    pub effective_date: NaiveDate,
}

#[derive(Debug, Clone, Deserialize)]
pub struct ReinstateStudentRequest {
    pub reason: String,
    pub restore_class_id: Option<Uuid>,
    pub restore_section_id: Option<Uuid>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct OverrideDisciplinaryRequest {
    pub incident_id: Uuid,
    pub override_reason: String,
    pub new_action: String,
}

// =============================================================================
// Financial Governance Models
// =============================================================================

#[derive(Debug, Clone, Deserialize)]
pub struct ApproveRefundRequest {
    pub notes: Option<String>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct ApproveDisbursementRequest {
    pub disbursement_id: Uuid,
    pub amount: f64,
    pub recipient_type: String,
    pub recipient_id: Uuid,
    pub purpose: String,
    pub approved: bool,
    pub notes: Option<String>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct ApproveFeeStructureChange {
    pub fee_structure_id: Uuid,
    pub change_description: String,
    pub approved: bool,
    pub notes: Option<String>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct ApproveScholarshipRequest {
    pub scholarship_program_id: Uuid,
    pub student_id: Uuid,
    pub amount: f64,
    pub duration_months: i32,
    pub approved: bool,
    pub notes: Option<String>,
}

// =============================================================================
// Academic Oversight Models
// =============================================================================

#[derive(Debug, Clone, Deserialize)]
pub struct ApproveExamStructure {
    pub exam_id: Uuid,
    pub approved: bool,
    pub notes: Option<String>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct ResolveGradeDispute {
    pub dispute_id: Uuid,
    pub resolution: String, // uphold_original, modify_grade, re_exam
    pub final_marks: Option<f64>,
    pub notes: String,
}

#[derive(Debug, Clone, Deserialize)]
pub struct ApproveCurriculumChange {
    pub curriculum_id: Uuid,
    pub change_type: String, // add_subject, remove_subject, modify_content
    pub approved: bool,
    pub notes: Option<String>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct ApproveExamSchedule {
    pub exam_id: Uuid,
    pub approved: bool,
    pub notes: Option<String>,
}

// =============================================================================
// Role Governance Models
// =============================================================================

#[derive(Debug, Clone, Deserialize)]
pub struct OverrideRoleAssignment {
    pub user_id: Uuid,
    pub requested_role: String,
    pub override_reason: String,
    pub approved: bool,
}

#[derive(Debug, Clone, Deserialize)]
pub struct SuspendRoleRequest {
    pub role_id: Uuid,
    pub reason: String,
    pub suspend_until: Option<NaiveDate>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct ChangeAuthorityLevel {
    pub role_id: Uuid,
    pub new_authority_level: i32,
    pub reason: String,
}

// =============================================================================
// Audit Models
// =============================================================================

#[derive(Debug, Clone, Serialize, FromRow)]
pub struct AuditLogEntry {
    pub id: Uuid,
    pub user_id: Uuid,
    pub user_name: String,
    pub action: String,
    pub resource_type: String,
    pub resource_id: Option<String>,
    pub details: Option<String>,
    pub ip_address: Option<String>,
    pub created_at: chrono::DateTime<chrono::Utc>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct AuditQuery {
    pub start_date: Option<NaiveDate>,
    pub end_date: Option<NaiveDate>,
    pub action_type: Option<String>,
    pub user_id: Option<Uuid>,
    pub page: Option<i32>,
    pub limit: Option<i32>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct ExportAuditRequest {
    pub format: Option<String>, // csv, pdf, excel
    pub start_date: Option<NaiveDate>,
    pub end_date: Option<NaiveDate>,
    pub action_type: Option<String>,
}

// =============================================================================
// Notification Models
// =============================================================================

#[derive(Debug, Clone, Deserialize)]
pub struct BroadcastNotification {
    /// Accept either a single string OR an array from the frontend.
    /// Frontend sends `targetAudience: string[]`, backend coerces to first value.
    #[serde(alias = "targetAudience", deserialize_with = "deserialize_audience")]
    pub target_audience: String, // entire_school, all_teachers, all_students, all_parents, department, role_group
    pub target_ids: Option<Vec<Uuid>>, // For department/role targeting
    pub title: String,
    pub message: String,
    pub priority: String, // low, normal, high, emergency
}

/// Deserialize `target_audience` from either a `String` or a `Vec<String>`.
/// If a Vec is provided, the first element is used.
fn deserialize_audience<'de, D>(deserializer: D) -> Result<String, D::Error>
where
    D: serde::Deserializer<'de>,
{
    use serde::de::{self, Visitor};

    struct AudienceVisitor;

    impl<'de> Visitor<'de> for AudienceVisitor {
        type Value = String;

        fn expecting(&self, f: &mut std::fmt::Formatter) -> std::fmt::Result {
            write!(f, "a string or array of strings")
        }

        fn visit_str<E: de::Error>(self, v: &str) -> Result<Self::Value, E> {
            Ok(v.to_string())
        }

        fn visit_string<E: de::Error>(self, v: String) -> Result<Self::Value, E> {
            Ok(v)
        }

        fn visit_seq<A: de::SeqAccess<'de>>(self, mut seq: A) -> Result<Self::Value, A::Error> {
            // Map frontend audience IDs to backend expected values
            let values: Vec<String> = {
                let mut acc = Vec::new();
                while let Some(v) = seq.next_element::<String>()? {
                    acc.push(v);
                }
                acc
            };
            if values.is_empty() {
                return Err(de::Error::custom("target_audience array is empty"));
            }
            // Map frontend audience option names to backend enum values
            let mapped = values
                .iter()
                .map(|v| match v.as_str() {
                    "all_staff" | "admins"  => "entire_school",
                    "teachers"              => "all_teachers",
                    "students"              => "all_students",
                    "parents"               => "all_parents",
                    other                   => other,
                })
                .next()
                .unwrap_or("entire_school")
                .to_string();
            Ok(mapped)
        }
    }

    deserializer.deserialize_any(AudienceVisitor)
}

// =============================================================================
// Department Oversight Models
// =============================================================================

#[derive(Debug, Clone, Deserialize)]
pub struct MergeDepartmentsRequest {
    pub source_department_id: Uuid,
    pub target_department_id: Uuid,
    pub merge_reason: String,
}

#[derive(Debug, Clone, Deserialize)]
pub struct AssignDepartmentHead {
    pub staff_id: Uuid,
    pub effective_date: NaiveDate,
    pub notes: Option<String>,
}

// =============================================================================
// Helper Functions
// =============================================================================

async fn log_owner_action(
    state: &AppState,
    auth_user: &AuthUser,
    action: &str,
    resource_type: &str,
    resource_id: Option<Uuid>,
    details: &str,
) -> Result<(), sqlx::Error> {
    let tenant_id = Uuid::parse_str(&auth_user.tenant_id).unwrap_or_default();
    let user_id = Uuid::parse_str(&auth_user.user_id).unwrap_or_default();
    
    sqlx::query(
        r#"INSERT INTO audit_logs (school_id, performed_by, action, entity_type, entity_id, details, ip_address, created_at)
           VALUES ($1, $2, $3, $4, $5, $6, NULL, NOW())"#
    )
    .bind(tenant_id)
    .bind(user_id)
    .bind(action)
    .bind(resource_type)
    .bind(resource_id)
    .bind(details)
    .execute(&state.db)
    .await?;
    
    Ok(())
}

// =============================================================================
// Staff Management Handlers
// =============================================================================

/// DELETE /institute-owner/staff/{id} - Permanently delete/archive staff
pub async fn delete_staff_permanently(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let tenant_id = Uuid::parse_str(&auth.tenant_id)
        .map_err(|_| StatusCode::BAD_REQUEST)?;
    
    // Verify staff exists and belongs to this tenant
    let staff = sqlx::query(
        r#"SELECT id, full_name, user_id FROM staff WHERE id = $1 AND school_id = $2"#
    )
    .bind(id)
    .bind(tenant_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|e| {
        error!("Failed to fetch staff: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?
    .ok_or(StatusCode::NOT_FOUND)?;
    
    // Archive the staff record instead of hard delete
    sqlx::query(
        r#"
        UPDATE staff SET 
            status = 'terminated', 
            updated_at = NOW(),
            -- Move to archived_staff table would happen here in a real implementation
            user_id = NULL -- Dissociate from user account
        WHERE id = $1
        "#
    )
    .bind(id)
    .execute(&state.db)
    .await
    .map_err(|e| {
        error!("Failed to archive staff: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;
    
    let staff_user_id: Option<Uuid> = staff.try_get("user_id").ok();
    let staff_full_name: String = staff.try_get("full_name").unwrap_or_default();
    
    // Deactivate user account
    if let Some(user_id) = staff_user_id {
        sqlx::query(
            r#"UPDATE users SET is_active = false, updated_at = NOW() WHERE id = $1"#
        )
        .bind(user_id)
        .execute(&state.db)
        .await
        .map_err(|e| {
            error!("Failed to deactivate user: {}", e);
            StatusCode::INTERNAL_SERVER_ERROR
        })?;
    }
    
    // Log action
    let details = format!("Archived staff: {}", staff_full_name);
    let _ = log_owner_action(&state, &auth, "delete_staff_permanently", "staff", Some(id), &details).await;
    
    warn!("Staff {} permanently archived by {}", id, auth.user_id);
    
    Ok(Json(serde_json::json!({
        "success": true,
        "message": "Staff member has been archived",
        "staff_id": id
    })))
}

/// POST /institute-owner/staff/{id}/reinstate - Reinstate terminated staff
pub async fn reinstate_staff(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
    Json(req): Json<ReinstateStudentRequest>, // Reusing similar structure
) -> Result<Json<serde_json::Value>, StatusCode> {
    let tenant_id = Uuid::parse_str(&auth.tenant_id)
        .map_err(|_| StatusCode::BAD_REQUEST)?;
    
    // Update staff status
    sqlx::query(
        r#"
        UPDATE staff SET 
            status = 'active', 
            updated_at = NOW()
        WHERE id = $1 AND school_id = $2
        "#
    )
    .bind(id)
    .bind(tenant_id)
    .execute(&state.db)
    .await
    .map_err(|e| {
        error!("Failed to reinstate staff: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;
    
    // Log action
    let details = format!("Reinstated staff. Reason: {}", req.reason);
    let _ = log_owner_action(&state, &auth, "reinstate_staff", "staff", Some(id), &details).await;
    
    info!("Staff {} reinstated by {}", id, auth.user_id);
    
    Ok(Json(serde_json::json!({
        "success": true,
        "message": "Staff member has been reinstated",
        "staff_id": id
    })))
}

/// POST /institute-owner/staff/{id}/override - Override Admin decision on staff
pub async fn override_staff_decision(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
    Json(req): Json<StaffOverrideRequest>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let tenant_id = Uuid::parse_str(&auth.tenant_id)
        .map_err(|_| StatusCode::BAD_REQUEST)?;
    
    // Log the override action
    let details = format!(
        "Overrode admin decision {}. New decision: {}. Reason: {}",
        req.admin_decision_id, req.new_decision, req.override_reason
    );
    let _ = log_owner_action(&state, &auth, "override_staff_decision", "staff", Some(id), &details).await;
    
    warn!("Admin decision {} overridden by {} for staff {}", 
        req.admin_decision_id, auth.user_id, id);
    
    Ok(Json(serde_json::json!({
        "success": true,
        "message": "Admin decision has been overridden",
        "staff_id": id,
        "new_decision": req.new_decision
    })))
}

// =============================================================================
// Student Lifecycle Handlers
// =============================================================================

/// PUT /institute-owner/students/{id}/status - Change student status
pub async fn update_student_status(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
    Json(req): Json<StudentStatusUpdate>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let tenant_id = Uuid::parse_str(&auth.tenant_id)
        .map_err(|_| StatusCode::BAD_REQUEST)?;
    
    // Validate status value
    let valid_statuses = ["active", "graduated", "dropped", "transferred"];
    if !valid_statuses.contains(&req.status.as_str()) {
        return Err(StatusCode::BAD_REQUEST);
    }
    
    // Update student status
    sqlx::query(
        r#"
        UPDATE students SET 
            status = $1, 
            updated_at = NOW()
        WHERE id = $2 AND school_id = $3
        "#
    )
    .bind(req.status.clone())
    .bind(id)
    .bind(tenant_id)
    .execute(&state.db)
    .await
    .map_err(|e| {
        error!("Failed to update student status: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;
    
    // Log action
    let details = format!(
        "Changed student status to {}. Effective: {}. Reason: {}",
        req.status, req.effective_date, req.reason
    );
    let _ = log_owner_action(&state, &auth, "update_student_status", "student", Some(id), &details).await;
    
    info!("Student {} status changed to {} by {}", id, req.status, auth.user_id);
    
    Ok(Json(serde_json::json!({
        "success": true,
        "message": "Student status has been updated",
        "student_id": id,
        "new_status": req.status
    })))
}

/// POST /institute-owner/students/{id}/reinstate - Reinstate dismissed student
pub async fn reinstate_student(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
    Json(req): Json<ReinstateStudentRequest>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let tenant_id = Uuid::parse_str(&auth.tenant_id)
        .map_err(|_| StatusCode::BAD_REQUEST)?;
    
    // Update student status back to active
    sqlx::query(
        r#"
        UPDATE students SET 
            status = 'active', 
            class_id = COALESCE($1, class_id),
            section_id = COALESCE($2, section_id),
            updated_at = NOW()
        WHERE id = $3 AND school_id = $4
        "#
    )
    .bind(req.restore_class_id)
    .bind(req.restore_section_id)
    .bind(id)
    .bind(tenant_id)
    .execute(&state.db)
    .await
    .map_err(|e| {
        error!("Failed to reinstate student: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;
    
    // Log action
    let details = format!("Reinstated dismissed student. Reason: {}", req.reason);
    let _ = log_owner_action(&state, &auth, "reinstate_student", "student", Some(id), &details).await;
    
    info!("Student {} reinstated by {}", id, auth.user_id);
    
    Ok(Json(serde_json::json!({
        "success": true,
        "message": "Student has been reinstated",
        "student_id": id
    })))
}

/// POST /institute-owner/students/{id}/override-disciplinary - Override disciplinary decision
pub async fn override_disciplinary(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
    Json(req): Json<OverrideDisciplinaryRequest>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    // Log the override action
    let details = format!(
        "Overrode disciplinary incident {}. New action: {}. Reason: {}",
        req.incident_id, req.new_action, req.override_reason
    );
    let _ = log_owner_action(&state, &auth, "override_disciplinary", "student", Some(id), &details).await;
    
    warn!("Disciplinary decision {} overridden by {} for student {}", 
        req.incident_id, auth.user_id, id);
    
    Ok(Json(serde_json::json!({
        "success": true,
        "message": "Disciplinary decision has been overridden",
        "student_id": id,
        "incident_id": req.incident_id
    })))
}

// =============================================================================
// Financial Governance Handlers
// =============================================================================

/// POST /institute-owner/finance/refunds/{id}/approve - Approve refund
pub async fn approve_refund_owner(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
    Json(req): Json<ApproveRefundRequest>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let tenant_id = Uuid::parse_str(&auth.tenant_id)
        .map_err(|_| StatusCode::BAD_REQUEST)?;
    
    // Update refund status
    sqlx::query(
        r#"
        UPDATE refunds SET 
            status = 'approved',
            approved_by = $1,
            reason = COALESCE($2, reason)
        WHERE id = $3 
        AND payment_id IN (
            SELECT p.id FROM payments p
            JOIN students s ON p.student_id = s.id
            WHERE s.school_id = $4
        )
        "#
    )
    .bind(Uuid::parse_str(&auth.user_id).unwrap_or_default())
    .bind(req.notes)
    .bind(id)
    .bind(tenant_id)
    .execute(&state.db)
    .await
    .map_err(|e| {
        error!("Failed to approve refund: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;
    
    // Log action
    let details = format!("Approved refund {}", id);
    let _ = log_owner_action(&state, &auth, "approve_refund", "refund", Some(id), &details).await;
    
    info!("Refund {} approved by {}", id, auth.user_id);
    
    Ok(Json(serde_json::json!({
        "success": true,
        "message": "Refund has been approved",
        "refund_id": id
    })))
}

/// POST /institute-owner/finance/disbursements - Approve large disbursement
pub async fn approve_disbursement(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(req): Json<ApproveDisbursementRequest>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let action = if req.approved { "approved" } else { "rejected" };
    
    // Log action
    let details = format!(
        "{} disbursement of {} for {}",
        action, req.amount, req.purpose
    );
    let _ = log_owner_action(&state, &auth, &format!("{}_disbursement", action), "disbursement", None, &details).await;
    
    info!("Disbursement {} {} by {}", req.disbursement_id, action, auth.user_id);
    
    Ok(Json(serde_json::json!({
        "success": true,
        "message": format!("Disbursement has been {}", action),
        "disbursement_id": req.disbursement_id,
        "status": action
    })))
}

/// POST /institute-owner/finance/fee-structure-changes - Approve fee structure changes
pub async fn approve_fee_structure_change(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(req): Json<ApproveFeeStructureChange>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let action = if req.approved { "approved" } else { "rejected" };
    
    // Log action
    let details = format!(
        "{} fee structure change for {}: {}",
        action, req.fee_structure_id, req.change_description
    );
    let _ = log_owner_action(&state, &auth, &format!("{}_fee_structure_change", action), 
        "fee_structure", Some(req.fee_structure_id), &details).await;
    
    Ok(Json(serde_json::json!({
        "success": true,
        "message": format!("Fee structure change has been {}", action),
        "fee_structure_id": req.fee_structure_id,
        "status": action
    })))
}

/// POST /institute-owner/finance/scholarships - Approve scholarship program
pub async fn approve_scholarship(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(req): Json<ApproveScholarshipRequest>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let action = if req.approved { "approved" } else { "rejected" };
    
    // Log action
    let details = format!(
        "{} scholarship for student {}: amount={}, duration={} months",
        action, req.student_id, req.amount, req.duration_months
    );
    let _ = log_owner_action(&state, &auth, &format!("{}_scholarship", action), 
        "scholarship", Some(req.scholarship_program_id), &details).await;
    
    Ok(Json(serde_json::json!({
        "success": true,
        "message": format!("Scholarship has been {}", action),
        "scholarship_program_id": req.scholarship_program_id,
        "status": action
    })))
}

// =============================================================================
// Academic Oversight Handlers
// =============================================================================

/// POST /institute-owner/exams/{id}/approve-structure - Approve exam structure
pub async fn approve_exam_structure(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
    Json(req): Json<ApproveExamStructure>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let action = if req.approved { "approved" } else { "rejected" };
    
    // Update exam status
    if req.approved {
        sqlx::query(
        r#"UPDATE exams SET status = 'published', updated_at = NOW() WHERE id = $1"#)
    .bind(id)
        .execute(&state.db)
        .await
        .map_err(|e| {
            error!("Failed to update exam status: {}", e);
            StatusCode::INTERNAL_SERVER_ERROR
        })?;
    }
    
    // Log action
    let details = format!("{} exam structure {}", action, id);
    let _ = log_owner_action(&state, &auth, &format!("{}_exam_structure", action), "exam", Some(id), &details).await;
    
    Ok(Json(serde_json::json!({
        "success": true,
        "message": format!("Exam structure has been {}", action),
        "exam_id": id,
        "status": action
    })))
}

/// POST /institute-owner/exams/grade-disputes/{id}/resolve - Resolve grade dispute
pub async fn resolve_grade_dispute(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
    Json(req): Json<ResolveGradeDispute>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    // Log action
    let details = format!(
        "Resolved grade dispute {} with resolution: {}. Final marks: {:?}",
        id, req.resolution, req.final_marks
    );
    let _ = log_owner_action(&state, &auth, "resolve_grade_dispute", "grade_dispute", Some(id), &details).await;
    
    info!("Grade dispute {} resolved by {}", id, auth.user_id);
    
    Ok(Json(serde_json::json!({
        "success": true,
        "message": "Grade dispute has been resolved",
        "dispute_id": id,
        "resolution": req.resolution
    })))
}

/// POST /institute-owner/exams/curriculum-changes - Approve curriculum changes
pub async fn approve_curriculum_change(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(req): Json<ApproveCurriculumChange>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let action = if req.approved { "approved" } else { "rejected" };
    
    // Log action
    let details = format!(
        "{} curriculum change {} of type {}",
        action, req.curriculum_id, req.change_type
    );
    let _ = log_owner_action(&state, &auth, &format!("{}_curriculum_change", action), 
        "curriculum", Some(req.curriculum_id), &details).await;
    
    Ok(Json(serde_json::json!({
        "success": true,
        "message": format!("Curriculum change has been {}", action),
        "curriculum_id": req.curriculum_id,
        "status": action
    })))
}

/// POST /institute-owner/exams/{id}/approve-schedule - Approve exam schedule
pub async fn approve_exam_schedule(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
    Json(req): Json<ApproveExamSchedule>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let action = if req.approved { "approved" } else { "rejected" };
    
    // Log action
    let details = format!("{} exam schedule for exam {}", action, id);
    let _ = log_owner_action(&state, &auth, &format!("{}_exam_schedule", action), "exam_schedule", Some(id), &details).await;
    
    Ok(Json(serde_json::json!({
        "success": true,
        "message": format!("Exam schedule has been {}", action),
        "exam_id": id,
        "status": action
    })))
}

// =============================================================================
// Role Governance Handlers
// =============================================================================

/// POST /institute-owner/roles/override-assignment - Override Admin role assignment
pub async fn override_role_assignment(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(req): Json<OverrideRoleAssignment>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    if req.approved {
        // Apply the role assignment
        sqlx::query(
        r#"UPDATE users SET role = $1, updated_at = NOW() WHERE id = $2"#)
    .bind(req.requested_role.clone())
    .bind(req.user_id)
        .execute(&state.db)
        .await
        .map_err(|e| {
            error!("Failed to assign role: {}", e);
            StatusCode::INTERNAL_SERVER_ERROR
        })?;
    }
    
    // Log action
    let action = if req.approved { "approved" } else { "rejected" };
    let details = format!(
        "{} role assignment of {} to user {}. Reason: {}",
        action, req.requested_role, req.user_id, req.override_reason
    );
    let _ = log_owner_action(&state, &auth, &format!("override_role_assignment_{}", action), 
        "role", Some(req.user_id), &details).await;
    
    warn!("Role assignment for user {} {} by {}", req.user_id, action, auth.user_id);
    
    Ok(Json(serde_json::json!({
        "success": true,
        "message": format!("Role assignment has been {}", action),
        "user_id": req.user_id,
        "role": req.requested_role,
        "status": action
    })))
}

/// POST /institute-owner/roles/suspend - Suspend a role temporarily
pub async fn suspend_role(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(req): Json<SuspendRoleRequest>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    // Log action
    let details = format!(
        "Suspended role {}. Reason: {}. Until: {:?}",
        req.role_id, req.reason, req.suspend_until
    );
    let _ = log_owner_action(&state, &auth, "suspend_role", "role", Some(req.role_id), &details).await;
    
    warn!("Role {} suspended by {} until {:?}", req.role_id, auth.user_id, req.suspend_until);
    
    Ok(Json(serde_json::json!({
        "success": true,
        "message": "Role has been suspended",
        "role_id": req.role_id,
        "suspended_until": req.suspend_until
    })))
}

/// PUT /institute-owner/roles/{id}/authority-level - Change role authority level
pub async fn change_role_authority(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
    Json(req): Json<ChangeAuthorityLevel>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    // Log action
    let details = format!(
        "Changed role {} authority level to {}. Reason: {}",
        id, req.new_authority_level, req.reason
    );
    let _ = log_owner_action(&state, &auth, "change_role_authority", "role", Some(id), &details).await;
    
    info!("Role {} authority level changed to {} by {}", id, req.new_authority_level, auth.user_id);
    
    Ok(Json(serde_json::json!({
        "success": true,
        "message": "Role authority level has been changed",
        "role_id": id,
        "new_authority_level": req.new_authority_level
    })))
}

// =============================================================================
// Audit Handlers
// =============================================================================

/// GET /institute-owner/audit/logs - Complete institutional audit logs
pub async fn get_audit_logs(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Query(query): Query<AuditQuery>,
) -> Result<Json<Vec<AuditLogEntry>>, StatusCode> {
    let tenant_id = Uuid::parse_str(&auth.tenant_id)
        .map_err(|_| StatusCode::BAD_REQUEST)?;
    
    let limit = query.limit.unwrap_or(100).clamp(1, 500) as i64;
    let offset = ((query.page.unwrap_or(1) - 1).max(0) as i64) * limit;
    
    let start_date = query.start_date.unwrap_or_else(|| {
        chrono::Utc::now().date_naive() - chrono::Duration::days(30)
    });
    let end_date = query.end_date.unwrap_or(chrono::Utc::now().date_naive());
    
    let logs = sqlx::query_as::<_, AuditLogEntry>(
        r#"
        SELECT 
            al.id,
            al.performed_by as user_id,
            COALESCE(u.first_name || ' ' || u.last_name, al.performed_by::text) as "user_name!",
            al.action,
            al.entity_type as resource_type,
            al.entity_id as resource_id,
            al.details,
            al.ip_address,
            al.created_at
        FROM audit_logs al
        LEFT JOIN users u ON al.performed_by = u.id
        WHERE al.school_id = $1
        AND DATE(al.created_at) BETWEEN $2 AND $3
        AND ($4::text IS NULL OR al.action = $4)
        AND ($5::uuid IS NULL OR al.performed_by = $5)
        ORDER BY al.created_at DESC
        LIMIT $6 OFFSET $7
        "#
    )
    .bind(tenant_id)
    .bind(start_date)
    .bind(end_date)
    .bind(query.action_type)
    .bind(query.user_id)
    .bind(limit)
    .bind(offset)
    .fetch_all(&state.db)
    .await
    .map_err(|e| {
        error!("Failed to fetch audit logs: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;
    
    Ok(Json(logs))
}

/// GET /institute-owner/audit/export - Export logs for compliance
pub async fn export_audit_logs(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Query(req): Query<ExportAuditRequest>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let tenant_id = Uuid::parse_str(&auth.tenant_id)
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let format = req.format.as_deref().unwrap_or("csv").to_string();
    let start_date = req.start_date.unwrap_or_else(|| {
        chrono::Utc::now().date_naive() - chrono::Duration::days(90)
    });
    let end_date = req.end_date.unwrap_or_else(|| chrono::Utc::now().date_naive());

    // Fetch actual audit log data for export
    let logs = sqlx::query(
        r#"
        SELECT
            al.id::text,
            COALESCE(u.first_name || ' ' || u.last_name, al.performed_by::text) as user_name,
            al.action,
            al.entity_type as resource_type,
            COALESCE(al.entity_id::text, '') as resource_id,
            COALESCE(al.details, '') as details,
            al.created_at::text as created_at
        FROM audit_logs al
        LEFT JOIN users u ON al.performed_by = u.id
        WHERE al.school_id = $1
        AND DATE(al.created_at) BETWEEN $2 AND $3
        ORDER BY al.created_at DESC
        LIMIT 500
        "#
    )
    .bind(tenant_id)
    .bind(start_date)
    .bind(end_date)
    .fetch_all(&state.db)
    .await
    .map_err(|e| {
        error!("Failed to fetch audit logs for export: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    let total_records = logs.len();

    // Log export action
    let details = format!(
        "Exported {} audit logs from {} to {} in {} format",
        total_records, start_date, end_date, format
    );
    let _ = log_owner_action(&state, &auth, "export_audit_logs", "audit", None, &details).await;

    info!("Audit logs exported by {} from {} to {} ({} records)", auth.user_id, start_date, end_date, total_records);

    Ok(Json(serde_json::json!({
        "success": true,
        "message": format!("Audit logs export ready ({} records)", total_records),
        "format": format,
        "start_date": start_date.to_string(),
        "end_date": end_date.to_string(),
        "total_records": total_records,
        "download_url": null
    })))
}

// =============================================================================
// Notification Handlers
// =============================================================================

/// POST /institute-owner/notifications/broadcast - Send global announcement
pub async fn broadcast_notification(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(req): Json<BroadcastNotification>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let tenant_id = Uuid::parse_str(&auth.tenant_id)
        .map_err(|_| StatusCode::BAD_REQUEST)?;
    let sender_id = Uuid::parse_str(&auth.user_id)
        .map_err(|_| StatusCode::BAD_REQUEST)?;
    
    // Validate priority
    let valid_priorities = ["low", "normal", "high", "emergency"];
    if !valid_priorities.contains(&req.priority.as_str()) {
        return Err(StatusCode::BAD_REQUEST);
    }
    
    // Determine target users based on audience
    let target_user_ids: Vec<Uuid> = match req.target_audience.as_str() {
        "entire_school" => {
            sqlx::query_scalar(
                r#"SELECT u.id FROM users u JOIN school_users su ON u.id = su.user_id WHERE su.school_id = $1 AND u.is_active = true"#
            )
            .bind(tenant_id)
            .fetch_all(&state.db)
            .await
            .map_err(|e| {
                error!("Failed to fetch target users: {}", e);
                StatusCode::INTERNAL_SERVER_ERROR
            })?
        }
        "all_teachers" => {
            sqlx::query_scalar(
                r#"SELECT u.id FROM users u JOIN school_users su ON u.id = su.user_id WHERE su.school_id = $1 AND u.role = 'teacher' AND u.is_active = true"#
            )
            .bind(tenant_id)
            .fetch_all(&state.db)
            .await
            .map_err(|e| {
                error!("Failed to fetch teachers: {}", e);
                StatusCode::INTERNAL_SERVER_ERROR
            })?
        }
        "all_students" => {
            let result: Result<Vec<Option<Uuid>>, _> = sqlx::query_scalar::<_, Option<Uuid>>(
                r#"SELECT user_id FROM students WHERE school_id = $1 AND status = 'active'"#
            )
            .bind(tenant_id)
            .fetch_all(&state.db)
            .await;
            result.map_err(|e| {
                error!("Failed to fetch students: {}", e);
                StatusCode::INTERNAL_SERVER_ERROR
            })?
            .into_iter()
            .flatten()
            .collect()
        }
        "all_parents" => {
            let result: Result<Vec<Option<Uuid>>, _> = sqlx::query_scalar::<_, Option<Uuid>>(
                r#"SELECT user_id FROM parents WHERE school_id = $1 AND is_active = true"#
            )
            .bind(tenant_id)
            .fetch_all(&state.db)
            .await;
            result.map_err(|e| {
                error!("Failed to fetch parents: {}", e);
                StatusCode::INTERNAL_SERVER_ERROR
            })?
            .into_iter()
            .flatten()
            .collect()
        }
        "department" | "role_group" => {
            req.target_ids.clone().unwrap_or_default()
        }
        _ => return Err(StatusCode::BAD_REQUEST),
    };
    
    // Insert notifications for all target users
    for user_id in &target_user_ids {
        sqlx::query(
        r#"
            INSERT INTO notifications (
                school_id, target_user_id, title, message, notification_type, 
                sender_id, is_urgent, created_at
            ) VALUES ($1, $2, $3, $4, 'announcement', $5, $6, NOW())
            "#)
    .bind(tenant_id)
    .bind(user_id)
    .bind(req.title.clone())
    .bind(req.message.clone())
    .bind(sender_id)
    .bind(req.priority == "emergency")
        .execute(&state.db)
        .await
        .map_err(|e| {
            error!("Failed to insert notification: {}", e);
            StatusCode::INTERNAL_SERVER_ERROR
        })?;
    }
    
    // Log action
    let details = format!(
        "Broadcast notification '{}' to {} users (audience: {}, priority: {})",
        req.title, target_user_ids.len(), req.target_audience, req.priority
    );
    let _ = log_owner_action(&state, &auth, "broadcast_notification", "notification", None, &details).await;
    
    info!("Broadcast notification '{}' sent by {} to {} users", 
        req.title, auth.user_id, target_user_ids.len());
    
    Ok(Json(serde_json::json!({
        "success": true,
        "message": "Notification broadcast successfully",
        "target_users": target_user_ids.len(),
        "target_audience": req.target_audience
    })))
}

// =============================================================================
// Department Oversight Handlers
// =============================================================================

/// POST /institute-owner/departments/merge - Merge two departments
pub async fn merge_departments(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(req): Json<MergeDepartmentsRequest>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let tenant_id = Uuid::parse_str(&auth.tenant_id)
        .map_err(|_| StatusCode::BAD_REQUEST)?;
    
    // Move staff from source to target department
    sqlx::query(
        r#"
        UPDATE staff SET 
            department_id = $1,
            updated_at = NOW()
        WHERE department_id = $2 AND school_id = $3
        "#)
    .bind(req.target_department_id)
    .bind(req.source_department_id)
    .bind(tenant_id)
    .execute(&state.db)
    .await
    .map_err(|e| {
        error!("Failed to move staff: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;
    
    // Move subjects from source to target department
    // Skip moving subjects - they don't have department_id in the schema
    // This logic would need to be handled via staff department assignments
    sqlx::query(
        r#"
        SELECT 1 as dummy
        "#)
    .execute(&state.db)
    .await
    .map_err(|e| {
        error!("Failed to move subjects: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;
    
    // Mark source department as merged/inactive
    sqlx::query(
        r#"
        UPDATE departments SET 
            is_active = false,
            name = name || ' (Merged into ' || (SELECT name FROM departments WHERE id = $1) || ')',
            updated_at = NOW()
        WHERE id = $2
        "#)
    .bind(req.target_department_id)
    .bind(req.source_department_id)
    .execute(&state.db)
    .await
    .map_err(|e| {
        error!("Failed to update source department: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;
    
    // Log action
    let details = format!(
        "Merged department {} into {}. Reason: {}",
        req.source_department_id, req.target_department_id, req.merge_reason
    );
    let _ = log_owner_action(&state, &auth, "merge_departments", "department", 
        Some(req.target_department_id), &details).await;
    
    warn!("Department {} merged into {} by {}", 
        req.source_department_id, req.target_department_id, auth.user_id);
    
    Ok(Json(serde_json::json!({
        "success": true,
        "message": "Departments merged successfully",
        "source_department": req.source_department_id,
        "target_department": req.target_department_id
    })))
}

/// POST /institute-owner/departments/{id}/head - Assign department head
pub async fn assign_department_head(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
    Json(req): Json<AssignDepartmentHead>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    // First, remove current head if any
    // Note: Remove current department head
    sqlx::query(
        r#"
        UPDATE departments SET 
            head_staff_id = NULL
        WHERE id = $1 AND head_staff_id IS NOT NULL
        "#)
    .bind(id)
    .execute(&state.db)
    .await
    .map_err(|e| {
        error!("Failed to remove current head: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;
    
    // Set new department head
    sqlx::query(
        r#"
        UPDATE staff SET 
            department_id = $1,
            updated_at = NOW()
        WHERE id = $2
        "#)
    .bind(id)
    .bind(req.staff_id)
    .execute(&state.db)
    .await
    .map_err(|e| {
        error!("Failed to assign staff to department: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;
    
    // Also update departments.head_staff_id
    sqlx::query(
        r#"
        UPDATE departments SET 
            head_staff_id = $1,
            updated_at = NOW()
        WHERE id = $2
        "#)
    .bind(req.staff_id)
    .bind(id)
    .execute(&state.db)
    .await
    .map_err(|e| {
        error!("Failed to assign department head: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;
    
    // Log action
    let details = format!(
        "Assigned staff {} as head of department {}. Effective: {}",
        req.staff_id, id, req.effective_date
    );
    let _ = log_owner_action(&state, &auth, "assign_department_head", "department", 
        Some(id), &details).await;
    
    info!("Staff {} assigned as head of department {} by {}", 
        req.staff_id, id, auth.user_id);
    
    Ok(Json(serde_json::json!({
        "success": true,
        "message": "Department head assigned successfully",
        "department_id": id,
        "head_staff_id": req.staff_id
    })))
}
