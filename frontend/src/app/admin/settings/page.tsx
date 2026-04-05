"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Settings, Bell, Shield, Mail, Save, AlertCircle, Loader2, MessageCircle, Wifi, WifiOff } from "lucide-react";
import { api } from "@/lib/api/client";

interface SettingsState {
  schoolName: string;
  adminEmail: string;
  timezone: string;
  emailNotifications: boolean;
  approvalRequests: boolean;
  systemAlerts: boolean;
  loginNotifications: boolean;
}

function getAdminToken(): string | null {
  if (typeof window === "undefined") return null;
  const match = document.cookie.match(/(?:^|;\s*)sis-admin-token=([^;]+)/);
  return match ? decodeURIComponent(match[1]) : null;
}

export default function AdminSettingsPage() {
  const [loading, setLoading] = useState(false);
  const [fetching, setFetching] = useState(true);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [waStatus, setWaStatus] = useState<"connected" | "disconnected" | "unknown">("unknown");
  const [waPhone, setWaPhone] = useState<string | null>(null);
  const [settings, setSettings] = useState<SettingsState>({
    schoolName: "",
    adminEmail: "",
    timezone: "UTC",
    emailNotifications: true,
    approvalRequests: true,
    systemAlerts: true,
    loginNotifications: true,
  });

  const fetchSettings = useCallback(async () => {
    try {
      setFetching(true);
      const data = await api.get<any[]>("/saas/settings/list", { category: "general" });
      if (Array.isArray(data)) {
        const settingsMap: Record<string, string> = {};
        data.forEach((s: any) => {
          settingsMap[s.key || s.setting_key] = s.value || s.setting_value || "";
        });
        setSettings((prev) => ({
          ...prev,
          schoolName: settingsMap["school_name"] || settingsMap["app_name"] || prev.schoolName,
          adminEmail: settingsMap["admin_email"] || settingsMap["contact_email"] || prev.adminEmail,
          timezone: settingsMap["timezone"] || prev.timezone,
        }));
      }
    } catch {
      // Settings may not be populated yet – use defaults
    } finally {
      setFetching(false);
    }
  }, []);

  const fetchWhatsAppStatus = useCallback(async () => {
    try {
      const token = getAdminToken();
      if (!token) return;
      const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080/api/v1";
      const res = await fetch(`${API_BASE}/admin/whatsapp/status`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        if (data.status === "connected" || data.connected === true) {
          setWaStatus("connected");
          setWaPhone(data.phone_number || data.phoneNumber || null);
        } else {
          setWaStatus("disconnected");
          setWaPhone(null);
        }
      } else {
        setWaStatus("disconnected");
      }
    } catch {
      setWaStatus("unknown");
    }
  }, []);

  useEffect(() => {
    fetchSettings();
    fetchWhatsAppStatus();
  }, [fetchSettings, fetchWhatsAppStatus]);

  const handleSave = async () => {
    setLoading(true);
    setError(null);
    try {
      const updates = [
        { key: "school_name", value: settings.schoolName, category: "general" },
        { key: "admin_email", value: settings.adminEmail, category: "general" },
        { key: "timezone", value: settings.timezone, category: "general" },
        { key: "email_notifications", value: String(settings.emailNotifications), category: "notifications" },
        { key: "approval_requests", value: String(settings.approvalRequests), category: "notifications" },
        { key: "system_alerts", value: String(settings.systemAlerts), category: "notifications" },
        { key: "login_notifications", value: String(settings.loginNotifications), category: "security" },
      ];

      // Save each setting
      for (const update of updates) {
        await api.put<unknown>("/saas/settings", update);
      }

      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    } catch (err: any) {
      setError(err?.message || "Failed to save settings. Please ensure the backend is running.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Settings</h1>
        <p className="text-slate-500">Manage your school administration settings</p>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertCircle className="w-4 h-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {saved && (
        <Alert className="bg-green-50 border-green-200">
          <AlertDescription className="text-green-800">Settings saved successfully</AlertDescription>
        </Alert>
      )}

      <Tabs defaultValue="general" className="space-y-6">
        <TabsList>
          <TabsTrigger value="general">General</TabsTrigger>
          <TabsTrigger value="notifications">Notifications</TabsTrigger>
          <TabsTrigger value="security">Security</TabsTrigger>
        </TabsList>

        <TabsContent value="general" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Settings className="w-5 h-5" />
                General Settings
              </CardTitle>
              <CardDescription>Configure basic school administration settings</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4">
                <div className="space-y-2">
                  <Label htmlFor="school-name">School Name</Label>
                  <Input id="school-name" value={settings.schoolName} onChange={(e) => setSettings((s) => ({ ...s, schoolName: e.target.value }))} placeholder="Enter school name" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="admin-email">Admin Email</Label>
                  <Input id="admin-email" type="email" value={settings.adminEmail} onChange={(e) => setSettings((s) => ({ ...s, adminEmail: e.target.value }))} placeholder="admin@school.edu" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="timezone">Timezone</Label>
                  <Input id="timezone" value={settings.timezone} onChange={(e) => setSettings((s) => ({ ...s, timezone: e.target.value }))} placeholder="UTC" />
                </div>
              </div>
            </CardContent>
          </Card>

          {/* WhatsApp Integration Summary Card */}
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="flex items-center gap-2">
                    <MessageCircle className="w-5 h-5" />
                    WhatsApp Integration
                  </CardTitle>
                  <CardDescription>Send automated messages to parents via WhatsApp</CardDescription>
                </div>
                {waStatus === "connected" ? (
                  <Badge className="bg-green-100 text-green-800 hover:bg-green-100 gap-1.5">
                    <Wifi className="w-3 h-3" />
                    Connected
                  </Badge>
                ) : waStatus === "disconnected" ? (
                  <Badge className="bg-red-100 text-red-800 hover:bg-red-100 gap-1.5">
                    <WifiOff className="w-3 h-3" />
                    Disconnected
                  </Badge>
                ) : (
                  <Badge variant="secondary" className="gap-1.5">
                    <Loader2 className="w-3 h-3 animate-spin" />
                    Checking...
                  </Badge>
                )}
              </div>
            </CardHeader>
            <CardContent>
              <div className="flex items-center justify-between">
                <div className="space-y-1">
                  {waStatus === "connected" ? (
                    <>
                      <p className="text-sm text-green-700 font-medium">WhatsApp is connected and sending messages</p>
                      {waPhone && <p className="text-xs text-slate-500">Phone: {waPhone}</p>}
                    </>
                  ) : waStatus === "disconnected" ? (
                    <p className="text-sm text-slate-500">Connect your WhatsApp account to enable automated messaging</p>
                  ) : (
                    <p className="text-sm text-slate-500">Checking WhatsApp connection status...</p>
                  )}
                </div>
                <Link href="/admin/whatsapp">
                  <Button variant="outline" size="sm" className="gap-2">
                    <MessageCircle className="w-4 h-4" />
                    Manage
                  </Button>
                </Link>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="notifications" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Bell className="w-5 h-5" />
                Notification Preferences
              </CardTitle>
              <CardDescription>Manage how you receive notifications</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label>Email Notifications</Label>
                  <p className="text-sm text-slate-500">Receive notifications via email</p>
                </div>
                <Switch checked={settings.emailNotifications} onCheckedChange={(checked) => setSettings((s) => ({ ...s, emailNotifications: checked }))} />
              </div>
              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label>Approval Requests</Label>
                  <p className="text-sm text-slate-500">Get notified for new approval requests</p>
                </div>
                <Switch checked={settings.approvalRequests} onCheckedChange={(checked) => setSettings((s) => ({ ...s, approvalRequests: checked }))} />
              </div>
              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label>System Alerts</Label>
                  <p className="text-sm text-slate-500">Receive system maintenance alerts</p>
                </div>
                <Switch checked={settings.systemAlerts} onCheckedChange={(checked) => setSettings((s) => ({ ...s, systemAlerts: checked }))} />
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="security" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Shield className="w-5 h-5" />
                Security Settings
              </CardTitle>
              <CardDescription>Manage your account security</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label>Two-Factor Authentication</Label>
                  <p className="text-sm text-slate-500">Add an extra layer of security</p>
                </div>
                <Button variant="outline">Enable</Button>
              </div>
              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label>Login Notifications</Label>
                  <p className="text-sm text-slate-500">Get notified of new logins</p>
                </div>
                <Switch checked={settings.loginNotifications} onCheckedChange={(checked) => setSettings((s) => ({ ...s, loginNotifications: checked }))} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="current-password">Change Password</Label>
                <Input id="current-password" type="password" placeholder="Current password" />
                <Input type="password" placeholder="New password" />
                <Input type="password" placeholder="Confirm new password" />
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <div className="flex justify-end">
        <Button onClick={handleSave} disabled={loading} className="flex items-center gap-2">
          <Save className="w-4 h-4" />
          {loading ? "Saving..." : "Save Settings"}
        </Button>
      </div>
    </div>
  );
}
