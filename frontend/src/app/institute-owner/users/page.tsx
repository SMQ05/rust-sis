"use client";

import { useState, useEffect, useCallback } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from "@/components/ui/table";
import { Check, X, Clock, Users, Search, Loader2, AlertCircle, RefreshCw } from "lucide-react";
import { instituteOwnerApi } from "@/lib/api";

interface ApprovalItem {
  id: string;
  requestType?: string;
  requestTypeDisplay?: string;
  requesterName?: string;
  requestedBy?: string;
  targetDescription?: string;
  status: string;
  createdAt?: string;
  created_at?: string;
}

export default function InstituteOwnerUsersPage() {
  const [approvals, setApprovals] = useState<ApprovalItem[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  const fetchApprovals = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const response = await instituteOwnerApi.getApprovals({ perPage: 100 });
      setApprovals(response.items || []);
    } catch (err) {
      console.error("Failed to fetch approvals:", err);
      setError("Failed to load approval requests.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchApprovals();
  }, [fetchApprovals]);

  const handleApprove = async (id: string) => {
    try {
      setActionLoading(id);
      await instituteOwnerApi.approveRequest(id, { decision: "approve", note: "" });
      setApprovals((prev) =>
        prev.map((a) => (a.id === id ? { ...a, status: "approved" } : a))
      );
    } catch {
      setError("Failed to approve request.");
    } finally {
      setActionLoading(null);
    }
  };

  const handleDeny = async (id: string) => {
    try {
      setActionLoading(id);
      await instituteOwnerApi.rejectRequest(id, { decision: "reject", note: "" });
      setApprovals((prev) =>
        prev.map((a) => (a.id === id ? { ...a, status: "rejected" } : a))
      );
    } catch {
      setError("Failed to reject request.");
    } finally {
      setActionLoading(null);
    }
  };

  const filtered = approvals.filter((a) => {
    if (!search) return true;
    const q = search.toLowerCase();
    return (
      (a.requesterName || a.requestedBy || "").toLowerCase().includes(q) ||
      (a.targetDescription || "").toLowerCase().includes(q) ||
      (a.requestTypeDisplay || a.requestType || "").toLowerCase().includes(q)
    );
  });

  const pending = filtered.filter((a) => a.status === "pending");
  const approved = filtered.filter((a) => a.status === "approved");
  const denied = filtered.filter((a) => a.status === "rejected" || a.status === "denied");

  const formatDate = (dateStr?: string) => {
    if (!dateStr) return "";
    try {
      return new Date(dateStr).toLocaleDateString("en-US", {
        month: "short", day: "numeric", year: "numeric",
      });
    } catch {
      return dateStr;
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
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-amber-900">Approvals &amp; Requests</h1>
          <p className="text-amber-700/60 mt-1">Manage pending approval requests from your team.</p>
        </div>
        <Button variant="outline" size="sm" onClick={fetchApprovals}>
          <RefreshCw className="w-4 h-4 mr-2" />
          Refresh
        </Button>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertCircle className="w-4 h-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {/* Search */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search requests…"
          className="pl-9"
        />
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-4">
        <Card className="border-amber-200 bg-amber-50/50">
          <CardContent className="p-4 flex items-center gap-3">
            <Clock className="w-8 h-8 text-amber-600" />
            <div>
              <p className="text-2xl font-bold text-amber-900">{pending.length}</p>
              <p className="text-xs text-amber-700">Pending</p>
            </div>
          </CardContent>
        </Card>
        <Card className="border-green-200 bg-green-50/50">
          <CardContent className="p-4 flex items-center gap-3">
            <Check className="w-8 h-8 text-green-600" />
            <div>
              <p className="text-2xl font-bold text-green-900">{approved.length}</p>
              <p className="text-xs text-green-700">Approved</p>
            </div>
          </CardContent>
        </Card>
        <Card className="border-red-200 bg-red-50/50">
          <CardContent className="p-4 flex items-center gap-3">
            <X className="w-8 h-8 text-red-600" />
            <div>
              <p className="text-2xl font-bold text-red-900">{denied.length}</p>
              <p className="text-xs text-red-700">Denied</p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Kanban */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Pending */}
        <Card className="border-amber-300/60 bg-amber-50/50">
          <CardHeader className="pb-2">
            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-amber-600" />
              <CardTitle className="text-sm font-medium text-amber-800">Pending</CardTitle>
              <Badge className="ml-auto bg-amber-200 text-amber-800 border-amber-300">{pending.length}</Badge>
            </div>
          </CardHeader>
          <CardContent className="space-y-2">
            {pending.map((item) => (
              <div key={item.id} className="rounded-lg border border-amber-200 bg-white p-3">
                <div className="flex items-center justify-between mb-1">
                  <Badge className="bg-amber-100 text-amber-700 border-amber-200 text-xs">
                    {item.requestTypeDisplay || item.requestType || "Request"}
                  </Badge>
                  <span className="text-xs text-amber-500">{formatDate(item.createdAt || item.created_at)}</span>
                </div>
                <p className="text-sm font-medium text-amber-900">{item.requesterName || item.requestedBy || "Unknown"}</p>
                <p className="text-xs text-amber-600 mt-0.5">{item.targetDescription || "No description"}</p>
                <div className="flex gap-2 mt-2">
                  <Button
                    size="sm"
                    className="h-7 bg-amber-600 hover:bg-amber-700 text-white text-xs"
                    disabled={actionLoading === item.id}
                    onClick={() => handleApprove(item.id)}
                  >
                    {actionLoading === item.id ? <Loader2 className="h-3 w-3 animate-spin mr-1" /> : <Check className="h-3 w-3 mr-1" />}
                    Approve
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-7 border-amber-300 text-amber-700 hover:bg-red-50 hover:text-red-600 text-xs"
                    disabled={actionLoading === item.id}
                    onClick={() => handleDeny(item.id)}
                  >
                    <X className="h-3 w-3 mr-1" /> Deny
                  </Button>
                </div>
              </div>
            ))}
            {pending.length === 0 && <p className="text-sm text-amber-500 text-center py-4">All caught up!</p>}
          </CardContent>
        </Card>

        {/* Approved */}
        <Card className="border-green-300/60 bg-green-50/50">
          <CardHeader className="pb-2">
            <div className="flex items-center gap-2">
              <Check className="h-4 w-4 text-green-600" />
              <CardTitle className="text-sm font-medium text-green-800">Approved</CardTitle>
              <Badge className="ml-auto bg-green-200 text-green-800 border-green-300">{approved.length}</Badge>
            </div>
          </CardHeader>
          <CardContent className="space-y-2">
            {approved.map((item) => (
              <div key={item.id} className="rounded-lg border border-green-200 bg-white p-3">
                <div className="flex items-center justify-between mb-1">
                  <Badge className="bg-green-100 text-green-700 border-green-200 text-xs">
                    {item.requestTypeDisplay || item.requestType || "Request"}
                  </Badge>
                  <span className="text-xs text-green-500">{formatDate(item.createdAt || item.created_at)}</span>
                </div>
                <p className="text-sm font-medium text-green-900">{item.requesterName || item.requestedBy || "Unknown"}</p>
                <p className="text-xs text-green-600 mt-0.5">{item.targetDescription || "No description"}</p>
              </div>
            ))}
            {approved.length === 0 && <p className="text-sm text-green-500 text-center py-4">No approved requests</p>}
          </CardContent>
        </Card>

        {/* Denied */}
        <Card className="border-red-300/60 bg-red-50/50">
          <CardHeader className="pb-2">
            <div className="flex items-center gap-2">
              <X className="h-4 w-4 text-red-600" />
              <CardTitle className="text-sm font-medium text-red-800">Denied</CardTitle>
              <Badge className="ml-auto bg-red-200 text-red-800 border-red-300">{denied.length}</Badge>
            </div>
          </CardHeader>
          <CardContent className="space-y-2">
            {denied.map((item) => (
              <div key={item.id} className="rounded-lg border border-red-200 bg-white p-3">
                <div className="flex items-center justify-between mb-1">
                  <Badge className="bg-red-100 text-red-700 border-red-200 text-xs">
                    {item.requestTypeDisplay || item.requestType || "Request"}
                  </Badge>
                  <span className="text-xs text-red-500">{formatDate(item.createdAt || item.created_at)}</span>
                </div>
                <p className="text-sm font-medium text-red-900">{item.requesterName || item.requestedBy || "Unknown"}</p>
                <p className="text-xs text-red-600 mt-0.5">{item.targetDescription || "No description"}</p>
              </div>
            ))}
            {denied.length === 0 && <p className="text-sm text-red-500 text-center py-4">No denied requests</p>}
          </CardContent>
        </Card>
      </div>

      {/* Full Table View */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Users className="w-5 h-5" />
            All Requests
          </CardTitle>
          <CardDescription>Complete history of all approval requests</CardDescription>
        </CardHeader>
        <CardContent>
          {filtered.length === 0 ? (
            <div className="text-center py-8 text-slate-500">
              <Clock className="w-12 h-12 mx-auto mb-3 opacity-30" />
              <p className="text-sm">No requests found</p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Type</TableHead>
                  <TableHead>Requested By</TableHead>
                  <TableHead>Description</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((item) => (
                  <TableRow key={item.id}>
                    <TableCell>
                      <Badge variant="outline" className="text-xs">
                        {item.requestTypeDisplay || item.requestType || "Request"}
                      </Badge>
                    </TableCell>
                    <TableCell className="font-medium">
                      {item.requesterName || item.requestedBy || "Unknown"}
                    </TableCell>
                    <TableCell className="text-slate-600 text-sm max-w-xs truncate">
                      {item.targetDescription || "—"}
                    </TableCell>
                    <TableCell className="text-slate-500 text-sm">
                      {formatDate(item.createdAt || item.created_at)}
                    </TableCell>
                    <TableCell>
                      {item.status === "pending" && (
                        <Badge className="bg-amber-100 text-amber-700"><Clock className="w-3 h-3 mr-1" />Pending</Badge>
                      )}
                      {item.status === "approved" && (
                        <Badge className="bg-green-100 text-green-700"><Check className="w-3 h-3 mr-1" />Approved</Badge>
                      )}
                      {(item.status === "rejected" || item.status === "denied") && (
                        <Badge className="bg-red-100 text-red-700"><X className="w-3 h-3 mr-1" />Denied</Badge>
                      )}
                    </TableCell>
                    <TableCell>
                      {item.status === "pending" && (
                        <div className="flex gap-2">
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-7 text-green-600 border-green-200 hover:bg-green-50"
                            disabled={actionLoading === item.id}
                            onClick={() => handleApprove(item.id)}
                          >
                            <Check className="w-3 h-3" />
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-7 text-red-600 border-red-200 hover:bg-red-50"
                            disabled={actionLoading === item.id}
                            onClick={() => handleDeny(item.id)}
                          >
                            <X className="w-3 h-3" />
                          </Button>
                        </div>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
