"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  LayoutDashboard,
  Users,
  GraduationCap,
  Briefcase,
  FileText,
  DollarSign,
  BookOpen,
  Bus,
  Building2,
  Package,
  MessageSquare,
  BarChart3,
  Settings,
  ChevronDown,
  ChevronRight,
  X,
  School,
  LogOut,
  Calculator,
  Globe,
  Award,
  Shield,
  Activity,
  Database,
  Bell,
  Import,
} from "lucide-react";

interface SidebarProps {
  isOpen: boolean;
  onClose: () => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
}

interface NavItem {
  label: string;
  href?: string;
  icon: React.ElementType;
  children?: NavItem[];
}

const navigation: NavItem[] = [
  { label: "Dashboard", href: "/admin/dashboard", icon: LayoutDashboard },
  {
    label: "Students",
    icon: Users,
    children: [
      { label: "Student Admission", href: "/admin/students/admission", icon: Users },
      { label: "Student List", href: "/admin/students/list", icon: Users },
      { label: "Categories", href: "/admin/students/categories", icon: Users },
      { label: "Promotion", href: "/admin/students/promotion", icon: Users },
      { label: "Import", href: "/admin/students/import", icon: Users },
    ],
  },
  {
    label: "Academic",
    icon: GraduationCap,
    children: [
      { label: "Academic Years", href: "/admin/academic/years", icon: GraduationCap },
      { label: "Classes", href: "/admin/academic/classes", icon: GraduationCap },
      { label: "Sections", href: "/admin/academic/sections", icon: GraduationCap },
      { label: "Subjects", href: "/admin/academic/subjects", icon: GraduationCap },
      { label: "Class Routine", href: "/admin/academic/routine", icon: GraduationCap },
    ],
  },
  {
    label: "HR/Payroll",
    icon: Briefcase,
    children: [
      { label: "Staff Directory", href: "/admin/hr/staff", icon: Briefcase },
      { label: "Departments", href: "/admin/hr/departments", icon: Briefcase },
      { label: "Attendance", href: "/admin/hr/attendance", icon: Briefcase },
      { label: "Payroll", href: "/admin/hr/payroll", icon: Briefcase },
      { label: "Leave", href: "/admin/hr/leave", icon: Briefcase },
    ],
  },
  {
    label: "Examination",
    icon: FileText,
    children: [
      { label: "Exams", href: "/admin/examination/exams", icon: FileText },
      { label: "Schedule", href: "/admin/examination/schedule", icon: FileText },
      { label: "Marks", href: "/admin/examination/marks", icon: FileText },
      { label: "Results", href: "/admin/examination/results", icon: FileText },
    ],
  },
  {
    label: "Fees",
    icon: DollarSign,
    children: [
      { label: "Fee Master", href: "/admin/fees/master", icon: DollarSign },
      { label: "Collect Fees", href: "/admin/fees/collect", icon: DollarSign },
      { label: "Due Fees", href: "/admin/fees/due", icon: DollarSign },
      { label: "Reports", href: "/admin/fees/reports", icon: DollarSign },
    ],
  },
  {
    label: "Library",
    icon: BookOpen,
    children: [
      { label: "Books", href: "/admin/library/books", icon: BookOpen },
      { label: "Issue/Return", href: "/admin/library/issue", icon: BookOpen },
      { label: "Members", href: "/admin/library/members", icon: BookOpen },
    ],
  },
  {
    label: "Accounts",
    icon: Calculator,
    children: [
      { label: "Chart of Accounts", href: "/admin/accounts/chart-of-accounts", icon: Calculator },
      { label: "Income", href: "/admin/accounts/income", icon: Calculator },
      { label: "Expense", href: "/admin/accounts/expense", icon: Calculator },
      { label: "Bank Accounts", href: "/admin/accounts/bank", icon: Calculator },
    ],
  },
  { label: "Transport", href: "/admin/transport/vehicles", icon: Bus },
  { label: "Dormitory", href: "/admin/dormitory/buildings", icon: Building2 },
  { label: "Inventory", href: "/admin/inventory/items", icon: Package },
  { label: "Communication", href: "/admin/communication/notices", icon: MessageSquare },
  {
    label: "CMS",
    icon: Globe,
    children: [
      { label: "Pages", href: "/admin/cms/pages", icon: Globe },
      { label: "Home Slider", href: "/admin/cms/slider", icon: Globe },
      { label: "Gallery", href: "/admin/cms/gallery", icon: Globe },
      { label: "Testimonials", href: "/admin/cms/testimonials", icon: Globe },
      { label: "Menus", href: "/admin/cms/menus", icon: Globe },
    ],
  },
  {
    label: "Certificates",
    icon: Award,
    children: [
      { label: "Templates", href: "/admin/certificates/templates", icon: Award },
      { label: "Generate", href: "/admin/certificates/generate", icon: Award },
      { label: "ID Cards", href: "/admin/certificates/id-cards", icon: Award },
    ],
  },
  {
    label: "System",
    icon: Shield,
    children: [
      { label: "General Settings", href: "/admin/system/general", icon: Shield },
      { label: "Roles & Permissions", href: "/admin/system/roles", icon: Shield },
      { label: "Backup & Restore", href: "/admin/system/backup", icon: Database },
      { label: "Audit Logs", href: "/admin/system/audit", icon: Activity },
      { label: "Themes", href: "/admin/system/themes", icon: Settings },
    ],
  },
  { label: "Behavior", href: "/admin/behavior", icon: Activity },
  { label: "Import/Export", href: "/admin/import-export", icon: Import },
  { label: "Analytics", href: "/admin/analytics", icon: BarChart3 },
  { label: "Notifications", href: "/admin/notifications", icon: Bell },
  { label: "Reports", href: "/admin/reports/students", icon: BarChart3 },
  { label: "Settings", href: "/admin/settings", icon: Settings },
];

