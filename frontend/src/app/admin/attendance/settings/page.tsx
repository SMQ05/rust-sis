"use client";

import { useEffect, useState } from "react";
import {
  Settings,
  MessageSquare,
  Smartphone,
  Clock,
  Save,
  RefreshCw,
  AlertTriangle,
  CheckCircle2,
  Info,
  Eye,
  EyeOff,
  ExternalLink,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Badge } from "@/components/ui/badge";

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
  return res.json();
}

interface AttendanceSettings {
  id: string;
  attendance_mode: string;
  late_threshold_minutes: number;
  school_start_time: string;
  sms_enabled: boolean;
  whatsapp_enabled: boolean;
  sms_provider: string | null;
  sms_api_key: string | null;
  sms_api_url: string | null;
  sms_sender_id: string | null;
  whatsapp_provider: string | null;
  whatsapp_api_key: string | null;
  whatsapp_api_url: string | null;
  whatsapp_instance: string | null;
  staff_report_day: number;
  staff_report_enabled: boolean;
}

// ─── Plan badge helpers ───────────────────────────────────────────────────────
function PlanBadge({ plan }: { plan: "basic" | "payg" }) {
  if (plan === "basic") {
    return (
      <Badge variant="outline" className="text-xs font-normal border-blue-300 text-blue-700 bg-blue-50">
        Basic Plan
      </Badge>
    );
  }
  return (
    <Badge variant="outline" className="text-xs font-normal border-purple-300 text-purple-700 bg-purple-50">
      Pay-as-you-go
    </Badge>
  );
}

