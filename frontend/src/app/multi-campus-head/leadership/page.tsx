"use client";

import { useState, useEffect } from "react";
import { api, endpoints } from "@/lib/api/client";
import {
  Crown,
  Users,
  UserPlus,
  UserMinus,
  UserCheck,
  Search,
  AlertTriangle,
  MoreHorizontal,
  Loader2,
  Building2,
  Shield,
  RefreshCw,
  Ban,
  CheckCircle2,
  AlertCircle,
  Mail,
  Phone,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

interface CampusOwner {
  id: string;
  user_id: string;
  campus_id: string;
  campus_name: string;
  campus_code: string;
  first_name: string;
  last_name: string;
  email: string;
  phone?: string;
  status: "active" | "suspended" | "replaced";
  appointed_at: string;
  suspended_at?: string;
}

interface Campus {
  id: string;
  name: string;
  code: string;
  status: string;
  owner_name?: string;
  owner_email?: string;
}

export default function LeadershipPage() {
  const [owners, setOwners] = useState<CampusOwner[]>([]);
  const [campuses, setCampuses] = useState<Campus[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  // Dialog states
  const [showAssignDialog, setShowAssignDialog] = useState(false);
  const [showSuspendDialog, setShowSuspendDialog] = useState(false);
  const [showReplaceDialog, setShowReplaceDialog] = useState(false);
  const [selectedOwner, setSelectedOwner] = useState<CampusOwner | null>(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [successMsg, setSuccessMsg] = useState("");

  // Form states
  const [assignForm, setAssignForm] = useState({ campus_id: "", email: "", first_name: "", last_name: "", reason: "" });
  const [suspendReason, setSuspendReason] = useState("");
  const [replaceForm, setReplaceForm] = useState({ email: "", first_name: "", last_name: "", reason: "" });

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    setLoading(true);
    setError("");
    try {
      const [campusRes] = await Promise.all([
        api.get<Campus[]>(endpoints.multiCampus.campuses),
      ]);
      setCampuses(Array.isArray(campusRes) ? campusRes : []);

      // Build owners from campus data
      const ownersList: CampusOwner[] = [];
      for (const campus of (Array.isArray(campusRes) ? campusRes : [])) {
        try {
          const ownersRes = await api.get<CampusOwner[]>(endpoints.multiCampus.campusOwners(campus.id));
          if (Array.isArray(ownersRes)) {
            ownersList.push(...ownersRes.map(o => ({ ...o, campus_name: campus.name, campus_code: campus.code })));
          }
        } catch {
          // Campus may not have owners yet
        }
      }
      setOwners(ownersList);
    } catch (err: any) {
      setError(err.message || "Failed to load leadership data");
    } finally {
      setLoading(false);
    }
  };

  const handleAssignOwner = async () => {
    if (!assignForm.campus_id || !assignForm.email) return;
    setActionLoading(true);
    try {
      await api.post(endpoints.multiCampus.assignOwner(assignForm.campus_id), {
        email: assignForm.email,
        first_name: assignForm.first_name,
        last_name: assignForm.last_name,
        reason: assignForm.reason,
      });
      setSuccessMsg("Institute Owner assigned successfully!");
      setShowAssignDialog(false);
      setAssignForm({ campus_id: "", email: "", first_name: "", last_name: "", reason: "" });
      fetchData();
    } catch (err: any) {
      setError(err.message || "Failed to assign owner");
    } finally {
      setActionLoading(false);
    }
  };

  const handleSuspendOwner = async () => {
    if (!selectedOwner || !suspendReason) return;
    setActionLoading(true);
    try {
      await api.post(endpoints.multiCampus.suspendOwner(selectedOwner.campus_id, selectedOwner.user_id), {
        reason: suspendReason,
      });
      setSuccessMsg(`${selectedOwner.first_name} ${selectedOwner.last_name} has been suspended.`);
      setShowSuspendDialog(false);
      setSuspendReason("");
      setSelectedOwner(null);
      fetchData();
    } catch (err: any) {
      setError(err.message || "Failed to suspend owner");
    } finally {
      setActionLoading(false);
    }
  };

  const handleReplaceOwner = async () => {
    if (!selectedOwner || !replaceForm.email) return;
    setActionLoading(true);
    try {
      await api.put(endpoints.multiCampus.replaceOwner(selectedOwner.campus_id, selectedOwner.user_id), {
        new_email: replaceForm.email,
        new_first_name: replaceForm.first_name,
        new_last_name: replaceForm.last_name,
        reason: replaceForm.reason,
      });
      setSuccessMsg(`Owner replaced successfully for ${selectedOwner.campus_name}`);
      setShowReplaceDialog(false);
      setReplaceForm({ email: "", first_name: "", last_name: "", reason: "" });
      setSelectedOwner(null);
      fetchData();
    } catch (err: any) {
      setError(err.message || "Failed to replace owner");
    } finally {
      setActionLoading(false);
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "active":
        return <Badge className="bg-green-100 text-green-700 hover:bg-green-100"><CheckCircle2 className="w-3 h-3 mr-1" />Active</Badge>;
      case "suspended":
        return <Badge className="bg-red-100 text-red-700 hover:bg-red-100"><Ban className="w-3 h-3 mr-1" />Suspended</Badge>;
      case "replaced":
        return <Badge variant="secondary"><RefreshCw className="w-3 h-3 mr-1" />Replaced</Badge>;
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  };

  const filteredOwners = owners.filter((o) => {
    const matchSearch =
      `${o.first_name} ${o.last_name} ${o.email} ${o.campus_name}`.toLowerCase().includes(search.toLowerCase());
    const matchStatus = statusFilter === "all" || o.status === statusFilter;
    return matchSearch && matchStatus;
  });

  const activeCount = owners.filter(o => o.status === "active").length;
  const suspendedCount = owners.filter(o => o.status === "suspended").length;
  const unassignedCampuses = campuses.filter(c => !owners.some(o => o.campus_id === c.id && o.status === "active"));

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-indigo-100 rounded-lg flex items-center justify-center">
            <Crown className="w-6 h-6 text-indigo-600" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Campus Leadership</h1>
            <p className="text-sm text-slate-500">Appoint, replace, and manage Institute Owners across campuses</p>
          </div>
        </div>
        <Button onClick={() => setShowAssignDialog(true)} className="bg-indigo-600 hover:bg-indigo-700">
          <UserPlus className="w-4 h-4 mr-2" />
          Assign Owner
        </Button>
      </div>

      {/* Success / Error Messages */}
      {successMsg && (
        <div className="flex items-center gap-2 bg-green-50 border border-green-200 text-green-800 px-4 py-3 rounded-lg text-sm">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          {successMsg}
          <button onClick={() => setSuccessMsg("")} className="ml-auto text-green-600 hover:text-green-800">✕</button>
        </div>
      )}
      {error && (
        <div className="flex items-center gap-2 bg-red-50 border border-red-200 text-red-800 px-4 py-3 rounded-lg text-sm">
          <AlertCircle className="w-4 h-4 shrink-0" />
          {error}
          <button onClick={() => setError("")} className="ml-auto text-red-600 hover:text-red-800">✕</button>
        </div>
      )}

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card className="bg-gradient-to-br from-blue-50 to-indigo-50 border-blue-200">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-blue-800">Total Campuses</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-blue-900">{campuses.length}</div>
          </CardContent>
        </Card>
        <Card className="bg-gradient-to-br from-green-50 to-emerald-50 border-green-200">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-green-800">Active Owners</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-900">{activeCount}</div>
          </CardContent>
        </Card>
        <Card className="bg-gradient-to-br from-red-50 to-rose-50 border-red-200">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-red-800">Suspended</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-red-900">{suspendedCount}</div>
          </CardContent>
        </Card>
        <Card className="bg-gradient-to-br from-amber-50 to-orange-50 border-amber-200">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-amber-800">Unassigned Campuses</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-amber-900">{unassignedCampuses.length}</div>
          </CardContent>
        </Card>
      </div>

      {/* Unassigned Campuses Alert */}
      {unassignedCampuses.length > 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-lg p-4">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-semibold text-amber-900">Campuses Without Active Leadership</p>
              <p className="text-xs text-amber-700 mt-0.5">
                The following campuses need an Institute Owner assigned:{" "}
                {unassignedCampuses.map(c => c.name).join(", ")}
              </p>
              <Button size="sm" variant="outline" className="mt-2 border-amber-300 text-amber-800 hover:bg-amber-100"
                onClick={() => setShowAssignDialog(true)}>
                <UserPlus className="w-3 h-3 mr-1" />Assign Now
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Filters */}
      <Card>
        <CardContent className="pt-6">
          <div className="flex flex-col md:flex-row gap-4">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <Input
                placeholder="Search by name, email, or campus..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-10"
              />
            </div>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-[180px]">
                <SelectValue placeholder="Filter by status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Statuses</SelectItem>
                <SelectItem value="active">Active</SelectItem>
                <SelectItem value="suspended">Suspended</SelectItem>
                <SelectItem value="replaced">Replaced</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Owners Table */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Users className="w-5 h-5" />
            Campus Institute Owners
          </CardTitle>
          <CardDescription>
            Manage the leadership team responsible for each campus
          </CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="w-6 h-6 animate-spin text-indigo-600" />
            </div>
          ) : filteredOwners.length === 0 ? (
            <div className="text-center py-12 text-slate-500">
              <Users className="w-10 h-10 mx-auto mb-3 text-slate-300" />
              <p className="font-medium">No owners found</p>
              <p className="text-sm mt-1">Assign Institute Owners to your campuses to get started.</p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Owner</TableHead>
                  <TableHead>Campus</TableHead>
                  <TableHead>Contact</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Appointed</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredOwners.map((owner) => (
                  <TableRow key={owner.id}>
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <Avatar className="w-9 h-9">
                          <AvatarFallback className="bg-indigo-100 text-indigo-700 text-xs font-semibold">
                            {owner.first_name[0]}{owner.last_name[0]}
                          </AvatarFallback>
                        </Avatar>
                        <div>
                          <p className="font-medium text-slate-900">{owner.first_name} {owner.last_name}</p>
                          <p className="text-xs text-slate-500">Institute Owner</p>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <Building2 className="w-4 h-4 text-slate-400" />
                        <div>
                          <p className="font-medium">{owner.campus_name}</p>
                          <p className="text-xs text-slate-500">{owner.campus_code}</p>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="space-y-1">
                        <p className="text-sm flex items-center gap-1">
                          <Mail className="w-3 h-3 text-slate-400" />
                          {owner.email}
                        </p>
                        {owner.phone && (
                          <p className="text-xs text-slate-500 flex items-center gap-1">
                            <Phone className="w-3 h-3 text-slate-400" />
                            {owner.phone}
                          </p>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>{getStatusBadge(owner.status)}</TableCell>
                    <TableCell>
                      <p className="text-sm">{new Date(owner.appointed_at).toLocaleDateString()}</p>
                      {owner.suspended_at && (
                        <p className="text-xs text-red-500">
                          Suspended: {new Date(owner.suspended_at).toLocaleDateString()}
                        </p>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="sm">
                            <MoreHorizontal className="w-4 h-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          {owner.status === "active" && (
                            <>
                              <DropdownMenuItem onClick={() => {
                                setSelectedOwner(owner);
                                setShowReplaceDialog(true);
                              }}>
                                <RefreshCw className="w-4 h-4 mr-2" />
                                Replace Owner
                              </DropdownMenuItem>
                              <DropdownMenuSeparator />
                              <DropdownMenuItem
                                className="text-red-600 focus:text-red-600 focus:bg-red-50"
                                onClick={() => {
                                  setSelectedOwner(owner);
                                  setShowSuspendDialog(true);
                                }}
                              >
                                <Ban className="w-4 h-4 mr-2" />
                                Suspend Owner
                              </DropdownMenuItem>
                            </>
                          )}
                          {owner.status === "suspended" && (
                            <DropdownMenuItem onClick={() => {
                              setSelectedOwner(owner);
                              setShowReplaceDialog(true);
                            }}>
                              <UserCheck className="w-4 h-4 mr-2" />
                              Assign New Owner
                            </DropdownMenuItem>
                          )}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Assign Owner Dialog */}
      <Dialog open={showAssignDialog} onOpenChange={setShowAssignDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <UserPlus className="w-5 h-5 text-indigo-600" />
              Assign Institute Owner
            </DialogTitle>
            <DialogDescription>
              Appoint a new Institute Owner to manage a campus. They will have full authority over the campus operations.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <label className="text-sm font-medium">Campus</label>
              <Select value={assignForm.campus_id} onValueChange={(v) => setAssignForm({ ...assignForm, campus_id: v })}>
                <SelectTrigger>
                  <SelectValue placeholder="Select campus" />
                </SelectTrigger>
                <SelectContent>
                  {campuses.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.name} ({c.code})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <label className="text-sm font-medium">First Name</label>
                <Input value={assignForm.first_name} onChange={(e) => setAssignForm({ ...assignForm, first_name: e.target.value })}
                  placeholder="First name" />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">Last Name</label>
                <Input value={assignForm.last_name} onChange={(e) => setAssignForm({ ...assignForm, last_name: e.target.value })}
                  placeholder="Last name" />
              </div>
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium">Email Address</label>
              <Input type="email" value={assignForm.email} onChange={(e) => setAssignForm({ ...assignForm, email: e.target.value })}
                placeholder="owner@campus.edu" />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium">Reason for Appointment</label>
              <Textarea value={assignForm.reason} onChange={(e) => setAssignForm({ ...assignForm, reason: e.target.value })}
                placeholder="Describe why this person is being appointed..." rows={3} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowAssignDialog(false)}>Cancel</Button>
            <Button onClick={handleAssignOwner} disabled={actionLoading || !assignForm.campus_id || !assignForm.email}
              className="bg-indigo-600 hover:bg-indigo-700">
              {actionLoading ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <UserPlus className="w-4 h-4 mr-2" />}
              Assign Owner
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Suspend Owner Dialog */}
      <Dialog open={showSuspendDialog} onOpenChange={setShowSuspendDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-red-600">
              <Ban className="w-5 h-5" />
              Suspend Institute Owner
            </DialogTitle>
            <DialogDescription>
              This will immediately revoke {selectedOwner?.first_name} {selectedOwner?.last_name}&apos;s access to{" "}
              {selectedOwner?.campus_name}. All administrative functions will be locked until a new owner is assigned.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="bg-red-50 border border-red-200 rounded-lg p-3">
              <div className="flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-red-500 mt-0.5" />
                <div className="text-sm text-red-800">
                  <p className="font-medium">Warning: This action is immediate</p>
                  <p className="text-xs mt-0.5">The owner will lose all access immediately. Campus operations requiring owner approval will be paused.</p>
                </div>
              </div>
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium">Reason for Suspension <span className="text-red-500">*</span></label>
              <Textarea value={suspendReason} onChange={(e) => setSuspendReason(e.target.value)}
                placeholder="Provide a detailed reason for suspending this owner..." rows={4} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setShowSuspendDialog(false); setSuspendReason(""); setSelectedOwner(null); }}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={handleSuspendOwner} disabled={actionLoading || !suspendReason}>
              {actionLoading ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <Ban className="w-4 h-4 mr-2" />}
              Suspend Owner
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Replace Owner Dialog */}
      <Dialog open={showReplaceDialog} onOpenChange={setShowReplaceDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <RefreshCw className="w-5 h-5 text-indigo-600" />
              Replace Institute Owner
            </DialogTitle>
            <DialogDescription>
              Replace {selectedOwner?.first_name} {selectedOwner?.last_name} as the owner of{" "}
              {selectedOwner?.campus_name}. The current owner&apos;s access will be revoked.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
              <p className="text-sm text-blue-800">
                <span className="font-medium">Current Owner:</span> {selectedOwner?.first_name} {selectedOwner?.last_name} ({selectedOwner?.email})
              </p>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <label className="text-sm font-medium">New Owner First Name</label>
                <Input value={replaceForm.first_name} onChange={(e) => setReplaceForm({ ...replaceForm, first_name: e.target.value })}
                  placeholder="First name" />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">New Owner Last Name</label>
                <Input value={replaceForm.last_name} onChange={(e) => setReplaceForm({ ...replaceForm, last_name: e.target.value })}
                  placeholder="Last name" />
              </div>
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium">New Owner Email <span className="text-red-500">*</span></label>
              <Input type="email" value={replaceForm.email} onChange={(e) => setReplaceForm({ ...replaceForm, email: e.target.value })}
                placeholder="newowner@campus.edu" />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium">Reason for Replacement</label>
              <Textarea value={replaceForm.reason} onChange={(e) => setReplaceForm({ ...replaceForm, reason: e.target.value })}
                placeholder="Describe why this replacement is necessary..." rows={3} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setShowReplaceDialog(false); setReplaceForm({ email: "", first_name: "", last_name: "", reason: "" }); setSelectedOwner(null); }}>
              Cancel
            </Button>
            <Button onClick={handleReplaceOwner} disabled={actionLoading || !replaceForm.email}
              className="bg-indigo-600 hover:bg-indigo-700">
              {actionLoading ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <RefreshCw className="w-4 h-4 mr-2" />}
              Replace Owner
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
