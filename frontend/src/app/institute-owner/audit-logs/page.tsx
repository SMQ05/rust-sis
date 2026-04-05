"use client";

import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { History, Search, Download, Loader2, AlertCircle, User, Settings, FileText } from "lucide-react";
import { instituteOwnerApi } from "@/lib/api";

// Backend returns snake_case from AuditLogEntry struct
interface AuditLog {
  id: string;
  action: string;
  resource_type: string;
  resource_id?: string;
  user_id: string;
  user_name: string;
  details?: string;
  created_at: string;
}

export default function AuditLogsPage() {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [filteredLogs, setFilteredLogs] = useState<AuditLog[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchAuditLogs();
  }, []);

  useEffect(() => {
    let filtered = logs;
    if (searchQuery) {
      filtered = filtered.filter(
        (log) =>
          log.action?.toLowerCase().includes(searchQuery.toLowerCase()) ||
          log.user_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
          log.resource_type?.toLowerCase().includes(searchQuery.toLowerCase())
      );
    }
    setFilteredLogs(filtered);
  }, [logs, searchQuery]);

  const fetchAuditLogs = async () => {
    try {
      setLoading(true);
      setError(null);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const response = await instituteOwnerApi.getAuditLogs({ perPage: 100 }) as any;
      const items: AuditLog[] = (response.items || []) as AuditLog[];
      setLogs(items);
      setFilteredLogs(items);
    } catch (err) {
      console.error("Failed to fetch audit logs:", err);
      setError("Failed to load audit logs. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleExport = async () => {
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const result = await instituteOwnerApi.exportAudit({ format: "csv", entityType: "audit_log", startDate: "", endDate: "" } as any) as any;
      const url = result?.download_url || result?.downloadUrl || result?.file_url;
      if (url) {
        window.open(url, "_blank");
      } else {
        // No download link — generate a client-side CSV from current logs
        const visibleLogs = filteredLogs.length > 0 ? filteredLogs : logs;
        if (visibleLogs.length > 0) {
          const header = "ID,Action,Resource Type,Resource ID,User,Details,Date";
          const rows = visibleLogs.map(l =>
            [l.id, l.action, l.resource_type, l.resource_id ?? "", l.user_name, (l.details ?? "").replace(/,/g, ";"), l.created_at]
              .join(",")
          );
          const csv = [header, ...rows].join("\n");
          const blob = new Blob([csv], { type: "text/csv" });
          const blobUrl = URL.createObjectURL(blob);
          const a = document.createElement("a");
          a.href = blobUrl;
          a.download = `audit-logs-${new Date().toISOString().slice(0, 10)}.csv`;
          a.click();
          URL.revokeObjectURL(blobUrl);
        } else {
          setError("No audit logs to export");
        }
      }
    } catch (err) {
      console.error("Failed to export audit logs:", err);
      // Fallback: export current in-memory logs as CSV
      const visibleLogs = filteredLogs.length > 0 ? filteredLogs : logs;
      if (visibleLogs.length > 0) {
        const header = "ID,Action,Resource Type,Resource ID,User,Details,Date";
        const rows = visibleLogs.map(l =>
          [l.id, l.action, l.resource_type, l.resource_id ?? "", l.user_name, (l.details ?? "").replace(/,/g, ";"), l.created_at]
            .join(",")
        );
        const csv = [header, ...rows].join("\n");
        const blob = new Blob([csv], { type: "text/csv" });
        const blobUrl = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = blobUrl;
        a.download = `audit-logs-${new Date().toISOString().slice(0, 10)}.csv`;
        a.click();
        URL.revokeObjectURL(blobUrl);
      } else {
        setError("Failed to export audit logs");
      }
    }
  };

  const getActionIcon = (action: string) => {
    switch (action?.toLowerCase()) {
      case "create":
      case "insert":
        return <FileText className="w-4 h-4 text-green-500" />;
      case "update":
      case "modify":
        return <Settings className="w-4 h-4 text-blue-500" />;
      case "delete":
      case "remove":
        return <FileText className="w-4 h-4 text-red-500" />;
      default:
        return <User className="w-4 h-4 text-slate-500" />;
    }
  };

  const getActionBadge = (action: string) => {
    switch (action?.toLowerCase()) {
      case "create":
      case "insert":
        return <Badge className="bg-green-100 text-green-700">Create</Badge>;
      case "update":
      case "modify":
        return <Badge className="bg-blue-100 text-blue-700">Update</Badge>;
      case "delete":
      case "remove":
        return <Badge className="bg-red-100 text-red-700">Delete</Badge>;
      default:
        return <Badge variant="outline">{action}</Badge>;
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Audit Logs</h1>
          <p className="text-slate-500">Track all administrative actions and changes</p>
        </div>
        <Button onClick={handleExport} variant="outline" className="flex items-center gap-2">
          <Download className="w-4 h-4" />
          Export
        </Button>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertCircle className="w-4 h-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <History className="w-5 h-5" />
            Activity Log
          </CardTitle>
          <CardDescription>View all actions performed in the system</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <Input
              placeholder="Search by action, user, or entity type..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9"
            />
          </div>

          {filteredLogs.length === 0 ? (
            <div className="text-center py-8">
              <History className="w-12 h-12 text-slate-300 mx-auto mb-3" />
              <p className="text-slate-600 font-medium">No audit logs found</p>
              <p className="text-sm text-slate-500">Try adjusting your search criteria</p>
            </div>
          ) : (
            <div className="space-y-2">
              {filteredLogs.map((log) => (
                <div
                  key={log.id}
                  className="flex items-center gap-4 p-3 border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors"
                >
                  <div className="flex-shrink-0">{getActionIcon(log.action)}</div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      {getActionBadge(log.action)}
                      <span className="text-sm text-slate-600">{log.resource_type}</span>
                    </div>
                    <p className="text-sm text-slate-500 mt-1">
                      by {log.user_name}
                    </p>
                    {log.details && (
                      <p className="text-xs text-slate-400 mt-0.5 truncate">{log.details}</p>
                    )}
                  </div>
                  <div className="text-xs text-slate-400 text-right">
                    {new Date(log.created_at).toLocaleString()}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
