"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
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
import {
  Users,
  ArrowLeft,
  Loader2,
  CheckCircle,
  AlertCircle,
  UserPlus,
  Phone,
  Mail,
  Building2,
  Briefcase,
} from "lucide-react";
import { instituteOwnerApi, departmentsApi } from "@/lib/api";

const SYSTEM_ROLES = [
  { value: "teacher", label: "Teacher" },
  { value: "admin", label: "Admin" },
  { value: "financial_admin", label: "Financial Admin" },
  { value: "exam_admin", label: "Exam Admin" },
  { value: "librarian", label: "Librarian" },
  { value: "receptionist", label: "Receptionist" },
  { value: "counselor", label: "Counselor" },
  { value: "driver", label: "Driver" },
  { value: "support_staff", label: "Support Staff" },
];

const EMPLOYMENT_TYPES = [
  { value: "full_time", label: "Full-Time" },
  { value: "part_time", label: "Part-Time" },
  { value: "contract", label: "Contract" },
  { value: "temporary", label: "Temporary" },
];

interface Department {
  id: string;
  name: string;
}

export default function AddStaffPage() {
  const router = useRouter();
  const [departments, setDepartments] = useState<Department[]>([]);
  const [form, setForm] = useState({
    first_name: "",
    last_name: "",
    email: "",
    phone: "",
    department_id: "",
    role: "teacher",
    employment_type: "full_time",
    emergency_contact_name: "",
    emergency_contact_phone: "",
    emergency_contact_relationship: "",
  });
  const [loading, setLoading] = useState(false);
  const [deptLoading, setDeptLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    const fetchDepts = async () => {
      try {
        const data = await departmentsApi.getAll();
        setDepartments(
          (data || []).map((d) => ({ id: d.id, name: d.name }))
        );
      } catch {
        // ignore department load failure
      } finally {
        setDeptLoading(false);
      }
    };
    fetchDepts();
  }, []);

  const handleChange = (field: string, value: string) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.first_name.trim() || !form.last_name.trim() || !form.email.trim()) {
      setError("First name, last name, and email are required.");
      return;
    }

    setLoading(true);
    setError(null);
    try {
      await instituteOwnerApi.createStaff({
        first_name: form.first_name.trim(),
        last_name: form.last_name.trim(),
        email: form.email.trim(),
        phone: form.phone.trim() || undefined,
        department_id: form.department_id || undefined,
        roles: [form.role],
        employment_type: form.employment_type || "full_time",
        emergency_contact_name: form.emergency_contact_name.trim() || undefined,
        emergency_contact_phone: form.emergency_contact_phone.trim() || undefined,
        emergency_contact_relationship: form.emergency_contact_relationship.trim() || undefined,
      });
      setSuccess(true);
      setTimeout(() => router.push("/institute-owner/staff"), 1500);
    } catch (err: any) {
      setError(
        err?.message === "Conflict"
          ? "A staff member with this email already exists."
          : err?.message || "Failed to add staff member. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center gap-3">
        <Link href="/institute-owner/staff">
          <Button variant="ghost" size="sm" className="flex items-center gap-1.5 text-slate-600">
            <ArrowLeft className="w-4 h-4" />
            Back to Staff
          </Button>
        </Link>
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Add Staff Member</h1>
          <p className="text-sm text-slate-500">Create a new staff record and assign a role</p>
        </div>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertCircle className="w-4 h-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {success && (
        <Alert className="bg-green-50 border-green-200">
          <CheckCircle className="w-4 h-4 text-green-600" />
          <AlertDescription className="text-green-800">
            Staff member added successfully! Redirecting to staff list…
          </AlertDescription>
        </Alert>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Basic Information */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <UserPlus className="w-4 h-4 text-amber-600" />
              Basic Information
            </CardTitle>
            <CardDescription>Personal details of the staff member</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="first_name">
                  First Name <span className="text-red-500">*</span>
                </Label>
                <Input
                  id="first_name"
                  placeholder="John"
                  value={form.first_name}
                  onChange={(e) => handleChange("first_name", e.target.value)}
                  disabled={loading || success}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="last_name">
                  Last Name <span className="text-red-500">*</span>
                </Label>
                <Input
                  id="last_name"
                  placeholder="Doe"
                  value={form.last_name}
                  onChange={(e) => handleChange("last_name", e.target.value)}
                  disabled={loading || success}
                  required
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="email">
                <Mail className="w-3.5 h-3.5 inline mr-1" />
                Email Address <span className="text-red-500">*</span>
              </Label>
              <Input
                id="email"
                type="email"
                placeholder="john.doe@school.edu"
                value={form.email}
                onChange={(e) => handleChange("email", e.target.value)}
                disabled={loading || success}
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="phone">
                <Phone className="w-3.5 h-3.5 inline mr-1" />
                Phone Number
              </Label>
              <Input
                id="phone"
                placeholder="+92 300 000 0000"
                value={form.phone}
                onChange={(e) => handleChange("phone", e.target.value)}
                disabled={loading || success}
              />
            </div>
          </CardContent>
        </Card>

        {/* Role & Department */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Briefcase className="w-4 h-4 text-amber-600" />
              Role & Department
            </CardTitle>
            <CardDescription>Assign a role and department to this staff member</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label>Role</Label>
                <Select
                  value={form.role}
                  onValueChange={(v) => handleChange("role", v)}
                  disabled={loading || success}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select role" />
                  </SelectTrigger>
                  <SelectContent>
                    {SYSTEM_ROLES.map((r) => (
                      <SelectItem key={r.value} value={r.value}>
                        {r.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Employment Type</Label>
                <Select
                  value={form.employment_type}
                  onValueChange={(v) => handleChange("employment_type", v)}
                  disabled={loading || success}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select type" />
                  </SelectTrigger>
                  <SelectContent>
                    {EMPLOYMENT_TYPES.map((t) => (
                      <SelectItem key={t.value} value={t.value}>
                        {t.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>
                <Building2 className="w-3.5 h-3.5 inline mr-1" />
                Department
              </Label>
              <Select
                value={form.department_id || "none"}
                onValueChange={(v) => handleChange("department_id", v === "none" ? "" : v)}
                disabled={loading || success || deptLoading}
              >
                <SelectTrigger>
                  <SelectValue placeholder={deptLoading ? "Loading departments…" : "Select department (optional)"} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">No Department</SelectItem>
                  {departments.map((d) => (
                    <SelectItem key={d.id} value={d.id}>
                      {d.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {departments.length === 0 && !deptLoading && (
                <p className="text-xs text-slate-500">
                  No departments found.{" "}
                  <Link href="/institute-owner/departments/create" className="text-amber-600 underline">
                    Create one first
                  </Link>
                </p>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Emergency Contact */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Phone className="w-4 h-4 text-amber-600" />
              Emergency Contact
            </CardTitle>
            <CardDescription>Optional emergency contact information</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="ec_name">Contact Name</Label>
                <Input
                  id="ec_name"
                  placeholder="Jane Doe"
                  value={form.emergency_contact_name}
                  onChange={(e) => handleChange("emergency_contact_name", e.target.value)}
                  disabled={loading || success}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="ec_phone">Contact Phone</Label>
                <Input
                  id="ec_phone"
                  placeholder="+92 300 000 0000"
                  value={form.emergency_contact_phone}
                  onChange={(e) => handleChange("emergency_contact_phone", e.target.value)}
                  disabled={loading || success}
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ec_rel">Relationship</Label>
              <Input
                id="ec_rel"
                placeholder="e.g. Spouse, Parent, Sibling"
                value={form.emergency_contact_relationship}
                onChange={(e) => handleChange("emergency_contact_relationship", e.target.value)}
                disabled={loading || success}
              />
            </div>
          </CardContent>
        </Card>

        {/* Actions */}
        <div className="flex gap-3">
          <Button
            type="submit"
            className="bg-amber-600 hover:bg-amber-700 text-white"
            disabled={loading || success || !form.first_name || !form.last_name || !form.email}
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Adding Staff Member…
              </>
            ) : (
              <>
                <Users className="w-4 h-4 mr-2" />
                Add Staff Member
              </>
            )}
          </Button>
          <Link href="/institute-owner/staff">
            <Button type="button" variant="outline" disabled={loading}>
              Cancel
            </Button>
          </Link>
        </div>
      </form>
    </div>
  );
}
