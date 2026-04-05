'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { saasApi } from '@/lib/api/client';
import {
  ArrowLeft,
  Building2,
  Globe,
  Mail,
  Phone,
  MapPin,
  Users,
  Calendar,
  Shield,
  CreditCard,
  Package,
  ToggleLeft,
  ToggleRight,
  FileText,
  DollarSign,
  Loader2,
  Save,
  ExternalLink,
  Pause,
  Play,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { toast } from 'sonner';

interface SchoolDetail {
  id: string;
  name: string;
  subdomain: string;
  domain: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  state: string;
  country: string;
  zip_code: string;
  logo_url: string;
  subscription_status: string;
  plan_id: string;
  plan_name: string;
  current_students_count: number;
  max_students: number;
  is_active: boolean;
  created_at: string;
  trial_ends_at: string | null;
  account_type: string;
}

interface Subscription {
  id: string;
  school_id: string;
  plan_id: string;
  plan_name: string;
  status: string;
  billing_cycle: string;
  price: number;
  start_date: string;
  end_date: string;
  trial_ends_at: string | null;
  max_students: number;
  max_staff: number;
}

interface Plan {
  id: string;
  name: string;
  price: number;
  billing_cycle: string;
  max_students: number;
  max_staff: number;
  is_featured: boolean;
}

interface FeatureFlag {
  id: string;
  name: string;
  key: string;
  description: string;
  is_enabled: boolean;
  flag_type: string;
}

interface SchoolFeatureFlag {
  flag_id: string;
  flag_name: string;
  flag_key: string;
  is_enabled: boolean;
  source: string; // 'plan' | 'override'
}

interface SchoolModule {
  module_id: string;
  module_name: string;
  module_key: string;
  is_enabled: boolean;
  source: string;
}

interface Invoice {
  id: string;
  invoice_number: string;
  amount: number;
  status: string;
  due_date: string;
  paid_at: string | null;
  created_at: string;
  description: string;
}

export default function SchoolDetailPage() {
  const params = useParams();
  const router = useRouter();
  const schoolId = params.id as string;

  const [school, setSchool] = useState<SchoolDetail | null>(null);
  const [subscription, setSubscription] = useState<Subscription | null>(null);
  const [plans, setPlans] = useState<Plan[]>([]);
  const [featureFlags, setFeatureFlags] = useState<SchoolFeatureFlag[]>([]);
  const [modules, setModules] = useState<SchoolModule[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('overview');
  const [saving, setSaving] = useState(false);

  // Editing states
  const [editSchool, setEditSchool] = useState<Partial<SchoolDetail>>({});
  const [selectedPlan, setSelectedPlan] = useState('');
  const [showPlanDialog, setShowPlanDialog] = useState(false);

  useEffect(() => {
    if (schoolId) {
      fetchSchoolData();
    }
  }, [schoolId]);

  const fetchSchoolData = async () => {
    setLoading(true);
    try {
      const [schoolData, subsData, plansData] = await Promise.allSettled([
        saasApi.get<SchoolDetail>(`/saas/schools/${schoolId}`),
        saasApi.get<Subscription>(`/saas/schools/${schoolId}/subscription`),
        saasApi.get<Plan[]>('/saas/plans'),
      ]);

      if (schoolData.status === 'fulfilled') {
        setSchool(schoolData.value);
        setEditSchool(schoolData.value);
      }
      if (subsData.status === 'fulfilled') setSubscription(subsData.value);
      if (plansData.status === 'fulfilled') setPlans(Array.isArray(plansData.value) ? plansData.value : []);
    } catch (error) {
      console.error('Failed to fetch school data:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchFeatures = async () => {
    try {
      const [flagsData, modulesData] = await Promise.allSettled([
        saasApi.get<SchoolFeatureFlag[]>(`/saas/feature-flags/school/${schoolId}`),
        saasApi.get<SchoolModule[]>(`/saas/schools/${schoolId}/modules`),
      ]);
      if (flagsData.status === 'fulfilled') setFeatureFlags(Array.isArray(flagsData.value) ? flagsData.value : []);
      if (modulesData.status === 'fulfilled') setModules(Array.isArray(modulesData.value) ? modulesData.value : []);
    } catch (error) {
      console.error('Failed to fetch features:', error);
    }
  };

  const fetchInvoices = async () => {
    try {
      const data = await saasApi.get<Invoice[] | { invoices: Invoice[] }>(`/saas/billing/invoices`, {
        school_id: schoolId,
      });
      if (Array.isArray(data)) {
        setInvoices(data);
      } else if (data && typeof data === 'object' && 'invoices' in data) {
        setInvoices(Array.isArray(data.invoices) ? data.invoices : []);
      }
    } catch (error) {
      console.error('Failed to fetch invoices:', error);
    }
  };

  // Load tab data lazily
  useEffect(() => {
    if (activeTab === 'features' && featureFlags.length === 0 && modules.length === 0) {
      fetchFeatures();
    }
    if (activeTab === 'billing' && invoices.length === 0) {
      fetchInvoices();
    }
  }, [activeTab]);

  const handleUpdateSchool = async () => {
    if (!school) return;
    setSaving(true);
    try {
      await saasApi.put(`/saas/schools/${schoolId}`, {
        name: editSchool.name,
        email: editSchool.email,
        phone: editSchool.phone,
        address: editSchool.address,
        city: editSchool.city,
        state: editSchool.state,
        country: editSchool.country,
      });
      toast.success('School updated successfully');
      fetchSchoolData();
    } catch (error: any) {
      toast.error(error?.message || 'Failed to update school');
    } finally {
      setSaving(false);
    }
  };

  const handleUpdateSubscription = async () => {
    if (!selectedPlan) return;
    setSaving(true);
    try {
      await saasApi.put(`/saas/schools/${schoolId}/subscription`, {
        plan_id: selectedPlan,
      });
      toast.success('Subscription updated');
      setShowPlanDialog(false);
      fetchSchoolData();
    } catch (error: any) {
      toast.error(error?.message || 'Failed to update subscription');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleFeatureFlag = async (flagId: string, enabled: boolean) => {
    try {
      if (enabled) {
        await saasApi.put(`/saas/feature-flags/school/${schoolId}/${flagId}`, {
          is_enabled: true,
        });
      } else {
        await saasApi.delete(`/saas/feature-flags/school/${schoolId}/${flagId}`);
      }
      toast.success(`Feature flag ${enabled ? 'enabled' : 'disabled'}`);
      fetchFeatures();
    } catch (error: any) {
      toast.error(error?.message || 'Failed to toggle feature flag');
    }
  };

  const handleToggleModule = async (moduleId: string, enabled: boolean) => {
    try {
      await saasApi.put(`/saas/schools/${schoolId}/modules/${moduleId}`, {
        is_enabled: enabled,
      });
      toast.success(`Module ${enabled ? 'enabled' : 'disabled'}`);
      fetchFeatures();
    } catch (error: any) {
      toast.error(error?.message || 'Failed to toggle module');
    }
  };

  const handleSuspend = async () => {
    try {
      await saasApi.post(`/saas/schools/${schoolId}/suspend`);
      toast.success('School suspended');
      fetchSchoolData();
    } catch (error: any) {
      toast.error(error?.message || 'Failed to suspend');
    }
  };

  const handleActivate = async () => {
    try {
      await saasApi.post(`/saas/schools/${schoolId}/activate`);
      toast.success('School activated');
      fetchSchoolData();
    } catch (error: any) {
      toast.error(error?.message || 'Failed to activate');
    }
  };

  const handleGenerateInvoice = async () => {
    try {
      await saasApi.post('/saas/billing/invoices/generate', {
        school_id: schoolId,
      });
      toast.success('Invoice generated');
      fetchInvoices();
    } catch (error: any) {
      toast.error(error?.message || 'Failed to generate invoice');
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
      </div>
    );
  }

  if (!school) {
    return (
      <div className="text-center py-12">
        <p className="text-slate-500">School not found</p>
        <Link href="/saas/schools">
          <Button variant="outline" className="mt-4">
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back to Schools
          </Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div className="flex items-center gap-4">
          <Link href="/saas/schools">
            <Button variant="ghost" size="icon">
              <ArrowLeft className="w-5 h-5" />
            </Button>
          </Link>
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-blue-50 flex items-center justify-center">
              <Building2 className="w-6 h-6 text-blue-600" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-slate-900">{school.name}</h1>
              <div className="flex items-center gap-2 mt-1">
                <span className="text-sm text-slate-500">{school.subdomain}.kynexsis.com</span>
                <StatusBadge status={school.subscription_status} />
              </div>
            </div>
          </div>
        </div>
        <div className="flex gap-2">
          {school.is_active ? (
            <Button variant="outline" size="sm" onClick={handleSuspend} className="text-red-600 border-red-200 hover:bg-red-50">
              <Pause className="w-4 h-4 mr-2" />
              Suspend
            </Button>
          ) : (
            <Button variant="outline" size="sm" onClick={handleActivate} className="text-green-600 border-green-200 hover:bg-green-50">
              <Play className="w-4 h-4 mr-2" />
              Activate
            </Button>
          )}
        </div>
      </div>

      {/* Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="bg-slate-100">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="subscription">Subscription</TabsTrigger>
          <TabsTrigger value="features">Features</TabsTrigger>
          <TabsTrigger value="billing">Billing</TabsTrigger>
        </TabsList>

        {/* Overview Tab */}
        <TabsContent value="overview">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* School Info Card */}
            <Card className="lg:col-span-2">
              <CardHeader>
                <CardTitle className="text-lg">School Information</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>School Name</Label>
                    <Input
                      value={editSchool.name || ''}
                      onChange={(e) => setEditSchool({ ...editSchool, name: e.target.value })}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Email</Label>
                    <Input
                      value={editSchool.email || ''}
                      onChange={(e) => setEditSchool({ ...editSchool, email: e.target.value })}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Phone</Label>
                    <Input
                      value={editSchool.phone || ''}
                      onChange={(e) => setEditSchool({ ...editSchool, phone: e.target.value })}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Subdomain</Label>
                    <Input value={school.subdomain} disabled className="bg-slate-50" />
                  </div>
                  <div className="space-y-2">
                    <Label>Address</Label>
                    <Input
                      value={editSchool.address || ''}
                      onChange={(e) => setEditSchool({ ...editSchool, address: e.target.value })}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>City</Label>
                    <Input
                      value={editSchool.city || ''}
                      onChange={(e) => setEditSchool({ ...editSchool, city: e.target.value })}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>State</Label>
                    <Input
                      value={editSchool.state || ''}
                      onChange={(e) => setEditSchool({ ...editSchool, state: e.target.value })}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Country</Label>
                    <Input
                      value={editSchool.country || ''}
                      onChange={(e) => setEditSchool({ ...editSchool, country: e.target.value })}
                    />
                  </div>
                </div>
                <div className="flex justify-end pt-2">
                  <Button onClick={handleUpdateSchool} disabled={saving} className="bg-blue-600 hover:bg-blue-700">
                    {saving ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Save className="w-4 h-4 mr-2" />}
                    Save Changes
                  </Button>
                </div>
              </CardContent>
            </Card>

            {/* Quick Stats */}
            <div className="space-y-4">
              <Card>
                <CardContent className="p-5">
                  <div className="flex items-center gap-3">
                    <div className="p-2 bg-blue-50 rounded-lg">
                      <Users className="w-5 h-5 text-blue-600" />
                    </div>
                    <div>
                      <p className="text-sm text-slate-500">Students</p>
                      <p className="text-xl font-bold text-slate-900">
                        {school.current_students_count}
                        {school.max_students > 0 && (
                          <span className="text-sm text-slate-400 font-normal"> / {school.max_students}</span>
                        )}
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="p-5">
                  <div className="flex items-center gap-3">
                    <div className="p-2 bg-purple-50 rounded-lg">
                      <Package className="w-5 h-5 text-purple-600" />
                    </div>
                    <div>
                      <p className="text-sm text-slate-500">Current Plan</p>
                      <p className="text-xl font-bold text-slate-900">
                        {school.plan_name || 'No Plan'}
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="p-5">
                  <div className="flex items-center gap-3">
                    <div className="p-2 bg-green-50 rounded-lg">
                      <Calendar className="w-5 h-5 text-green-600" />
                    </div>
                    <div>
                      <p className="text-sm text-slate-500">Registered</p>
                      <p className="text-lg font-semibold text-slate-900">
                        {new Date(school.created_at).toLocaleDateString()}
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="p-5">
                  <div className="flex items-center gap-3">
                    <div className="p-2 bg-amber-50 rounded-lg">
                      <Shield className="w-5 h-5 text-amber-600" />
                    </div>
                    <div>
                      <p className="text-sm text-slate-500">Account Type</p>
                      <p className="text-lg font-semibold text-slate-900 capitalize">
                        {school.account_type?.replace(/_/g, ' ') || 'Standard'}
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        </TabsContent>

        {/* Subscription Tab */}
        <TabsContent value="subscription">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Current Subscription</CardTitle>
              </CardHeader>
              <CardContent>
                {subscription ? (
                  <div className="space-y-4">
                    <div className="grid grid-cols-2 gap-4">
                      <InfoRow label="Plan" value={subscription.plan_name} />
                      <InfoRow label="Status" value={<StatusBadge status={subscription.status} />} />
                      <InfoRow label="Price" value={`$${subscription.price}/${subscription.billing_cycle}`} />
                      <InfoRow label="Billing Cycle" value={subscription.billing_cycle} />
                      <InfoRow label="Start Date" value={new Date(subscription.start_date).toLocaleDateString()} />
                      <InfoRow label="End Date" value={subscription.end_date ? new Date(subscription.end_date).toLocaleDateString() : 'N/A'} />
                      <InfoRow label="Max Students" value={subscription.max_students || 'Unlimited'} />
                      <InfoRow label="Max Staff" value={subscription.max_staff || 'Unlimited'} />
                      {subscription.trial_ends_at && (
                        <InfoRow
                          label="Trial Ends"
                          value={new Date(subscription.trial_ends_at).toLocaleDateString()}
                        />
                      )}
                    </div>
                    <div className="pt-4 border-t">
                      <Button onClick={() => { setSelectedPlan(subscription.plan_id); setShowPlanDialog(true); }}>
                        <CreditCard className="w-4 h-4 mr-2" />
                        Change Plan
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="text-center py-6">
                    <p className="text-slate-500">No subscription found</p>
                    <Button onClick={() => setShowPlanDialog(true)} className="mt-4">
                      Assign Plan
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Available Plans</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {plans.map((plan) => (
                    <div
                      key={plan.id}
                      className={`p-4 rounded-lg border transition-colors ${
                        subscription?.plan_id === plan.id
                          ? 'border-blue-300 bg-blue-50'
                          : 'border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="font-medium text-slate-900">{plan.name}</p>
                          <p className="text-sm text-slate-500">
                            ${plan.price}/{plan.billing_cycle} • {plan.max_students || '∞'} students
                          </p>
                        </div>
                        {subscription?.plan_id === plan.id ? (
                          <Badge className="bg-blue-100 text-blue-700">Current</Badge>
                        ) : (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              setSelectedPlan(plan.id);
                              setShowPlanDialog(true);
                            }}
                          >
                            Switch
                          </Button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* Features Tab */}
        <TabsContent value="features">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Modules */}
            <Card>
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2">
                  <Package className="w-5 h-5" />
                  Modules
                </CardTitle>
              </CardHeader>
              <CardContent>
                {modules.length === 0 ? (
                  <p className="text-sm text-slate-500 text-center py-6">No modules configured</p>
                ) : (
                  <div className="space-y-3">
                    {modules.map((mod) => (
                      <div
                        key={mod.module_id}
                        className="flex items-center justify-between p-3 rounded-lg border border-slate-200"
                      >
                        <div>
                          <p className="text-sm font-medium text-slate-900">{mod.module_name}</p>
                          <p className="text-xs text-slate-500">
                            {mod.module_key}
                            {mod.source && (
                              <span className="ml-1 text-blue-600">({mod.source})</span>
                            )}
                          </p>
                        </div>
                        <Switch
                          checked={mod.is_enabled}
                          onCheckedChange={(checked) => handleToggleModule(mod.module_id, checked)}
                        />
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Feature Flags */}
            <Card>
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2">
                  <Shield className="w-5 h-5" />
                  Feature Flags
                </CardTitle>
              </CardHeader>
              <CardContent>
                {featureFlags.length === 0 ? (
                  <p className="text-sm text-slate-500 text-center py-6">No feature flags configured</p>
                ) : (
                  <div className="space-y-3">
                    {featureFlags.map((flag) => (
                      <div
                        key={flag.flag_id}
                        className="flex items-center justify-between p-3 rounded-lg border border-slate-200"
                      >
                        <div>
                          <p className="text-sm font-medium text-slate-900">{flag.flag_name}</p>
                          <p className="text-xs text-slate-500">
                            {flag.flag_key}
                            {flag.source && (
                              <span className="ml-1 text-purple-600">({flag.source})</span>
                            )}
                          </p>
                        </div>
                        <Switch
                          checked={flag.is_enabled}
                          onCheckedChange={(checked) => handleToggleFeatureFlag(flag.flag_id, checked)}
                        />
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* Billing Tab */}
        <TabsContent value="billing">
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-slate-900">Invoices</h2>
              <Button onClick={handleGenerateInvoice} className="bg-blue-600 hover:bg-blue-700">
                <FileText className="w-4 h-4 mr-2" />
                Generate Invoice
              </Button>
            </div>

            <Card>
              <CardContent className="p-0">
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50">
                        <th className="text-left px-6 py-3 text-xs font-medium text-slate-500 uppercase">Invoice #</th>
                        <th className="text-left px-6 py-3 text-xs font-medium text-slate-500 uppercase">Amount</th>
                        <th className="text-left px-6 py-3 text-xs font-medium text-slate-500 uppercase">Status</th>
                        <th className="text-left px-6 py-3 text-xs font-medium text-slate-500 uppercase">Due Date</th>
                        <th className="text-left px-6 py-3 text-xs font-medium text-slate-500 uppercase">Created</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {invoices.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="px-6 py-12 text-center text-sm text-slate-500">
                            No invoices found for this school
                          </td>
                        </tr>
                      ) : (
                        invoices.map((invoice) => (
                          <tr key={invoice.id} className="hover:bg-slate-50">
                            <td className="px-6 py-4 text-sm font-medium text-slate-900">
                              {invoice.invoice_number}
                            </td>
                            <td className="px-6 py-4 text-sm text-slate-700">
                              ${invoice.amount?.toFixed(2)}
                            </td>
                            <td className="px-6 py-4">
                              <InvoiceStatusBadge status={invoice.status} />
                            </td>
                            <td className="px-6 py-4 text-sm text-slate-500">
                              {invoice.due_date ? new Date(invoice.due_date).toLocaleDateString() : '—'}
                            </td>
                            <td className="px-6 py-4 text-sm text-slate-500">
                              {new Date(invoice.created_at).toLocaleDateString()}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>

      {/* Change Plan Dialog */}
      <Dialog open={showPlanDialog} onOpenChange={setShowPlanDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Change Subscription Plan</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <Label>Select Plan</Label>
            <Select value={selectedPlan} onValueChange={setSelectedPlan}>
              <SelectTrigger>
                <SelectValue placeholder="Choose a plan" />
              </SelectTrigger>
              <SelectContent>
                {plans.map((plan) => (
                  <SelectItem key={plan.id} value={plan.id}>
                    {plan.name} - ${plan.price}/{plan.billing_cycle}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowPlanDialog(false)}>
              Cancel
            </Button>
            <Button onClick={handleUpdateSubscription} disabled={saving || !selectedPlan} className="bg-blue-600 hover:bg-blue-700">
              {saving ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : null}
              Update Subscription
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function InfoRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div>
      <p className="text-xs text-slate-500 uppercase tracking-wider">{label}</p>
      <div className="mt-1 text-sm font-medium text-slate-900">{value}</div>
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  const colors: Record<string, string> = {
    active: 'bg-green-100 text-green-800',
    trial: 'bg-blue-100 text-blue-800',
    expired: 'bg-red-100 text-red-800',
    suspended: 'bg-yellow-100 text-yellow-800',
    cancelled: 'bg-gray-100 text-gray-800',
  };

  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
        colors[status] || 'bg-gray-100 text-gray-800'
      }`}
    >
      {status?.replace(/_/g, ' ') || 'unknown'}
    </span>
  );
}

function InvoiceStatusBadge({ status }: { status: string }) {
  const colors: Record<string, string> = {
    paid: 'bg-green-100 text-green-800',
    pending: 'bg-yellow-100 text-yellow-800',
    overdue: 'bg-red-100 text-red-800',
    draft: 'bg-gray-100 text-gray-800',
    cancelled: 'bg-gray-100 text-gray-800',
  };

  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${
        colors[status] || 'bg-gray-100 text-gray-800'
      }`}
    >
      {status?.replace(/_/g, ' ') || 'unknown'}
    </span>
  );
}
