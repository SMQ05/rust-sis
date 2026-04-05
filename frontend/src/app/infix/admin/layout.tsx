"use client";

import { useState } from "react";
import { Sidebar } from "@/components/infix/Sidebar";
import { Topbar } from "@/components/infix/Topbar";
import { Breadcrumb } from "@/components/infix/Breadcrumb";
import { FeatureProvider } from "@/contexts/FeatureContext";
import "@/styles/infix-theme.css";

export default function InfixAdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  return (
    <FeatureProvider>
    <div className="infix-body">
      {/* Sidebar */}
      <Sidebar
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed(!sidebarCollapsed)}
      />

      {/* Main Content */}
      <main
        className={`infix-main transition-all duration-300 ${
          sidebarCollapsed ? "expanded" : ""
        }`}
      >
        {/* Topbar */}
        <Topbar
          onMenuClick={() => setSidebarOpen(true)}
          sidebarCollapsed={sidebarCollapsed}
        />

        {/* Page Content */}
        <div className="p-6">
          {/* Breadcrumb */}
          <Breadcrumb />

          {/* Page Content */}
          {children}
        </div>
      </main>
    </div>
    </FeatureProvider>
  );
}
