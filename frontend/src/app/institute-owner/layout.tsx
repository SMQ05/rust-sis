"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { cn } from "@/lib/utils";
import { useInstituteOwnerAuth } from "@/stores/institute-owner-auth";
import {
  CalendarCheck,
  ShieldCheck,
  School,
  Users,
  Wallet,
  Settings,
  LogOut,
  Menu,
  X,
} from "lucide-react";

const sidebarNav = [
  { href: "/institute-owner", label: "Today's Operations", icon: CalendarCheck },
  { href: "/institute-owner/users", label: "Approvals & Staff", icon: ShieldCheck },
  { href: "/institute-owner/school", label: "My School", icon: School },
  { href: "/institute-owner/staff", label: "Staff", icon: Users },
  { href: "/institute-owner/finance", label: "Finance", icon: Wallet },
  { href: "/institute-owner/settings", label: "Settings", icon: Settings },
];

export default function InstituteOwnerLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, isAuthenticated, logout } = useInstituteOwnerAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  if (pathname === "/institute-owner/login") {
    return <>{children}</>;
  }

  if (!isAuthenticated || !user) {
    return null;
  }

  const handleLogout = () => {
    logout();
    document.cookie = "sis-institute-owner-token=; path=/; max-age=0";
    router.replace("/institute-owner/login");
  };

  return (
    <div className="io-root flex h-screen overflow-hidden bg-[#fffbf5] text-gray-900">
      {/* Mobile overlay */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-40 bg-black/50 lg:hidden" onClick={() => setSidebarOpen(false)} />
      )}

      {/* Sidebar */}
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-50 flex w-64 flex-col bg-[#1a1207] transition-transform lg:static lg:translate-x-0",
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        )}
      >
        {/* Logo / School name */}
        <div className="flex h-16 items-center gap-2 border-b border-amber-900/40 px-5">
          <School className="h-6 w-6 text-amber-400" />
          <span className="text-lg font-bold tracking-tight text-white truncate">
            {user.school_name}
          </span>
          <button className="ml-auto lg:hidden" onClick={() => setSidebarOpen(false)}>
            <X className="h-5 w-5 text-amber-400/60" />
          </button>
        </div>

        {/* Nav */}
        <nav className="flex-1 overflow-y-auto py-4 px-3">
          <ul className="space-y-1">
            {sidebarNav.map((item) => {
              const isActive =
                item.href === "/institute-owner"
                  ? pathname === "/institute-owner"
                  : pathname.startsWith(item.href);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={() => setSidebarOpen(false)}
                    className={cn(
                      "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                      isActive
                        ? "bg-amber-600/20 text-amber-400"
                        : "text-amber-100/60 hover:bg-amber-900/30 hover:text-amber-200"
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
        <div className="border-t border-amber-900/40 p-4">
          <div className="mb-3 text-xs">
            <p className="font-medium text-amber-100 truncate">{user.email}</p>
            <p className="text-amber-100/40">Institute Owner</p>
          </div>
          <button
            onClick={handleLogout}
            className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-amber-100/60 hover:bg-amber-900/30 hover:text-red-400 transition-colors"
          >
            <LogOut className="h-4 w-4" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main */}
      <div className="flex flex-1 flex-col overflow-hidden">
        {/* Top bar */}
        <header className="flex h-16 items-center gap-4 border-b border-amber-200/60 bg-white px-6">
          <button className="lg:hidden" onClick={() => setSidebarOpen(true)}>
            <Menu className="h-5 w-5 text-amber-700" />
          </button>
          <h2 className="text-sm font-semibold text-amber-900 truncate">{user.school_name}</h2>
          <div className="flex-1" />
          <div className="flex items-center gap-3 text-sm text-amber-700/70">
            <span className="hidden sm:inline">{user.email}</span>
            <span className="inline-flex items-center rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-medium text-amber-800">
              owner
            </span>
          </div>
        </header>

        {/* Content */}
        <main className="flex-1 overflow-y-auto bg-[#fffbf5] p-6">
          {children}
        </main>
      </div>
    </div>
  );
}
