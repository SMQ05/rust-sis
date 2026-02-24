"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuthStore } from "@/stores/auth";
import {
  LayoutDashboard,
  Users,
  BookOpen,
  ClipboardCheck,
  GraduationCap,
  DollarSign,
  Heart,
  Library,
  LogOut,
  Menu,
  X,
  Bus,
  Brain,
  Briefcase,
  UtensilsCrossed,
  FileText,
  Shield,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useState } from "react";

const navItems = [
  { href: "/dashboard/admin", label: "Admin Dashboard", icon: LayoutDashboard, roles: ["admin", "super_admin"] },
  { href: "/dashboard/teacher", label: "Teacher Dashboard", icon: GraduationCap, roles: ["teacher", "admin", "super_admin"] },
  { href: "/dashboard/student", label: "Student Dashboard", icon: Users, roles: ["student", "admin", "super_admin"] },
  { href: "/dashboard/parent", label: "Parent Dashboard", icon: Users, roles: ["parent", "admin", "super_admin"] },
  { href: "/dashboard/registrar", label: "Registrar Dashboard", icon: FileText, roles: ["registrar", "admin", "super_admin"] },
  { href: "/dashboard/bursar", label: "Bursar Dashboard", icon: DollarSign, roles: ["bursar", "admin", "super_admin"] },
  { href: "/dashboard/nurse", label: "Clinic Dashboard", icon: Heart, roles: ["nurse", "admin", "super_admin"] },
  { href: "/dashboard/counselor", label: "Counselor Dashboard", icon: Brain, roles: ["counselor", "admin", "super_admin"] },
  { href: "/dashboard/transport", label: "Transport Dashboard", icon: Bus, roles: ["transport_manager", "admin", "super_admin"] },
  { href: "/dashboard/hr", label: "HR Dashboard", icon: Briefcase, roles: ["hr_manager", "admin", "super_admin"] },
  { href: "/dashboard/attendance-clerk", label: "Attendance Dashboard", icon: ClipboardCheck, roles: ["attendance_clerk", "admin", "super_admin"] },
  { href: "/dashboard/librarian", label: "Library Dashboard", icon: Library, roles: ["librarian", "admin", "super_admin"] },
  { href: "/dashboard/cafeteria", label: "Cafeteria Dashboard", icon: UtensilsCrossed, roles: ["cafeteria_manager", "admin", "super_admin"] },
  { href: "/dashboard/teacher", label: "Courses", icon: BookOpen, roles: ["teacher", "admin"] },
  { href: "/dashboard/admin", label: "Settings", icon: Shield, roles: ["admin", "super_admin"] },
];

export function Sidebar() {
  const pathname = usePathname();
  const { user, logout } = useAuthStore();
  const [collapsed, setCollapsed] = useState(false);

  const visibleItems = navItems.filter(
    (item) => !user || item.roles.includes(user.role)
  );

  return (
    <aside
      className={cn(
        "flex flex-col h-screen bg-slate-900 text-white transition-all duration-300",
        collapsed ? "w-16" : "w-64"
      )}
    >
      {/* Header */}
      <div className="flex items-center justify-between p-4 border-b border-slate-700">
        {!collapsed && (
          <h1 className="text-lg font-bold tracking-tight">SIS</h1>
        )}
        <button
          onClick={() => setCollapsed(!collapsed)}
          className="p-1 rounded hover:bg-slate-700"
        >
          {collapsed ? <Menu size={20} /> : <X size={20} />}
        </button>
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto py-4">
        {visibleItems.map((item) => {
          const Icon = item.icon;
          const isActive = pathname === item.href;
          return (
            <Link
              key={item.label}
              href={item.href}
              className={cn(
                "flex items-center gap-3 px-4 py-2.5 text-sm transition-colors",
                isActive
                  ? "bg-slate-700 text-white border-r-2 border-blue-400"
                  : "text-slate-300 hover:bg-slate-800 hover:text-white"
              )}
            >
              <Icon size={20} />
              {!collapsed && <span>{item.label}</span>}
            </Link>
          );
        })}
      </nav>

      {/* User Info & Logout */}
      <div className="border-t border-slate-700 p-4">
        {!collapsed && user && (
          <div className="mb-2 text-xs text-slate-400">
            <p className="font-medium text-white">
              {user.first_name} {user.last_name}
            </p>
            <p className="capitalize">{user.role.replace("_", " ")}</p>
          </div>
        )}
        <button
          onClick={logout}
          className="flex items-center gap-2 text-sm text-slate-400 hover:text-white transition-colors"
        >
          <LogOut size={18} />
          {!collapsed && <span>Logout</span>}
        </button>
      </div>
    </aside>
  );
}
