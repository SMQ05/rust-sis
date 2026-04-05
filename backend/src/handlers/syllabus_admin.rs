//! Syllabus Admin Handlers
//!
//! Administrative functions for curriculum management:
//! - Academic Year Management
//! - Grade/Class Management  
//! - Subject Management
//! - Chapter Management
//! - Topic Management
//! - Teacher Assignment

use axum::{
    extract::{Path, Query, State},
    http::StatusCode,
    Extension, Json,
};
use chrono::NaiveDate;
use serde::{Deserialize, Serialize};
use sqlx::FromRow;
use std::sync::Arc;
use uuid::Uuid;

use crate::{middleware::auth::AuthUser, AppState};

// ============================================================================
// Models
// ============================================================================

#[derive(Debug, Clone, Serialize, FromRow)]
pub struct SyllabusYear {
    pub id: Uuid,
    pub year_name: String,
    pub start_date: NaiveDate,
    pub end_date: NaiveDate,
    pub is_active: bool,
    pub created_at: Option<chrono::DateTime<chrono::Utc>>,
}

#[derive(Debug, Clone, Serialize, FromRow)]
pub struct SyllabusGrade {
    pub id: Uuid,
    pub year_id: Uuid,
    pub grade_name: String,
    pub grade_order: i32,
    pub created_at: Option<chrono::DateTime<chrono::Utc>>,
}

#[derive(Debug, Clone, Serialize, FromRow)]
pub struct SyllabusSubject {
    pub id: Uuid,
    pub grade_id: Uuid,
    pub subject_name: String,
    pub subject_code: Option<String>,
    pub created_at: Option<chrono::DateTime<chrono::Utc>>,
}

#[derive(Debug, Clone, Serialize, FromRow)]
pub struct SyllabusChapter {
    pub id: Uuid,
    pub subject_id: Uuid,
    pub chapter_name: String,
    pub chapter_order: i32,
    pub description: Option<String>,
    pub created_at: Option<chrono::DateTime<chrono::Utc>>,
}

#[derive(Debug, Clone, Serialize, FromRow)]
pub struct SyllabusTopic {
    pub id: Uuid,
    pub chapter_id: Uuid,
    pub topic_name: String,
    pub topic_order: i32,
    pub expected_week: Option<i32>,
    pub estimated_hours: Option<i32>,
    pub priority_level: Option<String>,
    pub description: Option<String>,
    pub created_at: Option<chrono::DateTime<chrono::Utc>>,
}

#[derive(Debug, Clone, Serialize, FromRow)]
pub struct TeacherAssignment {
    pub id: Uuid,
    pub teacher_id: Uuid,
    pub teacher_name: String,
    pub subject_id: Uuid,
    pub assigned_by: Option<Uuid>,
    pub assigned_by_name: Option<String>,
    pub assigned_at: Option<chrono::DateTime<chrono::Utc>>,
    pub is_active: bool,
}

// ============================================================================
// Academic Year Management
// ============================================================================

#[derive(Debug, Deserialize)]
pub struct CreateYearRequest {
    pub year_name: String,
    pub start_date: NaiveDate,
    pub end_date: NaiveDate,
}

#[derive(Debug, Deserialize)]
pub struct UpdateYearRequest {
    pub year_name: Option<String>,
    pub start_date: Option<NaiveDate>,
    pub end_date: Option<NaiveDate>,
    pub is_active: Option<bool>,
}

