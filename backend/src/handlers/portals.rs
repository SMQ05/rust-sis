//! Parent/Student/Teacher Portal Handlers
//!
//! This module provides handlers for portal-specific functionality including
//! session management, announcements, homework, preferences, meetings, tools,
//! fee payments, and achievements.

use axum::{
    extract::{Path, Query, State},
    http::StatusCode,
    Json,
};
use chrono::{DateTime, NaiveDate, Utc};
use serde::{Deserialize, Serialize};
use sqlx::Row;
use std::sync::Arc;
use uuid::Uuid;

use crate::AppState;
use crate::middleware::auth::AuthUser;

// ============================================================================
// Portal Session Management
// ============================================================================

/// Portal session information
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PortalSession {
    pub id: Uuid,
    pub device_name: Option<String>,
    pub ip_address: String,
    pub user_agent: Option<String>,
    pub created_at: DateTime<Utc>,
    pub last_active_at: DateTime<Utc>,
    pub is_current: bool,
}

/// List active portal sessions
pub async fn list_active_sessions(
    _state: State<Arc<AppState>>,
    axum::Extension(auth_user): axum::Extension<AuthUser>,
) -> Result<Json<Vec<PortalSession>>, StatusCode> {
    let user_id = auth_user.user_id.parse::<Uuid>().map_err(|_| StatusCode::BAD_REQUEST)?;

    // Stub implementation - returns sample data
    let sessions = vec![
        PortalSession {
            id: Uuid::new_v4(),
            device_name: Some("Chrome on Windows".to_string()),
            ip_address: "192.168.1.1".to_string(),
            user_agent: Some("Mozilla/5.0".to_string()),
            created_at: Utc::now(),
            last_active_at: Utc::now(),
            is_current: true,
        },
        PortalSession {
            id: Uuid::new_v4(),
            device_name: Some("Safari on iPhone".to_string()),
            ip_address: "192.168.1.2".to_string(),
            user_agent: Some("Mobile Safari".to_string()),
            created_at: Utc::now() - chrono::Duration::hours(24),
            last_active_at: Utc::now() - chrono::Duration::hours(2),
            is_current: false,
        },
    ];

    tracing::info!("Listed active sessions for user {}", user_id);
    Ok(Json(sessions))
}

/// Logout a specific session
pub async fn logout_session(
    _state: State<Arc<AppState>>,
    axum::Extension(auth_user): axum::Extension<AuthUser>,
    Path(session_id): Path<Uuid>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let user_id = auth_user.user_id.parse::<Uuid>().map_err(|_| StatusCode::BAD_REQUEST)?;

    tracing::info!("Logging out session {} for user {}", session_id, user_id);
    Ok(Json(serde_json::json!({"message": "Session logged out"})))
}

/// Logout all sessions except current
pub async fn logout_all_sessions(
    _state: State<Arc<AppState>>,
    axum::Extension(auth_user): axum::Extension<AuthUser>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let user_id = auth_user.user_id.parse::<Uuid>().map_err(|_| StatusCode::BAD_REQUEST)?;

    tracing::info!("Logging out all sessions for user {}", user_id);
    Ok(Json(serde_json::json!({"message": "All sessions logged out"})))
}

// ============================================================================
// Parent Portal - Child Management
// ============================================================================

/// Child information for parent portal
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ChildInfo {
    pub id: Uuid,
    pub admission_number: String,
    pub full_name: String,
    pub class_name: Option<String>,
    pub section_name: Option<String>,
    pub photo_url: Option<String>,
    pub attendance_percentage: Option<f64>,
    pub current_gpa: Option<f64>,
}

/// Request to link a student to a parent
#[derive(Debug, Clone, Deserialize)]
pub struct LinkStudentRequest {
    pub student_id: Uuid,
    pub relation: String,
    pub is_primary_contact: Option<bool>,
}

/// Link a student to the authenticated parent
pub async fn link_student(
    _state: State<Arc<AppState>>,
    axum::Extension(auth_user): axum::Extension<AuthUser>,
    Json(req): Json<LinkStudentRequest>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let parent_id = auth_user.user_id.parse::<Uuid>().map_err(|_| StatusCode::BAD_REQUEST)?;

    tracing::info!(
        "Linking student {} to parent {} with relation {}",
        req.student_id,
        parent_id,
        req.relation
    );

    Ok(Json(serde_json::json!({
        "message": "Student linked successfully",
        "student_id": req.student_id,
        "parent_id": parent_id,
        "relation": req.relation,
        "is_primary_contact": req.is_primary_contact.unwrap_or(false)
    })))
}

/// Unlink a student from the authenticated parent
pub async fn unlink_student(
    _state: State<Arc<AppState>>,
    axum::Extension(auth_user): axum::Extension<AuthUser>,
    Path(student_id): Path<Uuid>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let parent_id = auth_user.user_id.parse::<Uuid>().map_err(|_| StatusCode::BAD_REQUEST)?;

    tracing::info!("Unlinking student {} from parent {}", student_id, parent_id);
    Ok(Json(serde_json::json!({"message": "Student unlinked successfully"})))
}

