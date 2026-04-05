use sqlx::PgPool;
use anyhow::Result;

/// Seed base setup tables (genders, blood groups, religions, etc.)
pub async fn seed_base_setups(pool: &PgPool) -> Result<()> {
    println!("🌱 Seeding base setups...");
    
    // Genders
    let genders = vec![
        ("Male", "male"),
        ("Female", "female"),
        ("Other", "other"),
    ];
    
    for (name, code) in genders {
        sqlx::query(
            r#"
            INSERT INTO genders (name, code, created_at, updated_at)
            VALUES ($1, $2, NOW(), NOW())
            ON CONFLICT (code) DO NOTHING
            "#
        )
        .bind(name)
        .bind(code)
        .execute(pool)
        .await?;
    }
    
    // Blood Groups
    let blood_groups = vec![
        "A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-",
    ];
    
    for group in blood_groups {
        sqlx::query(
            r#"
            INSERT INTO blood_groups (name, created_at, updated_at)
            VALUES ($1, NOW(), NOW())
            ON CONFLICT (name) DO NOTHING
            "#
        )
        .bind(group)
        .execute(pool)
        .await?;
    }
    
    // Religions
    let religions = vec![
        ("Islam", "islam"),
        ("Christianity", "christianity"),
        ("Hinduism", "hinduism"),
        ("Buddhism", "buddhism"),
        ("Sikhism", "sikhism"),
        ("Judaism", "judaism"),
        ("Other", "other"),
    ];
    
    for (name, code) in religions {
        sqlx::query(
            r#"
            INSERT INTO religions (name, code, created_at, updated_at)
            VALUES ($1, $2, NOW(), NOW())
            ON CONFLICT (code) DO NOTHING
            "#
        )
        .bind(name)
        .bind(code)
        .execute(pool)
        .await?;
    }
    
    // Nationalities
    let nationalities = vec![
        ("Pakistani", "pakistani"),
        ("Indian", "indian"),
        ("Bangladeshi", "bangladeshi"),
        ("American", "american"),
        ("British", "british"),
        ("Canadian", "canadian"),
        ("Other", "other"),
    ];
    
    for (name, code) in nationalities {
        sqlx::query(
            r#"
            INSERT INTO nationalities (name, code, created_at, updated_at)
            VALUES ($1, $2, NOW(), NOW())
            ON CONFLICT (code) DO NOTHING
            "#
        )
        .bind(name)
        .bind(code)
        .execute(pool)
        .await?;
    }
    
    // Marital Status
    let marital_statuses = vec![
        ("Married", "married"),
        ("Unmarried", "unmarried"),
        ("Divorced", "divorced"),
        ("Widowed", "widowed"),
    ];
    
    for (name, code) in marital_statuses {
        sqlx::query(
            r#"
            INSERT INTO marital_statuses (name, code, created_at, updated_at)
            VALUES ($1, $2, NOW(), NOW())
            ON CONFLICT (code) DO NOTHING
            "#
        )
        .bind(name)
        .bind(code)
        .execute(pool)
        .await?;
    }
    
    // Contract Types
    let contract_types = vec![
        ("Permanent", "permanent"),
        ("Contract", "contract"),
        ("Part-time", "part_time"),
        ("Internship", "internship"),
    ];
    
    for (name, code) in contract_types {
        sqlx::query(
            r#"
            INSERT INTO contract_types (name, code, created_at, updated_at)
            VALUES ($1, $2, NOW(), NOW())
            ON CONFLICT (code) DO NOTHING
            "#
        )
        .bind(name)
        .bind(code)
        .execute(pool)
        .await?;
    }
    
    // Fee Types
    let fee_types = vec![
        ("Tuition Fee", "tuition", "monthly"),
        ("Admission Fee", "admission", "one_time"),
        ("Registration Fee", "registration", "one_time"),
        ("Exam Fee", "exam", "per_exam"),
        ("Library Fee", "library", "yearly"),
        ("Transport Fee", "transport", "monthly"),
        ("Hostel Fee", "hostel", "monthly"),
    ];
    
    for (name, code, frequency) in fee_types {
        sqlx::query(
            r#"
            INSERT INTO fee_types (name, code, frequency, created_at, updated_at)
            VALUES ($1, $2, $3, NOW(), NOW())
            ON CONFLICT (code) DO NOTHING
            "#
        )
        .bind(name)
        .bind(code)
        .bind(frequency)
        .execute(pool)
        .await?;
    }
    
    // Leave Types
    let leave_types = vec![
        ("Casual Leave", "casual", 10, true),
        ("Sick Leave", "sick", 10, true),
        ("Annual Leave", "annual", 20, true),
        ("Maternity Leave", "maternity", 90, false),
        ("Paternity Leave", "paternity", 7, false),
        ("Unpaid Leave", "unpaid", 0, false),
    ];
    
    for (name, code, days, paid) in leave_types {
        sqlx::query(
            r#"
            INSERT INTO leave_types (name, code, allocated_days, is_paid, created_at, updated_at)
            VALUES ($1, $2, $3, $4, NOW(), NOW())
            ON CONFLICT (code) DO NOTHING
            "#
        )
        .bind(name)
        .bind(code)
        .bind(days)
        .bind(paid)
        .execute(pool)
        .await?;
    }
    
    // Income Heads
    let income_heads = vec![
        ("Donation", "donation"),
        ("Miscellaneous Income", "miscellaneous"),
        ("Rental Income", "rental"),
        ("Interest Income", "interest"),
        ("Grant Income", "grant"),
    ];
    
    for (name, code) in income_heads {
        sqlx::query(
            r#"
            INSERT INTO income_heads (name, code, created_at, updated_at)
            VALUES ($1, $2, NOW(), NOW())
            ON CONFLICT (code) DO NOTHING
            "#
        )
        .bind(name)
        .bind(code)
        .execute(pool)
        .await?;
    }
    
    // Expense Heads
    let expense_heads = vec![
        ("Utilities", "utilities"),
        ("Maintenance", "maintenance"),
        ("Stationery", "stationery"),
        ("Furniture", "furniture"),
        ("Equipment", "equipment"),
        ("Miscellaneous", "miscellaneous"),
    ];
    
    for (name, code) in expense_heads {
        sqlx::query(
            r#"
            INSERT INTO expense_heads (name, code, created_at, updated_at)
            VALUES ($1, $2, NOW(), NOW())
            ON CONFLICT (code) DO NOTHING
            "#
        )
        .bind(name)
        .bind(code)
        .execute(pool)
        .await?;
    }
    
    println!("✅ Base setups seeded successfully");
    Ok(())
}
