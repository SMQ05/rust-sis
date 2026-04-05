"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  Plus,
  Search,
  Edit2,
  Trash2,
  Pin,
  PinOff,
  Bell,
  BellOff,
  Eye,
  EyeOff,
  X,
  Save,
  RefreshCw,
  AlertTriangle,
  Info,
  Calendar,
  FileText,
  Download,
} from "lucide-react";

interface Notice {
  id: number;
  title: string;
  content: string;
  category: string;
  date: string;
  is_pinned: boolean;
  is_urgent: boolean;
  is_visible: boolean;
  attachment?: string;
}

const CATEGORIES = ["General", "Academic", "Exam", "Holiday", "Fee", "Urgent", "Sports", "Event"];

const initialNotices: Notice[] = [
  {
    id: 1,
    title: "School Reopening After Winter Break",
    content: "Dear Parents and Students, this is to inform you that school will reopen on January 8, 2025 after the winter vacation. All students must come in proper uniform.",
    category: "General",
    date: "2025-01-01",
    is_pinned: true,
    is_urgent: false,
    is_visible: true,
  },
  {
    id: 2,
    title: "Annual Examination Schedule Released",
    content: "The schedule for the Annual Examinations 2025 has been released. Please download the schedule from the link below. All students must carry their admit cards.",
    category: "Exam",
    date: "2025-01-05",
    is_pinned: true,
    is_urgent: true,
    is_visible: true,
    attachment: "exam_schedule_2025.pdf",
  },
  {
    id: 3,
    title: "Fee Submission Deadline",
    content: "Last date for fee submission for the month of January 2025 is January 15, 2025. A fine of Rs. 50/- per day will be charged after the due date.",
    category: "Fee",
    date: "2025-01-08",
    is_pinned: false,
    is_urgent: true,
    is_visible: true,
  },
  {
    id: 4,
    title: "Holiday Notice – Eid Milad-un-Nabi",
    content: "The school will remain closed on September 15, 2025 on the occasion of Eid Milad-un-Nabi. Classes will resume on September 16, 2025.",
    category: "Holiday",
    date: "2025-09-10",
    is_pinned: false,
    is_urgent: false,
    is_visible: true,
  },
  {
    id: 5,
    title: "Inter-School Science Competition",
    content: "Students from Grade 9-12 are invited to participate in the Inter-School Science Competition on February 20, 2025. Registration forms are available at the front office.",
    category: "Event",
    date: "2025-02-01",
    is_pinned: false,
    is_urgent: false,
    is_visible: false,
  },
];

const emptyNotice: Omit<Notice, "id"> = {
  title: "",
  content: "",
  category: "General",
  date: new Date().toISOString().split("T")[0],
  is_pinned: false,
  is_urgent: false,
  is_visible: true,
  attachment: "",
};

