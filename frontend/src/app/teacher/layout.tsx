"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useTeacherAuth } from "@/stores/teacher-auth";
import { clearPortalToken } from "@/lib/api/client";
import { FeatureProvider } from "@/contexts/FeatureContext";
import {
  Home,
  ClipboardCheck,
  BookOpen,
  MessageSquare,
  MoreHorizontal,
  LogOut,
  Plus,
  X,
  Megaphone,
  Users,
  PenLine,
  Apple,
} from "lucide-react";

const mobileNavItems = [
  { href: "/teacher", label: "Home", icon: Home },
  { href: "/teacher/attendance", label: "Attendance", icon: ClipboardCheck },
  { href: "/teacher/gradebook", label: "Grades", icon: BookOpen },
  { href: "/teacher/messages", label: "Messages", icon: MessageSquare },
  { href: "/teacher/more", label: "More", icon: MoreHorizontal },
];

const desktopNavItems = [
  { href: "/teacher", label: "My Classroom", icon: Home },
  { href: "/teacher/attendance", label: "Attendance", icon: ClipboardCheck },
  { href: "/teacher/gradebook", label: "Gradebook", icon: BookOpen },
  { href: "/teacher/messages", label: "Messages", icon: MessageSquare },
];

const mockClasses = [
  { id: "cls-1", subject: "Science", section: "10-A" },
  { id: "cls-2", subject: "Science", section: "10-B" },
  { id: "cls-3", subject: "Physics", section: "11-A" },
  { id: "cls-4", subject: "Chemistry", section: "9-C" },
];

const quickActions = [
  { label: "Add Assignment", icon: PenLine, href: "/teacher/assignments/new" },
  { label: "Send Announcement", icon: Megaphone, href: "/teacher/announcements/new" },
  { label: "Message Parents", icon: Users, href: "/teacher/messages" },
  { label: "Grade Submissions", icon: BookOpen, href: "/teacher/gradebook" },
];

export default function TeacherLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();

  // Don't show sidebar on login page
  const isLoginPage = pathname?.includes("/login");

  if (isLoginPage) {
    return <>{children}</>;
  }

  const router = useRouter();
  const { user, isAuthenticated, logout, activeClassId, setActiveClass } =
    useTeacherAuth();
  const [fabOpen, setFabOpen] = useState(false);

  if (!isAuthenticated) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gradient-to-b from-emerald-50/30 to-white">
        <div className="text-center space-y-4">
          <p className="text-lg text-gray-600">
            Please sign in to access the Teacher Portal
          </p>
          <Link
            href="/teacher/login"
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-6 py-3 text-white font-medium hover:bg-emerald-700 transition-colors"
          >
            <Apple className="h-5 w-5" />
            Go to Login
          </Link>
        </div>
      </div>
    );
  }

  const handleLogout = () => {
    logout();
    clearPortalToken("teacher");
    router.push("/teacher/login");
  };

  const teacherName = user
    ? `${user.first_name} ${user.last_name}`
    : "Teacher";
  const initials = user
    ? `${user.first_name.charAt(0)}${user.last_name.charAt(0)}`.toUpperCase()
    : "T";
  const currentClassId = activeClassId || mockClasses[0]?.id;

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Top Navigation Bar */}
      <header className="sticky top-0 z-40 border-b border-emerald-100 bg-white shadow-sm">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between px-4 sm:px-6">
          <Link href="/teacher" className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-700">
              <Apple className="h-4 w-4 text-white" />
            </div>
            <span className="text-lg font-bold text-gray-900">
              SIS <span className="text-emerald-700">Teacher</span>
            </span>
          </Link>

          {/* Desktop nav */}
          <nav className="hidden md:flex items-center gap-1">
            {desktopNavItems.map((item) => {
              const isActive =
                pathname === item.href ||
                (item.href !== "/teacher" && pathname.startsWith(item.href));
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                    isActive
                      ? "bg-emerald-50 text-emerald-700"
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
              <p className="text-sm font-medium text-gray-900">{teacherName}</p>
              <p className="text-xs text-gray-500">Teacher</p>
            </div>
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-emerald-500 to-green-600 text-sm font-bold text-white">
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

      {/* Class Tabs Bar */}
      <div className="border-b border-gray-200 bg-white/80 backdrop-blur-sm">
        <div className="mx-auto flex max-w-7xl items-center gap-2 overflow-x-auto px-4 py-2 sm:px-6 scrollbar-hide">
          {mockClasses.map((cls) => (
            <button
              key={cls.id}
              onClick={() => setActiveClass(cls.id)}
              className={`flex items-center gap-1.5 whitespace-nowrap rounded-full px-4 py-1.5 text-sm font-medium transition-colors ${
                currentClassId === cls.id
                  ? "bg-emerald-600 text-white shadow-sm"
                  : "bg-gray-100 text-gray-600 hover:bg-emerald-50 hover:text-emerald-700"
              }`}
            >
              {cls.subject}
              <span className={`text-xs ${currentClassId === cls.id ? "text-emerald-100" : "text-gray-400"}`}>
                {cls.section}
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* Main content */}
      <main className="mx-auto max-w-7xl px-4 py-6 pb-24 sm:px-6 md:pb-6">
        <FeatureProvider>{children}</FeatureProvider>
      </main>

      {/* Floating Action Button */}
      <div className="fixed bottom-20 right-4 z-50 md:bottom-6 md:right-6">
        {fabOpen && (
          <div className="mb-3 flex flex-col gap-2">
            {quickActions.map((action) => (
              <Link
                key={action.label}
                href={action.href}
                onClick={() => setFabOpen(false)}
                className="flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-medium text-gray-700 shadow-lg ring-1 ring-gray-200 hover:bg-emerald-50 hover:text-emerald-700 transition-colors animate-in slide-in-from-bottom-2"
              >
                <action.icon className="h-4 w-4 text-emerald-600" />
                {action.label}
              </Link>
            ))}
          </div>
        )}
        <button
          onClick={() => setFabOpen(!fabOpen)}
          className={`flex h-14 w-14 items-center justify-center rounded-full shadow-lg transition-all ${
            fabOpen
              ? "bg-gray-700 rotate-45"
              : "bg-emerald-600 hover:bg-emerald-700"
          }`}
        >
          {fabOpen ? (
            <X className="h-6 w-6 text-white" />
          ) : (
            <Plus className="h-6 w-6 text-white" />
          )}
        </button>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav className="fixed bottom-0 left-0 right-0 z-40 border-t border-gray-200 bg-white/95 backdrop-blur-md md:hidden">
        <div className="flex items-center justify-around py-2">
          {mobileNavItems.map((item) => {
            const isActive =
              pathname === item.href ||
              (item.href !== "/teacher" && pathname.startsWith(item.href));
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex flex-col items-center gap-0.5 px-3 py-1 text-xs font-medium transition-colors ${
                  isActive
                    ? "text-emerald-600"
                    : "text-gray-400 hover:text-gray-600"
                }`}
              >
                <item.icon
                  className={`h-5 w-5 ${isActive ? "text-emerald-600" : ""}`}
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
