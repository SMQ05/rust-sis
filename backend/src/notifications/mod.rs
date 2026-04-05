use crate::AppState;
use crate::models::notification::{
    CreateNotification, Notification, NotificationCategory, NotificationPriority,
    NotificationSource,
};
use redis::AsyncCommands;
use serde::{Deserialize, Serialize};
use sqlx::PgPool;
use std::sync::Arc;
use uuid::Uuid;

// ============================================================
// WhatsApp Gateway Integration
// ============================================================

/// Send a WhatsApp message via the WhatsApp Gateway microservice.
/// Fails silently (logs warning) so it never breaks the notification pipeline.
pub async fn send_whatsapp_message(
    school_id: &Uuid,
    phone: &str,
    message: &str,
) -> Result<(), Box<dyn std::error::Error>> {
    let gateway_url = std::env::var("WHATSAPP_GATEWAY_URL")
        .unwrap_or_else(|_| "http://localhost:3002".to_string());
    let api_key = std::env::var("WHATSAPP_GATEWAY_API_KEY")
        .unwrap_or_else(|_| String::new());

    if api_key.is_empty() {
        return Ok(()); // WhatsApp not configured, skip silently
    }

    let client = reqwest::Client::new();
    let res = client
        .post(format!("{}/api/messages/send", gateway_url))
        .header("X-API-Key", &api_key)
        .json(&serde_json::json!({
            "school_id": school_id.to_string(),
            "phone": phone,
            "message": message
        }))
        .send()
        .await;

    match res {
        Ok(resp) if resp.status().is_success() => {
            tracing::info!("WhatsApp message sent to {} for school {}", phone, school_id);
            Ok(())
        }
        Ok(resp) => {
            tracing::warn!("WhatsApp gateway returned {}", resp.status());
            Ok(()) // Don't fail the notification flow
        }
        Err(e) => {
            tracing::warn!("WhatsApp gateway error: {}", e);
            Ok(()) // Don't fail the notification flow
        }
    }
}

/// Parameters for triggering an attendance-missing notification.
pub struct AttendanceMissingParams {
    pub tenant_id: Uuid,
    pub student_user_id: Uuid,
    pub parent_user_id: Option<Uuid>,
    pub student_name: String,
    pub date: String,
    pub course_name: String,
}

/// Parameters for triggering an assignment-due notification.
pub struct AssignmentDueParams {
    pub tenant_id: Uuid,
    pub student_user_id: Uuid,
    pub parent_user_id: Option<Uuid>,
    pub student_name: String,
    pub assignment_name: String,
    pub assignment_id: Uuid,
    pub is_overdue: bool,
}

/// Parameters for triggering a fee-due notification.
pub struct FeeDueParams {
    pub tenant_id: Uuid,
    pub parent_user_id: Uuid,
    pub student_name: String,
    pub invoice_id: Uuid,
    pub amount: f64,
    pub due_date: String,
    pub is_overdue: bool,
}

/// Parameters for sending a manual notification.
pub struct ManualNotificationParams {
    pub tenant_id: Uuid,
    pub sender_id: Uuid,
    pub recipient_user_ids: Vec<Uuid>,
    pub title: String,
    pub body: String,
    pub category: NotificationCategory,
    pub priority: NotificationPriority,
    pub deep_link: Option<String>,
}

/// Notification channels with fallback order:
/// Push (Web/Desktop) → WhatsApp → SMS → Email
#[derive(Debug, Clone, Serialize, Deserialize)]
pub enum NotificationChannel {
    Push,
    WhatsApp,
    Sms,
    Email,
}

/// Result of a notification send attempt.
#[derive(Debug, Serialize)]
pub struct SendResult {
    pub channel: String,
    pub success: bool,
}

