"use client";

import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Bell, Send, Users, Loader2, AlertCircle, CheckCircle,
  GraduationCap, UserCog, School, BookOpen, Shield,
} from "lucide-react";
import { instituteOwnerApi } from "@/lib/api";

/** Map frontend audience IDs → backend target_audience string */
const AUDIENCE_MAP: Record<string, string> = {
  entire_school: "entire_school",
  teachers:      "all_teachers",
  students:      "all_students",
  parents:       "all_parents",
  all_staff:     "entire_school",
  admins:        "entire_school",
};

const audienceOptions = [
  { id: "entire_school", label: "Entire School",  description: "All users (staff, students, parents)", icon: School },
  { id: "teachers",      label: "All Teachers",   description: "Teaching staff only",                 icon: BookOpen },
  { id: "students",      label: "All Students",   description: "Active students",                     icon: GraduationCap },
  { id: "parents",       label: "All Parents",    description: "Parent/guardian accounts",            icon: Users },
  { id: "admins",        label: "Administrators", description: "Admin and management staff",          icon: UserCog },
];

const priorityOptions = [
  { value: "low",       label: "Low",       badge: "bg-slate-100 text-slate-700 border-slate-200" },
  { value: "normal",    label: "Normal",    badge: "bg-blue-100  text-blue-700  border-blue-200" },
  { value: "high",      label: "High",      badge: "bg-amber-100 text-amber-700 border-amber-200" },
  { value: "emergency", label: "Emergency", badge: "bg-red-100   text-red-700   border-red-200" },
];