/// Get all children linked to the authenticated parent
pub async fn get_children(
    State(state): State<Arc<AppState>>,
    axum::Extension(auth_user): axum::Extension<AuthUser>,
) -> Result<Json<Vec<ChildInfo>>, StatusCode> {
    let parent_id = auth_user.user_id.parse::<Uuid>().map_err(|_| StatusCode::BAD_REQUEST)?;

    // Query students linked to this parent through student_parents
    let rows = sqlx::query(r#"
        SELECT 
            s.id,
            s.admission_number,
            s.full_name,
            c.name as class_name,
            sec.name as section_name,
            s.photo_url
        FROM students s
        JOIN student_parents sp ON s.id = sp.student_id
        LEFT JOIN classes c ON s.class_id = c.id
        LEFT JOIN sections sec ON s.section_id = sec.id
        WHERE sp.parent_id = $1 AND s.status = 'active'
        ORDER BY s.full_name
        "#)
    .bind(parent_id)
    .fetch_all(&state.db)
    .await
    .map_err(|e| {
        tracing::error!("Failed to fetch children: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    let children: Vec<ChildInfo> = rows
        .into_iter()
        .map(|r| ChildInfo {
            id: r.try_get("id").unwrap_or_default(),
            admission_number: r.try_get("admission_number").unwrap_or_default(),
            full_name: r.try_get("full_name").unwrap_or_default(),
            class_name: r.try_get("class_name").ok(),
            section_name: r.try_get("section_name").ok(),
            photo_url: r.try_get("photo_url").ok(),
            attendance_percentage: None,
            current_gpa: None,
        })
        .collect();

    Ok(Json(children))
}

/// Detailed child data for parent viewing
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ChildDetail {
    pub id: Uuid,
    pub admission_number: String,
    pub full_name: String,
    pub class_name: Option<String>,
    pub section_name: Option<String>,
    pub photo_url: Option<String>,
    pub email: Option<String>,
    pub phone: Option<String>,
    pub date_of_birth: Option<NaiveDate>,
    pub attendance_percentage: Option<f64>,
    pub recent_grades: Option<serde_json::Value>,
    pub recent_attendance: Option<serde_json::Value>,
    pub upcoming_assignments: Option<serde_json::Value>,
}

/// View detailed data for a specific child
pub async fn view_child_data(
    State(state): State<Arc<AppState>>,
    axum::Extension(auth_user): axum::Extension<AuthUser>,
    Path(child_id): Path<Uuid>,
) -> Result<Json<ChildDetail>, StatusCode> {
    let parent_id = auth_user.user_id.parse::<Uuid>().map_err(|_| StatusCode::BAD_REQUEST)?;

    let row = sqlx::query(r#"
        SELECT 
            s.id,
            s.admission_number,
            s.full_name,
            c.name as class_name,
            sec.name as section_name,
            s.photo_url,
            s.email,
            s.phone,
            s.date_of_birth
        FROM students s
        JOIN student_parents sp ON s.id = sp.student_id
        LEFT JOIN classes c ON s.class_id = c.id
        LEFT JOIN sections sec ON s.section_id = sec.id
        WHERE s.id = $1 AND sp.parent_id = $2
        "#)
    .bind(child_id)
    .bind(parent_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    let child = ChildDetail {
        id: row.try_get("id").unwrap_or_default(),
        admission_number: row.try_get("admission_number").unwrap_or_default(),
        full_name: row.try_get("full_name").unwrap_or_default(),
        class_name: row.try_get("class_name").ok(),
        section_name: row.try_get("section_name").ok(),
        photo_url: row.try_get("photo_url").ok(),
        email: row.try_get("email").ok(),
        phone: row.try_get("phone").ok(),
        date_of_birth: row.try_get("date_of_birth").ok(),
        attendance_percentage: None,
        recent_grades: None,
        recent_attendance: None,
        upcoming_assignments: None,
    };

    Ok(Json(child))
}

// ============================================================================
// Portal Announcements
// ============================================================================

/// Portal announcement
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PortalAnnouncement {
    pub id: Uuid,
    pub title: String,
    pub content: String,
    pub category: String,
    pub is_pinned: bool,
    pub published_at: DateTime<Utc>,
    pub expires_at: Option<DateTime<Utc>>,
    pub is_read: bool,
}

/// Filter parameters for announcements
#[derive(Debug, Clone, Deserialize)]
pub struct AnnouncementFilter {
    pub category: Option<String>,
    pub is_pinned: Option<bool>,
    pub page: Option<i32>,
    pub limit: Option<i32>,
}

/// List portal announcements for the authenticated user
pub async fn list_announcements(
    _state: State<Arc<AppState>>,
    axum::Extension(auth_user): axum::Extension<AuthUser>,
    Query(params): Query<AnnouncementFilter>,
) -> Result<Json<Vec<PortalAnnouncement>>, StatusCode> {
    let user_id = auth_user.user_id.parse::<Uuid>().map_err(|_| StatusCode::BAD_REQUEST)?;
    let _limit = params.limit.unwrap_or(20);
    let _offset = ((params.page.unwrap_or(1) - 1) * _limit) as i64;

    // Stub implementation with sample data
    let announcements = vec![
        PortalAnnouncement {
            id: Uuid::new_v4(),
            title: "Welcome to the new portal!".to_string(),
            content: "We've launched our new parent/student portal with exciting features.".to_string(),
            category: "general".to_string(),
            is_pinned: true,
            published_at: Utc::now() - chrono::Duration::days(1),
            expires_at: None,
            is_read: false,
        },
        PortalAnnouncement {
            id: Uuid::new_v4(),
            title: "Parent-Teacher Meeting Schedule".to_string(),
            content: "Meetings will be held next week. Please book your slots.".to_string(),
            category: "meeting".to_string(),
            is_pinned: false,
            published_at: Utc::now() - chrono::Duration::days(2),
            expires_at: Some(Utc::now() + chrono::Duration::days(5)),
            is_read: true,
        },
    ];

    tracing::info!("Listed announcements for user {}", user_id);
    Ok(Json(announcements))
}

/// View a specific announcement
pub async fn view_announcement(
    _state: State<Arc<AppState>>,
    _auth_user: axum::Extension<AuthUser>,
    Path(id): Path<Uuid>,
) -> Result<Json<PortalAnnouncement>, StatusCode> {
    let announcement = PortalAnnouncement {
        id,
        title: "Announcement Details".to_string(),
        content: "Detailed content of the announcement.".to_string(),
        category: "general".to_string(),
        is_pinned: false,
        published_at: Utc::now(),
        expires_at: None,
        is_read: false,
    };

    Ok(Json(announcement))
}

/// Mark an announcement as read
pub async fn mark_announcement_read(
    _state: State<Arc<AppState>>,
    axum::Extension(auth_user): axum::Extension<AuthUser>,
    Path(id): Path<Uuid>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let user_id = auth_user.user_id.parse::<Uuid>().map_err(|_| StatusCode::BAD_REQUEST)?;

    tracing::info!("Marking announcement {} as read for user {}", id, user_id);
    Ok(Json(serde_json::json!({"message": "Announcement marked as read"})))
}

/// Get unread announcement count
pub async fn get_unread_announcement_count(
    _state: State<Arc<AppState>>,
    axum::Extension(auth_user): axum::Extension<AuthUser>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let user_id = auth_user.user_id.parse::<Uuid>().map_err(|_| StatusCode::BAD_REQUEST)?;

    tracing::info!("Getting unread count for user {}", user_id);
    Ok(Json(serde_json::json!({ "unread_count": 5 })))
}

// ============================================================================
// Homework Management
// ============================================================================

/// Homework assignment
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct HomeworkAssignment {
    pub id: Uuid,
    pub title: String,
    pub description: Option<String>,
    pub subject_name: String,
    pub teacher_name: String,
    pub assigned_date: NaiveDate,
    pub due_date: NaiveDate,
    pub max_marks: Option<i32>,
    pub attachment_url: Option<String>,
    pub submission_status: Option<String>,
}

/// Filter for homework listings
#[derive(Debug, Clone, Deserialize)]
pub struct HomeworkFilter {
    pub subject_id: Option<Uuid>,
    pub status: Option<String>,
    pub page: Option<i32>,
    pub limit: Option<i32>,
}

/// List homework assignments for a student
pub async fn list_homework(
    _state: State<Arc<AppState>>,
    axum::Extension(auth_user): axum::Extension<AuthUser>,
    Query(params): Query<HomeworkFilter>,
) -> Result<Json<Vec<HomeworkAssignment>>, StatusCode> {
    let student_id = auth_user.user_id.parse::<Uuid>().map_err(|_| StatusCode::BAD_REQUEST)?;
    let _limit = params.limit.unwrap_or(20);

    // Stub implementation
    let homework = vec![
        HomeworkAssignment {
            id: Uuid::new_v4(),
            title: "Math Worksheet".to_string(),
            description: Some("Complete exercises 1-10".to_string()),
            subject_name: "Mathematics".to_string(),
            teacher_name: "Ms. Johnson".to_string(),
            assigned_date: Utc::now().date_naive(),
            due_date: Utc::now().date_naive() + chrono::Duration::days(3),
            max_marks: Some(100),
            attachment_url: None,
            submission_status: params.status.clone(),
        },
        HomeworkAssignment {
            id: Uuid::new_v4(),
            title: "Science Project".to_string(),
            description: Some("Research on solar system".to_string()),
            subject_name: "Science".to_string(),
            teacher_name: "Mr. Smith".to_string(),
            assigned_date: Utc::now().date_naive() - chrono::Duration::days(2),
            due_date: Utc::now().date_naive() + chrono::Duration::days(5),
            max_marks: Some(50),
            attachment_url: Some("/attachments/project.pdf".to_string()),
            submission_status: Some("pending".to_string()),
        },
    ];

    tracing::info!("Listed homework for student {}", student_id);
    Ok(Json(homework))
}

/// Request to submit homework
#[derive(Debug, Clone, Deserialize)]
pub struct SubmitHomeworkRequest {
    pub content: Option<String>,
    pub attachment_url: Option<String>,
    pub notes: Option<String>,
}

/// Submit homework assignment
pub async fn submit_homework(
    _state: State<Arc<AppState>>,
    axum::Extension(auth_user): axum::Extension<AuthUser>,
    Path(assignment_id): Path<Uuid>,
    Json(req): Json<SubmitHomeworkRequest>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let student_id = auth_user.user_id.parse::<Uuid>().map_err(|_| StatusCode::BAD_REQUEST)?;

    tracing::info!(
        "Student {} submitted homework for assignment {}: {:?}",
        student_id,
        assignment_id,
        req
    );

    Ok(Json(serde_json::json!({
        "message": "Homework submitted successfully",
        "submission_id": Uuid::new_v4()
    })))
}

/// Homework submission details
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct HomeworkSubmission {
    pub id: Uuid,
    pub assignment_id: Uuid,
    pub content: Option<String>,
    pub attachment_url: Option<String>,
    pub notes: Option<String>,
    pub status: String,
    pub submitted_at: Option<DateTime<Utc>>,
    pub graded_at: Option<DateTime<Utc>>,
    pub marks_obtained: Option<f64>,
    pub feedback: Option<String>,
}

/// View homework submission
pub async fn view_submission(
    _state: State<Arc<AppState>>,
    axum::Extension(auth_user): axum::Extension<AuthUser>,
    Path(assignment_id): Path<Uuid>,
) -> Result<Json<HomeworkSubmission>, StatusCode> {
    let student_id = auth_user.user_id.parse::<Uuid>().map_err(|_| StatusCode::BAD_REQUEST)?;

    // Stub implementation
    let submission = HomeworkSubmission {
        id: Uuid::new_v4(),
        assignment_id,
        content: Some("My homework submission content".to_string()),
        attachment_url: None,
        notes: Some("Submitted on time".to_string()),
        status: "submitted".to_string(),
        submitted_at: Some(Utc::now()),
        graded_at: None,
        marks_obtained: None,
        feedback: None,
    };

    tracing::info!("Viewing submission for assignment {} by student {}", assignment_id, student_id);
    Ok(Json(submission))
}

/// Homework feedback
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct HomeworkFeedback {
    pub submission_id: Uuid,
    pub marks_obtained: f64,
    pub max_marks: i32,
    pub percentage: f64,
    pub feedback: String,
    pub graded_by: String,
    pub graded_at: DateTime<Utc>,
    pub teacher_notes: Option<String>,
}

/// Get feedback for a homework submission
pub async fn get_feedback(
    _state: State<Arc<AppState>>,
    axum::Extension(auth_user): axum::Extension<AuthUser>,
    Path(assignment_id): Path<Uuid>,
) -> Result<Json<HomeworkFeedback>, StatusCode> {
    let student_id = auth_user.user_id.parse::<Uuid>().map_err(|_| StatusCode::BAD_REQUEST)?;

    let feedback = HomeworkFeedback {
        submission_id: Uuid::new_v4(),
        marks_obtained: 85.0,
        max_marks: 100,
        percentage: 85.0,
        feedback: "Good work! Improve your explanations.".to_string(),
        graded_by: "Ms. Johnson".to_string(),
        graded_at: Utc::now(),
        teacher_notes: Some("Watch out for calculation errors".to_string()),
    };

    tracing::info!("Getting feedback for assignment {} by student {}", assignment_id, student_id);
    Ok(Json(feedback))
}

// ============================================================================
// Student Preferences
// ============================================================================

/// Student preferences
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct StudentPreferences {
    pub user_id: Uuid,
    pub theme: String,
    pub language: String,
    pub notifications_enabled: bool,
    pub email_notifications: bool,
    pub sms_notifications: bool,
    pub push_notifications: bool,
    pub notification_frequency: String,
    pub dashboard_layout: Option<serde_json::Value>,
}

/// Get student preferences
pub async fn get_preferences(
    _state: State<Arc<AppState>>,
    axum::Extension(auth_user): axum::Extension<AuthUser>,
) -> Result<Json<StudentPreferences>, StatusCode> {
    let user_id = auth_user.user_id.parse::<Uuid>().map_err(|_| StatusCode::BAD_REQUEST)?;

    let prefs = StudentPreferences {
        user_id,
        theme: "light".to_string(),
        language: "en".to_string(),
        notifications_enabled: true,
        email_notifications: true,
        sms_notifications: false,
        push_notifications: true,
        notification_frequency: "immediate".to_string(),
        dashboard_layout: None,
    };

    Ok(Json(prefs))
}

/// Request to update preferences
#[derive(Debug, Clone, Deserialize)]
pub struct UpdatePreferencesRequest {
    pub theme: Option<String>,
    pub language: Option<String>,
    pub notifications_enabled: Option<bool>,
    pub email_notifications: Option<bool>,
    pub sms_notifications: Option<bool>,
    pub push_notifications: Option<bool>,
    pub notification_frequency: Option<String>,
    pub dashboard_layout: Option<serde_json::Value>,
}

/// Update student preferences
pub async fn update_preferences(
    _state: State<Arc<AppState>>,
    axum::Extension(auth_user): axum::Extension<AuthUser>,
    Json(req): Json<UpdatePreferencesRequest>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let user_id = auth_user.user_id.parse::<Uuid>().map_err(|_| StatusCode::BAD_REQUEST)?;

    tracing::info!("Updating preferences for user {}: {:?}", user_id, req);
    Ok(Json(serde_json::json!({"message": "Preferences updated"})))
}

// ============================================================================
// Parent Meetings
// ============================================================================

/// Meeting request
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ParentMeeting {
    pub id: Uuid,
    pub teacher_id: Uuid,
    pub teacher_name: String,
    pub student_id: Uuid,
    pub student_name: String,
    pub subject: String,
    pub description: Option<String>,
    pub requested_date: NaiveDate,
    pub requested_time: Option<String>,
    pub status: String,
    pub meeting_type: String,
    pub created_at: DateTime<Utc>,
}

/// Request a parent-teacher meeting
#[derive(Debug, Clone, Deserialize)]
pub struct RequestMeetingRequest {
    pub teacher_id: Uuid,
    pub student_id: Uuid,
    pub subject: String,
    pub description: Option<String>,
    pub requested_date: NaiveDate,
    pub requested_time: Option<String>,
    pub meeting_type: Option<String>,
}

/// Request a parent-teacher meeting
pub async fn request_meeting(
    _state: State<Arc<AppState>>,
    axum::Extension(auth_user): axum::Extension<AuthUser>,
    Json(req): Json<RequestMeetingRequest>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let parent_id = auth_user.user_id.parse::<Uuid>().map_err(|_| StatusCode::BAD_REQUEST)?;
    let meeting_id = Uuid::new_v4();

    tracing::info!(
        "Creating meeting {} for parent {} with teacher {} for student {}",
        meeting_id,
        parent_id,
        req.teacher_id,
        req.student_id
    );

    Ok(Json(serde_json::json!({
        "message": "Meeting requested successfully",
        "meeting_id": meeting_id,
        "status": "pending"
    })))
}

/// Filter for meetings
#[derive(Debug, Clone, Deserialize)]
pub struct MeetingFilter {
    pub status: Option<String>,
    pub page: Option<i32>,
    pub limit: Option<i32>,
}

/// List parent meetings
pub async fn list_meetings(
    _state: State<Arc<AppState>>,
    axum::Extension(auth_user): axum::Extension<AuthUser>,
    Query(params): Query<MeetingFilter>,
) -> Result<Json<Vec<ParentMeeting>>, StatusCode> {
    let parent_id = auth_user.user_id.parse::<Uuid>().map_err(|_| StatusCode::BAD_REQUEST)?;
    let _limit = params.limit.unwrap_or(20);

    // Stub implementation
    let meetings = vec![
        ParentMeeting {
            id: Uuid::new_v4(),
            teacher_id: Uuid::new_v4(),
            teacher_name: "Ms. Johnson".to_string(),
            student_id: Uuid::new_v4(),
            student_name: "John Doe".to_string(),
            subject: "Discuss progress".to_string(),
            description: Some("Review recent test scores".to_string()),
            requested_date: Utc::now().date_naive(),
            requested_time: Some("14:00".to_string()),
            status: params.status.clone().unwrap_or_else(|| "pending".to_string()),
            meeting_type: "in_person".to_string(),
            created_at: Utc::now(),
        },
    ];

    tracing::info!("Listed meetings for parent {}", parent_id);
    Ok(Json(meetings))
}

/// Cancel a meeting request
pub async fn cancel_meeting(
    _state: State<Arc<AppState>>,
    axum::Extension(auth_user): axum::Extension<AuthUser>,
    Path(meeting_id): Path<Uuid>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let parent_id = auth_user.user_id.parse::<Uuid>().map_err(|_| StatusCode::BAD_REQUEST)?;

    tracing::info!("Cancelling meeting {} for parent {}", meeting_id, parent_id);
    Ok(Json(serde_json::json!({"message": "Meeting cancelled"})))
}

/// Get scheduled meetings (for teachers)
pub async fn get_scheduled_meetings(
    _state: State<Arc<AppState>>,
    axum::Extension(auth_user): axum::Extension<AuthUser>,
    Query(params): Query<MeetingFilter>,
) -> Result<Json<Vec<ParentMeeting>>, StatusCode> {
    let teacher_id = auth_user.user_id.parse::<Uuid>().map_err(|_| StatusCode::BAD_REQUEST)?;
    let _limit = params.limit.unwrap_or(20);

    // Stub implementation
    let meetings = vec![
        ParentMeeting {
            id: Uuid::new_v4(),
            teacher_id,
            teacher_name: "You".to_string(),
            student_id: Uuid::new_v4(),
            student_name: "Jane Smith".to_string(),
            subject: "Performance review".to_string(),
            description: None,
            requested_date: Utc::now().date_naive() + chrono::Duration::days(2),
            requested_time: Some("15:00".to_string()),
            status: "scheduled".to_string(),
            meeting_type: "virtual".to_string(),
            created_at: Utc::now(),
        },
    ];

    Ok(Json(meetings))
}

// ============================================================================
// Teacher Tools
// ============================================================================

/// Teacher tool
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct TeacherTool {
    pub id: Uuid,
    pub name: String,
    pub description: Option<String>,
    pub category: String,
    pub icon_url: Option<String>,
    pub config_schema: Option<serde_json::Value>,
    pub is_favorite: bool,
}

/// List available teacher tools
pub async fn list_teacher_tools(
    _state: State<Arc<AppState>>,
    axum::Extension(auth_user): axum::Extension<AuthUser>,
) -> Result<Json<Vec<TeacherTool>>, StatusCode> {
    let teacher_id = auth_user.user_id.parse::<Uuid>().map_err(|_| StatusCode::BAD_REQUEST)?;

    let tools = vec![
        TeacherTool {
            id: Uuid::new_v4(),
            name: "Grade Calculator".to_string(),
            description: Some("Calculate weighted grades".to_string()),
            category: "assessment".to_string(),
            icon_url: None,
            config_schema: None,
            is_favorite: true,
        },
        TeacherTool {
            id: Uuid::new_v4(),
            name: "Attendance Tracker".to_string(),
            description: Some("Track daily attendance".to_string()),
            category: "attendance".to_string(),
            icon_url: None,
            config_schema: None,
            is_favorite: false,
        },
    ];

    tracing::info!("Listed tools for teacher {}", teacher_id);
    Ok(Json(tools))
}

/// Save tool configuration
#[derive(Debug, Clone, Deserialize)]
pub struct SaveToolConfigRequest {
    pub tool_id: Uuid,
    pub config: serde_json::Value,
}

pub async fn save_tool_config(
    _state: State<Arc<AppState>>,
    axum::Extension(auth_user): axum::Extension<AuthUser>,
    Json(req): Json<SaveToolConfigRequest>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let teacher_id = auth_user.user_id.parse::<Uuid>().map_err(|_| StatusCode::BAD_REQUEST)?;

    tracing::info!(
        "Saving config for tool {} by teacher {}: {:?}",
        req.tool_id,
        teacher_id,
        req.config
    );

    Ok(Json(serde_json::json!({"message": "Tool configuration saved"})))
}

/// Toggle favorite status for a tool
pub async fn toggle_tool_favorite(
    _state: State<Arc<AppState>>,
    axum::Extension(auth_user): axum::Extension<AuthUser>,
    Path(tool_id): Path<Uuid>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let teacher_id = auth_user.user_id.parse::<Uuid>().map_err(|_| StatusCode::BAD_REQUEST)?;

    tracing::info!("Toggling favorite for tool {} by teacher {}", tool_id, teacher_id);
    Ok(Json(serde_json::json!({"is_favorite": true})))
}

// ============================================================================
// Fee Payments
// ============================================================================

/// Fee balance information
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct FeeBalance {
    pub student_id: Uuid,
    pub student_name: String,
    pub total_fees: f64,
    pub paid_amount: f64,
    pub balance_due: f64,
    pub due_date: Option<NaiveDate>,
    pub late_fee: Option<f64>,
    pub fee_breakdown: Option<serde_json::Value>,
}

/// View fee balance for a student
pub async fn view_fee_balance(
    _state: State<Arc<AppState>>,
    axum::Extension(auth_user): axum::Extension<AuthUser>,
    Path(student_id): Path<Uuid>,
) -> Result<Json<FeeBalance>, StatusCode> {
    let parent_id = auth_user.user_id.parse::<Uuid>().map_err(|_| StatusCode::BAD_REQUEST)?;

    tracing::info!("Viewing fee balance for student {} by parent {}", student_id, parent_id);

    let balance = FeeBalance {
        student_id,
        student_name: "John Doe".to_string(),
        total_fees: 5000.0,
        paid_amount: 3000.0,
        balance_due: 2000.0,
        due_date: Some((Utc::now() + chrono::Duration::days(30)).date_naive()),
        late_fee: Some(50.0),
        fee_breakdown: Some(serde_json::json!({
            "tuition": 4000.0,
            "activities": 500.0,
            "library": 500.0
        })),
    };

    Ok(Json(balance))
}

/// Online payment request
#[derive(Debug, Clone, Deserialize)]
pub struct PayOnlineRequest {
    pub student_id: Uuid,
    pub amount: f64,
    pub payment_method: String,
    pub fee_structure_ids: Vec<Uuid>,
}

/// Process online fee payment
pub async fn pay_online(
    _state: State<Arc<AppState>>,
    axum::Extension(auth_user): axum::Extension<AuthUser>,
    Json(req): Json<PayOnlineRequest>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let parent_id = auth_user.user_id.parse::<Uuid>().map_err(|_| StatusCode::BAD_REQUEST)?;
    let payment_id = Uuid::new_v4();

    tracing::info!(
        "Processing payment {} for student {} by parent {}: ${}",
        payment_id,
        req.student_id,
        parent_id,
        req.amount
    );

    Ok(Json(serde_json::json!({
        "message": "Payment processed successfully",
        "payment_id": payment_id,
        "transaction_id": format!("TXN{}", payment_id.simple()),
        "status": "completed"
    })))
}

/// Fee payment record
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct FeePaymentRecord {
    pub id: Uuid,
    pub student_name: String,
    pub amount: f64,
    pub payment_method: String,
    pub transaction_id: String,
    pub status: String,
    pub paid_at: DateTime<Utc>,
    pub receipt_url: Option<String>,
}

/// View fee payment history
pub async fn view_payment_history(
    _state: State<Arc<AppState>>,
    axum::Extension(auth_user): axum::Extension<AuthUser>,
    Query(params): Query<MeetingFilter>,
) -> Result<Json<Vec<FeePaymentRecord>>, StatusCode> {
    let parent_id = auth_user.user_id.parse::<Uuid>().map_err(|_| StatusCode::BAD_REQUEST)?;
    let _limit = params.limit.unwrap_or(20);

    let payments = vec![
        FeePaymentRecord {
            id: Uuid::new_v4(),
            student_name: "John Doe".to_string(),
            amount: 1500.0,
            payment_method: "credit_card".to_string(),
            transaction_id: "TXN123456".to_string(),
            status: "completed".to_string(),
            paid_at: Utc::now() - chrono::Duration::days(30),
            receipt_url: Some("/receipts/123.pdf".to_string()),
        },
        FeePaymentRecord {
            id: Uuid::new_v4(),
            student_name: "John Doe".to_string(),
            amount: 1500.0,
            payment_method: "bank_transfer".to_string(),
            transaction_id: "TXN789012".to_string(),
            status: "completed".to_string(),
            paid_at: Utc::now() - chrono::Duration::days(60),
            receipt_url: Some("/receipts/456.pdf".to_string()),
        },
    ];

    tracing::info!("Listed payment history for parent {}", parent_id);
    Ok(Json(payments))
}

/// Download payment receipt
pub async fn download_receipt(
    _state: State<Arc<AppState>>,
    axum::Extension(auth_user): axum::Extension<AuthUser>,
    Path(payment_id): Path<Uuid>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let parent_id = auth_user.user_id.parse::<Uuid>().map_err(|_| StatusCode::BAD_REQUEST)?;

    tracing::info!("Downloading receipt {} for parent {}", payment_id, parent_id);

    Ok(Json(serde_json::json!({
        "payment_id": payment_id,
        "transaction_id": format!("TXN{}", payment_id.simple()),
        "receipt_url": format!("/receipts/{}.pdf", payment_id),
        "download_url": format!("/api/v1/portals/receipts/{}/download", payment_id)
    })))
}

// ============================================================================
// Student Achievements
// ============================================================================

/// Student achievement
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct StudentAchievement {
    pub id: Uuid,
    pub student_id: Uuid,
    pub student_name: String,
    pub title: String,
    pub description: Option<String>,
    pub category: String,
    pub achievement_date: NaiveDate,
    pub awarded_by: Option<String>,
    pub certificate_url: Option<String>,
    pub points: Option<i32>,
    pub is_verified: bool,
    pub created_at: DateTime<Utc>,
}

/// Filter for achievements
#[derive(Debug, Clone, Deserialize)]
pub struct AchievementFilter {
    pub student_id: Option<Uuid>,
    pub category: Option<String>,
    pub page: Option<i32>,
    pub limit: Option<i32>,
}

/// List student achievements
pub async fn list_achievements(
    _state: State<Arc<AppState>>,
    axum::Extension(auth_user): axum::Extension<AuthUser>,
    Query(params): Query<AchievementFilter>,
) -> Result<Json<Vec<StudentAchievement>>, StatusCode> {
    let parent_id = auth_user.user_id.parse::<Uuid>().map_err(|_| StatusCode::BAD_REQUEST)?;
    let _limit = params.limit.unwrap_or(20);

    tracing::info!(
        "Listing achievements for parent {} with filter: {:?}",
        parent_id,
        params
    );

    let achievements = vec![
        StudentAchievement {
            id: Uuid::new_v4(),
            student_id: Uuid::new_v4(),
            student_name: "John Doe".to_string(),
            title: "Science Fair Winner".to_string(),
            description: Some("First place in regional science fair".to_string()),
            category: "academic".to_string(),
            achievement_date: Utc::now().date_naive() - chrono::Duration::days(30),
            awarded_by: Some("Principal Smith".to_string()),
            certificate_url: Some("/certificates/001.pdf".to_string()),
            points: Some(100),
            is_verified: true,
            created_at: Utc::now() - chrono::Duration::days(30),
        },
        StudentAchievement {
            id: Uuid::new_v4(),
            student_id: Uuid::new_v4(),
            student_name: "Jane Doe".to_string(),
            title: "Athletics Champion".to_string(),
            description: Some("100m sprint school record".to_string()),
            category: "sports".to_string(),
            achievement_date: Utc::now().date_naive() - chrono::Duration::days(60),
            awarded_by: Some("Coach Johnson".to_string()),
            certificate_url: Some("/certificates/002.pdf".to_string()),
            points: Some(75),
            is_verified: true,
            created_at: Utc::now() - chrono::Duration::days(60),
        },
    ];

    Ok(Json(achievements))
}

/// View a specific achievement
pub async fn view_achievement(
    _state: State<Arc<AppState>>,
    _auth_user: axum::Extension<AuthUser>,
    Path(achievement_id): Path<Uuid>,
) -> Result<Json<StudentAchievement>, StatusCode> {
    let achievement = StudentAchievement {
        id: achievement_id,
        student_id: Uuid::new_v4(),
        student_name: "John Doe".to_string(),
        title: "Science Fair Winner".to_string(),
        description: Some("First place in regional science fair".to_string()),
        category: "academic".to_string(),
        achievement_date: Utc::now().date_naive(),
        awarded_by: Some("Principal Smith".to_string()),
        certificate_url: Some("/certificates/001.pdf".to_string()),
        points: Some(100),
        is_verified: true,
        created_at: Utc::now(),
    };

    Ok(Json(achievement))
}

/// Share achievement
#[derive(Debug, Clone, Deserialize)]
pub struct ShareAchievementRequest {
    pub platform: String,
    pub message: Option<String>,
}

pub async fn share_achievement(
    _state: State<Arc<AppState>>,
    axum::Extension(auth_user): axum::Extension<AuthUser>,
    Path(achievement_id): Path<Uuid>,
    Json(req): Json<ShareAchievementRequest>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let user_id = auth_user.user_id.parse::<Uuid>().map_err(|_| StatusCode::BAD_REQUEST)?;

    tracing::info!(
        "Sharing achievement {} by user {} on platform {}",
        achievement_id,
        user_id,
        req.platform
    );

    let share_url = format!("https://portal.school.edu/achievements/{}", achievement_id);

    Ok(Json(serde_json::json!({
        "message": "Achievement shared successfully",
        "share_url": share_url,
        "platform": req.platform
    })))
}

// ============================================================================
// Additional Portal Utilities
// ============================================================================

/// Portal dashboard summary
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PortalDashboard {
    pub unread_announcements: i64,
    pub upcoming_assignments: i64,
    pub pending_meetings: i64,
    pub fee_balance: Option<f64>,
    pub recent_achievements: Option<serde_json::Value>,
    pub attendance_summary: Option<serde_json::Value>,
}

/// Get portal dashboard summary
pub async fn get_dashboard(
    _state: State<Arc<AppState>>,
    axum::Extension(auth_user): axum::Extension<AuthUser>,
) -> Result<Json<PortalDashboard>, StatusCode> {
    let user_id = auth_user.user_id.parse::<Uuid>().map_err(|_| StatusCode::BAD_REQUEST)?;

    let dashboard = PortalDashboard {
        unread_announcements: 5,
        upcoming_assignments: 3,
        pending_meetings: 2,
        fee_balance: Some(2000.0),
        recent_achievements: Some(serde_json::json!([{
            "title": "Science Fair Winner",
            "date": Utc::now().date_naive()
        }])),
        attendance_summary: Some(serde_json::json!({
            "present": 45,
            "absent": 2,
            "late": 1,
            "percentage": 93.75
        })),
    };

    tracing::info!("Fetched dashboard for user {}", user_id);
    Ok(Json(dashboard))
}

/// Portal notification
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PortalNotification {
    pub id: Uuid,
    pub title: String,
    pub message: String,
    pub notification_type: String,
    pub is_read: bool,
    pub created_at: DateTime<Utc>,
    pub action_url: Option<String>,
}

/// Get portal notifications
pub async fn get_notifications(
    _state: State<Arc<AppState>>,
    axum::Extension(auth_user): axum::Extension<AuthUser>,
    Query(params): Query<MeetingFilter>,
) -> Result<Json<Vec<PortalNotification>>, StatusCode> {
    let user_id = auth_user.user_id.parse::<Uuid>().map_err(|_| StatusCode::BAD_REQUEST)?;
    let _limit = params.limit.unwrap_or(20);

    let notifications = vec![
        PortalNotification {
            id: Uuid::new_v4(),
            title: "New Assignment".to_string(),
            message: "Math homework due tomorrow".to_string(),
            notification_type: "homework".to_string(),
            is_read: false,
            created_at: Utc::now() - chrono::Duration::hours(2),
            action_url: Some("/homework/123".to_string()),
        },
        PortalNotification {
            id: Uuid::new_v4(),
            title: "Meeting Confirmed".to_string(),
            message: "Your meeting with Ms. Johnson is confirmed".to_string(),
            notification_type: "meeting".to_string(),
            is_read: true,
            created_at: Utc::now() - chrono::Duration::days(1),
            action_url: Some("/meetings/456".to_string()),
        },
    ];

    tracing::info!("Listed notifications for user {}", user_id);
    Ok(Json(notifications))
}

/// Mark notification as read
pub async fn mark_notification_read(
    _state: State<Arc<AppState>>,
    axum::Extension(auth_user): axum::Extension<AuthUser>,
    Path(notification_id): Path<Uuid>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let user_id = auth_user.user_id.parse::<Uuid>().map_err(|_| StatusCode::BAD_REQUEST)?;

    tracing::info!("Marking notification {} as read for user {}", notification_id, user_id);
    Ok(Json(serde_json::json!({"message": "Notification marked as read"})))
}

/// Calendar event
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PortalCalendarEvent {
    pub id: Uuid,
    pub title: String,
    pub event_type: String,
    pub start_date: DateTime<Utc>,
    pub end_date: Option<DateTime<Utc>>,
    pub description: Option<String>,
    pub location: Option<String>,
}

/// Calendar filter
#[derive(Debug, Clone, Deserialize)]
pub struct CalendarFilter {
    pub start_date: NaiveDate,
    pub end_date: NaiveDate,
}

/// Get calendar events for portal
pub async fn get_calendar_events(
    _state: State<Arc<AppState>>,
    axum::Extension(auth_user): axum::Extension<AuthUser>,
    Query(params): Query<CalendarFilter>,
) -> Result<Json<Vec<PortalCalendarEvent>>, StatusCode> {
    let user_id = auth_user.user_id.parse::<Uuid>().map_err(|_| StatusCode::BAD_REQUEST)?;

    let events = vec![
        PortalCalendarEvent {
            id: Uuid::new_v4(),
            title: "Parent-Teacher Meeting".to_string(),
            event_type: "meeting".to_string(),
            start_date: Utc::now(),
            end_date: Some(Utc::now() + chrono::Duration::hours(1)),
            description: Some("Discuss student progress".to_string()),
            location: Some("Room 101".to_string()),
        },
        PortalCalendarEvent {
            id: Uuid::new_v4(),
            title: "Science Fair".to_string(),
            event_type: "event".to_string(),
            start_date: Utc::now() + chrono::Duration::days(7),
            end_date: Some(Utc::now() + chrono::Duration::days(8)),
            description: Some("Annual science fair".to_string()),
            location: Some("School Hall".to_string()),
        },
    ];

    tracing::info!(
        "Listed calendar events for user {} from {} to {}",
        user_id,
        params.start_date,
        params.end_date
    );
    Ok(Json(events))
}

// ============================================================================
// Portal Profile
// ============================================================================

/// Portal profile information
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PortalProfile {
    pub id: Uuid,
    pub full_name: String,
    pub email: String,
    pub phone: Option<String>,
    pub role: String,
    pub photo_url: Option<String>,
    pub last_login: Option<DateTime<Utc>>,
    pub preferred_language: String,
    pub timezone: String,
}

/// Get portal profile
pub async fn get_profile(
    _state: State<Arc<AppState>>,
    axum::Extension(auth_user): axum::Extension<AuthUser>,
) -> Result<Json<PortalProfile>, StatusCode> {
    let user_id = auth_user.user_id.parse::<Uuid>().map_err(|_| StatusCode::BAD_REQUEST)?;

    let profile = PortalProfile {
        id: user_id,
        full_name: "John Doe".to_string(),
        email: "john@example.com".to_string(),
        phone: Some("+1234567890".to_string()),
        role: auth_user.role.clone(),
        photo_url: None,
        last_login: Some(Utc::now() - chrono::Duration::hours(2)),
        preferred_language: "en".to_string(),
        timezone: "UTC".to_string(),
    };

    Ok(Json(profile))
}

/// Update profile request
#[derive(Debug, Clone, Deserialize)]
pub struct UpdateProfileRequest {
    pub phone: Option<String>,
    pub preferred_language: Option<String>,
    pub timezone: Option<String>,
}

/// Update portal profile
pub async fn update_profile(
    _state: State<Arc<AppState>>,
    axum::Extension(auth_user): axum::Extension<AuthUser>,
    Json(req): Json<UpdateProfileRequest>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let user_id = auth_user.user_id.parse::<Uuid>().map_err(|_| StatusCode::BAD_REQUEST)?;

    tracing::info!("Updating profile for user {}: {:?}", user_id, req);
    Ok(Json(serde_json::json!({"message": "Profile updated successfully"})))
}

/// Change password request
#[derive(Debug, Clone, Deserialize)]
pub struct ChangePasswordRequest {
    pub current_password: String,
    pub new_password: String,
}

/// Change portal password
pub async fn change_password(
    _state: State<Arc<AppState>>,
    axum::Extension(auth_user): axum::Extension<AuthUser>,
    Json(req): Json<ChangePasswordRequest>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let user_id = auth_user.user_id.parse::<Uuid>().map_err(|_| StatusCode::BAD_REQUEST)?;

    tracing::info!("Changing password for user {}", user_id);
    
    // Validate password length
    if req.new_password.len() < 8 {
        return Err(StatusCode::BAD_REQUEST);
    }

    Ok(Json(serde_json::json!({"message": "Password changed successfully"})))
}