function NavItemComponent({
  item,
  depth = 0,
  collapsed,
}: {
  item: NavItem;
  depth?: number;
  collapsed: boolean;
}) {
  const pathname = usePathname();
  const [isExpanded, setIsExpanded] = useState(false);

  const isActive = item.href ? pathname === item.href || pathname.startsWith(item.href) : false;
  const hasChildren = item.children && item.children.length > 0;

  // Auto-expand if a child is active
  const isChildActive = hasChildren &&
    item.children?.some((child) => child.href && pathname.startsWith(child.href));

  const shouldExpand = isExpanded || isChildActive;

  if (hasChildren) {
    return (
      <div>
        <button
          onClick={() => setIsExpanded(!isExpanded)}
          className={`w-full flex items-center justify-between px-4 py-3 rounded-lg transition-colors ${
            isChildActive
              ? "bg-blue-600/10 text-blue-500"
              : "text-gray-400 hover:bg-gray-800 hover:text-white"
          }`}
          style={{ paddingLeft: collapsed ? undefined : `${16 + depth * 12}px` }}
        >
          <div className="flex items-center gap-3">
            <item.icon className="w-5 h-5 flex-shrink-0" />
            {!collapsed && <span className="text-sm font-medium">{item.label}</span>}
          </div>
          {!collapsed && (
            <motion.div
              animate={{ rotate: shouldExpand ? 180 : 0 }}
              transition={{ duration: 0.2 }}
            >
              <ChevronDown className="w-4 h-4" />
            </motion.div>
          )}
        </button>

        <AnimatePresence>
          {shouldExpand && !collapsed && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="overflow-hidden"
            >
              <div className="mt-1 space-y-1">
                {item.children?.map((child) => (
                  <NavItemComponent
                    key={child.label}
                    item={child}
                    depth={depth + 1}
                    collapsed={collapsed}
                  />
                ))}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    );
  }

  return (
    <Link
      href={item.href || "#"}
      className={`flex items-center gap-3 px-4 py-3 rounded-lg transition-colors ${
        isActive
          ? "bg-blue-600 text-white"
          : "text-gray-400 hover:bg-gray-800 hover:text-white"
      }`}
      style={{ paddingLeft: collapsed ? undefined : `${16 + depth * 12}px` }}
    >
      <item.icon className="w-5 h-5 flex-shrink-0" />
      {!collapsed && <span className="text-sm font-medium">{item.label}</span>}
    </Link>
  );
}

export function Sidebar({ isOpen, onClose, collapsed, onToggleCollapse }: SidebarProps) {
  return (
    <>
      {/* Mobile Overlay */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/50 z-40 lg:hidden"
            onClick={onClose}
          />
        )}
      </AnimatePresence>

      {/* Sidebar */}
      <motion.aside
        initial={false}
        animate={{
          width: collapsed ? 80 : 288,
          x: isOpen ? 0 : collapsed ? 0 : undefined,
        }}
        className={`fixed left-0 top-0 h-full bg-[#0a0a0f] border-r border-gray-800 z-50
          ${isOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"}
          transition-transform duration-300`}
      >
        {/* Logo Section */}
        <div className="h-16 flex items-center justify-between px-4 border-b border-gray-800">
          <Link href="/admin/dashboard" className="flex items-center gap-3">
            <div className="w-10 h-10 bg-blue-600 rounded-lg flex items-center justify-center flex-shrink-0">
              <School className="w-6 h-6 text-white" />
            </div>
            {!collapsed && (
              <div>
                <h1 className="text-lg font-bold text-white">EduAdmin</h1>
                <p className="text-xs text-gray-500">School Management</p>
              </div>
            )}
          </Link>

          {/* Mobile Close Button */}
          <button
            onClick={onClose}
            className="lg:hidden p-2 text-gray-400 hover:text-white"
          >
            <X className="w-5 h-5" />
          </button>

          {/* Desktop Collapse Button */}
          <button
            onClick={onToggleCollapse}
            className="hidden lg:flex p-1 text-gray-400 hover:text-white"
          >
            <motion.div
              animate={{ rotate: collapsed ? 180 : 0 }}
              transition={{ duration: 0.2 }}
            >
              <ChevronRight className="w-5 h-5" />
            </motion.div>
          </button>
        </div>

        {/* Navigation */}
        <nav className="flex-1 overflow-y-auto py-4 px-3 space-y-1 h-[calc(100%-140px)]">
          {navigation.map((item) => (
            <NavItemComponent
              key={item.label}
              item={item}
              collapsed={collapsed}
            />
          ))}
        </nav>

        {/* Bottom Section */}
        <div className="absolute bottom-0 left-0 right-0 p-3 border-t border-gray-800 bg-[#0a0a0f]">
          <button className="w-full flex items-center gap-3 px-4 py-3 text-gray-400 hover:text-white hover:bg-gray-800 rounded-lg transition-colors">
            <LogOut className="w-5 h-5" />
            {!collapsed && <span className="text-sm font-medium">Logout</span>}
          </button>
        </div>
      </motion.aside>
    </>
  );
}
