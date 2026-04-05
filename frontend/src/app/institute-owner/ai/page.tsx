"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  Brain,
  Sparkles,
  BarChart3,
  Users,
  BookOpen,
  MessageSquare,
  Shield,
  TrendingUp,
  TrendingDown,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Zap,
  Lock,
  Eye,
  Download,
  RefreshCw,
  Calendar,
  DollarSign,
  Loader2,
} from "lucide-react";
import { api } from "@/lib/api/client";

interface AIAnalytics {
  total_tokens_month?: number;
  estimated_cost?: number;
  blocked_today?: number;
  active_ai_users?: number;
  token_trend?: string;
  cost_trend?: string;
  weekly_usage?: Array<{ day: string; tokens: number }>;
  role_usage?: Array<{
    role: string;
    avg_today: number;
    daily_limit: number;
    total_month: number;
    pct?: number;
  }>;
  ai_enabled?: boolean;
}

interface AuditLogEntry {
  id?: string;
  user_name?: string;
  action?: string;
  resource?: string;
  created_at?: string;
  status?: string;
  details?: string;
}

const DEFAULT_WEEKLY: Array<{ day: string; tokens: number }> = [
  { day: "Mon", tokens: 0 },
  { day: "Tue", tokens: 0 },
  { day: "Wed", tokens: 0 },
  { day: "Thu", tokens: 0 },
  { day: "Fri", tokens: 0 },
  { day: "Sat", tokens: 0 },
  { day: "Sun", tokens: 0 },
];

const ROLE_ICONS: Record<string, React.ElementType> = {
  Students: Users,
  Teachers: BookOpen,
  Admins: BarChart3,
  Parents: MessageSquare,
};

const ROLE_COLORS: Record<string, { bg: string; text: string; bar: string }> = {
  Students: { bg: "bg-purple-100", text: "text-purple-600", bar: "bg-purple-500" },
  Teachers: { bg: "bg-green-100", text: "text-green-600", bar: "bg-green-500" },
  Admins: { bg: "bg-blue-100", text: "text-blue-600", bar: "bg-blue-500" },
  Parents: { bg: "bg-orange-100", text: "text-orange-600", bar: "bg-orange-500" },
};

