"use client";

import { StatCard } from "@/components/dashboard/stat-card";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Heart,
  Activity,
  Pill,
  AlertTriangle,
  Syringe,
} from "lucide-react";

const mockVisits = [
  { id: "1", student: "Ali Ahmed", reason: "Headache", time: "9:15 AM", status: "treated", severity: "low" },
  { id: "2", student: "Zainab Raza", reason: "Stomach pain", time: "10:30 AM", status: "resting", severity: "medium" },
  { id: "3", student: "Omar Khan", reason: "Sports injury", time: "11:00 AM", status: "referred", severity: "high" },
  { id: "4", student: "Ayesha Malik", reason: "Allergic reaction", time: "11:45 AM", status: "treated", severity: "medium" },
  { id: "5", student: "Hassan Ali", reason: "Fever", time: "1:00 PM", status: "sent home", severity: "medium" },
];

const mockMedications = [
  { id: "1", student: "Sara Khan", medication: "Inhaler", schedule: "As needed", lastAdministered: "Today 10 AM" },
  { id: "2", student: "Ahmad Raza", medication: "EpiPen", schedule: "Emergency only", lastAdministered: "N/A" },
  { id: "3", student: "Fatima Shah", medication: "Insulin", schedule: "Before lunch", lastAdministered: "Today 12 PM" },
];

const mockImmunizations = [
  { grade: "Grade 6", complete: 45, pending: 3, overdue: 1 },
  { grade: "Grade 7", complete: 42, pending: 5, overdue: 2 },
  { grade: "Grade 8", complete: 48, pending: 1, overdue: 0 },
  { grade: "Grade 9", complete: 40, pending: 6, overdue: 3 },
];

const severityColors: Record<string, string> = {
  low: "success",
  medium: "warning",
  high: "destructive",
};

export default function NurseDashboard() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Clinic Dashboard</h1>
        <p className="text-muted-foreground">Student health, clinic visits, medications, and immunization tracking.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard title="Today&apos;s Visits" value={5} icon={Activity} description="3 treated, 1 referred, 1 sent home" />
        <StatCard title="Students on Medication" value={14} icon={Pill} description="Daily tracked" />
        <StatCard title="Immunization Compliance" value="94%" icon={Syringe} trend={{ value: 2, label: "from last month" }} />
        <StatCard title="Allergy Alerts" value={23} icon={AlertTriangle} description="Active alerts" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Today's Visits */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Heart size={18} />
              Today&apos;s Clinic Visits
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {mockVisits.map((v) => (
                <div key={v.id} className="flex items-center justify-between p-3 rounded-lg border">
                  <div>
                    <p className="text-sm font-medium">{v.student}</p>
                    <p className="text-xs text-muted-foreground">{v.reason} • {v.time}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant={severityColors[v.severity] as "success" | "warning" | "destructive"}>{v.severity}</Badge>
                    <Badge variant="outline" className="capitalize">{v.status}</Badge>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Medication Tracking */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Pill size={18} />
              Medication Tracking
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {mockMedications.map((m) => (
                <div key={m.id} className="p-3 rounded-lg border">
                  <div className="flex items-center justify-between mb-1">
                    <p className="text-sm font-medium">{m.student}</p>
                    <Badge variant="secondary">{m.medication}</Badge>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Schedule: {m.schedule} • Last: {m.lastAdministered}
                  </p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Immunization Status */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Syringe size={18} />
            Immunization Status by Grade
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {mockImmunizations.map((g) => (
              <div key={g.grade} className="p-4 rounded-lg border">
                <h4 className="font-medium text-sm mb-2">{g.grade}</h4>
                <div className="space-y-1 text-xs">
                  <div className="flex justify-between">
                    <span className="text-green-600">Complete</span><span className="font-medium">{g.complete}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-yellow-600">Pending</span><span className="font-medium">{g.pending}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-red-600">Overdue</span><span className="font-medium">{g.overdue}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
