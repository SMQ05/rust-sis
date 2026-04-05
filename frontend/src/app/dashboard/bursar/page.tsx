"use client";

import { StatCard } from "@/components/dashboard/stat-card";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Wallet,
  TrendingUp,
  Receipt,
  CreditCard,
  AlertTriangle,
  DollarSign,
} from "lucide-react";

const mockRevenue = [
  { month: "Sep", amount: 2100000 },
  { month: "Oct", amount: 2250000 },
  { month: "Nov", amount: 2180000 },
  { month: "Dec", amount: 1900000 },
  { month: "Jan", amount: 2400000 },
  { month: "Feb", amount: 2350000 },
];

const mockOverdue = [
  { id: "1", student: "Ahmad Ali", amount: 15000, days: 45, grade: "Grade 8" },
  { id: "2", student: "Sara Malik", amount: 8000, days: 30, grade: "Grade 10" },
  { id: "3", student: "Hassan Raza", amount: 22000, days: 60, grade: "Grade 9" },
  { id: "4", student: "Fatima Shah", amount: 5000, days: 15, grade: "Grade 7" },
];

const mockPayments = [
  { id: "1", from: "Parent A", amount: 25000, method: "EasyPaisa", time: "10m ago" },
  { id: "2", from: "Parent B", amount: 18000, method: "JazzCash", time: "25m ago" },
  { id: "3", from: "Parent C", amount: 30000, method: "Bank Transfer", time: "1h ago" },
  { id: "4", from: "Parent D", amount: 12000, method: "Cash", time: "2h ago" },
];

export default function BursarDashboard() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Bursar Dashboard</h1>
        <p className="text-muted-foreground">Financial management, fee collection, and payment tracking.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard title="Monthly Revenue" value="PKR 2.4M" icon={Wallet} trend={{ value: 12, label: "from last month" }} />
        <StatCard title="Collection Rate" value="87%" icon={TrendingUp} trend={{ value: 3, label: "improvement" }} />
        <StatCard title="Outstanding Fees" value="PKR 450K" icon={AlertTriangle} description="42 students" />
        <StatCard title="Today's Collections" value="PKR 85K" icon={CreditCard} description="12 payments" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Revenue Chart */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <DollarSign size={18} />
              Monthly Revenue Trend
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {mockRevenue.map((r) => (
                <div key={r.month} className="flex items-center gap-3">
                  <span className="text-sm w-10 text-muted-foreground">{r.month}</span>
                  <div className="flex-1 h-6 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-blue-500 rounded-full"
                      style={{ width: `${(r.amount / 2500000) * 100}%` }}
                    />
                  </div>
                  <span className="text-sm font-medium w-20 text-right">PKR {(r.amount / 1000000).toFixed(1)}M</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Overdue Fees */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <AlertTriangle size={18} />
              Overdue Fees
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {mockOverdue.map((o) => (
                <div key={o.id} className="flex items-center justify-between p-3 rounded-lg border">
                  <div>
                    <p className="text-sm font-medium">{o.student}</p>
                    <p className="text-xs text-muted-foreground">{o.grade} • {o.days} days overdue</p>
                  </div>
                  <span className="text-sm font-bold text-red-600">PKR {o.amount.toLocaleString()}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Recent Payments */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Receipt size={18} />
            Recent Payments
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {mockPayments.map((p) => (
              <div key={p.id} className="p-4 rounded-lg border">
                <div className="flex items-center justify-between mb-2">
                  <p className="text-sm font-medium">{p.from}</p>
                  <Badge variant="success">Received</Badge>
                </div>
                <p className="text-lg font-bold">PKR {p.amount.toLocaleString()}</p>
                <p className="text-xs text-muted-foreground">{p.method} • {p.time}</p>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
