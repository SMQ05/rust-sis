"use client";

import { useState, useEffect } from "react";
import { api, endpoints } from "@/lib/api/client";
import { Settings, Loader2, CheckCircle2, AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";

interface MCHSettings {
  organization_name: string;
  contact_email: string;
  contact_phone: string;
  timezone: string;
  currency: string;
  academic_year_start: string;
  notification_email: boolean;
  notification_sms: boolean;
  auto_reports: boolean;
}

export default function MCHSettingsPage() {
  const [settings, setSettings] = useState<MCHSettings>({
    organization_name: "",
    contact_email: "",
    contact_phone: "",
    timezone: "UTC",
    currency: "USD",
    academic_year_start: "09",
    notification_email: true,
    notification_sms: false,
    auto_reports: true,
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const loadSettings = async () => {
      let loaded = false;
      // Primary: fetch from dedicated settings endpoint
      try {
        const data = await api.get<Record<string, unknown>>(endpoints.multiCampus.settings);
        console.log("[MCH Settings] API response:", data);
        if (data && typeof data === "object") {
          setSettings((prev) => ({
            ...prev,
            organization_name: String(data.organization_name ?? data.name ?? prev.organization_name),
            contact_email: String(data.contact_email ?? data.email ?? prev.contact_email),
            contact_phone: String(data.contact_phone ?? data.phone ?? prev.contact_phone),
            timezone: String(data.timezone ?? prev.timezone),
            currency: String(data.currency ?? prev.currency),
          }));
          loaded = true;
        }
      } catch (err) {
        console.warn("[MCH Settings] settings endpoint failed:", err);
      }
      // Fallback: /auth/me for school_name + localStorage for email
      if (!loaded) {
        try {
          const meData = await api.get<{ user_id: string; tenant_id: string; role: string; school_name?: string }>(endpoints.auth.me);
          console.log("[MCH Settings] /auth/me response:", meData);
          if (meData.school_name) {
            setSettings((prev) => ({
              ...prev,
              organization_name: meData.school_name || prev.organization_name,
            }));
          }
        } catch {}
        try {
          const stored = localStorage.getItem("sis-user");
          if (stored) {
            const user = JSON.parse(stored);
            setSettings((prev) => ({
              ...prev,
              contact_email: user.email || prev.contact_email,
            }));
          }
        } catch {}
      }
      setLoading(false);
    };
    loadSettings();
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSuccess(false);
    setError("");
    try {
      await api.put(endpoints.multiCampus.settings, settings);
      setSuccess(true);
    } catch (err: any) {
      setError(err.message || "Failed to save settings");
    } finally {
      setSaving(false);
    }
  };

  if (loading) return (
    <div className="flex items-center justify-center py-20">
      <Loader2 className="w-8 h-8 animate-spin text-indigo-600" />
    </div>
  );

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Settings</h1>
        <p className="text-sm text-slate-500 mt-1">Configure organization-wide settings</p>
      </div>

      <form onSubmit={handleSave} className="space-y-5">
        {success && (
          <div className="flex items-center gap-2 bg-green-50 border border-green-200 text-green-800 px-4 py-3 rounded-lg text-sm">
            <CheckCircle2 className="w-4 h-4 shrink-0" /> Settings saved successfully!
          </div>
        )}
        {error && (
          <div className="flex items-center gap-2 bg-red-50 border border-red-200 text-red-800 px-4 py-3 rounded-lg text-sm">
            <AlertCircle className="w-4 h-4 shrink-0" /> {error}
          </div>
        )}

        <div className="bg-white rounded-lg border border-slate-200 p-6 space-y-4">
          <h2 className="font-semibold text-slate-900">Organization Details</h2>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Organization Name</label>
            <input value={settings.organization_name} onChange={(e) => setSettings({ ...settings, organization_name: e.target.value })}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500" />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Contact Email</label>
              <input type="email" value={settings.contact_email} onChange={(e) => setSettings({ ...settings, contact_email: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500" />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Contact Phone</label>
              <input value={settings.contact_phone} onChange={(e) => setSettings({ ...settings, contact_phone: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Timezone</label>
              <select value={settings.timezone} onChange={(e) => setSettings({ ...settings, timezone: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500">
                <option value="UTC">UTC</option>
                <option value="America/New_York">America/New York</option>
                <option value="America/Los_Angeles">America/Los Angeles</option>
                <option value="Europe/London">Europe/London</option>
                <option value="Asia/Karachi">Asia/Karachi</option>
                <option value="Asia/Dubai">Asia/Dubai</option>
                <option value="Asia/Kolkata">Asia/Kolkata</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Currency</label>
              <select value={settings.currency} onChange={(e) => setSettings({ ...settings, currency: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500">
                <option value="USD">USD – US Dollar</option>
                <option value="GBP">GBP – British Pound</option>
                <option value="EUR">EUR – Euro</option>
                <option value="PKR">PKR – Pakistani Rupee</option>
                <option value="AED">AED – UAE Dirham</option>
                <option value="INR">INR – Indian Rupee</option>
              </select>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg border border-slate-200 p-6 space-y-4">
          <h2 className="font-semibold text-slate-900">Notification Preferences</h2>
          {[
            { key: "notification_email", label: "Email Notifications", desc: "Receive updates and alerts via email" },
            { key: "notification_sms", label: "SMS Notifications", desc: "Receive urgent alerts via SMS" },
            { key: "auto_reports", label: "Automated Reports", desc: "Receive weekly performance reports automatically" },
          ].map(({ key, label, desc }) => (
            <div key={key} className="flex items-center justify-between py-2 border-b border-slate-100 last:border-0">
              <div>
                <p className="text-sm font-medium text-slate-900">{label}</p>
                <p className="text-xs text-slate-500">{desc}</p>
              </div>
              <button type="button"
                onClick={() => setSettings((prev) => ({ ...prev, [key]: !prev[key as keyof MCHSettings] }))}
                className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${settings[key as keyof MCHSettings] ? "bg-indigo-600" : "bg-slate-200"}`}>
                <span className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${settings[key as keyof MCHSettings] ? "translate-x-6" : "translate-x-1"}`} />
              </button>
            </div>
          ))}
        </div>

        <Button type="submit" disabled={saving} className="bg-indigo-600 hover:bg-indigo-700">
          {saving ? <><Loader2 className="w-4 h-4 animate-spin mr-2" />Saving...</> : "Save Settings"}
        </Button>
      </form>
    </div>
  );
}
