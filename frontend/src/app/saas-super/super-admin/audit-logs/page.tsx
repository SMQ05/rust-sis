/**
 * SaaS Super Admin - Audit Logs Page
 * 
 * Complete audit trail of all system actions
 */

"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ScrollText, Search, Download, Calendar } from "lucide-react";

interface AuditLog {
  id: string;
  timestamp: string;
  actor: string;
  action: string;
  tenant?: string;
  target: string;
  ip: string;
  severity: "info" | "warning" | "error" | "critical";
}

const mockLogs: AuditLog[] = [
  {
    id: "log_001",
    timestamp: "2024-03-12 14:30:22",
    actor: "admin@kynexsis.com",
    action: "tenant_created",
    tenant: "Greenfield Academy",
    target: "ten_001",
    ip: "203.0.113.45",
    severity: "info",
  },
  {
    id: "log_002",
    timestamp: "2024-03-12 14:28:15",
    actor: "admin@kynexsis.com",
    action: "impersonation_started",
    tenant: "Sunrise International",
    target: "usr_1234",
    ip: "203.0.113.45",
    severity: "warning",
  },
  {
    id: "log_003",
    timestamp: "2024-03-12 14:25:00",
    actor: "system",
    action: "backup_completed",
    target: "all_tenants",
    ip: "internal",
    severity: "info",
  },
  {
    id: "log_004",
    timestamp: "2024-03-12 14:20:33",
    actor: "admin@kynexsis.com",
    action: "feature_flag_toggled",
    target: "new_dashboard_ui",
    ip: "203.0.113.45",
    severity: "info",
  },
];

const severityColors = {
  info: "bg-blue-500/10 text-blue-400 border-blue-500/30",
  warning: "bg-yellow-500/10 text-yellow-400 border-yellow-500/30",
  error: "bg-red-500/10 text-red-400 border-red-500/30",
  critical: "bg-red-600/20 text-red-500 border-red-600/50",
};

export default function AuditLogsPage() {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Audit Logs</h1>
          <p className="text-gray-400 mt-1">Complete audit trail of all system actions</p>
        </div>
        <Button variant="outline" className="border-gray-700 text-gray-300">
          <Download className="w-4 h-4 mr-2" />
          Export
        </Button>
      </div>

      {/* Filters */}
      <Card className="bg-[#1a1a24] border-gray-800">
        <CardContent className="p-4">
          <div className="flex flex-wrap gap-4">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-500" />
              <Input
                placeholder="Search logs..."
                className="pl-10 bg-[#0d0d14] border-gray-700 text-white"
              />
            </div>
            <Select>
              <SelectTrigger className="w-[150px] bg-[#0d0d14] border-gray-700 text-white">
                <SelectValue placeholder="Action Type" />
              </SelectTrigger>
              <SelectContent className="bg-[#1a1a24] border-gray-800">
                <SelectItem value="all">All Actions</SelectItem>
                <SelectItem value="create">Create</SelectItem>
                <SelectItem value="update">Update</SelectItem>
                <SelectItem value="delete">Delete</SelectItem>
                <SelectItem value="login">Login</SelectItem>
              </SelectContent>
            </Select>
            <Select>
              <SelectTrigger className="w-[150px] bg-[#0d0d14] border-gray-700 text-white">
                <SelectValue placeholder="Severity" />
              </SelectTrigger>
              <SelectContent className="bg-[#1a1a24] border-gray-800">
                <SelectItem value="all">All Severities</SelectItem>
                <SelectItem value="info">Info</SelectItem>
                <SelectItem value="warning">Warning</SelectItem>
                <SelectItem value="error">Error</SelectItem>
                <SelectItem value="critical">Critical</SelectItem>
              </SelectContent>
            </Select>
            <Button variant="outline" className="border-gray-700 text-gray-300">
              <Calendar className="w-4 h-4 mr-2" />
              Date Range
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Logs Table */}
      <Card className="bg-[#1a1a24] border-gray-800">
        <CardHeader>
          <CardTitle className="text-white flex items-center gap-2">
            <ScrollText className="w-5 h-5 text-blue-400" />
            Recent Activity
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-2">
            {mockLogs.map((log) => (
              <div
                key={log.id}
                className="flex items-center gap-4 p-3 rounded-lg bg-[#0d0d14] border border-gray-800 hover:border-gray-700 transition-colors"
              >
                <Badge
                  variant="outline"
                  className={severityColors[log.severity]}
                >
                  {log.severity}
                </Badge>
                <div className="w-36 text-sm text-gray-500">{log.timestamp}</div>
                <div className="w-48 text-sm text-gray-300 truncate">{log.actor}</div>
                <div className="flex-1">
                  <span className="text-sm text-white">{log.action}</span>
                  {log.tenant && (
                    <span className="text-sm text-gray-500 ml-2">({log.tenant})</span>
                  )}
                </div>
                <div className="w-32 text-sm text-gray-500 font-mono">{log.ip}</div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
