"use client";

import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Search, Download, Filter } from "lucide-react";

const mockAuditLogs = [
  { id: "AL-001", timestamp: "2025-02-25 17:15:32", actor: "ops@sis.com", action: "tenant.create", tenant: "Al-Hilal Academy", target: "T-249", ip: "203.0.113.42", detail: "New tenant created" },
  { id: "AL-002", timestamp: "2025-02-25 17:10:18", actor: "ops@sis.com", action: "subscription.upgrade", tenant: "Oxford Grammar", target: "SUB-001", ip: "203.0.113.42", detail: "Starter → Professional" },
  { id: "AL-003", timestamp: "2025-02-25 16:45:00", actor: "ops@sis.com", action: "impersonation.start", tenant: "Oxford Grammar", target: "admin@oxford.edu", ip: "203.0.113.42", detail: "Support ticket #4521" },
  { id: "AL-004", timestamp: "2025-02-25 16:30:11", actor: "system", action: "payment.failed", tenant: "Green Valley", target: "INV-892", ip: "—", detail: "Card declined" },
  { id: "AL-005", timestamp: "2025-02-25 15:20:44", actor: "ops@sis.com", action: "feature_flag.toggle", tenant: "—", target: "ai_scheduler", ip: "203.0.113.42", detail: "Enabled for Enterprise" },
  { id: "AL-006", timestamp: "2025-02-25 14:05:33", actor: "ops@sis.com", action: "tenant.suspend", tenant: "Test School", target: "T-006", ip: "203.0.113.42", detail: "Non-payment (30d overdue)" },
  { id: "AL-007", timestamp: "2025-02-25 12:00:00", actor: "system", action: "backup.complete", tenant: "—", target: "db_primary", ip: "—", detail: "Daily backup completed" },
  { id: "AL-008", timestamp: "2025-02-25 11:30:15", actor: "support@sis.com", action: "user.password_reset", tenant: "Sunrise Academy", target: "admin@sunrise.edu", ip: "198.51.100.7", detail: "Admin requested reset" },
];

const actionColors: Record<string, string> = {
  "tenant.create": "bg-green-500/20 text-green-400",
  "subscription.upgrade": "bg-blue-500/20 text-blue-400",
  "impersonation.start": "bg-amber-500/20 text-amber-400",
  "payment.failed": "bg-red-500/20 text-red-400",
  "feature_flag.toggle": "bg-purple-500/20 text-purple-400",
  "tenant.suspend": "bg-red-500/20 text-red-400",
  "backup.complete": "bg-gray-500/20 text-gray-400",
  "user.password_reset": "bg-cyan-500/20 text-cyan-400",
};

export default function AuditLogsPage() {
  const [search, setSearch] = useState("");
  const [actionFilter, setActionFilter] = useState("all");

  const filtered = mockAuditLogs.filter((log) => {
    const matchesSearch =
      log.actor.toLowerCase().includes(search.toLowerCase()) ||
      log.detail.toLowerCase().includes(search.toLowerCase()) ||
      log.tenant.toLowerCase().includes(search.toLowerCase());
    const matchesAction = actionFilter === "all" || log.action.startsWith(actionFilter);
    return matchesSearch && matchesAction;
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Audit Logs</h1>
          <p className="text-gray-400 mt-1">Complete record of all administrative actions.</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" className="border-gray-700 text-gray-300 hover:bg-gray-800">
            <Download className="h-3 w-3 mr-1" /> Export CSV
          </Button>
          <Button variant="outline" size="sm" className="border-gray-700 text-gray-300 hover:bg-gray-800">
            <Download className="h-3 w-3 mr-1" /> Export JSON
          </Button>
        </div>
      </div>

      <Card className="border-gray-800 bg-[#0d0d14]">
        <CardHeader className="pb-3">
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1 max-w-sm">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-500" />
              <Input
                placeholder="Search logs..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-9 border-gray-700 bg-gray-900 text-gray-100 placeholder:text-gray-600"
              />
            </div>
            <Select
              value={actionFilter}
              onChange={(e) => setActionFilter(e.target.value)}
              className="w-48 border-gray-700 bg-gray-900 text-gray-300"
            >
              <option value="all">All Actions</option>
              <option value="tenant">Tenant</option>
              <option value="subscription">Subscription</option>
              <option value="impersonation">Impersonation</option>
              <option value="payment">Payment</option>
              <option value="feature_flag">Feature Flags</option>
              <option value="user">User</option>
              <option value="backup">System</option>
            </Select>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow className="border-gray-800 hover:bg-transparent">
                <TableHead className="text-gray-500">Timestamp</TableHead>
                <TableHead className="text-gray-500">Actor</TableHead>
                <TableHead className="text-gray-500">Action</TableHead>
                <TableHead className="text-gray-500">Tenant</TableHead>
                <TableHead className="text-gray-500">Detail</TableHead>
                <TableHead className="text-gray-500">IP</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((log) => (
                <TableRow key={log.id} className="border-gray-800 hover:bg-gray-800/30">
                  <TableCell className="text-gray-500 text-xs font-mono whitespace-nowrap">{log.timestamp}</TableCell>
                  <TableCell className="text-gray-300 text-sm">{log.actor}</TableCell>
                  <TableCell>
                    <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${actionColors[log.action] || "bg-gray-500/20 text-gray-400"}`}>
                      {log.action}
                    </span>
                  </TableCell>
                  <TableCell className="text-gray-400 text-sm">{log.tenant}</TableCell>
                  <TableCell className="text-gray-400 text-sm max-w-48 truncate">{log.detail}</TableCell>
                  <TableCell className="text-gray-600 text-xs font-mono">{log.ip}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
