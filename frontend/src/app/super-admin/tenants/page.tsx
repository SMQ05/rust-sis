"use client";

import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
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
import { useRouter } from "next/navigation";
import { Building2, Plus, Search, Loader2, Key, CreditCard, Settings2, MessageCircle, Phone, Sparkles, Save } from "lucide-react";
import { saasOwnerApi } from "@/lib/api";
import { saasApi } from "@/lib/api/client";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Switch } from "@/components/ui/switch";

interface Tenant {
  id: string;
  name: string;
  slug?: string;
  domain?: string;
  status: string;
  subscription_status?: string;
  plan?: string;
  plan_id?: string;
  subscription_plan?: string;
  studentCount?: number;
  student_count?: number;
  staffCount?: number;
  staff_count?: number;
  createdAt?: string;
  created_at?: string;
  owner_name?: string;
  contact_email?: string;
  email?: string;
}

interface CreateTenantForm {
  name: string;
  subdomain: string;
  contact_email: string;
  owner_name: string;
  plan_id: string;
  country: string;
  timezone: string;
}

const statusBadge: Record<string, string> = {
  active: "bg-green-500/10 text-green-400 border-green-500/30",
  suspended: "bg-red-500/10 text-red-400 border-red-500/30",
  trial: "bg-blue-500/10 text-blue-400 border-blue-500/30",
  inactive: "bg-gray-500/10 text-gray-400 border-gray-500/30",
  pending: "bg-yellow-500/10 text-yellow-400 border-yellow-500/30",
};

const emptyForm: CreateTenantForm = {
  name: "",
  subdomain: "",
  contact_email: "",
  owner_name: "",
  plan_id: "",
  country: "US",
  timezone: "UTC",
};

