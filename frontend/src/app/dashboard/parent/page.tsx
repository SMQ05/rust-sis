"use client";

import { StatCard } from "@/components/dashboard/stat-card";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Users, ClipboardCheck, DollarSign, MessageSquare } from "lucide-react";

export default function ParentDashboard() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Parent Dashboard</h1>
        <p className="text-muted-foreground">Monitor your child&apos;s academic progress.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard title="Children Enrolled" value={2} icon={Users} />
        <StatCard title="Attendance" value="95%" icon={ClipboardCheck} description="Average across children" />
        <StatCard title="Outstanding Fees" value="PKR 15,000" icon={DollarSign} />
        <StatCard title="Unread Messages" value={3} icon={MessageSquare} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Children Overview</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {[
                { name: "Ali Ahmed", grade: "Grade 8", gpa: "3.8", attendance: "97%", status: "Excellent" },
                { name: "Sara Ahmed", grade: "Grade 5", gpa: "3.5", attendance: "93%", status: "Good" },
              ].map((child) => (
                <div key={child.name} className="p-4 rounded-lg border">
                  <div className="flex items-center justify-between mb-2">
                    <div>
                      <p className="font-medium">{child.name}</p>
                      <p className="text-sm text-muted-foreground">{child.grade}</p>
                    </div>
                    <Badge variant="success">{child.status}</Badge>
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-sm">
                    <div>
                      <span className="text-muted-foreground">GPA: </span>
                      <span className="font-medium">{child.gpa}</span>
                    </div>
                    <div>
                      <span className="text-muted-foreground">Attendance: </span>
                      <span className="font-medium">{child.attendance}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Fee Summary</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {[
                { desc: "Tuition Fee - March", amount: "PKR 8,000", status: "Pending", due: "Mar 10" },
                { desc: "Lab Fee - Spring", amount: "PKR 3,000", status: "Pending", due: "Mar 15" },
                { desc: "Transport Fee - March", amount: "PKR 4,000", status: "Pending", due: "Mar 10" },
                { desc: "Tuition Fee - February", amount: "PKR 8,000", status: "Paid", due: "Feb 10" },
              ].map((fee) => (
                <div key={fee.desc} className="flex items-center justify-between p-3 rounded-lg border">
                  <div>
                    <p className="text-sm font-medium">{fee.desc}</p>
                    <p className="text-xs text-muted-foreground">Due: {fee.due}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-medium">{fee.amount}</p>
                    <Badge variant={fee.status === "Paid" ? "success" : "warning"} className="text-xs">
                      {fee.status}
                    </Badge>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
