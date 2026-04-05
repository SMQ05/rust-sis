/**
 * SaaS Super Admin Dashboard - Overview Page
 * 
 * System-level metrics and KPIs only - no tenant PII
 */

"use client";

import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Building2,
  Users,
  DollarSign,
  TrendingUp,
  Activity,
  Wifi,
  Clock,
  AlertCircle,
  CheckCircle,
  Server,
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
  BarChart,
  Bar,
  Cell,
} from "recharts";

// Mock data - in production, fetch from API
const tenantGrowthData = [
  { month: "Jan", tenants: 12, revenue: 2400 },
  { month: "Feb", tenants: 15, revenue: 3200 },
  { month: "Mar", tenants: 18, revenue: 4100 },
  { month: "Apr", tenants: 22, revenue: 5200 },
  { month: "May", tenants: 28, revenue: 6800 },
  { month: "Jun", tenants: 35, revenue: 8500 },
  { month: "Jul", tenants: 42, revenue: 10200 },
  { month: "Aug", tenants: 48, revenue: 11800 },
  { month: "Sep", tenants: 55, revenue: 13500 },
  { month: "Oct", tenants: 62, revenue: 15200 },
  { month: "Nov", tenants: 68, revenue: 16800 },
  { month: "Dec", tenants: 75, revenue: 18500 },
];

const subscriptionDistribution = [
  { name: "Free", value: 15, color: "#6b7280" },
  { name: "Starter", value: 25, color: "#3b82f6" },
  { name: "Professional", value: 40, color: "#8b5cf6" },
  { name: "Enterprise", value: 20, color: "#10b981" },
];

const recentEvents = [
  {
    id: 1,
    type: "tenant_created",
    message: "New tenant 'Greenfield Academy' created",
    timestamp: "2 minutes ago",
    severity: "info",
  },
  {
    id: 2,
    type: "plan_upgraded",
    message: "Sunrise School upgraded to Enterprise",
    timestamp: "15 minutes ago",
    severity: "success",
  },
  {
    id: 3,
    type: "impersonation",
    message: "Admin impersonation started for tenant #4521",
    timestamp: "1 hour ago",
    severity: "warning",
  },
  {
    id: 4,
    type: "error",
    message: "Database connection timeout - auto-resolved",
    timestamp: "2 hours ago",
    severity: "error",
  },
  {
    id: 5,
    type: "payment",
    message: "Invoice #12345 paid - $2,400",
    timestamp: "3 hours ago",
    severity: "success",
  },
];

interface DashboardStats {
  totalTenants: number;
  activeTenants: number;
  totalStudents: number;
  mrr: number;
  newTenantsThisMonth: number;
  activeConnections: number;
  uptime: number;
  errorRate: number;
}

