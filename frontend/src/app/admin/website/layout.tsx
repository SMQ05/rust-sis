"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Globe, LayoutDashboard, FileText, Palette, Images, Newspaper,
  Calendar, Users, Bell, GraduationCap, Settings, ExternalLink,
  ChevronRight, Menu, X, Eye, Package
} from "lucide-react";
import { Button } from "@/components/ui/button";

const navItems = [
  { href: "/admin/website", label: "Dashboard", icon: LayoutDashboard, exact: true },
  { href: "/admin/website/pages", label: "Pages & Content", icon: FileText },
  { href: "/admin/website/admissions", label: "Admissions", icon: GraduationCap },
  { href: "/admin/website/news", label: "News & Events", icon: Newspaper },
  { href: "/admin/website/gallery", label: "Gallery", icon: Images },
  { href: "/admin/website/notices", label: "Notice Board", icon: Bell },
  { href: "/admin/website/theme", label: "Theme & Branding", icon: Palette },
  { href: "/admin/website/addon", label: "Addon & Pricing", icon: Package },
  { href: "/admin/website/settings", label: "Settings", icon: Settings },
];

export default function WebsiteAdminLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [schoolSlug, setSchoolSlug] = useState("demo-school");

  useEffect(() => {
    // Get school slug from localStorage or cookie
    const slug = localStorage.getItem("school_slug") || "demo-school";
    setSchoolSlug(slug);
  }, []);

  const isActive = (href: string, exact?: boolean) => {
    if (exact) return pathname === href;
    return pathname.startsWith(href);
  };

  return (
    <div className="min-h-screen bg-gray-50 flex">
      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-64 bg-white shadow-lg transform transition-transform lg:translate-x-0 ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        } lg:static lg:shadow-none border-r`}
      >
        {/* Sidebar Header */}
        <div className="flex items-center justify-between px-4 py-4 border-b">
          <div className="flex items-center gap-2">
            <div className="h-8 w-8 bg-blue-600 rounded-lg flex items-center justify-center">
              <Globe className="h-5 w-5 text-white" />
            </div>
            <div>
              <div className="font-bold text-sm text-gray-900">Website Manager</div>
              <div className="text-xs text-gray-500">School Admin Panel</div>
            </div>
          </div>
          <button
            onClick={() => setSidebarOpen(false)}
            className="lg:hidden p-1 hover:bg-gray-100 rounded"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Preview Link */}
        <div className="px-4 py-3 border-b bg-blue-50">
          <a
            href={`/${schoolSlug}`}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-2 text-xs text-blue-600 hover:text-blue-700 font-medium"
          >
            <Eye className="h-3.5 w-3.5" />
            Preview Website
            <ExternalLink className="h-3 w-3 ml-auto" />
          </a>
        </div>

        {/* Nav */}
        <nav className="px-3 py-4 space-y-0.5">
          {navItems.map((item) => {
            const active = isActive(item.href, item.exact);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setSidebarOpen(false)}
                className={`flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                  active
                    ? "bg-blue-50 text-blue-700 border border-blue-100"
                    : "text-gray-600 hover:bg-gray-50 hover:text-gray-900"
                }`}
              >
                <item.icon className={`h-4 w-4 flex-shrink-0 ${active ? "text-blue-600" : "text-gray-400"}`} />
                {item.label}
                {active && <ChevronRight className="h-3.5 w-3.5 ml-auto text-blue-400" />}
              </Link>
            );
          })}
        </nav>

        {/* Bottom Nav */}
        <div className="absolute bottom-0 left-0 right-0 p-4 border-t bg-white">
          <Link
            href="/admin/dashboard"
            className="flex items-center gap-2 text-xs text-gray-500 hover:text-gray-700"
          >
            <ChevronRight className="h-3 w-3 rotate-180" />
            Back to Main Admin
          </Link>
        </div>
      </aside>

      {/* Overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/40 z-40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-h-screen">
        {/* Top Bar */}
        <header className="bg-white border-b px-4 py-3 flex items-center gap-3 sticky top-0 z-30">
          <button
            onClick={() => setSidebarOpen(true)}
            className="lg:hidden p-1.5 hover:bg-gray-100 rounded"
          >
            <Menu className="h-5 w-5" />
          </button>
          <div className="flex-1">
            <nav className="text-xs text-gray-500 flex items-center gap-1">
              <span>Admin</span>
              <ChevronRight className="h-3 w-3" />
              <span className="text-gray-700 font-medium">Website Manager</span>
            </nav>
          </div>
          <a
            href={`/${schoolSlug}`}
            target="_blank"
            rel="noopener noreferrer"
          >
            <Button size="sm" variant="outline" className="gap-2 text-xs">
              <Eye className="h-3.5 w-3.5" /> Preview
            </Button>
          </a>
        </header>

        {/* Page Content */}
        <main className="flex-1 p-6">{children}</main>
      </div>
    </div>
  );
}
