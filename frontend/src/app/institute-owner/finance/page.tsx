"use client";

import { useEffect, useState, useCallback } from "react";
import {
  DollarSign,
  TrendingUp,
  TrendingDown,
  Wallet,
  CreditCard,
  AlertCircle,
  ArrowUpRight,
  ArrowDownRight,
  Download,
  Loader2,
  RefreshCw,
  BarChart3,
  PieChart,
  Users,
  Clock,
  CheckCircle,
  XCircle,
  AlertTriangle,
  Receipt,
  Banknote,
  BookOpen,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Progress } from "@/components/ui/progress";
import { instituteOwnerApi } from "@/lib/api";

/* ─────────────────────────────────────────── types ── */
interface MonthlyRevenue {
  month: string;
  revenue: number;
  expenses: number;
}

interface ExpenseCategory {
  category: string;
  amount: number;
  percentage: number;
}

interface PaymentMethod {
  method: string;
  amount: number;
  count: number;
}

interface RefundStats {
  total_refunds: number;
  total_amount: number;
  pending_refunds: number;
  pending_amount: number;
}

interface FinancialAnalytics {
  total_revenue: number;
  total_expenses: number;
  net_income: number;
  outstanding_fees: number;
  collection_rate: number;
  monthly_revenue: MonthlyRevenue[];
  expense_categories: ExpenseCategory[];
  payment_methods: PaymentMethod[];
  refund_statistics: RefundStats;
  total_fees_assigned?: number;
  total_fees_collected?: number;
  total_outstanding?: number;
  overdue_amount?: number;
  refund_requests_pending?: number;
}

