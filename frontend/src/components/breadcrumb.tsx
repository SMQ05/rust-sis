"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion } from "framer-motion";
import { Home, ChevronRight } from "lucide-react";

// Map of path segments to display names
const pathNames: Record<string, string> = {
  admin: "Admin",
  dashboard: "Dashboard",
  students: "Students",
  admission: "Admission",
  list: "List",
  categories: "Categories",
  promotion: "Promotion",
  import: "Import",
  academic: "Academic",
  years: "Years",
  classes: "Classes",
  sections: "Sections",
  subjects: "Subjects",
  routine: "Class Routine",
  hr: "HR/Payroll",
  staff: "Staff Directory",
  departments: "Departments",
  attendance: "Attendance",
  payroll: "Payroll",
  leave: "Leave",
  examination: "Examination",
  exams: "Exams",
  schedule: "Schedule",
  marks: "Marks",
  results: "Results",
  fees: "Fees",
  master: "Fee Master",
  collect: "Collect Fees",
  due: "Due Fees",
  reports: "Reports",
  library: "Library",
  books: "Books",
  issue: "Issue/Return",
  members: "Members",
  transport: "Transport",
  vehicles: "Vehicles",
  dormitory: "Dormitory",
  buildings: "Buildings",
  inventory: "Inventory",
  items: "Items",
  communication: "Communication",
  notices: "Notices",
  settings: "Settings",
};

export function Breadcrumb() {
  const pathname = usePathname();
  const segments = pathname.split("/").filter((segment) => segment !== "");

  // Build breadcrumb items
  const breadcrumbItems = segments.map((segment, index) => {
    const href = "/" + segments.slice(0, index + 1).join("/");
    const label = pathNames[segment] ||
      segment.charAt(0).toUpperCase() + segment.slice(1);
    const isLast = index === segments.length - 1;

    return { href, label, isLast };
  });

  if (pathname === "/admin/dashboard" || pathname === "/admin") {
    return null;
  }

  return (
    <nav aria-label="Breadcrumb">
      <motion.ol
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex items-center flex-wrap gap-2 text-sm"
      >
        {/* Home Link */}
        <li>
          <Link
            href="/admin/dashboard"
            className="flex items-center gap-1 text-gray-400 hover:text-white transition-colors"
          >
            <Home className="w-4 h-4" />
            <span className="hidden sm:inline">Home</span>
          </Link>
        </li>

        {/* Separator */}
        {breadcrumbItems.length > 0 && (
          <li className="text-gray-600">
            <ChevronRight className="w-4 h-4" />
          </li>
        )}

        {/* Breadcrumb Items */}
        {breadcrumbItems.map((item, index) => (
          <li key={item.href} className="flex items-center gap-2">
            {item.isLast ? (
              <span className="text-blue-500 font-medium">{item.label}</span>
            ) : (
              <>
                <Link
                  href={item.href}
                  className="text-gray-400 hover:text-white transition-colors"
                >
                  {item.label}
                </Link>
                <span className="text-gray-600">
                  <ChevronRight className="w-4 h-4" />
                </span>
              </>
            )}
          </li>
        ))}
      </motion.ol>
    </nav>
  );
}
