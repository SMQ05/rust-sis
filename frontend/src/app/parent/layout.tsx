"use client";

import React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useParentAuth } from "@/stores/parent-auth";
import {
  Home,
  CreditCard,
  MessageSquare,
  Settings,
  LogOut,
  Users,
  TrendingUp,
} from "lucide-react";

const navItems = [
  { href: "/parent", label: "Home", icon: Home },
  { href: "/parent/progress", label: "Progress", icon: TrendingUp },
  { href: "/parent/payments", label: "Payments", icon: CreditCard },
  { href: "/parent/messages", label: "Messages", icon: MessageSquare },
  { href: "/parent/settings", label: "Settings", icon: Settings },
];

export default function ParentLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, isAuthenticated, logout, selectedChildId, selectChild } =
    useParentAuth();

  if (pathname === "/parent/login") {
    return <>{children}</>;
  }

  if (!isAuthenticated) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gradient-to-b from-teal-50/30 to-white">
        <div className="text-center space-y-4">
          <p className="text-lg text-gray-600">
            Please sign in to access the Family Portal
          </p>
          <Link
            href="/parent/login"
            className="inline-flex items-center gap-2 rounded-xl bg-teal-600 px-6 py-3 text-white font-medium hover:bg-teal-700 transition-colors"
          >
            <Users className="h-5 w-5" />
            Go to Login
          </Link>
        </div>
      </div>
    );
  }

  const handleLogout = () => {
    logout();
    router.push("/parent/login");
  };

  const parentName = user
    ? `${user.first_name} ${user.last_name}`
    : "Parent";
  const initials = user
    ? `${user.first_name.charAt(0)}${user.last_name.charAt(0)}`.toUpperCase()
    : "P";

  return (
    <div className="min-h-screen bg-gradient-to-b from-teal-50/30 to-white">
      {/* Top Navigation */}
      <header className="sticky top-0 z-40 border-b border-teal-100 bg-white/80 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
          <Link href="/parent" className="flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-700">
              <Users className="h-5 w-5 text-white" />
            </div>
            <span className="text-lg font-bold text-gray-900">
              SIS <span className="text-teal-700">Family Portal</span>
            </span>
          </Link>

          {/* Desktop nav */}
          <nav className="hidden md:flex items-center gap-1">
            {navItems.map((item) => {
              const isActive =
                pathname === item.href ||
                (item.href !== "/parent" && pathname.startsWith(item.href));
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                    isActive
                      ? "bg-teal-50 text-teal-700"
                      : "text-gray-600 hover:bg-gray-50 hover:text-gray-900"
                  }`}
                >
                  <item.icon className="h-4 w-4" />
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center gap-3">
            <div className="hidden sm:block text-right">
              <p className="text-sm font-medium text-gray-900">{parentName}</p>
              <p className="text-xs text-gray-500">Family Portal</p>
            </div>
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-teal-500 to-emerald-500 text-sm font-bold text-white">
              {initials}
            </div>
            <button
              onClick={handleLogout}
              className="rounded-lg p-2 text-gray-400 hover:bg-red-50 hover:text-red-600 transition-colors"
              title="Sign out"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Child Switcher Tabs */}
      {user && user.children.length > 1 && (
        <div className="border-b border-teal-100 bg-white/60 backdrop-blur-sm">
          <div className="mx-auto flex max-w-7xl items-center gap-2 overflow-x-auto px-4 py-2 sm:px-6">
            {user.children.map((child) => (
              <button
                key={child.id}
                onClick={() => selectChild(child.id)}
                className={`flex items-center gap-2 whitespace-nowrap rounded-full px-4 py-1.5 text-sm font-medium transition-colors ${
                  selectedChildId === child.id
                    ? "bg-teal-600 text-white shadow-sm"
                    : "bg-teal-50 text-teal-700 hover:bg-teal-100"
                }`}
              >
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white/20 text-xs font-bold">
                  {child.name.charAt(0)}
                </span>
                {child.name}
                <span className="text-xs opacity-75">Grade {child.grade}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Main content */}
      <main className="mx-auto max-w-7xl px-4 py-6 pb-24 sm:px-6 md:pb-6">
        {children}
      </main>

      {/* Mobile Bottom Navigation */}
      <nav className="fixed bottom-0 left-0 right-0 z-40 border-t border-teal-100 bg-white/90 backdrop-blur-md md:hidden">
        <div className="flex items-center justify-around py-2">
          {navItems.map((item) => {
            const isActive =
              pathname === item.href ||
              (item.href !== "/parent" && pathname.startsWith(item.href));
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex flex-col items-center gap-0.5 px-3 py-1 text-xs font-medium transition-colors ${
                  isActive
                    ? "text-teal-600"
                    : "text-gray-400 hover:text-gray-600"
                }`}
              >
                <item.icon
                  className={`h-5 w-5 ${isActive ? "text-teal-600" : ""}`}
                />
                {item.label}
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
