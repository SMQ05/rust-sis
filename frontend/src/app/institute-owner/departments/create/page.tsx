"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Building2, ArrowLeft, Loader2, CheckCircle, AlertCircle } from "lucide-react";
import { departmentsApi } from "@/lib/api";

export default function CreateDepartmentPage() {
  const router = useRouter();

  const [form, setForm] = useState({
    name: "",
    code: "",
    description: "",
    email: "",
    phone: "",
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const handleChange = (field: string, value: string) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) {
      setError("Department name is required.");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      await departmentsApi.create({
        name: form.name.trim(),
        code: form.code.trim() || undefined,
        description: form.description.trim() || undefined,
        email: form.email.trim() || undefined,
        phone: form.phone.trim() || undefined,
      });
      setSuccess(true);
      setTimeout(() => router.push("/institute-owner/departments"), 1500);
    } catch (err: any) {
      setError(err?.message || "Failed to create department. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center gap-3">
        <Link href="/institute-owner/departments">
          <Button variant="ghost" size="sm" className="flex items-center gap-1.5 text-slate-600">
            <ArrowLeft className="w-4 h-4" />
            Back
          </Button>
        </Link>
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Create Department</h1>
          <p className="text-sm text-slate-500">Add a new department to your school</p>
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
            Department created successfully! Redirecting…
          </AlertDescription>
        </Alert>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Building2 className="w-5 h-5 text-amber-600" />
            Department Details
          </CardTitle>
          <CardDescription>Fill in the information for the new department</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="space-y-1.5">
              <Label htmlFor="name">
                Department Name <span className="text-red-500">*</span>
              </Label>
              <Input
                id="name"
                placeholder="e.g. Mathematics, Science, Administration"
                value={form.name}
                onChange={(e) => handleChange("name", e.target.value)}
                disabled={loading || success}
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="code">Department Code</Label>
              <Input
                id="code"
                placeholder="e.g. MATH, SCI, ADMIN"
                value={form.code}
                onChange={(e) => handleChange("code", e.target.value.toUpperCase())}
                disabled={loading || success}
                maxLength={20}
              />
              <p className="text-xs text-slate-500">Optional short code for the department</p>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="description">Description</Label>
              <Textarea
                id="description"
                placeholder="Briefly describe the department's role and responsibilities…"
                value={form.description}
                onChange={(e) => handleChange("description", e.target.value)}
                disabled={loading || success}
                rows={3}
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="email">Contact Email</Label>
                <Input
                  id="email"
                  type="email"
                  placeholder="dept@school.edu"
                  value={form.email}
                  onChange={(e) => handleChange("email", e.target.value)}
                  disabled={loading || success}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="phone">Contact Phone</Label>
                <Input
                  id="phone"
                  placeholder="+92 300 000 0000"
                  value={form.phone}
                  onChange={(e) => handleChange("phone", e.target.value)}
                  disabled={loading || success}
                />
              </div>
            </div>

            <div className="flex gap-3 pt-2">
              <Button
                type="submit"
                className="bg-amber-600 hover:bg-amber-700 text-white"
                disabled={loading || success || !form.name.trim()}
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Creating…
                  </>
                ) : (
                  <>
                    <Building2 className="w-4 h-4 mr-2" />
                    Create Department
                  </>
                )}
              </Button>
              <Link href="/institute-owner/departments">
                <Button type="button" variant="outline" disabled={loading}>
                  Cancel
                </Button>
              </Link>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
