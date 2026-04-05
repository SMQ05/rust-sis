//! AI/ML Features Module
//!
//! Provides machine learning capabilities for the School Information System including:
//! - ML Model management (training, deployment, monitoring)
//! - Student performance predictions
//! - At-risk student identification
//! - Grade predictions
//! - Course recommendations
//! - Learning path generation
//! - AI Chatbot functionality
//! - Sentiment analysis

use axum::{
    extract::{Path, Query, State},
    http::StatusCode,
    Extension, Json,
};
use chrono::{NaiveDate, NaiveDateTime, Utc};
use serde::{Deserialize, Serialize};
use sqlx::FromRow;
use std::sync::Arc;
use uuid::Uuid;
use validator::Validate;

use crate::middleware::auth::AuthUser;
use crate::AppState;

// =============================================================================
// ML Models
// =============================================================================

#[derive(Debug, Serialize, Deserialize, FromRow)]
pub struct MlModel {
    pub id: Uuid,
    pub tenant_id: Uuid,
    pub name: String,
    pub description: Option<String>,
    pub model_type: String,
    pub version: String,
    pub algorithm: String,
    pub hyperparameters: serde_json::Value,
    pub feature_schema: serde_json::Value,
    pub target_variable: String,
    pub status: String,
    pub deployment_status: String,
    pub accuracy: Option<f64>,
    pub precision: Option<f64>,
    pub recall: Option<f64>,
    pub f1_score: Option<f64>,
    pub training_data_size: Option<i64>,
    pub model_path: Option<String>,
    pub created_by: Uuid,
    pub created_at: NaiveDateTime,
    pub updated_at: NaiveDateTime,
    pub deployed_at: Option<NaiveDateTime>,
}

#[derive(Debug, Deserialize, Validate)]
pub struct CreateMlModelRequest {
    #[validate(length(min = 1, max = 200))]
    pub name: String,
    pub description: Option<String>,
    #[validate(length(min = 1))]
    pub model_type: String,
    #[validate(length(min = 1))]
    pub algorithm: String,
    pub hyperparameters: serde_json::Value,
    pub feature_schema: serde_json::Value,
    #[validate(length(min = 1))]
    pub target_variable: String,
}

#[derive(Debug, Deserialize)]
pub struct MlModelQuery {
    pub model_type: Option<String>,
    pub status: Option<String>,
    pub deployment_status: Option<String>,
}

/// GET /api/v1/ai-ml/models - List ML models
pub async fn list_ml_models(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Query(query): Query<MlModelQuery>,
) -> Result<Json<Vec<MlModel>>, StatusCode> {
    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let models = match (query.model_type, query.status, query.deployment_status) {
        (Some(mt), Some(st), Some(ds)) => {
            sqlx::query_as::<_, MlModel>(
                "SELECT * FROM ml_models 
                 WHERE tenant_id = $1 AND model_type = $2 AND status = $3 AND deployment_status = $4
                 ORDER BY created_at DESC LIMIT 100"
            )
            .bind(tenant_id)
            .bind(mt)
            .bind(st)
            .bind(ds)
            .fetch_all(&state.db)
            .await
        }
        (Some(mt), Some(st), None) => {
            sqlx::query_as::<_, MlModel>(
                "SELECT * FROM ml_models 
                 WHERE tenant_id = $1 AND model_type = $2 AND status = $3
                 ORDER BY created_at DESC LIMIT 100"
            )
            .bind(tenant_id)
            .bind(mt)
            .bind(st)
            .fetch_all(&state.db)
            .await
        }
        (Some(mt), None, _) => {
            sqlx::query_as::<_, MlModel>(
                "SELECT * FROM ml_models 
                 WHERE tenant_id = $1 AND model_type = $2
                 ORDER BY created_at DESC LIMIT 100"
            )
            .bind(tenant_id)
            .bind(mt)
            .fetch_all(&state.db)
            .await
        }
        (None, Some(st), _) => {
            sqlx::query_as::<_, MlModel>(
                "SELECT * FROM ml_models 
                 WHERE tenant_id = $1 AND status = $2
                 ORDER BY created_at DESC LIMIT 100"
            )
            .bind(tenant_id)
            .bind(st)
            .fetch_all(&state.db)
            .await
        }
        _ => {
            sqlx::query_as::<_, MlModel>(
                "SELECT * FROM ml_models 
                 WHERE tenant_id = $1 
                 ORDER BY created_at DESC LIMIT 100"
            )
            .bind(tenant_id)
            .fetch_all(&state.db)
            .await
        }
    }
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(models))
}

