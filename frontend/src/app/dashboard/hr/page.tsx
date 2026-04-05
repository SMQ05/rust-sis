"use client";

import { StatCard } from "@/components/dashboard/stat-card";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Users,
  Briefcase,
  Calendar,
  DollarSign,
  Clock,
  TrendingUp,
} from "lucide-react";

const mockEmployees = [
  { id: "1", name: "Sarah Khan", department: "Mathematics", position: "Senior Teacher", status: "active", tenure: "5 years" },
  { id: "2", name: "Ahmad Ali", department: "Science", position: "Lab Technician", status: "active", tenure: "3 years" },
  { id: "3", name: "Fatima Shah", department: "Admin", position: "Registrar", status: "active", tenure: "7 years" },
  { id: "4", name: "Hamza Raza", department: "IT", position: "System Admin", status: "active", tenure: "2 years" },
  { id: "5", name: "Zainab Malik", department: "English", position: "Teacher", status: "on-leave", tenure: "4 years" },
];

const mockLeaveRequests = [
  { id: "1", employee: "Zainab Malik", type: "Sick Leave", start: "Feb 24", end: "Feb 26", status: "approved" },
  { id: "2", employee: "Rashid Ahmed", type: "Personal", start: "Mar 1", end: "Mar 3", status: "pending" },
  { id: "3", employee: "Nadia Khan", type: "Maternity", start: "Mar 10", end: "Jun 10", status: "pending" },
];

const mockDepartments = [
  { name: "Mathematics", headcount: 12, budget: 1200000, utilization: 95 },
  { name: "Science", headcount: 10, budget: 1500000, utilization: 88 },
  { name: "English", headcount: 8, budget: 900000, utilization: 92 },
  { name: "Administration", headcount: 15, budget: 1800000, utilization: 78 },
  { name: "IT", headcount: 5, budget: 800000, utilization: 100 },
];

export default function HRDashboard() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">HR Dashboard</h1>
        <p className="text-muted-foreground">Staff management, payroll, leave tracking, and recruitment.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard title="Total Staff" value={89} icon={Users} description="72 full-time, 17 part-time" />
        <StatCard title="Monthly Payroll" value="PKR 4.2M" icon={DollarSign} />
        <StatCard title="Pending Leave" value={3} icon={Calendar} description="Awaiting approval" />
        <StatCard title="Retention Rate" value="92.3%" icon={TrendingUp} trend={{ value: 1.5, label: "from last year" }} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Staff Directory */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Briefcase size={18} />
              Staff Directory
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {mockEmployees.map((e) => (
                <div key={e.id} className="flex items-center justify-between p-3 rounded-lg border">
                  <div>
                    <p className="text-sm font-medium">{e.name}</p>
                    <p className="text-xs text-muted-foreground">{e.position} • {e.department} • {e.tenure}</p>
                  </div>
                  <Badge variant={e.status === "active" ? "success" : "warning"}>{e.status}</Badge>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Leave Requests */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Clock size={18} />
              Leave Requests
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {mockLeaveRequests.map((l) => (
                <div key={l.id} className="flex items-center justify-between p-3 rounded-lg border">
                  <div>
                    <p className="text-sm font-medium">{l.employee}</p>
                    <p className="text-xs text-muted-foreground">{l.type} • {l.start} to {l.end}</p>
                  </div>
                  <Badge variant={l.status === "approved" ? "success" : "warning"}>{l.status}</Badge>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Department Overview */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Department Overview</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-4">
            {mockDepartments.map((d) => (
              <div key={d.name} className="p-4 rounded-lg border">
                <h4 className="font-medium text-sm mb-2">{d.name}</h4>
                <div className="space-y-1 text-xs">
                  <div className="flex justify-between"><span className="text-muted-foreground">Staff</span><span className="font-medium">{d.headcount}</span></div>
                  <div className="flex justify-between"><span className="text-muted-foreground">Budget</span><span className="font-medium">PKR {(d.budget / 1000000).toFixed(1)}M</span></div>
                  <div className="flex justify-between"><span className="text-muted-foreground">Utilization</span><span className="font-medium">{d.utilization}%</span></div>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
