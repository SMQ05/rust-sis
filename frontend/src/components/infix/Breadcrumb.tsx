"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronRight, Home } from "lucide-react";

// ============================================
// Route Title Mapping
// ============================================

const routeTitles: Record<string, string> = {
  "infix": "Infix",
  "admin": "Admin",
  "dashboard": "Dashboard",
  "students": "Student Info",
  "admission": "Student Admission",
  "list": "Student List",
  "categories": "Student Categories",
  "promotion": "Student Promotion",
  "disabled": "Disabled Students",
  "academic": "Academics",
  "classes": "Class",
  "sections": "Section",
  "subjects": "Subject",
  "routine": "Class Routine",
  "years": "Academic Year",
  "teacher-assign": "Teacher Assign",
  "hr": "HR / Payroll",
  "staff": "Staff",
  "add": "Add Staff",
  "departments": "Departments",
  "designations": "Designations",
  "payroll": "Payroll",
  "attendance": "Attendance",
  "leave": "Leave",
  "examination": "Examination",
  "exams": "Exam List",
  "schedule": "Exam Schedule",
  "marks": "Marks Entry",
  "grades": "Grades",
  "results": "Results",
  "merit": "Merit List",
  "fees": "Fees Collection",
  "master": "Fee Master",
  "collect": "Collect Fee",
  "due": "Due Fees",
  "payments": "Fee Payments",
  "reports": "Reports",
  "discount": "Fee Discount",
  "communication": "Communication",
  "notices": "Notice Board",
  "events": "Events",
  "sms": "SMS",
  "news": "News",
  "library": "Library",
  "books": "Books",
  "members": "Members",
  "transport": "Transport",
  "routes": "Routes",
  "vehicles": "Vehicles",
  "assign": "Assign Transport",
  "dormitory": "Dormitory",
  "buildings": "Buildings",
  "room-types": "Room Types",
  "rooms": "Rooms",
  "allocation": "Allocation",
  "inventory": "Inventory",
  "items": "Items",
  "stores": "Stores",
  "suppliers": "Suppliers",
  "issue": "Issue",
  "receive": "Receive",
  "system": "System Settings",
  "general": "General Settings",
  "roles": "Roles & Permissions",
  "backup": "Backup",
  "audit": "Audit Logs",
};

// ============================================
// Types
// ============================================

interface BreadcrumbItem {
  label: string;
  path: string;
  isActive: boolean;
}

interface BreadcrumbProps {
  customTitle?: string;
  customItems?: { label: string; path?: string }[];
}

// ============================================
// Main Component
// ============================================

export function Breadcrumb({ customTitle, customItems }: BreadcrumbProps) {
  const pathname = usePathname();
  
  // Generate breadcrumb items from pathname
  const generateBreadcrumbItems = (): BreadcrumbItem[] => {
    if (customItems) {
      return customItems.map((item, index) => ({
        label: item.label,
        path: item.path || pathname,
        isActive: index === customItems.length - 1,
      }));
    }

    const paths = pathname.split("/").filter(Boolean);
    const items: BreadcrumbItem[] = [
      { label: "Home", path: "/infix/admin/dashboard", isActive: false },
    ];

    let currentPath = "";
    paths.forEach((path, index) => {
      currentPath += `/${path}`;
      // Skip 'infix' and 'admin' from the visible breadcrumb
      if (path === "infix" || path === "admin") return;
      
      items.push({
        label: routeTitles[path] || path.charAt(0).toUpperCase() + path.slice(1),
        path: currentPath,
        isActive: index === paths.length - 1,
      });
    });

    return items;
  };

  const items = generateBreadcrumbItems();
  const currentPageTitle = customTitle || items[items.length - 1]?.label || "Page";

  return (
    <div className="infix-breadcrumb">
      <h1 className="infix-breadcrumb-title">{currentPageTitle}</h1>
      <nav className="infix-breadcrumb-path">
        {items.map((item, index) => (
          <React.Fragment key={item.path + index}>
            {index === 0 ? (
              <Link
                href={item.path}
                className="infix-breadcrumb-item flex items-center gap-1"
              >
                <Home size={14} />
                {item.label}
              </Link>
            ) : item.isActive ? (
              <span className="infix-breadcrumb-item active">{item.label}</span>
            ) : (
              <Link href={item.path} className="infix-breadcrumb-item">
                {item.label}
              </Link>
            )}
            {index < items.length - 1 && (
              <ChevronRight size={14} className="infix-breadcrumb-separator" />
            )}
          </React.Fragment>
        ))}
      </nav>
    </div>
  );
}

// ============================================
// Simple Breadcrumb for use in other components
// ============================================

export function SimpleBreadcrumb({
  items,
}: {
  items: { label: string; href?: string }[];
}) {
  return (
    <nav className="flex items-center gap-2 text-sm mb-4">
      <Link
        href="/infix/admin/dashboard"
        className="text-[#828bb2] hover:text-[#7c32ff] flex items-center gap-1"
      >
        <Home size={14} />
        Home
      </Link>
      {items.map((item, index) => (
        <React.Fragment key={index}>
          <ChevronRight size={14} className="text-[#828bb2]" />
          {item.href ? (
            <Link
              href={item.href}
              className="text-[#828bb2] hover:text-[#7c32ff]"
            >
              {item.label}
            </Link>
          ) : (
            <span className="text-[#7c32ff]">{item.label}</span>
          )}
        </React.Fragment>
      ))}
    </nav>
  );
}
