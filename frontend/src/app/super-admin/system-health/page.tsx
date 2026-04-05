"use client";

import { useState, useEffect, useCallback } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Activity,
  Database,
  Wifi,
  AlertTriangle,
  CheckCircle2,
  Server,
  Zap,
  RefreshCw,
  Loader2,
  HardDrive,
} from "lucide-react";
import { saasOwnerApi } from "@/lib/api";

// Matches the actual backend response shape
interface HealthData {
  status: string;
  timestamp: string;
  database: {
    status: string;
    active_connections: number;
    idle_connections: number;
    max_connections: number;
    total_connections: number;
    database_size: string;
    avg_query_time_ms: number;
    slow_queries_24h: number;
    cache_hit_ratio: string;
  };
  redis: {
    status: string;
    connected: boolean;
    latency_ms: number;
    uptime_seconds: number | null;
    memory_used: string | null;
    total_keys: number | null;
  };
  api: {
    status: string;
    requests_per_minute: number;
    avg_response_time_ms: number;
    p95_response_time_ms: number;
    error_rate_1h: number;
    error_rate_24h: number;
    active_connections?: number;
  };
  disk: {
    status: string;
    total_space: string;
    used_space: string;
    free_space: string;
    usage_percentage: number;
  };
  errors: {
    errors_1h: number;
    errors_24h: number;
    errors_7d: number;
    critical_errors_24h: number;
    recent_errors: { message: string; count: number; last_seen?: string }[];
  };
}

interface ServiceStatus {
  name: string;
  status: string;
  uptime?: string;
  latency?: string;
}

interface Incident {
  id: string;
  title: string;
  severity: string;
  started: string;
  status: string;
  detail: string;
}

const statusColors: Record<string, string> = {
  operational: "text-green-400",
  healthy: "text-green-400",
  degraded: "text-yellow-400",
  warning: "text-yellow-400",
  down: "text-red-400",
  critical: "text-red-400",
  unhealthy: "text-red-400",
};

const statusBadgeColors: Record<string, string> = {
  healthy: "bg-green-500/20 text-green-400 border-green-600",
  operational: "bg-green-500/20 text-green-400 border-green-600",
  degraded: "bg-yellow-500/20 text-yellow-400 border-yellow-600",
  warning: "bg-yellow-500/20 text-yellow-400 border-yellow-600",
  down: "bg-red-500/20 text-red-400 border-red-600",
  critical: "bg-red-500/20 text-red-400 border-red-600",
  unhealthy: "bg-red-500/20 text-red-400 border-red-600",
};

const statusIcons: Record<string, typeof CheckCircle2> = {
  operational: CheckCircle2,
  healthy: CheckCircle2,
  degraded: AlertTriangle,
  warning: AlertTriangle,
  down: AlertTriangle,
  critical: AlertTriangle,
  unhealthy: AlertTriangle,
};

const severityColors: Record<string, string> = {
  info: "bg-blue-500/20 text-blue-400 border-blue-600",
  warning: "bg-yellow-500/20 text-yellow-400 border-yellow-600",
  critical: "bg-red-500/20 text-red-400 border-red-600",
};

