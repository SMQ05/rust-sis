"use client";

import React, { useEffect, useState, useCallback } from "react";
import { api } from "@/lib/api/client";
import { useStudentAuth } from "@/stores/student-auth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  AlertTriangle,
  Calendar,
  CheckCircle,
  XCircle,
  Clock,
  MinusCircle,
  BarChart3,
  Loader2,
  ChevronLeft,
  ChevronRight,
  TrendingUp,
} from "lucide-react";

// ─── Types ──────────────────────────────────────────────────────────────────

type AttendanceStatus = "present" | "absent" | "late" | "excused" | "half_day";

interface AttendanceRecord {
  date: string;
  status: AttendanceStatus;
  subject?: string;
  notes?: string;
}

interface AttendanceSummary {
  total: number;
  present: number;
  absent: number;
  late: number;
  excused: number;
  half_day: number;
  attendance_rate: number;
}

interface MonthlyData {
  records: AttendanceRecord[];
  summary: AttendanceSummary | null;
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function statusIcon(status: AttendanceStatus) {
  switch (status) {
    case "present":  return <CheckCircle className="w-4 h-4 text-green-600" />;
    case "absent":   return <XCircle className="w-4 h-4 text-red-600" />;
    case "late":     return <Clock className="w-4 h-4 text-yellow-600" />;
    case "excused":  return <MinusCircle className="w-4 h-4 text-blue-600" />;
    case "half_day": return <Clock className="w-4 h-4 text-purple-600" />;
  }
}

const STATUS_LABELS: Record<AttendanceStatus, string> = {
  present: "Present", absent: "Absent", late: "Late",
  excused: "Excused", half_day: "Half Day",
};

const STATUS_COLORS: Record<AttendanceStatus, string> = {
  present:  "bg-green-100 text-green-800 border-green-200",
  absent:   "bg-red-100 text-red-800 border-red-200",
  late:     "bg-yellow-100 text-yellow-800 border-yellow-200",
  excused:  "bg-blue-100 text-blue-800 border-blue-200",
  half_day: "bg-purple-100 text-purple-800 border-purple-200",
};

function statusBadge(status: AttendanceStatus) {
  return (
    <Badge className={`text-xs border ${STATUS_COLORS[status]}`}>
      <span className="inline-flex items-center gap-1">
        {statusIcon(status)} {STATUS_LABELS[status]}
      </span>
    </Badge>
  );
}

function monthLabel(offset: number) {
  const d = new Date();
  d.setMonth(d.getMonth() + offset);
  return d.toLocaleString("default", { month: "long", year: "numeric" });
}

function monthRange(offset: number) {
  const d = new Date();
  d.setMonth(d.getMonth() + offset);
  const year = d.getFullYear();
  const month = d.getMonth() + 1;
  const firstDay = `${year}-${String(month).padStart(2, "0")}-01`;
  const lastDay = new Date(year, month, 0).toISOString().split("T")[0];
  return { firstDay, lastDay };
}

// ─── Component ────────────────────────────────────────────────────────────────

export default function StudentAttendancePage() {
  const { user } = useStudentAuth();
  const [monthOffset, setMonthOffset] = useState(0);
  const [monthlyData, setMonthlyData] = useState<MonthlyData>({ records: [], summary: null });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // ── Load attendance ────────────────────────────────────────────────────────
  const loadData = useCallback(async () => {
    setLoading(true);
    const { firstDay, lastDay } = monthRange(monthOffset);
    try {
      const data = await api.get<any>("/api/attendance/report", {
        date_from: firstDay,
        date_to: lastDay,
        page: 1,
        per_page: 500,
      });
      setMonthlyData({
        records: data?.records ?? [],
        summary: data?.summary ?? null,
      });
    } catch (e: any) {
      setError(e?.message ?? "Failed to load attendance");
    } finally {
      setLoading(false);
    }
  }, [monthOffset]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // ── Derived ────────────────────────────────────────────────────────────────
  const { records, summary } = monthlyData;
  const absences = records.filter((r) => r.status === "absent");
  const lates = records.filter((r) => r.status === "late");
  const attendanceRate = summary?.attendance_rate ?? 0;

  const rateColor =
    attendanceRate >= 90
      ? "text-green-600"
      : attendanceRate >= 75
      ? "text-yellow-600"
      : "text-red-600";

  // Simple calendar grid
  const calendarDays = (() => {
    const { firstDay } = monthRange(monthOffset);
    const d = new Date(firstDay);
    const year = d.getFullYear();
    const month = d.getMonth();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const firstWeekday = new Date(year, month, 1).getDay();

    const recordMap: Record<string, AttendanceStatus> = {};
    for (const r of records) {
      const key = r.date.split("T")[0];
      recordMap[key] = r.status;
    }

    const cells: { day: number | null; status: AttendanceStatus | null; dateStr: string }[] = [];
    for (let i = 0; i < firstWeekday; i++) cells.push({ day: null, status: null, dateStr: "" });
    for (let day = 1; day <= daysInMonth; day++) {
      const dateStr = `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
      cells.push({ day, status: recordMap[dateStr] ?? null, dateStr });
    }
    return cells;
  })();

  return (
    <div className="space-y-6 p-4 max-w-4xl mx-auto">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
          <Calendar className="w-6 h-6 text-blue-600" />
          My Attendance
        </h1>
        <p className="text-sm text-slate-500 mt-1">
          View your attendance record by month
        </p>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertTriangle className="w-4 h-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {/* Month navigation */}
      <div className="flex items-center justify-center gap-3">
        <Button variant="outline" size="icon" onClick={() => setMonthOffset((p) => p - 1)}>
          <ChevronLeft className="w-4 h-4" />
        </Button>
        <span className="font-semibold text-slate-700 min-w-[180px] text-center">
          {monthLabel(monthOffset)}
        </span>
        <Button
          variant="outline"
          size="icon"
          disabled={monthOffset >= 0}
          onClick={() => setMonthOffset((p) => Math.min(p + 1, 0))}
        >
          <ChevronRight className="w-4 h-4" />
        </Button>
      </div>

      {loading ? (
        <div className="flex justify-center py-16">
          <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
        </div>
      ) : (
        <>
          {/* Summary row */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            {(["present", "absent", "late", "excused", "half_day"] as AttendanceStatus[]).map((s) => (
              <Card key={s} className="text-center">
                <CardContent className="p-3">
                  <div className="flex justify-center mb-1">{statusIcon(s)}</div>
                  <p className="text-xl font-bold">
                    {summary ? (summary as any)[s] ?? 0 : 0}
                  </p>
                  <p className="text-xs text-slate-500">{STATUS_LABELS[s]}</p>
                </CardContent>
              </Card>
            ))}
          </div>

          {/* Rate bar */}
          <Card>
            <CardContent className="p-4 space-y-2">
              <div className="flex justify-between items-center">
                <span className="text-sm font-medium text-slate-700 flex items-center gap-1">
                  <TrendingUp className="w-4 h-4" /> Attendance Rate
                </span>
                <span className={`text-lg font-bold ${rateColor}`}>
                  {attendanceRate.toFixed(1)}%
                </span>
              </div>
              <Progress value={attendanceRate} className="h-3" />
              <p className="text-xs text-slate-400">
                {summary?.present ?? 0} present out of {summary?.total ?? 0} school days
              </p>
              {attendanceRate < 75 && (
                <Alert variant="destructive" className="mt-2 py-2">
                  <AlertTriangle className="w-4 h-4" />
                  <AlertDescription className="text-sm">
                    Your attendance is below 75%. This may affect your eligibility for exams.
                  </AlertDescription>
                </Alert>
              )}
            </CardContent>
          </Card>

          <Tabs defaultValue="calendar">
            <TabsList className="grid w-full grid-cols-2 max-w-xs">
              <TabsTrigger value="calendar">
                <Calendar className="w-4 h-4 mr-1" /> Calendar
              </TabsTrigger>
              <TabsTrigger value="list">
                <BarChart3 className="w-4 h-4 mr-1" /> List
              </TabsTrigger>
            </TabsList>

            {/* ── Calendar view ─────────────────────────────── */}
            <TabsContent value="calendar" className="mt-4">
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium text-slate-600">
                    {monthLabel(monthOffset)}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-7 gap-1 text-center">
                    {["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"].map((d) => (
                      <div key={d} className="text-xs font-semibold text-slate-400 py-1">
                        {d}
                      </div>
                    ))}
                    {calendarDays.map((cell, i) => {
                      if (!cell.day) return <div key={i} />;
                      const bg = cell.status
                        ? STATUS_COLORS[cell.status].split(" ")[0]
                        : "bg-slate-50";
                      const text = cell.status ? STATUS_COLORS[cell.status].split(" ")[1] : "text-slate-400";
                      return (
                        <div
                          key={i}
                          className={`rounded-lg py-1.5 text-xs font-medium ${bg} ${text} relative group cursor-default`}
                          title={cell.status ? STATUS_LABELS[cell.status] : undefined}
                        >
                          {cell.day}
                          {cell.status && (
                            <span className="absolute -top-0.5 -right-0.5 w-1.5 h-1.5 rounded-full bg-current opacity-50" />
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {/* Legend */}
                  <div className="flex flex-wrap gap-3 mt-4 pt-3 border-t">
                    {(["present", "absent", "late", "excused"] as AttendanceStatus[]).map((s) => (
                      <div key={s} className="flex items-center gap-1 text-xs text-slate-600">
                        <div className={`w-3 h-3 rounded ${STATUS_COLORS[s].split(" ")[0]}`} />
                        {STATUS_LABELS[s]}
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            </TabsContent>

            {/* ── List view ────────────────────────────────── */}
            <TabsContent value="list" className="mt-4">
              {records.length === 0 ? (
                <Card>
                  <CardContent className="py-12 text-center text-slate-500">
                    <Calendar className="w-10 h-10 mx-auto mb-2 opacity-30" />
                    <p>No records for {monthLabel(monthOffset)}.</p>
                  </CardContent>
                </Card>
              ) : (
                <Card>
                  <CardContent className="p-0">
                    <div className="overflow-x-auto">
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>Date</TableHead>
                            <TableHead>Day</TableHead>
                            <TableHead>Status</TableHead>
                            <TableHead className="hidden sm:table-cell">Notes</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {records.map((r, i) => {
                            const d = new Date(r.date);
                            return (
                              <TableRow key={i}>
                                <TableCell className="text-sm font-medium">
                                  {d.toLocaleDateString("en-US", { month: "short", day: "numeric" })}
                                </TableCell>
                                <TableCell className="text-sm text-slate-500">
                                  {d.toLocaleDateString("en-US", { weekday: "short" })}
                                </TableCell>
                                <TableCell>{statusBadge(r.status)}</TableCell>
                                <TableCell className="hidden sm:table-cell text-slate-500 text-sm">
                                  {r.notes ?? "—"}
                                </TableCell>
                              </TableRow>
                            );
                          })}
                        </TableBody>
                      </Table>
                    </div>
                  </CardContent>
                </Card>
              )}
            </TabsContent>
          </Tabs>
        </>
      )}
    </div>
  );
}
