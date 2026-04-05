"use client";

import { useState, useEffect, useCallback } from "react";
import { api } from "@/lib/api/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  ClipboardList,
  AlertTriangle,
  Loader2,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  Fingerprint,
  ArrowLeft,
} from "lucide-react";
import Link from "next/link";

interface PunchLogEntry {
  id: string;
  device_serial: string;
  machine_user_id: string;
  punch_time: string;
  punch_state: string;
  verify_type: string;
  resolved_name?: string;
  resolved_type?: string;
  raw_payload?: string;
}

interface PunchLogResponse {
  records: PunchLogEntry[];
  total: number;
  page: number;
  per_page: number;
}

function todayStr() {
  return new Date().toISOString().split("T")[0];
}

function sevenDaysAgo() {
  const d = new Date();
  d.setDate(d.getDate() - 7);
  return d.toISOString().split("T")[0];
}

export default function PunchLogPage() {
  const [records, setRecords] = useState<PunchLogEntry[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [perPage] = useState(50);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [dateFrom, setDateFrom] = useState(sevenDaysAgo());
  const [dateTo, setDateTo] = useState(todayStr());
  const [deviceSerial, setDeviceSerial] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const params: Record<string, string | number> = {
        date_from: dateFrom,
        date_to: dateTo,
        page,
        per_page: perPage,
      };
      if (deviceSerial.trim()) params.device_serial = deviceSerial.trim();

      const data = await api.get<PunchLogResponse>("/attendance/punch-log", params as any);
      setRecords(data?.records ?? []);
      setTotal(data?.total ?? 0);
    } catch (e: any) {
      setError(e?.message ?? "Failed to load punch log");
    } finally {
      setLoading(false);
    }
  }, [dateFrom, dateTo, deviceSerial, page, perPage]);

  useEffect(() => {
    load();
  }, [load]);

  const totalPages = Math.ceil(total / perPage);

  const punchStateLabel = (state: string) => {
    const map: Record<string, string> = {
      "0": "Check In",
      "1": "Check Out",
      "2": "OT In",
      "3": "OT Out",
      "4": "Break Out",
      "5": "Break In",
    };
    return map[state] ?? state;
  };

  const verifyTypeLabel = (vtype: string) => {
    const map: Record<string, string> = {
      "0": "Password",
      "1": "Fingerprint",
      "3": "Card",
      "15": "Face",
    };
    return map[vtype] ?? vtype;
  };

  return (
    <div className="space-y-6 p-4 max-w-6xl mx-auto">
      {/* Header */}
      <div className="flex items-center gap-3">
        <Link href="/institute-owner/attendance">
          <Button variant="ghost" size="icon">
            <ArrowLeft className="w-4 h-4" />
          </Button>
        </Link>
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <ClipboardList className="w-6 h-6 text-orange-600" />
            ZKTeco Punch Log
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Raw biometric punch records received from devices
          </p>
        </div>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertTriangle className="w-4 h-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {/* Filters */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-medium text-slate-700">Filters</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-4 items-end">
            <div className="space-y-1">
              <Label className="text-xs">From</Label>
              <Input
                type="date"
                value={dateFrom}
                onChange={(e) => { setDateFrom(e.target.value); setPage(1); }}
                className="w-40"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">To</Label>
              <Input
                type="date"
                value={dateTo}
                onChange={(e) => { setDateTo(e.target.value); setPage(1); }}
                max={todayStr()}
                className="w-40"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Device Serial (optional)</Label>
              <Input
                placeholder="e.g. ZK12345678"
                value={deviceSerial}
                onChange={(e) => { setDeviceSerial(e.target.value); setPage(1); }}
                className="w-48"
              />
            </div>
            <Button onClick={load} variant="outline" className="gap-2">
              <RefreshCw className="w-4 h-4" /> Refresh
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Info card */}
      <Card className="border-orange-200 bg-orange-50">
        <CardContent className="p-4 flex gap-3">
          <Fingerprint className="w-5 h-5 text-orange-600 shrink-0 mt-0.5" />
          <div className="text-sm text-orange-800">
            <p className="font-medium">Raw punch data from ZKTeco devices</p>
            <p className="text-xs mt-0.5 text-orange-700">
              Each row is a raw ATTLOG entry. Resolved names appear when a biometric mapping exists
              for the machine user ID. Unresolved punches do not generate attendance records.
            </p>
          </div>
        </CardContent>
      </Card>

      {/* Table */}
      {loading ? (
        <div className="flex justify-center py-16">
          <Loader2 className="w-8 h-8 animate-spin text-orange-600" />
        </div>
      ) : records.length === 0 ? (
        <Card>
          <CardContent className="py-16 text-center text-slate-500">
            <ClipboardList className="w-12 h-12 mx-auto mb-3 opacity-30" />
            <p>No punch records found for the selected filters.</p>
          </CardContent>
        </Card>
      ) : (
        <>
          <div className="flex items-center justify-between text-sm text-slate-600">
            <span>
              Showing {(page - 1) * perPage + 1}–{Math.min(page * perPage, total)} of {total} records
            </span>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="icon"
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
              >
                <ChevronLeft className="w-4 h-4" />
              </Button>
              <span>{page} / {totalPages}</span>
              <Button
                variant="outline"
                size="icon"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => p + 1)}
              >
                <ChevronRight className="w-4 h-4" />
              </Button>
            </div>
          </div>

          <Card>
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Punch Time</TableHead>
                      <TableHead>Device</TableHead>
                      <TableHead>Machine ID</TableHead>
                      <TableHead>Resolved Name</TableHead>
                      <TableHead>Type</TableHead>
                      <TableHead>Verify Method</TableHead>
                      <TableHead>State</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {records.map((r) => (
                      <TableRow key={r.id}>
                        <TableCell className="text-sm whitespace-nowrap">
                          {new Date(r.punch_time).toLocaleString("en-US", {
                            month: "short",
                            day: "numeric",
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </TableCell>
                        <TableCell className="text-xs text-slate-500 font-mono">
                          {r.device_serial}
                        </TableCell>
                        <TableCell className="text-xs font-mono">
                          {r.machine_user_id}
                        </TableCell>
                        <TableCell className="font-medium text-sm">
                          {r.resolved_name ? (
                            r.resolved_name
                          ) : (
                            <span className="text-slate-400 italic">Unmapped</span>
                          )}
                        </TableCell>
                        <TableCell>
                          {r.resolved_type ? (
                            <Badge
                              className={`text-xs border ${
                                r.resolved_type === "student"
                                  ? "bg-blue-100 text-blue-700 border-blue-200"
                                  : "bg-purple-100 text-purple-700 border-purple-200"
                              }`}
                            >
                              {r.resolved_type === "student" ? "Student" : "Staff"}
                            </Badge>
                          ) : (
                            <span className="text-slate-300 text-xs">—</span>
                          )}
                        </TableCell>
                        <TableCell className="text-sm text-slate-600">
                          {verifyTypeLabel(r.verify_type)}
                        </TableCell>
                        <TableCell>
                          <Badge
                            className={`text-xs border ${
                              r.punch_state === "0"
                                ? "bg-green-100 text-green-700 border-green-200"
                                : r.punch_state === "1"
                                ? "bg-red-100 text-red-700 border-red-200"
                                : "bg-slate-100 text-slate-600 border-slate-200"
                            }`}
                          >
                            {punchStateLabel(r.punch_state)}
                          </Badge>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
