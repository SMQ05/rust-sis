"use client";

import { useEffect, useState, useCallback } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Building2,
  Search,
  Loader2,
  Globe,
  Shield,
  Save,
  ExternalLink,
  AlertCircle,
  CheckCircle2,
  Clock,
  Users,
  GraduationCap,
  Edit,
  Pause,
  Play,
  Trash2,
  Eye,
  ArrowUpDown,
  Info,
  Link2,
  Lock,
} from "lucide-react";
import { saasOwnerApi } from "@/lib/api";
import { saasApi } from "@/lib/api/client";

// ===================== Types =====================

interface School {
  id: string;
  name: string;
  subdomain: string;
  custom_domain?: string | null;
  code?: string;
  email: string;
  phone?: string;
  address?: string;
  city?: string;
  state?: string;
  country?: string;
  postal_code?: string;
  website?: string;
  logo_url?: string;
  favicon_url?: string;
  plan_id?: string;
  plan_name?: string;
  subscription_status: string;
  trial_ends_at?: string;
  billing_email?: string;
  billing_address?: string;
  billing_cycle?: string;
  next_billing_date?: string;
  timezone?: string;
  currency?: string;
  language?: string;
  current_students_count: number;
  current_staff_count: number;
  current_campuses_count?: number;
  storage_used_mb?: number;
  is_active: boolean;
  is_verified?: boolean;
  maintenance_mode?: boolean;
  metadata?: Record<string, unknown>;
  created_at: string;
  updated_at?: string;
}

interface Plan {
  id: string;
  name: string;
  slug?: string;
  per_student_price?: string | number;
  base_price?: string | number;
  billing_type?: string;
  tier_level?: number;
  max_students?: number;
  features?: Record<string, unknown>;
  modules?: Record<string, unknown>;
}

type SortField = "name" | "created_at" | "current_students_count";
type SortDir = "asc" | "desc";

// ===================== Constants =====================

const statusBadge: Record<string, string> = {
  active: "bg-green-500/10 text-green-400 border-green-500/30",
  suspended: "bg-red-500/10 text-red-400 border-red-500/30",
  trial: "bg-blue-500/10 text-blue-400 border-blue-500/30",
  expired: "bg-orange-500/10 text-orange-400 border-orange-500/30",
  cancelled: "bg-gray-500/10 text-gray-400 border-gray-500/30",
  inactive: "bg-gray-500/10 text-gray-400 border-gray-500/30",
};

const subdomainRegex = /^[a-z0-9][a-z0-9-]*[a-z0-9]$|^[a-z0-9]$/;

// ===================== Component =====================

