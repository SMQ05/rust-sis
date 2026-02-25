"use client";

import React from "react";
import Link from "next/link";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  ClipboardCheck,
  AlertTriangle,
  MessageSquare,
  PenLine,
  Megaphone,
  Users,
  BookOpen,
  Clock,
  CheckCircle2,
  XCircle,
  ArrowRight,
  TrendingUp,
} from "lucide-react";
import {
  PieChart,
  Pie,
  Cell,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";

const attendanceData = [
  { name: "Present", value: 22, color: "#059669" },
  { name: "Absent", value: 3, color: "#dc2626" },
  { name: "Late", value: 2, color: "#d97706" },
  { name: "Excused", value: 1, color: "#2563eb" },
];

const performanceData = [
  { week: "W1", avg: 78 },
  { week: "W2", avg: 74 },
  { week: "W3", avg: 81 },
  { week: "W4", avg: 79 },
  { week: "W5", avg: 85 },
  { week: "W6", avg: 82 },
  { week: "W7", avg: 88 },
  { week: "W8", avg: 86 },
];

const gradingInbox = {
  notGraded: [
    { id: "1", title: "Lab Report #4", subject: "Science", count: 18, due: "Yesterday" },
    { id: "2", title: "Worksheet Ch.7", subject: "Science", count: 24, due: "2 days ago" },
  ],
  inProgress: [
    { id: "3", title: "Quiz 3", subject: "Science", count: 8, due: "3 days ago" },
  ],
  graded: [
    { id: "4", title: "Midterm Exam", subject: "Science", count: 28, due: "Last week" },
    { id: "5", title: "Lab Report #3", subject: "Science", count: 28, due: "Last week" },
  ],
};

const upcomingAssignments = [
  { id: "1", title: "Lab Report #5", due: "Dec 20", type: "Lab", submitted: 5, total: 28 },
  { id: "2", title: "Chapter 8 Quiz", due: "Dec 22", type: "Quiz", submitted: 0, total: 28 },
  { id: "3", title: "Final Review", due: "Jan 5", type: "Homework", submitted: 0, total: 28 },
  { id: "4", title: "Final Exam", due: "Jan 12", type: "Exam", submitted: 0, total: 28 },
];

const quickActions = [
  { label: "Add Assignment", icon: PenLine, href: "/teacher/assignments/new", color: "bg-emerald-50 text-emerald-700" },
  { label: "Send Announcement", icon: Megaphone, href: "/teacher/announcements/new", color: "bg-blue-50 text-blue-700" },
  { label: "Message Parents", icon: Users, href: "/teacher/messages", color: "bg-purple-50 text-purple-700" },
  { label: "Grade Submissions", icon: BookOpen, href: "/teacher/gradebook", color: "bg-amber-50 text-amber-700" },
];

export default function TeacherDashboardPage() {
  const totalStudents = attendanceData.reduce((sum, d) => sum + d.value, 0);

  return (
    <div className="space-y-6">
      {/* Quick Status Bar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold text-gray-900">My Classroom</h1>
            <Badge className="bg-emerald-100 text-emerald-700 border-0">Live</Badge>
          </div>
          <p className="mt-0.5 text-sm text-gray-500">
            Period 3 • Grade 10-A Science • Room 204
          </p>
        </div>
        <Link
          href="/teacher/class/current/attendance"
          className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-6 py-3 text-white font-semibold hover:bg-emerald-700 transition-colors shadow-sm"
        >
          <ClipboardCheck className="h-5 w-5" />
          Take Attendance
        </Link>
      </div>

      {/* Urgent Alerts */}
      <div className="flex flex-col gap-2 sm:flex-row">
        <div className="flex flex-1 items-center gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3">
          <AlertTriangle className="h-5 w-5 text-amber-600 shrink-0" />
          <p className="text-sm font-medium text-amber-800">
            3 submissions pending review
          </p>
          <Link href="/teacher/gradebook" className="ml-auto text-sm font-semibold text-amber-700 hover:underline whitespace-nowrap">
            Review →
          </Link>
        </div>
        <div className="flex flex-1 items-center gap-3 rounded-xl border border-blue-200 bg-blue-50 px-4 py-3">
          <MessageSquare className="h-5 w-5 text-blue-600 shrink-0" />
          <p className="text-sm font-medium text-blue-800">
            Parent message from John&apos;s mom
          </p>
          <Link href="/teacher/messages" className="ml-auto text-sm font-semibold text-blue-700 hover:underline whitespace-nowrap">
            Reply →
          </Link>
        </div>
      </div>

      {/* Attendance + Grading Row */}
      <div className="grid gap-4 md:grid-cols-2">
        {/* Today's Attendance */}
        <Card className="border-0 shadow-sm">
          <CardHeader className="pb-2">
            <CardTitle className="text-base font-semibold text-gray-900">
              Today&apos;s Attendance
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-6">
              <div className="h-28 w-28 shrink-0">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={attendanceData}
                      cx="50%"
                      cy="50%"
                      innerRadius={30}
                      outerRadius={50}
                      dataKey="value"
                      strokeWidth={2}
                      stroke="#fff"
                    >
                      {attendanceData.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} />
                      ))}
                    </Pie>
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="grid grid-cols-2 gap-x-6 gap-y-2 text-sm">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  <span className="text-gray-600">Present</span>
                  <span className="ml-auto font-bold text-gray-900">22</span>
                </div>
                <div className="flex items-center gap-2">
                  <XCircle className="h-4 w-4 text-red-500" />
                  <span className="text-gray-600">Absent</span>
                  <span className="ml-auto font-bold text-gray-900">3</span>
                </div>
                <div className="flex items-center gap-2">
                  <Clock className="h-4 w-4 text-amber-500" />
                  <span className="text-gray-600">Late</span>
                  <span className="ml-auto font-bold text-gray-900">2</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="h-4 w-4 rounded-full border-2 border-blue-500" />
                  <span className="text-gray-600">Excused</span>
                  <span className="ml-auto font-bold text-gray-900">1</span>
                </div>
                <div className="col-span-2 mt-1 border-t pt-1 text-xs text-gray-500">
                  Total: {totalStudents} students
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Grading Inbox */}
        <Card className="border-0 shadow-sm">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardTitle className="text-base font-semibold text-gray-900">
                Grading Inbox
              </CardTitle>
              <Link href="/teacher/gradebook" className="text-xs font-medium text-emerald-600 hover:underline">
                View all
              </Link>
            </div>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <p className="mb-2 text-xs font-semibold text-red-600 uppercase tracking-wide">Not Graded</p>
                <div className="space-y-2">
                  {gradingInbox.notGraded.map((item) => (
                    <div key={item.id} className="rounded-lg border border-red-100 bg-red-50/50 p-2">
                      <p className="text-xs font-medium text-gray-900 truncate">{item.title}</p>
                      <p className="text-xs text-gray-500">{item.count} papers</p>
                    </div>
                  ))}
                </div>
              </div>
              <div>
                <p className="mb-2 text-xs font-semibold text-amber-600 uppercase tracking-wide">In Progress</p>
                <div className="space-y-2">
                  {gradingInbox.inProgress.map((item) => (
                    <div key={item.id} className="rounded-lg border border-amber-100 bg-amber-50/50 p-2">
                      <p className="text-xs font-medium text-gray-900 truncate">{item.title}</p>
                      <p className="text-xs text-gray-500">{item.count} left</p>
                    </div>
                  ))}
                </div>
              </div>
              <div>
                <p className="mb-2 text-xs font-semibold text-emerald-600 uppercase tracking-wide">Graded</p>
                <div className="space-y-2">
                  {gradingInbox.graded.map((item) => (
                    <div key={item.id} className="rounded-lg border border-emerald-100 bg-emerald-50/50 p-2">
                      <p className="text-xs font-medium text-gray-900 truncate">{item.title}</p>
                      <p className="text-xs text-gray-500">{item.count} done</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Upcoming Assignments */}
      <Card className="border-0 shadow-sm">
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between">
            <CardTitle className="text-base font-semibold text-gray-900">
              Upcoming Assignments
            </CardTitle>
            <Link href="/teacher/assignments" className="text-xs font-medium text-emerald-600 hover:underline flex items-center gap-1">
              View all <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
        </CardHeader>
        <CardContent>
          <div className="flex gap-3 overflow-x-auto pb-2 scrollbar-hide">
            {upcomingAssignments.map((a) => (
              <div
                key={a.id}
                className="min-w-[180px] shrink-0 rounded-xl border border-gray-100 bg-white p-4 shadow-sm"
              >
                <Badge variant="outline" className="mb-2 text-xs">{a.type}</Badge>
                <h4 className="text-sm font-semibold text-gray-900">{a.title}</h4>
                <p className="mt-1 text-xs text-gray-500">Due: {a.due}</p>
                <div className="mt-3 flex items-center justify-between text-xs">
                  <span className="text-gray-500">{a.submitted}/{a.total} submitted</span>
                </div>
                <div className="mt-1.5 h-1.5 w-full rounded-full bg-gray-100">
                  <div
                    className="h-1.5 rounded-full bg-emerald-500"
                    style={{ width: `${(a.submitted / a.total) * 100}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Performance Chart + Quick Actions */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card className="border-0 shadow-sm md:col-span-2">
          <CardHeader className="pb-2">
            <div className="flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-emerald-600" />
              <CardTitle className="text-base font-semibold text-gray-900">
                Class Performance
              </CardTitle>
            </div>
          </CardHeader>
          <CardContent>
            <div className="h-52">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={performanceData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                  <XAxis dataKey="week" tick={{ fontSize: 12 }} stroke="#9ca3af" />
                  <YAxis domain={[60, 100]} tick={{ fontSize: 12 }} stroke="#9ca3af" />
                  <Tooltip
                    contentStyle={{
                      borderRadius: "8px",
                      border: "1px solid #e5e7eb",
                      fontSize: "12px",
                    }}
                  />
                  <Line
                    type="monotone"
                    dataKey="avg"
                    name="Avg Score"
                    stroke="#059669"
                    strokeWidth={2.5}
                    dot={{ r: 4, fill: "#059669" }}
                    activeDot={{ r: 6 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        {/* Quick Actions */}
        <Card className="border-0 shadow-sm">
          <CardHeader className="pb-2">
            <CardTitle className="text-base font-semibold text-gray-900">
              Quick Actions
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 gap-2">
              {quickActions.map((action) => (
                <Link
                  key={action.label}
                  href={action.href}
                  className={`flex flex-col items-center gap-2 rounded-xl p-4 text-center transition-colors hover:opacity-80 ${action.color}`}
                >
                  <action.icon className="h-5 w-5" />
                  <span className="text-xs font-medium leading-tight">{action.label}</span>
                </Link>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
