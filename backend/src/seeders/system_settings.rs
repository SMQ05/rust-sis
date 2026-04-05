use sqlx::PgPool;
use anyhow::Result;

/// Seed system settings
pub async fn seed_system_settings(pool: &PgPool, tenant_id: i32) -> Result<()> {
    println!("🌱 Seeding system settings...");
    
    let settings = vec![
        ("school_name", "Greenfield Academy"),
        ("school_address", "123 Education Street, City"),
        ("school_phone", "+92-300-1234567"),
        ("school_email", "info@greenfield.edu"),
        ("school_website", "https://greenfield.edu"),
        ("currency", "PKR"),
        ("currency_symbol", "₨"),
        ("date_format", "dd/mm/yyyy"),
        ("time_format", "12"),
        ("timezone", "Asia/Karachi"),
        ("language", "en"),
        ("session_start", "04/01/"),
        ("session_end", "03/31/"),
        ("attendance_type", "subject"),
        ("mark_system", "percentage"),
        ("fee_due_days", "10"),
        ("library_fine_per_day", "50"),
        ("transport_fine_per_day", "100"),
        ("allowed_file_types", "jpg,jpeg,png,pdf,doc,docx"),
        ("max_file_size", "2048"),
        ("email_protocol", "smtp"),
        ("sms_gateway", "twilio"),
        ("maintenance_mode", "false"),
    ];
    
    for (key, value) in settings {
        sqlx::query(
            r#"
            INSERT INTO system_settings (tenant_id, key, value, created_at, updated_at)
            VALUES ($1, $2, $3, NOW(), NOW())
            ON CONFLICT (tenant_id, key) DO UPDATE SET
            value = EXCLUDED.value,
            updated_at = NOW()
            "#
        )
        .bind(tenant_id)
        .bind(key)
        .bind(value)
        .execute(pool)
        .await?;
    }
    
    println!("✅ System settings seeded successfully");
    Ok(())
}
