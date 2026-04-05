"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { cn } from "@/lib/utils";
import {
  LayoutDashboard,
  Users,
  UserCog,
  Shield,
  Building2,
  ClipboardCheck,
  Bell,
  Settings,
  Menu,
  X,
  LogOut,
  ChevronDown,
  Briefcase,
  BarChart3,
  BookOpen,
  Bus,
  Hotel,
  HeartPulse,
  BrainCircuit,
  Package,
  MessageCircle,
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
import { FeatureProvider, useFeatures } from "@/contexts/FeatureContext";

interface NavChild {
  name: string;
  href: string;
}

interface NavItem {
  name: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  children?: NavChild[];
  /** If set, this nav item is only visible when the module is enabled */
  module?: string;
}

const navigation: NavItem[] = [
  { name: "Dashboard", href: "/admin", icon: LayoutDashboard },
  {
    name: "Staff Management",
    href: "/admin/staff",
    icon: Users,
    children: [
      { name: "Staff Directory", href: "/admin/staff" },
      { name: "Invite Staff", href: "/admin/staff/invite" },
    ],
  },
  { name: "Sub-Admins", href: "/admin/sub-admins", icon: UserCog },
  {
    name: "Role Management",
    href: "/admin/roles",
    icon: Shield,
    children: [
      { name: "All Roles", href: "/admin/roles" },
      { name: "Create Custom Role", href: "/admin/roles/create" },
    ],
  },
  { name: "Departments", href: "/admin/departments", icon: Building2 },
  { name: "Approval Requests", href: "/admin/approvals", icon: ClipboardCheck },
  { name: "Analytics", href: "/admin/analytics", icon: BarChart3 },
  { name: "Library", href: "/admin/library", icon: BookOpen, module: "library" },
  { name: "Transport", href: "/admin/transport", icon: Bus, module: "transport" },
  { name: "Hostel", href: "/admin/hostel", icon: Hotel, module: "hostel" },
  { name: "Health Records", href: "/admin/health", icon: HeartPulse, module: "health_records" },
  { name: "AI Reports", href: "/admin/ai-reports", icon: BrainCircuit, module: "ai_reports" },
  { name: "Addons", href: "/admin/addons", icon: Package },
  { name: "Inventory", href: "/admin/inventory", icon: Package, module: "inventory" },
  {
    name: "Syllabus",
    href: "/admin/syllabus",
    icon: BookOpen,
    children: [
      { name: "Curriculum Management", href: "/admin/syllabus" },
      { name: "Monitoring", href: "/admin/syllabus/monitoring" },
    ],
  },
  { name: "Notifications", href: "/admin/notifications", icon: Bell },
  { name: "WhatsApp", href: "/admin/whatsapp", icon: MessageCircle },
  { name: "Settings", href: "/admin/settings", icon: Settings },
];

interface UserInfo {
  first_name?: string;
  last_name?: string;
  email?: string;
  role?: string;
}

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [user, setUser] = useState<UserInfo>({});
  const [pendingCount, setPendingCount] = useState(0);
  const pathname = usePathname();
  const router = useRouter();

  const isLoginPage = pathname === "/admin/login" || pathname?.includes("/admin/login");

  useEffect(() => {
    if (isLoginPage) return;
    // Load user from localStorage (set at login)
    try {
      const stored = localStorage.getItem("sis-user");
      if (stored) setUser(JSON.parse(stored));
    } catch {}
    // Fetch pending approvals count
    fetchPendingCount();
  }, [isLoginPage]);

  const fetchPendingCount = async () => {
    try {
      const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080/api/v1";
      const token = getAdminToken();
      if (!token) return;
      const res = await fetch(`${API_BASE}/admin/approvals`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        const pending = Array.isArray(data)
          ? data.filter((r: any) => r.status === "pending").length
          : 0;
        setPendingCount(pending);
      }
    } catch {}
  };

  const handleLogout = useCallback(() => {
    clearAllTokens();
    localStorage.removeItem("sis-user");
    router.push("/admin/login");
  }, [router]);

  if (isLoginPage) {
    return <>{children}</>;
  }

  const displayName = user.first_name
    ? `${user.first_name} ${user.last_name || ""}`.trim()
    : "Admin User";
  const displayEmail = user.email || "admin@school.edu";
  const initials = user.first_name
    ? `${user.first_name[0]}${user.last_name?.[0] || ""}`.toUpperCase()
    : "AD";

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
                <div className="w-8 h-8 bg-blue-700 rounded-lg flex items-center justify-center">
                  <Briefcase className="w-5 h-5 text-white" />
                </div>
                <span className="text-sm font-semibold">Admin Portal</span>
              </div>
              <Button variant="ghost" size="icon" onClick={() => setSidebarOpen(false)}>
                <X className="w-5 h-5" />
              </Button>
            </div>
            <SidebarContent pathname={pathname} pendingCount={pendingCount} />
          </div>
        </div>
      )}

      {/* Desktop sidebar */}
      <div className="hidden lg:fixed lg:inset-y-0 lg:flex lg:w-64 lg:flex-col">
        <div className="flex flex-col flex-1 min-h-0 bg-white border-r border-slate-200">
          {/* Logo */}
          <div className="flex items-center h-16 px-6 border-b border-slate-200">
            <div className="w-8 h-8 bg-blue-700 rounded-lg flex items-center justify-center mr-3">
              <Briefcase className="w-5 h-5 text-white" />
            </div>
            <div>
              <p className="text-sm font-semibold text-slate-900">Admin Portal</p>
              <p className="text-xs text-slate-500">Operational</p>
            </div>
          </div>
          <SidebarContent pathname={pathname} pendingCount={pendingCount} />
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
                <Briefcase className="w-5 h-5 mr-2 text-blue-700" />
                <div>
                  <h1 className="text-base font-semibold text-slate-900">Admin Portal</h1>
                  <p className="text-xs text-slate-500">Operational Management</p>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {/* Approval requests badge */}
              <Link href="/admin/approvals">
                <Button variant="ghost" size="sm" className="relative">
                  <ClipboardCheck className="w-5 h-5" />
                  {pendingCount > 0 && (
                    <Badge
                      variant="destructive"
                      className="absolute -top-1 -right-1 h-5 w-5 flex items-center justify-center p-0 text-xs"
                    >
                      {pendingCount > 9 ? "9+" : pendingCount}
                    </Badge>
                  )}
                </Button>
              </Link>

              {/* Notifications */}
              <Link href="/admin/notifications">
                <Button variant="ghost" size="sm">
                  <Bell className="w-5 h-5" />
                </Button>
              </Link>

              {/* User menu */}
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" className="relative h-9 w-9 rounded-full">
                    <Avatar className="h-9 w-9">
                      <AvatarFallback className="bg-blue-100 text-blue-700 text-sm font-semibold">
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
                    <Link href="/admin/settings">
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

