//! Report Builder - Visual/JSON-based custom report builder
//!
//! This module provides a visual/JSON-based report builder that allows users
//! to create custom reports without SQL knowledge. It includes:
//! - Report Builder Meta APIs (available tables, columns, preview)
//! - Custom Report CRUD operations
//! - Report Execution with SQL generation
//! - Scheduled Reports

use axum::{
    extract::{Path, Query, State},
    http::StatusCode,
    Extension, Json,
};
use chrono::{DateTime, Utc};
use serde::{Deserialize, Serialize};
use serde_json::Value;
use sqlx::FromRow;
use std::sync::Arc;
use uuid::Uuid;

use crate::middleware::auth::AuthUser;
use crate::AppState;

// ============================================================================
// Models - Report Definition
// ============================================================================

/// Main Custom Report Definition
#[derive(Debug, Clone, Serialize, FromRow)]
pub struct CustomReport {
    pub id: Uuid,
    pub school_id: Uuid,
    pub name: String,
    pub description: Option<String>,
    pub category: String,
    pub query_config: Value,
    pub filters: Value,
    pub columns: Value,
    pub sorting: Value,
    pub aggregations: Value,
    pub chart_config: Option<Value>,
    pub created_by: Uuid,
    pub is_shared: bool,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

impl<'de> Deserialize<'de> for CustomReport {
    fn deserialize<D>(deserializer: D) -> Result<Self, D::Error>
    where
        D: serde::Deserializer<'de>,
    {
        #[derive(Deserialize)]
        struct CustomReportHelper {
            id: Uuid,
            school_id: Uuid,
            name: String,
            description: Option<String>,
            category: String,
            query_config: Value,
            filters: Value,
            columns: Value,
            sorting: Value,
            aggregations: Value,
            chart_config: Option<Value>,
            created_by: Uuid,
            is_shared: bool,
            created_at: DateTime<Utc>,
            updated_at: DateTime<Utc>,
        }

        let helper = CustomReportHelper::deserialize(deserializer)?;
        Ok(CustomReport {
            id: helper.id,
            school_id: helper.school_id,
            name: helper.name,
            description: helper.description,
            category: helper.category,
            query_config: helper.query_config,
            filters: helper.filters,
            columns: helper.columns,
            sorting: helper.sorting,
            aggregations: helper.aggregations,
            chart_config: helper.chart_config,
            created_by: helper.created_by,
            is_shared: helper.is_shared,
            created_at: helper.created_at,
            updated_at: helper.updated_at,
        })
    }
}

/// Query Configuration for Report
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ReportQueryConfig {
    pub primary_table: String,
    pub joins: Vec<TableJoin>,
    pub conditions: Vec<Condition>,
}

/// Table Join Definition
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct TableJoin {
    pub join_type: String, // 'inner', 'left', 'right'
    pub table: String,
    pub on_condition: String,
    pub alias: Option<String>,
}

/// Condition for WHERE clause
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Condition {
    pub column: String,
    pub operator: String,
    pub value: Option<Value>,
}

/// Report Column Definition
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ReportColumn {
    pub id: String,
    pub table: String,
    pub column: String,
    pub alias: String,
    pub display_name: String,
    pub data_type: String, // 'text', 'number', 'date', 'currency', 'percentage'
    pub format: Option<String>,
    pub is_visible: bool,
    pub width: Option<i32>,
}

/// Report Filter Definition
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ReportFilter {
    pub column: String,
    pub operator: String, // 'eq', 'ne', 'gt', 'lt', 'gte', 'lte', 'like', 'in', 'between', 'is_null'
    pub value: Option<Value>,
    pub value_to: Option<Value>, // for between
    pub logical_operator: String, // 'and', 'or'
}

/// Report Sort Definition
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ReportSort {
    pub column: String,
    pub direction: String, // 'asc', 'desc'
    pub priority: i32,
}

/// Report Aggregation Definition
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ReportAggregation {
    #[serde(rename = "type")]
    pub type_: String, // 'sum', 'avg', 'count', 'min', 'max', 'group_by'
    pub column: String,
    pub alias: String,
    pub display_name: String,
}

/// Chart Configuration
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ChartConfig {
    pub chart_type: String, // 'bar', 'line', 'pie', 'doughnut', 'table'
    pub x_axis_column: String,
    pub y_axis_column: String,
    pub group_by: Option<String>,
    pub title: String,
    pub show_legend: bool,
}

// ============================================================================
// Models - Available Schema
// ============================================================================

/// Available Table for Report Builder
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AvailableTable {
    pub name: String,
    pub display_name: String,
    pub columns: Vec<AvailableColumn>,
    pub relationships: Vec<TableRelationship>,
}

/// Available Column Definition
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AvailableColumn {
    pub name: String,
    pub display_name: String,
    pub data_type: String,
    pub is_filterable: bool,
    pub is_sortable: bool,
    pub is_aggregateable: bool,
}

/// Table Relationship Definition
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct TableRelationship {
    pub table: String,
    pub display_name: String,
    #[serde(rename = "type")]
    pub type_: String, // 'one_to_many', 'many_to_one', 'many_to_many'
    pub foreign_key: String,
    pub target_key: String,
}

// ============================================================================
// Models - Scheduled Reports
// ============================================================================

/// Scheduled Report Definition
#[derive(Debug, Clone, Serialize, FromRow)]
pub struct ScheduledReport {
    pub id: Uuid,
    pub report_id: Uuid,
    pub school_id: Uuid,
    pub name: String,
    pub frequency: String,
    pub day_of_week: Option<i32>,
    pub day_of_month: Option<i32>,
    pub time_of_day: String,
    #[sqlx(default)]
    pub email_recipients: Vec<String>,
    pub export_format: String,
    pub include_chart: bool,
    pub is_active: bool,
    pub created_by: Uuid,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
    pub last_run_at: Option<DateTime<Utc>>,
    pub next_run_at: Option<DateTime<Utc>>,
}

impl<'de> Deserialize<'de> for ScheduledReport {
    fn deserialize<D>(deserializer: D) -> Result<Self, D::Error>
    where
        D: serde::Deserializer<'de>,
    {
        #[derive(Deserialize)]
        struct ScheduledReportHelper {
            id: Uuid,
            report_id: Uuid,
            school_id: Uuid,
            name: String,
            frequency: String,
            day_of_week: Option<i32>,
            day_of_month: Option<i32>,
            time_of_day: String,
            #[serde(default)]
            email_recipients: Vec<String>,
            export_format: String,
            include_chart: bool,
            is_active: bool,
            created_by: Uuid,
            created_at: DateTime<Utc>,
            updated_at: DateTime<Utc>,
            last_run_at: Option<DateTime<Utc>>,
            next_run_at: Option<DateTime<Utc>>,
        }

        let helper = ScheduledReportHelper::deserialize(deserializer)?;
        Ok(ScheduledReport {
            id: helper.id,
            report_id: helper.report_id,
            school_id: helper.school_id,
            name: helper.name,
            frequency: helper.frequency,
            day_of_week: helper.day_of_week,
            day_of_month: helper.day_of_month,
            time_of_day: helper.time_of_day,
            email_recipients: helper.email_recipients,
            export_format: helper.export_format,
            include_chart: helper.include_chart,
            is_active: helper.is_active,
            created_by: helper.created_by,
            created_at: helper.created_at,
            updated_at: helper.updated_at,
            last_run_at: helper.last_run_at,
            next_run_at: helper.next_run_at,
        })
    }
}

// ============================================================================
// Request/Response Types
// ============================================================================

#[derive(Debug, Clone, Deserialize)]
pub struct CreateReportRequest {
    pub name: String,
    pub description: Option<String>,
    pub category: String,
    pub query_config: ReportQueryConfig,
    pub filters: Option<Vec<ReportFilter>>,
    pub columns: Vec<ReportColumn>,
    pub sorting: Option<Vec<ReportSort>>,
    pub aggregations: Option<Vec<ReportAggregation>>,
    pub chart_config: Option<ChartConfig>,
    pub is_shared: Option<bool>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct UpdateReportRequest {
    pub name: Option<String>,
    pub description: Option<String>,
    pub category: Option<String>,
    pub query_config: Option<ReportQueryConfig>,
    pub filters: Option<Vec<ReportFilter>>,
    pub columns: Option<Vec<ReportColumn>>,
    pub sorting: Option<Vec<ReportSort>>,
    pub aggregations: Option<Vec<ReportAggregation>>,
    pub chart_config: Option<ChartConfig>,
    pub is_shared: Option<bool>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct PreviewQueryRequest {
    pub query_config: ReportQueryConfig,
    pub filters: Option<Vec<ReportFilter>>,
    pub columns: Vec<ReportColumn>,
    pub sorting: Option<Vec<ReportSort>>,
    pub aggregations: Option<Vec<ReportAggregation>>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct ExecuteReportRequest {
    pub filters: Option<Vec<ReportFilter>>,
    pub page: Option<i32>,
    pub limit: Option<i32>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct ScheduleReportRequest {
    pub name: String,
    pub frequency: String,
    pub day_of_week: Option<i32>,
    pub day_of_month: Option<i32>,
    pub time_of_day: String,
    pub email_recipients: Vec<String>,
    pub export_format: String,
    pub include_chart: Option<bool>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct UpdateScheduleRequest {
    pub name: Option<String>,
    pub frequency: Option<String>,
    pub day_of_week: Option<i32>,
    pub day_of_month: Option<i32>,
    pub time_of_day: Option<String>,
    pub email_recipients: Option<Vec<String>>,
    pub export_format: Option<String>,
    pub include_chart: Option<bool>,
    pub is_active: Option<bool>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct ListReportsQuery {
    pub category: Option<String>,
    pub search: Option<String>,
    pub page: Option<i32>,
    pub limit: Option<i32>,
}

#[derive(Debug, Clone, Serialize)]
pub struct ReportExecutionResponse {
    pub report_id: Uuid,
    pub report_name: String,
    pub columns: Vec<ReportColumn>,
    pub rows: Vec<Value>,
    pub total_count: i64,
    pub page: i32,
    pub limit: i32,
    pub total_pages: i32,
    pub execution_time_ms: u64,
}

#[derive(Debug, Clone, Serialize)]
pub struct ChartDataResponse {
    pub labels: Vec<String>,
    pub datasets: Vec<ChartDataset>,
}

#[derive(Debug, Clone, Serialize)]
pub struct ChartDataset {
    pub label: String,
    pub data: Vec<Value>,
    pub background_color: Option<Vec<String>>,
}

// ============================================================================
// SQL Query Builder
// ============================================================================

/// Build SQL query from report configuration
fn build_sql_query(
    config: &ReportQueryConfig,
    filters: &[ReportFilter],
    sorting: &[ReportSort],
    aggregations: &[ReportAggregation],
    columns: &[ReportColumn],
    for_count: bool,
    limit: Option<i32>,
    offset: Option<i32>,
) -> Result<String, String> {
    let mut sql_parts = Vec::new();

    // SELECT clause
    if for_count {
        sql_parts.push("SELECT COUNT(*)".to_string());
    } else if !aggregations.is_empty() {
        // Build aggregation query
        let select_cols: Vec<String> = aggregations
            .iter()
            .map(|agg| {
                if agg.type_ == "group_by" {
                    format!("{}", agg.column)
                } else {
                    format!("{}({}) as {}", agg.type_, agg.column, agg.alias)
                }
            })
            .collect();
        sql_parts.push(format!("SELECT {}", select_cols.join(", ")));
    } else {
        // Build regular column query
        let select_cols: Vec<String> = columns
            .iter()
            .filter(|c| c.is_visible)
            .map(|c| format!("{}.{} as {}", c.table, c.column, c.alias))
            .collect();
        sql_parts.push(format!("SELECT {}", select_cols.join(", ")));
    }

    // FROM clause
    sql_parts.push(format!("FROM {}", config.primary_table));

    // JOINs
    for join in &config.joins {
        let join_type = match join.join_type.as_str() {
            "inner" => "INNER JOIN",
            "left" => "LEFT JOIN",
            "right" => "RIGHT JOIN",
            "full" => "FULL OUTER JOIN",
            _ => "LEFT JOIN",
        };
        let table_ref = if let Some(ref alias) = join.alias {
            format!("{} {}", join.table, alias)
        } else {
            join.table.clone()
        };
        sql_parts.push(format!("{} {} ON {}", join_type, table_ref, join.on_condition));
    }

    // WHERE clause
    let mut where_conditions: Vec<String> = Vec::new();

    // Add config conditions
    for condition in &config.conditions {
        if let Some(ref value) = condition.value {
            let val_str = format_sql_value(value);
            where_conditions.push(format!("{} {} {}", condition.column, condition.operator, val_str));
        }
    }

    // Add runtime filters
    for (i, filter) in filters.iter().enumerate() {
        let condition = build_filter_condition(filter)?;
        if i > 0 {
            where_conditions.push(format!("{} {}", filter.logical_operator.to_uppercase(), condition));
        } else {
            where_conditions.push(condition);
        }
    }

    if !where_conditions.is_empty() {
        sql_parts.push(format!("WHERE {}", where_conditions.join(" AND ")));
    }

    // GROUP BY for aggregations
    if !for_count && !aggregations.is_empty() {
        let group_cols: Vec<String> = aggregations
            .iter()
            .filter(|a| a.type_ == "group_by")
            .map(|a| a.column.clone())
            .collect();
        if !group_cols.is_empty() {
            sql_parts.push(format!("GROUP BY {}", group_cols.join(", ")));
        }
    }

    // ORDER BY
    if !for_count && !sorting.is_empty() {
        let mut sorted = sorting.to_vec();
        sorted.sort_by_key(|s| s.priority);
        let order_cols: Vec<String> = sorted
            .iter()
            .map(|s| format!("{} {}", s.column, s.direction.to_uppercase()))
            .collect();
        if !order_cols.is_empty() {
            sql_parts.push(format!("ORDER BY {}", order_cols.join(", ")));
        }
    }

    // LIMIT and OFFSET
    if !for_count {
        if let Some(limit_val) = limit {
            sql_parts.push(format!("LIMIT {}", limit_val));
        }
        if let Some(offset_val) = offset {
            sql_parts.push(format!("OFFSET {}", offset_val));
        }
    }

    Ok(sql_parts.join(" "))
}

/// Build a filter condition string
fn build_filter_condition(filter: &ReportFilter) -> Result<String, String> {
    let op = match filter.operator.as_str() {
        "eq" => "=",
        "ne" => "!=",
        "gt" => ">",
        "lt" => "<",
        "gte" => ">=",
        "lte" => "<=",
        "like" => "LIKE",
        "not_like" => "NOT LIKE",
        "in" => "IN",
        "not_in" => "NOT IN",
        "between" => "BETWEEN",
        "is_null" => {
            return Ok(format!("{} IS NULL", filter.column));
        }
        "is_not_null" => {
            return Ok(format!("{} IS NOT NULL", filter.column));
        }
        _ => "=",
    };

    match filter.operator.as_str() {
        "between" => {
            let from_val = filter
                .value
                .as_ref()
                .ok_or("Missing from value for between")?;
            let to_val = filter
                .value_to
                .as_ref()
                .ok_or("Missing to value for between")?;
            Ok(format!(
                "{} BETWEEN {} AND {}",
                filter.column,
                format_sql_value(from_val),
                format_sql_value(to_val)
            ))
        }
        "in" | "not_in" => {
            let val = filter.value.as_ref().ok_or("Missing value for in")?;
            if let Some(arr) = val.as_array() {
                let values: Vec<String> = arr.iter().map(format_sql_value).collect();
                Ok(format!("{} {} ({})", filter.column, op, values.join(", ")))
            } else {
                Ok(format!("{} {} ({})", filter.column, op, format_sql_value(val)))
            }
        }
        "like" | "not_like" => {
            let val = filter
                .value
                .as_ref()
                .ok_or("Missing value for like")?;
            Ok(format!(
                "{} {} '%{}%'",
                filter.column,
                op,
                escape_sql_string(&val.to_string().trim_matches('"').to_string())
            ))
        }
        _ => {
            let val = filter
                .value
                .as_ref()
                .ok_or("Missing value for comparison")?;
            Ok(format!(
                "{} {} {}",
                filter.column,
                op,
                format_sql_value(val)
            ))
        }
    }
}

/// Format a JSON value for SQL
fn format_sql_value(value: &Value) -> String {
    match value {
        Value::Null => "NULL".to_string(),
        Value::Bool(b) => b.to_string(),
        Value::Number(n) => n.to_string(),
        Value::String(s) => format!("'{}'", escape_sql_string(s)),
        Value::Array(arr) => {
            let values: Vec<String> = arr.iter().map(format_sql_value).collect();
            format!("({})", values.join(", "))
        }
        Value::Object(_) => format!("'{}'", escape_sql_string(&value.to_string())),
    }
}

/// Escape SQL string to prevent injection
fn escape_sql_string(s: &str) -> String {
    s.replace('\\', "\\\\")
        .replace('\'', "''")
        .replace('\n', "\\n")
        .replace('\r', "\\r")
        .replace('\t', "\\t")
}

// ============================================================================
// Available Schema Definitions
// ============================================================================

fn get_available_tables_schema() -> Vec<AvailableTable> {
    vec![
        AvailableTable {
            name: "students".to_string(),
            display_name: "Students".to_string(),
            columns: vec![
                AvailableColumn {
                    name: "id".to_string(),
                    display_name: "ID".to_string(),
                    data_type: "uuid".to_string(),
                    is_filterable: false,
                    is_sortable: true,
                    is_aggregateable: false,
                },
                AvailableColumn {
                    name: "admission_number".to_string(),
                    display_name: "Admission Number".to_string(),
                    data_type: "text".to_string(),
                    is_filterable: true,
                    is_sortable: true,
                    is_aggregateable: false,
                },
                AvailableColumn {
                    name: "roll_number".to_string(),
                    display_name: "Roll Number".to_string(),
                    data_type: "text".to_string(),
                    is_filterable: true,
                    is_sortable: true,
                    is_aggregateable: false,
                },
                AvailableColumn {
                    name: "first_name".to_string(),
                    display_name: "First Name".to_string(),
                    data_type: "text".to_string(),
                    is_filterable: true,
                    is_sortable: true,
                    is_aggregateable: false,
                },
                AvailableColumn {
                    name: "last_name".to_string(),
                    display_name: "Last Name".to_string(),
                    data_type: "text".to_string(),
                    is_filterable: true,
                    is_sortable: true,
                    is_aggregateable: false,
                },
                AvailableColumn {
                    name: "full_name".to_string(),
                    display_name: "Full Name".to_string(),
                    data_type: "text".to_string(),
                    is_filterable: true,
                    is_sortable: true,
                    is_aggregateable: false,
                },
                AvailableColumn {
                    name: "email".to_string(),
                    display_name: "Email".to_string(),
                    data_type: "text".to_string(),
                    is_filterable: true,
                    is_sortable: true,
                    is_aggregateable: false,
                },
                AvailableColumn {
                    name: "phone".to_string(),
                    display_name: "Phone".to_string(),
                    data_type: "text".to_string(),
                    is_filterable: true,
                    is_sortable: true,
                    is_aggregateable: false,
                },
                AvailableColumn {
                    name: "date_of_birth".to_string(),
                    display_name: "Date of Birth".to_string(),
                    data_type: "date".to_string(),
                    is_filterable: true,
                    is_sortable: true,
                    is_aggregateable: false,
                },
                AvailableColumn {
                    name: "gender".to_string(),
                    display_name: "Gender".to_string(),
                    data_type: "text".to_string(),
                    is_filterable: true,
                    is_sortable: true,
                    is_aggregateable: false,
                },
                AvailableColumn {
                    name: "status".to_string(),
                    display_name: "Status".to_string(),
                    data_type: "text".to_string(),
                    is_filterable: true,
                    is_sortable: true,
                    is_aggregateable: false,
                },
                AvailableColumn {
                    name: "admission_date".to_string(),
                    display_name: "Admission Date".to_string(),
                    data_type: "date".to_string(),
                    is_filterable: true,
                    is_sortable: true,
                    is_aggregateable: false,
                },
                AvailableColumn {
                    name: "created_at".to_string(),
                    display_name: "Created At".to_string(),
                    data_type: "datetime".to_string(),
                    is_filterable: true,
                    is_sortable: true,
                    is_aggregateable: false,
                },
            ],
            relationships: vec![
                TableRelationship {
                    table: "classes".to_string(),
                    display_name: "Class".to_string(),
                    type_: "many_to_one".to_string(),
                    foreign_key: "class_id".to_string(),
                    target_key: "id".to_string(),
                },
                TableRelationship {
                    table: "sections".to_string(),
                    display_name: "Section".to_string(),
                    type_: "many_to_one".to_string(),
                    foreign_key: "section_id".to_string(),
                    target_key: "id".to_string(),
                },
                TableRelationship {
                    table: "parents".to_string(),
                    display_name: "Parents".to_string(),
                    type_: "many_to_many".to_string(),
                    foreign_key: "id".to_string(),
                    target_key: "student_parents.student_id".to_string(),
                },
                TableRelationship {
                    table: "fee_invoices".to_string(),
                    display_name: "Fee Invoices".to_string(),
                    type_: "one_to_many".to_string(),
                    foreign_key: "id".to_string(),
                    target_key: "fee_invoices.student_id".to_string(),
                },
                TableRelationship {
                    table: "exam_results".to_string(),
                    display_name: "Exam Results".to_string(),
                    type_: "one_to_many".to_string(),
                    foreign_key: "id".to_string(),
                    target_key: "exam_results.student_id".to_string(),
                },
                TableRelationship {
                    table: "attendance".to_string(),
                    display_name: "Attendance".to_string(),
                    type_: "one_to_many".to_string(),
                    foreign_key: "id".to_string(),
                    target_key: "attendance.student_id".to_string(),
                },
            ],
        },
        AvailableTable {
            name: "fee_invoices".to_string(),
            display_name: "Fee Invoices".to_string(),
            columns: vec![
                AvailableColumn {
                    name: "id".to_string(),
                    display_name: "ID".to_string(),
                    data_type: "uuid".to_string(),
                    is_filterable: false,
                    is_sortable: true,
                    is_aggregateable: false,
                },
                AvailableColumn {
                    name: "invoice_number".to_string(),
                    display_name: "Invoice Number".to_string(),
                    data_type: "text".to_string(),
                    is_filterable: true,
                    is_sortable: true,
                    is_aggregateable: false,
                },
                AvailableColumn {
                    name: "amount".to_string(),
                    display_name: "Amount".to_string(),
                    data_type: "currency".to_string(),
                    is_filterable: true,
                    is_sortable: true,
                    is_aggregateable: true,
                },
                AvailableColumn {
                    name: "paid_amount".to_string(),
                    display_name: "Paid Amount".to_string(),
                    data_type: "currency".to_string(),
                    is_filterable: true,
                    is_sortable: true,
                    is_aggregateable: true,
                },
                AvailableColumn {
                    name: "balance_amount".to_string(),
                    display_name: "Balance".to_string(),
                    data_type: "currency".to_string(),
                    is_filterable: true,
                    is_sortable: true,
                    is_aggregateable: true,
                },
                AvailableColumn {
                    name: "due_date".to_string(),
                    display_name: "Due Date".to_string(),
                    data_type: "date".to_string(),
                    is_filterable: true,
                    is_sortable: true,
                    is_aggregateable: false,
                },
                AvailableColumn {
                    name: "status".to_string(),
                    display_name: "Status".to_string(),
                    data_type: "text".to_string(),
                    is_filterable: true,
                    is_sortable: true,
                    is_aggregateable: false,
                },
                AvailableColumn {
                    name: "created_at".to_string(),
                    display_name: "Created At".to_string(),
                    data_type: "datetime".to_string(),
                    is_filterable: true,
                    is_sortable: true,
                    is_aggregateable: false,
                },
            ],
            relationships: vec![
                TableRelationship {
                    table: "students".to_string(),
                    display_name: "Student".to_string(),
                    type_: "many_to_one".to_string(),
                    foreign_key: "student_id".to_string(),
                    target_key: "id".to_string(),
                },
                TableRelationship {
                    table: "fee_types".to_string(),
                    display_name: "Fee Type".to_string(),
                    type_: "many_to_one".to_string(),
                    foreign_key: "fee_type_id".to_string(),
                    target_key: "id".to_string(),
                },
            ],
        },
        AvailableTable {
            name: "exam_results".to_string(),
            display_name: "Exam Results".to_string(),
            columns: vec![
                AvailableColumn {
                    name: "id".to_string(),
                    display_name: "ID".to_string(),
                    data_type: "uuid".to_string(),
                    is_filterable: false,
                    is_sortable: true,
                    is_aggregateable: false,
                },
                AvailableColumn {
                    name: "marks_obtained".to_string(),
                    display_name: "Marks Obtained".to_string(),
                    data_type: "number".to_string(),
                    is_filterable: true,
                    is_sortable: true,
                    is_aggregateable: true,
                },
                AvailableColumn {
                    name: "max_marks".to_string(),
                    display_name: "Max Marks".to_string(),
                    data_type: "number".to_string(),
                    is_filterable: true,
                    is_sortable: true,
                    is_aggregateable: true,
                },
                AvailableColumn {
                    name: "percentage".to_string(),
                    display_name: "Percentage".to_string(),
                    data_type: "percentage".to_string(),
                    is_filterable: true,
                    is_sortable: true,
                    is_aggregateable: true,
                },
                AvailableColumn {
                    name: "grade".to_string(),
                    display_name: "Grade".to_string(),
                    data_type: "text".to_string(),
                    is_filterable: true,
                    is_sortable: true,
                    is_aggregateable: false,
                },
                AvailableColumn {
                    name: "is_pass".to_string(),
                    display_name: "Pass/Fail".to_string(),
                    data_type: "boolean".to_string(),
                    is_filterable: true,
                    is_sortable: true,
                    is_aggregateable: false,
                },
                AvailableColumn {
                    name: "created_at".to_string(),
                    display_name: "Created At".to_string(),
                    data_type: "datetime".to_string(),
                    is_filterable: true,
                    is_sortable: true,
                    is_aggregateable: false,
                },
            ],
            relationships: vec![
                TableRelationship {
                    table: "students".to_string(),
                    display_name: "Student".to_string(),
                    type_: "many_to_one".to_string(),
                    foreign_key: "student_id".to_string(),
                    target_key: "id".to_string(),
                },
                TableRelationship {
                    table: "exams".to_string(),
                    display_name: "Exam".to_string(),
                    type_: "many_to_one".to_string(),
                    foreign_key: "exam_id".to_string(),
                    target_key: "id".to_string(),
                },
                TableRelationship {
                    table: "subjects".to_string(),
                    display_name: "Subject".to_string(),
                    type_: "many_to_one".to_string(),
                    foreign_key: "subject_id".to_string(),
                    target_key: "id".to_string(),
                },
            ],
        },
        AvailableTable {
            name: "attendance".to_string(),
            display_name: "Attendance".to_string(),
            columns: vec![
                AvailableColumn {
                    name: "id".to_string(),
                    display_name: "ID".to_string(),
                    data_type: "uuid".to_string(),
                    is_filterable: false,
                    is_sortable: true,
                    is_aggregateable: false,
                },
                AvailableColumn {
                    name: "date".to_string(),
                    display_name: "Date".to_string(),
                    data_type: "date".to_string(),
                    is_filterable: true,
                    is_sortable: true,
                    is_aggregateable: false,
                },
                AvailableColumn {
                    name: "status".to_string(),
                    display_name: "Status".to_string(),
                    data_type: "text".to_string(),
                    is_filterable: true,
                    is_sortable: true,
                    is_aggregateable: false,
                },
                AvailableColumn {
                    name: "remarks".to_string(),
                    display_name: "Remarks".to_string(),
                    data_type: "text".to_string(),
                    is_filterable: true,
                    is_sortable: false,
                    is_aggregateable: false,
                },
                AvailableColumn {
                    name: "created_at".to_string(),
                    display_name: "Created At".to_string(),
                    data_type: "datetime".to_string(),
                    is_filterable: true,
                    is_sortable: true,
                    is_aggregateable: false,
                },
            ],
            relationships: vec![
                TableRelationship {
                    table: "students".to_string(),
                    display_name: "Student".to_string(),
                    type_: "many_to_one".to_string(),
                    foreign_key: "student_id".to_string(),
                    target_key: "id".to_string(),
                },
                TableRelationship {
                    table: "classes".to_string(),
                    display_name: "Class".to_string(),
                    type_: "many_to_one".to_string(),
                    foreign_key: "class_id".to_string(),
                    target_key: "id".to_string(),
                },
            ],
        },
        AvailableTable {
            name: "staff".to_string(),
            display_name: "Staff".to_string(),
            columns: vec![
                AvailableColumn {
                    name: "id".to_string(),
                    display_name: "ID".to_string(),
                    data_type: "uuid".to_string(),
                    is_filterable: false,
                    is_sortable: true,
                    is_aggregateable: false,
                },
                AvailableColumn {
                    name: "employee_id".to_string(),
                    display_name: "Employee ID".to_string(),
                    data_type: "text".to_string(),
                    is_filterable: true,
                    is_sortable: true,
                    is_aggregateable: false,
                },
                AvailableColumn {
                    name: "first_name".to_string(),
                    display_name: "First Name".to_string(),
                    data_type: "text".to_string(),
                    is_filterable: true,
                    is_sortable: true,
                    is_aggregateable: false,
                },
                AvailableColumn {
                    name: "last_name".to_string(),
                    display_name: "Last Name".to_string(),
                    data_type: "text".to_string(),
                    is_filterable: true,
                    is_sortable: true,
                    is_aggregateable: false,
                },
                AvailableColumn {
                    name: "email".to_string(),
                    display_name: "Email".to_string(),
                    data_type: "text".to_string(),
                    is_filterable: true,
                    is_sortable: true,
                    is_aggregateable: false,
                },
                AvailableColumn {
                    name: "phone".to_string(),
                    display_name: "Phone".to_string(),
                    data_type: "text".to_string(),
                    is_filterable: true,
                    is_sortable: true,
                    is_aggregateable: false,
                },
                AvailableColumn {
                    name: "joining_date".to_string(),
                    display_name: "Joining Date".to_string(),
                    data_type: "date".to_string(),
                    is_filterable: true,
                    is_sortable: true,
                    is_aggregateable: false,
                },
                AvailableColumn {
                    name: "status".to_string(),
                    display_name: "Status".to_string(),
                    data_type: "text".to_string(),
                    is_filterable: true,
                    is_sortable: true,
                    is_aggregateable: false,
                },
                AvailableColumn {
                    name: "basic_salary".to_string(),
                    display_name: "Basic Salary".to_string(),
                    data_type: "currency".to_string(),
                    is_filterable: true,
                    is_sortable: true,
                    is_aggregateable: true,
                },
            ],
            relationships: vec![
                TableRelationship {
                    table: "departments".to_string(),
                    display_name: "Department".to_string(),
                    type_: "many_to_one".to_string(),
                    foreign_key: "department_id".to_string(),
                    target_key: "id".to_string(),
                },
                TableRelationship {
                    table: "designations".to_string(),
                    display_name: "Designation".to_string(),
                    type_: "many_to_one".to_string(),
                    foreign_key: "designation_id".to_string(),
                    target_key: "id".to_string(),
                },
            ],
        },
    ]
}

// ============================================================================
// Report Builder Meta APIs
// ============================================================================

/// Get available tables for report builder
pub async fn get_available_tables() -> Result<Json<Vec<AvailableTable>>, StatusCode> {
    let tables = get_available_tables_schema();
    Ok(Json(tables))
}

/// Get columns for a specific table
pub async fn get_table_columns(
    Path(table_name): Path<String>,
) -> Result<Json<Vec<AvailableColumn>>, StatusCode> {
    let tables = get_available_tables_schema();

    let table = tables
        .into_iter()
        .find(|t| t.name == table_name)
        .ok_or(StatusCode::NOT_FOUND)?;

    Ok(Json(table.columns))
}

/// Preview query results without saving (limit 10 rows)
pub async fn preview_query(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(req): Json<PreviewQueryRequest>,
) -> Result<Json<ReportExecutionResponse>, StatusCode> {
    let start_time = std::time::Instant::now();

    let filters = req.filters.unwrap_or_default();
    let sorting = req.sorting.unwrap_or_default();
    let aggregations = req.aggregations.unwrap_or_default();

    // Get user_id from auth context for audit
    let _user_id = Uuid::parse_str(&auth.user_id).map_err(|_| StatusCode::BAD_REQUEST)?;

    // Build SQL query
    let sql = build_sql_query(
        &req.query_config,
        &filters,
        &sorting,
        &aggregations,
        &req.columns,
        false,
        Some(10),
        Some(0),
    )
    .map_err(|e| {
        tracing::error!("SQL build error: {}", e);
        StatusCode::BAD_REQUEST
    })?;

    tracing::debug!("Preview SQL: {}", sql);

    // Execute raw query
    let rows: Vec<Value> = sqlx::query_scalar(&sql)
        .fetch_all(&state.db)
        .await
        .map_err(|e| {
            tracing::error!("Query execution error: {}", e);
            StatusCode::INTERNAL_SERVER_ERROR
        })?;

    let total_count = rows.len() as i64;
    let execution_time = start_time.elapsed().as_millis() as u64;

    let response = ReportExecutionResponse {
        report_id: Uuid::new_v4(), // Generate a temporary preview ID
        report_name: "Preview".to_string(),
        columns: req.columns,
        rows,
        total_count,
        page: 1,
        limit: 10,
        total_pages: 1,
        execution_time_ms: execution_time,
    };

    Ok(Json(response))
}

// ============================================================================
// Custom Report CRUD
// ============================================================================

/// List custom reports for user + shared reports
pub async fn list_custom_reports(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Query(params): Query<ListReportsQuery>,
) -> Result<Json<Value>, StatusCode> {
    // Get user_id from auth context
    let user_id = Uuid::parse_str(&auth.user_id).map_err(|_| StatusCode::BAD_REQUEST)?;

    let limit = params.limit.unwrap_or(50);
    let offset = ((params.page.unwrap_or(1) - 1) * limit) as i64;

    let rows = sqlx::query_as::<_, CustomReport>(
        r#"
        SELECT 
            id, school_id, name, description, category,
            query_config,
            filters,
            columns,
            sorting,
            aggregations,
            chart_config,
            created_by, is_shared, created_at, updated_at
        FROM custom_reports
        WHERE created_by = $1 OR is_shared = true
        AND ($2::text IS NULL OR category = $2)
        AND ($3::text IS NULL OR name ILIKE $3)
        ORDER BY updated_at DESC
        LIMIT $4 OFFSET $5
        "#
    )
    .bind(user_id)
    .bind(&params.category)
    .bind(params.search.map(|s| format!("%{}%", s)))
    .bind(limit as i64)
    .bind(offset)
    .fetch_all(&state.db)
    .await
    .map_err(|e| {
        tracing::error!("List reports error: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    Ok(Json(serde_json::json!({
        "reports": rows,
        "total": rows.len(),
        "page": params.page.unwrap_or(1),
        "limit": limit
    })))
}

/// Create a new custom report
pub async fn create_custom_report(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Json(req): Json<CreateReportRequest>,
) -> Result<Json<CustomReport>, StatusCode> {
    // Get user_id and school_id from auth context
    let user_id = Uuid::parse_str(&auth.user_id).map_err(|_| StatusCode::BAD_REQUEST)?;
    let school_id = Uuid::parse_str(&auth.tenant_id).map_err(|_| StatusCode::BAD_REQUEST)?;

    let id = Uuid::new_v4();

    let report = sqlx::query_as::<_, CustomReport>(
        r#"
        INSERT INTO custom_reports (
            id, school_id, name, description, category,
            query_config, filters, columns, sorting, aggregations, chart_config,
            created_by, is_shared, created_at, updated_at
        ) VALUES (
            $1, $2, $3, $4, $5,
            $6, $7, $8, $9, $10, $11,
            $12, $13, NOW(), NOW()
        )
        RETURNING 
            id, school_id, name, description, category,
            query_config,
            filters,
            columns,
            sorting,
            aggregations,
            chart_config,
            created_by, is_shared, created_at, updated_at
        "#
    )
    .bind(id)
    .bind(school_id)
    .bind(&req.name)
    .bind(&req.description)
    .bind(&req.category)
    .bind(serde_json::to_value(&req.query_config).map_err(|_| StatusCode::BAD_REQUEST)?)
    .bind(serde_json::to_value(&req.filters.unwrap_or_default()).map_err(|_| StatusCode::BAD_REQUEST)?)
    .bind(serde_json::to_value(&req.columns).map_err(|_| StatusCode::BAD_REQUEST)?)
    .bind(serde_json::to_value(&req.sorting.unwrap_or_default()).map_err(|_| StatusCode::BAD_REQUEST)?)
    .bind(serde_json::to_value(&req.aggregations.unwrap_or_default()).map_err(|_| StatusCode::BAD_REQUEST)?)
    .bind(req.chart_config.map(|c| serde_json::to_value(c).ok()).flatten())
    .bind(user_id)
    .bind(req.is_shared.unwrap_or(false))
    .fetch_one(&state.db)
    .await
    .map_err(|e| {
        tracing::error!("Create report error: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    Ok(Json(report))
}

/// Get a custom report by ID
pub async fn get_custom_report(
    State(state): State<Arc<AppState>>,
    Path(id): Path<Uuid>,
) -> Result<Json<CustomReport>, StatusCode> {
    let report = sqlx::query_as::<_, CustomReport>(
        r#"
        SELECT 
            id, school_id, name, description, category,
            query_config,
            filters,
            columns,
            sorting,
            aggregations,
            chart_config,
            created_by, is_shared, created_at, updated_at
        FROM custom_reports
        WHERE id = $1
        "#
    )
    .bind(id)
    .fetch_optional(&state.db)
    .await
    .map_err(|e| {
        tracing::error!("Get report error: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?
    .ok_or(StatusCode::NOT_FOUND)?;

    Ok(Json(report))
}

/// Update a custom report
pub async fn update_custom_report(
    State(state): State<Arc<AppState>>,
    Path(id): Path<Uuid>,
    Json(req): Json<UpdateReportRequest>,
) -> Result<Json<CustomReport>, StatusCode> {
    // Fetch existing report
    let existing = sqlx::query_as::<_, CustomReport>(
        r#"
        SELECT 
            id, school_id, name, description, category,
            query_config,
            filters,
            columns,
            sorting,
            aggregations,
            chart_config,
            created_by, is_shared, created_at, updated_at
        FROM custom_reports
        WHERE id = $1
        "#
    )
    .bind(id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    let report = sqlx::query_as::<_, CustomReport>(
        r#"
        UPDATE custom_reports SET
            name = COALESCE($2, name),
            description = COALESCE($3, description),
            category = COALESCE($4, category),
            query_config = COALESCE($5, query_config),
            filters = COALESCE($6, filters),
            columns = COALESCE($7, columns),
            sorting = COALESCE($8, sorting),
            aggregations = COALESCE($9, aggregations),
            chart_config = COALESCE($10, chart_config),
            is_shared = COALESCE($11, is_shared),
            updated_at = NOW()
        WHERE id = $1
        RETURNING 
            id, school_id, name, description, category,
            query_config,
            filters,
            columns,
            sorting,
            aggregations,
            chart_config,
            created_by, is_shared, created_at, updated_at
        "#
    )
    .bind(id)
    .bind(&req.name)
    .bind(&req.description)
    .bind(&req.category)
    .bind(req.query_config.map(|q| serde_json::to_value(q).ok()).flatten().or_else(|| Some(existing.query_config.clone())))
    .bind(req.filters.map(|f| serde_json::to_value(f).ok()).flatten().or_else(|| Some(existing.filters.clone())))
    .bind(req.columns.map(|c| serde_json::to_value(c).ok()).flatten().or_else(|| Some(existing.columns.clone())))
    .bind(req.sorting.map(|s| serde_json::to_value(s).ok()).flatten().or_else(|| Some(existing.sorting.clone())))
    .bind(req.aggregations.map(|a| serde_json::to_value(a).ok()).flatten().or_else(|| Some(existing.aggregations.clone())))
    .bind(req.chart_config.map(|c| serde_json::to_value(c).ok()).flatten().or(existing.chart_config.clone()))
    .bind(req.is_shared)
    .fetch_one(&state.db)
    .await
    .map_err(|e| {
        tracing::error!("Update report error: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    Ok(Json(report))
}

/// Delete a custom report
pub async fn delete_custom_report(
    State(state): State<Arc<AppState>>,
    Path(id): Path<Uuid>,
) -> Result<Json<Value>, StatusCode> {
    let result = sqlx::query("DELETE FROM custom_reports WHERE id = $1")
        .bind(id)
        .execute(&state.db)
        .await
        .map_err(|e| {
            tracing::error!("Delete report error: {}", e);
            StatusCode::INTERNAL_SERVER_ERROR
        })?;

    if result.rows_affected() == 0 {
        return Err(StatusCode::NOT_FOUND);
    }

    Ok(Json(serde_json::json!({
        "message": "Report deleted successfully"
    })))
}

/// Duplicate a custom report
pub async fn duplicate_custom_report(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
) -> Result<Json<CustomReport>, StatusCode> {
    // Get user_id from auth context
    let user_id = Uuid::parse_str(&auth.user_id).map_err(|_| StatusCode::BAD_REQUEST)?;

    // Fetch existing report
    let existing = sqlx::query_as::<_, CustomReport>(
        r#"
        SELECT 
            id, school_id, name, description, category,
            query_config,
            filters,
            columns,
            sorting,
            aggregations,
            chart_config,
            created_by, is_shared, created_at, updated_at
        FROM custom_reports
        WHERE id = $1
        "#
    )
    .bind(id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    let new_id = Uuid::new_v4();
    let new_name = format!("{} (Copy)", existing.name);

    let report = sqlx::query_as::<_, CustomReport>(
        r#"
        INSERT INTO custom_reports (
            id, school_id, name, description, category,
            query_config, filters, columns, sorting, aggregations, chart_config,
            created_by, is_shared, created_at, updated_at
        ) VALUES (
            $1, $2, $3, $4, $5,
            $6, $7, $8, $9, $10, $11,
            $12, $13, NOW(), NOW()
        )
        RETURNING 
            id, school_id, name, description, category,
            query_config,
            filters,
            columns,
            sorting,
            aggregations,
            chart_config,
            created_by, is_shared, created_at, updated_at
        "#
    )
    .bind(new_id)
    .bind(existing.school_id)
    .bind(&new_name)
    .bind(&existing.description)
    .bind(&existing.category)
    .bind(&existing.query_config)
    .bind(&existing.filters)
    .bind(&existing.columns)
    .bind(&existing.sorting)
    .bind(&existing.aggregations)
    .bind(&existing.chart_config)
    .bind(user_id)
    .bind(false)
    .fetch_one(&state.db)
    .await
    .map_err(|e| {
        tracing::error!("Duplicate report error: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    Ok(Json(report))
}

// ============================================================================
// Report Execution
// ============================================================================

/// Execute a custom report
pub async fn execute_report(
    State(state): State<Arc<AppState>>,
    Path(id): Path<Uuid>,
    Json(req): Json<ExecuteReportRequest>,
) -> Result<Json<ReportExecutionResponse>, StatusCode> {
    let start_time = std::time::Instant::now();

    // Fetch report
    let report = sqlx::query_as::<_, CustomReport>(
        r#"
        SELECT 
            id, school_id, name, description, category,
            query_config,
            filters,
            columns,
            sorting,
            aggregations,
            chart_config,
            created_by, is_shared, created_at, updated_at
        FROM custom_reports
        WHERE id = $1
        "#
    )
    .bind(id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    // Parse report configuration
    let query_config: ReportQueryConfig = serde_json::from_value(report.query_config.clone())
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    let base_filters: Vec<ReportFilter> = serde_json::from_value(report.filters.clone())
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    let columns: Vec<ReportColumn> = serde_json::from_value(report.columns.clone())
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    let sorting: Vec<ReportSort> = serde_json::from_value(report.sorting.clone())
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    let aggregations: Vec<ReportAggregation> = serde_json::from_value(report.aggregations.clone())
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    // Merge base filters with runtime filters
    let mut all_filters = base_filters;
    if let Some(runtime_filters) = req.filters {
        all_filters.extend(runtime_filters);
    }

    let limit = req.limit.unwrap_or(100);
    let page = req.page.unwrap_or(1);
    let offset = ((page - 1) * limit) as i32;

    // Build count query for pagination
    let count_sql = build_sql_query(
        &query_config,
        &all_filters,
        &[],
        &[],
        &columns,
        true,
        None,
        None,
    )
    .map_err(|_| StatusCode::BAD_REQUEST)?;

    let total_count: i64 = sqlx::query_scalar(&count_sql)
        .fetch_one(&state.db)
        .await
        .map_err(|e| {
            tracing::error!("Count query error: {}", e);
            StatusCode::INTERNAL_SERVER_ERROR
        })?;

    // Build data query
    let data_sql = build_sql_query(
        &query_config,
        &all_filters,
        &sorting,
        &aggregations,
        &columns,
        false,
        Some(limit),
        Some(offset),
    )
    .map_err(|_| StatusCode::BAD_REQUEST)?;

    tracing::debug!("Execute SQL: {}", data_sql);

    let rows: Vec<Value> = sqlx::query_scalar(&data_sql)
        .fetch_all(&state.db)
        .await
        .map_err(|e| {
            tracing::error!("Data query error: {}", e);
            StatusCode::INTERNAL_SERVER_ERROR
        })?;

    let execution_time = start_time.elapsed().as_millis() as u64;
    let total_pages = ((total_count as f64) / (limit as f64)).ceil() as i32;

    let response = ReportExecutionResponse {
        report_id: id,
        report_name: report.name,
        columns,
        rows,
        total_count,
        page,
        limit,
        total_pages,
        execution_time_ms: execution_time,
    };

    Ok(Json(response))
}

/// Export report to CSV/Excel/PDF
pub async fn export_report(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
    Query(params): Query<std::collections::HashMap<String, String>>,
) -> Result<Json<Value>, StatusCode> {
    // Get user_id and school_id from auth context for audit logging
    let user_id = Uuid::parse_str(&auth.user_id).map_err(|_| StatusCode::BAD_REQUEST)?;
    let school_id = Uuid::parse_str(&auth.tenant_id).map_err(|_| StatusCode::BAD_REQUEST)?;
    
    let format = params.get("format").cloned().unwrap_or_else(|| "csv".to_string());

    // Fetch report
    let report = sqlx::query_as::<_, CustomReport>(
        r#"
        SELECT 
            id, school_id, name, description, category,
            query_config,
            filters,
            columns,
            sorting,
            aggregations,
            chart_config,
            created_by, is_shared, created_at, updated_at
        FROM custom_reports
        WHERE id = $1
        "#
    )
    .bind(id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    // Parse configuration
    let query_config: ReportQueryConfig = serde_json::from_value(report.query_config.clone())
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    let filters: Vec<ReportFilter> = serde_json::from_value(report.filters.clone())
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    let _ = filters; // Used in build_sql_query below, suppress unused warning
    let columns: Vec<ReportColumn> = serde_json::from_value(report.columns.clone())
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    let sorting: Vec<ReportSort> = serde_json::from_value(report.sorting.clone())
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    let aggregations: Vec<ReportAggregation> = serde_json::from_value(report.aggregations.clone())
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    // Build query (no limit for export)
    let sql = build_sql_query(
        &query_config,
        &filters,
        &sorting,
        &aggregations,
        &columns,
        false,
        None,
        None,
    )
    .map_err(|_| StatusCode::BAD_REQUEST)?;

    let rows: Vec<Value> = sqlx::query_scalar(&sql)
        .fetch_all(&state.db)
        .await
        .map_err(|e| {
            tracing::error!("Export query error: {}", e);
            StatusCode::INTERNAL_SERVER_ERROR
        })?;

    // Generate actual export data based on format
    let export_data = match format.as_str() {
        "csv" => generate_csv_export(&columns, &rows),
        "excel" => generate_excel_export(&columns, &rows),
        "pdf" => generate_pdf_export(&report.name, &columns, &rows),
        "json" => Ok(serde_json::to_string(&rows).unwrap_or_default()),
        _ => generate_csv_export(&columns, &rows),
    }.map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    
    // Log export activity
    let export_id = Uuid::new_v4();
    sqlx::query(
        r#"
        INSERT INTO report_exports (
            id, report_id, school_id, exported_by, format, row_count, created_at
        ) VALUES ($1, $2, $3, $4, $5, $6, NOW())
        "#
    )
    .bind(export_id)
    .bind(id)
    .bind(school_id)
    .bind(user_id)
    .bind(&format)
    .bind(rows.len() as i64)
    .execute(&state.db)
    .await
    .ok(); // Don't fail if audit table doesn't exist

    Ok(Json(serde_json::json!({
        "report_id": id,
        "report_name": report.name,
        "format": format,
        "row_count": rows.len(),
        "export_id": export_id,
        "export_url": format!("/api/v1/report-builder/reports/{}/export/download?format={}", id, format),
        "columns": columns.iter().filter(|c| c.is_visible).map(|c| &c.display_name).collect::<Vec<_>>(),
        "data_preview": export_data.chars().take(1000).collect::<String>()
    })))
}

/// Get chart data for report
pub async fn get_report_chart_data(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(id): Path<Uuid>,
) -> Result<Json<ChartDataResponse>, StatusCode> {
    // Get user_id from auth context for audit
    let _user_id = Uuid::parse_str(&auth.user_id).map_err(|_| StatusCode::BAD_REQUEST)?;
    // Fetch report
    let report = sqlx::query_as::<_, CustomReport>(
        r#"
        SELECT 
            id, school_id, name, description, category,
            query_config,
            filters,
            columns,
            sorting,
            aggregations,
            chart_config,
            created_by, is_shared, created_at, updated_at
        FROM custom_reports
        WHERE id = $1
        "#
    )
    .bind(id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    // Check if chart config exists
    let chart_config: ChartConfig = match report.chart_config {
        Some(config) => serde_json::from_value(config).map_err(|_| StatusCode::BAD_REQUEST)?,
        None => return Err(StatusCode::BAD_REQUEST),
    };

    // Parse configuration
    let query_config: ReportQueryConfig = serde_json::from_value(report.query_config.clone())
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    let filters: Vec<ReportFilter> = serde_json::from_value(report.filters.clone())
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    // Build simplified query for chart data
    let sql = format!(
        "SELECT {}, {} FROM {} LIMIT 100",
        chart_config.x_axis_column,
        chart_config.y_axis_column,
        query_config.primary_table
    );

    let rows: Vec<Value> = sqlx::query_scalar(&sql)
        .fetch_all(&state.db)
        .await
        .map_err(|e| {
            tracing::error!("Chart data query error: {}", e);
            StatusCode::INTERNAL_SERVER_ERROR
        })?;

    // Extract labels and data
    let mut labels = Vec::new();
    let mut data = Vec::new();

    for row in &rows {
        if let Some(obj) = row.as_object() {
            if let Some(x_val) = obj.get(&chart_config.x_axis_column) {
                labels.push(x_val.as_str().unwrap_or("").to_string());
            }
            if let Some(y_val) = obj.get(&chart_config.y_axis_column) {
                data.push(y_val.clone());
            }
        }
    }

    let response = ChartDataResponse {
        labels,
        datasets: vec![ChartDataset {
            label: chart_config.title,
            data,
            background_color: None,
        }],
    };

    Ok(Json(response))
}

// ============================================================================
// Scheduled Reports
// ============================================================================

/// Schedule a report for email delivery
pub async fn schedule_report(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Path(report_id): Path<Uuid>,
    Json(req): Json<ScheduleReportRequest>,
) -> Result<Json<ScheduledReport>, StatusCode> {
    // Get user_id and school_id from auth context
    let user_id = Uuid::parse_str(&auth.user_id).map_err(|_| StatusCode::BAD_REQUEST)?;
    let school_id = Uuid::parse_str(&auth.tenant_id).map_err(|_| StatusCode::BAD_REQUEST)?;

    let id = Uuid::new_v4();

    // Calculate next run time based on frequency
    let next_run_at = calculate_next_run(&req.frequency, req.day_of_week, req.day_of_month, &req.time_of_day);

    let schedule = sqlx::query_as::<_, ScheduledReport>(
        r#"
        INSERT INTO scheduled_reports (
            id, report_id, school_id, name, frequency, day_of_week, day_of_month,
            time_of_day, email_recipients, export_format, include_chart,
            is_active, created_by, created_at, updated_at, last_run_at, next_run_at
        ) VALUES (
            $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, true, $12, NOW(), NOW(), NULL, $13
        )
        RETURNING 
            id, report_id, school_id, name, frequency, day_of_week, day_of_month,
            time_of_day, email_recipients,
            export_format, include_chart, is_active, created_by, created_at, updated_at,
            last_run_at, next_run_at
        "#
    )
    .bind(id)
    .bind(report_id)
    .bind(school_id)
    .bind(&req.name)
    .bind(&req.frequency)
    .bind(req.day_of_week)
    .bind(req.day_of_month)
    .bind(&req.time_of_day)
    .bind(&req.email_recipients)
    .bind(&req.export_format)
    .bind(req.include_chart.unwrap_or(false))
    .bind(user_id)
    .bind(next_run_at)
    .fetch_one(&state.db)
    .await
    .map_err(|e| {
        tracing::error!("Schedule report error: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    Ok(Json(schedule))
}

/// List scheduled reports
pub async fn list_scheduled_reports(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
) -> Result<Json<Vec<ScheduledReport>>, StatusCode> {
    // Get school_id from auth context
    let school_id = Uuid::parse_str(&auth.tenant_id).map_err(|_| StatusCode::BAD_REQUEST)?;

    let schedules = sqlx::query_as::<_, ScheduledReport>(
        r#"
        SELECT 
            id, report_id, school_id, name, frequency, day_of_week, day_of_month,
            time_of_day, email_recipients,
            export_format, include_chart, is_active, created_by, created_at, updated_at,
            last_run_at, next_run_at
        FROM scheduled_reports
        WHERE school_id = $1
        ORDER BY created_at DESC
        "#
    )
    .bind(school_id)
    .fetch_all(&state.db)
    .await
    .map_err(|e| {
        tracing::error!("List scheduled reports error: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    Ok(Json(schedules))
}

/// Update a scheduled report
pub async fn update_schedule(
    State(state): State<Arc<AppState>>,
    Path(id): Path<Uuid>,
    Json(req): Json<UpdateScheduleRequest>,
) -> Result<Json<ScheduledReport>, StatusCode> {
    // Fetch existing schedule
    let existing = sqlx::query_as::<_, ScheduledReport>(
        r#"
        SELECT 
            id, report_id, school_id, name, frequency, day_of_week, day_of_month,
            time_of_day, email_recipients,
            export_format, include_chart, is_active, created_by, created_at, updated_at,
            last_run_at, next_run_at
        FROM scheduled_reports
        WHERE id = $1
        "#
    )
    .bind(id)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    let frequency = req.frequency.as_ref().unwrap_or(&existing.frequency);
    let day_of_week = req.day_of_week.or(existing.day_of_week);
    let day_of_month = req.day_of_month.or(existing.day_of_month);
    let time_of_day = req.time_of_day.as_ref().unwrap_or(&existing.time_of_day);

    // Recalculate next run if schedule changed
    let next_run_at = if req.frequency.is_some()
        || req.day_of_week.is_some()
        || req.day_of_month.is_some()
        || req.time_of_day.is_some()
    {
        calculate_next_run(frequency, day_of_week, day_of_month, time_of_day)
    } else {
        existing.next_run_at
    };

    let schedule = sqlx::query_as::<_, ScheduledReport>(
        r#"
        UPDATE scheduled_reports SET
            name = COALESCE($2, name),
            frequency = COALESCE($3, frequency),
            day_of_week = COALESCE($4, day_of_week),
            day_of_month = COALESCE($5, day_of_month),
            time_of_day = COALESCE($6, time_of_day),
            email_recipients = COALESCE($7, email_recipients),
            export_format = COALESCE($8, export_format),
            include_chart = COALESCE($9, include_chart),
            is_active = COALESCE($10, is_active),
            next_run_at = $11,
            updated_at = NOW()
        WHERE id = $1
        RETURNING 
            id, report_id, school_id, name, frequency, day_of_week, day_of_month,
            time_of_day, email_recipients,
            export_format, include_chart, is_active, created_by, created_at, updated_at,
            last_run_at, next_run_at
        "#
    )
    .bind(id)
    .bind(&req.name)
    .bind(&req.frequency)
    .bind(req.day_of_week)
    .bind(req.day_of_month)
    .bind(&req.time_of_day)
    .bind(req.email_recipients.as_ref())
    .bind(&req.export_format)
    .bind(req.include_chart)
    .bind(req.is_active)
    .bind(next_run_at)
    .fetch_one(&state.db)
    .await
    .map_err(|e| {
        tracing::error!("Update schedule error: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    Ok(Json(schedule))
}

/// Delete a scheduled report
pub async fn delete_schedule(
    State(state): State<Arc<AppState>>,
    Path(id): Path<Uuid>,
) -> Result<Json<Value>, StatusCode> {
    let result = sqlx::query("DELETE FROM scheduled_reports WHERE id = $1")
        .bind(id)
        .execute(&state.db)
        .await
        .map_err(|e| {
            tracing::error!("Delete schedule error: {}", e);
            StatusCode::INTERNAL_SERVER_ERROR
        })?;

    if result.rows_affected() == 0 {
        return Err(StatusCode::NOT_FOUND);
    }

    Ok(Json(serde_json::json!({
        "message": "Scheduled report cancelled successfully"
    })))
}

/// Calculate next run time for scheduled report
fn calculate_next_run(
    frequency: &str,
    day_of_week: Option<i32>,
    day_of_month: Option<i32>,
    time_of_day: &str,
) -> Option<DateTime<Utc>> {
    use chrono::{Datelike, Timelike};
    
    let now = Utc::now();

    // Parse time (HH:MM)
    let parts: Vec<&str> = time_of_day.split(':').collect();
    if parts.len() != 2 {
        return None;
    }

    let hour: u32 = parts[0].parse().ok()?;
    let minute: u32 = parts[1].parse().ok()?;
    
    // Get current time components
    let current_hour = now.hour();
    let current_minute = now.minute();
    let current_second = now.second();
    let current_seconds = (current_hour * 3600 + current_minute * 60 + current_second) as i64;
    let target_seconds = (hour * 3600 + minute * 60) as i64;

    let next_run = match frequency {
        "daily" => {
            let mut next = now.date_naive().and_hms_opt(hour, minute, 0)?;
            if current_seconds > target_seconds {
                next = next + chrono::Duration::days(1);
            }
            next
        }
        "weekly" => {
            let target_day = day_of_week.unwrap_or(0) as i64;
            let current_day = now.weekday().num_days_from_sunday() as i64;
            let days_diff = (target_day - current_day + 7) % 7;
            let next = now.date_naive().and_hms_opt(hour, minute, 0)?;
            if days_diff == 0 && current_seconds > target_seconds {
                next + chrono::Duration::weeks(1)
            } else {
                next + chrono::Duration::days(days_diff)
            }
        }
        "monthly" => {
            let target_day = day_of_month.unwrap_or(1).clamp(1, 28) as u32;
            let current_day = now.day();
            let current_month = now.month();
            let current_year = now.year();
            let (year, month) = if target_day <= current_day {
                if current_month == 12 {
                    (current_year + 1, 1)
                } else {
                    (current_year, current_month + 1)
                }
            } else {
                (current_year, current_month)
            };
            chrono::NaiveDate::from_ymd_opt(year, month, target_day)?.and_hms_opt(hour, minute, 0)?
        }
        _ => now.date_naive().and_hms_opt(hour, minute, 0)?,
    };

    Some(DateTime::from_naive_utc_and_offset(next_run, Utc))
}

// ============================================================================
// Export Generation Helpers
// ============================================================================

/// Generate CSV export from report data
fn generate_csv_export(columns: &[ReportColumn], rows: &[Value]) -> Result<String, Box<dyn std::error::Error>> {
    let mut csv = String::new();
    
    // Header row with column names
    let headers: Vec<String> = columns
        .iter()
        .filter(|c| c.is_visible)
        .map(|c| c.display_name.clone())
        .collect();
    csv.push_str(&headers.join(","));
    csv.push('\n');
    
    // Data rows
    for row in rows {
        let row_values: Vec<String> = columns
            .iter()
            .filter(|c| c.is_visible)
            .map(|c| {
                let value = row.get(&c.column)
                    .or_else(|| row.get(&c.alias))
                    .map(|v| format_cell_value(v))
                    .unwrap_or_default();
                escape_csv_field(&value)
            })
            .collect();
        csv.push_str(&row_values.join(","));
        csv.push('\n');
    }
    
    Ok(csv)
}

/// Format a JSON value for CSV export
fn format_cell_value(value: &Value) -> String {
    match value {
        Value::Null => String::new(),
        Value::Bool(b) => b.to_string(),
        Value::Number(n) => n.to_string(),
        Value::String(s) => s.clone(),
        Value::Array(arr) => format!("[{}]", arr.len()),
        Value::Object(_) => "{...}".to_string(),
    }
}

/// Escape a field for CSV export
fn escape_csv_field(value: &str) -> String {
    if value.contains(',') || value.contains('"') || value.contains('\n') {
        format!("\"{}\"", value.replace('"', "\"\""))
    } else {
        value.to_string()
    }
}

/// Generate Excel export (returns CSV with metadata for now)
fn generate_excel_export(columns: &[ReportColumn], rows: &[Value]) -> Result<String, Box<dyn std::error::Error>> {
    // For now, return CSV format with Excel-specific metadata header
    let csv_data = generate_csv_export(columns, rows)?;
    let metadata = serde_json::json!({
        "format": "excel",
        "columns": columns.len(),
        "rows": rows.len(),
        "mime_type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    });
    Ok(format!("# EXCEL_METADATA: {}\n{}", metadata, csv_data))
}

/// Generate PDF export (returns JSON with PDF metadata for now)
fn generate_pdf_export(report_name: &str, columns: &[ReportColumn], rows: &[Value]) -> Result<String, Box<dyn std::error::Error>> {
    let pdf_data = serde_json::json!({
        "format": "pdf",
        "title": report_name,
        "generated_at": Utc::now().to_rfc3339(),
        "columns": columns.iter().filter(|c| c.is_visible).map(|c| &c.display_name).collect::<Vec<_>>(),
        "row_count": rows.len(),
        "mime_type": "application/pdf",
        "note": "PDF generation requires additional library. Data available in JSON format.",
        "data": rows
    });
    Ok(pdf_data.to_string())
}
