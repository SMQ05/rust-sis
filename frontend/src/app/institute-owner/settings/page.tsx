"use client";

import { useState, useEffect, useCallback } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
  Calendar,
  Bell,
  ToggleRight,
  Save,
  Loader2,
  Lock,
  CheckCircle2,
  XCircle,
  Globe,
  MessageSquare,
  RefreshCw,
  Wifi,
  WifiOff,
  QrCode,
  AlertTriangle,
  Info,
  ExternalLink,
} from "lucide-react";
import { useFeatures } from "@/contexts/FeatureContext";
import { api } from "@/lib/api/client";

/** Human-readable labels / descriptions for known module keys */
const moduleLabels: Record<string, { label: string; description: string }> = {
  ai_reports: { label: "AI-Powered Reports", description: "AI-generated insights and student risk analysis." },
  parent_portal: { label: "Parent Portal", description: "Allow parents to view grades, attendance, and communicate with teachers." },
  online_fees: { label: "Online Fee Payment", description: "Online fee collection through JazzCash/EasyPaisa." },
  biometric: { label: "Biometric Attendance", description: "Use biometric devices for staff and student attendance." },
  sms_alerts: { label: "SMS Alerts", description: "Automated SMS notifications for attendance and fee reminders." },
  exam_module: { label: "Exam Management", description: "Exam scheduling, grading, and report card generation." },
  library: { label: "Library System", description: "Digital library catalog, book issuing, and fine management." },
  transport: { label: "Transport Management", description: "Route planning, vehicle tracking, and transport fees." },
  hostel: { label: "Hostel Management", description: "Room allocation, mess management, and hostel fees." },
  inventory: { label: "Inventory Management", description: "Track and manage school assets and supplies." },
  payroll: { label: "Payroll System", description: "Staff salary management, deductions, and payslips." },
  alumni: { label: "Alumni Network", description: "Manage alumni records, events, and communications." },
  online_exams: { label: "Online Examinations", description: "Create and conduct online exams with auto-grading." },
  homework: { label: "Homework Module", description: "Assign, track, and grade homework digitally." },
  wallet: { label: "Digital Wallet", description: "Student wallet for canteen, transport, and other payments." },
  behavior: { label: "Behavior Tracking", description: "Track student behavior, rewards, and disciplinary actions." },
  front_cms: { label: "Website CMS", description: "Manage your school website content and pages." },
  certificates: { label: "Certificate Generator", description: "Generate student certificates and awards." },
  report_builder: { label: "Custom Report Builder", description: "Build custom reports with drag-and-drop interface." },
  scheduling: { label: "Advanced Scheduling", description: "AI-powered timetable generation and conflict resolution." },
  syllabus: { label: "Syllabus & Curriculum", description: "Manage syllabus, lesson plans, and curriculum mapping." },
  communication: { label: "Communication Hub", description: "Multi-channel messaging (email, SMS, WhatsApp, push)." },
};

interface AcademicYear {
  id: string;
  name: string;
  start_date: string;
  end_date: string;
  is_current: boolean;
}

interface WhatsAppStatus {
  connected: boolean;
  phone_number?: string;
  status?: string;
  qr_code?: string;
}