/// Insert a notification into the database and attempt delivery through the fallback pipeline.
pub async fn create_and_send(
    db: &PgPool,
    redis: &mut redis::aio::ConnectionManager,
    params: CreateNotification,
) -> anyhow::Result<Notification> {
    // 1. Insert into database
    let notification = sqlx::query_as::<_, Notification>(
        r#"INSERT INTO notifications (tenant_id, user_id, title, body, category, priority, deep_link, related_id, source, created_by)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
           RETURNING *"#,
    )
    .bind(params.tenant_id)
    .bind(params.user_id)
    .bind(&params.title)
    .bind(&params.body)
    .bind(params.category.as_str())
    .bind(params.priority.as_str())
    .bind(&params.deep_link)
    .bind(params.related_id)
    .bind(params.source.as_str())
    .bind(params.created_by)
    .fetch_one(db)
    .await?;

    // 2. Publish to Redis for real-time WebSocket delivery
    let payload = serde_json::json!({
        "type": "notification",
        "data": &notification,
    });
    let channel = format!("sis:notifications:{}", params.user_id);
    let _: Result<(), _> = redis.publish(&channel, payload.to_string()).await;

    // 3. Update channels_sent
    let _ = sqlx::query(
        "UPDATE notifications SET channels_sent = $1, delivered_at = NOW() WHERE id = $2",
    )
    .bind(serde_json::json!(["push"]))
    .bind(notification.id)
    .execute(db)
    .await;

    tracing::info!(
        "Notification sent: {} -> user {} ({})",
        notification.title,
        notification.user_id,
        params.category.as_str()
    );

    Ok(notification)
}

/// Mark a single notification as read.
pub async fn mark_as_read(db: &PgPool, notification_id: Uuid, user_id: Uuid) -> anyhow::Result<()> {
    sqlx::query(
        "UPDATE notifications SET read_at = NOW() WHERE id = $1 AND user_id = $2 AND read_at IS NULL",
    )
    .bind(notification_id)
    .bind(user_id)
    .execute(db)
    .await?;
    Ok(())
}

/// Mark all notifications as read for a user.
pub async fn mark_all_read(db: &PgPool, user_id: Uuid, tenant_id: Uuid) -> anyhow::Result<u64> {
    let result = sqlx::query(
        "UPDATE notifications SET read_at = NOW() WHERE user_id = $1 AND tenant_id = $2 AND read_at IS NULL",
    )
    .bind(user_id)
    .bind(tenant_id)
    .execute(db)
    .await?;
    Ok(result.rows_affected())
}

/// Get unread notification count for a user.
pub async fn unread_count(db: &PgPool, user_id: Uuid, tenant_id: Uuid) -> anyhow::Result<i64> {
    let row: (i64,) = sqlx::query_as(
        "SELECT COUNT(*) FROM notifications WHERE user_id = $1 AND tenant_id = $2 AND read_at IS NULL",
    )
    .bind(user_id)
    .bind(tenant_id)
    .fetch_one(db)
    .await?;
    Ok(row.0)
}

// ============================================================
// Automatic Trigger Functions
// ============================================================

/// Trigger: Attendance missing or unexplained absence → notify parent + student.
pub async fn trigger_attendance_missing(
    db: &PgPool,
    redis: &mut redis::aio::ConnectionManager,
    params: AttendanceMissingParams,
) -> anyhow::Result<()> {
    // Notify student
    create_and_send(
        db,
        redis,
        CreateNotification {
            tenant_id: params.tenant_id,
            user_id: params.student_user_id,
            title: "Attendance Alert".to_string(),
            body: format!(
                "You were marked absent in {} on {}.",
                params.course_name, params.date
            ),
            category: NotificationCategory::Attendance,
            priority: NotificationPriority::Urgent,
            deep_link: Some("/student/attendance".to_string()),
            related_id: None,
            source: NotificationSource::System,
            created_by: None,
        },
    )
    .await?;

    // Notify parent if available
    if let Some(parent_id) = params.parent_user_id {
        create_and_send(
            db,
            redis,
            CreateNotification {
                tenant_id: params.tenant_id,
                user_id: parent_id,
                title: "Child Absence Alert".to_string(),
                body: format!(
                    "{} was marked absent in {} on {}.",
                    params.student_name, params.course_name, params.date
                ),
                category: NotificationCategory::Attendance,
                priority: NotificationPriority::Urgent,
                deep_link: Some("/parent/attendance".to_string()),
                related_id: None,
                source: NotificationSource::System,
                created_by: None,
            },
        )
        .await?;
    }
    Ok(())
}

