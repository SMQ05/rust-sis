"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Select } from "@/components/ui/select";
import { useAuthStore } from "@/stores/auth";
import { apiFetch } from "@/lib/api";
import { Send, X, AlertTriangle, CheckCircle } from "lucide-react";

interface NotificationComposerProps {
  onClose: () => void;
  defaultRecipients?: string[];
}

export function NotificationComposer({ onClose, defaultRecipients = [] }: NotificationComposerProps) {
  const token = useAuthStore((s) => s.token);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [category, setCategory] = useState("manual");
  const [priority, setPriority] = useState("normal");
  const [deepLink, setDeepLink] = useState("");
  const [recipientIds, setRecipientIds] = useState(defaultRecipients.join(", "));
  const [sending, setSending] = useState(false);
  const [result, setResult] = useState<{ success: boolean; message: string } | null>(null);

  const handleSend = async () => {
    if (!title.trim() || !body.trim() || !recipientIds.trim()) return;
    setSending(true);
    setResult(null);

    try {
      const ids = recipientIds.split(",").map((id) => id.trim()).filter(Boolean);
      const res = await apiFetch<{ sent: number }>("/notifications/send", {
        method: "POST",
        token: token || undefined,
        body: JSON.stringify({
          recipient_ids: ids,
          title,
          body,
          category,
          priority,
          deep_link: deepLink || null,
        }),
      });
      setResult({ success: true, message: `Sent to ${res.sent} recipient(s)` });
      setTimeout(() => onClose(), 2000);
    } catch (e) {
      setResult({ success: false, message: "Failed to send notification" });
    } finally {
      setSending(false);
    }
  };

  return (
    <Card className="border-slate-200 shadow-lg">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-base">Compose Notification</CardTitle>
          <button onClick={onClose} className="p-1 rounded hover:bg-slate-100">
            <X className="h-4 w-4 text-slate-400" />
          </button>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {result && (
          <div className={`flex items-center gap-2 p-3 rounded-lg text-sm ${result.success ? "bg-green-50 text-green-700" : "bg-red-50 text-red-700"}`}>
            {result.success ? <CheckCircle className="h-4 w-4" /> : <AlertTriangle className="h-4 w-4" />}
            {result.message}
          </div>
        )}

        <div className="space-y-2">
          <label className="text-sm font-medium text-slate-700">Recipients (comma-separated user IDs)</label>
          <Input
            value={recipientIds}
            onChange={(e) => setRecipientIds(e.target.value)}
            placeholder="user-id-1, user-id-2, ..."
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-2">
            <label className="text-sm font-medium text-slate-700">Category</label>
            <Select value={category} onChange={(e) => setCategory(e.target.value)}>
              <option value="manual">General</option>
              <option value="attendance">Attendance</option>
              <option value="assignment">Assignment</option>
              <option value="fee">Fee</option>
              <option value="event">Event</option>
            </Select>
          </div>
          <div className="space-y-2">
            <label className="text-sm font-medium text-slate-700">Priority</label>
            <Select value={priority} onChange={(e) => setPriority(e.target.value)}>
              <option value="normal">Normal</option>
              <option value="urgent">Urgent</option>
            </Select>
          </div>
        </div>

        <div className="space-y-2">
          <label className="text-sm font-medium text-slate-700">Title</label>
          <Input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Notification title"
          />
        </div>

        <div className="space-y-2">
          <label className="text-sm font-medium text-slate-700">Message</label>
          <textarea
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="Write your notification message..."
            rows={3}
            className="flex w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
          />
        </div>

        <div className="space-y-2">
          <label className="text-sm font-medium text-slate-700">Deep Link (optional)</label>
          <Input
            value={deepLink}
            onChange={(e) => setDeepLink(e.target.value)}
            placeholder="/student/assignments/123"
          />
        </div>

        {/* Preview */}
        {(title || body) && (
          <div className="rounded-lg border border-dashed border-slate-300 p-3 bg-slate-50">
            <p className="text-xs font-medium text-slate-400 mb-2">Preview</p>
            <div className="flex items-start gap-2">
              <div className="p-1.5 rounded-full bg-blue-50">
                <Send className="h-3 w-3 text-blue-600" />
              </div>
              <div>
                <p className="text-sm font-medium text-slate-900">{title || "Title"}</p>
                <p className="text-xs text-slate-500 mt-0.5">{body || "Message body"}</p>
                <div className="flex gap-1 mt-1">
                  <Badge className="text-[10px] bg-slate-100 text-slate-600 border-slate-200">{category}</Badge>
                  {priority === "urgent" && (
                    <Badge className="text-[10px] bg-red-100 text-red-600 border-red-200">urgent</Badge>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        <Button
          onClick={handleSend}
          disabled={sending || !title.trim() || !body.trim() || !recipientIds.trim()}
          className="w-full"
        >
          <Send className="h-4 w-4 mr-2" />
          {sending ? "Sending..." : "Send Notification"}
        </Button>
      </CardContent>
    </Card>
  );
}
