"use client";

import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Calendar, Bell, ToggleRight, Save } from "lucide-react";

const academicTerms = [
  { term: "Term 1", start: "2025-04-01", end: "2025-06-30", status: "completed" },
  { term: "Term 2", start: "2025-07-15", end: "2025-09-30", status: "active" },
  { term: "Term 3", start: "2025-10-15", end: "2025-12-20", status: "upcoming" },
];

const holidays = [
  { name: "Independence Day", date: "2025-08-14" },
  { name: "Iqbal Day", date: "2025-11-09" },
  { name: "Quaid-e-Azam Day", date: "2025-12-25" },
];

interface FeatureToggle {
  id: string;
  label: string;
  description: string;
  enabled: boolean;
}

const initialToggles: FeatureToggle[] = [
  { id: "ai_reports", label: "AI-Powered Reports", description: "Enable AI-generated insights and student risk analysis.", enabled: true },
  { id: "parent_portal", label: "Parent Portal", description: "Allow parents to view grades, attendance, and communicate with teachers.", enabled: true },
  { id: "online_fees", label: "Online Fee Payment", description: "Enable online fee collection through JazzCash/EasyPaisa.", enabled: false },
  { id: "biometric", label: "Biometric Attendance", description: "Use biometric devices for staff and student attendance.", enabled: true },
  { id: "sms_alerts", label: "SMS Alerts", description: "Send automated SMS notifications for attendance and fee reminders.", enabled: true },
  { id: "exam_module", label: "Exam Management", description: "Enable exam scheduling, grading, and report card generation.", enabled: false },
];

export default function InstituteOwnerSettingsPage() {
  const [toggles, setToggles] = useState(initialToggles);
  const [whatsappNumber, setWhatsappNumber] = useState("+92 300 1234567");
  const [smsProvider, setSmsProvider] = useState("jazzcash");
  const [smsApiKey, setSmsApiKey] = useState("");

  function handleToggle(id: string) {
    setToggles((prev) => prev.map((t) => (t.id === id ? { ...t, enabled: !t.enabled } : t)));
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-amber-900">School Settings</h1>
        <p className="text-amber-700/60 mt-1">Configure your school&apos;s academic calendar, notifications, and features.</p>
      </div>

      <Tabs defaultValue="calendar">
        <TabsList className="bg-amber-100/60 border border-amber-200/60">
          <TabsTrigger value="calendar" className="data-[state=active]:bg-amber-600 data-[state=active]:text-white">
            <Calendar className="h-4 w-4 mr-1.5" />
            Academic Calendar
          </TabsTrigger>
          <TabsTrigger value="notifications" className="data-[state=active]:bg-amber-600 data-[state=active]:text-white">
            <Bell className="h-4 w-4 mr-1.5" />
            Notification Channels
          </TabsTrigger>
          <TabsTrigger value="features" className="data-[state=active]:bg-amber-600 data-[state=active]:text-white">
            <ToggleRight className="h-4 w-4 mr-1.5" />
            Feature Toggles
          </TabsTrigger>
        </TabsList>

        {/* Academic Calendar */}
        <TabsContent value="calendar" className="mt-4 space-y-4">
          <Card className="border-amber-200/60 bg-white">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-amber-900">Academic Terms</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {academicTerms.map((term) => (
                  <div key={term.term} className="flex items-center justify-between rounded-lg border border-amber-100 p-3">
                    <div>
                      <p className="text-sm font-medium text-amber-900">{term.term}</p>
                      <p className="text-xs text-amber-600">{term.start} — {term.end}</p>
                    </div>
                    <Badge
                      className={
                        term.status === "active"
                          ? "bg-amber-100 text-amber-700 border-amber-300"
                          : term.status === "completed"
                            ? "bg-green-100 text-green-700 border-green-200"
                            : "bg-gray-100 text-gray-600 border-gray-200"
                      }
                    >
                      {term.status}
                    </Badge>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          <Card className="border-amber-200/60 bg-white">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-amber-900">Holidays</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                {holidays.map((h) => (
                  <div key={h.name} className="flex items-center justify-between rounded-lg border border-amber-100 p-3">
                    <p className="text-sm font-medium text-amber-900">{h.name}</p>
                    <span className="text-xs text-amber-500">{h.date}</span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Notification Channels */}
        <TabsContent value="notifications" className="mt-4 space-y-4">
          <Card className="border-amber-200/60 bg-white">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-amber-900">WhatsApp Configuration</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="space-y-1.5">
                <label className="text-sm font-medium text-amber-800">Business WhatsApp Number</label>
                <Input
                  value={whatsappNumber}
                  onChange={(e) => setWhatsappNumber(e.target.value)}
                  className="border-amber-200 focus-visible:ring-amber-500"
                />
              </div>
              <Button className="bg-amber-600 hover:bg-amber-700 text-white">
                <Save className="h-4 w-4 mr-1.5" /> Save WhatsApp Config
              </Button>
            </CardContent>
          </Card>

          <Card className="border-amber-200/60 bg-white">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-amber-900">SMS Configuration</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="space-y-1.5">
                <label className="text-sm font-medium text-amber-800">SMS Provider</label>
                <select
                  value={smsProvider}
                  onChange={(e) => setSmsProvider(e.target.value)}
                  className="flex h-9 w-full rounded-md border border-amber-200 bg-transparent px-3 py-1 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500"
                >
                  <option value="jazzcash">JazzCash SMS</option>
                  <option value="easypaisa">EasyPaisa SMS</option>
                  <option value="twilio">Twilio</option>
                </select>
              </div>
              <div className="space-y-1.5">
                <label className="text-sm font-medium text-amber-800">API Key</label>
                <Input
                  type="password"
                  placeholder="Enter your SMS API key"
                  value={smsApiKey}
                  onChange={(e) => setSmsApiKey(e.target.value)}
                  className="border-amber-200 focus-visible:ring-amber-500"
                />
              </div>
              <Button className="bg-amber-600 hover:bg-amber-700 text-white">
                <Save className="h-4 w-4 mr-1.5" /> Save SMS Config
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Feature Toggles */}
        <TabsContent value="features" className="mt-4">
          <Card className="border-amber-200/60 bg-white">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-amber-900">Feature Toggles</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {toggles.map((t) => (
                  <div key={t.id} className="flex items-center justify-between rounded-lg border border-amber-100 p-4">
                    <div className="flex-1 mr-4">
                      <p className="text-sm font-medium text-amber-900">{t.label}</p>
                      <p className="text-xs text-amber-600/70 mt-0.5">{t.description}</p>
                    </div>
                    <button
                      onClick={() => handleToggle(t.id)}
                      className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full transition-colors ${
                        t.enabled ? "bg-amber-600" : "bg-gray-300"
                      }`}
                      role="switch"
                      aria-checked={t.enabled}
                    >
                      <span
                        className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition-transform ${
                          t.enabled ? "translate-x-5" : "translate-x-0.5"
                        } mt-0.5`}
                      />
                    </button>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
