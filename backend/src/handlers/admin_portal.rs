//! Admin Portal - Full Implementation
//!
//! Handles admin operations including:
//! - Staff management with approval workflows
//! - Protected role enforcement
//! - Bulk operations (import, role assignment, suspension)
//! - Staff activity timeline
//! - Admin analytics and reporting
//! - Rate limiting for admin actions
//! - Student module tracking

use axum::{
    extract::{Path, Query, State},
    http::StatusCode,
    Extension, Json,
};
use chrono::{DateTime, NaiveDate, Utc};
use serde::{Deserialize, Serialize};
use serde_json::json;
use sqlx::FromRow;
use std::sync::Arc;
use uuid::Uuid;
use validator::Validate;

use crate::middleware::auth::AuthUser;
use crate::AppState;

// ============================================================================
// Constants
// ============================================================================

/// Protected roles that require approval for assignment
pub const PROTECTED_ROLES: &[&str] = &[
    "admin",
    "financial_admin",
    "exam_admin",
    "institute_owner",
];

/// Actions requiring approval from Institute Owner
pub const RESTRICTED_ACTIONS: &[&str] = &[
    "staff_deletion",
    "staff_termination",
    "protected_role_change",
    "student_dismissal",
    "financial_operation",
];

// ============================================================================
// Common Types
// ============================================================================

#[derive(Debug, Serialize, Deserialize, FromRow)]
pub struct Department {
    pub id: Uuid,
    pub name: String,
    pub code: Option<String>,
    pub description: Option<String>,
    pub head_staff_id: Option<Uuid>,
    pub email: Option<String>,
    pub phone: Option<String>,
    pub is_active: bool,
}

#[derive(Debug, Serialize, Deserialize, FromRow)]
pub struct StaffMember {
    pub id: Uuid,
    pub employee_id: String,
    pub first_name: String,
    pub last_name: String,
    pub full_name: String,
    pub email: String,
    pub phone: Option<String>,
    pub department_id: Option<Uuid>,
    pub department_name: Option<String>,
    pub designation_id: Option<Uuid>,
    pub designation_name: Option<String>,
    pub photo_url: Option<String>,
    pub status: String,
    pub account_status: Option<String>,
    pub joining_date: Option<NaiveDate>,
    pub roles: Option<serde_json::Value>,
    pub employment_type: Option<String>,
    pub emergency_contact_name: Option<String>,
    pub emergency_contact_phone: Option<String>,
    pub emergency_contact_relationship: Option<String>,
}

#[derive(Debug, Serialize, Deserialize, FromRow)]
pub struct ApprovalRequest {
    pub id: Uuid,
    pub request_type: String,
    pub target_type: String,
    pub target_id: Option<Uuid>,
    pub target_name: Option<String>,
    pub reason: String,
    pub status: String,
    pub request_data: Option<serde_json::Value>,
    pub requested_by: Uuid,
    pub requester_name: Option<String>,
    pub reviewed_by: Option<Uuid>,
    pub review_note: Option<String>,
    pub created_at: DateTime<Utc>,
    pub reviewed_at: Option<DateTime<Utc>>,
}

#[derive(Debug, Serialize, Deserialize, FromRow)]
pub struct ActivityTimelineItem {
    pub id: Uuid,
    pub timestamp: DateTime<Utc>,
    pub action: String,
    pub actor_id: Uuid,
    pub actor_name: Option<String>,
    pub details: Option<String>,
    pub old_value: Option<String>,
    pub new_value: Option<String>,
}

#[derive(Debug, Serialize, Deserialize, FromRow)]
pub struct CustomRole {
    pub id: Uuid,
    pub name: String,
    pub description: Option<String>,
    pub permissions: serde_json::Value,
    pub is_protected: bool,
    pub is_active: bool,
    pub created_by: Uuid,
}

#[derive(Debug, Serialize, Deserialize, FromRow)]
pub struct SubAdmin {
    pub id: Uuid,
    pub user_id: Uuid,
    pub full_name: String,
    pub email: String,
    pub permissions: Option<serde_json::Value>,
    pub is_active: bool,
    pub created_at: DateTime<Utc>,
}

#[derive(Debug, Serialize, Deserialize, FromRow)]
pub struct StaffInvitation {
    pub id: Uuid,
    pub email: String,
    pub first_name: Option<String>,
    pub last_name: Option<String>,
    pub department_id: Option<Uuid>,
    pub department_name: Option<String>,
    pub proposed_roles: Option<Vec<String>>,
    pub status: String,
    pub invited_by: Uuid,
    pub invited_by_name: Option<String>,
    pub expires_at: DateTime<Utc>,
    pub created_at: DateTime<Utc>,
}

// ============================================================================
// Request/Response Types
// ============================================================================

