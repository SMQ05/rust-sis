"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { cn } from "@/lib/utils";
import { useTenantAdminAuth } from "@/stores/tenant-admin-auth";
import {
  LayoutDashboard,
  School,
  FileBarChart,
  CreditCard,
  Users,
  Settings,
  LogOut,
  Menu,
  X,
  Building,
} from "lucide-react";

const sidebarNav = [
  { href: "/tenant-admin/schools", label: "Schools", icon: School },
  { href: "/tenant-admin", label: "Overview", icon: LayoutDashboard },
  { href: "/tenant-admin/reports", label: "Reports", icon: FileBarChart },
  { href: "/tenant-admin/subscriptions", label: "Subscriptions", icon: CreditCard },
  { href: "/tenant-admin/users", label: "Users", icon: Users },
  { href: "/tenant-admin/settings", label: "Settings", icon: Settings },
];

export default function TenantAdminLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, isAuthenticated, logout } = useTenantAdminAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  if (pathname === "/tenant-admin/login") {
    return <>{children}</>;
  }

  if (!isAuthenticated || !user) {
    return null;
  }

  const handleLogout = () => {
    logout();
    document.cookie = "sis-tenant-admin-token=; path=/; max-age=0";
    router.replace("/tenant-admin/login");
  };

  return (
    <div className="ta-root flex h-screen overflow-hidden bg-slate-50 text-gray-900">
      {/* Mobile overlay */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-40 bg-black/50 lg:hidden" onClick={() => setSidebarOpen(false)} />
      )}

      {/* Sidebar */}
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-50 flex w-64 flex-col bg-[#0f1729] transition-transform lg:static lg:translate-x-0",
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        )}
      >
        {/* Logo */}
        <div className="flex h-16 items-center gap-2 border-b border-slate-700/50 px-5">
          <Building className="h-6 w-6 text-blue-400" />
          <span className="text-lg font-bold tracking-tight text-white">District Admin</span>
          <button className="ml-auto lg:hidden" onClick={() => setSidebarOpen(false)}>
            <X className="h-5 w-5 text-slate-400" />
          </button>
        </div>

        {/* Nav */}
        <nav className="flex-1 overflow-y-auto py-4 px-3">
          <ul className="space-y-1">
            {sidebarNav.map((item) => {
              const isActive =
                item.href === "/tenant-admin"
                  ? pathname === "/tenant-admin"
                  : pathname.startsWith(item.href);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={() => setSidebarOpen(false)}
                    className={cn(
                      "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                      isActive
                        ? "bg-blue-600/20 text-blue-400"
                        : "text-slate-400 hover:bg-slate-800 hover:text-slate-200"
                    )}
                  >
                    <item.icon className="h-4 w-4 shrink-0" />
                    {item.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        {/* User */}
        <div className="border-t border-slate-700/50 p-4">
          <div className="mb-3 text-xs">
            <p className="font-medium text-slate-200 truncate">{user.email}</p>
            <p className="text-slate-500">Tenant Admin</p>
          </div>
          <button
            onClick={handleLogout}
            className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-slate-400 hover:bg-slate-800 hover:text-red-400 transition-colors"
          >
            <LogOut className="h-4 w-4" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main */}
      <div className="flex flex-1 flex-col overflow-hidden">
        {/* Top bar */}
        <header className="flex h-16 items-center gap-4 border-b border-slate-200 bg-white px-6">
          <button className="lg:hidden" onClick={() => setSidebarOpen(true)}>
            <Menu className="h-5 w-5 text-slate-500" />
          </button>
          <div className="flex-1" />
          <div className="flex items-center gap-3 text-sm text-slate-500">
            <span className="hidden sm:inline">{user.email}</span>
            <span className="inline-flex items-center rounded-full bg-blue-100 px-2.5 py-0.5 text-xs font-medium text-blue-700">
              tenant_admin
            </span>
          </div>
        </header>

        {/* Content */}
        <main className="flex-1 overflow-y-auto bg-slate-50 p-6">
          {children}
        </main>
      </div>
    </div>
  );
}
