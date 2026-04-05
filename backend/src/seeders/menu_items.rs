use sqlx::PgPool;
use anyhow::Result;

/// Seed menu items for navigation
pub async fn seed_menu_items(pool: &PgPool) -> Result<()> {
    println!("🌱 Seeding menu items...");
    
    // Clear existing menu items
    sqlx::query("DELETE FROM menu_items").execute(pool).await?;
    
    let menu_items = vec![
        // Dashboard
        ("Dashboard", "/admin/dashboard", "dashboard", None, 1, true, "LayoutDashboard"),
        
        // Students Section
        ("Student Information", "#", "students", None, 2, true, "Users"),
        ("Student Admission", "/admin/students/admission", "students", Some(2), 1, true, "Users"),
        ("Student List", "/admin/students/list", "students", Some(2), 2, true, "Users"),
        ("Student Categories", "/admin/students/categories", "students", Some(2), 3, true, "Users"),
        ("Student Promotion", "/admin/students/promotion", "students", Some(2), 4, true, "Users"),
        ("Import Student", "/admin/students/import", "students", Some(2), 5, true, "Users"),
        
        // Academic Section
        ("Academics", "#", "academic", None, 3, true, "GraduationCap"),
        ("Academic Years", "/admin/academic/years", "academic", Some(3), 1, true, "GraduationCap"),
        ("Classes", "/admin/academic/classes", "academic", Some(3), 2, true, "GraduationCap"),
        ("Sections", "/admin/academic/sections", "academic", Some(3), 3, true, "GraduationCap"),
        ("Subjects", "/admin/academic/subjects", "academic", Some(3), 4, true, "GraduationCap"),
        ("Class Routine", "/admin/academic/routine", "academic", Some(3), 5, true, "GraduationCap"),
        
        // HR Section
        ("Human Resource", "#", "hr", None, 4, true, "Briefcase"),
        ("Staff Directory", "/admin/hr/staff", "hr", Some(4), 1, true, "Briefcase"),
        ("Departments", "/admin/hr/departments", "hr", Some(4), 2, true, "Briefcase"),
        ("Designations", "/admin/hr/designations", "hr", Some(4), 3, true, "Briefcase"),
        ("Attendance", "/admin/hr/attendance", "hr", Some(4), 4, true, "Briefcase"),
        ("Payroll", "/admin/hr/payroll", "hr", Some(4), 5, true, "Briefcase"),
        ("Leave", "/admin/hr/leave", "hr", Some(4), 6, true, "Briefcase"),
        
        // Examination Section
        ("Examination", "#", "examination", None, 5, true, "FileText"),
        ("Exam Types", "/admin/examination/exams", "examination", Some(5), 1, true, "FileText"),
        ("Exam Schedule", "/admin/examination/schedule", "examination", Some(5), 2, true, "FileText"),
        ("Marks Entry", "/admin/examination/marks", "examination", Some(5), 3, true, "FileText"),
        ("Grades", "/admin/examination/grades", "examination", Some(5), 4, true, "FileText"),
        ("Results", "/admin/examination/results", "examination", Some(5), 5, true, "FileText"),
        
        // Fees Section
        ("Fees Collection", "#", "fees", None, 6, true, "DollarSign"),
        ("Fee Master", "/admin/fees/master", "fees", Some(6), 1, true, "DollarSign"),
        ("Collect Fees", "/admin/fees/collect", "fees", Some(6), 2, true, "DollarSign"),
        ("Due Fees", "/admin/fees/due", "fees", Some(6), 3, true, "DollarSign"),
        ("Fee Discount", "/admin/fees/discount", "fees", Some(6), 4, true, "DollarSign"),
        
        // Library Section
        ("Library", "#", "library", None, 7, true, "BookOpen"),
        ("Book Categories", "/admin/library/categories", "library", Some(7), 1, true, "BookOpen"),
        ("Books", "/admin/library/books", "library", Some(7), 2, true, "BookOpen"),
        ("Issue/Return", "/admin/library/issue", "library", Some(7), 3, true, "BookOpen"),
        ("Members", "/admin/library/members", "library", Some(7), 4, true, "BookOpen"),
        
        // Accounts Section
        ("Accounts", "#", "accounts", None, 8, true, "Calculator"),
        ("Chart of Accounts", "/admin/accounts/chart-of-accounts", "accounts", Some(8), 1, true, "Calculator"),
        ("Income", "/admin/accounts/income", "accounts", Some(8), 2, true, "Calculator"),
        ("Expense", "/admin/accounts/expense", "accounts", Some(8), 3, true, "Calculator"),
        ("Bank Accounts", "/admin/accounts/bank", "accounts", Some(8), 4, true, "Calculator"),
        
        // Transport Section
        ("Transport", "/admin/transport/vehicles", "transport", None, 9, true, "Bus"),
        
        // Dormitory Section
        ("Dormitory", "/admin/dormitory/buildings", "dormitory", None, 10, true, "Building2"),
        
        // Inventory Section
        ("Inventory", "#", "inventory", None, 11, true, "Package"),
        ("Categories", "/admin/inventory/categories", "inventory", Some(11), 1, true, "Package"),
        ("Items", "/admin/inventory/items", "inventory", Some(11), 2, true, "Package"),
        ("Suppliers", "/admin/inventory/suppliers", "inventory", Some(11), 3, true, "Package"),
        
        // Communication Section
        ("Communication", "#", "communication", None, 12, true, "MessageSquare"),
        ("Notices", "/admin/communication/notices", "communication", Some(12), 1, true, "MessageSquare"),
        ("Events", "/admin/communication/events", "communication", Some(12), 2, true, "MessageSquare"),
        ("SMS/Email", "/admin/communication/sms", "communication", Some(12), 3, true, "MessageSquare"),
        
        // Reports Section
        ("Reports", "/admin/reports", "reports", None, 13, true, "BarChart3"),
        
        // Settings Section
        ("Settings", "/admin/settings", "settings", None, 14, true, "Settings"),
    ];
    
    for (name, url, section, parent_id, sort_order, is_active, icon) in menu_items {
        sqlx::query(
            r#"
            INSERT INTO menu_items (name, url, section, parent_id, sort_order, is_active, icon, created_at, updated_at)
            VALUES ($1, $2, $3, $4, $5, $6, $7, NOW(), NOW())
            "#
        )
        .bind(name)
        .bind(url)
        .bind(section)
        .bind(parent_id)
        .bind(sort_order)
        .bind(is_active)
        .bind(icon)
        .execute(pool)
        .await?;
    }
    
    println!("✅ Menu items seeded successfully");
    Ok(())
}
