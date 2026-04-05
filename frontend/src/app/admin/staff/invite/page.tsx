"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Mail, UserPlus, CheckCircle, Loader2, AlertCircle } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { adminApi, departmentsApi, rolesApi } from "@/lib/api";

const AVAILABLE_ROLES = [
  { value: "teacher", label: "Teacher", description: "Teaching staff" },
  { value: "attendance_clerk", label: "Attendance Clerk", description: "Manages attendance records" },
  { value: "librarian", label: "Librarian", description: "Library management" },
  { value: "nurse", label: "Nurse", description: "Health services" },
  { value: "counselor", label: "Counselor", description: "Student counseling" },
  { value: "hr_manager", label: "HR Manager", description: "Human resources management" },
  { value: "transport_manager", label: "Transport Manager", description: "Transportation management" },
  { value: "cafeteria_manager", label: "Cafeteria Manager", description: "Cafeteria operations" },
];

const PROTECTED_ROLES = [
  { value: "bursar", label: "Bursar", description: "Financial operations - Requires Owner approval" },
  { value: "exam_admin", label: "Exam Admin", description: "Examination management - Requires Owner approval" },
  { value: "financial_admin", label: "Financial Admin", description: "Full financial access - Requires Owner approval" },
];

interface Department {
  id: string;
  name: string;
}