export default function SchoolsManagementPage() {
  // Data
  const [schools, setSchools] = useState<School[]>([]);
  const [plans, setPlans] = useState<Plan[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters & sorting
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [sortField, setSortField] = useState<SortField>("name");
  const [sortDir, setSortDir] = useState<SortDir>("asc");

  // Edit dialog
  const [editSchool, setEditSchool] = useState<School | null>(null);
  const [showEdit, setShowEdit] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveMsg, setSaveMsg] = useState<{ type: "success" | "error"; text: string } | null>(null);

  // Edit form
  const [editForm, setEditForm] = useState<{
    name: string;
    phone: string;
    email: string;
    address: string;
    city: string;
    state: string;
    country: string;
    logo_url: string;
    is_active: boolean;
    subdomain: string;
    custom_domain: string;
    plan_id: string;
    billing_email: string;
    timezone: string;
    currency: string;
    website: string;
  }>({
    name: "", phone: "", email: "", address: "", city: "", state: "", country: "",
    logo_url: "", is_active: true, subdomain: "", custom_domain: "",
    plan_id: "", billing_email: "", timezone: "", currency: "", website: "",
  });

  // Feature flags for school
  const [featureFlags, setFeatureFlags] = useState<{ feature_key: string; is_enabled: boolean }[]>([]);

  // Delete confirm
  const [deleteTarget, setDeleteTarget] = useState<School | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Action loading
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  // Subdomain validation
  const [subdomainError, setSubdomainError] = useState<string | null>(null);

  // ===================== Fetch =====================

  const fetchSchools = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await saasOwnerApi.getTenants({ perPage: 200 });
      const raw = data as unknown;
      let items: School[] = [];
      if (Array.isArray(raw)) {
        items = raw as School[];
      } else if (raw && typeof raw === "object") {
        const obj = raw as Record<string, unknown>;
        items = (obj.items || obj.schools || obj.data || []) as School[];
      }
      setSchools(items);
    } catch (err) {
      console.error("Failed to fetch schools:", err);
      setError("Failed to load schools.");
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchPlans = useCallback(async () => {
    try {
      const data = await saasOwnerApi.getPlans({ perPage: 50 });
      const raw = data as unknown;
      let items: Plan[] = [];
      if (Array.isArray(raw)) {
        items = raw as Plan[];
      } else if (raw && typeof raw === "object") {
        const obj = raw as Record<string, unknown>;
        items = (obj.items || obj.plans || obj.data || []) as Plan[];
      }
      setPlans(items);
    } catch {
      // plans are optional
    }
  }, []);

  useEffect(() => {
    fetchSchools();
    fetchPlans();
  }, [fetchSchools, fetchPlans]);

  // ===================== Filtering & Sorting =====================

  const filteredSchools = schools
    .filter((s) => {
      const q = search.toLowerCase();
      const matchesSearch =
        !q ||
        s.name?.toLowerCase().includes(q) ||
        s.subdomain?.toLowerCase().includes(q) ||
        (s.custom_domain && s.custom_domain.toLowerCase().includes(q)) ||
        s.email?.toLowerCase().includes(q);
      const status = s.subscription_status || (s.is_active ? "active" : "inactive");
      const matchesStatus = statusFilter === "all" || status === statusFilter;
      return matchesSearch && matchesStatus;
    })
    .sort((a, b) => {
      let cmp = 0;
      if (sortField === "name") cmp = (a.name || "").localeCompare(b.name || "");
      else if (sortField === "created_at") cmp = (a.created_at || "").localeCompare(b.created_at || "");
      else if (sortField === "current_students_count") cmp = (a.current_students_count || 0) - (b.current_students_count || 0);
      return sortDir === "asc" ? cmp : -cmp;
    });

  const toggleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortField(field);
      setSortDir("asc");
    }
  };

  // ===================== Stats =====================

  const totalSchools = schools.length;
  const activeSchools = schools.filter((s) => s.subscription_status === "active").length;
  const trialSchools = schools.filter((s) => s.subscription_status === "trial").length;
  const totalStudents = schools.reduce((sum, s) => sum + (s.current_students_count || 0), 0);

  // ===================== Edit Dialog =====================

  const openEdit = async (school: School) => {
    setEditSchool(school);
    setEditForm({
      name: school.name || "",
      phone: school.phone || "",
      email: school.email || "",
      address: school.address || "",
      city: school.city || "",
      state: school.state || "",
      country: school.country || "",
      logo_url: school.logo_url || "",
      is_active: school.is_active !== false,
      subdomain: school.subdomain || "",
      custom_domain: school.custom_domain || "",
      plan_id: school.plan_id || "",
      billing_email: school.billing_email || "",
      timezone: school.timezone || "UTC",
      currency: school.currency || "USD",
      website: school.website || "",
    });
    setSaveMsg(null);
    setSubdomainError(null);
    setShowEdit(true);

    // Fetch feature flags
    try {
      const flags = await saasApi.get<{ feature_key: string; is_enabled: boolean }[]>(
        `/saas/feature-flags/school/${school.id}`
      );
      if (Array.isArray(flags)) {
        setFeatureFlags(flags);
      }
    } catch {
      setFeatureFlags([]);
    }
  };

  const validateSubdomain = (value: string): boolean => {
    if (!value) {
      setSubdomainError("Subdomain is required");
      return false;
    }
    if (value.length < 3) {
      setSubdomainError("Subdomain must be at least 3 characters");
      return false;
    }
    if (value.length > 63) {
      setSubdomainError("Subdomain must be 63 characters or less");
      return false;
    }
    if (!subdomainRegex.test(value)) {
      setSubdomainError("Only lowercase letters, numbers, and hyphens allowed (cannot start/end with hyphen)");
      return false;
    }
    setSubdomainError(null);
    return true;
  };

  const handleSave = async () => {
    if (!editSchool) return;

    // Validate subdomain
    if (!validateSubdomain(editForm.subdomain)) return;

    setSaving(true);
    setSaveMsg(null);
    try {
      await saasOwnerApi.updateTenant(editSchool.id, {
        name: editForm.name || undefined,
        phone: editForm.phone || undefined,
        address: editForm.address || undefined,
        city: editForm.city || undefined,
        state: editForm.state || undefined,
        country: editForm.country || undefined,
        website: editForm.website || undefined,
        logo_url: editForm.logo_url || undefined,
        is_active: editForm.is_active,
        subdomain: editForm.subdomain,
        custom_domain: editForm.custom_domain || undefined,
        plan_id: editForm.plan_id || undefined,
        billing_email: editForm.billing_email || undefined,
        timezone: editForm.timezone || undefined,
        currency: editForm.currency || undefined,
      } as Record<string, unknown>);
      setSaveMsg({ type: "success", text: "School updated successfully!" });
      await fetchSchools();
    } catch (err: unknown) {
      const status = (err as { status?: number })?.status;
      if (status === 409) {
        setSaveMsg({ type: "error", text: "Subdomain or custom domain is already in use by another school." });
      } else {
        setSaveMsg({ type: "error", text: "Failed to save changes. Please try again." });
      }
    } finally {
      setSaving(false);
    }
  };

  // ===================== Actions =====================

  const handleSuspend = async (school: School) => {
    if (!confirm(`Are you sure you want to suspend "${school.name}"?`)) return;
    setActionLoading(school.id);
    try {
      await saasOwnerApi.suspendTenant(school.id, "Suspended by super admin");
      await fetchSchools();
    } catch {
      alert("Failed to suspend school.");
    } finally {
      setActionLoading(null);
    }
  };

  const handleActivate = async (school: School) => {
    setActionLoading(school.id);
    try {
      await saasOwnerApi.activateTenant(school.id);
      await fetchSchools();
    } catch {
      alert("Failed to activate school.");
    } finally {
      setActionLoading(null);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    if (deleteTarget.current_students_count > 0) {
      alert("Cannot delete a school with active students. Remove all students first.");
      setDeleteTarget(null);
      return;
    }
    setDeleting(true);
    try {
      await saasOwnerApi.deleteTenant(deleteTarget.id);
      setDeleteTarget(null);
      await fetchSchools();
    } catch {
      alert("Failed to delete school.");
    } finally {
      setDeleting(false);
    }
  };

  const getPlanName = (planId?: string): string => {
    if (!planId) return "No Plan";
    const plan = plans.find((p) => p.id === planId);
    return plan?.name || "Unknown";
  };

  const getStatusLabel = (school: School): string => {
    return school.subscription_status || (school.is_active ? "active" : "inactive");
  };

  // ===================== Render =====================

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Schools Management</h1>
          <p className="text-gray-400 mt-1">Manage all schools, domains, and configurations.</p>
        </div>
      </div>

      {/* Quick Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: "Total Schools", value: totalSchools, icon: Building2, color: "text-blue-400" },
          { label: "Active Schools", value: activeSchools, icon: CheckCircle2, color: "text-green-400" },
          { label: "Trial Schools", value: trialSchools, icon: Clock, color: "text-amber-400" },
          { label: "Total Students", value: totalStudents, icon: GraduationCap, color: "text-purple-400" },
        ].map((stat) => (
          <Card key={stat.label} className="border-gray-800 bg-[#0d0d14]">
            <CardContent className="p-4 flex items-center gap-3">
              <div className={`p-2 rounded-lg bg-gray-800/50 ${stat.color}`}>
                <stat.icon className="h-5 w-5" />
              </div>
              <div>
                <p className="text-2xl font-bold text-white">{stat.value.toLocaleString()}</p>
                <p className="text-xs text-gray-500">{stat.label}</p>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-500" />
          <Input
            placeholder="Search by name, subdomain, or custom domain..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9 bg-[#0d0d14] border-gray-800 text-white placeholder:text-gray-500"
          />
        </div>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-[160px] bg-[#0d0d14] border-gray-800 text-gray-300">
            <SelectValue placeholder="Filter status" />
          </SelectTrigger>
          <SelectContent className="bg-[#0d0d14] border-gray-800">
            <SelectItem value="all">All Status</SelectItem>
            <SelectItem value="active">Active</SelectItem>
            <SelectItem value="trial">Trial</SelectItem>
            <SelectItem value="suspended">Suspended</SelectItem>
            <SelectItem value="expired">Expired</SelectItem>
            <SelectItem value="cancelled">Cancelled</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Error */}
      {error && (
        <div className="bg-red-500/10 border border-red-500/30 rounded-lg p-4 flex items-center gap-2">
          <AlertCircle className="h-4 w-4 text-red-400" />
          <span className="text-red-400 text-sm">{error}</span>
          <Button variant="ghost" size="sm" onClick={fetchSchools} className="ml-auto text-red-400 hover:text-red-300">
            Retry
          </Button>
        </div>
      )}

      {/* Table */}
      <Card className="border-gray-800 bg-[#0d0d14]">
        <CardContent className="p-0">
          {loading ? (
            <div className="flex items-center justify-center py-16">
              <Loader2 className="h-6 w-6 animate-spin text-blue-400" />
              <span className="text-gray-400 ml-2">Loading schools...</span>
            </div>
          ) : filteredSchools.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16">
              <Building2 className="h-12 w-12 text-gray-700 mb-3" />
              <p className="text-gray-500 text-sm">
                {search || statusFilter !== "all" ? "No schools match your filters." : "No schools found."}
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="border-gray-800 hover:bg-transparent">
                    <TableHead className="text-gray-400">
                      <button className="flex items-center gap-1 hover:text-gray-200" onClick={() => toggleSort("name")}>
                        School Name
                        <ArrowUpDown className="h-3 w-3" />
                      </button>
                    </TableHead>
                    <TableHead className="text-gray-400">Subdomain</TableHead>
                    <TableHead className="text-gray-400">Custom Domain</TableHead>
                    <TableHead className="text-gray-400">Plan</TableHead>
                    <TableHead className="text-gray-400">Status</TableHead>
                    <TableHead className="text-gray-400">
                      <button className="flex items-center gap-1 hover:text-gray-200" onClick={() => toggleSort("current_students_count")}>
                        Students
                        <ArrowUpDown className="h-3 w-3" />
                      </button>
                    </TableHead>
                    <TableHead className="text-gray-400 text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredSchools.map((school) => {
                    const status = getStatusLabel(school);
                    return (
                      <TableRow key={school.id} className="border-gray-800 hover:bg-gray-800/30">
                        <TableCell className="font-medium text-white">
                          <div className="flex items-center gap-2">
                            {school.logo_url ? (
                              <img src={school.logo_url} alt="" className="h-7 w-7 rounded-full object-cover" />
                            ) : (
                              <div className="h-7 w-7 rounded-full bg-blue-600/20 flex items-center justify-center">
                                <span className="text-xs font-bold text-blue-400">{(school.name || "S").charAt(0).toUpperCase()}</span>
                              </div>
                            )}
                            <div>
                              <p className="text-sm font-medium">{school.name}</p>
                              <p className="text-xs text-gray-500">{school.email}</p>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell>
                          <code className="text-xs bg-gray-800 px-1.5 py-0.5 rounded text-blue-300">
                            {school.subdomain}
                          </code>
                        </TableCell>
                        <TableCell>
                          {school.custom_domain ? (
                            <span className="text-xs text-green-400 flex items-center gap-1">
                              <Globe className="h-3 w-3" />
                              {school.custom_domain}
                            </span>
                          ) : (
                            <span className="text-xs text-gray-600">—</span>
                          )}
                        </TableCell>
                        <TableCell>
                          <span className="text-xs text-gray-300">{getPlanName(school.plan_id)}</span>
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline" className={statusBadge[status] || statusBadge.inactive}>
                            {status}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-1 text-sm text-gray-300">
                            <Users className="h-3 w-3 text-gray-500" />
                            {school.current_students_count || 0}
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center justify-end gap-1">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => openEdit(school)}
                              className="text-gray-400 hover:text-white h-8 w-8 p-0"
                              title="Edit"
                            >
                              <Edit className="h-3.5 w-3.5" />
                            </Button>
                            {status === "active" || status === "trial" ? (
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => handleSuspend(school)}
                                disabled={actionLoading === school.id}
                                className="text-orange-400 hover:text-orange-300 h-8 w-8 p-0"
                                title="Suspend"
                              >
                                {actionLoading === school.id ? (
                                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                ) : (
                                  <Pause className="h-3.5 w-3.5" />
                                )}
                              </Button>
                            ) : (
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => handleActivate(school)}
                                disabled={actionLoading === school.id}
                                className="text-green-400 hover:text-green-300 h-8 w-8 p-0"
                                title="Activate"
                              >
                                {actionLoading === school.id ? (
                                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                ) : (
                                  <Play className="h-3.5 w-3.5" />
                                )}
                              </Button>
                            )}
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => {
                                const url = school.custom_domain
                                  ? `https://${school.custom_domain}`
                                  : `https://${school.subdomain}.kynexsis.com`;
                                window.open(url, "_blank");
                              }}
                              className="text-blue-400 hover:text-blue-300 h-8 w-8 p-0"
                              title="View Dashboard"
                            >
                              <Eye className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => setDeleteTarget(school)}
                              className="text-red-400 hover:text-red-300 h-8 w-8 p-0"
                              title="Delete"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* ==================== Edit Dialog ==================== */}
      <Dialog open={showEdit} onOpenChange={setShowEdit}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto bg-[#0d0d14] border-gray-800 text-white">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Building2 className="h-5 w-5 text-blue-400" />
              Edit School: {editSchool?.name}
            </DialogTitle>
          </DialogHeader>

          <Tabs defaultValue="general" className="mt-2">
            <TabsList className="bg-gray-900 border border-gray-800">
              <TabsTrigger value="general" className="data-[state=active]:bg-blue-600 data-[state=active]:text-white text-gray-400">
                General Info
              </TabsTrigger>
              <TabsTrigger value="domain" className="data-[state=active]:bg-blue-600 data-[state=active]:text-white text-gray-400">
                <Globe className="h-3.5 w-3.5 mr-1" />
                Domain Settings
              </TabsTrigger>
              <TabsTrigger value="plan" className="data-[state=active]:bg-blue-600 data-[state=active]:text-white text-gray-400">
                Plan & Billing
              </TabsTrigger>
              <TabsTrigger value="features" className="data-[state=active]:bg-blue-600 data-[state=active]:text-white text-gray-400">
                Features
              </TabsTrigger>
            </TabsList>

            {/* ===== Tab 1: General Info ===== */}
            <TabsContent value="general" className="space-y-4 mt-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label className="text-gray-400 text-xs">School Name</Label>
                  <Input
                    value={editForm.name}
                    onChange={(e) => setEditForm((f) => ({ ...f, name: e.target.value }))}
                    className="bg-gray-900 border-gray-700 text-white"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-gray-400 text-xs">Phone</Label>
                  <Input
                    value={editForm.phone}
                    onChange={(e) => setEditForm((f) => ({ ...f, phone: e.target.value }))}
                    className="bg-gray-900 border-gray-700 text-white"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-gray-400 text-xs">Email</Label>
                  <Input
                    value={editForm.email}
                    onChange={(e) => setEditForm((f) => ({ ...f, email: e.target.value }))}
                    className="bg-gray-900 border-gray-700 text-white"
                    disabled
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-gray-400 text-xs">Website</Label>
                  <Input
                    value={editForm.website}
                    onChange={(e) => setEditForm((f) => ({ ...f, website: e.target.value }))}
                    className="bg-gray-900 border-gray-700 text-white"
                    placeholder="https://example.com"
                  />
                </div>
                <div className="space-y-1.5 sm:col-span-2">
                  <Label className="text-gray-400 text-xs">Address</Label>
                  <Input
                    value={editForm.address}
                    onChange={(e) => setEditForm((f) => ({ ...f, address: e.target.value }))}
                    className="bg-gray-900 border-gray-700 text-white"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-gray-400 text-xs">City</Label>
                  <Input
                    value={editForm.city}
                    onChange={(e) => setEditForm((f) => ({ ...f, city: e.target.value }))}
                    className="bg-gray-900 border-gray-700 text-white"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-gray-400 text-xs">State</Label>
                  <Input
                    value={editForm.state}
                    onChange={(e) => setEditForm((f) => ({ ...f, state: e.target.value }))}
                    className="bg-gray-900 border-gray-700 text-white"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-gray-400 text-xs">Country</Label>
                  <Input
                    value={editForm.country}
                    onChange={(e) => setEditForm((f) => ({ ...f, country: e.target.value }))}
                    className="bg-gray-900 border-gray-700 text-white"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-gray-400 text-xs">Logo URL</Label>
                  <Input
                    value={editForm.logo_url}
                    onChange={(e) => setEditForm((f) => ({ ...f, logo_url: e.target.value }))}
                    className="bg-gray-900 border-gray-700 text-white"
                    placeholder="https://..."
                  />
                </div>
                <div className="space-y-1.5 sm:col-span-2">
                  <Label className="text-gray-400 text-xs">Status</Label>
                  <div className="flex items-center gap-3">
                    <button
                      onClick={() => setEditForm((f) => ({ ...f, is_active: !f.is_active }))}
                      className={`relative inline-flex h-6 w-11 rounded-full transition-colors ${
                        editForm.is_active ? "bg-green-600" : "bg-gray-600"
                      }`}
                    >
                      <span
                        className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform mt-0.5 ${
                          editForm.is_active ? "translate-x-5" : "translate-x-0.5"
                        }`}
                      />
                    </button>
                    <span className={`text-sm ${editForm.is_active ? "text-green-400" : "text-gray-500"}`}>
                      {editForm.is_active ? "Active" : "Inactive"}
                    </span>
                  </div>
                </div>
              </div>
            </TabsContent>

            {/* ===== Tab 2: Domain Settings (KEY PART) ===== */}
            <TabsContent value="domain" className="space-y-6 mt-4">
              {/* Subdomain */}
              <Card className="border-gray-800 bg-gray-900/50">
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm font-medium text-blue-400 flex items-center gap-2">
                    <Link2 className="h-4 w-4" />
                    Subdomain
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="space-y-1.5">
                    <Label className="text-gray-400 text-xs">Subdomain Slug</Label>
                    <div className="flex items-center gap-2">
                      <Input
                        value={editForm.subdomain}
                        onChange={(e) => {
                          const val = e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "");
                          setEditForm((f) => ({ ...f, subdomain: val }));
                          if (val) validateSubdomain(val);
                        }}
                        onBlur={() => validateSubdomain(editForm.subdomain)}
                        className="bg-gray-800 border-gray-700 text-white flex-1"
                        placeholder="abcschool"
                      />
                      <span className="text-gray-500 text-sm whitespace-nowrap">.kynexsis.com</span>
                    </div>
                    {subdomainError && (
                      <p className="text-xs text-red-400 flex items-center gap-1 mt-1">
                        <AlertCircle className="h-3 w-3" />
                        {subdomainError}
                      </p>
                    )}
                  </div>
                  {editForm.subdomain && !subdomainError && (
                    <div className="bg-blue-500/10 border border-blue-500/20 rounded-lg p-3">
                      <p className="text-xs text-blue-300 flex items-center gap-1.5">
                        <Globe className="h-3.5 w-3.5" />
                        Your school URL:{" "}
                        <a
                          href={`https://${editForm.subdomain}.kynexsis.com`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-mono underline"
                        >
                          https://{editForm.subdomain}.kynexsis.com
                        </a>
                        <ExternalLink className="h-3 w-3" />
                      </p>
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Custom Domain */}
              <Card className="border-gray-800 bg-gray-900/50">
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm font-medium text-green-400 flex items-center gap-2">
                    <Globe className="h-4 w-4" />
                    Custom Domain
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="space-y-1.5">
                    <Label className="text-gray-400 text-xs">Custom Domain (optional)</Label>
                    <Input
                      value={editForm.custom_domain}
                      onChange={(e) => setEditForm((f) => ({ ...f, custom_domain: e.target.value.toLowerCase().trim() }))}
                      className="bg-gray-800 border-gray-700 text-white"
                      placeholder="abcschool.com"
                    />
                  </div>

                  {/* DNS Instructions */}
                  <div className="bg-gray-800/50 border border-gray-700 rounded-lg p-3 space-y-2">
                    <p className="text-xs font-medium text-gray-300 flex items-center gap-1.5">
                      <Info className="h-3.5 w-3.5 text-amber-400" />
                      DNS Configuration Instructions
                    </p>
                    <p className="text-xs text-gray-500">
                      Point the domain&apos;s DNS <strong className="text-gray-400">A record</strong> to{" "}
                      <code className="bg-gray-700 px-1 py-0.5 rounded text-amber-300">143.198.XXX.XXX</code>{" "}
                      or add a <strong className="text-gray-400">CNAME record</strong> pointing to{" "}
                      <code className="bg-gray-700 px-1 py-0.5 rounded text-amber-300">kynexsis.com</code>
                    </p>
                  </div>

                  {editForm.custom_domain && (
                    <>
                      {/* Verification Status */}
                      <div className="flex items-center gap-2">
                        <Badge variant="outline" className="bg-amber-500/10 text-amber-400 border-amber-500/30">
                          <Clock className="h-3 w-3 mr-1" />
                          DNS Verification Pending
                        </Badge>
                      </div>

                      {/* Preview */}
                      <div className="bg-green-500/10 border border-green-500/20 rounded-lg p-3">
                        <p className="text-xs text-green-300 flex items-center gap-1.5">
                          <Globe className="h-3.5 w-3.5" />
                          Your custom URL:{" "}
                          <a
                            href={`https://${editForm.custom_domain}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="font-mono underline"
                          >
                            https://{editForm.custom_domain}
                          </a>
                          <ExternalLink className="h-3 w-3" />
                        </p>
                      </div>
                    </>
                  )}
                </CardContent>
              </Card>

              {/* SSL Status */}
              <Card className="border-gray-800 bg-gray-900/50">
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm font-medium text-purple-400 flex items-center gap-2">
                    <Shield className="h-4 w-4" />
                    SSL Certificate
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="flex items-center gap-3">
                    <Badge variant="outline" className="bg-green-500/10 text-green-400 border-green-500/30">
                      <Lock className="h-3 w-3 mr-1" />
                      Auto (Let&apos;s Encrypt)
                    </Badge>
                    <span className="text-xs text-gray-500">
                      SSL certificates are automatically provisioned and renewed.
                    </span>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>

            {/* ===== Tab 3: Plan & Billing ===== */}
            <TabsContent value="plan" className="space-y-4 mt-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label className="text-gray-400 text-xs">Current Plan</Label>
                  <Select
                    value={editForm.plan_id || "none"}
                    onValueChange={(v) => setEditForm((f) => ({ ...f, plan_id: v === "none" ? "" : v }))}
                  >
                    <SelectTrigger className="bg-gray-900 border-gray-700 text-white">
                      <SelectValue placeholder="Select plan" />
                    </SelectTrigger>
                    <SelectContent className="bg-[#0d0d14] border-gray-800">
                      <SelectItem value="none">No Plan</SelectItem>
                      {plans.map((p) => (
                        <SelectItem key={p.id} value={p.id}>
                          {p.name} {p.tier_level ? `(Tier ${p.tier_level})` : ""}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label className="text-gray-400 text-xs">Subscription Status</Label>
                  <div className="pt-2">
                    <Badge variant="outline" className={statusBadge[editSchool?.subscription_status || "trial"] || statusBadge.trial}>
                      {editSchool?.subscription_status || "trial"}
                    </Badge>
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label className="text-gray-400 text-xs">Student Count</Label>
                  <div className="flex items-center gap-2 pt-2">
                    <GraduationCap className="h-4 w-4 text-purple-400" />
                    <span className="text-white font-medium">{editSchool?.current_students_count || 0}</span>
                    {plans.find((p) => p.id === editForm.plan_id)?.max_students && (
                      <span className="text-gray-500 text-xs">/ {plans.find((p) => p.id === editForm.plan_id)?.max_students} limit</span>
                    )}
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label className="text-gray-400 text-xs">Staff Count</Label>
                  <div className="flex items-center gap-2 pt-2">
                    <Users className="h-4 w-4 text-blue-400" />
                    <span className="text-white font-medium">{editSchool?.current_staff_count || 0}</span>
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label className="text-gray-400 text-xs">Billing Email</Label>
                  <Input
                    value={editForm.billing_email}
                    onChange={(e) => setEditForm((f) => ({ ...f, billing_email: e.target.value }))}
                    className="bg-gray-900 border-gray-700 text-white"
                    placeholder="billing@school.com"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-gray-400 text-xs">Currency</Label>
                  <Select
                    value={editForm.currency || "USD"}
                    onValueChange={(v) => setEditForm((f) => ({ ...f, currency: v }))}
                  >
                    <SelectTrigger className="bg-gray-900 border-gray-700 text-white">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="bg-[#0d0d14] border-gray-800">
                      <SelectItem value="USD">USD ($)</SelectItem>
                      <SelectItem value="PKR">PKR (₨)</SelectItem>
                      <SelectItem value="EUR">EUR (€)</SelectItem>
                      <SelectItem value="GBP">GBP (£)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              {editSchool?.trial_ends_at && (
                <div className="bg-amber-500/10 border border-amber-500/20 rounded-lg p-3">
                  <p className="text-xs text-amber-300 flex items-center gap-1.5">
                    <Clock className="h-3.5 w-3.5" />
                    Trial ends: {new Date(editSchool.trial_ends_at).toLocaleDateString()}
                  </p>
                </div>
              )}
            </TabsContent>

            {/* ===== Tab 4: Features ===== */}
            <TabsContent value="features" className="space-y-4 mt-4">
              <Card className="border-gray-800 bg-gray-900/50">
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm font-medium text-gray-300">Feature Flags</CardTitle>
                  <p className="text-xs text-gray-500">Read-only. Feature flags are managed at the plan level or per-school via Feature Flags page.</p>
                </CardHeader>
                <CardContent>
                  {featureFlags.length === 0 ? (
                    <p className="text-xs text-gray-600 py-4 text-center">No feature flags configured for this school.</p>
                  ) : (
                    <div className="space-y-2">
                      {featureFlags.map((flag) => (
                        <div
                          key={flag.feature_key}
                          className="flex items-center justify-between rounded-lg border border-gray-800 p-3"
                        >
                          <span className="text-sm text-gray-300">
                            {flag.feature_key.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())}
                          </span>
                          <Badge
                            variant="outline"
                            className={
                              flag.is_enabled
                                ? "bg-green-500/10 text-green-400 border-green-500/30"
                                : "bg-gray-500/10 text-gray-500 border-gray-700"
                            }
                          >
                            {flag.is_enabled ? "Enabled" : "Disabled"}
                          </Badge>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Module Access */}
              <Card className="border-gray-800 bg-gray-900/50">
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm font-medium text-gray-300">Module Access</CardTitle>
                  <p className="text-xs text-gray-500">Modules available based on the school&apos;s subscription plan.</p>
                </CardHeader>
                <CardContent>
                  <div className="flex flex-wrap gap-2">
                    {["Attendance", "Exams", "Finance", "Library", "Transport", "Hostel", "SMS", "Parent Portal"].map(
                      (mod) => (
                        <Badge key={mod} variant="outline" className="bg-blue-500/10 text-blue-300 border-blue-500/20">
                          {mod}
                        </Badge>
                      )
                    )}
                  </div>
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>

          {/* Save feedback */}
          {saveMsg && (
            <div
              className={`mt-3 rounded-lg p-3 text-sm flex items-center gap-2 ${
                saveMsg.type === "success"
                  ? "bg-green-500/10 border border-green-500/20 text-green-400"
                  : "bg-red-500/10 border border-red-500/20 text-red-400"
              }`}
            >
              {saveMsg.type === "success" ? <CheckCircle2 className="h-4 w-4" /> : <AlertCircle className="h-4 w-4" />}
              {saveMsg.text}
            </div>
          )}

          <DialogFooter className="mt-4">
            <Button variant="ghost" onClick={() => setShowEdit(false)} className="text-gray-400 hover:text-gray-200">
              Cancel
            </Button>
            <Button onClick={handleSave} disabled={saving} className="bg-blue-600 hover:bg-blue-700 text-white">
              {saving ? (
                <>
                  <Loader2 className="h-4 w-4 mr-1.5 animate-spin" />
                  Saving...
                </>
              ) : (
                <>
                  <Save className="h-4 w-4 mr-1.5" />
                  Save Changes
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ==================== Delete Confirmation Dialog ==================== */}
      <Dialog open={!!deleteTarget} onOpenChange={() => setDeleteTarget(null)}>
        <DialogContent className="bg-[#0d0d14] border-gray-800 text-white max-w-md">
          <DialogHeader>
            <DialogTitle className="text-red-400">Confirm Delete</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <p className="text-gray-300 text-sm">
              Are you sure you want to delete <strong>{deleteTarget?.name}</strong>?
            </p>
            {deleteTarget && deleteTarget.current_students_count > 0 && (
              <div className="bg-red-500/10 border border-red-500/20 rounded-lg p-3">
                <p className="text-xs text-red-400 flex items-center gap-1.5">
                  <AlertCircle className="h-3.5 w-3.5" />
                  This school has {deleteTarget.current_students_count} students. Remove all students before deleting.
                </p>
              </div>
            )}
            <p className="text-xs text-gray-500">
              This is a soft delete — school data will be preserved for compliance purposes.
            </p>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setDeleteTarget(null)} className="text-gray-400">
              Cancel
            </Button>
            <Button
              onClick={handleDelete}
              disabled={deleting || (deleteTarget?.current_students_count || 0) > 0}
              className="bg-red-600 hover:bg-red-700 text-white"
            >
              {deleting ? (
                <>
                  <Loader2 className="h-4 w-4 mr-1.5 animate-spin" />
                  Deleting...
                </>
              ) : (
                <>
                  <Trash2 className="h-4 w-4 mr-1.5" />
                  Delete School
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
