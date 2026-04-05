"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { cn } from "@/lib/utils";
import {
  LayoutDashboard,
  Users,
  Shield,
  ShieldAlert,
  Building2,
  ClipboardCheck,
  Bell,
  Settings,
  Menu,
  LogOut,
  Crown,
  DollarSign,
  FileText,
  History,
  GraduationCap,
  Receipt,
  Brain,
  Sparkles,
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
import { Badge } from "@/components/ui/badge";
import { clearAllTokens } from "@/lib/api/client";
import { FeatureProvider } from "@/contexts/FeatureContext";

const navigation = [
  { name: "Dashboard", href: "/institute-owner", icon: LayoutDashboard },
  { name: "Approvals", href: "/institute-owner/approvals", icon: ClipboardCheck, badge: true },
  { name: "Staff Management", href: "/institute-owner/staff", icon: Users },
  { name: "Students", href: "/institute-owner/students", icon: GraduationCap },
  { name: "Departments", href: "/institute-owner/departments", icon: Building2 },
  { name: "Roles", href: "/institute-owner/roles", icon: Shield },
  { name: "Finance", href: "/institute-owner/finance", icon: DollarSign },
  { name: "Exams", href: "/institute-owner/exams", icon: FileText },
  { name: "Security", href: "/institute-owner/security", icon: ShieldAlert },
  { name: "Notifications", href: "/institute-owner/notifications", icon: Bell },
  { name: "Audit Logs", href: "/institute-owner/audit-logs", icon: History },
  { name: "Billing", href: "/institute-owner/billing", icon: Receipt },
  { name: "Kynex AI", href: "/institute-owner/ai", icon: Brain, isAddon: true },
  { name: "Settings", href: "/institute-owner/settings", icon: Settings },
];

interface UserInfo {
  first_name?: string;
  last_name?: string;
  email?: string;
  role?: string;
}

export default function InstituteOwnerLayout({ children }: { children: React.ReactNode }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [user, setUser] = useState<UserInfo>({});
  const [pendingCount, setPendingCount] = useState(0);
  const [authChecked, setAuthChecked] = useState(false);
  const pathname = usePathname();
  const router = useRouter();

  const isPublicPage = pathname?.includes("/login") || pathname?.includes("/set-password") || pathname?.includes("/reset-password");

  useEffect(() => {
    if (isPublicPage) {
      setAuthChecked(true);
      return;
    }
    // Check for auth token
    const match = document.cookie.match(/(?:^|;\s*)sis-institute-owner-token=([^;]+)/);
    const token = match ? decodeURIComponent(match[1]) : null;
    if (!token) {
      router.push("/institute-owner/login");
      return;
    }
    try {
      const stored = localStorage.getItem("sis-user");
      if (stored) setUser(JSON.parse(stored));
    } catch {}
    fetchPendingCount();
    setAuthChecked(true);
  }, [isPublicPage, router]);

  const fetchPendingCount = async () => {
    try {
      const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080/api/v1";
      const match = document.cookie.match(/(?:^|;\s*)sis-institute-owner-token=([^;]+)/);
      const token = match ? decodeURIComponent(match[1]) : null;
      if (!token) return;
      const res = await fetch(`${API_BASE}/institute-owner/approvals`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        const count = Array.isArray(data)
          ? data.filter((r: any) => r.status === "pending").length
          : (data?.pending_count ?? 0);
        setPendingCount(count);
      }
    } catch {}
  };

  const handleLogout = useCallback(() => {
    clearAllTokens();
    localStorage.removeItem("sis-user");
    router.push("/institute-owner/login");
  }, [router]);

  if (!authChecked) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-amber-600" />
      </div>
    );
  }

  if (isPublicPage) return <>{children}</>;

  const displayName = user.first_name
    ? `${user.first_name} ${user.last_name || ""}`.trim()
    : "Institute Owner";
  const displayEmail = user.email || "owner@sis.app";
  const initials = user.first_name
    ? `${user.first_name[0]}${user.last_name?.[0] || ""}`.toUpperCase()
    : "IO";

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Mobile sidebar */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="fixed inset-0 bg-slate-900/50" onClick={() => setSidebarOpen(false)} />
          <div className="fixed inset-y-0 left-0 w-64 bg-white border-r border-slate-200">
            <SidebarContent pathname={pathname} pendingCount={pendingCount} />
          </div>
        </div>
      )}

      {/* Desktop sidebar */}
      <div className="hidden lg:fixed lg:inset-y-0 lg:flex lg:w-64 lg:flex-col">
        <div className="flex flex-col flex-1 min-h-0 bg-white border-r border-slate-200">
          <div className="flex items-center h-16 px-6 border-b border-slate-200">
            <div className="w-8 h-8 bg-gradient-to-br from-amber-500 to-amber-700 rounded-lg flex items-center justify-center mr-3">
              <Crown className="w-5 h-5 text-white" />
            </div>
            <div>
              <p className="text-sm font-semibold text-slate-900">Institute Owner</p>
              <p className="text-xs text-slate-500">Ultimate Authority</p>
            </div>
          </div>
          <SidebarContent pathname={pathname} pendingCount={pendingCount} />
        </div>
      </div>

      {/* Main content */}
      <div className="lg:pl-64">
        <header className="sticky top-0 z-40 bg-white border-b border-slate-200">
          <div className="flex items-center justify-between h-16 px-4 sm:px-6 lg:px-8">
            <div className="flex items-center gap-3">
              <Button variant="ghost" size="icon" className="lg:hidden" onClick={() => setSidebarOpen(true)}>
                <Menu className="w-5 h-5" />
              </Button>
              <div className="hidden lg:flex items-center">
                <Crown className="w-5 h-5 mr-2 text-amber-600" />
                <div>
                  <h1 className="text-base font-semibold text-slate-900">Institute Owner</h1>
                  <p className="text-xs text-slate-500">Campus Administration</p>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <Link href="/institute-owner/approvals">
                <Button variant="ghost" size="sm" className="relative">
                  <ClipboardCheck className="w-5 h-5" />
                  {pendingCount > 0 && (
                    <Badge variant="destructive" className="absolute -top-1 -right-1 h-5 w-5 flex items-center justify-center p-0 text-xs">
                      {pendingCount > 9 ? "9+" : pendingCount}
                    </Badge>
                  )}
                </Button>
              </Link>

              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" className="relative h-9 w-9 rounded-full">
                    <Avatar className="h-9 w-9">
                      <AvatarFallback className="bg-amber-100 text-amber-700 text-sm font-semibold">
                        {initials}
                      </AvatarFallback>
                    </Avatar>
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent className="w-56" align="end" forceMount>
                  <DropdownMenuLabel>
                    <div className="flex flex-col space-y-0.5">
                      <p className="text-sm font-medium">{displayName}</p>
                      <p className="text-xs text-muted-foreground">{displayEmail}</p>
                    </div>
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem asChild>
                    <Link href="/institute-owner/settings">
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

        <main className="py-6 px-4 sm:px-6 lg:px-8">
          <FeatureProvider>{children}</FeatureProvider>
        </main>
      </div>
    </div>
  );
}

