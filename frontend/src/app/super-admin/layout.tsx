"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { cn } from "@/lib/utils";
import { useSuperAdminAuth } from "@/stores/super-admin-auth";
import {
  LayoutDashboard,
  Building2,
  CreditCard,
  Receipt,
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
  { href: "/super-admin/tenants", label: "Schools", icon: Building2 },
  { href: "/super-admin/schools", label: "Schools & Domains", icon: Shield },
  { href: "/super-admin/subscriptions", label: "Plans", icon: CreditCard },
  { href: "/super-admin/billing", label: "Billing", icon: Receipt },
  { href: "/super-admin/users", label: "Users & Impersonation", icon: Users },
  { href: "/super-admin/audit-logs", label: "Audit Logs", icon: ScrollText },
  { href: "/super-admin/system-health", label: "System Health", icon: Activity },
  { href: "/super-admin/settings", label: "Settings", icon: Settings },
];

export default function SuperAdminLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout, checkAuth } = useSuperAdminAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  // ALL hooks must be before any conditional return
  const [authChecked, setAuthChecked] = useState(false);
  const [isAuthed, setIsAuthed] = useState(false);

  // Don't show sidebar on login page — computed value (not a hook)
  const isLoginPage = pathname?.includes("/login");

  useEffect(() => {
    // Only run auth check on non-login pages
    if (isLoginPage) {
      setAuthChecked(true);
      setIsAuthed(true); // login page doesn't need auth
      return;
    }
    const result = checkAuth();
    setIsAuthed(result);
    setAuthChecked(true);
    if (!result) {
      router.replace("/super-admin/login");
    }
  }, [pathname]); // re-run when pathname changes

  // Return login page directly without sidebar
  if (isLoginPage) {
    return <>{children}</>;
  }

  // Loading state while checking auth
  if (!authChecked || !isAuthed) {
    return (
      <div className="flex h-screen items-center justify-center bg-[#0a0a0f]">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500" />
      </div>
    );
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
            <p className="font-medium text-gray-200 truncate">{user?.email ?? "super_admin"}</p>
            <p className="text-gray-500">Super Admin</p>
          </div>
          <button
            onClick={handleLogout}
            className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-red-400 hover:bg-red-500/10 transition-colors"
          >
            <LogOut className="h-4 w-4" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main content */}
      <div className="flex flex-1 flex-col overflow-hidden">
        {/* Header */}
        <header className="flex h-16 items-center gap-4 border-b border-gray-800 bg-[#0d0d14] px-6">
          <button className="lg:hidden" onClick={() => setSidebarOpen(true)}>
            <Menu className="h-5 w-5" />
          </button>
          <div className="flex-1" />
          <div className="flex items-center gap-3">
            <div className="h-8 w-8 rounded-full bg-blue-600/30 border border-blue-600/50 flex items-center justify-center">
              <span className="text-xs font-medium text-blue-400">
                {(user?.email ?? "S").charAt(0).toUpperCase()}
              </span>
            </div>
            <span className="hidden sm:block text-sm text-gray-400">{user?.email ?? "Super Admin"}</span>
          </div>
        </header>

        {/* Page content */}
        <main className="flex-1 overflow-y-auto p-6">
          {children}
        </main>
      </div>
    </div>
  );
}
