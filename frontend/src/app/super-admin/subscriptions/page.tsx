"use client";

import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader2, Plus, Settings2, Check, X, MessageSquare, Smartphone, Bot, Mail, BadgeCheck } from "lucide-react";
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
import { saasOwnerApi } from "@/lib/api";

// ─── Types ────────────────────────────────────────────────────────────────────

interface Plan {
  id: string;
  name: string;
  slug?: string;
  base_price?: string | number;
  per_student_price?: string | number;
  price_usd?: string | number;
  price_pkr?: string | number;
  currency?: string;
  billing_cycle?: string;
  billing_type?: string;
  tier_level?: number;
  sms_type?: string;
  whatsapp_type?: string;
  max_students?: number;
  max_staff?: number;
  max_campuses?: number;
  max_sms_per_month?: number;
  max_whatsapp_per_month?: number;
  is_active?: boolean;
  is_featured?: boolean;
  is_custom?: boolean;
  custom_for_school_id?: string;
  school_count?: number;
  trial_days?: number;
  description?: string;
  created_at?: string;
}

interface School {
  id: string;
  name: string;
  slug?: string;
}

interface CustomPlanForm {
  name: string;
  based_on: "basic_communication" | "premium_communication";
  school_id: string;
  price_usd: string;
  price_pkr: string;
  description: string;
}

const emptyCustomForm: CustomPlanForm = {
  name: "",
  based_on: "basic_communication",
  school_id: "",
  price_usd: "1",
  price_pkr: "100",
  description: "",
};

// ─── Feature definitions ──────────────────────────────────────────────────────

const BASIC_FEATURES = [
  { icon: <Smartphone className="h-4 w-4 text-blue-400" />, label: "TextBee SMS Integration" },
  { icon: <MessageSquare className="h-4 w-4 text-green-400" />, label: "Baileys WhatsApp Integration" },
  { icon: <Check className="h-4 w-4 text-gray-400" />, label: "Standard messaging functionality" },
  { icon: <Check className="h-4 w-4 text-gray-400" />, label: "5,000 SMS / month" },
  { icon: <Check className="h-4 w-4 text-gray-400" />, label: "2,000 WhatsApp messages / month" },
  { icon: <Check className="h-4 w-4 text-gray-400" />, label: "All core school modules included" },
];

const PREMIUM_FEATURES = [
  { icon: <BadgeCheck className="h-4 w-4 text-blue-400" />, label: "Branded SMS Messaging" },
  { icon: <BadgeCheck className="h-4 w-4 text-green-400" />, label: "Official/Dedicated WhatsApp" },
  { icon: <Bot className="h-4 w-4 text-purple-400" />, label: "AI Chatbots Support" },
  { icon: <Mail className="h-4 w-4 text-orange-400" />, label: "Email Sending Capability" },
  { icon: <Check className="h-4 w-4 text-gray-400" />, label: "50,000 SMS / month" },
  { icon: <Check className="h-4 w-4 text-gray-400" />, label: "20,000 WhatsApp messages / month" },
  { icon: <Check className="h-4 w-4 text-gray-400" />, label: "Everything in Basic Communication" },
  { icon: <Check className="h-4 w-4 text-gray-400" />, label: "AI reports, biometrics, compliance" },
  { icon: <Check className="h-4 w-4 text-gray-400" />, label: "Online exams, cloud storage, themes" },
];

// ─── Helpers ──────────────────────────────────────────────────────────────────

function getPriceUsd(plan: Plan): number {
  if (plan.price_usd != null) return parseFloat(String(plan.price_usd));
  if (plan.per_student_price != null) return parseFloat(String(plan.per_student_price));
  return 0;
}

function getPricePkr(plan: Plan): number {
  if (plan.price_pkr != null) return parseFloat(String(plan.price_pkr));
  return 0;
}

function getTierBadge(plan: Plan) {
  const tier = plan.tier_level ?? 0;
  const slug = (plan.slug || "").toLowerCase();
  if (tier === 1 || slug === "basic_communication") return { label: "Basic", color: "bg-blue-500/10 text-blue-400 border-blue-500/30" };
  if (tier === 2 || slug === "premium_communication") return { label: "Premium", color: "bg-purple-500/10 text-purple-400 border-purple-500/30" };
  if (plan.is_custom) return { label: "Custom", color: "bg-amber-500/10 text-amber-400 border-amber-500/30" };
  return { label: "Standard", color: "bg-gray-500/10 text-gray-400 border-gray-500/30" };
}

