"use client";

/**
 * Shared Attendance Report Component
 *
 * Usage:
 *   <AttendanceReport
 *     studentId="uuid"          // optional: filter by student
 *     classId="uuid"            // optional: filter by class
 *     showClassColumn           // show class column (default false)
 *     showStudentColumn         // show student name column (default false)
 *     title="Custom Title"      // optional header title override
 *   />
 *
 * The component fetches /api/attendance/report with the given filters,
 * renders a month navigator, summary cards, progress bar, and a records table.
 */

import { useState, useEffect, useCallback } from "react";
import { api } from "@/lib/api/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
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
  CheckCircle,
  XCircle,
  Clock,
  MinusCircle,
  AlertTriangle,
  Loader2,
  ChevronLeft,
  ChevronRight,
  Calendar,
} from "lucide-react";

// ─── Types ────────────────────────────────────────────────────────────────────

export type AttendanceStatus = "present" | "absent" | "late" | "excused" | "half_day";

export interface AttendanceReportRecord {
  date: string;
  status: AttendanceStatus;
  student_name?: string;
  student_id?: string;
  class_name?: string;
  notes?: string;
  marked_by?: string;
}

export interface AttendanceSummary {
  total: number;
  present: number;
  absent: number;
  late: number;
  excused: number;
  half_day: number;
  attendance_rate: number;
}

