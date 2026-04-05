"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { cn } from "@/lib/utils";
import { useStudentAuth } from "@/stores/student-auth";
import { clearPortalToken } from "@/lib/api/client";
import { FeatureProvider } from "@/contexts/FeatureContext";
import {
  Home,
  ClipboardCheck,
  ClipboardList,
  FileText,
  BarChart3,
  CreditCard,
  Calendar,
  BookOpen,
  Users,
  Library,
  Bell,
  TrendingUp,
  Bot,
  MessageSquare,
  CalendarDays,
  User,
  QrCode,
  LogOut,
  GraduationCap,
  Menu,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

interface NavItem {
  name: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
}

const navigation: NavItem[] = [
  { name: "Dashboard", href: "/student", icon: Home },
  { name: "Attendance", href: "/student/attendance", icon: ClipboardCheck },
  { name: "Assignments", href: "/student/assignments", icon: ClipboardList },
  { name: "Exams & Results", href: "/student/exams", icon: FileText },
  { name: "Grades", href: "/student/grades", icon: BarChart3 },
  { name: "Fees", href: "/student/fees", icon: CreditCard },
  { name: "Leaves", href: "/student/leaves", icon: Calendar },
  { name: "Syllabus", href: "/student/syllabus", icon: BookOpen },
  { name: "Classes", href: "/student/classes", icon: Users },
  { name: "Library", href: "/student/library", icon: Library },
  { name: "Notifications", href: "/student/notifications", icon: Bell },
  { name: "Performance", href: "/student/performance", icon: TrendingUp },
  { name: "AI Assistant", href: "/student/ai-assistant", icon: Bot },
  { name: "Messages", href: "/student/messages", icon: MessageSquare },
  { name: "Calendar", href: "/student/calendar", icon: CalendarDays },
  { name: "Profile", href: "/student/profile", icon: User },
  { name: "Digital ID", href: "/student/digital-id", icon: QrCode },
];

export default function StudentLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const pathname = usePathname();

  // Don't show sidebar on login page
  const isLoginPage = pathname?.includes("/login");

  if (isLoginPage) {
    return <>{children}</>;
  }

  const router = useRouter();
  const { user, isAuthenticated, logout } = useStudentAuth();

  if (!isAuthenticated) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gradient-to-b from-indigo-50/50 to-white">
        <div className="text-center space-y-4">
          <p className="text-lg text-gray-600">Please sign in to continue</p>
          <Link
            href="/student/login"
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-6 py-3 text-white font-medium hover:bg-indigo-700 transition-colors"
          >
            <GraduationCap className="h-5 w-5" />
            Go to Login
          </Link>
        </div>
      </div>
    );
  }

  const handleLogout = () => {
    logout();
    clearPortalToken("student");
    router.push("/student/login");
  };

  const displayName = user?.first_name ?? "Student";
  const gradeLevel = user?.grade_level ?? "";
  const initials = user?.first_name?.charAt(0).toUpperCase() ?? "S";

  return (
    <FeatureProvider>
      <div className="min-h-screen bg-slate-50">
        {/* Mobile sidebar overlay */}
        {sidebarOpen && (
          <div className="fixed inset-0 z-50 lg:hidden">
            <div
              className="fixed inset-0 bg-slate-900/50"
              onClick={() => setSidebarOpen(false)}
            />
            <div className="fixed inset-y-0 left-0 w-64 bg-white border-r border-slate-200 flex flex-col">
              <div className="flex items-center justify-between h-16 px-4 border-b border-slate-200">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 bg-indigo-600 rounded-lg flex items-center justify-center">
                    <GraduationCap className="w-5 h-5 text-white" />
                  </div>
                  <span className="text-sm font-semibold">Student Portal</span>
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => setSidebarOpen(false)}
                >
                  <X className="w-5 h-5" />
                </Button>
              </div>
              <SidebarContent
                pathname={pathname}
                onNavClick={() => setSidebarOpen(false)}
              />
            </div>
          </div>
        )}

        {/* Desktop sidebar */}
        <div className="hidden lg:fixed lg:inset-y-0 lg:flex lg:w-64 lg:flex-col">
          <div className="flex flex-col flex-1 min-h-0 bg-white border-r border-slate-200">
            {/* Logo */}
            <div className="flex items-center h-16 px-6 border-b border-slate-200">
              <div className="w-8 h-8 bg-indigo-600 rounded-lg flex items-center justify-center mr-3">
                <GraduationCap className="w-5 h-5 text-white" />
              </div>
              <div>
                <p className="text-sm font-semibold text-slate-900">
                  Student Portal
                </p>
                <p className="text-xs text-slate-500">SIS Learning</p>
              </div>
            </div>
            <SidebarContent pathname={pathname} />
          </div>
        </div>

        {/* Main content */}
        <div className="lg:pl-64">
          {/* Top header */}
          <header className="sticky top-0 z-40 bg-white border-b border-slate-200">
            <div className="flex items-center justify-between h-16 px-4 sm:px-6 lg:px-8">
              <div className="flex items-center gap-3">
                <Button
                  variant="ghost"
                  size="icon"
                  className="lg:hidden"
                  onClick={() => setSidebarOpen(true)}
                >
                  <Menu className="w-5 h-5" />
                </Button>
                <div className="hidden lg:flex items-center">
                  <GraduationCap className="w-5 h-5 mr-2 text-indigo-600" />
                  <div>
                    <h1 className="text-base font-semibold text-slate-900">
                      Student Portal
                    </h1>
                    <p className="text-xs text-slate-500">
                      Welcome back, {displayName}
                    </p>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2">
                {/* Notifications */}
                <Link href="/student/notifications">
                  <Button variant="ghost" size="sm">
                    <Bell className="w-5 h-5" />
                  </Button>
                </Link>

                {/* User menu */}
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button
                      variant="ghost"
                      className="relative h-9 w-9 rounded-full"
                    >
                      <Avatar className="h-9 w-9">
                        <AvatarFallback className="bg-indigo-100 text-indigo-700 text-sm font-semibold">
                          {initials}
                        </AvatarFallback>
                      </Avatar>
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent className="w-56" align="end" forceMount>
                    <DropdownMenuLabel>
                      <div className="flex flex-col space-y-0.5">
                        <p className="text-sm font-medium">{displayName}</p>
                        <p className="text-xs text-muted-foreground">
                          Grade {gradeLevel}
                        </p>
                      </div>
                    </DropdownMenuLabel>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem asChild>
                      <Link href="/student/profile">
                        <User className="mr-2 h-4 w-4" />
                        Profile
                      </Link>
                    </DropdownMenuItem>
                    <DropdownMenuItem asChild>
                      <Link href="/student/digital-id">
                        <QrCode className="mr-2 h-4 w-4" />
                        Digital ID
                      </Link>
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                      className="text-red-600 focus:text-red-600 focus:bg-red-50 cursor-pointer"
                      onClick={handleLogout}
                    >
                      <LogOut className="mr-2 h-4 w-4" />
                      Log out
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            </div>
          </header>

          {/* Page content */}
          <main className="py-6 px-4 sm:px-6 lg:px-8">{children}</main>
        </div>
      </div>
    </FeatureProvider>
  );
}

function SidebarContent({
  pathname,
  onNavClick,
}: {
  pathname: string;
  onNavClick?: () => void;
}) {
  return (
    <nav className="flex-1 px-4 py-4 space-y-1 overflow-y-auto">
      {navigation.map((item) => {
        const isActive =
          pathname === item.href ||
          (item.href !== "/student" && pathname.startsWith(`${item.href}/`));

        return (
          <Link
            key={item.name}
            href={item.href}
            onClick={onNavClick}
            className={cn(
              "flex items-center px-3 py-2 text-sm font-medium rounded-md transition-colors",
              isActive
                ? "bg-indigo-50 text-indigo-700"
                : "text-slate-700 hover:bg-slate-100"
            )}
          >
            <item.icon
              className={cn(
                "w-5 h-5 mr-3",
                isActive ? "text-indigo-700" : "text-slate-500"
              )}
            />
            {item.name}
          </Link>
        );
      })}
    </nav>
  );
}