function getCommsBadge(plan: Plan) {
  const sms = plan.sms_type || "none";
  const wa = plan.whatsapp_type || "none";
  if (sms === "branded_verified" || wa === "branded_verified")
    return { label: "Branded / Official ✓", color: "text-green-400" };
  if (sms === "generic" || wa === "generic")
    return { label: "TextBee + Baileys", color: "text-blue-400" };
  return { label: "No Comms", color: "text-gray-500" };
}

// ─── Component ────────────────────────────────────────────────────────────────

export default function SubscriptionsPage() {
  const [plans, setPlans] = useState<Plan[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Custom plan dialog
  const [showCustom, setShowCustom] = useState(false);
  const [creatingCustom, setCreatingCustom] = useState(false);
  const [customError, setCustomError] = useState<string | null>(null);
  const [customForm, setCustomForm] = useState<CustomPlanForm>(emptyCustomForm);

  // Schools for custom plan
  const [schools, setSchools] = useState<School[]>([]);
  const [loadingSchools, setLoadingSchools] = useState(false);

  // Feature flags management
  const [showFeatureFlags, setShowFeatureFlags] = useState(false);
  const [selectedPlanForFeatures, setSelectedPlanForFeatures] = useState<Plan | null>(null);
  const [planFeatureFlags, setPlanFeatureFlags] = useState<{ feature_key: string; feature_name: string; is_enabled: boolean }[]>([]);
  const [availableFlags, setAvailableFlags] = useState<{ id: string; feature_key: string; feature_name: string }[]>([]);
  const [loadingFeatures, setLoadingFeatures] = useState(false);

  useEffect(() => {
    fetchPlans();
    fetchSchools();
  }, []);

  const fetchPlans = async () => {
    try {
      setLoading(true);
      setError(null);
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
    } catch (err) {
      console.error("Failed to fetch plans:", err);
      setError("Failed to load subscription plans.");
    } finally {
      setLoading(false);
    }
  };

  const fetchSchools = async () => {
    setLoadingSchools(true);
    try {
      const data = await saasOwnerApi.getTenants({ perPage: 200 });
      const raw = data as unknown;
      let items: School[] = [];
      if (Array.isArray(raw)) items = raw as School[];
      else if (raw && typeof raw === "object") {
        const obj = raw as Record<string, unknown>;
        items = (obj.items || obj.schools || obj.data || []) as School[];
      }
      setSchools(items);
    } catch (err) {
      console.error("Failed to fetch schools:", err);
    } finally {
      setLoadingSchools(false);
    }
  };

  // ─── Create Custom Plan ──────────────────────────────────────────────────

  const handleCreateCustom = async () => {
    if (!customForm.name) { setCustomError("Plan name is required."); return; }
    if (!customForm.school_id) { setCustomError("Please select a school."); return; }
    setCreatingCustom(true);
    setCustomError(null);

    // Inherit features/modules/comm from the base plan
    const basePlan = plans.find((p) => p.slug === customForm.based_on);
    const priceUsd = parseFloat(customForm.price_usd) || 1.0;
    const pricePkr = parseFloat(customForm.price_pkr) || 100.0;

    try {
      await saasOwnerApi.createPlan({
        name: customForm.name,
        slug: customForm.name.toLowerCase().replace(/\s+/g, "_") + "_custom_" + Date.now(),
        description: customForm.description || `Custom plan based on ${customForm.based_on === "basic_communication" ? "Basic" : "Premium"} Communication`,
        billing_type: "per_student",
        base_price: 0,
        per_student_price: priceUsd,
        price_usd: priceUsd,
        price_pkr: pricePkr,
        currency: "USD",
        billing_cycle: "monthly",
        max_students: null,
        max_campuses: 999,
        max_staff: null,
        storage_limit_gb: basePlan?.slug === "premium_communication" ? 500 : 100,
        features: basePlan ? {} : {},
        modules: basePlan?.slug === "premium_communication"
          ? ["students","classes","sections","subjects","attendance","grading","academic_calendar","fee_management","exam_management","communication","homework","parent_portal","student_portal","teacher_portal","scheduling","behavior","certificates","lesson_planning","analytics","report_cards","library","transport","health_records","hostel","front_office","alumni","inventory","payroll","import_export","accounting","ai_reports","iot_biometrics","compliance","report_builder","cloud_storage","themes","front_cms","wallet","realtime","online_exams","ai_chatbot","branded_email","official_whatsapp"]
          : ["students","classes","sections","subjects","attendance","grading","academic_calendar","fee_management","exam_management","communication","homework","parent_portal","student_portal","teacher_portal","scheduling","behavior","certificates","lesson_planning","analytics","report_cards","library","transport","health_records","hostel","front_office","alumni","inventory","payroll","import_export","accounting"],
        is_active: true,
        is_featured: false,
        trial_days: 14,
        is_custom: true,
        custom_for_school_id: customForm.school_id,
        tier_level: basePlan?.tier_level ?? 1,
        sms_type: basePlan?.sms_type ?? "generic",
        whatsapp_type: basePlan?.whatsapp_type ?? "generic",
        max_sms_per_month: basePlan?.slug === "premium_communication" ? 50000 : 5000,
        max_whatsapp_per_month: basePlan?.slug === "premium_communication" ? 20000 : 2000,
      });
      setShowCustom(false);
      setCustomForm(emptyCustomForm);
      fetchPlans();
    } catch (err: unknown) {
      console.error("Custom plan error:", err);
      const e = err as { message?: string };
      setCustomError(e?.message || "Failed to create custom plan.");
    } finally {
      setCreatingCustom(false);
    }
  };

  // ─── Feature flags ──────────────────────────────────────────────────────

  const openFeatureFlags = async (plan: Plan) => {
    setSelectedPlanForFeatures(plan);
    setShowFeatureFlags(true);
    setLoadingFeatures(true);
    try {
      const flagsData = await saasOwnerApi.getFeatureFlags({});
      const flags = Array.isArray(flagsData) ? flagsData : (flagsData as { data?: unknown[] })?.data || [];
      setAvailableFlags(flags as { id: string; feature_key: string; feature_name: string }[]);

      const planFlagsData = await saasOwnerApi.getPlanFeatureFlags(plan.id);
      const planFlags = Array.isArray(planFlagsData) ? planFlagsData : (planFlagsData as { data?: unknown[] })?.data || [];
      setPlanFeatureFlags(planFlags as { feature_key: string; feature_name: string; is_enabled: boolean }[]);
    } catch (err) {
      console.error("Failed to load feature flags:", err);
      setAvailableFlags([]);
      setPlanFeatureFlags([]);
    } finally {
      setLoadingFeatures(false);
    }
  };

  const togglePlanFeature = async (featureKey: string, currentlyEnabled: boolean) => {
    if (!selectedPlanForFeatures) return;
    const newEnabled = !currentlyEnabled;
    setPlanFeatureFlags((prev) =>
      prev.map((f) => (f.feature_key === featureKey ? { ...f, is_enabled: newEnabled } : f))
    );
    try {
      await saasOwnerApi.setPlanFeatureFlag(selectedPlanForFeatures.id, featureKey, { is_enabled: newEnabled });
    } catch {
      setPlanFeatureFlags((prev) =>
        prev.map((f) => (f.feature_key === featureKey ? { ...f, is_enabled: currentlyEnabled } : f))
      );
    }
  };

  const addFeatureToPlan = async (flagId: string, featureKey: string, featureName: string) => {
    if (!selectedPlanForFeatures) return;
    try {
      await saasOwnerApi.setPlanFeatureFlag(selectedPlanForFeatures.id, flagId, { is_enabled: true });
      setPlanFeatureFlags((prev) => [...prev, { feature_key: featureKey, feature_name: featureName, is_enabled: true }]);
    } catch {
      console.error("Failed to add feature");
    }
  };

  // ─── Computed ───────────────────────────────────────────────────────────

  const standardPlans = plans.filter((p) => !p.is_custom);
  const customPlans = plans.filter((p) => p.is_custom);
  const totalSchools = plans.reduce((sum, p) => sum + (p.school_count || 0), 0);

  // ─── Render ──────────────────────────────────────────────────────────────

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Subscription Plans</h1>
          <p className="text-gray-400 mt-1">Dual-currency per-student pricing — USD (international) &amp; PKR (Pakistan).</p>
        </div>
        <Button
          className="bg-blue-600 hover:bg-blue-700 text-white"
          onClick={() => { setCustomForm(emptyCustomForm); setCustomError(null); setShowCustom(true); }}
        >
          <Plus className="h-4 w-4 mr-2" />
          Create Custom Plan
        </Button>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        {[
          { label: "Standard Plans", value: standardPlans.length },
          { label: "Custom Plans", value: customPlans.length },
          { label: "Total Schools", value: totalSchools },
          { label: "Pricing Model", value: "Per Student" },
        ].map((kpi) => (
          <Card key={kpi.label} className="border-gray-800 bg-[#0d0d14]">
            <CardContent className="p-4">
              <p className="text-2xl font-bold text-white">{kpi.value}</p>
              <p className="text-xs text-gray-500">{kpi.label}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Standard Plan Cards */}
      {loading ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="h-6 w-6 animate-spin text-blue-500" />
          <span className="ml-2 text-gray-400">Loading plans...</span>
        </div>
      ) : error ? (
        <div className="text-center py-12">
          <p className="text-red-400 mb-3">{error}</p>
          <Button onClick={fetchPlans} variant="outline" className="text-white border-gray-600">Retry</Button>
        </div>
      ) : (
        <>
          {/* Plan Feature Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Basic Communication */}
            {(() => {
              const basic = standardPlans.find((p) => (p.slug || "").includes("basic")) || standardPlans[0];
              if (!basic) return (
                <Card className="border-gray-800 bg-[#0d0d14]">
                  <CardContent className="p-6 text-center text-gray-500">
                    Basic Communication plan not found.<br />Run the migration to create it.
                  </CardContent>
                </Card>
              );
              const usd = getPriceUsd(basic);
              const pkr = getPricePkr(basic);
              return (
                <Card key={basic.id} className="border-blue-500/30 bg-[#0d0d14]">
                  <CardHeader className="pb-2">
                    <div className="flex items-start justify-between">
                      <div>
                        <CardTitle className="text-white text-xl">{basic.name}</CardTitle>
                        {basic.description && (
                          <p className="text-sm text-gray-400 mt-1">{basic.description}</p>
                        )}
                      </div>
                      <div className="flex gap-2">
                        {basic.is_featured && <Badge className="bg-amber-500/10 text-amber-400 border-amber-500/30">Featured</Badge>}
                        <Badge className="bg-blue-500/10 text-blue-400 border-blue-500/30">Tier 1</Badge>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    {/* Dual-currency pricing */}
                    <div className="rounded-lg bg-gray-800/60 p-4 space-y-2">
                      <p className="text-xs text-gray-500 uppercase tracking-wide">Per-Student Pricing</p>
                      <div className="flex items-center justify-between">
                        <span className="text-gray-400 text-sm">🌍 International</span>
                        <span className="text-white font-bold text-lg">${usd.toFixed(2)}<span className="text-gray-400 text-sm font-normal"> /student/mo</span></span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-gray-400 text-sm">🇵🇰 Pakistan</span>
                        <span className="text-white font-bold text-lg">PKR {pkr.toFixed(0)}<span className="text-gray-400 text-sm font-normal"> /student/mo</span></span>
                      </div>
                    </div>
                    {/* Feature list */}
                    <div className="space-y-2">
                      {BASIC_FEATURES.map((f, i) => (
                        <div key={i} className="flex items-center gap-2">
                          {f.icon}
                          <span className="text-sm text-gray-300">{f.label}</span>
                        </div>
                      ))}
                    </div>
                    {/* Stats */}
                    <div className="flex items-center justify-between text-xs text-gray-500 pt-2 border-t border-gray-800">
                      <span>{(basic.school_count || 0)} schools on this plan</span>
                      <Badge variant="outline" className={basic.is_active !== false ? "bg-green-500/10 text-green-400 border-green-500/30" : "bg-gray-500/10 text-gray-400 border-gray-500/30"}>
                        {basic.is_active !== false ? "Active" : "Inactive"}
                      </Badge>
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => openFeatureFlags(basic)}
                      className="w-full text-blue-400 border-blue-500/30 hover:bg-blue-500/10"
                    >
                      <Settings2 className="h-4 w-4 mr-2" />
                      Manage Features
                    </Button>
                  </CardContent>
                </Card>
              );
            })()}

            {/* Premium Communication */}
            {(() => {
              const premium = standardPlans.find((p) => (p.slug || "").includes("premium")) || standardPlans[1];
              if (!premium) return (
                <Card className="border-gray-800 bg-[#0d0d14]">
                  <CardContent className="p-6 text-center text-gray-500">
                    Premium Communication plan not found.<br />Run the migration to create it.
                  </CardContent>
                </Card>
              );
              const usd = getPriceUsd(premium);
              const pkr = getPricePkr(premium);
              return (
                <Card key={premium.id} className="border-purple-500/40 bg-[#0d0d14]">
                  <CardHeader className="pb-2">
                    <div className="flex items-start justify-between">
                      <div>
                        <CardTitle className="text-white text-xl">{premium.name}</CardTitle>
                        {premium.description && (
                          <p className="text-sm text-gray-400 mt-1">{premium.description}</p>
                        )}
                      </div>
                      <div className="flex gap-2">
                        {premium.is_featured && <Badge className="bg-amber-500/10 text-amber-400 border-amber-500/30">Featured</Badge>}
                        <Badge className="bg-purple-500/10 text-purple-400 border-purple-500/30">Tier 2</Badge>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    {/* Dual-currency pricing */}
                    <div className="rounded-lg bg-gray-800/60 p-4 space-y-2">
                      <p className="text-xs text-gray-500 uppercase tracking-wide">Per-Student Pricing</p>
                      <div className="flex items-center justify-between">
                        <span className="text-gray-400 text-sm">🌍 International</span>
                        <span className="text-white font-bold text-lg">${usd.toFixed(2)}<span className="text-gray-400 text-sm font-normal"> /student/mo</span></span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-gray-400 text-sm">🇵🇰 Pakistan</span>
                        <span className="text-white font-bold text-lg">PKR {pkr.toFixed(0)}<span className="text-gray-400 text-sm font-normal"> /student/mo</span></span>
                      </div>
                    </div>
                    {/* Feature list */}
                    <div className="space-y-2">
                      {PREMIUM_FEATURES.map((f, i) => (
                        <div key={i} className="flex items-center gap-2">
                          {f.icon}
                          <span className="text-sm text-gray-300">{f.label}</span>
                        </div>
                      ))}
                    </div>
                    {/* Stats */}
                    <div className="flex items-center justify-between text-xs text-gray-500 pt-2 border-t border-gray-800">
                      <span>{(premium.school_count || 0)} schools on this plan</span>
                      <Badge variant="outline" className={premium.is_active !== false ? "bg-green-500/10 text-green-400 border-green-500/30" : "bg-gray-500/10 text-gray-400 border-gray-500/30"}>
                        {premium.is_active !== false ? "Active" : "Inactive"}
                      </Badge>
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => openFeatureFlags(premium)}
                      className="w-full text-purple-400 border-purple-500/30 hover:bg-purple-500/10"
                    >
                      <Settings2 className="h-4 w-4 mr-2" />
                      Manage Features
                    </Button>
                  </CardContent>
                </Card>
              );
            })()}
          </div>

          {/* Custom Plans Table */}
          {customPlans.length > 0 && (
            <Card className="border-gray-800 bg-[#0d0d14]">
              <CardHeader className="pb-3">
                <CardTitle className="text-lg text-white flex items-center gap-2">
                  <Badge className="bg-amber-500/10 text-amber-400 border-amber-500/30">Custom</Badge>
                  Custom Plans ({customPlans.length})
                </CardTitle>
              </CardHeader>
              <CardContent className="p-0">
                <Table>
                  <TableHeader>
                    <TableRow className="border-gray-800 hover:bg-transparent">
                      <TableHead className="text-gray-500">Plan Name</TableHead>
                      <TableHead className="text-gray-500">Based On</TableHead>
                      <TableHead className="text-gray-500">USD Price</TableHead>
                      <TableHead className="text-gray-500">PKR Price</TableHead>
                      <TableHead className="text-gray-500">Communication</TableHead>
                      <TableHead className="text-gray-500">Status</TableHead>
                      <TableHead className="text-gray-500 text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {customPlans.map((plan) => {
                      const comms = getCommsBadge(plan);
                      const usd = getPriceUsd(plan);
                      const pkr = getPricePkr(plan);
                      return (
                        <TableRow key={plan.id} className="border-gray-800 hover:bg-gray-800/30">
                          <TableCell>
                            <div className="flex items-center gap-2">
                              <span className="font-medium text-white">{plan.name}</span>
                              <Badge className="bg-amber-500/10 text-amber-400 border-amber-500/30 text-xs">Custom</Badge>
                            </div>
                            {plan.description && (
                              <p className="text-xs text-gray-500 mt-0.5 max-w-[220px] truncate">{plan.description}</p>
                            )}
                          </TableCell>
                          <TableCell>
                            <Badge variant="outline" className={getTierBadge(plan).color}>
                              {(plan.tier_level ?? 1) === 2 ? "Premium" : "Basic"}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            <span className="font-semibold text-white">${usd.toFixed(2)}</span>
                            <span className="text-xs text-gray-500">/student</span>
                          </TableCell>
                          <TableCell>
                            <span className="font-semibold text-white">PKR {pkr.toFixed(0)}</span>
                            <span className="text-xs text-gray-500">/student</span>
                          </TableCell>
                          <TableCell>
                            <span className={`text-sm ${comms.color}`}>{comms.label}</span>
                          </TableCell>
                          <TableCell>
                            <Badge variant="outline" className={plan.is_active !== false ? "bg-green-500/10 text-green-400 border-green-500/30" : "bg-gray-500/10 text-gray-400 border-gray-500/30"}>
                              {plan.is_active !== false ? "Active" : "Inactive"}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-right">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => openFeatureFlags(plan)}
                              className="text-blue-400 hover:text-blue-300 hover:bg-blue-500/10"
                              title="Manage Features"
                            >
                              <Settings2 className="h-4 w-4" />
                            </Button>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          )}
        </>
      )}

      {/* Create Custom Plan Dialog */}
      <Dialog open={showCustom} onOpenChange={setShowCustom}>
        <DialogContent className="bg-[#0d0d14] border-gray-700 text-white max-w-lg">
          <DialogHeader>
            <DialogTitle className="text-white">Create Custom Plan</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label className="text-gray-300">Plan Name *</Label>
              <Input
                value={customForm.name}
                onChange={(e) => setCustomForm((f) => ({ ...f, name: e.target.value }))}
                placeholder="e.g. Al-Noor Academy Custom"
                className="bg-gray-800 border-gray-600 text-white placeholder:text-gray-500"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-gray-300">Description</Label>
              <Input
                value={customForm.description}
                onChange={(e) => setCustomForm((f) => ({ ...f, description: e.target.value }))}
                placeholder="Optional description"
                className="bg-gray-800 border-gray-600 text-white placeholder:text-gray-500"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-gray-300">Based On *</Label>
              <Select value={customForm.based_on} onValueChange={(v) => setCustomForm((f) => ({
                ...f,
                based_on: v as CustomPlanForm["based_on"],
                price_usd: v === "premium_communication" ? "2" : "1",
                price_pkr: v === "premium_communication" ? "200" : "100",
              }))}>
                <SelectTrigger className="bg-gray-800 border-gray-600 text-white">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="bg-gray-800 border-gray-700">
                  <SelectItem value="basic_communication" className="text-white focus:bg-gray-700 focus:text-white">
                    Basic Communication ($1 USD / PKR 100)
                  </SelectItem>
                  <SelectItem value="premium_communication" className="text-white focus:bg-gray-700 focus:text-white">
                    Premium Communication ($2 USD / PKR 200)
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label className="text-gray-300">School *</Label>
              <Select value={customForm.school_id} onValueChange={(v) => setCustomForm((f) => ({ ...f, school_id: v }))}>
                <SelectTrigger className="bg-gray-800 border-gray-600 text-white">
                  <SelectValue placeholder={loadingSchools ? "Loading schools..." : "Select a school..."} />
                </SelectTrigger>
                <SelectContent className="bg-gray-800 border-gray-700 max-h-48 overflow-y-auto">
                  {schools.map((s) => (
                    <SelectItem key={s.id} value={s.id} className="text-white focus:bg-gray-700 focus:text-white">
                      {s.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label className="text-gray-300">Price USD ($/student/mo)</Label>
                <Input
                  type="number"
                  min="0"
                  step="0.01"
                  value={customForm.price_usd}
                  onChange={(e) => setCustomForm((f) => ({ ...f, price_usd: e.target.value }))}
                  className="bg-gray-800 border-gray-600 text-white"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-gray-300">Price PKR (PKR/student/mo)</Label>
                <Input
                  type="number"
                  min="0"
                  step="1"
                  value={customForm.price_pkr}
                  onChange={(e) => setCustomForm((f) => ({ ...f, price_pkr: e.target.value }))}
                  className="bg-gray-800 border-gray-600 text-white"
                />
              </div>
            </div>

            <div className="rounded-lg bg-gray-800/50 p-3 text-sm text-gray-400 space-y-1">
              <p className="text-gray-300 font-medium">Preview</p>
              <p>International: <span className="text-white">${parseFloat(customForm.price_usd || "0").toFixed(2)}/student/mo</span></p>
              <p>Pakistan: <span className="text-white">PKR {parseFloat(customForm.price_pkr || "0").toFixed(0)}/student/mo</span></p>
            </div>

            {customError && <p className="text-sm text-red-400">{customError}</p>}
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setShowCustom(false)}
              className="border-gray-600 text-gray-300 hover:bg-gray-800 hover:text-white"
            >
              Cancel
            </Button>
            <Button
              onClick={handleCreateCustom}
              disabled={creatingCustom}
              className="bg-blue-600 hover:bg-blue-700 text-white"
            >
              {creatingCustom ? (
                <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Creating...</>
              ) : "Create Custom Plan"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Feature Flags Dialog */}
      <Dialog open={showFeatureFlags} onOpenChange={setShowFeatureFlags}>
        <DialogContent className="bg-[#0d0d14] border-gray-700 text-white max-w-2xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-white flex items-center gap-2">
              <Settings2 className="h-5 w-5 text-blue-400" />
              Manage Features: {selectedPlanForFeatures?.name}
            </DialogTitle>
          </DialogHeader>

          {loadingFeatures ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="h-5 w-5 animate-spin text-blue-500" />
              <span className="ml-2 text-gray-400">Loading features...</span>
            </div>
          ) : (
            <div className="space-y-4">
              <p className="text-sm text-gray-400">
                Select which features are included in this subscription plan.
              </p>

              <div className="space-y-2">
                <h4 className="text-sm font-medium text-gray-300">Enabled Features</h4>
                {planFeatureFlags.length === 0 ? (
                  <p className="text-sm text-gray-500 italic">No features enabled for this plan yet.</p>
                ) : (
                  <div className="space-y-2 max-h-64 overflow-y-auto">
                    {planFeatureFlags.map((flag) => (
                      <div key={flag.feature_key} className="flex items-center justify-between bg-gray-800/50 rounded-lg p-3">
                        <div>
                          <p className="font-medium text-white">{flag.feature_name}</p>
                          <p className="text-xs text-gray-500">{flag.feature_key}</p>
                        </div>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => togglePlanFeature(flag.feature_key, flag.is_enabled)}
                          className="text-red-400 hover:text-red-300 hover:bg-red-500/10"
                        >
                          <X className="h-4 w-4" />
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="space-y-2">
                <h4 className="text-sm font-medium text-gray-300">Add Features</h4>
                {availableFlags.filter((f) => !planFeatureFlags.some((pf) => pf.feature_key === f.feature_key)).length === 0 ? (
                  <p className="text-sm text-gray-500 italic">All available features are already enabled.</p>
                ) : (
                  <Select onValueChange={(value) => {
                    const flag = availableFlags.find((f) => f.id === value);
                    if (flag) addFeatureToPlan(flag.id, flag.feature_key, flag.feature_name);
                  }}>
                    <SelectTrigger className="bg-gray-800 border-gray-600 text-white">
                      <SelectValue placeholder="Select a feature to add..." />
                    </SelectTrigger>
                    <SelectContent className="bg-gray-800 border-gray-700 text-white max-h-48 overflow-y-auto">
                      {availableFlags
                        .filter((f) => !planFeatureFlags.some((pf) => pf.feature_key === f.feature_key))
                        .map((flag) => (
                          <SelectItem key={flag.id} value={flag.id} className="text-white focus:bg-gray-700 focus:text-white">
                            {flag.feature_name} ({flag.feature_key})
                          </SelectItem>
                        ))}
                    </SelectContent>
                  </Select>
                )}
              </div>
            </div>
          )}

          <DialogFooter>
            <Button variant="outline" onClick={() => setShowFeatureFlags(false)} className="bg-transparent border-gray-700 text-gray-300 hover:bg-gray-800 hover:text-white">
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