export default function NotificationsPage() {
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    title:          "",
    message:        "",
    targetAudience: [] as string[],
    priority:       "normal",
  });

  const handleAudienceToggle = (audienceId: string) => {
    setFormData((prev) => ({
      ...prev,
      targetAudience: prev.targetAudience.includes(audienceId)
        ? prev.targetAudience.filter((a) => a !== audienceId)
        : [...prev.targetAudience, audienceId],
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.title.trim()) {
      setError("Please enter a notification title");
      return;
    }
    if (!formData.message.trim()) {
      setError("Please enter a notification message");
      return;
    }
    if (formData.targetAudience.length === 0) {
      setError("Please select at least one target audience");
      return;
    }

    setLoading(true);
    setError(null);

    try {
      // Map first selected audience to backend value; backend deserializer handles arrays too
      const mappedAudience = AUDIENCE_MAP[formData.targetAudience[0]] ?? "entire_school";

      await instituteOwnerApi.broadcastNotification({
        title:          formData.title,
        message:        formData.message,
        targetAudience: formData.targetAudience, // backend accepts array via custom deserializer
        priority:       formData.priority,
        // Also send as snake_case for compatibility
        target_audience: mappedAudience,
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      } as any);

      setSent(true);
      setFormData({ title: "", message: "", targetAudience: [], priority: "normal" });
      setTimeout(() => setSent(false), 6000);
    } catch (err) {
      console.error("Failed to send notification:", err);
      setError("Failed to send notification. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const selectedCount = formData.targetAudience.length;
  const priorityInfo = priorityOptions.find(p => p.value === formData.priority);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Broadcast Notifications</h1>
        <p className="text-slate-500 text-sm">Send announcements to all users or specific groups in your institution</p>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertCircle className="w-4 h-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {sent && (
        <Alert className="bg-green-50 border-green-200">
          <CheckCircle className="w-4 h-4 text-green-600" />
          <AlertDescription className="text-green-800">
            <span className="font-medium">Notification sent successfully!</span> All selected recipients have been notified.
          </AlertDescription>
        </Alert>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="grid md:grid-cols-3 gap-6">
          {/* Left: Compose */}
          <div className="md:col-span-2 space-y-4">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <Bell className="w-5 h-5 text-blue-500" />
                  Compose Announcement
                </CardTitle>
                <CardDescription>Create the notification message to broadcast</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="title">
                    Subject / Title <span className="text-red-500">*</span>
                  </Label>
                  <Input
                    id="title"
                    value={formData.title}
                    onChange={(e) => setFormData((prev) => ({ ...prev, title: e.target.value }))}
                    placeholder="e.g. Important: School Closure Tomorrow"
                    required
                    maxLength={200}
                  />
                  <p className="text-xs text-slate-400">{formData.title.length}/200 characters</p>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="message">
                    Message Body <span className="text-red-500">*</span>
                  </Label>
                  <Textarea
                    id="message"
                    value={formData.message}
                    onChange={(e) => setFormData((prev) => ({ ...prev, message: e.target.value }))}
                    placeholder="Write your announcement here..."
                    rows={5}
                    required
                    maxLength={2000}
                  />
                  <p className="text-xs text-slate-400">{formData.message.length}/2000 characters</p>
                </div>

                <div className="space-y-1.5">
                  <Label>Priority Level</Label>
                  <Select value={formData.priority} onValueChange={(v) => setFormData(prev => ({ ...prev, priority: v }))}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {priorityOptions.map(p => (
                        <SelectItem key={p.value} value={p.value}>
                          <div className="flex items-center gap-2">
                            {p.value === "emergency" && <Shield className="w-3.5 h-3.5 text-red-600" />}
                            {p.label}
                          </div>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {priorityInfo && (
                    <p className="text-xs text-slate-500">
                      {formData.priority === "emergency"
                        ? "⚠️ Emergency notifications are flagged as urgent and shown prominently."
                        : formData.priority === "high"
                        ? "High priority notifications are highlighted in the recipient's feed."
                        : "Standard priority notification."}
                    </p>
                  )}
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Right: Audience */}
          <div className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <Users className="w-5 h-5 text-purple-500" />
                  Target Audience
                </CardTitle>
                <CardDescription>
                  {selectedCount === 0
                    ? "Select who receives this"
                    : `${selectedCount} group${selectedCount > 1 ? "s" : ""} selected`}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-2">
                {audienceOptions.map((option) => {
                  const Icon = option.icon;
                  const isChecked = formData.targetAudience.includes(option.id);
                  return (
                    <div
                      key={option.id}
                      onClick={() => handleAudienceToggle(option.id)}
                      className={`flex items-start gap-3 p-3 rounded-lg border cursor-pointer transition-colors ${
                        isChecked
                          ? "bg-blue-50 border-blue-200"
                          : "bg-white border-slate-100 hover:bg-slate-50"
                      }`}
                    >
                      <Checkbox
                        id={option.id}
                        checked={isChecked}
                        onCheckedChange={() => handleAudienceToggle(option.id)}
                        onClick={(e) => e.stopPropagation()}
                      />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1.5">
                          <Icon className={`w-3.5 h-3.5 ${isChecked ? "text-blue-600" : "text-slate-400"}`} />
                          <span className={`text-sm font-medium ${isChecked ? "text-blue-700" : "text-slate-700"}`}>
                            {option.label}
                          </span>
                        </div>
                        <p className="text-xs text-slate-400 mt-0.5">{option.description}</p>
                      </div>
                    </div>
                  );
                })}
              </CardContent>
            </Card>

            {/* Preview / Send */}
            <Card className={`border-2 ${formData.priority === "emergency" ? "border-red-300 bg-red-50" : formData.priority === "high" ? "border-amber-300 bg-amber-50" : "border-blue-200 bg-blue-50"}`}>
              <CardContent className="pt-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-slate-600">Priority</span>
                  <Badge className={`text-xs ${priorityInfo?.badge ?? ""}`}>
                    {priorityInfo?.label ?? "Normal"}
                  </Badge>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-slate-600">Recipients</span>
                  <span className="text-xs text-slate-700">
                    {selectedCount === 0 ? "None selected" : `${selectedCount} group${selectedCount > 1 ? "s" : ""}`}
                  </span>
                </div>
                <Button
                  type="submit"
                  disabled={loading || !formData.title.trim() || !formData.message.trim() || selectedCount === 0}
                  className={`w-full ${formData.priority === "emergency" ? "bg-red-600 hover:bg-red-700" : "bg-blue-600 hover:bg-blue-700"} text-white`}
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
              </CardContent>
            </Card>
          </div>
        </div>
      </form>
    </div>
  );
}
