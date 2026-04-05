"use client";

import { useState, useEffect, useCallback } from "react";
import { api } from "@/lib/api/client";
import { useTeacherAuth } from "@/stores/teacher-auth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  CheckCircle,
  XCircle,
  Clock,
  MinusCircle,
  ClipboardCheck,
  Users,
  BarChart3,
  Loader2,
  Save,
  RefreshCw,
  Calendar,
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";

// ─── Types ─────────────────────────────────────────────────────────────────

type AttendanceStatus = "present" | "absent" | "late" | "excused" | "half_day";

interface ClassOption {
  id: string;
  name: string;
  section: string;
  subject?: string;
  student_count: number;
}

interface StudentEntry {
  student_id: string;
  roll_number?: string;
  first_name: string;
  last_name: string;
  status: AttendanceStatus;
  notes: string;
  already_marked: boolean;
}

interface AttendanceReportRecord {
  date: string;
  student_name: string;
  student_id: string;
  status: AttendanceStatus;
  marked_by: string;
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

interface MonthlyReport {
  staff_name: string;
  month: number;
  year: number;
  total_working_days: number;
  days_present: number;
  days_absent: number;
  days_late: number;
  attendance_rate: number;
}

// ─── Status helpers ────────────────────────────────────────────────────────

const STATUS_OPTIONS: { value: AttendanceStatus; label: string; color: string }[] = [
  { value: "present", label: "Present", color: "bg-green-100 text-green-800 border-green-200" },
  { value: "absent", label: "Absent", color: "bg-red-100 text-red-800 border-red-200" },
  { value: "late", label: "Late", color: "bg-yellow-100 text-yellow-800 border-yellow-200" },
  { value: "excused", label: "Excused", color: "bg-blue-100 text-blue-800 border-blue-200" },
  { value: "half_day", label: "Half Day", color: "bg-purple-100 text-purple-800 border-purple-200" },
];

function statusIcon(status: AttendanceStatus) {
  switch (status) {
    case "present": return <CheckCircle className="w-4 h-4 text-green-600" />;
    case "absent":  return <XCircle className="w-4 h-4 text-red-600" />;
    case "late":    return <Clock className="w-4 h-4 text-yellow-600" />;
    case "excused": return <MinusCircle className="w-4 h-4 text-blue-600" />;
    case "half_day":return <Clock className="w-4 h-4 text-purple-600" />;
  }
}

function statusBadge(status: AttendanceStatus) {
  const opt = STATUS_OPTIONS.find((s) => s.value === status);
  return (
    <Badge className={`text-xs border ${opt?.color ?? ""}`}>
      {statusIcon(status)}
      <span className="ml-1">{opt?.label ?? status}</span>
    </Badge>
  );
}

function todayStr() {
  return new Date().toISOString().split("T")[0];
}

function monthStr(offset = 0) {
  const d = new Date();
  d.setMonth(d.getMonth() + offset);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

// ─── Component ─────────────────────────────────────────────────────────────

export default function TeacherAttendancePage() {
  const { user } = useTeacherAuth();

  // Classes
  const [classes, setClasses] = useState<ClassOption[]>([]);
  const [selectedClassId, setSelectedClassId] = useState<string>("");
  const [selectedDate, setSelectedDate] = useState(todayStr());

  // Students for marking
  const [students, setStudents] = useState<StudentEntry[]>([]);
  const [loadingStudents, setLoadingStudents] = useState(false);

  // Attendance mode
  const [attendanceMode, setAttendanceMode] = useState<"manual" | "device">("manual");

  // Submit state
  const [submitting, setSubmitting] = useState(false);
  const [submitSuccess, setSubmitSuccess] = useState("");
  const [submitError, setSubmitError] = useState("");

  // Report tab
  const [reportRecords, setReportRecords] = useState<AttendanceReportRecord[]>([]);
  const [reportSummary, setReportSummary] = useState<AttendanceSummary | null>(null);
  const [loadingReport, setLoadingReport] = useState(false);
  const [reportMonthOffset, setReportMonthOffset] = useState(0);

  // My monthly attendance
  const [myReport, setMyReport] = useState<MonthlyReport | null>(null);
  const [loadingMyReport, setLoadingMyReport] = useState(false);

  const [error, setError] = useState("");

  // ── Load classes ─────────────────────────────────────────────────────────
  useEffect(() => {
    const load = async () => {
      try {
        const data = await api.get<ClassOption[]>("/api/teacher/classes");
        setClasses(Array.isArray(data) ? data : []);
        if (Array.isArray(data) && data.length > 0) setSelectedClassId(data[0].id);
      } catch {
        // Use fallback empty list
        setClasses([]);
      }
    };
    load();
  }, []);

  // ── Load attendance settings ──────────────────────────────────────────────
  useEffect(() => {
    const load = async () => {
      try {
        const settings = await api.get<{ attendance_mode: string }>("/api/attendance/settings");
        setAttendanceMode((settings?.attendance_mode as "manual" | "device") ?? "manual");
      } catch {
        setAttendanceMode("manual");
      }
    };
    load();
  }, []);

  // ── Load student list for selected class + date ──────────────────────────
  const loadStudents = useCallback(async () => {
    if (!selectedClassId) return;
    setLoadingStudents(true);
    setSubmitSuccess("");
    setSubmitError("");
    try {
      // Fetch students in class
      const classStudents = await api.get<any[]>(`/api/classes/${selectedClassId}/students`);
      // Fetch already-marked attendance for this date
      const existing = await api.get<any>("/api/attendance/report", {
        class_id: selectedClassId,
        date_from: selectedDate,
        date_to: selectedDate,
        page: 1,
        per_page: 200,
      });

      const markedMap: Record<string, { status: AttendanceStatus; notes: string }> = {};
      if (existing?.records) {
        for (const r of existing.records) {
          markedMap[r.student_id] = { status: r.status, notes: r.notes ?? "" };
        }
      }

      const entries: StudentEntry[] = (Array.isArray(classStudents) ? classStudents : []).map((s: any) => ({
        student_id: s.id ?? s.student_id,
        roll_number: s.roll_number,
        first_name: s.first_name,
        last_name: s.last_name,
        status: markedMap[s.id ?? s.student_id]?.status ?? "present",
        notes: markedMap[s.id ?? s.student_id]?.notes ?? "",
        already_marked: !!(markedMap[s.id ?? s.student_id]),
      }));

      setStudents(entries);
    } catch (e: any) {
      setError(e?.message ?? "Failed to load students");
    } finally {
      setLoadingStudents(false);
    }
  }, [selectedClassId, selectedDate]);

  useEffect(() => {
    loadStudents();
  }, [loadStudents]);

  // ── Load report ───────────────────────────────────────────────────────────
  const loadReport = useCallback(async () => {
    if (!selectedClassId) return;
    setLoadingReport(true);
    const [year, month] = monthStr(reportMonthOffset).split("-").map(Number);
    const firstDay = `${year}-${String(month).padStart(2, "0")}-01`;
    const lastDay = new Date(year, month, 0).toISOString().split("T")[0];
    try {
      const data = await api.get<any>("/api/attendance/report", {
        class_id: selectedClassId,
        date_from: firstDay,
        date_to: lastDay,
        page: 1,
        per_page: 500,
      });
      setReportRecords(data?.records ?? []);
      setReportSummary(data?.summary ?? null);
    } catch {
      setReportRecords([]);
    } finally {
      setLoadingReport(false);
    }
  }, [selectedClassId, reportMonthOffset]);

  useEffect(() => {
    loadReport();
  }, [loadReport]);

  // ── Load my monthly attendance ────────────────────────────────────────────
  useEffect(() => {
    const load = async () => {
      setLoadingMyReport(true);
      const [year, month] = monthStr(reportMonthOffset).split("-").map(Number);
      try {
        const data = await api.get<any>("/api/attendance/staff-monthly-report", {
          month,
          year,
        });
        setMyReport(Array.isArray(data) && data.length > 0 ? data[0] : null);
      } catch {
        setMyReport(null);
      } finally {
        setLoadingMyReport(false);
      }
    };
    load();
  }, [reportMonthOffset]);

  // ── Helpers ────────────────────────────────────────────────────────────────
  const updateStudentStatus = (studentId: string, status: AttendanceStatus) => {
    setStudents((prev) =>
      prev.map((s) => (s.student_id === studentId ? { ...s, status } : s))
    );
  };

  const updateStudentNotes = (studentId: string, notes: string) => {
    setStudents((prev) =>
      prev.map((s) => (s.student_id === studentId ? { ...s, notes } : s))
    );
  };

  const markAll = (status: AttendanceStatus) => {
    setStudents((prev) => prev.map((s) => ({ ...s, status })));
  };

  // ── Submit attendance ──────────────────────────────────────────────────────
  const submitAttendance = async () => {
    if (!selectedClassId || students.length === 0) return;
    setSubmitting(true);
    setSubmitSuccess("");
    setSubmitError("");
    try {
      const payload = {
        class_id: selectedClassId,
        date: selectedDate,
        entries: students.map((s) => ({
          student_id: s.student_id,
          status: s.status,
          notes: s.notes,
        })),
      };
      await api.post("/api/attendance/mark", payload);
      setSubmitSuccess(`Attendance saved for ${students.length} students`);
      // Refresh to reflect already_marked state
      await loadStudents();
    } catch (e: any) {
      setSubmitError(e?.message ?? "Failed to save attendance");
    } finally {
      setSubmitting(false);
    }
  };

  // ── Summary stats for today ───────────────────────────────────────────────
  const counts = students.reduce(
    (acc, s) => {
      acc[s.status] = (acc[s.status] ?? 0) + 1;
      return acc;
    },
    {} as Record<string, number>
  );

  const selectedClass = classes.find((c) => c.id === selectedClassId);
  const currentMonthLabel = (() => {
    const [y, m] = monthStr(reportMonthOffset).split("-");
    return new Date(Number(y), Number(m) - 1).toLocaleString("default", { month: "long", year: "numeric" });
  })();

  return (
    <div className="space-y-6 p-4 max-w-6xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <ClipboardCheck className="w-6 h-6 text-blue-600" />
            Attendance
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            {attendanceMode === "device"
              ? "Device mode active – biometric punches are recorded automatically"
              : "Manual mode – mark each student below"}
          </p>
        </div>
        {attendanceMode === "device" && (
          <Badge className="bg-blue-100 text-blue-800 border border-blue-200 text-sm px-3 py-1">
            🔷 ZKTeco Device Mode
          </Badge>
        )}
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertTriangle className="w-4 h-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      <Tabs defaultValue="mark">
        <TabsList className="grid w-full grid-cols-3 max-w-md">
          <TabsTrigger value="mark">
            <ClipboardCheck className="w-4 h-4 mr-1" /> Mark
          </TabsTrigger>
          <TabsTrigger value="report">
            <BarChart3 className="w-4 h-4 mr-1" /> Class Report
          </TabsTrigger>
          <TabsTrigger value="my">
            <Users className="w-4 h-4 mr-1" /> My Attendance
          </TabsTrigger>
        </TabsList>

        {/* ── MARK TAB ─────────────────────────────────────────── */}
        <TabsContent value="mark" className="space-y-4 mt-4">
          {/* Controls */}
          <div className="flex flex-wrap gap-3 items-end">
            <div className="space-y-1">
              <label className="text-sm font-medium text-slate-700">Class / Section</label>
              <Select value={selectedClassId} onValueChange={setSelectedClassId}>
                <SelectTrigger className="w-52">
                  <SelectValue placeholder="Select class" />
                </SelectTrigger>
                <SelectContent>
                  {classes.length === 0 && (
                    <SelectItem value="__none" disabled>No classes assigned</SelectItem>
                  )}
                  {classes.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.name} {c.section} {c.subject ? `· ${c.subject}` : ""}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <label className="text-sm font-medium text-slate-700">Date</label>
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                max={todayStr()}
                className="border border-slate-200 rounded-md px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none"
              />
            </div>
            <Button variant="outline" size="sm" onClick={loadStudents}>
              <RefreshCw className="w-4 h-4 mr-1" /> Refresh
            </Button>
          </div>

          {/* Quick marks */}
          {students.length > 0 && (
            <div className="flex flex-wrap gap-2 items-center">
              <span className="text-xs text-slate-500 mr-1">Mark all:</span>
              {STATUS_OPTIONS.map((opt) => (
                <Button
                  key={opt.value}
                  variant="outline"
                  size="sm"
                  className="h-7 text-xs"
                  onClick={() => markAll(opt.value)}
                >
                  {opt.label}
                </Button>
              ))}
            </div>
          )}

          {/* Summary row */}
          {students.length > 0 && (
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              {STATUS_OPTIONS.map((opt) => (
                <Card key={opt.value} className="py-2">
                  <CardContent className="p-3 text-center">
                    <p className="text-xl font-bold">{counts[opt.value] ?? 0}</p>
                    <p className="text-xs text-slate-500">{opt.label}</p>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}

          {/* Feedback */}
          {submitSuccess && (
            <Alert className="border-green-200 bg-green-50">
              <CheckCircle className="w-4 h-4 text-green-600" />
              <AlertDescription className="text-green-800">{submitSuccess}</AlertDescription>
            </Alert>
          )}
          {submitError && (
            <Alert variant="destructive">
              <AlertTriangle className="w-4 h-4" />
              <AlertDescription>{submitError}</AlertDescription>
            </Alert>
          )}

          {/* Student table */}
          {loadingStudents ? (
            <div className="flex justify-center py-12">
              <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
            </div>
          ) : students.length === 0 ? (
            <Card>
              <CardContent className="py-12 text-center text-slate-500">
                <Users className="w-12 h-12 mx-auto mb-3 opacity-30" />
                <p>No students found. Select a class to begin.</p>
              </CardContent>
            </Card>
          ) : (
            <Card>
              <CardHeader className="pb-3 flex flex-row items-center justify-between">
                <CardTitle className="text-base">
                  {selectedClass?.name} {selectedClass?.section} —{" "}
                  <span className="text-slate-500 font-normal">
                    {new Date(selectedDate).toLocaleDateString("en-US", {
                      weekday: "long",
                      year: "numeric",
                      month: "long",
                      day: "numeric",
                    })}
                  </span>
                </CardTitle>
                <Badge variant="secondary">{students.length} students</Badge>
              </CardHeader>
              <CardContent className="p-0">
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="w-10">#</TableHead>
                        <TableHead>Student</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead className="hidden md:table-cell">Notes</TableHead>
                        <TableHead className="w-20">Saved?</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {students.map((s, i) => (
                        <TableRow key={s.student_id} className={s.already_marked ? "bg-slate-50" : ""}>
                          <TableCell className="text-slate-400 text-sm">
                            {s.roll_number ?? i + 1}
                          </TableCell>
                          <TableCell className="font-medium">
                            {s.first_name} {s.last_name}
                          </TableCell>
                          <TableCell>
                            <div className="flex flex-wrap gap-1">
                              {STATUS_OPTIONS.map((opt) => (
                                <button
                                  key={opt.value}
                                  onClick={() => updateStudentStatus(s.student_id, opt.value)}
                                  className={`px-2 py-0.5 rounded-full text-xs border transition-all ${
                                    s.status === opt.value
                                      ? opt.color + " font-semibold ring-2 ring-offset-1 ring-blue-400"
                                      : "bg-white text-slate-500 border-slate-200 hover:border-slate-400"
                                  }`}
                                >
                                  {opt.label}
                                </button>
                              ))}
                            </div>
                          </TableCell>
                          <TableCell className="hidden md:table-cell">
                            <input
                              type="text"
                              value={s.notes}
                              onChange={(e) => updateStudentNotes(s.student_id, e.target.value)}
                              placeholder="Optional note"
                              className="text-xs border border-slate-200 rounded px-2 py-1 w-full focus:outline-none focus:ring-1 focus:ring-blue-400"
                            />
                          </TableCell>
                          <TableCell>
                            {s.already_marked ? (
                              <CheckCircle className="w-4 h-4 text-green-500" />
                            ) : (
                              <span className="text-slate-300 text-xs">—</span>
                            )}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Save button */}
          {students.length > 0 && (
            <div className="flex justify-end pt-2">
              <Button
                onClick={submitAttendance}
                disabled={submitting || attendanceMode === "device"}
                className="gap-2"
              >
                {submitting ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Save className="w-4 h-4" />
                )}
                {attendanceMode === "device"
                  ? "Device mode – auto-marked"
                  : submitting
                  ? "Saving…"
                  : "Save Attendance"}
              </Button>
            </div>
          )}
        </TabsContent>

        {/* ── CLASS REPORT TAB ──────────────────────────────────── */}
        <TabsContent value="report" className="space-y-4 mt-4">
          {/* Month selector */}
          <div className="flex items-center gap-3">
            <Button
              variant="outline"
              size="icon"
              onClick={() => setReportMonthOffset((p) => p - 1)}
            >
              <ChevronLeft className="w-4 h-4" />
            </Button>
            <span className="font-medium text-slate-700 min-w-[160px] text-center">
              {currentMonthLabel}
            </span>
            <Button
              variant="outline"
              size="icon"
              onClick={() => setReportMonthOffset((p) => Math.min(p + 1, 0))}
              disabled={reportMonthOffset >= 0}
            >
              <ChevronRight className="w-4 h-4" />
            </Button>
          </div>

          {/* Summary cards */}
          {reportSummary && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <Card>
                <CardContent className="p-4 text-center">
                  <p className="text-2xl font-bold text-green-600">{reportSummary.present}</p>
                  <p className="text-xs text-slate-500">Present</p>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="p-4 text-center">
                  <p className="text-2xl font-bold text-red-600">{reportSummary.absent}</p>
                  <p className="text-xs text-slate-500">Absent</p>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="p-4 text-center">
                  <p className="text-2xl font-bold text-yellow-600">{reportSummary.late}</p>
                  <p className="text-xs text-slate-500">Late</p>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="p-4 text-center">
                  <p className="text-2xl font-bold text-blue-600">
                    {reportSummary.attendance_rate?.toFixed(1)}%
                  </p>
                  <p className="text-xs text-slate-500">Attendance Rate</p>
                </CardContent>
              </Card>
            </div>
          )}

          {loadingReport ? (
            <div className="flex justify-center py-12">
              <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
            </div>
          ) : reportRecords.length === 0 ? (
            <Card>
              <CardContent className="py-12 text-center text-slate-500">
                <Calendar className="w-12 h-12 mx-auto mb-3 opacity-30" />
                <p>No records for {currentMonthLabel}.</p>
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
                        <TableHead>Student</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead className="hidden md:table-cell">Notes</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {reportRecords.map((r, i) => (
                        <TableRow key={i}>
                          <TableCell className="text-sm text-slate-600">
                            {new Date(r.date).toLocaleDateString("en-US", {
                              month: "short",
                              day: "numeric",
                            })}
                          </TableCell>
                          <TableCell className="font-medium">{r.student_name}</TableCell>
                          <TableCell>{statusBadge(r.status)}</TableCell>
                          <TableCell className="hidden md:table-cell text-slate-500 text-sm">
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

        {/* ── MY ATTENDANCE TAB ────────────────────────────────── */}
        <TabsContent value="my" className="space-y-4 mt-4">
          <div className="flex items-center gap-3">
            <Button
              variant="outline"
              size="icon"
              onClick={() => setReportMonthOffset((p) => p - 1)}
            >
              <ChevronLeft className="w-4 h-4" />
            </Button>
            <span className="font-medium text-slate-700 min-w-[160px] text-center">
              {currentMonthLabel}
            </span>
            <Button
              variant="outline"
              size="icon"
              onClick={() => setReportMonthOffset((p) => Math.min(p + 1, 0))}
              disabled={reportMonthOffset >= 0}
            >
              <ChevronRight className="w-4 h-4" />
            </Button>
          </div>

          {loadingMyReport ? (
            <div className="flex justify-center py-12">
              <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
            </div>
          ) : !myReport ? (
            <Card>
              <CardContent className="py-12 text-center text-slate-500">
                <BarChart3 className="w-12 h-12 mx-auto mb-3 opacity-30" />
                <p>No monthly report available for {currentMonthLabel}.</p>
                <p className="text-xs mt-1">Reports are generated automatically at month end.</p>
              </CardContent>
            </Card>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <Card>
                <CardContent className="p-4 text-center">
                  <p className="text-2xl font-bold">{myReport.total_working_days}</p>
                  <p className="text-xs text-slate-500">Working Days</p>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="p-4 text-center">
                  <p className="text-2xl font-bold text-green-600">{myReport.days_present}</p>
                  <p className="text-xs text-slate-500">Present</p>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="p-4 text-center">
                  <p className="text-2xl font-bold text-red-600">{myReport.days_absent}</p>
                  <p className="text-xs text-slate-500">Absent</p>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="p-4 text-center">
                  <p className="text-2xl font-bold text-blue-600">
                    {myReport.attendance_rate?.toFixed(1)}%
                  </p>
                  <p className="text-xs text-slate-500">Rate</p>
                </CardContent>
              </Card>
              <Card className="col-span-2 sm:col-span-4">
                <CardContent className="p-4">
                  <p className="text-sm text-slate-600">
                    <span className="font-semibold">{myReport.days_late}</span> late arrivals recorded
                    for {currentMonthLabel}.
                  </p>
                  {myReport.attendance_rate < 75 && (
                    <Alert variant="destructive" className="mt-3">
                      <AlertTriangle className="w-4 h-4" />
                      <AlertDescription>
                        Attendance below 75% — please contact HR.
                      </AlertDescription>
                    </Alert>
                  )}
                </CardContent>
              </Card>
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
