"use client";

import { useState } from "react";
import {
  Bell,
  Send,
  Users,
  Building2,
  Shield,
  AlertCircle,
  CheckCircle,
  Loader2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Separator } from "@/components/ui/separator";
import { adminApi } from "@/lib/api";

const TARGET_OPTIONS = [
  { id: "teachers", label: "All Teachers", icon: Users },
  { id: "staff", label: "All Staff", icon: Users },
  { id: "sub_admins", label: "Sub-Admins", icon: Shield },
  { id: "departments", label: "Specific Departments", icon: Building2 },
  { id: "roles", label: "Specific Roles", icon: Shield },
];

export default function AdminNotificationsPage() {
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [selectedTargets, setSelectedTargets] = useState<string[]>([]);
  const [sendEmail, setSendEmail] = useState(true);
  const [sendPush, setSendPush] = useState(true);
  const [sent, setSent] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [recipientCount, setRecipientCount] = useState<number | null>(null);

  const handleTargetToggle = (targetId: string) => {
    setSelectedTargets((prev) =>
      prev.includes(targetId)
        ? prev.filter((t) => t !== targetId)
        : [...prev, targetId]
    );
    // Reset recipient count when targets change
    setRecipientCount(null);
  };

  const handleSend = async () => {
    setLoading(true);
    setError(null);

    try {
      await adminApi.sendNotification({
        title,
        message: content,
        recipients: selectedTargets,
        sendEmail,
        sendPush,
      });

      setSent(true);
    } catch (err: any) {
      console.error("Failed to send notification:", err);
      setError(err?.message || "Failed to send notification. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const previewRecipients = async () => {
    if (selectedTargets.length === 0) return;
    
    try {
      const preview = await adminApi.previewNotification({
        title,
        message: content,
        targetAudience: selectedTargets,
      });
      setRecipientCount(preview.recipientCount);
    } catch (err) {
      console.error("Failed to preview recipients:", err);
      // Don't show error for preview failure, just don't update the count
    }
  };

  const getRecipientCount = () => {
    if (recipientCount !== null) return recipientCount;
    // Fallback calculation if preview hasn't loaded
    let count = 0;
    if (selectedTargets.includes("teachers")) count += 28;
    if (selectedTargets.includes("staff")) count += 45;
    if (selectedTargets.includes("sub_admins")) count += 3;
    if (selectedTargets.includes("departments")) count += 15;
    if (selectedTargets.includes("roles")) count += 10;
    return count;
  };

  const canSend = title && content && selectedTargets.length > 0 && !loading;

  if (sent) {
    return (
      <Card className="text-center py-12">
        <CardContent>
          <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <CheckCircle className="w-8 h-8 text-green-600" />
          </div>
          <h2 className="text-xl font-bold text-slate-900 mb-2">Notification Sent!</h2>
          <p className="text-slate-500 mb-6">
            Your notification has been sent to {getRecipientCount()} recipients.
          </p>
          <Button onClick={() => {
            setSent(false);
            setTitle("");
            setContent("");
            setSelectedTargets([]);
            setRecipientCount(null);
            setError(null);
          }}>
            Send Another
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Send Notification</h1>
        <p className="text-slate-500">Send notifications to staff members</p>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertCircle className="w-4 h-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      <Alert className="bg-amber-50 border-amber-200">
        <AlertCircle className="w-4 h-4 text-amber-600" />
        <AlertTitle className="text-amber-800">Staff-only Notifications</AlertTitle>
        <AlertDescription className="text-amber-700">
          As an Admin, you can only send notifications to teachers and staff.
          Notifications to students and parents require Institute Owner approval.
        </AlertDescription>
      </Alert>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Notification Content</CardTitle>
            <CardDescription>Compose your message</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="title">Title</Label>
              <Input
                id="title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Staff Meeting Tomorrow"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="content">Message</Label>
              <Textarea
                id="content"
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder="Enter your notification message..."
                rows={6}
              />
            </div>

            <Separator />

            <div className="space-y-3">
              <Label>Delivery Options</Label>
              <div className="flex items-center space-x-2">
                <Checkbox
                  id="email"
                  checked={sendEmail}
                  onCheckedChange={(checked) => setSendEmail(checked as boolean)}
                />
                <Label htmlFor="email" className="font-normal">
                  Send via Email
                </Label>
              </div>
              <div className="flex items-center space-x-2">
                <Checkbox
                  id="push"
                  checked={sendPush}
                  onCheckedChange={(checked) => setSendPush(checked as boolean)}
                />
                <Label htmlFor="push" className="font-normal">
                  Send Push Notification
                </Label>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Recipients</CardTitle>
            <CardDescription>Select who will receive this notification</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {TARGET_OPTIONS.map((target) => (
                <div
                  key={target.id}
                  className={`p-3 rounded-lg border cursor-pointer transition-colors ${
                    selectedTargets.includes(target.id)
                      ? "border-blue-500 bg-blue-50"
                      : "border-slate-200 hover:border-slate-300"
                  }`}
                  onClick={() => handleTargetToggle(target.id)}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <target.icon className="w-5 h-5 text-slate-500" />
                      <span className="font-medium">{target.label}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <Separator className="my-4" />

            <div className="bg-slate-50 p-4 rounded-lg">
              <div className="flex items-center justify-between">
                <span className="font-medium text-slate-700">Total Recipients</span>
                <span className="text-2xl font-bold text-slate-900">
                  {selectedTargets.length > 0 ? getRecipientCount() : 0}
                </span>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="flex justify-end gap-3">
        <Button 
          variant="outline" 
          onClick={() => {
            setTitle("");
            setContent("");
            setSelectedTargets([]);
            setRecipientCount(null);
            setError(null);
          }}
          disabled={loading}
        >
          Cancel
        </Button>
        <Button 
          onClick={handleSend} 
          disabled={!canSend}
        >
          {loading ? (
            <>
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              Sending...
            </>
          ) : (
            <>
              <Send className="w-4 h-4 mr-2" />
              Send Notification
            </>
          )}
        </Button>
      </div>
    </div>
  );
}
