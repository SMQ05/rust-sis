"use client";

import React, { useEffect, useState } from "react";
import { api, endpoints } from "@/lib/api/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  AlertTriangle,
  DollarSign,
  CheckCircle,
  Clock,
  XCircle,
  Download,
  CreditCard,
  Receipt,
} from "lucide-react";

interface FeeItem {
  id: string;
  description: string;
  amount: number;
  dueDate: string;
  status: "paid" | "pending" | "overdue";
  paidDate?: string;
  receiptUrl?: string;
  transactionId?: string;
}

interface FeeSummary {
  totalFees: number;
  totalPaid: number;
  outstanding: number;
  currency: string;
}

interface FeesData {
  summary: FeeSummary;
  fees: FeeItem[];
}

export default function StudentFeesPage() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<FeesData | null>(null);

  useEffect(() => {
    fetchFees();
  }, []);

  const fetchFees = async () => {
    try {
      setLoading(true);
      setError(null);

      const feesData = await api.get<FeesData>(endpoints.student.fees);
      setData(feesData);
    } catch (err) {
      console.error("Failed to fetch fees:", err);
      setError("Failed to load fee information. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const getStatusBadge = (status: FeeItem["status"]) => {
    switch (status) {
      case "paid":
        return (
          <Badge className="bg-green-100 text-green-800 border-green-200">
            <CheckCircle className="w-3 h-3 mr-1" />
            Paid
          </Badge>
        );
      case "pending":
        return (
          <Badge className="bg-yellow-100 text-yellow-800 border-yellow-200">
            <Clock className="w-3 h-3 mr-1" />
            Pending
          </Badge>
        );
      case "overdue":
        return (
          <Badge className="bg-red-100 text-red-800 border-red-200">
            <XCircle className="w-3 h-3 mr-1" />
            Overdue
          </Badge>
        );
    }
  };

  const formatCurrency = (amount: number, currency?: string) => {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: currency || "USD",
    }).format(amount);
  };

  const handleDownloadReceipt = (receiptUrl: string) => {
    window.open(receiptUrl, "_blank");
  };

  if (loading) {
    return <FeesSkeleton />;
  }

  if (error) {
    return (
      <div className="space-y-6">
        <Alert variant="destructive">
          <AlertTriangle className="h-4 w-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
        <Button onClick={fetchFees}>Retry</Button>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="space-y-6">
        <Alert>
          <AlertTriangle className="h-4 w-4" />
          <AlertDescription>No fee data available</AlertDescription>
        </Alert>
      </div>
    );
  }

  const { summary, fees } = data;
  const upcomingDues = fees.filter(
    (f) => f.status === "pending" && new Date(f.dueDate) > new Date()
  );
  const overdueFees = fees.filter((f) => f.status === "overdue");

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Fees &amp; Payments</h1>
          <p className="mt-1 text-gray-500">View your fee details and payment history</p>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid gap-4 sm:grid-cols-3">
        <Card className="bg-gradient-to-br from-indigo-50 to-blue-50 border-indigo-200">
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-indigo-700 font-medium">Total Fees</p>
                <p className="text-2xl font-bold text-indigo-900">
                  {formatCurrency(summary.totalFees, summary.currency)}
                </p>
              </div>
              <DollarSign className="w-10 h-10 text-indigo-500" />
            </div>
          </CardContent>
        </Card>
        <Card className="bg-gradient-to-br from-green-50 to-emerald-50 border-green-200">
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-green-700 font-medium">Total Paid</p>
                <p className="text-2xl font-bold text-green-900">
                  {formatCurrency(summary.totalPaid, summary.currency)}
                </p>
              </div>
              <CheckCircle className="w-10 h-10 text-green-500" />
            </div>
          </CardContent>
        </Card>
        <Card
          className={`bg-gradient-to-br ${
            summary.outstanding > 0
              ? "from-red-50 to-orange-50 border-red-200"
              : "from-gray-50 to-slate-50 border-gray-200"
          }`}
        >
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <div>
                <p
                  className={`text-sm font-medium ${
                    summary.outstanding > 0 ? "text-red-700" : "text-gray-700"
                  }`}
                >
                  Outstanding
                </p>
                <p
                  className={`text-2xl font-bold ${
                    summary.outstanding > 0 ? "text-red-900" : "text-gray-900"
                  }`}
                >
                  {formatCurrency(summary.outstanding, summary.currency)}
                </p>
              </div>
              <CreditCard
                className={`w-10 h-10 ${
                  summary.outstanding > 0 ? "text-red-500" : "text-gray-400"
                }`}
              />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Overdue Alert */}
      {overdueFees.length > 0 && (
        <Alert variant="destructive">
          <AlertTriangle className="h-4 w-4" />
          <AlertDescription>
            You have {overdueFees.length} overdue payment{overdueFees.length > 1 ? "s" : ""}.
            Please make payment as soon as possible to avoid penalties.
          </AlertDescription>
        </Alert>
      )}

      {/* Upcoming Due Dates */}
      {upcomingDues.length > 0 && (
        <Card className="rounded-2xl border-0 shadow-sm border-l-4 border-l-amber-400">
          <CardHeader className="pb-2">
            <CardTitle className="text-lg font-semibold text-gray-900 flex items-center gap-2">
              <Clock className="w-5 h-5 text-amber-500" />
              Upcoming Due Dates
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {upcomingDues.map((fee) => (
                <div
                  key={fee.id}
                  className="flex items-center justify-between p-3 bg-amber-50 rounded-lg"
                >
                  <div>
                    <p className="text-sm font-medium text-gray-900">{fee.description}</p>
                    <p className="text-xs text-gray-500">
                      Due:{" "}
                      {new Date(fee.dueDate).toLocaleDateString("en-US", {
                        month: "short",
                        day: "numeric",
                        year: "numeric",
                      })}
                    </p>
                  </div>
                  <p className="font-bold text-amber-700">
                    {formatCurrency(fee.amount, summary.currency)}
                  </p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Payment History Table */}
      <Card className="rounded-2xl border-0 shadow-sm">
        <CardHeader className="pb-2">
          <CardTitle className="text-lg font-semibold text-gray-900 flex items-center gap-2">
            <Receipt className="w-5 h-5 text-gray-500" />
            Payment History
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {fees.length === 0 ? (
            <div className="p-8 text-center">
              <DollarSign className="w-12 h-12 text-gray-300 mx-auto mb-4" />
              <p className="text-gray-500">No payment records found</p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Description</TableHead>
                  <TableHead>Due Date</TableHead>
                  <TableHead className="text-right">Amount</TableHead>
                  <TableHead className="text-center">Status</TableHead>
                  <TableHead className="text-center">Receipt</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {fees.map((fee) => (
                  <TableRow key={fee.id}>
                    <TableCell>
                      <p className="font-medium text-gray-900">{fee.description}</p>
                      {fee.transactionId && (
                        <p className="text-xs text-gray-400">Txn: {fee.transactionId}</p>
                      )}
                    </TableCell>
                    <TableCell className="text-sm text-gray-500">
                      {new Date(fee.dueDate).toLocaleDateString("en-US", {
                        month: "short",
                        day: "numeric",
                        year: "numeric",
                      })}
                    </TableCell>
                    <TableCell className="text-right font-semibold">
                      {formatCurrency(fee.amount, summary.currency)}
                    </TableCell>
                    <TableCell className="text-center">{getStatusBadge(fee.status)}</TableCell>
                    <TableCell className="text-center">
                      {fee.status === "paid" && fee.receiptUrl ? (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleDownloadReceipt(fee.receiptUrl!)}
                          className="text-indigo-600 hover:text-indigo-800"
                        >
                          <Download className="w-4 h-4 mr-1" />
                          Receipt
                        </Button>
                      ) : (
                        <span className="text-gray-300">—</span>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function FeesSkeleton() {
  return (
    <div className="space-y-6">
      <div>
        <Skeleton className="h-8 w-48 mb-2" />
        <Skeleton className="h-4 w-64" />
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        {Array.from({ length: 3 }).map((_, i) => (
          <Skeleton key={i} className="h-28 rounded-xl" />
        ))}
      </div>
      <Skeleton className="h-10 w-full" />
      <div className="space-y-2">
        {Array.from({ length: 6 }).map((_, i) => (
          <Skeleton key={i} className="h-14 w-full" />
        ))}
      </div>
    </div>
  );
}
