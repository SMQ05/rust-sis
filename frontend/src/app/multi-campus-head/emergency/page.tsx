"use client";

import { useState } from "react";
import { api, endpoints } from "@/lib/api/client";
import { AlertTriangle, Send, Loader2, CheckCircle2, AlertCircle, ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function EmergencyPage() {
  const [form, setForm] = useState({ title: "", message: "", type: "alert", scope: "all" });
  const [sending, setSending] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState("");
  const [confirmed, setConfirmed] = useState(false);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!confirmed) { setError("Please confirm before sending an emergency alert."); return; }
    setSending(true);
    setSuccess(false);
    setError("");
    try {
      await api.post(endpoints.multiCampus.emergencyAlert, form);
      setSuccess(true);
      setForm({ title: "", message: "", type: "alert", scope: "all" });
      setConfirmed(false);
    } catch (err: any) {
      setError(err.message || "Failed to send emergency alert");
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-6 max-w-2xl">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 bg-red-100 rounded-lg flex items-center justify-center">
          <ShieldAlert className="w-6 h-6 text-red-600" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Emergency Alerts</h1>
          <p className="text-sm text-slate-500">Send urgent alerts to all campuses immediately</p>
        </div>
      </div>

      <div className="bg-red-50 border border-red-200 rounded-lg p-4">
        <div className="flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
          <div>
            <p className="text-sm font-semibold text-red-900">Emergency Use Only</p>
            <p className="text-xs text-red-700 mt-0.5">
              Emergency alerts are immediately broadcast to all selected campuses and will interrupt normal operations.
              Only use this for genuine emergencies such as safety threats, critical system failures, or urgent policy mandates.
            </p>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-lg border border-red-200 p-6">
        <form onSubmit={handleSend} className="space-y-5">
          {success && (
            <div className="flex items-center gap-2 bg-green-50 border border-green-200 text-green-800 px-4 py-3 rounded-lg text-sm">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              Emergency alert sent to all campuses!
            </div>
          )}
          {error && (
            <div className="flex items-center gap-2 bg-red-50 border border-red-200 text-red-800 px-4 py-3 rounded-lg text-sm">
              <AlertCircle className="w-4 h-4 shrink-0" />
              {error}
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Alert Title</label>
            <input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-red-500"
              placeholder="e.g. Campus Evacuation Required" />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Alert Type</label>
              <select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-red-500">
                <option value="alert">General Alert</option>
                <option value="evacuation">Evacuation</option>
                <option value="lockdown">Lockdown</option>
                <option value="safety">Safety Threat</option>
                <option value="system">System Outage</option>
                <option value="weather">Weather Emergency</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Scope</label>
              <select value={form.scope} onChange={(e) => setForm({ ...form, scope: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-red-500">
                <option value="all">All Campuses</option>
                <option value="staff">Staff Only</option>
                <option value="students">Students &amp; Parents</option>
                <option value="admins">Admins Only</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Emergency Message</label>
            <textarea required value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })}
              rows={4} className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-red-500"
              placeholder="Describe the emergency situation and required actions..." />
          </div>

          <div className="flex items-start gap-3 p-3 bg-red-50 border border-red-200 rounded-lg">
            <input type="checkbox" id="confirm" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)}
              className="mt-0.5 accent-red-600" />
            <label htmlFor="confirm" className="text-sm text-red-800 cursor-pointer">
              I confirm this is a genuine emergency and I authorize broadcasting this alert to all affected campuses.
            </label>
          </div>

          <Button type="submit" disabled={sending || !confirmed} className="w-full bg-red-600 hover:bg-red-700 text-white">
            {sending ? (
              <><Loader2 className="w-4 h-4 animate-spin mr-2" />Sending Emergency Alert...</>
            ) : (
              <><AlertTriangle className="w-4 h-4 mr-2" />Send Emergency Alert</>
            )}
          </Button>
        </form>
      </div>
    </div>
  );
}
