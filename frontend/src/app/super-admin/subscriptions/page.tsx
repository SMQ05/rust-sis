"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { DollarSign, TrendingUp, TrendingDown, CreditCard, Receipt } from "lucide-react";

const mockSubscriptions = [
  { id: "SUB-001", tenant: "Oxford Grammar School", plan: "Professional", status: "Active", nextBilling: "2025-03-15", amount: 199, method: "Visa ****4242" },
  { id: "SUB-002", tenant: "Al-Hilal Academy", plan: "Enterprise", status: "Active", nextBilling: "2025-03-01", amount: 499, method: "Wire Transfer" },
  { id: "SUB-003", tenant: "Green Valley School", plan: "Starter", status: "Active", nextBilling: "2025-03-20", amount: 49, method: "Visa ****8888" },
  { id: "SUB-004", tenant: "City International", plan: "Free", status: "Trial", nextBilling: "2025-03-01", amount: 0, method: "—" },
  { id: "SUB-005", tenant: "Sunrise Academy", plan: "Professional", status: "Active", nextBilling: "2025-03-22", amount: 199, method: "Mastercard ****1234" },
  { id: "SUB-006", tenant: "Test School", plan: "Starter", status: "Past Due", nextBilling: "2025-02-05", amount: 49, method: "Visa ****5555" },
  { id: "SUB-007", tenant: "Royal Institute", plan: "Enterprise", status: "Active", nextBilling: "2025-04-01", amount: 499, method: "Wire Transfer" },
  { id: "SUB-008", tenant: "Beacon House Branch 4", plan: "Professional", status: "Active", nextBilling: "2025-03-12", amount: 199, method: "Visa ****9999" },
];

const statusColors: Record<string, string> = {
  Active: "bg-green-500/20 text-green-400 border-green-600",
  Trial: "bg-blue-500/20 text-blue-400 border-blue-600",
  "Past Due": "bg-red-500/20 text-red-400 border-red-600",
  Canceled: "bg-gray-500/20 text-gray-500 border-gray-600",
};

export default function SubscriptionsPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white">Subscriptions & Billing</h1>
        <p className="text-gray-400 mt-1">Revenue tracking and subscription management.</p>
      </div>

      {/* Revenue KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: "Current MRR", value: "$48,320", change: "+8.3%", icon: DollarSign, trend: "up" },
          { label: "Annual Run Rate", value: "$579,840", change: "+12.1%", icon: TrendingUp, trend: "up" },
          { label: "Churn Rate", value: "2.1%", change: "-0.3%", icon: TrendingDown, trend: "down" },
          { label: "Avg LTV", value: "$2,847", change: "+$120", icon: CreditCard, trend: "up" },
        ].map((kpi) => (
          <Card key={kpi.label} className="border-gray-800 bg-[#0d0d14]">
            <CardContent className="p-4">
              <div className="flex items-center justify-between mb-2">
                <kpi.icon className="h-4 w-4 text-gray-500" />
                <span className={`text-xs font-medium ${kpi.trend === "up" ? "text-green-400" : "text-green-400"}`}>
                  {kpi.change}
                </span>
              </div>
              <p className="text-2xl font-bold text-white">{kpi.value}</p>
              <p className="text-xs text-gray-500 mt-1">{kpi.label}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Subscriptions Table */}
      <Card className="border-gray-800 bg-[#0d0d14]">
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <CardTitle className="text-sm font-medium text-gray-300">All Subscriptions</CardTitle>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" className="border-gray-700 text-gray-300 hover:bg-gray-800">
                <Receipt className="h-3 w-3 mr-1" /> Create Invoice
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow className="border-gray-800 hover:bg-transparent">
                <TableHead className="text-gray-500">ID</TableHead>
                <TableHead className="text-gray-500">Tenant</TableHead>
                <TableHead className="text-gray-500">Plan</TableHead>
                <TableHead className="text-gray-500">Status</TableHead>
                <TableHead className="text-gray-500">Next Billing</TableHead>
                <TableHead className="text-gray-500 text-right">Amount</TableHead>
                <TableHead className="text-gray-500">Payment Method</TableHead>
                <TableHead className="text-gray-500">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {mockSubscriptions.map((sub) => (
                <TableRow key={sub.id} className="border-gray-800 hover:bg-gray-800/30">
                  <TableCell className="text-gray-500 text-xs font-mono">{sub.id}</TableCell>
                  <TableCell className="text-gray-200 font-medium">{sub.tenant}</TableCell>
                  <TableCell>
                    <Badge className="text-xs border bg-purple-500/20 text-purple-400 border-purple-600">{sub.plan}</Badge>
                  </TableCell>
                  <TableCell>
                    <Badge className={`text-xs border ${statusColors[sub.status]}`}>{sub.status}</Badge>
                  </TableCell>
                  <TableCell className="text-gray-400 text-sm">{sub.nextBilling}</TableCell>
                  <TableCell className="text-right text-gray-200 font-medium">${sub.amount}/mo</TableCell>
                  <TableCell className="text-gray-500 text-sm">{sub.method}</TableCell>
                  <TableCell>
                    <Button variant="ghost" size="sm" className="text-gray-400 hover:text-gray-200 hover:bg-gray-800">
                      Manage
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
