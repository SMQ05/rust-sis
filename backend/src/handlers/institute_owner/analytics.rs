//! Analytics Dashboards for Institute Owner
//! 
//! Provides comprehensive analytics for institutional insights including
//! financial, academic, staff, and student analytics.

use axum::{
    extract::{Query, State},
    http::StatusCode,
    Extension, Json,
};
use chrono::{NaiveDate, Utc};
use serde::{Deserialize, Serialize};
use sqlx::{FromRow, Row};
use std::sync::Arc;
use tracing::error;
use uuid::Uuid;

use crate::{middleware::auth::AuthUser, AppState};
use crate::models::Decimal;

// =============================================================================
// Dashboard Overview Models
// =============================================================================

/// Financial overview for dashboard
#[derive(Debug, Clone, Serialize)]
pub struct FinancialOverview {
    pub total_revenue: Decimal,
    pub total_expenses: Decimal,
    pub net_income: Decimal,
    pub outstanding_fees: Decimal,
    pub collection_rate: f64,
}

/// Upcoming exam for dashboard
#[derive(Debug, Clone, Serialize, FromRow)]
pub struct UpcomingExam {
    pub id: Uuid,
    pub name: String,
    pub exam_type: String,
    pub start_date: NaiveDate,
    pub end_date: NaiveDate,
    pub total_students: i64,
}

/// Incident for dashboard
#[derive(Debug, Clone, Serialize, FromRow)]
pub struct Incident {
    pub id: Uuid,
    pub incident_type: String,
    pub description: String,
    pub severity: String,
    pub reported_at: Option<chrono::DateTime<Utc>>,
}

/// Attendance overview for dashboard
#[derive(Debug, Clone, Serialize)]
pub struct AttendanceOverview {
    pub student_attendance_rate: f64,
    pub staff_attendance_rate: f64,
    pub today_present: i64,
    pub today_absent: i64,
}

/// Owner dashboard response
#[derive(Debug, Clone, Serialize)]
pub struct OwnerDashboard {
    pub total_students: i64,
    pub total_staff: i64,
    pub active_teachers: i64,
    pub pending_approval_requests: i64,
    pub financial_overview: FinancialOverview,
    pub upcoming_exams: Vec<UpcomingExam>,
    pub recent_incidents: Vec<Incident>,
    pub attendance_overview: AttendanceOverview,
}

// =============================================================================
// Financial Analytics Models
// =============================================================================

/// Monthly revenue data point
#[derive(Debug, Clone, Serialize, FromRow)]
pub struct MonthlyRevenue {
    pub month: String,
    pub revenue: f64,
    pub expenses: f64,
}

/// Refund statistics
#[derive(Debug, Clone, Serialize)]
pub struct RefundStats {
    pub total_refunds: i64,
    pub total_amount: Decimal,
    pub pending_refunds: i64,
    pub pending_amount: Decimal,
}

/// Expense category
#[derive(Debug, Clone, Serialize, FromRow)]
pub struct ExpenseCategory {
    pub category: String,
    pub amount: Decimal,
    pub percentage: f64,
}

/// Budget allocation
#[derive(Debug, Clone, Serialize)]
pub struct BudgetAllocation {
    pub total_budget: f64,
    pub allocated: f64,
    pub remaining: f64,
    pub utilization_rate: f64,
}

/// Trend point for charts
#[derive(Debug, Clone, Serialize)]
pub struct TrendPoint {
    pub date: String,
    pub value: f64,
}

/// Payment method statistics
#[derive(Debug, Clone, Serialize, FromRow)]
pub struct PaymentMethodStats {
    pub method: String,
    pub amount: f64,
    pub count: i64,
    pub percentage: f64,
}

/// Financial analytics response
#[derive(Debug, Clone, Serialize)]
pub struct FinancialAnalytics {
    pub monthly_revenue: Vec<MonthlyRevenue>,
    pub outstanding_fees: f64,
    pub refund_statistics: RefundStats,
    pub operational_expenses: Vec<ExpenseCategory>,
    pub budget_allocation: BudgetAllocation,
    pub revenue_trends: Vec<TrendPoint>,
    pub payment_distribution: Vec<PaymentMethodStats>,
}

// =============================================================================
// Academic Analytics Models
// =============================================================================

/// Subject pass rate
#[derive(Debug, Clone, Serialize, FromRow)]
pub struct SubjectPassRate {
    pub subject_id: Uuid,
    pub subject_name: String,
    pub total_students: i64,
    pub passed_students: i64,
    pub pass_rate: f64,
    pub average_marks: f64,
}

