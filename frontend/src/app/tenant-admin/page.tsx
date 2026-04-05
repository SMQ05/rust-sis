"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  School,
  Users,
  DollarSign,
  AlertTriangle,
  ArrowUpRight,
  ArrowDownRight,
  Plus,
  Megaphone,
  Download,
} from "lucide-react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from "recharts";

const kpiCards = [
  { title: "Total Schools", value: "12", change: "+2", trend: "up" as const, icon: School },
  { title: "Total Students", value: "34,891", change: "+1,204", trend: "up" as const, icon: Users },
  { title: "Collection Rate", value: "87.3%", change: "+2.1%", trend: "up" as const, icon: DollarSign },
  { title: "Compliance Alerts", value: "4", change: "+1", trend: "down" as const, icon: AlertTriangle },
];

const schoolPerformanceData = [
  { school: "Lincoln HS", attendance: 94, collection: 91, academic: 87 },
  { school: "Jefferson MS", attendance: 89, collection: 85, academic: 82 },
  { school: "Washington ES", attendance: 96, collection: 93, academic: 90 },
  { school: "Roosevelt HS", attendance: 91, collection: 78, academic: 85 },
  { school: "Adams MS", attendance: 88, collection: 82, academic: 79 },
  { school: "Madison ES", attendance: 95, collection: 90, academic: 92 },
];

const revenuePerSchoolData = [
  { school: "Lincoln HS", tuition: 42000, fees: 8500, other: 3200 },
  { school: "Jefferson MS", tuition: 35000, fees: 6800, other: 2100 },
  { school: "Washington ES", tuition: 38000, fees: 7200, other: 2800 },
  { school: "Roosevelt HS", tuition: 40000, fees: 8000, other: 3000 },
  { school: "Adams MS", tuition: 32000, fees: 6200, other: 1900 },
  { school: "Madison ES", tuition: 36000, fees: 7000, other: 2500 },
];

export default function TenantAdminOverview() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">District Overview</h1>
        <p className="text-slate-500 mt-1">Key metrics across all schools.</p>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {kpiCards.map((kpi) => (
          <Card key={kpi.title} className="border-slate-200 bg-white">
            <CardContent className="p-5">
              <div className="flex items-center justify-between mb-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-50">
                  <kpi.icon className="h-5 w-5 text-blue-600" />
                </div>
                <span
                  className={`flex items-center text-xs font-medium ${
                    kpi.title === "Compliance Alerts"
                      ? "text-red-500"
                      : kpi.trend === "up"
                        ? "text-green-600"
                        : "text-red-500"
                  }`}
                >
                  {kpi.change}
                  {kpi.title === "Compliance Alerts" ? (
                    <ArrowUpRight className="h-3 w-3 ml-0.5" />
                  ) : kpi.trend === "up" ? (
                    <ArrowUpRight className="h-3 w-3 ml-0.5" />
                  ) : (
                    <ArrowDownRight className="h-3 w-3 ml-0.5" />
                  )}
                </span>
              </div>
              <p className="text-2xl font-bold text-slate-900">{kpi.value}</p>
              <p className="text-xs text-slate-500 mt-1">{kpi.title}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* School Performance Comparison */}
        <Card className="border-slate-200 bg-white">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-slate-700">School Performance Comparison</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={schoolPerformanceData} barGap={2}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="school" stroke="#94a3b8" tick={{ fontSize: 11 }} />
                  <YAxis stroke="#94a3b8" tick={{ fontSize: 11 }} domain={[0, 100]} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#fff",
                      border: "1px solid #e2e8f0",
                      borderRadius: "8px",
                      color: "#334155",
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Bar dataKey="attendance" name="Attendance %" fill="#3b82f6" radius={[2, 2, 0, 0]} />
                  <Bar dataKey="collection" name="Collection %" fill="#06b6d4" radius={[2, 2, 0, 0]} />
                  <Bar dataKey="academic" name="Academic %" fill="#8b5cf6" radius={[2, 2, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        {/* Revenue per School */}
        <Card className="border-slate-200 bg-white">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-slate-700">Revenue per School</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={revenuePerSchoolData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="school" stroke="#94a3b8" tick={{ fontSize: 11 }} />
                  <YAxis stroke="#94a3b8" tick={{ fontSize: 11 }} tickFormatter={(v) => `$${(v / 1000).toFixed(0)}k`} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#fff",
                      border: "1px solid #e2e8f0",
                      borderRadius: "8px",
                      color: "#334155",
                    }}
                    formatter={(value) => [`$${Number(value).toLocaleString()}`, ""]}
                  />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Bar dataKey="tuition" name="Tuition" stackId="rev" fill="#3b82f6" radius={[0, 0, 0, 0]} />
                  <Bar dataKey="fees" name="Fees" stackId="rev" fill="#06b6d4" radius={[0, 0, 0, 0]} />
                  <Bar dataKey="other" name="Other" stackId="rev" fill="#94a3b8" radius={[2, 2, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Quick Actions */}
      <Card className="border-slate-200 bg-white">
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between">
            <CardTitle className="text-sm font-medium text-slate-700">Quick Actions</CardTitle>
            <Badge className="bg-blue-100 text-blue-700 border-blue-200">District</Badge>
          </div>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-3">
            <Button variant="outline" className="border-slate-200 text-slate-700 hover:bg-blue-50 hover:text-blue-700 hover:border-blue-200">
              <Plus className="h-4 w-4 mr-2" />
              Create School
            </Button>
            <Button variant="outline" className="border-slate-200 text-slate-700 hover:bg-blue-50 hover:text-blue-700 hover:border-blue-200">
              <Megaphone className="h-4 w-4 mr-2" />
              Bulk Announcement
            </Button>
            <Button variant="outline" className="border-slate-200 text-slate-700 hover:bg-blue-50 hover:text-blue-700 hover:border-blue-200">
              <Download className="h-4 w-4 mr-2" />
              Export Reports
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
