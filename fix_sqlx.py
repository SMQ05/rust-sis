#!/usr/bin/env python3
"""
Comprehensive SQLx macro fixer.
This script converts SQLx macros to non-macro versions.
"""

import re
from pathlib import Path

def process_file(filepath):
    """Process a single file and convert SQLx macros."""
    with open(filepath, 'r') as f:
        content = f.read()
    
    original = content
    
    # Pattern 1: sqlx::query_as!(Type, "...") -> sqlx::query_as::<_, Type>("...")
    # Match the basic pattern - this is a simplified approach
    content = re.sub(
        r'sqlx::query_as!\(\s*(\w+)\s*,',
        r'sqlx::query_as::<_, \1>(',
        content
    )
    
    # Pattern 2: sqlx::query!("...") -> sqlx::query("...")
    content = re.sub(
        r'sqlx::query!\(',
        r'sqlx::query(',
        content
    )
    
    if content != original:
        with open(filepath, 'w') as f:
            f.write(content)
        return True
    return False


def main():
    handlers_dir = Path("backend/src/handlers")
    
    # Get all .rs files in handlers directory
    files = list(handlers_dir.glob("*.rs"))
    
    # Also process saas subdirectory
    saas_dir = handlers_dir / "saas"
    if saas_dir.exists():
        files.extend(saas_dir.glob("*.rs"))
    
    fixed = []
    for filepath in files:
        if process_file(filepath):
            fixed.append(filepath.name)
    
    print(f"Fixed files: {fixed}")
    print(f"Total files modified: {len(fixed)}")


if __name__ == "__main__":
    main()
