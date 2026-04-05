"use client";

import { StatCard } from "@/components/dashboard/stat-card";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Users,
  AlertTriangle,
  MessageSquare,
  Calendar,
  Shield,
  TrendingDown,
} from "lucide-react";

const mockSessions = [
  { id: "1", student: "Ali Ahmed", type: "Academic", date: "Today 9:00 AM", status: "completed", followUp: "Mar 20" },
  { id: "2", student: "Sara Khan", type: "Behavioral", date: "Today 10:30 AM", status: "scheduled", followUp: null },
  { id: "3", student: "Hassan Malik", type: "Personal", date: "Today 2:00 PM", status: "scheduled", followUp: null },
  { id: "4", student: "Zainab Raza", type: "College Prep", date: "Tomorrow 9:00 AM", status: "scheduled", followUp: null },
];

const mockIncidents = [
  { id: "1", student: "Omar Khan", type: "Behavioral", severity: "high", date: "Feb 22", resolved: false, description: "Classroom disruption" },
  { id: "2", student: "Ayesha Ali", type: "Bullying", severity: "high", date: "Feb 20", resolved: false, description: "Verbal harassment" },
  { id: "3", student: "Hassan Raza", type: "Attendance", severity: "medium", date: "Feb 19", resolved: true, description: "Chronic tardiness" },
];

const mockAtRisk = [
  { id: "1", student: "Bob Miller", reason: "Low GPA (2.4)", alerts: 3, lastContact: "5 days ago" },
  { id: "2", student: "Diana Ross", reason: "Attendance < 80%", alerts: 2, lastContact: "2 days ago" },
  { id: "3", student: "Eve Wilson", reason: "Behavioral incidents", alerts: 4, lastContact: "1 week ago" },
];

export default function CounselorDashboard() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Counselor Dashboard</h1>
        <p className="text-muted-foreground">Student counseling, behavior tracking, and wellness management.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard title="Active Cases" value={28} icon={Users} description="Ongoing counseling" />
        <StatCard title="Today&apos;s Sessions" value={4} icon={Calendar} description="1 completed, 3 scheduled" />
        <StatCard title="At-Risk Students" value={8} icon={AlertTriangle} trend={{ value: -2, label: "from last month" }} />
        <StatCard title="Open Incidents" value={5} icon={Shield} description="Needs resolution" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Upcoming Sessions */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <MessageSquare size={18} />
              Counseling Sessions
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {mockSessions.map((s) => (
                <div key={s.id} className="flex items-center justify-between p-3 rounded-lg border">
                  <div>
                    <p className="text-sm font-medium">{s.student}</p>
                    <p className="text-xs text-muted-foreground">{s.type} • {s.date}</p>
                    {s.followUp && <p className="text-xs text-blue-600">Follow-up: {s.followUp}</p>}
                  </div>
                  <Badge variant={s.status === "completed" ? "success" : "secondary"}>{s.status}</Badge>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Behavior Incidents */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Shield size={18} />
              Behavior Incidents
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {mockIncidents.map((i) => (
                <div key={i.id} className="flex items-center justify-between p-3 rounded-lg border">
                  <div>
                    <p className="text-sm font-medium">{i.student}</p>
                    <p className="text-xs text-muted-foreground">{i.type} • {i.date} • {i.description}</p>
                  </div>
                  <div className="flex gap-2">
                    <Badge variant={i.severity === "high" ? "destructive" : "warning"}>{i.severity}</Badge>
                    <Badge variant={i.resolved ? "success" : "outline"}>{i.resolved ? "Resolved" : "Open"}</Badge>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* At-Risk Students */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <TrendingDown size={18} />
            At-Risk Students
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {mockAtRisk.map((s) => (
              <div key={s.id} className="p-4 rounded-lg border border-red-200 bg-red-50">
                <h4 className="font-medium text-sm">{s.student}</h4>
                <p className="text-xs text-muted-foreground mt-1">{s.reason}</p>
                <div className="flex items-center justify-between mt-2">
                  <Badge variant="destructive">{s.alerts} alerts</Badge>
                  <span className="text-xs text-muted-foreground">Last contact: {s.lastContact}</span>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
