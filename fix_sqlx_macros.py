#!/usr/bin/env python3
"""
Script to convert SQLx macros to non-macro versions.
Converts:
- sqlx::query_as!(Type, ...) -> sqlx::query_as::<_, Type>(...)
- sqlx::query!(...) -> sqlx::query(...)
"""

import re
import sys
from pathlib import Path

def fix_file(filepath):
    """Fix SQLx macros in a single file."""
    with open(filepath, 'r') as f:
        content = f.read()
    
    original = content
    
    # Pattern 1: sqlx::query_as!(Type, "...", params) -> sqlx::query_as::<_, Type>("...").bind(params)
    # This is a complex pattern that requires handling nested parentheses and quotes
    
    # Simple approach: Find all sqlx::query_as! occurrences and convert them
    # Pattern: sqlx::query_as!(TypeName,
    content = re.sub(
        r'sqlx::query_as!\((\w+),',
        r'sqlx::query_as::<_, \1>(',
        content
    )
    
    # Pattern for sqlx::query! without type annotation
    content = re.sub(
        r'sqlx::query!\(',
        r'sqlx::query(',
        content
    )
    
    if content != original:
        with open(filepath, 'w') as f:
            f.write(content)
        print(f"Fixed: {filepath}")
        return True
    return False


def main():
    handlers_dir = Path("backend/src/handlers")
    
    # Files known to have issues
    files_to_fix = [
        "attendance.rs",
        "classes.rs", 
        "exams.rs",
        "staff.rs",
        "students.rs",
        "bank_payments.rs",
    ]
    
    # Also check saas subdirectory
    saas_dir = handlers_dir / "saas"
    saas_files = [
        "support.rs",
        "schools.rs",
    ]
    
    fixed_count = 0
    
    for filename in files_to_fix:
        filepath = handlers_dir / filename
        if filepath.exists():
            if fix_file(filepath):
                fixed_count += 1
    
    for filename in saas_files:
        filepath = saas_dir / filename
        if filepath.exists():
            if fix_file(filepath):
                fixed_count += 1
    
    print(f"\nTotal files fixed: {fixed_count}")


if __name__ == "__main__":
    main()
