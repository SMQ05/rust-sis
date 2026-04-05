"use client";

import { useState } from "react";
import { api, endpoints } from "@/lib/api/client";
import { Send, Bell, Loader2, CheckCircle2, AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function NotificationsPage() {
  const [form, setForm] = useState({
    title: "",
    message: "",
    audience: "all",
    priority: "normal",
  });
  const [sending, setSending] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState("");

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    setSending(true);
    setSuccess(false);
    setError("");
    try {
      await api.post(endpoints.multiCampus.notifications, form);
      setSuccess(true);
      setForm({ title: "", message: "", audience: "all", priority: "normal" });
    } catch (err: any) {
      setError(err.message || "Failed to send notification");
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Send Notification</h1>
        <p className="text-sm text-slate-500 mt-1">Broadcast messages across all campuses in the network</p>
      </div>

      <div className="bg-white rounded-lg border border-slate-200 p-6">
        <form onSubmit={handleSend} className="space-y-5">
          {success && (
            <div className="flex items-center gap-2 bg-green-50 border border-green-200 text-green-800 px-4 py-3 rounded-lg text-sm">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              Notification sent successfully to all campuses!
            </div>
          )}
          {error && (
            <div className="flex items-center gap-2 bg-red-50 border border-red-200 text-red-800 px-4 py-3 rounded-lg text-sm">
              <AlertCircle className="w-4 h-4 shrink-0" />
              {error}
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Notification Title</label>
            <input
              required
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              placeholder="e.g. Important Policy Update"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Audience</label>
              <select
                value={form.audience}
                onChange={(e) => setForm({ ...form, audience: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                <option value="all">All Users (All Campuses)</option>
                <option value="owners">Institute Owners</option>
                <option value="admins">Admins</option>
                <option value="teachers">Teachers</option>
                <option value="students">Students</option>
                <option value="parents">Parents</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Priority</label>
              <select
                value={form.priority}
                onChange={(e) => setForm({ ...form, priority: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                <option value="low">Low</option>
                <option value="normal">Normal</option>
                <option value="high">High</option>
                <option value="urgent">Urgent</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Message</label>
            <textarea
              required
              value={form.message}
              onChange={(e) => setForm({ ...form, message: e.target.value })}
              rows={5}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              placeholder="Write your notification message here..."
            />
          </div>

          <div className="flex items-center gap-3">
            <Button type="submit" disabled={sending} className="bg-indigo-600 hover:bg-indigo-700">
              {sending ? (
                <><Loader2 className="w-4 h-4 animate-spin mr-2" />Sending...</>
              ) : (
                <><Send className="w-4 h-4 mr-2" />Send Notification</>
              )}
            </Button>
            <p className="text-xs text-slate-400">
              This will be broadcast to all selected recipients across all campuses.
            </p>
          </div>
        </form>
      </div>

      <div className="bg-indigo-50 border border-indigo-200 rounded-lg p-4">
        <div className="flex items-start gap-3">
          <Bell className="w-5 h-5 text-indigo-600 shrink-0 mt-0.5" />
          <div>
            <p className="text-sm font-medium text-indigo-900">Network Broadcast</p>
            <p className="text-xs text-indigo-700 mt-0.5">
              Notifications sent from this portal reach recipients across all campuses simultaneously.
              Use high/urgent priority sparingly for critical communications only.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
