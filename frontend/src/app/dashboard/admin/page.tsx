"use client";

import { StatCard } from "@/components/dashboard/stat-card";
import { RecentActivity } from "@/components/dashboard/recent-activity";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Users,
  GraduationCap,
  DollarSign,
  ClipboardCheck,
  BookOpen,
  AlertTriangle,
} from "lucide-react";

const mockNotifications = [
  { id: "1", title: "New Enrollment", message: "3 new students registered today", time: "5m ago", read: false },
  { id: "2", title: "Payment Received", message: "PKR 45,000 from Parent A", time: "30m ago", read: false },
  { id: "3", title: "Attendance Alert", message: "Grade 9-B below 80% today", time: "1h ago", read: true },
  { id: "4", title: "System Update", message: "Scheduled maintenance tonight 11 PM", time: "3h ago", read: true },
];

export default function AdminDashboard() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Admin Dashboard</h1>
        <p className="text-muted-foreground">
          Overview of your school&apos;s performance and activities.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard title="Total Students" value={1247} icon={Users} trend={{ value: 8, label: "from last year" }} />
        <StatCard title="Total Teachers" value={89} icon={GraduationCap} description="Full-time: 72, Part-time: 17" />
        <StatCard title="Attendance Rate" value="94.2%" icon={ClipboardCheck} trend={{ value: 1.5, label: "from last week" }} />
        <StatCard title="Revenue (MTD)" value="PKR 2.4M" icon={DollarSign} trend={{ value: 12, label: "from last month" }} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Quick Actions</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                {[
                  { label: "Add Student", icon: Users },
                  { label: "Add Course", icon: BookOpen },
                  { label: "View Reports", icon: ClipboardCheck },
                  { label: "Manage Staff", icon: GraduationCap },
                  { label: "Finance", icon: DollarSign },
                  { label: "Alerts", icon: AlertTriangle },
                ].map((action) => (
                  <button
                    key={action.label}
                    className="flex items-center gap-3 p-4 rounded-lg border hover:bg-slate-50 transition-colors text-left"
                  >
                    <action.icon size={20} className="text-blue-600" />
                    <span className="text-sm font-medium">{action.label}</span>
                  </button>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>

        <RecentActivity notifications={mockNotifications} />
      </div>
    </div>
  );
}
