"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ClipboardCheck,
  Users,
  Shield,
  DollarSign,
  AlertCircle,
  CheckCircle,
  XCircle,
  Clock,
  Loader2,
  GraduationCap,
  BookOpen,
  TrendingUp,
  Calendar,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Separator } from "@/components/ui/separator";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { instituteOwnerApi, ApprovalRequest } from "@/lib/api";

export default function InstituteOwnerDashboardPage() {
  const [pendingApprovals, setPendingApprovals] = useState<ApprovalRequest[]>([]);
  const [stats, setStats] = useState({
    total_staff: 0,
    pending_approvals: 0,
    financial_admins: 0,
    exam_admins: 0,
    total_students: 0,
    active_teachers: 0,
    total_revenue: 0,
    upcoming_exams: 0,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const fetchDashboardData = async () => {
    try {
      setLoading(true);
      setError(null);

      // Fetch dashboard stats and pending approvals in parallel
      const [dashboardData, approvalsData] = await Promise.all([
        instituteOwnerApi.getDashboardStats(),
        instituteOwnerApi.getApprovals({ status: "pending", perPage: 10 }),
      ]);

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const d = dashboardData as any;
      setStats({
        total_staff: d.totalStaff || 0,
        pending_approvals: d.pendingApprovals || 0,
        financial_admins: d.financialAdmins || 0,
        exam_admins: d.examAdmins || 0,
        total_students: d.totalStudents || 0,
        active_teachers: d.activeTeachers || 0,
        total_revenue: d.totalRevenue || 0,
        upcoming_exams: d.upcomingExams || 0,
      });

      setPendingApprovals(approvalsData.items || []);
    } catch (err) {
      console.error("Failed to fetch dashboard data:", err);
      setError("Failed to load dashboard data. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleApprove = async (requestId: string) => {
    try {
      setActionLoading(requestId);
      await instituteOwnerApi.approveRequest(requestId, {
        decision: "approve",
        note: "Approved via dashboard",
      });
      // Remove the approved request from the list
      setPendingApprovals((prev) => prev.filter((r) => r.id !== requestId));
      // Update the stats
      setStats((prev) => ({
        ...prev,
        pending_approvals: Math.max(0, prev.pending_approvals - 1),
      }));
    } catch (err) {
      console.error("Failed to approve request:", err);
      setError("Failed to approve request. Please try again.");
    } finally {
      setActionLoading(null);
    }
  };

  const handleReject = async (requestId: string) => {
    try {
      setActionLoading(requestId);
      await instituteOwnerApi.rejectRequest(requestId, {
        decision: "reject",
        note: "Rejected via dashboard",
      });
      // Remove the rejected request from the list
      setPendingApprovals((prev) => prev.filter((r) => r.id !== requestId));
      // Update the stats
      setStats((prev) => ({
        ...prev,
        pending_approvals: Math.max(0, prev.pending_approvals - 1),
      }));
    } catch (err) {
      console.error("Failed to reject request:", err);
      setError("Failed to reject request. Please try again.");
    } finally {
      setActionLoading(null);
    }
  };

  const getRequestIcon = (type: string) => {
    switch (type) {
      case "assign_protected_role":
        return <Shield className="w-5 h-5 text-amber-500" />;
      case "staff_termination":
        return <Users className="w-5 h-5 text-red-500" />;
      default:
        return <ClipboardCheck className="w-5 h-5 text-blue-500" />;
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Dashboard</h1>
        <p className="text-slate-500">
          Campus overview and pending approvals requiring your decision
        </p>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertCircle className="w-4 h-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {/* Stats Grid - Row 1 */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="bg-gradient-to-br from-blue-50 to-indigo-50 border-blue-200">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-blue-700">
              Total Staff
            </CardTitle>
            <Users className="w-4 h-4 text-blue-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-blue-900">{stats.total_staff}</div>
            <p className="text-xs text-blue-600 mt-1">Active personnel</p>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-emerald-50 to-teal-50 border-emerald-200">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-emerald-700">
              Total Students
            </CardTitle>
            <GraduationCap className="w-4 h-4 text-emerald-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-emerald-900">{stats.total_students}</div>
            <p className="text-xs text-emerald-600 mt-1">Enrolled students</p>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-amber-50 to-orange-50 border-amber-200">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-amber-700">
              Pending Approvals
            </CardTitle>
            <ClipboardCheck className="w-4 h-4 text-amber-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-amber-900">{stats.pending_approvals}</div>
            <p className="text-xs text-amber-600 mt-1">Awaiting decision</p>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-violet-50 to-purple-50 border-violet-200">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-violet-700">
              Active Teachers
            </CardTitle>
            <BookOpen className="w-4 h-4 text-violet-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-violet-900">{stats.active_teachers}</div>
            <p className="text-xs text-violet-600 mt-1">Teaching staff</p>
          </CardContent>
        </Card>
      </div>

      {/* Stats Grid - Row 2 */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="bg-gradient-to-br from-green-50 to-emerald-50 border-green-200">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-green-700">
              Financial Admins
            </CardTitle>
            <DollarSign className="w-4 h-4 text-green-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-900">{stats.financial_admins}</div>
            <p className="text-xs text-green-600 mt-1">Managing finances</p>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-purple-50 to-pink-50 border-purple-200">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-purple-700">
              Exam Admins
            </CardTitle>
            <Shield className="w-4 h-4 text-purple-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-purple-900">{stats.exam_admins}</div>
            <p className="text-xs text-purple-600 mt-1">Managing exams</p>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-teal-50 to-cyan-50 border-teal-200">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-teal-700">
              Revenue
            </CardTitle>
            <TrendingUp className="w-4 h-4 text-teal-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-teal-900">
              {stats.total_revenue > 0
                ? new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(stats.total_revenue)
                : "$0"}
            </div>
            <p className="text-xs text-teal-600 mt-1">This academic year</p>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-rose-50 to-red-50 border-rose-200">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-rose-700">
              Upcoming Exams
            </CardTitle>
            <Calendar className="w-4 h-4 text-rose-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-rose-900">{stats.upcoming_exams}</div>
            <p className="text-xs text-rose-600 mt-1">Scheduled this term</p>
          </CardContent>
        </Card>
      </div>

      {/* Pending Approvals Section */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <ClipboardCheck className="w-5 h-5" />
                Pending Approvals
              </CardTitle>
              <CardDescription>
                Requests from Admin that require your approval
              </CardDescription>
            </div>
            <Link href="/institute-owner/approvals">
              <Button variant="outline">View All</Button>
            </Link>
          </div>
        </CardHeader>
        <CardContent>
          {pendingApprovals.length === 0 ? (
            <div className="text-center py-8">
              <CheckCircle className="w-12 h-12 text-green-500 mx-auto mb-3" />
              <p className="text-slate-600 font-medium">All caught up!</p>
              <p className="text-sm text-slate-500">No pending approvals</p>
            </div>
          ) : (
            <div className="space-y-4">
              {pendingApprovals.map((request) => (
                <div
                  key={request.id}
                  className="border border-slate-200 rounded-lg p-4 hover:border-amber-300 transition-colors"
                >
                  <div className="flex items-start gap-4">
                    <Avatar className="w-10 h-10 bg-slate-100">
                      <AvatarFallback>{getRequestIcon(request.requestType)}</AvatarFallback>
                    </Avatar>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between">
                        <h3 className="font-medium text-slate-900">
                          {request.requestTypeDisplay}
                        </h3>
                        <Badge variant="outline" className="text-amber-600 border-amber-200">
                          <Clock className="w-3 h-3 mr-1" />
                          Pending
                        </Badge>
                      </div>
                      <p className="text-sm text-slate-600 mt-1">
                        <span className="font-medium">Target:</span>{" "}
                        {request.targetDescription}
                      </p>
                      <p className="text-sm text-slate-500 mt-1">
                        <span className="font-medium">Reason:</span>{" "}
                        {request.reason}
                      </p>
                      <div className="flex items-center gap-2 mt-2 text-xs text-slate-400">
                        <span>Requested by {request.requesterName || request.requestedBy}</span>
                        <span>•</span>
                        <span>{new Date(request.createdAt).toLocaleString()}</span>
                      </div>
                    </div>
                  </div>
                  <Separator className="my-3" />
                  <div className="flex justify-end gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      className="text-red-600 hover:bg-red-50"
                      onClick={() => handleReject(request.id)}
                      disabled={actionLoading === request.id}
                    >
                      {actionLoading === request.id ? (
                        <Loader2 className="w-4 h-4 mr-1 animate-spin" />
                      ) : (
                        <XCircle className="w-4 h-4 mr-1" />
                      )}
                      Reject
                    </Button>
                    <Button
                      size="sm"
                      className="bg-green-600 hover:bg-green-700"
                      onClick={() => handleApprove(request.id)}
                      disabled={actionLoading === request.id}
                    >
                      {actionLoading === request.id ? (
                        <Loader2 className="w-4 h-4 mr-1 animate-spin" />
                      ) : (
                        <CheckCircle className="w-4 h-4 mr-1" />
                      )}
                      Approve
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Authority Notice */}
      <Card className="bg-gradient-to-r from-amber-50 to-orange-50 border-amber-200">
        <CardContent className="p-4">
          <div className="flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-amber-600 mt-0.5" />
            <div>
              <h3 className="font-medium text-amber-900">Your Authority as Institute Owner</h3>
              <ul className="text-sm text-amber-800 mt-1 space-y-1">
                <li>• Approve or reject protected role assignments (Financial Admin, Exam Admin)</li>
                <li>• Approve staff terminations and dismissals</li>
                <li>• Override any Admin decision if necessary</li>
                <li>• Access all financial and academic records</li>
                <li>• Send notifications to all users including students and parents</li>
              </ul>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
