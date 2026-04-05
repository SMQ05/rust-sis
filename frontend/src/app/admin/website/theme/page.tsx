"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  Palette,
  Upload,
  Save,
  Eye,
  RefreshCw,
  School,
  Globe,
  Phone,
  Mail,
  MapPin,
  Facebook,
  Twitter,
  Instagram,
  Youtube,
  CheckCircle,
} from "lucide-react";

const presetThemes = [
  { name: "Royal Blue", primary: "#1d4ed8", secondary: "#1e40af", accent: "#3b82f6" },
  { name: "Forest Green", primary: "#15803d", secondary: "#166534", accent: "#22c55e" },
  { name: "Deep Purple", primary: "#7c3aed", secondary: "#6d28d9", accent: "#a78bfa" },
  { name: "Crimson Red", primary: "#dc2626", secondary: "#b91c1c", accent: "#f87171" },
  { name: "Ocean Teal", primary: "#0f766e", secondary: "#115e59", accent: "#14b8a6" },
  { name: "Slate Gray", primary: "#475569", secondary: "#334155", accent: "#94a3b8" },
];

export default function ThemeBrandingPage() {
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const [activePreset, setActivePreset] = useState(0);

  const [theme, setTheme] = useState({
    // School Info
    school_name: "Kynex International School",
    tagline: "Excellence in Education, Character in Life",
    address: "123 Education Street, Knowledge City",
    phone: "+92-300-1234567",
    email: "info@kynexschool.edu.pk",
    website_url: "https://kynexschool.edu.pk",
    // Colors
    primary_color: "#1d4ed8",
    secondary_color: "#1e40af",
    accent_color: "#3b82f6",
    text_color: "#111827",
    background_color: "#ffffff",
    // Social Media
    facebook_url: "https://facebook.com/kynexschool",
    twitter_url: "https://twitter.com/kynexschool",
    instagram_url: "https://instagram.com/kynexschool",
    youtube_url: "https://youtube.com/@kynexschool",
    // Meta / SEO
    meta_title: "Kynex International School - Excellence in Education",
    meta_description: "Kynex International School provides world-class education with a focus on academic excellence and character development.",
    meta_keywords: "school, education, admission, Kynex, Pakistan",
    // Footer
    footer_text: "© 2025 Kynex International School. All rights reserved.",
    footer_note: "Affiliated with Board of Intermediate and Secondary Education",
  });

  const applyPreset = (preset: typeof presetThemes[0], index: number) => {
    setActivePreset(index);
    setTheme((prev) => ({
      ...prev,
      primary_color: preset.primary,
      secondary_color: preset.secondary,
      accent_color: preset.accent,
    }));
  };

  const handleSave = async () => {
    setSaving(true);
    await new Promise((r) => setTimeout(r, 1200));
    setSaving(false);
    setSaved(true);
    setTimeout(() => setSaved(false), 3000);
  };

  return (
    <div className="p-6 space-y-6 max-w-5xl">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Theme & Branding</h1>
          <p className="text-sm text-gray-500 mt-1">Customize the look and information of your school website</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm">
            <Eye className="h-4 w-4 mr-2" />
            Preview Site
          </Button>
          <Button
            size="sm"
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
            {saving ? "Saving..." : saved ? "Saved!" : "Save Changes"}
          </Button>
        </div>
      </div>

      {/* Color Presets */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Palette className="h-5 w-5" />
            Color Presets
          </CardTitle>
          <CardDescription>Choose a preset color scheme or customize below</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-3 md:grid-cols-6 gap-3">
            {presetThemes.map((preset, i) => (
              <button
                key={i}
                onClick={() => applyPreset(preset, i)}
                className={`flex flex-col items-center gap-2 p-3 rounded-lg border-2 transition-all ${
                  activePreset === i
                    ? "border-blue-500 bg-blue-50"
                    : "border-gray-200 hover:border-gray-300"
                }`}
              >
                <div className="flex gap-1">
                  <div
                    className="w-5 h-5 rounded-full"
                    style={{ backgroundColor: preset.primary }}
                  />
                  <div
                    className="w-5 h-5 rounded-full"
                    style={{ backgroundColor: preset.accent }}
                  />
                </div>
                <span className="text-xs text-gray-600 text-center leading-tight">{preset.name}</span>
                {activePreset === i && (
                  <Badge className="text-xs py-0 px-1 bg-blue-100 text-blue-700">Active</Badge>
                )}
              </button>
            ))}
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Custom Colors */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Custom Colors</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Primary Color</Label>
                <div className="flex gap-2 items-center">
                  <input
                    type="color"
                    value={theme.primary_color}
                    onChange={(e) => setTheme({ ...theme, primary_color: e.target.value })}
                    className="h-10 w-14 rounded border cursor-pointer"
                  />
                  <Input
                    value={theme.primary_color}
                    onChange={(e) => setTheme({ ...theme, primary_color: e.target.value })}
                    className="font-mono text-sm"
                    placeholder="#1d4ed8"
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label>Secondary Color</Label>
                <div className="flex gap-2 items-center">
                  <input
                    type="color"
                    value={theme.secondary_color}
                    onChange={(e) => setTheme({ ...theme, secondary_color: e.target.value })}
                    className="h-10 w-14 rounded border cursor-pointer"
                  />
                  <Input
                    value={theme.secondary_color}
                    onChange={(e) => setTheme({ ...theme, secondary_color: e.target.value })}
                    className="font-mono text-sm"
                    placeholder="#1e40af"
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label>Accent Color</Label>
                <div className="flex gap-2 items-center">
                  <input
                    type="color"
                    value={theme.accent_color}
                    onChange={(e) => setTheme({ ...theme, accent_color: e.target.value })}
                    className="h-10 w-14 rounded border cursor-pointer"
                  />
                  <Input
                    value={theme.accent_color}
                    onChange={(e) => setTheme({ ...theme, accent_color: e.target.value })}
                    className="font-mono text-sm"
                    placeholder="#3b82f6"
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label>Background Color</Label>
                <div className="flex gap-2 items-center">
                  <input
                    type="color"
                    value={theme.background_color}
                    onChange={(e) => setTheme({ ...theme, background_color: e.target.value })}
                    className="h-10 w-14 rounded border cursor-pointer"
                  />
                  <Input
                    value={theme.background_color}
                    onChange={(e) => setTheme({ ...theme, background_color: e.target.value })}
                    className="font-mono text-sm"
                    placeholder="#ffffff"
                  />
                </div>
              </div>
            </div>

            {/* Color Preview Strip */}
            <div className="mt-4">
              <Label className="text-xs text-gray-500">Preview</Label>
              <div className="flex gap-2 mt-2 rounded-lg overflow-hidden h-10">
                <div className="flex-1" style={{ backgroundColor: theme.primary_color }} />
                <div className="flex-1" style={{ backgroundColor: theme.secondary_color }} />
                <div className="flex-1" style={{ backgroundColor: theme.accent_color }} />
                <div className="flex-1 border" style={{ backgroundColor: theme.background_color }} />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Logo & Branding Images */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Logo & Images</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label>School Logo</Label>
              <div className="border-2 border-dashed border-gray-300 rounded-lg p-6 text-center hover:border-blue-400 transition-colors cursor-pointer">
                <div
                  className="w-16 h-16 rounded-full mx-auto mb-3 flex items-center justify-center text-white text-2xl font-bold"
                  style={{ backgroundColor: theme.primary_color }}
                >
                  K
                </div>
                <p className="text-sm text-gray-500">Click to upload logo</p>
                <p className="text-xs text-gray-400 mt-1">PNG, SVG recommended · Max 2MB</p>
                <Button variant="outline" size="sm" className="mt-3">
                  <Upload className="h-4 w-4 mr-2" />
                  Upload Logo
                </Button>
              </div>
            </div>

            <div className="space-y-2">
              <Label>Favicon</Label>
              <div className="border-2 border-dashed border-gray-300 rounded-lg p-4 text-center hover:border-blue-400 transition-colors cursor-pointer">
                <p className="text-sm text-gray-500">Click to upload favicon</p>
                <p className="text-xs text-gray-400 mt-1">ICO or PNG · 32×32px recommended</p>
                <Button variant="outline" size="sm" className="mt-2">
                  <Upload className="h-4 w-4 mr-2" />
                  Upload Favicon
                </Button>
              </div>
            </div>

            <div className="space-y-2">
              <Label>Hero Background Image (Optional)</Label>
              <div className="border-2 border-dashed border-gray-300 rounded-lg p-4 text-center hover:border-blue-400 transition-colors cursor-pointer">
                <p className="text-sm text-gray-500">Click to upload hero image</p>
                <p className="text-xs text-gray-400 mt-1">JPG/PNG · Min 1920×600px recommended</p>
                <Button variant="outline" size="sm" className="mt-2">
                  <Upload className="h-4 w-4 mr-2" />
                  Upload Image
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* School Information */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <School className="h-5 w-5" />
            School Information
          </CardTitle>
          <CardDescription>This information appears throughout the website</CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label>School Name *</Label>
            <Input
              value={theme.school_name}
              onChange={(e) => setTheme({ ...theme, school_name: e.target.value })}
              placeholder="Your School Name"
            />
          </div>
          <div className="space-y-2">
            <Label>Tagline / Motto</Label>
            <Input
              value={theme.tagline}
              onChange={(e) => setTheme({ ...theme, tagline: e.target.value })}
              placeholder="Excellence in Education..."
            />
          </div>
          <div className="space-y-2 md:col-span-2">
            <Label>
              <MapPin className="h-4 w-4 inline mr-1" />
              Address
            </Label>
            <Input
              value={theme.address}
              onChange={(e) => setTheme({ ...theme, address: e.target.value })}
              placeholder="123 Education Street, City"
            />
          </div>
          <div className="space-y-2">
            <Label>
              <Phone className="h-4 w-4 inline mr-1" />
              Phone Number
            </Label>
            <Input
              value={theme.phone}
              onChange={(e) => setTheme({ ...theme, phone: e.target.value })}
              placeholder="+92-300-0000000"
            />
          </div>
          <div className="space-y-2">
            <Label>
              <Mail className="h-4 w-4 inline mr-1" />
              Email Address
            </Label>
            <Input
              value={theme.email}
              onChange={(e) => setTheme({ ...theme, email: e.target.value })}
              placeholder="info@yourschool.edu"
            />
          </div>
          <div className="space-y-2 md:col-span-2">
            <Label>
              <Globe className="h-4 w-4 inline mr-1" />
              Website URL
            </Label>
            <Input
              value={theme.website_url}
              onChange={(e) => setTheme({ ...theme, website_url: e.target.value })}
              placeholder="https://yourschool.edu.pk"
            />
          </div>
        </CardContent>
      </Card>

      {/* Social Media */}
      <Card>
        <CardHeader>
          <CardTitle>Social Media Links</CardTitle>
          <CardDescription>Links displayed in the header and footer</CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label className="flex items-center gap-2">
              <Facebook className="h-4 w-4 text-blue-600" />
              Facebook
            </Label>
            <Input
              value={theme.facebook_url}
              onChange={(e) => setTheme({ ...theme, facebook_url: e.target.value })}
              placeholder="https://facebook.com/yourpage"
            />
          </div>
          <div className="space-y-2">
            <Label className="flex items-center gap-2">
              <Twitter className="h-4 w-4 text-sky-500" />
              Twitter / X
            </Label>
            <Input
              value={theme.twitter_url}
              onChange={(e) => setTheme({ ...theme, twitter_url: e.target.value })}
              placeholder="https://twitter.com/yourhandle"
            />
          </div>
          <div className="space-y-2">
            <Label className="flex items-center gap-2">
              <Instagram className="h-4 w-4 text-pink-500" />
              Instagram
            </Label>
            <Input
              value={theme.instagram_url}
              onChange={(e) => setTheme({ ...theme, instagram_url: e.target.value })}
              placeholder="https://instagram.com/yourhandle"
            />
          </div>
          <div className="space-y-2">
            <Label className="flex items-center gap-2">
              <Youtube className="h-4 w-4 text-red-600" />
              YouTube
            </Label>
            <Input
              value={theme.youtube_url}
              onChange={(e) => setTheme({ ...theme, youtube_url: e.target.value })}
              placeholder="https://youtube.com/@yourchannel"
            />
          </div>
        </CardContent>
      </Card>

      {/* SEO Meta */}
      <Card>
        <CardHeader>
          <CardTitle>SEO & Meta Tags</CardTitle>
          <CardDescription>Improve search engine visibility</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label>Meta Title</Label>
            <Input
              value={theme.meta_title}
              onChange={(e) => setTheme({ ...theme, meta_title: e.target.value })}
              placeholder="Your School - Tagline"
            />
            <p className="text-xs text-gray-500">
              {theme.meta_title.length}/60 characters{" "}
              {theme.meta_title.length > 60 && (
                <span className="text-red-500">(too long)</span>
              )}
            </p>
          </div>
          <div className="space-y-2">
            <Label>Meta Description</Label>
            <Textarea
              value={theme.meta_description}
              onChange={(e) => setTheme({ ...theme, meta_description: e.target.value })}
              placeholder="Brief description of your school for search engines..."
              rows={3}
            />
            <p className="text-xs text-gray-500">
              {theme.meta_description.length}/160 characters{" "}
              {theme.meta_description.length > 160 && (
                <span className="text-red-500">(too long)</span>
              )}
            </p>
          </div>
          <div className="space-y-2">
            <Label>Keywords</Label>
            <Input
              value={theme.meta_keywords}
              onChange={(e) => setTheme({ ...theme, meta_keywords: e.target.value })}
              placeholder="school, education, admission, Karachi"
            />
            <p className="text-xs text-gray-500">Comma-separated keywords</p>
          </div>
        </CardContent>
      </Card>

      {/* Footer */}
      <Card>
        <CardHeader>
          <CardTitle>Footer Text</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label>Copyright Text</Label>
            <Input
              value={theme.footer_text}
              onChange={(e) => setTheme({ ...theme, footer_text: e.target.value })}
              placeholder="© 2025 Your School. All rights reserved."
            />
          </div>
          <div className="space-y-2">
            <Label>Footer Note / Affiliation</Label>
            <Input
              value={theme.footer_note}
              onChange={(e) => setTheme({ ...theme, footer_note: e.target.value })}
              placeholder="Affiliated with Board of Secondary Education"
            />
          </div>
        </CardContent>
      </Card>

      {/* Save Button Bottom */}
      <div className="flex justify-end gap-3 pb-8">
        <Button variant="outline">Reset to Defaults</Button>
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
          {saving ? "Saving..." : saved ? "Saved!" : "Save All Changes"}
        </Button>
      </div>
    </div>
  );
}