/// Trigger: Assignment not submitted or approaching due date → notify student + parent.
pub async fn trigger_assignment_due(
    db: &PgPool,
    redis: &mut redis::aio::ConnectionManager,
    params: AssignmentDueParams,
) -> anyhow::Result<()> {
    let (title, body) = if params.is_overdue {
        (
            "Assignment Overdue".to_string(),
            format!(
                "'{}' is past due. Please submit as soon as possible.",
                params.assignment_name
            ),
        )
    } else {
        (
            "Assignment Due Soon".to_string(),
            format!(
                "'{}' is due tomorrow. Don't forget to submit!",
                params.assignment_name
            ),
        )
    };

    let priority = if params.is_overdue {
        NotificationPriority::Urgent
    } else {
        NotificationPriority::Normal
    };

    create_and_send(
        db,
        redis,
        CreateNotification {
            tenant_id: params.tenant_id,
            user_id: params.student_user_id,
            title: title.clone(),
            body: body.clone(),
            category: NotificationCategory::Assignment,
            priority: priority.clone(),
            deep_link: Some(format!("/student/assignments/{}", params.assignment_id)),
            related_id: Some(params.assignment_id),
            source: NotificationSource::System,
            created_by: None,
        },
    )
    .await?;

    if let Some(parent_id) = params.parent_user_id {
        let parent_body = if params.is_overdue {
            format!(
                "{}'s assignment '{}' is overdue.",
                params.student_name, params.assignment_name
            )
        } else {
            format!(
                "{}'s assignment '{}' is due tomorrow.",
                params.student_name, params.assignment_name
            )
        };
        create_and_send(
            db,
            redis,
            CreateNotification {
                tenant_id: params.tenant_id,
                user_id: parent_id,
                title: title.clone(),
                body: parent_body,
                category: NotificationCategory::Assignment,
                priority,
                deep_link: Some("/parent/assignments".to_string()),
                related_id: Some(params.assignment_id),
                source: NotificationSource::System,
                created_by: None,
            },
        )
        .await?;
    }
    Ok(())
}

/// Trigger: Fee installment due in 3 days or overdue → notify parent.
pub async fn trigger_fee_due(
    db: &PgPool,
    redis: &mut redis::aio::ConnectionManager,
    params: FeeDueParams,
) -> anyhow::Result<()> {
    let (title, body, priority) = if params.is_overdue {
        (
            "Fee Payment Overdue".to_string(),
            format!(
                "Payment of ${:.2} for {} was due on {}. Please pay immediately to avoid late fees.",
                params.amount, params.student_name, params.due_date
            ),
            NotificationPriority::Urgent,
        )
    } else {
        (
            "Fee Payment Reminder".to_string(),
            format!(
                "Payment of ${:.2} for {} is due on {}.",
                params.amount, params.student_name, params.due_date
            ),
            NotificationPriority::Normal,
        )
    };

    create_and_send(
        db,
        redis,
        CreateNotification {
            tenant_id: params.tenant_id,
            user_id: params.parent_user_id,
            title,
            body,
            category: NotificationCategory::Fee,
            priority,
            deep_link: Some(format!("/parent/payments/{}", params.invoice_id)),
            related_id: Some(params.invoice_id),
            source: NotificationSource::System,
            created_by: None,
        },
    )
    .await?;
    Ok(())
}

/// Trigger: School event → notify parents and students.
pub async fn trigger_event(
    db: &PgPool,
    redis: &mut redis::aio::ConnectionManager,
    tenant_id: Uuid,
    recipient_user_ids: &[Uuid],
    event_title: &str,
    event_description: &str,
    event_id: Uuid,
) -> anyhow::Result<()> {
    for &user_id in recipient_user_ids {
        create_and_send(
            db,
            redis,
            CreateNotification {
                tenant_id,
                user_id,
                title: format!("Event: {}", event_title),
                body: event_description.to_string(),
                category: NotificationCategory::Event,
                priority: NotificationPriority::Normal,
                deep_link: Some(format!("/events/{}", event_id)),
                related_id: Some(event_id),
                source: NotificationSource::System,
                created_by: None,
            },
        )
        .await?;
    }
    Ok(())
}

