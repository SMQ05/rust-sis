"use client";

import { useState } from "react";
import { StatCard } from "@/components/dashboard/stat-card";
import { SeatingChart } from "@/components/dashboard/seating-chart";
import { AttendanceWidget } from "@/components/dashboard/attendance-widget";
import { RecentActivity } from "@/components/dashboard/recent-activity";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Users,
  BookOpen,
  ClipboardCheck,
  TrendingUp,
  Calendar,
} from "lucide-react";

// Mock data for the Teacher Dashboard
const mockStudents = Array.from({ length: 24 }, (_, i) => ({
  id: `student-${i + 1}`,
  name: `Student ${i + 1}`,
  seat: i + 1,
  status: (["present", "present", "present", "absent", "late", "present", "excused", "present"] as const)[
    i % 8
  ],
}));

const mockAttendanceStudents = mockStudents.map((s) => ({
  id: s.id,
  name: s.name,
  status: s.status as "present" | "absent" | "late" | "excused" | null,
}));

const mockSchedule = [
  { id: "1", time: "8:00 AM", course: "Mathematics 101", room: "Room 201", students: 28 },
  { id: "2", time: "9:30 AM", course: "Physics Advanced", room: "Lab 3", students: 22 },
  { id: "3", time: "11:00 AM", course: "Mathematics 201", room: "Room 201", students: 30 },
  { id: "4", time: "1:00 PM", course: "Statistics", room: "Room 305", students: 25 },
  { id: "5", time: "2:30 PM", course: "Calculus II", room: "Room 201", students: 20 },
];

const mockNotifications = [
  { id: "1", title: "Assignment Submitted", message: "Student 5 submitted Math HW #3", time: "2m ago", read: false },
  { id: "2", title: "Parent Message", message: "Meeting request from Student 12's parent", time: "15m ago", read: false },
  { id: "3", title: "Grade Review", message: "Student 8 requested grade review for Quiz 4", time: "1h ago", read: true },
  { id: "4", title: "Staff Meeting", message: "Department meeting scheduled for Friday 3 PM", time: "2h ago", read: true },
];

const mockUpcomingAssignments = [
  { id: "1", name: "Midterm Exam", course: "Mathematics 101", due: "Mar 15", submissions: 12, total: 28 },
  { id: "2", name: "Lab Report #5", course: "Physics Advanced", due: "Mar 18", submissions: 8, total: 22 },
  { id: "3", name: "Problem Set 7", course: "Calculus II", due: "Mar 20", submissions: 0, total: 20 },
];

export default function TeacherDashboard() {
  const today = new Date().toISOString().split("T")[0];
  const [attendanceData, setAttendanceData] = useState(mockAttendanceStudents);

  const handleMarkAttendance = (studentId: string, status: string) => {
    setAttendanceData((prev) =>
      prev.map((s) =>
        s.id === studentId ? { ...s, status: status as "present" | "absent" | "late" | "excused" } : s
      )
    );
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Teacher Dashboard</h1>
        <p className="text-muted-foreground">
          Welcome back! Here&apos;s your overview for today.
        </p>
      </div>

      {/* Stats Row */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="My Students"
          value={125}
          description="Across 5 courses"
          icon={Users}
          trend={{ value: 3, label: "from last month" }}
        />
        <StatCard
          title="Active Courses"
          value={5}
          description="This semester"
          icon={BookOpen}
        />
        <StatCard
          title="Today&apos;s Attendance"
          value="92%"
          description="18 of 28 marked"
          icon={ClipboardCheck}
          trend={{ value: 2, label: "from yesterday" }}
        />
        <StatCard
          title="Avg. Grade"
          value="B+"
          description="Class average"
          icon={TrendingUp}
          trend={{ value: 5, label: "improvement" }}
        />
      </div>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Seating Chart - takes 2 columns */}
        <div className="lg:col-span-2">
          <SeatingChart
            students={mockStudents}
            rows={4}
            cols={6}
            onSeatClick={(id) => console.log("Clicked seat:", id)}
          />
        </div>

        {/* Today's Schedule */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Calendar size={18} />
              Today&apos;s Schedule
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {mockSchedule.map((cls, i) => (
                <div
                  key={cls.id}
                  className={`p-3 rounded-lg border ${
                    i === 0 ? "border-blue-200 bg-blue-50" : "border-slate-100"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium">{cls.course}</span>
                    {i === 0 && <Badge>Current</Badge>}
                  </div>
                  <div className="flex items-center gap-3 mt-1 text-xs text-muted-foreground">
                    <span>{cls.time}</span>
                    <span>{cls.room}</span>
                    <span>{cls.students} students</span>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Second Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Real-time Attendance Widget */}
        <div className="lg:col-span-2">
          <AttendanceWidget
            students={attendanceData}
            date={today}
            courseName="Mathematics 101"
            onMarkAttendance={handleMarkAttendance}
          />
        </div>

        {/* Recent Activity / Notifications */}
        <RecentActivity notifications={mockNotifications} />
      </div>

      {/* Upcoming Assignments */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Upcoming Assignments & Deadlines</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {mockUpcomingAssignments.map((a) => (
              <div key={a.id} className="p-4 rounded-lg border hover:shadow-sm transition-shadow">
                <div className="flex items-center justify-between mb-2">
                  <h4 className="font-medium text-sm">{a.name}</h4>
                  <Badge variant="outline">{a.due}</Badge>
                </div>
                <p className="text-xs text-muted-foreground mb-2">{a.course}</p>
                <div className="flex items-center gap-2">
                  <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-blue-500 rounded-full"
                      style={{ width: `${(a.submissions / a.total) * 100}%` }}
                    />
                  </div>
                  <span className="text-xs text-muted-foreground">
                    {a.submissions}/{a.total}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
