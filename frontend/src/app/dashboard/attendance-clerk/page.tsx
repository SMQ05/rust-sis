"use client";

import { StatCard } from "@/components/dashboard/stat-card";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  ClipboardCheck,
  Users,
  AlertTriangle,
  CheckCircle,
  XCircle,
} from "lucide-react";

const mockGrades = [
  { grade: "Grade 6", sections: ["A", "B"], total: 90, present: 85, absent: 3, late: 2 },
  { grade: "Grade 7", sections: ["A", "B"], total: 88, present: 80, absent: 5, late: 3 },
  { grade: "Grade 8", sections: ["A", "B", "C"], total: 120, present: 112, absent: 4, late: 4 },
  { grade: "Grade 9", sections: ["A", "B"], total: 85, present: 78, absent: 5, late: 2 },
  { grade: "Grade 10", sections: ["A", "B"], total: 82, present: 76, absent: 4, late: 2 },
];

const mockAlerts = [
  { id: "1", student: "Ahmad Raza", grade: "Grade 9-B", absences: 12, status: "critical" },
  { id: "2", student: "Sara Malik", grade: "Grade 7-A", absences: 8, status: "warning" },
  { id: "3", student: "Omar Khan", grade: "Grade 8-C", absences: 10, status: "critical" },
  { id: "4", student: "Ayesha Shah", grade: "Grade 10-A", absences: 7, status: "warning" },
];

export default function AttendanceClerkDashboard() {
  const totalStudents = mockGrades.reduce((s, g) => s + g.total, 0);
  const totalPresent = mockGrades.reduce((s, g) => s + g.present, 0);
  const totalAbsent = mockGrades.reduce((s, g) => s + g.absent, 0);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Attendance Dashboard</h1>
        <p className="text-muted-foreground">Real-time attendance tracking and analytics across all grades.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard title="Total Students" value={totalStudents} icon={Users} />
        <StatCard title="Present Today" value={totalPresent} icon={CheckCircle} description={`${((totalPresent / totalStudents) * 100).toFixed(1)}% attendance`} />
        <StatCard title="Absent Today" value={totalAbsent} icon={XCircle} />
        <StatCard title="Chronic Absentees" value={4} icon={AlertTriangle} description="10+ absences this month" />
      </div>

      {/* Grade-wise Attendance */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <ClipboardCheck size={18} />
            Today&apos;s Attendance by Grade
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {mockGrades.map((g) => {
              const rate = ((g.present / g.total) * 100).toFixed(1);
              return (
                <div key={g.grade} className="flex items-center gap-4 p-3 rounded-lg border">
                  <div className="w-24">
                    <p className="text-sm font-medium">{g.grade}</p>
                    <p className="text-xs text-muted-foreground">Sections: {g.sections.join(", ")}</p>
                  </div>
                  <div className="flex-1">
                    <div className="h-4 bg-slate-100 rounded-full overflow-hidden">
                      <div className="h-full bg-green-500 rounded-full" style={{ width: `${rate}%` }} />
                    </div>
                  </div>
                  <div className="flex items-center gap-4 text-xs">
                    <span className="text-green-600 font-medium">{g.present} present</span>
                    <span className="text-red-600 font-medium">{g.absent} absent</span>
                    <span className="text-yellow-600 font-medium">{g.late} late</span>
                    <Badge variant={parseFloat(rate) >= 90 ? "success" : "warning"}>{rate}%</Badge>
                  </div>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* Chronic Absentee Alerts */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <AlertTriangle size={18} />
            Chronic Absentee Alerts
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {mockAlerts.map((a) => (
              <div key={a.id} className={`p-4 rounded-lg border ${a.status === "critical" ? "border-red-200 bg-red-50" : "border-yellow-200 bg-yellow-50"}`}>
                <h4 className="font-medium text-sm">{a.student}</h4>
                <p className="text-xs text-muted-foreground">{a.grade}</p>
                <div className="flex items-center justify-between mt-2">
                  <span className="text-sm font-bold">{a.absences} absences</span>
                  <Badge variant={a.status === "critical" ? "destructive" : "warning"}>{a.status}</Badge>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