/// Send a manual notification from an admin/teacher.
pub async fn send_manual(
    db: &PgPool,
    params: ManualNotificationParams,
) -> anyhow::Result<Vec<Notification>> {
    let mut results = Vec::new();
    for &user_id in &params.recipient_user_ids {
        // 1. Insert into database
        let notification = sqlx::query_as::<_, Notification>(
            r#"INSERT INTO notifications (tenant_id, user_id, title, body, category, priority, deep_link, related_id, source, created_by)
               VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
               RETURNING *"#,
        )
        .bind(params.tenant_id)
        .bind(user_id)
        .bind(&params.title)
        .bind(&params.body)
        .bind(params.category.as_str())
        .bind(params.priority.as_str())
        .bind(&params.deep_link)
        .bind(None::<Uuid>)  // related_id
        .bind(NotificationSource::Manual.as_str())
        .bind(Some(params.sender_id))
        .fetch_one(db)
        .await?;
        
        // 2. Update channels_sent
        let _ = sqlx::query(
            "UPDATE notifications SET channels_sent = $1, delivered_at = NOW() WHERE id = $2",
        )
        .bind(serde_json::json!(["push"]))
        .bind(notification.id)
        .execute(db)
        .await;

        tracing::info!(
            "Notification sent: {} -> user {} ({})",
            notification.title,
            notification.user_id,
            params.category.as_str()
        );
        
        results.push(notification);
    }
    Ok(results)
}

/// Background notification worker task.
/// Runs periodically to check for automatic triggers.
pub async fn notification_worker(state: Arc<AppState>) {
    tracing::info!("Notification worker started");
    let mut interval = tokio::time::interval(tokio::time::Duration::from_secs(300));

    loop {
        interval.tick().await;

        if let Err(e) = check_automatic_triggers(&state).await {
            tracing::error!("Notification worker error: {}", e);
        }
    }
}

/// Check all automatic trigger conditions.
async fn check_automatic_triggers(state: &Arc<AppState>) -> anyhow::Result<()> {
    tracing::debug!("Checking automatic notification triggers...");

    // Check for overdue invoices (fee reminders)
    check_overdue_fees(state).await?;

    // Check for missing attendance (absent students today)
    if let Err(e) = check_missing_attendance(state).await {
        tracing::warn!("Attendance alert check failed: {}", e);
    }

    Ok(())
}

/// Check for students marked absent today and trigger parent notifications.
async fn check_missing_attendance(state: &Arc<AppState>) -> anyhow::Result<()> {
    // Find students marked absent today
    let absent_students = sqlx::query_as::<_, (Uuid, String, Uuid)>(
        r#"
        SELECT a.student_id, s.first_name || ' ' || s.last_name as student_name, s.school_id
        FROM attendance a
        JOIN students s ON s.id = a.student_id
        WHERE a.attendance_date = CURRENT_DATE
        AND a.status = 'absent'
        AND s.school_id = a.school_id
        LIMIT 100
        "#,
    )
    .fetch_all(&state.db)
    .await?;

    let mut redis = state.redis.clone();
    for (student_id, student_name, tenant_id) in absent_students {
        // Find parent user for this student via parent_student_links
        let parent = sqlx::query_as::<_, (Uuid,)>(
            r#"SELECT psl.parent_user_id
               FROM parent_student_links psl
               WHERE psl.student_id = $1
               AND psl.has_portal_access = true
               LIMIT 1"#,
        )
        .bind(student_id)
        .fetch_optional(&state.db)
        .await?;

        if let Some((parent_user_id,)) = parent {
            let absence_msg = format!(
                "{} was marked absent today ({}). Please contact the school if this is unexpected.",
                student_name,
                chrono::Utc::now().date_naive()
            );

            // Create in-app notification for parent about absent student
            let _ = create_and_send(
                &state.db,
                &mut redis,
                crate::models::notification::CreateNotification {
                    tenant_id,
                    user_id: parent_user_id,
                    title: format!("Attendance Alert: {}", student_name),
                    body: absence_msg.clone(),
                    category: crate::models::notification::NotificationCategory::Attendance,
                    priority: crate::models::notification::NotificationPriority::Urgent,
                    deep_link: None,
                    related_id: Some(student_id),
                    source: crate::models::notification::NotificationSource::System,
                    created_by: None,
                },
            )
            .await;

            // Also send WhatsApp message to parent if phone number is available
            let parent_phone = sqlx::query_as::<_, (Option<String>,)>(
                "SELECT phone FROM users WHERE id = $1 LIMIT 1",
            )
            .bind(parent_user_id)
            .fetch_optional(&state.db)
            .await
            .ok()
            .flatten();

            if let Some((Some(phone),)) = parent_phone {
                let wa_msg = format!(
                    "📚 Attendance Alert\n\n{}\n\n— SIS School Management",
                    absence_msg
                );
                let _ = send_whatsapp_message(&tenant_id, &phone, &wa_msg).await;
            }
        }
    }
    Ok(())
}

