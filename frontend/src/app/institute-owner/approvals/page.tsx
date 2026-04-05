"use client";

import { useEffect, useState } from "react";
import {
  ClipboardCheck,
  Shield,
  Users,
  DollarSign,
  FileText,
  CheckCircle,
  XCircle,
  Clock,
  Filter,
  Search,
  Loader2,
  AlertCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Separator } from "@/components/ui/separator";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { instituteOwnerApi, ApprovalRequest } from "@/lib/api";

export default function ApprovalsPage() {
  const [requests, setRequests] = useState<ApprovalRequest[]>([]);
  const [filteredRequests, setFilteredRequests] = useState<ApprovalRequest[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("pending");
  const [selectedRequest, setSelectedRequest] = useState<ApprovalRequest | null>(null);
  const [reviewNote, setReviewNote] = useState("");
  const [actionType, setActionType] = useState<"approve" | "reject" | null>(null);
  const [loading, setLoading] = useState(false);
  const [pageLoading, setPageLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchApprovals();
  }, [statusFilter]);

  useEffect(() => {
    let filtered = requests;

    if (searchQuery) {
      filtered = filtered.filter(
        (r) =>
          r.targetDescription?.toLowerCase().includes(searchQuery.toLowerCase()) ||
          r.requestTypeDisplay?.toLowerCase().includes(searchQuery.toLowerCase()) ||
          r.requesterName?.toLowerCase().includes(searchQuery.toLowerCase()) ||
          r.requestedBy?.toLowerCase().includes(searchQuery.toLowerCase())
      );
    }

    setFilteredRequests(filtered);
  }, [requests, searchQuery]);

  const fetchApprovals = async () => {
    try {
      setPageLoading(true);
      setError(null);

      const params: { status?: string; perPage: number } = {
        perPage: 50,
      };
      
      if (statusFilter !== "all") {
        params.status = statusFilter;
      }

      const response = await instituteOwnerApi.getApprovals(params);
      setRequests(response.items || []);
      setFilteredRequests(response.items || []);
    } catch (err) {
      console.error("Failed to fetch approvals:", err);
      setError("Failed to load approval requests. Please try again.");
    } finally {
      setPageLoading(false);
    }
  };

  const handleAction = async () => {
    if (!selectedRequest || !actionType) return;

    setLoading(true);

    try {
      if (actionType === "approve") {
        await instituteOwnerApi.approveRequest(selectedRequest.id, {
          decision: "approve",
          note: reviewNote,
        });
      } else {
        await instituteOwnerApi.rejectRequest(selectedRequest.id, {
          decision: "reject",
          note: reviewNote,
        });
      }

      // Refresh the approvals list
      await fetchApprovals();

      setSelectedRequest(null);
      setReviewNote("");
      setActionType(null);
    } catch (err) {
      console.error("Failed to process approval action:", err);
      setError(`Failed to ${actionType} request. Please try again.`);
    } finally {
      setLoading(false);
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
            <XCircle className="w-3 h-3 mr-1" />
            Cancelled
          </Badge>
        );
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  };

  const getRequestIcon = (type: string) => {
    switch (type) {
      case "assign_protected_role":
        return <Shield className="w-5 h-5 text-amber-500" />;
      case "staff_termination":
        return <Users className="w-5 h-5 text-red-500" />;
      case "financial_disbursement":
        return <DollarSign className="w-5 h-5 text-green-500" />;
      case "exam_structure_change":
        return <FileText className="w-5 h-5 text-blue-500" />;
      default:
        return <ClipboardCheck className="w-5 h-5 text-blue-500" />;
    }
  };

  if (pageLoading) {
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
        <h1 className="text-2xl font-bold text-slate-900">Approval Requests</h1>
        <p className="text-slate-500">
          Review and approve/reject requests from Admin
        </p>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertCircle className="w-4 h-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {/* Filters */}
      <Card>
        <CardContent className="pt-6">
          <div className="flex flex-col md:flex-row gap-4">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <Input
                placeholder="Search by target, type, or requester..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9"
              />
            </div>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-[180px]">
                <Filter className="w-4 h-4 mr-2" />
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Status</SelectItem>
                <SelectItem value="pending">Pending</SelectItem>
                <SelectItem value="approved">Approved</SelectItem>
                <SelectItem value="rejected">Rejected</SelectItem>
                <SelectItem value="cancelled">Cancelled</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Requests List */}
      <Card>
        <CardHeader>
          <CardTitle>
            {statusFilter === "all" ? "All Requests" : `${statusFilter.charAt(0).toUpperCase() + statusFilter.slice(1)} Requests`}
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
                  ? "No pending approvals - you're all caught up!"
                  : "Try adjusting your filters"}
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {filteredRequests.map((request) => (
                <div
                  key={request.id}
                  className="border border-slate-200 rounded-lg p-4 hover:border-slate-300 transition-colors"
                >
                  <div className="flex items-start gap-4">
                    <Avatar className="w-10 h-10 bg-slate-100">
                      <AvatarFallback>{getRequestIcon(request.requestType)}</AvatarFallback>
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
                        <span className="font-medium">Reason:</span>{" "}
                        {request.reason}
                      </p>
                      <div className="flex items-center gap-2 mt-2 text-xs text-slate-400">
                        <span>Requested by {request.requesterName || request.requestedBy}</span>
                        <span>•</span>
                        <span>{new Date(request.createdAt).toLocaleString()}</span>
                      </div>

                      {request.status !== "pending" && request.reviewedAt && (
                        <div className="mt-3 p-3 bg-slate-50 rounded-md">
                          <p className="text-sm text-slate-600">
                            <span className="font-medium">
                              {request.status === "approved" ? "Approved" : "Rejected"} by {request.reviewedByName || request.reviewedBy}
                            </span>
                            <span className="text-slate-400"> • {new Date(request.reviewedAt).toLocaleString()}</span>
                          </p>
                          {request.reviewNote && (
                            <p className="text-sm text-slate-500 mt-1">
                              Note: {request.reviewNote}
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                  </div>

                  {request.status === "pending" && (
                    <>
                      <Separator className="my-3" />
                      <div className="flex justify-end gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          className="text-red-600 hover:bg-red-50"
                          onClick={() => {
                            setSelectedRequest(request);
                            setActionType("reject");
                          }}
                        >
                          <XCircle className="w-4 h-4 mr-1" />
                          Reject
                        </Button>
                        <Button
                          size="sm"
                          className="bg-green-600 hover:bg-green-700"
                          onClick={() => {
                            setSelectedRequest(request);
                            setActionType("approve");
                          }}
                        >
                          <CheckCircle className="w-4 h-4 mr-1" />
                          Approve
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

      {/* Action Dialog */}
      <Dialog open={!!selectedRequest} onOpenChange={() => setSelectedRequest(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {actionType === "approve" ? "Approve Request" : "Reject Request"}
            </DialogTitle>
            <DialogDescription>
              {selectedRequest?.requestTypeDisplay} for{" "}
              {selectedRequest?.targetDescription}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            <div className="bg-slate-50 p-3 rounded-md">
              <p className="text-sm text-slate-600">
                <span className="font-medium">Reason given by Admin:</span>
              </p>
              <p className="text-sm text-slate-500 mt-1">{selectedRequest?.reason}</p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="note">
                {actionType === "approve" ? "Approval Note (optional)" : "Rejection Reason (required)"}
              </Label>
              <Textarea
                id="note"
                value={reviewNote}
                onChange={(e) => setReviewNote(e.target.value)}
                placeholder={
                  actionType === "approve"
                    ? "Add any notes about this approval..."
                    : "Explain why this request is being rejected..."
                }
              />
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setSelectedRequest(null)}>
              Cancel
            </Button>
            <Button
              onClick={handleAction}
              disabled={loading || (actionType === "reject" && !reviewNote)}
              className={actionType === "approve" ? "bg-green-600 hover:bg-green-700" : "bg-red-600 hover:bg-red-700"}
            >
              {loading
                ? "Processing..."
                : actionType === "approve"
                ? "Confirm Approval"
                : "Confirm Rejection"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
