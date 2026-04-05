"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Activity,
  Users,
  UserX,
  Clock,
  CheckCircle2,
  Cpu,
  Hand,
  Settings,
  Fingerprint,
  Monitor,
  AlertTriangle,
  TrendingUp,
  RefreshCw,
  ChevronRight,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080/api/v1";

function getToken() {
  if (typeof document === "undefined") return null;
  const cookies = document.cookie.split(";").map((c) => c.trim());
  for (const name of ["admin_token", "token", "auth_token"]) {
    const c = cookies.find((c) => c.startsWith(`${name}=`));
    if (c) return c.split("=")[1];
  }
  return localStorage.getItem("admin_token") || localStorage.getItem("token");
}

async function apiFetch(path: string, options?: RequestInit) {
  const token = getToken();
  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options?.headers || {}),
    },
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

interface AttendanceSettings {
  id: string;
  attendance_mode: "manual" | "device";
  late_threshold_minutes: number;
  school_start_time: string;
  sms_enabled: boolean;
  whatsapp_enabled: boolean;
}

interface AttendanceSummary {
  total: number;
  present: number;
  absent: number;
  late: number;
  half_day: number;
  on_leave: number;
  attendance_percent: number;
}

interface DeviceSummary {
  id: string;
  device_alias: string;
  serial_number: string;
  status: "online" | "offline" | "maintenance";
  last_heartbeat: string | null;
}