/// GET /admin/syllabus/years - List academic years
pub async fn list_years(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
) -> Result<Json<Vec<SyllabusYear>>, StatusCode> {
    let school_id = Uuid::parse_str(&auth.tenant_id).map_err(|_| StatusCode::BAD_REQUEST)?;

    let years = sqlx::query_as::<_, SyllabusYear>("SELECT id, year_name, start_date, end_date, is_active, created_at 
         FROM syllabus_years 
         WHERE school_id = $1 
         ORDER BY start_date DESC")
    .bind(school_id)
    .fetch_all(&state.db)
    .await
    .map_err(|e| {
        tracing::error!("Failed to list syllabus years: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    Ok(Json(years))
}

/// POST /admin/syllabus/years - Create academic year
pub async fn create_year(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(req): Json<CreateYearRequest>,
) -> Result<(StatusCode, Json<SyllabusYear>), StatusCode> {
    let school_id = Uuid::parse_str(&auth.tenant_id).map_err(|_| StatusCode::BAD_REQUEST)?;

    if req.end_date <= req.start_date {
        return Err(StatusCode::BAD_REQUEST);
    }

    let year = sqlx::query_as::<_, SyllabusYear>("INSERT INTO syllabus_years (school_id, year_name, start_date, end_date, is_active)
         VALUES ($1, $2, $3, $4, true)
         RETURNING id, year_name, start_date, end_date, is_active, created_at")
    .bind(school_id)
    .bind(&req.year_name)
    .bind(req.start_date)
    .bind(req.end_date)
    .fetch_one(&state.db)
    .await
    .map_err(|e| {
        tracing::error!("Failed to create syllabus year: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    Ok((StatusCode::CREATED, Json(year)))
}

/// GET /admin/syllabus/years/{id} - Get year detail
pub async fn get_year(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(year_id): Path<Uuid>,
) -> Result<Json<SyllabusYear>, StatusCode> {
    let school_id = Uuid::parse_str(&auth.tenant_id).map_err(|_| StatusCode::BAD_REQUEST)?;

    let year = sqlx::query_as::<_, SyllabusYear>("SELECT id, year_name, start_date, end_date, is_active, created_at 
         FROM syllabus_years 
         WHERE id = $1 AND school_id = $2")
    .bind(year_id)
    .bind(school_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|e| {
        tracing::error!("Failed to get syllabus year: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?
    .ok_or(StatusCode::NOT_FOUND)?;

    Ok(Json(year))
}

/// PUT /admin/syllabus/years/{id} - Update year
pub async fn update_year(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(year_id): Path<Uuid>,
    Json(req): Json<UpdateYearRequest>,
) -> Result<Json<SyllabusYear>, StatusCode> {
    let school_id = Uuid::parse_str(&auth.tenant_id).map_err(|_| StatusCode::BAD_REQUEST)?;

    let year = sqlx::query_as::<_, SyllabusYear>("UPDATE syllabus_years 
         SET year_name = COALESCE($1, year_name),
             start_date = COALESCE($2, start_date),
             end_date = COALESCE($3, end_date),
             is_active = COALESCE($4, is_active),
             updated_at = NOW()
         WHERE id = $5 AND school_id = $6
         RETURNING id, year_name, start_date, end_date, is_active, created_at")
    .bind(&req.year_name)
    .bind(req.start_date)
    .bind(req.end_date)
    .bind(req.is_active)
    .bind(year_id)
    .bind(school_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|e| {
        tracing::error!("Failed to update syllabus year: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?
    .ok_or(StatusCode::NOT_FOUND)?;

    Ok(Json(year))
}

/// DELETE /admin/syllabus/years/{id} - Deactivate year
pub async fn delete_year(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(year_id): Path<Uuid>,
) -> Result<StatusCode, StatusCode> {
    let school_id = Uuid::parse_str(&auth.tenant_id).map_err(|_| StatusCode::BAD_REQUEST)?;

    let result = sqlx::query("UPDATE syllabus_years SET is_active = false, updated_at = NOW() 
         WHERE id = $1 AND school_id = $2")
    .bind(year_id)
    .bind(school_id)
    .execute(&state.db)
    .await
    .map_err(|e| {
        tracing::error!("Failed to deactivate syllabus year: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    if result.rows_affected() == 0 {
        return Err(StatusCode::NOT_FOUND);
    }

    Ok(StatusCode::NO_CONTENT)
}

// ============================================================================
// Grade/Class Management
// ============================================================================

#[derive(Debug, Deserialize)]
pub struct CreateGradeRequest {
    pub year_id: Uuid,
    pub grade_name: String,
    pub grade_order: i32,
}

#[derive(Debug, Deserialize)]
pub struct UpdateGradeRequest {
    pub grade_name: Option<String>,
    pub grade_order: Option<i32>,
}

/// GET /admin/syllabus/years/{id}/grades - List grades for year
pub async fn list_grades(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(year_id): Path<Uuid>,
) -> Result<Json<Vec<SyllabusGrade>>, StatusCode> {
    let school_id = Uuid::parse_str(&auth.tenant_id).map_err(|_| StatusCode::BAD_REQUEST)?;

    let grades = sqlx::query_as::<_, SyllabusGrade>("SELECT id, year_id, grade_name, grade_order, created_at 
         FROM syllabus_grades 
         WHERE school_id = $1 AND year_id = $2
         ORDER BY grade_order")
    .bind(school_id)
    .bind(year_id)
    .fetch_all(&state.db)
    .await
    .map_err(|e| {
        tracing::error!("Failed to list grades: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    Ok(Json(grades))
}

/// POST /admin/syllabus/grades - Create grade
pub async fn create_grade(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(req): Json<CreateGradeRequest>,
) -> Result<(StatusCode, Json<SyllabusGrade>), StatusCode> {
    let school_id = Uuid::parse_str(&auth.tenant_id).map_err(|_| StatusCode::BAD_REQUEST)?;

    let grade = sqlx::query_as::<_, SyllabusGrade>("INSERT INTO syllabus_grades (school_id, year_id, grade_name, grade_order)
         VALUES ($1, $2, $3, $4)
         RETURNING id, year_id, grade_name, grade_order, created_at")
    .bind(school_id)
    .bind(req.year_id)
    .bind(&req.grade_name)
    .bind(req.grade_order)
    .fetch_one(&state.db)
    .await
    .map_err(|e| {
        tracing::error!("Failed to create grade: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    Ok((StatusCode::CREATED, Json(grade)))
}

/// PUT /admin/syllabus/grades/{id} - Update grade
pub async fn update_grade(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(grade_id): Path<Uuid>,
    Json(req): Json<UpdateGradeRequest>,
) -> Result<Json<SyllabusGrade>, StatusCode> {
    let school_id = Uuid::parse_str(&auth.tenant_id).map_err(|_| StatusCode::BAD_REQUEST)?;

    let grade = sqlx::query_as::<_, SyllabusGrade>("UPDATE syllabus_grades 
         SET grade_name = COALESCE($1, grade_name),
             grade_order = COALESCE($2, grade_order),
             updated_at = NOW()
         WHERE id = $3 AND school_id = $4
         RETURNING id, year_id, grade_name, grade_order, created_at")
    .bind(&req.grade_name)
    .bind(req.grade_order)
    .bind(grade_id)
    .bind(school_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|e| {
        tracing::error!("Failed to update grade: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?
    .ok_or(StatusCode::NOT_FOUND)?;

    Ok(Json(grade))
}

/// DELETE /admin/syllabus/grades/{id} - Delete grade
pub async fn delete_grade(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(grade_id): Path<Uuid>,
) -> Result<StatusCode, StatusCode> {
    let school_id = Uuid::parse_str(&auth.tenant_id).map_err(|_| StatusCode::BAD_REQUEST)?;

    let result = sqlx::query("DELETE FROM syllabus_grades WHERE id = $1 AND school_id = $2")
        .bind(grade_id)
        .bind(school_id)
        .execute(&state.db)
        .await
        .map_err(|e| {
            tracing::error!("Failed to delete grade: {}", e);
            StatusCode::INTERNAL_SERVER_ERROR
        })?;

    if result.rows_affected() == 0 {
        return Err(StatusCode::NOT_FOUND);
    }

    Ok(StatusCode::NO_CONTENT)
}

// ============================================================================
// Subject Management
// ============================================================================

#[derive(Debug, Deserialize)]
pub struct CreateSubjectRequest {
    pub grade_id: Uuid,
    pub subject_name: String,
    pub subject_code: Option<String>,
    pub description: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct UpdateSubjectRequest {
    pub subject_name: Option<String>,
    pub subject_code: Option<String>,
    pub description: Option<String>,
}

/// GET /admin/syllabus/grades/{id}/subjects - List subjects for grade
pub async fn list_subjects(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(grade_id): Path<Uuid>,
) -> Result<Json<Vec<SyllabusSubject>>, StatusCode> {
    let school_id = Uuid::parse_str(&auth.tenant_id).map_err(|_| StatusCode::BAD_REQUEST)?;

    let subjects = sqlx::query_as::<_, SyllabusSubject>("SELECT id, grade_id, subject_name, subject_code, created_at 
         FROM syllabus_subjects 
         WHERE school_id = $1 AND grade_id = $2
         ORDER BY subject_name")
    .bind(school_id)
    .bind(grade_id)
    .fetch_all(&state.db)
    .await
    .map_err(|e| {
        tracing::error!("Failed to list subjects: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    Ok(Json(subjects))
}

/// POST /admin/syllabus/subjects - Create subject
pub async fn create_subject(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(req): Json<CreateSubjectRequest>,
) -> Result<(StatusCode, Json<SyllabusSubject>), StatusCode> {
    let school_id = Uuid::parse_str(&auth.tenant_id).map_err(|_| StatusCode::BAD_REQUEST)?;

    let subject = sqlx::query_as::<_, SyllabusSubject>(
        "INSERT INTO syllabus_subjects (school_id, grade_id, subject_name, subject_code, description)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING id, grade_id, subject_name, subject_code, created_at"
    )
    .bind(school_id)
    .bind(req.grade_id)
    .bind(&req.subject_name)
    .bind(&req.subject_code)
    .bind(&req.description)
    .fetch_one(&state.db)
    .await
    .map_err(|e| {
        tracing::error!("Failed to create subject: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    Ok((StatusCode::CREATED, Json(subject)))
}

/// PUT /admin/syllabus/subjects/{id} - Update subject
pub async fn update_subject(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(subject_id): Path<Uuid>,
    Json(req): Json<UpdateSubjectRequest>,
) -> Result<Json<SyllabusSubject>, StatusCode> {
    let school_id = Uuid::parse_str(&auth.tenant_id).map_err(|_| StatusCode::BAD_REQUEST)?;

    let subject = sqlx::query_as::<_, SyllabusSubject>("UPDATE syllabus_subjects 
         SET subject_name = COALESCE($1, subject_name),
             subject_code = COALESCE($2, subject_code),
             description = COALESCE($3, description),
             updated_at = NOW()
         WHERE id = $4 AND school_id = $5
         RETURNING id, grade_id, subject_name, subject_code, created_at")
    .bind(&req.subject_name)
    .bind(&req.subject_code)
    .bind(&req.description)
    .bind(subject_id)
    .bind(school_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|e| {
        tracing::error!("Failed to update subject: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?
    .ok_or(StatusCode::NOT_FOUND)?;

    Ok(Json(subject))
}

/// DELETE /admin/syllabus/subjects/{id} - Delete subject
pub async fn delete_subject(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(subject_id): Path<Uuid>,
) -> Result<StatusCode, StatusCode> {
    let school_id = Uuid::parse_str(&auth.tenant_id).map_err(|_| StatusCode::BAD_REQUEST)?;

    let result = sqlx::query("DELETE FROM syllabus_subjects WHERE id = $1 AND school_id = $2")
        .bind(subject_id)
        .bind(school_id)
        .execute(&state.db)
        .await
        .map_err(|e| {
            tracing::error!("Failed to delete subject: {}", e);
            StatusCode::INTERNAL_SERVER_ERROR
        })?;

    if result.rows_affected() == 0 {
        return Err(StatusCode::NOT_FOUND);
    }

    Ok(StatusCode::NO_CONTENT)
}

// ============================================================================
// Chapter Management
// ============================================================================

#[derive(Debug, Deserialize)]
pub struct CreateChapterRequest {
    pub subject_id: Uuid,
    pub chapter_name: String,
    pub chapter_order: i32,
    pub description: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct UpdateChapterRequest {
    pub chapter_name: Option<String>,
    pub chapter_order: Option<i32>,
    pub description: Option<String>,
}

/// GET /admin/syllabus/subjects/{id}/chapters - List chapters
pub async fn list_chapters(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(subject_id): Path<Uuid>,
) -> Result<Json<Vec<SyllabusChapter>>, StatusCode> {
    let school_id = Uuid::parse_str(&auth.tenant_id).map_err(|_| StatusCode::BAD_REQUEST)?;

    let chapters = sqlx::query_as::<_, SyllabusChapter>("SELECT id, subject_id, chapter_name, chapter_order, description, created_at 
         FROM syllabus_chapters 
         WHERE school_id = $1 AND subject_id = $2
         ORDER BY chapter_order")
    .bind(school_id)
    .bind(subject_id)
    .fetch_all(&state.db)
    .await
    .map_err(|e| {
        tracing::error!("Failed to list chapters: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    Ok(Json(chapters))
}

/// POST /admin/syllabus/chapters - Create chapter
pub async fn create_chapter(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(req): Json<CreateChapterRequest>,
) -> Result<(StatusCode, Json<SyllabusChapter>), StatusCode> {
    let school_id = Uuid::parse_str(&auth.tenant_id).map_err(|_| StatusCode::BAD_REQUEST)?;

    let chapter = sqlx::query_as::<_, SyllabusChapter>(
        "INSERT INTO syllabus_chapters (school_id, subject_id, chapter_name, chapter_order, description)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING id, subject_id, chapter_name, chapter_order, description, created_at"
    )
    .bind(school_id)
    .bind(req.subject_id)
    .bind(&req.chapter_name)
    .bind(req.chapter_order)
    .bind(&req.description)
    .fetch_one(&state.db)
    .await
    .map_err(|e| {
        tracing::error!("Failed to create chapter: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    Ok((StatusCode::CREATED, Json(chapter)))
}

/// PUT /admin/syllabus/chapters/{id} - Update chapter
pub async fn update_chapter(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(chapter_id): Path<Uuid>,
    Json(req): Json<UpdateChapterRequest>,
) -> Result<Json<SyllabusChapter>, StatusCode> {
    let school_id = Uuid::parse_str(&auth.tenant_id).map_err(|_| StatusCode::BAD_REQUEST)?;

    let chapter = sqlx::query_as::<_, SyllabusChapter>("UPDATE syllabus_chapters 
         SET chapter_name = COALESCE($1, chapter_name),
             chapter_order = COALESCE($2, chapter_order),
             description = COALESCE($3, description),
             updated_at = NOW()
         WHERE id = $4 AND school_id = $5
         RETURNING id, subject_id, chapter_name, chapter_order, description, created_at")
    .bind(&req.chapter_name)
    .bind(req.chapter_order)
    .bind(&req.description)
    .bind(chapter_id)
    .bind(school_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|e| {
        tracing::error!("Failed to update chapter: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?
    .ok_or(StatusCode::NOT_FOUND)?;

    Ok(Json(chapter))
}

/// DELETE /admin/syllabus/chapters/{id} - Delete chapter
pub async fn delete_chapter(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(chapter_id): Path<Uuid>,
) -> Result<StatusCode, StatusCode> {
    let school_id = Uuid::parse_str(&auth.tenant_id).map_err(|_| StatusCode::BAD_REQUEST)?;

    let result = sqlx::query("DELETE FROM syllabus_chapters WHERE id = $1 AND school_id = $2")
        .bind(chapter_id)
        .bind(school_id)
        .execute(&state.db)
        .await
        .map_err(|e| {
            tracing::error!("Failed to delete chapter: {}", e);
            StatusCode::INTERNAL_SERVER_ERROR
        })?;

    if result.rows_affected() == 0 {
        return Err(StatusCode::NOT_FOUND);
    }

    Ok(StatusCode::NO_CONTENT)
}

// ============================================================================
// Topic Management
// ============================================================================

#[derive(Debug, Deserialize)]
pub struct CreateTopicRequest {
    pub chapter_id: Uuid,
    pub topic_name: String,
    pub topic_order: i32,
    pub expected_week: Option<i32>,
    pub estimated_hours: Option<i32>,
    pub priority_level: Option<String>,
    pub description: Option<String>,
    pub learning_objectives: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct UpdateTopicRequest {
    pub topic_name: Option<String>,
    pub topic_order: Option<i32>,
    pub expected_week: Option<i32>,
    pub estimated_hours: Option<i32>,
    pub priority_level: Option<String>,
    pub description: Option<String>,
    pub learning_objectives: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct ReorderTopicsRequest {
    pub topic_orders: Vec<TopicOrderItem>,
}

#[derive(Debug, Deserialize)]
pub struct TopicOrderItem {
    pub topic_id: Uuid,
    pub topic_order: i32,
}

/// GET /admin/syllabus/chapters/{id}/topics - List topics
pub async fn list_topics(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(chapter_id): Path<Uuid>,
) -> Result<Json<Vec<SyllabusTopic>>, StatusCode> {
    let school_id = Uuid::parse_str(&auth.tenant_id).map_err(|_| StatusCode::BAD_REQUEST)?;

    let topics = sqlx::query_as::<_, SyllabusTopic>(
        "SELECT id, chapter_id, topic_name, topic_order, expected_week, estimated_hours, priority_level, description, created_at 
         FROM syllabus_topics 
         WHERE school_id = $1 AND chapter_id = $2
         ORDER BY topic_order"
    )
    .bind(school_id)
    .bind(chapter_id)
    .fetch_all(&state.db)
    .await
    .map_err(|e| {
        tracing::error!("Failed to list topics: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    Ok(Json(topics))
}

/// POST /admin/syllabus/topics - Create topic
pub async fn create_topic(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(req): Json<CreateTopicRequest>,
) -> Result<(StatusCode, Json<SyllabusTopic>), StatusCode> {
    let school_id = Uuid::parse_str(&auth.tenant_id).map_err(|_| StatusCode::BAD_REQUEST)?;

    let priority = req
        .priority_level
        .as_ref()
        .map(|p| {
            if ["high", "medium", "low"].contains(&p.as_str()) {
                p.as_str()
            } else {
                "medium"
            }
        })
        .map(|s| s.to_string());

    let topic = sqlx::query_as::<_, SyllabusTopic>(
        "INSERT INTO syllabus_topics (school_id, chapter_id, topic_name, topic_order, expected_week, estimated_hours, priority_level, description, learning_objectives)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
         RETURNING id, chapter_id, topic_name, topic_order, expected_week, estimated_hours, priority_level, description, created_at"
    )
    .bind(school_id)
    .bind(req.chapter_id)
    .bind(&req.topic_name)
    .bind(req.topic_order)
    .bind(req.expected_week)
    .bind(req.estimated_hours)
    .bind(&priority)
    .bind(&req.description)
    .bind(&req.learning_objectives)
    .fetch_one(&state.db)
    .await
    .map_err(|e| {
        tracing::error!("Failed to create topic: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    Ok((StatusCode::CREATED, Json(topic)))
}

/// PUT /admin/syllabus/topics/{id} - Update topic
pub async fn update_topic(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(topic_id): Path<Uuid>,
    Json(req): Json<UpdateTopicRequest>,
) -> Result<Json<SyllabusTopic>, StatusCode> {
    let school_id = Uuid::parse_str(&auth.tenant_id).map_err(|_| StatusCode::BAD_REQUEST)?;

    let priority = req
        .priority_level
        .as_ref()
        .map(|p| {
            if ["high", "medium", "low"].contains(&p.as_str()) {
                p.as_str()
            } else {
                "medium"
            }
        })
        .map(|s| s.to_string());

    let topic = sqlx::query_as::<_, SyllabusTopic>(
        "UPDATE syllabus_topics 
         SET topic_name = COALESCE($1, topic_name),
             topic_order = COALESCE($2, topic_order),
             expected_week = COALESCE($3, expected_week),
             estimated_hours = COALESCE($4, estimated_hours),
             priority_level = COALESCE($5, priority_level),
             description = COALESCE($6, description),
             learning_objectives = COALESCE($7, learning_objectives),
             updated_at = NOW()
         WHERE id = $8 AND school_id = $9
         RETURNING id, chapter_id, topic_name, topic_order, expected_week, estimated_hours, priority_level, description, created_at"
    )
    .bind(&req.topic_name)
    .bind(req.topic_order)
    .bind(req.expected_week)
    .bind(req.estimated_hours)
    .bind(&priority)
    .bind(&req.description)
    .bind(&req.learning_objectives)
    .bind(topic_id)
    .bind(school_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|e| {
        tracing::error!("Failed to update topic: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?
    .ok_or(StatusCode::NOT_FOUND)?;

    Ok(Json(topic))
}

/// DELETE /admin/syllabus/topics/{id} - Delete topic
pub async fn delete_topic(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(topic_id): Path<Uuid>,
) -> Result<StatusCode, StatusCode> {
    let school_id = Uuid::parse_str(&auth.tenant_id).map_err(|_| StatusCode::BAD_REQUEST)?;

    let result = sqlx::query("DELETE FROM syllabus_topics WHERE id = $1 AND school_id = $2")
        .bind(topic_id)
        .bind(school_id)
        .execute(&state.db)
        .await
        .map_err(|e| {
            tracing::error!("Failed to delete topic: {}", e);
            StatusCode::INTERNAL_SERVER_ERROR
        })?;

    if result.rows_affected() == 0 {
        return Err(StatusCode::NOT_FOUND);
    }

    Ok(StatusCode::NO_CONTENT)
}

/// POST /admin/syllabus/topics/reorder - Reorder topics
pub async fn reorder_topics(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(req): Json<ReorderTopicsRequest>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let school_id = Uuid::parse_str(&auth.tenant_id).map_err(|_| StatusCode::BAD_REQUEST)?;

    let mut updated_count = 0;

    for item in &req.topic_orders {
        let result = sqlx::query("UPDATE syllabus_topics 
             SET topic_order = $1, updated_at = NOW()
             WHERE id = $2 AND school_id = $3")
        .bind(item.topic_order)
        .bind(item.topic_id)
        .bind(school_id)
        .execute(&state.db)
        .await
        .map_err(|e| {
            tracing::error!("Failed to reorder topic: {}", e);
            StatusCode::INTERNAL_SERVER_ERROR
        })?;

        updated_count += result.rows_affected();
    }

    Ok(Json(serde_json::json!({
        "message": "Topics reordered",
        "updated_count": updated_count
    })))
}

// ============================================================================
// Teacher Assignment
// ============================================================================

#[derive(Debug, Deserialize)]
pub struct AssignTeacherRequest {
    pub teacher_id: Uuid,
    pub subject_id: Uuid,
}

/// GET /admin/syllabus/subjects/{id}/teachers - List assigned teachers
pub async fn list_subject_teachers(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(subject_id): Path<Uuid>,
) -> Result<Json<Vec<TeacherAssignment>>, StatusCode> {
    let school_id = Uuid::parse_str(&auth.tenant_id).map_err(|_| StatusCode::BAD_REQUEST)?;

    let teachers = sqlx::query_as::<_, TeacherAssignment>("SELECT tsa.id, tsa.teacher_id, s.full_name as teacher_name, 
                tsa.subject_id, tsa.assigned_by, sb.full_name as assigned_by_name, 
                tsa.assigned_at, tsa.is_active
         FROM teacher_syllabus_assignments tsa
         JOIN staff s ON tsa.teacher_id = s.id
         LEFT JOIN staff sb ON tsa.assigned_by = sb.id
         WHERE tsa.school_id = $1 AND tsa.subject_id = $2 AND tsa.is_active = true
         ORDER BY s.full_name")
    .bind(school_id)
    .bind(subject_id)
    .fetch_all(&state.db)
    .await
    .map_err(|e| {
        tracing::error!("Failed to list subject teachers: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    Ok(Json(teachers))
}

/// POST /admin/syllabus/subjects/assign-teacher - Assign teacher to subject
pub async fn assign_teacher(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(req): Json<AssignTeacherRequest>,
) -> Result<(StatusCode, Json<TeacherAssignment>), StatusCode> {
    let school_id = Uuid::parse_str(&auth.tenant_id).map_err(|_| StatusCode::BAD_REQUEST)?;
    let assigned_by = match Uuid::parse_str(&auth.user_id) {
        Ok(user_id) => {
            // Get staff_id from user_id
            sqlx::query_scalar::<_, Uuid>(
                "SELECT id FROM staff WHERE user_id = $1 AND is_active = true",
            )
            .bind(user_id)
            .fetch_optional(&state.db)
            .await
            .ok()
            .flatten()
        }
        Err(_) => None,
    };

    let assignment = sqlx::query_as::<_, TeacherAssignment>(
        "INSERT INTO teacher_syllabus_assignments (school_id, teacher_id, subject_id, assigned_by, is_active)
         VALUES ($1, $2, $3, $4, true)
         ON CONFLICT (school_id, teacher_id, subject_id) 
         DO UPDATE SET is_active = true, assigned_by = $4, assigned_at = NOW()
         RETURNING id, teacher_id, (SELECT full_name FROM staff WHERE id = $2) as teacher_name, 
                   subject_id, assigned_by, (SELECT full_name FROM staff WHERE id = $4) as assigned_by_name, 
                   assigned_at, is_active"
    )
    .bind(school_id)
    .bind(req.teacher_id)
    .bind(req.subject_id)
    .bind(assigned_by)
    .fetch_one(&state.db)
    .await
    .map_err(|e| {
        tracing::error!("Failed to assign teacher: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    Ok((StatusCode::CREATED, Json(assignment)))
}

/// DELETE /admin/syllabus/subjects/{id}/teachers/{teacher_id} - Remove teacher
pub async fn remove_teacher(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path((subject_id, teacher_id)): Path<(Uuid, Uuid)>,
) -> Result<StatusCode, StatusCode> {
    let school_id = Uuid::parse_str(&auth.tenant_id).map_err(|_| StatusCode::BAD_REQUEST)?;

    let result = sqlx::query("UPDATE teacher_syllabus_assignments 
         SET is_active = false
         WHERE subject_id = $1 AND teacher_id = $2 AND school_id = $3")
    .bind(subject_id)
    .bind(teacher_id)
    .bind(school_id)
    .execute(&state.db)
    .await
    .map_err(|e| {
        tracing::error!("Failed to remove teacher: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    if result.rows_affected() == 0 {
        return Err(StatusCode::NOT_FOUND);
    }

    Ok(StatusCode::NO_CONTENT)
}

// ============================================================================
// Complete Hierarchy View
// ============================================================================

#[derive(Debug, Clone, Serialize)]
pub struct CompleteSyllabus {
    pub year: SyllabusYear,
    pub grades: Vec<GradeWithSubjects>,
}

#[derive(Debug, Clone, Serialize)]
pub struct GradeWithSubjects {
    #[serde(flatten)]
    pub grade: SyllabusGrade,
    pub subjects: Vec<SubjectWithChapters>,
}

#[derive(Debug, Clone, Serialize)]
pub struct SubjectWithChapters {
    #[serde(flatten)]
    pub subject: SyllabusSubject,
    pub chapters: Vec<ChapterWithTopics>,
}

#[derive(Debug, Clone, Serialize)]
pub struct ChapterWithTopics {
    #[serde(flatten)]
    pub chapter: SyllabusChapter,
    pub topics: Vec<SyllabusTopic>,
}

/// GET /admin/syllabus/years/{id}/complete - Get complete hierarchy
pub async fn get_complete_syllabus(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(year_id): Path<Uuid>,
) -> Result<Json<CompleteSyllabus>, StatusCode> {
    let school_id = Uuid::parse_str(&auth.tenant_id).map_err(|_| StatusCode::BAD_REQUEST)?;

    // Get year
    let year = sqlx::query_as::<_, SyllabusYear>("SELECT id, year_name, start_date, end_date, is_active, created_at 
         FROM syllabus_years 
         WHERE id = $1 AND school_id = $2")
    .bind(year_id)
    .bind(school_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|e| {
        tracing::error!("Failed to get syllabus year: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?
    .ok_or(StatusCode::NOT_FOUND)?;

    // Get grades with subjects, chapters, and topics
    let grades = sqlx::query_as::<_, SyllabusGrade>("SELECT id, year_id, grade_name, grade_order, created_at 
         FROM syllabus_grades 
         WHERE school_id = $1 AND year_id = $2
         ORDER BY grade_order")
    .bind(school_id)
    .bind(year_id)
    .fetch_all(&state.db)
    .await
    .map_err(|e| {
        tracing::error!("Failed to list grades: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    let mut grades_with_subjects: Vec<GradeWithSubjects> = Vec::new();

    for grade in grades {
        let subjects = sqlx::query_as::<_, SyllabusSubject>("SELECT id, grade_id, subject_name, subject_code, created_at 
             FROM syllabus_subjects 
             WHERE school_id = $1 AND grade_id = $2
             ORDER BY subject_name")
        .bind(school_id)
        .bind(grade.id)
        .fetch_all(&state.db)
        .await
        .map_err(|e| {
            tracing::error!("Failed to list subjects: {}", e);
            StatusCode::INTERNAL_SERVER_ERROR
        })?;

        let mut subjects_with_chapters: Vec<SubjectWithChapters> = Vec::new();

        for subject in subjects {
            let chapters = sqlx::query_as::<_, SyllabusChapter>("SELECT id, subject_id, chapter_name, chapter_order, description, created_at 
                 FROM syllabus_chapters 
                 WHERE school_id = $1 AND subject_id = $2
                 ORDER BY chapter_order")
            .bind(school_id)
            .bind(subject.id)
            .fetch_all(&state.db)
            .await
            .map_err(|e| {
                tracing::error!("Failed to list chapters: {}", e);
                StatusCode::INTERNAL_SERVER_ERROR
            })?;

            let mut chapters_with_topics: Vec<ChapterWithTopics> = Vec::new();

            for chapter in chapters {
                let topics = sqlx::query_as::<_, SyllabusTopic>(
                    "SELECT id, chapter_id, topic_name, topic_order, expected_week, estimated_hours, priority_level, description, created_at 
                     FROM syllabus_topics 
                     WHERE school_id = $1 AND chapter_id = $2
                     ORDER BY topic_order"
                )
                .bind(school_id)
                .bind(chapter.id)
                .fetch_all(&state.db)
                .await
                .map_err(|e| {
                    tracing::error!("Failed to list topics: {}", e);
                    StatusCode::INTERNAL_SERVER_ERROR
                })?;

                chapters_with_topics.push(ChapterWithTopics { chapter, topics });
            }

            subjects_with_chapters.push(SubjectWithChapters {
                subject,
                chapters: chapters_with_topics,
            });
        }

        grades_with_subjects.push(GradeWithSubjects {
            grade,
            subjects: subjects_with_chapters,
        });
    }

    Ok(Json(CompleteSyllabus {
        year,
        grades: grades_with_subjects,
    }))
}
