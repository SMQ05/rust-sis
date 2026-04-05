"use client";

import { useState, useEffect } from "react";
import { api, endpoints } from "@/lib/api/client";
import {
  Receipt,
  Loader2,
  AlertCircle,
  CreditCard,
  Clock,
  CheckCircle2,
  XCircle,
  Download,
  Crown,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";

// ── Types ──────────────────────────────────────────────

interface Invoice {
  id: string;
  invoice_number: string;
  amount: number;
  status: string;
  due_date: string;
  created_at?: string;
  period_start?: string;
  period_end?: string;
  pdf_url?: string;
}

interface MyInvoicesResponse {
  plan_name: string;
  plan_tier?: number;
  monthly_cost: number;
  outstanding_balance: number;
  currency: string;
  invoices: Invoice[];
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
  if (s === "paid")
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
  if (s === "overdue" || s === "failed")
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

export default function IOBillingPage() {
  const [data, setData] = useState<MyInvoicesResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    api
      .get<MyInvoicesResponse>(endpoints.billing.myInvoices)
      .then(setData)
      .catch((err) => setError(err.message || "Failed to load billing data"))
      .finally(() => setLoading(false));
  }, []);

  if (loading)
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-8 h-8 animate-spin text-amber-600" />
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
  const invoices = data?.invoices || [];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-amber-900">Billing & Invoices</h1>
        <p className="text-amber-700/60 mt-1">
          Your subscription plan and invoice history
        </p>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-lg border border-amber-200/60 p-5">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-9 h-9 bg-amber-100 rounded-lg flex items-center justify-center">
              <Crown className="w-5 h-5 text-amber-600" />
            </div>
            <p className="text-xs font-medium text-amber-700/70 uppercase tracking-wide">
              Current Plan
            </p>
          </div>
          <p className="text-2xl font-bold text-amber-900">{data?.plan_name ?? "—"}</p>
          {data?.plan_tier !== undefined && (
            <p className="text-xs text-amber-600 mt-1">Tier {data.plan_tier}</p>
          )}
        </div>

        <div className="bg-white rounded-lg border border-amber-200/60 p-5">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-9 h-9 bg-amber-100 rounded-lg flex items-center justify-center">
              <CreditCard className="w-5 h-5 text-amber-600" />
            </div>
            <p className="text-xs font-medium text-amber-700/70 uppercase tracking-wide">
              Monthly Cost
            </p>
          </div>
          <p className="text-2xl font-bold text-amber-900">
            {fmt(data?.monthly_cost ?? 0, currency)}
          </p>
          <p className="text-xs text-amber-600 mt-1">Per month</p>
        </div>

        <div className="bg-white rounded-lg border border-amber-200/60 p-5">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-9 h-9 bg-red-100 rounded-lg flex items-center justify-center">
              <Receipt className="w-5 h-5 text-red-600" />
            </div>
            <p className="text-xs font-medium text-amber-700/70 uppercase tracking-wide">
              Outstanding
            </p>
          </div>
          <p className={`text-2xl font-bold ${(data?.outstanding_balance ?? 0) > 0 ? "text-red-600" : "text-green-700"}`}>
            {fmt(data?.outstanding_balance ?? 0, currency)}
          </p>
          <p className="text-xs text-amber-600 mt-1">Unpaid balance</p>
        </div>
      </div>

      {/* Invoices table */}
      <div className="bg-white rounded-lg border border-amber-200/60 overflow-hidden">
        <div className="px-6 py-4 border-b border-amber-100">
          <h2 className="font-semibold text-amber-900">Invoices</h2>
          <p className="text-xs text-amber-600/70 mt-0.5">Your billing history</p>
        </div>
        {invoices.length === 0 ? (
          <div className="text-center py-12">
            <Receipt className="w-10 h-10 text-amber-200 mx-auto mb-2" />
            <p className="text-amber-600/60 text-sm">No invoices found</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-amber-100 bg-amber-50/50">
                  <th className="text-left px-6 py-3 font-medium text-amber-800">Invoice #</th>
                  <th className="text-left px-6 py-3 font-medium text-amber-800">Amount</th>
                  <th className="text-left px-6 py-3 font-medium text-amber-800">Status</th>
                  <th className="text-left px-6 py-3 font-medium text-amber-800">Due Date</th>
                  <th className="text-left px-6 py-3 font-medium text-amber-800">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-amber-100">
                {invoices.map((inv) => (
                  <tr key={inv.id} className="hover:bg-amber-50/50">
                    <td className="px-6 py-3 font-mono text-sm text-amber-900">
                      {inv.invoice_number}
                    </td>
                    <td className="px-6 py-3 font-medium text-amber-900">
                      {fmt(inv.amount, currency)}
                    </td>
                    <td className="px-6 py-3">{statusBadge(inv.status)}</td>
                    <td className="px-6 py-3 text-amber-700">{formatDate(inv.due_date)}</td>
                    <td className="px-6 py-3">
                      {inv.pdf_url ? (
                        <a
                          href={inv.pdf_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center text-sm text-amber-700 hover:text-amber-900 hover:bg-amber-100 rounded px-2 py-1 transition-colors"
                        >
                          <Download className="w-4 h-4 mr-1" />
                          PDF
                        </a>
                      ) : (
                        <span className="text-xs text-amber-400">—</span>
                      )}
                    </td>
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
