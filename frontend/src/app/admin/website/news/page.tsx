"use client";

import { useState } from "react";
import {
  Newspaper, Plus, Edit, Trash2, Eye, EyeOff, Save,
  CheckCircle, Calendar, Tag, X, Image as ImageIcon
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";

interface NewsItem {
  id: string;
  title: string;
  excerpt: string;
  category: string;
  date: string;
  published: boolean;
  featured: boolean;
  type: "news" | "event";
  event_date?: string;
  event_location?: string;
}

const initial: NewsItem[] = [
  { id: "1", title: "Annual Science Exhibition 2024", excerpt: "Students showcase innovative science projects...", category: "Events", date: "2024-03-15", published: true, featured: true, type: "news" },
  { id: "2", title: "Board Examination Results – 95% Pass Rate", excerpt: "Exceptional board results this year...", category: "Academics", date: "2024-03-10", published: true, featured: true, type: "news" },
  { id: "3", title: "Admissions Open for 2024-25", excerpt: "Applications now accepted for new session...", category: "Admissions", date: "2024-03-05", published: true, featured: false, type: "news" },
  { id: "4", title: "Annual Sports Day", excerpt: "Join us for a day of sportsmanship and fun.", category: "Sports", date: "2024-03-30", published: true, featured: false, type: "event", event_date: "March 30, 2024", event_location: "School Sports Ground" },
  { id: "5", title: "Parent-Teacher Conference", excerpt: "Quarterly meeting for parents and teachers.", category: "Academic", date: "2024-03-25", published: true, featured: false, type: "event", event_date: "March 25, 2024", event_location: "School Hall" },
];

const categories = ["General", "Academics", "Events", "Sports", "Admissions", "Achievements", "Facilities", "Student Life"];

const emptyForm: Omit<NewsItem, "id"> = {
  title: "",
  excerpt: "",
  category: "General",
  date: new Date().toISOString().split("T")[0],
  published: false,
  featured: false,
  type: "news",
  event_date: "",
  event_location: "",
};

export default function WebsiteNewsAdmin() {
  const [items, setItems] = useState<NewsItem[]>(initial);
  const [activeTab, setActiveTab] = useState<"news" | "event">("news");
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<Omit<NewsItem, "id">>(emptyForm);
  const [saved, setSaved] = useState(false);

  const filtered = items.filter(i => i.type === activeTab);

  const handleSave = () => {
    if (editingId) {
      setItems(prev => prev.map(i => i.id === editingId ? { ...form, id: editingId } : i));
    } else {
      setItems(prev => [...prev, { ...form, id: Date.now().toString() }]);
    }
    setShowForm(false);
    setEditingId(null);
    setForm(emptyForm);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  const startEdit = (item: NewsItem) => {
    setEditingId(item.id);
    const { id, ...rest } = item;
    setForm(rest);
    setShowForm(true);
  };

  const deleteItem = (id: string) => {
    setItems(prev => prev.filter(i => i.id !== id));
  };

  const togglePublish = (id: string) => {
    setItems(prev => prev.map(i => i.id === id ? { ...i, published: !i.published } : i));
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">News & Events</h1>
          <p className="text-gray-500 text-sm mt-0.5">Publish news articles and school events</p>
        </div>
        <div className="flex items-center gap-2">
          {saved && <span className="text-sm text-green-600 flex items-center gap-1"><CheckCircle className="h-4 w-4" /> Saved</span>}
          <Button size="sm" className="gap-2" onClick={() => { setForm({ ...emptyForm, type: activeTab }); setEditingId(null); setShowForm(true); }}>
            <Plus className="h-4 w-4" /> Add {activeTab === "news" ? "News" : "Event"}
          </Button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 bg-gray-100 p-1 rounded-lg w-fit">
        {(["news", "event"] as const).map(tab => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`px-4 py-1.5 rounded-md text-sm font-medium transition-all ${
              activeTab === tab ? "bg-white shadow text-gray-900" : "text-gray-500 hover:text-gray-700"
            }`}
          >
            {tab === "news" ? "News Articles" : "Events"}
          </button>
        ))}
      </div>

      <div className={`grid gap-6 ${showForm ? "lg:grid-cols-2" : "grid-cols-1"}`}>
        {/* List */}
        <div className="space-y-3">
          {filtered.length === 0 ? (
            <div className="text-center py-12 text-gray-500 bg-white rounded-xl border">
              <Newspaper className="h-10 w-10 mx-auto mb-3 opacity-30" />
              <p>No {activeTab === "news" ? "news articles" : "events"} yet</p>
              <Button size="sm" className="mt-3" onClick={() => { setForm({ ...emptyForm, type: activeTab }); setShowForm(true); }}>
                Add your first {activeTab === "news" ? "article" : "event"}
              </Button>
            </div>
          ) : filtered.map(item => (
            <Card key={item.id} className={`${!item.published ? "opacity-60" : ""} hover:shadow-sm transition-shadow`}>
              <CardContent className="p-4">
                <div className="flex items-start gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      {item.featured && (
                        <span className="text-xs bg-yellow-100 text-yellow-700 px-2 py-0.5 rounded-full font-medium">Featured</span>
                      )}
                      <span className="text-xs bg-gray-100 text-gray-600 px-2 py-0.5 rounded-full">{item.category}</span>
                      <span className="text-xs text-gray-400">{item.date}</span>
                    </div>
                    <h3 className="font-semibold text-gray-900 text-sm leading-tight mb-1">{item.title}</h3>
                    <p className="text-xs text-gray-500 line-clamp-1">{item.excerpt}</p>
                    {item.type === "event" && (
                      <div className="flex items-center gap-3 mt-1.5 text-xs text-gray-400">
                        {item.event_date && <span className="flex items-center gap-1"><Calendar className="h-3 w-3" />{item.event_date}</span>}
                        {item.event_location && <span>{item.event_location}</span>}
                      </div>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5 flex-shrink-0">
                    <Switch checked={item.published} onCheckedChange={() => togglePublish(item.id)} className="scale-75" />
                    <Button size="sm" variant="ghost" className="h-7 w-7 p-0" onClick={() => startEdit(item)}>
                      <Edit className="h-3.5 w-3.5" />
                    </Button>
                    <Button size="sm" variant="ghost" className="h-7 w-7 p-0 text-red-400 hover:text-red-600" onClick={() => deleteItem(item.id)}>
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Form */}
        {showForm && (
          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-base">{editingId ? "Edit" : "New"} {form.type === "news" ? "Article" : "Event"}</CardTitle>
                <button onClick={() => { setShowForm(false); setEditingId(null); setForm(emptyForm); }}>
                  <X className="h-4 w-4 text-gray-400" />
                </button>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <Label className="text-sm">Title *</Label>
                <Input value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} placeholder="Enter title..." className="mt-1" />
              </div>
              <div>
                <Label className="text-sm">Category</Label>
                <Select value={form.category} onValueChange={val => setForm({ ...form, category: val })}>
                  <SelectTrigger className="mt-1">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {categories.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-sm">Excerpt / Description *</Label>
                <Textarea value={form.excerpt} onChange={e => setForm({ ...form, excerpt: e.target.value })} rows={3} placeholder="Brief description..." className="mt-1" />
              </div>
              <div>
                <Label className="text-sm">Date</Label>
                <Input type="date" value={form.date} onChange={e => setForm({ ...form, date: e.target.value })} className="mt-1" />
              </div>
              {form.type === "event" && (
                <>
                  <div>
                    <Label className="text-sm">Event Date (display)</Label>
                    <Input value={form.event_date || ""} onChange={e => setForm({ ...form, event_date: e.target.value })} placeholder="e.g. March 30, 2024" className="mt-1" />
                  </div>
                  <div>
                    <Label className="text-sm">Location</Label>
                    <Input value={form.event_location || ""} onChange={e => setForm({ ...form, event_location: e.target.value })} placeholder="e.g. School Hall" className="mt-1" />
                  </div>
                </>
              )}
              <div className="flex items-center justify-between pt-2 border-t">
                <div className="flex items-center gap-4">
                  <div className="flex items-center gap-2">
                    <Switch checked={form.published} onCheckedChange={val => setForm({ ...form, published: val })} />
                    <Label className="text-sm text-gray-600">Published</Label>
                  </div>
                  <div className="flex items-center gap-2">
                    <Switch checked={form.featured} onCheckedChange={val => setForm({ ...form, featured: val })} />
                    <Label className="text-sm text-gray-600">Featured</Label>
                  </div>
                </div>
                <Button onClick={handleSave} className="bg-blue-600 hover:bg-blue-700 gap-2">
                  <Save className="h-4 w-4" /> Save
                </Button>
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
