"use client";

import { useState, useEffect } from "react";
import { api, endpoints } from "@/lib/api/client";
import { DollarSign, TrendingUp, TrendingDown, Loader2, AlertCircle, Building2 } from "lucide-react";

interface CampusFinancial {
  campus_id: string;
  campus_name: string;
  total_revenue: number;
  total_expenses: number;
  net_income: number;
  fee_collection_rate: number;
  pending_fees: number;
}

interface FinancialData {
  campuses: CampusFinancial[];
  total_revenue: number;
  total_expenses: number;
  net_income: number;
  currency: string;
}

function fmt(n: number, currency = "USD") {
  return new Intl.NumberFormat("en-US", { style: "currency", currency, maximumFractionDigits: 0 }).format(n);
}

export default function FinancesPage() {
  const [data, setData] = useState<FinancialData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    api.get<FinancialData>(endpoints.multiCampus.analytics.financial)
      .then(setData)
      .catch((err) => setError(err.message || "Failed to load financial data"))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return (
    <div className="flex items-center justify-center py-20">
      <Loader2 className="w-8 h-8 animate-spin text-indigo-600" />
    </div>
  );

  if (error) return (
    <div className="flex items-center gap-3 bg-red-50 border border-red-200 rounded-lg p-4">
      <AlertCircle className="w-5 h-5 text-red-600 shrink-0" />
      <div>
        <p className="text-sm font-medium text-red-800">Failed to load financial data</p>
        <p className="text-xs text-red-600">{error}</p>
      </div>
    </div>
  );

  const currency = data?.currency || "USD";
  const campuses = data?.campuses || [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Financial Overview</h1>
        <p className="text-sm text-slate-500 mt-1">Cross-campus financial performance</p>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-lg border border-slate-200 p-5">
          <p className="text-xs text-slate-500 mb-1">Total Revenue</p>
          <p className="text-2xl font-bold text-slate-900">{fmt(data?.total_revenue || 0, currency)}</p>
          <p className="text-xs text-green-600 mt-1 flex items-center gap-1">
            <TrendingUp className="w-3 h-3" /> All campuses
          </p>
        </div>
        <div className="bg-white rounded-lg border border-slate-200 p-5">
          <p className="text-xs text-slate-500 mb-1">Total Expenses</p>
          <p className="text-2xl font-bold text-slate-900">{fmt(data?.total_expenses || 0, currency)}</p>
        </div>
        <div className="bg-white rounded-lg border border-slate-200 p-5">
          <p className="text-xs text-slate-500 mb-1">Net Income</p>
          <p className={`text-2xl font-bold ${(data?.net_income || 0) >= 0 ? "text-green-700" : "text-red-600"}`}>
            {fmt(data?.net_income || 0, currency)}
          </p>
          {(data?.net_income || 0) >= 0 ? (
            <p className="text-xs text-green-600 mt-1 flex items-center gap-1"><TrendingUp className="w-3 h-3" />Surplus</p>
          ) : (
            <p className="text-xs text-red-600 mt-1 flex items-center gap-1"><TrendingDown className="w-3 h-3" />Deficit</p>
          )}
        </div>
      </div>

      {/* Campus breakdown */}
      <div className="bg-white rounded-lg border border-slate-200 overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100">
          <h2 className="font-semibold text-slate-900">Campus Financial Breakdown</h2>
        </div>
        {campuses.length === 0 ? (
          <div className="text-center py-12">
            <DollarSign className="w-10 h-10 text-slate-300 mx-auto mb-2" />
            <p className="text-slate-500 text-sm">No financial data available</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50">
                  <th className="text-left px-6 py-3 font-medium text-slate-600">Campus</th>
                  <th className="text-left px-6 py-3 font-medium text-slate-600">Revenue</th>
                  <th className="text-left px-6 py-3 font-medium text-slate-600">Expenses</th>
                  <th className="text-left px-6 py-3 font-medium text-slate-600">Net</th>
                  <th className="text-left px-6 py-3 font-medium text-slate-600">Fee Collection</th>
                  <th className="text-left px-6 py-3 font-medium text-slate-600">Pending Fees</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {campuses.map((c) => (
                  <tr key={c.campus_id} className="hover:bg-slate-50">
                    <td className="px-6 py-3 font-medium text-slate-900">{c.campus_name}</td>
                    <td className="px-6 py-3 text-slate-700">{fmt(c.total_revenue, currency)}</td>
                    <td className="px-6 py-3 text-slate-700">{fmt(c.total_expenses, currency)}</td>
                    <td className={`px-6 py-3 font-medium ${c.net_income >= 0 ? "text-green-700" : "text-red-600"}`}>
                      {fmt(c.net_income, currency)}
                    </td>
                    <td className="px-6 py-3">
                      <div className="flex items-center gap-2">
                        <div className="bg-slate-100 rounded-full h-1.5 w-16">
                          <div className="bg-indigo-500 h-1.5 rounded-full" style={{ width: `${c.fee_collection_rate}%` }} />
                        </div>
                        <span>{c.fee_collection_rate.toFixed(0)}%</span>
                      </div>
                    </td>
                    <td className="px-6 py-3 text-red-600">{fmt(c.pending_fees, currency)}</td>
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