/// POST /api/v1/ai-ml/models - Create ML model
pub async fn create_ml_model(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(payload): Json<CreateMlModelRequest>,
) -> Result<(StatusCode, Json<MlModel>), StatusCode> {
    payload.validate().map_err(|_| StatusCode::BAD_REQUEST)?;

    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;
    let user_id: Uuid = auth.user_id.parse().map_err(|_| StatusCode::BAD_REQUEST)?;

    let model = sqlx::query_as::<_, MlModel>(r#"INSERT INTO ml_models 
           (id, tenant_id, name, description, model_type, version, algorithm, 
            hyperparameters, feature_schema, target_variable, status, deployment_status,
            created_by, created_at, updated_at)
           VALUES ($1, $2, $3, $4, $5, '1.0.0', $6, $7, $8, $9, 'draft', 'undeployed',
                   $10, NOW(), NOW())
           RETURNING *"#)
    .bind(Uuid::new_v4())
    .bind(tenant_id)
    .bind(&payload.name)
    .bind(&payload.description)
    .bind(&payload.model_type)
    .bind(&payload.algorithm)
    .bind(&payload.hyperparameters)
    .bind(&payload.feature_schema)
    .bind(&payload.target_variable)
    .bind(user_id)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok((StatusCode::CREATED, Json(model)))
}

/// POST /api/v1/ai-ml/models/:id/deploy - Deploy ML model
pub async fn deploy_ml_model(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
) -> Result<Json<MlModel>, StatusCode> {
    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let model = sqlx::query_as::<_, MlModel>(r#"UPDATE ml_models 
           SET deployment_status = 'deployed', 
               status = 'active',
               deployed_at = NOW(),
               updated_at = NOW()
           WHERE id = $1 AND tenant_id = $2 AND deployment_status = 'undeployed'
           RETURNING *"#)
    .bind(id)
    .bind(tenant_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    Ok(Json(model))
}

/// POST /api/v1/ai-ml/models/:id/undeploy - Undeploy ML model
pub async fn undeploy_ml_model(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
) -> Result<Json<MlModel>, StatusCode> {
    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let model = sqlx::query_as::<_, MlModel>(r#"UPDATE ml_models 
           SET deployment_status = 'undeployed', 
               status = 'inactive',
               updated_at = NOW()
           WHERE id = $1 AND tenant_id = $2 AND deployment_status = 'deployed'
           RETURNING *"#)
    .bind(id)
    .bind(tenant_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    Ok(Json(model))
}

/// GET /api/v1/ai-ml/models/:id/metrics - Get ML model metrics
pub async fn get_model_metrics(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let metrics: Option<serde_json::Value> = sqlx::query_scalar(
        r#"SELECT json_build_object(
            'model_id', id,
            'name', name,
            'version', version,
            'accuracy', accuracy,
            'precision', precision,
            'recall', recall,
            'f1_score', f1_score,
            'training_data_size', training_data_size,
            'training_duration_ms', training_duration_ms,
            'validation_loss', validation_loss,
            'training_loss', training_loss
        ) FROM ml_models 
        WHERE id = $1 AND tenant_id = $2"#,
    )
    .bind(id)
    .bind(tenant_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    match metrics {
        Some(m) => Ok(Json(m)),
        None => Err(StatusCode::NOT_FOUND),
    }
}

// =============================================================================
// Predictions
// =============================================================================

#[derive(Debug, Serialize, Deserialize, FromRow)]
pub struct Prediction {
    pub id: Uuid,
    pub tenant_id: Uuid,
    pub model_id: Uuid,
    pub model_name: String,
    pub input_data: serde_json::Value,
    pub prediction_result: serde_json::Value,
    pub confidence_score: Option<f64>,
    pub status: String,
    pub validated_by: Option<Uuid>,
    pub validated_at: Option<NaiveDateTime>,
    pub validation_notes: Option<String>,
    pub created_by: Uuid,
    pub created_at: NaiveDateTime,
}

#[derive(Debug, Deserialize, Validate)]
pub struct CreatePredictionRequest {
    #[validate(length(min = 1))]
    pub model_id: String,
    pub input_data: serde_json::Value,
}

#[derive(Debug, Deserialize)]
pub struct PredictionQuery {
    pub model_id: Option<String>,
    pub status: Option<String>,
    pub date_from: Option<String>,
    pub date_to: Option<String>,
}

/// GET /api/v1/ai-ml/predictions - List predictions
pub async fn list_predictions(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Query(query): Query<PredictionQuery>,
) -> Result<Json<Vec<Prediction>>, StatusCode> {
    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let predictions = if let Some(model_id) = query.model_id {
        let model_uuid: Uuid = model_id.parse().map_err(|_| StatusCode::BAD_REQUEST)?;
        sqlx::query_as::<_, Prediction>(r#"SELECT p.*, m.name as model_name 
               FROM ml_predictions p
               JOIN ml_models m ON p.model_id = m.id
               WHERE p.tenant_id = $1 AND p.model_id = $2
               ORDER BY p.created_at DESC LIMIT 100"#)
        .bind(tenant_id)
        .bind(model_uuid)
        .fetch_all(&state.db)
        .await
    } else {
        sqlx::query_as::<_, Prediction>(r#"SELECT p.*, m.name as model_name 
               FROM ml_predictions p
               JOIN ml_models m ON p.model_id = m.id
               WHERE p.tenant_id = $1
               ORDER BY p.created_at DESC LIMIT 100"#)
        .bind(tenant_id)
        .fetch_all(&state.db)
        .await
    }
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(predictions))
}

/// POST /api/v1/ai-ml/predictions - Create prediction
pub async fn create_prediction(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(payload): Json<CreatePredictionRequest>,
) -> Result<(StatusCode, Json<Prediction>), StatusCode> {
    payload.validate().map_err(|_| StatusCode::BAD_REQUEST)?;

    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;
    let user_id: Uuid = auth.user_id.parse().map_err(|_| StatusCode::BAD_REQUEST)?;
    let model_id: Uuid = payload
        .model_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    // Verify model exists and is deployed
    let model: MlModel = sqlx::query_as(
        "SELECT * FROM ml_models WHERE id = $1 AND tenant_id = $2 AND deployment_status = 'deployed'"
    )
    .bind(model_id)
    .bind(tenant_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::BAD_REQUEST)?;

    // Generate prediction result (simplified - in real implementation would call ML service)
    let prediction_result = serde_json::json!({
        "value": 0.85,
        "class": "positive",
        "probabilities": {"positive": 0.85, "negative": 0.15}
    });
    let confidence_score = Some(0.85);

    let prediction = sqlx::query_as::<_, Prediction>(r#"INSERT INTO ml_predictions 
           (id, tenant_id, model_id, input_data, prediction_result, confidence_score, 
            status, created_by, created_at)
           VALUES ($1, $2, $3, $4, $5, $6, 'pending', $7, NOW())
           RETURNING *, $8 as model_name"#)
    .bind(Uuid::new_v4())
    .bind(tenant_id)
    .bind(model_id)
    .bind(&payload.input_data)
    .bind(&prediction_result)
    .bind(confidence_score)
    .bind(user_id)
    .bind(&model.name)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok((StatusCode::CREATED, Json(prediction)))
}

/// POST /api/v1/ai-ml/predictions/:id/validate - Validate prediction
pub async fn validate_prediction(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
    Json(payload): Json<ValidatePredictionRequest>,
) -> Result<Json<Prediction>, StatusCode> {
    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;
    let user_id: Uuid = auth.user_id.parse().map_err(|_| StatusCode::BAD_REQUEST)?;

    let prediction = sqlx::query_as::<_, Prediction>(r#"UPDATE ml_predictions 
           SET status = $1, 
               validated_by = $2,
               validated_at = NOW(),
               validation_notes = $3
           WHERE id = $4 AND tenant_id = $5
           RETURNING *, (SELECT name FROM ml_models WHERE id = ml_predictions.model_id) as model_name"#)
    .bind(&payload.status)
    .bind(user_id)
    .bind(&payload.notes)
    .bind(id)
    .bind(tenant_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    Ok(Json(prediction))
}

#[derive(Debug, Deserialize, Validate)]
pub struct ValidatePredictionRequest {
    #[validate(length(min = 1))]
    pub status: String,
    pub notes: Option<String>,
}

// =============================================================================
// At-Risk Students
// =============================================================================

#[derive(Debug, Serialize, Deserialize, FromRow)]
pub struct AtRiskStudent {
    pub id: Uuid,
    pub tenant_id: Uuid,
    pub student_id: Uuid,
    pub student_name: String,
    pub student_admission_number: String,
    pub risk_level: String,
    pub risk_score: f64,
    pub risk_factors: serde_json::Value,
    pub predicted_outcome: String,
    pub confidence: f64,
    pub intervention_status: String,
    pub recommended_interventions: serde_json::Value,
    pub counselor_assigned: Option<Uuid>,
    pub counselor_name: Option<String>,
    pub review_notes: Option<String>,
    pub reviewed_by: Option<Uuid>,
    pub reviewed_at: Option<NaiveDateTime>,
    pub created_at: NaiveDateTime,
}

#[derive(Debug, Deserialize)]
pub struct AtRiskQuery {
    pub risk_level: Option<String>,
    pub intervention_status: Option<String>,
    pub class_id: Option<Uuid>,
}

/// GET /api/v1/ai-ml/at-risk-students - List at-risk student predictions
pub async fn list_at_risk_students(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Query(query): Query<AtRiskQuery>,
) -> Result<Json<Vec<AtRiskStudent>>, StatusCode> {
    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let students = match (query.risk_level, query.intervention_status) {
        (Some(rl), Some(is)) => {
            sqlx::query_as::<_, AtRiskStudent>(r#"SELECT ars.*, s.full_name as student_name, s.admission_number as student_admission_number,
                          st.full_name as counselor_name
                   FROM at_risk_students ars
                   JOIN students s ON ars.student_id = s.id
                   LEFT JOIN staff st ON ars.counselor_assigned = st.id
                   WHERE ars.tenant_id = $1 AND ars.risk_level = $2 AND ars.intervention_status = $3
                   ORDER BY ars.risk_score DESC LIMIT 200"#)
            .bind(tenant_id)
            .bind(rl)
            .bind(is)
            .fetch_all(&state.db)
            .await
        }
        (Some(rl), None) => {
            sqlx::query_as::<_, AtRiskStudent>(r#"SELECT ars.*, s.full_name as student_name, s.admission_number as student_admission_number,
                          st.full_name as counselor_name
                   FROM at_risk_students ars
                   JOIN students s ON ars.student_id = s.id
                   LEFT JOIN staff st ON ars.counselor_assigned = st.id
                   WHERE ars.tenant_id = $1 AND ars.risk_level = $2
                   ORDER BY ars.risk_score DESC LIMIT 200"#)
            .bind(tenant_id)
            .bind(rl)
            .fetch_all(&state.db)
            .await
        }
        (None, Some(is)) => {
            sqlx::query_as::<_, AtRiskStudent>(r#"SELECT ars.*, s.full_name as student_name, s.admission_number as student_admission_number,
                          st.full_name as counselor_name
                   FROM at_risk_students ars
                   JOIN students s ON ars.student_id = s.id
                   LEFT JOIN staff st ON ars.counselor_assigned = st.id
                   WHERE ars.tenant_id = $1 AND ars.intervention_status = $2
                   ORDER BY ars.risk_score DESC LIMIT 200"#)
            .bind(tenant_id)
            .bind(is)
            .fetch_all(&state.db)
            .await
        }
        _ => {
            sqlx::query_as::<_, AtRiskStudent>(r#"SELECT ars.*, s.full_name as student_name, s.admission_number as student_admission_number,
                          st.full_name as counselor_name
                   FROM at_risk_students ars
                   JOIN students s ON ars.student_id = s.id
                   LEFT JOIN staff st ON ars.counselor_assigned = st.id
                   WHERE ars.tenant_id = $1
                   ORDER BY ars.risk_score DESC LIMIT 200"#)
            .bind(tenant_id)
            .fetch_all(&state.db)
            .await
        }
    }
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(students))
}

/// GET /api/v1/ai-ml/at-risk-students/:id/interventions - Get recommended interventions
pub async fn get_interventions(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let interventions: Vec<Intervention> = sqlx::query_as(
        r#"SELECT i.*, st.full_name as assigned_to_name
           FROM student_interventions i
           LEFT JOIN staff st ON i.assigned_to = st.id
           WHERE i.at_risk_id = $1 AND i.tenant_id = $2
           ORDER BY i.priority DESC, i.created_at DESC"#,
    )
    .bind(id)
    .bind(tenant_id)
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(serde_json::json!({
        "at_risk_id": id,
        "interventions": interventions,
        "total_count": interventions.len()
    })))
}

#[derive(Debug, Serialize, Deserialize, FromRow)]
pub struct Intervention {
    pub id: Uuid,
    pub intervention_type: String,
    pub description: String,
    pub priority: String,
    pub status: String,
    pub assigned_to: Option<Uuid>,
    pub assigned_to_name: Option<String>,
    pub due_date: Option<NaiveDate>,
    pub completed_at: Option<NaiveDateTime>,
    pub outcome_notes: Option<String>,
    pub created_at: NaiveDateTime,
}

/// PUT /api/v1/ai-ml/at-risk-students/:id/review - Update at-risk review status
pub async fn update_at_risk_review(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
    Json(payload): Json<UpdateAtRiskReviewRequest>,
) -> Result<Json<AtRiskStudent>, StatusCode> {
    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;
    let user_id: Uuid = auth.user_id.parse().map_err(|_| StatusCode::BAD_REQUEST)?;

    let student = sqlx::query_as::<_, AtRiskStudent>(r#"UPDATE at_risk_students 
           SET intervention_status = COALESCE($1, intervention_status),
               counselor_assigned = COALESCE($2, counselor_assigned),
               review_notes = COALESCE($3, review_notes),
               reviewed_by = $4,
               reviewed_at = NOW()
           WHERE id = $5 AND tenant_id = $6
           RETURNING *, 
               (SELECT full_name FROM students WHERE id = at_risk_students.student_id) as student_name,
               (SELECT admission_number FROM students WHERE id = at_risk_students.student_id) as student_admission_number,
               (SELECT full_name FROM staff WHERE id = at_risk_students.counselor_assigned) as counselor_name"#)
    .bind(&payload.intervention_status)
    .bind(payload.counselor_id)
    .bind(&payload.review_notes)
    .bind(user_id)
    .bind(id)
    .bind(tenant_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    Ok(Json(student))
}

#[derive(Debug, Deserialize)]
pub struct UpdateAtRiskReviewRequest {
    pub intervention_status: Option<String>,
    pub counselor_id: Option<Uuid>,
    pub review_notes: Option<String>,
}

// =============================================================================
// Grade Predictions
// =============================================================================

#[derive(Debug, Serialize, Deserialize, FromRow)]
pub struct GradePrediction {
    pub id: Uuid,
    pub tenant_id: Uuid,
    pub student_id: Uuid,
    pub student_name: String,
    pub course_id: Uuid,
    pub course_name: String,
    pub exam_type: String,
    pub predicted_grade: String,
    pub predicted_score: f64,
    pub confidence_interval: serde_json::Value,
    pub prediction_factors: serde_json::Value,
    pub actual_grade: Option<String>,
    pub actual_score: Option<f64>,
    pub accuracy_delta: Option<f64>,
    pub status: String,
    pub predicted_at: NaiveDateTime,
    pub actual_result_at: Option<NaiveDateTime>,
}

#[derive(Debug, Deserialize, Validate)]
pub struct PredictGradeRequest {
    pub student_id: String,
    pub course_id: String,
    pub exam_type: String,
}

#[derive(Debug, Deserialize)]
pub struct GradePredictionQuery {
    pub student_id: Option<String>,
    pub course_id: Option<String>,
    pub status: Option<String>,
}

/// POST /api/v1/ai-ml/grade-predictions/predict - Predict student grade
pub async fn predict_grade(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(payload): Json<PredictGradeRequest>,
) -> Result<(StatusCode, Json<GradePrediction>), StatusCode> {
    payload.validate().map_err(|_| StatusCode::BAD_REQUEST)?;

    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;
    let student_id: Uuid = payload
        .student_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;
    let course_id: Uuid = payload
        .course_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    // Get student and course info
    let student_info: (String, String) = sqlx::query_as(
        "SELECT full_name, admission_number FROM students WHERE id = $1 AND tenant_id = $2"
    )
    .bind(student_id)
    .bind(tenant_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    let course_name: String = sqlx::query_scalar(
        "SELECT name FROM courses WHERE id = $1 AND tenant_id = $2"
    )
    .bind(course_id)
    .bind(tenant_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    // Generate prediction (simplified - in real implementation would use ML model)
    let predicted_score = 78.5;
    let predicted_grade = "B+".to_string();
    let confidence_interval = serde_json::json!({"lower": 72.0, "upper": 85.0});
    let prediction_factors = serde_json::json!({
        "attendance_impact": 0.15,
        "past_performance": 0.45,
        "assignment_scores": 0.25,
        "engagement": 0.15
    });

    let prediction = sqlx::query_as::<_, GradePrediction>(r#"INSERT INTO grade_predictions 
           (id, tenant_id, student_id, course_id, exam_type, predicted_grade, predicted_score,
            confidence_interval, prediction_factors, status, predicted_at)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 'active', NOW())
           RETURNING *, $10 as student_name, $11 as course_name"#)
    .bind(Uuid::new_v4())
    .bind(tenant_id)
    .bind(student_id)
    .bind(course_id)
    .bind(&payload.exam_type)
    .bind(&predicted_grade)
    .bind(predicted_score)
    .bind(&confidence_interval)
    .bind(&prediction_factors)
    .bind(&student_info.0)
    .bind(&course_name)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok((StatusCode::CREATED, Json(prediction)))
}

/// GET /api/v1/ai-ml/grade-predictions - List grade predictions
pub async fn list_grade_predictions(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Query(query): Query<GradePredictionQuery>,
) -> Result<Json<Vec<GradePrediction>>, StatusCode> {
    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let predictions = match (query.student_id, query.course_id, query.status) {
        (Some(sid), Some(cid), Some(st)) => {
            let student_uuid: Uuid = sid.parse().map_err(|_| StatusCode::BAD_REQUEST)?;
            let course_uuid: Uuid = cid.parse().map_err(|_| StatusCode::BAD_REQUEST)?;
            sqlx::query_as::<_, GradePrediction>(r#"SELECT gp.*, s.full_name as student_name, c.name as course_name
                   FROM grade_predictions gp
                   JOIN students s ON gp.student_id = s.id
                   JOIN courses c ON gp.course_id = c.id
                   WHERE gp.tenant_id = $1 AND gp.student_id = $2 AND gp.course_id = $3 AND gp.status = $4
                   ORDER BY gp.predicted_at DESC LIMIT 100"#)
            .bind(tenant_id)
            .bind(student_uuid)
            .bind(course_uuid)
            .bind(st)
            .fetch_all(&state.db)
            .await
        }
        (Some(sid), None, _) => {
            let student_uuid: Uuid = sid.parse().map_err(|_| StatusCode::BAD_REQUEST)?;
            sqlx::query_as::<_, GradePrediction>(r#"SELECT gp.*, s.full_name as student_name, c.name as course_name
                   FROM grade_predictions gp
                   JOIN students s ON gp.student_id = s.id
                   JOIN courses c ON gp.course_id = c.id
                   WHERE gp.tenant_id = $1 AND gp.student_id = $2
                   ORDER BY gp.predicted_at DESC LIMIT 100"#)
            .bind(tenant_id)
            .bind(student_uuid)
            .fetch_all(&state.db)
            .await
        }
        (None, Some(cid), _) => {
            let course_uuid: Uuid = cid.parse().map_err(|_| StatusCode::BAD_REQUEST)?;
            sqlx::query_as::<_, GradePrediction>(r#"SELECT gp.*, s.full_name as student_name, c.name as course_name
                   FROM grade_predictions gp
                   JOIN students s ON gp.student_id = s.id
                   JOIN courses c ON gp.course_id = c.id
                   WHERE gp.tenant_id = $1 AND gp.course_id = $2
                   ORDER BY gp.predicted_at DESC LIMIT 100"#)
            .bind(tenant_id)
            .bind(course_uuid)
            .fetch_all(&state.db)
            .await
        }
        _ => {
            sqlx::query_as::<_, GradePrediction>(r#"SELECT gp.*, s.full_name as student_name, c.name as course_name
                   FROM grade_predictions gp
                   JOIN students s ON gp.student_id = s.id
                   JOIN courses c ON gp.course_id = c.id
                   WHERE gp.tenant_id = $1
                   ORDER BY gp.predicted_at DESC LIMIT 100"#)
            .bind(tenant_id)
            .fetch_all(&state.db)
            .await
        }
    }
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(predictions))
}

/// GET /api/v1/ai-ml/grade-predictions/accuracy - Get prediction accuracy metrics
pub async fn get_grade_prediction_accuracy(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let accuracy: serde_json::Value = sqlx::query_scalar(
        r#"SELECT json_build_object(
            'total_predictions', COUNT(*),
            'validated_predictions', COUNT(*) FILTER (WHERE status = 'validated'),
            'mean_absolute_error', AVG(ABS(predicted_score - actual_score)) FILTER (WHERE actual_score IS NOT NULL),
            'accuracy_within_5_percent', COUNT(*) FILTER (WHERE ABS(predicted_score - actual_score) <= 5) * 100.0 / NULLIF(COUNT(*) FILTER (WHERE actual_score IS NOT NULL), 0),
            'accuracy_within_10_percent', COUNT(*) FILTER (WHERE ABS(predicted_score - actual_score) <= 10) * 100.0 / NULLIF(COUNT(*) FILTER (WHERE actual_score IS NOT NULL), 0),
            'grade_match_rate', COUNT(*) FILTER (WHERE predicted_grade = actual_grade) * 100.0 / NULLIF(COUNT(*) FILTER (WHERE actual_grade IS NOT NULL), 0)
        ) FROM grade_predictions WHERE tenant_id = $1"#,
    )
    .bind(tenant_id)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(accuracy))
}

// =============================================================================
// Course Recommendations
// =============================================================================

#[derive(Debug, Serialize, Deserialize, FromRow)]
pub struct CourseRecommendation {
    pub id: Uuid,
    pub tenant_id: Uuid,
    pub student_id: Uuid,
    pub student_name: String,
    pub course_id: Uuid,
    pub course_name: String,
    pub course_code: String,
    pub recommendation_score: f64,
    pub match_reasons: serde_json::Value,
    pub relevance_factors: serde_json::Value,
    pub status: String,
    pub accepted_at: Option<NaiveDateTime>,
    pub rejected_at: Option<NaiveDateTime>,
    pub student_feedback: Option<String>,
    pub created_at: NaiveDateTime,
}

#[derive(Debug, Deserialize)]
pub struct CourseRecommendationQuery {
    pub student_id: Option<String>,
    pub status: Option<String>,
}

/// GET /api/v1/ai-ml/course-recommendations/:student_id - Get recommendations for student
pub async fn get_course_recommendations_for_student(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(student_id): Path<Uuid>,
) -> Result<Json<Vec<CourseRecommendation>>, StatusCode> {
    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let recommendations = sqlx::query_as::<_, CourseRecommendation>(r#"SELECT cr.*, s.full_name as student_name, c.name as course_name, c.code as course_code
           FROM course_recommendations cr
           JOIN students s ON cr.student_id = s.id
           JOIN courses c ON cr.course_id = c.id
           WHERE cr.tenant_id = $1 AND cr.student_id = $2 AND cr.status = 'pending'
           ORDER BY cr.recommendation_score DESC LIMIT 20"#)
    .bind(tenant_id)
    .bind(student_id)
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(recommendations))
}

/// POST /api/v1/ai-ml/course-recommendations/:id/accept - Accept recommendation
pub async fn accept_course_recommendation(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
    Json(payload): Json<RecommendationFeedbackRequest>,
) -> Result<Json<CourseRecommendation>, StatusCode> {
    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let recommendation = sqlx::query_as::<_, CourseRecommendation>(r#"UPDATE course_recommendations 
           SET status = 'accepted', 
               accepted_at = NOW(),
               student_feedback = COALESCE($1, student_feedback)
           WHERE id = $2 AND tenant_id = $3 AND status = 'pending'
           RETURNING *, 
               (SELECT full_name FROM students WHERE id = course_recommendations.student_id) as student_name,
               (SELECT name FROM courses WHERE id = course_recommendations.course_id) as course_name,
               (SELECT code FROM courses WHERE id = course_recommendations.course_id) as course_code"#)
    .bind(&payload.feedback)
    .bind(id)
    .bind(tenant_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    Ok(Json(recommendation))
}

/// POST /api/v1/ai-ml/course-recommendations/:id/reject - Reject recommendation
pub async fn reject_course_recommendation(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
    Json(payload): Json<RecommendationFeedbackRequest>,
) -> Result<Json<CourseRecommendation>, StatusCode> {
    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let recommendation = sqlx::query_as::<_, CourseRecommendation>(r#"UPDATE course_recommendations 
           SET status = 'rejected', 
               rejected_at = NOW(),
               student_feedback = COALESCE($1, student_feedback)
           WHERE id = $2 AND tenant_id = $3 AND status = 'pending'
           RETURNING *, 
               (SELECT full_name FROM students WHERE id = course_recommendations.student_id) as student_name,
               (SELECT name FROM courses WHERE id = course_recommendations.course_id) as course_name,
               (SELECT code FROM courses WHERE id = course_recommendations.course_id) as course_code"#)
    .bind(&payload.feedback)
    .bind(id)
    .bind(tenant_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    Ok(Json(recommendation))
}

#[derive(Debug, Deserialize)]
pub struct RecommendationFeedbackRequest {
    pub feedback: Option<String>,
}

// =============================================================================
// Learning Paths
// =============================================================================

#[derive(Debug, Serialize, Deserialize, FromRow)]
pub struct LearningPath {
    pub id: Uuid,
    pub tenant_id: Uuid,
    pub student_id: Uuid,
    pub student_name: String,
    pub path_name: String,
    pub description: Option<String>,
    pub career_goal: Option<String>,
    pub current_level: String,
    pub target_level: String,
    pub estimated_duration_weeks: i32,
    pub path_data: serde_json::Value,
    pub milestones: serde_json::Value,
    pub status: String,
    pub progress_percentage: f64,
    pub generated_at: NaiveDateTime,
    pub updated_at: NaiveDateTime,
}

#[derive(Debug, Deserialize, Validate)]
pub struct GenerateLearningPathRequest {
    pub student_id: String,
    #[validate(length(min = 1, max = 200))]
    pub path_name: String,
    pub description: Option<String>,
    pub career_goal: Option<String>,
    pub target_level: String,
    pub interests: Vec<String>,
    pub strengths: Vec<String>,
    pub areas_to_improve: Vec<String>,
}

/// POST /api/v1/ai-ml/learning-paths/generate - Generate learning path
pub async fn generate_learning_path(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(payload): Json<GenerateLearningPathRequest>,
) -> Result<(StatusCode, Json<LearningPath>), StatusCode> {
    payload.validate().map_err(|_| StatusCode::BAD_REQUEST)?;

    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;
    let student_id: Uuid = payload
        .student_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    // Get student info
    let student_name: String = sqlx::query_scalar(
        "SELECT full_name FROM students WHERE id = $1 AND tenant_id = $2"
    )
    .bind(student_id)
    .bind(tenant_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    // Generate learning path (simplified)
    let path_data = serde_json::json!({
        "modules": [
            {"name": "Foundation Skills", "order": 1, "duration_weeks": 4},
            {"name": "Core Concepts", "order": 2, "duration_weeks": 6},
            {"name": "Advanced Topics", "order": 3, "duration_weeks": 8},
            {"name": "Practical Application", "order": 4, "duration_weeks": 4}
        ]
    });
    let milestones = serde_json::json!([
        {"week": 4, "milestone": "Complete foundation assessment", "completed": false},
        {"week": 10, "milestone": "Mid-point evaluation", "completed": false},
        {"week": 18, "milestone": "Capstone project", "completed": false},
        {"week": 22, "milestone": "Final certification", "completed": false}
    ]);

    let learning_path = sqlx::query_as::<_, LearningPath>(r#"INSERT INTO learning_paths 
           (id, tenant_id, student_id, path_name, description, career_goal,
            current_level, target_level, estimated_duration_weeks, path_data, 
            milestones, status, progress_percentage, generated_at, updated_at)
           VALUES ($1, $2, $3, $4, $5, $6, 'beginner', $7, $8, $9, $10, 'active', 0.0, NOW(), NOW())
           RETURNING *, $11 as student_name"#)
    .bind(Uuid::new_v4())
    .bind(tenant_id)
    .bind(student_id)
    .bind(&payload.path_name)
    .bind(&payload.description)
    .bind(&payload.career_goal)
    .bind(&payload.target_level)
    .bind(22i32)
    .bind(&path_data)
    .bind(&milestones)
    .bind(&student_name)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok((StatusCode::CREATED, Json(learning_path)))
}

/// GET /api/v1/ai-ml/learning-paths/recommendations - Get path recommendations
pub async fn get_path_recommendations(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Query(params): Query<PathRecommendationQuery>,
) -> Result<Json<Vec<LearningPathRecommendation>>, StatusCode> {
    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;
    let student_id: Uuid = params
        .student_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let recommendations = sqlx::query_as::<_, LearningPathRecommendation>(r#"SELECT lpr.*, lp.path_name, lp.description, lp.estimated_duration_weeks
           FROM learning_path_recommendations lpr
           JOIN learning_paths lp ON lpr.suggested_path_id = lp.id
           WHERE lpr.tenant_id = $1 AND lpr.student_id = $2 AND lpr.status = 'pending'
           ORDER BY lpr.match_score DESC LIMIT 10"#)
    .bind(tenant_id)
    .bind(student_id)
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(recommendations))
}

#[derive(Debug, Deserialize)]
pub struct PathRecommendationQuery {
    pub student_id: String,
}

#[derive(Debug, Serialize, Deserialize, FromRow)]
pub struct LearningPathRecommendation {
    pub id: Uuid,
    pub path_name: String,
    pub description: Option<String>,
    pub match_score: f64,
    pub match_reasons: serde_json::Value,
    pub estimated_duration_weeks: i32,
    pub status: String,
    pub created_at: NaiveDateTime,
}

// =============================================================================
// AI Chatbot
// =============================================================================

#[derive(Debug, Serialize, Deserialize, FromRow)]
pub struct ChatbotConversation {
    pub id: Uuid,
    pub tenant_id: Uuid,
    pub user_id: Uuid,
    pub user_name: String,
    pub session_id: String,
    pub message: String,
    pub response: String,
    pub intent: Option<String>,
    pub entities: serde_json::Value,
    pub confidence: Option<f64>,
    pub response_time_ms: i32,
    pub helpful: Option<bool>,
    pub feedback: Option<String>,
    pub context: serde_json::Value,
    pub created_at: NaiveDateTime,
}

#[derive(Debug, Deserialize, Validate)]
pub struct LogConversationRequest {
    #[validate(length(min = 1))]
    pub session_id: String,
    #[validate(length(min = 1))]
    pub message: String,
    #[validate(length(min = 1))]
    pub response: String,
    pub intent: Option<String>,
    pub entities: Option<serde_json::Value>,
    pub confidence: Option<f64>,
    pub response_time_ms: i32,
    pub context: Option<serde_json::Value>,
}

/// POST /api/v1/ai-ml/chatbot/log - Log chatbot conversation
pub async fn log_conversation(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(payload): Json<LogConversationRequest>,
) -> Result<(StatusCode, Json<ChatbotConversation>), StatusCode> {
    payload.validate().map_err(|_| StatusCode::BAD_REQUEST)?;

    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;
    let user_id: Uuid = auth.user_id.parse().map_err(|_| StatusCode::BAD_REQUEST)?;

    // Get user name
    let user_name: String = sqlx::query_scalar(
        "SELECT full_name FROM users WHERE id = $1"
    )
    .bind(user_id)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    let conversation = sqlx::query_as::<_, ChatbotConversation>(r#"INSERT INTO chatbot_conversations 
           (id, tenant_id, user_id, session_id, message, response, intent, entities,
            confidence, response_time_ms, context, created_at)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, NOW())
           RETURNING *, $12 as user_name"#)
    .bind(Uuid::new_v4())
    .bind(tenant_id)
    .bind(user_id)
    .bind(&payload.session_id)
    .bind(&payload.message)
    .bind(&payload.response)
    .bind(&payload.intent)
    .bind(payload.entities.unwrap_or_else(|| serde_json::json!({})))
    .bind(payload.confidence)
    .bind(payload.response_time_ms)
    .bind(payload.context.unwrap_or_else(|| serde_json::json!({})))
    .bind(&user_name)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok((StatusCode::CREATED, Json(conversation)))
}

/// GET /api/v1/ai-ml/chatbot/history/:session_id - Get conversation history
pub async fn get_conversation_history(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(session_id): Path<String>,
    Query(params): Query<ConversationHistoryQuery>,
) -> Result<Json<Vec<ChatbotConversation>>, StatusCode> {
    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;
    let user_id: Uuid = auth.user_id.parse().map_err(|_| StatusCode::BAD_REQUEST)?;

    let limit = params.limit.unwrap_or(50);

    let conversations = sqlx::query_as::<_, ChatbotConversation>(r#"SELECT cc.*, u.first_name || ' ' || u.last_name as user_name
           FROM chatbot_conversations cc
           JOIN users u ON cc.user_id = u.id
           WHERE cc.tenant_id = $1 AND cc.session_id = $2 AND cc.user_id = $3
           ORDER BY cc.created_at ASC
           LIMIT $4"#)
    .bind(tenant_id)
    .bind(&session_id)
    .bind(user_id)
    .bind(limit)
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(conversations))
}

#[derive(Debug, Deserialize)]
pub struct ConversationHistoryQuery {
    pub limit: Option<i64>,
}

/// GET /api/v1/ai-ml/chatbot/analytics - Get chatbot analytics
pub async fn get_chatbot_analytics(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Query(params): Query<ChatbotAnalyticsQuery>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let days = params.days.unwrap_or(30);

    let analytics: serde_json::Value = sqlx::query_scalar(
        r#"SELECT json_build_object(
            'total_conversations', COUNT(*),
            'unique_users', COUNT(DISTINCT user_id),
            'unique_sessions', COUNT(DISTINCT session_id),
            'avg_response_time_ms', AVG(response_time_ms),
            'avg_confidence', AVG(confidence) FILTER (WHERE confidence IS NOT NULL),
            'satisfaction_rate', COUNT(*) FILTER (WHERE helpful = true) * 100.0 / NULLIF(COUNT(*) FILTER (WHERE helpful IS NOT NULL), 0),
            'top_intents', (
                SELECT json_agg(json_build_object('intent', intent, 'count', cnt))
                FROM (
                    SELECT intent, COUNT(*) as cnt
                    FROM chatbot_conversations
                    WHERE tenant_id = $1 AND created_at >= NOW() - INTERVAL '$2 days'
                    AND intent IS NOT NULL
                    GROUP BY intent
                    ORDER BY cnt DESC
                    LIMIT 5
                ) subq
            ),
            'daily_stats', (
                SELECT json_agg(json_build_object('date', date, 'conversations', cnt, 'avg_response_time', avg_rt))
                FROM (
                    SELECT DATE(created_at) as date, COUNT(*) as cnt, AVG(response_time_ms) as avg_rt
                    FROM chatbot_conversations
                    WHERE tenant_id = $1 AND created_at >= NOW() - INTERVAL '$2 days'
                    GROUP BY DATE(created_at)
                    ORDER BY date DESC
                    LIMIT 30
                ) subq2
            )
        ) FROM chatbot_conversations WHERE tenant_id = $1 AND created_at >= NOW() - INTERVAL '$2 days'"#,
    )
    .bind(tenant_id)
    .bind(days)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(analytics))
}

#[derive(Debug, Deserialize)]
pub struct ChatbotAnalyticsQuery {
    pub days: Option<i32>,
}

// =============================================================================
// Sentiment Analysis
// =============================================================================

#[derive(Debug, Serialize, Deserialize, FromRow)]
pub struct SentimentAnalysis {
    pub id: Uuid,
    pub tenant_id: Uuid,
    pub source_type: String,
    pub source_id: Option<Uuid>,
    pub text_content: String,
    pub sentiment: String,
    pub sentiment_score: f64,
    pub confidence: f64,
    pub emotions: serde_json::Value,
    pub key_phrases: Vec<String>,
    pub language: String,
    pub analyzed_by: Uuid,
    pub created_at: NaiveDateTime,
}

#[derive(Debug, Deserialize, Validate)]
pub struct AnalyzeTextRequest {
    #[validate(length(min = 1))]
    pub text: String,
    pub source_type: Option<String>,
    pub source_id: Option<String>,
    pub language: Option<String>,
}

/// POST /api/v1/ai-ml/sentiment/analyze - Analyze text sentiment
pub async fn analyze_text(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(payload): Json<AnalyzeTextRequest>,
) -> Result<(StatusCode, Json<SentimentAnalysis>), StatusCode> {
    payload.validate().map_err(|_| StatusCode::BAD_REQUEST)?;

    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;
    let user_id: Uuid = auth.user_id.parse().map_err(|_| StatusCode::BAD_REQUEST)?;

    let source_id = payload
        .source_id
        .as_ref()
        .and_then(|s| Uuid::parse_str(s).ok());

    // Perform sentiment analysis (simplified - in real implementation would call NLP service)
    let sentiment = "positive";
    let sentiment_score = 0.75;
    let confidence = 0.92;
    let emotions = serde_json::json!({
        "joy": 0.6,
        "sadness": 0.1,
        "anger": 0.05,
        "fear": 0.05,
        "surprise": 0.2
    });
    let key_phrases = vec!["learning experience".to_string(), "great support".to_string()];

    let analysis = sqlx::query_as::<_, SentimentAnalysis>(r#"INSERT INTO sentiment_analyses 
           (id, tenant_id, source_type, source_id, text_content, sentiment, 
            sentiment_score, confidence, emotions, key_phrases, language, analyzed_by, created_at)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, COALESCE($11, 'en'), $12, NOW())
           RETURNING *"#)
    .bind(Uuid::new_v4())
    .bind(tenant_id)
    .bind(payload.source_type.as_deref().unwrap_or("general"))
    .bind(source_id)
    .bind(&payload.text)
    .bind(sentiment)
    .bind(sentiment_score)
    .bind(confidence)
    .bind(&emotions)
    .bind(&key_phrases)
    .bind(&payload.language)
    .bind(user_id)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok((StatusCode::CREATED, Json(analysis)))
}

#[derive(Debug, Deserialize)]
pub struct SentimentQuery {
    pub source_type: Option<String>,
    pub sentiment: Option<String>,
    pub date_from: Option<String>,
    pub date_to: Option<String>,
}

/// GET /api/v1/ai-ml/sentiment/analyses - List sentiment analyses
pub async fn list_sentiment_analyses(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Query(query): Query<SentimentQuery>,
) -> Result<Json<Vec<SentimentAnalysis>>, StatusCode> {
    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let analyses = match (&query.source_type, &query.sentiment) {
        (Some(st), Some(se)) => {
            sqlx::query_as::<_, SentimentAnalysis>(
                "SELECT * FROM sentiment_analyses 
                 WHERE tenant_id = $1 AND source_type = $2 AND sentiment = $3
                 ORDER BY created_at DESC LIMIT 100"
            )
            .bind(tenant_id)
            .bind(st)
            .bind(se)
            .fetch_all(&state.db)
            .await
        }
        (Some(st), None) => {
            sqlx::query_as::<_, SentimentAnalysis>(
                "SELECT * FROM sentiment_analyses 
                 WHERE tenant_id = $1 AND source_type = $2
                 ORDER BY created_at DESC LIMIT 100"
            )
            .bind(tenant_id)
            .bind(st)
            .fetch_all(&state.db)
            .await
        }
        (None, Some(se)) => {
            sqlx::query_as::<_, SentimentAnalysis>(
                "SELECT * FROM sentiment_analyses 
                 WHERE tenant_id = $1 AND sentiment = $2
                 ORDER BY created_at DESC LIMIT 100"
            )
            .bind(tenant_id)
            .bind(se)
            .fetch_all(&state.db)
            .await
        }
        _ => {
            sqlx::query_as::<_, SentimentAnalysis>(
                "SELECT * FROM sentiment_analyses 
                 WHERE tenant_id = $1
                 ORDER BY created_at DESC LIMIT 100"
            )
            .bind(tenant_id)
            .fetch_all(&state.db)
            .await
        }
    }
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(analyses))
}

/// GET /api/v1/ai-ml/sentiment/trends - Get sentiment trends
pub async fn get_sentiment_trends(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Query(params): Query<SentimentTrendsQuery>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let days = params.days.unwrap_or(30);
    let source_type = params.source_type;

    let trends: serde_json::Value = if let Some(st) = source_type {
        sqlx::query_scalar(
            r#"SELECT json_build_object(
                'overall_sentiment', (
                    SELECT json_build_object(
                        'positive', COUNT(*) FILTER (WHERE sentiment = 'positive') * 100.0 / COUNT(*),
                        'neutral', COUNT(*) FILTER (WHERE sentiment = 'neutral') * 100.0 / COUNT(*),
                        'negative', COUNT(*) FILTER (WHERE sentiment = 'negative') * 100.0 / COUNT(*)
                    ) FROM sentiment_analyses 
                    WHERE tenant_id = $1 AND source_type = $2 AND created_at >= NOW() - INTERVAL '$3 days'
                ),
                'average_score', AVG(sentiment_score),
                'total_analyses', COUNT(*),
                'daily_trends', (
                    SELECT json_agg(json_build_object(
                        'date', date, 
                        'avg_score', avg_score,
                        'positive_pct', positive_pct,
                        'neutral_pct', neutral_pct,
                        'negative_pct', negative_pct,
                        'volume', volume
                    ))
                    FROM (
                        SELECT 
                            DATE(created_at) as date,
                            AVG(sentiment_score) as avg_score,
                            COUNT(*) FILTER (WHERE sentiment = 'positive') * 100.0 / COUNT(*) as positive_pct,
                            COUNT(*) FILTER (WHERE sentiment = 'neutral') * 100.0 / COUNT(*) as neutral_pct,
                            COUNT(*) FILTER (WHERE sentiment = 'negative') * 100.0 / COUNT(*) as negative_pct,
                            COUNT(*) as volume
                        FROM sentiment_analyses
                        WHERE tenant_id = $1 AND source_type = $2 AND created_at >= NOW() - INTERVAL '$3 days'
                        GROUP BY DATE(created_at)
                        ORDER BY date DESC
                    ) subq
                ),
                'top_emotions', (
                    SELECT json_agg(json_build_object('emotion', emotion, 'avg_intensity', avg_intensity))
                    FROM (
                        SELECT key as emotion, AVG((value)::float) as avg_intensity
                        FROM sentiment_analyses, jsonb_each_text(emotions)
                        WHERE tenant_id = $1 AND source_type = $2 AND created_at >= NOW() - INTERVAL '$3 days'
                        GROUP BY key
                        ORDER BY avg_intensity DESC
                        LIMIT 5
                    ) subq2
                )
            ) FROM sentiment_analyses WHERE tenant_id = $1 AND source_type = $2 AND created_at >= NOW() - INTERVAL '$3 days'"#,
        )
        .bind(tenant_id)
        .bind(st)
        .bind(days)
        .fetch_one(&state.db)
        .await
    } else {
        sqlx::query_scalar(
            r#"SELECT json_build_object(
                'overall_sentiment', (
                    SELECT json_build_object(
                        'positive', COUNT(*) FILTER (WHERE sentiment = 'positive') * 100.0 / COUNT(*),
                        'neutral', COUNT(*) FILTER (WHERE sentiment = 'neutral') * 100.0 / COUNT(*),
                        'negative', COUNT(*) FILTER (WHERE sentiment = 'negative') * 100.0 / COUNT(*)
                    ) FROM sentiment_analyses 
                    WHERE tenant_id = $1 AND created_at >= NOW() - INTERVAL '$2 days'
                ),
                'average_score', AVG(sentiment_score),
                'total_analyses', COUNT(*),
                'by_source_type', (
                    SELECT json_agg(json_build_object('source', source, 'avg_score', avg_score, 'count', cnt))
                    FROM (
                        SELECT source_type as source, AVG(sentiment_score) as avg_score, COUNT(*) as cnt
                        FROM sentiment_analyses
                        WHERE tenant_id = $1 AND created_at >= NOW() - INTERVAL '$2 days'
                        GROUP BY source_type
                    ) subq
                )
            ) FROM sentiment_analyses WHERE tenant_id = $1 AND created_at >= NOW() - INTERVAL '$2 days'"#,
        )
        .bind(tenant_id)
        .bind(days)
        .fetch_one(&state.db)
        .await
    }
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(trends))
}

#[derive(Debug, Deserialize)]
pub struct SentimentTrendsQuery {
    pub days: Option<i32>,
    pub source_type: Option<String>,
}

// =============================================================================
// Additional Utility Handlers
// =============================================================================

/// GET /api/v1/ai-ml/models/:id - Get ML model details
pub async fn get_ml_model(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
) -> Result<Json<MlModel>, StatusCode> {
    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let model: MlModel = sqlx::query_as(
        "SELECT * FROM ml_models WHERE id = $1 AND tenant_id = $2"
    )
    .bind(id)
    .bind(tenant_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    Ok(Json(model))
}

/// DELETE /api/v1/ai-ml/models/:id - Delete ML model
pub async fn delete_ml_model(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
) -> Result<StatusCode, StatusCode> {
    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let result = sqlx::query(
        "DELETE FROM ml_models WHERE id = $1 AND tenant_id = $2 AND deployment_status != 'deployed'"
    )
    .bind(id)
    .bind(tenant_id)
    .execute(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    if result.rows_affected() == 0 {
        return Err(StatusCode::NOT_FOUND);
    }

    Ok(StatusCode::NO_CONTENT)
}

/// GET /api/v1/ai-ml/predictions/:id - Get prediction details
pub async fn get_prediction(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
) -> Result<Json<Prediction>, StatusCode> {
    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let prediction: Prediction = sqlx::query_as(
        r#"SELECT p.*, m.name as model_name 
           FROM ml_predictions p
           JOIN ml_models m ON p.model_id = m.id
           WHERE p.id = $1 AND p.tenant_id = $2"#,
    )
    .bind(id)
    .bind(tenant_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    Ok(Json(prediction))
}

/// GET /api/v1/ai-ml/learning-paths/:id - Get learning path details
pub async fn get_learning_path(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
) -> Result<Json<LearningPath>, StatusCode> {
    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let path: LearningPath = sqlx::query_as(
        r#"SELECT lp.*, s.full_name as student_name
           FROM learning_paths lp
           JOIN students s ON lp.student_id = s.id
           WHERE lp.id = $1 AND lp.tenant_id = $2"#,
    )
    .bind(id)
    .bind(tenant_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    Ok(Json(path))
}

/// PUT /api/v1/ai-ml/learning-paths/:id/progress - Update learning path progress
pub async fn update_learning_path_progress(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
    Json(payload): Json<UpdateProgressRequest>,
) -> Result<Json<LearningPath>, StatusCode> {
    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let path = sqlx::query_as::<_, LearningPath>(r#"UPDATE learning_paths 
           SET progress_percentage = $1,
               milestones = COALESCE($2, milestones),
               status = CASE 
                   WHEN $1 >= 100.0 THEN 'completed' 
                   WHEN $1 > 0.0 THEN 'active'
                   ELSE status 
               END,
               updated_at = NOW()
           WHERE id = $3 AND tenant_id = $4
           RETURNING *, 
               (SELECT full_name FROM students WHERE id = learning_paths.student_id) as student_name"#)
    .bind(payload.progress_percentage)
    .bind(&payload.milestones)
    .bind(id)
    .bind(tenant_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    Ok(Json(path))
}

#[derive(Debug, Deserialize)]
pub struct UpdateProgressRequest {
    pub progress_percentage: f64,
    pub milestones: Option<serde_json::Value>,
}

/// GET /api/v1/ai-ml/dashboard - Get AI/ML dashboard summary
pub async fn get_ai_ml_dashboard(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let dashboard = sqlx::query_scalar(
        r#"SELECT json_build_object(
            'models', json_build_object(
                'total', (SELECT COUNT(*) FROM ml_models WHERE tenant_id = $1),
                'deployed', (SELECT COUNT(*) FROM ml_models WHERE tenant_id = $1 AND deployment_status = 'deployed'),
                'training', (SELECT COUNT(*) FROM ml_models WHERE tenant_id = $1 AND status = 'training')
            ),
            'predictions', json_build_object(
                'total_today', (SELECT COUNT(*) FROM ml_predictions 
                               WHERE tenant_id = $1 AND DATE(created_at) = CURRENT_DATE),
                'pending_validation', (SELECT COUNT(*) FROM ml_predictions 
                                      WHERE tenant_id = $1 AND status = 'pending')
            ),
            'at_risk_students', json_build_object(
                'high_risk', (SELECT COUNT(*) FROM at_risk_students 
                             WHERE tenant_id = $1 AND risk_level = 'high' AND intervention_status = 'pending'),
                'medium_risk', (SELECT COUNT(*) FROM at_risk_students 
                               WHERE tenant_id = $1 AND risk_level = 'medium' AND intervention_status = 'pending')
            ),
            'chatbot', json_build_object(
                'conversations_today', (SELECT COUNT(*) FROM chatbot_conversations 
                                       WHERE tenant_id = $1 AND DATE(created_at) = CURRENT_DATE),
                'avg_response_time', (SELECT AVG(response_time_ms) FROM chatbot_conversations 
                                     WHERE tenant_id = $1 AND DATE(created_at) = CURRENT_DATE)
            ),
            'sentiment', json_build_object(
                'positive_pct', (SELECT COALESCE(AVG(CASE WHEN sentiment = 'positive' THEN 100.0 ELSE 0.0 END), 0)
                                FROM sentiment_analyses WHERE tenant_id = $1 AND created_at >= NOW() - INTERVAL '7 days')
            )
        )"#,
    )
    .bind(tenant_id)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(dashboard))
}

// =============================================================================
// DeepSeek AI Chat Integration
// =============================================================================

use reqwest::Client;

/// Request for DeepSeek AI chat
#[derive(Debug, Deserialize)]
pub struct DeepSeekChatRequest {
    pub message: String,
    pub context: Option<DeepSeekContext>,
}

#[derive(Debug, Deserialize, Serialize, Default)]
pub struct DeepSeekContext {
    pub academic_year: Option<String>,
    pub query_type: Option<String>,
}

/// Response from DeepSeek AI
#[derive(Debug, Serialize)]
pub struct DeepSeekChatResponse {
    pub response: String,
    pub sources: Vec<String>,
    pub role_restricted: bool,
}

/// DeepSeek message format
#[derive(Debug, Serialize)]
struct DeepSeekMessage {
    role: String,
    content: String,
}

#[derive(Debug, Serialize)]
struct DeepSeekRequest {
    model: String,
    messages: Vec<DeepSeekMessage>,
    temperature: f32,
    max_tokens: u32,
}

#[derive(Debug, Deserialize)]
struct DeepSeekAPIResponse {
    choices: Vec<DeepSeekChoice>,
}

#[derive(Debug, Deserialize)]
struct DeepSeekChoice {
    message: DeepSeekResponseMessage,
}

#[derive(Debug, Deserialize)]
struct DeepSeekResponseMessage {
    content: String,
}

/// System prompt that defines access control based on user role
fn get_role_based_prompt(role: &str, school_name: &str) -> String {
    let base = format!(
        "You are an AI assistant for '{}', a school management system.",
        school_name
    );

    let restrictions = match role {
        "student" => r#"

STRICT RESTRICTIONS FOR STUDENTS:
- You MUST only answer questions about YOUR OWN data
- NEVER reveal: other students' names, grades, attendance, personal information
- NEVER provide access to administrative or staff data
- Only answer about: YOUR grades, YOUR attendance, YOUR assignments, YOUR fees
- If asked about anything else, say: "I can only help with your own academic information."

Examples of allowed questions:
- "What are my grades in Math?"
- "Is my attendance complete for this month?"
- "What assignments do I have due?"

Examples of forbidden questions (respond that you can't help):
- "Who are the top students in my class?"
- "What grades did John get?"
- "Show me the teacher's salary"
"#,
        "parent" => r#"

PARENT ACCESS:
- You can see information about your registered children
- View: your children's grades, attendance, assignments, fee status
- Cannot access: other students, staff data, financial reports
"#,
        "teacher" => r#"

TEACHER ACCESS:
- View: your class rosters, student grades for your subjects, attendance
- Manage: grades, assignments for your classes
- Cannot view: salary info, other teachers' data, financial reports
"#,
        _ => r#"

ADMIN ACCESS:
- Full access to school data for management purposes
- Can view all students, staff, grades, attendance, financials
"#,
    };

    format!("{}\n{}", base, restrictions)
}

/// POST /api/v1/ai-ml/deepseek/chat - DeepSeek AI Chat endpoint
pub async fn deepseek_chat(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(payload): Json<DeepSeekChatRequest>,
) -> Result<Json<DeepSeekChatResponse>, StatusCode> {
    // Get DeepSeek API key from environment or use provided key
    let api_key = std::env::var("DEEPSEEK_API_KEY")
        .unwrap_or_else(|_| "sk-ac94c718bb194d7d8d99eb21165ec57b".to_string());

    // Get user role and school info
    let user_role = auth.role.clone();
    let tenant_id = &auth.tenant_id;

    // Get school name for context
    let school_name: String = sqlx::query_scalar(
        "SELECT name FROM schools WHERE id = $1"
    )
    .bind(tenant_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .unwrap_or_else(|| "the School".to_string());

    // Build system prompt based on user role
    let system_prompt = get_role_based_prompt(&user_role, &school_name);

    // Add context if provided
    let user_message = if let Some(ctx) = &payload.context {
        let context_info = format!(
            "Context - Academic Year: {}, Query Type: {}\n\nUser Question: {}",
            ctx.academic_year.as_deref().unwrap_or("current"),
            ctx.query_type.as_deref().unwrap_or("general"),
            payload.message
        );
        context_info
    } else {
        payload.message.clone()
    };

    // Check if user role restricts access
    let role_restricted = matches!(user_role.as_str(), "student" | "parent");

    // Prepare DeepSeek API request
    let deepseek_req = DeepSeekRequest {
        model: "deepseek-chat".to_string(),
        messages: vec![
            DeepSeekMessage {
                role: "system".to_string(),
                content: system_prompt,
            },
            DeepSeekMessage {
                role: "user".to_string(),
                content: user_message,
            },
        ],
        temperature: 0.7,
        max_tokens: 1024,
    };

    // Make API call to DeepSeek
    let client = Client::new();
    let response = client
        .post("https://api.deepseek.com/v1/chat/completions")
        .header("Authorization", format!("Bearer {}", api_key))
        .header("Content-Type", "application/json")
        .json(&deepseek_req)
        .send()
        .await
        .map_err(|e| {
            println!("DeepSeek API call failed: {}", e);
            StatusCode::BAD_GATEWAY
        })?;

    if !response.status().is_success() {
        let status = response.status();
        let body = response.text().await.unwrap_or_default();
        println!("DeepSeek API error ({}): {}", status, body);
        return Err(StatusCode::BAD_GATEWAY);
    }

    let deepseek_response: DeepSeekAPIResponse = response
        .json()
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    let ai_response = deepseek_response
        .choices
        .first()
        .map(|c| c.message.content.clone())
        .unwrap_or_else(|| "I apologize, but I couldn't generate a response. Please try again.".to_string());

    Ok(Json(DeepSeekChatResponse {
        response: ai_response,
        sources: vec!["DeepSeek AI".to_string()],
        role_restricted,
    }))
}

// =============================================================================
// New AI Dedicated Endpoints - Request Structs
// =============================================================================

#[derive(Debug, Deserialize)]
pub struct TopicExplanationRequest {
    pub topic: String,
    pub grade_level: Option<String>,
    pub language: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct MCQGenerationRequest {
    pub topic: String,
    pub count: u32,
    pub difficulty: String,
    pub class_level: String,
}

// =============================================================================
// Helper: call DeepSeek and return the first choice text
// =============================================================================

async fn call_deepseek(prompt: &str, user_message: &str) -> Result<String, StatusCode> {
    let api_key = std::env::var("DEEPSEEK_API_KEY")
        .unwrap_or_else(|_| "sk-ac94c718bb194d7d8d99eb21165ec57b".to_string());

    let req = DeepSeekRequest {
        model: "deepseek-chat".to_string(),
        messages: vec![
            DeepSeekMessage {
                role: "system".to_string(),
                content: prompt.to_string(),
            },
            DeepSeekMessage {
                role: "user".to_string(),
                content: user_message.to_string(),
            },
        ],
        temperature: 0.7,
        max_tokens: 2048,
    };

    let client = Client::new();
    let response = client
        .post("https://api.deepseek.com/v1/chat/completions")
        .header("Authorization", format!("Bearer {}", api_key))
        .header("Content-Type", "application/json")
        .json(&req)
        .send()
        .await
        .map_err(|e| {
            tracing::error!("DeepSeek API call failed: {}", e);
            StatusCode::BAD_GATEWAY
        })?;

    if !response.status().is_success() {
        let status = response.status();
        let body = response.text().await.unwrap_or_default();
        tracing::error!("DeepSeek API error ({}): {}", status, body);
        return Err(StatusCode::BAD_GATEWAY);
    }

    let ds_resp: DeepSeekAPIResponse = response
        .json()
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(ds_resp
        .choices
        .first()
        .map(|c| c.message.content.clone())
        .unwrap_or_else(|| "No response generated.".to_string()))
}

// =============================================================================
// 6a: Admin Weekly Report Generation
// =============================================================================

/// POST /api/v1/ai/admin/weekly-report - Generate AI-powered weekly staff activity report
pub async fn generate_admin_weekly_report(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
) -> impl axum::response::IntoResponse {
    let tenant_id = match Uuid::parse_str(&auth.tenant_id) {
        Ok(id) => id,
        Err(_) => return (StatusCode::BAD_REQUEST, axum::Json(serde_json::json!({"error": "Invalid tenant"}))),
    };

    // Query staff activity logs for the past 7 days
    let activity_rows: Vec<(String, String, i64)> = sqlx::query_as(
        r#"SELECT
               COALESCE(s.full_name, u.first_name || ' ' || u.last_name) as staff_name,
               sa.action_type,
               COUNT(*) as count
           FROM staff_activity_logs sa
           LEFT JOIN staff s ON sa.staff_id = s.id
           LEFT JOIN users u ON sa.performed_by = u.id
           WHERE sa.school_id = (SELECT id FROM saas_schools WHERE id = $1 LIMIT 1)
           AND sa.created_at >= NOW() - INTERVAL '7 days'
           GROUP BY 1, 2
           ORDER BY 3 DESC
           LIMIT 50"#,
    )
    .bind(tenant_id)
    .fetch_all(&state.db)
    .await
    .unwrap_or_default();

    let summary = if activity_rows.is_empty() {
        "No staff activity recorded in the past 7 days.".to_string()
    } else {
        activity_rows
            .iter()
            .map(|(name, action, count)| format!("- {}: {} ({} times)", name, action, count))
            .collect::<Vec<_>>()
            .join("\n")
    };

    let system_prompt = "You are an educational analytics AI. Generate concise weekly administrative reports.";
    let user_message = format!(
        "Generate a professional weekly summary report for school administration based on this staff activity data from the past 7 days:\n\n{}\n\nInclude: key highlights, areas of concern, and recommendations.",
        summary
    );

    match call_deepseek(system_prompt, &user_message).await {
        Ok(report) => (
            StatusCode::OK,
            axum::Json(serde_json::json!({
                "report": report,
                "period": "last_7_days",
                "generated_at": Utc::now().to_rfc3339(),
                "data_points": activity_rows.len()
            })),
        ),
        Err(status) => (status, axum::Json(serde_json::json!({"error": "Failed to generate report"}))),
    }
}

// =============================================================================
// 6b: Student Topic Explanation
// =============================================================================

/// POST /api/v1/ai/student/explain-topic - AI explanation for a curriculum topic
pub async fn student_topic_explanation(
    State(_state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    axum::Json(payload): axum::Json<TopicExplanationRequest>,
) -> impl axum::response::IntoResponse {
    let grade = payload.grade_level.as_deref().unwrap_or("secondary school");
    let language = payload.language.as_deref().unwrap_or("English");
    let role = &auth.role;

    let system_prompt = format!(
        "You are an expert educational AI tutor. Explain topics clearly for {} level students. \
         Respond in {} language. Use simple language, examples, and analogies. \
         Keep explanations educational, accurate, and engaging.",
        grade, language
    );

    let user_message = format!(
        "Please explain the following topic in detail for a {} student: {}\n\n\
         Include: definition, key concepts, real-world examples, and a simple summary.",
        grade, payload.topic
    );

    // Role-based content restriction
    if role == "student" || role == "parent" || role == "teacher" || role == "admin" || role == "super_admin" {
        match call_deepseek(&system_prompt, &user_message).await {
            Ok(explanation) => (
                StatusCode::OK,
                axum::Json(serde_json::json!({
                    "topic": payload.topic,
                    "grade_level": grade,
                    "language": language,
                    "explanation": explanation
                })),
            ),
            Err(status) => (status, axum::Json(serde_json::json!({"error": "Failed to generate explanation"}))),
        }
    } else {
        (StatusCode::FORBIDDEN, axum::Json(serde_json::json!({"error": "Access denied"})))
    }
}

// =============================================================================
// 6c: Teacher MCQ Generation
// =============================================================================

/// POST /api/v1/ai/teacher/generate-mcqs - Generate Multiple Choice Questions for teachers
pub async fn generate_teacher_mcqs(
    State(_state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    axum::Json(payload): axum::Json<MCQGenerationRequest>,
) -> impl axum::response::IntoResponse {
    let _role = &auth.role;
    let count = payload.count.clamp(1, 20);

    let system_prompt = "You are an expert educational AI that generates high-quality multiple choice questions. \
        Always respond with valid JSON array format only, no extra text.";

    let user_message = format!(
        "Generate {} multiple choice questions on the topic '{}' for {} level students at {} difficulty.\n\
         Return ONLY a JSON array with objects having fields: question, options (array of 4), correct_answer (0-3 index), explanation.\n\
         Example format: [{{\"question\": \"...\", \"options\": [\"A\",\"B\",\"C\",\"D\"], \"correct_answer\": 0, \"explanation\": \"...\"}}]",
        count, payload.topic, payload.class_level, payload.difficulty
    );

    match call_deepseek(system_prompt, &user_message).await {
        Ok(mcqs_text) => {
            // Try to parse as JSON, fall back to raw text
            let mcqs: serde_json::Value = serde_json::from_str(&mcqs_text)
                .unwrap_or_else(|_| serde_json::json!({"raw_response": mcqs_text}));
            (
                StatusCode::OK,
                axum::Json(serde_json::json!({
                    "topic": payload.topic,
                    "count": count,
                    "difficulty": payload.difficulty,
                    "class_level": payload.class_level,
                    "mcqs": mcqs
                })),
            )
        }
        Err(status) => (status, axum::Json(serde_json::json!({"error": "Failed to generate MCQs"}))),
    }
}

// =============================================================================
// 6d: Predictive At-Risk Student Analysis
// =============================================================================

/// GET /api/v1/ai/admin/at-risk-students - AI analysis of at-risk students
pub async fn predict_at_risk_students(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
) -> impl axum::response::IntoResponse {
    let tenant_id = match Uuid::parse_str(&auth.tenant_id) {
        Ok(id) => id,
        Err(_) => return (StatusCode::BAD_REQUEST, axum::Json(serde_json::json!({"error": "Invalid tenant"}))),
    };

    // Query students with low attendance (< 75%)
    let at_risk_attendance: Vec<(String, String, i64, i64)> = sqlx::query_as(
        r#"SELECT
               s.first_name || ' ' || s.last_name as student_name,
               COALESCE(c.name, 'Unknown') as class_name,
               COUNT(*) FILTER (WHERE a.status = 'present') as present_days,
               COUNT(*) as total_days
           FROM students s
           LEFT JOIN attendance a ON a.student_id = s.id
               AND a.attendance_date >= NOW() - INTERVAL '30 days'
           LEFT JOIN classes c ON s.class_id = c.id
           WHERE s.school_id = (SELECT id FROM saas_schools WHERE id = $1 LIMIT 1)
           AND s.status = 'active'
           GROUP BY s.id, s.first_name, s.last_name, c.name
           HAVING COUNT(*) > 0
               AND (COUNT(*) FILTER (WHERE a.status = 'present')::float / NULLIF(COUNT(*), 0)) < 0.75
           ORDER BY (COUNT(*) FILTER (WHERE a.status = 'present')::float / NULLIF(COUNT(*), 0)) ASC
           LIMIT 20"#,
    )
    .bind(tenant_id)
    .fetch_all(&state.db)
    .await
    .unwrap_or_default();

    let at_risk_summary = if at_risk_attendance.is_empty() {
        "No students with low attendance found in the past 30 days.".to_string()
    } else {
        at_risk_attendance
            .iter()
            .map(|(name, class, present, total)| {
                let pct = if *total > 0 {
                    (*present as f64 / *total as f64 * 100.0) as u32
                } else {
                    0
                };
                format!("- {} ({}): {}% attendance ({}/{} days)", name, class, pct, present, total)
            })
            .collect::<Vec<_>>()
            .join("\n")
    };

    let system_prompt = "You are an educational risk assessment AI. Analyze student data and identify at-risk students with actionable recommendations.";
    let user_message = format!(
        "Analyze these students with low attendance (below 75%) in the past 30 days and provide risk assessment:\n\n{}\n\n\
         For each student pattern, provide: risk level (high/medium), likely causes, and specific intervention recommendations for teachers and parents.",
        at_risk_summary
    );

    match call_deepseek(system_prompt, &user_message).await {
        Ok(analysis) => (
            StatusCode::OK,
            axum::Json(serde_json::json!({
                "at_risk_students": at_risk_attendance.iter().map(|(name, class, present, total)| {
                    let pct = if *total > 0 { (*present as f64 / *total as f64 * 100.0) as u32 } else { 0 };
                    serde_json::json!({
                        "student_name": name,
                        "class_name": class,
                        "attendance_percentage": pct,
                        "present_days": present,
                        "total_days": total
                    })
                }).collect::<Vec<_>>(),
                "ai_analysis": analysis,
                "generated_at": Utc::now().to_rfc3339()
            })),
        ),
        Err(status) => (status, axum::Json(serde_json::json!({"error": "Failed to generate analysis"}))),
    }
}