export default function AdminAttendancePage() {
  const [settings, setSettings] = useState<AttendanceSettings | null>(null);
  const [todaySummary, setTodaySummary] = useState<AttendanceSummary | null>(null);
  const [devices, setDevices] = useState<DeviceSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [toggling, setToggling] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const today = new Date().toISOString().split("T")[0];

  useEffect(() => {
    fetchAll();
  }, []);

  async function fetchAll() {
    setLoading(true);
    setError(null);
    try {
      const [settingsRes, summaryRes, devicesRes] = await Promise.all([
        apiFetch("/attendance/settings"),
        apiFetch(`/attendance/report?date_from=${today}&date_to=${today}&per_page=1`),
        apiFetch("/attendance/devices"),
      ]);
      setSettings(settingsRes.data);
      setTodaySummary(summaryRes.data?.summary || null);
      setDevices(devicesRes.data || []);
    } catch (e: any) {
      setError("Failed to load attendance data. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  async function toggleMode() {
    if (!settings) return;
    setToggling(true);
    try {
      const newMode = settings.attendance_mode === "manual" ? "device" : "manual";
      const res = await apiFetch("/attendance/settings", {
        method: "PUT",
        body: JSON.stringify({ attendance_mode: newMode }),
      });
      setSettings(res.data);
    } catch (e) {
      setError("Failed to toggle attendance mode.");
    } finally {
      setToggling(false);
    }
  }

  const onlineDevices = devices.filter((d) => d.status === "online").length;
  const offlineDevices = devices.filter((d) => d.status === "offline").length;

  const statsCards = [
    {
      title: "Total Marked Today",
      value: todaySummary?.total ?? "—",
      icon: Users,
      color: "text-blue-600",
      bg: "bg-blue-50",
    },
    {
      title: "Present",
      value: todaySummary?.present ?? "—",
      icon: CheckCircle2,
      color: "text-green-600",
      bg: "bg-green-50",
    },
    {
      title: "Absent",
      value: todaySummary?.absent ?? "—",
      icon: UserX,
      color: "text-red-600",
      bg: "bg-red-50",
    },
    {
      title: "Late",
      value: todaySummary?.late ?? "—",
      icon: Clock,
      color: "text-yellow-600",
      bg: "bg-yellow-50",
    },
    {
      title: "Attendance %",
      value: todaySummary ? `${todaySummary.attendance_percent}%` : "—",
      icon: TrendingUp,
      color: "text-purple-600",
      bg: "bg-purple-50",
    },
    {
      title: "On Leave",
      value: todaySummary?.on_leave ?? "—",
      icon: Activity,
      color: "text-orange-600",
      bg: "bg-orange-50",
    },
  ];

  if (loading) {
    return (
      <div className="p-8 flex items-center justify-center min-h-64">
        <RefreshCw className="h-8 w-8 animate-spin text-blue-600" />
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Attendance Management</h1>
          <p className="text-sm text-gray-500 mt-1">
            Today: {new Date().toLocaleDateString("en-US", { weekday: "long", year: "numeric", month: "long", day: "numeric" })}
          </p>
        </div>
        <Button variant="outline" onClick={fetchAll} className="gap-2">
          <RefreshCw className="h-4 w-4" />
          Refresh
        </Button>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertTriangle className="h-4 w-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {/* Attendance Mode Toggle – the most prominent control */}
      <Card className="border-2 border-blue-100 bg-gradient-to-r from-blue-50 to-indigo-50">
        <CardContent className="py-6">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="flex items-start gap-4">
              <div className={`p-3 rounded-xl ${settings?.attendance_mode === "device" ? "bg-blue-100" : "bg-gray-100"}`}>
                {settings?.attendance_mode === "device" ? (
                  <Cpu className="h-7 w-7 text-blue-600" />
                ) : (
                  <Hand className="h-7 w-7 text-gray-600" />
                )}
              </div>
              <div>
                <div className="flex items-center gap-3 mb-1">
                  <h2 className="text-lg font-semibold text-gray-900">Attendance Mode</h2>
                  <Badge
                    variant={settings?.attendance_mode === "device" ? "default" : "secondary"}
                    className="capitalize"
                  >
                    {settings?.attendance_mode === "device" ? "🤖 Device (ZKTeco)" : "✋ Manual"}
                  </Badge>
                </div>
                <p className="text-sm text-gray-600 max-w-lg">
                  {settings?.attendance_mode === "device"
                    ? `ZKTeco biometric devices are recording attendance. Students who punch more than ${settings.late_threshold_minutes} minutes after ${settings.school_start_time} receive an absent notification.`
                    : "Teachers manually mark attendance. Absent notifications are sent immediately when a student is marked absent."}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3 shrink-0">
              <Label htmlFor="mode-toggle" className="text-sm font-medium text-gray-700">
                {settings?.attendance_mode === "device" ? "Switch to Manual" : "Switch to Device"}
              </Label>
              <Switch
                id="mode-toggle"
                checked={settings?.attendance_mode === "device"}
                onCheckedChange={toggleMode}
                disabled={toggling}
              />
            </div>
          </div>

          {/* Notification channel pills */}
          <div className="flex gap-2 mt-4 pt-4 border-t border-blue-100">
            <span className="text-xs font-medium text-gray-500 self-center">Notifications:</span>
            <Badge variant={settings?.sms_enabled ? "default" : "outline"} className="text-xs">
              📱 SMS {settings?.sms_enabled ? "ON" : "OFF"}
            </Badge>
            <Badge variant={settings?.whatsapp_enabled ? "default" : "outline"} className="text-xs">
              💬 WhatsApp {settings?.whatsapp_enabled ? "ON" : "OFF"}
            </Badge>
            <Link href="/admin/attendance/settings">
              <Badge variant="outline" className="text-xs cursor-pointer hover:bg-gray-100 gap-1">
                <Settings className="h-3 w-3" /> Configure
              </Badge>
            </Link>
          </div>
        </CardContent>
      </Card>

      {/* Today's Stats */}
      <div>
        <h2 className="text-base font-semibold text-gray-700 mb-3">Today's Overview</h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
          {statsCards.map((card) => (
            <Card key={card.title} className="shadow-sm">
              <CardContent className="p-4">
                <div className={`inline-flex p-2 rounded-lg ${card.bg} mb-2`}>
                  <card.icon className={`h-4 w-4 ${card.color}`} />
                </div>
                <div className={`text-2xl font-bold ${card.color}`}>{card.value}</div>
                <div className="text-xs text-gray-500 mt-0.5">{card.title}</div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>

      {/* Quick Links */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          {
            href: "/admin/attendance/devices",
            icon: Monitor,
            label: "Manage Devices",
            desc: `${onlineDevices} online · ${offlineDevices} offline`,
            color: "text-blue-600",
            bg: "bg-blue-50",
          },
          {
            href: "/admin/attendance/biometric-mapping",
            icon: Fingerprint,
            label: "Biometric Mapping",
            desc: "Link machine IDs to students/staff",
            color: "text-purple-600",
            bg: "bg-purple-50",
          },
          {
            href: "/admin/attendance/settings",
            icon: Settings,
            label: "Settings & Notifications",
            desc: "SMS, WhatsApp, late threshold",
            color: "text-orange-600",
            bg: "bg-orange-50",
          },
          {
            href: "/admin/attendance/report",
            icon: TrendingUp,
            label: "Full Report",
            desc: "Historical attendance data",
            color: "text-green-600",
            bg: "bg-green-50",
          },
        ].map((link) => (
          <Link key={link.href} href={link.href}>
            <Card className="hover:shadow-md transition-shadow cursor-pointer h-full">
              <CardContent className="p-5 flex items-center gap-4">
                <div className={`p-3 rounded-xl ${link.bg}`}>
                  <link.icon className={`h-6 w-6 ${link.color}`} />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="font-semibold text-gray-800 text-sm">{link.label}</div>
                  <div className="text-xs text-gray-500 mt-0.5 truncate">{link.desc}</div>
                </div>
                <ChevronRight className="h-4 w-4 text-gray-400 shrink-0" />
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>

      {/* Device Status Table */}
      {devices.length > 0 && (
        <Card>
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="text-base font-semibold">ZKTeco Devices</CardTitle>
              <Link href="/admin/attendance/devices">
                <Button variant="ghost" size="sm" className="text-xs gap-1">
                  Manage <ChevronRight className="h-3 w-3" />
                </Button>
              </Link>
            </div>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {devices.slice(0, 5).map((device) => (
                <div
                  key={device.id}
                  className="flex items-center justify-between py-2 border-b last:border-b-0"
                >
                  <div className="flex items-center gap-3">
                    <div
                      className={`w-2.5 h-2.5 rounded-full ${
                        device.status === "online"
                          ? "bg-green-500 animate-pulse"
                          : device.status === "maintenance"
                          ? "bg-yellow-500"
                          : "bg-gray-300"
                      }`}
                    />
                    <div>
                      <div className="text-sm font-medium text-gray-800">
                        {device.device_alias || device.serial_number}
                      </div>
                      <div className="text-xs text-gray-500">SN: {device.serial_number}</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    {device.last_heartbeat && (
                      <span className="text-xs text-gray-400">
                        Last seen: {new Date(device.last_heartbeat).toLocaleTimeString()}
                      </span>
                    )}
                    <Badge
                      variant={device.status === "online" ? "default" : "secondary"}
                      className="capitalize text-xs"
                    >
                      {device.status}
                    </Badge>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
