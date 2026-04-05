"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import {
  Save,
  RefreshCw,
  CheckCircle,
  Globe,
  Shield,
  Eye,
  Bell,
  Lock,
  AlertTriangle,
  ExternalLink,
  Copy,
  Settings,
  Users,
  BookOpen,
  Mail,
} from "lucide-react";

export default function WebsiteSettingsPage() {
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);

  const [settings, setSettings] = useState({
    // General
    website_live: true,
    maintenance_mode: false,
    school_slug: "kynex-school",
    custom_domain: "",
    // Admissions
    admissions_open: true,
    admission_deadline: "2025-03-31",
    max_applications_per_day: 100,
    require_email_verification: false,
    auto_acknowledgement_email: true,
    admission_form_intro: "Thank you for your interest in Kynex International School. Please fill out the form below to begin your application.",
    // Pages & Sections
    show_notice_board: true,
    show_gallery: true,
    show_results: true,
    show_fee_structure: true,
    show_faculty: true,
    show_events: true,
    // Privacy & Security
    enable_recaptcha: false,
    block_content_copy: false,
    show_privacy_policy: true,
    // Notifications
    notify_on_application: true,
    notification_email: "admissions@kynexschool.edu.pk",
    // Analytics
    google_analytics_id: "",
    facebook_pixel_id: "",
  });

  const toggle = (key: keyof typeof settings) => {
    setSettings((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleSave = async () => {
    setSaving(true);
    await new Promise((r) => setTimeout(r, 1200));
    setSaving(false);
    setSaved(true);
    setTimeout(() => setSaved(false), 3000);
  };

  const copyToClipboard = (text: string, key: string) => {
    navigator.clipboard.writeText(text);
    setCopied(key);
    setTimeout(() => setCopied(null), 2000);
  };

  const siteUrl = `https://sis.kynex.app/${settings.school_slug}`;

  return (
    <div className="p-6 space-y-6 max-w-4xl">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Website Settings</h1>
          <p className="text-sm text-gray-500 mt-1">Configure your school website preferences and features</p>
        </div>
        <Button
          onClick={handleSave}
          disabled={saving}
          className="bg-blue-600 hover:bg-blue-700"
        >
          {saving ? (
            <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
          ) : saved ? (
            <CheckCircle className="h-4 w-4 mr-2" />
          ) : (
            <Save className="h-4 w-4 mr-2" />
          )}
          {saving ? "Saving..." : saved ? "Saved!" : "Save Settings"}
        </Button>
      </div>

      {/* Website Status */}
      <Card className={settings.website_live ? "border-green-200" : "border-red-200"}>
        <CardContent className="p-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className={`w-3 h-3 rounded-full ${settings.website_live ? "bg-green-500 animate-pulse" : "bg-red-400"}`} />
              <div>
                <p className="font-semibold text-gray-900">
                  Website is {settings.website_live ? "Live" : "Offline"}
                </p>
                <p className="text-sm text-gray-500">
                  {settings.website_live
                    ? "Your school website is publicly accessible"
                    : "Your website is hidden from the public"}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <a
                href={siteUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-1 text-sm text-blue-600 hover:underline"
              >
                {siteUrl}
                <ExternalLink className="h-3 w-3" />
              </a>
              <button
                onClick={() => copyToClipboard(siteUrl, "url")}
                className="p-1.5 rounded hover:bg-gray-100 text-gray-400"
                title="Copy URL"
              >
                {copied === "url" ? (
                  <CheckCircle className="h-4 w-4 text-green-500" />
                ) : (
                  <Copy className="h-4 w-4" />
                )}
              </button>
              <Switch
                checked={settings.website_live}
                onCheckedChange={() => toggle("website_live")}
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* General Settings */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Globe className="h-5 w-5" />
            General
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="space-y-2">
            <Label>School URL Slug</Label>
            <div className="flex gap-2 items-center">
              <span className="text-sm text-gray-500 bg-gray-50 border rounded-l-lg px-3 py-2">
                sis.kynex.app/
              </span>
              <Input
                value={settings.school_slug}
                onChange={(e) =>
                  setSettings({ ...settings, school_slug: e.target.value.toLowerCase().replace(/\s+/g, "-") })
                }
                className="rounded-l-none"
                placeholder="your-school-name"
              />
            </div>
            <p className="text-xs text-gray-400">
              Lowercase letters, numbers and hyphens only. Changing this will break existing links.
            </p>
          </div>

          <div className="space-y-2">
            <Label>Custom Domain</Label>
            <Input
              value={settings.custom_domain}
              onChange={(e) => setSettings({ ...settings, custom_domain: e.target.value })}
              placeholder="www.yourschool.edu.pk (optional)"
            />
            <p className="text-xs text-gray-400">
              Configure DNS → Go to <strong>Addon</strong> tab for setup instructions.
            </p>
          </div>

          <div className="flex items-center justify-between py-2 border-t">
            <div>
              <p className="text-sm font-medium text-gray-900">Maintenance Mode</p>
              <p className="text-xs text-gray-500">Show a maintenance page instead of the website</p>
            </div>
            <div className="flex items-center gap-2">
              {settings.maintenance_mode && (
                <Badge className="bg-amber-100 text-amber-700 text-xs">
                  <AlertTriangle className="h-3 w-3 mr-1" />
                  Active
                </Badge>
              )}
              <Switch
                checked={settings.maintenance_mode}
                onCheckedChange={() => toggle("maintenance_mode")}
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Admissions Settings */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <BookOpen className="h-5 w-5" />
            Admissions
          </CardTitle>
          <CardDescription>Control the online admission application portal</CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-900">Accept New Applications</p>
              <p className="text-xs text-gray-500">
                When off, the Apply Now button is disabled with an "admissions closed" message
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Badge className={settings.admissions_open ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700"}>
                {settings.admissions_open ? "Open" : "Closed"}
              </Badge>
              <Switch
                checked={settings.admissions_open}
                onCheckedChange={() => toggle("admissions_open")}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Application Deadline</Label>
              <Input
                type="date"
                value={settings.admission_deadline}
                onChange={(e) => setSettings({ ...settings, admission_deadline: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label>Max Applications / Day</Label>
              <Input
                type="number"
                value={settings.max_applications_per_day}
                onChange={(e) =>
                  setSettings({ ...settings, max_applications_per_day: parseInt(e.target.value) || 0 })
                }
                min={1}
                max={1000}
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label>Admission Form Intro Text</Label>
            <textarea
              value={settings.admission_form_intro}
              onChange={(e) => setSettings({ ...settings, admission_form_intro: e.target.value })}
              className="w-full px-3 py-2 border rounded-lg text-sm resize-none"
              rows={3}
              placeholder="Text shown at the top of the application form..."
            />
          </div>

          <div className="flex items-center justify-between py-2 border-t">
            <div>
              <p className="text-sm font-medium text-gray-900">Email Verification for Applicants</p>
              <p className="text-xs text-gray-500">Require applicants to verify email before submitting</p>
            </div>
            <Switch
              checked={settings.require_email_verification}
              onCheckedChange={() => toggle("require_email_verification")}
            />
          </div>

          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-900">Auto-send Acknowledgement Email</p>
              <p className="text-xs text-gray-500">Send a confirmation email when an application is received</p>
            </div>
            <Switch
              checked={settings.auto_acknowledgement_email}
              onCheckedChange={() => toggle("auto_acknowledgement_email")}
            />
          </div>
        </CardContent>
      </Card>

      {/* Page Visibility */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Eye className="h-5 w-5" />
            Page Visibility
          </CardTitle>
          <CardDescription>Choose which pages are shown in the navigation</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {[
            { key: "show_notice_board", label: "Notice Board", desc: "Announcements and circulars" },
            { key: "show_gallery", label: "Photo Gallery", desc: "School photos and events" },
            { key: "show_results", label: "Public Results", desc: "Students can check exam results by roll number" },
            { key: "show_fee_structure", label: "Fee Structure", desc: "Fee tables by grade level" },
            { key: "show_faculty", label: "Faculty Directory", desc: "Teaching staff profiles" },
            { key: "show_events", label: "Events Page", desc: "Upcoming school events" },
          ].map(({ key, label, desc }) => (
            <div key={key} className="flex items-center justify-between py-2 border-b last:border-0">
              <div>
                <p className="text-sm font-medium text-gray-900">{label}</p>
                <p className="text-xs text-gray-500">{desc}</p>
              </div>
              <Switch
                checked={settings[key as keyof typeof settings] as boolean}
                onCheckedChange={() => toggle(key as keyof typeof settings)}
              />
            </div>
          ))}
        </CardContent>
      </Card>

      {/* Notifications */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Bell className="h-5 w-5" />
            Notifications
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-900">Notify on New Application</p>
              <p className="text-xs text-gray-500">Get an email when a student submits an application</p>
            </div>
            <Switch
              checked={settings.notify_on_application}
              onCheckedChange={() => toggle("notify_on_application")}
            />
          </div>
          {settings.notify_on_application && (
            <div className="space-y-2">
              <Label className="flex items-center gap-1">
                <Mail className="h-4 w-4" />
                Notification Email
              </Label>
              <Input
                type="email"
                value={settings.notification_email}
                onChange={(e) => setSettings({ ...settings, notification_email: e.target.value })}
                placeholder="admissions@yourschool.edu"
              />
            </div>
          )}
        </CardContent>
      </Card>

      {/* Privacy & Security */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Shield className="h-5 w-5" />
            Privacy & Security
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-900">Enable reCAPTCHA</p>
              <p className="text-xs text-gray-500">Protect contact and admission forms from spam bots</p>
            </div>
            <Switch
              checked={settings.enable_recaptcha}
              onCheckedChange={() => toggle("enable_recaptcha")}
            />
          </div>

          <div className="flex items-center justify-between border-t pt-4">
            <div>
              <p className="text-sm font-medium text-gray-900">Disable Content Copy</p>
              <p className="text-xs text-gray-500">Prevent right-click and text selection on public pages</p>
            </div>
            <Switch
              checked={settings.block_content_copy}
              onCheckedChange={() => toggle("block_content_copy")}
            />
          </div>

          <div className="flex items-center justify-between border-t pt-4">
            <div>
              <p className="text-sm font-medium text-gray-900">Show Privacy Policy Link</p>
              <p className="text-xs text-gray-500">Display a privacy policy link in the footer</p>
            </div>
            <Switch
              checked={settings.show_privacy_policy}
              onCheckedChange={() => toggle("show_privacy_policy")}
            />
          </div>
        </CardContent>
      </Card>

      {/* Analytics */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Settings className="h-5 w-5" />
            Analytics & Tracking
          </CardTitle>
          <CardDescription>Optional — Connect analytics to monitor website traffic</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label>Google Analytics Measurement ID</Label>
            <Input
              value={settings.google_analytics_id}
              onChange={(e) => setSettings({ ...settings, google_analytics_id: e.target.value })}
              placeholder="G-XXXXXXXXXX"
            />
          </div>
          <div className="space-y-2">
            <Label>Facebook Pixel ID</Label>
            <Input
              value={settings.facebook_pixel_id}
              onChange={(e) => setSettings({ ...settings, facebook_pixel_id: e.target.value })}
              placeholder="123456789012345"
            />
          </div>
        </CardContent>
      </Card>

      {/* Admin Access */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Users className="h-5 w-5" />
            Website Admin Access
          </CardTitle>
          <CardDescription>Staff roles that can manage the school website</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-2">
            {[
              { role: "Admin", access: "Full access – can edit all website content and settings" },
              { role: "Website Manager", access: "Can edit content, notices and gallery. Cannot change settings." },
              { role: "Teacher", access: "No access by default" },
            ].map(({ role, access }) => (
              <div
                key={role}
                className="flex items-center justify-between py-2 px-3 rounded-lg bg-gray-50"
              >
                <div>
                  <p className="text-sm font-medium text-gray-900">{role}</p>
                  <p className="text-xs text-gray-500">{access}</p>
                </div>
                <Lock className="h-4 w-4 text-gray-300" />
              </div>
            ))}
            <p className="text-xs text-gray-400 mt-2">
              To change role permissions, go to Admin → Roles & Permissions
            </p>
          </div>
        </CardContent>
      </Card>

      {/* Save Bottom */}
      <div className="flex justify-end pb-8">
        <Button
          onClick={handleSave}
          disabled={saving}
          className="bg-blue-600 hover:bg-blue-700"
        >
          {saving ? (
            <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
          ) : saved ? (
            <CheckCircle className="h-4 w-4 mr-2" />
          ) : (
            <Save className="h-4 w-4 mr-2" />
          )}
          {saving ? "Saving..." : saved ? "Saved!" : "Save All Settings"}
        </Button>
      </div>
    </div>
  );
}
