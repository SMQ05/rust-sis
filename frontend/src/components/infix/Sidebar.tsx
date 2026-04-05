"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Users,
  GraduationCap,
  BookOpen,
  Wallet,
  Calendar,
  FileText,
  Settings,
  ChevronRight,
  Menu,
  X,
  School,
  Building2,
  Award,
  Bus,
  BedDouble,
  Library,
  ShoppingCart,
  MessageSquare,
  BarChart3,
  Shield,
  UserCog,
} from "lucide-react";
import { cn } from "@/lib/utils";

// ============================================
// Types
// ============================================

interface SubMenuItem {
  name: string;
  path: string;
  icon?: React.ReactNode;
}

interface MenuItem {
  name: string;
  icon: React.ReactNode;
  path?: string;
  children?: SubMenuItem[];
}

interface SidebarProps {
  isOpen: boolean;
  onClose: () => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
}

// ============================================
// Menu Configuration
// ============================================

const menuItems: MenuItem[] = [
  {
    name: "Dashboard",
    icon: <LayoutDashboard size={20} />,
    path: "/infix/admin/dashboard",
  },
  {
    name: "Student Info",
    icon: <GraduationCap size={20} />,
    children: [
      { name: "Student Admission", path: "/infix/admin/students/admission" },
      { name: "Student List", path: "/infix/admin/students/list" },
      { name: "Student Categories", path: "/infix/admin/students/categories" },
      { name: "Student Promotion", path: "/infix/admin/students/promotion" },
      { name: "Disabled Students", path: "/infix/admin/students/disabled" },
    ],
  },
  {
    name: "Academics",
    icon: <BookOpen size={20} />,
    children: [
      { name: "Class", path: "/infix/admin/academic/classes" },
      { name: "Section", path: "/infix/admin/academic/sections" },
      { name: "Subject", path: "/infix/admin/academic/subjects" },
      { name: "Class Routine", path: "/infix/admin/academic/routine" },
      { name: "Academic Year", path: "/infix/admin/academic/years" },
      { name: "Teacher Assign", path: "/infix/admin/academic/teacher-assign" },
    ],
  },
  {
    name: "HR / Payroll",
    icon: <UserCog size={20} />,
    children: [
      { name: "Add Staff", path: "/infix/admin/hr/staff/add" },
      { name: "Staff List", path: "/infix/admin/hr/staff" },
      { name: "Departments", path: "/infix/admin/hr/departments" },
      { name: "Designations", path: "/infix/admin/hr/designations" },
      { name: "Payroll", path: "/infix/admin/hr/payroll" },
      { name: "Attendance", path: "/infix/admin/hr/attendance" },
      { name: "Leave", path: "/infix/admin/hr/leave" },
    ],
  },
  {
    name: "Examination",
    icon: <Award size={20} />,
    children: [
      { name: "Exam List", path: "/infix/admin/examination/exams" },
      { name: "Exam Schedule", path: "/infix/admin/examination/schedule" },
      { name: "Marks Entry", path: "/infix/admin/examination/marks" },
      { name: "Grades", path: "/infix/admin/examination/grades" },
      { name: "Results", path: "/infix/admin/examination/results" },
      { name: "Merit List", path: "/infix/admin/examination/merit" },
    ],
  },
  {
    name: "Fees Collection",
    icon: <Wallet size={20} />,
    children: [
      { name: "Fee Master", path: "/infix/admin/fees/master" },
      { name: "Collect Fee", path: "/infix/admin/fees/collect" },
      { name: "Due Fees", path: "/infix/admin/fees/due" },
      { name: "Fee Payments", path: "/infix/admin/fees/payments" },
      { name: "Fee Reports", path: "/infix/admin/fees/reports" },
      { name: "Fee Discount", path: "/infix/admin/fees/discount" },
    ],
  },
  {
    name: "Attendance",
    icon: <Calendar size={20} />,
    children: [
      { name: "Student Attendance", path: "/infix/admin/attendance/students" },
      { name: "Staff Attendance", path: "/infix/admin/attendance/staff" },
      { name: "Attendance Report", path: "/infix/admin/attendance/reports" },
    ],
  },
  {
    name: "Communication",
    icon: <MessageSquare size={20} />,
    children: [
      { name: "Notice Board", path: "/infix/admin/communication/notices" },
      { name: "Events", path: "/infix/admin/communication/events" },
      { name: "SMS", path: "/infix/admin/communication/sms" },
      { name: "News", path: "/infix/admin/communication/news" },
    ],
  },
  {
    name: "Library",
    icon: <Library size={20} />,
    children: [
      { name: "Books", path: "/infix/admin/library/books" },
      { name: "Categories", path: "/infix/admin/library/categories" },
      { name: "Issue Book", path: "/infix/admin/library/issue" },
      { name: "Members", path: "/infix/admin/library/members" },
      { name: "Reports", path: "/infix/admin/library/reports" },
    ],
  },
  {
    name: "Transport",
    icon: <Bus size={20} />,
    children: [
      { name: "Routes", path: "/infix/admin/transport/routes" },
      { name: "Vehicles", path: "/infix/admin/transport/vehicles" },
      { name: "Assign Transport", path: "/infix/admin/transport/assign" },
      { name: "Student Transport", path: "/infix/admin/transport/students" },
    ],
  },
  {
    name: "Dormitory",
    icon: <BedDouble size={20} />,
    children: [
      { name: "Buildings", path: "/infix/admin/dormitory/buildings" },
      { name: "Room Types", path: "/infix/admin/dormitory/room-types" },
      { name: "Rooms", path: "/infix/admin/dormitory/rooms" },
      { name: "Allocation", path: "/infix/admin/dormitory/allocation" },
    ],
  },
  {
    name: "Inventory",
    icon: <ShoppingCart size={20} />,
    children: [
      { name: "Items", path: "/infix/admin/inventory/items" },
      { name: "Categories", path: "/infix/admin/inventory/categories" },
      { name: "Stores", path: "/infix/admin/inventory/stores" },
      { name: "Suppliers", path: "/infix/admin/inventory/suppliers" },
      { name: "Issue", path: "/infix/admin/inventory/issue" },
      { name: "Receive", path: "/infix/admin/inventory/receive" },
    ],
  },
  {
    name: "Reports",
    icon: <BarChart3 size={20} />,
    children: [
      { name: "Student Reports", path: "/infix/admin/reports/students" },
      { name: "Fee Reports", path: "/infix/admin/reports/fees" },
      { name: "Exam Reports", path: "/infix/admin/reports/examination" },
      { name: "Attendance Reports", path: "/infix/admin/reports/attendance" },
      { name: "Payroll Reports", path: "/infix/admin/reports/payroll" },
      { name: "Library Reports", path: "/infix/admin/reports/library" },
    ],
  },
  {
    name: "System Settings",
    icon: <Settings size={20} />,
    children: [
      { name: "General Settings", path: "/infix/admin/system/general" },
      { name: "Roles & Permissions", path: "/infix/admin/system/roles" },
      { name: "Backup", path: "/infix/admin/system/backup" },
      { name: "Audit Logs", path: "/infix/admin/system/audit" },
    ],
  },
];

