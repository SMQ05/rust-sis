"use client";

import { useState, useEffect } from "react";
import { api, endpoints } from "@/lib/api/client";
import {
  GraduationCap,
  Search,
  Users,
  TrendingUp,
  TrendingDown,
  AlertCircle,
  Loader2,
  MoreHorizontal,
  UserCheck,
  UserX,
  Shield,
  Eye,
  RefreshCw,
  Download,
  Filter,
  ChevronDown,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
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
import { Progress } from "@/components/ui/progress";

interface Student {
  id: string;
  first_name: string;
  last_name: string;
  email?: string;
  admission_number: string;
  class_name: string;
  section?: string;
  status: "active" | "inactive" | "transferred" | "graduated" | "dropped";
  enrollment_date: string;
  date_of_birth?: string;
  gender?: string;
  guardian_name?: string;
  guardian_phone?: string;
  created_at?: string;
  updated_at?: string;
}

interface StudentStats {
  total: number;
  active: number;
  inactive: number;
  graduated: number;
  retention_rate: number;
  avg_attendance: number;
  avg_grade: number;
}

export default function InstituteOwnerStudentsPage() {
  const [students, setStudents] = useState<Student[]>([]);
  const [stats, setStats] = useState<StudentStats>({
    total: 0, active: 0, inactive: 0, graduated: 0,
    retention_rate: 0, avg_attendance: 0, avg_grade: 0,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [classFilter, setClassFilter] = useState("all");

  const [exporting, setExporting] = useState(false);
  const [exportMsg, setExportMsg] = useState("");

  // Action dialog
  const [selectedStudent, setSelectedStudent] = useState<Student | null>(null);
  const [actionType, setActionType] = useState<"status" | "reinstate" | "override" | null>(null);
  const [actionReason, setActionReason] = useState("");
  const [newStatus, setNewStatus] = useState("");
  const [actionLoading, setActionLoading] = useState(false);
  const [successMsg, setSuccessMsg] = useState("");

  useEffect(() => {
    fetchStudents();
  }, []);

  const fetchStudents = async () => {
    setLoading(true);
    setError("");
    try {
      const res = await api.get<any>(endpoints.instituteOwner.students.list);
      const rawData = Array.isArray(res) ? res : (res?.data || res?.items || []);
      // Map API response fields to frontend Student interface
      const data: Student[] = rawData.map((s: any) => ({
        id: s.id,
        first_name: s.first_name || "",
        last_name: s.last_name || "",
        email: s.email || "",
        admission_number: s.admission_number || "N/A",
        class_name: s.class_name || s.class || "Unassigned",
        section: s.section || "",
        status: s.status || "active",
        // Use enrollment_date if available, fall back to created_at
        enrollment_date: s.enrollment_date || s.created_at || "",
        date_of_birth: s.date_of_birth || "",
        gender: s.gender || "",
        guardian_name: s.guardian_name || "",
        guardian_phone: s.guardian_phone || "",
        created_at: s.created_at || "",
        updated_at: s.updated_at || "",
      }));
      setStudents(data);
      // Compute stats
      const active = data.filter((s) => s.status === "active").length;
      const inactive = data.filter((s) => s.status === "inactive").length;
      const graduated = data.filter((s) => s.status === "graduated").length;
      setStats({
        total: data.length,
        active,
        inactive,
        graduated,
        retention_rate: data.length > 0 ? Math.round((active / data.length) * 100) : 0,
        avg_attendance: 0,
        avg_grade: 0,
      });
    } catch (err: any) {
      setError(err.message || "Failed to load students");
    } finally {
      setLoading(false);
    }
  };

  const handleStatusChange = async () => {
    if (!selectedStudent || !newStatus || !actionReason) return;
    setActionLoading(true);
    try {
      await api.put(endpoints.instituteOwner.students.status(selectedStudent.id), {
        status: newStatus, reason: actionReason,
      });
      setSuccessMsg(`Student status updated to ${newStatus}`);
      setActionType(null);
      setSelectedStudent(null);
      setActionReason("");
      setNewStatus("");
      fetchStudents();
    } catch (err: any) {
      setError(err.message || "Failed to update student status");
    } finally {
      setActionLoading(false);
    }
  };

  const handleReinstate = async () => {
    if (!selectedStudent || !actionReason) return;
    setActionLoading(true);
    try {
      await api.post(endpoints.instituteOwner.students.reinstate(selectedStudent.id), {
        reason: actionReason,
      });
      setSuccessMsg(`${selectedStudent.first_name} ${selectedStudent.last_name} has been reinstated`);
      setActionType(null);
      setSelectedStudent(null);
      setActionReason("");
      fetchStudents();
    } catch (err: any) {
      setError(err.message || "Failed to reinstate student");
    } finally {
      setActionLoading(false);
    }
  };

  const handleOverrideDisciplinary = async () => {
    if (!selectedStudent || !actionReason) return;
    setActionLoading(true);
    try {
      await api.post(endpoints.instituteOwner.students.overrideDisciplinary(selectedStudent.id), {
        action: "override", reason: actionReason,
      });
      setSuccessMsg(`Disciplinary action overridden for ${selectedStudent.first_name} ${selectedStudent.last_name}`);
      setActionType(null);
      setSelectedStudent(null);
      setActionReason("");
      fetchStudents();
    } catch (err: any) {
      setError(err.message || "Failed to override disciplinary action");
    } finally {
      setActionLoading(false);
    }
  };

  const handleExport = async () => {
    setExporting(true);
    setExportMsg("");
    try {
      // Client-side CSV export from loaded data
      const csvRows: string[] = [];
      // Header
      csvRows.push([
        "Name",
        "Admission #",
        "Class",
        "Section",
        "Status",
        "Gender",
        "Date of Birth",
        "Guardian",
        "Guardian Phone",
        "Enrolled Date",
        "Email",
      ].map(h => `"${h}"`).join(","));
      // Data rows
      for (const s of filteredStudents) {
        const enrollDate = s.enrollment_date ? new Date(s.enrollment_date).toLocaleDateString() : "";
        const dob = s.date_of_birth ? new Date(s.date_of_birth).toLocaleDateString() : "";
        csvRows.push([
          `${s.first_name} ${s.last_name}`,
          s.admission_number,
          s.class_name,
          s.section || "",
          s.status,
          s.gender || "",
          dob,
          s.guardian_name || "",
          s.guardian_phone || "",
          enrollDate,
          s.email || "",
        ].map(v => `"${(v || "").replace(/"/g, '""')}"`).join(","));
      }
      const csvContent = csvRows.join("\n");
      const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `students_export_${new Date().toISOString().split("T")[0]}.csv`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      setExportMsg(`Export complete. ${filteredStudents.length} student(s) exported.`);
    } catch (err: any) {
      setExportMsg("Export failed: " + (err?.message || "Unknown error"));
    } finally {
      setExporting(false);
      setTimeout(() => setExportMsg(""), 5000);
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "active":
        return <Badge className="bg-green-100 text-green-700 hover:bg-green-100">Active</Badge>;
      case "inactive":
        return <Badge className="bg-red-100 text-red-700 hover:bg-red-100">Inactive</Badge>;
      case "transferred":
        return <Badge className="bg-amber-100 text-amber-700 hover:bg-amber-100">Transferred</Badge>;
      case "graduated":
        return <Badge className="bg-blue-100 text-blue-700 hover:bg-blue-100">Graduated</Badge>;
      case "dropped":
        return <Badge variant="secondary">Dropped</Badge>;
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  };

  const classes = [...new Set(students.map(s => s.class_name).filter(Boolean))].sort();

  const filteredStudents = students.filter((s) => {
    const matchSearch = `${s.first_name} ${s.last_name} ${s.admission_number} ${s.class_name || ""}`
      .toLowerCase().includes(search.toLowerCase());
    const matchStatus = statusFilter === "all" || s.status === statusFilter;
    const matchClass = classFilter === "all" || s.class_name === classFilter;
    return matchSearch && matchStatus && matchClass;
  });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-amber-100 rounded-lg flex items-center justify-center">
            <GraduationCap className="w-6 h-6 text-amber-600" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Student Insights</h1>
            <p className="text-sm text-slate-500">Monitor enrollment, status changes, and disciplinary actions</p>
          </div>
        </div>
        <Button variant="outline" className="flex items-center gap-2" onClick={handleExport} disabled={exporting}>
          {exporting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
          {exporting ? "Exporting…" : "Export Data"}
        </Button>
      </div>

      {/* Messages */}
      {successMsg && (
        <div className="flex items-center gap-2 bg-green-50 border border-green-200 text-green-800 px-4 py-3 rounded-lg text-sm">
          <UserCheck className="w-4 h-4 shrink-0" />
          {successMsg}
          <button onClick={() => setSuccessMsg("")} className="ml-auto text-green-600 hover:text-green-800">✕</button>
        </div>
      )}
      {exportMsg && (
        <div className={`flex items-center gap-2 px-4 py-3 rounded-lg text-sm border ${exportMsg.startsWith("Export failed") ? "bg-red-50 border-red-200 text-red-800" : "bg-blue-50 border-blue-200 text-blue-800"}`}>
          <Download className="w-4 h-4 shrink-0" />
          {exportMsg}
          <button onClick={() => setExportMsg("")} className="ml-auto text-blue-600 hover:text-blue-800">✕</button>
        </div>
      )}
      {error && (
        <div className="flex items-center gap-2 bg-red-50 border border-red-200 text-red-800 px-4 py-3 rounded-lg text-sm">
          <AlertCircle className="w-4 h-4 shrink-0" />
          {error}
          <button onClick={() => setError("")} className="ml-auto text-red-600 hover:text-red-800">✕</button>
        </div>
      )}

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="bg-gradient-to-br from-blue-50 to-indigo-50 border-blue-200">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-blue-800 flex items-center gap-1.5">
              <Users className="w-4 h-4" />Total Students
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-blue-900">{stats.total}</div>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-green-50 to-emerald-50 border-green-200">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-green-800 flex items-center gap-1.5">
              <UserCheck className="w-4 h-4" />Active Enrolled
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-900">{stats.active}</div>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-amber-50 to-orange-50 border-amber-200">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-amber-800 flex items-center gap-1.5">
              <TrendingUp className="w-4 h-4" />Retention Rate
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-amber-900">{stats.retention_rate}%</div>
            <Progress value={stats.retention_rate} className="h-1.5 mt-2" />
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-purple-50 to-pink-50 border-purple-200">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-purple-800 flex items-center gap-1.5">
              <GraduationCap className="w-4 h-4" />Avg. Attendance
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-purple-900">{stats.avg_attendance}%</div>
            <Progress value={stats.avg_attendance} className="h-1.5 mt-2" />
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="pt-6">
          <div className="flex flex-col md:flex-row gap-4">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <Input
                placeholder="Search by name, admission number, or class..."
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
                <SelectItem value="inactive">Inactive</SelectItem>
                <SelectItem value="transferred">Transferred</SelectItem>
                <SelectItem value="graduated">Graduated</SelectItem>
                <SelectItem value="dropped">Dropped</SelectItem>
              </SelectContent>
            </Select>
            <Select value={classFilter} onValueChange={setClassFilter}>
              <SelectTrigger className="w-[180px]">
                <SelectValue placeholder="Filter by class" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Classes</SelectItem>
                {classes.map((cls) => (
                  <SelectItem key={cls} value={cls}>{cls}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Students Table */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <GraduationCap className="w-5 h-5" />
                Student Records
              </CardTitle>
              <CardDescription className="mt-1">
                {filteredStudents.length} student{filteredStudents.length !== 1 ? "s" : ""} found
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="w-6 h-6 animate-spin text-amber-600" />
            </div>
          ) : filteredStudents.length === 0 ? (
            <div className="text-center py-12 text-slate-500">
              <GraduationCap className="w-10 h-10 mx-auto mb-3 text-slate-300" />
              <p className="font-medium">No students found</p>
              <p className="text-sm mt-1">Try adjusting your search or filters.</p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Student</TableHead>
                  <TableHead>Admission #</TableHead>
                  <TableHead>Class</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Guardian</TableHead>
                  <TableHead>Enrolled</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredStudents.map((student) => (
                  <TableRow key={student.id}>
                    <TableCell>
                      <p className="font-medium text-slate-900">{student.first_name} {student.last_name}</p>
                      {student.email && <p className="text-xs text-slate-500">{student.email}</p>}
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline" className="font-mono text-xs">{student.admission_number}</Badge>
                    </TableCell>
                    <TableCell>
                      <p className="text-sm">{student.class_name}</p>
                      {student.section && <p className="text-xs text-slate-500">Section {student.section}</p>}
                    </TableCell>
                    <TableCell>{getStatusBadge(student.status)}</TableCell>
                    <TableCell>
                      {student.guardian_name ? (
                        <div>
                          <p className="text-sm">{student.guardian_name}</p>
                          {student.guardian_phone && <p className="text-xs text-slate-500">{student.guardian_phone}</p>}
                        </div>
                      ) : (
                        <span className="text-xs text-slate-400">—</span>
                      )}
                    </TableCell>
                    <TableCell>
                      <p className="text-sm">
                        {student.enrollment_date
                          ? new Date(student.enrollment_date).toLocaleDateString()
                          : "—"}
                      </p>
                    </TableCell>
                    <TableCell className="text-right">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="sm">
                            <MoreHorizontal className="w-4 h-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onClick={() => {
                            setSelectedStudent(student);
                            setActionType("status");
                            setNewStatus("");
                          }}>
                            <Eye className="w-4 h-4 mr-2" />
                            Change Status
                          </DropdownMenuItem>
                          {(student.status === "inactive" || student.status === "dropped") && (
                            <>
                              <DropdownMenuSeparator />
                              <DropdownMenuItem onClick={() => {
                                setSelectedStudent(student);
                                setActionType("reinstate");
                              }}>
                                <RefreshCw className="w-4 h-4 mr-2" />
                                Reinstate Student
                              </DropdownMenuItem>
                            </>
                          )}
                          <DropdownMenuSeparator />
                          <DropdownMenuItem onClick={() => {
                            setSelectedStudent(student);
                            setActionType("override");
                          }}>
                            <Shield className="w-4 h-4 mr-2" />
                            Override Disciplinary
                          </DropdownMenuItem>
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

      {/* Status Change Dialog */}
      <Dialog open={actionType === "status"} onOpenChange={() => { setActionType(null); setSelectedStudent(null); setActionReason(""); setNewStatus(""); }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Change Student Status</DialogTitle>
            <DialogDescription>
              Update the status for {selectedStudent?.first_name} {selectedStudent?.last_name} ({selectedStudent?.admission_number})
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <label className="text-sm font-medium">Current Status</label>
              <div>{selectedStudent && getStatusBadge(selectedStudent.status)}</div>
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium">New Status</label>
              <Select value={newStatus} onValueChange={setNewStatus}>
                <SelectTrigger>
                  <SelectValue placeholder="Select new status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="active">Active</SelectItem>
                  <SelectItem value="inactive">Inactive</SelectItem>
                  <SelectItem value="transferred">Transferred</SelectItem>
                  <SelectItem value="dropped">Dropped</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium">Reason <span className="text-red-500">*</span></label>
              <Textarea value={actionReason} onChange={(e) => setActionReason(e.target.value)}
                placeholder="Provide a detailed reason for this status change..." rows={3} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setActionType(null); setSelectedStudent(null); }}>Cancel</Button>
            <Button onClick={handleStatusChange} disabled={actionLoading || !newStatus || !actionReason}
              className="bg-amber-600 hover:bg-amber-700">
              {actionLoading ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
              Update Status
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Reinstate Dialog */}
      <Dialog open={actionType === "reinstate"} onOpenChange={() => { setActionType(null); setSelectedStudent(null); setActionReason(""); }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <RefreshCw className="w-5 h-5 text-green-600" />
              Reinstate Student
            </DialogTitle>
            <DialogDescription>
              Reinstate {selectedStudent?.first_name} {selectedStudent?.last_name} back to active status.
              This will restore their access to all academic resources.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <label className="text-sm font-medium">Reason for Reinstatement <span className="text-red-500">*</span></label>
              <Textarea value={actionReason} onChange={(e) => setActionReason(e.target.value)}
                placeholder="Explain why this student is being reinstated..." rows={4} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setActionType(null); setSelectedStudent(null); }}>Cancel</Button>
            <Button onClick={handleReinstate} disabled={actionLoading || !actionReason}
              className="bg-green-600 hover:bg-green-700">
              {actionLoading ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <RefreshCw className="w-4 h-4 mr-2" />}
              Reinstate Student
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Override Disciplinary Dialog */}
      <Dialog open={actionType === "override"} onOpenChange={() => { setActionType(null); setSelectedStudent(null); setActionReason(""); }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Shield className="w-5 h-5 text-amber-600" />
              Override Disciplinary Action
            </DialogTitle>
            <DialogDescription>
              As Institute Owner, you can override any disciplinary action taken against{" "}
              {selectedStudent?.first_name} {selectedStudent?.last_name}. This action is logged in the audit trail.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="bg-amber-50 border border-amber-200 rounded-lg p-3">
              <div className="flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-amber-600 mt-0.5" />
                <p className="text-sm text-amber-800">
                  This override uses your Ultimate Authority privilege. It will be recorded in the audit log and cannot be undone without a new disciplinary process.
                </p>
              </div>
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium">Override Reason <span className="text-red-500">*</span></label>
              <Textarea value={actionReason} onChange={(e) => setActionReason(e.target.value)}
                placeholder="Provide justification for overriding this disciplinary action..." rows={4} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setActionType(null); setSelectedStudent(null); }}>Cancel</Button>
            <Button onClick={handleOverrideDisciplinary} disabled={actionLoading || !actionReason}
              className="bg-amber-600 hover:bg-amber-700">
              {actionLoading ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <Shield className="w-4 h-4 mr-2" />}
              Override Action
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
