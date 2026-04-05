'use client';

import { useEffect, useState, useCallback } from 'react';
import { saasApi } from '@/lib/api/client';
import {
  Package,
  Plus,
  Edit2,
  Trash2,
  Star,
  StarOff,
  Check,
  X,
  Loader2,
  Search,
  DollarSign,
  Users,
  ToggleLeft,
  ToggleRight,
  ChevronDown,
  ChevronUp,
  Shield,
  Zap,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

interface Plan {
  id: string;
  name: string;
  slug: string;
  description: string;
  price_monthly: number;
  price_yearly: number;
  max_students: number;
  max_staff: number;
  max_campuses: number;
  is_active: boolean;
  is_featured: boolean;
  trial_days: number;
  sort_order: number;
  features: string[];
  created_at: string;
  updated_at: string;
  subscriber_count?: number;
}

interface Module {
  id: string;
  name: string;
  slug: string;
  description: string;
  category: string;
  is_core: boolean;
  is_active: boolean;
}

interface PlanModule {
  module_id: string;
  module_name: string;
  module_slug: string;
  category: string;
  is_core: boolean;
  is_enabled: boolean;
}

interface FeatureFlag {
  id: string;
  flag_key: string;
  name: string;
  description: string;
  is_enabled: boolean;
}

interface PlanFormData {
  name: string;
  slug: string;
  description: string;
  price_monthly: number;
  price_yearly: number;
  max_students: number;
  max_staff: number;
  max_campuses: number;
  trial_days: number;
  sort_order: number;
  is_active: boolean;
  features: string;
}

const defaultFormData: PlanFormData = {
  name: '',
  slug: '',
  description: '',
  price_monthly: 0,
  price_yearly: 0,
  max_students: 100,
  max_staff: 20,
  max_campuses: 1,
  trial_days: 14,
  sort_order: 0,
  is_active: true,
  features: '',
};

export default function PlansPage() {
  const [plans, setPlans] = useState<Plan[]>([]);
  const [modules, setModules] = useState<Module[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  // Dialog states
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [showEditDialog, setShowEditDialog] = useState(false);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [showModuleDialog, setShowModuleDialog] = useState(false);
  const [showFlagsDialog, setShowFlagsDialog] = useState(false);

  const [selectedPlan, setSelectedPlan] = useState<Plan | null>(null);
  const [formData, setFormData] = useState<PlanFormData>(defaultFormData);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  // Module matrix
  const [planModules, setPlanModules] = useState<PlanModule[]>([]);
  const [loadingModules, setLoadingModules] = useState(false);

  // Feature flags
  const [planFlags, setPlanFlags] = useState<FeatureFlag[]>([]);
  const [loadingFlags, setLoadingFlags] = useState(false);

  // Expanded plan cards for mobile
  const [expandedPlan, setExpandedPlan] = useState<string | null>(null);

  const fetchPlans = useCallback(async () => {
    try {
      setLoading(true);
      const data = await saasApi.get<Plan[] | { plans: Plan[] }>('/saas/plans');
      const planList = Array.isArray(data) ? data : (data.plans || []);
      setPlans(planList);
    } catch (err) {
      console.error('Failed to fetch plans:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchModules = useCallback(async () => {
    try {
      const data = await saasApi.get<Module[] | { modules: Module[] }>('/saas/modules');
      const moduleList = Array.isArray(data) ? data : (data.modules || []);
      setModules(moduleList);
    } catch (err) {
      console.error('Failed to fetch modules:', err);
    }
  }, []);

  useEffect(() => {
    fetchPlans();
    fetchModules();
  }, [fetchPlans, fetchModules]);

  // Auto-generate slug from name
  const handleNameChange = (name: string) => {
    setFormData((prev) => ({
      ...prev,
      name,
      slug: name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, ''),
    }));
  };

  const handleCreatePlan = async () => {
    try {
      setSaving(true);
      setError('');
      const payload = {
        ...formData,
        features: formData.features
          .split('\n')
          .map((f) => f.trim())
          .filter(Boolean),
      };
      await saasApi.post('/saas/plans', payload);
      setShowCreateDialog(false);
      setFormData(defaultFormData);
      fetchPlans();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to create plan');
    } finally {
      setSaving(false);
    }
  };

  const handleEditPlan = async () => {
    if (!selectedPlan) return;
    try {
      setSaving(true);
      setError('');
      const payload = {
        ...formData,
        features: formData.features
          .split('\n')
          .map((f) => f.trim())
          .filter(Boolean),
      };
      await saasApi.put(`/saas/plans/${selectedPlan.id}`, payload);
      setShowEditDialog(false);
      setSelectedPlan(null);
      fetchPlans();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to update plan');
    } finally {
      setSaving(false);
    }
  };

  const handleDeletePlan = async () => {
    if (!selectedPlan) return;
    try {
      setSaving(true);
      await saasApi.delete(`/saas/plans/${selectedPlan.id}`);
      setShowDeleteDialog(false);
      setSelectedPlan(null);
      fetchPlans();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to delete plan');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleFeatured = async (plan: Plan) => {
    try {
      await saasApi.post(`/saas/plans/${plan.id}/toggle-featured`);
      fetchPlans();
    } catch (err) {
      console.error('Failed to toggle featured:', err);
    }
  };

  // Module matrix handlers
  const openModuleMatrix = async (plan: Plan) => {
    setSelectedPlan(plan);
    setShowModuleDialog(true);
    setLoadingModules(true);
    try {
      const data = await saasApi.get<PlanModule[] | { modules: PlanModule[] }>(
        `/saas/plans/${plan.id}/modules`
      );
      const moduleList = Array.isArray(data) ? data : (data.modules || []);
      setPlanModules(moduleList);
    } catch (err) {
      console.error('Failed to fetch plan modules:', err);
      setPlanModules([]);
    } finally {
      setLoadingModules(false);
    }
  };

  const togglePlanModule = async (plan: Plan, moduleId: string, enabled: boolean) => {
    try {
      await saasApi.put(`/saas/plans/${plan.id}/modules/${moduleId}`, {
        is_enabled: enabled,
      });
      setPlanModules((prev) =>
        prev.map((m) =>
          m.module_id === moduleId ? { ...m, is_enabled: enabled } : m
        )
      );
    } catch (err) {
      console.error('Failed to toggle module:', err);
    }
  };

  // Feature flags handlers
  const openFeatureFlags = async (plan: Plan) => {
    setSelectedPlan(plan);
    setShowFlagsDialog(true);
    setLoadingFlags(true);
    try {
      const data = await saasApi.get<FeatureFlag[] | { flags: FeatureFlag[] }>(
        `/saas/plans/${plan.id}/feature-flags`
      );
      const flagList = Array.isArray(data) ? data : (data.flags || []);
      setPlanFlags(flagList);
    } catch (err) {
      console.error('Failed to fetch plan feature flags:', err);
      setPlanFlags([]);
    } finally {
      setLoadingFlags(false);
    }
  };

  const togglePlanFlag = async (plan: Plan, flagId: string, enabled: boolean) => {
    try {
      await saasApi.put(`/saas/plans/${plan.id}/feature-flags/${flagId}`, {
        is_enabled: enabled,
      });
      setPlanFlags((prev) =>
        prev.map((f) =>
          f.id === flagId ? { ...f, is_enabled: enabled } : f
        )
      );
    } catch (err) {
      console.error('Failed to toggle flag:', err);
    }
  };

  const openEditDialog = (plan: Plan) => {
    setSelectedPlan(plan);
    setFormData({
      name: plan.name,
      slug: plan.slug,
      description: plan.description || '',
      price_monthly: plan.price_monthly,
      price_yearly: plan.price_yearly,
      max_students: plan.max_students,
      max_staff: plan.max_staff,
      max_campuses: plan.max_campuses,
      trial_days: plan.trial_days,
      sort_order: plan.sort_order,
      is_active: plan.is_active,
      features: (plan.features || []).join('\n'),
    });
    setShowEditDialog(true);
  };

  // Group modules by category for matrix display
  const modulesByCategory = planModules.reduce(
    (acc, mod) => {
      const cat = mod.category || 'General';
      if (!acc[cat]) acc[cat] = [];
      acc[cat].push(mod);
      return acc;
    },
    {} as Record<string, PlanModule[]>
  );

  const filteredPlans = plans.filter((p) =>
    p.name.toLowerCase().includes(search.toLowerCase())
  );

  const formatPrice = (amount: number) =>
    new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(amount);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Subscription Plans</h1>
          <p className="text-sm text-slate-500 mt-1">
            Manage pricing plans and configure module access
          </p>
        </div>
        <Button onClick={() => { setFormData(defaultFormData); setError(''); setShowCreateDialog(true); }}>
          <Plus className="w-4 h-4 mr-2" />
          Create Plan
        </Button>
      </div>

      {/* Search */}
      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
        <Input
          placeholder="Search plans..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="pl-10"
        />
      </div>

      {/* Plans Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {filteredPlans.map((plan) => (
          <Card
            key={plan.id}
            className={`relative transition-shadow hover:shadow-md ${
              plan.is_featured ? 'border-blue-400 ring-2 ring-blue-100' : ''
            } ${!plan.is_active ? 'opacity-60' : ''}`}
          >
            {plan.is_featured && (
              <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                <Badge className="bg-blue-600 text-white shadow-sm">
                  <Star className="w-3 h-3 mr-1" /> Featured
                </Badge>
              </div>
            )}

            <CardHeader className="pb-3">
              <div className="flex items-start justify-between">
                <div>
                  <CardTitle className="text-lg">{plan.name}</CardTitle>
                  <p className="text-xs text-slate-500 mt-0.5">/{plan.slug}</p>
                </div>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="icon" className="h-8 w-8">
                      <ChevronDown className="w-4 h-4" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem onClick={() => openEditDialog(plan)}>
                      <Edit2 className="w-4 h-4 mr-2" /> Edit Plan
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => openModuleMatrix(plan)}>
                      <Package className="w-4 h-4 mr-2" /> Module Matrix
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => openFeatureFlags(plan)}>
                      <Zap className="w-4 h-4 mr-2" /> Feature Flags
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => handleToggleFeatured(plan)}>
                      {plan.is_featured ? (
                        <>
                          <StarOff className="w-4 h-4 mr-2" /> Remove Featured
                        </>
                      ) : (
                        <>
                          <Star className="w-4 h-4 mr-2" /> Mark Featured
                        </>
                      )}
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      className="text-red-600 focus:text-red-600"
                      onClick={() => {
                        setSelectedPlan(plan);
                        setShowDeleteDialog(true);
                      }}
                    >
                      <Trash2 className="w-4 h-4 mr-2" /> Delete Plan
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            </CardHeader>

            <CardContent className="space-y-4">
              {/* Pricing */}
              <div className="flex items-baseline gap-2">
                <span className="text-3xl font-bold text-slate-900">
                  {formatPrice(plan.price_monthly)}
                </span>
                <span className="text-sm text-slate-500">/month</span>
              </div>
              {plan.price_yearly > 0 && (
                <p className="text-xs text-slate-500">
                  {formatPrice(plan.price_yearly)}/year (save{' '}
                  {Math.round(
                    (1 - plan.price_yearly / (plan.price_monthly * 12)) * 100
                  )}
                  %)
                </p>
              )}

              {plan.description && (
                <p className="text-sm text-slate-600 line-clamp-2">
                  {plan.description}
                </p>
              )}

              {/* Limits */}
              <div className="grid grid-cols-3 gap-2 py-3 border-y border-slate-100">
                <div className="text-center">
                  <p className="text-lg font-semibold text-slate-900">
                    {plan.max_students === -1 ? '∞' : plan.max_students.toLocaleString()}
                  </p>
                  <p className="text-xs text-slate-500">Students</p>
                </div>
                <div className="text-center">
                  <p className="text-lg font-semibold text-slate-900">
                    {plan.max_staff === -1 ? '∞' : plan.max_staff.toLocaleString()}
                  </p>
                  <p className="text-xs text-slate-500">Staff</p>
                </div>
                <div className="text-center">
                  <p className="text-lg font-semibold text-slate-900">
                    {plan.max_campuses === -1 ? '∞' : plan.max_campuses}
                  </p>
                  <p className="text-xs text-slate-500">Campuses</p>
                </div>
              </div>

              {/* Features list (collapsible) */}
              {plan.features && plan.features.length > 0 && (
                <div>
                  <button
                    className="flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900"
                    onClick={() =>
                      setExpandedPlan(expandedPlan === plan.id ? null : plan.id)
                    }
                  >
                    {expandedPlan === plan.id ? (
                      <ChevronUp className="w-3 h-3" />
                    ) : (
                      <ChevronDown className="w-3 h-3" />
                    )}
                    {plan.features.length} features included
                  </button>
                  {expandedPlan === plan.id && (
                    <ul className="mt-2 space-y-1">
                      {plan.features.map((feature, idx) => (
                        <li key={idx} className="flex items-start gap-2 text-sm text-slate-600">
                          <Check className="w-4 h-4 text-green-500 flex-shrink-0 mt-0.5" />
                          {feature}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}

              {/* Meta info */}
              <div className="flex items-center justify-between text-xs text-slate-500 pt-2">
                <div className="flex items-center gap-1">
                  <Users className="w-3 h-3" />
                  {plan.subscriber_count ?? 0} subscribers
                </div>
                <div className="flex items-center gap-1">
                  Trial: {plan.trial_days}d
                </div>
                <Badge variant={plan.is_active ? 'default' : 'secondary'} className="text-xs">
                  {plan.is_active ? 'Active' : 'Inactive'}
                </Badge>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {filteredPlans.length === 0 && !loading && (
        <div className="text-center py-12">
          <Package className="w-12 h-12 text-slate-300 mx-auto mb-3" />
          <p className="text-slate-500">No plans found</p>
          <Button
            variant="outline"
            className="mt-4"
            onClick={() => { setFormData(defaultFormData); setShowCreateDialog(true); }}
          >
            <Plus className="w-4 h-4 mr-2" /> Create your first plan
          </Button>
        </div>
      )}

      {/* Create / Edit Plan Dialog */}
      <Dialog
        open={showCreateDialog || showEditDialog}
        onOpenChange={(open) => {
          if (!open) {
            setShowCreateDialog(false);
            setShowEditDialog(false);
            setError('');
          }
        }}
      >
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {showEditDialog ? `Edit Plan: ${selectedPlan?.name}` : 'Create New Plan'}
            </DialogTitle>
          </DialogHeader>

          {error && (
            <div className="bg-red-50 text-red-700 p-3 rounded-lg text-sm">{error}</div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Name */}
            <div className="space-y-1.5">
              <label className="text-sm font-medium text-slate-700">Plan Name *</label>
              <Input
                placeholder="e.g. Professional"
                value={formData.name}
                onChange={(e) => handleNameChange(e.target.value)}
              />
            </div>

            {/* Slug */}
            <div className="space-y-1.5">
              <label className="text-sm font-medium text-slate-700">Slug</label>
              <Input
                placeholder="auto-generated"
                value={formData.slug}
                onChange={(e) =>
                  setFormData((prev) => ({ ...prev, slug: e.target.value }))
                }
              />
            </div>

            {/* Monthly Price */}
            <div className="space-y-1.5">
              <label className="text-sm font-medium text-slate-700">Monthly Price ($)</label>
              <Input
                type="number"
                min={0}
                step={0.01}
                value={formData.price_monthly}
                onChange={(e) =>
                  setFormData((prev) => ({
                    ...prev,
                    price_monthly: parseFloat(e.target.value) || 0,
                  }))
                }
              />
            </div>

            {/* Yearly Price */}
            <div className="space-y-1.5">
              <label className="text-sm font-medium text-slate-700">Yearly Price ($)</label>
              <Input
                type="number"
                min={0}
                step={0.01}
                value={formData.price_yearly}
                onChange={(e) =>
                  setFormData((prev) => ({
                    ...prev,
                    price_yearly: parseFloat(e.target.value) || 0,
                  }))
                }
              />
            </div>

            {/* Max Students */}
            <div className="space-y-1.5">
              <label className="text-sm font-medium text-slate-700">
                Max Students (-1 = unlimited)
              </label>
              <Input
                type="number"
                min={-1}
                value={formData.max_students}
                onChange={(e) =>
                  setFormData((prev) => ({
                    ...prev,
                    max_students: parseInt(e.target.value) || 0,
                  }))
                }
              />
            </div>

            {/* Max Staff */}
            <div className="space-y-1.5">
              <label className="text-sm font-medium text-slate-700">
                Max Staff (-1 = unlimited)
              </label>
              <Input
                type="number"
                min={-1}
                value={formData.max_staff}
                onChange={(e) =>
                  setFormData((prev) => ({
                    ...prev,
                    max_staff: parseInt(e.target.value) || 0,
                  }))
                }
              />
            </div>

            {/* Max Campuses */}
            <div className="space-y-1.5">
              <label className="text-sm font-medium text-slate-700">
                Max Campuses (-1 = unlimited)
              </label>
              <Input
                type="number"
                min={-1}
                value={formData.max_campuses}
                onChange={(e) =>
                  setFormData((prev) => ({
                    ...prev,
                    max_campuses: parseInt(e.target.value) || 0,
                  }))
                }
              />
            </div>

            {/* Trial Days */}
            <div className="space-y-1.5">
              <label className="text-sm font-medium text-slate-700">Trial Days</label>
              <Input
                type="number"
                min={0}
                value={formData.trial_days}
                onChange={(e) =>
                  setFormData((prev) => ({
                    ...prev,
                    trial_days: parseInt(e.target.value) || 0,
                  }))
                }
              />
            </div>

            {/* Sort Order */}
            <div className="space-y-1.5">
              <label className="text-sm font-medium text-slate-700">Sort Order</label>
              <Input
                type="number"
                min={0}
                value={formData.sort_order}
                onChange={(e) =>
                  setFormData((prev) => ({
                    ...prev,
                    sort_order: parseInt(e.target.value) || 0,
                  }))
                }
              />
            </div>

            {/* Active */}
            <div className="space-y-1.5 flex items-end gap-3 pb-1">
              <Switch
                checked={formData.is_active}
                onCheckedChange={(checked) =>
                  setFormData((prev) => ({ ...prev, is_active: checked }))
                }
              />
              <label className="text-sm font-medium text-slate-700">Active</label>
            </div>
          </div>

          {/* Description */}
          <div className="space-y-1.5">
            <label className="text-sm font-medium text-slate-700">Description</label>
            <textarea
              className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
              rows={2}
              placeholder="Brief description of this plan..."
              value={formData.description}
              onChange={(e) =>
                setFormData((prev) => ({ ...prev, description: e.target.value }))
              }
            />
          </div>

          {/* Features */}
          <div className="space-y-1.5">
            <label className="text-sm font-medium text-slate-700">
              Features (one per line)
            </label>
            <textarea
              className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
              rows={5}
              placeholder="Unlimited teachers&#10;Custom branding&#10;API access&#10;Priority support"
              value={formData.features}
              onChange={(e) =>
                setFormData((prev) => ({ ...prev, features: e.target.value }))
              }
            />
          </div>

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setShowCreateDialog(false);
                setShowEditDialog(false);
                setError('');
              }}
            >
              Cancel
            </Button>
            <Button
              onClick={showEditDialog ? handleEditPlan : handleCreatePlan}
              disabled={saving || !formData.name}
            >
              {saving && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              {showEditDialog ? 'Save Changes' : 'Create Plan'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Delete Plan</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-slate-600">
            Are you sure you want to delete <strong>{selectedPlan?.name}</strong>? This
            action cannot be undone.
            {(selectedPlan?.subscriber_count ?? 0) > 0 && (
              <span className="block mt-2 text-red-600 font-medium">
                ⚠ This plan has {selectedPlan?.subscriber_count} active subscriber(s).
                They will need to be migrated to another plan first.
              </span>
            )}
          </p>
          {error && (
            <div className="bg-red-50 text-red-700 p-3 rounded-lg text-sm">{error}</div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowDeleteDialog(false)}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={handleDeletePlan} disabled={saving}>
              {saving && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              Delete Plan
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Module Matrix Dialog */}
      <Dialog open={showModuleDialog} onOpenChange={setShowModuleDialog}>
        <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Package className="w-5 h-5" />
              Module Matrix: {selectedPlan?.name}
            </DialogTitle>
          </DialogHeader>

          {loadingModules ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="w-6 h-6 animate-spin text-blue-600" />
            </div>
          ) : planModules.length === 0 ? (
            <div className="text-center py-8 text-slate-500">
              <Package className="w-10 h-10 text-slate-300 mx-auto mb-2" />
              <p>No modules configured for this plan</p>
              <p className="text-xs mt-1">Modules may need to be set up globally first</p>
            </div>
          ) : (
            <div className="space-y-6">
              {Object.entries(modulesByCategory).map(([category, mods]) => (
                <div key={category}>
                  <h3 className="text-sm font-semibold text-slate-700 mb-3 flex items-center gap-2">
                    <Shield className="w-4 h-4 text-slate-400" />
                    {category}
                  </h3>
                  <div className="space-y-2">
                    {mods.map((mod) => (
                      <div
                        key={mod.module_id}
                        className="flex items-center justify-between py-2 px-3 rounded-lg border border-slate-100 hover:bg-slate-50"
                      >
                        <div className="flex items-center gap-3">
                          <div>
                            <p className="text-sm font-medium text-slate-900">
                              {mod.module_name}
                            </p>
                            <p className="text-xs text-slate-500">{mod.module_slug}</p>
                          </div>
                          {mod.is_core && (
                            <Badge variant="secondary" className="text-xs">
                              Core
                            </Badge>
                          )}
                        </div>
                        <Switch
                          checked={mod.is_enabled}
                          onCheckedChange={(checked) =>
                            selectedPlan &&
                            togglePlanModule(selectedPlan, mod.module_id, checked)
                          }
                          disabled={mod.is_core}
                        />
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Feature Flags Dialog */}
      <Dialog open={showFlagsDialog} onOpenChange={setShowFlagsDialog}>
        <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Zap className="w-5 h-5" />
              Feature Flags: {selectedPlan?.name}
            </DialogTitle>
          </DialogHeader>

          {loadingFlags ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="w-6 h-6 animate-spin text-blue-600" />
            </div>
          ) : planFlags.length === 0 ? (
            <div className="text-center py-8 text-slate-500">
              <Zap className="w-10 h-10 text-slate-300 mx-auto mb-2" />
              <p>No feature flags configured</p>
              <p className="text-xs mt-1">
                Create global feature flags first, then assign them to plans
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              {planFlags.map((flag) => (
                <div
                  key={flag.id}
                  className="flex items-center justify-between py-3 px-3 rounded-lg border border-slate-100 hover:bg-slate-50"
                >
                  <div>
                    <p className="text-sm font-medium text-slate-900">{flag.name}</p>
                    <p className="text-xs text-slate-500">{flag.flag_key}</p>
                    {flag.description && (
                      <p className="text-xs text-slate-400 mt-0.5">{flag.description}</p>
                    )}
                  </div>
                  <Switch
                    checked={flag.is_enabled}
                    onCheckedChange={(checked) =>
                      selectedPlan && togglePlanFlag(selectedPlan, flag.id, checked)
                    }
                  />
                </div>
              ))}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
