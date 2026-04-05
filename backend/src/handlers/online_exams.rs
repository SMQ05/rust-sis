//! Online Exam Handlers
//!
//! Handles online examination system:
//! - Question bank management
//! - Online exam creation and management
//! - Student exam attempts
//! - Auto-grading and proctoring

use axum::{
    extract::{Extension, Path, Query, State},
    http::StatusCode,
    Json,
};
use chrono::{DateTime, Utc};
use bigdecimal::ToPrimitive;
use serde::{Deserialize, Serialize};
use sqlx::FromRow;
use std::sync::Arc;
use crate::models::Decimal;
use uuid::Uuid;

use crate::{
    middleware::auth::AuthUser,
    models::{
        QuestionBank, QuestionType, OnlineExam,
        StudentExamAttempt, StudentExamAnswer,
    },
    AppState,
};

// ============================================================================
// Query Parameters
// ============================================================================

#[derive(Debug, Deserialize)]
pub struct ListQuestionsQuery {
    pub subject_id: Option<Uuid>,
    pub question_type: Option<QuestionType>,
    pub difficulty: Option<String>,
    pub status: Option<String>,
    pub search: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct ListExamsQuery {
    pub class_id: Option<Uuid>,
    pub subject_id: Option<Uuid>,
    pub status: Option<String>,
    pub upcoming: Option<bool>,
}

#[derive(Debug, Deserialize)]
pub struct ListAttemptsQuery {
    pub status: Option<String>,
    pub search: Option<String>,
}

// ============================================================================
// Response Structs
// ============================================================================

#[derive(Debug, Serialize, FromRow)]
pub struct AttemptResult {
    pub id: Uuid,
    pub exam_id: Uuid,
    pub exam_title: String,
    pub student_id: Uuid,
    pub attempt_number: i32,
    pub started_at: Option<DateTime<Utc>>,
    pub submitted_at: Option<DateTime<Utc>>,
    pub total_marks: Option<Decimal>,
    pub obtained_marks: Option<Decimal>,
    pub percentage: Option<Decimal>,
    pub grade: Option<String>,
    pub is_passed: Option<bool>,
    pub status: String,
}



#[derive(Debug, Serialize, FromRow)]
pub struct ProctoringLog {
    pub id: Uuid,
    pub attempt_id: Uuid,
    pub event_type: String,
    pub event_data: serde_json::Value,
    pub occurred_at: Option<DateTime<Utc>>,
}

#[derive(Debug, Serialize, FromRow)]
pub struct ExamAttemptSummary {
    pub id: Uuid,
    pub exam_id: Uuid,
    pub student_id: Uuid,
    pub student_name: String,
    pub student_roll_number: Option<String>,
    pub attempt_number: i32,
    pub started_at: Option<DateTime<Utc>>,
    pub submitted_at: Option<DateTime<Utc>>,
    pub obtained_marks: Option<Decimal>,
    pub percentage: Option<Decimal>,
    pub grade: Option<String>,
    pub is_passed: Option<bool>,
    pub tab_switch_count: i32,
    pub status: String,
}

// ============================================================================
// Question Bank Endpoints
// ============================================================================

/// List questions from question bank
pub async fn list_questions(
    State(state): State<Arc<AppState>>,
    Query(query): Query<ListQuestionsQuery>,
) -> Result<Json<Vec<QuestionBank>>, StatusCode> {
    let mut sql = String::from("SELECT * FROM question_bank WHERE school_id IN (SELECT id FROM saas_schools LIMIT 1)");
    
    if let Some(subject_id) = query.subject_id {
        sql.push_str(&format!(" AND subject_id = '{}'", subject_id));
    }
    
    if let Some(question_type) = &query.question_type {
        sql.push_str(&format!(" AND question_type = '{}'", format!("{:?}", question_type).to_lowercase()));
    }
    
    if let Some(difficulty) = &query.difficulty {
        sql.push_str(&format!(" AND difficulty = '{}'", difficulty));
    }
    
    if let Some(status) = &query.status {
        sql.push_str(&format!(" AND status = '{}'", status));
    }
    
    if let Some(search) = &query.search {
        sql.push_str(&format!(" AND question_text ILIKE '%{}%'", search));
    }
    
    sql.push_str(" ORDER BY created_at DESC");
    
    let questions: Vec<QuestionBank> = sqlx::query_as(&sql)
        .fetch_all(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    
    Ok(Json(questions))
}

/// Get single question
pub async fn get_question(
    State(state): State<Arc<AppState>>,
    Path(id): Path<Uuid>,
) -> Result<Json<QuestionBank>, StatusCode> {
    let question: QuestionBank = sqlx::query_as(
        "SELECT * FROM question_bank WHERE id = $1"
    )
    .bind(id)
    .fetch_one(&state.db)
    .await
    .map_err(|e| match e {
        sqlx::Error::RowNotFound => StatusCode::NOT_FOUND,
        _ => StatusCode::INTERNAL_SERVER_ERROR,
    })?;
    
    Ok(Json(question))
}

/// Create new question
pub async fn create_question(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(req): Json<serde_json::Value>,
) -> Result<Json<QuestionBank>, StatusCode> {
    // Get user_id from auth context
    let user_id = Uuid::parse_str(&auth.user_id).map_err(|_| StatusCode::BAD_REQUEST)?;
    let question: QuestionBank = sqlx::query_as(
        r#"
        INSERT INTO question_bank (
            school_id, question_text, question_html, question_type, subject_id, class_id,
            category_id, difficulty, marks, negative_marks, options, correct_answer,
            acceptable_answers, answer_explanation, hint, tags, status, created_by
        ) VALUES (
            (SELECT id FROM saas_schools LIMIT 1), $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17
        ) RETURNING *
        "#
    )
    .bind(req.get("question_text").and_then(|v| v.as_str()))
    .bind(req.get("question_html").and_then(|v| v.as_str()))
    .bind(req.get("question_type").and_then(|v| v.as_str()))
    .bind(req.get("subject_id").and_then(|v| v.as_str()).map(|s| Uuid::parse_str(s).ok()).flatten())
    .bind(req.get("class_id").and_then(|v| v.as_str()).map(|s| Uuid::parse_str(s).ok()).flatten())
    .bind(req.get("category_id").and_then(|v| v.as_str()).map(|s| Uuid::parse_str(s).ok()).flatten())
    .bind(req.get("difficulty").and_then(|v| v.as_str()))
    .bind(req.get("marks").and_then(|v| v.as_f64()).unwrap_or(1.0))
    .bind(req.get("negative_marks").and_then(|v| v.as_f64()).unwrap_or(0.0))
    .bind(req.get("options").cloned().unwrap_or(serde_json::json!([])))
    .bind(req.get("correct_answer").and_then(|v| v.as_str()))
    .bind(req.get("acceptable_answers").cloned().unwrap_or(serde_json::json!([])))
    .bind(req.get("answer_explanation").and_then(|v| v.as_str()))
    .bind(req.get("hint").and_then(|v| v.as_str()))
    .bind(req.get("tags").cloned().unwrap_or(serde_json::json!([])))
    .bind(req.get("status").and_then(|v| v.as_str()).unwrap_or("active"))
    .bind(user_id) // created_by from auth context
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    
    Ok(Json(question))
}

// ============================================================================
// Online Exam Endpoints
// ============================================================================

/// List online exams
pub async fn list_online_exams(
    State(state): State<Arc<AppState>>,
    Query(query): Query<ListExamsQuery>,
) -> Result<Json<Vec<OnlineExam>>, StatusCode> {
    let mut sql = String::from("SELECT * FROM online_exams WHERE school_id IN (SELECT id FROM saas_schools LIMIT 1)");
    
    if let Some(class_id) = query.class_id {
        sql.push_str(&format!(" AND class_id = '{}'", class_id));
    }
    
    if let Some(subject_id) = query.subject_id {
        sql.push_str(&format!(" AND subject_id = '{}'", subject_id));
    }
    
    if let Some(status) = &query.status {
        sql.push_str(&format!(" AND status = '{}'", status));
    }
    
    if query.upcoming == Some(true) {
        sql.push_str(" AND start_time > NOW()");
    }
    
    sql.push_str(" ORDER BY start_time DESC");
    
    let exams: Vec<OnlineExam> = sqlx::query_as(&sql)
        .fetch_all(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    
    Ok(Json(exams))
}

/// Get exam details with questions
pub async fn get_online_exam(
    State(state): State<Arc<AppState>>,
    Path(id): Path<Uuid>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let exam: OnlineExam = sqlx::query_as(
        "SELECT * FROM online_exams WHERE id = $1"
    )
    .bind(id)
    .fetch_one(&state.db)
    .await
    .map_err(|e| match e {
        sqlx::Error::RowNotFound => StatusCode::NOT_FOUND,
        _ => StatusCode::INTERNAL_SERVER_ERROR,
    })?;
    
    let questions: Vec<(Uuid, String, QuestionType, Decimal, i32, Option<serde_json::Value>)> = sqlx::query_as(
        r#"
        SELECT q.id, q.question_text, q.question_type, oeq.marks, oeq.display_order,
            CASE WHEN q.question_type IN ('mcq_single', 'mcq_multiple', 'true_false') 
                THEN q.options ELSE NULL END as options
        FROM online_exam_questions oeq
        JOIN question_bank q ON q.id = oeq.question_id
        WHERE oeq.exam_id = $1
        ORDER BY oeq.display_order
        "#
    )
    .bind(id)
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    
    let questions_json: Vec<serde_json::Value> = questions.into_iter().map(|(id, text, q_type, marks, order, opts)| {
        serde_json::json!({
            "id": id,
            "question_text": text,
            "question_type": q_type,
            "marks": marks,
            "display_order": order,
            "options": opts
        })
    }).collect();
    
    Ok(Json(serde_json::json!({
        "exam": exam,
        "questions": questions_json
    })))
}

/// Create online exam
pub async fn create_online_exam(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(req): Json<serde_json::Value>,
) -> Result<Json<OnlineExam>, StatusCode> {
    // Get user_id from auth context
    let user_id = Uuid::parse_str(&auth.user_id).map_err(|_| StatusCode::BAD_REQUEST)?;
    let exam: OnlineExam = sqlx::query_as(
        r#"
        INSERT INTO online_exams (
            school_id, title, description, instructions, class_id, section_id, subject_id,
            duration_minutes, start_time, end_time, passing_percentage, total_marks,
            shuffle_questions, shuffle_options, max_attempts, allow_multiple_attempts,
            show_result_immediately, show_correct_answers, enable_tab_switch_detection,
            enable_fullscreen_mode, status, created_by
        ) VALUES (
            (SELECT id FROM saas_schools LIMIT 1), $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11,
            $12, $13, $14, $15, $16, $17, $18, $19, $20, $21
        ) RETURNING *
        "#
    )
    .bind(req.get("title").and_then(|v| v.as_str()).unwrap_or("Untitled Exam"))
    .bind(req.get("description").and_then(|v| v.as_str()))
    .bind(req.get("instructions").and_then(|v| v.as_str()))
    .bind(req.get("class_id").and_then(|v| v.as_str()).map(|s| Uuid::parse_str(s).ok()).flatten())
    .bind(req.get("section_id").and_then(|v| v.as_str()).map(|s| Uuid::parse_str(s).ok()).flatten())
    .bind(req.get("subject_id").and_then(|v| v.as_str()).map(|s| Uuid::parse_str(s).ok()).flatten())
    .bind(req.get("duration_minutes").and_then(|v| v.as_i64()).unwrap_or(60) as i32)
    .bind(req.get("start_time").and_then(|v| v.as_str()))
    .bind(req.get("end_time").and_then(|v| v.as_str()))
    .bind(req.get("passing_percentage").and_then(|v| v.as_f64()).unwrap_or(40.0))
    .bind(req.get("total_marks").and_then(|v| v.as_f64()).unwrap_or(100.0))
    .bind(req.get("shuffle_questions").and_then(|v| v.as_bool()).unwrap_or(true))
    .bind(req.get("shuffle_options").and_then(|v| v.as_bool()).unwrap_or(true))
    .bind(req.get("max_attempts").and_then(|v| v.as_i64()).unwrap_or(1) as i32)
    .bind(req.get("allow_multiple_attempts").and_then(|v| v.as_bool()).unwrap_or(false))
    .bind(req.get("show_result_immediately").and_then(|v| v.as_bool()).unwrap_or(true))
    .bind(req.get("show_correct_answers").and_then(|v| v.as_bool()).unwrap_or(true))
    .bind(req.get("enable_tab_switch_detection").and_then(|v| v.as_bool()).unwrap_or(false))
    .bind(req.get("enable_fullscreen_mode").and_then(|v| v.as_bool()).unwrap_or(false))
    .bind(req.get("status").and_then(|v| v.as_str()).unwrap_or("draft"))
    .bind(user_id) // created_by from auth context
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    
    Ok(Json(exam))
}

/// Add questions to exam
pub async fn add_exam_questions(
    State(state): State<Arc<AppState>>,
    Path(exam_id): Path<Uuid>,
    Json(questions): Json<Vec<serde_json::Value>>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let mut inserted = 0;
    
    for (idx, q) in questions.iter().enumerate() {
        let result = sqlx::query(
            "INSERT INTO online_exam_questions (exam_id, question_id, display_order, marks) VALUES ($1, $2, $3, $4)"
        )
        .bind(exam_id)
        .bind(q.get("question_id").and_then(|v| v.as_str()).map(|s| Uuid::parse_str(s).ok()).flatten())
        .bind((idx + 1) as i32)
        .bind(q.get("marks").and_then(|v| v.as_f64()).unwrap_or(1.0))
        .execute(&state.db)
        .await;
        
        if result.is_ok() {
            inserted += 1;
        }
    }
    
    Ok(Json(serde_json::json!({
        "exam_id": exam_id,
        "questions_added": inserted
    })))
}

// ============================================================================
// Student Exam Attempt Endpoints
// ============================================================================

/// Start exam attempt
pub async fn start_exam_attempt(
    State(state): State<Arc<AppState>>,
    Path(exam_id): Path<Uuid>,
    Json(req): Json<serde_json::Value>,
) -> Result<Json<StudentExamAttempt>, StatusCode> {
    let student_id = req.get("student_id")
        .and_then(|v: &serde_json::Value| v.as_str())
        .map(|s: &str| Uuid::parse_str(s).ok())
        .flatten()
        .ok_or(StatusCode::BAD_REQUEST)?;
    
    let attempt: StudentExamAttempt = sqlx::query_as(
        r#"
        INSERT INTO student_exam_attempts (
            school_id, exam_id, student_id, attempt_number, started_at, status, ip_address, user_agent
        ) VALUES (
            (SELECT id FROM saas_schools LIMIT 1), $1, $2, 
            COALESCE((SELECT MAX(attempt_number) FROM student_exam_attempts WHERE exam_id = $1 AND student_id = $2), 0) + 1,
            NOW(), 'in_progress', $3, $4
        ) RETURNING *
        "#
    )
    .bind(exam_id)
    .bind(student_id)
    .bind(req.get("ip_address").and_then(|v: &serde_json::Value| v.as_str()))
    .bind(req.get("user_agent").and_then(|v: &serde_json::Value| v.as_str()))
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    
    Ok(Json(attempt))
}

/// Submit answer
pub async fn submit_answer(
    State(state): State<Arc<AppState>>,
    Path(attempt_id): Path<Uuid>,
    Json(req): Json<serde_json::Value>,
) -> Result<Json<StudentExamAnswer>, StatusCode> {
    // Get question details for auto-grading
    let question_id = req.get("question_id")
        .and_then(|v: &serde_json::Value| v.as_str())
        .map(|s: &str| Uuid::parse_str(s).ok())
        .flatten()
        .ok_or(StatusCode::BAD_REQUEST)?;
    
    let question: QuestionBank = sqlx::query_as(
        "SELECT * FROM question_bank WHERE id = $1"
    )
    .bind(question_id)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    
    // Auto-grade objective questions
    let (marks, is_correct) = match question.question_type {
        QuestionType::McqSingle | QuestionType::TrueFalse => {
            let student_answer = req.get("answer_text").and_then(|v: &serde_json::Value| v.as_str());
            let correct = student_answer == question.correct_answer.as_deref();
            let marks = if correct { question.marks } else { question.negative_marks };
            (Some(marks), Some(correct))
        }
        _ => (None, None), // Manual grading for subjective
    };
    
    let answer: StudentExamAnswer = sqlx::query_as(
        r#"
        INSERT INTO student_exam_answers (
            attempt_id, question_id, answer_text, selected_options, marks_obtained, is_correct, answered_at
        ) VALUES ($1, $2, $3, $4, $5, $6, NOW())
        ON CONFLICT (attempt_id, question_id) 
        DO UPDATE SET answer_text = $3, selected_options = $4, marks_obtained = $5, is_correct = $6, answered_at = NOW()
        RETURNING *
        "#
    )
    .bind(attempt_id)
    .bind(question_id)
    .bind(req.get("answer_text").and_then(|v: &serde_json::Value| v.as_str()))
    .bind(req.get("selected_options").cloned().unwrap_or(serde_json::json!([])))
    .bind(marks)
    .bind(is_correct)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    
    Ok(Json(answer))
}

/// Submit exam
pub async fn submit_exam(
    State(state): State<Arc<AppState>>,
    Path(attempt_id): Path<Uuid>,
    Json(req): Json<serde_json::Value>,
) -> Result<Json<StudentExamAttempt>, StatusCode> {
    let auto_submit = req.get("auto_submit").and_then(|v: &serde_json::Value| v.as_bool()).unwrap_or(false);
    
    // Calculate results
    let (total_marks, answered_count, correct_count): (Option<Decimal>, Option<i64>, Option<i64>) = sqlx::query_as(
        r#"
        SELECT 
            (SELECT SUM(marks) FROM student_exam_answers WHERE attempt_id = $1) as total_marks,
            (SELECT COUNT(*) FROM student_exam_answers WHERE attempt_id = $1) as answered_count,
            (SELECT COUNT(*) FROM student_exam_answers WHERE attempt_id = $1 AND is_correct = true) as correct_count
        "#
    )
    .bind(attempt_id)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    
    let attempt: StudentExamAttempt = sqlx::query_as(
        r#"
        UPDATE student_exam_attempts SET
            submitted_at = NOW(),
            auto_submitted = $2,
            status = 'submitted',
            obtained_marks = $3,
            correct_count = $4,
            answered_count = $5
        WHERE id = $1
        RETURNING *
        "#
    )
    .bind(attempt_id)
    .bind(auto_submit)
    .bind(total_marks)
    .bind(correct_count.map(|v| v as i32))
    .bind(answered_count.map(|v| v as i32))
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    
    Ok(Json(attempt))
}

/// Log proctoring event
pub async fn log_proctoring_event(
    State(state): State<Arc<AppState>>,
    Path(attempt_id): Path<Uuid>,
    Json(req): Json<serde_json::Value>,
) -> Result<StatusCode, StatusCode> {
    sqlx::query(
        "INSERT INTO exam_proctoring_logs (attempt_id, event_type, event_data) VALUES ($1, $2, $3)"
    )
    .bind(attempt_id)
    .bind(req.get("event_type").and_then(|v: &serde_json::Value| v.as_str()).unwrap_or("unknown"))
    .bind(req.get("event_data").cloned().unwrap_or(serde_json::json!({})))
    .execute(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    
    // Update violation count on attempt
    if let Some(event_type) = req.get("event_type").and_then(|v: &serde_json::Value| v.as_str()) {
        if event_type == "tab_switch" {
            sqlx::query("UPDATE student_exam_attempts SET tab_switch_count = tab_switch_count + 1 WHERE id = $1")
                .bind(attempt_id)
                .execute(&state.db)
                .await
                .ok();
        }
    }
    
    Ok(StatusCode::CREATED)
}

// ============================================================================
// Question Bank Management (Additional Functions)
// ============================================================================

/// Update question
pub async fn update_question(
    State(state): State<Arc<AppState>>,
    Path(id): Path<Uuid>,
    Json(req): Json<serde_json::Value>,
) -> Result<Json<QuestionBank>, StatusCode> {
    // Validate question exists
    let existing: QuestionBank = sqlx::query_as(
        "SELECT * FROM question_bank WHERE id = $1 AND status != 'archived'"
    )
    .bind(id)
    .fetch_one(&state.db)
    .await
    .map_err(|e| match e {
        sqlx::Error::RowNotFound => StatusCode::NOT_FOUND,
        _ => StatusCode::INTERNAL_SERVER_ERROR,
    })?;
    
    // Build update query dynamically based on provided fields
    let question: QuestionBank = sqlx::query_as(
        r#"
        UPDATE question_bank SET
            question_text = COALESCE($1, question_text),
            question_html = COALESCE($2, question_html),
            question_type = COALESCE($3, question_type),
            subject_id = COALESCE($4, subject_id),
            class_id = COALESCE($5, class_id),
            category_id = COALESCE($6, category_id),
            difficulty = COALESCE($7, difficulty),
            marks = COALESCE($8, marks),
            negative_marks = COALESCE($9, negative_marks),
            options = COALESCE($10, options),
            correct_answer = COALESCE($11, correct_answer),
            acceptable_answers = COALESCE($12, acceptable_answers),
            answer_explanation = COALESCE($13, answer_explanation),
            hint = COALESCE($14, hint),
            tags = COALESCE($15, tags),
            status = COALESCE($16, status),
            updated_at = NOW()
        WHERE id = $17
        RETURNING *
        "#
    )
    .bind(req.get("question_text").and_then(|v| v.as_str()).or(Some(&existing.question_text)))
    .bind(req.get("question_html").and_then(|v| v.as_str()).or(existing.question_html.as_deref()))
    .bind(req.get("question_type").and_then(|v| v.as_str()).map(|s| s.to_string()).or(Some(format!("{:?}", existing.question_type).to_lowercase())))
    .bind(req.get("subject_id").and_then(|v| v.as_str()).map(|s| Uuid::parse_str(s).ok()).flatten().or(existing.subject_id))
    .bind(req.get("class_id").and_then(|v| v.as_str()).map(|s| Uuid::parse_str(s).ok()).flatten().or(existing.class_id))
    .bind(req.get("category_id").and_then(|v| v.as_str()).map(|s| Uuid::parse_str(s).ok()).flatten().or(existing.category_id))
    .bind(req.get("difficulty").and_then(|v| v.as_str()).or(existing.difficulty.as_deref()))
    .bind(req.get("marks").and_then(|v| v.as_f64()).or(existing.marks.to_f64()))
    .bind(req.get("negative_marks").and_then(|v| v.as_f64()).or(existing.negative_marks.to_f64()))
    .bind(req.get("options").cloned().or(Some(existing.options)))
    .bind(req.get("correct_answer").and_then(|v| v.as_str()).map(|s| s.to_string()).or(existing.correct_answer))
    .bind(req.get("acceptable_answers").cloned().or(Some(existing.acceptable_answers)))
    .bind(req.get("answer_explanation").and_then(|v| v.as_str()).map(|s| s.to_string()).or(existing.answer_explanation))
    .bind(req.get("hint").and_then(|v| v.as_str()).map(|s| s.to_string()).or(existing.hint))
    .bind(req.get("tags").and_then(|v| v.as_array()).map(|arr| arr.iter().filter_map(|v| v.as_str().map(|s| s.to_string())).collect::<Vec<_>>()).or(existing.tags))
    .bind(req.get("status").and_then(|v| v.as_str()).or(Some(&existing.status)))
    .bind(id)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    
    Ok(Json(question))
}

/// Delete question (soft delete)
pub async fn delete_question(
    State(state): State<Arc<AppState>>,
    Path(id): Path<Uuid>,
) -> Result<StatusCode, StatusCode> {
    // Check if question is used in any exam
    let usage_count: i64 = sqlx::query_scalar(
        "SELECT COUNT(*) FROM online_exam_questions WHERE question_id = $1"
    )
    .bind(id)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    
    if usage_count > 0 {
        return Err(StatusCode::CONFLICT);
    }
    
    // Soft delete by setting status to archived
    sqlx::query(
        "UPDATE question_bank SET status = 'archived', updated_at = NOW() WHERE id = $1"
    )
    .bind(id)
    .execute(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    
    Ok(StatusCode::NO_CONTENT)
}

// ============================================================================
// Online Exam Management (Additional Functions)
// ============================================================================

/// Update online exam
pub async fn update_online_exam(
    State(state): State<Arc<AppState>>,
    Path(id): Path<Uuid>,
    Json(req): Json<serde_json::Value>,
) -> Result<Json<OnlineExam>, StatusCode> {
    // Get existing exam
    let existing: OnlineExam = sqlx::query_as(
        "SELECT * FROM online_exams WHERE id = $1"
    )
    .bind(id)
    .fetch_one(&state.db)
    .await
    .map_err(|e| match e {
        sqlx::Error::RowNotFound => StatusCode::NOT_FOUND,
        _ => StatusCode::INTERNAL_SERVER_ERROR,
    })?;
    
    // Check if exam has already started (cannot update ongoing/completed exams)
    let now = Utc::now();
    if existing.start_time <= now && existing.status == "ongoing" {
        return Err(StatusCode::FORBIDDEN);
    }
    
    // Check if there are any attempts in progress
    let attempts_in_progress: i64 = sqlx::query_scalar(
        "SELECT COUNT(*) FROM student_exam_attempts WHERE exam_id = $1 AND status = 'in_progress'"
    )
    .bind(id)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    
    if attempts_in_progress > 0 {
        return Err(StatusCode::CONFLICT);
    }
    
    let exam: OnlineExam = sqlx::query_as(
        r#"
        UPDATE online_exams SET
            title = COALESCE($1, title),
            description = COALESCE($2, description),
            instructions = COALESCE($3, instructions),
            class_id = COALESCE($4, class_id),
            section_id = COALESCE($5, section_id),
            subject_id = COALESCE($6, subject_id),
            duration_minutes = COALESCE($7, duration_minutes),
            start_time = COALESCE($8, start_time),
            end_time = COALESCE($9, end_time),
            passing_percentage = COALESCE($10, passing_percentage),
            total_marks = COALESCE($11, total_marks),
            shuffle_questions = COALESCE($12, shuffle_questions),
            shuffle_options = COALESCE($13, shuffle_options),
            max_attempts = COALESCE($14, max_attempts),
            allow_multiple_attempts = COALESCE($15, allow_multiple_attempts),
            show_result_immediately = COALESCE($16, show_result_immediately),
            show_correct_answers = COALESCE($17, show_correct_answers),
            enable_tab_switch_detection = COALESCE($18, enable_tab_switch_detection),
            enable_fullscreen_mode = COALESCE($19, enable_fullscreen_mode),
            status = COALESCE($20, status),
            updated_at = NOW()
        WHERE id = $21
        RETURNING *
        "#
    )
    .bind(req.get("title").and_then(|v| v.as_str()).or(Some(&existing.title)))
    .bind(req.get("description").and_then(|v| v.as_str()).or(existing.description.as_deref()))
    .bind(req.get("instructions").and_then(|v| v.as_str()).or(existing.instructions.as_deref()))
    .bind(req.get("class_id").and_then(|v| v.as_str()).map(|s| Uuid::parse_str(s).ok()).flatten().or(existing.class_id))
    .bind(req.get("section_id").and_then(|v| v.as_str()).map(|s| Uuid::parse_str(s).ok()).flatten().or(existing.section_id))
    .bind(req.get("subject_id").and_then(|v| v.as_str()).map(|s| Uuid::parse_str(s).ok()).flatten().or(existing.subject_id))
    .bind(req.get("duration_minutes").and_then(|v| v.as_i64()).map(|v| v as i32).or(Some(existing.duration_minutes)))
    .bind(req.get("start_time").and_then(|v| v.as_str()).and_then(|s| DateTime::parse_from_rfc3339(s).ok().map(|dt| dt.with_timezone(&Utc))).or(Some(existing.start_time)))
    .bind(req.get("end_time").and_then(|v| v.as_str()).and_then(|s| DateTime::parse_from_rfc3339(s).ok().map(|dt| dt.with_timezone(&Utc))).or(Some(existing.end_time)))
    .bind(req.get("passing_percentage").and_then(|v| v.as_f64()).or(existing.passing_percentage.to_f64()))
    .bind(req.get("total_marks").and_then(|v| v.as_f64()).or(existing.total_marks.to_f64()))
    .bind(req.get("shuffle_questions").and_then(|v| v.as_bool()).or(Some(existing.shuffle_questions)))
    .bind(req.get("shuffle_options").and_then(|v| v.as_bool()).or(Some(existing.shuffle_options)))
    .bind(req.get("max_attempts").and_then(|v| v.as_i64()).map(|v| v as i32).or(Some(existing.max_attempts)))
    .bind(req.get("allow_multiple_attempts").and_then(|v| v.as_bool()).or(Some(existing.allow_multiple_attempts)))
    .bind(req.get("show_result_immediately").and_then(|v| v.as_bool()).or(Some(existing.show_result_immediately)))
    .bind(req.get("show_correct_answers").and_then(|v| v.as_bool()).or(Some(existing.show_correct_answers)))
    .bind(req.get("enable_tab_switch_detection").and_then(|v| v.as_bool()).or(Some(existing.enable_tab_switch_detection)))
    .bind(req.get("enable_fullscreen_mode").and_then(|v| v.as_bool()).or(Some(existing.enable_fullscreen_mode)))
    .bind(req.get("status").and_then(|v| v.as_str()).or(Some(&existing.status)))
    .bind(id)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    
    Ok(Json(exam))
}

/// Delete online exam (soft delete)
pub async fn delete_online_exam(
    State(state): State<Arc<AppState>>,
    Path(id): Path<Uuid>,
) -> Result<StatusCode, StatusCode> {
    // Check if there are any attempts
    let attempt_count: i64 = sqlx::query_scalar(
        "SELECT COUNT(*) FROM student_exam_attempts WHERE exam_id = $1"
    )
    .bind(id)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    
    if attempt_count > 0 {
        return Err(StatusCode::CONFLICT);
    }
    
    // Soft delete by setting status to cancelled
    sqlx::query(
        "UPDATE online_exams SET status = 'cancelled', updated_at = NOW() WHERE id = $1"
    )
    .bind(id)
    .execute(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    
    Ok(StatusCode::NO_CONTENT)
}

// ============================================================================
// Exam Results and Attempts
// ============================================================================

/// Get attempt results - Student views their completed exam results
pub async fn get_attempt_results(
    State(state): State<Arc<AppState>>,
    Path((exam_id, attempt_id)): Path<(Uuid, Uuid)>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    // Get attempt details
    let attempt: AttemptResult = sqlx::query_as(
        r#"
        SELECT 
            sea.id,
            sea.exam_id,
            oe.title as exam_title,
            sea.student_id,
            sea.attempt_number,
            sea.started_at,
            sea.submitted_at,
            sea.total_marks,
            sea.obtained_marks,
            sea.percentage,
            sea.grade,
            sea.is_passed,
            sea.status
        FROM student_exam_attempts sea
        JOIN online_exams oe ON oe.id = sea.exam_id
        WHERE sea.id = $1 AND sea.exam_id = $2
        "#
    )
    .bind(attempt_id)
    .bind(exam_id)
    .fetch_one(&state.db)
    .await
    .map_err(|e| match e {
        sqlx::Error::RowNotFound => StatusCode::NOT_FOUND,
        _ => StatusCode::INTERNAL_SERVER_ERROR,
    })?;
    
    // Calculate time taken
    let time_taken_minutes = match (attempt.started_at, attempt.submitted_at) {
        (Some(started), Some(submitted)) => {
            let duration = submitted.signed_duration_since(started);
            Some(duration.num_minutes() as i32)
        }
        _ => None,
    };
    
    // Get answers with correctness marking
    let answers: Vec<(Uuid, Uuid, String, QuestionType, Decimal, Option<String>, serde_json::Value, Option<Decimal>, Option<bool>, Option<String>, Option<String>, Option<i32>)> = sqlx::query_as(
        r#"
        SELECT 
            sea.id,
            sea.question_id,
            qb.question_text,
            qb.question_type,
            oeq.marks as marks,
            sea.answer_text,
            sea.selected_options,
            sea.marks_obtained,
            sea.is_correct,
            qb.correct_answer,
            qb.answer_explanation,
            sea.time_spent_seconds
        FROM student_exam_answers sea
        JOIN question_bank qb ON qb.id = sea.question_id
        JOIN online_exam_questions oeq ON oeq.exam_id = $1 AND oeq.question_id = sea.question_id
        WHERE sea.attempt_id = $2
        ORDER BY oeq.display_order
        "#
    )
    .bind(exam_id)
    .bind(attempt_id)
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    
    let answers_json: Vec<serde_json::Value> = answers.into_iter().map(|(id, question_id, question_text, question_type, marks, answer_text, selected_options, marks_obtained, is_correct, correct_answer, answer_explanation, time_spent_seconds)| {
        serde_json::json!({
            "id": id,
            "question_id": question_id,
            "question_text": question_text,
            "question_type": question_type,
            "marks": marks,
            "answer_text": answer_text,
            "selected_options": selected_options,
            "marks_obtained": marks_obtained,
            "is_correct": is_correct,
            "correct_answer": correct_answer,
            "answer_explanation": answer_explanation,
            "time_spent_seconds": time_spent_seconds
        })
    }).collect();
    
    Ok(Json(serde_json::json!({
        "attempt": attempt,
        "time_taken_minutes": time_taken_minutes,
        "answers": answers_json
    })))
}

/// List exam attempts - Teacher view of all student attempts for an exam
pub async fn list_exam_attempts(
    State(state): State<Arc<AppState>>,
    Path(exam_id): Path<Uuid>,
    Query(query): Query<ListAttemptsQuery>,
) -> Result<Json<Vec<ExamAttemptSummary>>, StatusCode> {
    let mut sql = String::from(
        r#"
        SELECT 
            sea.id,
            sea.exam_id,
            sea.student_id,
            CONCAT(s.first_name, ' ', COALESCE(s.middle_name, ''), ' ', s.last_name) as student_name,
            s.roll_number as student_roll_number,
            sea.attempt_number,
            sea.started_at,
            sea.submitted_at,
            sea.obtained_marks,
            sea.percentage,
            sea.grade,
            sea.is_passed,
            sea.tab_switch_count,
            sea.status
        FROM student_exam_attempts sea
        JOIN students s ON s.id = sea.student_id
        WHERE sea.exam_id = $1
        "#
    );
    
    // Add status filter
    if let Some(status) = &query.status {
        sql.push_str(&format!(" AND sea.status = '{}'", status));
    }
    
    // Add search by student name
    if let Some(search) = &query.search {
        sql.push_str(&format!(
            " AND (s.first_name ILIKE '%{}%' OR s.last_name ILIKE '%{}%' OR s.roll_number ILIKE '%{}%')",
            search, search, search
        ));
    }
    
    sql.push_str(" ORDER BY sea.submitted_at DESC NULLS LAST, sea.started_at DESC");
    
    let attempts: Vec<ExamAttemptSummary> = sqlx::query_as(&sql)
        .bind(exam_id)
        .fetch_all(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    
    Ok(Json(attempts))
}

// ============================================================================
// Manual Grading
// ============================================================================

/// Manual grade answer - Teacher grades subjective/essay answers
pub async fn manual_grade_answer(
    State(state): State<Arc<AppState>>,
    Path((exam_id, attempt_id, answer_id)): Path<(Uuid, Uuid, Uuid)>,
    Json(req): Json<serde_json::Value>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    // Verify exam and attempt exist
    let _attempt: StudentExamAttempt = sqlx::query_as(
        "SELECT * FROM student_exam_attempts WHERE id = $1 AND exam_id = $2"
    )
    .bind(attempt_id)
    .bind(exam_id)
    .fetch_one(&state.db)
    .await
    .map_err(|e| match e {
        sqlx::Error::RowNotFound => StatusCode::NOT_FOUND,
        _ => StatusCode::INTERNAL_SERVER_ERROR,
    })?;
    
    // Get marks and remarks from request
    let marks_obtained: f64 = req.get("marks_obtained")
        .and_then(|v| v.as_f64())
        .ok_or(StatusCode::BAD_REQUEST)?;
    
    let grading_remarks = req.get("grading_remarks").and_then(|v| v.as_str());
    let graded_by = req.get("graded_by").and_then(|v| v.as_str()).map(|s| Uuid::parse_str(s).ok()).flatten();
    
    // Update the answer
    let answer: StudentExamAnswer = sqlx::query_as(
        r#"
        UPDATE student_exam_answers SET
            marks_obtained = $1,
            is_correct = $2,
            graded_by = $3,
            graded_at = NOW(),
            grading_remarks = $4,
            updated_at = NOW()
        WHERE id = $5 AND attempt_id = $6
        RETURNING *
        "#
    )
    .bind(marks_obtained)
    .bind(Some(marks_obtained > 0.0))
    .bind(graded_by)
    .bind(grading_remarks)
    .bind(answer_id)
    .bind(attempt_id)
    .fetch_one(&state.db)
    .await
    .map_err(|e| match e {
        sqlx::Error::RowNotFound => StatusCode::NOT_FOUND,
        _ => StatusCode::INTERNAL_SERVER_ERROR,
    })?;
    
    // Recalculate total score for the attempt
    let (total_marks, percentage, grade, is_passed): (Option<Decimal>, Option<Decimal>, Option<String>, Option<bool>) = sqlx::query_as(
        r#"
        SELECT 
            SUM(marks_obtained) as total_marks,
            (SUM(marks_obtained) / oe.total_marks * 100) as percentage,
            CASE 
                WHEN (SUM(marks_obtained) / oe.total_marks * 100) >= 90 THEN 'A+'
                WHEN (SUM(marks_obtained) / oe.total_marks * 100) >= 80 THEN 'A'
                WHEN (SUM(marks_obtained) / oe.total_marks * 100) >= 70 THEN 'B'
                WHEN (SUM(marks_obtained) / oe.total_marks * 100) >= 60 THEN 'C'
                WHEN (SUM(marks_obtained) / oe.total_marks * 100) >= 50 THEN 'D'
                ELSE 'F'
            END as grade,
            (SUM(marks_obtained) / oe.total_marks * 100) >= oe.passing_percentage as is_passed
        FROM student_exam_answers sea
        JOIN student_exam_attempts sta ON sta.id = sea.attempt_id
        JOIN online_exams oe ON oe.id = sta.exam_id
        WHERE sea.attempt_id = $1
        GROUP BY oe.total_marks, oe.passing_percentage
        "#
    )
    .bind(attempt_id)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    
    // Update attempt with new totals
    sqlx::query(
        r#"
        UPDATE student_exam_attempts SET
            obtained_marks = $1,
            percentage = $2,
            grade = $3,
            is_passed = $4,
            status = 'graded',
            updated_at = NOW()
        WHERE id = $5
        "#
    )
    .bind(&total_marks)
    .bind(&percentage)
    .bind(&grade)
    .bind(is_passed)
    .bind(attempt_id)
    .execute(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    
    Ok(Json(serde_json::json!({
        "answer": answer,
        "updated_totals": {
            "total_marks": total_marks,
            "percentage": percentage,
            "grade": grade,
            "is_passed": is_passed
        }
    })))
}

// ============================================================================
// Proctoring
// ============================================================================

/// Get proctoring logs - Teacher reviews proctoring events for an attempt
pub async fn get_proctoring_logs(
    State(state): State<Arc<AppState>>,
    Path((exam_id, attempt_id)): Path<(Uuid, Uuid)>,
) -> Result<Json<Vec<ProctoringLog>>, StatusCode> {
    // Verify the attempt belongs to the exam
    let _attempt: StudentExamAttempt = sqlx::query_as(
        "SELECT * FROM student_exam_attempts WHERE id = $1 AND exam_id = $2"
    )
    .bind(attempt_id)
    .bind(exam_id)
    .fetch_one(&state.db)
    .await
    .map_err(|e| match e {
        sqlx::Error::RowNotFound => StatusCode::NOT_FOUND,
        _ => StatusCode::INTERNAL_SERVER_ERROR,
    })?;
    
    let logs: Vec<ProctoringLog> = sqlx::query_as(
        r#"
        SELECT 
            id,
            attempt_id,
            event_type,
            event_data,
            occurred_at
        FROM exam_proctoring_logs
        WHERE attempt_id = $1
        ORDER BY occurred_at ASC
        "#
    )
    .bind(attempt_id)
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    
    Ok(Json(logs))
}

// ============================================================================
// Exam Question Management
// ============================================================================

/// Remove exam questions - Remove questions from an exam and update total marks
pub async fn remove_exam_questions(
    State(state): State<Arc<AppState>>,
    Path(exam_id): Path<Uuid>,
    Json(req): Json<serde_json::Value>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    // Get question IDs to remove
    let question_ids: Vec<Uuid> = req.get("question_ids")
        .and_then(|v| v.as_array())
        .map(|arr| {
            arr.iter()
                .filter_map(|v| v.as_str().and_then(|s| Uuid::parse_str(s).ok()))
                .collect()
        })
        .ok_or(StatusCode::BAD_REQUEST)?;
    
    if question_ids.is_empty() {
        return Err(StatusCode::BAD_REQUEST);
    }
    
    // Check if exam exists and can be modified
    let exam: OnlineExam = sqlx::query_as(
        "SELECT * FROM online_exams WHERE id = $1 AND status IN ('draft', 'published')"
    )
    .bind(exam_id)
    .fetch_one(&state.db)
    .await
    .map_err(|e| match e {
        sqlx::Error::RowNotFound => StatusCode::NOT_FOUND,
        _ => StatusCode::INTERNAL_SERVER_ERROR,
    })?;
    
    // Check if exam has started
    let now = Utc::now();
    if exam.start_time <= now && exam.status == "ongoing" {
        return Err(StatusCode::FORBIDDEN);
    }
    
    // Calculate marks to subtract
    let ids_placeholders = question_ids.iter().enumerate()
        .map(|(i, _)| format!("${}", i + 2))
        .collect::<Vec<_>>()
        .join(", ");
    
    let marks_query = format!(
        "SELECT COALESCE(SUM(marks), 0) FROM online_exam_questions WHERE exam_id = $1 AND question_id IN ({})",
        ids_placeholders
    );
    
    let mut query = sqlx::query_scalar(&marks_query).bind(exam_id);
    for id in &question_ids {
        query = query.bind(id);
    }
    
    let marks_to_subtract: Decimal = query
        .fetch_one(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    
    // Delete the questions from the exam
    let delete_query = format!(
        "DELETE FROM online_exam_questions WHERE exam_id = $1 AND question_id IN ({})",
        ids_placeholders
    );
    
    let mut delete_query = sqlx::query(&delete_query).bind(exam_id);
    for id in &question_ids {
        delete_query = delete_query.bind(id);
    }
    
    let result = delete_query
        .execute(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    
    let removed_count = result.rows_affected();
    
    // Update exam total marks
    let new_total_marks = exam.total_marks.clone() - marks_to_subtract.clone();
    
    sqlx::query(
        "UPDATE online_exams SET total_marks = $1, updated_at = NOW() WHERE id = $2"
    )
    .bind(new_total_marks.clone())
    .bind(exam_id)
    .execute(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    
    // Reorder remaining questions
    sqlx::query(
        r#"
        WITH ordered AS (
            SELECT id, ROW_NUMBER() OVER (ORDER BY display_order) as new_order
            FROM online_exam_questions
            WHERE exam_id = $1
        )
        UPDATE online_exam_questions oeq
        SET display_order = ordered.new_order
        FROM ordered
        WHERE oeq.id = ordered.id
        "#
    )
    .bind(exam_id)
    .execute(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    
    Ok(Json(serde_json::json!({
        "exam_id": exam_id,
        "questions_removed": removed_count,
        "marks_subtracted": marks_to_subtract,
        "new_total_marks": new_total_marks
    })))
}
