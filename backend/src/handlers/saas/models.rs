//! SaaS Handler Models
//!
//! Request/Response models for SaaS handlers

use chrono::{DateTime, Utc};
use serde::{Deserialize, Serialize};
use sqlx::FromRow;
use uuid::Uuid;

// ============================================================================
// Audit Log Models
// ============================================================================

#[derive(Debug, Serialize, Deserialize)]
pub struct AuditLogResponse {
    pub id: String,
    pub timestamp: DateTime<Utc>,
    pub actor: String,
    pub action: String,
    pub tenant: String,
    pub target: String,
    pub ip: String,
    pub detail: String,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct AuditLogDetailResponse {
    pub id: String,
    pub timestamp: DateTime<Utc>,
    pub actor: String,
    pub actor_id: Option<Uuid>,
    pub actor_type: String,
    pub action: String,
    pub entity_type: String,
    pub entity_id: Option<String>,
    pub tenant: String,
    pub tenant_id: Option<Uuid>,
    pub ip_address: Option<String>,
    pub user_agent: Option<String>,
    pub detail: String,
    pub old_values: Option<serde_json::Value>,
    pub new_values: Option<serde_json::Value>,
    pub reason: Option<String>,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct AuditSummaryResponse {
    pub total_logs: i64,
    pub logs_by_action: Vec<ActionCount>,
    pub logs_by_date: Vec<DateCount>,
    pub logs_by_tenant: Vec<TenantCount>,
    pub recent_activity: Vec<AuditLogResponse>,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct ActionCount {
    pub action: String,
    pub count: i64,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct DateCount {
    pub date: String,
    pub count: i64,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct TenantCount {
    pub tenant_id: Option<Uuid>,
    pub tenant_name: String,
    pub count: i64,
}

#[derive(Debug, Deserialize)]
pub struct AuditLogQuery {
    pub page: Option<i32>,
    pub limit: Option<i32>,
    pub action: Option<String>,
    pub entity_type: Option<String>,
    pub tenant_id: Option<Uuid>,
    pub actor: Option<String>,
    pub from_date: Option<DateTime<Utc>>,
    pub to_date: Option<DateTime<Utc>>,
    pub search: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct AuditSummaryQuery {
    pub from_date: Option<DateTime<Utc>>,
    pub to_date: Option<DateTime<Utc>>,
    pub tenant_id: Option<Uuid>,
}

// ============================================================================
// System Health Models
// ============================================================================

#[derive(Debug, Serialize, Deserialize)]
pub struct SystemHealthResponse {
    pub status: String,
    pub timestamp: DateTime<Utc>,
    pub database: DatabaseHealth,
    pub redis: RedisHealth,
    pub api: ApiHealth,
    pub disk: DiskHealth,
    pub errors: ErrorStats,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct DatabaseHealth {
    pub status: String,
    pub active_connections: i32,
    pub idle_connections: i32,
    pub max_connections: i32,
    pub total_connections: i32,
    pub database_size: String,
    pub avg_query_time_ms: f64,
    pub slow_queries_24h: i64,
    pub cache_hit_ratio: String,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct RedisHealth {
    pub status: String,
    pub connected: bool,
    pub latency_ms: Option<i64>,
    pub uptime_seconds: Option<i64>,
    pub memory_used: Option<String>,
    pub total_keys: Option<i64>,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct ApiHealth {
    pub status: String,
    pub requests_per_minute: i64,
    pub avg_response_time_ms: f64,
    pub p95_response_time_ms: f64,
    pub error_rate_1h: f64,
    pub error_rate_24h: f64,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct DiskHealth {
    pub status: String,
    pub total_space: String,
    pub used_space: String,
    pub free_space: String,
    pub usage_percentage: f64,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct ErrorStats {
    pub errors_1h: i64,
    pub errors_24h: i64,
    pub errors_7d: i64,
    pub critical_errors_24h: i64,
    pub recent_errors: Vec<RecentError>,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct RecentError {
    pub id: Uuid,
    pub level: String,
    pub component: String,
    pub message: String,
    pub created_at: DateTime<Utc>,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct SystemMetricsResponse {
    pub labels: Vec<String>,
    pub datasets: Vec<MetricDataset>,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct MetricDataset {
    pub label: String,
    pub data: Vec<f64>,
}

#[derive(Debug, Deserialize)]
pub struct MetricsQuery {
    pub metric: Option<String>, // cpu, memory, db_connections, api_latency, error_rate
    pub hours: Option<i32>,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct ServiceStatus {
    pub name: String,
    pub status: String, // operational, degraded, down
    pub uptime: String,
    pub latency: String,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct IncidentResponse {
    pub id: String,
    pub title: String,
    pub severity: String,
    pub started: DateTime<Utc>,
    pub status: String,
    pub detail: String,
}

// ============================================================================
// Analytics Models
// ============================================================================

#[derive(Debug, Serialize, Deserialize)]
pub struct EnrollmentAnalyticsResponse {
    pub total_students: i64,
    pub total_students_change: f64,
    pub new_enrollments_30d: i64,
    pub withdrawals_30d: i64,
    pub enrollment_trend: Vec<DateValue>,
    pub by_school: Vec<SchoolEnrollment>,
    pub by_grade: Vec<GradeEnrollment>,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct AttendanceAnalyticsResponse {
    pub avg_attendance_rate: f64,
    pub attendance_change: f64,
    pub present_today: i64,
    pub absent_today: i64,
    pub late_today: i64,
    pub attendance_trend: Vec<DateValue>,
    pub by_school: Vec<SchoolAttendance>,
    pub by_class: Vec<ClassAttendance>,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct AssignmentAnalyticsResponse {
    pub total_assignments: i64,
    pub completion_rate: f64,
    pub avg_score: f64,
    pub overdue_assignments: i64,
    pub completion_trend: Vec<DateValue>,
    pub by_school: Vec<SchoolAssignmentStats>,
    pub by_subject: Vec<SubjectAssignmentStats>,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct AcademicAnalyticsResponse {
    pub pass_rate: f64,
    pub pass_rate_change: f64,
    pub avg_gpa: f64,
    pub honor_roll_count: i64,
    pub at_risk_count: i64,
    pub grade_distribution: Vec<GradeDistribution>,
    pub performance_trend: Vec<DateValue>,
    pub by_school: Vec<SchoolAcademicStats>,
    pub by_subject: Vec<SubjectAcademicStats>,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct DateValue {
    pub date: String,
    pub value: f64,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct SchoolEnrollment {
    pub school_id: Uuid,
    pub school_name: String,
    pub student_count: i64,
    pub change_30d: i64,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct GradeEnrollment {
    pub grade: String,
    pub student_count: i64,
    pub percentage: f64,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct SchoolAttendance {
    pub school_id: Uuid,
    pub school_name: String,
    pub attendance_rate: f64,
    pub present_count: i64,
    pub absent_count: i64,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct ClassAttendance {
    pub class_id: Uuid,
    pub class_name: String,
    pub attendance_rate: f64,
    pub student_count: i64,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct SchoolAssignmentStats {
    pub school_id: Uuid,
    pub school_name: String,
    pub total_assignments: i64,
    pub completion_rate: f64,
    pub avg_score: f64,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct SubjectAssignmentStats {
    pub subject_id: Uuid,
    pub subject_name: String,
    pub completion_rate: f64,
    pub avg_score: f64,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct GradeDistribution {
    pub grade: String,
    pub count: i64,
    pub percentage: f64,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct SchoolAcademicStats {
    pub school_id: Uuid,
    pub school_name: String,
    pub pass_rate: f64,
    pub avg_score: f64,
    pub student_count: i64,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct SubjectAcademicStats {
    pub subject_id: Uuid,
    pub subject_name: String,
    pub pass_rate: f64,
    pub avg_score: f64,
}

#[derive(Debug, Deserialize)]
pub struct AnalyticsQuery {
    pub from_date: Option<DateTime<Utc>>,
    pub to_date: Option<DateTime<Utc>>,
    pub tenant_id: Option<Uuid>,
    pub days: Option<i32>,
}