/// Trigger a fee payment confirmation notification for a parent user.
pub async fn trigger_fee_payment_confirmation(
    db: &sqlx::PgPool,
    redis: &mut redis::aio::ConnectionManager,
    tenant_id: Uuid,
    parent_user_id: Uuid,
    student_name: &str,
    amount: f64,
    receipt_number: &str,
) -> anyhow::Result<()> {
    let fee_msg = format!(
        "Payment of {:.2} for {} has been received. Receipt: {}",
        amount, student_name, receipt_number
    );

    create_and_send(
        db,
        redis,
        crate::models::notification::CreateNotification {
            tenant_id,
            user_id: parent_user_id,
            title: "Fee Payment Confirmed".to_string(),
            body: fee_msg.clone(),
            category: crate::models::notification::NotificationCategory::Fee,
            priority: crate::models::notification::NotificationPriority::Normal,
            deep_link: Some("/parent/fees".to_string()),
            related_id: None,
            source: crate::models::notification::NotificationSource::System,
            created_by: None,
        },
    )
    .await?;

    // Also send WhatsApp confirmation to parent if phone number available
    let parent_phone = sqlx::query_as::<_, (Option<String>,)>(
        "SELECT phone FROM users WHERE id = $1 LIMIT 1",
    )
    .bind(parent_user_id)
    .fetch_optional(db)
    .await
    .ok()
    .flatten();

    if let Some((Some(phone),)) = parent_phone {
        let wa_msg = format!(
            "✅ Fee Payment Confirmed\n\n{}\n\n— SIS School Management",
            fee_msg
        );
        let _ = send_whatsapp_message(&tenant_id, &phone, &wa_msg).await;
    }

    Ok(())
}

/// Check for overdue/upcoming fee payments and send notifications.
async fn check_overdue_fees(state: &Arc<AppState>) -> anyhow::Result<()> {
    // Find invoices that are due within 3 days or overdue, and haven't been notified recently
    let overdue_invoices = sqlx::query_as::<
        _,
        (Uuid, Uuid, Uuid, f64, chrono::NaiveDate, String, String),
    >(
        r#"SELECT i.school_id, i.id, i.student_id, i.due_amount, i.due_date, s.first_name, s.last_name
           FROM student_fees i
           JOIN students s ON i.student_id = s.id
           WHERE i.status = 'pending'
           AND i.due_date <= CURRENT_DATE + INTERVAL '3 days'
           LIMIT 100"#,
    )
    .fetch_all(&state.db)
    .await?;

    let mut redis = state.redis.clone();
    for (tenant_id, invoice_id, student_id, amount, due_date, first_name, last_name) in
        overdue_invoices
    {
        // Find parent user for this student
        let parent = sqlx::query_as::<_, (Uuid,)>(
            "SELECT u.id FROM users u JOIN students s ON s.guardian_email = u.email WHERE s.id = $1 AND u.role = 'parent' LIMIT 1",
        )
        .bind(student_id)
        .fetch_optional(&state.db)
        .await?;

        if let Some((parent_user_id,)) = parent {
            let is_overdue = due_date < chrono::Utc::now().date_naive();
            let student_name = format!("{} {}", first_name, last_name);
            if let Err(e) = trigger_fee_due(
                &state.db,
                &mut redis,
                FeeDueParams {
                    tenant_id,
                    parent_user_id,
                    student_name,
                    invoice_id,
                    amount,
                    due_date: due_date.to_string(),
                    is_overdue,
                },
            )
            .await
            {
                tracing::warn!(
                    "Failed to send fee notification for invoice {}: {}",
                    invoice_id,
                    e
                );
            }
        }
    }

    Ok(())
}