function getAdminToken(): string | null {
  if (typeof window === "undefined") return null;
  const match = document.cookie.match(/(?:^|;\s*)sis-admin-token=([^;]+)/);
  return match ? decodeURIComponent(match[1]) : null;
}

function SidebarContent({
  pathname,
  pendingCount,
}: {
  pathname: string;
  pendingCount: number;
}) {
  const [expandedItems, setExpandedItems] = useState<string[]>(["Staff Management", "Role Management"]);
  const { hasModule } = useFeatures();

  const toggleExpand = (name: string) => {
    setExpandedItems((prev) =>
      prev.includes(name) ? prev.filter((n) => n !== name) : [...prev, name]
    );
  };

  // Filter out nav items whose module is not enabled
  const visibleNav = navigation.filter(
    (item) => !item.module || hasModule(item.module)
  );

  return (
    <>
      {/* Navigation */}
      <nav className="flex-1 px-4 py-4 space-y-1 overflow-y-auto">
        {visibleNav.map((item) => {
          const isActive =
            pathname === item.href ||
            (item.href !== "/admin" && pathname.startsWith(`${item.href}/`));
          const hasChildren = item.children && item.children.length > 0;
          const isExpanded = expandedItems.includes(item.name);

          return (
            <div key={item.name}>
              {hasChildren ? (
                <>
                  <button
                    onClick={() => toggleExpand(item.name)}
                    className={cn(
                      "w-full flex items-center justify-between px-3 py-2 text-sm font-medium rounded-md transition-colors",
                      isActive ? "bg-blue-50 text-blue-700" : "text-slate-700 hover:bg-slate-100"
                    )}
                  >
                    <div className="flex items-center">
                      <item.icon
                        className={cn(
                          "w-5 h-5 mr-3",
                          isActive ? "text-blue-700" : "text-slate-500"
                        )}
                      />
                      {item.name}
                    </div>
                    <ChevronDown
                      className={cn(
                        "w-4 h-4 text-slate-400 transition-transform",
                        isExpanded && "rotate-180"
                      )}
                    />
                  </button>
                  {isExpanded && (
                    <div className="mt-1 ml-4 space-y-1">
                      {item.children?.map((child) => (
                        <Link
                          key={child.name}
                          href={child.href}
                          className={cn(
                            "block px-3 py-2 text-sm rounded-md transition-colors",
                            pathname === child.href
                              ? "bg-blue-50 text-blue-700 font-medium"
                              : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                          )}
                        >
                          {child.name}
                        </Link>
                      ))}
                    </div>
                  )}
                </>
              ) : (
                <Link
                  href={item.href}
                  className={cn(
                    "flex items-center justify-between px-3 py-2 text-sm font-medium rounded-md transition-colors",
                    isActive ? "bg-blue-50 text-blue-700" : "text-slate-700 hover:bg-slate-100"
                  )}
                >
                  <div className="flex items-center">
                    <item.icon
                      className={cn(
                        "w-5 h-5 mr-3",
                        isActive ? "text-blue-700" : "text-slate-500"
                      )}
                    />
                    {item.name}
                  </div>
                  {item.name === "Approval Requests" && pendingCount > 0 && (
                    <Badge variant="destructive" className="text-xs px-1.5 py-0">
                      {pendingCount > 9 ? "9+" : pendingCount}
                    </Badge>
                  )}
                </Link>
              )}
            </div>
          );
        })}
      </nav>

      {/* Footer notice */}
      <div className="px-4 py-4 border-t border-slate-200">
        <div className="bg-amber-50 border border-amber-200 rounded-md p-3">
          <p className="text-xs font-medium text-amber-800">Restricted Access</p>
          <p className="text-xs text-amber-700 mt-1">
            Financial and exam operations require Institute Owner approval.
          </p>
        </div>
      </div>
    </>
  );
}
