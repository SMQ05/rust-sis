"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { cn } from "@/lib/utils";
import { useParentAuth } from "@/stores/parent-auth";
import { clearPortalToken } from "@/lib/api/client";
import { FeatureProvider } from "@/contexts/FeatureContext";
import {
  Home,
  Users,
  ClipboardCheck,
  BarChart3,
  CreditCard,
  Calendar,
  MessageSquare,
  Megaphone,
  Shield,
  FileText,
  TrendingUp,
  GraduationCap,
  CalendarDays,
  Settings,
  LogOut,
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
  { name: "Dashboard", href: "/parent", icon: Home },
  { name: "Children", href: "/parent/child", icon: Users },
  { name: "Attendance", href: "/parent/attendance", icon: ClipboardCheck },
  { name: "Grades", href: "/parent/grades", icon: BarChart3 },
  { name: "Payments", href: "/parent/payments", icon: CreditCard },
  { name: "Leave Requests", href: "/parent/leaves", icon: Calendar },
  { name: "Messages", href: "/parent/messages", icon: MessageSquare },
  { name: "Announcements", href: "/parent/announcements", icon: Megaphone },
  { name: "Behavior", href: "/parent/behavior", icon: Shield },
  { name: "Documents", href: "/parent/documents", icon: FileText },
  { name: "Progress", href: "/parent/progress", icon: TrendingUp },
  { name: "Teachers", href: "/parent/teachers", icon: GraduationCap },
  { name: "Calendar", href: "/parent/calendar", icon: CalendarDays },
  { name: "Settings", href: "/parent/settings", icon: Settings },
];

export default function ParentLayout({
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
  const { user, isAuthenticated, logout, selectedChildId, selectChild } =
    useParentAuth();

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
    clearPortalToken("parent");
    router.push("/parent/login");
  };

  const parentName = user
    ? `${user.first_name} ${user.last_name}`
    : "Parent";
  const initials = user
    ? `${user.first_name.charAt(0)}${user.last_name.charAt(0)}`.toUpperCase()
    : "P";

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
                  <div className="w-8 h-8 bg-teal-700 rounded-lg flex items-center justify-center">
                    <Users className="w-5 h-5 text-white" />
                  </div>
                  <span className="text-sm font-semibold">Family Portal</span>
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => setSidebarOpen(false)}
                >
                  <X className="w-5 h-5" />
                </Button>
              </div>

              {/* Child Switcher in sidebar */}
              {user && user.children.length > 1 && (
                <div className="px-4 py-3 border-b border-slate-200">
                  <p className="text-xs font-medium text-slate-500 mb-2">
                    Active Child
                  </p>
                  <div className="space-y-1">
                    {user.children.map((child) => (
                      <button
                        key={child.id}
                        onClick={() => selectChild(child.id)}
                        className={cn(
                          "w-full flex items-center gap-2 rounded-md px-2 py-1.5 text-sm transition-colors",
                          selectedChildId === child.id
                            ? "bg-teal-50 text-teal-700 font-medium"
                            : "text-slate-600 hover:bg-slate-100"
                        )}
                      >
                        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-teal-100 text-xs font-bold text-teal-700">
                          {child.name.charAt(0)}
                        </span>
                        {child.name}
                        <span className="text-xs text-slate-400 ml-auto">
                          G{child.grade}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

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
              <div className="w-8 h-8 bg-teal-700 rounded-lg flex items-center justify-center mr-3">
                <Users className="w-5 h-5 text-white" />
              </div>
              <div>
                <p className="text-sm font-semibold text-slate-900">
                  Family Portal
                </p>
                <p className="text-xs text-slate-500">SIS Parent</p>
              </div>
            </div>

            {/* Child Switcher */}
            {user && user.children.length > 1 && (
              <div className="px-4 py-3 border-b border-slate-200">
                <p className="text-xs font-medium text-slate-500 mb-2">
                  Active Child
                </p>
                <div className="space-y-1">
                  {user.children.map((child) => (
                    <button
                      key={child.id}
                      onClick={() => selectChild(child.id)}
                      className={cn(
                        "w-full flex items-center gap-2 rounded-md px-2 py-1.5 text-sm transition-colors",
                        selectedChildId === child.id
                          ? "bg-teal-50 text-teal-700 font-medium"
                          : "text-slate-600 hover:bg-slate-100"
                      )}
                    >
                      <span className="flex h-6 w-6 items-center justify-center rounded-full bg-teal-100 text-xs font-bold text-teal-700">
                        {child.name.charAt(0)}
                      </span>
                      {child.name}
                      <span className="text-xs text-slate-400 ml-auto">
                        G{child.grade}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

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
                  <Users className="w-5 h-5 mr-2 text-teal-700" />
                  <div>
                    <h1 className="text-base font-semibold text-slate-900">
                      Family Portal
                    </h1>
                    <p className="text-xs text-slate-500">
                      Welcome, {parentName}
                    </p>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2">
                {/* Messages */}
                <Link href="/parent/messages">
                  <Button variant="ghost" size="sm">
                    <MessageSquare className="w-5 h-5" />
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
                        <AvatarFallback className="bg-teal-100 text-teal-700 text-sm font-semibold">
                          {initials}
                        </AvatarFallback>
                      </Avatar>
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent className="w-56" align="end" forceMount>
                    <DropdownMenuLabel>
                      <div className="flex flex-col space-y-0.5">
                        <p className="text-sm font-medium">{parentName}</p>
                        <p className="text-xs text-muted-foreground">
                          {user?.email}
                        </p>
                      </div>
                    </DropdownMenuLabel>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem asChild>
                      <Link href="/parent/settings">
                        <Settings className="mr-2 h-4 w-4" />
                        Settings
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
          (item.href !== "/parent" && pathname.startsWith(`${item.href}/`));

        return (
          <Link
            key={item.name}
            href={item.href}
            onClick={onNavClick}
            className={cn(
              "flex items-center px-3 py-2 text-sm font-medium rounded-md transition-colors",
              isActive
                ? "bg-teal-50 text-teal-700"
                : "text-slate-700 hover:bg-slate-100"
            )}
          >
            <item.icon
              className={cn(
                "w-5 h-5 mr-3",
                isActive ? "text-teal-700" : "text-slate-500"
              )}
            />
            {item.name}
          </Link>
        );
      })}
    </nav>
  );
}