/* ─────────────────────────────────────────── helpers ── */
const fmt = (n: number | undefined | null, currency = "PKR") =>
  new Intl.NumberFormat("en-PK", {
    style: "currency",
    currency,
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(n ?? 0);

const pct = (n: number | undefined | null) => `${(n ?? 0).toFixed(1)}%`;

const fmtMonth = (m: string) => {
  try {
    const [y, mo] = m.split("-");
    return new Date(Number(y), Number(mo) - 1).toLocaleString("en", { month: "short", year: "2-digit" });
  } catch {
    return m;
  }
};

const categoryColor = (i: number) => {
  const colors = [
    "bg-blue-500", "bg-purple-500", "bg-amber-500", "bg-red-500",
    "bg-green-500", "bg-indigo-500", "bg-pink-500", "bg-teal-500",
  ];
  return colors[i % colors.length];
};

const methodIcon = (method: string) => {
  switch (method?.toLowerCase()) {
    case "cash": return <Banknote className="w-4 h-4 text-green-600" />;
    case "bank_transfer": return <CreditCard className="w-4 h-4 text-blue-600" />;
    case "online": return <Receipt className="w-4 h-4 text-purple-600" />;
    default: return <CreditCard className="w-4 h-4 text-slate-500" />;
  }
};

/* ─────────────────────────────────────────── component ── */
export default function InstituteOwnerFinancePage() {
  const [data, setData] = useState<FinancialAnalytics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  const [exportMsg, setExportMsg] = useState<string | null>(null);

  const fetchFinancials = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const raw = await instituteOwnerApi.getFinancialAnalytics() as any;

      setData({
        total_revenue:          raw?.total_revenue          ?? raw?.totalRevenue          ?? 0,
        total_expenses:         raw?.total_expenses         ?? raw?.totalExpenses         ?? 0,
        net_income:             raw?.net_income             ?? raw?.netIncome             ?? 0,
        outstanding_fees:       raw?.outstanding_fees       ?? raw?.outstandingFees       ?? raw?.total_outstanding ?? 0,
        collection_rate:        raw?.collection_rate        ?? raw?.collectionRate        ?? 0,
        monthly_revenue:        raw?.monthly_revenue        ?? raw?.monthlyRevenue        ?? [],
        expense_categories:     raw?.expense_categories     ?? raw?.expenseCategories     ?? [],
        payment_methods:        raw?.payment_methods        ?? raw?.paymentMethods        ?? [],
        refund_statistics:      raw?.refund_statistics      ?? raw?.refundStatistics      ?? {
          total_refunds: 0, total_amount: 0, pending_refunds: 0, pending_amount: 0,
        },
        total_fees_assigned:    raw?.total_fees_assigned    ?? raw?.totalFeesAssigned     ?? 0,
        total_fees_collected:   raw?.total_fees_collected   ?? raw?.totalFeesCollected    ?? 0,
        total_outstanding:      raw?.total_outstanding      ?? raw?.totalOutstanding      ?? 0,
        overdue_amount:         raw?.overdue_amount         ?? raw?.overdueAmount         ?? 0,
        refund_requests_pending: raw?.refund_requests_pending ?? raw?.refundRequestsPending ?? 0,
      });
    } catch (err) {
      console.error("Failed to fetch financial analytics:", err);
      setError("Failed to load financial data. Please try again.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchFinancials(); }, [fetchFinancials]);

  const handleExport = async () => {
    setExporting(true);
    setExportMsg(null);
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const result = await instituteOwnerApi.exportAudit({ format: "csv", entityType: "financial", startDate: "", endDate: "" } as any) as any;
      const url = result?.download_url || result?.downloadUrl || result?.file_url;
      if (url) {
        window.open(url, "_blank");
      } else {
        setExportMsg(`Export initiated — ${result?.message ?? "financial report is being generated."}`);
      }
    } catch {
      // Fallback: generate a simple CSV from current data
      if (data) {
        const rows = [
          ["Metric", "Value"],
          ["Total Revenue", data.total_revenue.toString()],
          ["Total Expenses", data.total_expenses.toString()],
          ["Net Income", data.net_income.toString()],
          ["Outstanding Fees", data.outstanding_fees.toString()],
          ["Collection Rate (%)", data.collection_rate.toFixed(2)],
        ];
        const csv = rows.map(r => r.join(",")).join("\n");
        const blob = new Blob([csv], { type: "text/csv" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `financial-overview-${new Date().toISOString().slice(0, 10)}.csv`;
        a.click();
        URL.revokeObjectURL(url);
        setExportMsg("Financial summary exported as CSV.");
      }
    } finally {
      setExporting(false);
    }
  };

  /* ─── Loading ── */
  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
        <span className="ml-3 text-slate-500">Loading financial data…</span>
      </div>
    );
  }

  const d = data ?? {} as FinancialAnalytics;
  const totalFeesAssigned  = d.total_fees_assigned  ?? d.total_revenue  ?? 0;
  const totalFeesCollected = d.total_fees_collected ?? d.total_revenue  ?? 0;
  const outstanding        = d.total_outstanding    ?? d.outstanding_fees ?? 0;
  const overdue            = d.overdue_amount       ?? 0;
  const collRate           = d.collection_rate      ?? 0;
  const netIncome          = d.net_income           ?? 0;
  const monthlyData        = d.monthly_revenue      ?? [];
  const expenseCategories  = d.expense_categories   ?? [];
  const paymentMethods     = d.payment_methods      ?? [];
  const refunds            = d.refund_statistics    ?? { total_refunds: 0, total_amount: 0, pending_refunds: 0, pending_amount: 0 };
  const pendingRefunds     = d.refund_requests_pending ?? refunds.pending_refunds ?? 0;

  const maxRevenue = Math.max(...monthlyData.map(m => Math.max(m.revenue, m.expenses)), 1);

  return (
    <div className="space-y-6">
      {/* ── Header ── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Financial Overview</h1>
          <p className="text-slate-500 text-sm mt-0.5">
            Executive financial dashboard • Academic year snapshot
          </p>
        </div>
        <div className="flex gap-2 flex-wrap">
          <Button variant="outline" onClick={fetchFinancials} disabled={loading}>
            <RefreshCw className="w-4 h-4 mr-2" />
            Refresh
          </Button>
          <Button onClick={handleExport} disabled={exporting} className="bg-blue-600 hover:bg-blue-700 text-white">
            {exporting ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Download className="w-4 h-4 mr-2" />}
            Export CSV
          </Button>
        </div>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertCircle className="w-4 h-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {exportMsg && (
        <Alert className="bg-green-50 border-green-200">
          <CheckCircle className="w-4 h-4 text-green-600" />
          <AlertDescription className="text-green-700">{exportMsg}</AlertDescription>
        </Alert>
      )}

      {/* ── KPI Row ── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {/* Revenue */}
        <Card className="bg-gradient-to-br from-green-50 to-emerald-50 border-green-200">
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-semibold text-green-700 uppercase tracking-wide flex items-center justify-between">
              Total Revenue
              <DollarSign className="w-4 h-4 text-green-400" />
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-900">{fmt(d.total_revenue)}</div>
            <p className="text-xs text-green-600 mt-1 flex items-center gap-1">
              <ArrowUpRight className="w-3 h-3" />
              Fees collected this year
            </p>
          </CardContent>
        </Card>

        {/* Expenses */}
        <Card className="bg-gradient-to-br from-red-50 to-rose-50 border-red-200">
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-semibold text-red-700 uppercase tracking-wide flex items-center justify-between">
              Total Expenses
              <TrendingDown className="w-4 h-4 text-red-400" />
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-red-900">{fmt(d.total_expenses)}</div>
            <p className="text-xs text-red-600 mt-1 flex items-center gap-1">
              <ArrowDownRight className="w-3 h-3" />
              Operational costs
            </p>
          </CardContent>
        </Card>

        {/* Net Income */}
        <Card className={`border ${netIncome >= 0 ? "bg-gradient-to-br from-blue-50 to-indigo-50 border-blue-200" : "bg-gradient-to-br from-orange-50 to-amber-50 border-orange-200"}`}>
          <CardHeader className="pb-2">
            <CardTitle className={`text-xs font-semibold uppercase tracking-wide flex items-center justify-between ${netIncome >= 0 ? "text-blue-700" : "text-orange-700"}`}>
              Net Surplus / Deficit
              <TrendingUp className={`w-4 h-4 ${netIncome >= 0 ? "text-blue-400" : "text-orange-400"}`} />
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className={`text-2xl font-bold ${netIncome >= 0 ? "text-blue-900" : "text-orange-900"}`}>
              {fmt(netIncome)}
            </div>
            <p className={`text-xs mt-1 ${netIncome >= 0 ? "text-blue-600" : "text-orange-600"}`}>
              {netIncome >= 0 ? "Healthy surplus" : "Deficit — review expenses"}
            </p>
          </CardContent>
        </Card>

        {/* Outstanding */}
        <Card className="bg-gradient-to-br from-amber-50 to-orange-50 border-amber-200">
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-semibold text-amber-700 uppercase tracking-wide flex items-center justify-between">
              Outstanding Fees
              <Wallet className="w-4 h-4 text-amber-400" />
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-amber-900">{fmt(outstanding)}</div>
            <p className="text-xs text-amber-600 mt-1 flex items-center gap-1">
              {overdue > 0
                ? <><AlertTriangle className="w-3 h-3 text-red-500" /> <span className="text-red-600">{fmt(overdue)} overdue</span></>
                : "No overdue amounts"}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* ── Secondary KPIs ── */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <Card>
          <CardContent className="pt-4 pb-4">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-full bg-blue-100 flex items-center justify-center">
                <BarChart3 className="w-4 h-4 text-blue-600" />
              </div>
              <div>
                <p className="text-xs text-slate-500">Collection Rate</p>
                <p className="text-lg font-bold text-slate-900">{pct(collRate)}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 pb-4">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-full bg-green-100 flex items-center justify-center">
                <CheckCircle className="w-4 h-4 text-green-600" />
              </div>
              <div>
                <p className="text-xs text-slate-500">Fees Collected</p>
                <p className="text-lg font-bold text-slate-900">{fmt(totalFeesCollected)}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 pb-4">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-full bg-amber-100 flex items-center justify-center">
                <Clock className="w-4 h-4 text-amber-600" />
              </div>
              <div>
                <p className="text-xs text-slate-500">Pending Refunds</p>
                <p className="text-lg font-bold text-slate-900">{pendingRefunds}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 pb-4">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-full bg-purple-100 flex items-center justify-center">
                <Users className="w-4 h-4 text-purple-600" />
              </div>
              <div>
                <p className="text-xs text-slate-500">Fees Assigned</p>
                <p className="text-lg font-bold text-slate-900">{fmt(totalFeesAssigned)}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* ── Tabs ── */}
      <Tabs defaultValue="overview" className="w-full">
        <TabsList>
          <TabsTrigger value="overview"><BarChart3 className="w-3.5 h-3.5 mr-1.5" />Collection</TabsTrigger>
          <TabsTrigger value="monthly"><TrendingUp className="w-3.5 h-3.5 mr-1.5" />Monthly Trend</TabsTrigger>
          <TabsTrigger value="expenses"><PieChart className="w-3.5 h-3.5 mr-1.5" />Expenses</TabsTrigger>
          <TabsTrigger value="payments"><CreditCard className="w-3.5 h-3.5 mr-1.5" />Payment Methods</TabsTrigger>
          <TabsTrigger value="refunds"><Receipt className="w-3.5 h-3.5 mr-1.5" />Refunds</TabsTrigger>
        </TabsList>

        {/* ── Fee Collection Overview ── */}
        <TabsContent value="overview" className="space-y-4 mt-4">
          <div className="grid md:grid-cols-2 gap-4">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <CreditCard className="w-5 h-5 text-blue-500" />
                  Fee Collection Status
                </CardTitle>
                <CardDescription>Assigned vs. collected breakdown</CardDescription>
              </CardHeader>
              <CardContent className="space-y-5">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-slate-500">Fees Assigned</span>
                  <span className="font-semibold text-slate-900">{fmt(totalFeesAssigned)}</span>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-slate-500">Fees Collected</span>
                  <span className="font-semibold text-green-700">{fmt(totalFeesCollected)}</span>
                </div>
                <div className="space-y-1.5">
                  <div className="flex justify-between text-xs text-slate-500">
                    <span>Collection Rate</span>
                    <span className="font-medium text-slate-700">{pct(collRate)}</span>
                  </div>
                  <Progress value={Math.min(collRate, 100)} className="h-2.5" />
                </div>
                <div className="grid grid-cols-2 gap-4 pt-3 border-t border-slate-100">
                  <div className="space-y-0.5">
                    <p className="text-xs text-slate-500">Outstanding</p>
                    <p className="text-base font-semibold text-amber-700">{fmt(outstanding)}</p>
                  </div>
                  <div className="space-y-0.5">
                    <p className="text-xs text-slate-500">Overdue</p>
                    <p className="text-base font-semibold text-red-700">{fmt(overdue)}</p>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <BookOpen className="w-5 h-5 text-purple-500" />
                  Financial Health Summary
                </CardTitle>
                <CardDescription>Key financial indicators</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {[
                  {
                    label: "Revenue vs. Expenses",
                    value: d.total_revenue > d.total_expenses ? "Surplus" : "Deficit",
                    icon: d.total_revenue > d.total_expenses
                      ? <CheckCircle className="w-4 h-4 text-green-500" />
                      : <XCircle className="w-4 h-4 text-red-500" />,
                    color: d.total_revenue > d.total_expenses ? "text-green-700" : "text-red-700",
                  },
                  {
                    label: "Collection Efficiency",
                    value: collRate >= 90 ? "Excellent" : collRate >= 75 ? "Good" : collRate >= 50 ? "Fair" : "Poor",
                    icon: collRate >= 75
                      ? <CheckCircle className="w-4 h-4 text-green-500" />
                      : <AlertTriangle className="w-4 h-4 text-amber-500" />,
                    color: collRate >= 75 ? "text-green-700" : "text-amber-700",
                  },
                  {
                    label: "Pending Refunds",
                    value: pendingRefunds === 0 ? "None Pending" : `${pendingRefunds} Pending`,
                    icon: pendingRefunds === 0
                      ? <CheckCircle className="w-4 h-4 text-green-500" />
                      : <AlertCircle className="w-4 h-4 text-amber-500" />,
                    color: pendingRefunds === 0 ? "text-green-700" : "text-amber-700",
                  },
                  {
                    label: "Overdue Fees",
                    value: overdue === 0 ? "None" : fmt(overdue),
                    icon: overdue === 0
                      ? <CheckCircle className="w-4 h-4 text-green-500" />
                      : <XCircle className="w-4 h-4 text-red-500" />,
                    color: overdue === 0 ? "text-green-700" : "text-red-700",
                  },
                ].map((item, i) => (
                  <div key={i} className="flex items-center justify-between">
                    <span className="text-sm text-slate-600">{item.label}</span>
                    <div className="flex items-center gap-1.5">
                      {item.icon}
                      <span className={`text-sm font-medium ${item.color}`}>{item.value}</span>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* ── Monthly Trend ── */}
        <TabsContent value="monthly" className="mt-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <TrendingUp className="w-5 h-5 text-blue-500" />
                Monthly Revenue &amp; Expense Trend
              </CardTitle>
              <CardDescription>12-month financial performance</CardDescription>
            </CardHeader>
            <CardContent>
              {monthlyData.length === 0 ? (
                <div className="text-center py-12 text-slate-400">
                  <BarChart3 className="w-10 h-10 mx-auto mb-3 opacity-30" />
                  <p className="text-sm">No monthly data available</p>
                </div>
              ) : (
                <>
                  {/* Legend */}
                  <div className="flex gap-4 mb-4 text-xs text-slate-500">
                    <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded bg-green-500 inline-block" />Revenue</span>
                    <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded bg-red-400 inline-block" />Expenses</span>
                  </div>
                  {/* Bar chart */}
                  <div className="flex items-end gap-1.5 h-48 overflow-x-auto pb-2">
                    {monthlyData.map((m, i) => (
                      <div key={i} className="flex-1 min-w-[36px] flex flex-col items-center gap-0.5">
                        <div className="w-full flex items-end justify-center gap-0.5" style={{ height: "160px" }}>
                          <div
                            className="w-3 bg-green-500 rounded-t"
                            style={{ height: `${(m.revenue / maxRevenue) * 100}%`, minHeight: "2px" }}
                            title={`Revenue: ${fmt(m.revenue)}`}
                          />
                          <div
                            className="w-3 bg-red-400 rounded-t"
                            style={{ height: `${(m.expenses / maxRevenue) * 100}%`, minHeight: "2px" }}
                            title={`Expenses: ${fmt(m.expenses)}`}
                          />
                        </div>
                        <span className="text-[9px] text-slate-400 text-center leading-tight">{fmtMonth(m.month)}</span>
                      </div>
                    ))}
                  </div>
                  {/* Summary */}
                  <div className="mt-4 grid grid-cols-3 gap-4 border-t pt-4 text-center">
                    <div>
                      <p className="text-xs text-slate-500">Avg Monthly Revenue</p>
                      <p className="text-sm font-semibold text-green-700">
                        {fmt(monthlyData.reduce((s, m) => s + m.revenue, 0) / (monthlyData.length || 1))}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-500">Avg Monthly Expense</p>
                      <p className="text-sm font-semibold text-red-700">
                        {fmt(monthlyData.reduce((s, m) => s + m.expenses, 0) / (monthlyData.length || 1))}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-500">Best Month</p>
                      <p className="text-sm font-semibold text-blue-700">
                        {monthlyData.length
                          ? fmtMonth(monthlyData.reduce((a, b) => (a.revenue > b.revenue ? a : b)).month)
                          : "—"}
                      </p>
                    </div>
                  </div>
                </>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* ── Expense Categories ── */}
        <TabsContent value="expenses" className="mt-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <PieChart className="w-5 h-5 text-purple-500" />
                Expense Breakdown by Category
              </CardTitle>
              <CardDescription>Total expenses: {fmt(d.total_expenses)}</CardDescription>
            </CardHeader>
            <CardContent>
              {expenseCategories.length === 0 ? (
                <div className="text-center py-12 text-slate-400">
                  <PieChart className="w-10 h-10 mx-auto mb-3 opacity-30" />
                  <p className="text-sm">No expense data recorded</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {expenseCategories.map((cat, i) => (
                    <div key={i} className="space-y-1.5">
                      <div className="flex items-center justify-between text-sm">
                        <div className="flex items-center gap-2">
                          <span className={`w-2.5 h-2.5 rounded-full ${categoryColor(i)}`} />
                          <span className="font-medium text-slate-700 capitalize">{cat.category.replace(/_/g, " ")}</span>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="text-slate-500 text-xs">{pct(cat.percentage)}</span>
                          <span className="font-semibold text-slate-900">{fmt(cat.amount)}</span>
                        </div>
                      </div>
                      <Progress value={cat.percentage} className="h-2" />
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* ── Payment Methods ── */}
        <TabsContent value="payments" className="mt-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <CreditCard className="w-5 h-5 text-blue-500" />
                Payment Method Distribution
              </CardTitle>
              <CardDescription>How fees are being paid</CardDescription>
            </CardHeader>
            <CardContent>
              {paymentMethods.length === 0 ? (
                <div className="text-center py-12 text-slate-400">
                  <CreditCard className="w-10 h-10 mx-auto mb-3 opacity-30" />
                  <p className="text-sm">No payment data available</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {paymentMethods.map((pm, i) => {
                    const totalAmt = paymentMethods.reduce((s, p) => s + p.amount, 0) || 1;
                    const share = (pm.amount / totalAmt) * 100;
                    return (
                      <div key={i} className="p-3 rounded-lg border border-slate-100 bg-slate-50 space-y-2">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            {methodIcon(pm.method)}
                            <span className="text-sm font-medium text-slate-700 capitalize">
                              {pm.method?.replace(/_/g, " ") || "Unknown"}
                            </span>
                          </div>
                          <div className="text-right">
                            <p className="text-sm font-semibold text-slate-900">{fmt(pm.amount)}</p>
                            <p className="text-xs text-slate-500">{pm.count} transactions</p>
                          </div>
                        </div>
                        <Progress value={share} className="h-1.5" />
                        <p className="text-xs text-slate-400 text-right">{share.toFixed(1)}% of total</p>
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* ── Refunds ── */}
        <TabsContent value="refunds" className="mt-4">
          <div className="grid md:grid-cols-2 gap-4">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <Receipt className="w-5 h-5 text-amber-500" />
                  Refund Summary
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="p-3 bg-slate-50 rounded-lg border border-slate-100 text-center">
                    <p className="text-2xl font-bold text-slate-900">{refunds.total_refunds}</p>
                    <p className="text-xs text-slate-500 mt-0.5">Total Refunds</p>
                  </div>
                  <div className="p-3 bg-slate-50 rounded-lg border border-slate-100 text-center">
                    <p className="text-2xl font-bold text-slate-900">{fmt(refunds.total_amount)}</p>
                    <p className="text-xs text-slate-500 mt-0.5">Total Refunded</p>
                  </div>
                </div>
                {pendingRefunds > 0 ? (
                  <Alert className="bg-amber-50 border-amber-200">
                    <AlertTriangle className="w-4 h-4 text-amber-600" />
                    <AlertDescription className="text-amber-700">
                      <span className="font-medium">{pendingRefunds} refund{pendingRefunds > 1 ? "s" : ""}</span> pending your approval
                      {refunds.pending_amount > 0 && ` — ${fmt(refunds.pending_amount)}`}
                    </AlertDescription>
                  </Alert>
                ) : (
                  <div className="flex items-center gap-2 p-3 bg-green-50 border border-green-200 rounded-lg">
                    <CheckCircle className="w-4 h-4 text-green-600" />
                    <p className="text-sm text-green-700">No pending refund requests</p>
                  </div>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <AlertCircle className="w-5 h-5 text-red-500" />
                  Outstanding Fees Aging
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-3">
                  <div className="flex justify-between text-sm">
                    <span className="text-slate-500">Total Outstanding</span>
                    <span className="font-semibold text-amber-700">{fmt(outstanding)}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-slate-500">Overdue</span>
                    <span className="font-semibold text-red-700">{fmt(overdue)}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-slate-500">Current (not yet due)</span>
                    <span className="font-semibold text-blue-700">{fmt(Math.max(0, outstanding - overdue))}</span>
                  </div>
                </div>
                <div className="pt-3 border-t">
                  <div className="space-y-1.5">
                    <div className="flex justify-between text-xs text-slate-500">
                      <span>Overdue as % of Outstanding</span>
                      <span>{outstanding > 0 ? pct((overdue / outstanding) * 100) : "0.0%"}</span>
                    </div>
                    <Progress
                      value={outstanding > 0 ? (overdue / outstanding) * 100 : 0}
                      className="h-2"
                    />
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