export default function SaasDashboardPage() {
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState<DashboardStats | null>(null);

  useEffect(() => {
    // Simulate API fetch
    const fetchStats = async () => {
      await new Promise((resolve) => setTimeout(resolve, 1500));
      setStats({
        totalTenants: 75,
        activeTenants: 68,
        totalStudents: 45231,
        mrr: 18500,
        newTenantsThisMonth: 7,
        activeConnections: 1247,
        uptime: 99.97,
        errorRate: 0.02,
      });
      setLoading(false);
    };

    fetchStats();
  }, []);

  const formatCurrency = (value: number) =>
    new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
      minimumFractionDigits: 0,
    }).format(value);

  const formatNumber = (value: number) =>
    new Intl.NumberFormat("en-US").format(value);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">System Overview</h1>
          <p className="text-gray-400 mt-1">
            Real-time metrics and system health
          </p>
        </div>
        <Badge
          variant="outline"
          className="bg-green-500/10 text-green-400 border-green-500/30"
        >
          <Activity className="w-3 h-3 mr-1" />
          System Operational
        </Badge>
      </div>

      {/* KPI Cards */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <KPICard
          title="Total Active Tenants"
          value={stats?.totalTenants}
          loading={loading}
          icon={Building2}
          trend="+12%"
          trendUp={true}
        />
        <KPICard
          title="Total Students (Aggregate)"
          value={stats?.totalStudents}
          loading={loading}
          icon={Users}
          trend="+8.5%"
          trendUp={true}
          format="number"
        />
        <KPICard
          title="Monthly Recurring Revenue"
          value={stats?.mrr}
          loading={loading}
          icon={DollarSign}
          trend="+15%"
          trendUp={true}
          format="currency"
        />
        <KPICard
          title="New Tenants This Month"
          value={stats?.newTenantsThisMonth}
          loading={loading}
          icon={TrendingUp}
          trend="+3"
          trendUp={true}
        />
      </div>

      {/* Secondary KPIs */}
      <div className="grid gap-4 md:grid-cols-3">
        <SecondaryKPICard
          title="Active WebSocket Connections"
          value={stats?.activeConnections}
          loading={loading}
          icon={Wifi}
        />
        <SecondaryKPICard
          title="System Uptime (30d)"
          value={stats ? `${stats.uptime}%` : undefined}
          loading={loading}
          icon={Clock}
        />
        <SecondaryKPICard
          title="API Error Rate"
          value={stats ? `${stats.errorRate}%` : undefined}
          loading={loading}
          icon={AlertCircle}
        />
      </div>

      {/* Charts */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Tenant Growth Chart */}
        <Card className="bg-[#1a1a24] border-gray-800">
          <CardHeader>
            <CardTitle className="text-white flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-blue-400" />
              Tenant Growth (12 Months)
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-[300px]">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={tenantGrowthData}>
                  <defs>
                    <linearGradient id="colorTenants" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
                  <XAxis dataKey="month" stroke="#6b7280" fontSize={12} />
                  <YAxis stroke="#6b7280" fontSize={12} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#1a1a24",
                      border: "1px solid #374151",
                      borderRadius: "6px",
                    }}
                    labelStyle={{ color: "#fff" }}
                    itemStyle={{ color: "#3b82f6" }}
                  />
                  <Area
                    type="monotone"
                    dataKey="tenants"
                    stroke="#3b82f6"
                    fillOpacity={1}
                    fill="url(#colorTenants)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        {/* Revenue Chart */}
        <Card className="bg-[#1a1a24] border-gray-800">
          <CardHeader>
            <CardTitle className="text-white flex items-center gap-2">
              <DollarSign className="w-4 h-4 text-green-400" />
              Revenue Trend
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-[300px]">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={tenantGrowthData}>
                  <defs>
                    <linearGradient id="colorRevenue" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#10b981" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
                  <XAxis dataKey="month" stroke="#6b7280" fontSize={12} />
                  <YAxis
                    stroke="#6b7280"
                    fontSize={12}
                    tickFormatter={(value) => `$${value / 1000}k`}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#1a1a24",
                      border: "1px solid #374151",
                      borderRadius: "6px",
                    }}
                    labelStyle={{ color: "#fff" }}
                    itemStyle={{ color: "#10b981" }}
                    formatter={(value: number) => formatCurrency(value)}
                  />
                  <Area
                    type="monotone"
                    dataKey="revenue"
                    stroke="#10b981"
                    fillOpacity={1}
                    fill="url(#colorRevenue)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Subscription Distribution & Recent Events */}
      <div className="grid gap-6 lg:grid-cols-3">
        {/* Subscription Distribution */}
        <Card className="bg-[#1a1a24] border-gray-800">
          <CardHeader>
            <CardTitle className="text-white">Subscription Distribution</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-[250px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={subscriptionDistribution} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" stroke="#374151" horizontal={false} />
                  <XAxis type="number" stroke="#6b7280" fontSize={12} />
                  <YAxis
                    type="category"
                    dataKey="name"
                    stroke="#6b7280"
                    fontSize={12}
                    width={80}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#1a1a24",
                      border: "1px solid #374151",
                      borderRadius: "6px",
                    }}
                    labelStyle={{ color: "#fff" }}
                  />
                  <Bar dataKey="value" radius={[0, 4, 4, 0]}>
                    {subscriptionDistribution.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        {/* Recent System Events */}
        <Card className="bg-[#1a1a24] border-gray-800 lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-white flex items-center gap-2">
              <Server className="w-4 h-4 text-purple-400" />
              Recent System Events
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {recentEvents.map((event) => (
                <div
                  key={event.id}
                  className="flex items-start gap-3 p-3 rounded-lg bg-[#0d0d14] border border-gray-800"
                >
                  {event.severity === "info" && (
                    <div className="w-2 h-2 mt-2 rounded-full bg-blue-400" />
                  )}
                  {event.severity === "success" && (
                    <CheckCircle className="w-4 h-4 mt-1 text-green-400" />
                  )}
                  {event.severity === "warning" && (
                    <AlertCircle className="w-4 h-4 mt-1 text-yellow-400" />
                  )}
                  {event.severity === "error" && (
                    <AlertCircle className="w-4 h-4 mt-1 text-red-400" />
                  )}
                  <div className="flex-1 min-w-0">
                    <p className="text-sm text-gray-200">{event.message}</p>
                    <p className="text-xs text-gray-500 mt-1">{event.timestamp}</p>
                  </div>
                  <Badge
                    variant="outline"
                    className={cn(
                      "text-xs",
                      event.severity === "info" &&
                        "bg-blue-500/10 text-blue-400 border-blue-500/30",
                      event.severity === "success" &&
                        "bg-green-500/10 text-green-400 border-green-500/30",
                      event.severity === "warning" &&
                        "bg-yellow-500/10 text-yellow-400 border-yellow-500/30",
                      event.severity === "error" &&
                        "bg-red-500/10 text-red-400 border-red-500/30"
                    )}
                  >
                    {event.type}
                  </Badge>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

// Helper Components

function KPICard({
  title,
  value,
  loading,
  icon: Icon,
  trend,
  trendUp,
  format = "number",
}: {
  title: string;
  value: number | undefined;
  loading: boolean;
  icon: React.ElementType;
  trend: string;
  trendUp: boolean;
  format?: "number" | "currency";
}) {
  const formatValue = (val: number) => {
    if (format === "currency") {
      return new Intl.NumberFormat("en-US", {
        style: "currency",
        currency: "USD",
        minimumFractionDigits: 0,
      }).format(val);
    }
    return new Intl.NumberFormat("en-US").format(val);
  };

  return (
    <Card className="bg-[#1a1a24] border-gray-800">
      <CardContent className="p-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-blue-600/20">
              <Icon className="w-5 h-5 text-blue-400" />
            </div>
            <div>
              <p className="text-sm text-gray-400">{title}</p>
              {loading ? (
                <Skeleton className="h-7 w-24 mt-1 bg-gray-800" />
              ) : (
                <p className="text-2xl font-bold text-white">
                  {formatValue(value || 0)}
                </p>
              )}
            </div>
          </div>
          <Badge
            variant="outline"
            className={cn(
              "text-xs",
              trendUp
                ? "bg-green-500/10 text-green-400 border-green-500/30"
                : "bg-red-500/10 text-red-400 border-red-500/30"
            )}
          >
            {trend}
          </Badge>
        </div>
      </CardContent>
    </Card>
  );
}

function SecondaryKPICard({
  title,
  value,
  loading,
  icon: Icon,
}: {
  title: string;
  value: string | number | undefined;
  loading: boolean;
  icon: React.ElementType;
}) {
  return (
    <Card className="bg-[#1a1a24] border-gray-800">
      <CardContent className="p-4">
        <div className="flex items-center gap-3">
          <Icon className="w-5 h-5 text-gray-500" />
          <div>
            <p className="text-sm text-gray-400">{title}</p>
            {loading ? (
              <Skeleton className="h-5 w-16 mt-1 bg-gray-800" />
            ) : (
              <p className="text-lg font-semibold text-white">{value}</p>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

import { cn } from "@/lib/utils";
