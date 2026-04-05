"use client";

import React from "react";
import { useParentAuth } from "@/stores/parent-auth";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  CreditCard,
  CheckCircle2,
  Clock,
  Receipt,
  DollarSign,
} from "lucide-react";

const feeBreakdown = [
  { category: "Tuition", amount: 1250.0, status: "due" as const },
  { category: "Lab Fees", amount: 150.0, status: "paid" as const },
  { category: "Library", amount: 50.0, status: "paid" as const },
  { category: "Technology", amount: 75.0, status: "due" as const },
  { category: "Activities", amount: 100.0, status: "paid" as const },
];

const paymentHistory = [
  {
    id: "TXN-001",
    date: "2025-02-01",
    description: "Tuition - February",
    child: "Ali Khan",
    amount: 1250.0,
    method: "Credit Card",
    status: "paid" as const,
  },
  {
    id: "TXN-002",
    date: "2025-01-15",
    description: "Tuition - January",
    child: "Ali Khan",
    amount: 1250.0,
    method: "Bank Transfer",
    status: "paid" as const,
  },
  {
    id: "TXN-003",
    date: "2025-01-15",
    description: "Tuition - January",
    child: "Sara Khan",
    amount: 800.0,
    method: "Bank Transfer",
    status: "paid" as const,
  },
  {
    id: "TXN-004",
    date: "2025-01-10",
    description: "Lab Fee",
    child: "Ali Khan",
    amount: 150.0,
    method: "Credit Card",
    status: "paid" as const,
  },
  {
    id: "TXN-005",
    date: "2025-02-15",
    description: "Tuition - February",
    child: "Sara Khan",
    amount: 800.0,
    method: "—",
    status: "pending" as const,
  },
  {
    id: "TXN-006",
    date: "2024-12-15",
    description: "Tuition - December",
    child: "Ali Khan",
    amount: 1250.0,
    method: "Credit Card",
    status: "paid" as const,
  },
  {
    id: "TXN-007",
    date: "2024-12-15",
    description: "Tuition - December",
    child: "Sara Khan",
    amount: 800.0,
    method: "Bank Transfer",
    status: "paid" as const,
  },
  {
    id: "TXN-008",
    date: "2024-12-05",
    description: "Art Supplies",
    child: "Sara Khan",
    amount: 35.0,
    method: "Credit Card",
    status: "paid" as const,
  },
];

export default function PaymentsPage() {
  const { user } = useParentAuth();
  const totalOutstanding = 2050.0;
  const totalPaidThisYear = 7535.0;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-gray-800 sm:text-3xl">
          Payments &amp; Receipts
        </h1>
        <p className="mt-1 text-gray-500">
          Manage fees for {user?.children.map((c) => c.name).join(" & ") ?? "your children"}
        </p>
      </div>

      {/* Summary Cards */}
      <div className="grid gap-4 sm:grid-cols-3">
        <Card className="rounded-xl border-0 shadow-sm">
          <CardContent className="flex items-center gap-4 py-6">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
              <Clock className="h-6 w-6" />
            </div>
            <div>
              <p className="text-xs font-medium text-gray-400 uppercase tracking-wide">
                Outstanding
              </p>
              <p className="text-2xl font-bold text-gray-800">
                ${totalOutstanding.toLocaleString()}
              </p>
            </div>
          </CardContent>
        </Card>
        <Card className="rounded-xl border-0 shadow-sm">
          <CardContent className="flex items-center gap-4 py-6">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <CheckCircle2 className="h-6 w-6" />
            </div>
            <div>
              <p className="text-xs font-medium text-gray-400 uppercase tracking-wide">
                Paid This Year
              </p>
              <p className="text-2xl font-bold text-gray-800">
                ${totalPaidThisYear.toLocaleString()}
              </p>
            </div>
          </CardContent>
        </Card>
        <Card className="rounded-xl border-0 shadow-sm">
          <CardContent className="flex flex-col items-center justify-center gap-3 py-6">
            <Button className="w-full rounded-xl bg-teal-600 text-white hover:bg-teal-700 font-semibold h-12 text-base">
              <CreditCard className="mr-2 h-5 w-5" /> Pay Now —{" "}
              ${totalOutstanding.toLocaleString()}
            </Button>
            <p className="text-xs text-gray-400">
              Secure payment via school portal
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Fee Breakdown */}
      <Card className="rounded-xl border-0 shadow-sm">
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-base font-semibold text-gray-800">
            <Receipt className="h-5 w-5 text-teal-500" /> Fee Breakdown —
            Current Period
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {feeBreakdown.map((fee, i) => (
              <div
                key={i}
                className="flex items-center justify-between rounded-lg bg-gray-50 px-4 py-3"
              >
                <span className="text-sm font-medium text-gray-800">
                  {fee.category}
                </span>
                <div className="flex items-center gap-3">
                  <span className="text-sm font-semibold text-gray-800">
                    ${fee.amount.toFixed(2)}
                  </span>
                  <Badge
                    className={`rounded-full text-xs ${
                      fee.status === "paid"
                        ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                        : "bg-amber-50 text-amber-700 border-amber-200"
                    }`}
                  >
                    {fee.status === "paid" ? (
                      <CheckCircle2 className="mr-1 h-3 w-3" />
                    ) : (
                      <Clock className="mr-1 h-3 w-3" />
                    )}
                    {fee.status}
                  </Badge>
                </div>
              </div>
            ))}
          </div>
          <div className="mt-4 flex items-center justify-between rounded-lg bg-teal-50 px-4 py-3 border border-teal-200">
            <span className="text-sm font-semibold text-teal-800">
              <DollarSign className="mr-1 inline h-4 w-4" />
              Total Outstanding
            </span>
            <span className="text-lg font-bold text-teal-800">
              ${totalOutstanding.toLocaleString()}
            </span>
          </div>
        </CardContent>
      </Card>

      {/* Payment History Table */}
      <Card className="rounded-xl border-0 shadow-sm">
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-base font-semibold text-gray-800">
            <CreditCard className="h-5 w-5 text-teal-500" /> Payment History
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="text-xs">Transaction</TableHead>
                  <TableHead className="text-xs">Date</TableHead>
                  <TableHead className="text-xs">Description</TableHead>
                  <TableHead className="text-xs">Child</TableHead>
                  <TableHead className="text-xs">Method</TableHead>
                  <TableHead className="text-xs text-right">Amount</TableHead>
                  <TableHead className="text-xs text-right">Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {paymentHistory.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell className="text-xs font-mono text-gray-400">
                      {p.id}
                    </TableCell>
                    <TableCell className="text-xs text-gray-500">
                      {p.date}
                    </TableCell>
                    <TableCell className="text-xs font-medium text-gray-800">
                      {p.description}
                    </TableCell>
                    <TableCell className="text-xs text-gray-500">
                      {p.child}
                    </TableCell>
                    <TableCell className="text-xs text-gray-500">
                      {p.method}
                    </TableCell>
                    <TableCell className="text-xs text-right font-semibold text-gray-800">
                      ${p.amount.toFixed(2)}
                    </TableCell>
                    <TableCell className="text-right">
                      <Badge
                        className={`rounded-full text-xs ${
                          p.status === "paid"
                            ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                            : "bg-amber-50 text-amber-700 border-amber-200"
                        }`}
                      >
                        {p.status === "paid" ? (
                          <CheckCircle2 className="mr-1 h-3 w-3" />
                        ) : (
                          <Clock className="mr-1 h-3 w-3" />
                        )}
                        {p.status}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