export default function AttendanceSettingsPage() {
  const [settings, setSettings] = useState<Partial<AttendanceSettings>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [showSmsKey, setShowSmsKey] = useState(false);
  const [showWaKey, setShowWaKey] = useState(false);

  useEffect(() => {
    fetchSettings();
  }, []);

  async function fetchSettings() {
    setLoading(true);
    try {
      const res = await apiFetch("/attendance/settings");
      setSettings(res.data || {});
    } catch {
      setError("Failed to load settings");
    } finally {
      setLoading(false);
    }
  }

  async function saveSettings() {
    setSaving(true);
    setError(null);
    setSuccess(null);
    try {
      const res = await apiFetch("/attendance/settings", {
        method: "PUT",
        body: JSON.stringify(settings),
      });
      setSettings(res.data);
      setSuccess("Settings saved successfully.");
      setTimeout(() => setSuccess(null), 4000);
    } catch {
      setError("Failed to save settings.");
    } finally {
      setSaving(false);
    }
  }

  function update(patch: Partial<AttendanceSettings>) {
    setSettings((prev) => ({ ...prev, ...patch }));
  }

  // Derived: which SMS provider is selected
  const smsProvider = settings.sms_provider || "smsgate";
  const waProvider = settings.whatsapp_provider || "evolution";

  if (loading) {
    return (
      <div className="p-8 flex justify-center">
        <RefreshCw className="h-8 w-8 animate-spin text-blue-600" />
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6 max-w-3xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Attendance Settings</h1>
          <p className="text-sm text-gray-500 mt-1">
            Configure late threshold, notification channels, and monthly reports.
          </p>
        </div>
        <Button onClick={saveSettings} disabled={saving} className="gap-2">
          {saving ? <RefreshCw className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          Save Settings
        </Button>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertTriangle className="h-4 w-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
      {success && (
        <Alert className="border-green-200 bg-green-50">
          <CheckCircle2 className="h-4 w-4 text-green-600" />
          <AlertDescription className="text-green-800">{success}</AlertDescription>
        </Alert>
      )}

      {/* ── Timing ───────────────────────────────────────────────────────────── */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Clock className="h-5 w-5 text-blue-600" />
            School Timing &amp; Late Policy
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <div className="space-y-2">
              <Label htmlFor="start_time">School Start Time</Label>
              <Input
                id="start_time"
                type="time"
                value={settings.school_start_time || "08:00"}
                onChange={(e) => update({ school_start_time: e.target.value })}
              />
              <p className="text-xs text-gray-500">
                Students arriving on or before this time are marked Present.
              </p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="late_threshold">Late Threshold (minutes)</Label>
              <Input
                id="late_threshold"
                type="number"
                min={1}
                max={120}
                value={settings.late_threshold_minutes ?? 30}
                onChange={(e) =>
                  update({ late_threshold_minutes: parseInt(e.target.value) || 30 })
                }
              />
              <p className="text-xs text-gray-500">
                Students punching more than this many minutes late receive an Absent
                notification (Device mode only).
              </p>
            </div>
          </div>

          <Alert className="border-blue-100 bg-blue-50">
            <Info className="h-4 w-4 text-blue-600" />
            <AlertDescription className="text-blue-800 text-xs">
              Example: Start = 08:00 · Threshold = 30 min → Punch after 08:30 triggers absent
              notification. Punch between 08:01–08:30 is marked <strong>Late</strong> (no
              notification).
            </AlertDescription>
          </Alert>
        </CardContent>
      </Card>

      {/* ── SMS ──────────────────────────────────────────────────────────────── */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Smartphone className="h-5 w-5 text-green-600" />
            SMS Notifications
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="flex items-center justify-between">
            <div>
              <Label className="text-sm font-medium">Enable SMS Notifications</Label>
              <p className="text-xs text-gray-500 mt-0.5">
                Send absence SMS to parents. Works as primary channel or alongside WhatsApp.
              </p>
            </div>
            <Switch
              checked={settings.sms_enabled ?? false}
              onCheckedChange={(v) => update({ sms_enabled: v })}
            />
          </div>

          {settings.sms_enabled && (
            <>
              <Separator />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Provider */}
                <div className="space-y-2">
                  <Label>SMS Provider</Label>
                  <Select
                    value={smsProvider}
                    onValueChange={(v) => update({ sms_provider: v })}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="smsgate">
                        <span className="flex items-center gap-2">
                          SMS-Gate.app
                          <Badge variant="outline" className="text-xs border-blue-300 text-blue-700 bg-blue-50">Basic</Badge>
                        </span>
                      </SelectItem>
                      <SelectItem value="twilio">Twilio</SelectItem>
                      <SelectItem value="custom">Custom HTTP Gateway</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {/* Sender ID — only relevant for Twilio / custom */}
                {smsProvider !== "smsgate" && (
                  <div className="space-y-2">
                    <Label>Sender ID / From Number</Label>
                    <Input
                      placeholder={smsProvider === "twilio" ? "+15005550006" : "SCHOOL"}
                      value={settings.sms_sender_id || ""}
                      onChange={(e) => update({ sms_sender_id: e.target.value })}
                    />
                  </div>
                )}

                {/* API Key / credentials */}
                <div className="space-y-2 sm:col-span-2">
                  <Label>
                    {smsProvider === "smsgate"
                      ? "Credentials (username:password)"
                      : smsProvider === "twilio"
                      ? "Credentials (ACCOUNT_SID:AUTH_TOKEN)"
                      : "API Key"}
                  </Label>
                  <div className="relative">
                    <Input
                      type={showSmsKey ? "text" : "password"}
                      placeholder={
                        smsProvider === "smsgate"
                          ? "your_username:your_password"
                          : smsProvider === "twilio"
                          ? "ACxxxxxxxxxxxxxxxx:your_auth_token"
                          : "API Key"
                      }
                      value={settings.sms_api_key || ""}
                      onChange={(e) => update({ sms_api_key: e.target.value })}
                      className="pr-10"
                    />
                    <button
                      type="button"
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                      onClick={() => setShowSmsKey(!showSmsKey)}
                    >
                      {showSmsKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                  <p className="text-xs text-gray-500">
                    {smsProvider === "smsgate"
                      ? "Enter your SMS-Gate.app username and password separated by a colon."
                      : smsProvider === "twilio"
                      ? "Found in the Twilio Console dashboard."
                      : "API key for your custom gateway."}
                  </p>
                </div>

                {/* API URL override — for smsgate (self-hosted) or custom */}
                {smsProvider !== "twilio" && (
                  <div className="space-y-2 sm:col-span-2">
                    <Label>API URL {smsProvider === "smsgate" && <span className="text-gray-400 font-normal">(optional — leave blank for sms-gate.app cloud)</span>}</Label>
                    <Input
                      placeholder={
                        smsProvider === "smsgate"
                          ? "https://api.sms-gate.app/3rdparty/v1/message"
                          : "https://your-gateway.com/send"
                      }
                      value={settings.sms_api_url || ""}
                      onChange={(e) => update({ sms_api_url: e.target.value })}
                    />
                  </div>
                )}
              </div>

              {/* Provider-specific help */}
              {smsProvider === "smsgate" && (
                <Alert className="border-green-100 bg-green-50">
                  <Info className="h-4 w-4 text-green-600" />
                  <AlertDescription className="text-green-800 text-xs">
                    <strong>SMS-Gate.app</strong> — Install the free Android app on a phone
                    with an active SIM, register at{" "}
                    <a
                      href="https://sms-gate.app"
                      target="_blank"
                      rel="noreferrer"
                      className="underline inline-flex items-center gap-0.5"
                    >
                      sms-gate.app <ExternalLink className="h-3 w-3" />
                    </a>
                    , then copy your username &amp; password here.
                    Your phone sends the messages — included in Basic Plan.
                    Messages are staggered <strong>10–40 seconds apart</strong> to avoid
                    carrier throttling.
                  </AlertDescription>
                </Alert>
              )}
              {smsProvider === "twilio" && (
                <Alert className="border-blue-100 bg-blue-50">
                  <Info className="h-4 w-4 text-blue-600" />
                  <AlertDescription className="text-blue-800 text-xs">
                    <strong>Twilio</strong> — Get credentials from{" "}
                    <a
                      href="https://console.twilio.com"
                      target="_blank"
                      rel="noreferrer"
                      className="underline inline-flex items-center gap-0.5"
                    >
                      console.twilio.com <ExternalLink className="h-3 w-3" />
                    </a>
                    . Use a Twilio phone number or messaging service as the Sender ID.
                  </AlertDescription>
                </Alert>
              )}
            </>
          )}
        </CardContent>
      </Card>

      {/* ── WhatsApp ─────────────────────────────────────────────────────────── */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <MessageSquare className="h-5 w-5 text-green-500" />
            WhatsApp Notifications
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="flex items-center justify-between">
            <div>
              <Label className="text-sm font-medium">Enable WhatsApp Notifications</Label>
              <p className="text-xs text-gray-500 mt-0.5">
                Send absence notifications via WhatsApp. Preferred over SMS when available.
              </p>
            </div>
            <Switch
              checked={settings.whatsapp_enabled ?? false}
              onCheckedChange={(v) => update({ whatsapp_enabled: v })}
            />
          </div>

          {settings.whatsapp_enabled && (
            <>
              <Separator />

              {/* Provider selector */}
              <div className="space-y-2">
                <Label>WhatsApp Provider</Label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {/* Evolution API option */}
                  <button
                    type="button"
                    onClick={() => update({ whatsapp_provider: "evolution" })}
                    className={`rounded-lg border-2 p-4 text-left transition-colors ${
                      waProvider === "evolution"
                        ? "border-green-500 bg-green-50"
                        : "border-gray-200 hover:border-gray-300"
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="font-semibold text-sm text-gray-900">Evolution API</span>
                      <PlanBadge plan="basic" />
                    </div>
                    <p className="text-xs text-gray-500">
                      Self-hosted WhatsApp gateway. Uses your own WhatsApp number — no per-message cost.
                    </p>
                  </button>

                  {/* Official Cloud API option */}
                  <button
                    type="button"
                    onClick={() => update({ whatsapp_provider: "whatsapp_official" })}
                    className={`rounded-lg border-2 p-4 text-left transition-colors ${
                      waProvider === "whatsapp_official"
                        ? "border-purple-500 bg-purple-50"
                        : "border-gray-200 hover:border-gray-300"
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="font-semibold text-sm text-gray-900">WhatsApp Business API</span>
                      <PlanBadge plan="payg" />
                    </div>
                    <p className="text-xs text-gray-500">
                      Official Meta Cloud API. Branded messages with verified business badge. Pay-per-message.
                    </p>
                  </button>
                </div>
              </div>

              <Separator />

              {/* Evolution API fields */}
              {waProvider === "evolution" && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>API Base URL</Label>
                    <Input
                      placeholder="https://your-evolution-api.com"
                      value={settings.whatsapp_api_url || ""}
                      onChange={(e) => update({ whatsapp_api_url: e.target.value })}
                    />
                    <p className="text-xs text-gray-500">
                      Your Evolution API server address (without trailing slash).
                    </p>
                  </div>
                  <div className="space-y-2">
                    <Label>Instance Name</Label>
                    <Input
                      placeholder="e.g. school_main"
                      value={settings.whatsapp_instance || ""}
                      onChange={(e) => update({ whatsapp_instance: e.target.value })}
                    />
                    <p className="text-xs text-gray-500">
                      The connected WhatsApp instance name in your Evolution server.
                    </p>
                  </div>
                  <div className="space-y-2 sm:col-span-2">
                    <Label>API Key</Label>
                    <div className="relative">
                      <Input
                        type={showWaKey ? "text" : "password"}
                        placeholder="Evolution API key (from server config)"
                        value={settings.whatsapp_api_key || ""}
                        onChange={(e) => update({ whatsapp_api_key: e.target.value })}
                        className="pr-10"
                      />
                      <button
                        type="button"
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                        onClick={() => setShowWaKey(!showWaKey)}
                      >
                        {showWaKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>

                  <div className="sm:col-span-2">
                    <Alert className="border-green-100 bg-green-50">
                      <Info className="h-4 w-4 text-green-600" />
                      <AlertDescription className="text-green-800 text-xs">
                        <strong>Evolution API</strong> — Self-host at{" "}
                        <a
                          href="https://github.com/EvolutionAPI/evolution-api"
                          target="_blank"
                          rel="noreferrer"
                          className="underline inline-flex items-center gap-0.5"
                        >
                          github.com/EvolutionAPI <ExternalLink className="h-3 w-3" />
                        </a>
                        . Connect your own WhatsApp number via QR scan. Included in the{" "}
                        <strong>Basic Plan</strong> — no per-message charges.
                        Sends with <strong>10–40 second stagger</strong> between messages.
                      </AlertDescription>
                    </Alert>
                  </div>
                </div>
              )}

              {/* WhatsApp Official Cloud API fields */}
              {waProvider === "whatsapp_official" && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-2 sm:col-span-2">
                    <Label>System User Access Token</Label>
                    <div className="relative">
                      <Input
                        type={showWaKey ? "text" : "password"}
                        placeholder="Permanent system user token from Meta Business Manager"
                        value={settings.whatsapp_api_key || ""}
                        onChange={(e) => update({ whatsapp_api_key: e.target.value })}
                        className="pr-10"
                      />
                      <button
                        type="button"
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                        onClick={() => setShowWaKey(!showWaKey)}
                      >
                        {showWaKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                    <p className="text-xs text-gray-500">
                      Generate a <em>permanent system user token</em> in Meta Business Manager
                      → System Users → Generate token with
                      <code className="bg-gray-100 px-1 rounded text-xs ml-1">whatsapp_business_messaging</code>
                      permission.
                    </p>
                  </div>
                  <div className="space-y-2 sm:col-span-2">
                    <Label>Phone Number ID</Label>
                    <Input
                      placeholder="e.g. 123456789012345"
                      value={settings.whatsapp_instance || ""}
                      onChange={(e) => update({ whatsapp_instance: e.target.value })}
                    />
                    <p className="text-xs text-gray-500">
                      Found in Meta Business Manager → WhatsApp → Phone Numbers → select your
                      number → <em>Phone Number ID</em> (not the phone number itself).
                    </p>
                  </div>

                  <div className="sm:col-span-2">
                    <Alert className="border-purple-100 bg-purple-50">
                      <Info className="h-4 w-4 text-purple-600" />
                      <AlertDescription className="text-purple-800 text-xs">
                        <strong>WhatsApp Business Cloud API (Official)</strong> — Requires a verified
                        Meta Business account and a dedicated WhatsApp Business phone number.
                        Messages appear with your <strong>verified business name &amp; branding</strong>.
                        This is a <strong>pay-as-you-go</strong> plan — you pay Meta per conversation
                        (typically $0.003–$0.06 per 24h window depending on country). See{" "}
                        <a
                          href="https://developers.facebook.com/docs/whatsapp/pricing"
                          target="_blank"
                          rel="noreferrer"
                          className="underline inline-flex items-center gap-0.5"
                        >
                          WhatsApp pricing <ExternalLink className="h-3 w-3" />
                        </a>
                        .
                      </AlertDescription>
                    </Alert>
                  </div>
                </div>
              )}

              {/* Combined channel note */}
              {settings.sms_enabled && (
                <Alert className="border-amber-100 bg-amber-50">
                  <Info className="h-4 w-4 text-amber-600" />
                  <AlertDescription className="text-amber-800 text-xs">
                    <strong>Both SMS &amp; WhatsApp are enabled.</strong> Both channels will be
                    used for every absent notification. Messages are staggered{" "}
                    <strong>10–40 seconds apart</strong> per recipient to prevent spam detection.
                  </AlertDescription>
                </Alert>
              )}
            </>
          )}
        </CardContent>
      </Card>

      {/* ── Staff Monthly Reports ─────────────────────────────────────────────── */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Settings className="h-5 w-5 text-orange-600" />
            Staff Monthly Reports
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="flex items-center justify-between">
            <div>
              <Label className="text-sm font-medium">Enable Monthly Reports</Label>
              <p className="text-xs text-gray-500 mt-0.5">
                Automatically generate and share monthly attendance summary with each staff member.
              </p>
            </div>
            <Switch
              checked={settings.staff_report_enabled ?? true}
              onCheckedChange={(v) => update({ staff_report_enabled: v })}
            />
          </div>

          {settings.staff_report_enabled && (
            <div className="space-y-2">
              <Label>Report Generation Day</Label>
              <Select
                value={String(settings.staff_report_day ?? 1)}
                onValueChange={(v) => update({ staff_report_day: parseInt(v) })}
              >
                <SelectTrigger className="w-48">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Array.from({ length: 28 }, (_, i) => i + 1).map((d) => (
                    <SelectItem key={d} value={String(d)}>
                      {d}{d === 1 ? "st" : d === 2 ? "nd" : d === 3 ? "rd" : "th"} of every month
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-xs text-gray-500">
                The previous month&apos;s report is generated on this day and becomes available for
                staff to view in their portal.
              </p>
            </div>
          )}
        </CardContent>
      </Card>

      <div className="flex justify-end pb-8">
        <Button onClick={saveSettings} disabled={saving} size="lg" className="gap-2">
          {saving ? <RefreshCw className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          Save All Settings
        </Button>
      </div>
    </div>
  );
}