function SidebarContent({ pathname, pendingCount }: { pathname: string; pendingCount: number }) {
  return (
    <>
      <nav className="flex-1 px-4 py-4 space-y-1 overflow-y-auto">
        {navigation.map((item) => {
          const isActive =
            pathname === item.href ||
            (item.href !== "/institute-owner" && pathname.startsWith(`${item.href}/`));
          return (
            <Link
              key={item.name}
              href={item.href}
              className={cn(
                "flex items-center justify-between px-3 py-2 text-sm font-medium rounded-md transition-colors",
                isActive ? "bg-amber-50 text-amber-700" : "text-slate-700 hover:bg-slate-100",
                (item as any).isAddon && !isActive ? "border border-dashed border-purple-200 bg-purple-50/50 hover:bg-purple-50" : ""
              )}
            >
              <div className="flex items-center">
                <item.icon className={cn("w-5 h-5 mr-3", isActive ? "text-amber-700" : (item as any).isAddon ? "text-purple-500" : "text-slate-500")} />
                <span className={(item as any).isAddon && !isActive ? "text-purple-700" : ""}>{item.name}</span>
              </div>
              {item.badge && pendingCount > 0 && (
                <Badge variant="destructive" className="text-xs px-1.5 py-0">
                  {pendingCount > 9 ? "9+" : pendingCount}
                </Badge>
              )}
              {(item as any).isAddon && (
                <Sparkles className="w-3.5 h-3.5 text-purple-400 flex-shrink-0" />
              )}
            </Link>
          );
        })}
      </nav>

      <div className="px-4 py-4 border-t border-slate-200">
        <div className="bg-blue-50 border border-blue-200 rounded-md p-3">
          <p className="text-xs font-medium text-blue-800">Ultimate Authority</p>
          <p className="text-xs text-blue-700 mt-1">
            You have final decision power over all campus operations.
          </p>
        </div>
      </div>
    </>
  );
}