// ============================================
// Components
// ============================================

function MenuItemComponent({
  item,
  pathname,
  collapsed,
}: {
  item: MenuItem;
  pathname: string;
  collapsed: boolean;
}) {
  const [isOpen, setIsOpen] = useState(() => {
    if (item.children) {
      return item.children.some((child) => pathname.startsWith(child.path));
    }
    return false;
  });

  const isActive = item.path ? pathname === item.path : false;
  const hasActiveChild = item.children
    ? item.children.some((child) => pathname.startsWith(child.path))
    : false;

  if (item.children) {
    return (
      <div className="infix-menu-group">
        <button
          className={cn("infix-menu-item", hasActiveChild && "active")}
          onClick={() => !collapsed && setIsOpen(!isOpen)}
        >
          <span className="icon">{item.icon}</span>
          {!collapsed && (
            <>
              <span className="text">{item.name}</span>
              <ChevronRight
                size={16}
                className={cn("infix-menu-arrow", isOpen && "open")}
              />
            </>
          )}
        </button>
        {!collapsed && (
          <div className={cn("infix-submenu", isOpen ? "open" : "closed")}>
            {item.children.map((child) => (
              <Link
                key={child.path}
                href={child.path}
                className={cn(
                  "infix-menu-item",
                  pathname === child.path && "active"
                )}
              >
                <span className="text">{child.name}</span>
              </Link>
            ))}
          </div>
        )}
      </div>
    );
  }

  return (
    <Link
      href={item.path || "#"}
      className={cn("infix-menu-item", isActive && "active")}
    >
      <span className="icon">{item.icon}</span>
      {!collapsed && <span className="text">{item.name}</span>}
    </Link>
  );
}

// ============================================
// Main Sidebar Component
// ============================================

export function Sidebar({
  isOpen,
  onClose,
  collapsed,
  onToggleCollapse,
}: SidebarProps) {
  const pathname = usePathname();

  return (
    <>
      {/* Mobile Overlay */}
      {isOpen && (
        <div
          className="fixed inset-0 bg-black/50 z-[999] lg:hidden"
          onClick={onClose}
        />
      )}

      {/* Sidebar */}
      <aside
        className={cn(
          "infix-sidebar",
          collapsed && "collapsed",
          isOpen && "open"
        )}
      >
        {/* Logo */}
        <div className="infix-sidebar-logo">
          <Link href="/infix/admin/dashboard" className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-[#7c32ff] to-[#c738d8] flex items-center justify-center flex-shrink-0">
              <School className="text-white" size={24} />
            </div>
            {!collapsed && (
              <div className="flex flex-col">
                <span className="text-lg font-bold text-[#415094]">Kynex</span>
                <span className="text-xs text-[#828bb2]">School System</span>
              </div>
            )}
          </Link>
        </div>

        {/* Menu */}
        <nav className="infix-sidebar-menu">
          {menuItems.map((item) => (
            <MenuItemComponent
              key={item.name}
              item={item}
              pathname={pathname}
              collapsed={collapsed}
            />
          ))}
        </nav>

        {/* Collapse Toggle (Desktop only) */}
        <button
          className="hidden lg:flex items-center justify-center w-full py-4 border-t border-[#e5e5e5] text-[#828bb2] hover:text-[#7c32ff] transition-colors"
          onClick={onToggleCollapse}
        >
          {collapsed ? <Menu size={20} /> : <X size={20} />}
        </button>
      </aside>
    </>
  );
}