export default function SystemHealthPage() {
  const [health, setHealth] = useState<HealthData | null>(null);
  const [services, setServices] = useState<ServiceStatus[]>([]);
  const [incidents, setIncidents] = useState<Incident[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchData = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError(null);

    try {
      const results = await Promise.allSettled([
        saasOwnerApi.getSystemHealth(),
        saasOwnerApi.getSystemServices(),
        saasOwnerApi.getSystemIncidents(),
      ]);

      if (results[0].status === "fulfilled") {
        setHealth(results[0].value as unknown as HealthData);
      }
      if (results[1].status === "fulfilled") {
        const svcData = results[1].value as unknown as ServiceStatus[];
        setServices(Array.isArray(svcData) ? svcData : []);
      }
      if (results[2].status === "fulfilled") {
        const incData = results[2].value as unknown as Incident[];
        setIncidents(Array.isArray(incData) ? incData : []);
      }
      if (results.every((r) => r.status === "rejected")) {
        setError("Failed to load system health data.");
      }
    } catch {
      setError("Failed to load system health data.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
    const interval = setInterval(() => fetchData(true), 30000);
    return () => clearInterval(interval);
  }, [fetchData]);

  // Build quick-stats from health data
  const systemStats = health
    ? [
        {
          label: "API Latency (p95)",
          value: `${health.api?.p95_response_time_ms ?? 0}ms`,
          status: (health.api?.p95_response_time_ms ?? 0) < 200 ? "healthy" : "degraded",
          icon: Zap,
        },
        {
          label: "DB Connections",
          value: `${health.database?.active_connections ?? 0} / ${health.database?.max_connections ?? 100}`,
          status: health.database?.status || "healthy",
          icon: Database,
        },
        {
          label: "Error Rate (1h)",
          value: `${(health.api?.error_rate_1h ?? 0).toFixed(2)}%`,
          status: (health.api?.error_rate_1h ?? 0) < 1 ? "healthy" : "degraded",
          icon: AlertTriangle,
        },
        {
          label: "Requests/min",
          value: String(health.api?.requests_per_minute ?? 0),
          status: "healthy",
          icon: Activity,
        },
      ]
    : [
        { label: "API Latency (p95)", value: "--", status: "healthy", icon: Zap },
        { label: "DB Connections", value: "--", status: "healthy", icon: Database },
        { label: "Error Rate (1h)", value: "--", status: "healthy", icon: AlertTriangle },
        { label: "Requests/min", value: "--", status: "healthy", icon: Activity },
      ];

  // Build services list from health data (if no services endpoint)
  const displayServices: ServiceStatus[] = services.length > 0 ? services : health ? [
    { name: "API Server", status: health.api?.status || "healthy", uptime: "—", latency: `${health.api?.avg_response_time_ms ?? 0}ms` },
    { name: "PostgreSQL", status: health.database?.status || "healthy", uptime: "—", latency: `${health.database?.avg_query_time_ms ?? 0}ms` },
    { name: "Redis Cache", status: health.redis?.status || (health.redis?.connected ? "healthy" : "down"), uptime: "—", latency: `${health.redis?.latency_ms ?? 0}ms` },
    { name: "Disk Storage", status: health.disk?.status || "healthy", uptime: "—", latency: "—" },
  ] : [];

  const dbStats = health ? {
    "Database Size": health.database?.database_size || "—",
    "Active Connections": `${health.database?.active_connections ?? 0} / ${health.database?.max_connections ?? 100}`,
    "Idle Connections": String(health.database?.idle_connections ?? 0),
    "Avg Query Time": `${(health.database?.avg_query_time_ms ?? 0).toFixed(1)}ms`,
    "Slow Queries (24h)": String(health.database?.slow_queries_24h ?? 0),
    "Cache Hit Ratio": health.database?.cache_hit_ratio || "—",
    "Redis Latency": `${health.redis?.latency_ms ?? 0}ms`,
    "Redis Keys": health.redis?.total_keys != null ? String(health.redis.total_keys) : "—",
    "Redis Memory": health.redis?.memory_used || "—",
  } : {};

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="h-8 w-8 animate-spin text-blue-500" />
        <span className="ml-3 text-gray-400">Loading system health...</span>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">System Health</h1>
          <p className="text-gray-400 mt-1">Real-time infrastructure monitoring and alerts.</p>
        </div>
        <div className="flex items-center gap-3">
          {health && (
            <Badge className={`text-xs border ${statusBadgeColors[health.status] || statusBadgeColors.healthy}`}>
              {(health.status || "unknown").toUpperCase()}
            </Badge>
          )}
          <Button
            onClick={() => fetchData(true)}
            disabled={refreshing}
            variant="outline"
            size="sm"
            className="border-gray-700 text-gray-300 hover:bg-gray-800"
          >
            <RefreshCw className={`h-4 w-4 mr-1 ${refreshing ? "animate-spin" : ""}`} />
            {refreshing ? "Refreshing..." : "Refresh"}
          </Button>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-yellow-800 bg-yellow-900/20 p-4">
          <p className="text-sm text-yellow-400">{error}</p>
        </div>
      )}

      {/* Quick Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {systemStats.map((stat) => (
          <Card key={stat.label} className="border-gray-800 bg-[#0d0d14]">
            <CardContent className="p-4">
              <div className="flex items-center justify-between mb-2">
                <stat.icon className="h-4 w-4 text-gray-500" />
                <span className={`flex items-center gap-1 text-xs ${
                  stat.status === "healthy" || stat.status === "operational" ? "text-green-400" : "text-yellow-400"
                }`}>
                  {stat.status === "healthy" || stat.status === "operational" ? (
                    <><CheckCircle2 className="h-3 w-3" /> Healthy</>
                  ) : (
                    <><AlertTriangle className="h-3 w-3" /> Degraded</>
                  )}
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
              {displayServices.length === 0 ? (
                <p className="text-sm text-gray-500 py-4 text-center">No services data</p>
              ) : (
                displayServices.map((svc) => {
                  const StatusIcon = statusIcons[svc.status] || CheckCircle2;
                  return (
                    <div key={svc.name} className="flex items-center justify-between py-2 border-b border-gray-800 last:border-0">
                      <div className="flex items-center gap-2">
                        <StatusIcon className={`h-4 w-4 ${statusColors[svc.status] || "text-gray-400"}`} />
                        <span className="text-sm text-gray-200">{svc.name}</span>
                      </div>
                      <div className="flex items-center gap-4 text-xs text-gray-500">
                        {svc.uptime && <span>{svc.uptime}</span>}
                        {svc.latency && <span>{svc.latency}</span>}
                        <Badge className={`text-xs border ${statusBadgeColors[svc.status] || statusBadgeColors.healthy}`}>
                          {svc.status}
                        </Badge>
                      </div>
                    </div>
                  );
                })
              )}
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
              {Object.keys(dbStats).length === 0 ? (
                <p className="text-sm text-gray-500 py-4 text-center">No database data</p>
              ) : (
                Object.entries(dbStats).map(([key, value]) => (
                  <div key={key} className="flex items-center justify-between py-1.5 border-b border-gray-800 last:border-0">
                    <span className="text-sm text-gray-400">{key}</span>
                    <span className="text-sm font-medium text-white">{value}</span>
                  </div>
                ))
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Disk Usage */}
      {health?.disk && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card className="border-gray-800 bg-[#0d0d14]">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-gray-300 flex items-center gap-2">
                <HardDrive className="h-4 w-4" /> Disk Usage
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-gray-400">Used / Total</span>
                  <span className="text-sm font-medium text-white">
                    {health.disk.used_space} / {health.disk.total_space}
                  </span>
                </div>
                <div className="w-full bg-gray-800 rounded-full h-2.5">
                  <div
                    className={`h-2.5 rounded-full ${
                      (health.disk.usage_percentage ?? 0) > 90 ? "bg-red-500" :
                      (health.disk.usage_percentage ?? 0) > 70 ? "bg-yellow-500" : "bg-green-500"
                    }`}
                    style={{ width: `${Math.min(health.disk.usage_percentage ?? 0, 100)}%` }}
                  />
                </div>
                <div className="flex justify-between text-xs text-gray-500">
                  <span>Free: {health.disk.free_space}</span>
                  <span>{(health.disk.usage_percentage ?? 0).toFixed(1)}% used</span>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="border-gray-800 bg-[#0d0d14]">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-gray-300 flex items-center gap-2">
                <AlertTriangle className="h-4 w-4" /> Error Summary
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                <div className="flex items-center justify-between py-1 border-b border-gray-800">
                  <span className="text-sm text-gray-400">Errors (1h)</span>
                  <span className="text-sm font-medium text-white">{health.errors?.errors_1h ?? 0}</span>
                </div>
                <div className="flex items-center justify-between py-1 border-b border-gray-800">
                  <span className="text-sm text-gray-400">Errors (24h)</span>
                  <span className="text-sm font-medium text-white">{health.errors?.errors_24h ?? 0}</span>
                </div>
                <div className="flex items-center justify-between py-1 border-b border-gray-800">
                  <span className="text-sm text-gray-400">Errors (7d)</span>
                  <span className="text-sm font-medium text-white">{health.errors?.errors_7d ?? 0}</span>
                </div>
                <div className="flex items-center justify-between py-1">
                  <span className="text-sm text-gray-400">Critical (24h)</span>
                  <span className={`text-sm font-medium ${(health.errors?.critical_errors_24h ?? 0) > 0 ? "text-red-400" : "text-white"}`}>
                    {health.errors?.critical_errors_24h ?? 0}
                  </span>
                </div>
                {(health.errors?.recent_errors?.length ?? 0) > 0 && (
                  <div className="mt-2 pt-2 border-t border-gray-800">
                    <p className="text-xs text-gray-500 mb-2">Recent Errors:</p>
                    {health.errors.recent_errors.slice(0, 3).map((err, i) => (
                      <div key={i} className="text-xs text-gray-400 py-1">
                        <span className="text-red-400 font-mono">×{err.count}</span>{" "}
                        {err.message}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Recent Incidents */}
      <Card className="border-gray-800 bg-[#0d0d14]">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-medium text-gray-300 flex items-center gap-2">
            <AlertTriangle className="h-4 w-4" /> Recent Incidents
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {incidents.length === 0 ? (
              <div className="text-center py-6">
                <CheckCircle2 className="h-8 w-8 text-green-400 mx-auto mb-2" />
                <p className="text-sm text-gray-400">No recent incidents — all systems operational.</p>
              </div>
            ) : (
              incidents.map((incident) => (
                <div key={incident.id} className="flex items-start gap-3 rounded-lg border border-gray-800 p-3">
                  <Badge className={`text-xs border shrink-0 mt-0.5 ${severityColors[incident.severity] || severityColors.info}`}>
                    {incident.severity}
                  </Badge>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between">
                      <p className="text-sm font-medium text-gray-200">{incident.title}</p>
                      <Badge className={`text-xs border ${
                        incident.status === "Resolved"
                          ? "bg-green-500/20 text-green-400 border-green-600"
                          : "bg-yellow-500/20 text-yellow-400 border-yellow-600"
                      }`}>
                        {incident.status}
                      </Badge>
                    </div>
                    <p className="text-xs text-gray-500 mt-1">{incident.detail}</p>
                    <p className="text-xs text-gray-600 mt-1">
                      {new Date(incident.started).toLocaleString()}
                    </p>
                  </div>
                </div>
              ))
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