/// Grade count distribution
#[derive(Debug, Clone, Serialize)]
pub struct GradeCount {
    pub grade: String,
    pub count: i64,
    pub percentage: f64,
}

/// Department performance
#[derive(Debug, Clone, Serialize, FromRow)]
pub struct DepartmentPerformance {
    pub department_id: Uuid,
    pub department_name: String,
    pub average_score: f64,
    pub pass_rate: f64,
    pub total_students: i64,
}

/// Academic analytics response
#[derive(Debug, Clone, Serialize)]
pub struct AcademicAnalytics {
    pub pass_rates: Vec<SubjectPassRate>,
    pub grade_distribution: Vec<GradeCount>,
    pub exam_performance_trends: Vec<TrendPoint>,
    pub department_performance: Vec<DepartmentPerformance>,
    pub student_promotion_rate: f64,
}

// =============================================================================
// Staff Analytics Models
// =============================================================================

/// Department staff count
#[derive(Debug, Clone, Serialize, FromRow)]
pub struct DepartmentStaffCount {
    pub department_id: Uuid,
    pub department_name: String,
    pub staff_count: i64,
    pub percentage: f64,
}

/// Teacher workload
#[derive(Debug, Clone, Serialize, FromRow)]
pub struct TeacherWorkload {
    pub teacher_id: Uuid,
    pub teacher_name: String,
    pub classes_per_week: i32,
    pub students_count: i64,
    pub subjects: Vec<String>,
}

/// Staff analytics response
#[derive(Debug, Clone, Serialize)]
pub struct StaffAnalytics {
    pub total_teachers: i64,
    pub total_support_staff: i64,
    pub department_distribution: Vec<DepartmentStaffCount>,
    pub workload_indicators: Vec<TeacherWorkload>,
    pub staff_attendance_rate: f64,
    pub staff_turnover_rate: f64,
}

// =============================================================================
// Student Analytics Models
// =============================================================================

/// Enrollment data point
#[derive(Debug, Clone, Serialize, FromRow)]
pub struct EnrollmentPoint {
    pub period: String,
    pub enrolled: i64,
    pub dropped: i64,
    pub net_change: i64,
}

/// Performance trend
#[derive(Debug, Clone, Serialize)]
pub struct PerformanceTrend {
    pub period: String,
    pub average_gpa: f64,
    pub top_performers: i64,
    pub at_risk_students: i64,
}

/// Student analytics response
#[derive(Debug, Clone, Serialize)]
pub struct StudentAnalytics {
    pub enrollment_growth: Vec<EnrollmentPoint>,
    pub dropout_rate: f64,
    pub attendance_trends: Vec<TrendPoint>,
    pub academic_performance_trends: Vec<PerformanceTrend>,
    pub disciplinary_cases: i64,
}

// =============================================================================
// Query Parameters
// =============================================================================

#[derive(Debug, Clone, Deserialize)]
pub struct AnalyticsQuery {
    pub start_date: Option<NaiveDate>,
    pub end_date: Option<NaiveDate>,
    pub academic_year_id: Option<Uuid>,
}

// =============================================================================
// API Handlers - Dashboard
// =============================================================================