export default function TenantsPage() {
  const router = useRouter();
  const [tenants, setTenants] = useState<Tenant[]>([]);
  const [plans, setPlans] = useState<{ id: string; name: string; per_student_price?: string | number; base_price?: string | number; billing_type?: string; tier_level?: number; description?: string }[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [selectedTenants, setSelectedTenants] = useState<Set<string>>(new Set());
  const [showCreate, setShowCreate] = useState(false);
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const [form, setForm] = useState<CreateTenantForm>(emptyForm);
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  // Password reset dialog
  const [showPasswordReset, setShowPasswordReset] = useState(false);
  const [resettingPassword, setResettingPassword] = useState(false);
  const [resetPasswordError, setResetPasswordError] = useState<string | null>(null);
  const [resetSuccess, setResetSuccess] = useState(false);
  const [selectedTenantForReset, setSelectedTenantForReset] = useState<Tenant | null>(null);

  // Subscription dialog
  const [showSubscription, setShowSubscription] = useState(false);
  const [updatingSubscription, setUpdatingSubscription] = useState(false);
  const [subscriptionError, setSubscriptionError] = useState<string | null>(null);
  const [selectedTenantForSubscription, setSelectedTenantForSubscription] = useState<Tenant | null>(null);
  const [currentSubscription, setCurrentSubscription] = useState<{ plan_name: string; status: string; current_period_end: string } | null>(null);
  const [selectedPlan, setSelectedPlan] = useState<string>("");

  // Tenant Settings/Configuration Dialog
  const [showSettings, setShowSettings] = useState(false);
  const [selectedTenantForSettings, setSelectedTenantForSettings] = useState<Tenant | null>(null);
  const [savingSettings, setSavingSettings] = useState(false);
  const [settingsMessage, setSettingsMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  // Feature Flags for this tenant
  const [tenantFeatureFlags, setTenantFeatureFlags] = useState<Record<string, boolean>>({});

  // WhatsApp Config
  const [whatsappConfig, setWhatsappConfig] = useState({
    provider: "",
    is_active: false,
    baileys_session_id: "",
    baileys_phone_number: "",
    meta_access_token: "",
    meta_phone_number_id: "",
    meta_business_account_id: "",
    twilio_account_sid: "",
    twilio_auth_token: "",
    twilio_phone_number: "",
  });

  // SMS Config
  const [smsConfig, setSmsConfig] = useState({
    provider: "",
    is_active: false,
    textbee_api_key: "",
    textbee_sender_id: "",
    host24_api_key: "",
    host24_sender_id: "",
    twilio_account_sid: "",
    twilio_auth_token: "",
    twilio_phone_number: "",
  });

  // AI Config
  const [aiConfig, setAiConfig] = useState({
    // Feature flags
    ai_chatbot_enabled: false,
    ai_analytics_enabled: false,
    ai_predictions_enabled: false,
    // API Configuration
    provider: "",
    is_active: false,
    deepseek_api_key: "",
    deepseek_model: "deepseek-chat",
    openai_api_key: "",
    openai_model: "gpt-4o-mini",
    max_tokens: 1024,
    temperature: 0.7,
  });

  useEffect(() => {
    fetchTenants();
    fetchPlans();
  }, []);

  const fetchTenants = async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await saasOwnerApi.getTenants({ perPage: 100 });
      // API may return array directly or { items: [...] } or { schools: [...] }
      const raw = data as unknown;
      let items: Tenant[] = [];
      if (Array.isArray(raw)) {
        items = raw as Tenant[];
      } else if (raw && typeof raw === "object") {
        const obj = raw as Record<string, unknown>;
        items = (obj.items || obj.schools || obj.data || []) as Tenant[];
      }
      setTenants(items);
    } catch (err) {
      console.error("Failed to fetch tenants:", err);
      setError("Failed to load tenants.");
    } finally {
      setLoading(false);
    }
  };

  const fetchPlans = async () => {
    try {
      const data = await saasOwnerApi.getPlans({ perPage: 50 });
      const raw = data as unknown;
      let items: { id: string; name: string; per_student_price?: string | number; base_price?: string | number; billing_type?: string; tier_level?: number; description?: string }[] = [];
      if (Array.isArray(raw)) {
        items = raw as typeof items;
      } else if (raw && typeof raw === "object") {
        const obj = raw as Record<string, unknown>;
        items = (obj.items || obj.plans || obj.data || []) as typeof items;
      }
      setPlans(items);
    } catch {
      // plans are optional for the create form
    }
  };

  const getPlanPrice = (plan: { per_student_price?: string | number; base_price?: string | number }): string => {
    const perStudent = plan.per_student_price ? parseFloat(String(plan.per_student_price)) : 0;
    if (perStudent > 0) return `$${perStudent.toFixed(2)}/student/mo`;
    const base = plan.base_price ? parseFloat(String(plan.base_price)) || 0 : 0;
    if (base > 0) return `$${base.toFixed(2)}/mo`;
    return "Free";
  };

  const handleCreate = async () => {
    if (!form.name || !form.contact_email) {
      setCreateError("Name and contact email are required.");
      return;
    }
    setCreating(true);
    setCreateError(null);
    try {
      await saasOwnerApi.createTenant({
        name: form.name,
        subdomain: form.subdomain || form.name.toLowerCase().replace(/\s+/g, "-"),
        email: form.contact_email,
        phone: "",
        address: "",
        city: "",
        state: "",
        country: form.country,
        postal_code: "",
        timezone: form.timezone || "UTC",
        currency: "USD",
        language: "en",
        plan_id: form.plan_id && form.plan_id !== "none" ? form.plan_id : undefined,
      });
      setShowCreate(false);
      setForm(emptyForm);
      fetchTenants();
    } catch (err: unknown) {
      console.error("Create tenant error:", err);
      const msg = err instanceof Error ? err.message : "Failed to create tenant.";
      setCreateError(msg);
    } finally {
      setCreating(false);
    }
  };

  const filteredTenants = tenants.filter(
    (t) =>
      t.name?.toLowerCase().includes(search.toLowerCase()) ||
      t.domain?.toLowerCase().includes(search.toLowerCase()) ||
      t.contact_email?.toLowerCase().includes(search.toLowerCase())
  );

  const toggleSelect = (id: string) => {
    setSelectedTenants((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleAll = () => {
    if (selectedTenants.size === filteredTenants.length) {
      setSelectedTenants(new Set());
    } else {
      setSelectedTenants(new Set(filteredTenants.map((t) => t.id)));
    }
  };

  const handleSuspend = async (id: string) => {
    if (!confirm("Are you sure you want to suspend this tenant?")) return;
    setActionLoading(id);
    try {
      await saasOwnerApi.suspendTenant(id, "Suspended by admin");
      await fetchTenants();
    } catch (err) {
      console.error("Failed to suspend tenant:", err);
      alert("Failed to suspend tenant. Please try again.");
    } finally {
      setActionLoading(null);
    }
  };

  const handleActivate = async (id: string) => {
    setActionLoading(id);
    try {
      await saasOwnerApi.activateTenant(id);
      await fetchTenants();
    } catch (err) {
      console.error("Failed to activate tenant:", err);
      alert("Failed to activate tenant. Please try again.");
    } finally {
      setActionLoading(null);
    }
  };

  // Password reset handlers
  const openPasswordReset = (tenant: Tenant) => {
    setSelectedTenantForReset(tenant);
    setResetPasswordError(null);
    setResetSuccess(false);
    setShowPasswordReset(true);
  };

  const handlePasswordReset = async () => {
    if (!selectedTenantForReset) return;
    setResettingPassword(true);
    setResetPasswordError(null);
    setResetSuccess(false);
    try {
      await saasOwnerApi.resetTenantPassword(selectedTenantForReset.id);
      setResetSuccess(true);
    } catch (err) {
      console.error("Failed to reset password:", err);
      setResetPasswordError("Failed to reset password. The tenant may not have an owner account.");
    } finally {
      setResettingPassword(false);
    }
  };

  // Subscription handlers
  const openSubscription = async (tenant: Tenant) => {
    setSelectedTenantForSubscription(tenant);
    setSubscriptionError(null);
    setShowSubscription(true);
    setSelectedPlan(tenant.plan_id || tenant.subscription_plan || "");

    // Try to fetch current subscription from API, fall back to tenant data
    try {
      const sub = await saasOwnerApi.getTenantSubscription(tenant.id);
      setCurrentSubscription(sub);
      setSelectedPlan(sub.plan_id || tenant.plan_id || tenant.subscription_plan || "");
    } catch (err) {
      console.error("Failed to fetch subscription:", err);
      // Fall back to tenant's plan data from the list
      setCurrentSubscription({
        plan_name: tenant.plan || tenant.subscription_plan || "Free",
        status: tenant.subscription_status || tenant.status || "inactive",
        current_period_end: ""
      });
    }
  };

  const handleUpdateSubscription = async () => {
    if (!selectedTenantForSubscription || !selectedPlan) return;
    setUpdatingSubscription(true);
    setSubscriptionError(null);
    try {
      await saasOwnerApi.updateTenantSubscription(selectedTenantForSubscription.id, selectedPlan);
      // Update local state with the new plan
      const selectedPlanObj = plans.find(p => p.id === selectedPlan);
      setCurrentSubscription({
        plan_name: selectedPlanObj?.name || selectedPlan,
        status: "active",
        current_period_end: ""
      });
      await fetchTenants();
      setSubscriptionError(null);
    } catch (err) {
      console.error("Failed to update subscription:", err);
      setSubscriptionError("Failed to update subscription. The plan may not exist.");
    } finally {
      setUpdatingSubscription(false);
    }
  };

  const activeTenants = tenants.filter((t) => (t.subscription_status || t.status) === "active").length;
  const trialTenants = tenants.filter((t) => (t.subscription_status || t.status) === "trial").length;
  const suspendedTenants = tenants.filter((t) => (t.subscription_status || t.status) === "suspended").length;

  // Open Settings Dialog
  const openSettings = async (tenant: Tenant) => {
    setSelectedTenantForSettings(tenant);
    setShowSettings(true);
    setSettingsMessage(null);

    // Reset configs
    setWhatsappConfig({
      provider: "", is_active: false, baileys_session_id: "", baileys_phone_number: "",
      meta_access_token: "", meta_phone_number_id: "", meta_business_account_id: "",
      twilio_account_sid: "", twilio_auth_token: "", twilio_phone_number: "",
    });
    setSmsConfig({
      provider: "", is_active: false, textbee_api_key: "", textbee_sender_id: "",
      host24_api_key: "", host24_sender_id: "",
      twilio_account_sid: "", twilio_auth_token: "", twilio_phone_number: "",
    });
    setAiConfig({
      ai_chatbot_enabled: false, ai_analytics_enabled: false, ai_predictions_enabled: false,
      provider: "", is_active: false, deepseek_api_key: "", deepseek_model: "deepseek-chat",
      openai_api_key: "", openai_model: "gpt-4o-mini", max_tokens: 1024, temperature: 0.7,
    });
    setTenantFeatureFlags({});

    // Fetch existing configs
    try {
      const waData = await saasApi.get<{ provider: string; is_active: boolean; [key: string]: unknown }>(`/saas/schools/${tenant.id}/whatsapp`);
      if (waData && waData.provider) {
        setWhatsappConfig({
          provider: waData.provider || "",
          is_active: waData.is_active || false,
          baileys_session_id: String(waData.baileys_session_id || ""),
          baileys_phone_number: String(waData.baileys_phone_number || ""),
          meta_access_token: String(waData.meta_access_token || ""),
          meta_phone_number_id: String(waData.meta_phone_number_id || ""),
          meta_business_account_id: String(waData.meta_business_account_id || ""),
          twilio_account_sid: String(waData.twilio_account_sid || ""),
          twilio_auth_token: String(waData.twilio_auth_token || ""),
          twilio_phone_number: String(waData.twilio_phone_number || ""),
        });
      }
    } catch (e) { console.error("Failed to fetch WhatsApp config:", e); }

    try {
      const smsData = await saasApi.get<{ provider: string; is_active: boolean; [key: string]: unknown }>(`/saas/schools/${tenant.id}/sms`);
      if (smsData && smsData.provider) {
        setSmsConfig({
          provider: smsData.provider || "",
          is_active: smsData.is_active || false,
          textbee_api_key: String(smsData.textbee_api_key || ""),
          textbee_sender_id: String(smsData.textbee_sender_id || ""),
          host24_api_key: String(smsData.host24_api_key || ""),
          host24_sender_id: String(smsData.host24_sender_id || ""),
          twilio_account_sid: String(smsData.twilio_account_sid || ""),
          twilio_auth_token: String(smsData.twilio_auth_token || ""),
          twilio_phone_number: String(smsData.twilio_phone_number || ""),
        });
      }
    } catch (e) { console.error("Failed to fetch SMS config:", e); }

    // Fetch AI API config
    try {
      const aiData = await saasApi.get<{ provider: string; is_active: boolean; deepseek_api_key?: string; deepseek_model?: string; openai_api_key?: string; openai_model?: string }>(`/saas/schools/${tenant.id}/ai`);
      if (aiData && aiData.provider) {
        setAiConfig(prev => ({
          ...prev,
          provider: aiData.provider || "",
          is_active: aiData.is_active || false,
          deepseek_api_key: aiData.deepseek_api_key || "",
          deepseek_model: aiData.deepseek_model || "deepseek-chat",
          openai_api_key: aiData.openai_api_key || "",
          openai_model: aiData.openai_model || "gpt-4o-mini",
        }));
      }
    } catch (e) { console.error("Failed to fetch AI config:", e); }

    // Fetch feature flags for this tenant (including AI)
    try {
      const flags = await saasApi.get<Array<{ feature_key: string; is_enabled: boolean }>>(`/saas/feature-flags/school/${tenant.id}`);
      if (flags && Array.isArray(flags)) {
        const flagObj: Record<string, boolean> = {};
        flags.forEach((f: { feature_key: string; is_enabled: boolean }) => {
          flagObj[f.feature_key] = f.is_enabled;
        });
        setTenantFeatureFlags(flagObj);

        // Also set AI config from feature flags
        setAiConfig({
          ai_chatbot_enabled: flagObj.ai_chatbot || false,
          ai_analytics_enabled: flagObj.ai_analytics || false,
          ai_predictions_enabled: flagObj.ai_predictions || false,
        });
      }
    } catch (e) { console.error("Failed to fetch feature flags:", e); }
  };

  // Save All Settings
  const handleSaveSettings = async () => {
    if (!selectedTenantForSettings) return;
    setSavingSettings(true);
    setSettingsMessage(null);

    try {
      // Save WhatsApp
      await saasOwnerApi.configureWhatsApp(selectedTenantForSettings.id, {
        provider: whatsappConfig.provider,
        is_active: whatsappConfig.is_active,
        baileys_session_id: whatsappConfig.baileys_session_id || undefined,
        baileys_phone_number: whatsappConfig.baileys_phone_number || undefined,
        meta_access_token: whatsappConfig.meta_access_token || undefined,
        meta_phone_number_id: whatsappConfig.meta_phone_number_id || undefined,
        meta_business_account_id: whatsappConfig.meta_business_account_id || undefined,
        twilio_account_sid: whatsappConfig.twilio_account_sid || undefined,
        twilio_auth_token: whatsappConfig.twilio_auth_token || undefined,
        twilio_phone_number: whatsappConfig.twilio_phone_number || undefined,
      });

      // Save SMS
      await saasOwnerApi.configureSms(selectedTenantForSettings.id, {
        provider: smsConfig.provider,
        is_active: smsConfig.is_active,
        textbee_api_key: smsConfig.textbee_api_key || undefined,
        textbee_sender_id: smsConfig.textbee_sender_id || undefined,
        host24_api_key: smsConfig.host24_api_key || undefined,
        host24_sender_id: smsConfig.host24_sender_id || undefined,
      });

      // Save AI settings as feature flags
      if (aiConfig.ai_chatbot_enabled !== undefined) {
        try {
          await saasOwnerApi.setSchoolFeatureFlag(selectedTenantForSettings.id, "ai_chatbot", {
            is_enabled: aiConfig.ai_chatbot_enabled,
            source: "manual",
            notes: "Enabled via tenant settings"
          });
        } catch (e) { console.error("Failed to save AI chatbot flag:", e); }
      }
      if (aiConfig.ai_analytics_enabled !== undefined) {
        try {
          await saasOwnerApi.setSchoolFeatureFlag(selectedTenantForSettings.id, "ai_analytics", {
            is_enabled: aiConfig.ai_analytics_enabled,
            source: "manual",
            notes: "Enabled via tenant settings"
          });
        } catch (e) { console.error("Failed to save AI analytics flag:", e); }
      }
      if (aiConfig.ai_predictions_enabled !== undefined) {
        try {
          await saasOwnerApi.setSchoolFeatureFlag(selectedTenantForSettings.id, "ai_predictions", {
            is_enabled: aiConfig.ai_predictions_enabled,
            source: "manual",
            notes: "Enabled via tenant settings"
          });
        } catch (e) { console.error("Failed to save AI predictions flag:", e); }
      }

      // Save AI API configuration
      try {
        await saasOwnerApi.configureAI(selectedTenantForSettings.id, {
          provider: aiConfig.provider,
          is_active: aiConfig.is_active,
          deepseek_api_key: aiConfig.deepseek_api_key || undefined,
          deepseek_model: aiConfig.deepseek_model || "deepseek-chat",
          openai_api_key: aiConfig.openai_api_key || undefined,
          openai_model: aiConfig.openai_model || "gpt-4o-mini",
          max_tokens: aiConfig.max_tokens || 1024,
          temperature: aiConfig.temperature || 0.7,
        });
      } catch (e) { console.error("Failed to save AI API config:", e); }

      setSettingsMessage({ type: "success", text: "All settings saved successfully!" });
    } catch (e) {
      console.error("Failed to save settings:", e);
      setSettingsMessage({ type: "error", text: "Failed to save some settings." });
    } finally {
      setSavingSettings(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">School Management</h1>
          <p className="text-gray-400 mt-1">Manage all schools, subscriptions, and configurations.</p>
        </div>
        <div className="flex gap-2">
          <Button
            variant="outline"
            className="border-gray-700 text-gray-300 hover:bg-gray-800"
            onClick={() => router.push("/super-admin/feature-flags")}
          >
            <Settings2 className="h-4 w-4 mr-2" />
            Feature Flags
          </Button>
          <Button
            className="bg-blue-600 hover:bg-blue-700 text-white"
            onClick={() => { setShowCreate(true); setCreateError(null); setForm(emptyForm); }}
          >
            <Plus className="h-4 w-4 mr-2" />
            Add School
          </Button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        {[
          { label: "Total", value: tenants.length },
          { label: "Active", value: activeTenants },
          { label: "Trial", value: trialTenants },
          { label: "Suspended", value: suspendedTenants },
        ].map((stat) => (
          <Card key={stat.label} className="border-gray-800 bg-[#0d0d14]">
            <CardContent className="p-4">
              <p className="text-2xl font-bold text-white">{stat.value}</p>
              <p className="text-xs text-gray-500">{stat.label}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Table */}
      <Card className="border-gray-800 bg-[#0d0d14]">
        <CardHeader className="pb-3">
          <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center justify-between">
            <CardTitle className="text-lg text-white">All Schools</CardTitle>
            <div className="relative w-full sm:w-80">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-500" />
              <Input
                placeholder="Search schools..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-10 bg-gray-800/50 border-gray-700 text-white placeholder:text-gray-500"
              />
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-6 w-6 animate-spin text-blue-500" />
              <span className="ml-2 text-gray-400">Loading tenants...</span>
            </div>
          ) : error ? (
            <div className="text-center py-12">
              <p className="text-red-400 mb-3">{error}</p>
              <Button onClick={fetchTenants} variant="outline" className="text-white border-gray-600">
                Retry
              </Button>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="border-gray-800 hover:bg-transparent">
                  <TableHead className="w-10 text-gray-500">
                    <Checkbox
                      checked={selectedTenants.size === filteredTenants.length && filteredTenants.length > 0}
                      onCheckedChange={toggleAll}
                    />
                  </TableHead>
                  <TableHead className="text-gray-500">Name</TableHead>
                  <TableHead className="text-gray-500">Status</TableHead>
                  <TableHead className="text-gray-500">Plan</TableHead>
                  <TableHead className="text-gray-500">Students</TableHead>
                  <TableHead className="text-gray-500">Staff</TableHead>
                  <TableHead className="text-gray-500">Created</TableHead>
                  <TableHead className="text-gray-500 text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredTenants.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={8} className="text-center py-8 text-gray-500">
                      {search ? "No schools match your search." : "No schools found."}
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredTenants.map((tenant) => (
                    <TableRow key={tenant.id} className="border-gray-800 hover:bg-gray-800/30">
                      <TableCell>
                        <Checkbox
                          checked={selectedTenants.has(tenant.id)}
                          onCheckedChange={() => toggleSelect(tenant.id)}
                        />
                      </TableCell>
                      <TableCell>
                        <div>
                          <p className="font-medium text-white">{tenant.name}</p>
                          <p className="text-xs text-gray-500">{tenant.domain || tenant.slug || tenant.contact_email || "—"}</p>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className={statusBadge[tenant.subscription_status || tenant.status] || statusBadge.inactive}>
                          {tenant.subscription_status || tenant.status}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-gray-300 capitalize">
                        {tenant.plan || tenant.subscription_plan || "—"}
                      </TableCell>
                      <TableCell className="text-gray-300">
                        {(tenant.studentCount || tenant.student_count || 0).toLocaleString()}
                      </TableCell>
                      <TableCell className="text-gray-300">
                        {(tenant.staffCount || tenant.staff_count || 0).toLocaleString()}
                      </TableCell>
                      <TableCell className="text-gray-500 text-sm">
                        {new Date(tenant.createdAt || tenant.created_at || "").toLocaleDateString()}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-2">
                          {/* Subscription Button */}
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => openSubscription(tenant)}
                            className="text-blue-400 hover:text-blue-300 hover:bg-blue-500/10"
                            title="Manage Subscription"
                          >
                            <CreditCard className="h-4 w-4" />
                          </Button>
                          {/* Settings Button */}
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => openSettings(tenant)}
                            className="text-purple-400 hover:text-purple-300 hover:bg-purple-500/10"
                            title="Configure Settings"
                          >
                            <Settings2 className="h-4 w-4" />
                          </Button>
                          {/* Password Reset Button */}
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => openPasswordReset(tenant)}
                            className="text-yellow-400 hover:text-yellow-300 hover:bg-yellow-500/10"
                            title="Reset Password"
                          >
                            <Key className="h-4 w-4" />
                          </Button>
                          {(tenant.subscription_status || tenant.status) === "active" ? (
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              disabled={actionLoading === tenant.id}
                              onClick={() => handleSuspend(tenant.id)}
                              className="text-red-400 border-red-800 hover:bg-red-900/20 hover:text-red-300"
                            >
                              {actionLoading === tenant.id ? "..." : "Suspend"}
                            </Button>
                          ) : (
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              disabled={actionLoading === tenant.id}
                              onClick={() => handleActivate(tenant.id)}
                              className="text-green-400 border-green-800 hover:bg-green-900/20 hover:text-green-300"
                            >
                              {actionLoading === tenant.id ? "..." : "Activate"}
                            </Button>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Add Tenant Dialog */}
      <Dialog open={showCreate} onOpenChange={setShowCreate}>
        <DialogContent className="bg-[#0d0d14] border-gray-700 text-white max-w-lg">
          <DialogHeader>
            <DialogTitle className="text-white flex items-center gap-2">
              <Building2 className="h-5 w-5 text-blue-400" />
              Add New School
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label className="text-gray-300">School Name *</Label>
                <Input
                  value={form.name}
                  onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                  placeholder="e.g. Springfield Academy"
                  className="bg-gray-800 border-gray-600 text-white placeholder:text-gray-500"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-gray-300">Subdomain</Label>
                <Input
                  value={form.subdomain}
                  onChange={(e) => setForm((f) => ({ ...f, subdomain: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "") }))}
                  placeholder="springfield"
                  className="bg-gray-800 border-gray-600 text-white placeholder:text-gray-500"
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label className="text-gray-300">Contact Email *</Label>
              <Input
                type="email"
                value={form.contact_email}
                onChange={(e) => setForm((f) => ({ ...f, contact_email: e.target.value }))}
                placeholder="admin@springfield.edu"
                className="bg-gray-800 border-gray-600 text-white placeholder:text-gray-500"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-gray-300">Owner Name</Label>
              <Input
                value={form.owner_name}
                onChange={(e) => setForm((f) => ({ ...f, owner_name: e.target.value }))}
                placeholder="John Smith"
                className="bg-gray-800 border-gray-600 text-white placeholder:text-gray-500"
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label className="text-gray-300">Subscription Plan</Label>
                <Select value={form.plan_id} onValueChange={(v) => setForm((f) => ({ ...f, plan_id: v }))}>
                  <SelectTrigger className="bg-gray-800 border-gray-600 text-white">
                    <SelectValue placeholder="Select plan" />
                  </SelectTrigger>
                  <SelectContent className="bg-gray-800 border-gray-700">
                    <SelectItem value="none" className="text-white focus:bg-gray-700 focus:text-white">No plan (trial)</SelectItem>
                    {plans.map((p) => (
                      <SelectItem key={p.id} value={p.id} className="text-white focus:bg-gray-700 focus:text-white">
                        {p.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-gray-300">Country</Label>
                <Select value={form.country} onValueChange={(v) => setForm((f) => ({ ...f, country: v }))}>
                  <SelectTrigger className="bg-gray-800 border-gray-600 text-white">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-gray-800 border-gray-700">
                    {["US", "GB", "CA", "AU", "IN", "PK", "NG", "ZA", "KE", "GH", "OTHER"].map((c) => (
                      <SelectItem key={c} value={c} className="text-white focus:bg-gray-700 focus:text-white">{c}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            {createError && <p className="text-sm text-red-400">{createError}</p>}
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setShowCreate(false)}
              className="border-gray-600 text-gray-300 hover:bg-gray-800 hover:text-white"
            >
              Cancel
            </Button>
            <Button
              onClick={handleCreate}
              disabled={creating}
              className="bg-blue-600 hover:bg-blue-700 text-white"
            >
              {creating ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Creating...</> : "Create School"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Password Reset Dialog */}
      <Dialog open={showPasswordReset} onOpenChange={setShowPasswordReset}>
        <DialogContent className="bg-[#0d0d14] border-gray-700 text-white max-w-md">
          <DialogHeader>
            <DialogTitle className="text-white flex items-center gap-2">
              <Key className="h-5 w-5 text-yellow-400" />
              Reset Tenant Password
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            {selectedTenantForReset && (
              <div className="bg-gray-800/50 rounded-lg p-3">
                <p className="text-sm text-gray-400">Tenant:</p>
                <p className="font-medium text-white">{selectedTenantForReset.name}</p>
                <p className="text-sm text-gray-500">{selectedTenantForReset.contact_email || selectedTenantForReset.email || "No email on file"}</p>
              </div>
            )}
            {resetSuccess ? (
              <div className="bg-green-500/10 border border-green-500/30 rounded-lg p-3">
                <p className="text-green-400 font-medium">Password reset email sent!</p>
                <p className="text-sm text-green-400/70 mt-1">The tenant owner should receive a password reset link shortly.</p>
              </div>
            ) : (
              <>
                <p className="text-sm text-gray-400">
                  This will send a password reset email to the tenant's owner. They will be able to set a new password via the link in the email.
                </p>
                {resetPasswordError && (
                  <p className="text-sm text-red-400">{resetPasswordError}</p>
                )}
              </>
            )}
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setShowPasswordReset(false)}
              className="border-gray-600 text-gray-300 hover:bg-gray-800 hover:text-white"
            >
              {resetSuccess ? "Close" : "Cancel"}
            </Button>
            {!resetSuccess && (
              <Button
                onClick={handlePasswordReset}
                disabled={resettingPassword}
                className="bg-yellow-600 hover:bg-yellow-700 text-white"
              >
                {resettingPassword ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Sending...</> : "Send Reset Email"}
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Subscription Management Dialog */}
      <Dialog open={showSubscription} onOpenChange={setShowSubscription}>
        <DialogContent className="bg-[#0d0d14] border-gray-700 text-white max-w-lg">
          <DialogHeader>
            <DialogTitle className="text-white flex items-center gap-2">
              <CreditCard className="h-5 w-5 text-blue-400" />
              Manage Subscription
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            {selectedTenantForSubscription && (
              <div className="bg-gray-800/50 rounded-lg p-3">
                <p className="text-sm text-gray-400">Tenant:</p>
                <p className="font-medium text-white">{selectedTenantForSubscription.name}</p>
                <p className="text-xs text-gray-500 mt-1">
                  Students: {(selectedTenantForSubscription.studentCount || selectedTenantForSubscription.student_count || 0).toLocaleString()}
                </p>
              </div>
            )}

            {/* Current Subscription Info */}
            {currentSubscription && (
              <div className="bg-gray-800/50 rounded-lg p-3 space-y-2">
                <p className="text-sm text-gray-400">Current Plan:</p>
                <div className="flex items-center justify-between">
                  <span className="font-medium text-white">{currentSubscription.plan_name || "No plan"}</span>
                  <Badge variant="outline" className={currentSubscription.status === "active" ? "bg-green-500/10 text-green-400 border-green-500/30" : "bg-gray-500/10 text-gray-400 border-gray-500/30"}>
                    {currentSubscription.status}
                  </Badge>
                </div>
                {currentSubscription.current_period_end && (
                  <p className="text-xs text-gray-500">
                    Renews: {new Date(currentSubscription.current_period_end).toLocaleDateString()}
                  </p>
                )}
              </div>
            )}

            {/* Plan Selection with per-student pricing */}
            <div className="space-y-2">
              <Label className="text-gray-300">Change Plan</Label>
              <div className="space-y-2">
                {plans.map((plan) => {
                  const isSelected = selectedPlan === plan.id;
                  const studentCount = selectedTenantForSubscription?.studentCount || selectedTenantForSubscription?.student_count || 0;
                  const perStudent = plan.per_student_price ? parseFloat(String(plan.per_student_price)) : 0;
                  const estMonthly = perStudent > 0 ? perStudent * studentCount : 0;
                  return (
                    <div
                      key={plan.id}
                      onClick={() => setSelectedPlan(plan.id)}
                      className={`cursor-pointer rounded-lg p-3 border transition-colors ${
                        isSelected
                          ? "border-blue-500 bg-blue-500/10"
                          : "border-gray-700 bg-gray-800/30 hover:border-gray-600"
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <div className={`w-3 h-3 rounded-full border-2 ${isSelected ? "bg-blue-500 border-blue-500" : "border-gray-500"}`} />
                          <span className="font-medium text-white">{plan.name}</span>
                        </div>
                        <span className="text-sm font-semibold text-blue-400">{getPlanPrice(plan)}</span>
                      </div>
                      {plan.description && (
                        <p className="text-xs text-gray-500 mt-1 ml-5">{plan.description}</p>
                      )}
                      {perStudent > 0 && studentCount > 0 && (
                        <p className="text-xs text-gray-400 mt-1 ml-5">
                          Est. monthly: <span className="text-white font-medium">${estMonthly.toFixed(2)}</span> ({studentCount} students × ${perStudent.toFixed(2)})
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {subscriptionError && (
              <p className="text-sm text-red-400">{subscriptionError}</p>
            )}
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setShowSubscription(false)}
              className="border-gray-600 text-gray-300 hover:bg-gray-800 hover:text-white"
            >
              Cancel
            </Button>
            <Button
              onClick={handleUpdateSubscription}
              disabled={updatingSubscription || !selectedPlan}
              className="bg-blue-600 hover:bg-blue-700 text-white"
            >
              {updatingSubscription ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Updating...</> : "Update Subscription"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Tenant Settings/Configuration Dialog */}
      <Dialog open={showSettings} onOpenChange={setShowSettings}>
        <DialogContent className="bg-[#0d0d14] border-gray-700 text-white max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-white flex items-center gap-2">
              <Settings2 className="h-5 w-5 text-purple-400" />
              Configure: {selectedTenantForSettings?.name}
            </DialogTitle>
          </DialogHeader>

          {settingsMessage && (
            <div className={`p-3 rounded-lg ${settingsMessage.type === "success" ? "bg-green-500/20 text-green-400" : "bg-red-500/20 text-red-400"}`}>
              {settingsMessage.text}
            </div>
          )}

          <Tabs defaultValue="features" className="w-full">
            <TabsList className="bg-gray-800 w-full justify-start">
              <TabsTrigger value="features" className="text-gray-300 data-[state=active]:text-white">Features</TabsTrigger>
              <TabsTrigger value="whatsapp" className="text-gray-300 data-[state=active]:text-white">
                <MessageCircle className="h-4 w-4 mr-1" /> WhatsApp
              </TabsTrigger>
              <TabsTrigger value="sms" className="text-gray-300 data-[state=active]:text-white">
                <Phone className="h-4 w-4 mr-1" /> SMS
              </TabsTrigger>
              <TabsTrigger value="ai" className="text-gray-300 data-[state=active]:text-white">
                <Sparkles className="h-4 w-4 mr-1" /> AI
              </TabsTrigger>
            </TabsList>

            {/* Features Tab */}
            <TabsContent value="features" className="space-y-4 mt-4">
              <p className="text-gray-400 text-sm">Enable or disable features for this school.</p>
              <div className="space-y-3">
                {Object.entries(tenantFeatureFlags).map(([key, enabled]) => (
                  <div key={key} className="flex items-center justify-between p-3 bg-gray-800/50 rounded-lg">
                    <div>
                      <p className="text-white font-medium">{key.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase())}</p>
                      <p className="text-gray-500 text-xs">Allow this school to use {key}</p>
                    </div>
                    <Switch
                      checked={enabled}
                      onCheckedChange={(checked) => {
                        setTenantFeatureFlags(prev => ({ ...prev, [key]: checked }));
                        // Save immediately
                        saasOwnerApi.setSchoolFeatureFlag(selectedTenantForSettings?.id || "", key, {
                          is_enabled: checked,
                          source: "manual",
                        }).catch(console.error);
                      }}
                    />
                  </div>
                ))}
                {Object.keys(tenantFeatureFlags).length === 0 && (
                  <p className="text-gray-500 text-center py-4">No feature flags configured. Use Feature Flags page to manage global flags.</p>
                )}
              </div>
            </TabsContent>

            {/* WhatsApp Tab */}
            <TabsContent value="whatsapp" className="space-y-4 mt-4">
              <div className="space-y-2">
                <Label className="text-gray-300">Provider</Label>
                <Select value={whatsappConfig.provider} onValueChange={(v) => setWhatsappConfig({ ...whatsappConfig, provider: v })}>
                  <SelectTrigger className="bg-gray-800 border-gray-600 text-white">
                    <SelectValue placeholder="Select provider" />
                  </SelectTrigger>
                  <SelectContent className="bg-gray-800 border-gray-700">
                    <SelectItem value="baileys" className="text-white">Baileys (WhatsApp Web)</SelectItem>
                    <SelectItem value="meta" className="text-white">Meta Official API</SelectItem>
                    <SelectItem value="twilio" className="text-white">Twilio</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="flex items-center justify-between p-3 bg-gray-800/50 rounded-lg">
                <div>
                  <p className="text-white font-medium">Enable WhatsApp</p>
                  <p className="text-gray-500 text-xs">Turn on/off WhatsApp for this school</p>
                </div>
                <Switch checked={whatsappConfig.is_active} onCheckedChange={(v) => setWhatsappConfig({ ...whatsappConfig, is_active: v })} />
              </div>

              {whatsappConfig.provider === "baileys" && (
                <div className="space-y-3 p-3 bg-gray-800/30 rounded-lg">
                  <h4 className="text-sm font-medium text-gray-300">Baileys Settings</h4>
                  <div className="grid grid-cols-2 gap-3">
                    <div><Label className="text-gray-400 text-xs">Session ID</Label><Input value={whatsappConfig.baileys_session_id} onChange={(e) => setWhatsappConfig({ ...whatsappConfig, baileys_session_id: e.target.value })} className="bg-gray-800 border-gray-600" placeholder="session-xxx" /></div>
                    <div><Label className="text-gray-400 text-xs">Phone Number</Label><Input value={whatsappConfig.baileys_phone_number} onChange={(e) => setWhatsappConfig({ ...whatsappConfig, baileys_phone_number: e.target.value })} className="bg-gray-800 border-gray-600" placeholder="+1234567890" /></div>
                  </div>
                </div>
              )}

              {whatsappConfig.provider === "meta" && (
                <div className="space-y-3 p-3 bg-gray-800/30 rounded-lg">
                  <h4 className="text-sm font-medium text-gray-300">Meta API Settings</h4>
                  <div><Label className="text-gray-400 text-xs">Access Token</Label><Input type="password" value={whatsappConfig.meta_access_token} onChange={(e) => setWhatsappConfig({ ...whatsappConfig, meta_access_token: e.target.value })} className="bg-gray-800 border-gray-600" placeholder="EA..." /></div>
                  <div className="grid grid-cols-2 gap-3">
                    <div><Label className="text-gray-400 text-xs">Phone Number ID</Label><Input value={whatsappConfig.meta_phone_number_id} onChange={(e) => setWhatsappConfig({ ...whatsappConfig, meta_phone_number_id: e.target.value })} className="bg-gray-800 border-gray-600" /></div>
                    <div><Label className="text-gray-400 text-xs">Business Account ID</Label><Input value={whatsappConfig.meta_business_account_id} onChange={(e) => setWhatsappConfig({ ...whatsappConfig, meta_business_account_id: e.target.value })} className="bg-gray-800 border-gray-600" /></div>
                  </div>
                </div>
              )}

              {whatsappConfig.provider === "twilio" && (
                <div className="space-y-3 p-3 bg-gray-800/30 rounded-lg">
                  <h4 className="text-sm font-medium text-gray-300">Twilio Settings</h4>
                  <div><Label className="text-gray-400 text-xs">Account SID</Label><Input value={whatsappConfig.twilio_account_sid} onChange={(e) => setWhatsappConfig({ ...whatsappConfig, twilio_account_sid: e.target.value })} className="bg-gray-800 border-gray-600" placeholder="AC..." /></div>
                  <div><Label className="text-gray-400 text-xs">Auth Token</Label><Input type="password" value={whatsappConfig.twilio_auth_token} onChange={(e) => setWhatsappConfig({ ...whatsappConfig, twilio_auth_token: e.target.value })} className="bg-gray-800 border-gray-600" /></div>
                  <div><Label className="text-gray-400 text-xs">WhatsApp Number</Label><Input value={whatsappConfig.twilio_phone_number} onChange={(e) => setWhatsappConfig({ ...whatsappConfig, twilio_phone_number: e.target.value })} className="bg-gray-800 border-gray-600" placeholder="+1234567890" /></div>
                </div>
              )}
            </TabsContent>

            {/* SMS Tab */}
            <TabsContent value="sms" className="space-y-4 mt-4">
              <div className="space-y-2">
                <Label className="text-gray-300">Provider</Label>
                <Select value={smsConfig.provider} onValueChange={(v) => setSmsConfig({ ...smsConfig, provider: v })}>
                  <SelectTrigger className="bg-gray-800 border-gray-600 text-white">
                    <SelectValue placeholder="Select provider" />
                  </SelectTrigger>
                  <SelectContent className="bg-gray-800 border-gray-700">
                    <SelectItem value="textbee" className="text-white">TextBee</SelectItem>
                    <SelectItem value="host24" className="text-white">Host24</SelectItem>
                    <SelectItem value="twilio" className="text-white">Twilio</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="flex items-center justify-between p-3 bg-gray-800/50 rounded-lg">
                <div>
                  <p className="text-white font-medium">Enable SMS</p>
                  <p className="text-gray-500 text-xs">Turn on/off SMS for this school</p>
                </div>
                <Switch checked={smsConfig.is_active} onCheckedChange={(v) => setSmsConfig({ ...smsConfig, is_active: v })} />
              </div>

              {smsConfig.provider === "textbee" && (
                <div className="space-y-3 p-3 bg-gray-800/30 rounded-lg">
                  <h4 className="text-sm font-medium text-gray-300">TextBee Settings</h4>
                  <div><Label className="text-gray-400 text-xs">API Key</Label><Input type="password" value={smsConfig.textbee_api_key} onChange={(e) => setSmsConfig({ ...smsConfig, textbee_api_key: e.target.value })} className="bg-gray-800 border-gray-600" /></div>
                  <div><Label className="text-gray-400 text-xs">Sender ID</Label><Input value={smsConfig.textbee_sender_id} onChange={(e) => setSmsConfig({ ...smsConfig, textbee_sender_id: e.target.value })} className="bg-gray-800 border-gray-600" placeholder="SCHOOL" /></div>
                </div>
              )}

              {smsConfig.provider === "host24" && (
                <div className="space-y-3 p-3 bg-gray-800/30 rounded-lg">
                  <h4 className="text-sm font-medium text-gray-300">Host24 Settings</h4>
                  <div><Label className="text-gray-400 text-xs">API Key</Label><Input type="password" value={smsConfig.host24_api_key} onChange={(e) => setSmsConfig({ ...smsConfig, host24_api_key: e.target.value })} className="bg-gray-800 border-gray-600" /></div>
                  <div><Label className="text-gray-400 text-xs">Sender ID</Label><Input value={smsConfig.host24_sender_id} onChange={(e) => setSmsConfig({ ...smsConfig, host24_sender_id: e.target.value })} className="bg-gray-800 border-gray-600" placeholder="SCHOOL" /></div>
                </div>
              )}

              {smsConfig.provider === "twilio" && (
                <div className="space-y-3 p-3 bg-gray-800/30 rounded-lg">
                  <h4 className="text-sm font-medium text-gray-300">Twilio SMS Settings</h4>
                  <div><Label className="text-gray-400 text-xs">Account SID</Label><Input value={smsConfig.twilio_account_sid} onChange={(e) => setSmsConfig({ ...smsConfig, twilio_account_sid: e.target.value })} className="bg-gray-800 border-gray-600" placeholder="AC..." /></div>
                  <div><Label className="text-gray-400 text-xs">Auth Token</Label><Input type="password" value={smsConfig.twilio_auth_token} onChange={(e) => setSmsConfig({ ...smsConfig, twilio_auth_token: e.target.value })} className="bg-gray-800 border-gray-600" /></div>
                  <div><Label className="text-gray-400 text-xs">Phone Number</Label><Input value={smsConfig.twilio_phone_number} onChange={(e) => setSmsConfig({ ...smsConfig, twilio_phone_number: e.target.value })} className="bg-gray-800 border-gray-600" placeholder="+1234567890" /></div>
                </div>
              )}
            </TabsContent>

            {/* AI Tab */}
            <TabsContent value="ai" className="space-y-4 mt-4">
              <p className="text-gray-400 text-sm">Configure AI features for this school.</p>

              {/* Enable AI toggle */}
              <div className="flex items-center justify-between p-3 bg-gray-800/50 rounded-lg">
                <div>
                  <p className="text-white font-medium">Enable AI</p>
                  <p className="text-gray-500 text-xs">Turn on/off AI features for this school</p>
                </div>
                <Switch checked={aiConfig.is_active} onCheckedChange={(v) => setAiConfig({ ...aiConfig, is_active: v })} />
              </div>

              {/* Feature toggles */}
              <div className="space-y-3">
                <div className="flex items-center justify-between p-3 bg-gray-800/50 rounded-lg">
                  <div>
                    <p className="text-white font-medium">AI Chatbot</p>
                    <p className="text-gray-500 text-xs">Enable AI-powered chatbot for support</p>
                  </div>
                  <Switch checked={aiConfig.ai_chatbot_enabled} onCheckedChange={(v) => setAiConfig({ ...aiConfig, ai_chatbot_enabled: v })} />
                </div>
                <div className="flex items-center justify-between p-3 bg-gray-800/50 rounded-lg">
                  <div>
                    <p className="text-white font-medium">AI Analytics</p>
                    <p className="text-gray-500 text-xs">Enable advanced AI-powered analytics</p>
                  </div>
                  <Switch checked={aiConfig.ai_analytics_enabled} onCheckedChange={(v) => setAiConfig({ ...aiConfig, ai_analytics_enabled: v })} />
                </div>
                <div className="flex items-center justify-between p-3 bg-gray-800/50 rounded-lg">
                  <div>
                    <p className="text-white font-medium">AI Predictions</p>
                    <p className="text-gray-500 text-xs">Enable student performance predictions</p>
                  </div>
                  <Switch checked={aiConfig.ai_predictions_enabled} onCheckedChange={(v) => setAiConfig({ ...aiConfig, ai_predictions_enabled: v })} />
                </div>
              </div>

              {/* AI Provider Selection */}
              <div className="space-y-3 mt-4">
                <Label className="text-gray-300">AI Provider</Label>
                <Select value={aiConfig.provider} onValueChange={(v) => setAiConfig({ ...aiConfig, provider: v })}>
                  <SelectTrigger className="bg-gray-800 border-gray-600">
                    <SelectValue placeholder="Select AI provider" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="deepseek">DeepSeek</SelectItem>
                    <SelectItem value="chatgpt">ChatGPT (OpenAI)</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {/* DeepSeek Settings */}
              {aiConfig.provider === "deepseek" && (
                <div className="space-y-3 p-3 bg-gray-800/30 rounded-lg">
                  <h4 className="text-sm font-medium text-gray-300">DeepSeek Settings</h4>
                  <div>
                    <Label className="text-gray-400 text-xs">API Key</Label>
                    <Input
                      type="password"
                      value={aiConfig.deepseek_api_key}
                      onChange={(e) => setAiConfig({ ...aiConfig, deepseek_api_key: e.target.value })}
                      className="bg-gray-800 border-gray-600"
                      placeholder="sk-..."
                    />
                  </div>
                  <div>
                    <Label className="text-gray-400 text-xs">Model</Label>
                    <Select value={aiConfig.deepseek_model} onValueChange={(v) => setAiConfig({ ...aiConfig, deepseek_model: v })}>
                      <SelectTrigger className="bg-gray-800 border-gray-600">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="deepseek-chat">deepseek-chat</SelectItem>
                        <SelectItem value="deepseek-coder">deepseek-coder</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              )}

              {/* ChatGPT Settings */}
              {aiConfig.provider === "chatgpt" && (
                <div className="space-y-3 p-3 bg-gray-800/30 rounded-lg">
                  <h4 className="text-sm font-medium text-gray-300">ChatGPT (OpenAI) Settings</h4>
                  <div>
                    <Label className="text-gray-400 text-xs">API Key</Label>
                    <Input
                      type="password"
                      value={aiConfig.openai_api_key}
                      onChange={(e) => setAiConfig({ ...aiConfig, openai_api_key: e.target.value })}
                      className="bg-gray-800 border-gray-600"
                      placeholder="sk-..."
                    />
                  </div>
                  <div>
                    <Label className="text-gray-400 text-xs">Model</Label>
                    <Select value={aiConfig.openai_model} onValueChange={(v) => setAiConfig({ ...aiConfig, openai_model: v })}>
                      <SelectTrigger className="bg-gray-800 border-gray-600">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="gpt-4o-mini">gpt-4o-mini</SelectItem>
                        <SelectItem value="gpt-4o">gpt-4o</SelectItem>
                        <SelectItem value="gpt-4">gpt-4</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              )}

              {/* Advanced Settings */}
              <div className="space-y-3 p-3 bg-gray-800/30 rounded-lg">
                <h4 className="text-sm font-medium text-gray-300">Advanced Settings</h4>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label className="text-gray-400 text-xs">Max Tokens</Label>
                    <Input
                      type="number"
                      value={aiConfig.max_tokens}
                      onChange={(e) => setAiConfig({ ...aiConfig, max_tokens: parseInt(e.target.value) || 1024 })}
                      className="bg-gray-800 border-gray-600"
                      min={1}
                      max={32000}
                    />
                  </div>
                  <div>
                    <Label className="text-gray-400 text-xs">Temperature</Label>
                    <Input
                      type="number"
                      step="0.1"
                      value={aiConfig.temperature}
                      onChange={(e) => setAiConfig({ ...aiConfig, temperature: parseFloat(e.target.value) || 0.7 })}
                      className="bg-gray-800 border-gray-600"
                      min={0}
                      max={2}
                    />
                  </div>
                </div>
              </div>
            </TabsContent>
          </Tabs>

          <DialogFooter>
            <Button variant="outline" onClick={() => setShowSettings(false)} className="border-gray-600 text-gray-300 hover:bg-gray-800">Close</Button>
            <Button onClick={handleSaveSettings} disabled={savingSettings} className="bg-purple-600 hover:bg-purple-700">
              {savingSettings ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Save className="h-4 w-4 mr-2" />}
              Save All Settings
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
