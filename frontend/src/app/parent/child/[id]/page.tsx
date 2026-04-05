"use client";

import React from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import {
  ArrowLeft,
  MessageSquare,
  CheckCircle2,
  XCircle,
  Clock,
} from "lucide-react";

const childProfiles: Record<
  string,
  {
    name: string;
    grade: string;
    gpa: number;
    attendancePercent: number;
    subjects: Array<{
      name: string;
      grade: string;
      score: number;
      teacher: string;
    }>;
    performanceTrend: Array<{ month: string; score: number }>;
    attendanceDetails: Array<{
      date: string;
      status: "present" | "absent" | "late";
      note: string;
    }>;
  }
> = {
  c1: {
    name: "Ali Khan",
    grade: "8",
    gpa: 3.7,
    attendancePercent: 94,
    subjects: [
      { name: "Mathematics", grade: "A-", score: 88, teacher: "Mr. Johnson" },
      { name: "Science", grade: "B+", score: 85, teacher: "Dr. Smith" },
      { name: "English", grade: "A", score: 93, teacher: "Ms. Davis" },
      { name: "History", grade: "B", score: 78, teacher: "Mrs. Lee" },
      { name: "Art", grade: "A+", score: 97, teacher: "Ms. Chen" },
      { name: "Physical Education", grade: "A", score: 92, teacher: "Coach Brown" },
    ],
    performanceTrend: [
      { month: "Sep", score: 82 },
      { month: "Oct", score: 84 },
      { month: "Nov", score: 86 },
      { month: "Dec", score: 85 },
      { month: "Jan", score: 89 },
      { month: "Feb", score: 88 },
    ],
    attendanceDetails: [
      { date: "2025-02-10", status: "present", note: "" },
      { date: "2025-02-07", status: "present", note: "" },
      { date: "2025-02-06", status: "late", note: "Arrived 10 min late" },
      { date: "2025-02-05", status: "present", note: "" },
      { date: "2025-02-04", status: "absent", note: "Sick — doctor note provided" },
      { date: "2025-02-03", status: "present", note: "" },
      { date: "2025-01-31", status: "present", note: "" },
      { date: "2025-01-30", status: "present", note: "" },
    ],
  },
  c2: {
    name: "Sara Khan",
    grade: "5",
    gpa: 3.9,
    attendancePercent: 98,
    subjects: [
      { name: "Mathematics", grade: "A", score: 94, teacher: "Mrs. Patel" },
      { name: "Science", grade: "A+", score: 98, teacher: "Mr. Wilson" },
      { name: "English", grade: "A", score: 96, teacher: "Ms. Thompson" },
      { name: "Social Studies", grade: "A-", score: 88, teacher: "Mr. Garcia" },
      { name: "Art", grade: "A", score: 95, teacher: "Ms. Chen" },
      { name: "Music", grade: "A+", score: 99, teacher: "Mr. Kim" },
    ],
    performanceTrend: [
      { month: "Sep", score: 90 },
      { month: "Oct", score: 92 },
      { month: "Nov", score: 91 },
      { month: "Dec", score: 94 },
      { month: "Jan", score: 95 },
      { month: "Feb", score: 95 },
    ],
    attendanceDetails: [
      { date: "2025-02-10", status: "present", note: "" },
      { date: "2025-02-07", status: "present", note: "" },
      { date: "2025-02-06", status: "present", note: "" },
      { date: "2025-02-05", status: "present", note: "" },
      { date: "2025-02-04", status: "present", note: "" },
      { date: "2025-02-03", status: "late", note: "Arrived 5 min late" },
      { date: "2025-01-31", status: "present", note: "" },
      { date: "2025-01-30", status: "present", note: "" },
    ],
  },
};

const statusConfig = {
  present: { icon: CheckCircle2, color: "text-emerald-500", label: "Present" },
  absent: { icon: XCircle, color: "text-red-500", label: "Absent" },
  late: { icon: Clock, color: "text-amber-500", label: "Late" },
};