/// GET /institute-owner/dashboard - High-level institutional insights
pub async fn get_dashboard(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
) -> Result<Json<OwnerDashboard>, StatusCode> {
    let tenant_id = Uuid::parse_str(&auth.tenant_id)
        .map_err(|_| StatusCode::BAD_REQUEST)?;
    
    // Get total students
    let total_students: i64 = sqlx::query_scalar(
        r#"SELECT COUNT(*) FROM students WHERE school_id = $1 AND status = 'active'"#
    )
    .bind(tenant_id)
    .fetch_one(&state.db)
    .await
    .map_err(|e| {
        error!("Failed to get total students: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;
    
    // Get total staff
    let total_staff: i64 = sqlx::query_scalar(
        r#"SELECT COUNT(*) FROM staff WHERE school_id = $1 AND status = 'active'"#
    )
    .bind(tenant_id)
    .fetch_one(&state.db)
    .await
    .map_err(|e| {
        error!("Failed to get total staff: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;
    
    // Get active teachers
    let active_teachers: i64 = sqlx::query_scalar(
        r#"
        SELECT COUNT(*) FROM staff s
        JOIN designations d ON s.designation_id = d.id
        WHERE s.school_id = $1 
        AND s.status = 'active'
        AND (d.name ILIKE '%teacher%' OR d.name ILIKE '%faculty%')
        "#
    )
    .bind(tenant_id)
    .fetch_one(&state.db)
    .await
    .map_err(|e| {
        error!("Failed to get active teachers: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;
    
    // Get pending approval requests
    let pending_approvals: i64 = sqlx::query_scalar(
        r#"
        SELECT COUNT(*) FROM approval_requests 
        WHERE school_id = $1 AND status = 'pending'
        "#
    )
    .bind(tenant_id)
    .fetch_one(&state.db)
    .await
    .map_err(|e| {
        error!("Failed to get pending approvals: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;
    
    // Get financial overview - payments table has student_id, join with students to get school_id
    let financial_overview = sqlx::query(
        r#"
        SELECT 
            COALESCE(SUM(CASE WHEN p.status = 'completed' THEN p.amount ELSE 0 END), 0) as total_revenue,
            COALESCE(SUM(CASE WHEN p.status = 'pending' THEN p.amount ELSE 0 END), 0) as outstanding_fees
        FROM payments p
        JOIN students s ON p.student_id = s.id
        WHERE s.school_id = $1
        "#
    )
    .bind(tenant_id)
    .fetch_one(&state.db)
    .await
    .map_err(|e| {
        error!("Failed to get financial overview: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;
    
    let total_revenue: Decimal = financial_overview.try_get::<Decimal, _>("total_revenue").unwrap_or_else(|_| Decimal::from(0));
    let outstanding_fees: Decimal = financial_overview.try_get::<Decimal, _>("outstanding_fees").unwrap_or_else(|_| Decimal::from(0));
    
    // Get expenses
    let total_expenses: Decimal = sqlx::query_scalar(
        r#"SELECT COALESCE(SUM(amount), 0) FROM expenses WHERE school_id = $1"#
    )
    .bind(tenant_id)
    .fetch_one(&state.db)
    .await
    .map_err(|e| {
        error!("Failed to get expenses: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;
    
    // Calculate collection rate
    let total_fees = total_revenue.clone() + outstanding_fees.clone();
    let collection_rate = if total_fees > Decimal::from(0) {
        ((total_revenue.clone() / total_fees) * Decimal::from(100)).to_string().parse().unwrap_or(0.0)
    } else {
        0.0
    };
    
    // Get upcoming exams
    let upcoming_exams = sqlx::query_as::<_, UpcomingExam>(
        r#"
        SELECT 
            e.id,
            e.name,
            et.name as exam_type,
            e.start_date,
            e.end_date,
            COALESCE(
                (SELECT COUNT(DISTINCT student_id) FROM marks WHERE exam_id = e.id),
                0
            ) as "total_students!"
        FROM exams e
        JOIN exam_types et ON e.exam_type_id = et.id
        WHERE e.school_id = $1
        AND e.end_date >= CURRENT_DATE
        AND e.status IN ('published', 'ongoing')
        ORDER BY e.start_date ASC
        LIMIT 5
        "#
    )
    .bind(tenant_id)
    .fetch_all(&state.db)
    .await
    .map_err(|e| {
        error!("Failed to get upcoming exams: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;
    
    // Get recent incidents from behavior/counselor module
    let recent_incidents = sqlx::query_as::<_, Incident>(
        r#"
        SELECT 
            id,
            'disciplinary' as incident_type,
            description,
            severity,
            created_at as reported_at
        FROM behavior_incidents
        WHERE school_id = $1
        ORDER BY created_at DESC
        LIMIT 5
        "#
    )
    .bind(tenant_id)
    .fetch_all(&state.db)
    .await
    .unwrap_or_default();
    
    // Get attendance overview
    let today = Utc::now().date_naive();
    let attendance_stats = sqlx::query(
        r#"
        SELECT 
            COUNT(*) as total,
            COUNT(CASE WHEN status = 'present' THEN 1 END) as present
        FROM attendance
        WHERE school_id = $1
        AND attendance_date = $2
        AND student_id IS NOT NULL
        "#
    )
    .bind(tenant_id)
    .bind(today)
    .fetch_one(&state.db)
    .await
    .map_err(|e| {
        error!("Failed to get attendance stats: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;
    
    let total_attendance: i64 = attendance_stats.try_get("total").unwrap_or(0);
    let present_count: i64 = attendance_stats.try_get("present").unwrap_or(0);
    let absent_count = total_attendance - present_count;
    let attendance_rate = if total_attendance > 0 {
        (present_count as f64 / total_attendance as f64) * 100.0
    } else {
        0.0
    };
    
    let dashboard = OwnerDashboard {
        total_students,
        total_staff,
        active_teachers,
        pending_approval_requests: pending_approvals,
        financial_overview: FinancialOverview {
            total_revenue: total_revenue.clone(),
            total_expenses: total_expenses.clone(),
            net_income: total_revenue.clone() - total_expenses.clone(),
            outstanding_fees: outstanding_fees.clone(),
            collection_rate,
        },
        upcoming_exams,
        recent_incidents,
        attendance_overview: AttendanceOverview {
            student_attendance_rate: attendance_rate,
            staff_attendance_rate: attendance_rate, // Simplified
            today_present: present_count,
            today_absent: absent_count,
        },
    };
    
    Ok(Json(dashboard))
}

// =============================================================================
// API Handlers - Financial Analytics
// =============================================================================

/// GET /institute-owner/analytics/financial - Full financial analytics
pub async fn get_financial_analytics(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Query(query): Query<AnalyticsQuery>,
) -> Result<Json<FinancialAnalytics>, StatusCode> {
    let tenant_id = Uuid::parse_str(&auth.tenant_id)
        .map_err(|_| StatusCode::BAD_REQUEST)?;
    
    let start_date = query.start_date.unwrap_or_else(|| {
        Utc::now().date_naive() - chrono::Duration::days(365)
    });
    let end_date = query.end_date.unwrap_or(Utc::now().date_naive());
    
    // Get monthly revenue - join with students for school filter
    let monthly_revenue = sqlx::query_as::<_, MonthlyRevenue>(
        r#"
        SELECT 
            TO_CHAR(p.created_at, 'YYYY-MM') as month,
            COALESCE(SUM(p.amount), 0) as revenue,
            0.0 as expenses
        FROM payments p
        JOIN students s ON p.student_id = s.id
        WHERE s.school_id = $1
        AND p.created_at BETWEEN $2 AND $3
        AND p.status = 'completed'
        GROUP BY TO_CHAR(p.created_at, 'YYYY-MM')
        ORDER BY month
        "#
    )
    .bind(tenant_id)
    .bind(start_date)
    .bind(end_date)
    .fetch_all(&state.db)
    .await
    .map_err(|e| {
        error!("Failed to get monthly revenue: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;
    
    // Get outstanding fees - use due_amount instead of balance
    let outstanding_fees_result: Option<Decimal> = sqlx::query_scalar(
        r#"
        SELECT COALESCE(SUM(due_amount), 0)
        FROM student_fees
        WHERE school_id = $1 AND due_amount > 0
        "#
    )
    .bind(tenant_id)
    .fetch_one(&state.db)
    .await
    .map_err(|e| {
        error!("Failed to get outstanding fees: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;
    let outstanding_fees = outstanding_fees_result.map(|d| d.to_string().parse::<f64>().unwrap_or(0.0)).unwrap_or(0.0);
    
    // Get refund statistics - refunds table joins with payments -> students for school filter
    let refund_stats = sqlx::query(
        r#"
        SELECT 
            COUNT(*) as total_refunds,
            COALESCE(SUM(CASE WHEN r.status = 'approved' THEN r.amount ELSE 0 END), 0) as total_amount,
            COUNT(CASE WHEN r.status = 'pending' THEN 1 END) as pending_refunds,
            COALESCE(SUM(CASE WHEN r.status = 'pending' THEN r.amount ELSE 0 END), 0) as pending_amount
        FROM refunds r
        JOIN payments p ON r.payment_id = p.id
        JOIN students s ON p.student_id = s.id
        WHERE s.school_id = $1
        "#
    )
    .bind(tenant_id)
    .fetch_one(&state.db)
    .await
    .map_err(|e| {
        error!("Failed to get refund stats: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;
    
    let refund_statistics = RefundStats {
        total_refunds: refund_stats.try_get::<i64, _>("total_refunds").unwrap_or(0),
        total_amount: refund_stats.try_get::<Decimal, _>("total_amount").unwrap_or_else(|_| Decimal::from(0)),
        pending_refunds: refund_stats.try_get::<i64, _>("pending_refunds").unwrap_or(0),
        pending_amount: refund_stats.try_get::<Decimal, _>("pending_amount").unwrap_or_else(|_| Decimal::from(0)),
    };
    
    // Get expense categories
    let expense_categories = sqlx::query_as::<_, ExpenseCategory>(
        r#"
        SELECT 
            category,
            COALESCE(SUM(amount), 0) as amount,
            0.0 as percentage
        FROM expenses
        WHERE school_id = $1
        AND expense_date BETWEEN $2 AND $3
        GROUP BY category
        ORDER BY amount DESC
        "#
    )
    .bind(tenant_id)
    .bind(start_date)
    .bind(end_date)
    .fetch_all(&state.db)
    .await
    .map_err(|e| {
        error!("Failed to get expense categories: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;
    
    // Calculate percentages for expenses
    let total_expenses: Decimal = expense_categories.iter().map(|e| e.amount.clone()).sum();
    let expense_categories: Vec<ExpenseCategory> = expense_categories
        .into_iter()
        .map(|e| {
            let amount = e.amount.clone();
            ExpenseCategory {
                category: e.category,
                amount: e.amount,
                percentage: if total_expenses > Decimal::from(0) {
                    ((amount / total_expenses.clone()) * Decimal::from(100)).to_string().parse().unwrap_or(0.0)
                } else {
                    0.0
                },
            }
        })
        .collect();
    
    // Get payment method distribution - join with students for school filter
    let payment_methods = sqlx::query(
        r#"
        SELECT 
            p.payment_method as method,
            COALESCE(SUM(p.amount), 0) as amount,
            COUNT(*) as count
        FROM payments p
        JOIN students s ON p.student_id = s.id
        WHERE s.school_id = $1
        AND p.created_at BETWEEN $2 AND $3
        AND p.status = 'completed'
        GROUP BY p.payment_method
        "#
    )
    .bind(tenant_id)
    .bind(start_date)
    .bind(end_date)
    .fetch_all(&state.db)
    .await
    .map_err(|e| {
        error!("Failed to get payment methods: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;
    
    let total_payment_amount: Decimal = payment_methods.iter().map(|p| p.try_get::<Decimal, _>("amount").unwrap_or_else(|_| Decimal::from(0))).sum();
    let payment_distribution: Vec<PaymentMethodStats> = payment_methods
        .into_iter()
        .map(|p| {
            let amount: Decimal = p.try_get::<Decimal, _>("amount").unwrap_or_else(|_| Decimal::from(0));
            PaymentMethodStats {
                method: p.try_get::<String, _>("method").unwrap_or_default(),
                amount: amount.to_string().parse::<f64>().unwrap_or(0.0),
                count: p.try_get::<i64, _>("count").unwrap_or(0),
                percentage: if total_payment_amount > Decimal::from(0) {
                    ((amount / total_payment_amount.clone()) * Decimal::from(100)).to_string().parse().unwrap_or(0.0)
                } else {
                    0.0
                },
            }
        })
        .collect();
    
    // Build revenue trends
    let revenue_trends: Vec<TrendPoint> = monthly_revenue
        .iter()
        .map(|m| TrendPoint {
            date: m.month.clone(),
            value: m.revenue,
        })
        .collect();
    
    let analytics = FinancialAnalytics {
        monthly_revenue,
        outstanding_fees,
        refund_statistics,
        operational_expenses: expense_categories.clone(),
        budget_allocation: BudgetAllocation {
            total_budget: 1000000.0, // Placeholder
            allocated: total_expenses.to_string().parse::<f64>().unwrap_or(0.0),
            remaining: (Decimal::from(1000000) - total_expenses.clone()).to_string().parse::<f64>().unwrap_or(0.0),
            utilization_rate: if 1000000.0 > 0.0 {
                (total_expenses.to_string().parse::<f64>().unwrap_or(0.0) / 1000000.0) * 100.0
            } else {
                0.0
            },
        },
        revenue_trends,
        payment_distribution,
    };
    
    Ok(Json(analytics))
}

// =============================================================================
// API Handlers - Academic Analytics
// =============================================================================

/// GET /institute-owner/analytics/academic - Academic health indicators
pub async fn get_academic_analytics(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Query(query): Query<AnalyticsQuery>,
) -> Result<Json<AcademicAnalytics>, StatusCode> {
    let tenant_id = Uuid::parse_str(&auth.tenant_id)
        .map_err(|_| StatusCode::BAD_REQUEST)?;
    
    let academic_year_id = query.academic_year_id;
    
    // Get subject pass rates
    let subject_pass_rates = sqlx::query_as::<_, SubjectPassRate>(
        r#"
        SELECT 
            s.id as subject_id,
            s.name as subject_name,
            COUNT(m.id) as total_students,
            COUNT(CASE WHEN m.is_passed = true THEN 1 END) as passed_students,
            COALESCE(
                (COUNT(CASE WHEN m.is_passed = true THEN 1 END)::float / 
                NULLIF(COUNT(m.id), 0) * 100),
                0
            ) as pass_rate,
            COALESCE(AVG(m.percentage), 0) as average_marks
        FROM subjects s
        LEFT JOIN marks m ON s.id = m.subject_id
        WHERE s.school_id = $1
        GROUP BY s.id, s.name
        ORDER BY pass_rate DESC
        "#
    )
    .bind(tenant_id)
    .fetch_all(&state.db)
    .await
    .map_err(|e| {
        error!("Failed to get subject pass rates: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;
    
    // Get grade distribution
    let grade_distribution = sqlx::query(
        r#"
        SELECT 
            grade,
            COUNT(*) as count
        FROM marks
        WHERE school_id = $1
        AND grade IS NOT NULL
        GROUP BY grade
        ORDER BY grade
        "#
    )
    .bind(tenant_id)
    .fetch_all(&state.db)
    .await
    .map_err(|e| {
        error!("Failed to get grade distribution: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;
    
    let total_grades: i64 = grade_distribution.iter().map(|g| g.try_get::<i64, _>("count").unwrap_or(0)).sum();
    let grade_distribution: Vec<GradeCount> = grade_distribution
        .into_iter()
        .map(|g| {
            let count: i64 = g.try_get::<i64, _>("count").unwrap_or(0);
            GradeCount {
                grade: g.try_get::<String, _>("grade").unwrap_or_default(),
                count,
                percentage: if total_grades > 0 {
                    (count as f64 / total_grades as f64) * 100.0
                } else {
                    0.0
                },
            }
        })
        .collect();
    
    // Get department performance - subjects doesn't have department_id, simplified query
    let department_performance = sqlx::query_as::<_, DepartmentPerformance>(
        r#"
        SELECT 
            d.id as department_id,
            d.name as department_name,
            0.0 as average_score,
            0.0 as pass_rate,
            0 as total_students
        FROM departments d
        WHERE d.school_id = $1
        GROUP BY d.id, d.name
        ORDER BY d.name
        "#
    )
    .bind(tenant_id)
    .fetch_all(&state.db)
    .await
    .map_err(|e| {
        error!("Failed to get department performance: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;
    
    // Calculate promotion rate (students who passed all subjects)
    let promotion_data = sqlx::query(
        r#"
        SELECT 
            COUNT(DISTINCT student_id) as total_students,
            COUNT(DISTINCT CASE WHEN passed_subjects = total_subjects THEN student_id END) as promoted_students
        FROM (
            SELECT 
                student_id,
                COUNT(*) as total_subjects,
                COUNT(CASE WHEN is_passed = true THEN 1 END) as passed_subjects
            FROM marks
            WHERE school_id = $1
            GROUP BY student_id
        ) subq
        "#
    )
    .bind(tenant_id)
    .fetch_one(&state.db)
    .await
    .map_err(|e| {
        error!("Failed to get promotion data: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;
    
    let total_students_promo: i64 = promotion_data.try_get("total_students").unwrap_or(0);
    let promoted_students: i64 = promotion_data.try_get("promoted_students").unwrap_or(0);
    let promotion_rate = if total_students_promo > 0 {
        (promoted_students as f64 / total_students_promo as f64) * 100.0
    } else {
        0.0
    };
    
    // Build performance trends (placeholder)
    let exam_performance_trends = vec![
        TrendPoint { date: "2024-01".to_string(), value: 75.5 },
        TrendPoint { date: "2024-02".to_string(), value: 76.2 },
        TrendPoint { date: "2024-03".to_string(), value: 77.8 },
    ];
    
    let analytics = AcademicAnalytics {
        pass_rates: subject_pass_rates,
        grade_distribution,
        exam_performance_trends,
        department_performance,
        student_promotion_rate: promotion_rate,
    };
    
    Ok(Json(analytics))
}

// =============================================================================
// API Handlers - Staff Analytics
// =============================================================================

/// GET /institute-owner/analytics/staff - Staff operation insights
pub async fn get_staff_analytics(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
) -> Result<Json<StaffAnalytics>, StatusCode> {
    let tenant_id = Uuid::parse_str(&auth.tenant_id)
        .map_err(|_| StatusCode::BAD_REQUEST)?;
    
    // Get total teachers
    let total_teachers: i64 = sqlx::query_scalar(
        r#"
        SELECT COUNT(*) FROM staff s
        JOIN designations d ON s.designation_id = d.id
        WHERE s.school_id = $1 
        AND s.status = 'active'
        AND (d.name ILIKE '%teacher%' OR d.name ILIKE '%faculty%')
        "#
    )
    .bind(tenant_id)
    .fetch_one(&state.db)
    .await
    .map_err(|e| {
        error!("Failed to get total teachers: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;
    
    // Get total support staff (non-teachers)
    let total_support_staff: i64 = sqlx::query_scalar(
        r#"
        SELECT COUNT(*) FROM staff s
        JOIN designations d ON s.designation_id = d.id
        WHERE s.school_id = $1 
        AND s.status = 'active'
        AND NOT (d.name ILIKE '%teacher%' OR d.name ILIKE '%faculty%')
        "#
    )
    .bind(tenant_id)
    .fetch_one(&state.db)
    .await
    .map_err(|e| {
        error!("Failed to get support staff: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;
    
    // Get department distribution
    let dept_distribution = sqlx::query(
        r#"
        SELECT 
            d.id as department_id,
            d.name as department_name,
            COUNT(s.id) as staff_count
        FROM departments d
        LEFT JOIN staff s ON d.id = s.department_id AND s.status = 'active'
        WHERE d.school_id = $1
        GROUP BY d.id, d.name
        ORDER BY staff_count DESC
        "#
    )
    .bind(tenant_id)
    .fetch_all(&state.db)
    .await
    .map_err(|e| {
        error!("Failed to get department distribution: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;
    
    let total_staff_count: i64 = dept_distribution.iter().map(|d| d.try_get::<i64, _>("staff_count").unwrap_or(0)).sum();
    let department_distribution: Vec<DepartmentStaffCount> = dept_distribution
        .into_iter()
        .map(|d| {
            let staff_count: i64 = d.try_get::<i64, _>("staff_count").unwrap_or(0);
            DepartmentStaffCount {
                department_id: d.try_get("department_id").unwrap_or_default(),
                department_name: d.try_get::<String, _>("department_name").unwrap_or_default(),
                staff_count,
                percentage: if total_staff_count > 0 {
                    (staff_count as f64 / total_staff_count as f64) * 100.0
                } else {
                    0.0
                },
            }
        })
        .collect();
    
    // Get teacher workload (simplified)
    let workload_indicators = sqlx::query_as::<_, TeacherWorkload>(
        r#"
        SELECT 
            s.id as teacher_id,
            s.full_name as teacher_name,
            20 as classes_per_week,
            150 as students_count,
            ARRAY['Mathematics', 'Science'] as subjects
        FROM staff s
        JOIN designations d ON s.designation_id = d.id
        WHERE s.school_id = $1
        AND s.status = 'active'
        AND (d.name ILIKE '%teacher%' OR d.name ILIKE '%faculty%')
        LIMIT 10
        "#
    )
    .bind(tenant_id)
    .fetch_all(&state.db)
    .await
    .map_err(|e| {
        error!("Failed to get workload indicators: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;
    
    // Get staff attendance rate
    let today = Utc::now().date_naive();
    let staff_attendance = sqlx::query(
        r#"
        SELECT 
            COUNT(*) as total,
            COUNT(CASE WHEN status = 'present' THEN 1 END) as present
        FROM attendance
        WHERE school_id = $1
        AND attendance_date = $2
        AND staff_id IS NOT NULL
        "#
    )
    .bind(tenant_id)
    .bind(today)
    .fetch_one(&state.db)
    .await
    .map_err(|e| {
        error!("Failed to get staff attendance: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;
    
    let staff_attendance_total: i64 = staff_attendance.try_get("total").unwrap_or(0);
    let staff_attendance_present: i64 = staff_attendance.try_get("present").unwrap_or(0);
    let staff_attendance_rate = if staff_attendance_total > 0 {
        (staff_attendance_present as f64 / staff_attendance_total as f64) * 100.0
    } else {
        0.0
    };
    
    // Get staff turnover rate (resigned/terminated in last 12 months / total staff)
    let turnover_data = sqlx::query(
        r#"
        SELECT 
            COUNT(*) as departed,
            (SELECT COUNT(*) FROM staff WHERE school_id = $1) as total
        FROM staff
        WHERE school_id = $1
        AND status IN ('resigned', 'terminated')
        AND updated_at >= NOW() - INTERVAL '12 months'
        "#
    )
    .bind(tenant_id)
    .fetch_one(&state.db)
    .await
    .map_err(|e| {
        error!("Failed to get turnover data: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;
    
    let turnover_total: i64 = turnover_data.try_get("total").unwrap_or(0);
    let turnover_departed: i64 = turnover_data.try_get("departed").unwrap_or(0);
    let staff_turnover_rate = if turnover_total > 0 {
        (turnover_departed as f64 / turnover_total as f64) * 100.0
    } else {
        0.0
    };
    
    let analytics = StaffAnalytics {
        total_teachers,
        total_support_staff,
        department_distribution,
        workload_indicators,
        staff_attendance_rate,
        staff_turnover_rate,
    };
    
    Ok(Json(analytics))
}

// =============================================================================
// API Handlers - Student Analytics
// =============================================================================

/// GET /institute-owner/analytics/students - Student insights
pub async fn get_student_analytics(
    State(state): State<Arc<AppState>>,
    Extension(auth): Extension<AuthUser>,
    Query(query): Query<AnalyticsQuery>,
) -> Result<Json<StudentAnalytics>, StatusCode> {
    let tenant_id = Uuid::parse_str(&auth.tenant_id)
        .map_err(|_| StatusCode::BAD_REQUEST)?;
    
    // Get enrollment growth by month
    let enrollment_data = sqlx::query(
        r#"
        SELECT 
            TO_CHAR(created_at, 'YYYY-MM') as period,
            COUNT(*) as enrolled,
            0 as dropped
        FROM students
        WHERE school_id = $1
        AND created_at >= NOW() - INTERVAL '12 months'
        GROUP BY TO_CHAR(created_at, 'YYYY-MM')
        ORDER BY period
        "#
    )
    .bind(tenant_id)
    .fetch_all(&state.db)
    .await
    .map_err(|e| {
        error!("Failed to get enrollment data: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;
    
    let enrollment_growth: Vec<EnrollmentPoint> = enrollment_data
        .into_iter()
        .map(|e| {
            let enrolled: i64 = e.try_get::<i64, _>("enrolled").unwrap_or(0);
            EnrollmentPoint {
                period: e.try_get::<String, _>("period").unwrap_or_default(),
                enrolled,
                dropped: e.try_get::<i64, _>("dropped").unwrap_or(0),
                net_change: enrolled,
            }
        })
        .collect();
    
    // Get dropout rate
    let dropout_data = sqlx::query(
        r#"
        SELECT 
            COUNT(*) FILTER (WHERE status IN ('dropped', 'transferred')) as dropped,
            COUNT(*) as total
        FROM students
        WHERE school_id = $1
        "#
    )
    .bind(tenant_id)
    .fetch_one(&state.db)
    .await
    .map_err(|e| {
        error!("Failed to get dropout data: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;
    
    let dropout_total: i64 = dropout_data.try_get("total").unwrap_or(0);
    let dropout_dropped: i64 = dropout_data.try_get("dropped").unwrap_or(0);
    let dropout_rate = if dropout_total > 0 {
        (dropout_dropped as f64 / dropout_total as f64) * 100.0
    } else {
        0.0
    };
    
    // Get attendance trends
    let attendance_trends = sqlx::query(
        r#"
        SELECT 
            TO_CHAR(attendance_date, 'YYYY-MM') as period,
            COALESCE(
                (COUNT(CASE WHEN status = 'present' THEN 1 END)::float / 
                NULLIF(COUNT(*), 0) * 100),
                0
            ) as rate
        FROM attendance
        WHERE school_id = $1
        AND attendance_date >= NOW() - INTERVAL '6 months'
        AND student_id IS NOT NULL
        GROUP BY TO_CHAR(attendance_date, 'YYYY-MM')
        ORDER BY period
        "#
    )
    .bind(tenant_id)
    .fetch_all(&state.db)
    .await
    .map_err(|e| {
        error!("Failed to get attendance trends: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;
    
    let attendance_trends: Vec<TrendPoint> = attendance_trends
        .into_iter()
        .map(|a| TrendPoint {
            date: a.try_get::<String, _>("period").unwrap_or_default(),
            value: a.try_get::<f64, _>("rate").unwrap_or(0.0),
        })
        .collect();
    
    // Get academic performance trends
    let performance_data = sqlx::query(
        r#"
        SELECT 
            TO_CHAR(created_at, 'YYYY-MM') as period,
            COALESCE(AVG(percentage), 0) as avg_score
        FROM marks
        WHERE school_id = $1
        AND created_at >= NOW() - INTERVAL '6 months'
        GROUP BY TO_CHAR(created_at, 'YYYY-MM')
        ORDER BY period
        "#
    )
    .bind(tenant_id)
    .fetch_all(&state.db)
    .await
    .map_err(|e| {
        error!("Failed to get performance data: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;
    
    let academic_performance_trends: Vec<PerformanceTrend> = performance_data
        .into_iter()
        .map(|p| PerformanceTrend {
            period: p.try_get::<String, _>("period").unwrap_or_default(),
            average_gpa: p.try_get::<f64, _>("avg_score").unwrap_or(0.0) / 10.0, // Simplified conversion
            top_performers: 0,
            at_risk_students: 0,
        })
        .collect();
    
    // Get disciplinary cases
    let disciplinary_cases: i64 = sqlx::query_scalar(
        r#"
        SELECT COUNT(*) FROM behavior_incidents
        WHERE school_id = $1
        AND created_at >= NOW() - INTERVAL '12 months'
        "#
    )
    .bind(tenant_id)
    .fetch_one(&state.db)
    .await
    .map_err(|e| {
        error!("Failed to get disciplinary cases: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;
    
    let analytics = StudentAnalytics {
        enrollment_growth,
        dropout_rate,
        attendance_trends,
        academic_performance_trends,
        disciplinary_cases,
    };
    
    Ok(Json(analytics))
}
