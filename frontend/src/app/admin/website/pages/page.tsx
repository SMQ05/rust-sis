"use client";

import { useState } from "react";
import {
  FileText, Eye, EyeOff, Settings, Plus, GripVertical,
  CheckCircle, AlertCircle, Edit, Globe, Save, ChevronDown
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

const defaultPages = [
  { id: "home", slug: "home", title: "Home Page", published: true, editable: true, sections: 6 },
  { id: "about", slug: "about", title: "About Us", published: true, editable: true, sections: 5 },
  { id: "admissions", slug: "admissions", title: "Admissions", published: true, editable: true, sections: 4 },
  { id: "faculty", slug: "faculty", title: "Faculty & Staff", published: true, editable: true, sections: 2 },
  { id: "news", slug: "news", title: "News & Articles", published: true, editable: true, sections: 1 },
  { id: "events", slug: "events", title: "Events Calendar", published: true, editable: true, sections: 1 },
  { id: "gallery", slug: "gallery", title: "Photo Gallery", published: true, editable: true, sections: 1 },
  { id: "notice-board", slug: "notice-board", title: "Notice Board", published: true, editable: true, sections: 1 },
  { id: "fee-structure", slug: "fee-structure", title: "Fee Structure", published: false, editable: true, sections: 3 },
  { id: "results", slug: "results", title: "Public Results", published: false, editable: true, sections: 2 },
  { id: "contact", slug: "contact", title: "Contact Us", published: true, editable: true, sections: 2 },
];

type Page = typeof defaultPages[0];

export default function WebsitePagesAdmin() {
  const [pages, setPages] = useState(defaultPages);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState({ title: "", meta_title: "", meta_description: "" });
  const [saved, setSaved] = useState(false);

  const togglePublish = (id: string) => {
    setPages(prev => prev.map(p => p.id === id ? { ...p, published: !p.published } : p));
  };

  const startEdit = (page: Page) => {
    setEditingId(page.id);
    setEditForm({ title: page.title, meta_title: page.title, meta_description: `Learn more about ${page.title} at our school.` });
  };

  const saveEdit = () => {
    setPages(prev => prev.map(p => p.id === editingId ? { ...p, title: editForm.title } : p));
    setEditingId(null);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  const published = pages.filter(p => p.published).length;

  const homeSections = [
    { id: "hero", name: "Hero Section", desc: "Main banner with headline, subtext, and CTA buttons", enabled: true },
    { id: "stats", name: "Statistics Bar", desc: "School stats — students, teachers, years", enabled: true },
    { id: "about_preview", name: "About Preview", desc: "Brief school intro with image", enabled: true },
    { id: "programs", name: "Programs/Grades", desc: "Cards showing available programs", enabled: true },
    { id: "testimonials", name: "Testimonials", desc: "Parent & student testimonials", enabled: false },
    { id: "news_preview", name: "Latest News Preview", desc: "3 recent news items from the blog", enabled: true },
    { id: "cta_banner", name: "Apply Now Banner", desc: "Call-to-action section for admissions", enabled: true },
    { id: "gallery_preview", name: "Gallery Preview", desc: "6-photo gallery preview", enabled: false },
  ];

  const [sections, setSections] = useState(homeSections);
  const [selectedPage, setSelectedPage] = useState("home");

  const toggleSection = (id: string) => {
    setSections(prev => prev.map(s => s.id === id ? { ...s, enabled: !s.enabled } : s));
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Pages & Content</h1>
          <p className="text-gray-500 text-sm mt-0.5">Manage website pages, publish/unpublish, and configure sections</p>
        </div>
        <div className="flex items-center gap-2">
          {saved && (
            <div className="flex items-center gap-1 text-green-600 text-sm">
              <CheckCircle className="h-4 w-4" /> Saved
            </div>
          )}
          <Button size="sm" variant="outline" className="gap-2">
            <Plus className="h-4 w-4" /> New Page
          </Button>
        </div>
      </div>

      {/* Summary */}
      <div className="grid grid-cols-3 gap-4">
        <Card>
          <CardContent className="p-4 text-center">
            <div className="text-2xl font-bold text-gray-900">{pages.length}</div>
            <div className="text-xs text-gray-500">Total Pages</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 text-center">
            <div className="text-2xl font-bold text-green-600">{published}</div>
            <div className="text-xs text-gray-500">Published</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 text-center">
            <div className="text-2xl font-bold text-yellow-600">{pages.length - published}</div>
            <div className="text-xs text-gray-500">Draft</div>
          </CardContent>
        </Card>
      </div>

      {/* Pages List */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">All Pages</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <div className="divide-y">
            {pages.map((page) => (
              <div key={page.id} className="flex items-center gap-4 px-5 py-4 hover:bg-gray-50">
                <GripVertical className="h-4 w-4 text-gray-300 cursor-move flex-shrink-0" />
                <div className="flex-1 min-w-0">
                  {editingId === page.id ? (
                    <div className="flex items-center gap-2">
                      <Input
                        value={editForm.title}
                        onChange={(e) => setEditForm({ ...editForm, title: e.target.value })}
                        className="h-7 text-sm max-w-xs"
                      />
                      <Button size="sm" className="h-7 text-xs" onClick={saveEdit}>Save</Button>
                      <Button size="sm" variant="ghost" className="h-7 text-xs" onClick={() => setEditingId(null)}>Cancel</Button>
                    </div>
                  ) : (
                    <div className="flex items-center gap-3">
                      <span className="font-medium text-gray-900 text-sm">{page.title}</span>
                      <span className="text-xs text-gray-400">/{page.slug}</span>
                      <span className="text-xs text-gray-400">{page.sections} sections</span>
                    </div>
                  )}
                </div>
                <div className="flex items-center gap-3 flex-shrink-0">
                  {page.published ? (
                    <span className="text-xs text-green-600 flex items-center gap-1">
                      <CheckCircle className="h-3.5 w-3.5" /> Live
                    </span>
                  ) : (
                    <span className="text-xs text-gray-400 flex items-center gap-1">
                      <AlertCircle className="h-3.5 w-3.5" /> Draft
                    </span>
                  )}
                  <Switch
                    checked={page.published}
                    onCheckedChange={() => togglePublish(page.id)}
                    className="scale-75"
                  />
                  <Button
                    size="sm"
                    variant="ghost"
                    className="h-7 text-xs gap-1"
                    onClick={() => startEdit(page)}
                  >
                    <Edit className="h-3.5 w-3.5" /> Edit
                  </Button>
                  <a href={`/demo-school/${page.slug}`} target="_blank" rel="noopener noreferrer">
                    <Button size="sm" variant="ghost" className="h-7 text-xs gap-1">
                      <Globe className="h-3.5 w-3.5" /> View
                    </Button>
                  </a>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Home Page Section Manager */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-base">Home Page Sections</CardTitle>
              <p className="text-xs text-gray-500 mt-0.5">Toggle and reorder sections on your home page</p>
            </div>
            <Button size="sm" className="gap-2">
              <Save className="h-4 w-4" /> Save Order
            </Button>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <div className="divide-y">
            {sections.map((section) => (
              <div key={section.id} className={`flex items-center gap-4 px-5 py-3.5 ${!section.enabled ? "opacity-50" : ""}`}>
                <GripVertical className="h-4 w-4 text-gray-300 cursor-move flex-shrink-0" />
                <div className="flex-1">
                  <div className="font-medium text-gray-900 text-sm">{section.name}</div>
                  <div className="text-xs text-gray-500">{section.desc}</div>
                </div>
                <div className="flex items-center gap-2 flex-shrink-0">
                  <span className={`text-xs ${section.enabled ? "text-green-600" : "text-gray-400"}`}>
                    {section.enabled ? "Visible" : "Hidden"}
                  </span>
                  <Switch
                    checked={section.enabled}
                    onCheckedChange={() => toggleSection(section.id)}
                    className="scale-75"
                  />
                  <Button size="sm" variant="ghost" className="h-7 text-xs">
                    <Edit className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* SEO Settings */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">SEO Settings</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <Label className="text-sm">Homepage Title Tag</Label>
            <Input defaultValue="Welcome to Our School | Excellence in Education" className="mt-1" />
          </div>
          <div>
            <Label className="text-sm">Homepage Meta Description</Label>
            <Textarea
              defaultValue="Join our school and give your child the best education. Apply now for admissions to Nursery through Grade 12."
              rows={2}
              className="mt-1"
            />
          </div>
          <div>
            <Label className="text-sm">Keywords</Label>
            <Input defaultValue="school admissions, education, Lahore school, best school" className="mt-1" />
          </div>
          <Button className="bg-blue-600 hover:bg-blue-700 gap-2">
            <Save className="h-4 w-4" /> Save SEO Settings
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
