"use client";

import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Loader2, Search, Download } from "lucide-react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { saasOwnerApi } from "@/lib/api";

interface AuditLog {
  id: string;
  action?: string;
  event_type?: string;
  actor_email?: string;
  actor_id?: string;
  resource_type?: string;
  resource_id?: string;
  details?: string;
  description?: string;
  severity?: string;
  ip_address?: string;
  created_at?: string;
  createdAt?: string;
}

const severityBadge: Record<string, string> = {
  info: "bg-blue-500/10 text-blue-400 border-blue-500/30",
  warning: "bg-yellow-500/10 text-yellow-400 border-yellow-500/30",
  error: "bg-red-500/10 text-red-400 border-red-500/30",
  critical: "bg-red-500/10 text-red-400 border-red-500/30",
  low: "bg-gray-500/10 text-gray-400 border-gray-500/30",
  medium: "bg-yellow-500/10 text-yellow-400 border-yellow-500/30",
  high: "bg-orange-500/10 text-orange-400 border-orange-500/30",
};

export default function AuditLogsPage() {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [severityFilter, setSeverityFilter] = useState("all");

  useEffect(() => {
    fetchLogs();
  }, []);

  const fetchLogs = async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await saasOwnerApi.getAuditLogs({ perPage: 100 });
      const items = ((data as unknown as Record<string, unknown>)?.items || (data as unknown as Record<string, unknown>)?.logs || []) as AuditLog[];
      setLogs(items);
    } catch (err) {
      console.error("Failed to fetch audit logs:", err);
      setError("Failed to load audit logs.");
    } finally {
      setLoading(false);
    }
  };

  const filtered = logs.filter((log) => {
    const matchesSearch =
      !search ||
      log.action?.toLowerCase().includes(search.toLowerCase()) ||
      log.event_type?.toLowerCase().includes(search.toLowerCase()) ||
      log.actor_email?.toLowerCase().includes(search.toLowerCase()) ||
      log.details?.toLowerCase().includes(search.toLowerCase());
    const matchesSeverity = severityFilter === "all" || log.severity === severityFilter;
    return matchesSearch && matchesSeverity;
  });

  const handleExport = () => {
    const csv = [
      ["ID", "Action", "Actor", "Severity", "Details", "Date"].join(","),
      ...filtered.map((log) =>
        [
          log.id,
          log.action || log.event_type || "",
          log.actor_email || log.actor_id || "",
          log.severity || "",
          `"${(log.details || log.description || "").replace(/"/g, '""')}"`,
          log.created_at || log.createdAt || "",
        ].join(",")
      ),
    ].join("\n");

    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `audit-logs-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Audit Logs</h1>
          <p className="text-gray-400 mt-1">Track all system activities and changes.</p>
        </div>
        <Button onClick={handleExport} className="bg-blue-600 hover:bg-blue-700 text-white">
          <Download className="h-4 w-4 mr-2" />
          Export CSV
        </Button>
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
                className="pl-10 bg-gray-800/50 border-gray-700 text-white placeholder:text-gray-500"
              />
            </div>
            <select
              value={severityFilter}
              onChange={(e) => setSeverityFilter(e.target.value)}
              className="bg-gray-800/50 border border-gray-700 rounded-md px-3 py-2 text-sm text-gray-300 focus:ring-blue-500 focus:border-blue-500"
            >
              <option value="all">All Severity</option>
              <option value="info">Info</option>
              <option value="warning">Warning</option>
              <option value="error">Error</option>
              <option value="critical">Critical</option>
            </select>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-6 w-6 animate-spin text-blue-500" />
              <span className="ml-2 text-gray-400">Loading audit logs...</span>
            </div>
          ) : error ? (
            <div className="text-center py-12">
              <p className="text-red-400 mb-3">{error}</p>
              <Button onClick={fetchLogs} variant="outline" className="text-white border-gray-600">Retry</Button>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="border-gray-800 hover:bg-transparent">
                  <TableHead className="text-gray-500">Action</TableHead>
                  <TableHead className="text-gray-500">Actor</TableHead>
                  <TableHead className="text-gray-500">Resource</TableHead>
                  <TableHead className="text-gray-500">Severity</TableHead>
                  <TableHead className="text-gray-500">Date</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={5} className="text-center py-8 text-gray-500">
                      {search || severityFilter !== "all" ? "No logs match your filters." : "No audit logs found."}
                    </TableCell>
                  </TableRow>
                ) : (
                  filtered.map((log) => (
                    <TableRow key={log.id} className="border-gray-800 hover:bg-gray-800/30">
                      <TableCell>
                        <p className="font-medium text-white">{log.action || log.event_type || "—"}</p>
                        <p className="text-xs text-gray-500 truncate max-w-xs">{log.details || log.description || "—"}</p>
                      </TableCell>
                      <TableCell className="text-gray-300">
                        {log.actor_email || log.actor_id || "System"}
                      </TableCell>
                      <TableCell className="text-gray-400 text-sm">
                        {log.resource_type ? `${log.resource_type}${log.resource_id ? ` #${log.resource_id}` : ""}` : "—"}
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className={severityBadge[log.severity || "info"] || severityBadge.info}>
                          {log.severity || "info"}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-gray-400 text-sm whitespace-nowrap">
                        {new Date(log.created_at || log.createdAt || "").toLocaleString()}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