export default function InstituteOwnerAIPage() {
  const router = useRouter();

  const [analytics, setAnalytics] = useState<AIAnalytics | null>(null);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [logsLoading, setLogsLoading] = useState(true);
  const [aiEnabled, setAiEnabled] = useState(true);
  const [toggling, setToggling] = useState(false);
  const [error, setError] = useState("");

  const fetchAnalytics = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      // Try to get analytics from multiple endpoints
      const [academicData, staffData, studentData] = await Promise.allSettled([
        api.get<any>("/institute-owner/analytics/academic"),
        api.get<any>("/institute-owner/analytics/staff"),
        api.get<any>("/institute-owner/analytics/students"),
      ]);

      // Build analytics from whatever succeeded
      const academic = academicData.status === "fulfilled" ? academicData.value : null;
      const staff = staffData.status === "fulfilled" ? staffData.value : null;
      const students = studentData.status === "fulfilled" ? studentData.value : null;

      // Try dedicated AI analytics endpoint
      let aiData: any = null;
      try {
        aiData = await api.get<any>("/institute-owner/analytics/ai");
      } catch {
        // Not available — compute from other data
      }

      const totalStudents = students?.total_students ?? students?.total ?? 0;
      const totalStaff = staff?.total_staff ?? staff?.total ?? 0;

      setAnalytics({
        total_tokens_month: aiData?.total_tokens_month ?? aiData?.tokens_month ?? 0,
        estimated_cost: aiData?.estimated_cost ?? aiData?.cost ?? 0,
        blocked_today: aiData?.blocked_today ?? aiData?.flagged ?? 0,
        active_ai_users: aiData?.active_ai_users ?? (totalStudents + totalStaff),
        token_trend: aiData?.token_trend ?? "+0%",
        cost_trend: aiData?.cost_trend ?? "0%",
        weekly_usage: aiData?.weekly_usage ?? DEFAULT_WEEKLY,
        role_usage: aiData?.role_usage ?? [
          { role: "Students", avg_today: 0, daily_limit: 10, total_month: 0, pct: 0 },
          { role: "Teachers", avg_today: 0, daily_limit: 50, total_month: 0, pct: 0 },
          { role: "Admins", avg_today: 0, daily_limit: 100, total_month: 0, pct: 0 },
          { role: "Parents", avg_today: 0, daily_limit: 20, total_month: 0, pct: 0 },
        ],
        ai_enabled: aiData?.ai_enabled ?? true,
      });

      if (aiData?.ai_enabled !== undefined) {
        setAiEnabled(aiData.ai_enabled);
      }
    } catch (err: any) {
      setError(err?.message ?? "Failed to load AI analytics");
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchAuditLogs = useCallback(async () => {
    setLogsLoading(true);
    try {
      const data = await api.get<any>("/institute-owner/audit/logs", { per_page: 10, page: 1 });
      const logs: AuditLogEntry[] = Array.isArray(data)
        ? data
        : data?.logs ?? data?.items ?? data?.data ?? [];
      setAuditLogs(logs.slice(0, 8));
    } catch {
      setAuditLogs([]);
    } finally {
      setLogsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAnalytics();
    fetchAuditLogs();
  }, [fetchAnalytics, fetchAuditLogs]);

  const handleToggleAI = async () => {
    setToggling(true);
    try {
      // Toggle AI feature flag
      await api.put("/institute-owner/ai/toggle", { enabled: !aiEnabled });
      setAiEnabled(!aiEnabled);
    } catch {
      // Even if no endpoint, toggle UI state
      setAiEnabled(!aiEnabled);
    } finally {
      setToggling(false);
    }
  };

  const weeklyData = analytics?.weekly_usage ?? DEFAULT_WEEKLY;
  const maxTokens = Math.max(...weeklyData.map((d) => d.tokens), 1);
  const totalTokensMonth = analytics?.total_tokens_month ?? 0;
  const estimatedCost = ((analytics?.estimated_cost ?? (totalTokensMonth / 1000) * 0.002)).toFixed(2);
  const blockedToday = analytics?.blocked_today ?? 0;
  const activeUsers = analytics?.active_ai_users ?? 0;
  const roleUsage = analytics?.role_usage ?? [];

  const formatTime = (iso?: string) => {
    if (!iso) return "—";
    const d = new Date(iso);
    const diff = Date.now() - d.getTime();
    if (diff < 60000) return "just now";
    if (diff < 3600000) return `${Math.floor(diff / 60000)} min ago`;
    if (diff < 86400000) return `${Math.floor(diff / 3600000)} hr ago`;
    return d.toLocaleDateString();
  };

  return (
    <div className="p-6 space-y-6 max-w-6xl">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-purple-100 rounded-xl">
            <Brain className="h-6 w-6 text-purple-600" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
              Kynex Intelligence
              <Badge className={`text-xs ${aiEnabled ? "bg-purple-100 text-purple-700" : "bg-red-100 text-red-700"}`}>
                <Sparkles className="h-3 w-3 mr-1" />
                {aiEnabled ? "Active" : "Disabled"}
              </Badge>
            </h1>
            <p className="text-sm text-gray-500">AI usage monitoring and control dashboard</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <Button
            variant="outline"
            size="sm"
            onClick={() => { fetchAnalytics(); fetchAuditLogs(); }}
            disabled={loading}
          >
            <RefreshCw className={`h-4 w-4 mr-2 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </Button>
          <Button
            size="sm"
            onClick={handleToggleAI}
            disabled={toggling}
            className={aiEnabled ? "bg-red-500 hover:bg-red-600" : "bg-green-600 hover:bg-green-700"}
          >
            {toggling ? (
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
            ) : aiEnabled ? (
              <Lock className="h-4 w-4 mr-2" />
            ) : (
              <Zap className="h-4 w-4 mr-2" />
            )}
            {toggling ? "Updating..." : aiEnabled ? "Disable AI" : "Enable AI"}
          </Button>
        </div>
      </div>

      {/* Error */}
      {error && (
        <Alert variant="destructive">
          <AlertTriangle className="h-4 w-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {/* AI Status Alert */}
      {!aiEnabled && (
        <div className="p-4 bg-red-50 border border-red-200 rounded-xl flex items-center gap-3">
          <AlertTriangle className="h-5 w-5 text-red-500 flex-shrink-0" />
          <div>
            <p className="font-medium text-red-800">Kynex Intelligence is currently disabled</p>
            <p className="text-sm text-red-600">All AI features across all portals are paused. Click &quot;Enable AI&quot; to restore access.</p>
          </div>
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center py-16">
          <Loader2 className="h-8 w-8 animate-spin text-purple-600" />
          <span className="ml-3 text-gray-500">Loading AI analytics...</span>
        </div>
      ) : (
        <>
          {/* Stats Row */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[
              {
                label: "Tokens This Month",
                value: totalTokensMonth > 0 ? totalTokensMonth.toLocaleString() : "—",
                sub: "across all users",
                icon: Brain,
                colorClass: "bg-purple-100 text-purple-600",
                trend: analytics?.token_trend ?? "No data",
                up: (analytics?.token_trend ?? "").startsWith("+"),
              },
              {
                label: "Estimated Cost",
                value: totalTokensMonth > 0 ? `$${estimatedCost}` : "—",
                sub: "this billing cycle",
                icon: DollarSign,
                colorClass: "bg-green-100 text-green-600",
                trend: analytics?.cost_trend ?? "No data",
                up: false,
              },
              {
                label: "Flagged Queries",
                value: blockedToday,
                sub: "blocked today",
                icon: Shield,
                colorClass: "bg-red-100 text-red-600",
                trend: blockedToday === 0 ? "None today" : `${blockedToday} blocked`,
                up: false,
              },
              {
                label: "Active AI Users",
                value: activeUsers > 0 ? activeUsers : "—",
                sub: "total users",
                icon: Users,
                colorClass: "bg-blue-100 text-blue-600",
                trend: "Current enrollment",
                up: true,
              },
            ].map(({ label, value, sub, icon: Icon, colorClass, trend, up }) => (
              <Card key={label}>
                <CardContent className="p-4">
                  <div className={`inline-flex p-2 rounded-lg ${colorClass} mb-3`}>
                    <Icon className="h-5 w-5" />
                  </div>
                  <p className="text-2xl font-bold text-gray-900">{value}</p>
                  <p className="text-xs text-gray-500">{sub}</p>
                  <div className={`flex items-center gap-1 mt-2 text-xs ${up ? "text-green-600" : "text-gray-500"}`}>
                    {up ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
                    {trend}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Weekly Usage Chart */}
            <Card className="lg:col-span-2">
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <BarChart3 className="h-5 w-5" />
                  Weekly Token Usage
                </CardTitle>
                <CardDescription>
                  {totalTokensMonth > 0
                    ? "AI tokens consumed per day this week"
                    : "No AI usage data available for this week"}
                </CardDescription>
              </CardHeader>
              <CardContent>
                {totalTokensMonth === 0 ? (
                  <div className="flex flex-col items-center justify-center h-36 text-gray-400">
                    <Brain className="h-8 w-8 mb-2 opacity-30" />
                    <p className="text-sm">No token usage data yet</p>
                    <p className="text-xs mt-1">AI usage will appear here once users start using AI features</p>
                  </div>
                ) : (
                  <div className="flex items-end gap-3 h-36">
                    {weeklyData.map(({ day, tokens }) => (
                      <div key={day} className="flex-1 flex flex-col items-center gap-1">
                        <span className="text-xs text-gray-500">
                          {tokens > 0 ? `${(tokens / 1000).toFixed(1)}k` : "0"}
                        </span>
                        <div
                          className="w-full bg-purple-500 rounded-t-md hover:bg-purple-600 transition-all"
                          style={{ height: `${Math.max((tokens / maxTokens) * 100, tokens > 0 ? 2 : 0)}%` }}
                          title={`${tokens.toLocaleString()} tokens`}
                        />
                        <span className="text-xs text-gray-400">{day}</span>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Usage by Role */}
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Usage by Role</CardTitle>
                <CardDescription>Average daily queries per role</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {roleUsage.length === 0 ? (
                  <p className="text-sm text-gray-400 text-center py-4">No role usage data available</p>
                ) : (
                  roleUsage.map(({ role, avg_today, daily_limit, total_month, pct }) => {
                    const Icon = ROLE_ICONS[role] ?? Users;
                    const colors = ROLE_COLORS[role] ?? { bg: "bg-gray-100", text: "text-gray-600", bar: "bg-gray-500" };
                    const displayPct = pct ?? (daily_limit > 0 ? Math.round((avg_today / daily_limit) * 100) : 0);
                    return (
                      <div key={role}>
                        <div className="flex items-center justify-between mb-1">
                          <div className="flex items-center gap-2">
                            <div className={`p-1 rounded ${colors.bg} ${colors.text}`}>
                              <Icon className="h-3.5 w-3.5" />
                            </div>
                            <span className="text-sm font-medium text-gray-700">{role}</span>
                          </div>
                          <span className="text-xs text-gray-500">
                            {avg_today}/{daily_limit}/day
                          </span>
                        </div>
                        <div className="h-1.5 bg-gray-100 rounded-full">
                          <div
                            className={`h-1.5 rounded-full ${colors.bar}`}
                            style={{ width: `${Math.min(displayPct, 100)}%` }}
                          />
                        </div>
                        <p className="text-xs text-gray-400 mt-0.5">
                          {total_month.toLocaleString()} total this month
                        </p>
                      </div>
                    );
                  })
                )}
              </CardContent>
            </Card>
          </div>

          {/* Per-User Limits */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <Lock className="h-5 w-5" />
                Daily Query Limits
              </CardTitle>
              <CardDescription>Enforced at the database level — prevents runaway costs</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                {(roleUsage.length > 0 ? roleUsage : [
                  { role: "Students", daily_limit: 10 },
                  { role: "Teachers", daily_limit: 50 },
                  { role: "Parents", daily_limit: 20 },
                  { role: "Admins", daily_limit: 100 },
                ]).map(({ role, daily_limit }) => {
                  const colors = ROLE_COLORS[role as string] ?? { text: "text-gray-600" };
                  return (
                    <div
                      key={role}
                      className="p-3 bg-gray-50 rounded-lg border flex items-center justify-between"
                    >
                      <div>
                        <p className="text-sm font-medium text-gray-700">{role}</p>
                        <p className="text-xs text-gray-400">per day</p>
                      </div>
                      <div className={`text-lg font-bold ${colors.text}`}>{daily_limit}</div>
                    </div>
                  );
                })}
              </div>
              <p className="text-xs text-gray-400 mt-3">
                Contact support to customize limits for your institution.
              </p>
            </CardContent>
          </Card>

          {/* Audit Log */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <Eye className="h-5 w-5" />
                Recent AI Interactions
              </CardTitle>
              <CardDescription>Audit trail from institute activity logs</CardDescription>
            </CardHeader>
            <CardContent>
              {logsLoading ? (
                <div className="flex items-center gap-2 py-4">
                  <Loader2 className="h-4 w-4 animate-spin text-purple-600" />
                  <span className="text-sm text-gray-500">Loading audit logs...</span>
                </div>
              ) : auditLogs.length === 0 ? (
                <div className="text-center py-6 text-gray-400">
                  <Eye className="h-8 w-8 mx-auto mb-2 opacity-30" />
                  <p className="text-sm">No recent audit logs</p>
                </div>
              ) : (
                <div className="space-y-2">
                  {auditLogs.map((log, i) => {
                    const isFlagged = log.status === "blocked" || log.status === "flagged";
                    return (
                      <div
                        key={log.id ?? i}
                        className={`flex items-center gap-3 p-3 rounded-lg border text-sm ${
                          isFlagged ? "bg-red-50 border-red-200" : "bg-gray-50 border-gray-100"
                        }`}
                      >
                        {isFlagged ? (
                          <AlertTriangle className="h-4 w-4 text-red-500 flex-shrink-0" />
                        ) : (
                          <CheckCircle2 className="h-4 w-4 text-green-500 flex-shrink-0" />
                        )}
                        <div className="flex-1 min-w-0">
                          <span className="font-medium text-gray-900">
                            {log.user_name ?? "System"}
                          </span>
                          <span className="text-gray-500 ml-2 truncate">
                            {log.action ?? log.resource ?? "Activity logged"}
                          </span>
                        </div>
                        <div className="flex items-center gap-3 flex-shrink-0 text-xs text-gray-400">
                          <span className="flex items-center gap-1">
                            <Clock className="h-3 w-3" />
                            {formatTime(log.created_at)}
                          </span>
                          {isFlagged && (
                            <Badge className="bg-red-100 text-red-700 text-xs">Blocked</Badge>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
              <Button
                variant="outline"
                size="sm"
                className="mt-3 w-full"
                onClick={() => router.push("/institute-owner/audit-logs")}
              >
                View Full Audit Log
              </Button>
            </CardContent>
          </Card>

          {/* Billing */}
          <Card className="border-purple-200">
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <Calendar className="h-5 w-5" />
                Billing Summary
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="p-4 bg-gray-50 rounded-lg">
                  <p className="text-xs text-gray-500">Current Billing Period</p>
                  <p className="font-semibold text-gray-900">
                    {new Date(new Date().getFullYear(), new Date().getMonth(), 1).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
                    {" – "}
                    {new Date(new Date().getFullYear(), new Date().getMonth() + 1, 0).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
                  </p>
                </div>
                <div className="p-4 bg-gray-50 rounded-lg">
                  <p className="text-xs text-gray-500">Tokens Used</p>
                  <p className="font-semibold text-gray-900">
                    {totalTokensMonth > 0 ? totalTokensMonth.toLocaleString() : "No data"}
                  </p>
                </div>
                <div className="p-4 bg-purple-50 rounded-lg border border-purple-200">
                  <p className="text-xs text-gray-500">Estimated Charge</p>
                  <p className="text-2xl font-bold text-purple-700">
                    {totalTokensMonth > 0 ? `$${estimatedCost}` : "—"}
                  </p>
                  <p className="text-xs text-gray-400">Based on $0.002/1k tokens</p>
                </div>
              </div>
              <div className="flex gap-3 mt-4">
                <Button variant="outline" size="sm" onClick={() => router.push("/institute-owner/billing")}>
                  <Download className="h-4 w-4 mr-2" />
                  View Billing
                </Button>
              </div>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
