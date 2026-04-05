"use client";

import { useState, useEffect, useCallback } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Settings,
  Shield,
  Globe,
  Bell,
  CreditCard,
  MessageSquare,
  Save,
  Loader2,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
} from "lucide-react";
import { saasOwnerApi } from "@/lib/api";

interface SystemSetting {
  id: string;
  category: string;
  key: string;
  value: string;
  data_type: string;
  label: string;
  description: string;
  is_editable: boolean;
  is_visible: boolean;
}

const categoryIcons: Record<string, React.ElementType> = {
  general: Globe,
  security: Shield,
  branding: Settings,
  email: Bell,
  payment: CreditCard,
  sms: MessageSquare,
};

const categoryLabels: Record<string, string> = {
  general: "General",
  security: "Security",
  branding: "Branding",
  email: "Email",
  payment: "Payment",
  sms: "SMS",
};

const categoryOrder = ["general", "security", "branding", "email", "payment", "sms"];

export default function SettingsPage() {
  const [settings, setSettings] = useState<SystemSetting[]>([]);
  const [edits, setEdits] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [activeCategory, setActiveCategory] = useState("general");

  const fetchSettings = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await saasOwnerApi.getSettingsList();
      const list = Array.isArray(data) ? (data as unknown as SystemSetting[]) : [];
      setSettings(list);
      // Initialize edits with current values
      const initEdits: Record<string, string> = {};
      list.forEach((s: SystemSetting) => {
        initEdits[`${s.category}/${s.key}`] = s.value ?? "";
      });
      setEdits(initEdits);
    } catch {
      setError("Failed to load settings. Using last saved values.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchSettings();
  }, [fetchSettings]);

  const handleChange = (category: string, key: string, value: string) => {
    setEdits((prev) => ({ ...prev, [`${category}/${key}`]: value }));
    setSuccessMsg(null);
  };

  const handleSaveCategory = async (category: string) => {
    setSaving(true);
    setError(null);
    setSuccessMsg(null);

    const categorySettings = settings.filter(
      (s) => s.category === category && s.is_editable
    );

    const updates = categorySettings
      .map((s) => {
        const editKey = `${s.category}/${s.key}`;
        const currentValue = edits[editKey] ?? s.value;
        if (currentValue !== s.value) {
          return { category: s.category, key: s.key, value: currentValue };
        }
        return null;
      })
      .filter(Boolean);

    if (updates.length === 0) {
      setSuccessMsg("No changes to save.");
      setSaving(false);
      return;
    }

    try {
      // Save each changed setting individually
      await Promise.all(
        updates.map((u) =>
          saasOwnerApi.updateSetting(u!.category, u!.key, u!.value)
        )
      );
      setSuccessMsg(`Saved ${updates.length} setting(s) in ${categoryLabels[category]} category.`);
      // Refresh to get updated values
      await fetchSettings();
    } catch {
      setError("Failed to save some settings. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  const handleSaveAll = async () => {
    setSaving(true);
    setError(null);
    setSuccessMsg(null);

    const updates = settings
      .filter((s) => s.is_editable)
      .map((s) => {
        const editKey = `${s.category}/${s.key}`;
        const currentValue = edits[editKey] ?? s.value;
        if (currentValue !== s.value) {
          return { category: s.category, key: s.key, value: currentValue };
        }
        return null;
      })
      .filter(Boolean);

    if (updates.length === 0) {
      setSuccessMsg("No changes to save.");
      setSaving(false);
      return;
    }

    try {
      await Promise.all(
        updates.map((u) =>
          saasOwnerApi.updateSetting(u!.category, u!.key, u!.value)
        )
      );
      setSuccessMsg(`All ${updates.length} change(s) saved successfully.`);
      await fetchSettings();
    } catch {
      setError("Failed to save some settings. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  const categoriesInData = categoryOrder.filter((cat) =>
    settings.some((s) => s.category === cat)
  );

  const activeSettings = settings.filter(
    (s) => s.category === activeCategory && s.is_visible
  );

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="h-8 w-8 animate-spin text-blue-500" />
        <span className="ml-3 text-gray-400">Loading settings...</span>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Settings</h1>
          <p className="text-gray-400 mt-1">Platform configuration and system settings.</p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            onClick={fetchSettings}
            variant="outline"
            size="sm"
            className="border-gray-700 text-gray-300 hover:bg-gray-800"
          >
            <RefreshCw className="h-4 w-4 mr-1" /> Refresh
          </Button>
          <Button
            onClick={handleSaveAll}
            disabled={saving}
            className="bg-blue-600 hover:bg-blue-700 text-white"
          >
            {saving ? (
              <Loader2 className="h-4 w-4 mr-1 animate-spin" />
            ) : (
              <Save className="h-4 w-4 mr-1" />
            )}
            {saving ? "Saving..." : "Save All Changes"}
          </Button>
        </div>
      </div>

      {/* Status messages */}
      {error && (
        <div className="flex items-center gap-2 rounded-lg border border-red-800 bg-red-900/20 p-4">
          <AlertTriangle className="h-4 w-4 text-red-400 shrink-0" />
          <p className="text-sm text-red-400">{error}</p>
        </div>
      )}
      {successMsg && (
        <div className="flex items-center gap-2 rounded-lg border border-green-800 bg-green-900/20 p-4">
          <CheckCircle2 className="h-4 w-4 text-green-400 shrink-0" />
          <p className="text-sm text-green-400">{successMsg}</p>
        </div>
      )}

      <div className="flex gap-6">
        {/* Category sidebar */}
        <div className="w-48 shrink-0 space-y-1">
          {categoriesInData.map((cat) => {
            const Icon = categoryIcons[cat] || Settings;
            return (
              <button
                key={cat}
                onClick={() => setActiveCategory(cat)}
                className={`w-full flex items-center gap-2 px-3 py-2 rounded-lg text-sm text-left transition-colors ${
                  activeCategory === cat
                    ? "bg-blue-600 text-white"
                    : "text-gray-400 hover:bg-gray-800 hover:text-gray-200"
                }`}
              >
                <Icon className="h-4 w-4" />
                {categoryLabels[cat] || cat}
              </button>
            );
          })}
        </div>

        {/* Settings area */}
        <div className="flex-1 min-w-0">
          <Card className="border-gray-800 bg-[#0d0d14]">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="text-base text-gray-200 flex items-center gap-2">
                    {(() => {
                      const Icon = categoryIcons[activeCategory] || Settings;
                      return <Icon className="h-4 w-4 text-blue-400" />;
                    })()}
                    {categoryLabels[activeCategory] || activeCategory} Settings
                  </CardTitle>
                  <CardDescription className="text-gray-500">
                    {activeSettings.length} setting(s) in this category.
                  </CardDescription>
                </div>
                <Button
                  onClick={() => handleSaveCategory(activeCategory)}
                  disabled={saving}
                  size="sm"
                  className="bg-blue-600 hover:bg-blue-700 text-white"
                >
                  {saving ? (
                    <Loader2 className="h-3 w-3 mr-1 animate-spin" />
                  ) : (
                    <Save className="h-3 w-3 mr-1" />
                  )}
                  Save {categoryLabels[activeCategory]}
                </Button>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              {activeSettings.length === 0 ? (
                <p className="text-sm text-gray-500 py-8 text-center">
                  No settings in this category.
                </p>
              ) : (
                activeSettings.map((setting) => {
                  const editKey = `${setting.category}/${setting.key}`;
                  const currentValue = edits[editKey] ?? setting.value ?? "";
                  const isDirty = currentValue !== (setting.value ?? "");

                  return (
                    <div key={editKey} className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <label className="text-sm text-gray-300 font-medium">
                          {setting.label}
                          {isDirty && (
                            <Badge className="ml-2 text-xs bg-yellow-500/20 text-yellow-400 border-yellow-600">
                              Modified
                            </Badge>
                          )}
                        </label>
                        {!setting.is_editable && (
                          <Badge className="text-xs bg-gray-700 text-gray-500 border-gray-600">
                            Read-only
                          </Badge>
                        )}
                      </div>
                      {setting.description && (
                        <p className="text-xs text-gray-600">{setting.description}</p>
                      )}
                      {setting.data_type === "boolean" ? (
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => handleChange(setting.category, setting.key, currentValue === "true" ? "false" : "true")}
                            disabled={!setting.is_editable}
                            className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${
                              currentValue === "true" ? "bg-blue-600" : "bg-gray-700"
                            } ${!setting.is_editable ? "opacity-50 cursor-not-allowed" : ""}`}
                          >
                            <span className={`inline-block h-3 w-3 transform rounded-full bg-white transition-transform ${
                              currentValue === "true" ? "translate-x-5" : "translate-x-1"
                            }`} />
                          </button>
                          <span className="text-sm text-gray-400">
                            {currentValue === "true" ? "Enabled" : "Disabled"}
                          </span>
                        </div>
                      ) : setting.data_type === "number" || setting.data_type === "integer" ? (
                        <Input
                          type="number"
                          value={currentValue}
                          onChange={(e) => handleChange(setting.category, setting.key, e.target.value)}
                          disabled={!setting.is_editable}
                          className={`border-gray-700 bg-gray-900 text-gray-100 ${isDirty ? "border-yellow-700" : ""}`}
                        />
                      ) : setting.key.includes("password") || setting.key.includes("secret") || setting.key.includes("api_key") ? (
                        <Input
                          type="password"
                          value={currentValue}
                          placeholder="••••••••••••"
                          onChange={(e) => handleChange(setting.category, setting.key, e.target.value)}
                          disabled={!setting.is_editable}
                          className={`border-gray-700 bg-gray-900 text-gray-100 font-mono ${isDirty ? "border-yellow-700" : ""}`}
                        />
                      ) : (
                        <Input
                          type="text"
                          value={currentValue}
                          onChange={(e) => handleChange(setting.category, setting.key, e.target.value)}
                          disabled={!setting.is_editable}
                          className={`border-gray-700 bg-gray-900 text-gray-100 ${isDirty ? "border-yellow-700" : ""}`}
                        />
                      )}
                    </div>
                  );
                })
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
