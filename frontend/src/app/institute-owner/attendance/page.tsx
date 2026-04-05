"use client";

import { useState, useEffect, useCallback } from "react";
import { api } from "@/lib/api/client";
import { useInstituteOwnerAuth } from "@/stores/institute-owner-auth";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Switch } from "@/components/ui/switch";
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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  ClipboardCheck,
  CheckCircle,
  XCircle,
  Clock,
  MinusCircle,
  AlertTriangle,
  Loader2,
  ChevronLeft,
  ChevronRight,
  Wifi,
  WifiOff,
  Settings,
  BarChart3,
  Users,
  Fingerprint,
  Bell,
  TrendingUp,
  TrendingDown,
} from "lucide-react";
import Link from "next/link";

// ─── Types ────────────────────────────────────────────────────────────────────

type AttendanceStatus = "present" | "absent" | "late" | "excused" | "half_day";
type AttendanceMode = "manual" | "device";

interface AttendanceSettings {
  attendance_mode: AttendanceMode;
  late_threshold_minutes: number;
  school_start_time: string;
  sms_enabled: boolean;
  whatsapp_enabled: boolean;
}

interface ZktecoDevice {
  id: string;
  device_name: string;
  serial_number: string;
  location?: string;
  is_active: boolean;
  last_seen?: string;
}

interface DayStats {
  date: string;
  total_students: number;
  present: number;
  absent: number;
  late: number;
  attendance_rate: number;
}

