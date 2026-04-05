//! Analytics & Reports Module
//!
//! Provides comprehensive reporting, analytics, KPIs, and dashboard functionality
//! for the School Information System.

use axum::{
    extract::{Path, Query, State},
    http::StatusCode,
    Extension, Json,
};
use chrono::{DateTime, NaiveDate, NaiveDateTime, Utc};
use serde::{Deserialize, Serialize};
use sqlx::FromRow;
use std::sync::Arc;
use uuid::Uuid;
use validator::Validate;

use crate::middleware::auth::AuthUser;
use crate::AppState;

// =============================================================================
// Report Templates
// =============================================================================

#[derive(Debug, Serialize, Deserialize, FromRow)]
pub struct ReportTemplate {
    pub id: Uuid,
    pub tenant_id: Uuid,
    pub name: String,
    pub description: Option<String>,
    pub category: String,
    pub template_type: String,
    pub query_config: serde_json::Value,
    pub filter_schema: serde_json::Value,
    pub output_format: String,
    pub is_system: bool,
    pub created_by: Uuid,
    pub created_at: NaiveDateTime,
    pub updated_at: NaiveDateTime,
}

#[derive(Debug, Deserialize, Validate)]
pub struct CreateReportTemplateRequest {
    #[validate(length(min = 1, max = 200))]
    pub name: String,
    pub description: Option<String>,
    #[validate(length(min = 1))]
    pub category: String,
    pub template_type: String,
    pub query_config: serde_json::Value,
    pub filter_schema: serde_json::Value,
    pub output_format: String,
}

