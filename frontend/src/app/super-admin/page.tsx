"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Building2,
  Users,
  DollarSign,
  TrendingUp,
  Wifi,
  Clock,
  ArrowUpRight,
  ArrowDownRight,
  Activity,
} from "lucide-react";
import {
  LineChart,
  Line,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";

const kpiCards = [
  { title: "Active Tenants", value: "247", change: "+12", trend: "up", icon: Building2 },
  { title: "Total Students", value: "34,891", change: "+1,204", trend: "up", icon: Users },
  { title: "MRR", value: "$48,320", change: "+8.3%", trend: "up", icon: DollarSign },
  { title: "New This Month", value: "18", change: "+5", trend: "up", icon: TrendingUp },
  { title: "Active Connections", value: "1,247", change: "-23", trend: "down", icon: Wifi },
  { title: "Uptime (30d)", value: "99.97%", change: "+0.02%", trend: "up", icon: Clock },
];

const tenantGrowthData = [
  { month: "Mar", tenants: 180 }, { month: "Apr", tenants: 190 },
  { month: "May", tenants: 198 }, { month: "Jun", tenants: 205 },
  { month: "Jul", tenants: 210 }, { month: "Aug", tenants: 218 },
  { month: "Sep", tenants: 225 }, { month: "Oct", tenants: 230 },
  { month: "Nov", tenants: 234 }, { month: "Dec", tenants: 238 },
  { month: "Jan", tenants: 242 }, { month: "Feb", tenants: 247 },
];

const revenueData = [
  { month: "Mar", starter: 8200, professional: 18500, enterprise: 12000 },
  { month: "Apr", starter: 8800, professional: 19200, enterprise: 12500 },
  { month: "May", starter: 9100, professional: 20000, enterprise: 13000 },
  { month: "Jun", starter: 9500, professional: 21000, enterprise: 13500 },
  { month: "Jul", starter: 9800, professional: 22000, enterprise: 14000 },
  { month: "Aug", starter: 10200, professional: 23000, enterprise: 14200 },
  { month: "Sep", starter: 10500, professional: 23800, enterprise: 14500 },
  { month: "Oct", starter: 10800, professional: 24500, enterprise: 14800 },
  { month: "Nov", starter: 11000, professional: 25200, enterprise: 15000 },
  { month: "Dec", starter: 11300, professional: 25800, enterprise: 15200 },
  { month: "Jan", starter: 11500, professional: 26500, enterprise: 15500 },
  { month: "Feb", starter: 11820, professional: 21000, enterprise: 15500 },
];

const recentEvents = [
  { id: "1", action: "Tenant Created", detail: "Al-Hilal Academy (tenant_249)", time: "2m ago", type: "info" },
  { id: "2", action: "Plan Upgraded", detail: "Oxford Grammar → Professional", time: "18m ago", type: "success" },
  { id: "3", action: "Impersonation Granted", detail: "admin@oxford.edu by ops@sis.com", time: "45m ago", type: "warning" },
  { id: "4", action: "Payment Failed", detail: "Green Valley School – $199/mo", time: "1h ago", type: "error" },
  { id: "5", action: "Feature Flag Toggled", detail: "ai_scheduler enabled for Enterprise", time: "2h ago", type: "info" },
  { id: "6", action: "Tenant Suspended", detail: "Test School (non-payment)", time: "3h ago", type: "error" },
  { id: "7", action: "New Signup", detail: "City International School (trial)", time: "4h ago", type: "info" },
  { id: "8", action: "Data Export", detail: "GDPR request – Sunrise Academy", time: "5h ago", type: "warning" },
];

const planDistribution = [
  { plan: "Free", count: 42, color: "bg-gray-500" },
  { plan: "Starter", count: 89, color: "bg-blue-500" },
  { plan: "Professional", count: 78, color: "bg-purple-500" },
  { plan: "Enterprise", count: 38, color: "bg-amber-500" },
];

const eventTypeStyles: Record<string, string> = {
  info: "bg-blue-500/10 text-blue-400",
  success: "bg-green-500/10 text-green-400",
  warning: "bg-yellow-500/10 text-yellow-400",
  error: "bg-red-500/10 text-red-400",
};

export default function SuperAdminOverview() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white">Dashboard Overview</h1>
        <p className="text-gray-400 mt-1">System-wide metrics and activity.</p>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        {kpiCards.map((kpi) => (
          <Card key={kpi.title} className="border-gray-800 bg-[#0d0d14]">
            <CardContent className="p-4">
              <div className="flex items-center justify-between mb-2">
                <kpi.icon className="h-4 w-4 text-gray-500" />
                <span className={`flex items-center text-xs font-medium ${kpi.trend === "up" ? "text-green-400" : "text-red-400"}`}>
                  {kpi.change}
                  {kpi.trend === "up" ? <ArrowUpRight className="h-3 w-3 ml-0.5" /> : <ArrowDownRight className="h-3 w-3 ml-0.5" />}
                </span>
              </div>
              <p className="text-2xl font-bold text-white">{kpi.value}</p>
              <p className="text-xs text-gray-500 mt-1">{kpi.title}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Tenant Growth */}
        <Card className="border-gray-800 bg-[#0d0d14]">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-gray-300">Tenant Growth (12 months)</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={tenantGrowthData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1f2937" />
                  <XAxis dataKey="month" stroke="#6b7280" tick={{ fontSize: 12 }} />
                  <YAxis stroke="#6b7280" tick={{ fontSize: 12 }} />
                  <Tooltip contentStyle={{ backgroundColor: "#111827", border: "1px solid #374151", borderRadius: "8px", color: "#f3f4f6" }} />
                  <Line type="monotone" dataKey="tenants" stroke="#3b82f6" strokeWidth={2} dot={{ fill: "#3b82f6", r: 3 }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        {/* Revenue Trend */}
        <Card className="border-gray-800 bg-[#0d0d14]">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-gray-300">Revenue by Plan (12 months)</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={revenueData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1f2937" />
                  <XAxis dataKey="month" stroke="#6b7280" tick={{ fontSize: 12 }} />
                  <YAxis stroke="#6b7280" tick={{ fontSize: 12 }} tickFormatter={(v) => `$${(v / 1000).toFixed(0)}k`} />
                  <Tooltip contentStyle={{ backgroundColor: "#111827", border: "1px solid #374151", borderRadius: "8px", color: "#f3f4f6" }} formatter={(value) => [`$${Number(value).toLocaleString()}`, ""]} />
                  <Area type="monotone" dataKey="enterprise" stackId="1" stroke="#f59e0b" fill="#f59e0b" fillOpacity={0.3} />
                  <Area type="monotone" dataKey="professional" stackId="1" stroke="#8b5cf6" fill="#8b5cf6" fillOpacity={0.3} />
                  <Area type="monotone" dataKey="starter" stackId="1" stroke="#3b82f6" fill="#3b82f6" fillOpacity={0.3} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Bottom row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Plan Distribution */}
        <Card className="border-gray-800 bg-[#0d0d14]">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-gray-300">Plan Distribution</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {planDistribution.map((p) => (
                <div key={p.plan} className="flex items-center gap-3">
                  <div className="flex-1">
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-sm text-gray-300">{p.plan}</span>
                      <span className="text-sm font-medium text-white">{p.count}</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-gray-800">
                      <div
                        className={`h-full rounded-full ${p.color}`}
                        style={{ width: `${(p.count / 247) * 100}%` }}
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* System Events Feed */}
        <Card className="lg:col-span-2 border-gray-800 bg-[#0d0d14]">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardTitle className="text-sm font-medium text-gray-300">Recent System Events</CardTitle>
              <Badge variant="secondary" className="bg-gray-800 text-gray-400 border-gray-700">
                <Activity className="h-3 w-3 mr-1" />
                Live
              </Badge>
            </div>
          </CardHeader>
          <CardContent>
            <div className="space-y-2 max-h-72 overflow-y-auto">
              {recentEvents.map((event) => (
                <div key={event.id} className="flex items-start gap-3 rounded-lg p-2 hover:bg-gray-800/50 transition-colors">
                  <div className={`mt-0.5 rounded-full px-2 py-0.5 text-[10px] font-medium ${eventTypeStyles[event.type]}`}>
                    {event.type}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-gray-200">{event.action}</p>
                    <p className="text-xs text-gray-500 truncate">{event.detail}</p>
                  </div>
                  <span className="text-xs text-gray-600 whitespace-nowrap">{event.time}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
