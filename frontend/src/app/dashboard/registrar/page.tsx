"use client";

import { StatCard } from "@/components/dashboard/stat-card";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  FileText,
  Users,
  GraduationCap,
  Calendar,
  BookOpen,
  AlertTriangle,
} from "lucide-react";

const mockSchedule = [
  { id: "1", course: "Advanced Calculus", teacher: "John Smith", room: "302A", period: 1, days: "MWF", conflicts: 0 },
  { id: "2", course: "AP Physics", teacher: "Sarah Connor", room: "Lab 1", period: 2, days: "MWF", conflicts: 2 },
  { id: "3", course: "English Literature", teacher: "Emily Bronte", room: "105", period: 3, days: "TTh", conflicts: 0 },
  { id: "4", course: "World History", teacher: "Marcus Aurelius", room: "201", period: 1, days: "TTh", conflicts: 1 },
  { id: "5", course: "Biology", teacher: "Dr. Watson", room: "Lab 2", period: 4, days: "MWF", conflicts: 0 },
];

const mockTranscripts = [
  { id: "1", name: "Alice Johnson", gpa: 3.9, credits: 112, required: 130, status: "on-track", honors: "Cum Laude" },
  { id: "2", name: "Bob Miller", gpa: 2.4, credits: 85, required: 130, status: "at-risk", honors: "None" },
  { id: "3", name: "Charlie Davis", gpa: 3.5, credits: 120, required: 130, status: "on-track", honors: "Magna Cum Laude" },
  { id: "4", name: "Diana Ross", gpa: 3.7, credits: 128, required: 130, status: "on-track", honors: "Cum Laude" },
];

const mockApplications = [
  { id: "1", name: "Zara Khan", grade: "Grade 6", stage: "review", priority: "high", date: "Feb 15" },
  { id: "2", name: "Liam O'Connor", grade: "Grade 9", stage: "submitted", priority: "normal", date: "Feb 18" },
  { id: "3", name: "Aisha Patel", grade: "Grade 7", stage: "interview", priority: "high", date: "Feb 12" },
  { id: "4", name: "Noah Williams", grade: "Grade 10", stage: "accepted", priority: "normal", date: "Feb 10" },
];

export default function RegistrarDashboard() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Registrar Dashboard</h1>
        <p className="text-muted-foreground">Academic records, scheduling, and enrollment management.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard title="Total Enrolled" value={1247} icon={Users} trend={{ value: 5, label: "from last semester" }} />
        <StatCard title="Schedule Conflicts" value={3} icon={AlertTriangle} description="Needs resolution" />
        <StatCard title="Pending Transcripts" value={12} icon={FileText} />
        <StatCard title="Graduation On-Track" value="85%" icon={GraduationCap} trend={{ value: 2, label: "improvement" }} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Master Schedule */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Calendar size={18} />
              Master Schedule
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {mockSchedule.map((entry) => (
                <div key={entry.id} className="flex items-center justify-between p-3 rounded-lg border">
                  <div>
                    <p className="text-sm font-medium">{entry.course}</p>
                    <p className="text-xs text-muted-foreground">{entry.teacher} • {entry.room} • Period {entry.period} • {entry.days}</p>
                  </div>
                  {entry.conflicts > 0 ? (
                    <Badge variant="destructive">{entry.conflicts} conflicts</Badge>
                  ) : (
                    <Badge variant="success">Clear</Badge>
                  )}
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Transcript Overview */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <BookOpen size={18} />
              Graduation Tracking
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {mockTranscripts.map((t) => (
                <div key={t.id} className="flex items-center justify-between p-3 rounded-lg border">
                  <div>
                    <p className="text-sm font-medium">{t.name}</p>
                    <p className="text-xs text-muted-foreground">GPA: {t.gpa} • Credits: {t.credits}/{t.required} • {t.honors}</p>
                  </div>
                  <Badge variant={t.status === "on-track" ? "success" : "destructive"}>{t.status}</Badge>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Admissions Pipeline */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Admissions Pipeline</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {mockApplications.map((app) => (
              <div key={app.id} className="p-4 rounded-lg border hover:shadow-sm transition-shadow">
                <div className="flex items-center justify-between mb-2">
                  <h4 className="font-medium text-sm">{app.name}</h4>
                  <Badge variant={app.priority === "high" ? "destructive" : "secondary"}>{app.priority}</Badge>
                </div>
                <p className="text-xs text-muted-foreground mb-1">{app.grade} • Applied {app.date}</p>
                <Badge variant="outline" className="text-xs capitalize">{app.stage}</Badge>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
