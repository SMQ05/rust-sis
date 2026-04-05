"use client";

import { useState, useEffect, useCallback } from "react";
import { api } from "@/lib/api/client";
import { useParentAuth } from "@/stores/parent-auth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Progress } from "@/components/ui/progress";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Calendar,
  CheckCircle,
  XCircle,
  Clock,
  MinusCircle,
  AlertTriangle,
  Loader2,
  ChevronLeft,
  ChevronRight,
  User,
  Bell,
} from "lucide-react";

// ─── Types ──────────────────────────────────────────────────────────────────

type AttendanceStatus = "present" | "absent" | "late" | "excused" | "half_day";

interface Child {
  id: string;
  student_id: string;
  first_name: string;
  last_name: string;
  class_name: string;
  section?: string;
}

interface AttendanceRecord {
  date: string;
  status: AttendanceStatus;
  subject?: string;
  notes?: string;
  marked_by?: string;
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

function statusBadge(status: AttendanceStatus) {
  const map: Record<AttendanceStatus, string> = {
    present:  "bg-green-100 text-green-800 border-green-200",
    absent:   "bg-red-100 text-red-800 border-red-200",
    late:     "bg-yellow-100 text-yellow-800 border-yellow-200",
    excused:  "bg-blue-100 text-blue-800 border-blue-200",
    half_day: "bg-purple-100 text-purple-800 border-purple-200",
  };
  const label: Record<AttendanceStatus, string> = {
    present: "Present", absent: "Absent", late: "Late",
    excused: "Excused", half_day: "Half Day",
  };
  return (
    <Badge className={`text-xs border ${map[status]}`}>
      <span className="inline-flex items-center gap-1">
        {statusIcon(status)} {label[status]}
      </span>
    </Badge>
  );
}

function monthLabel(offset: number) {
  const d = new Date();
  d.setMonth(d.getMonth() + offset);
  return d.toLocaleString("default", { month: "long", year: "numeric" });
}

function monthRange(offset: number): { firstDay: string; lastDay: string } {
  const d = new Date();
  d.setMonth(d.getMonth() + offset);
  const year = d.getFullYear();
  const month = d.getMonth() + 1;
  const firstDay = `${year}-${String(month).padStart(2, "0")}-01`;
  const lastDay = new Date(year, month, 0).toISOString().split("T")[0];
  return { firstDay, lastDay };
}

// ─── Component ────────────────────────────────────────────────────────────────

export default function ParentAttendancePage() {
  const { user } = useParentAuth();

  const [children, setChildren] = useState<Child[]>([]);
  const [selectedChildId, setSelectedChildId] = useState<string>("");
  const [monthOffset, setMonthOffset] = useState(0);
  const [monthlyData, setMonthlyData] = useState<MonthlyData>({ records: [], summary: null });
  const [loadingChildren, setLoadingChildren] = useState(true);
  const [loadingData, setLoadingData] = useState(false);
  const [error, setError] = useState("");

  // ── Load children ──────────────────────────────────────────────────────────
  useEffect(() => {
    const load = async () => {
      setLoadingChildren(true);
      try {
        const data = await api.get<any[]>("/api/parent/children");
        const list: Child[] = Array.isArray(data)
          ? data.map((c: any) => ({
              id: c.id ?? c.student_id,
              student_id: c.student_id ?? c.id,
              first_name: c.first_name,
              last_name: c.last_name,
              class_name: c.class_name ?? "—",
              section: c.section,
            }))
          : [];
        setChildren(list);
        if (list.length > 0) setSelectedChildId(list[0].id);
      } catch (e: any) {
        setError(e?.message ?? "Could not load children");
      } finally {
        setLoadingChildren(false);
      }
    };
    load();
  }, []);

  // ── Load attendance data ───────────────────────────────────────────────────
  const loadData = useCallback(async () => {
    if (!selectedChildId) return;
    setLoadingData(true);
    const { firstDay, lastDay } = monthRange(monthOffset);
    try {
      const data = await api.get<any>("/api/attendance/report", {
        student_id: selectedChildId,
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
      setError(e?.message ?? "Could not load attendance");
      setMonthlyData({ records: [], summary: null });
    } finally {
      setLoadingData(false);
    }
  }, [selectedChildId, monthOffset]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // ── Derived ────────────────────────────────────────────────────────────────
  const selectedChild = children.find((c) => c.id === selectedChildId);
  const absenceDays = monthlyData.records.filter((r) => r.status === "absent");
  const lateDays = monthlyData.records.filter((r) => r.status === "late");
  const attendanceRate = monthlyData.summary?.attendance_rate ?? 0;

  if (loadingChildren) {
    return (
      <div className="flex justify-center items-center h-64">
        <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
      </div>
    );
  }

  return (
    <div className="space-y-6 p-4 max-w-4xl mx-auto">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
          <Calendar className="w-6 h-6 text-blue-600" />
          Attendance
        </h1>
        <p className="text-sm text-slate-500 mt-1">
          Track your child's school attendance records
        </p>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertTriangle className="w-4 h-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {children.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center text-slate-500">
            <User className="w-12 h-12 mx-auto mb-3 opacity-30" />
            <p>No children linked to your account.</p>
          </CardContent>
        </Card>
      ) : (
        <>
          {/* Child selector tabs */}
          {children.length > 1 && (
            <div className="flex flex-wrap gap-2">
              {children.map((c) => (
                <button
                  key={c.id}
                  onClick={() => setSelectedChildId(c.id)}
                  className={`px-4 py-2 rounded-full text-sm font-medium border transition-all ${
                    selectedChildId === c.id
                      ? "bg-blue-600 text-white border-blue-600"
                      : "bg-white text-slate-700 border-slate-200 hover:border-blue-300"
                  }`}
                >
                  {c.first_name} {c.last_name}
                </button>
              ))}
            </div>
          )}

          {/* Child info + month nav */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-sm text-slate-500">
                {selectedChild?.class_name}
                {selectedChild?.section ? ` · Section ${selectedChild.section}` : ""}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="icon"
                onClick={() => setMonthOffset((p) => p - 1)}
              >
                <ChevronLeft className="w-4 h-4" />
              </Button>
              <span className="font-medium text-slate-700 min-w-[160px] text-center text-sm">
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
          </div>

          {loadingData ? (
            <div className="flex justify-center py-12">
              <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
            </div>
          ) : (
            <>
              {/* Summary cards */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <Card className="border-green-100">
                  <CardContent className="p-4 text-center">
                    <CheckCircle className="w-6 h-6 text-green-500 mx-auto mb-1" />
                    <p className="text-2xl font-bold text-green-700">
                      {monthlyData.summary?.present ?? 0}
                    </p>
                    <p className="text-xs text-slate-500">Present</p>
                  </CardContent>
                </Card>
                <Card className="border-red-100">
                  <CardContent className="p-4 text-center">
                    <XCircle className="w-6 h-6 text-red-500 mx-auto mb-1" />
                    <p className="text-2xl font-bold text-red-700">
                      {monthlyData.summary?.absent ?? 0}
                    </p>
                    <p className="text-xs text-slate-500">Absent</p>
                  </CardContent>
                </Card>
                <Card className="border-yellow-100">
                  <CardContent className="p-4 text-center">
                    <Clock className="w-6 h-6 text-yellow-500 mx-auto mb-1" />
                    <p className="text-2xl font-bold text-yellow-700">
                      {monthlyData.summary?.late ?? 0}
                    </p>
                    <p className="text-xs text-slate-500">Late</p>
                  </CardContent>
                </Card>
                <Card className="border-blue-100">
                  <CardContent className="p-4 text-center">
                    <p className="text-2xl font-bold text-blue-700">
                      {attendanceRate.toFixed(1)}%
                    </p>
                    <p className="text-xs text-slate-500">Attendance Rate</p>
                  </CardContent>
                </Card>
              </div>

              {/* Attendance rate bar */}
              <Card>
                <CardContent className="p-4 space-y-2">
                  <div className="flex justify-between text-sm">
                    <span className="font-medium text-slate-700">Monthly Attendance Rate</span>
                    <span
                      className={`font-bold ${
                        attendanceRate >= 90
                          ? "text-green-600"
                          : attendanceRate >= 75
                          ? "text-yellow-600"
                          : "text-red-600"
                      }`}
                    >
                      {attendanceRate.toFixed(1)}%
                    </span>
                  </div>
                  <Progress
                    value={attendanceRate}
                    className="h-3"
                  />
                  {attendanceRate < 75 && (
                    <Alert variant="destructive" className="mt-2 py-2">
                      <Bell className="w-4 h-4" />
                      <AlertDescription className="text-sm">
                        Attendance is below 75%. Please contact the school.
                      </AlertDescription>
                    </Alert>
                  )}
                </CardContent>
              </Card>

              {/* Absence alerts */}
              {absenceDays.length > 0 && (
                <Card className="border-red-200 bg-red-50">
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm font-semibold text-red-800 flex items-center gap-2">
                      <XCircle className="w-4 h-4" />
                      Absent Days ({absenceDays.length})
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="pt-0">
                    <div className="flex flex-wrap gap-2">
                      {absenceDays.map((r, i) => (
                        <span
                          key={i}
                          className="inline-block px-2 py-0.5 rounded bg-red-100 text-red-800 text-xs border border-red-200"
                        >
                          {new Date(r.date).toLocaleDateString("en-US", {
                            month: "short",
                            day: "numeric",
                          })}
                        </span>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              )}

              {/* Records table */}
              <Tabs defaultValue="all">
                <TabsList className="mb-3">
                  <TabsTrigger value="all">All ({monthlyData.records.length})</TabsTrigger>
                  <TabsTrigger value="absent">Absent ({absenceDays.length})</TabsTrigger>
                  <TabsTrigger value="late">Late ({lateDays.length})</TabsTrigger>
                </TabsList>

                {(["all", "absent", "late"] as const).map((tab) => {
                  const filtered =
                    tab === "all"
                      ? monthlyData.records
                      : tab === "absent"
                      ? absenceDays
                      : lateDays;
                  return (
                    <TabsContent key={tab} value={tab}>
                      {filtered.length === 0 ? (
                        <Card>
                          <CardContent className="py-10 text-center text-slate-500">
                            <CheckCircle className="w-10 h-10 mx-auto mb-2 text-green-400" />
                            <p className="text-sm">
                              {tab === "all"
                                ? "No records found for this month."
                                : tab === "absent"
                                ? "No absences this month! 🎉"
                                : "No late arrivals this month! 🎉"}
                            </p>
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
                                    <TableHead>Status</TableHead>
                                    <TableHead className="hidden sm:table-cell">Notes</TableHead>
                                  </TableRow>
                                </TableHeader>
                                <TableBody>
                                  {filtered.map((r, i) => (
                                    <TableRow key={i}>
                                      <TableCell className="text-sm">
                                        {new Date(r.date).toLocaleDateString("en-US", {
                                          weekday: "short",
                                          month: "short",
                                          day: "numeric",
                                        })}
                                      </TableCell>
                                      <TableCell>{statusBadge(r.status)}</TableCell>
                                      <TableCell className="hidden sm:table-cell text-slate-500 text-sm">
                                        {r.notes ?? "—"}
                                      </TableCell>
                                    </TableRow>
                                  ))}
                                </TableBody>
                              </Table>
                            </div>
                          </CardContent>
                        </Card>
                      )}
                    </TabsContent>
                  );
                })}
              </Tabs>
            </>
          )}
        </>
      )}
    </div>
  );
}
