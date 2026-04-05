"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import {
  Building2,
  Users,
  GraduationCap,
  DollarSign,
  TrendingUp,
  ArrowUpRight,
  AlertCircle,
  CheckCircle,
  MapPin,
  ClipboardCheck,
  UserCheck,
  School,
  Loader2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { api, endpoints } from "@/lib/api/client";

interface Campus {
  id: string;
  name: string;
  code: string;
  address?: string;
  city?: string;
  location?: string;
  status: "active" | "inactive" | "suspended";
  student_count?: number;
  staff_count?: number;
  revenue?: number;
  attendance_rate?: number;
  pass_rate?: number;
}

interface DashboardData {
  total_campuses: number;
  total_students: number;
  total_staff: number;
  total_teachers: number;
  total_revenue: number;
  total_expenses: number;
  net_income: number;
  avg_attendance: number;
  avg_pass_rate: number;
  pending_approvals: number;
}

export default function MultiCampusHeadDashboard() {
  const [campuses, setCampuses] = useState<Campus[]>([]);
  const [metrics, setMetrics] = useState<DashboardData>({
    total_campuses: 0,
    total_students: 0,
    total_staff: 0,
    total_teachers: 0,
    total_revenue: 0,
    total_expenses: 0,
    net_income: 0,
    avg_attendance: 0,
    avg_pass_rate: 0,
    pending_approvals: 0,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const fetchDashboardData = async () => {
    try {
      setLoading(true);
      setError("");

      const [dashboardRes, campusesRes] = await Promise.allSettled([
        api.get<DashboardData>(endpoints.multiCampus.dashboard),
        api.get<Campus[]>(endpoints.multiCampus.campuses),
      ]);

      if (dashboardRes.status === "fulfilled") {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const d = dashboardRes.value as any;
        setMetrics({
          total_campuses: d.total_campuses || d.totalCampuses || 0,
          total_students: d.total_students || d.totalStudents || 0,
          total_staff: d.total_staff || d.totalStaff || 0,
          total_teachers: d.total_teachers || d.totalTeachers || 0,
          total_revenue: d.total_revenue || d.totalRevenue || 0,
          total_expenses: d.total_expenses || d.totalExpenses || 0,
          net_income: d.net_income || d.netIncome || 0,
          avg_attendance: d.avg_attendance || d.avgAttendance || 0,
          avg_pass_rate: d.avg_pass_rate || d.avgPassRate || 0,
          pending_approvals: d.pending_approvals || d.pendingApprovals || 0,
        });
      }

      if (campusesRes.status === "fulfilled") {
        const data = campusesRes.value;
        setCampuses(Array.isArray(data) ? data : []);
        // If dashboard endpoint failed, derive metrics from campuses
        if (dashboardRes.status === "rejected" && Array.isArray(data)) {
          const totalStudents = data.reduce((sum, c) => sum + (c.student_count || 0), 0);
          const totalStaff = data.reduce((sum, c) => sum + (c.staff_count || 0), 0);
          const totalRevenue = data.reduce((sum, c) => sum + (c.revenue || 0), 0);
          setMetrics(prev => ({
            ...prev,
            total_campuses: data.length,
            total_students: totalStudents,
            total_staff: totalStaff,
            total_revenue: totalRevenue,
          }));
        }
      }

      if (dashboardRes.status === "rejected" && campusesRes.status === "rejected") {
        setError("Failed to load dashboard data. Please check your connection and try again.");
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to load dashboard data";
      setError(message);
    } finally {
      setLoading(false);
    }
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(amount);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <Loader2 className="w-8 h-8 animate-spin text-indigo-600" />
        <span className="ml-3 text-slate-500">Loading dashboard...</span>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Organization Overview</h1>
        <p className="text-slate-500">
          Strategic dashboard across all campuses
        </p>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {/* Key Metrics - Row 1 */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="bg-gradient-to-br from-indigo-50 to-blue-50 border-indigo-200">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-indigo-800 flex items-center gap-1.5">
              <School className="w-4 h-4" />Total Campuses
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-indigo-900">
              {metrics.total_campuses}
            </div>
            <p className="text-xs text-indigo-600 mt-1">
              {campuses.filter(c => c.status === "active").length} active
            </p>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-blue-50 to-cyan-50 border-blue-200">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-blue-800 flex items-center gap-1.5">
              <GraduationCap className="w-4 h-4" />Total Students
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-blue-900">
              {metrics.total_students.toLocaleString()}
            </div>
            <p className="text-xs text-blue-600 mt-1">Across all campuses</p>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-teal-50 to-emerald-50 border-teal-200">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-teal-800 flex items-center gap-1.5">
              <Users className="w-4 h-4" />Total Staff
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-teal-900">
              {metrics.total_staff}
            </div>
            <p className="text-xs text-teal-600 mt-1">Across all campuses</p>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-violet-50 to-purple-50 border-violet-200">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-violet-800 flex items-center gap-1.5">
              <UserCheck className="w-4 h-4" />Total Teachers
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-violet-900">
              {metrics.total_teachers}
            </div>
            <p className="text-xs text-violet-600 mt-1">
              {metrics.total_teachers > 0 ? `Ratio: ${Math.round(metrics.total_students / metrics.total_teachers)}:1` : "N/A"}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Key Metrics - Row 2 */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="bg-gradient-to-br from-green-50 to-emerald-50 border-green-200">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-green-800 flex items-center gap-1.5">
              <DollarSign className="w-4 h-4" />Total Revenue
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-900">
              {formatCurrency(metrics.total_revenue)}
            </div>
            <p className="text-xs text-green-600 mt-1">Combined revenue</p>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-amber-50 to-orange-50 border-amber-200">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-amber-800 flex items-center gap-1.5">
              <TrendingUp className="w-4 h-4" />Avg. Attendance
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-amber-900">
              {metrics.avg_attendance > 0 ? `${metrics.avg_attendance}%` : "N/A"}
            </div>
            {metrics.avg_attendance > 0 && <Progress value={metrics.avg_attendance} className="h-2 mt-2" />}
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-purple-50 to-pink-50 border-purple-200">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-purple-800 flex items-center gap-1.5">
              <GraduationCap className="w-4 h-4" />Avg. Pass Rate
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-purple-900">
              {metrics.avg_pass_rate > 0 ? `${metrics.avg_pass_rate}%` : "N/A"}
            </div>
            {metrics.avg_pass_rate > 0 && <Progress value={metrics.avg_pass_rate} className="h-2 mt-2" />}
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-rose-50 to-red-50 border-rose-200">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-rose-800 flex items-center gap-1.5">
              <ClipboardCheck className="w-4 h-4" />Pending Approvals
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-rose-900">
              {metrics.pending_approvals}
            </div>
            <p className="text-xs text-rose-600 mt-1">Requires your attention</p>
          </CardContent>
        </Card>
      </div>

      {/* Campuses Overview */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <Building2 className="w-5 h-5" />
              Campus Performance Comparison
            </CardTitle>
            <Link href="/multi-campus-head/campuses">
              <Button variant="outline" size="sm">Manage Campuses</Button>
            </Link>
          </div>
        </CardHeader>
        <CardContent>
          {campuses.length === 0 ? (
            <div className="text-center py-8 text-slate-500">
              <Building2 className="w-12 h-12 mx-auto mb-3 text-slate-300" />
              <p className="font-medium">No campuses found</p>
              <p className="text-sm">Add your first campus to get started</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {campuses.map((campus) => (
                <div
                  key={campus.id}
                  className="p-4 border border-slate-200 rounded-lg hover:border-indigo-300 transition-colors"
                >
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-3">
                      <Avatar className="w-10 h-10 bg-indigo-100">
                        <AvatarFallback className="text-indigo-700 font-bold">
                          {campus.code}
                        </AvatarFallback>
                      </Avatar>
                      <div>
                        <h3 className="font-semibold text-slate-900">{campus.name}</h3>
                        <p className="text-sm text-slate-500 flex items-center gap-1">
                          <MapPin className="w-3 h-3" />
                          {campus.city || campus.location || campus.address || "No location"}
                        </p>
                      </div>
                    </div>
                    <Badge variant={campus.status === "active" ? "default" : "secondary"}>
                      {campus.status}
                    </Badge>
                  </div>

                  <div className="grid grid-cols-3 gap-4 mt-4">
                    <div>
                      <p className="text-xs text-slate-500">Students</p>
                      <p className="font-semibold">{campus.student_count ?? 0}</p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-500">Staff</p>
                      <p className="font-semibold">{campus.staff_count ?? 0}</p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-500">Revenue</p>
                      <p className="font-semibold">{formatCurrency(campus.revenue ?? 0)}</p>
                    </div>
                  </div>

                  {(campus.attendance_rate || campus.pass_rate) && (
                    <div className="grid grid-cols-2 gap-4 mt-4">
                      {campus.attendance_rate != null && (
                        <div>
                          <div className="flex justify-between text-xs mb-1">
                            <span className="text-slate-500">Attendance</span>
                            <span className="font-medium">{campus.attendance_rate}%</span>
                          </div>
                          <Progress value={campus.attendance_rate} className="h-1.5" />
                        </div>
                      )}
                      {campus.pass_rate != null && (
                        <div>
                          <div className="flex justify-between text-xs mb-1">
                            <span className="text-slate-500">Pass Rate</span>
                            <span className="font-medium">{campus.pass_rate}%</span>
                          </div>
                          <Progress value={campus.pass_rate} className="h-1.5" />
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Financial & Academic Overview */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <DollarSign className="w-5 h-5" />
              Financial Overview
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div className="flex justify-between items-center p-3 bg-slate-50 rounded-lg">
                <span className="text-slate-600">Total Revenue</span>
                <span className="font-bold text-lg">{formatCurrency(metrics.total_revenue)}</span>
              </div>
              <div className="flex justify-between items-center p-3 bg-slate-50 rounded-lg">
                <span className="text-slate-600">Total Expenses</span>
                <span className="font-bold text-lg text-red-600">
                  {formatCurrency(metrics.total_expenses)}
                </span>
              </div>
              <div className="flex justify-between items-center p-3 bg-green-50 rounded-lg border border-green-200">
                <span className="text-green-800">Net Income</span>
                <span className="font-bold text-lg text-green-700">
                  {formatCurrency(metrics.net_income)}
                </span>
              </div>
              {metrics.total_revenue > 0 && (
                <div className="pt-2">
                  <div className="flex justify-between text-sm mb-1">
                    <span className="text-slate-500">Profit Margin</span>
                    <span className="font-medium">
                      {((metrics.net_income / metrics.total_revenue) * 100).toFixed(1)}%
                    </span>
                  </div>
                  <Progress
                    value={(metrics.net_income / metrics.total_revenue) * 100}
                    className="h-2"
                  />
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <GraduationCap className="w-5 h-5" />
              Academic Performance
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div className="flex items-center justify-between p-3 bg-slate-50 rounded-lg">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 bg-blue-100 rounded-full flex items-center justify-center">
                    <TrendingUp className="w-4 h-4 text-blue-600" />
                  </div>
                  <div>
                    <p className="font-medium">Average Pass Rate</p>
                    <p className="text-xs text-slate-500">Across all campuses</p>
                  </div>
                </div>
                <span className="text-2xl font-bold text-blue-600">
                  {metrics.avg_pass_rate > 0 ? `${metrics.avg_pass_rate}%` : "N/A"}
                </span>
              </div>

              <div className="flex items-center justify-between p-3 bg-slate-50 rounded-lg">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 bg-green-100 rounded-full flex items-center justify-center">
                    <Users className="w-4 h-4 text-green-600" />
                  </div>
                  <div>
                    <p className="font-medium">Student-Teacher Ratio</p>
                    <p className="text-xs text-slate-500">Organization average</p>
                  </div>
                </div>
                <span className="text-2xl font-bold text-green-600">
                  {metrics.total_staff > 0
                    ? `${(metrics.total_students / metrics.total_staff).toFixed(1)}:1`
                    : "N/A"}
                </span>
              </div>

              <div className="flex items-center justify-between p-3 bg-slate-50 rounded-lg">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 bg-amber-100 rounded-full flex items-center justify-center">
                    <AlertCircle className="w-4 h-4 text-amber-600" />
                  </div>
                  <div>
                    <p className="font-medium">Average Attendance</p>
                    <p className="text-xs text-slate-500">Organization-wide</p>
                  </div>
                </div>
                <span className="text-2xl font-bold text-amber-600">
                  {metrics.avg_attendance > 0 ? `${metrics.avg_attendance}%` : "N/A"}
                </span>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Quick Actions */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Link href="/multi-campus-head/campuses/new">
          <Card className="hover:border-indigo-300 cursor-pointer transition-colors">
            <CardContent className="p-4 flex flex-col items-center text-center">
              <Building2 className="w-8 h-8 text-indigo-500 mb-2" />
              <p className="font-medium">Add Campus</p>
              <p className="text-xs text-slate-500">Create new campus</p>
            </CardContent>
          </Card>
        </Link>
        <Link href="/multi-campus-head/policies">
          <Card className="hover:border-indigo-300 cursor-pointer transition-colors">
            <CardContent className="p-4 flex flex-col items-center text-center">
              <CheckCircle className="w-8 h-8 text-green-500 mb-2" />
              <p className="font-medium">Set Policies</p>
              <p className="text-xs text-slate-500">Organization-wide rules</p>
            </CardContent>
          </Card>
        </Link>
        <Link href="/multi-campus-head/performance">
          <Card className="hover:border-indigo-300 cursor-pointer transition-colors">
            <CardContent className="p-4 flex flex-col items-center text-center">
              <TrendingUp className="w-8 h-8 text-blue-500 mb-2" />
              <p className="font-medium">Analytics</p>
              <p className="text-xs text-slate-500">Detailed reports</p>
            </CardContent>
          </Card>
        </Link>
        <Link href="/multi-campus-head/finances">
          <Card className="hover:border-indigo-300 cursor-pointer transition-colors">
            <CardContent className="p-4 flex flex-col items-center text-center">
              <DollarSign className="w-8 h-8 text-amber-500 mb-2" />
              <p className="font-medium">Financials</p>
              <p className="text-xs text-slate-500">Cross-campus finance</p>
            </CardContent>
          </Card>
        </Link>
      </div>
    </div>
  );
}
