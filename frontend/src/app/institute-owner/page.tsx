"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useInstituteOwnerAuth } from "@/stores/institute-owner-auth";
import {
  ClipboardCheck,
  Megaphone,
  ShieldCheck,
  UserPlus,
  FileBarChart,
  MessageCircle,
  Clock,
  AlertTriangle,
  TrendingUp,
  Activity,
} from "lucide-react";

const recentActivity = [
  { time: "8:45 AM", text: "Attendance marked for Class 9-A (32/34 present)", type: "info" as const },
  { time: "9:12 AM", text: "Fee payment received — Ahmad Ali (PKR 15,000)", type: "success" as const },
  { time: "9:30 AM", text: "Leave request from Ms. Fatima (Science Dept)", type: "warning" as const },
  { time: "10:05 AM", text: "New admission application — Zara Khan (Grade 6)", type: "info" as const },
  { time: "10:20 AM", text: "Parent complaint escalated — Transport issue", type: "warning" as const },
];

const todaySchedule = [
  { time: "8:00 AM", event: "Morning Assembly" },
  { time: "10:00 AM", event: "Staff Meeting — Academic Review" },
  { time: "12:00 PM", event: "Board Inspection Visit" },
  { time: "2:00 PM", event: "Parent-Teacher Conferences" },
  { time: "4:00 PM", event: "Sports Day Rehearsal" },
];

const quickActions = [
  { label: "Take Attendance", icon: ClipboardCheck, href: "#attendance" },
  { label: "Send Announcement", icon: Megaphone, href: "#announcement" },
  { label: "Approve Requests", icon: ShieldCheck, href: "/institute-owner/users" },
  { label: "Add Student", icon: UserPlus, href: "#add-student" },
  { label: "View Reports", icon: FileBarChart, href: "#reports" },
  { label: "Contact Parents", icon: MessageCircle, href: "#contact" },
];