export default function InviteStaffPage() {
  const router = useRouter();
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [loading, setLoading] = useState(false);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [departmentsLoading, setDepartmentsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    first_name: "",
    last_name: "",
    email: "",
    phone: "",
    department_id: "",
    selectedRoles: [] as string[],
  });

  useEffect(() => {
    fetchDepartments();
  }, []);

  const fetchDepartments = async () => {
    try {
      setDepartmentsLoading(true);
      const data = await departmentsApi.getAll();
      setDepartments(data);
    } catch (err) {
      console.error("Failed to fetch departments:", err);
      // Use empty array if API fails
      setDepartments([]);
    } finally {
      setDepartmentsLoading(false);
    }
  };

  const handleRoleToggle = (role: string) => {
    setFormData((prev) => ({
      ...prev,
      selectedRoles: prev.selectedRoles.includes(role)
        ? prev.selectedRoles.filter((r) => r !== role)
        : [...prev.selectedRoles, role],
    }));
  };

  const handleSubmit = async () => {
    setLoading(true);
    setError(null);

    try {
      // Prepare staff creation data - must match backend CreateStaffRequest
      const staffData = {
        first_name: formData.first_name,
        last_name: formData.last_name,
        email: formData.email,
        phone: formData.phone || null,
        department_id: formData.department_id || null,
        designation_id: null, // Not collected in UI, set to null
        roles: formData.selectedRoles,
      };

      console.log("Sending staff data:", staffData);

      // Call API to invite staff
      await adminApi.inviteStaff(staffData as any);

      // Move to success step
      setStep(3);
    } catch (err: any) {
      console.error("Failed to invite staff:", err);
      setError(err?.message || err?.response?.data?.message || "Failed to send invitation. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const canProceed = () => {
    if (step === 1) {
      return (
        formData.first_name &&
        formData.last_name &&
        formData.email
      );
    }
    return formData.selectedRoles.length > 0;
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Link href="/admin/staff">
          <Button variant="ghost" size="icon">
            <ArrowLeft className="w-4 h-4" />
          </Button>
        </Link>
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Invite Staff</h1>
          <p className="text-slate-500">Send invitation to new staff member</p>
        </div>
      </div>

      {/* Progress */}
      <div className="flex items-center gap-2">
        <div className={`h-2 flex-1 rounded-full ${step >= 1 ? "bg-blue-600" : "bg-slate-200"}`} />
        <div className={`h-2 flex-1 rounded-full ${step >= 2 ? "bg-blue-600" : "bg-slate-200"}`} />
        <div className={`h-2 flex-1 rounded-full ${step >= 3 ? "bg-blue-600" : "bg-slate-200"}`} />
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertCircle className="w-4 h-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {step === 1 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <UserPlus className="w-5 h-5" />
              Basic Information
            </CardTitle>
            <CardDescription>
              Enter the staff member&apos;s personal and employment details
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="first_name">First Name *</Label>
                <Input
                  id="first_name"
                  value={formData.first_name}
                  onChange={(e) =>
                    setFormData({ ...formData, first_name: e.target.value })
                  }
                  placeholder="John"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="last_name">Last Name *</Label>
                <Input
                  id="last_name"
                  value={formData.last_name}
                  onChange={(e) =>
                    setFormData({ ...formData, last_name: e.target.value })
                  }
                  placeholder="Smith"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="email">Email Address *</Label>
              <Input
                id="email"
                type="email"
                value={formData.email}
                onChange={(e) =>
                  setFormData({ ...formData, email: e.target.value })
                }
                placeholder="john.smith@school.edu"
              />
              <p className="text-xs text-slate-500">
                Invitation link will be sent to this email
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="phone">Phone Number</Label>
              <Input
                id="phone"
                value={formData.phone}
                onChange={(e) =>
                  setFormData({ ...formData, phone: e.target.value })
                }
                placeholder="+1 234 567 890"
              />
            </div>

            <Separator />

            <div className="space-y-2">
              <Label htmlFor="department">Department</Label>
              <Select
                value={formData.department_id}
                onValueChange={(value) =>
                  setFormData({ ...formData, department_id: value })
                }
                disabled={departmentsLoading}
              >
                <SelectTrigger>
                  <SelectValue placeholder={departmentsLoading ? "Loading..." : "Select department (optional)"} />
                </SelectTrigger>
                <SelectContent>
                  {departments.length === 0 && (
                    <SelectItem value="" disabled>No departments available</SelectItem>
                  )}
                  {departments.map((dept) => (
                    <SelectItem key={dept.id} value={dept.id}>
                      {dept.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {departments.length === 0 && !departmentsLoading && (
                <p className="text-xs text-amber-600">
                  No departments found. You can create departments in the Departments section.
                </p>
              )}
            </div>

            <div className="flex justify-end pt-4">
              <Button onClick={() => setStep(2)} disabled={!canProceed()}>
                Next: Assign Roles
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {step === 2 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Mail className="w-5 h-5" />
              Assign Roles
            </CardTitle>
            <CardDescription>
              Select the roles for this staff member. Protected roles require
              Institute Owner approval.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div>
              <h3 className="text-sm font-medium mb-3">Operational Roles</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {AVAILABLE_ROLES.map((role) => (
                  <button
                    key={role.value}
                    onClick={() => handleRoleToggle(role.value)}
                    className={`p-3 rounded-lg border text-left transition-colors ${
                      formData.selectedRoles.includes(role.value)
                        ? "border-blue-500 bg-blue-50"
                        : "border-slate-200 hover:border-slate-300"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-medium">{role.label}</span>
                      {formData.selectedRoles.includes(role.value) && (
                        <CheckCircle className="w-4 h-4 text-blue-500" />
                      )}
                    </div>
                    <p className="text-xs text-slate-500 mt-1">
                      {role.description}
                    </p>
                  </button>
                ))}
              </div>
            </div>

            <Separator />

            <div>
              <h3 className="text-sm font-medium mb-3">Protected Roles</h3>
              <Alert className="bg-amber-50 border-amber-200 mb-3">
                <AlertDescription className="text-amber-800 text-xs">
                  These roles require Institute Owner approval. Selecting them
                  will create an approval request.
                </AlertDescription>
              </Alert>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {PROTECTED_ROLES.map((role) => (
                  <button
                    key={role.value}
                    onClick={() => handleRoleToggle(role.value)}
                    className={`p-3 rounded-lg border text-left transition-colors ${
                      formData.selectedRoles.includes(role.value)
                        ? "border-amber-500 bg-amber-50"
                        : "border-slate-200 hover:border-slate-300"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-medium">{role.label}</span>
                      <Badge variant="outline" className="text-amber-600 border-amber-200">
                        Protected
                      </Badge>
                    </div>
                    <p className="text-xs text-slate-500 mt-1">
                      {role.description}
                    </p>
                  </button>
                ))}
              </div>
            </div>

            <div className="flex justify-between pt-4">
              <Button variant="outline" onClick={() => setStep(1)}>
                Back
              </Button>
              <Button onClick={handleSubmit} disabled={!canProceed() || loading}>
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Sending...
                  </>
                ) : (
                  "Send Invitation"
                )}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {step === 3 && (
        <Card className="text-center py-12">
          <CardContent>
            <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <CheckCircle className="w-8 h-8 text-green-600" />
            </div>
            <h2 className="text-xl font-bold text-slate-900 mb-2">
              Invitation Sent!
            </h2>
            <p className="text-slate-500 mb-6 max-w-sm mx-auto">
              An invitation email has been sent to {formData.email}. The staff
              member will have 7 days to accept the invitation.
            </p>
            <div className="flex justify-center gap-3">
              <Button variant="outline" onClick={() => router.push("/admin/staff")}>
                Back to Staff Directory
              </Button>
              <Button onClick={() => {
                setStep(1);
                setFormData({
                  first_name: "",
                  last_name: "",
                  email: "",
                  phone: "",
                  department_id: "",
                  selectedRoles: [],
                });
                setError(null);
              }}>
                Invite Another
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