#[derive(Debug, Deserialize, Validate)]
pub struct UpdateReportTemplateRequest {
    #[validate(length(min = 1, max = 200))]
    pub name: Option<String>,
    pub description: Option<String>,
    pub category: Option<String>,
    pub query_config: Option<serde_json::Value>,
    pub filter_schema: Option<serde_json::Value>,
    pub output_format: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct ReportTemplateQuery {
    pub category: Option<String>,
    pub template_type: Option<String>,
}

/// GET /api/v1/analytics/report-templates - List report templates
pub async fn list_report_templates(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Query(query): Query<ReportTemplateQuery>,
) -> Result<Json<Vec<ReportTemplate>>, StatusCode> {
    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let templates = if let Some(category) = query.category {
        sqlx::query_as::<_, ReportTemplate>("SELECT * FROM report_templates 
             WHERE tenant_id = $1 AND category = $2 
             ORDER BY name LIMIT 100")
        .bind(tenant_id)
        .bind(category)
        .fetch_all(&state.db)
        .await
    } else {
        sqlx::query_as::<_, ReportTemplate>("SELECT * FROM report_templates 
             WHERE tenant_id = $1 
             ORDER BY name LIMIT 100")
        .bind(tenant_id)
        .fetch_all(&state.db)
        .await
    }
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(templates))
}

/// POST /api/v1/analytics/report-templates - Create a new report template
pub async fn create_report_template(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(payload): Json<CreateReportTemplateRequest>,
) -> Result<(StatusCode, Json<ReportTemplate>), StatusCode> {
    payload.validate().map_err(|_| StatusCode::BAD_REQUEST)?;

    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;
    let user_id: Uuid = auth.user_id.parse().map_err(|_| StatusCode::BAD_REQUEST)?;

    let template = sqlx::query_as::<_, ReportTemplate>(r#"INSERT INTO report_templates 
           (id, tenant_id, name, description, category, template_type, query_config, 
            filter_schema, output_format, is_system, created_by, created_at, updated_at)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, false, $10, NOW(), NOW())
           RETURNING *"#)
    .bind(Uuid::new_v4())
    .bind(tenant_id)
    .bind(&payload.name)
    .bind(&payload.description)
    .bind(&payload.category)
    .bind(&payload.template_type)
    .bind(&payload.query_config)
    .bind(&payload.filter_schema)
    .bind(&payload.output_format)
    .bind(user_id)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok((StatusCode::CREATED, Json(template)))
}

/// PUT /api/v1/analytics/report-templates/:id - Update a report template
pub async fn update_report_template(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
    Json(payload): Json<UpdateReportTemplateRequest>,
) -> Result<Json<ReportTemplate>, StatusCode> {
    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let template = sqlx::query_as::<_, ReportTemplate>(r#"UPDATE report_templates 
           SET name = COALESCE($1, name),
               description = COALESCE($2, description),
               category = COALESCE($3, category),
               query_config = COALESCE($4, query_config),
               filter_schema = COALESCE($5, filter_schema),
               output_format = COALESCE($6, output_format),
               updated_at = NOW()
           WHERE id = $7 AND tenant_id = $8 AND is_system = false
           RETURNING *"#)
    .bind(&payload.name)
    .bind(&payload.description)
    .bind(&payload.category)
    .bind(&payload.query_config)
    .bind(&payload.filter_schema)
    .bind(&payload.output_format)
    .bind(id)
    .bind(tenant_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    Ok(Json(template))
}

/// DELETE /api/v1/analytics/report-templates/:id - Delete a report template
pub async fn delete_report_template(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
) -> Result<StatusCode, StatusCode> {
    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let result = sqlx::query("DELETE FROM report_templates WHERE id = $1 AND tenant_id = $2 AND is_system = false")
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

/// POST /api/v1/analytics/report-templates/:id/preview - Preview report template
pub async fn preview_report_template(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
    Json(filters): Json<serde_json::Value>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    // Fetch template to get query config
    let template: ReportTemplate =
        sqlx::query_as("SELECT * FROM report_templates WHERE id = $1 AND tenant_id = $2")
            .bind(id)
            .bind(tenant_id)
            .fetch_optional(&state.db)
            .await
            .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
            .ok_or(StatusCode::NOT_FOUND)?;

    // Return preview data (in real implementation, would execute query with sample data)
    Ok(Json(serde_json::json!({
        "template_id": id,
        "template_name": template.name,
        "filters_applied": filters,
        "preview_data": [],
        "total_rows": 0,
        "generated_at": Utc::now().to_rfc3339()
    })))
}

// =============================================================================
// Saved Reports
// =============================================================================

#[derive(Debug, Serialize, Deserialize, FromRow)]
pub struct SavedReport {
    pub id: Uuid,
    pub tenant_id: Uuid,
    pub template_id: Uuid,
    pub name: String,
    pub description: Option<String>,
    pub filters: serde_json::Value,
    pub output_format: String,
    pub file_path: Option<String>,
    pub file_size: Option<i64>,
    pub status: String,
    pub generated_at: Option<NaiveDateTime>,
    pub generated_by: Uuid,
    pub created_at: NaiveDateTime,
}

#[derive(Debug, Deserialize, Validate)]
pub struct GenerateReportRequest {
    pub template_id: String,
    #[validate(length(min = 1, max = 200))]
    pub name: String,
    pub description: Option<String>,
    pub filters: serde_json::Value,
    pub output_format: String,
}

#[derive(Debug, Deserialize)]
pub struct SavedReportQuery {
    pub template_id: Option<String>,
    pub status: Option<String>,
}

/// POST /api/v1/analytics/reports/generate - Generate a new report
pub async fn generate_report(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(payload): Json<GenerateReportRequest>,
) -> Result<(StatusCode, Json<SavedReport>), StatusCode> {
    payload.validate().map_err(|_| StatusCode::BAD_REQUEST)?;

    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;
    let user_id: Uuid = auth.user_id.parse().map_err(|_| StatusCode::BAD_REQUEST)?;
    let template_id: Uuid = payload
        .template_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let report = sqlx::query_as::<_, SavedReport>(r#"INSERT INTO saved_reports 
           (id, tenant_id, template_id, name, description, filters, output_format, 
            status, generated_by, created_at)
           VALUES ($1, $2, $3, $4, $5, $6, $7, 'pending', $8, NOW())
           RETURNING *"#)
    .bind(Uuid::new_v4())
    .bind(tenant_id)
    .bind(template_id)
    .bind(&payload.name)
    .bind(&payload.description)
    .bind(&payload.filters)
    .bind(&payload.output_format)
    .bind(user_id)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    // In a real implementation, this would trigger a background job to generate the report

    Ok((StatusCode::CREATED, Json(report)))
}

/// GET /api/v1/analytics/reports - List saved reports
pub async fn list_saved_reports(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Query(query): Query<SavedReportQuery>,
) -> Result<Json<Vec<SavedReport>>, StatusCode> {
    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let reports = if let Some(status) = query.status {
        sqlx::query_as::<_, SavedReport>("SELECT * FROM saved_reports 
             WHERE tenant_id = $1 AND status = $2 
             ORDER BY created_at DESC LIMIT 100")
        .bind(tenant_id)
        .bind(status)
        .fetch_all(&state.db)
        .await
    } else {
        sqlx::query_as::<_, SavedReport>("SELECT * FROM saved_reports 
             WHERE tenant_id = $1 
             ORDER BY created_at DESC LIMIT 100")
        .bind(tenant_id)
        .fetch_all(&state.db)
        .await
    }
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(reports))
}

/// GET /api/v1/analytics/reports/:id/download - Download a generated report
pub async fn download_report(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let report: SavedReport = sqlx::query_as(
        "SELECT * FROM saved_reports WHERE id = $1 AND tenant_id = $2 AND status = 'completed'",
    )
    .bind(id)
    .bind(tenant_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    Ok(Json(serde_json::json!({
        "report_id": report.id,
        "name": report.name,
        "download_url": report.file_path,
        "file_size": report.file_size,
        "format": report.output_format,
        "generated_at": report.generated_at
    })))
}

/// DELETE /api/v1/analytics/reports/:id - Delete a saved report
pub async fn delete_saved_report(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
) -> Result<StatusCode, StatusCode> {
    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let result = sqlx::query("DELETE FROM saved_reports WHERE id = $1 AND tenant_id = $2")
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

// =============================================================================
// Scheduled Reports
// =============================================================================

#[derive(Debug, Serialize, Deserialize, FromRow)]
pub struct ScheduledReport {
    pub id: Uuid,
    pub tenant_id: Uuid,
    pub template_id: Uuid,
    pub name: String,
    pub description: Option<String>,
    pub filters: serde_json::Value,
    pub output_format: String,
    pub schedule_type: String,
    pub schedule_config: serde_json::Value,
    pub recipients: Vec<String>,
    pub is_active: bool,
    pub last_run_at: Option<NaiveDateTime>,
    pub next_run_at: Option<NaiveDateTime>,
    pub created_by: Uuid,
    pub created_at: NaiveDateTime,
    pub updated_at: NaiveDateTime,
}

#[derive(Debug, Deserialize, Validate)]
pub struct ScheduleReportRequest {
    pub template_id: String,
    #[validate(length(min = 1, max = 200))]
    pub name: String,
    pub description: Option<String>,
    pub filters: serde_json::Value,
    pub output_format: String,
    #[validate(length(min = 1))]
    pub schedule_type: String,
    pub schedule_config: serde_json::Value,
    pub recipients: Vec<String>,
}

#[derive(Debug, Deserialize, Validate)]
pub struct UpdateScheduledReportRequest {
    pub name: Option<String>,
    pub description: Option<String>,
    pub filters: Option<serde_json::Value>,
    pub schedule_type: Option<String>,
    pub schedule_config: Option<serde_json::Value>,
    pub recipients: Option<Vec<String>>,
    pub is_active: Option<bool>,
}

/// POST /api/v1/analytics/scheduled-reports - Schedule a recurring report
pub async fn schedule_report(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(payload): Json<ScheduleReportRequest>,
) -> Result<(StatusCode, Json<ScheduledReport>), StatusCode> {
    payload.validate().map_err(|_| StatusCode::BAD_REQUEST)?;

    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;
    let user_id: Uuid = auth.user_id.parse().map_err(|_| StatusCode::BAD_REQUEST)?;
    let template_id: Uuid = payload
        .template_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    // Calculate next run based on schedule config
    let next_run_at = Some(Utc::now().naive_utc()); // Simplified - would calculate based on schedule

    let scheduled = sqlx::query_as::<_, ScheduledReport>(r#"INSERT INTO scheduled_reports 
           (id, tenant_id, template_id, name, description, filters, output_format,
            schedule_type, schedule_config, recipients, is_active, next_run_at, 
            created_by, created_at, updated_at)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, true, $11, $12, NOW(), NOW())
           RETURNING *"#)
    .bind(Uuid::new_v4())
    .bind(tenant_id)
    .bind(template_id)
    .bind(&payload.name)
    .bind(&payload.description)
    .bind(&payload.filters)
    .bind(&payload.output_format)
    .bind(&payload.schedule_type)
    .bind(&payload.schedule_config)
    .bind(&payload.recipients)
    .bind(next_run_at)
    .bind(user_id)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok((StatusCode::CREATED, Json(scheduled)))
}

/// GET /api/v1/analytics/scheduled-reports - List scheduled reports
pub async fn list_scheduled_reports(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
) -> Result<Json<Vec<ScheduledReport>>, StatusCode> {
    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let reports = sqlx::query_as::<_, ScheduledReport>("SELECT * FROM scheduled_reports 
         WHERE tenant_id = $1 
         ORDER BY created_at DESC LIMIT 100")
    .bind(tenant_id)
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(reports))
}

/// PUT /api/v1/analytics/scheduled-reports/:id - Update scheduled report
pub async fn update_scheduled_report(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
    Json(payload): Json<UpdateScheduledReportRequest>,
) -> Result<Json<ScheduledReport>, StatusCode> {
    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let scheduled = sqlx::query_as::<_, ScheduledReport>(r#"UPDATE scheduled_reports 
           SET name = COALESCE($1, name),
               description = COALESCE($2, description),
               filters = COALESCE($3, filters),
               schedule_type = COALESCE($4, schedule_type),
               schedule_config = COALESCE($5, schedule_config),
               recipients = COALESCE($6, recipients),
               is_active = COALESCE($7, is_active),
               updated_at = NOW()
           WHERE id = $8 AND tenant_id = $9
           RETURNING *"#)
    .bind(&payload.name)
    .bind(&payload.description)
    .bind(&payload.filters)
    .bind(&payload.schedule_type)
    .bind(&payload.schedule_config)
    .bind(&payload.recipients)
    .bind(payload.is_active)
    .bind(id)
    .bind(tenant_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    Ok(Json(scheduled))
}

/// DELETE /api/v1/analytics/scheduled-reports/:id - Cancel/delete scheduled report
pub async fn cancel_scheduled_report(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
) -> Result<StatusCode, StatusCode> {
    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let result = sqlx::query("DELETE FROM scheduled_reports WHERE id = $1 AND tenant_id = $2")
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

// =============================================================================
// Dashboard Widgets
// =============================================================================

#[derive(Debug, Serialize, Deserialize, FromRow)]
pub struct DashboardWidget {
    pub id: Uuid,
    pub tenant_id: Option<Uuid>,
    pub name: String,
    pub description: Option<String>,
    pub widget_type: String,
    pub data_source: String,
    pub config: serde_json::Value,
    pub default_size: serde_json::Value,
    pub is_system: bool,
    pub icon: Option<String>,
    pub category: String,
}

#[derive(Debug, Deserialize)]
pub struct WidgetQuery {
    pub category: Option<String>,
    pub widget_type: Option<String>,
}

/// GET /api/v1/analytics/widgets - List available dashboard widgets
pub async fn list_available_widgets(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Query(query): Query<WidgetQuery>,
) -> Result<Json<Vec<DashboardWidget>>, StatusCode> {
    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let widgets = if let Some(category) = query.category {
        sqlx::query_as::<_, DashboardWidget>("SELECT * FROM dashboard_widgets 
             WHERE (tenant_id = $1 OR tenant_id IS NULL) AND category = $2
             ORDER BY name")
        .bind(tenant_id)
        .bind(category)
        .fetch_all(&state.db)
        .await
    } else {
        sqlx::query_as::<_, DashboardWidget>("SELECT * FROM dashboard_widgets 
             WHERE tenant_id = $1 OR tenant_id IS NULL
             ORDER BY name")
        .bind(tenant_id)
        .fetch_all(&state.db)
        .await
    }
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(widgets))
}

#[derive(Debug, Deserialize, Validate)]
pub struct AddWidgetToDashboardRequest {
    pub widget_id: String,
    pub position: serde_json::Value,
    pub size: serde_json::Value,
    pub custom_config: Option<serde_json::Value>,
}

/// POST /api/v1/analytics/dashboard/widgets - Add widget to user dashboard
pub async fn add_widget_to_dashboard(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(payload): Json<AddWidgetToDashboardRequest>,
) -> Result<(StatusCode, Json<serde_json::Value>), StatusCode> {
    payload.validate().map_err(|_| StatusCode::BAD_REQUEST)?;

    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;
    let user_id: Uuid = auth.user_id.parse().map_err(|_| StatusCode::BAD_REQUEST)?;
    let widget_id: Uuid = payload
        .widget_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let id = Uuid::new_v4();
    sqlx::query(r#"INSERT INTO user_dashboard_widgets 
           (id, user_id, tenant_id, widget_id, position, size, custom_config, created_at)
           VALUES ($1, $2, $3, $4, $5, $6, $7, NOW())"#)
    .bind(id)
    .bind(user_id)
    .bind(tenant_id)
    .bind(widget_id)
    .bind(&payload.position)
    .bind(&payload.size)
    .bind(&payload.custom_config)
    .execute(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok((
        StatusCode::CREATED,
        Json(serde_json::json!({
            "id": id,
            "user_id": user_id,
            "widget_id": widget_id,
            "position": payload.position,
            "size": payload.size
        })),
    ))
}

// =============================================================================
// User Dashboards
// =============================================================================

#[derive(Debug, Serialize, Deserialize, FromRow)]
pub struct UserDashboard {
    pub id: Uuid,
    pub user_id: Uuid,
    pub tenant_id: Uuid,
    pub name: String,
    pub layout_config: serde_json::Value,
    pub is_default: bool,
    pub created_at: NaiveDateTime,
    pub updated_at: NaiveDateTime,
}

#[derive(Debug, Serialize, Deserialize, FromRow)]
pub struct DashboardWidgetInstance {
    pub id: Uuid,
    pub widget_id: Uuid,
    pub name: String,
    pub widget_type: String,
    pub position: serde_json::Value,
    pub size: serde_json::Value,
    pub config: serde_json::Value,
    pub data: Option<serde_json::Value>,
}

/// GET /api/v1/analytics/dashboard - Get user dashboard with widgets
pub async fn get_user_dashboard(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;
    let user_id: Uuid = auth.user_id.parse().map_err(|_| StatusCode::BAD_REQUEST)?;

    // Get or create dashboard
    let dashboard: UserDashboard = sqlx::query_as(
        "SELECT * FROM user_dashboards WHERE user_id = $1 AND tenant_id = $2 AND is_default = true",
    )
    .bind(user_id)
    .bind(tenant_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .unwrap_or_else(|| {
        // Return default empty dashboard structure
        UserDashboard {
            id: Uuid::new_v4(),
            user_id,
            tenant_id,
            name: "Default Dashboard".to_string(),
            layout_config: serde_json::json!({"columns": 12, "row_height": 80}),
            is_default: true,
            created_at: Utc::now().naive_utc(),
            updated_at: Utc::now().naive_utc(),
        }
    });

    // Get widget instances
    let widgets: Vec<DashboardWidgetInstance> = sqlx::query_as(
        r#"SELECT udw.id, udw.widget_id, dw.name, dw.widget_type, udw.position, udw.size, 
                  udw.custom_config as config, NULL::jsonb as data
           FROM user_dashboard_widgets udw
           JOIN dashboard_widgets dw ON udw.widget_id = dw.id
           WHERE udw.user_id = $1 AND udw.tenant_id = $2
           ORDER BY (udw.position->>'y')::int, (udw.position->>'x')::int"#,
    )
    .bind(user_id)
    .bind(tenant_id)
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(serde_json::json!({
        "dashboard": dashboard,
        "widgets": widgets
    })))
}

#[derive(Debug, Deserialize, Validate)]
pub struct UpdateDashboardLayoutRequest {
    pub layout_config: serde_json::Value,
    pub widget_positions: Vec<WidgetPositionUpdate>,
}

#[derive(Debug, Deserialize, Validate)]
pub struct WidgetPositionUpdate {
    pub widget_instance_id: String,
    pub position: serde_json::Value,
    pub size: serde_json::Value,
}

/// PUT /api/v1/analytics/dashboard/layout - Update dashboard layout
pub async fn update_dashboard_layout(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(payload): Json<UpdateDashboardLayoutRequest>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;
    let user_id: Uuid = auth.user_id.parse().map_err(|_| StatusCode::BAD_REQUEST)?;

    // Update layout config
    sqlx::query(r#"INSERT INTO user_dashboards (id, user_id, tenant_id, name, layout_config, is_default, created_at, updated_at)
           VALUES ($1, $2, $3, 'Default Dashboard', $4, true, NOW(), NOW())
           ON CONFLICT (user_id, tenant_id, is_default) 
           DO UPDATE SET layout_config = $4, updated_at = NOW()"#)
    .bind(Uuid::new_v4())
    .bind(user_id)
    .bind(tenant_id)
    .bind(&payload.layout_config)
    .execute(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    // Update widget positions
    for pos_update in &payload.widget_positions {
        let instance_id: Uuid = pos_update
            .widget_instance_id
            .parse()
            .map_err(|_| StatusCode::BAD_REQUEST)?;

        sqlx::query("UPDATE user_dashboard_widgets SET position = $1, size = $2 WHERE id = $3 AND user_id = $4")
        .bind(&pos_update.position)
        .bind(&pos_update.size)
        .bind(instance_id)
        .bind(user_id)
        .execute(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    }

    Ok(Json(serde_json::json!({
        "message": "Dashboard layout updated successfully",
        "updated_widgets": payload.widget_positions.len()
    })))
}

/// POST /api/v1/analytics/dashboard/reset - Reset dashboard to default
pub async fn reset_dashboard(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;
    let user_id: Uuid = auth.user_id.parse().map_err(|_| StatusCode::BAD_REQUEST)?;

    // Remove all custom widgets
    sqlx::query("DELETE FROM user_dashboard_widgets WHERE user_id = $1 AND tenant_id = $2")
        .bind(user_id)
        .bind(tenant_id)
        .execute(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    // Reset layout
    sqlx::query(
        r#"UPDATE user_dashboards 
           SET layout_config = '{"columns": 12, "row_height": 80}'::jsonb, 
               updated_at = NOW()
           WHERE user_id = $1 AND tenant_id = $2"#,
    )
    .bind(user_id)
    .bind(tenant_id)
    .execute(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(serde_json::json!({
        "message": "Dashboard reset to default state"
    })))
}

// =============================================================================
// KPIs (Key Performance Indicators)
// =============================================================================

#[derive(Debug, Serialize, Deserialize, FromRow)]
pub struct KpiDefinition {
    pub id: Uuid,
    pub tenant_id: Option<Uuid>,
    pub name: String,
    pub description: Option<String>,
    pub category: String,
    pub data_source: String,
    pub calculation_method: String,
    pub config: serde_json::Value,
    pub target_value: Option<f64>,
    pub unit: Option<String>,
    pub is_system: bool,
    pub icon: Option<String>,
}

#[derive(Debug, Serialize, Deserialize, FromRow)]
pub struct KpiValue {
    pub kpi_id: Uuid,
    pub kpi_name: String,
    pub value: f64,
    pub previous_value: Option<f64>,
    pub change_percentage: Option<f64>,
    pub unit: Option<String>,
    pub calculated_at: NaiveDateTime,
    pub period_start: Option<NaiveDate>,
    pub period_end: Option<NaiveDate>,
}

#[derive(Debug, Deserialize)]
pub struct KpiQuery {
    pub category: Option<String>,
    pub date_from: Option<String>,
    pub date_to: Option<String>,
}

/// GET /api/v1/analytics/kpis/definitions - List KPI definitions
pub async fn list_kpi_definitions(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Query(query): Query<KpiQuery>,
) -> Result<Json<Vec<KpiDefinition>>, StatusCode> {
    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let kpis = if let Some(category) = query.category {
        sqlx::query_as::<_, KpiDefinition>("SELECT * FROM kpi_definitions 
             WHERE (tenant_id = $1 OR tenant_id IS NULL) AND category = $2
             ORDER BY name")
        .bind(tenant_id)
        .bind(category)
        .fetch_all(&state.db)
        .await
    } else {
        sqlx::query_as::<_, KpiDefinition>("SELECT * FROM kpi_definitions 
             WHERE tenant_id = $1 OR tenant_id IS NULL
             ORDER BY name")
        .bind(tenant_id)
        .fetch_all(&state.db)
        .await
    }
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(kpis))
}

/// GET /api/v1/analytics/kpis/values - Get current KPI values
pub async fn get_kpi_values(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Query(query): Query<KpiQuery>,
) -> Result<Json<Vec<KpiValue>>, StatusCode> {
    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    // Build date filter
    let date_from = query
        .date_from
        .as_ref()
        .and_then(|d| NaiveDate::parse_from_str(d, "%Y-%m-%d").ok());
    let date_to = query
        .date_to
        .as_ref()
        .and_then(|d| NaiveDate::parse_from_str(d, "%Y-%m-%d").ok());

    let kpis = if date_from.is_some() && date_to.is_some() {
        sqlx::query_as::<_, KpiValue>(r#"SELECT k.id as kpi_id, k.name as kpi_name, 
                      kv.value, kv.previous_value, kv.change_percentage,
                      k.unit, kv.calculated_at, kv.period_start, kv.period_end
               FROM kpi_definitions k
               LEFT JOIN kpi_values kv ON k.id = kv.kpi_id 
                   AND kv.tenant_id = $1
                   AND kv.period_start >= $2 AND kv.period_end <= $3
               WHERE (k.tenant_id = $1 OR k.tenant_id IS NULL)
               ORDER BY k.category, k.name"#)
        .bind(tenant_id)
        .bind(date_from)
        .bind(date_to)
        .fetch_all(&state.db)
        .await
    } else {
        // Get latest values
        sqlx::query_as::<_, KpiValue>(r#"SELECT DISTINCT ON (k.id) 
                      k.id as kpi_id, k.name as kpi_name,
                      kv.value, kv.previous_value, kv.change_percentage,
                      k.unit, kv.calculated_at, kv.period_start, kv.period_end
               FROM kpi_definitions k
               LEFT JOIN kpi_values kv ON k.id = kv.kpi_id AND kv.tenant_id = $1
               WHERE (k.tenant_id = $1 OR k.tenant_id IS NULL)
               ORDER BY k.id, kv.calculated_at DESC"#)
        .bind(tenant_id)
        .fetch_all(&state.db)
        .await
    }
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(kpis))
}

#[derive(Debug, Deserialize)]
pub struct CalculateKpiRequest {
    pub kpi_ids: Vec<String>,
    pub date_from: String,
    pub date_to: String,
}

/// POST /api/v1/analytics/kpis/calculate - Calculate KPIs for period
pub async fn calculate_kpis(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(payload): Json<CalculateKpiRequest>,
) -> Result<Json<Vec<KpiValue>>, StatusCode> {
    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let date_from = NaiveDate::parse_from_str(&payload.date_from, "%Y-%m-%d")
        .map_err(|_| StatusCode::BAD_REQUEST)?;
    let date_to = NaiveDate::parse_from_str(&payload.date_to, "%Y-%m-%d")
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let mut results = Vec::new();

    for kpi_id_str in &payload.kpi_ids {
        let kpi_id: Uuid = kpi_id_str.parse().map_err(|_| StatusCode::BAD_REQUEST)?;

        // Get KPI definition
        let kpi: KpiDefinition = sqlx::query_as("SELECT * FROM kpi_definitions WHERE id = $1")
            .bind(kpi_id)
            .fetch_optional(&state.db)
            .await
            .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
            .ok_or(StatusCode::NOT_FOUND)?;

        // Calculate value based on KPI type (simplified)
        let calculated_value: f64 = match kpi.calculation_method.as_str() {
            "count" => {
                sqlx::query_scalar::<_, i64>("SELECT COUNT(*) FROM students WHERE tenant_id = $1")
                    .bind(tenant_id)
                    .fetch_one(&state.db)
                    .await
                    .map(|v| v as f64)
                    .unwrap_or(0.0)
            }
            "sum" => sqlx::query_scalar::<_, f64>(
                "SELECT COALESCE(SUM(total), 0) FROM saas_invoices WHERE school_id = $1",
            )
            .bind(tenant_id)
            .fetch_one(&state.db)
            .await
            .unwrap_or(0.0),
            "average" => sqlx::query_scalar::<_, f64>(
                "SELECT COALESCE(AVG(total), 0) FROM saas_invoices WHERE school_id = $1",
            )
            .bind(tenant_id)
            .fetch_one(&state.db)
            .await
            .unwrap_or(0.0),
            _ => 0.0,
        };

        // Store calculated value
        sqlx::query(r#"INSERT INTO kpi_values 
               (id, kpi_id, tenant_id, value, calculated_at, period_start, period_end)
               VALUES ($1, $2, $3, $4, NOW(), $5, $6)
               ON CONFLICT (kpi_id, tenant_id, period_start, period_end)
               DO UPDATE SET value = $4, calculated_at = NOW()"#)
        .bind(Uuid::new_v4())
        .bind(kpi_id)
        .bind(tenant_id)
        .bind(calculated_value)
        .bind(date_from)
        .bind(date_to)
        .execute(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

        results.push(KpiValue {
            kpi_id,
            kpi_name: kpi.name,
            value: calculated_value,
            previous_value: None,
            change_percentage: None,
            unit: kpi.unit,
            calculated_at: Utc::now().naive_utc(),
            period_start: Some(date_from),
            period_end: Some(date_to),
        });
    }

    Ok(Json(results))
}

// =============================================================================
// Analytics Snapshots
// =============================================================================

#[derive(Debug, Serialize, Deserialize, FromRow)]
pub struct AnalyticsSnapshot {
    pub id: Uuid,
    pub tenant_id: Uuid,
    pub name: String,
    pub description: Option<String>,
    pub snapshot_type: String,
    pub data: serde_json::Value,
    pub metrics_summary: serde_json::Value,
    pub created_by: Uuid,
    pub created_at: NaiveDateTime,
    pub period_start: Option<NaiveDate>,
    pub period_end: Option<NaiveDate>,
}

#[derive(Debug, Deserialize, Validate)]
pub struct CreateSnapshotRequest {
    #[validate(length(min = 1, max = 200))]
    pub name: String,
    pub description: Option<String>,
    #[validate(length(min = 1))]
    pub snapshot_type: String,
    pub period_start: Option<String>,
    pub period_end: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct SnapshotQuery {
    pub snapshot_type: Option<String>,
    pub date_from: Option<String>,
}

/// POST /api/v1/analytics/snapshots - Create analytics snapshot
pub async fn create_snapshot(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(payload): Json<CreateSnapshotRequest>,
) -> Result<(StatusCode, Json<AnalyticsSnapshot>), StatusCode> {
    payload.validate().map_err(|_| StatusCode::BAD_REQUEST)?;

    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;
    let user_id: Uuid = auth.user_id.parse().map_err(|_| StatusCode::BAD_REQUEST)?;

    let period_start = payload
        .period_start
        .as_ref()
        .and_then(|d| NaiveDate::parse_from_str(d, "%Y-%m-%d").ok());
    let period_end = payload
        .period_end
        .as_ref()
        .and_then(|d| NaiveDate::parse_from_str(d, "%Y-%m-%d").ok());

    // Collect snapshot data based on type
    let snapshot_data = match payload.snapshot_type.as_str() {
        "enrollment" => {
            let enrollment = sqlx::query_as::<_, (i64, String)>(
                "SELECT COUNT(*) as count, status FROM students WHERE tenant_id = $1 GROUP BY status",
            )
            .bind(tenant_id)
            .fetch_all(&state.db)
            .await
            .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

            serde_json::json!({
                "total_students": enrollment.iter().map(|(c, _)| c).sum::<i64>(),
                "by_status": enrollment.iter().map(|(c, s)| serde_json::json!({"status": s, "count": c})).collect::<Vec<_>>()
            })
        }
        "finance" => {
            let total_revenue: f64 = sqlx::query_scalar(
                "SELECT COALESCE(SUM(total), 0) FROM saas_invoices WHERE school_id = $1",
            )
            .bind(tenant_id)
            .fetch_one(&state.db)
            .await
            .unwrap_or(0.0);

            let total_collected: f64 = sqlx::query_scalar(
                "SELECT COALESCE(SUM(amount), 0) FROM payments WHERE tenant_id = $1",
            )
            .bind(tenant_id)
            .fetch_one(&state.db)
            .await
            .unwrap_or(0.0);

            serde_json::json!({
                "total_revenue": total_revenue,
                "total_collected": total_collected,
                "outstanding": total_revenue - total_collected
            })
        }
        _ => serde_json::json!({}),
    };

    let metrics_summary = serde_json::json!({
        "data_points": snapshot_data.as_object().map(|o| o.len()).unwrap_or(0),
        "generated_at": Utc::now().to_rfc3339()
    });

    let snapshot = sqlx::query_as::<_, AnalyticsSnapshot>(r#"INSERT INTO analytics_snapshots 
           (id, tenant_id, name, description, snapshot_type, data, metrics_summary,
            created_by, created_at, period_start, period_end)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW(), $9, $10)
           RETURNING *"#)
    .bind(Uuid::new_v4())
    .bind(tenant_id)
    .bind(&payload.name)
    .bind(&payload.description)
    .bind(&payload.snapshot_type)
    .bind(&snapshot_data)
    .bind(&metrics_summary)
    .bind(user_id)
    .bind(period_start)
    .bind(period_end)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok((StatusCode::CREATED, Json(snapshot)))
}

/// GET /api/v1/analytics/snapshots - List analytics snapshots
pub async fn list_snapshots(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Query(query): Query<SnapshotQuery>,
) -> Result<Json<Vec<AnalyticsSnapshot>>, StatusCode> {
    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let snapshots = if let Some(snapshot_type) = query.snapshot_type {
        sqlx::query_as::<_, AnalyticsSnapshot>("SELECT * FROM analytics_snapshots 
             WHERE tenant_id = $1 AND snapshot_type = $2
             ORDER BY created_at DESC LIMIT 100")
        .bind(tenant_id)
        .bind(snapshot_type)
        .fetch_all(&state.db)
        .await
    } else {
        sqlx::query_as::<_, AnalyticsSnapshot>("SELECT * FROM analytics_snapshots 
             WHERE tenant_id = $1
             ORDER BY created_at DESC LIMIT 100")
        .bind(tenant_id)
        .fetch_all(&state.db)
        .await
    }
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(snapshots))
}

#[derive(Debug, Deserialize)]
pub struct CompareSnapshotsRequest {
    pub snapshot_id_1: String,
    pub snapshot_id_2: String,
}

/// POST /api/v1/analytics/snapshots/compare - Compare two snapshots
pub async fn compare_snapshots(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(payload): Json<CompareSnapshotsRequest>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;
    let snapshot_id_1: Uuid = payload
        .snapshot_id_1
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;
    let snapshot_id_2: Uuid = payload
        .snapshot_id_2
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    // Fetch both snapshots
    let snapshot1: AnalyticsSnapshot =
        sqlx::query_as("SELECT * FROM analytics_snapshots WHERE id = $1 AND tenant_id = $2")
            .bind(snapshot_id_1)
            .bind(tenant_id)
            .fetch_optional(&state.db)
            .await
            .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
            .ok_or(StatusCode::NOT_FOUND)?;

    let snapshot2: AnalyticsSnapshot =
        sqlx::query_as("SELECT * FROM analytics_snapshots WHERE id = $1 AND tenant_id = $2")
            .bind(snapshot_id_2)
            .bind(tenant_id)
            .fetch_optional(&state.db)
            .await
            .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
            .ok_or(StatusCode::NOT_FOUND)?;

    // Generate comparison
    let comparison = serde_json::json!({
        "snapshot_1": {
            "id": snapshot1.id,
            "name": snapshot1.name,
            "created_at": snapshot1.created_at,
            "type": snapshot1.snapshot_type
        },
        "snapshot_2": {
            "id": snapshot2.id,
            "name": snapshot2.name,
            "created_at": snapshot2.created_at,
            "type": snapshot2.snapshot_type
        },
        "comparison": {
            "type": snapshot1.snapshot_type,
            "differences": [],
            "summary": {
                "time_delta_days": (snapshot2.created_at - snapshot1.created_at).num_days()
            }
        }
    });

    Ok(Json(comparison))
}

// =============================================================================
// Additional Utility Handlers
// =============================================================================

/// GET /api/v1/analytics/categories - Get analytics categories
pub async fn list_analytics_categories(
    Extension(_auth): Extension<AuthUser>,
) -> Result<Json<Vec<serde_json::Value>>, StatusCode> {
    let categories = vec![
        serde_json::json!({"id": "academic", "name": "Academic", "icon": "book"}),
        serde_json::json!({"id": "finance", "name": "Finance", "icon": "dollar-sign"}),
        serde_json::json!({"id": "attendance", "name": "Attendance", "icon": "calendar"}),
        serde_json::json!({"id": "enrollment", "name": "Enrollment", "icon": "users"}),
        serde_json::json!({"id": "examination", "name": "Examination", "icon": "file-text"}),
        serde_json::json!({"id": "library", "name": "Library", "icon": "book-open"}),
        serde_json::json!({"id": "transport", "name": "Transport", "icon": "bus"}),
        serde_json::json!({"id": "health", "name": "Health", "icon": "heart"}),
    ];

    Ok(Json(categories))
}

/// GET /api/v1/analytics/export-formats - Get available export formats
pub async fn list_export_formats(
    Extension(_auth): Extension<AuthUser>,
) -> Result<Json<Vec<serde_json::Value>>, StatusCode> {
    let formats = vec![
        serde_json::json!({"id": "pdf", "name": "PDF", "mime_type": "application/pdf", "extension": "pdf"}),
        serde_json::json!({"id": "excel", "name": "Excel", "mime_type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "extension": "xlsx"}),
        serde_json::json!({"id": "csv", "name": "CSV", "mime_type": "text/csv", "extension": "csv"}),
        serde_json::json!({"id": "json", "name": "JSON", "mime_type": "application/json", "extension": "json"}),
        serde_json::json!({"id": "html", "name": "HTML", "mime_type": "text/html", "extension": "html"}),
    ];

    Ok(Json(formats))
}

/// GET /api/v1/analytics/quick-stats - Get quick overview statistics
pub async fn get_quick_stats(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let total_students: i64 = sqlx::query_scalar(
        "SELECT COUNT(*) FROM students WHERE tenant_id = $1 AND status = 'active'",
    )
    .bind(tenant_id)
    .fetch_one(&state.db)
    .await
    .unwrap_or(0);

    let total_staff: i64 =
        sqlx::query_scalar("SELECT COUNT(*) FROM staff WHERE tenant_id = $1 AND status = 'active'")
            .bind(tenant_id)
            .fetch_one(&state.db)
            .await
            .unwrap_or(0);

    let today_attendance: f64 = sqlx::query_scalar(
        r#"SELECT COALESCE(AVG(CASE WHEN status = 'present' THEN 100.0 ELSE 0.0 END), 0) 
           FROM attendance WHERE tenant_id = $1 AND date = CURRENT_DATE"#,
    )
    .bind(tenant_id)
    .fetch_one(&state.db)
    .await
    .unwrap_or(0.0);

    let pending_invoices: f64 = sqlx::query_scalar(
        "SELECT COALESCE(SUM(total), 0) FROM saas_invoices WHERE school_id = $1 AND status = 'unpaid'",
    )
    .bind(tenant_id)
    .fetch_one(&state.db)
    .await
    .unwrap_or(0.0);

    Ok(Json(serde_json::json!({
        "students": {
            "total": total_students,
            "change": 0
        },
        "staff": {
            "total": total_staff,
            "change": 0
        },
        "attendance": {
            "today_percentage": today_attendance.round(),
            "status": if today_attendance > 90.0 { "good" } else if today_attendance > 75.0 { "warning" } else { "critical" }
        },
        "finance": {
            "pending_revenue": pending_invoices,
            "currency": "USD"
        }
    })))
}

/// DELETE /api/v1/analytics/dashboard/widgets/:id - Remove widget from dashboard
pub async fn remove_dashboard_widget(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
) -> Result<StatusCode, StatusCode> {
    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;
    let user_id: Uuid = auth.user_id.parse().map_err(|_| StatusCode::BAD_REQUEST)?;

    let result = sqlx::query("DELETE FROM user_dashboard_widgets WHERE id = $1 AND user_id = $2 AND tenant_id = $3")
    .bind(id)
    .bind(user_id)
    .bind(tenant_id)
    .execute(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    if result.rows_affected() == 0 {
        return Err(StatusCode::NOT_FOUND);
    }

    Ok(StatusCode::NO_CONTENT)
}

/// GET /api/v1/analytics/reports/:id/status - Check report generation status
pub async fn get_report_status(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
) -> Result<Json<serde_json::Value>, StatusCode> {
    let tenant_id: Uuid = auth
        .tenant_id
        .parse()
        .map_err(|_| StatusCode::BAD_REQUEST)?;

    let report: SavedReport =
        sqlx::query_as("SELECT * FROM saved_reports WHERE id = $1 AND tenant_id = $2")
            .bind(id)
            .bind(tenant_id)
            .fetch_optional(&state.db)
            .await
            .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
            .ok_or(StatusCode::NOT_FOUND)?;

    Ok(Json(serde_json::json!({
        "report_id": report.id,
        "status": report.status,
        "progress": if report.status == "completed" { 100 } else if report.status == "processing" { 50 } else { 0 },
        "generated_at": report.generated_at,
        "file_size": report.file_size
    })))
}
