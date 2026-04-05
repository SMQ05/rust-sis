"use client";

import { useState, useEffect } from "react";
import { api, endpoints } from "@/lib/api/client";
import {
  Building2,
  DollarSign,
  Receipt,
  Loader2,
  AlertCircle,
  CreditCard,
  Clock,
  CheckCircle2,
  XCircle,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";

// ── Types ──────────────────────────────────────────────

interface SchoolBilling {
  school_id: string;
  school_name: string;
  plan_name: string;
  monthly_cost: number;
  status: string;
}

interface RecentInvoice {
  id: string;
  invoice_number: string;
  school_name?: string;
  amount: number;
  status: string;
  due_date: string;
  created_at?: string;
}

interface BillingOverview {
  total_schools: number;
  current_month_total: number;
  outstanding_balance: number;
  currency: string;
  schools: SchoolBilling[];
  recent_invoices: RecentInvoice[];
}

// ── Helpers ────────────────────────────────────────────

function fmt(n: number, currency = "USD") {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(n);
}

function statusBadge(status: string) {
  const s = status.toLowerCase();
  if (s === "paid" || s === "active")
    return (
      <Badge className="bg-green-100 text-green-700 border-green-200">
        <CheckCircle2 className="w-3 h-3 mr-1" />
        {status}
      </Badge>
    );
  if (s === "pending" || s === "due")
    return (
      <Badge className="bg-amber-100 text-amber-700 border-amber-200">
        <Clock className="w-3 h-3 mr-1" />
        {status}
      </Badge>
    );
  if (s === "overdue" || s === "failed" || s === "suspended")
    return (
      <Badge className="bg-red-100 text-red-700 border-red-200">
        <XCircle className="w-3 h-3 mr-1" />
        {status}
      </Badge>
    );
  return <Badge variant="secondary">{status}</Badge>;
}

function formatDate(iso: string) {
  try {
    return new Date(iso).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  } catch {
    return iso;
  }
}

// ── Component ──────────────────────────────────────────

export default function MCHBillingPage() {
  const [data, setData] = useState<BillingOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    api
      .get<BillingOverview>(endpoints.billing.overview)
      .then(setData)
      .catch((err) => setError(err.message || "Failed to load billing data"))
      .finally(() => setLoading(false));
  }, []);

  if (loading)
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-8 h-8 animate-spin text-indigo-600" />
      </div>
    );

  if (error)
    return (
      <div className="flex items-center gap-3 bg-red-50 border border-red-200 rounded-lg p-4">
        <AlertCircle className="w-5 h-5 text-red-600 shrink-0" />
        <div>
          <p className="text-sm font-medium text-red-800">Failed to load billing data</p>
          <p className="text-xs text-red-600">{error}</p>
        </div>
      </div>
    );

  const currency = data?.currency || "USD";
  const schools = data?.schools || [];
  const invoices = data?.recent_invoices || [];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Billing Overview</h1>
        <p className="text-sm text-slate-500 mt-1">
          Organization-wide billing summary and school subscriptions
        </p>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-lg border border-slate-200 p-5">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-9 h-9 bg-indigo-100 rounded-lg flex items-center justify-center">
              <Building2 className="w-5 h-5 text-indigo-600" />
            </div>
            <p className="text-xs font-medium text-slate-500 uppercase tracking-wide">
              Total Schools
            </p>
          </div>
          <p className="text-2xl font-bold text-slate-900">{data?.total_schools ?? 0}</p>
          <p className="text-xs text-slate-500 mt-1">Active subscriptions</p>
        </div>

        <div className="bg-white rounded-lg border border-slate-200 p-5">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-9 h-9 bg-indigo-100 rounded-lg flex items-center justify-center">
              <CreditCard className="w-5 h-5 text-indigo-600" />
            </div>
            <p className="text-xs font-medium text-slate-500 uppercase tracking-wide">
              Current Month
            </p>
          </div>
          <p className="text-2xl font-bold text-slate-900">
            {fmt(data?.current_month_total ?? 0, currency)}
          </p>
          <p className="text-xs text-slate-500 mt-1">Total billing this month</p>
        </div>

        <div className="bg-white rounded-lg border border-slate-200 p-5">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-9 h-9 bg-red-100 rounded-lg flex items-center justify-center">
              <DollarSign className="w-5 h-5 text-red-600" />
            </div>
            <p className="text-xs font-medium text-slate-500 uppercase tracking-wide">
              Outstanding
            </p>
          </div>
          <p className={`text-2xl font-bold ${(data?.outstanding_balance ?? 0) > 0 ? "text-red-600" : "text-green-700"}`}>
            {fmt(data?.outstanding_balance ?? 0, currency)}
          </p>
          <p className="text-xs text-slate-500 mt-1">Unpaid balance</p>
        </div>
      </div>

      {/* Schools breakdown */}
      <div className="bg-white rounded-lg border border-slate-200 overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100">
          <h2 className="font-semibold text-slate-900">Schools Breakdown</h2>
          <p className="text-xs text-slate-500 mt-0.5">Subscription status per school</p>
        </div>
        {schools.length === 0 ? (
          <div className="text-center py-12">
            <Building2 className="w-10 h-10 text-slate-300 mx-auto mb-2" />
            <p className="text-slate-500 text-sm">No schools found</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50">
                  <th className="text-left px-6 py-3 font-medium text-slate-600">School Name</th>
                  <th className="text-left px-6 py-3 font-medium text-slate-600">Plan</th>
                  <th className="text-left px-6 py-3 font-medium text-slate-600">Monthly Cost</th>
                  <th className="text-left px-6 py-3 font-medium text-slate-600">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {schools.map((s) => (
                  <tr key={s.school_id} className="hover:bg-slate-50">
                    <td className="px-6 py-3 font-medium text-slate-900">{s.school_name}</td>
                    <td className="px-6 py-3">
                      <Badge variant="outline" className="border-indigo-200 text-indigo-700">
                        {s.plan_name}
                      </Badge>
                    </td>
                    <td className="px-6 py-3 text-slate-700">{fmt(s.monthly_cost, currency)}</td>
                    <td className="px-6 py-3">{statusBadge(s.status)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Recent invoices */}
      <div className="bg-white rounded-lg border border-slate-200 overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100">
          <h2 className="font-semibold text-slate-900">Recent Invoices</h2>
          <p className="text-xs text-slate-500 mt-0.5">Latest billing transactions</p>
        </div>
        {invoices.length === 0 ? (
          <div className="text-center py-12">
            <Receipt className="w-10 h-10 text-slate-300 mx-auto mb-2" />
            <p className="text-slate-500 text-sm">No invoices found</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50">
                  <th className="text-left px-6 py-3 font-medium text-slate-600">Invoice #</th>
                  {invoices.some((i) => i.school_name) && (
                    <th className="text-left px-6 py-3 font-medium text-slate-600">School</th>
                  )}
                  <th className="text-left px-6 py-3 font-medium text-slate-600">Amount</th>
                  <th className="text-left px-6 py-3 font-medium text-slate-600">Status</th>
                  <th className="text-left px-6 py-3 font-medium text-slate-600">Due Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {invoices.map((inv) => (
                  <tr key={inv.id} className="hover:bg-slate-50">
                    <td className="px-6 py-3 font-mono text-sm text-slate-900">
                      {inv.invoice_number}
                    </td>
                    {invoices.some((i) => i.school_name) && (
                      <td className="px-6 py-3 text-slate-700">{inv.school_name || "—"}</td>
                    )}
                    <td className="px-6 py-3 font-medium text-slate-900">
                      {fmt(inv.amount, currency)}
                    </td>
                    <td className="px-6 py-3">{statusBadge(inv.status)}</td>
                    <td className="px-6 py-3 text-slate-600">{formatDate(inv.due_date)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