export default function ChildDetailPage() {
  const params = useParams();
  const childId = params.id as string;
  const child = childProfiles[childId] ?? childProfiles.c1;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <Link
            href="/parent"
            className="flex h-9 w-9 items-center justify-center rounded-lg bg-teal-50 text-teal-600 hover:bg-teal-100 transition-colors"
          >
            <ArrowLeft className="h-5 w-5" />
          </Link>
          <div>
            <h1 className="text-2xl font-bold text-gray-800">
              {child.name}&apos;s Progress
            </h1>
            <p className="text-sm text-gray-500">
              Grade {child.grade} · GPA {child.gpa.toFixed(1)} ·{" "}
              {child.attendancePercent}% Attendance
            </p>
          </div>
        </div>
      </div>

      {/* Performance Trend Chart */}
      <Card className="rounded-xl border-0 shadow-sm">
        <CardHeader className="pb-2">
          <CardTitle className="text-base font-semibold text-gray-800">
            Performance Trend
          </CardTitle>
        </CardHeader>
        <CardContent className="h-72">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={child.performanceTrend}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
              <XAxis
                dataKey="month"
                tick={{ fill: "#6b7280", fontSize: 12 }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                domain={[60, 100]}
                tick={{ fill: "#9ca3af", fontSize: 12 }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                contentStyle={{
                  borderRadius: "12px",
                  border: "none",
                  boxShadow: "0 4px 12px rgba(0,0,0,0.1)",
                }}
              />
              <Line
                type="monotone"
                dataKey="score"
                stroke="#0d9488"
                strokeWidth={3}
                dot={{ fill: "#0d9488", strokeWidth: 2, r: 5 }}
                activeDot={{ r: 7, fill: "#0d9488" }}
              />
            </LineChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      {/* Subject Breakdown */}
      <Card className="rounded-xl border-0 shadow-sm">
        <CardHeader className="pb-2">
          <CardTitle className="text-base font-semibold text-gray-800">
            Subject-by-Subject Breakdown
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {child.subjects.map((s, i) => (
            <div
              key={i}
              className="flex items-center justify-between rounded-lg bg-gray-50 px-4 py-3"
            >
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-gray-800">{s.name}</p>
                <p className="text-xs text-gray-400">{s.teacher}</p>
              </div>
              <div className="flex items-center gap-3">
                <div className="hidden sm:block w-32">
                  <div className="h-2 rounded-full bg-gray-200">
                    <div
                      className="h-2 rounded-full bg-gradient-to-r from-teal-400 to-emerald-400"
                      style={{ width: `${s.score}%` }}
                    />
                  </div>
                </div>
                <Badge className="rounded-full bg-teal-50 text-teal-700 border-teal-200 font-semibold">
                  {s.grade}
                </Badge>
                <span className="w-10 text-right text-sm font-bold text-gray-800">
                  {s.score}%
                </span>
                <Button
                  size="sm"
                  variant="ghost"
                  className="h-8 w-8 p-0 text-teal-600 hover:bg-teal-50"
                  title={`Message ${s.teacher}`}
                >
                  <MessageSquare className="h-4 w-4" />
                </Button>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      {/* Attendance Details */}
      <Card className="rounded-xl border-0 shadow-sm">
        <CardHeader className="pb-2">
          <CardTitle className="text-base font-semibold text-gray-800">
            Recent Attendance
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {child.attendanceDetails.map((a, i) => {
            const config = statusConfig[a.status];
            const Icon = config.icon;
            return (
              <div
                key={i}
                className="flex items-center justify-between rounded-lg bg-gray-50 px-4 py-3"
              >
                <div className="flex items-center gap-3">
                  <Icon className={`h-5 w-5 ${config.color}`} />
                  <div>
                    <p className="text-sm font-medium text-gray-800">
                      {a.date}
                    </p>
                    {a.note && (
                      <p className="text-xs text-gray-400">{a.note}</p>
                    )}
                  </div>
                </div>
                <Badge
                  className={`rounded-full text-xs ${
                    a.status === "present"
                      ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                      : a.status === "absent"
                        ? "bg-red-50 text-red-700 border-red-200"
                        : "bg-amber-50 text-amber-700 border-amber-200"
                  }`}
                >
                  {config.label}
                </Badge>
              </div>
            );
          })}
        </CardContent>
      </Card>
    </div>
  );
}