export default function NoticesAdminPage() {
  const [notices, setNotices] = useState<Notice[]>(initialNotices);
  const [search, setSearch] = useState("");
  const [filterCategory, setFilterCategory] = useState("All");
  const [filterVisibility, setFilterVisibility] = useState("All");
  const [showForm, setShowForm] = useState(false);
  const [editingNotice, setEditingNotice] = useState<Notice | null>(null);
  const [form, setForm] = useState<Omit<Notice, "id">>(emptyNotice);
  const [saving, setSaving] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState<number | null>(null);

  const filtered = notices.filter((n) => {
    const matchSearch =
      n.title.toLowerCase().includes(search.toLowerCase()) ||
      n.content.toLowerCase().includes(search.toLowerCase());
    const matchCat = filterCategory === "All" || n.category === filterCategory;
    const matchVis =
      filterVisibility === "All" ||
      (filterVisibility === "Visible" && n.is_visible) ||
      (filterVisibility === "Hidden" && !n.is_visible);
    return matchSearch && matchCat && matchVis;
  });

  const openCreate = () => {
    setEditingNotice(null);
    setForm(emptyNotice);
    setShowForm(true);
  };

  const openEdit = (notice: Notice) => {
    setEditingNotice(notice);
    setForm({ ...notice });
    setShowForm(true);
  };

  const closeForm = () => {
    setShowForm(false);
    setEditingNotice(null);
    setForm(emptyNotice);
  };

  const handleSave = async () => {
    setSaving(true);
    await new Promise((r) => setTimeout(r, 800));
    if (editingNotice) {
      setNotices((prev) =>
        prev.map((n) => (n.id === editingNotice.id ? { ...form, id: editingNotice.id } : n))
      );
    } else {
      const newId = Math.max(...notices.map((n) => n.id), 0) + 1;
      setNotices((prev) => [{ ...form, id: newId }, ...prev]);
    }
    setSaving(false);
    closeForm();
  };

  const togglePin = (id: number) => {
    setNotices((prev) =>
      prev.map((n) => (n.id === id ? { ...n, is_pinned: !n.is_pinned } : n))
    );
  };

  const toggleVisibility = (id: number) => {
    setNotices((prev) =>
      prev.map((n) => (n.id === id ? { ...n, is_visible: !n.is_visible } : n))
    );
  };

  const handleDelete = (id: number) => {
    setNotices((prev) => prev.filter((n) => n.id !== id));
    setDeleteConfirm(null);
  };

  const categoryColor = (cat: string) => {
    const map: Record<string, string> = {
      General: "bg-gray-100 text-gray-700",
      Academic: "bg-blue-100 text-blue-700",
      Exam: "bg-purple-100 text-purple-700",
      Holiday: "bg-green-100 text-green-700",
      Fee: "bg-orange-100 text-orange-700",
      Urgent: "bg-red-100 text-red-700",
      Sports: "bg-yellow-100 text-yellow-700",
      Event: "bg-pink-100 text-pink-700",
    };
    return map[cat] || "bg-gray-100 text-gray-700";
  };

  const stats = {
    total: notices.length,
    visible: notices.filter((n) => n.is_visible).length,
    pinned: notices.filter((n) => n.is_pinned).length,
    urgent: notices.filter((n) => n.is_urgent).length,
  };

  return (
    <div className="p-6 space-y-6 max-w-6xl">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Notice Board</h1>
          <p className="text-sm text-gray-500 mt-1">Manage notices published on the school website</p>
        </div>
        <Button onClick={openCreate} className="bg-blue-600 hover:bg-blue-700">
          <Plus className="h-4 w-4 mr-2" />
          New Notice
        </Button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: "Total Notices", value: stats.total, icon: FileText, color: "blue" },
          { label: "Visible", value: stats.visible, icon: Eye, color: "green" },
          { label: "Pinned", value: stats.pinned, icon: Pin, color: "orange" },
          { label: "Urgent", value: stats.urgent, icon: AlertTriangle, color: "red" },
        ].map(({ label, value, icon: Icon, color }) => (
          <Card key={label}>
            <CardContent className="p-4 flex items-center gap-3">
              <div className={`p-2 rounded-lg bg-${color}-100`}>
                <Icon className={`h-5 w-5 text-${color}-600`} />
              </div>
              <div>
                <p className="text-2xl font-bold text-gray-900">{value}</p>
                <p className="text-xs text-gray-500">{label}</p>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="p-4">
          <div className="flex flex-wrap gap-3">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
              <Input
                placeholder="Search notices..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-9"
              />
            </div>
            <div className="flex gap-2 flex-wrap">
              {["All", ...CATEGORIES].map((cat) => (
                <button
                  key={cat}
                  onClick={() => setFilterCategory(cat)}
                  className={`px-3 py-1.5 rounded-full text-xs font-medium transition-colors ${
                    filterCategory === cat
                      ? "bg-blue-600 text-white"
                      : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
            <select
              value={filterVisibility}
              onChange={(e) => setFilterVisibility(e.target.value)}
              className="px-3 py-1.5 border rounded-lg text-sm"
            >
              <option value="All">All Visibility</option>
              <option value="Visible">Visible Only</option>
              <option value="Hidden">Hidden Only</option>
            </select>
          </div>
        </CardContent>
      </Card>

      {/* Notices List */}
      <div className="space-y-3">
        {filtered.length === 0 && (
          <Card>
            <CardContent className="p-8 text-center text-gray-500">
              <Info className="h-10 w-10 mx-auto mb-3 text-gray-300" />
              No notices found matching your filters.
            </CardContent>
          </Card>
        )}

        {filtered.map((notice) => (
          <Card
            key={notice.id}
            className={`transition-all ${!notice.is_visible ? "opacity-60" : ""}`}
          >
            <CardContent className="p-4">
              <div className="flex items-start gap-3">
                <div className="flex flex-col gap-1 mt-1">
                  {notice.is_pinned && <Pin className="h-4 w-4 text-orange-500" />}
                  {notice.is_urgent && <AlertTriangle className="h-4 w-4 text-red-500" />}
                  {!notice.is_pinned && !notice.is_urgent && (
                    <Bell className="h-4 w-4 text-gray-300" />
                  )}
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap mb-1">
                    <h3 className="font-semibold text-gray-900">{notice.title}</h3>
                    <Badge className={`text-xs ${categoryColor(notice.category)}`}>
                      {notice.category}
                    </Badge>
                    {notice.is_urgent && (
                      <Badge className="text-xs bg-red-100 text-red-700">Urgent</Badge>
                    )}
                    {notice.is_pinned && (
                      <Badge className="text-xs bg-orange-100 text-orange-700">Pinned</Badge>
                    )}
                    {!notice.is_visible && (
                      <Badge className="text-xs bg-gray-100 text-gray-500">Hidden</Badge>
                    )}
                  </div>
                  <p className="text-sm text-gray-600 line-clamp-2">{notice.content}</p>
                  <div className="flex items-center gap-3 mt-2 text-xs text-gray-400">
                    <span className="flex items-center gap-1">
                      <Calendar className="h-3 w-3" />
                      {new Date(notice.date).toLocaleDateString("en-PK", {
                        day: "numeric",
                        month: "short",
                        year: "numeric",
                      })}
                    </span>
                    {notice.attachment && (
                      <span className="flex items-center gap-1 text-blue-500">
                        <Download className="h-3 w-3" />
                        Attachment
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-1 flex-shrink-0">
                  <button
                    onClick={() => togglePin(notice.id)}
                    title={notice.is_pinned ? "Unpin" : "Pin"}
                    className={`p-1.5 rounded hover:bg-gray-100 transition-colors ${
                      notice.is_pinned ? "text-orange-500" : "text-gray-400"
                    }`}
                  >
                    {notice.is_pinned ? <PinOff className="h-4 w-4" /> : <Pin className="h-4 w-4" />}
                  </button>
                  <button
                    onClick={() => toggleVisibility(notice.id)}
                    title={notice.is_visible ? "Hide" : "Show"}
                    className={`p-1.5 rounded hover:bg-gray-100 transition-colors ${
                      notice.is_visible ? "text-green-500" : "text-gray-400"
                    }`}
                  >
                    {notice.is_visible ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
                  </button>
                  <button
                    onClick={() => openEdit(notice)}
                    className="p-1.5 rounded hover:bg-gray-100 text-blue-500 transition-colors"
                  >
                    <Edit2 className="h-4 w-4" />
                  </button>
                  {deleteConfirm === notice.id ? (
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => handleDelete(notice.id)}
                        className="px-2 py-1 text-xs bg-red-500 text-white rounded hover:bg-red-600"
                      >
                        Confirm
                      </button>
                      <button
                        onClick={() => setDeleteConfirm(null)}
                        className="px-2 py-1 text-xs bg-gray-100 text-gray-600 rounded hover:bg-gray-200"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      onClick={() => setDeleteConfirm(notice.id)}
                      className="p-1.5 rounded hover:bg-gray-100 text-red-400 transition-colors"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Create / Edit Form Panel */}
      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
            <div className="p-6 border-b flex items-center justify-between">
              <h2 className="text-lg font-semibold text-gray-900">
                {editingNotice ? "Edit Notice" : "Create New Notice"}
              </h2>
              <button onClick={closeForm} className="p-1 rounded hover:bg-gray-100">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="p-6 space-y-5">
              <div className="space-y-2">
                <Label>Title *</Label>
                <Input
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  placeholder="Notice title..."
                />
              </div>

              <div className="space-y-2">
                <Label>Content *</Label>
                <Textarea
                  value={form.content}
                  onChange={(e) => setForm({ ...form, content: e.target.value })}
                  placeholder="Full notice content..."
                  rows={5}
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Category</Label>
                  <select
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value })}
                    className="w-full px-3 py-2 border rounded-lg text-sm"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-2">
                  <Label>Date</Label>
                  <Input
                    type="date"
                    value={form.date}
                    onChange={(e) => setForm({ ...form, date: e.target.value })}
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label>Attachment (Optional)</Label>
                <div className="flex gap-2">
                  <Input
                    value={form.attachment || ""}
                    onChange={(e) => setForm({ ...form, attachment: e.target.value })}
                    placeholder="Filename or URL of attached document"
                  />
                  <Button variant="outline" size="sm">
                    Upload
                  </Button>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-4">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.is_pinned}
                    onChange={(e) => setForm({ ...form, is_pinned: e.target.checked })}
                    className="w-4 h-4"
                  />
                  <span className="text-sm font-medium text-gray-700">Pin Notice</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.is_urgent}
                    onChange={(e) => setForm({ ...form, is_urgent: e.target.checked })}
                    className="w-4 h-4"
                  />
                  <span className="text-sm font-medium text-gray-700">Mark Urgent</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.is_visible}
                    onChange={(e) => setForm({ ...form, is_visible: e.target.checked })}
                    className="w-4 h-4"
                  />
                  <span className="text-sm font-medium text-gray-700">Visible</span>
                </label>
              </div>
            </div>

            <div className="p-6 border-t flex justify-end gap-3">
              <Button variant="outline" onClick={closeForm}>
                Cancel
              </Button>
              <Button
                onClick={handleSave}
                disabled={saving || !form.title || !form.content}
                className="bg-blue-600 hover:bg-blue-700"
              >
                {saving ? (
                  <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                ) : (
                  <Save className="h-4 w-4 mr-2" />
                )}
                {saving ? "Saving..." : editingNotice ? "Update Notice" : "Publish Notice"}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
