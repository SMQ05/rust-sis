"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Activity,
  Database,
  Wifi,
  Clock,
  AlertTriangle,
  CheckCircle2,
  Server,
  Zap,
} from "lucide-react";

const systemStats = [
  { label: "API Latency (p95)", value: "42ms", status: "healthy", icon: Zap },
  { label: "Active Connections", value: "1,247", status: "healthy", icon: Wifi },
  { label: "Error Rate (1h)", value: "0.02%", status: "healthy", icon: AlertTriangle },
  { label: "Error Rate (24h)", value: "0.05%", status: "healthy", icon: AlertTriangle },
];

const services = [
  { name: "API Server", status: "operational", uptime: "99.99%", latency: "12ms" },
  { name: "PostgreSQL Primary", status: "operational", uptime: "99.97%", latency: "3ms" },
  { name: "PostgreSQL Replica", status: "operational", uptime: "99.95%", latency: "5ms" },
  { name: "Redis Cache", status: "operational", uptime: "99.99%", latency: "1ms" },
  { name: "WebSocket Gateway", status: "operational", uptime: "99.98%", latency: "8ms" },
  { name: "S3 Storage (R2)", status: "operational", uptime: "99.99%", latency: "45ms" },
  { name: "Email Service", status: "degraded", uptime: "98.5%", latency: "320ms" },
  { name: "SMS Gateway", status: "operational", uptime: "99.9%", latency: "180ms" },
];

const dbStats = {
  size: "24.7 GB",
  connections: "42 / 100",
  avgQueryTime: "3.2ms",
  slowQueries24h: 7,
  cacheHitRatio: "97.8%",
  replicationLag: "0.2s",
};

const recentIncidents = [
  { id: "INC-01", title: "Email delivery delays", severity: "warning", started: "2025-02-25 14:00", status: "Investigating", detail: "SendGrid reporting elevated latency" },
  { id: "INC-02", title: "Scheduled maintenance completed", severity: "info", started: "2025-02-24 23:00", status: "Resolved", detail: "PostgreSQL version upgrade to 16.2" },
  { id: "INC-03", title: "API latency spike", severity: "warning", started: "2025-02-23 09:15", status: "Resolved", detail: "Caused by cache invalidation storm, mitigated" },
];

const statusColors: Record<string, string> = {
  operational: "text-green-400",
  degraded: "text-yellow-400",
  down: "text-red-400",
};

const statusIcons: Record<string, typeof CheckCircle2> = {
  operational: CheckCircle2,
  degraded: AlertTriangle,
  down: AlertTriangle,
};

const severityColors: Record<string, string> = {
  info: "bg-blue-500/20 text-blue-400 border-blue-600",
  warning: "bg-yellow-500/20 text-yellow-400 border-yellow-600",
  critical: "bg-red-500/20 text-red-400 border-red-600",
};

export default function SystemHealthPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white">System Health</h1>
        <p className="text-gray-400 mt-1">Real-time infrastructure monitoring and alerts.</p>
      </div>

      {/* Quick Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {systemStats.map((stat) => (
          <Card key={stat.label} className="border-gray-800 bg-[#0d0d14]">
            <CardContent className="p-4">
              <div className="flex items-center justify-between mb-2">
                <stat.icon className="h-4 w-4 text-gray-500" />
                <span className="flex items-center gap-1 text-xs text-green-400">
                  <CheckCircle2 className="h-3 w-3" /> Healthy
                </span>
              </div>
              <p className="text-2xl font-bold text-white">{stat.value}</p>
              <p className="text-xs text-gray-500 mt-1">{stat.label}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Services */}
        <Card className="border-gray-800 bg-[#0d0d14]">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-gray-300 flex items-center gap-2">
              <Server className="h-4 w-4" /> Service Status
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {services.map((svc) => {
                const StatusIcon = statusIcons[svc.status];
                return (
                  <div key={svc.name} className="flex items-center justify-between py-2 border-b border-gray-800 last:border-0">
                    <div className="flex items-center gap-2">
                      <StatusIcon className={`h-4 w-4 ${statusColors[svc.status]}`} />
                      <span className="text-sm text-gray-200">{svc.name}</span>
                    </div>
                    <div className="flex items-center gap-4 text-xs text-gray-500">
                      <span>{svc.uptime}</span>
                      <span>{svc.latency}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>

        {/* Database Stats */}
        <Card className="border-gray-800 bg-[#0d0d14]">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-gray-300 flex items-center gap-2">
              <Database className="h-4 w-4" /> Database & Cache
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {Object.entries({
                "Database Size": dbStats.size,
                "Active Connections": dbStats.connections,
                "Avg Query Time": dbStats.avgQueryTime,
                "Slow Queries (24h)": String(dbStats.slowQueries24h),
                "Cache Hit Ratio": dbStats.cacheHitRatio,
                "Replication Lag": dbStats.replicationLag,
              }).map(([key, value]) => (
                <div key={key} className="flex items-center justify-between py-2 border-b border-gray-800 last:border-0">
                  <span className="text-sm text-gray-400">{key}</span>
                  <span className="text-sm font-medium text-white">{value}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Recent Incidents */}
      <Card className="border-gray-800 bg-[#0d0d14]">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-medium text-gray-300 flex items-center gap-2">
            <AlertTriangle className="h-4 w-4" /> Recent Incidents
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {recentIncidents.map((incident) => (
              <div key={incident.id} className="flex items-start gap-3 rounded-lg border border-gray-800 p-3">
                <Badge className={`text-xs border shrink-0 mt-0.5 ${severityColors[incident.severity]}`}>
                  {incident.severity}
                </Badge>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-medium text-gray-200">{incident.title}</p>
                    <Badge className={`text-xs border ${incident.status === "Resolved" ? "bg-green-500/20 text-green-400 border-green-600" : "bg-yellow-500/20 text-yellow-400 border-yellow-600"}`}>
                      {incident.status}
                    </Badge>
                  </div>
                  <p className="text-xs text-gray-500 mt-1">{incident.detail}</p>
                  <p className="text-xs text-gray-600 mt-1">Started: {incident.started}</p>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
