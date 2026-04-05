/**
 * SaaS Super Admin - System Health & Monitoring Page
 */

"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import {
  Activity,
  Server,
  Database,
  Wifi,
  AlertCircle,
  CheckCircle,
  Cpu,
  HardDrive,
} from "lucide-react";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";

const latencyData = [
  { time: "00:00", p50: 45, p95: 120, p99: 250 },
  { time: "04:00", p50: 42, p95: 110, p99: 230 },
  { time: "08:00", p50: 65, p95: 180, p99: 350 },
  { time: "12:00", p50: 85, p95: 220, p99: 420 },
  { time: "16:00", p50: 78, p95: 200, p99: 380 },
  { time: "20:00", p50: 55, p95: 150, p99: 300 },
];

export default function SystemHealthPage() {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">System Health & Monitoring</h1>
          <p className="text-gray-400 mt-1">Real-time system metrics and monitoring</p>
        </div>
        <Badge className="bg-green-500/10 text-green-400 border-green-500/30">
          <CheckCircle className="w-3 h-3 mr-1" />
          All Systems Operational
        </Badge>
      </div>

      {/* Status Cards */}
      <div className="grid gap-4 md:grid-cols-4">
        <StatusCard
          title="API Latency (p95)"
          value="145ms"
          status="healthy"
          icon={Activity}
        />
        <StatusCard
          title="Error Rate (1h)"
          value="0.02%"
          status="healthy"
          icon={AlertCircle}
        />
        <StatusCard
          title="Active Connections"
          value="1,247"
          status="healthy"
          icon={Wifi}
        />
        <StatusCard
          title="Uptime (30d)"
          value="99.97%"
          status="healthy"
          icon={Server}
        />
      </div>

      {/* Latency Chart */}
      <Card className="bg-[#1a1a24] border-gray-800">
        <CardHeader>
          <CardTitle className="text-white">API Latency Trends</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={latencyData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
                <XAxis dataKey="time" stroke="#6b7280" fontSize={12} />
                <YAxis stroke="#6b7280" fontSize={12} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#1a1a24",
                    border: "1px solid #374151",
                    borderRadius: "6px",
                  }}
                  labelStyle={{ color: "#fff" }}
                />
                <Line type="monotone" dataKey="p50" stroke="#3b82f6" name="p50" />
                <Line type="monotone" dataKey="p95" stroke="#8b5cf6" name="p95" />
                <Line type="monotone" dataKey="p99" stroke="#ef4444" name="p99" />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

      {/* Resource Usage */}
      <div className="grid gap-4 md:grid-cols-2">
        <Card className="bg-[#1a1a24] border-gray-800">
          <CardHeader>
            <CardTitle className="text-white flex items-center gap-2">
              <Database className="w-4 h-4 text-blue-400" />
              Database
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <ResourceBar label="CPU Usage" value={42} />
            <ResourceBar label="Memory" value={68} />
            <ResourceBar label="Connections" value={45} max={100} />
            <div className="pt-2 text-sm text-gray-400">
              <p>Size: 245 GB</p>
              <p>Query Time Avg: 12ms</p>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-[#1a1a24] border-gray-800">
          <CardHeader>
            <CardTitle className="text-white flex items-center gap-2">
              <Cpu className="w-4 h-4 text-purple-400" />
              Application Servers
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <ResourceBar label="CPU Usage" value={35} />
            <ResourceBar label="Memory" value={52} />
            <ResourceBar label="Disk I/O" value={23} />
            <div className="pt-2 text-sm text-gray-400">
              <p>Active Instances: 3</p>
              <p>Requests/min: 2,450</p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Recent Incidents */}
      <Card className="bg-[#1a1a24] border-gray-800">
        <CardHeader>
          <CardTitle className="text-white">Recent Incidents</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            <div className="p-3 rounded-lg bg-[#0d0d14] border border-gray-800">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <CheckCircle className="w-4 h-4 text-green-400" />
                  <span className="text-sm text-white">Database Connection Timeout</span>
                </div>
                <Badge className="bg-green-500/10 text-green-400">Resolved</Badge>
              </div>
              <p className="text-xs text-gray-500 mt-1">2 hours ago • Auto-resolved</p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function StatusCard({
  title,
  value,
  status,
  icon: Icon,
}: {
  title: string;
  value: string;
  status: "healthy" | "warning" | "critical";
  icon: React.ElementType;
}) {
  const statusColors = {
    healthy: "bg-green-500/10 text-green-400 border-green-500/30",
    warning: "bg-yellow-500/10 text-yellow-400 border-yellow-500/30",
    critical: "bg-red-500/10 text-red-400 border-red-500/30",
  };

  return (
    <Card className="bg-[#1a1a24] border-gray-800">
      <CardContent className="p-6">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm text-gray-400">{title}</p>
            <p className="text-2xl font-bold text-white mt-1">{value}</p>
          </div>
          <Badge variant="outline" className={statusColors[status]}>
            <Icon className="w-3 h-3 mr-1" />
            {status}
          </Badge>
        </div>
      </CardContent>
    </Card>
  );
}

function ResourceBar({
  label,
  value,
  max = 100,
}: {
  label: string;
  value: number;
  max?: number;
}) {
  return (
    <div className="space-y-2">
      <div className="flex justify-between text-sm">
        <span className="text-gray-400">{label}</span>
        <span className="text-white">{value}%</span>
      </div>
      <Progress value={(value / max) * 100} className="h-2 bg-gray-800" />
    </div>
  );
}
