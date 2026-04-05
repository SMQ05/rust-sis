"use client";

import { useState, useEffect, useCallback } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Loader2, Plus, RefreshCw, School, Settings2, Trash2 } from "lucide-react";
import { saasOwnerApi } from "@/lib/api";

// ============================================================================
// Types
// ============================================================================

interface FeatureFlag {
  id: string;
  feature_key: string;
  feature_name: string;
  description: string | null;
  enabled_for: string; // "all" | "tenants" | "users" | "none"
  enabled_entities: unknown;
  rollout_percentage: number;
  category: string | null;
  created_at: string;
  updated_at: string;
  schools_enabled: number;
  schools_total: number;
}

interface SchoolFeatureFlagDetail {
  school_id: string;
  school_name: string;
  feature_flag_id: string;
  feature_key: string;
  feature_name: string;
  is_enabled: boolean;
  source: string;
  notes: string | null;
  valid_from: string | null;
  valid_until: string | null;
}

interface SchoolBasic {
  id: string;
  name: string;
  status: string;
}

// ============================================================================
// Main Page Component
// ============================================================================

export default function FeatureFlagsPage() {
  const [flags, setFlags] = useState<FeatureFlag[]>([]);
  const [loading, setLoading] = useState(true);
  const [toggling, setToggling] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [categoryFilter, setCategoryFilter] = useState<string>("all");

  // Create dialog
  const [showCreate, setShowCreate] = useState(false);
  const [creating, setCreating] = useState(false);
  const [newFlag, setNewFlag] = useState({
    feature_key: "",
    feature_name: "",
    description: "",
    category: "system",
    enabled_for: "none",
    rollout_percentage: 100,
  });

  // School flags dialog
  const [showSchoolFlags, setShowSchoolFlags] = useState(false);
  const [selectedFlag, setSelectedFlag] = useState<FeatureFlag | null>(null);
  const [schoolFlags, setSchoolFlags] = useState<SchoolFeatureFlagDetail[]>([]);
  const [schools, setSchools] = useState<SchoolBasic[]>([]);
  const [loadingSchoolFlags, setLoadingSchoolFlags] = useState(false);

  // ============================================================================
  // Data Fetching
  // ============================================================================

  const fetchFlags = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const params = categoryFilter !== "all" ? { category: categoryFilter } : undefined;
      const response = await saasOwnerApi.getFeatureFlags(params);
      const data = (response as unknown as { data: FeatureFlag[] }).data ?? (response as unknown as FeatureFlag[]);
      setFlags(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error("Failed to fetch feature flags:", err);
      setError("Failed to load feature flags. Backend may be unavailable.");
      setFlags([]);
    } finally {
      setLoading(false);
    }
  }, [categoryFilter]);

  const fetchSchools = useCallback(async () => {
    try {
      const response = await saasOwnerApi.getTenants({ page: 1, per_page: 500 });
      // API returns { items: [...], total: number, ... }
      const data = response as { items?: SchoolBasic[]; data?: SchoolBasic[] };
      const schoolList = data?.items ?? data?.data ?? (Array.isArray(data) ? data : []) as SchoolBasic[];
      setSchools(schoolList);
    } catch {
      setSchools([]);
    }
  }, []);

  useEffect(() => {
    fetchFlags();
  }, [fetchFlags]);

  // ============================================================================
  // Global Toggle
  // ============================================================================

  const handleToggle = async (flag: FeatureFlag) => {
    try {
      setToggling(flag.id);
      const newStatus = flag.enabled_for === "all" ? "none" : "all";
      await saasOwnerApi.toggleFeatureFlag(flag.id, newStatus);
      await fetchFlags();
    } catch (err) {
      console.error("Toggle failed:", err);
      setError("Failed to toggle feature flag.");
    } finally {
      setToggling(null);
    }
  };

  // ============================================================================
  // Create Feature Flag
  // ============================================================================

  const handleCreate = async () => {
    if (!newFlag.feature_key || !newFlag.feature_name) return;
    try {
      setCreating(true);
      await saasOwnerApi.createFeatureFlag({
        feature_key: newFlag.feature_key,
        feature_name: newFlag.feature_name,
        description: newFlag.description || undefined,
        category: newFlag.category,
        enabled_for: newFlag.enabled_for,
        rollout_percentage: newFlag.rollout_percentage,
      });
      setShowCreate(false);
      setNewFlag({ feature_key: "", feature_name: "", description: "", category: "system", enabled_for: "none", rollout_percentage: 100 });
      await fetchFlags();
    } catch (err) {
      console.error("Create failed:", err);
      setError("Failed to create feature flag.");
    } finally {
      setCreating(false);
    }
  };

  // ============================================================================
  // Delete Feature Flag
  // ============================================================================

  const handleDelete = async (id: string) => {
    if (!confirm("Are you sure you want to delete this feature flag? This will also remove all per-school overrides.")) return;
    try {
      await saasOwnerApi.deleteFeatureFlag(id);
      await fetchFlags();
    } catch (err) {
      console.error("Delete failed:", err);
      setError("Failed to delete feature flag.");
    }
  };

  // ============================================================================
  // School Feature Flags
  // ============================================================================

  const openSchoolFlags = async (flag: FeatureFlag) => {
    setSelectedFlag(flag);
    setShowSchoolFlags(true);
    setLoadingSchoolFlags(true);

    // Fetch schools first and get the result directly
    let schoolsList: SchoolBasic[] = [];
    try {
      const response = await saasOwnerApi.getTenants({ page: 1, per_page: 500 });
      // Handle different response formats
      const raw = response as Record<string, unknown>;
      if (Array.isArray(raw)) {
        schoolsList = raw as SchoolBasic[];
      } else if (raw && typeof raw === "object") {
        schoolsList = (raw.items || raw.data || raw.schools || []) as SchoolBasic[];
      }
      setSchools(schoolsList);
    } catch (err) {
      console.error("Failed to fetch schools:", err);
      setSchools([]);
    }

    try {
      // We need to fetch school-level overrides for this flag
      // The endpoint returns all flags for a school, so we aggregate from all schools
      // For efficiency, we check schools that have overrides
      const flagSchoolData: SchoolFeatureFlagDetail[] = [];

      // Fetch from each active school (up to reasonable limit)
      for (const school of schoolsList.slice(0, 50)) {
        try {
          const resp = await saasOwnerApi.getSchoolFeatureFlags(school.id);
          const respData = resp as { data?: SchoolFeatureFlagDetail[] } | SchoolFeatureFlagDetail[];
          const data = (respData as { data: SchoolFeatureFlagDetail[] }).data ?? respData;
          const arr = Array.isArray(data) ? data : [];
          const match = arr.find((sf: SchoolFeatureFlagDetail) => sf.feature_flag_id === flag.id);
          if (match) {
            flagSchoolData.push(match);
          }
        } catch {
          // School may not have any overrides
        }
      }
      setSchoolFlags(flagSchoolData);
    } catch {
      setSchoolFlags([]);
    } finally {
      setLoadingSchoolFlags(false);
    }
  };

  const handleSchoolFlagToggle = async (schoolId: string, flagId: string, currentEnabled: boolean) => {
    try {
      await saasOwnerApi.setSchoolFeatureFlag(schoolId, flagId, {
        is_enabled: !currentEnabled,
        source: "manual",
        notes: "Toggled from super-admin panel",
      });
      // Refresh school flags
      if (selectedFlag) {
        await openSchoolFlags(selectedFlag);
      }
      await fetchFlags();
    } catch (err) {
      console.error("School flag toggle failed:", err);
    }
  };

  const handleSyncSubscription = async (schoolId: string) => {
    try {
      await saasOwnerApi.syncSubscriptionFlags(schoolId);
      if (selectedFlag) {
        await openSchoolFlags(selectedFlag);
      }
      await fetchFlags();
    } catch (err) {
      console.error("Subscription sync failed:", err);
    }
  };

  // ============================================================================
  // Computed Values
  // ============================================================================

  const enabledCount = flags.filter((f) => f.enabled_for === "all").length;
  const categories = [...new Set(flags.map((f) => f.category || "uncategorized"))].sort();

  const filteredFlags = categoryFilter === "all"
    ? flags
    : flags.filter((f) => (f.category || "uncategorized") === categoryFilter);

  // ============================================================================
  // Render
  // ============================================================================

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Feature Flags</h1>
          <p className="text-gray-400 mt-1">
            Manage platform features globally and per-school. Changes sync to Redis for real-time enforcement.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            className="border-gray-700 text-gray-300 hover:bg-gray-800"
            onClick={() => fetchFlags()}
            disabled={loading}
          >
            <RefreshCw className={`h-4 w-4 mr-1 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </Button>
          <Button
            className="bg-blue-600 hover:bg-blue-700 text-white"
            onClick={() => setShowCreate(true)}
          >
            <Plus className="h-4 w-4 mr-1" />
            Add Flag
          </Button>
        </div>
      </div>

      {/* Error Banner */}
      {error && (
        <div className="rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-red-400 text-sm">
          {error}
          <button className="ml-2 underline" onClick={() => setError(null)}>dismiss</button>
        </div>
      )}

      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        <Card className="border-gray-800 bg-[#0d0d14]">
          <CardContent className="p-4">
            <p className="text-2xl font-bold text-white">{flags.length}</p>
            <p className="text-xs text-gray-500">Total Flags</p>
          </CardContent>
        </Card>
        <Card className="border-gray-800 bg-[#0d0d14]">
          <CardContent className="p-4">
            <p className="text-2xl font-bold text-green-400">{enabledCount}</p>
            <p className="text-xs text-gray-500">Globally Enabled</p>
          </CardContent>
        </Card>
        <Card className="border-gray-800 bg-[#0d0d14]">
          <CardContent className="p-4">
            <p className="text-2xl font-bold text-gray-400">{flags.length - enabledCount}</p>
            <p className="text-xs text-gray-500">Disabled / Tenant-Only</p>
          </CardContent>
        </Card>
        <Card className="border-gray-800 bg-[#0d0d14]">
          <CardContent className="p-4">
            <p className="text-2xl font-bold text-blue-400">{categories.length}</p>
            <p className="text-xs text-gray-500">Categories</p>
          </CardContent>
        </Card>
      </div>

      {/* Category Filter */}
      <div className="flex items-center gap-2">
        <Label className="text-gray-400 text-sm">Filter by category:</Label>
        <Select value={categoryFilter} onValueChange={setCategoryFilter}>
          <SelectTrigger className="w-[200px] bg-[#0d0d14] border-gray-700 text-gray-200">
            <SelectValue />
          </SelectTrigger>
          <SelectContent className="bg-[#0d0d14] border-gray-700 text-white">
            <SelectItem value="all" className="text-white focus:bg-gray-700 focus:text-white">All Categories</SelectItem>
            {categories.map((cat) => (
              <SelectItem key={cat} value={cat} className="text-white focus:bg-gray-700 focus:text-white">{cat}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Flags Table */}
      <Card className="border-gray-800 bg-[#0d0d14]">
        <CardContent className="p-0">
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-6 w-6 animate-spin text-blue-500" />
              <span className="ml-2 text-gray-400">Loading feature flags...</span>
            </div>
          ) : filteredFlags.length === 0 ? (
            <div className="text-center py-12 text-gray-500">
              No feature flags found. Create one to get started.
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="border-gray-800 hover:bg-transparent">
                  <TableHead className="text-gray-500">Flag</TableHead>
                  <TableHead className="text-gray-500">Key</TableHead>
                  <TableHead className="text-gray-500">Category</TableHead>
                  <TableHead className="text-gray-500">Status</TableHead>
                  <TableHead className="text-gray-500">Schools</TableHead>
                  <TableHead className="text-gray-500">Rollout</TableHead>
                  <TableHead className="text-gray-500 text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredFlags.map((flag) => (
                  <TableRow key={flag.id} className="border-gray-800 hover:bg-gray-800/30">
                    <TableCell>
                      <div>
                        <p className="font-medium text-white">{flag.feature_name}</p>
                        <p className="text-xs text-gray-500">{flag.description || "No description"}</p>
                      </div>
                    </TableCell>
                    <TableCell>
                      <code className="text-xs bg-gray-800 px-2 py-1 rounded text-blue-400">
                        {flag.feature_key}
                      </code>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline" className="bg-gray-800/50 text-gray-300 border-gray-700">
                        {flag.category || "uncategorized"}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant="outline"
                        className={
                          flag.enabled_for === "all"
                            ? "bg-green-500/10 text-green-400 border-green-500/30"
                            : flag.enabled_for === "tenants"
                            ? "bg-blue-500/10 text-blue-400 border-blue-500/30"
                            : flag.enabled_for === "users"
                            ? "bg-purple-500/10 text-purple-400 border-purple-500/30"
                            : "bg-gray-500/10 text-gray-400 border-gray-500/30"
                        }
                      >
                        {flag.enabled_for === "all" ? "Global ON" :
                         flag.enabled_for === "tenants" ? "Per-School" :
                         flag.enabled_for === "users" ? "Per-User" : "Disabled"}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <span className="text-sm text-gray-300">
                        {flag.schools_enabled}/{flag.schools_total}
                      </span>
                    </TableCell>
                    <TableCell>
                      <span className="text-sm text-gray-300">{flag.rollout_percentage}%</span>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-2">
                        <Button
                          variant="ghost"
                          size="sm"
                          className="text-blue-400 hover:text-blue-300 hover:bg-blue-500/10"
                          onClick={() => openSchoolFlags(flag)}
                          title="Manage per-school flags"
                        >
                          <School className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="text-red-400 hover:text-red-300 hover:bg-red-500/10"
                          onClick={() => handleDelete(flag.id)}
                          title="Delete flag"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                        <Switch
                          checked={flag.enabled_for === "all"}
                          disabled={toggling === flag.id}
                          onCheckedChange={() => handleToggle(flag)}
                        />
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* ================================================================ */}
      {/* Create Feature Flag Dialog */}
      {/* ================================================================ */}
      <Dialog open={showCreate} onOpenChange={setShowCreate}>
        <DialogContent className="bg-[#0d0d14] border-gray-800 text-white sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle>Create Feature Flag</DialogTitle>
            <DialogDescription className="text-gray-400">
              Add a new feature flag. It will be synced to Redis for real-time checks.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div>
              <Label className="text-gray-300">Feature Key *</Label>
              <Input
                className="bg-gray-900 border-gray-700 text-white mt-1"
                placeholder="e.g. ai_chatbot"
                value={newFlag.feature_key}
                onChange={(e) => setNewFlag({ ...newFlag, feature_key: e.target.value })}
              />
              <p className="text-xs text-gray-500 mt-1">Unique identifier, lowercase with underscores</p>
            </div>
            <div>
              <Label className="text-gray-300">Display Name *</Label>
              <Input
                className="bg-gray-900 border-gray-700 text-white mt-1"
                placeholder="e.g. AI Chatbot"
                value={newFlag.feature_name}
                onChange={(e) => setNewFlag({ ...newFlag, feature_name: e.target.value })}
              />
            </div>
            <div>
              <Label className="text-gray-300">Description</Label>
              <Input
                className="bg-gray-900 border-gray-700 text-white mt-1"
                placeholder="Short description of the feature"
                value={newFlag.description}
                onChange={(e) => setNewFlag({ ...newFlag, description: e.target.value })}
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label className="text-gray-300">Category</Label>
                <Select value={newFlag.category} onValueChange={(v) => setNewFlag({ ...newFlag, category: v })}>
                  <SelectTrigger className="bg-gray-900 border-gray-700 text-white mt-1">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-[#0d0d14] border-gray-700 text-white">
                    <SelectItem value="system" className="text-white focus:bg-gray-700 focus:text-white">System</SelectItem>
                    <SelectItem value="admissions" className="text-white focus:bg-gray-700 focus:text-white">Admissions</SelectItem>
                    <SelectItem value="analytics" className="text-white focus:bg-gray-700 focus:text-white">Analytics</SelectItem>
                    <SelectItem value="attendance" className="text-white focus:bg-gray-700 focus:text-white">Attendance</SelectItem>
                    <SelectItem value="communication" className="text-white focus:bg-gray-700 focus:text-white">Communication</SelectItem>
                    <SelectItem value="documents" className="text-white focus:bg-gray-700 focus:text-white">Documents</SelectItem>
                    <SelectItem value="finance" className="text-white focus:bg-gray-700 focus:text-white">Finance</SelectItem>
                    <SelectItem value="integration" className="text-white focus:bg-gray-700 focus:text-white">Integration</SelectItem>
                    <SelectItem value="exam" className="text-white focus:bg-gray-700 focus:text-white">Exam</SelectItem>
                    <SelectItem value="library" className="text-white focus:bg-gray-700 focus:text-white">Library</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-gray-300">Initial Status</Label>
                <Select value={newFlag.enabled_for} onValueChange={(v) => setNewFlag({ ...newFlag, enabled_for: v })}>
                  <SelectTrigger className="bg-gray-900 border-gray-700 text-white mt-1">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-[#0d0d14] border-gray-700 text-white">
                    <SelectItem value="all" className="text-white focus:bg-gray-700 focus:text-white">Global ON</SelectItem>
                    <SelectItem value="tenants" className="text-white focus:bg-gray-700 focus:text-white">Per-School Only</SelectItem>
                    <SelectItem value="none" className="text-white focus:bg-gray-700 focus:text-white">Disabled</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div>
              <Label className="text-gray-300">Rollout Percentage</Label>
              <Input
                type="number"
                min={0}
                max={100}
                className="bg-gray-900 border-gray-700 text-white mt-1"
                value={newFlag.rollout_percentage}
                onChange={(e) => setNewFlag({ ...newFlag, rollout_percentage: parseInt(e.target.value) || 100 })}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowCreate(false)} className="bg-transparent border-gray-700 text-gray-300 hover:bg-gray-800 hover:text-white">
              Cancel
            </Button>
            <Button
              className="bg-blue-600 hover:bg-blue-700 text-white"
              onClick={handleCreate}
              disabled={creating || !newFlag.feature_key || !newFlag.feature_name}
            >
              {creating ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : null}
              Create Flag
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ================================================================ */}
      {/* Per-School Feature Flags Dialog */}
      {/* ================================================================ */}
      <Dialog open={showSchoolFlags} onOpenChange={setShowSchoolFlags}>
        <DialogContent className="bg-[#0d0d14] border-gray-800 text-white sm:max-w-[700px] max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Settings2 className="h-5 w-5 text-blue-400" />
              Per-School Configuration: {selectedFlag?.feature_name}
            </DialogTitle>
            <DialogDescription className="text-gray-400">
              Override this feature flag for individual schools. Schools inherit the global setting unless overridden.
              Source indicates how the override was applied (subscription, manual, trial, or contract).
            </DialogDescription>
          </DialogHeader>

          {loadingSchoolFlags ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="h-5 w-5 animate-spin text-blue-500" />
              <span className="ml-2 text-gray-400">Loading school overrides...</span>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Global status info */}
              <Card className="border-gray-700 bg-gray-900/50">
                <CardContent className="p-3 text-sm">
                  <span className="text-gray-400">Global status: </span>
                  <Badge className={
                    selectedFlag?.enabled_for === "all"
                      ? "bg-green-500/20 text-green-400"
                      : selectedFlag?.enabled_for === "tenants"
                      ? "bg-blue-500/20 text-blue-400"
                      : "bg-gray-500/20 text-gray-400"
                  }>
                    {selectedFlag?.enabled_for === "all" ? "Enabled for All" :
                     selectedFlag?.enabled_for === "tenants" ? "Per-School" : "Disabled"}
                  </Badge>
                  <span className="ml-4 text-gray-400">
                    Schools with override: {schoolFlags.length}
                  </span>
                </CardContent>
              </Card>

              {/* School overrides */}
              {schoolFlags.length > 0 && (
                <Card className="border-gray-700 bg-gray-900/30">
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm text-gray-300">Active Overrides</CardTitle>
                  </CardHeader>
                  <CardContent className="p-0">
                    <Table>
                      <TableHeader>
                        <TableRow className="border-gray-700 hover:bg-transparent">
                          <TableHead className="text-gray-500 text-xs">School</TableHead>
                          <TableHead className="text-gray-500 text-xs">Source</TableHead>
                          <TableHead className="text-gray-500 text-xs">Status</TableHead>
                          <TableHead className="text-gray-500 text-xs">Valid Until</TableHead>
                          <TableHead className="text-gray-500 text-xs text-right">Actions</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {schoolFlags.map((sf) => (
                          <TableRow key={`${sf.school_id}-${sf.feature_flag_id}`} className="border-gray-700">
                            <TableCell className="text-sm text-white">{sf.school_name}</TableCell>
                            <TableCell>
                              <Badge variant="outline" className={
                                sf.source === "subscription" ? "text-blue-400 border-blue-500/30" :
                                sf.source === "contract" ? "text-purple-400 border-purple-500/30" :
                                sf.source === "trial" ? "text-yellow-400 border-yellow-500/30" :
                                "text-gray-400 border-gray-500/30"
                              }>
                                {sf.source}
                              </Badge>
                            </TableCell>
                            <TableCell>
                              <Badge className={sf.is_enabled ? "bg-green-500/20 text-green-400" : "bg-red-500/20 text-red-400"}>
                                {sf.is_enabled ? "Enabled" : "Disabled"}
                              </Badge>
                            </TableCell>
                            <TableCell className="text-xs text-gray-400">
                              {sf.valid_until ? new Date(sf.valid_until).toLocaleDateString() : "—"}
                            </TableCell>
                            <TableCell className="text-right">
                              <div className="flex items-center justify-end gap-2">
                                <Switch
                                  checked={sf.is_enabled}
                                  onCheckedChange={() => handleSchoolFlagToggle(sf.school_id, sf.feature_flag_id, sf.is_enabled)}
                                />
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  className="text-blue-400 hover:text-blue-300 text-xs"
                                  onClick={() => handleSyncSubscription(sf.school_id)}
                                  title="Re-sync from subscription plan"
                                >
                                  <RefreshCw className="h-3 w-3" />
                                </Button>
                              </div>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </CardContent>
                </Card>
              )}

              {/* Quick-add school override - Improved UI */}
              {schools.length > 0 && selectedFlag && (
                <Card className="border-gray-700 bg-gray-900/30">
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm text-gray-300">Manage School Access</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-xs text-gray-500 mb-3">
                      Toggle features ON/OFF for each school. Enabled schools will have this feature active.
                    </p>
                    <div className="max-h-64 overflow-y-auto border border-gray-700 rounded-lg">
                      <Table>
                        <TableHeader>
                          <TableRow className="border-gray-700 hover:bg-transparent">
                            <TableHead className="text-gray-500 text-xs">School Name</TableHead>
                            <TableHead className="text-gray-500 text-xs">Status</TableHead>
                            <TableHead className="text-gray-500 text-xs text-right">Action</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {schools.slice(0, 50).map((school) => {
                            const existingFlag = schoolFlags.find((sf) => sf.school_id === school.id);
                            const isEnabled = existingFlag?.is_enabled ?? (selectedFlag.enabled_for === "all");
                            return (
                              <TableRow key={school.id} className="border-gray-700">
                                <TableCell className="text-sm text-white">{school.name}</TableCell>
                                <TableCell>
                                  <Badge className={isEnabled ? "bg-green-500/20 text-green-400" : "bg-gray-500/20 text-gray-400"}>
                                    {isEnabled ? "Enabled" : "Disabled"}
                                  </Badge>
                                </TableCell>
                                <TableCell className="text-right">
                                  <Switch
                                    checked={isEnabled}
                                    onCheckedChange={() => handleSchoolFlagToggle(school.id, selectedFlag.id, isEnabled)}
                                  />
                                </TableCell>
                              </TableRow>
                            );
                          })}
                        </TableBody>
                      </Table>
                    </div>
                    {schools.length > 50 && (
                      <p className="text-xs text-gray-500 mt-2">Showing first 50 of {schools.length} schools</p>
                    )}
                  </CardContent>
                </Card>
              )}
            </div>
          )}

          <DialogFooter>
            <Button variant="outline" onClick={() => setShowSchoolFlags(false)} className="bg-transparent border-gray-700 text-gray-300 hover:bg-gray-800 hover:text-white">
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
