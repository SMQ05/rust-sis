use sqlx::PgPool;
use anyhow::Result;

/// Seed SaaS initial data (plans, feature flags, settings)
pub async fn seed_saas_data(pool: &PgPool) -> Result<()> {
    println!("🌱 Seeding SaaS initial data...");

    // Seed SaaS Plans — only 2 standard plans (Basic & Premium Communication)
    let plans: Vec<(&str, &str, &str, &str, f64, f64, &str, i32, i32, i32, i32, &str)> = vec![
        ("basic_communication", "Basic Communication", "Standard messaging with TextBee SMS and Baileys WhatsApp integration", "per_student", 0.0, 1.0, "monthly", 0, 999, 0, 100, r#"["sms","whatsapp","textbee_integration","baileys_integration","standard_messaging"]"#),
        ("premium_communication", "Premium Communication", "Full-featured with branded messaging, AI chatbots, email sending, and official WhatsApp", "per_student", 0.0, 2.0, "monthly", 0, 999, 0, 500, r#"["sms","whatsapp","branded_messaging","ai_chatbot","email_sending","official_whatsapp","branded_sms","dedicated_whatsapp"]"#),
    ];

    for (slug, name, description, billing_type, base_price, per_student_price, billing_cycle, max_students, max_campuses, max_staff, storage_gb, features) in plans {
        sqlx::query(
            r#"
            INSERT INTO saas_plans (
                slug, name, description, billing_type, base_price, per_student_price,
                billing_cycle, max_students, max_campuses, max_staff, storage_limit_gb,
                features, modules, is_active, is_featured, trial_days,
                created_at, updated_at
            ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, NOW(), NOW())
            ON CONFLICT (slug) DO UPDATE SET
                name = EXCLUDED.name,
                description = EXCLUDED.description,
                base_price = EXCLUDED.base_price,
                updated_at = NOW()
            "#
        )
        .bind(slug)
        .bind(name)
        .bind(description)
        .bind(billing_type)
        .bind(base_price)
        .bind(per_student_price)
        .bind(billing_cycle)
        .bind(max_students)
        .bind(max_campuses)
        .bind(max_staff)
        .bind(storage_gb)
        .bind(features)
        .bind("[]")
        .bind(true)
        .bind(if slug == "premium_communication" { true } else { false })
        .bind(14)
        .execute(pool)
        .await?;
    }
    println!("✅ SaaS plans seeded");

    // Seed Feature Flags
    let feature_flags = vec![
        ("ai_chatbot", "AI Chatbot", "Enable AI-powered chatbot for support", "system", "none", 0),
        ("advanced_analytics", "Advanced Analytics", "Enable advanced reporting and analytics", "analytics", "none", 0),
        ("online_exams", "Online Exams", "Enable online examination system", "exam", "none", 0),
        ("parent_portal", "Parent Portal", "Enable parent portal access", "communication", "none", 0),
        ("transport_tracking", "Transport Tracking", "Enable bus tracking", "system", "none", 0),
        ("hostel_management", "Hostel Management", "Enable hostel/ dormitory management", "system", "none", 0),
        ("library_system", "Library System", "Enable library management", "system", "none", 0),
        ("inventory_system", "Inventory System", "Enable inventory management", "system", "none", 0),
        ("fee_installments", "Fee Installments", "Enable fee payment in installments", "finance", "none", 0),
        ("mobile_app", "Mobile App", "Enable mobile app access", "system", "none", 0),
    ];

    for (key, name, description, category, enabled_for, rollout) in feature_flags {
        sqlx::query(
            r#"
            INSERT INTO feature_flags (
                feature_key, feature_name, description, category,
                enabled_for, rollout_percentage, created_at, updated_at
            ) VALUES ($1, $2, $3, $4, $5, $6, NOW(), NOW())
            ON CONFLICT (feature_key) DO UPDATE SET
                feature_name = EXCLUDED.feature_name,
                description = EXCLUDED.description
            "#
        )
        .bind(key)
        .bind(name)
        .bind(description)
        .bind(category)
        .bind(enabled_for)
        .bind(rollout)
        .execute(pool)
        .await?;
    }
    println!("✅ Feature flags seeded");

    // Seed SaaS Settings
    let settings = vec![
        ("general", "platform_name", "Kynex SIS", "string", true),
        ("general", "platform_email", "support@kynex.app", "string", true),
        ("general", "support_email", "support@kynex.app", "string", true),
        ("general", "default_timezone", "UTC", "string", true),
        ("general", "default_currency", "USD", "string", true),
        ("general", "date_format", "YYYY-MM-DD", "string", true),
        ("security", "require_2fa", "false", "boolean", true),
        ("security", "session_timeout_minutes", "60", "integer", true),
        ("security", "max_login_attempts", "5", "integer", true),
        ("security", "password_min_length", "8", "integer", true),
        ("email", "smtp_host", "", "string", true),
        ("email", "smtp_port", "587", "integer", true),
        ("email", "smtp_user", "", "string", true),
        ("email", "smtp_password", "", "string", true),
        ("email", "smtp_from", "noreply@kynex.app", "string", true),
        ("email", "enable_email_notifications", "true", "boolean", true),
        ("sms", "sms_provider", "twilio", "string", true),
        ("sms", "twilio_sid", "", "string", true),
        ("sms", "twilio_token", "", "string", true),
        ("sms", "twilio_phone", "", "string", true),
        ("payment", "stripe_enabled", "false", "boolean", true),
        ("payment", "stripe_key", "", "string", true),
        ("payment", "stripe_secret", "", "string", true),
        ("payment", "paypal_enabled", "false", "boolean", true),
        ("branding", "logo_url", "", "string", true),
        ("branding", "favicon_url", "", "string", true),
        ("branding", "primary_color", "#3b82f6", "string", true),
    ];

    for (category, key, value, data_type, is_editable) in settings {
        sqlx::query(
            r#"
            INSERT INTO system_settings (category, key, value, data_type, is_editable, created_at, updated_at)
            VALUES ($1, $2, $3, $4, $5, NOW(), NOW())
            ON CONFLICT (category, key) DO UPDATE SET
                value = EXCLUDED.value,
                updated_at = NOW()
            "#
        )
        .bind(category)
        .bind(key)
        .bind(value)
        .bind(data_type)
        .bind(is_editable)
        .execute(pool)
        .await?;
    }
    println!("✅ SaaS settings seeded");

    // Seed demo school (tenant)
    let now = chrono::Utc::now();
    let trial_ends = now + chrono::Duration::days(14);

    sqlx::query(
        r#"
        INSERT INTO saas_schools (
            subdomain, custom_domain, name, code, email, phone, address,
            city, state, country, postal_code, website, plan_id,
            timezone, currency, language, subscription_status, trial_ends_at,
            current_students_count, current_staff_count, current_campuses_count,
            is_active, is_verified, created_at, updated_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22, $23, NOW(), NOW())
        ON CONFLICT (subdomain) DO UPDATE SET
            name = EXCLUDED.name,
            updated_at = NOW()
        "#
    )
    .bind("demo")
    .bind(None::<String>)
    .bind("Demo School")
    .bind("DEMO001")
    .bind("admin@demo.school")
    .bind("+1-555-0100")
    .bind("123 Education Street")
    .bind("New York")
    .bind("NY")
    .bind("US")
    .bind("10001")
    .bind("https://demo.school")
    .bind(None::<String>)
    .bind("America/New_York")
    .bind("USD")
    .bind("en")
    .bind("trial")
    .bind(trial_ends)
    .bind(0)
    .bind(0)
    .bind(1)
    .bind(true)
    .bind(true)
    .execute(pool)
    .await?;
    println!("✅ Demo school seeded");

    println!("✅ All SaaS data seeded successfully");
    Ok(())
}