export interface AttendanceReportProps {
  /** Filter by student UUID */
  studentId?: string;
  /** Filter by class UUID */
  classId?: string;
  /** Show the "Class" column (default: false) */
  showClassColumn?: boolean;
  /** Show the "Student" name column (default: false) */
  showStudentColumn?: boolean;
  /** Override the card title */
  title?: string;
  /** Override the default page size (default: 500) */
  perPage?: number;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

const STATUS_LABELS: Record<AttendanceStatus, string> = {
  present: "Present",
  absent: "Absent",
  late: "Late",
  excused: "Excused",
  half_day: "Half Day",
};

const STATUS_COLORS: Record<AttendanceStatus, string> = {
  present:  "bg-green-100 text-green-800 border-green-200",
  absent:   "bg-red-100 text-red-800 border-red-200",
  late:     "bg-yellow-100 text-yellow-800 border-yellow-200",
  excused:  "bg-blue-100 text-blue-800 border-blue-200",
  half_day: "bg-purple-100 text-purple-800 border-purple-200",
};

function StatusIcon({ status }: { status: AttendanceStatus }) {
  switch (status) {
    case "present":  return <CheckCircle className="w-3.5 h-3.5 text-green-600" />;
    case "absent":   return <XCircle className="w-3.5 h-3.5 text-red-600" />;
    case "late":     return <Clock className="w-3.5 h-3.5 text-yellow-600" />;
    case "excused":  return <MinusCircle className="w-3.5 h-3.5 text-blue-600" />;
    case "half_day": return <Clock className="w-3.5 h-3.5 text-purple-600" />;
  }
}

export function StatusBadge({ status }: { status: AttendanceStatus }) {
  return (
    <Badge className={`text-xs border ${STATUS_COLORS[status]}`}>
      <span className="inline-flex items-center gap-1">
        <StatusIcon status={status} />
        {STATUS_LABELS[status]}
      </span>
    </Badge>
  );
}

function getMonthLabel(offset: number): string {
  const d = new Date();
  d.setMonth(d.getMonth() + offset);
  return d.toLocaleString("default", { month: "long", year: "numeric" });
}

function getMonthRange(offset: number): { firstDay: string; lastDay: string } {
  const d = new Date();
  d.setMonth(d.getMonth() + offset);
  const year = d.getFullYear();
  const month = d.getMonth() + 1;
  return {
    firstDay: `${year}-${String(month).padStart(2, "0")}-01`,
    lastDay: new Date(year, month, 0).toISOString().split("T")[0],
  };
}

// ─── Main Component ───────────────────────────────────────────────────────────

export default function AttendanceReport({
  studentId,
  classId,
  showClassColumn = false,
  showStudentColumn = false,
  title,
  perPage = 500,
}: AttendanceReportProps) {
  const [monthOffset, setMonthOffset] = useState(0);
  const [records, setRecords] = useState<AttendanceReportRecord[]>([]);
  const [summary, setSummary] = useState<AttendanceSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    const { firstDay, lastDay } = getMonthRange(monthOffset);
    try {
      const params: Record<string, string | number | undefined> = {
        date_from: firstDay,
        date_to: lastDay,
        page: 1,
        per_page: perPage,
      };
      if (studentId) params.student_id = studentId;
      if (classId) params.class_id = classId;

      const data = await api.get<any>("/api/attendance/report", params as any);
      setRecords(data?.records ?? []);
      setSummary(data?.summary ?? null);
    } catch (e: any) {
      setError(e?.message ?? "Failed to load attendance records");
    } finally {
      setLoading(false);
    }
  }, [monthOffset, studentId, classId, perPage]);

  useEffect(() => {
    load();
  }, [load]);

  const attendanceRate = summary?.attendance_rate ?? 0;
  const rateColor =
    attendanceRate >= 90
      ? "text-green-600"
      : attendanceRate >= 75
      ? "text-yellow-600"
      : "text-red-600";

  return (
    <div className="space-y-4">
      {/* Title + month nav */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        {title && <h2 className="text-lg font-semibold text-slate-900">{title}</h2>}
        <div className="flex items-center gap-2 ml-auto">
          <Button
            variant="outline"
            size="icon"
            onClick={() => setMonthOffset((p) => p - 1)}
          >
            <ChevronLeft className="w-4 h-4" />
          </Button>
          <span className="font-medium text-slate-700 min-w-[160px] text-center text-sm">
            {getMonthLabel(monthOffset)}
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

      {error && (
        <Alert variant="destructive">
          <AlertTriangle className="w-4 h-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {/* Summary cards */}
      {summary && (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
            {(["present", "absent", "late", "excused", "half_day"] as AttendanceStatus[]).map((s) => (
              <Card key={s}>
                <CardContent className="p-3 text-center">
                  <div className="flex justify-center mb-0.5">
                    <StatusIcon status={s} />
                  </div>
                  <p className="text-xl font-bold">{(summary as any)[s] ?? 0}</p>
                  <p className="text-xs text-slate-500">{STATUS_LABELS[s]}</p>
                </CardContent>
              </Card>
            ))}
          </div>

          {/* Rate bar */}
          <Card>
            <CardContent className="p-3 space-y-1.5">
              <div className="flex justify-between text-sm">
                <span className="text-slate-600 font-medium">Attendance Rate</span>
                <span className={`font-bold ${rateColor}`}>{attendanceRate.toFixed(1)}%</span>
              </div>
              <Progress value={attendanceRate} className="h-2" />
              <p className="text-xs text-slate-400">
                {summary.present} present out of {summary.total} school days
              </p>
              {attendanceRate < 75 && (
                <Alert variant="destructive" className="mt-1 py-2">
                  <AlertTriangle className="w-3.5 h-3.5" />
                  <AlertDescription className="text-xs">
                    Attendance is below 75% — action may be required.
                  </AlertDescription>
                </Alert>
              )}
            </CardContent>
          </Card>
        </>
      )}

      {/* Records table */}
      {loading ? (
        <div className="flex justify-center py-12">
          <Loader2 className="w-7 h-7 animate-spin text-blue-600" />
        </div>
      ) : records.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center text-slate-500">
            <Calendar className="w-10 h-10 mx-auto mb-2 opacity-30" />
            <p className="text-sm">No attendance records for {getMonthLabel(monthOffset)}.</p>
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
                    {showStudentColumn && <TableHead>Student</TableHead>}
                    {showClassColumn && <TableHead>Class</TableHead>}
                    <TableHead>Status</TableHead>
                    <TableHead className="hidden md:table-cell">Notes</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {records.map((r, i) => {
                    const d = new Date(r.date);
                    return (
                      <TableRow key={i}>
                        <TableCell className="text-sm font-medium">
                          {d.toLocaleDateString("en-US", {
                            month: "short",
                            day: "numeric",
                          })}
                        </TableCell>
                        <TableCell className="text-sm text-slate-500">
                          {d.toLocaleDateString("en-US", { weekday: "short" })}
                        </TableCell>
                        {showStudentColumn && (
                          <TableCell className="text-sm font-medium">
                            {r.student_name ?? "—"}
                          </TableCell>
                        )}
                        {showClassColumn && (
                          <TableCell className="text-sm text-slate-500">
                            {r.class_name ?? "—"}
                          </TableCell>
                        )}
                        <TableCell>
                          <StatusBadge status={r.status} />
                        </TableCell>
                        <TableCell className="hidden md:table-cell text-sm text-slate-500">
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
    </div>
  );
}