export default function InstituteOwnerDashboard() {
  const user = useInstituteOwnerAuth((s) => s.user);
  const greeting = getGreeting();

  return (
    <div className="space-y-6">
      {/* Hero section */}
      <div className="rounded-xl bg-gradient-to-r from-amber-600 to-orange-500 p-6 text-white">
        <p className="text-amber-100/80 text-sm">{new Date().toLocaleDateString("en-US", { weekday: "long", year: "numeric", month: "long", day: "numeric" })}</p>
        <h1 className="text-2xl font-bold mt-1">{greeting}, {user?.school_name ?? "School"}</h1>
        <p className="text-amber-100/70 mt-1 text-sm">Here&apos;s what&apos;s happening at your school today.</p>
      </div>

      {/* KPI Gauges */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Today's Attendance */}
        <Card className="border-amber-200/60 bg-white">
          <CardContent className="p-5 flex flex-col items-center text-center">
            <div className="relative h-24 w-24 mb-3">
              <svg className="h-24 w-24 -rotate-90" viewBox="0 0 100 100">
                <circle cx="50" cy="50" r="42" fill="none" stroke="#fef3c7" strokeWidth="8" />
                <circle cx="50" cy="50" r="42" fill="none" stroke="#d97706" strokeWidth="8" strokeLinecap="round" strokeDasharray={`${94.2 * 2.64} ${264 - 94.2 * 2.64}`} />
              </svg>
              <span className="absolute inset-0 flex items-center justify-center text-lg font-bold text-amber-800">94.2%</span>
            </div>
            <p className="text-sm font-medium text-amber-900">Today&apos;s Attendance</p>
            <p className="text-xs text-amber-600/70">482 / 512 students</p>
          </CardContent>
        </Card>

        {/* Fee Collection */}
        <Card className="border-amber-200/60 bg-white">
          <CardContent className="p-5 flex flex-col items-center text-center">
            <div className="relative h-24 w-24 mb-3 flex items-center justify-center">
              <TrendingUp className="h-10 w-10 text-amber-600" />
            </div>
            <p className="text-sm font-medium text-amber-900">Fee Collection</p>
            <p className="text-lg font-bold text-amber-800">PKR 2.1M</p>
            <div className="w-full mt-2 h-2 rounded-full bg-amber-100">
              <div className="h-2 rounded-full bg-amber-500" style={{ width: "75%" }} />
            </div>
            <p className="text-xs text-amber-600/70 mt-1">PKR 2.1M of 2.8M collected</p>
          </CardContent>
        </Card>

        {/* Pending Approvals */}
        <Card className="border-amber-200/60 bg-white">
          <CardContent className="p-5 flex flex-col items-center text-center">
            <div className="relative h-24 w-24 mb-3 flex items-center justify-center">
              <ShieldCheck className="h-10 w-10 text-amber-500" />
            </div>
            <p className="text-sm font-medium text-amber-900">Pending Approvals</p>
            <Badge className="bg-amber-100 text-amber-800 border-amber-300 text-lg px-3 py-1 mt-1">7</Badge>
            <p className="text-xs text-amber-600/70 mt-1">Leaves, admissions, expenses</p>
          </CardContent>
        </Card>

        {/* At-Risk Students */}
        <Card className="border-amber-200/60 bg-white">
          <CardContent className="p-5 flex flex-col items-center text-center">
            <div className="relative h-24 w-24 mb-3 flex items-center justify-center">
              <AlertTriangle className="h-10 w-10 text-orange-500" />
            </div>
            <p className="text-sm font-medium text-amber-900">At-Risk Students</p>
            <Badge className="bg-orange-100 text-orange-800 border-orange-300 text-lg px-3 py-1 mt-1">12</Badge>
            <p className="text-xs text-amber-600/70 mt-1">AI-flagged for intervention</p>
          </CardContent>
        </Card>
      </div>

      {/* Quick Actions Grid */}
      <Card className="border-amber-200/60 bg-white">
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-medium text-amber-900">Quick Actions</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {quickActions.map((action) => (
              <a key={action.label} href={action.href}>
                <Button
                  variant="outline"
                  className="h-20 w-full flex-col gap-2 border-amber-200 text-amber-800 hover:bg-amber-50 hover:text-amber-900 hover:border-amber-400"
                >
                  <action.icon className="h-6 w-6" />
                  <span className="text-xs font-medium">{action.label}</span>
                </Button>
              </a>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Activity Feed + Schedule */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent Activity */}
        <Card className="border-amber-200/60 bg-white">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="text-sm font-medium text-amber-900">Recent Activity</CardTitle>
              <Activity className="h-4 w-4 text-amber-500" />
            </div>
          </CardHeader>
          <CardContent>
            <ul className="space-y-3">
              {recentActivity.map((item, i) => (
                <li key={i} className="flex gap-3 text-sm">
                  <span className="shrink-0 text-xs text-amber-500 font-mono w-16">{item.time}</span>
                  <span className={item.type === "warning" ? "text-orange-700" : item.type === "success" ? "text-green-700" : "text-amber-800"}>
                    {item.text}
                  </span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>

        {/* Today's Schedule */}
        <Card className="border-amber-200/60 bg-white">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="text-sm font-medium text-amber-900">Today&apos;s Schedule</CardTitle>
              <Clock className="h-4 w-4 text-amber-500" />
            </div>
          </CardHeader>
          <CardContent>
            <ul className="space-y-3">
              {todaySchedule.map((item, i) => (
                <li key={i} className="flex gap-3 text-sm items-center">
                  <span className="shrink-0 text-xs text-amber-500 font-mono w-16">{item.time}</span>
                  <div className="h-2 w-2 rounded-full bg-amber-400 shrink-0" />
                  <span className="text-amber-800">{item.event}</span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function getGreeting(): string {
  const h = new Date().getHours();
  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";
  return "Good evening";
}