interface AttendanceRecord {
  date: string;
  student_name?: string;
  staff_name?: string;
  student_id?: string;
  status: AttendanceStatus;
  class_name?: string;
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

interface StaffMonthlyReport {
  staff_name: string;
  month: number;
  year: number;
  total_working_days: number;
  days_present: number;
  days_absent: number;
  days_late: number;
  attendance_rate: number;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function statusBadge(status: AttendanceStatus) {
  const map: Record<AttendanceStatus, string> = {
    present:  "bg-green-100 text-green-800 border-green-200",
    absent:   "bg-red-100 text-red-800 border-red-200",
    late:     "bg-yellow-100 text-yellow-800 border-yellow-200",
    excused:  "bg-blue-100 text-blue-800 border-blue-200",
    half_day: "bg-purple-100 text-purple-800 border-purple-200",
  };
  const icons: Record<AttendanceStatus, React.ReactNode> = {
    present:  <CheckCircle className="w-3 h-3" />,
    absent:   <XCircle className="w-3 h-3" />,
    late:     <Clock className="w-3 h-3" />,
    excused:  <MinusCircle className="w-3 h-3" />,
    half_day: <Clock className="w-3 h-3" />,
  };
  const labels: Record<AttendanceStatus, string> = {
    present: "Present", absent: "Absent", late: "Late",
    excused: "Excused", half_day: "Half Day",
  };
  return (
    <Badge className={`text-xs border ${map[status]}`}>
      <span className="inline-flex items-center gap-1">{icons[status]} {labels[status]}</span>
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
  return { firstDay, lastDay, month, year };
}

function deviceOnline(lastSeen?: string) {
  if (!lastSeen) return false;
  return Date.now() - new Date(lastSeen).getTime() < 5 * 60 * 1000;
}

// ─── Component ────────────────────────────────────────────────────────────────

export default function InstituteOwnerAttendancePage() {
  const { user } = useInstituteOwnerAuth();

  // Settings
  const [settings, setSettings] = useState<AttendanceSettings | null>(null);
  const [savingMode, setSavingMode] = useState(false);

  // Devices
  const [devices, setDevices] = useState<ZktecoDevice[]>([]);
  const [loadingDevices, setLoadingDevices] = useState(true);

  // Today stats
  const [todayStats, setTodayStats] = useState<DayStats | null>(null);

  // Report
  const [monthOffset, setMonthOffset] = useState(0);
  const [reportRecords, setReportRecords] = useState<AttendanceRecord[]>([]);
  const [reportSummary, setReportSummary] = useState<AttendanceSummary | null>(null);
  const [loadingReport, setLoadingReport] = useState(false);
  const [reportType, setReportType] = useState<"student" | "staff">("student");

  // Staff monthly reports
  const [staffReports, setStaffReports] = useState<StaffMonthlyReport[]>([]);
  const [loadingStaff, setLoadingStaff] = useState(false);

  const [error, setError] = useState("");

  // ── Load settings + devices ────────────────────────────────────────────────
  useEffect(() => {
    const load = async () => {
      try {
        const [settingsData, devicesData] = await Promise.all([
          api.get<AttendanceSettings>("/attendance/settings"),
          api.get<ZktecoDevice[]>("/attendance/devices"),
        ]);
        setSettings(settingsData);
        setDevices(Array.isArray(devicesData) ? devicesData : []);
      } catch (e: any) {
        setError(e?.message ?? "Failed to load settings");
      } finally {
        setLoadingDevices(false);
      }
    };
    load();
  }, []);

  // ── Load today stats ───────────────────────────────────────────────────────
  useEffect(() => {
    const load = async () => {
      const today = new Date().toISOString().split("T")[0];
      try {
        const data = await api.get<any>("/attendance/report", {
          date_from: today,
          date_to: today,
          page: 1,
          per_page: 1,
        });
        const s = data?.summary;
        if (s) {
          setTodayStats({
            date: today,
            total_students: s.total,
            present: s.present,
            absent: s.absent,
            late: s.late,
            attendance_rate: s.attendance_rate,
          });
        }
      } catch { /* silent */ }
    };
    load();
  }, []);

  // ── Load report ────────────────────────────────────────────────────────────
  const loadReport = useCallback(async () => {
    setLoadingReport(true);
    const { firstDay, lastDay } = monthRange(monthOffset);
    try {
      const data = await api.get<any>("/attendance/report", {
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
  }, [monthOffset]);

  useEffect(() => {
    loadReport();
  }, [loadReport]);

  // ── Load staff monthly reports ─────────────────────────────────────────────
  useEffect(() => {
    const load = async () => {
      setLoadingStaff(true);
      const { month, year } = monthRange(monthOffset);
      try {
        const data = await api.get<StaffMonthlyReport[]>("/attendance/staff-monthly-report", {
          month, year,
        });
        setStaffReports(Array.isArray(data) ? data : []);
      } catch {
        setStaffReports([]);
      } finally {
        setLoadingStaff(false);
      }
    };
    load();
  }, [monthOffset]);

  // ── Toggle attendance mode ─────────────────────────────────────────────────
  const toggleMode = async () => {
    if (!settings) return;
    const newMode: AttendanceMode = settings.attendance_mode === "manual" ? "device" : "manual";
    setSavingMode(true);
    try {
      const updated = await api.put<AttendanceSettings>("/attendance/settings", {
        ...settings,
        attendance_mode: newMode,
      });
      setSettings(updated);
    } catch (e: any) {
      setError(e?.message ?? "Failed to update mode");
    } finally {
      setSavingMode(false);
    }
  };

  // ── Derived ────────────────────────────────────────────────────────────────
  const onlineDevices = devices.filter((d) => deviceOnline(d.last_seen));
  const activeDevices = devices.filter((d) => d.is_active);
  const isDeviceMode = settings?.attendance_mode === "device";

  return (
    <div className="space-y-6 p-4 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <ClipboardCheck className="w-6 h-6 text-blue-600" />
            Attendance Overview
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Manage attendance across the entire institution
          </p>
        </div>
        <div className="flex gap-2">
          <Link href="/institute-owner/attendance/devices">
            <Button variant="outline" size="sm">
              <Fingerprint className="w-4 h-4 mr-1" /> Devices
            </Button>
          </Link>
          <Link href="/institute-owner/attendance/settings">
            <Button variant="outline" size="sm">
              <Settings className="w-4 h-4 mr-1" /> Settings
            </Button>
          </Link>
        </div>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertTriangle className="w-4 h-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {/* Mode toggle + device status row */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Mode toggle */}
        <Card className={`border-2 ${isDeviceMode ? "border-blue-200 bg-blue-50" : "border-slate-200"}`}>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-slate-700">Attendance Mode</CardTitle>
            <CardDescription className="text-xs">
              Switch between manual and ZKTeco device tracking
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-3">
              <span className={`text-sm font-medium ${!isDeviceMode ? "text-slate-900" : "text-slate-400"}`}>
                Manual
              </span>
              <Switch
                checked={isDeviceMode}
                onCheckedChange={toggleMode}
                disabled={savingMode || !settings}
              />
              <span className={`text-sm font-medium ${isDeviceMode ? "text-blue-700" : "text-slate-400"}`}>
                Device
              </span>
              {savingMode && <Loader2 className="w-4 h-4 animate-spin text-blue-600" />}
            </div>
            <p className="text-xs text-slate-500 mt-2">
              {isDeviceMode
                ? "Biometric punches auto-mark attendance"
                : "Teachers manually mark attendance"}
            </p>
          </CardContent>
        </Card>

        {/* Device status */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-slate-700 flex items-center gap-2">
              <Fingerprint className="w-4 h-4" /> ZKTeco Devices
            </CardTitle>
          </CardHeader>
          <CardContent>
            {loadingDevices ? (
              <Loader2 className="w-5 h-5 animate-spin text-blue-500" />
            ) : devices.length === 0 ? (
              <p className="text-xs text-slate-400">No devices configured</p>
            ) : (
              <div className="space-y-1.5">
                {devices.slice(0, 4).map((d) => {
                  const online = deviceOnline(d.last_seen);
                  return (
                    <div key={d.id} className="flex items-center gap-2 text-sm">
                      {online ? (
                        <Wifi className="w-3.5 h-3.5 text-green-500 shrink-0" />
                      ) : (
                        <WifiOff className="w-3.5 h-3.5 text-slate-300 shrink-0" />
                      )}
                      <span className="truncate text-xs text-slate-700">{d.device_name}</span>
                      <Badge
                        className={`text-xs ml-auto shrink-0 ${
                          online
                            ? "bg-green-100 text-green-700 border-green-200"
                            : "bg-slate-100 text-slate-500 border-slate-200"
                        } border`}
                      >
                        {online ? "Online" : "Offline"}
                      </Badge>
                    </div>
                  );
                })}
                {devices.length > 4 && (
                  <p className="text-xs text-slate-400">+{devices.length - 4} more</p>
                )}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Notification status */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-slate-700 flex items-center gap-2">
              <Bell className="w-4 h-4" /> Notifications
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            <div className="flex items-center gap-2 text-sm">
              <div
                className={`w-2 h-2 rounded-full ${
                  settings?.sms_enabled ? "bg-green-500" : "bg-slate-300"
                }`}
              />
              <span className="text-xs text-slate-600">SMS</span>
              <Badge
                className={`ml-auto text-xs border ${
                  settings?.sms_enabled
                    ? "bg-green-100 text-green-700 border-green-200"
                    : "bg-slate-100 text-slate-500 border-slate-200"
                }`}
              >
                {settings?.sms_enabled ? "Active" : "Inactive"}
              </Badge>
            </div>
            <div className="flex items-center gap-2 text-sm">
              <div
                className={`w-2 h-2 rounded-full ${
                  settings?.whatsapp_enabled ? "bg-green-500" : "bg-slate-300"
                }`}
              />
              <span className="text-xs text-slate-600">WhatsApp</span>
              <Badge
                className={`ml-auto text-xs border ${
                  settings?.whatsapp_enabled
                    ? "bg-green-100 text-green-700 border-green-200"
                    : "bg-slate-100 text-slate-500 border-slate-200"
                }`}
              >
                {settings?.whatsapp_enabled ? "Active" : "Inactive"}
              </Badge>
            </div>
            <p className="text-xs text-slate-400 pt-1">
              Sent with 10–40s gap to avoid spam filters
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Today summary */}
      {todayStats && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <ClipboardCheck className="w-4 h-4 text-blue-600" />
              Today&apos;s Summary —{" "}
              <span className="font-normal text-slate-500">
                {new Date().toLocaleDateString("en-US", {
                  weekday: "long", month: "long", day: "numeric",
                })}
              </span>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4">
              <div className="text-center">
                <p className="text-3xl font-bold text-green-600">{todayStats.present}</p>
                <p className="text-xs text-slate-500">Present</p>
              </div>
              <div className="text-center">
                <p className="text-3xl font-bold text-red-600">{todayStats.absent}</p>
                <p className="text-xs text-slate-500">Absent</p>
              </div>
              <div className="text-center">
                <p className="text-3xl font-bold text-yellow-600">{todayStats.late}</p>
                <p className="text-xs text-slate-500">Late</p>
              </div>
              <div className="text-center">
                <p className="text-3xl font-bold text-blue-600">
                  {todayStats.attendance_rate.toFixed(1)}%
                </p>
                <p className="text-xs text-slate-500">Rate</p>
              </div>
            </div>
            <Progress value={todayStats.attendance_rate} className="h-2" />
          </CardContent>
        </Card>
      )}

      {/* Tabs: Student Report | Staff Report */}
      <div className="flex items-center gap-3 flex-wrap">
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

      <Tabs value={reportType} onValueChange={(v) => setReportType(v as "student" | "staff")}>
        <TabsList className="max-w-xs">
          <TabsTrigger value="student">
            <Users className="w-4 h-4 mr-1" /> Students
          </TabsTrigger>
          <TabsTrigger value="staff">
            <BarChart3 className="w-4 h-4 mr-1" /> Staff
          </TabsTrigger>
        </TabsList>

        {/* ── Student report ──────────────────────────────── */}
        <TabsContent value="student" className="space-y-4 mt-4">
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
                  <p className="text-xs text-slate-500">Rate</p>
                </CardContent>
              </Card>
            </div>
          )}

          {loadingReport ? (
            <div className="flex justify-center py-10">
              <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
            </div>
          ) : reportRecords.length === 0 ? (
            <Card>
              <CardContent className="py-12 text-center text-slate-500">
                <ClipboardCheck className="w-12 h-12 mx-auto mb-3 opacity-30" />
                <p>No records found for {monthLabel(monthOffset)}.</p>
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
                        <TableHead>Class</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead className="hidden md:table-cell">Notes</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {reportRecords.map((r, i) => (
                        <TableRow key={i}>
                          <TableCell className="text-sm text-slate-600">
                            {new Date(r.date).toLocaleDateString("en-US", {
                              month: "short", day: "numeric",
                            })}
                          </TableCell>
                          <TableCell className="font-medium text-sm">
                            {r.student_name ?? "—"}
                          </TableCell>
                          <TableCell className="text-sm text-slate-500">
                            {r.class_name ?? "—"}
                          </TableCell>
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

        {/* ── Staff report ────────────────────────────────── */}
        <TabsContent value="staff" className="space-y-4 mt-4">
          {loadingStaff ? (
            <div className="flex justify-center py-10">
              <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
            </div>
          ) : staffReports.length === 0 ? (
            <Card>
              <CardContent className="py-12 text-center text-slate-500">
                <BarChart3 className="w-12 h-12 mx-auto mb-3 opacity-30" />
                <p>No staff reports for {monthLabel(monthOffset)}.</p>
                <p className="text-xs mt-1 text-slate-400">
                  Reports are generated automatically at month end.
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
                        <TableHead>Staff Member</TableHead>
                        <TableHead>Working Days</TableHead>
                        <TableHead>Present</TableHead>
                        <TableHead>Absent</TableHead>
                        <TableHead>Late</TableHead>
                        <TableHead>Rate</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {staffReports.map((r, i) => (
                        <TableRow key={i}>
                          <TableCell className="font-medium">{r.staff_name}</TableCell>
                          <TableCell>{r.total_working_days}</TableCell>
                          <TableCell className="text-green-700">{r.days_present}</TableCell>
                          <TableCell className="text-red-700">{r.days_absent}</TableCell>
                          <TableCell className="text-yellow-700">{r.days_late}</TableCell>
                          <TableCell>
                            <div className="flex items-center gap-2">
                              <span
                                className={`font-semibold ${
                                  r.attendance_rate >= 90
                                    ? "text-green-600"
                                    : r.attendance_rate >= 75
                                    ? "text-yellow-600"
                                    : "text-red-600"
                                }`}
                              >
                                {r.attendance_rate.toFixed(1)}%
                              </span>
                              {r.attendance_rate >= 90 ? (
                                <TrendingUp className="w-3.5 h-3.5 text-green-500" />
                              ) : r.attendance_rate < 75 ? (
                                <TrendingDown className="w-3.5 h-3.5 text-red-500" />
                              ) : null}
                            </div>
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
      </Tabs>

      {/* Quick links */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <Link href="/institute-owner/attendance/devices">
          <Card className="hover:border-blue-300 hover:bg-blue-50 transition-colors cursor-pointer">
            <CardContent className="p-4 flex flex-col items-center gap-2 text-center">
              <Fingerprint className="w-8 h-8 text-blue-500" />
              <p className="text-sm font-medium text-slate-700">Manage Devices</p>
              <p className="text-xs text-slate-400">{activeDevices.length} active</p>
            </CardContent>
          </Card>
        </Link>
        <Link href="/institute-owner/attendance/biometric-mapping">
          <Card className="hover:border-purple-300 hover:bg-purple-50 transition-colors cursor-pointer">
            <CardContent className="p-4 flex flex-col items-center gap-2 text-center">
              <Users className="w-8 h-8 text-purple-500" />
              <p className="text-sm font-medium text-slate-700">Biometric Mapping</p>
              <p className="text-xs text-slate-400">Link IDs to students</p>
            </CardContent>
          </Card>
        </Link>
        <Link href="/institute-owner/attendance/settings">
          <Card className="hover:border-green-300 hover:bg-green-50 transition-colors cursor-pointer">
            <CardContent className="p-4 flex flex-col items-center gap-2 text-center">
              <Settings className="w-8 h-8 text-green-500" />
              <p className="text-sm font-medium text-slate-700">Settings</p>
              <p className="text-xs text-slate-400">SMS, WhatsApp, timing</p>
            </CardContent>
          </Card>
        </Link>
        <Link href="/institute-owner/attendance/punch-log">
          <Card className="hover:border-orange-300 hover:bg-orange-50 transition-colors cursor-pointer">
            <CardContent className="p-4 flex flex-col items-center gap-2 text-center">
              <ClipboardCheck className="w-8 h-8 text-orange-500" />
              <p className="text-sm font-medium text-slate-700">Punch Log</p>
              <p className="text-xs text-slate-400">Raw device data</p>
            </CardContent>
          </Card>
        </Link>
      </div>
    </div>
  );
}