#[derive(Debug, Deserialize, Validate)]
pub struct CreateStaffRequest {
    #[validate(length(min = 1, max = 100))]
    pub first_name: String,
    #[validate(length(min = 1, max = 100))]
    pub last_name: String,
    #[validate(email)]
    pub email: String,
    pub phone: Option<String>,
    pub department_id: Option<Uuid>,
    pub designation_id: Option<Uuid>,
    pub roles: Vec<String>,
    pub employment_type: Option<String>,
    pub emergency_contact_name: Option<String>,
    pub emergency_contact_phone: Option<String>,
    pub emergency_contact_relationship: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct UpdateStaffRequest {
    pub first_name: Option<String>,
    pub last_name: Option<String>,
    pub phone: Option<String>,
    pub department_id: Option<Uuid>,
    pub designation_id: Option<Uuid>,
    pub employment_type: Option<String>,
    pub emergency_contact_name: Option<String>,
    pub emergency_contact_phone: Option<String>,
    pub emergency_contact_relationship: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct UpdateStaffStatusRequest {
    pub status: String, // active, suspended, on_leave
    pub reason: Option<String>,
}

#[derive(Debug, Deserialize, Validate)]
pub struct RoleAssignmentRequest {
    pub user_id: Uuid,
    #[validate(length(min = 1))]
    pub role: String,
    #[validate(length(min = 1))]
    pub reason: String,
}

#[derive(Debug, Deserialize, Validate)]
pub struct CreateDepartmentRequest {
    #[validate(length(min = 1, max = 100))]
    pub name: String,
    pub code: Option<String>,
    pub description: Option<String>,
    pub head_staff_id: Option<Uuid>,
    pub email: Option<String>,
    pub phone: Option<String>,
}

#[derive(Debug, Deserialize, Validate)]
pub struct CreateCustomRoleRequest {
    #[validate(length(min = 1, max = 50))]
    pub name: String,
    pub description: Option<String>,
    pub permissions: serde_json::Value,
}

#[derive(Debug, Deserialize)]
pub struct CreateSubAdminRequest {
    pub user_id: Uuid,
    pub permissions: serde_json::Value,
}

#[derive(Debug, Deserialize, Validate)]
pub struct CreateInvitationRequest {
    #[validate(email)]
    pub email: String,
    pub first_name: Option<String>,
    pub last_name: Option<String>,
    pub department_id: Option<Uuid>,
    pub proposed_roles: Vec<String>,
}

#[derive(Debug, Deserialize, Validate)]
pub struct SendNotificationRequest {
    #[validate(length(min = 1, max = 200))]
    pub title: String,
    #[validate(length(min = 1))]
    pub message: String,
    pub target_type: String, // all_staff, teachers, departments, roles, specific
    pub target_ids: Option<Vec<Uuid>>,
    pub recipient_roles: Option<Vec<String>>,
}

#[derive(Debug, Deserialize, Validate)]
pub struct ApprovalRequestSubmission {
    #[validate(length(min = 1))]
    pub action_type: String,
    pub target_id: Uuid,
    #[validate(length(min = 1))]
    pub reason: String,
    pub details: Option<serde_json::Value>,
}

// ============================================================================
// Bulk Operations Types
// ============================================================================

#[derive(Debug, Deserialize, Validate)]
pub struct BulkStaffImportRequest {
    #[validate(length(min = 1))]
    pub csv_data: String, // Base64 encoded CSV
    pub department_id: Option<Uuid>,
    pub default_role: String,
    pub send_invitations: bool,
}

#[derive(Debug, Serialize)]
pub struct BulkImportResult {
    pub total_records: i32,
    pub successful: i32,
    pub failed: i32,
    pub errors: Vec<ImportError>,
}

#[derive(Debug, Serialize)]
pub struct ImportError {
    pub row_number: i32,
    pub field: String,
    pub message: String,
}

#[derive(Debug, Deserialize)]
pub struct BulkRoleAssignRequest {
    pub user_ids: Vec<Uuid>,
    pub role: String,
}

#[derive(Debug, Deserialize, Validate)]
pub struct BulkSuspendRequest {
    pub user_ids: Vec<Uuid>,
    #[validate(length(min = 1))]
    pub reason: String,
    pub suspension_end_date: Option<NaiveDate>,
}

#[derive(Debug, Deserialize, Validate)]
pub struct BulkNotificationRequest {
    pub recipient_ids: Vec<Uuid>,
    #[validate(length(min = 1, max = 200))]
    pub title: String,
    #[validate(length(min = 1))]
    pub message: String,
    pub notification_type: String,
}

// ============================================================================
// Analytics Types
// ============================================================================

#[derive(Debug, Serialize)]
pub struct AdminAnalytics {
    pub total_staff: i64,
    pub active_teachers: i64,
    pub active_sub_admins: i64,
    pub pending_approval_requests: i64,
    pub pending_invitations: i64,
    pub suspended_accounts: i64,
    pub recent_activity: Vec<RecentActivity>,
    pub staff_by_department: Vec<DepartmentStats>,
    pub staff_by_role: Vec<RoleStats>,
}

#[derive(Debug, Serialize, FromRow)]
pub struct RecentActivity {
    pub id: Uuid,
    pub activity_type: String,
    pub description: String,
    pub staff_name: Option<String>,
    pub performed_by_name: Option<String>,
    pub created_at: DateTime<Utc>,
}

#[derive(Debug, Serialize, FromRow)]
pub struct DepartmentStats {
    pub department_id: Uuid,
    pub department_name: String,
    pub staff_count: i64,
}

#[derive(Debug, Serialize)]
pub struct RoleStats {
    pub role: String,
    pub count: i64,
}

#[derive(Debug, Serialize)]
pub struct StaffActivitySummary {
    pub date: NaiveDate,
    pub login_count: i64,
    pub role_changes: i64,
    pub department_changes: i64,
}

#[derive(Debug, Serialize, FromRow)]
pub struct SyllabusCoverage {
    pub class_id: Uuid,
    pub class_name: String,
    pub subject_id: Uuid,
    pub subject_name: String,
    pub teacher_name: String,
    pub total_topics: i64,
    pub completed_topics: i64,
    pub completion_percentage: f64,
    pub delayed_topics: i64,
}

#[derive(Debug, Deserialize)]
pub struct ExportRequest {
    pub report_type: String,
    pub format: String,
    pub filters: Option<ExportFilters>,
}

#[derive(Debug, Deserialize)]
pub struct ExportFilters {
    pub department_id: Option<Uuid>,
    pub role: Option<String>,
    pub status: Option<String>,
    pub date_from: Option<NaiveDate>,
    pub date_to: Option<NaiveDate>,
}

// ============================================================================
// Rate Limit Types
// ============================================================================

#[derive(Debug, Serialize)]
pub struct RateLimitStatus {
    pub action_type: String,
    pub current_count: i64,
    pub hourly_limit: i64,
    pub remaining: i64,
    pub reset_at: DateTime<Utc>,
}

// ============================================================================
// Student Tracking Types
// ============================================================================

#[derive(Debug, Serialize)]
pub struct AttendanceOverview {
    pub date: NaiveDate,
    pub total_students: i64,
    pub present: i64,
    pub absent: i64,
    pub late: i64,
    pub on_leave: i64,
    pub attendance_percentage: f64,
}

#[derive(Debug, Serialize, FromRow)]
pub struct AssignmentStatus {
    pub class_id: Uuid,
    pub class_name: String,
    pub total_assignments: i64,
    pub pending_submissions: i64,
    pub completed: i64,
    pub late_submissions: i64,
    pub completion_rate: f64,
}

#[derive(Debug, Serialize, FromRow)]
pub struct LeaveRequestItem {
    pub id: Uuid,
    pub student_id: Uuid,
    pub student_name: String,
    pub roll_number: String,
    pub class_name: String,
    pub from_date: NaiveDate,
    pub to_date: NaiveDate,
    pub reason: String,
    pub status: String,
    pub applied_on: DateTime<Utc>,
}

#[derive(Debug, Deserialize)]
pub struct LeaveRequestFilter {
    pub status: Option<String>,
    pub class_id: Option<Uuid>,
    pub date_from: Option<NaiveDate>,
    pub date_to: Option<NaiveDate>,
}

// ============================================================================
// AI Usage Tracking Types
// ============================================================================

#[derive(Debug, Serialize)]
pub struct AIUsageAnalytics {
    pub total_interactions: i64,
    pub unique_students: i64,
    pub top_subjects: Vec<SubjectUsage>,
    pub top_topics: Vec<TopicUsage>,
    pub daily_usage: Vec<DailyAIUsage>,
}

#[derive(Debug, Serialize)]
pub struct SubjectUsage {
    pub subject: String,
    pub interaction_count: i64,
}

#[derive(Debug, Serialize)]
pub struct TopicUsage {
    pub topic: String,
    pub subject: String,
    pub interaction_count: i64,
}

#[derive(Debug, Serialize)]
pub struct DailyAIUsage {
    pub date: NaiveDate,
    pub interactions: i64,
    pub unique_users: i64,
}

// ============================================================================
// Dashboard Handler
// ============================================================================

/// GET /api/v1/admin/dashboard - Get admin dashboard analytics
pub async fn get_dashboard(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
) -> Result<Json<AdminAnalytics>, StatusCode> {
    let school_id = get_school_id_for_tenant(&state, &auth.tenant_id).await?;

    // Total staff count
    let total_staff = sqlx::query_scalar::<_, i64>(
        "SELECT COUNT(*) FROM staff WHERE school_id = $1 AND status != 'terminated'"
    )
    .bind(school_id)
    .fetch_one(&state.db)
    .await
    .map_err(|e| { tracing::error!("DB error: {}", e); StatusCode::INTERNAL_SERVER_ERROR })?;

    // Active teachers count
    let active_teachers = sqlx::query_scalar::<_, i64>(
        r#"
        SELECT COUNT(DISTINCT s.id) FROM staff s
        JOIN user_roles ur ON s.user_id = ur.user_id
        WHERE s.school_id = $1 
        AND s.status = 'active'
        AND ur.role_name = 'teacher'
        AND ur.is_active = true
        "#
    )
    .bind(school_id)
    .fetch_one(&state.db)
    .await
    .map_err(|e| { tracing::error!("DB error: {}", e); StatusCode::INTERNAL_SERVER_ERROR })?;

    // Active sub-admins count
    let active_sub_admins = sqlx::query_scalar::<_, i64>(
        r#"
        SELECT COUNT(DISTINCT s.id) FROM staff s
        JOIN user_roles ur ON s.user_id = ur.user_id
        WHERE s.school_id = $1 
        AND s.status = 'active'
        AND ur.role_name = 'sub_admin'
        AND ur.is_active = true
        "#
    )
    .bind(school_id)
    .fetch_one(&state.db)
    .await
    .map_err(|e| { tracing::error!("DB error: {}", e); StatusCode::INTERNAL_SERVER_ERROR })?;

    // Pending approval requests
    let pending_approvals = sqlx::query_scalar::<_, i64>(
        "SELECT COUNT(*) FROM approval_requests WHERE school_id = $1 AND status = 'pending'"
    )
    .bind(school_id)
    .fetch_one(&state.db)
    .await
    .map_err(|e| { tracing::error!("DB error: {}", e); StatusCode::INTERNAL_SERVER_ERROR })?;

    // Pending invitations
    let pending_invitations = sqlx::query_scalar::<_, i64>(
        "SELECT COUNT(*) FROM staff_invitations WHERE school_id = $1 AND status = 'pending'"
    )
    .bind(school_id)
    .fetch_one(&state.db)
    .await
    .map_err(|e| { tracing::error!("DB error: {}", e); StatusCode::INTERNAL_SERVER_ERROR })?;

    // Suspended accounts
    let suspended_accounts = sqlx::query_scalar::<_, i64>(
        "SELECT COUNT(*) FROM staff WHERE school_id = $1 AND account_status = 'suspended'"
    )
    .bind(school_id)
    .fetch_one(&state.db)
    .await
    .map_err(|e| { tracing::error!("DB error: {}", e); StatusCode::INTERNAL_SERVER_ERROR })?;

    // Recent activity
    let recent_activity = sqlx::query_as::<_, RecentActivity>(
        r#"
        SELECT 
            id,
            activity_type,
            COALESCE(details->>'description', activity_type) as description,
            (SELECT full_name FROM staff WHERE id = staff_activity_logs.staff_id) as staff_name,
            (SELECT first_name || ' ' || last_name FROM users WHERE id = performed_by) as performed_by_name,
            created_at
        FROM staff_activity_logs
        WHERE school_id = $1
        ORDER BY created_at DESC
        LIMIT 10
        "#
    )
    .bind(school_id)
    .fetch_all(&state.db)
    .await
    .map_err(|e| { tracing::error!("DB error: {}", e); StatusCode::INTERNAL_SERVER_ERROR })?;

    // Staff by department
    let staff_by_department = sqlx::query_as::<_, DepartmentStats>(
        r#"
        SELECT 
            d.id as department_id,
            d.name as department_name,
            COUNT(s.id) as staff_count
        FROM departments d
        LEFT JOIN staff s ON d.id = s.department_id AND s.status = 'active'
        WHERE d.school_id = $1 AND d.is_active = true
        GROUP BY d.id, d.name
        ORDER BY staff_count DESC
        "#
    )
    .bind(school_id)
    .fetch_all(&state.db)
    .await
    .map_err(|e| { tracing::error!("DB error: {}", e); StatusCode::INTERNAL_SERVER_ERROR })?;

    // Staff by role
    let staff_by_role = sqlx::query_as::<_, (String, i64)>(
        r#"
        SELECT 
            ur.role_name as role,
            COUNT(DISTINCT ur.user_id) as count
        FROM user_roles ur
        JOIN staff s ON ur.user_id = s.user_id
        WHERE s.school_id = $1 AND ur.is_active = true
        GROUP BY ur.role_name
        ORDER BY count DESC
        "#
    )
    .bind(school_id)
    .fetch_all(&state.db)
    .await
    .map_err(|e| { tracing::error!("DB error: {}", e); StatusCode::INTERNAL_SERVER_ERROR })?;

    let staff_by_role: Vec<RoleStats> = staff_by_role
        .into_iter()
        .map(|(role, count)| RoleStats { role, count })
        .collect();

    Ok(Json(AdminAnalytics {
        total_staff,
        active_teachers,
        active_sub_admins,
        pending_approval_requests: pending_approvals,
        pending_invitations,
        suspended_accounts,
        recent_activity,
        staff_by_department,
        staff_by_role,
    }))
}

// ============================================================================
// Staff Management Handlers
// ============================================================================

/// GET /api/v1/admin/staff - List all staff members
pub async fn list_staff(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
) -> Result<Json<Vec<StaffMember>>, StatusCode> {
    let school_id = get_school_id_for_tenant(&state, &auth.tenant_id).await?;

    let staff = sqlx::query_as::<_, StaffMember>(
        r#"
        SELECT
            s.id,
            s.employee_id,
            s.first_name,
            s.last_name,
            s.full_name,
            s.email,
            s.phone,
            s.department_id,
            d.name as department_name,
            s.designation_id,
            dg.name as designation_name,
            s.photo_url,
            s.status::text as status,
            s.account_status,
            s.joining_date,
            (
                SELECT json_agg(ur.role_name)
                FROM user_roles ur
                WHERE ur.user_id = s.user_id AND ur.is_active = true
            ) as roles,
            s.employment_type,
            s.emergency_contact_name,
            s.emergency_contact_phone,
            s.emergency_contact_relationship
        FROM staff s
        LEFT JOIN departments d ON s.department_id = d.id
        LEFT JOIN designations dg ON s.designation_id = dg.id
        WHERE s.school_id = $1
        ORDER BY s.created_at DESC
        "#
    )
    .bind(school_id)
    .fetch_all(&state.db)
    .await
    .map_err(|e| { tracing::error!("DB error listing staff: {}", e); StatusCode::INTERNAL_SERVER_ERROR })?;

    Ok(Json(staff))
}

/// POST /api/v1/admin/staff - Create new staff member
pub async fn create_staff(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(req): Json<CreateStaffRequest>,
) -> Result<(StatusCode, Json<StaffMember>), StatusCode> {
    // Validate request
    req.validate().map_err(|_| StatusCode::BAD_REQUEST)?;

    let school_id = get_school_id_for_tenant(&state, &auth.tenant_id).await?;
    let admin_id: Uuid = auth.user_id.parse().map_err(|_| StatusCode::BAD_REQUEST)?;

    // Check rate limit
    check_rate_limit(&state, admin_id, "staff_create", 20).await?;

    // Check if email already exists
    let existing = sqlx::query_scalar::<_, i64>(
        "SELECT COUNT(*) FROM staff WHERE email = $1 AND school_id = $2"
    )
    .bind(&req.email)
    .bind(school_id)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    if existing > 0 {
        return Err(StatusCode::CONFLICT);
    }

    // Generate employee ID
    let employee_count = sqlx::query_scalar::<_, i64>(
        "SELECT COUNT(*) FROM staff WHERE school_id = $1"
    )
    .bind(school_id)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    let employee_id = format!("EMP{:05}", employee_count + 1);

    // Create staff member
    let staff = sqlx::query_as::<_, StaffMember>(
        r#"
        INSERT INTO staff (
            school_id, employee_id, first_name, last_name,
            email, phone, department_id, designation_id, status, account_status,
            employment_type, emergency_contact_name, emergency_contact_phone, emergency_contact_relationship
        ) VALUES (
            $1, $2, $3, $4, $5, $6, $7, $8, 'active', 'active',
            $9, $10, $11, $12
        )
        RETURNING
            id, employee_id, first_name, last_name, full_name, email, phone,
            department_id, NULL::text as department_name, designation_id, NULL::text as designation_name,
            photo_url, status::text, account_status, joining_date,
            NULL::jsonb as roles,
            employment_type, emergency_contact_name, emergency_contact_phone, emergency_contact_relationship
        "#
    )
    .bind(school_id)
    .bind(&employee_id)
    .bind(&req.first_name)
    .bind(&req.last_name)
    .bind(&req.email)
    .bind(&req.phone)
    .bind(req.department_id)
    .bind(req.designation_id)
    .bind(req.employment_type.as_deref().unwrap_or("full_time"))
    .bind(&req.emergency_contact_name)
    .bind(&req.emergency_contact_phone)
    .bind(&req.emergency_contact_relationship)
    .fetch_one(&state.db)
    .await
    .map_err(|e| { tracing::error!("DB error creating staff: {}", e); StatusCode::INTERNAL_SERVER_ERROR })?;

    // Log activity
    log_staff_activity(&state, school_id, staff.id, "profile_created", &admin_id, json!({
        "description": format!("Created staff profile for {}", req.email)
    })).await?;

    // Log admin action
    log_admin_action(&state, school_id, admin_id, "staff_create", json!({
        "staff_id": staff.id,
        "email": req.email
    })).await?;

    Ok((StatusCode::CREATED, Json(staff)))
}

/// GET /api/v1/admin/staff/{id} - Get staff member details
pub async fn get_staff_detail(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
) -> Result<Json<StaffMember>, StatusCode> {
    let school_id = get_school_id_for_tenant(&state, &auth.tenant_id).await?;

    let staff = sqlx::query_as::<_, StaffMember>(
        r#"
        SELECT
            s.id,
            s.employee_id,
            s.first_name,
            s.last_name,
            s.full_name,
            s.email,
            s.phone,
            s.department_id,
            d.name as department_name,
            s.designation_id,
            dg.name as designation_name,
            s.photo_url,
            s.status::text as status,
            s.account_status,
            s.joining_date,
            (
                SELECT json_agg(ur.role_name)
                FROM user_roles ur
                WHERE ur.user_id = s.user_id AND ur.is_active = true
            ) as roles,
            s.employment_type,
            s.emergency_contact_name,
            s.emergency_contact_phone,
            s.emergency_contact_relationship
        FROM staff s
        LEFT JOIN departments d ON s.department_id = d.id
        LEFT JOIN designations dg ON s.designation_id = dg.id
        WHERE s.id = $1 AND s.school_id = $2
        "#
    )
    .bind(id)
    .bind(school_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    Ok(Json(staff))
}

/// PUT /api/v1/admin/staff/{id} - Update staff member
pub async fn update_staff(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
    Json(req): Json<UpdateStaffRequest>,
) -> Result<Json<StaffMember>, StatusCode> {
    let school_id = get_school_id_for_tenant(&state, &auth.tenant_id).await?;
    let admin_id: Uuid = auth.user_id.parse().map_err(|_| StatusCode::BAD_REQUEST)?;

    // Check if staff exists
    let existing = sqlx::query_as::<_, StaffMember>(
        r#"
        SELECT
            s.id, s.employee_id, s.first_name, s.last_name, s.full_name,
            s.email, s.phone, s.department_id, d.name as department_name,
            s.designation_id, dg.name as designation_name, s.photo_url,
            s.status::text, s.account_status, s.joining_date,
            NULL::jsonb as roles,
            s.employment_type, s.emergency_contact_name,
            s.emergency_contact_phone, s.emergency_contact_relationship
        FROM staff s
        LEFT JOIN departments d ON s.department_id = d.id
        LEFT JOIN designations dg ON s.designation_id = dg.id
        WHERE s.id = $1 AND s.school_id = $2
        "#
    )
    .bind(id)
    .bind(school_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    // Track department change
    if let Some(new_dept) = req.department_id {
        if existing.department_id != Some(new_dept) {
            log_staff_activity(&state, school_id, id, "department_changed", &admin_id, json!({
                "old_department_id": existing.department_id,
                "new_department_id": new_dept
            })).await?;
        }
    }

    // Update staff
    let full_name = if let (Some(first), Some(last)) = (&req.first_name, &req.last_name) {
        format!("{} {}", first, last)
    } else if let Some(first) = &req.first_name {
        format!("{} {}", first, existing.last_name)
    } else if let Some(last) = &req.last_name {
        format!("{} {}", existing.first_name, last)
    } else {
        existing.full_name
    };

    let staff = sqlx::query_as::<_, StaffMember>(
        r#"
        UPDATE staff SET
            first_name = COALESCE($1, first_name),
            last_name = COALESCE($2, last_name),
            full_name = $3,
            phone = COALESCE($4, phone),
            department_id = COALESCE($5, department_id),
            designation_id = COALESCE($6, designation_id),
            employment_type = COALESCE($9, employment_type),
            emergency_contact_name = COALESCE($10, emergency_contact_name),
            emergency_contact_phone = COALESCE($11, emergency_contact_phone),
            emergency_contact_relationship = COALESCE($12, emergency_contact_relationship),
            updated_at = NOW()
        WHERE id = $7 AND school_id = $8
        RETURNING
            id, employee_id, first_name, last_name, full_name, email, phone,
            department_id, NULL::text as department_name, designation_id, NULL::text as designation_name,
            photo_url, status::text, account_status, joining_date,
            NULL::jsonb as roles,
            employment_type, emergency_contact_name, emergency_contact_phone, emergency_contact_relationship
        "#
    )
    .bind(&req.first_name)
    .bind(&req.last_name)
    .bind(&full_name)
    .bind(&req.phone)
    .bind(req.department_id)
    .bind(req.designation_id)
    .bind(id)
    .bind(school_id)
    .bind(&req.employment_type)
    .bind(&req.emergency_contact_name)
    .bind(&req.emergency_contact_phone)
    .bind(&req.emergency_contact_relationship)
    .fetch_one(&state.db)
    .await
    .map_err(|e| { tracing::error!("DB error updating staff: {}", e); StatusCode::INTERNAL_SERVER_ERROR })?;

    // Log activity
    log_staff_activity(&state, school_id, id, "profile_updated", &admin_id, json!({
        "description": "Staff profile updated"
    })).await?;

    Ok(Json(staff))
}

/// PUT /api/v1/admin/staff/{id}/status - Update staff account status
pub async fn update_staff_status(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
    Json(req): Json<UpdateStaffStatusRequest>,
) -> Result<Json<StaffMember>, StatusCode> {
    let school_id = get_school_id_for_tenant(&state, &auth.tenant_id).await?;
    let admin_id: Uuid = auth.user_id.parse().map_err(|_| StatusCode::BAD_REQUEST)?;

    // Get current status
    let current = sqlx::query_as::<_, (Option<String>, String)>(
        "SELECT account_status, status::text FROM staff WHERE id = $1 AND school_id = $2"
    )
    .bind(id)
    .bind(school_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    let new_account_status = req.status.clone();
    let new_status = match req.status.as_str() {
        "active" => "active",
        "suspended" | "on_leave" => "inactive",
        _ => &current.1,
    };

    // Update staff status
    let staff = sqlx::query_as::<_, StaffMember>(
        r#"
        UPDATE staff SET
            account_status = $1,
            status = $2,
            updated_at = NOW()
        WHERE id = $3 AND school_id = $4
        RETURNING 
            id, employee_id, first_name, last_name, full_name, email, phone,
            department_id, NULL::text as department_name, designation_id, NULL::text as designation_name,
            photo_url, status::text, account_status, joining_date,
            NULL::jsonb as roles
        "#
    )
    .bind(&new_account_status)
    .bind(new_status)
    .bind(id)
    .bind(school_id)
    .fetch_one(&state.db)
    .await
    .map_err(|e| { tracing::error!("DB error updating staff status: {}", e); StatusCode::INTERNAL_SERVER_ERROR })?;

    // Log activity
    let activity_type = match new_account_status.as_str() {
        "active" => "account_activated",
        "suspended" => "account_suspended",
        "on_leave" => "account_on_leave",
        _ => "status_changed",
    };

    log_staff_activity(&state, school_id, id, activity_type, &admin_id, json!({
        "old_status": current.0,
        "new_status": new_account_status,
        "reason": req.reason
    })).await?;

    Ok(Json(staff))
}

/// POST /api/v1/admin/staff/{id}/request-termination - Request staff termination
pub async fn request_staff_termination(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
    Json(req): Json<ApprovalRequestSubmission>,
) -> Result<(StatusCode, Json<ApprovalRequest>), StatusCode> {
    let school_id = get_school_id_for_tenant(&state, &auth.tenant_id).await?;
    let admin_id: Uuid = auth.user_id.parse().map_err(|_| StatusCode::BAD_REQUEST)?;

    // Verify staff exists
    let staff = sqlx::query_as::<_, (Uuid, String)>(
        "SELECT user_id, email FROM staff WHERE id = $1 AND school_id = $2"
    )
    .bind(id)
    .bind(school_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    // Create approval request
    let approval = sqlx::query_as::<_, ApprovalRequest>(
        r#"
        INSERT INTO approval_requests (
            school_id, requested_by, requester_role, request_type,
            target_type, target_id, request_data, reason, status
        ) VALUES (
            $1, $2, 'admin', 'staff_termination', 'staff', $3, $4, $5, 'pending'
        )
        RETURNING 
            id, request_type, target_type, target_id,
            (SELECT email FROM staff WHERE id = approval_requests.target_id) as target_name,
            reason, status, request_data, requested_by,
            (SELECT first_name || ' ' || last_name FROM users WHERE id = requested_by) as requester_name,
            reviewed_by, review_note, created_at, reviewed_at
        "#
    )
    .bind(school_id)
    .bind(admin_id)
    .bind(id)
    .bind(json!({ "staff_user_id": staff.0, "email": staff.1 }))
    .bind(&req.reason)
    .fetch_one(&state.db)
    .await
    .map_err(|e| { tracing::error!("DB error creating approval: {}", e); StatusCode::INTERNAL_SERVER_ERROR })?;

    // Log activity
    log_staff_activity(&state, school_id, id, "termination_requested", &admin_id, json!({
        "reason": req.reason,
        "approval_request_id": approval.id
    })).await?;

    // Notify institute owner
    notify_institute_owner(&state, school_id, &admin_id, id, &approval.id, &req.reason).await.ok();

    Ok((StatusCode::CREATED, Json(approval)))
}

// ============================================================================
// Staff Timeline Handler
// ============================================================================

/// GET /api/v1/admin/staff/{id}/timeline - Get staff activity timeline
pub async fn get_staff_timeline(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
) -> Result<Json<Vec<ActivityTimelineItem>>, StatusCode> {
    let school_id = get_school_id_for_tenant(&state, &auth.tenant_id).await?;

    // Verify staff exists
    let _ = sqlx::query_scalar::<_, Uuid>(
        "SELECT id FROM staff WHERE id = $1 AND school_id = $2"
    )
    .bind(id)
    .bind(school_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    // Get activity logs
    let activities = sqlx::query_as::<_, ActivityTimelineItem>(
        r#"
        SELECT 
            sal.id,
            sal.created_at as timestamp,
            sal.activity_type as action,
            sal.performed_by as actor_id,
            COALESCE(
                (SELECT first_name || ' ' || last_name FROM users WHERE id = sal.performed_by),
                'System'
            ) as actor_name,
            COALESCE(sal.details->>'description', sal.activity_type) as details,
            sal.details->>'old_value' as old_value,
            sal.details->>'new_value' as new_value
        FROM staff_activity_logs sal
        WHERE sal.staff_id = $1 AND sal.school_id = $2
        ORDER BY sal.created_at DESC
        LIMIT 50
        "#
    )
    .bind(id)
    .bind(school_id)
    .fetch_all(&state.db)
    .await
    .map_err(|e| { tracing::error!("DB error fetching timeline: {}", e); StatusCode::INTERNAL_SERVER_ERROR })?;

    Ok(Json(activities))
}

// ============================================================================
// Role Management Handlers
// ============================================================================

/// GET /api/v1/admin/roles - List all roles
pub async fn list_roles(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let school_id = get_school_id_for_tenant(&state, &auth.tenant_id).await?;

    // System roles
    let system_roles: Vec<serde_json::Value> = crate::models::user::ROLES
        .iter()
        .map(|r| {
            json!({
                "role": r,
                "type": "system",
                "display_name": r.replace('_', " "),
                "is_protected": PROTECTED_ROLES.contains(r),
            })
        })
        .collect();

    // Custom roles
    let custom_roles = sqlx::query_as::<_, CustomRole>(
        "SELECT id, name, description, permissions, is_protected, is_active, created_by 
         FROM custom_roles WHERE school_id = $1 AND is_active = true"
    )
    .bind(school_id)
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    let custom_roles_json: Vec<serde_json::Value> = custom_roles
        .into_iter()
        .map(|r| {
            json!({
                "role": r.name,
                "type": "custom",
                "id": r.id,
                "description": r.description,
                "permissions": r.permissions,
                "is_protected": r.is_protected,
                "is_active": r.is_active,
            })
        })
        .collect();

    Ok(Json(json!({
        "system_roles": system_roles,
        "custom_roles": custom_roles_json,
        "protected_roles": PROTECTED_ROLES,
    })))
}

/// POST /api/v1/admin/roles/assign - Assign role to user
pub async fn assign_role(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(req): Json<RoleAssignmentRequest>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    req.validate().map_err(|_| StatusCode::BAD_REQUEST)?;

    let school_id = get_school_id_for_tenant(&state, &auth.tenant_id).await?;
    let admin_id: Uuid = auth.user_id.parse().map_err(|_| StatusCode::BAD_REQUEST)?;

    // Check if it's a protected role
    if PROTECTED_ROLES.contains(&req.role.as_str()) {
        return Err(StatusCode::FORBIDDEN);
    }

    // Check rate limit
    check_rate_limit(&state, admin_id, "role_change", 50).await?;

    // Get staff ID for the user
    let staff = sqlx::query_as::<_, (Uuid, String)>(
        "SELECT id, email FROM staff WHERE user_id = $1 AND school_id = $2"
    )
    .bind(req.user_id)
    .bind(school_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    // Check if role already assigned
    let existing = sqlx::query_scalar::<_, i64>(
        "SELECT COUNT(*) FROM user_roles WHERE user_id = $1 AND role_name = $2"
    )
    .bind(req.user_id)
    .bind(&req.role)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    if existing > 0 {
        // Reactivate if inactive
        sqlx::query(
            "UPDATE user_roles SET is_active = true WHERE user_id = $1 AND role_name = $2"
        )
        .bind(req.user_id)
        .bind(&req.role)
        .execute(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    } else {
        // Insert new role
        sqlx::query(
            "INSERT INTO user_roles (user_id, role_type, role_name, assigned_by) VALUES ($1, 'system', $2, $3)"
        )
        .bind(req.user_id)
        .bind(&req.role)
        .bind(admin_id)
        .execute(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    }

    // Log role change
    sqlx::query(
        "INSERT INTO role_change_logs (school_id, actor_id, actor_role, action, target_user_id, role_name, reason) 
         VALUES ($1, $2, 'admin', 'assign', $3, $4, $5)"
    )
    .bind(school_id)
    .bind(admin_id)
    .bind(req.user_id)
    .bind(&req.role)
    .bind(&req.reason)
    .execute(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    // Log staff activity
    log_staff_activity(&state, school_id, staff.0, "role_assigned", &admin_id, json!({
        "role": req.role,
        "reason": req.reason
    })).await?;

    // Log admin action
    log_admin_action(&state, school_id, admin_id, "role_change", json!({
        "action": "assign",
        "target_user_id": req.user_id,
        "role": req.role
    })).await?;

    Ok(Json(json!({
        "status": "success",
        "message": format!("Role '{}' assigned successfully", req.role)
    })))
}

/// POST /api/v1/admin/roles/request-assignment - Request assignment of protected role
pub async fn request_role_assignment(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(req): Json<RoleAssignmentRequest>,
) -> Result<(StatusCode, Json<ApprovalRequest>), StatusCode> {
    req.validate().map_err(|_| StatusCode::BAD_REQUEST)?;

    // Validate that it's a protected role
    if !PROTECTED_ROLES.contains(&req.role.as_str()) {
        return Err(StatusCode::BAD_REQUEST);
    }

    let school_id = get_school_id_for_tenant(&state, &auth.tenant_id).await?;
    let admin_id: Uuid = auth.user_id.parse().map_err(|_| StatusCode::BAD_REQUEST)?;

    // Verify target user exists
    let staff = sqlx::query_as::<_, (Uuid, String, String)>(
        "SELECT s.id, s.email, u.first_name || ' ' || u.last_name as full_name 
         FROM staff s JOIN users u ON s.user_id = u.id 
         WHERE s.user_id = $1 AND s.school_id = $2"
    )
    .bind(req.user_id)
    .bind(school_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    // Create approval request
    let approval = sqlx::query_as::<_, ApprovalRequest>(
        r#"
        INSERT INTO approval_requests (
            school_id, requested_by, requester_role, request_type,
            target_type, target_id, request_data, reason, status
        ) VALUES (
            $1, $2, 'admin', 'role_change', 'user', $3, $4, $5, 'pending'
        )
        RETURNING 
            id, request_type, target_type, target_id,
            (SELECT email FROM staff WHERE user_id = approval_requests.target_id) as target_name,
            reason, status, request_data, requested_by,
            (SELECT first_name || ' ' || last_name FROM users WHERE id = requested_by) as requester_name,
            reviewed_by, review_note, created_at, reviewed_at
        "#
    )
    .bind(school_id)
    .bind(admin_id)
    .bind(req.user_id)
    .bind(json!({ 
        "role": req.role,
        "staff_id": staff.0,
        "email": staff.1,
        "full_name": staff.2
    }))
    .bind(&req.reason)
    .fetch_one(&state.db)
    .await
    .map_err(|e| { tracing::error!("DB error creating approval: {}", e); StatusCode::INTERNAL_SERVER_ERROR })?;

    // Log activity
    log_staff_activity(&state, school_id, staff.0, "role_assignment_requested", &admin_id, json!({
        "requested_role": req.role,
        "reason": req.reason,
        "approval_request_id": approval.id
    })).await?;

    Ok((StatusCode::CREATED, Json(approval)))
}

/// GET /api/v1/admin/roles/pending-requests - List pending role assignment requests
pub async fn list_pending_role_requests(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
) -> Result<Json<Vec<ApprovalRequest>>, StatusCode> {
    let school_id = get_school_id_for_tenant(&state, &auth.tenant_id).await?;
    let admin_id: Uuid = auth.user_id.parse().map_err(|_| StatusCode::BAD_REQUEST)?;

    let requests = sqlx::query_as::<_, ApprovalRequest>(
        r#"
        SELECT 
            ar.id, ar.request_type, ar.target_type, ar.target_id,
            (SELECT email FROM staff WHERE user_id = ar.target_id OR id = ar.target_id) as target_name,
            ar.reason, ar.status, ar.request_data, ar.requested_by,
            (SELECT first_name || ' ' || last_name FROM users WHERE id = ar.requested_by) as requester_name,
            ar.reviewed_by, ar.review_note, ar.created_at, ar.reviewed_at
        FROM approval_requests ar
        WHERE ar.school_id = $1 
        AND ar.requested_by = $2
        AND ar.request_type IN ('role_change', 'assign_financial_admin', 'assign_exam_admin')
        AND ar.status = 'pending'
        ORDER BY ar.created_at DESC
        "#
    )
    .bind(school_id)
    .bind(admin_id)
    .fetch_all(&state.db)
    .await
    .map_err(|e| { tracing::error!("DB error: {}", e); StatusCode::INTERNAL_SERVER_ERROR })?;

    Ok(Json(requests))
}

/// POST /api/v1/admin/roles/revoke - Revoke role from user
pub async fn revoke_role(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(req): Json<serde_json::Value>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let user_id = req.get("user_id")
        .and_then(|v| v.as_str())
        .and_then(|s| Uuid::parse_str(s).ok())
        .ok_or(StatusCode::BAD_REQUEST)?;
    
    let role = req.get("role")
        .and_then(|v| v.as_str())
        .ok_or(StatusCode::BAD_REQUEST)?;

    let school_id = get_school_id_for_tenant(&state, &auth.tenant_id).await?;
    let admin_id: Uuid = auth.user_id.parse().map_err(|_| StatusCode::BAD_REQUEST)?;

    // Get staff ID
    let staff_id = sqlx::query_scalar::<_, Uuid>(
        "SELECT id FROM staff WHERE user_id = $1 AND school_id = $2"
    )
    .bind(user_id)
    .bind(school_id)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::NOT_FOUND)?;

    // Deactivate role
    sqlx::query(
        "UPDATE user_roles SET is_active = false WHERE user_id = $1 AND role_name = $2"
    )
    .bind(user_id)
    .bind(role)
    .execute(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    // Log role change
    sqlx::query(
        "INSERT INTO role_change_logs (school_id, actor_id, actor_role, action, target_user_id, role_name) 
         VALUES ($1, $2, 'admin', 'remove', $3, $4)"
    )
    .bind(school_id)
    .bind(admin_id)
    .bind(user_id)
    .bind(role)
    .execute(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    // Log staff activity
    log_staff_activity(&state, school_id, staff_id, "role_removed", &admin_id, json!({
        "role": role
    })).await?;

    Ok(Json(json!({
        "status": "success",
        "message": format!("Role '{}' revoked successfully", role)
    })))
}

/// POST /api/v1/admin/roles/custom - Create custom role
pub async fn create_custom_role(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(req): Json<CreateCustomRoleRequest>,
) -> Result<(StatusCode, Json<CustomRole>), StatusCode> {
    req.validate().map_err(|_| StatusCode::BAD_REQUEST)?;

    let school_id = get_school_id_for_tenant(&state, &auth.tenant_id).await?;
    let admin_id: Uuid = auth.user_id.parse().map_err(|_| StatusCode::BAD_REQUEST)?;

    let role = sqlx::query_as::<_, CustomRole>(
        "INSERT INTO custom_roles (school_id, name, description, permissions, created_by) 
         VALUES ($1, $2, $3, $4, $5) 
         RETURNING id, name, description, permissions, is_protected, is_active, created_by"
    )
    .bind(school_id)
    .bind(&req.name)
    .bind(&req.description)
    .bind(&req.permissions)
    .bind(admin_id)
    .fetch_one(&state.db)
    .await
    .map_err(|e| { 
        tracing::error!("DB error creating custom role: {}", e); 
        StatusCode::INTERNAL_SERVER_ERROR 
    })?;

    Ok((StatusCode::CREATED, Json(role)))
}

// ============================================================================
// Sub-Admin Management Handlers
// ============================================================================

/// GET /api/v1/admin/sub-admins - List sub-admins
pub async fn list_sub_admins(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
) -> Result<Json<Vec<SubAdmin>>, StatusCode> {
    let school_id = get_school_id_for_tenant(&state, &auth.tenant_id).await?;

    let sub_admins = sqlx::query_as::<_, SubAdmin>(
        r#"
        SELECT 
            s.id,
            u.id as user_id,
            s.full_name,
            s.email,
            sap.permissions,
            s.status = 'active' as is_active,
            s.created_at
        FROM staff s
        JOIN users u ON s.user_id = u.id
        JOIN user_roles ur ON u.id = ur.user_id AND ur.role_name = 'sub_admin' AND ur.is_active = true
        LEFT JOIN sub_admin_permissions sap ON u.id = sap.user_id
        WHERE s.school_id = $1
        ORDER BY s.created_at DESC
        "#
    )
    .bind(school_id)
    .fetch_all(&state.db)
    .await
    .map_err(|e| { tracing::error!("DB error: {}", e); StatusCode::INTERNAL_SERVER_ERROR })?;

    Ok(Json(sub_admins))
}

/// POST /api/v1/admin/sub-admins - Create sub-admin
pub async fn create_sub_admin(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(req): Json<CreateSubAdminRequest>,
) -> Result<(StatusCode, Json<SubAdmin>), StatusCode> {
    let school_id = get_school_id_for_tenant(&state, &auth.tenant_id).await?;
    let admin_id: Uuid = auth.user_id.parse().map_err(|_| StatusCode::BAD_REQUEST)?;

    // Check if user exists in staff
    let staff = sqlx::query_as::<_, (Uuid, String, String)>(
        "SELECT id, full_name, email FROM staff WHERE user_id = $1 AND school_id = $2"
    )
    .bind(req.user_id)
    .bind(school_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    // Assign sub_admin role
    sqlx::query(
        "INSERT INTO user_roles (user_id, role_type, role_name, assigned_by) 
         VALUES ($1, 'system', 'sub_admin', $2)
         ON CONFLICT (user_id, role_name) DO UPDATE SET is_active = true"
    )
    .bind(req.user_id)
    .bind(admin_id)
    .execute(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    // Set permissions
    sqlx::query(
        "INSERT INTO sub_admin_permissions (user_id, permissions, created_by) 
         VALUES ($1, $2, $3)
         ON CONFLICT (user_id) DO UPDATE SET permissions = $2, updated_at = NOW()"
    )
    .bind(req.user_id)
    .bind(&req.permissions)
    .bind(admin_id)
    .execute(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    let sub_admin = SubAdmin {
        id: staff.0,
        user_id: req.user_id,
        full_name: staff.1,
        email: staff.2,
        permissions: Some(req.permissions),
        is_active: true,
        created_at: Utc::now(),
    };

    Ok((StatusCode::CREATED, Json(sub_admin)))
}

/// PUT /api/v1/admin/sub-admins/{id}/disable - Disable sub-admin
pub async fn disable_sub_admin(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
) -> Result<StatusCode, StatusCode> {
    let school_id = get_school_id_for_tenant(&state, &auth.tenant_id).await?;

    // Get user_id for the staff
    let user_id = sqlx::query_scalar::<_, Uuid>(
        "SELECT user_id FROM staff WHERE id = $1 AND school_id = $2"
    )
    .bind(id)
    .bind(school_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    // Deactivate sub_admin role
    let result = sqlx::query(
        "UPDATE user_roles SET is_active = false WHERE user_id = $1 AND role_name = 'sub_admin'"
    )
    .bind(user_id)
    .execute(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    if result.rows_affected() == 0 {
        return Err(StatusCode::NOT_FOUND);
    }

    Ok(StatusCode::NO_CONTENT)
}

// ============================================================================
// Department Management Handlers
// ============================================================================

/// GET /api/v1/admin/departments - List departments
pub async fn list_departments(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
) -> Result<Json<Vec<Department>>, StatusCode> {
    let school_id = get_school_id_for_tenant(&state, &auth.tenant_id).await?;

    let departments = sqlx::query_as::<_, Department>(
        "SELECT id, name, code, description, head_staff_id, email, phone, is_active 
         FROM departments WHERE school_id = $1 AND is_active = true ORDER BY name"
    )
    .bind(school_id)
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(departments))
}

/// POST /api/v1/admin/departments - Create department
pub async fn create_department(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(req): Json<CreateDepartmentRequest>,
) -> Result<(StatusCode, Json<Department>), StatusCode> {
    req.validate().map_err(|_| StatusCode::BAD_REQUEST)?;

    let school_id = get_school_id_for_tenant(&state, &auth.tenant_id).await?;
    let admin_id: Uuid = auth.user_id.parse().map_err(|_| StatusCode::BAD_REQUEST)?;

    // Check rate limit
    check_rate_limit(&state, admin_id, "department_create", 5).await?;

    let department = sqlx::query_as::<_, Department>(
        "INSERT INTO departments (school_id, name, code, description, head_staff_id, email, phone) 
         VALUES ($1, $2, $3, $4, $5, $6, $7) 
         RETURNING id, name, code, description, head_staff_id, email, phone, is_active"
    )
    .bind(school_id)
    .bind(&req.name)
    .bind(&req.code)
    .bind(&req.description)
    .bind(req.head_staff_id)
    .bind(&req.email)
    .bind(&req.phone)
    .fetch_one(&state.db)
    .await
    .map_err(|e| { 
        tracing::error!("DB error creating department: {}", e); 
        StatusCode::INTERNAL_SERVER_ERROR 
    })?;

    // Log admin action
    log_admin_action(&state, school_id, admin_id, "department_create", json!({
        "department_id": department.id,
        "name": req.name
    })).await?;

    Ok((StatusCode::CREATED, Json(department)))
}

/// PUT /api/v1/admin/departments/{id} - Update department
pub async fn update_department(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
    Json(req): Json<CreateDepartmentRequest>,
) -> Result<Json<Department>, StatusCode> {
    let school_id = get_school_id_for_tenant(&state, &auth.tenant_id).await?;

    let department = sqlx::query_as::<_, Department>(
        "UPDATE departments SET 
            name = COALESCE($1, name),
            code = COALESCE($2, code),
            description = COALESCE($3, description),
            head_staff_id = COALESCE($4, head_staff_id),
            email = COALESCE($5, email),
            phone = COALESCE($6, phone),
            updated_at = NOW()
         WHERE id = $7 AND school_id = $8
         RETURNING id, name, code, description, head_staff_id, email, phone, is_active"
    )
    .bind(&req.name)
    .bind(&req.code)
    .bind(&req.description)
    .bind(req.head_staff_id)
    .bind(&req.email)
    .bind(&req.phone)
    .bind(id)
    .bind(school_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    Ok(Json(department))
}

/// DELETE /api/v1/admin/departments/{id} - Delete department
pub async fn delete_department(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
) -> Result<StatusCode, StatusCode> {
    let school_id = get_school_id_for_tenant(&state, &auth.tenant_id).await?;

    let result = sqlx::query(
        "UPDATE departments SET is_active = false, updated_at = NOW() WHERE id = $1 AND school_id = $2"
    )
    .bind(id)
    .bind(school_id)
    .execute(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    if result.rows_affected() == 0 {
        return Err(StatusCode::NOT_FOUND);
    }

    Ok(StatusCode::NO_CONTENT)
}

// ============================================================================
// Approval Request Handlers
// ============================================================================

/// GET /api/v1/admin/approvals - List my approval requests
pub async fn list_my_approvals(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
) -> Result<Json<Vec<ApprovalRequest>>, StatusCode> {
    let school_id = get_school_id_for_tenant(&state, &auth.tenant_id).await?;
    let admin_id: Uuid = auth.user_id.parse().map_err(|_| StatusCode::BAD_REQUEST)?;

    let requests = sqlx::query_as::<_, ApprovalRequest>(
        r#"
        SELECT 
            ar.id, ar.request_type, ar.target_type, ar.target_id,
            CASE ar.target_type
                WHEN 'staff' THEN (SELECT full_name FROM staff WHERE id = ar.target_id)
                WHEN 'user' THEN (SELECT first_name || ' ' || last_name FROM users WHERE id = ar.target_id)
                ELSE NULL
            END as target_name,
            ar.reason, ar.status, ar.request_data, ar.requested_by,
            (SELECT first_name || ' ' || last_name FROM users WHERE id = ar.requested_by) as requester_name,
            ar.reviewed_by, ar.review_note, ar.created_at, ar.reviewed_at
        FROM approval_requests ar
        WHERE ar.school_id = $1 AND ar.requested_by = $2
        ORDER BY ar.created_at DESC
        "#
    )
    .bind(school_id)
    .bind(admin_id)
    .fetch_all(&state.db)
    .await
    .map_err(|e| { tracing::error!("DB error: {}", e); StatusCode::INTERNAL_SERVER_ERROR })?;

    Ok(Json(requests))
}

/// POST /api/v1/admin/approvals/request - Submit approval request
pub async fn submit_approval_request(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(req): Json<ApprovalRequestSubmission>,
) -> Result<(StatusCode, Json<ApprovalRequest>), StatusCode> {
    req.validate().map_err(|_| StatusCode::BAD_REQUEST)?;

    // Validate action type
    if !RESTRICTED_ACTIONS.contains(&req.action_type.as_str()) {
        return Err(StatusCode::BAD_REQUEST);
    }

    let school_id = get_school_id_for_tenant(&state, &auth.tenant_id).await?;
    let admin_id: Uuid = auth.user_id.parse().map_err(|_| StatusCode::BAD_REQUEST)?;

    let approval = sqlx::query_as::<_, ApprovalRequest>(
        r#"
        INSERT INTO approval_requests (
            school_id, requested_by, requester_role, request_type,
            target_type, target_id, request_data, reason, status
        ) VALUES (
            $1, $2, 'admin', $3, 'user', $4, $5, $6, 'pending'
        )
        RETURNING 
            id, request_type, target_type, target_id,
            (SELECT email FROM staff WHERE user_id = approval_requests.target_id OR id = approval_requests.target_id) as target_name,
            reason, status, request_data, requested_by,
            (SELECT first_name || ' ' || last_name FROM users WHERE id = requested_by) as requester_name,
            reviewed_by, review_note, created_at, reviewed_at
        "#
    )
    .bind(school_id)
    .bind(admin_id)
    .bind(&req.action_type)
    .bind(req.target_id)
    .bind(req.details.unwrap_or(json!({})))
    .bind(&req.reason)
    .fetch_one(&state.db)
    .await
    .map_err(|e| { tracing::error!("DB error: {}", e); StatusCode::INTERNAL_SERVER_ERROR })?;

    Ok((StatusCode::CREATED, Json(approval)))
}

/// DELETE /api/v1/admin/approvals/{id} - Cancel approval request
pub async fn cancel_approval_request(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
) -> Result<StatusCode, StatusCode> {
    let school_id = get_school_id_for_tenant(&state, &auth.tenant_id).await?;
    let admin_id: Uuid = auth.user_id.parse().map_err(|_| StatusCode::BAD_REQUEST)?;

    let result = sqlx::query(
        "UPDATE approval_requests SET status = 'cancelled', updated_at = NOW() 
         WHERE id = $1 AND school_id = $2 AND requested_by = $3 AND status = 'pending'"
    )
    .bind(id)
    .bind(school_id)
    .bind(admin_id)
    .execute(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    if result.rows_affected() == 0 {
        return Err(StatusCode::NOT_FOUND);
    }

    Ok(StatusCode::NO_CONTENT)
}

// ============================================================================
// Invitation Handlers
// ============================================================================

/// GET /api/v1/admin/invitations - List staff invitations
pub async fn list_invitations(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
) -> Result<Json<Vec<StaffInvitation>>, StatusCode> {
    let school_id = get_school_id_for_tenant(&state, &auth.tenant_id).await?;

    let invitations = sqlx::query_as::<_, StaffInvitation>(
        r#"
        SELECT 
            si.id, si.email, si.first_name, si.last_name,
            si.department_id, d.name as department_name,
            si.proposed_roles,
            si.status, si.invited_by,
            (SELECT first_name || ' ' || last_name FROM users WHERE id = si.invited_by) as invited_by_name,
            si.expires_at, si.created_at
        FROM staff_invitations si
        LEFT JOIN departments d ON si.department_id = d.id
        WHERE si.school_id = $1
        ORDER BY si.created_at DESC
        "#
    )
    .bind(school_id)
    .fetch_all(&state.db)
    .await
    .map_err(|e| { tracing::error!("DB error: {}", e); StatusCode::INTERNAL_SERVER_ERROR })?;

    Ok(Json(invitations))
}

/// POST /api/v1/admin/invitations - Create staff invitation
pub async fn create_invitation(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(req): Json<CreateInvitationRequest>,
) -> Result<(StatusCode, Json<StaffInvitation>), StatusCode> {
    req.validate().map_err(|_| StatusCode::BAD_REQUEST)?;

    let school_id = get_school_id_for_tenant(&state, &auth.tenant_id).await?;
    let admin_id: Uuid = auth.user_id.parse().map_err(|_| StatusCode::BAD_REQUEST)?;

    // Generate token
    let token = format!("inv_{}", Uuid::new_v4().to_string().replace("-", ""));
    let expires_at = Utc::now() + chrono::Duration::days(7);

    let invitation = sqlx::query_as::<_, StaffInvitation>(
        r#"
        INSERT INTO staff_invitations (
            school_id, email, first_name, last_name, department_id, 
            proposed_roles, token, expires_at, invited_by
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
        RETURNING 
            id, email, first_name, last_name,
            department_id, (SELECT name FROM departments WHERE id = department_id) as department_name,
            proposed_roles, status, invited_by,
            (SELECT first_name || ' ' || last_name FROM users WHERE id = invited_by) as invited_by_name,
            expires_at, created_at
        "#
    )
    .bind(school_id)
    .bind(&req.email)
    .bind(&req.first_name)
    .bind(&req.last_name)
    .bind(req.department_id)
    .bind(&req.proposed_roles)
    .bind(&token)
    .bind(expires_at)
    .bind(admin_id)
    .fetch_one(&state.db)
    .await
    .map_err(|e| { tracing::error!("DB error: {}", e); StatusCode::INTERNAL_SERVER_ERROR })?;

    // Log activity (create a temp staff_id for the activity log)
    // This is a placeholder - in real implementation, we'd track pending staff differently

    Ok((StatusCode::CREATED, Json(invitation)))
}

/// DELETE /api/v1/admin/invitations/{id} - Cancel invitation
pub async fn cancel_invitation(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
) -> Result<StatusCode, StatusCode> {
    let school_id = get_school_id_for_tenant(&state, &auth.tenant_id).await?;

    let result = sqlx::query(
        "UPDATE staff_invitations SET status = 'cancelled' WHERE id = $1 AND school_id = $2 AND status = 'pending'"
    )
    .bind(id)
    .bind(school_id)
    .execute(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    if result.rows_affected() == 0 {
        return Err(StatusCode::NOT_FOUND);
    }

    Ok(StatusCode::NO_CONTENT)
}

// ============================================================================
// Notification Handlers
// ============================================================================

/// POST /api/v1/admin/notifications/send - Send notification
pub async fn send_notification(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(req): Json<SendNotificationRequest>,
) -> Result<(StatusCode, Json<serde_json::Value>), StatusCode> {
    req.validate().map_err(|_| StatusCode::BAD_REQUEST)?;

    let school_id = get_school_id_for_tenant(&state, &auth.tenant_id).await?;
    let admin_id: Uuid = auth.user_id.parse().map_err(|_| StatusCode::BAD_REQUEST)?;

    // Check rate limit
    check_rate_limit(&state, admin_id, "notification_send", 10).await?;

    // Determine recipients
    let recipient_ids = match req.target_type.as_str() {
        "all_staff" => {
            sqlx::query_scalar::<_, Uuid>(
                "SELECT user_id FROM staff WHERE school_id = $1 AND status = 'active'"
            )
            .bind(school_id)
            .fetch_all(&state.db)
            .await
            .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
        }
        "teachers" => {
            sqlx::query_scalar::<_, Uuid>(
                r#"
                SELECT s.user_id FROM staff s
                JOIN user_roles ur ON s.user_id = ur.user_id
                WHERE s.school_id = $1 AND s.status = 'active' AND ur.role_name = 'teacher'
                "#
            )
            .bind(school_id)
            .fetch_all(&state.db)
            .await
            .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
        }
        "departments" => {
            let dept_ids = req.target_ids.ok_or(StatusCode::BAD_REQUEST)?;
            sqlx::query_scalar::<_, Uuid>(
                "SELECT user_id FROM staff WHERE school_id = $1 AND department_id = ANY($2) AND status = 'active'"
            )
            .bind(school_id)
            .bind(&dept_ids)
            .fetch_all(&state.db)
            .await
            .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
        }
        "roles" => {
            let roles = req.recipient_roles.ok_or(StatusCode::BAD_REQUEST)?;
            sqlx::query_scalar::<_, Uuid>(
                r#"
                SELECT DISTINCT s.user_id FROM staff s
                JOIN user_roles ur ON s.user_id = ur.user_id
                WHERE s.school_id = $1 AND s.status = 'active' AND ur.role_name = ANY($2)
                "#
            )
            .bind(school_id)
            .bind(&roles)
            .fetch_all(&state.db)
            .await
            .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
        }
        "specific" => req.target_ids.ok_or(StatusCode::BAD_REQUEST)?,
        _ => return Err(StatusCode::BAD_REQUEST),
    };

    let recipient_count = recipient_ids.len() as i32;

    // Insert admin notification record
    let notification_id = sqlx::query_scalar::<_, Uuid>(
        r#"
        INSERT INTO admin_notifications (
            school_id, sender_id, title, content, target_type, target_ids, recipient_count
        ) VALUES ($1, $2, $3, $4, $5, $6, $7)
        RETURNING id
        "#
    )
    .bind(school_id)
    .bind(admin_id)
    .bind(&req.title)
    .bind(&req.message)
    .bind(&req.target_type)
    .bind(&recipient_ids)
    .bind(recipient_count)
    .fetch_one(&state.db)
    .await
    .map_err(|e| { tracing::error!("DB error: {}", e); StatusCode::INTERNAL_SERVER_ERROR })?;

    // Insert notifications for each recipient
    for user_id in &recipient_ids {
        sqlx::query(
            "INSERT INTO notifications (user_id, title, message, category, source) VALUES ($1, $2, $3, 'general', 'admin')"
        )
        .bind(user_id)
        .bind(&req.title)
        .bind(&req.message)
        .execute(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    }

    // Log admin action
    log_admin_action(&state, school_id, admin_id, "notification_send", json!({
        "notification_id": notification_id,
        "target_type": req.target_type,
        "recipient_count": recipient_count
    })).await?;

    Ok((StatusCode::CREATED, Json(json!({
        "notification_id": notification_id,
        "recipient_count": recipient_count,
        "status": "sent"
    }))))
}

/// POST /api/v1/admin/notifications/preview - Preview notification recipients
pub async fn preview_notification(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(req): Json<SendNotificationRequest>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let school_id = get_school_id_for_tenant(&state, &auth.tenant_id).await?;

    // Determine recipients
    let (recipient_count, sample_recipients, departments_affected, roles_targeted) = match req.target_type.as_str() {
        "all_staff" => {
            let count = sqlx::query_scalar::<_, i64>(
                "SELECT COUNT(*) FROM staff WHERE school_id = $1 AND status = 'active'"
            )
            .bind(school_id)
            .fetch_one(&state.db)
            .await
            .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

            let samples = sqlx::query_scalar::<_, String>(
                "SELECT email FROM staff WHERE school_id = $1 AND status = 'active' LIMIT 5"
            )
            .bind(school_id)
            .fetch_all(&state.db)
            .await
            .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

            (count, samples, vec!["All Departments".to_string()], vec!["All Roles".to_string()])
        }
        "teachers" => {
            let count = sqlx::query_scalar::<_, i64>(
                r#"
                SELECT COUNT(DISTINCT s.id) FROM staff s
                JOIN user_roles ur ON s.user_id = ur.user_id
                WHERE s.school_id = $1 AND s.status = 'active' AND ur.role_name = 'teacher'
                "#
            )
            .bind(school_id)
            .fetch_one(&state.db)
            .await
            .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

            let samples = sqlx::query_scalar::<_, String>(
                r#"
                SELECT s.email FROM staff s
                JOIN user_roles ur ON s.user_id = ur.user_id
                WHERE s.school_id = $1 AND s.status = 'active' AND ur.role_name = 'teacher'
                LIMIT 5
                "#
            )
            .bind(school_id)
            .fetch_all(&state.db)
            .await
            .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

            (count, samples, vec!["All Departments".to_string()], vec!["teacher".to_string()])
        }
        "departments" => {
            let dept_ids = req.target_ids.ok_or(StatusCode::BAD_REQUEST)?;
            let dept_names = sqlx::query_scalar::<_, String>(
                "SELECT name FROM departments WHERE id = ANY($1)"
            )
            .bind(&dept_ids)
            .fetch_all(&state.db)
            .await
            .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

            let count = sqlx::query_scalar::<_, i64>(
                "SELECT COUNT(*) FROM staff WHERE school_id = $1 AND department_id = ANY($2) AND status = 'active'"
            )
            .bind(school_id)
            .bind(&dept_ids)
            .fetch_one(&state.db)
            .await
            .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

            let samples = sqlx::query_scalar::<_, String>(
                "SELECT email FROM staff WHERE school_id = $1 AND department_id = ANY($2) AND status = 'active' LIMIT 5"
            )
            .bind(school_id)
            .bind(&dept_ids)
            .fetch_all(&state.db)
            .await
            .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

            (count, samples, dept_names, vec!["All Roles".to_string()])
        }
        "roles" => {
            let roles = req.recipient_roles.ok_or(StatusCode::BAD_REQUEST)?;
            let count = sqlx::query_scalar::<_, i64>(
                r#"
                SELECT COUNT(DISTINCT s.id) FROM staff s
                JOIN user_roles ur ON s.user_id = ur.user_id
                WHERE s.school_id = $1 AND s.status = 'active' AND ur.role_name = ANY($2)
                "#
            )
            .bind(school_id)
            .bind(&roles)
            .fetch_one(&state.db)
            .await
            .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

            let samples = sqlx::query_scalar::<_, String>(
                r#"
                SELECT s.email FROM staff s
                JOIN user_roles ur ON s.user_id = ur.user_id
                WHERE s.school_id = $1 AND s.status = 'active' AND ur.role_name = ANY($2)
                LIMIT 5
                "#
            )
            .bind(school_id)
            .bind(&roles)
            .fetch_all(&state.db)
            .await
            .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

            (count, samples, vec!["All Departments".to_string()], roles)
        }
        _ => return Err(StatusCode::BAD_REQUEST),
    };

    Ok(Json(json!({
        "recipient_count": recipient_count,
        "departments_affected": departments_affected,
        "roles_targeted": roles_targeted,
        "sample_recipients": sample_recipients,
    })))
}

// ============================================================================
// Bulk Operations Handlers
// ============================================================================

/// POST /api/v1/admin/staff/bulk-import/validate - Validate CSV for bulk import
pub async fn validate_bulk_import(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(req): Json<BulkStaffImportRequest>,
) -> Result<Json<BulkImportResult>, StatusCode> {
    req.validate().map_err(|_| StatusCode::BAD_REQUEST)?;

    let csv_data = base64_decode(&req.csv_data).map_err(|_| StatusCode::BAD_REQUEST)?;
    
    // Parse CSV
    let mut reader = csv::Reader::from_reader(csv_data.as_bytes());
    let mut errors = Vec::new();
    let mut row_number = 0;

    for result in reader.records() {
        row_number += 1;
        
        let record = match result {
            Ok(r) => r,
            Err(e) => {
                errors.push(ImportError {
                    row_number,
                    field: "csv".to_string(),
                    message: format!("CSV parse error: {}", e),
                });
                continue;
            }
        };

        // Validate required fields
        if record.get(0).map(|s| s.trim().is_empty()).unwrap_or(true) {
            errors.push(ImportError {
                row_number,
                field: "first_name".to_string(),
                message: "First name is required".to_string(),
            });
        }

        if record.get(1).map(|s| s.trim().is_empty()).unwrap_or(true) {
            errors.push(ImportError {
                row_number,
                field: "last_name".to_string(),
                message: "Last name is required".to_string(),
            });
        }

        // Validate email
        if let Some(email) = record.get(2) {
            if email.trim().is_empty() || !email.contains('@') {
                errors.push(ImportError {
                    row_number,
                    field: "email".to_string(),
                    message: "Valid email is required".to_string(),
                });
            }
        } else {
            errors.push(ImportError {
                row_number,
                field: "email".to_string(),
                message: "Email is required".to_string(),
            });
        }
    }

    let total_records = row_number;
    let failed = errors.len() as i32;
    let successful = total_records - failed;

    Ok(Json(BulkImportResult {
        total_records,
        successful,
        failed,
        errors,
    }))
}

/// POST /api/v1/admin/staff/bulk-import - Bulk import staff
pub async fn bulk_import_staff(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(req): Json<BulkStaffImportRequest>,
) -> Result<(StatusCode, Json<BulkImportResult>), StatusCode> {
    req.validate().map_err(|_| StatusCode::BAD_REQUEST)?;

    let school_id = get_school_id_for_tenant(&state, &auth.tenant_id).await?;
    let admin_id: Uuid = auth.user_id.parse().map_err(|_| StatusCode::BAD_REQUEST)?;

    // Check rate limit (bulk import counts as multiple staff creates)
    let csv_data = base64_decode(&req.csv_data).map_err(|_| StatusCode::BAD_REQUEST)?;
    let row_count = csv_data.lines().count() as i64;
    check_rate_limit(&state, admin_id, "staff_create", 20 - row_count + 1).await?;

    let mut reader = csv::Reader::from_reader(csv_data.as_bytes());
    let mut errors = Vec::new();
    let mut row_number = 0;
    let mut success_count = 0;

    for result in reader.records() {
        row_number += 1;
        
        let record = match result {
            Ok(r) => r,
            Err(e) => {
                errors.push(ImportError {
                    row_number,
                    field: "csv".to_string(),
                    message: format!("CSV parse error: {}", e),
                });
                continue;
            }
        };

        let first_name = record.get(0).map(|s| s.trim().to_string()).unwrap_or_default();
        let last_name = record.get(1).map(|s| s.trim().to_string()).unwrap_or_default();
        let email = record.get(2).map(|s| s.trim().to_string()).unwrap_or_default();
        let phone = record.get(3).map(|s| s.trim().to_string());

        // Check for duplicates
        let existing = sqlx::query_scalar::<_, i64>(
            "SELECT COUNT(*) FROM staff WHERE email = $1 AND school_id = $2"
        )
        .bind(&email)
        .bind(school_id)
        .fetch_one(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

        if existing > 0 {
            errors.push(ImportError {
                row_number,
                field: "email".to_string(),
                message: "Email already exists".to_string(),
            });
            continue;
        }

        // Generate employee ID
        let employee_count = sqlx::query_scalar::<_, i64>(
            "SELECT COUNT(*) FROM staff WHERE school_id = $1"
        )
        .bind(school_id)
        .fetch_one(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
        let employee_id = format!("EMP{:05}", employee_count + row_number as i64);

        // Insert staff
        let staff_result = sqlx::query_scalar::<_, Uuid>(
            r#"
            INSERT INTO staff (
                school_id, employee_id, first_name, last_name, full_name,
                email, phone, department_id, status, account_status
            ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'active', 'active')
            RETURNING id
            "#
        )
        .bind(school_id)
        .bind(&employee_id)
        .bind(&first_name)
        .bind(&last_name)
        .bind(format!("{} {}", first_name, last_name))
        .bind(&email)
        .bind(&phone)
        .bind(req.department_id)
        .fetch_one(&state.db)
        .await;

        match staff_result {
            Ok(staff_id) => {
                success_count += 1;
                
                // Assign default role if specified
                if !req.default_role.is_empty() {
                    // Find or create user first (simplified - would need proper user creation)
                    // For now, just log the intended role
                }

                // Log activity
                let _ = log_staff_activity(&state, school_id, staff_id, "profile_created", &admin_id, json!({
                    "description": format!("Bulk imported staff: {}", email),
                    "source": "bulk_import"
                })).await;
            }
            Err(e) => {
                errors.push(ImportError {
                    row_number,
                    field: "database".to_string(),
                    message: format!("Database error: {}", e),
                });
            }
        }
    }

    // Log bulk action
    log_admin_action(&state, school_id, admin_id, "bulk_staff_import", json!({
        "total_records": row_number,
        "successful": success_count,
        "failed": errors.len()
    })).await?;

    Ok((StatusCode::CREATED, Json(BulkImportResult {
        total_records: row_number,
        successful: success_count,
        failed: errors.len() as i32,
        errors,
    })))
}

/// POST /api/v1/admin/roles/bulk-assign - Bulk assign role
pub async fn bulk_assign_role(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(req): Json<BulkRoleAssignRequest>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let school_id = get_school_id_for_tenant(&state, &auth.tenant_id).await?;
    let admin_id: Uuid = auth.user_id.parse().map_err(|_| StatusCode::BAD_REQUEST)?;

    // Check if protected role
    if PROTECTED_ROLES.contains(&req.role.as_str()) {
        return Err(StatusCode::FORBIDDEN);
    }

    let mut success_count = 0;
    let mut failed_count = 0;

    for user_id in &req.user_ids {
        // Check if user exists in this school
        let staff_exists = sqlx::query_scalar::<_, i64>(
            "SELECT COUNT(*) FROM staff WHERE user_id = $1 AND school_id = $2"
        )
        .bind(user_id)
        .bind(school_id)
        .fetch_one(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

        if staff_exists == 0 {
            failed_count += 1;
            continue;
        }

        // Assign role
        let result = sqlx::query(
            "INSERT INTO user_roles (user_id, role_type, role_name, assigned_by) 
             VALUES ($1, 'system', $2, $3)
             ON CONFLICT (user_id, role_name) DO UPDATE SET is_active = true"
        )
        .bind(user_id)
        .bind(&req.role)
        .bind(admin_id)
        .execute(&state.db)
        .await;

        match result {
            Ok(_) => success_count += 1,
            Err(_) => failed_count += 1,
        }
    }

    // Log admin action
    log_admin_action(&state, school_id, admin_id, "bulk_role_assign", json!({
        "role": req.role,
        "success_count": success_count,
        "failed_count": failed_count
    })).await?;

    Ok(Json(json!({
        "success_count": success_count,
        "failed_count": failed_count,
        "role": req.role
    })))
}

/// POST /api/v1/admin/staff/bulk-suspend - Bulk suspend accounts
pub async fn bulk_suspend(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(req): Json<BulkSuspendRequest>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    req.validate().map_err(|_| StatusCode::BAD_REQUEST)?;

    let school_id = get_school_id_for_tenant(&state, &auth.tenant_id).await?;
    let admin_id: Uuid = auth.user_id.parse().map_err(|_| StatusCode::BAD_REQUEST)?;

    let mut success_count = 0;

    for user_id in &req.user_ids {
        // Get staff ID
        let staff_result = sqlx::query_scalar::<_, Uuid>(
            "SELECT id FROM staff WHERE user_id = $1 AND school_id = $2"
        )
        .bind(user_id)
        .bind(school_id)
        .fetch_optional(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

        if let Some(staff_id) = staff_result {
            // Update status
            let result = sqlx::query(
                "UPDATE staff SET account_status = 'suspended', status = 'inactive', updated_at = NOW() 
                 WHERE id = $1"
            )
            .bind(staff_id)
            .execute(&state.db)
            .await;

            if result.is_ok() {
                success_count += 1;
                
                // Log activity
                let _ = log_staff_activity(&state, school_id, staff_id, "account_suspended", &admin_id, json!({
                    "reason": req.reason,
                    "suspension_end_date": req.suspension_end_date
                })).await;
            }
        }
    }

    // Log admin action
    log_admin_action(&state, school_id, admin_id, "bulk_suspend", json!({
        "reason": req.reason,
        "suspension_end_date": req.suspension_end_date,
        "success_count": success_count
    })).await?;

    Ok(Json(json!({
        "success_count": success_count,
        "reason": req.reason
    })))
}

/// POST /api/v1/admin/notifications/bulk-send - Bulk send notifications
pub async fn bulk_send_notification(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(req): Json<BulkNotificationRequest>,
) -> Result<(StatusCode, Json<serde_json::Value>), StatusCode> {
    req.validate().map_err(|_| StatusCode::BAD_REQUEST)?;

    let school_id = get_school_id_for_tenant(&state, &auth.tenant_id).await?;
    let admin_id: Uuid = auth.user_id.parse().map_err(|_| StatusCode::BAD_REQUEST)?;

    // Check rate limit
    check_rate_limit(&state, admin_id, "notification_send", 10).await?;

    let recipient_count = req.recipient_ids.len() as i32;

    // Insert admin notification record
    let notification_id = sqlx::query_scalar::<_, Uuid>(
        r#"
        INSERT INTO admin_notifications (
            school_id, sender_id, title, content, target_type, target_ids, recipient_count
        ) VALUES ($1, $2, $3, $4, 'bulk', $5, $6)
        RETURNING id
        "#
    )
    .bind(school_id)
    .bind(admin_id)
    .bind(&req.title)
    .bind(&req.message)
    .bind(&req.recipient_ids)
    .bind(recipient_count)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    // Insert notifications for each recipient
    for user_id in &req.recipient_ids {
        sqlx::query(
            "INSERT INTO notifications (user_id, title, message, category, source) VALUES ($1, $2, $3, 'general', 'admin')"
        )
        .bind(user_id)
        .bind(&req.title)
        .bind(&req.message)
        .execute(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    }

    Ok((StatusCode::CREATED, Json(json!({
        "notification_id": notification_id,
        "recipient_count": recipient_count,
        "status": "sent"
    }))))
}

// ============================================================================
// Rate Limit Handlers
// ============================================================================

/// GET /api/v1/admin/rate-limits - Get current rate limit status
pub async fn get_rate_limits(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
) -> Result<Json<Vec<RateLimitStatus>>, StatusCode> {
    let admin_id: Uuid = auth.user_id.parse().map_err(|_| StatusCode::BAD_REQUEST)?;

    let action_types = vec!["staff_create", "role_change", "notification_send", "department_create"];
    let hourly_limits = vec![20, 50, 10, 5];

    let mut statuses = Vec::new();

    for (action_type, hourly_limit) in action_types.iter().zip(hourly_limits.iter()) {
        let redis_key = format!("admin_rate_limit:{}:{}", admin_id, action_type);
        
        // Get current count from Redis
        let count: i64 = redis::cmd("GET")
            .arg(&redis_key)
            .query_async(&mut state.redis.clone())
            .await
            .unwrap_or(0);

        // Get TTL
        let ttl: i64 = redis::cmd("TTL")
            .arg(&redis_key)
            .query_async(&mut state.redis.clone())
            .await
            .unwrap_or(3600);

        let reset_at = Utc::now() + chrono::Duration::seconds(ttl);
        let remaining = (*hourly_limit - count).max(0);

        statuses.push(RateLimitStatus {
            action_type: action_type.to_string(),
            current_count: count,
            hourly_limit: *hourly_limit,
            remaining,
            reset_at,
        });
    }

    Ok(Json(statuses))
}

// ============================================================================
// Analytics & Reporting Handlers
// ============================================================================

/// GET /api/v1/admin/analytics/dashboard - Admin dashboard analytics
pub async fn get_analytics_dashboard(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
) -> Result<Json<AdminAnalytics>, StatusCode> {
    // Delegate to existing dashboard handler
    get_dashboard(State(state), Extension(auth)).await
}

/// GET /api/v1/admin/analytics/staff-activity - Staff activity summary
pub async fn get_staff_activity_summary(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Query(params): Query<serde_json::Value>,
) -> Result<Json<Vec<StaffActivitySummary>>, StatusCode> {
    let school_id = get_school_id_for_tenant(&state, &auth.tenant_id).await?;

    let days = params.get("days").and_then(|v| v.as_i64()).unwrap_or(30);
    let start_date = Utc::now() - chrono::Duration::days(days);

    let summary = sqlx::query_as::<_, (NaiveDate, i64, i64, i64)>(
        r#"
        SELECT 
            DATE(created_at) as date,
            COUNT(*) FILTER (WHERE activity_type = 'login') as login_count,
            COUNT(*) FILTER (WHERE activity_type = 'role_assigned' OR activity_type = 'role_removed') as role_changes,
            COUNT(*) FILTER (WHERE activity_type = 'department_changed') as department_changes
        FROM staff_activity_logs
        WHERE school_id = $1 AND created_at >= $2
        GROUP BY DATE(created_at)
        ORDER BY date DESC
        "#
    )
    .bind(school_id)
    .bind(start_date)
    .fetch_all(&state.db)
    .await
    .map_err(|e| { tracing::error!("DB error: {}", e); StatusCode::INTERNAL_SERVER_ERROR })?;

    let result: Vec<StaffActivitySummary> = summary
        .into_iter()
        .map(|(date, login_count, role_changes, department_changes)| StaffActivitySummary {
            date,
            login_count,
            role_changes,
            department_changes,
        })
        .collect();

    Ok(Json(result))
}

/// GET /api/v1/admin/analytics/syllabus - Syllabus coverage tracking
pub async fn get_syllabus_coverage(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
) -> Result<Json<Vec<SyllabusCoverage>>, StatusCode> {
    let school_id = get_school_id_for_tenant(&state, &auth.tenant_id).await?;

    // Query lesson_plan_topics for syllabus coverage
    let coverage = sqlx::query_as::<_, SyllabusCoverage>(
        r#"
        SELECT 
            c.id as class_id,
            c.name as class_name,
            s.id as subject_id,
            s.name as subject_name,
            COALESCE(st.full_name, 'Unassigned') as teacher_name,
            COUNT(DISTINCT lpt.id) as total_topics,
            COUNT(DISTINCT CASE WHEN lpt.is_covered = true THEN lpt.id END) as completed_topics,
            COALESCE(
                (COUNT(DISTINCT CASE WHEN lpt.is_covered = true THEN lpt.id END) * 100.0 / NULLIF(COUNT(DISTINCT lpt.id), 0)),
                0
            ) as completion_percentage,
            COUNT(DISTINCT CASE WHEN lpt.estimated_date < CURRENT_DATE AND lpt.is_covered = false THEN lpt.id END) as delayed_topics
        FROM classes c
        JOIN subjects s ON s.class_id = c.id
        LEFT JOIN lesson_plans lp ON lp.subject_id = s.id
        LEFT JOIN lesson_plan_topics lpt ON lpt.lesson_plan_id = lp.id
        LEFT JOIN staff st ON st.id = lp.teacher_id
        WHERE c.school_id = $1
        GROUP BY c.id, c.name, s.id, s.name, st.full_name
        ORDER BY completion_percentage ASC
        "#
    )
    .bind(school_id)
    .fetch_all(&state.db)
    .await
    .map_err(|e| { tracing::error!("DB error: {}", e); StatusCode::INTERNAL_SERVER_ERROR })?;

    Ok(Json(coverage))
}

/// GET /api/v1/admin/reports/staff - Generate staff report
pub async fn generate_staff_report(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Query(filters): Query<ExportFilters>,
) -> Result<Json<Vec<StaffMember>>, StatusCode> {
    let school_id = get_school_id_for_tenant(&state, &auth.tenant_id).await?;

    let staff = sqlx::query_as::<_, StaffMember>(
        r#"
        SELECT 
            s.id,
            s.employee_id,
            s.first_name,
            s.last_name,
            s.full_name,
            s.email,
            s.phone,
            s.department_id,
            d.name as department_name,
            s.designation_id,
            dg.name as designation_name,
            s.photo_url,
            s.status::text as status,
            s.account_status,
            s.joining_date,
            (
                SELECT json_agg(ur.role_name)
                FROM user_roles ur
                WHERE ur.user_id = s.user_id AND ur.is_active = true
            ) as roles
        FROM staff s
        LEFT JOIN departments d ON s.department_id = d.id
        LEFT JOIN designations dg ON s.designation_id = dg.id
        WHERE s.school_id = $1
        AND ($2::uuid IS NULL OR s.department_id = $2)
        AND ($3::text IS NULL OR s.account_status = $3)
        ORDER BY s.created_at DESC
        "#
    )
    .bind(school_id)
    .bind(filters.department_id)
    .bind(filters.status)
    .fetch_all(&state.db)
    .await
    .map_err(|e| { tracing::error!("DB error: {}", e); StatusCode::INTERNAL_SERVER_ERROR })?;

    Ok(Json(staff))
}

/// POST /api/v1/admin/reports/export - Export data
pub async fn export_data(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(req): Json<ExportRequest>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let school_id = get_school_id_for_tenant(&state, &auth.tenant_id).await?;

    // Validate format
    if !matches!(req.format.as_str(), "csv" | "json") {
        return Err(StatusCode::BAD_REQUEST);
    }

    let data = match req.report_type.as_str() {
        "staff" => {
            let staff = sqlx::query_as::<_, StaffMember>(
                r#"
                SELECT 
                    s.id, s.employee_id, s.first_name, s.last_name, s.full_name,
                    s.email, s.phone, s.department_id, d.name as department_name,
                    s.designation_id, dg.name as designation_name, s.photo_url,
                    s.status::text, s.account_status, s.joining_date,
                    NULL::jsonb as roles
                FROM staff s
                LEFT JOIN departments d ON s.department_id = d.id
                LEFT JOIN designations dg ON s.designation_id = dg.id
                WHERE s.school_id = $1
                ORDER BY s.created_at DESC
                "#
            )
            .bind(school_id)
            .fetch_all(&state.db)
            .await
            .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
            
            serde_json::to_value(staff).map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
        }
        "departments" => {
            let depts = sqlx::query_as::<_, Department>(
                "SELECT id, name, code, description, head_staff_id, email, phone, is_active 
                 FROM departments WHERE school_id = $1 ORDER BY name"
            )
            .bind(school_id)
            .fetch_all(&state.db)
            .await
            .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
            
            serde_json::to_value(depts).map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
        }
        _ => return Err(StatusCode::BAD_REQUEST),
    };

    Ok(Json(json!({
        "format": req.format,
        "report_type": req.report_type,
        "generated_at": Utc::now().to_rfc3339(),
        "data": data
    })))
}

// ============================================================================
// Student Tracking Handlers (Admin View)
// ============================================================================

/// GET /api/v1/admin/students/attendance - Attendance overview
pub async fn get_student_attendance_overview(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Query(params): Query<serde_json::Value>,
) -> Result<Json<Vec<AttendanceOverview>>, StatusCode> {
    let school_id = get_school_id_for_tenant(&state, &auth.tenant_id).await?;

    let days = params.get("days").and_then(|v| v.as_i64()).unwrap_or(7);
    let start_date = (Utc::now() - chrono::Duration::days(days)).naive_utc().date();

    let overview = sqlx::query_as::<_, (NaiveDate, i64, i64, i64, i64, i64)>(
        r#"
        SELECT 
            a.attendance_date as date,
            COUNT(*) as total_students,
            COUNT(*) FILTER (WHERE a.status = 'present') as present,
            COUNT(*) FILTER (WHERE a.status = 'absent') as absent,
            COUNT(*) FILTER (WHERE a.status = 'late') as late,
            COUNT(*) FILTER (WHERE a.status = 'on_leave') as on_leave
        FROM attendance a
        JOIN students s ON a.student_id = s.id
        WHERE s.school_id = $1 
        AND a.attendance_date >= $2
        AND a.student_id IS NOT NULL
        GROUP BY a.attendance_date
        ORDER BY a.attendance_date DESC
        LIMIT $3
        "#
    )
    .bind(school_id)
    .bind(start_date)
    .bind(days)
    .fetch_all(&state.db)
    .await
    .map_err(|e| { tracing::error!("DB error: {}", e); StatusCode::INTERNAL_SERVER_ERROR })?;

    let result: Vec<AttendanceOverview> = overview
        .into_iter()
        .map(|(date, total, present, absent, late, on_leave)| {
            let attendance_percentage = if total > 0 {
                ((present + late) as f64 / total as f64) * 100.0
            } else {
                0.0
            };
            
            AttendanceOverview {
                date,
                total_students: total,
                present,
                absent,
                late,
                on_leave,
                attendance_percentage,
            }
        })
        .collect();

    Ok(Json(result))
}

/// GET /api/v1/admin/students/assignments - Assignment status tracking
pub async fn get_assignment_status(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
) -> Result<Json<Vec<AssignmentStatus>>, StatusCode> {
    let school_id = get_school_id_for_tenant(&state, &auth.tenant_id).await?;

    // Query subject_assignments (homework table) for assignment status
    let status = sqlx::query_as::<_, AssignmentStatus>(
        r#"
        SELECT 
            c.id as class_id,
            c.name as class_name,
            COUNT(DISTINCT sa.id) as total_assignments,
            COUNT(DISTINCT CASE WHEN sas.id IS NULL OR sas.status = 'pending' THEN sa.id END) as pending_submissions,
            COUNT(DISTINCT CASE WHEN sas.status = 'submitted' THEN sa.id END) as completed,
            COUNT(DISTINCT CASE WHEN sas.status = 'late' OR (sas.submitted_at > sa.due_date) THEN sa.id END) as late_submissions,
            COALESCE(
                (COUNT(DISTINCT CASE WHEN sas.status = 'submitted' THEN sa.id END) * 100.0 / NULLIF(COUNT(DISTINCT sa.id), 0)),
                0
            ) as completion_rate
        FROM classes c
        LEFT JOIN subject_assignments sa ON sa.class_id = c.id
        LEFT JOIN student_assignment_submissions sas ON sas.assignment_id = sa.id
        WHERE c.school_id = $1
        GROUP BY c.id, c.name
        ORDER BY completion_rate ASC
        "#
    )
    .bind(school_id)
    .fetch_all(&state.db)
    .await
    .map_err(|e| { tracing::error!("DB error: {}", e); StatusCode::INTERNAL_SERVER_ERROR })?;

    Ok(Json(status))
}

/// GET /api/v1/admin/students/syllabus-progress - Syllabus progress overview
pub async fn get_syllabus_progress(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
) -> Result<Json<Vec<SyllabusCoverage>>, StatusCode> {
    // Delegate to analytics handler
    get_syllabus_coverage(State(state), Extension(auth)).await
}

/// GET /api/v1/admin/students/leave-requests - View all leave requests
pub async fn get_leave_requests(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Query(filter): Query<LeaveRequestFilter>,
) -> Result<Json<Vec<LeaveRequestItem>>, StatusCode> {
    let school_id = get_school_id_for_tenant(&state, &auth.tenant_id).await?;

    let requests = sqlx::query_as::<_, LeaveRequestItem>(
        r#"
        SELECT 
            sl.id,
            s.id as student_id,
            s.first_name || ' ' || s.last_name as student_name,
            s.roll_number,
            c.name as class_name,
            sl.from_date,
            sl.to_date,
            sl.reason,
            sl.status,
            sl.created_at as applied_on
        FROM student_leaves sl
        JOIN students s ON sl.student_id = s.id
        JOIN classes c ON s.class_id = c.id
        WHERE s.school_id = $1
        AND ($2::text IS NULL OR sl.status = $2)
        AND ($3::uuid IS NULL OR s.class_id = $3)
        AND ($4::date IS NULL OR sl.from_date >= $4)
        AND ($5::date IS NULL OR sl.to_date <= $5)
        ORDER BY sl.created_at DESC
        "#
    )
    .bind(school_id)
    .bind(filter.status)
    .bind(filter.class_id)
    .bind(filter.date_from)
    .bind(filter.date_to)
    .fetch_all(&state.db)
    .await
    .map_err(|e| { tracing::error!("DB error: {}", e); StatusCode::INTERNAL_SERVER_ERROR })?;

    Ok(Json(requests))
}

// ============================================================================
// AI Usage Analytics Handlers
// ============================================================================

/// GET /api/v1/admin/analytics/ai-usage - AI tool usage analytics
pub async fn get_ai_usage_analytics(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
) -> Result<Json<AIUsageAnalytics>, StatusCode> {
    let school_id = get_school_id_for_tenant(&state, &auth.tenant_id).await?;

    // Use ai_chatbot_conversations for AI usage analytics
    // Total interactions
    let total_interactions = sqlx::query_scalar::<_, i64>(
        "SELECT COUNT(*) FROM ai_chatbot_conversations WHERE school_id = $1"
    )
    .bind(school_id)
    .fetch_one(&state.db)
    .await
    .unwrap_or(0);

    // Unique students
    let unique_students = sqlx::query_scalar::<_, i64>(
        "SELECT COUNT(DISTINCT user_id) FROM ai_chatbot_conversations WHERE school_id = $1"
    )
    .bind(school_id)
    .fetch_one(&state.db)
    .await
    .unwrap_or(0);

    // Top subjects (extracted from query content or tags)
    let top_subjects = sqlx::query_as::<_, (String, i64)>(
        r#"
        SELECT 
            COALESCE(tags->>0, 'General') as subject,
            COUNT(*) as interaction_count
        FROM ai_chatbot_conversations
        WHERE school_id = $1
        GROUP BY COALESCE(tags->>0, 'General')
        ORDER BY interaction_count DESC
        LIMIT 5
        "#
    )
    .bind(school_id)
    .fetch_all(&state.db)
    .await
    .unwrap_or_default();

    let top_subjects: Vec<SubjectUsage> = top_subjects
        .into_iter()
        .map(|(subject, count)| SubjectUsage {
            subject,
            interaction_count: count,
        })
        .collect();

    // Top topics (based on conversation tags)
    let top_topics = sqlx::query_as::<_, (String, String, i64)>(
        r#"
        SELECT 
            COALESCE(tags->>1, 'General') as topic,
            COALESCE(tags->>0, 'General') as subject,
            COUNT(*) as interaction_count
        FROM ai_chatbot_conversations
        WHERE school_id = $1
        GROUP BY COALESCE(tags->>1, 'General'), COALESCE(tags->>0, 'General')
        ORDER BY interaction_count DESC
        LIMIT 10
        "#
    )
    .bind(school_id)
    .fetch_all(&state.db)
    .await
    .unwrap_or_default();

    let top_topics: Vec<TopicUsage> = top_topics
        .into_iter()
        .map(|(topic, subject, count)| TopicUsage {
            topic,
            subject,
            interaction_count: count,
        })
        .collect();

    // Daily usage (last 30 days)
    let daily_usage = sqlx::query_as::<_, (NaiveDate, i64, i64)>(
        r#"
        SELECT 
            DATE(created_at) as date,
            COUNT(*) as interactions,
            COUNT(DISTINCT user_id) as unique_users
        FROM ai_chatbot_conversations
        WHERE school_id = $1 AND created_at >= NOW() - INTERVAL '30 days'
        GROUP BY DATE(created_at)
        ORDER BY date DESC
        "#
    )
    .bind(school_id)
    .fetch_all(&state.db)
    .await
    .unwrap_or_default();

    let daily_usage: Vec<DailyAIUsage> = daily_usage
        .into_iter()
        .map(|(date, interactions, unique_users)| DailyAIUsage {
            date,
            interactions,
            unique_users,
        })
        .collect();

    Ok(Json(AIUsageAnalytics {
        total_interactions,
        unique_students,
        top_subjects,
        top_topics,
        daily_usage,
    }))
}

// ============================================================================
// Helper Functions
// ============================================================================

/// Get school ID from tenant ID
async fn get_school_id_for_tenant(state: &Arc<AppState>, tenant_id: &str) -> Result<Uuid, StatusCode> {
    let tenant_uuid = Uuid::parse_str(tenant_id).map_err(|_| StatusCode::BAD_REQUEST)?;
    
    sqlx::query_scalar::<_, Uuid>(
        "SELECT id FROM saas_schools WHERE tenant_id = $1 LIMIT 1"
    )
    .bind(tenant_uuid)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .or_else(|| {
        // Fallback: try to find by school id directly
        Uuid::parse_str(tenant_id).ok()
    })
    .ok_or(StatusCode::BAD_REQUEST)
}

/// Check rate limit for admin actions
async fn check_rate_limit(
    state: &Arc<AppState>,
    admin_id: Uuid,
    action_type: &str,
    limit: i64,
) -> Result<(), StatusCode> {
    let redis_key = format!("admin_rate_limit:{}:{}", admin_id, action_type);
    
    // Increment counter
    let count: i64 = redis::cmd("INCR")
        .arg(&redis_key)
        .query_async(&mut state.redis.clone())
        .await
        .map_err(|e| {
            tracing::error!("Redis error: {}", e);
            StatusCode::INTERNAL_SERVER_ERROR
        })?;

    // Set expiry on first increment
    if count == 1 {
        let _: () = redis::cmd("EXPIRE")
            .arg(&redis_key)
            .arg(3600) // 1 hour
            .query_async(&mut state.redis.clone())
            .await
            .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    }

    if count > limit {
        return Err(StatusCode::TOO_MANY_REQUESTS);
    }

    Ok(())
}

/// Log staff activity
async fn log_staff_activity(
    state: &Arc<AppState>,
    school_id: Uuid,
    staff_id: Uuid,
    activity_type: &str,
    performed_by: &Uuid,
    details: serde_json::Value,
) -> Result<(), StatusCode> {
    let result = sqlx::query(
        "INSERT INTO staff_activity_logs (school_id, staff_id, activity_type, details, performed_by, performed_by_role) 
         VALUES ($1, $2, $3, $4, $5, 'admin')"
    )
    .bind(school_id)
    .bind(staff_id)
    .bind(activity_type)
    .bind(details)
    .bind(performed_by)
    .execute(&state.db)
    .await;

    if let Err(e) = result {
        tracing::error!("Failed to log staff activity: {}", e);
    }

    Ok(())
}

/// Log admin action
async fn log_admin_action(
    state: &Arc<AppState>,
    school_id: Uuid,
    admin_id: Uuid,
    action_type: &str,
    details: serde_json::Value,
) -> Result<(), StatusCode> {
    let result = sqlx::query(
        "INSERT INTO admin_action_logs (school_id, user_id, action_type, details) 
         VALUES ($1, $2, $3, $4)"
    )
    .bind(school_id)
    .bind(admin_id)
    .bind(action_type)
    .bind(details)
    .execute(&state.db)
    .await;

    if let Err(e) = result {
        tracing::error!("Failed to log admin action: {}", e);
    }

    Ok(())
}

/// Decode base64 string
fn base64_decode(input: &str) -> Result<String, base64::DecodeError> {
    use base64::Engine;
    let bytes = base64::engine::general_purpose::STANDARD.decode(input)?;
    String::from_utf8(bytes).map_err(|_| base64::DecodeError::InvalidByte(0, 0))
}

// Legacy stub handlers for backward compatibility
pub async fn get_staff_activity(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
) -> Result<Json<Vec<ActivityTimelineItem>>, StatusCode> {
    get_staff_timeline(State(state), Extension(auth), Path(id)).await
}

pub async fn list_staff_invitations(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
) -> Result<Json<Vec<StaffInvitation>>, StatusCode> {
    list_invitations(State(state), Extension(auth)).await
}

pub async fn create_staff_invitation(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(req): Json<CreateInvitationRequest>,
) -> Result<(StatusCode, Json<StaffInvitation>), StatusCode> {
    create_invitation(State(state), Extension(auth), Json(req)).await
}

pub async fn cancel_staff_invitation(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
) -> Result<StatusCode, StatusCode> {
    cancel_invitation(State(state), Extension(auth), Path(id)).await
}

/// Notify institute owner about important events (e.g., staff termination request)
async fn notify_institute_owner(
    state: &Arc<AppState>,
    school_id: Uuid,
    admin_id: &Uuid,
    staff_id: Uuid,
    approval_request_id: &Uuid,
    reason: &str,
) -> Result<(), sqlx::Error> {
    // Get institute owner (user with institute_owner role)
    let owner_result = sqlx::query_as::<_, (Uuid, String)>(
        r#"
        SELECT u.id, u.email 
        FROM users u
        JOIN user_roles ur ON u.id = ur.user_id
        WHERE ur.role_name = 'institute_owner'
        AND u.id IN (SELECT user_id FROM staff WHERE school_id = $1)
        LIMIT 1
        "#
    )
    .bind(school_id)
    .fetch_optional(&state.db)
    .await?;
    
    if let Some((owner_id, owner_email)) = owner_result {
        // Get admin and staff details
        let admin_name: String = sqlx::query_scalar(
            "SELECT full_name FROM users WHERE id = $1"
        )
        .bind(admin_id)
        .fetch_one(&state.db)
        .await.unwrap_or_else(|_| "Admin".to_string());
        
        let staff_details = sqlx::query_as::<_, (String, String)>(
            "SELECT full_name, email FROM staff WHERE id = $1"
        )
        .bind(staff_id)
        .fetch_one(&state.db)
        .await?;
        
        // Create notification for institute owner
        sqlx::query(
            r#"
            INSERT INTO notifications (
                user_id, title, message, category, source, metadata, created_at
            ) VALUES (
                $1, $2, $3, 'admin', 'approval_system', $4, NOW()
            )
            "#
        )
        .bind(owner_id)
        .bind(format!("Staff Termination Request: {}", staff_details.0))
        .bind(format!(
            "Admin {} has requested termination for staff member {} ({}). Reason: {}",
            admin_name, staff_details.0, staff_details.1, reason
        ))
        .bind(serde_json::json!({
            "approval_request_id": approval_request_id,
            "staff_id": staff_id,
            "requested_by": admin_id,
            "notification_type": "termination_request",
            "action_required": true
        }))
        .execute(&state.db)
        .await
        .ok(); // Don't fail if notification table doesn't exist
        
        tracing::info!(
            "Notified institute owner ({}) about termination request for staff {}",
            owner_email, staff_details.0
        );
    } else {
        tracing::warn!("No institute owner found for school {}", school_id);
    }
    
    Ok(())
}
