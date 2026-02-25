"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { cn } from "@/lib/utils";
import { useSuperAdminAuth } from "@/stores/super-admin-auth";
import {
  LayoutDashboard,
  Building2,
  CreditCard,
  Flag,
  Users,
  ScrollText,
  Activity,
  Settings,
  LogOut,
  Menu,
  X,
  Shield,
} from "lucide-react";

const sidebarNav = [
  { href: "/super-admin", label: "Overview", icon: LayoutDashboard },
  { href: "/super-admin/tenants", label: "Tenants", icon: Building2 },
  { href: "/super-admin/subscriptions", label: "Subscriptions", icon: CreditCard },
  { href: "/super-admin/feature-flags", label: "Feature Flags", icon: Flag },
  { href: "/super-admin/users", label: "Users & Impersonation", icon: Users },
  { href: "/super-admin/audit-logs", label: "Audit Logs", icon: ScrollText },
  { href: "/super-admin/system-health", label: "System Health", icon: Activity },
  { href: "/super-admin/settings", label: "Settings", icon: Settings },
];

export default function SuperAdminLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, isAuthenticated, logout } = useSuperAdminAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  // Don't apply layout to login page
  if (pathname === "/super-admin/login") {
    return <>{children}</>;
  }

  // Client-side auth guard
  if (!isAuthenticated || !user) {
    return null;
  }

  const handleLogout = () => {
    logout();
    document.cookie = "sis-super-admin-token=; path=/; max-age=0";
    router.replace("/super-admin/login");
  };

  return (
    <div className="sa-root flex h-screen overflow-hidden bg-[#0a0a0f] text-gray-100">
      {/* Mobile overlay */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-40 bg-black/60 lg:hidden" onClick={() => setSidebarOpen(false)} />
      )}

      {/* Sidebar */}
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-50 flex w-64 flex-col border-r border-gray-800 bg-[#0d0d14] transition-transform lg:static lg:translate-x-0",
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        )}
      >
        {/* Logo */}
        <div className="flex h-16 items-center gap-2 border-b border-gray-800 px-5">
          <Shield className="h-6 w-6 text-blue-400" />
          <span className="text-lg font-bold tracking-tight text-white">SIS Super Admin</span>
          <button className="ml-auto lg:hidden" onClick={() => setSidebarOpen(false)}>
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Nav */}
        <nav className="flex-1 overflow-y-auto py-4 px-3">
          <ul className="space-y-1">
            {sidebarNav.map((item) => {
              const isActive = pathname === item.href || (item.href !== "/super-admin" && pathname.startsWith(item.href));
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={() => setSidebarOpen(false)}
                    className={cn(
                      "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                      isActive
                        ? "bg-blue-600/20 text-blue-400"
                        : "text-gray-400 hover:bg-gray-800 hover:text-gray-200"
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
        <div className="border-t border-gray-800 p-4">
          <div className="mb-3 text-xs">
            <p className="font-medium text-gray-200 truncate">{user.email}</p>
            <p className="text-gray-500">Super Admin</p>
          </div>
          <button
            onClick={handleLogout}
            className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-gray-400 hover:bg-gray-800 hover:text-red-400 transition-colors"
          >
            <LogOut className="h-4 w-4" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main */}
      <div className="flex flex-1 flex-col overflow-hidden">
        {/* Top bar */}
        <header className="flex h-16 items-center gap-4 border-b border-gray-800 bg-[#0d0d14] px-6">
          <button className="lg:hidden" onClick={() => setSidebarOpen(true)}>
            <Menu className="h-5 w-5 text-gray-400" />
          </button>
          <div className="flex-1" />
          <div className="flex items-center gap-3 text-sm text-gray-400">
            <span className="hidden sm:inline">{user.email}</span>
            <span className="inline-flex items-center rounded-full bg-blue-600/20 px-2.5 py-0.5 text-xs font-medium text-blue-400 ring-1 ring-blue-500/30">
              super_admin
            </span>
          </div>
        </header>

        {/* Content */}
        <main className="flex-1 overflow-y-auto bg-[#0a0a0f] p-6">
          {children}
        </main>
      </div>
    </div>
  );
}
