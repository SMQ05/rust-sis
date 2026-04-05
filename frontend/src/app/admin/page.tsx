"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Users,
  UserCheck,
  UserCog,
  ClipboardCheck,
  Mail,
  UserX,
  Plus,
  Send,
  Shield,
  Building2,
  Loader2,
  AlertCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { adminApi, departmentsApi, ActivityItem } from "@/lib/api";
import { DashboardStatsSkeleton, ActivityFeedSkeleton } from "@/components/ui/loading";

interface DashboardStats {
  total_staff: number;
  active_teachers: number;
  active_sub_admins: number;
  pending_approvals: number;
  pending_invitations: number;
  suspended_accounts: number;
}

export default function AdminDashboardPage() {
  const [stats, setStats] = useState<DashboardStats>({
    total_staff: 0,
    active_teachers: 0,
    active_sub_admins: 0,
    pending_approvals: 0,
    pending_invitations: 0,
    suspended_accounts: 0,
  });
  const [recentActivity, setRecentActivity] = useState<ActivityItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const fetchDashboardData = async () => {
    try {
      setLoading(true);
      setError(null);

      // Fetch dashboard stats and recent activity in parallel
      const [dashboardData, activityData] = await Promise.all([
        adminApi.getDashboardStats(),
        // For now, we'll get recent staff activity as a proxy
        adminApi.getStaffActivity({ startDate: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0] }),
      ]);

      // Transform API data to component format
      setStats({
        total_staff: dashboardData.totalStaff || 0,
        active_teachers: dashboardData.activeTeachers || 0,
        active_sub_admins: dashboardData.activeSubAdmins || 0,
        pending_approvals: dashboardData.pendingApprovals || 0,
        pending_invitations: dashboardData.pendingInvitations || 0,
        suspended_accounts: dashboardData.suspendedAccounts || 0,
      });

      // Transform activity data if available
      if (Array.isArray(activityData)) {
        const transformedActivity: ActivityItem[] = activityData.slice(0, 5).map((item: any, index: number) => ({
          id: item.id || String(index),
          activity_type: item.eventType || 'activity',
          description: item.description || item.title || 'Activity recorded',
          staff_name: item.staffName || item.performedByName,
          performed_by_name: item.performedByName || 'System',
          created_at: item.createdAt || item.date || new Date().toISOString(),
        }));
        setRecentActivity(transformedActivity);
      }
    } catch (err) {
      console.error("Failed to fetch dashboard data:", err);
      setError("Failed to load dashboard data. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const getActivityIcon = (type: string) => {
    switch (type) {
      case "invitation_sent":
      case "invitation":
        return <Mail className="w-4 h-4 text-blue-500" />;
      case "role_assigned":
      case "role":
        return <Shield className="w-4 h-4 text-green-500" />;
      case "profile_updated":
      case "profile":
        return <UserCheck className="w-4 h-4 text-amber-500" />;
      case "staff_activated":
      case "activation":
        return <UserCheck className="w-4 h-4 text-green-500" />;
      case "staff_suspended":
      case "suspension":
        return <UserX className="w-4 h-4 text-red-500" />;
      default:
        return <Users className="w-4 h-4 text-slate-500" />;
    }
  };

  const formatActivityTime = (dateString: string) => {
    const date = new Date(dateString);
    const now = new Date();
    const diff = now.getTime() - date.getTime();
    const minutes = Math.floor(diff / 60000);
    const hours = Math.floor(diff / 3600000);
    const days = Math.floor(diff / 86400000);

    if (minutes < 1) return 'Just now';
    if (minutes < 60) return `${minutes} minute${minutes > 1 ? 's' : ''} ago`;
    if (hours < 24) return `${hours} hour${hours > 1 ? 's' : ''} ago`;
    if (days < 7) return `${days} day${days > 1 ? 's' : ''} ago`;
    return date.toLocaleDateString();
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Dashboard</h1>
            <p className="text-slate-500">
              Overview of staff and operational metrics
            </p>
          </div>
          <div className="flex gap-3">
            <Button variant="outline" disabled>
              <Plus className="w-4 h-4 mr-2" />
              Invite Staff
            </Button>
            <Button disabled>
              <Send className="w-4 h-4 mr-2" />
              Send Notification
            </Button>
          </div>
        </div>
        <DashboardStatsSkeleton count={6} />
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card>
            <CardHeader>
              <CardTitle>Quick Actions</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                {Array.from({ length: 4 }).map((_, i) => (
                  <div key={i} className="h-24 bg-slate-100 rounded-lg animate-pulse" />
                ))}
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Recent Activity</CardTitle>
            </CardHeader>
            <CardContent>
              <ActivityFeedSkeleton items={4} />
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Dashboard</h1>
          <p className="text-slate-500">
            Overview of staff and operational metrics
          </p>
        </div>
        <div className="flex gap-3">
          <Link href="/admin/staff/invite">
            <Button variant="outline">
              <Plus className="w-4 h-4 mr-2" />
              Invite Staff
            </Button>
          </Link>
          <Link href="/admin/notifications">
            <Button>
              <Send className="w-4 h-4 mr-2" />
              Send Notification
            </Button>
          </Link>
        </div>
      </div>

      {/* Error Alert */}
      {error && (
        <Alert variant="destructive">
          <AlertCircle className="w-4 h-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-slate-600">
              Total Staff
            </CardTitle>
            <Users className="w-4 h-4 text-blue-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-slate-900">
              {stats.total_staff}
            </div>
            <p className="text-xs text-slate-500">Active employees</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-slate-600">
              Active Teachers
            </CardTitle>
            <UserCheck className="w-4 h-4 text-green-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-slate-900">
              {stats.active_teachers}
            </div>
            <p className="text-xs text-slate-500">Teaching staff</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-slate-600">
              Sub-Admins
            </CardTitle>
            <UserCog className="w-4 h-4 text-purple-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-slate-900">
              {stats.active_sub_admins}
            </div>
            <p className="text-xs text-slate-500">Delegated administrators</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-slate-600">
              Pending Approvals
            </CardTitle>
            <ClipboardCheck className="w-4 h-4 text-amber-500" />
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-2">
              <span className="text-2xl font-bold text-slate-900">
                {stats.pending_approvals}
              </span>
              {stats.pending_approvals > 0 && (
                <Badge variant="destructive">Action needed</Badge>
              )}
            </div>
            <p className="text-xs text-slate-500">Awaiting Owner approval</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-slate-600">
              Pending Invitations
            </CardTitle>
            <Mail className="w-4 h-4 text-blue-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-slate-900">
              {stats.pending_invitations}
            </div>
            <p className="text-xs text-slate-500">Awaiting response</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-slate-600">
              Suspended Accounts
            </CardTitle>
            <UserX className="w-4 h-4 text-red-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-slate-900">
              {stats.suspended_accounts}
            </div>
            <p className="text-xs text-slate-500">Temporarily disabled</p>
          </CardContent>
        </Card>
      </div>

      {/* Quick Actions */}
      <Card>
        <CardHeader>
          <CardTitle>Quick Actions</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <Link href="/admin/staff/invite">
              <Button variant="outline" className="w-full h-auto py-4 flex flex-col items-center gap-2">
                <Plus className="w-5 h-5" />
                <span className="text-sm">Add Staff</span>
              </Button>
            </Link>
            <Link href="/admin/sub-admins">
              <Button variant="outline" className="w-full h-auto py-4 flex flex-col items-center gap-2">
                <UserCog className="w-5 h-5" />
                <span className="text-sm">Create Sub-Admin</span>
              </Button>
            </Link>
            <Link href="/admin/roles/create">
              <Button variant="outline" className="w-full h-auto py-4 flex flex-col items-center gap-2">
                <Shield className="w-5 h-5" />
                <span className="text-sm">Create Role</span>
              </Button>
            </Link>
            <Link href="/admin/departments">
              <Button variant="outline" className="w-full h-auto py-4 flex flex-col items-center gap-2">
                <Building2 className="w-5 h-5" />
                <span className="text-sm">Manage Departments</span>
              </Button>
            </Link>
          </div>
        </CardContent>
      </Card>

      {/* Recent Activity */}
      <Card>
        <CardHeader>
          <CardTitle>Recent Activity</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {recentActivity.length === 0 ? (
              <p className="text-sm text-slate-500 text-center py-8">
                No recent activity
              </p>
            ) : (
              recentActivity.map((activity) => (
                <div
                  key={activity.id}
                  className="flex items-start gap-3 pb-3 border-b border-slate-100 last:border-0 last:pb-0"
                >
                  <Avatar className="w-8 h-8">
                    <AvatarFallback className="bg-slate-100">
                      {getActivityIcon(activity.activity_type)}
                    </AvatarFallback>
                  </Avatar>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-slate-900">
                      {activity.description}
                    </p>
                    {activity.staff_name && (
                      <p className="text-sm text-slate-600">
                        Staff: {activity.staff_name}
                      </p>
                    )}
                    <p className="text-xs text-slate-400 mt-1">
                      {formatActivityTime(activity.created_at)} by{" "}
                      {activity.performed_by_name}
                    </p>
                  </div>
                </div>
              ))
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
