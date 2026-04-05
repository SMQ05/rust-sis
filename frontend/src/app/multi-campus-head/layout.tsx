"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { cn } from "@/lib/utils";
import {
  LayoutDashboard,
  Building2,
  BarChart3,
  DollarSign,
  Users,
  Shield,
  Globe,
  Menu,
  LogOut,
  Settings,
  Bell,
  GraduationCap,
  History,
  AlertTriangle,
  Send,
  Crown,
  ShieldAlert,
  Receipt,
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
  { name: "Overview", href: "/multi-campus-head", icon: LayoutDashboard },
  { name: "Campuses", href: "/multi-campus-head/campuses", icon: Building2 },
  { name: "Leadership", href: "/multi-campus-head/leadership", icon: Crown },
  { name: "Performance", href: "/multi-campus-head/performance", icon: BarChart3 },
  { name: "Financials", href: "/multi-campus-head/finances", icon: DollarSign },
  { name: "Billing", href: "/multi-campus-head/billing", icon: Receipt },
  { name: "Staff Overview", href: "/multi-campus-head/staff", icon: Users },
  { name: "Students", href: "/multi-campus-head/students", icon: GraduationCap },
  { name: "Policies", href: "/multi-campus-head/policies", icon: Shield },
  { name: "Notifications", href: "/multi-campus-head/notifications", icon: Send },
  { name: "Audit Logs", href: "/multi-campus-head/audit-logs", icon: History },
  { name: "Security", href: "/multi-campus-head/security", icon: ShieldAlert, emergency: true },
  { name: "Settings", href: "/multi-campus-head/settings", icon: Settings },
];

interface UserInfo {
  first_name?: string;
  last_name?: string;
  email?: string;
  role?: string;
}

export default function MultiCampusHeadLayout({ children }: { children: React.ReactNode }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [user, setUser] = useState<UserInfo>({});
  const [notifCount, setNotifCount] = useState(0);
  const [authChecked, setAuthChecked] = useState(false);
  const pathname = usePathname();
  const router = useRouter();

  const isLoginPage = pathname?.includes("/login");

  useEffect(() => {
    if (isLoginPage) {
      setAuthChecked(true);
      return;
    }
    // Check for auth token
    const match = document.cookie.match(/(?:^|;\s*)sis-multi-campus-head-token=([^;]+)/);
    const token = match ? decodeURIComponent(match[1]) : null;
    if (!token) {
      router.push("/multi-campus-head/login");
      return;
    }
    try {
      const stored = localStorage.getItem("sis-user");
      if (stored) setUser(JSON.parse(stored));
    } catch {}
    setAuthChecked(true);
  }, [isLoginPage, router]);

  const handleLogout = useCallback(() => {
    clearAllTokens();
    localStorage.removeItem("sis-user");
    router.push("/multi-campus-head/login");
  }, [router]);

  if (!authChecked) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600" />
      </div>
    );
  }

  if (isLoginPage) return <>{children}</>;

  const displayName = user.first_name
    ? `${user.first_name} ${user.last_name || ""}`.trim()
    : "Multi-Campus Head";
  const displayEmail = user.email || "mch@organization.edu";
  const initials = user.first_name
    ? `${user.first_name[0]}${user.last_name?.[0] || ""}`.toUpperCase()
    : "MC";

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Mobile sidebar */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="fixed inset-0 bg-slate-900/50" onClick={() => setSidebarOpen(false)} />
          <div className="fixed inset-y-0 left-0 w-64 bg-white border-r border-slate-200">
            <SidebarContent pathname={pathname} />
          </div>
        </div>
      )}

      {/* Desktop sidebar */}
      <div className="hidden lg:fixed lg:inset-y-0 lg:flex lg:w-64 lg:flex-col">
        <div className="flex flex-col flex-1 min-h-0 bg-white border-r border-slate-200">
          <div className="flex items-center h-16 px-6 border-b border-slate-200">
            <div className="w-8 h-8 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-lg flex items-center justify-center mr-3">
              <Globe className="w-5 h-5 text-white" />
            </div>
            <div>
              <p className="text-sm font-semibold text-slate-900">Multi-Campus</p>
              <p className="text-xs text-slate-500">Strategic View</p>
            </div>
          </div>
          <SidebarContent pathname={pathname} />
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
                <Globe className="w-5 h-5 mr-2 text-indigo-600" />
                <div>
                  <h1 className="text-base font-semibold text-slate-900">Multi-Campus Head</h1>
                  <p className="text-xs text-slate-500">Strategic Oversight</p>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <Link href="/multi-campus-head/notifications">
                <Button variant="ghost" size="sm" className="relative">
                  <Bell className="w-5 h-5" />
                  {notifCount > 0 && (
                    <Badge variant="destructive" className="absolute -top-1 -right-1 h-5 w-5 flex items-center justify-center p-0 text-xs">
                      {notifCount > 9 ? "9+" : notifCount}
                    </Badge>
                  )}
                </Button>
              </Link>

              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" className="relative h-9 w-9 rounded-full">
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
                      <p className="text-xs text-muted-foreground">{displayEmail}</p>
                    </div>
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem asChild>
                    <Link href="/multi-campus-head/settings">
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

function SidebarContent({ pathname }: { pathname: string }) {
  return (
    <>
      <nav className="flex-1 px-4 py-4 space-y-1 overflow-y-auto">
        {navigation.map((item) => {
          const isActive =
            pathname === item.href ||
            (item.href !== "/multi-campus-head" && pathname.startsWith(`${item.href}/`));
          const isEmergency = "emergency" in item && item.emergency;

          return (
            <Link
              key={item.name}
              href={item.href}
              className={cn(
                "flex items-center px-3 py-2 text-sm font-medium rounded-md transition-colors",
                isEmergency
                  ? isActive
                    ? "bg-red-50 text-red-700"
                    : "text-red-600 hover:bg-red-50"
                  : isActive
                  ? "bg-indigo-50 text-indigo-700"
                  : "text-slate-700 hover:bg-slate-100"
              )}
            >
              <item.icon
                className={cn(
                  "w-5 h-5 mr-3",
                  isEmergency
                    ? isActive ? "text-red-700" : "text-red-500"
                    : isActive ? "text-indigo-700" : "text-slate-500"
                )}
              />
              {item.name}
            </Link>
          );
        })}
      </nav>

      <div className="px-4 py-4 border-t border-slate-200">
        <div className="bg-indigo-50 border border-indigo-200 rounded-md p-3">
          <p className="text-xs font-medium text-indigo-800">Organization Overview</p>
          <p className="text-xs text-indigo-600 mt-1">Network-wide strategic oversight</p>
        </div>
      </div>
    </>
  );
}
