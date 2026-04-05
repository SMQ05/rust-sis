"use client";

import { useState } from "react";
import {
  Images, Upload, Trash2, Edit, CheckCircle, X, Tag, Filter,
  Plus, Save, ImageIcon
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

interface GalleryItem {
  id: string;
  title: string;
  category: string;
  active: boolean;
  alt: string;
}

const gradients = [
  "from-blue-400 to-blue-600", "from-purple-400 to-purple-600",
  "from-green-400 to-green-600", "from-orange-400 to-orange-600",
  "from-pink-400 to-pink-600", "from-teal-400 to-teal-600",
  "from-indigo-400 to-indigo-600", "from-red-400 to-red-600",
];

const initialGallery: GalleryItem[] = [
  { id: "1", title: "Main Building", category: "Campus", active: true, alt: "School main building" },
  { id: "2", title: "Library", category: "Campus", active: true, alt: "School library interior" },
  { id: "3", title: "Science Lab", category: "Campus", active: true, alt: "Modern science lab" },
  { id: "4", title: "Computer Lab", category: "Campus", active: false, alt: "Computer lab" },
  { id: "5", title: "Sports Day 2024", category: "Events", active: true, alt: "Annual sports day" },
  { id: "6", title: "Science Exhibition", category: "Events", active: true, alt: "Science projects" },
  { id: "7", title: "Drama Festival", category: "Events", active: true, alt: "School drama performance" },
  { id: "8", title: "Football Field", category: "Sports", active: true, alt: "School football field" },
  { id: "9", title: "Smart Classroom", category: "Classrooms", active: true, alt: "Interactive classroom" },
  { id: "10", title: "Trophy Cabinet", category: "Achievements", active: true, alt: "School trophies" },
  { id: "11", title: "Music Room", category: "Activities", active: true, alt: "Music room" },
  { id: "12", title: "Art Room", category: "Classrooms", active: false, alt: "Art studio" },
];

const categories = ["All", "Campus", "Events", "Sports", "Classrooms", "Achievements", "Activities"];

export default function WebsiteGalleryAdmin() {
  const [gallery, setGallery] = useState<GalleryItem[]>(initialGallery);
  const [activeCategory, setActiveCategory] = useState("All");
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState({ title: "", category: "", alt: "" });
  const [uploading, setUploading] = useState(false);
  const [saved, setSaved] = useState(false);

  const filtered = gallery.filter(
    g => activeCategory === "All" || g.category === activeCategory
  );

  const active = gallery.filter(g => g.active).length;
  const inactive = gallery.filter(g => !g.active).length;

  const toggleSelect = (id: string) => {
    setSelectedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleActive = (id: string) => {
    setGallery(prev => prev.map(g => g.id === id ? { ...g, active: !g.active } : g));
  };

  const deleteSelected = () => {
    setGallery(prev => prev.filter(g => !selectedIds.has(g.id)));
    setSelectedIds(new Set());
  };

  const startEdit = (item: GalleryItem) => {
    setEditingId(item.id);
    setEditForm({ title: item.title, category: item.category, alt: item.alt });
  };

  const saveEdit = () => {
    setGallery(prev => prev.map(g => g.id === editingId ? { ...g, ...editForm } : g));
    setEditingId(null);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  const simulateUpload = async () => {
    setUploading(true);
    await new Promise(r => setTimeout(r, 1500));
    const newItem: GalleryItem = {
      id: Date.now().toString(),
      title: "New Photo",
      category: activeCategory === "All" ? "Campus" : activeCategory,
      active: true,
      alt: "New photo",
    };
    setGallery(prev => [newItem, ...prev]);
    setUploading(false);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Gallery Manager</h1>
          <p className="text-gray-500 text-sm mt-0.5">Manage photos displayed on your school website</p>
        </div>
        <div className="flex items-center gap-2">
          {saved && <span className="text-sm text-green-600 flex items-center gap-1"><CheckCircle className="h-4 w-4" /> Saved</span>}
          {selectedIds.size > 0 && (
            <Button size="sm" variant="destructive" className="gap-2" onClick={deleteSelected}>
              <Trash2 className="h-4 w-4" /> Delete ({selectedIds.size})
            </Button>
          )}
          <Button size="sm" className="gap-2" onClick={simulateUpload} disabled={uploading}>
            {uploading ? (
              <span className="flex items-center gap-2">
                <span className="animate-spin h-3 w-3 border-2 border-white border-t-transparent rounded-full" />
                Uploading...
              </span>
            ) : (
              <><Upload className="h-4 w-4" /> Upload Photos</>
            )}
          </Button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-4">
        <Card><CardContent className="p-4 text-center"><div className="text-2xl font-bold text-gray-900">{gallery.length}</div><div className="text-xs text-gray-500">Total Photos</div></CardContent></Card>
        <Card><CardContent className="p-4 text-center"><div className="text-2xl font-bold text-green-600">{active}</div><div className="text-xs text-gray-500">Visible</div></CardContent></Card>
        <Card><CardContent className="p-4 text-center"><div className="text-2xl font-bold text-yellow-600">{inactive}</div><div className="text-xs text-gray-500">Hidden</div></CardContent></Card>
      </div>

      {/* Category Filter */}
      <div className="flex flex-wrap gap-2">
        {categories.map(cat => (
          <button
            key={cat}
            onClick={() => setActiveCategory(cat)}
            className={`px-3 py-1.5 rounded-full text-sm font-medium transition-colors ${
              activeCategory === cat ? "bg-blue-600 text-white" : "bg-white text-gray-600 border hover:bg-gray-50"
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Upload Zone */}
      <div
        className="border-2 border-dashed border-gray-200 rounded-xl p-8 text-center hover:border-blue-300 hover:bg-blue-50/30 transition-colors cursor-pointer"
        onClick={simulateUpload}
      >
        <Upload className="h-10 w-10 text-gray-300 mx-auto mb-2" />
        <p className="text-gray-500 text-sm">Click to upload photos, or drag & drop</p>
        <p className="text-gray-400 text-xs mt-1">PNG, JPG, WEBP up to 10MB each</p>
      </div>

      {/* Gallery Grid */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
        {filtered.map((item, idx) => (
          <div
            key={item.id}
            className={`group relative rounded-xl overflow-hidden border-2 transition-all ${
              selectedIds.has(item.id) ? "border-blue-500" : "border-transparent"
            } ${!item.active ? "opacity-50" : ""}`}
          >
            {/* Photo */}
            <div
              className={`bg-gradient-to-br ${gradients[idx % gradients.length]} aspect-square flex items-center justify-center cursor-pointer`}
              onClick={() => toggleSelect(item.id)}
            >
              <Images className="h-8 w-8 text-white/40" />
              {selectedIds.has(item.id) && (
                <div className="absolute inset-0 bg-blue-500/30 flex items-center justify-center">
                  <CheckCircle className="h-8 w-8 text-white" />
                </div>
              )}
            </div>

            {/* Info + Actions */}
            <div className="bg-white p-2">
              {editingId === item.id ? (
                <div className="space-y-1.5">
                  <Input value={editForm.title} onChange={e => setEditForm({ ...editForm, title: e.target.value })} className="h-6 text-xs px-2" />
                  <Select value={editForm.category} onValueChange={val => setEditForm({ ...editForm, category: val })}>
                    <SelectTrigger className="h-6 text-xs"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {categories.filter(c => c !== "All").map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                    </SelectContent>
                  </Select>
                  <div className="flex gap-1">
                    <Button size="sm" className="h-5 text-xs flex-1 px-1" onClick={saveEdit}>Save</Button>
                    <Button size="sm" variant="ghost" className="h-5 text-xs px-1" onClick={() => setEditingId(null)}>✕</Button>
                  </div>
                </div>
              ) : (
                <div>
                  <p className="text-xs font-medium text-gray-800 truncate">{item.title}</p>
                  <p className="text-xs text-gray-400">{item.category}</p>
                  <div className="flex items-center gap-1 mt-1.5">
                    <button
                      onClick={() => toggleActive(item.id)}
                      className={`text-xs px-1.5 py-0.5 rounded ${item.active ? "bg-green-100 text-green-700" : "bg-gray-100 text-gray-500"}`}
                    >
                      {item.active ? "Visible" : "Hidden"}
                    </button>
                    <button onClick={() => startEdit(item)} className="ml-auto text-gray-400 hover:text-blue-600">
                      <Edit className="h-3 w-3" />
                    </button>
                    <button onClick={() => setGallery(prev => prev.filter(g => g.id !== item.id))} className="text-gray-400 hover:text-red-500">
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
