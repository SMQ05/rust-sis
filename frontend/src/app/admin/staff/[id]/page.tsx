"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  Mail,
  Phone,
  Building2,
  Shield,
  UserCheck,
  UserX,
  Edit,
  Loader2,
  AlertCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Separator } from "@/components/ui/separator";
import { adminApi, StaffMember } from "@/lib/api";

export default function StaffDetailPage() {
  const params = useParams();
  const router = useRouter();
  const staffId = params.id as string;

  const [staff, setStaff] = useState<StaffMember | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionLoading, setActionLoading] = useState(false);

  useEffect(() => {
    if (staffId) {
      fetchStaffDetail();
    }
  }, [staffId]);

  const fetchStaffDetail = async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await adminApi.getStaffDetail(staffId);
      setStaff(data);
    } catch (err) {
      console.error("Failed to fetch staff detail:", err);
      setError("Failed to load staff details. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleActivate = async () => {
    try {
      setActionLoading(true);
      await adminApi.activateStaff(staffId);
      await fetchStaffDetail();
    } catch (err) {
      console.error("Failed to activate staff:", err);
      setError("Failed to activate staff account");
    } finally {
      setActionLoading(false);
    }
  };

  const handleSuspend = async () => {
    try {
      setActionLoading(true);
      await adminApi.suspendStaff(staffId, "Suspended by admin");
      await fetchStaffDetail();
    } catch (err) {
      console.error("Failed to suspend staff:", err);
      setError("Failed to suspend staff account");
    } finally {
      setActionLoading(false);
    }
  };

  const getStatusBadge = (status?: string) => {
    switch (status?.toLowerCase()) {
      case "active":
        return <Badge className="bg-green-100 text-green-700">Active</Badge>;
      case "inactive":
        return <Badge className="bg-amber-100 text-amber-700">Inactive</Badge>;
      case "suspended":
        return <Badge className="bg-red-100 text-red-700">Suspended</Badge>;
      default:
        return <Badge variant="outline">{status || "Unknown"}</Badge>;
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
      </div>
    );
  }

  if (!staff && !loading) {
    return (
      <div className="space-y-6">
        <Link href="/admin/staff">
          <Button variant="ghost" size="sm">
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back to Staff Directory
          </Button>
        </Link>
        <Alert variant="destructive">
          <AlertCircle className="w-4 h-4" />
          <AlertDescription>Staff member not found</AlertDescription>
        </Alert>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Link href="/admin/staff">
            <Button variant="ghost" size="icon">
              <ArrowLeft className="w-4 h-4" />
            </Button>
          </Link>
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Staff Details</h1>
            <p className="text-slate-500">View and manage staff member information</p>
          </div>
        </div>
        <div className="flex gap-3">
          {staff?.status === "active" ? (
            <Button
              variant="outline"
              onClick={handleSuspend}
              disabled={actionLoading}
              className="text-red-600 hover:bg-red-50"
            >
              {actionLoading ? (
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              ) : (
                <UserX className="w-4 h-4 mr-2" />
              )}
              Suspend
            </Button>
          ) : (
            <Button
              variant="outline"
              onClick={handleActivate}
              disabled={actionLoading}
              className="text-green-600 hover:bg-green-50"
            >
              {actionLoading ? (
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              ) : (
                <UserCheck className="w-4 h-4 mr-2" />
              )}
              Activate
            </Button>
          )}
          <Button>
            <Edit className="w-4 h-4 mr-2" />
            Edit
          </Button>
        </div>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertCircle className="w-4 h-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {/* Staff Profile */}
      <Card>
        <CardContent className="p-6">
          <div className="flex items-start gap-6">
            <Avatar className="w-20 h-20">
              <AvatarFallback className="text-2xl bg-blue-100 text-blue-700">
                {staff?.firstName?.[0]}{staff?.lastName?.[0]}
              </AvatarFallback>
            </Avatar>
            <div className="flex-1">
              <div className="flex items-center gap-3">
                <h2 className="text-xl font-bold text-slate-900">
                  {staff?.firstName} {staff?.lastName}
                </h2>
                {getStatusBadge(staff?.status)}
              </div>
              <p className="text-slate-500">{staff?.position}</p>
              <div className="flex flex-wrap gap-4 mt-3">
                {staff?.email && (
                  <span className="flex items-center gap-1 text-sm text-slate-600">
                    <Mail className="w-4 h-4" />
                    {staff.email}
                  </span>
                )}
                {staff?.phone && (
                  <span className="flex items-center gap-1 text-sm text-slate-600">
                    <Phone className="w-4 h-4" />
                    {staff.phone}
                  </span>
                )}
                {staff?.departmentName && (
                  <span className="flex items-center gap-1 text-sm text-slate-600">
                    <Building2 className="w-4 h-4" />
                    {staff.departmentName}
                  </span>
                )}
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Roles & Permissions */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Shield className="w-5 h-5" />
            Assigned Roles
          </CardTitle>
          <CardDescription>Current roles and permissions</CardDescription>
        </CardHeader>
        <CardContent>
          {staff?.roles && staff.roles.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {staff.roles.map((role, index) => (
                <Badge key={index} variant="secondary" className="text-sm">
                  {role}
                </Badge>
              ))}
            </div>
          ) : (
            <p className="text-slate-500">No roles assigned</p>
          )}
        </CardContent>
      </Card>

      {/* Employment Details */}
      <Card>
        <CardHeader>
          <CardTitle>Employment Details</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <p className="text-sm text-slate-500">Employee ID</p>
              <p className="font-medium">{staff?.employeeId || "N/A"}</p>
            </div>
            <div>
              <p className="text-sm text-slate-500">Employment Type</p>
              <p className="font-medium capitalize">{staff?.employmentType || "Full Time"}</p>
            </div>
            <div>
              <p className="text-sm text-slate-500">Joining Date</p>
              <p className="font-medium">
                {staff?.joiningDate ? new Date(staff.joiningDate).toLocaleDateString() : "N/A"}
              </p>
            </div>
            <div>
              <p className="text-sm text-slate-500">Department</p>
              <p className="font-medium">{staff?.departmentName || "Not assigned"}</p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
