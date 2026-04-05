"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ClipboardCheck,
  Clock,
  CheckCircle,
  XCircle,
  AlertCircle,
  Plus,
  Filter,
  X,
  Loader2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Separator } from "@/components/ui/separator";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { adminApi, ApprovalRequest } from "@/lib/api";

export default function AdminApprovalsPage() {
  const [requests, setRequests] = useState<ApprovalRequest[]>([]);
  const [statusFilter, setStatusFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  useEffect(() => {
    fetchApprovals();
  }, [statusFilter]);

  const fetchApprovals = async () => {
    try {
      setLoading(true);
      setError(null);

      const params: { status?: string; perPage: number } = {
        perPage: 50,
      };

      if (statusFilter !== "all") {
        params.status = statusFilter;
      }

      const response = await adminApi.getApprovals(params);
      setRequests(response.items || []);
    } catch (err) {
      console.error("Failed to fetch approvals:", err);
      setError("Failed to load approval requests. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleCancel = async (requestId: string) => {
    try {
      setActionLoading(requestId);
      await adminApi.cancelApproval(requestId);
      // Remove the cancelled request from the list
      setRequests((prev) => prev.filter((r) => r.id !== requestId));
    } catch (err) {
      console.error("Failed to cancel request:", err);
      setError("Failed to cancel request. Please try again.");
    } finally {
      setActionLoading(null);
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "pending":
        return (
          <Badge variant="outline" className="text-amber-600 border-amber-200">
            <Clock className="w-3 h-3 mr-1" />
            Pending
          </Badge>
        );
      case "approved":
        return (
          <Badge className="bg-green-100 text-green-700 hover:bg-green-100">
            <CheckCircle className="w-3 h-3 mr-1" />
            Approved
          </Badge>
        );
      case "rejected":
        return (
          <Badge className="bg-red-100 text-red-700 hover:bg-red-100">
            <XCircle className="w-3 h-3 mr-1" />
            Rejected
          </Badge>
        );
      case "cancelled":
        return (
          <Badge variant="secondary">
            <X className="w-3 h-3 mr-1" />
            Cancelled
          </Badge>
        );
      default:
        return <Badge variant="secondary">{status}</Badge>;
    }
  };

  const filteredRequests = statusFilter === "all" 
    ? requests 
    : requests.filter((r) => r.status === statusFilter);

  const pendingCount = requests.filter((r) => r.status === "pending").length;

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
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">My Approval Requests</h1>
          <p className="text-slate-500">
            Track requests submitted to Institute Owner
          </p>
        </div>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertCircle className="w-4 h-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {/* Info Alert */}
      <Alert className="bg-blue-50 border-blue-200">
        <AlertCircle className="w-4 h-4 text-blue-600" />
        <AlertTitle className="text-blue-800">Why do I need approval?</AlertTitle>
        <AlertDescription className="text-blue-700">
          Certain actions require Institute Owner approval for security and compliance:
          <ul className="list-disc list-inside mt-1 text-sm">
            <li>Assigning Financial Admin or Exam Admin roles</li>
            <li>Terminating staff members</li>
            <li>Accessing financial records</li>
          </ul>
        </AlertDescription>
      </Alert>

      {/* Pending Summary */}
      {pendingCount > 0 && (
        <Card className="bg-amber-50 border-amber-200">
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <Clock className="w-5 h-5 text-amber-600" />
              <div>
                <p className="font-medium text-amber-900">
                  {pendingCount} request{pendingCount > 1 ? "s" : ""} awaiting approval
                </p>
                <p className="text-sm text-amber-700">
                  Institute Owner will review and respond shortly
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Filters */}
      <div className="flex items-center gap-4">
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-[180px]">
            <Filter className="w-4 h-4 mr-2" />
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Requests</SelectItem>
            <SelectItem value="pending">Pending</SelectItem>
            <SelectItem value="approved">Approved</SelectItem>
            <SelectItem value="rejected">Rejected</SelectItem>
            <SelectItem value="cancelled">Cancelled</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Requests List */}
      <Card>
        <CardHeader>
          <CardTitle>
            Your Requests
            <span className="ml-2 text-sm font-normal text-slate-500">
              ({filteredRequests.length})
            </span>
          </CardTitle>
        </CardHeader>
        <CardContent>
          {filteredRequests.length === 0 ? (
            <div className="text-center py-12">
              <ClipboardCheck className="w-12 h-12 text-slate-300 mx-auto mb-3" />
              <p className="text-slate-600 font-medium">No requests found</p>
              <p className="text-sm text-slate-500">
                {statusFilter === "pending"
                  ? "You have no pending requests"
                  : "Try adjusting your filters"}
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {filteredRequests.map((request) => (
                <div
                  key={request.id}
                  className="border border-slate-200 rounded-lg p-4"
                >
                  <div className="flex items-start gap-4">
                    <Avatar className="w-10 h-10 bg-slate-100">
                      <AvatarFallback>
                        <ClipboardCheck className="w-5 h-5 text-slate-500" />
                      </AvatarFallback>
                    </Avatar>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between flex-wrap gap-2">
                        <h3 className="font-medium text-slate-900">
                          {request.requestTypeDisplay}
                        </h3>
                        {getStatusBadge(request.status)}
                      </div>
                      <p className="text-sm text-slate-600 mt-1">
                        <span className="font-medium">Target:</span>{" "}
                        {request.targetDescription}
                      </p>
                      <p className="text-sm text-slate-500 mt-1">
                        <span className="font-medium">Your reason:</span>{" "}
                        {request.reason}
                      </p>
                      <p className="text-xs text-slate-400 mt-2">
                        Submitted {new Date(request.createdAt).toLocaleString()}
                      </p>

                      {request.status !== "pending" && request.reviewedAt && (
                        <div className="mt-3 p-3 bg-slate-50 rounded-md">
                          <p className="text-sm">
                            <span className={`font-medium ${
                              request.status === "approved" ? "text-green-700" : "text-red-700"
                            }`}>
                              {request.status === "approved" ? "Approved" : "Rejected"} by {request.reviewedByName || request.reviewedBy}
                            </span>
                            <span className="text-slate-400 text-xs"> • {new Date(request.reviewedAt).toLocaleString()}</span>
                          </p>
                          {request.reviewNote && (
                            <p className="text-sm text-slate-600 mt-1">
                              <span className="font-medium">Response:</span> {request.reviewNote}
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                  </div>

                  {request.status === "pending" && (
                    <>
                      <Separator className="my-3" />
                      <div className="flex justify-end">
                        <Button
                          variant="outline"
                          size="sm"
                          className="text-slate-600"
                          onClick={() => handleCancel(request.id)}
                          disabled={actionLoading === request.id}
                        >
                          {actionLoading === request.id ? (
                            <Loader2 className="w-4 h-4 mr-1 animate-spin" />
                          ) : (
                            <X className="w-4 h-4 mr-1" />
                          )}
                          Cancel Request
                        </Button>
                      </div>
                    </>
                  )}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Common Request Types */}
      <Card>
        <CardHeader>
          <CardTitle>Actions Requiring Approval</CardTitle>
          <CardDescription>
            These actions will create an approval request automatically
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-4 border border-slate-200 rounded-lg">
              <h3 className="font-medium text-slate-900 flex items-center gap-2">
                <ClipboardCheck className="w-4 h-4 text-amber-500" />
                Assign Protected Roles
              </h3>
              <p className="text-sm text-slate-500 mt-1">
                Financial Admin, Exam Admin roles require approval
              </p>
              <Link href="/admin/roles">
                <Button variant="link" size="sm" className="mt-2 px-0">
                  Go to Roles
                </Button>
              </Link>
            </div>
            <div className="p-4 border border-slate-200 rounded-lg">
              <h3 className="font-medium text-slate-900 flex items-center gap-2">
                <XCircle className="w-4 h-4 text-red-500" />
                Staff Termination
              </h3>
              <p className="text-sm text-slate-500 mt-1">
                Permanent removal of staff requires approval
              </p>
              <Link href="/admin/staff">
                <Button variant="link" size="sm" className="mt-2 px-0">
                  Go to Staff
                </Button>
              </Link>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
