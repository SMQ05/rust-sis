/**
 * SaaS Super Admin - Subscriptions & Billing Page
 */

"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { CreditCard, TrendingUp, Users, DollarSign, FileText } from "lucide-react";

const subscriptions = [
  {
    id: "sub_001",
    tenant: "Greenfield Academy",
    plan: "Enterprise",
    status: "active",
    nextBilling: "2024-04-15",
    amount: 499,
    paymentMethod: "Visa •••• 4242",
  },
  {
    id: "sub_002",
    tenant: "Sunrise International",
    plan: "Professional",
    status: "active",
    nextBilling: "2024-04-10",
    amount: 199,
    paymentMethod: "Mastercard •••• 8888",
  },
];

export default function SubscriptionsPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white">Subscriptions & Billing</h1>
        <p className="text-gray-400 mt-1">Manage billing and revenue</p>
      </div>

      {/* Revenue Stats */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card className="bg-[#1a1a24] border-gray-800">
          <CardContent className="p-6">
            <div className="flex items-center gap-3">
              <DollarSign className="w-5 h-5 text-green-400" />
              <div>
                <p className="text-sm text-gray-400">Current MRR</p>
                <p className="text-2xl font-bold text-white">$18,500</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="bg-[#1a1a24] border-gray-800">
          <CardContent className="p-6">
            <div className="flex items-center gap-3">
              <TrendingUp className="w-5 h-5 text-blue-400" />
              <div>
                <p className="text-sm text-gray-400">Churn Rate</p>
                <p className="text-2xl font-bold text-white">2.4%</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="bg-[#1a1a24] border-gray-800">
          <CardContent className="p-6">
            <div className="flex items-center gap-3">
              <Users className="w-5 h-5 text-purple-400" />
              <div>
                <p className="text-sm text-gray-400">Avg LTV</p>
                <p className="text-2xl font-bold text-white">$4,200</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="bg-[#1a1a24] border-gray-800">
          <CardContent className="p-6">
            <div className="flex items-center gap-3">
              <CreditCard className="w-5 h-5 text-yellow-400" />
              <div>
                <p className="text-sm text-gray-400">Active Subs</p>
                <p className="text-2xl font-bold text-white">68</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Subscriptions Table */}
      <Card className="bg-[#1a1a24] border-gray-800">
        <CardHeader>
          <CardTitle className="text-white">Active Subscriptions</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow className="border-gray-800">
                <TableHead className="text-gray-400">Tenant</TableHead>
                <TableHead className="text-gray-400">Plan</TableHead>
                <TableHead className="text-gray-400">Status</TableHead>
                <TableHead className="text-gray-400">Next Billing</TableHead>
                <TableHead className="text-gray-400">Amount</TableHead>
                <TableHead className="text-gray-400">Payment Method</TableHead>
                <TableHead className="text-gray-400">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {subscriptions.map((sub) => (
                <TableRow key={sub.id} className="border-gray-800">
                  <TableCell className="text-white">{sub.tenant}</TableCell>
                  <TableCell className="text-gray-300">{sub.plan}</TableCell>
                  <TableCell>
                    <Badge
                      variant="outline"
                      className="bg-green-500/10 text-green-400 border-green-500/30"
                    >
                      {sub.status}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-gray-300">{sub.nextBilling}</TableCell>
                  <TableCell className="text-white">${sub.amount}</TableCell>
                  <TableCell className="text-gray-300">{sub.paymentMethod}</TableCell>
                  <TableCell>
                    <Button size="sm" variant="ghost" className="text-blue-400">
                      <FileText className="w-4 h-4" />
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