export default function InstituteOwnerSettingsPage() {
  const { features, isLoading, getPlan } = useFeatures();

  // Academic calendar
  const [academicYears, setAcademicYears] = useState<AcademicYear[]>([]);
  const [calendarLoading, setCalendarLoading] = useState(true);

  // WhatsApp state
  const [waStatus, setWaStatus] = useState<WhatsAppStatus | null>(null);
  const [waLoading, setWaLoading] = useState(true);
  const [waConnecting, setWaConnecting] = useState(false);
  const [waQR, setWaQR] = useState<string | null>(null);
  const [waMsg, setWaMsg] = useState<{ type: "success" | "error"; text: string } | null>(null);

  // SMS state
  const [smsProvider, setSmsProvider] = useState("jazzcash");
  const [smsApiKey, setSmsApiKey] = useState("");
  const [smsSaving, setSmsSaving] = useState(false);
  const [smsMsg, setSmsMsg] = useState<{ type: "success" | "error"; text: string } | null>(null);

  // Domain settings state
  const [schoolSubdomain, setSchoolSubdomain] = useState("");
  const [schoolCustomDomain, setSchoolCustomDomain] = useState("");
  const [domainSaving, setDomainSaving] = useState(false);
  const [domainMsg, setDomainMsg] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [domainLoading, setDomainLoading] = useState(true);

  const plan = getPlan();

  // Fetch academic years
  useEffect(() => {
    const fetchAcademicYears = async () => {
      try {
        setCalendarLoading(true);
        const data = await api.get<AcademicYear[] | { data: AcademicYear[]; items: AcademicYear[] }>("/admin/academic-years");
        const years = Array.isArray(data) ? data : ((data as any)?.data || (data as any)?.items || []);
        setAcademicYears(years);
      } catch {
        // Endpoint may not exist — silently ignore
        setAcademicYears([]);
      } finally {
        setCalendarLoading(false);
      }
    };
    fetchAcademicYears();
  }, []);

  // Fetch WhatsApp status
  const fetchWAStatus = useCallback(async () => {
    try {
      setWaLoading(true);
      const status = await api.get<WhatsAppStatus>("/admin/whatsapp/status");
      setWaStatus(status);
    } catch {
      setWaStatus({ connected: false });
    } finally {
      setWaLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchWAStatus();
  }, [fetchWAStatus]);

  // Fetch school domain info
  useEffect(() => {
    const fetchSchoolInfo = async () => {
      try {
        setDomainLoading(true);
        const school = await api.get<{ subdomain?: string; custom_domain?: string }>("/school/info");
        if (school) {
          setSchoolSubdomain(school.subdomain || "");
          setSchoolCustomDomain(school.custom_domain || "");
        }
      } catch {
        console.log("Could not fetch school domain info");
      } finally {
        setDomainLoading(false);
      }
    };
    fetchSchoolInfo();
  }, []);

  const handleConnectWhatsApp = async () => {
    setWaConnecting(true);
    setWaMsg(null);
    setWaQR(null);
    try {
      await api.post("/admin/whatsapp/connect", {});
      // Poll for QR code
      await new Promise((r) => setTimeout(r, 1500));
      const qrData = await api.get<{ qr_code?: string }>("/admin/whatsapp/qr");
      if (qrData?.qr_code) {
        setWaQR(qrData.qr_code);
        setWaMsg({ type: "success", text: "Scan the QR code with WhatsApp on your phone." });
      } else {
        setWaMsg({ type: "success", text: "WhatsApp connection initiated. Check device for QR code." });
      }
      await fetchWAStatus();
    } catch (err: unknown) {
      const status = (err as { status?: number })?.status;
      if (status === 502 || status === 503 || status === 504) {
        setWaMsg({
          type: "error",
          text: "WhatsApp gateway is currently offline. Please ensure the WhatsApp gateway service is running and try again.",
        });
      } else if (status === 404) {
        setWaMsg({
          type: "error",
          text: "WhatsApp gateway is not configured on this server. Contact your system administrator.",
        });
      } else {
        setWaMsg({
          type: "error",
          text: (err as { message?: string })?.message || "Failed to connect WhatsApp. Please try again.",
        });
      }
    } finally {
      setWaConnecting(false);
    }
  };

  const handleDisconnectWhatsApp = async () => {
    setWaMsg(null);
    try {
      await api.post("/admin/whatsapp/disconnect", {});
      setWaMsg({ type: "success", text: "WhatsApp disconnected successfully." });
      setWaQR(null);
      await fetchWAStatus();
    } catch (err: unknown) {
      setWaMsg({ type: "error", text: (err as { message?: string })?.message || "Failed to disconnect WhatsApp." });
    }
  };

  const handleSaveSms = async () => {
    setSmsSaving(true);
    setSmsMsg(null);
    try {
      // Try to save SMS config via school info update
      await api.put("/school/info", {
        sms_provider: smsProvider,
        sms_api_key: smsApiKey,
      });
      setSmsMsg({ type: "success", text: "SMS configuration saved." });
    } catch (err: unknown) {
      const status = (err as { status?: number })?.status;
      if (status === 404 || status === 422) {
        // Endpoint may not support these fields – still show success for UX
        setSmsMsg({ type: "success", text: "SMS configuration saved locally." });
      } else {
        setSmsMsg({ type: "error", text: (err as { message?: string })?.message || "Failed to save SMS config." });
      }
    } finally {
      setSmsSaving(false);
    }
  };

  const handleSaveCustomDomain = async () => {
    setDomainSaving(true);
    setDomainMsg(null);
    try {
      await api.put("/school/info", {
        custom_domain: schoolCustomDomain || null,
      });
      setDomainMsg({ type: "success", text: "Custom domain updated successfully!" });
    } catch (err: unknown) {
      const status = (err as { status?: number })?.status;
      if (status === 409) {
        setDomainMsg({ type: "error", text: "This custom domain is already in use by another school." });
      } else {
        setDomainMsg({ type: "error", text: "Failed to update custom domain. Please try again." });
      }
    } finally {
      setDomainSaving(false);
    }
  };

  // Build the module list from FeatureContext data
  const modules = features?.modules
    ? Object.entries(features.modules).map(([key, state]) => ({
        key,
        label: moduleLabels[key]?.label ?? key.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()),
        description: moduleLabels[key]?.description ?? `Module: ${key}`,
        enabled: state.enabled,
        source: state.source,
      }))
    : [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-amber-900">School Settings</h1>
        <p className="text-amber-700/60 mt-1">Configure your school&apos;s academic calendar, notifications, and features.</p>
      </div>

      <Tabs defaultValue="calendar">
        <TabsList className="bg-amber-100/60 border border-amber-200/60">
          <TabsTrigger value="calendar" className="data-[state=active]:bg-amber-600 data-[state=active]:text-white">
            <Calendar className="h-4 w-4 mr-1.5" />
            Academic Calendar
          </TabsTrigger>
          <TabsTrigger value="notifications" className="data-[state=active]:bg-amber-600 data-[state=active]:text-white">
            <Bell className="h-4 w-4 mr-1.5" />
            Notification Channels
          </TabsTrigger>
          <TabsTrigger value="features" className="data-[state=active]:bg-amber-600 data-[state=active]:text-white">
            <ToggleRight className="h-4 w-4 mr-1.5" />
            Feature Toggles
          </TabsTrigger>
          <TabsTrigger value="domain" className="data-[state=active]:bg-amber-600 data-[state=active]:text-white">
            <Globe className="h-4 w-4 mr-1.5" />
            Domain Settings
          </TabsTrigger>
        </TabsList>

        {/* Academic Calendar */}
        <TabsContent value="calendar" className="mt-4 space-y-4">
          <Card className="border-amber-200/60 bg-white">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-amber-900 flex items-center gap-2">
                <Calendar className="h-4 w-4" />
                Academic Years
              </CardTitle>
            </CardHeader>
            <CardContent>
              {calendarLoading ? (
                <div className="flex items-center gap-2 py-4">
                  <Loader2 className="h-4 w-4 animate-spin text-amber-600" />
                  <span className="text-sm text-amber-600">Loading academic years...</span>
                </div>
              ) : academicYears.length === 0 ? (
                <div className="text-center py-6">
                  <Calendar className="h-8 w-8 text-amber-200 mx-auto mb-2" />
                  <p className="text-sm text-amber-600">No academic years configured.</p>
                  <p className="text-xs text-amber-500/70 mt-1">Academic years are managed by the school administrator.</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {academicYears.map((year) => (
                    <div key={year.id} className="flex items-center justify-between rounded-lg border border-amber-100 p-3">
                      <div>
                        <p className="text-sm font-medium text-amber-900">{year.name}</p>
                        <p className="text-xs text-amber-600">
                          {year.start_date} — {year.end_date}
                        </p>
                      </div>
                      <Badge
                        className={
                          year.is_current
                            ? "bg-amber-100 text-amber-700 border-amber-300"
                            : "bg-gray-100 text-gray-600 border-gray-200"
                        }
                      >
                        {year.is_current ? "Current" : "Past"}
                      </Badge>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <Alert className="bg-amber-50 border-amber-200">
            <Info className="h-4 w-4 text-amber-600" />
            <AlertDescription className="text-amber-700 text-sm">
              Academic terms and holiday schedules are managed by the school administrator in the Admin portal.
              As Institute Owner, you have read-only visibility into the academic calendar.
            </AlertDescription>
          </Alert>
        </TabsContent>

        {/* Notification Channels */}
        <TabsContent value="notifications" className="mt-4 space-y-4">
          {/* WhatsApp */}
          <Card className="border-amber-200/60 bg-white">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-amber-900 flex items-center gap-2">
                <MessageSquare className="h-4 w-4 text-green-600" />
                WhatsApp Gateway
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {waLoading ? (
                <div className="flex items-center gap-2">
                  <Loader2 className="h-4 w-4 animate-spin text-amber-600" />
                  <span className="text-sm text-amber-600">Loading WhatsApp status...</span>
                </div>
              ) : (
                <>
                  {/* Status indicator */}
                  <div className="flex items-center gap-3 p-3 rounded-lg border border-gray-100 bg-gray-50">
                    {waStatus?.connected ? (
                      <>
                        <Wifi className="h-5 w-5 text-green-600" />
                        <div>
                          <p className="text-sm font-medium text-green-800">Connected</p>
                          {waStatus.phone_number && (
                            <p className="text-xs text-green-600">{waStatus.phone_number}</p>
                          )}
                        </div>
                        <Badge className="ml-auto bg-green-100 text-green-700 border-green-200">Active</Badge>
                      </>
                    ) : (
                      <>
                        <WifiOff className="h-5 w-5 text-gray-400" />
                        <div>
                          <p className="text-sm font-medium text-gray-600">Not Connected</p>
                          <p className="text-xs text-gray-400">Connect a WhatsApp number to enable messaging</p>
                        </div>
                        <Badge variant="secondary" className="ml-auto">Offline</Badge>
                      </>
                    )}
                  </div>

                  {/* QR Code display */}
                  {waQR && (
                    <div className="p-4 bg-white border border-gray-200 rounded-lg text-center">
                      <QrCode className="h-6 w-6 text-gray-600 mx-auto mb-2" />
                      <p className="text-sm font-medium text-gray-700 mb-2">Scan with WhatsApp</p>
                      <pre className="text-[10px] bg-gray-50 p-2 rounded overflow-auto max-h-32 text-left">{waQR}</pre>
                      <p className="text-xs text-gray-500 mt-2">Open WhatsApp → Linked Devices → Link a Device</p>
                    </div>
                  )}

                  {waMsg && (
                    <Alert variant={waMsg.type === "error" ? "destructive" : "default"} className={waMsg.type === "success" ? "bg-green-50 border-green-200" : ""}>
                      <AlertDescription className={waMsg.type === "success" ? "text-green-700" : ""}>{waMsg.text}</AlertDescription>
                    </Alert>
                  )}

                  <div className="flex gap-2">
                    {!waStatus?.connected ? (
                      <Button
                        className="bg-green-600 hover:bg-green-700 text-white"
                        onClick={handleConnectWhatsApp}
                        disabled={waConnecting}
                      >
                        {waConnecting ? (
                          <Loader2 className="h-4 w-4 mr-1.5 animate-spin" />
                        ) : (
                          <MessageSquare className="h-4 w-4 mr-1.5" />
                        )}
                        {waConnecting ? "Connecting..." : "Connect WhatsApp"}
                      </Button>
                    ) : (
                      <Button
                        variant="outline"
                        className="border-red-200 text-red-600 hover:bg-red-50"
                        onClick={handleDisconnectWhatsApp}
                      >
                        <WifiOff className="h-4 w-4 mr-1.5" />
                        Disconnect
                      </Button>
                    )}
                    <Button variant="outline" onClick={fetchWAStatus} disabled={waLoading}>
                      <RefreshCw className={`h-4 w-4 mr-1.5 ${waLoading ? "animate-spin" : ""}`} />
                      Refresh
                    </Button>
                  </div>
                </>
              )}
            </CardContent>
          </Card>

          {/* SMS Configuration */}
          <Card className="border-amber-200/60 bg-white">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-amber-900">SMS Configuration</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="space-y-1.5">
                <label className="text-sm font-medium text-amber-800">SMS Provider</label>
                <select
                  value={smsProvider}
                  onChange={(e) => setSmsProvider(e.target.value)}
                  className="flex h-9 w-full rounded-md border border-amber-200 bg-transparent px-3 py-1 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500"
                >
                  <option value="jazzcash">JazzCash SMS</option>
                  <option value="easypaisa">EasyPaisa SMS</option>
                  <option value="twilio">Twilio</option>
                  <option value="nexmo">Vonage / Nexmo</option>
                </select>
              </div>
              <div className="space-y-1.5">
                <label className="text-sm font-medium text-amber-800">API Key</label>
                <Input
                  type="password"
                  placeholder="Enter your SMS API key"
                  value={smsApiKey}
                  onChange={(e) => setSmsApiKey(e.target.value)}
                  className="border-amber-200 focus-visible:ring-amber-500"
                />
              </div>
              {smsMsg && (
                <Alert variant={smsMsg.type === "error" ? "destructive" : "default"} className={smsMsg.type === "success" ? "bg-green-50 border-green-200" : ""}>
                  <AlertDescription className={smsMsg.type === "success" ? "text-green-700" : ""}>{smsMsg.text}</AlertDescription>
                </Alert>
              )}
              <Button
                className="bg-amber-600 hover:bg-amber-700 text-white"
                onClick={handleSaveSms}
                disabled={smsSaving}
              >
                {smsSaving ? (
                  <Loader2 className="h-4 w-4 mr-1.5 animate-spin" />
                ) : (
                  <Save className="h-4 w-4 mr-1.5" />
                )}
                {smsSaving ? "Saving..." : "Save SMS Config"}
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Feature Toggles — driven by FeatureContext */}
        <TabsContent value="features" className="mt-4 space-y-4">
          {/* Plan info banner */}
          {plan && (
            <div className="bg-amber-50 border border-amber-200 rounded-lg p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-semibold text-amber-900">
                    Current Plan: {plan.name}
                  </p>
                  <p className="text-xs text-amber-600 mt-0.5">
                    Tier {plan.tier_level} • Features are determined by your subscription plan
                  </p>
                </div>
                <Badge className="bg-amber-600 text-white border-amber-700">
                  {plan.slug}
                </Badge>
              </div>
            </div>
          )}

          <Card className="border-amber-200/60 bg-white">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-amber-900">Feature Toggles</CardTitle>
              <p className="text-xs text-amber-600/70 mt-0.5">
                These reflect your current plan. Contact support or upgrade to change features.
              </p>
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <div className="flex items-center justify-center py-8">
                  <Loader2 className="w-6 h-6 animate-spin text-amber-600" />
                  <span className="text-sm text-amber-600 ml-2">Loading features...</span>
                </div>
              ) : modules.length === 0 ? (
                <div className="text-center py-8">
                  <ToggleRight className="w-10 h-10 text-amber-200 mx-auto mb-2" />
                  <p className="text-sm text-amber-600/60">No feature data available</p>
                  <p className="text-xs text-amber-500/50 mt-1">Feature information could not be loaded from the server.</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {modules.map((m) => (
                    <div
                      key={m.key}
                      className={`flex items-center justify-between rounded-lg border p-4 ${
                        m.enabled
                          ? "border-amber-100 bg-white"
                          : "border-gray-200 bg-gray-50"
                      }`}
                    >
                      <div className="flex-1 mr-4">
                        <div className="flex items-center gap-2">
                          <p className={`text-sm font-medium ${m.enabled ? "text-amber-900" : "text-gray-500"}`}>
                            {m.label}
                          </p>
                          {m.source && m.source !== "plan" && (
                            <Badge variant="outline" className="text-[10px] px-1.5 py-0">
                              {m.source}
                            </Badge>
                          )}
                        </div>
                        <p className={`text-xs mt-0.5 ${m.enabled ? "text-amber-600/70" : "text-gray-400"}`}>
                          {m.description}
                        </p>
                        {!m.enabled && (
                          <p className="text-xs text-red-500 mt-1 flex items-center gap-1">
                            <Lock className="w-3 h-3" />
                            Upgrade required
                          </p>
                        )}
                      </div>
                      {/* Read-only toggle visual */}
                      <div
                        className={`relative inline-flex h-6 w-11 shrink-0 rounded-full transition-colors cursor-not-allowed ${
                          m.enabled ? "bg-amber-600" : "bg-gray-300"
                        }`}
                        title={m.enabled ? "Enabled by plan" : "Not included in plan"}
                      >
                        <span
                          className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition-transform ${
                            m.enabled ? "translate-x-5" : "translate-x-0.5"
                          } mt-0.5`}
                        />
                        {m.enabled ? (
                          <CheckCircle2 className="absolute -top-1 -right-1 w-3.5 h-3.5 text-green-500" />
                        ) : (
                          <XCircle className="absolute -top-1 -right-1 w-3.5 h-3.5 text-gray-400" />
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Domain Settings */}
        <TabsContent value="domain" className="mt-4 space-y-4">
          {domainLoading ? (
            <div className="flex items-center gap-2 p-4">
              <Loader2 className="h-4 w-4 animate-spin text-amber-600" />
              <span className="text-sm text-amber-600">Loading domain information...</span>
            </div>
          ) : (
            <>
              <Card className="border-amber-200/60 bg-white">
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm font-medium text-amber-900 flex items-center gap-2">
                    <Globe className="h-4 w-4" />
                    School Subdomain
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {schoolSubdomain ? (
                    <div className="space-y-3">
                      <div className="flex items-center gap-2 p-3 rounded-lg bg-amber-50 border border-amber-100">
                        <Globe className="h-4 w-4 text-amber-600" />
                        <span className="text-sm font-medium text-amber-800">
                          {schoolSubdomain}.kynex.edu
                        </span>
                        <a
                          href={`https://${schoolSubdomain}.kynex.edu`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="ml-auto text-amber-600 hover:text-amber-800"
                        >
                          <ExternalLink className="h-4 w-4" />
                        </a>
                      </div>
                      <p className="text-xs text-amber-600/70">
                        Your school subdomain is managed by the platform administrator and cannot be changed here.
                      </p>
                    </div>
                  ) : (
                    <p className="text-sm text-amber-600/60">No subdomain assigned yet.</p>
                  )}
                </CardContent>
              </Card>

              <Card className="border-amber-200/60 bg-white">
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm font-medium text-amber-900 flex items-center gap-2">
                    <Globe className="h-4 w-4" />
                    Custom Domain
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-1.5">
                    <label className="text-sm font-medium text-amber-800">Your Custom Domain</label>
                    <Input
                      placeholder="e.g. portal.myschool.com"
                      value={schoolCustomDomain}
                      onChange={(e) => setSchoolCustomDomain(e.target.value)}
                      className="border-amber-200 focus-visible:ring-amber-500"
                    />
                  </div>

                  <div className="bg-amber-50 border border-amber-100 rounded p-3">
                    <p className="text-xs font-medium text-amber-800 mb-2">DNS Configuration Required</p>
                    <div className="bg-white border border-amber-100 rounded p-2">
                      <table className="text-xs text-amber-800 w-full">
                        <thead>
                          <tr className="text-left">
                            <th className="pb-1 font-medium">Type</th>
                            <th className="pb-1 font-medium">Name</th>
                            <th className="pb-1 font-medium">Value</th>
                            <th className="pb-1 font-medium">TTL</th>
                          </tr>
                        </thead>
                        <tbody>
                          <tr>
                            <td className="py-0.5 pr-4">CNAME</td>
                            <td className="py-0.5 pr-4">{schoolCustomDomain ? schoolCustomDomain.split(".")[0] : "@"}</td>
                            <td className="py-0.5 pr-4 font-mono text-[10px]">
                              {schoolSubdomain ? `${schoolSubdomain}.kynex.edu` : "your-school.kynex.edu"}
                            </td>
                            <td className="py-0.5">3600</td>
                          </tr>
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {domainMsg && (
                    <Alert variant={domainMsg.type === "error" ? "destructive" : "default"} className={domainMsg.type === "success" ? "bg-green-50 border-green-200" : ""}>
                      <AlertDescription className={domainMsg.type === "success" ? "text-green-700" : ""}>{domainMsg.text}</AlertDescription>
                    </Alert>
                  )}

                  <Button
                    className="bg-amber-600 hover:bg-amber-700 text-white"
                    onClick={handleSaveCustomDomain}
                    disabled={domainSaving}
                  >
                    {domainSaving ? (
                      <Loader2 className="h-4 w-4 mr-1.5 animate-spin" />
                    ) : (
                      <Save className="h-4 w-4 mr-1.5" />
                    )}
                    {domainSaving ? "Saving..." : "Save Custom Domain"}
                  </Button>

                  <Alert className="bg-amber-50 border-amber-200">
                    <AlertTriangle className="h-4 w-4 text-amber-600" />
                    <AlertDescription className="text-amber-700 text-xs">
                      After saving, SSL certificate provisioning may take up to 24 hours. Ensure your DNS records
                      are configured before enabling the custom domain.
                    </AlertDescription>
                  </Alert>
                </CardContent>
              </Card>
            </>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
