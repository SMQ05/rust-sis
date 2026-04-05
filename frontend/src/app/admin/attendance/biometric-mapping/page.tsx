"use client";

import { useEffect, useState } from "react";
import {
  Fingerprint,
  Plus,
  Trash2,
  RefreshCw,
  AlertTriangle,
  X,
  Save,
  Search,
  User,
  Users,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";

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
  if (res.status === 204) return null;
  return res.json();
}

interface Mapping {
  id: string;
  machine_user_id: string;
  person_type: "student" | "staff";
  student_id: string | null;
  staff_id: string | null;
  student_name: string | null;
  staff_name: string | null;
  enrolled_device_id: string | null;
  is_active: boolean;
  enrolled_at: string;
}

interface Device {
  id: string;
  serial_number: string;
  device_alias: string | null;
}

interface Person {
  id: string;
  name: string;
  type: "student" | "staff";
  class_name?: string;
  department?: string;
}

const emptyForm = {
  machine_user_id: "",
  person_type: "student" as "student" | "staff",
  person_id: "",
  enrolled_device_id: "",
};

export default function BiometricMappingPage() {
  const [mappings, setMappings] = useState<Mapping[]>([]);
  const [devices, setDevices] = useState<Device[]>([]);
  const [students, setStudents] = useState<Person[]>([]);
  const [staff, setStaff] = useState<Person[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ ...emptyForm });
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [filterTab, setFilterTab] = useState<"all" | "student" | "staff">("all");
  const [search, setSearch] = useState("");

  useEffect(() => {
    fetchAll();
  }, []);

  async function fetchAll() {
    setLoading(true);
    try {
      const [mappingsRes, devicesRes, studentsRes, staffRes] = await Promise.all([
        apiFetch("/attendance/biometric-mappings?per_page=200"),
        apiFetch("/attendance/devices"),
        apiFetch("/students?per_page=500").catch(() => ({ data: [] })),
        apiFetch("/staff?per_page=500").catch(() => ({ data: [] })),
      ]);
      setMappings(mappingsRes.data || []);
      setDevices(devicesRes.data || []);

      const studentList = (studentsRes.data || studentsRes || []).map((s: any) => ({
        id: s.id,
        name: `${s.first_name} ${s.last_name}`,
        type: "student" as const,
        class_name: s.class_name,
      }));
      const staffList = (staffRes.data || staffRes || []).map((s: any) => ({
        id: s.id,
        name: `${s.first_name} ${s.last_name}`,
        type: "staff" as const,
        department: s.department,
      }));
      setStudents(studentList);
      setStaff(staffList);
    } catch {
      setError("Failed to load data");
    } finally {
      setLoading(false);
    }
  }

  async function saveMapping() {
    if (!form.machine_user_id || !form.person_id) {
      setError("Machine User ID and Person are required.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const body: any = {
        machine_user_id: form.machine_user_id.trim(),
        person_type: form.person_type,
        enrolled_device_id: form.enrolled_device_id || null,
      };
      if (form.person_type === "student") body.student_id = form.person_id;
      else body.staff_id = form.person_id;

      await apiFetch("/attendance/biometric-mappings", {
        method: "POST",
        body: JSON.stringify(body),
      });
      setSuccess("Mapping saved successfully.");
      setShowForm(false);
      fetchAll();
    } catch {
      setError("Failed to save mapping. ID may already be in use.");
    } finally {
      setSaving(false);
    }
  }

  async function deleteMapping(id: string) {
    if (!confirm("Remove this biometric mapping?")) return;
    setDeletingId(id);
    try {
      await apiFetch(`/attendance/biometric-mappings/${id}`, { method: "DELETE" });
      setMappings((prev) => prev.filter((m) => m.id !== id));
      setSuccess("Mapping removed.");
    } catch {
      setError("Failed to remove mapping.");
    } finally {
      setDeletingId(null);
    }
  }

  const filteredMappings = mappings.filter((m) => {
    const name = (m.student_name || m.staff_name || "").toLowerCase();
    const id = m.machine_user_id.toLowerCase();
    const matchesSearch = !search || name.includes(search.toLowerCase()) || id.includes(search.toLowerCase());
    const matchesTab = filterTab === "all" || m.person_type === filterTab;
    return matchesSearch && matchesTab;
  });

  const personOptions = form.person_type === "student" ? students : staff;

  return (
    <div className="p-6 space-y-6 max-w-5xl mx-auto">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Biometric ID Mapping</h1>
          <p className="text-sm text-gray-500 mt-1">
            Link the ZKTeco machine's numeric User ID to a student or staff profile.
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={fetchAll}>
            <RefreshCw className="h-4 w-4" />
          </Button>
          <Button onClick={() => { setForm({ ...emptyForm }); setShowForm(true); }} className="gap-2">
            <Plus className="h-4 w-4" /> Add Mapping
          </Button>
        </div>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertTriangle className="h-4 w-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
      {success && (
        <Alert className="border-green-200 bg-green-50">
          <AlertDescription className="text-green-800">{success}</AlertDescription>
        </Alert>
      )}

      {/* How it works */}
      <Card className="border-purple-100 bg-purple-50">
        <CardContent className="py-4">
          <div className="flex gap-3">
            <Fingerprint className="h-5 w-5 text-purple-600 shrink-0 mt-0.5" />
            <div className="text-sm text-purple-900">
              <strong>How it works:</strong> When a student enrolls on the ZKTeco machine, the device
              assigns them a short numeric ID (e.g. <code className="bg-purple-100 px-1 rounded">101</code>
              ). Enter that ID here and select the matching student. The system will resolve punches
              from <em>Machine ID 101</em> → <em>Ali Khan</em> automatically.
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Add Form */}
      {showForm && (
        <Card className="border-2 border-purple-200">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="text-base">New Biometric Mapping</CardTitle>
              <Button variant="ghost" size="sm" onClick={() => setShowForm(false)}>
                <X className="h-4 w-4" />
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="machine_id">Machine User ID *</Label>
                <Input
                  id="machine_id"
                  placeholder="e.g. 101, 205"
                  value={form.machine_user_id}
                  onChange={(e) => setForm({ ...form, machine_user_id: e.target.value })}
                />
                <p className="text-xs text-gray-500">The numeric ID assigned by the ZKTeco device during enrollment.</p>
              </div>
              <div className="space-y-2">
                <Label>Person Type *</Label>
                <Select
                  value={form.person_type}
                  onValueChange={(v: any) => setForm({ ...form, person_type: v, person_id: "" })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="student">Student</SelectItem>
                    <SelectItem value="staff">Staff / Teacher</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2 sm:col-span-2">
                <Label>Select {form.person_type === "student" ? "Student" : "Staff Member"} *</Label>
                <Select
                  value={form.person_id}
                  onValueChange={(v) => setForm({ ...form, person_id: v })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder={`Search ${form.person_type}...`} />
                  </SelectTrigger>
                  <SelectContent className="max-h-64">
                    {personOptions.map((p) => (
                      <SelectItem key={p.id} value={p.id}>
                        {p.name}
                        {p.class_name && ` · ${p.class_name}`}
                        {p.department && ` · ${p.department}`}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2 sm:col-span-2">
                <Label>Device (optional)</Label>
                <Select
                  value={form.enrolled_device_id}
                  onValueChange={(v) => setForm({ ...form, enrolled_device_id: v })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select device..." />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="">None</SelectItem>
                    {devices.map((d) => (
                      <SelectItem key={d.id} value={d.id}>
                        {d.device_alias || d.serial_number}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="flex gap-3 mt-6">
              <Button onClick={saveMapping} disabled={saving} className="gap-2">
                {saving ? <RefreshCw className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                Save Mapping
              </Button>
              <Button variant="outline" onClick={() => setShowForm(false)}>Cancel</Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
          <Input
            className="pl-9"
            placeholder="Search by name or machine ID..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <Tabs value={filterTab} onValueChange={(v: any) => setFilterTab(v)}>
          <TabsList>
            <TabsTrigger value="all">All ({mappings.length})</TabsTrigger>
            <TabsTrigger value="student">
              <User className="h-3.5 w-3.5 mr-1" />Students ({mappings.filter((m) => m.person_type === "student").length})
            </TabsTrigger>
            <TabsTrigger value="staff">
              <Users className="h-3.5 w-3.5 mr-1" />Staff ({mappings.filter((m) => m.person_type === "staff").length})
            </TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      {/* Mappings Table */}
      {loading ? (
        <div className="flex justify-center py-12">
          <RefreshCw className="h-8 w-8 animate-spin text-purple-600" />
        </div>
      ) : filteredMappings.length === 0 ? (
        <Card>
          <CardContent className="py-16 text-center">
            <Fingerprint className="h-12 w-12 text-gray-300 mx-auto mb-4" />
            <h3 className="text-lg font-semibold text-gray-600 mb-2">No mappings found</h3>
            <p className="text-sm text-gray-400 mb-4">
              Enroll students/staff on the ZKTeco machine then link their device ID here.
            </p>
            <Button onClick={() => { setForm({ ...emptyForm }); setShowForm(true); }} className="gap-2">
              <Plus className="h-4 w-4" /> Add First Mapping
            </Button>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b bg-gray-50">
                    <th className="text-left p-3 font-medium text-gray-600">Machine ID</th>
                    <th className="text-left p-3 font-medium text-gray-600">Name</th>
                    <th className="text-left p-3 font-medium text-gray-600">Type</th>
                    <th className="text-left p-3 font-medium text-gray-600">Status</th>
                    <th className="text-left p-3 font-medium text-gray-600">Enrolled</th>
                    <th className="text-right p-3 font-medium text-gray-600">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredMappings.map((m) => (
                    <tr key={m.id} className="border-b last:border-b-0 hover:bg-gray-50">
                      <td className="p-3">
                        <code className="bg-gray-100 px-2 py-0.5 rounded text-purple-700 font-mono font-bold">
                          {m.machine_user_id}
                        </code>
                      </td>
                      <td className="p-3 font-medium text-gray-800">
                        {m.student_name || m.staff_name || "—"}
                      </td>
                      <td className="p-3">
                        <Badge
                          variant={m.person_type === "student" ? "default" : "secondary"}
                          className="capitalize text-xs"
                        >
                          {m.person_type}
                        </Badge>
                      </td>
                      <td className="p-3">
                        <Badge variant={m.is_active ? "default" : "secondary"} className="text-xs">
                          {m.is_active ? "Active" : "Inactive"}
                        </Badge>
                      </td>
                      <td className="p-3 text-gray-500">
                        {new Date(m.enrolled_at).toLocaleDateString()}
                      </td>
                      <td className="p-3 text-right">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => deleteMapping(m.id)}
                          disabled={deletingId === m.id}
                          className="text-red-500 hover:text-red-700 hover:bg-red-50"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
