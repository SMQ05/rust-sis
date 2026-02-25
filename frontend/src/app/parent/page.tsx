"use client";

import React from "react";
import Link from "next/link";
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
  AlertTriangle,
  Bus,
  CreditCard,
  TrendingUp,
  MessageSquare,
  FileText,
  ArrowRight,
  CheckCircle2,
  Star,
} from "lucide-react";

const childrenData: Record<
  string,
  {
    name: string;
    gpa: number;
    gpaTrend: string;
    attendancePercent: number;
    attendanceDays: Array<{ day: number; status: "present" | "absent" | "late" | "none" }>;
    outstandingFees: number;
    feeDueDate: string;
    recentResults: Array<{
      title: string;
      subject: string;
      score: number;
      total: number;
    }>;
    paymentHistory: Array<{
      id: string;
      date: string;
      description: string;
      amount: number;
      status: "paid" | "pending";
    }>;
    encouragement: string;
  }
> = {
  c1: {
    name: "Ali Khan",
    gpa: 3.7,
    gpaTrend: "+0.2",
    attendancePercent: 94,
    attendanceDays: Array.from({ length: 30 }, (_, i) => ({
      day: i + 1,
      status:
        [5, 6, 12, 13, 19, 20, 26, 27].includes(i + 1)
          ? ("none" as const)
          : i + 1 === 8
            ? ("absent" as const)
            : i + 1 === 15
              ? ("late" as const)
              : ("present" as const),
    })),
    outstandingFees: 1250.0,
    feeDueDate: "3 days",
    recentResults: [
      { title: "Algebra Quiz #5", subject: "Math", score: 92, total: 100 },
      { title: "Science Lab Report", subject: "Science", score: 88, total: 100 },
      { title: "English Essay", subject: "English", score: 95, total: 100 },
      { title: "History Test", subject: "History", score: 78, total: 100 },
      { title: "Art Portfolio", subject: "Art", score: 97, total: 100 },
    ],
    paymentHistory: [
      { id: "t1", date: "2025-01-15", description: "Tuition - January", amount: 1250.0, status: "paid" },
      { id: "t2", date: "2024-12-15", description: "Tuition - December", amount: 1250.0, status: "paid" },
      { id: "t3", date: "2024-12-01", description: "Lab Fee", amount: 150.0, status: "paid" },
      { id: "t4", date: "2024-11-15", description: "Tuition - November", amount: 1250.0, status: "paid" },
      { id: "t5", date: "2024-11-01", description: "Field Trip", amount: 45.0, status: "paid" },
    ],
    encouragement: "Ali is doing wonderfully in Science! 🧪",
  },
  c2: {
    name: "Sara Khan",
    gpa: 3.9,
    gpaTrend: "+0.1",
    attendancePercent: 98,
    attendanceDays: Array.from({ length: 30 }, (_, i) => ({
      day: i + 1,
      status:
        [5, 6, 12, 13, 19, 20, 26, 27].includes(i + 1)
          ? ("none" as const)
          : i + 1 === 22
            ? ("late" as const)
            : ("present" as const),
    })),
    outstandingFees: 800.0,
    feeDueDate: "7 days",
    recentResults: [
      { title: "Reading Comprehension", subject: "English", score: 96, total: 100 },
      { title: "Math Quiz #8", subject: "Math", score: 94, total: 100 },
      { title: "Science Project", subject: "Science", score: 100, total: 100 },
      { title: "Spelling Bee", subject: "English", score: 90, total: 100 },
      { title: "Social Studies", subject: "History", score: 88, total: 100 },
    ],
    paymentHistory: [
      { id: "t1", date: "2025-01-15", description: "Tuition - January", amount: 800.0, status: "paid" },
      { id: "t2", date: "2024-12-15", description: "Tuition - December", amount: 800.0, status: "paid" },
      { id: "t3", date: "2024-12-05", description: "Art Supplies", amount: 35.0, status: "paid" },
      { id: "t4", date: "2024-11-15", description: "Tuition - November", amount: 800.0, status: "paid" },
      { id: "t5", date: "2024-11-10", description: "Book Fair", amount: 25.0, status: "paid" },
    ],
    encouragement: "Sara is a shining star in Reading! ⭐",
  },
};

const attendanceColors: Record<string, string> = {
  present: "bg-emerald-400",
  absent: "bg-red-400",
  late: "bg-amber-400",
  none: "bg-gray-100",
};

function ProgressRing({
  value,
  label,
  size = 120,
  strokeWidth = 10,
}: {
  value: number;
  label: string;
  size?: number;
  strokeWidth?: number;
}) {
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const percent = Math.min(value * 25, 100);
  const offset = circumference - (percent / 100) * circumference;

  return (
    <svg width={size} height={size} className="drop-shadow-sm">
      <circle
        cx={size / 2}
        cy={size / 2}
        r={radius}
        fill="none"
        stroke="#ccfbf1"
        strokeWidth={strokeWidth}
      />
      <circle
        cx={size / 2}
        cy={size / 2}
        r={radius}
        fill="none"
        stroke="url(#parentGradient)"
        strokeWidth={strokeWidth}
        strokeDasharray={circumference}
        strokeDashoffset={offset}
        strokeLinecap="round"
        transform={`rotate(-90 ${size / 2} ${size / 2})`}
        className="transition-all duration-1000"
      />
      <defs>
        <linearGradient id="parentGradient" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#0d9488" />
          <stop offset="100%" stopColor="#10b981" />
        </linearGradient>
      </defs>
      <text
        x="50%"
        y="44%"
        textAnchor="middle"
        dominantBaseline="middle"
        className="fill-gray-800 font-bold"
        fontSize={size * 0.24}
      >
        {value.toFixed(1)}
      </text>
      <text
        x="50%"
        y="62%"
        textAnchor="middle"
        dominantBaseline="middle"
        className="fill-gray-400"
        fontSize={size * 0.1}
      >
        {label}
      </text>
    </svg>
  );
}

export default function ParentDashboard() {
  const { user, selectedChildId } = useParentAuth();
  const parentName = user?.first_name ?? "Parent";
  const currentChildId = selectedChildId ?? "c1";
  const child = childrenData[currentChildId] ?? childrenData.c1;

  return (
    <div className="space-y-6">
      {/* Greeting */}
      <div>
        <h1 className="text-2xl font-bold text-gray-800 sm:text-3xl">
          Welcome back, {parentName}! 👋
        </h1>
        <p className="mt-1 text-gray-500">
          Here&apos;s how your family is doing today.
        </p>
      </div>

      {/* Alert Banners */}
      <div className="space-y-2">
        <div className="flex items-center gap-3 rounded-xl bg-amber-50 border border-amber-200 px-4 py-3">
          <AlertTriangle className="h-5 w-5 text-amber-500 flex-shrink-0" />
          <p className="text-sm font-medium text-amber-800">
            Fee installment of ${child.outstandingFees.toLocaleString()} due in{" "}
            {child.feeDueDate}
          </p>
          <Link
            href="/parent/payments"
            className="ml-auto text-sm font-semibold text-amber-700 hover:text-amber-900"
          >
            Pay Now →
          </Link>
        </div>
        <div className="flex items-center gap-3 rounded-xl bg-blue-50 border border-blue-200 px-4 py-3">
          <Bus className="h-5 w-5 text-blue-500 flex-shrink-0" />
          <p className="text-sm font-medium text-blue-800">
            School bus delayed by ~10 min this morning
          </p>
        </div>
      </div>

      {/* Encouragement */}
      <div className="rounded-xl bg-gradient-to-r from-teal-50 to-emerald-50 border border-teal-200 px-4 py-3">
        <p className="text-sm font-medium text-teal-800">
          {child.encouragement}
        </p>
      </div>

      {/* Progress + Attendance + Fees */}
      <div className="grid gap-6 md:grid-cols-3">
        {/* GPA */}
        <Card className="rounded-xl border-0 shadow-sm">
          <CardContent className="flex flex-col items-center justify-center py-6">
            <ProgressRing value={child.gpa} label="GPA" />
            <div className="mt-3 flex items-center gap-1">
              <TrendingUp className="h-4 w-4 text-emerald-500" />
              <span className="text-sm font-semibold text-emerald-600">
                {child.gpaTrend} this semester
              </span>
            </div>
          </CardContent>
        </Card>

        {/* Attendance Heatmap */}
        <Card className="rounded-xl border-0 shadow-sm">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold text-gray-800">
              Attendance — Last 30 Days
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-7 gap-1">
              {child.attendanceDays.map((d) => (
                <div
                  key={d.day}
                  className={`h-5 w-full rounded-sm ${attendanceColors[d.status]}`}
                  title={`Day ${d.day}: ${d.status}`}
                />
              ))}
            </div>
            <div className="mt-3 flex items-center gap-4 text-xs text-gray-500">
              <span className="flex items-center gap-1">
                <span className="inline-block h-2.5 w-2.5 rounded-sm bg-emerald-400" />{" "}
                Present
              </span>
              <span className="flex items-center gap-1">
                <span className="inline-block h-2.5 w-2.5 rounded-sm bg-red-400" />{" "}
                Absent
              </span>
              <span className="flex items-center gap-1">
                <span className="inline-block h-2.5 w-2.5 rounded-sm bg-amber-400" />{" "}
                Late
              </span>
            </div>
            <p className="mt-2 text-sm font-semibold text-gray-800">
              {child.attendancePercent}% attendance rate
            </p>
          </CardContent>
        </Card>

        {/* Outstanding Fees */}
        <Card className="rounded-xl border-0 shadow-sm">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold text-gray-800">
              Outstanding Balance
            </CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col items-center gap-4">
            <p className="text-3xl font-bold text-gray-800">
              ${child.outstandingFees.toLocaleString()}
            </p>
            <Badge className="rounded-full bg-amber-50 text-amber-700 border-amber-200">
              Due in {child.feeDueDate}
            </Badge>
            <Link href="/parent/payments" className="w-full">
              <Button className="w-full rounded-xl bg-teal-600 text-white hover:bg-teal-700 font-semibold">
                <CreditCard className="mr-2 h-4 w-4" /> Pay Now
              </Button>
            </Link>
          </CardContent>
        </Card>
      </div>

      {/* Recent Results + Payment History */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Recent Results */}
        <Card className="rounded-xl border-0 shadow-sm">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardTitle className="flex items-center gap-2 text-base font-semibold text-gray-800">
                <Star className="h-5 w-5 text-amber-400" /> Recent Results
              </CardTitle>
              <Link
                href={`/parent/child/${currentChildId}`}
                className="flex items-center gap-1 text-sm font-medium text-teal-600 hover:text-teal-700"
              >
                View all <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </CardHeader>
          <CardContent className="space-y-2">
            {child.recentResults.map((r, i) => (
              <div
                key={i}
                className="flex items-center justify-between rounded-lg bg-gray-50 px-4 py-3"
              >
                <div>
                  <p className="text-sm font-medium text-gray-800">
                    {r.title}
                  </p>
                  <p className="text-xs text-gray-400">{r.subject}</p>
                </div>
                <span
                  className={`text-sm font-bold ${
                    r.score / r.total >= 0.9
                      ? "text-emerald-600"
                      : r.score / r.total >= 0.7
                        ? "text-teal-600"
                        : "text-amber-600"
                  }`}
                >
                  {r.score}/{r.total}
                </span>
              </div>
            ))}
          </CardContent>
        </Card>

        {/* Payment History */}
        <Card className="rounded-xl border-0 shadow-sm">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardTitle className="flex items-center gap-2 text-base font-semibold text-gray-800">
                <CreditCard className="h-5 w-5 text-teal-500" /> Payment
                History
              </CardTitle>
              <Link
                href="/parent/payments"
                className="flex items-center gap-1 text-sm font-medium text-teal-600 hover:text-teal-700"
              >
                View all <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="text-xs">Date</TableHead>
                  <TableHead className="text-xs">Description</TableHead>
                  <TableHead className="text-xs text-right">Amount</TableHead>
                  <TableHead className="text-xs text-right">Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {child.paymentHistory.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell className="text-xs text-gray-500">
                      {p.date}
                    </TableCell>
                    <TableCell className="text-xs font-medium text-gray-800">
                      {p.description}
                    </TableCell>
                    <TableCell className="text-xs text-right text-gray-800">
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
                        ) : null}
                        {p.status}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>

      {/* Quick Actions */}
      <section>
        <h2 className="mb-4 text-base font-semibold text-gray-800">
          Quick Actions
        </h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <Link href="/parent/payments">
            <Card className="group cursor-pointer rounded-xl border-0 shadow-sm transition-shadow hover:shadow-md">
              <CardContent className="flex items-center gap-4 py-5">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-teal-50 text-teal-600 transition-transform group-hover:scale-110">
                  <CreditCard className="h-6 w-6" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-gray-800">Pay Now</p>
                  <p className="text-xs text-gray-400">
                    Clear outstanding balance
                  </p>
                </div>
              </CardContent>
            </Card>
          </Link>
          <Link href="/parent/messages">
            <Card className="group cursor-pointer rounded-xl border-0 shadow-sm transition-shadow hover:shadow-md">
              <CardContent className="flex items-center gap-4 py-5">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 transition-transform group-hover:scale-110">
                  <MessageSquare className="h-6 w-6" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-gray-800">
                    Message Teacher
                  </p>
                  <p className="text-xs text-gray-400">
                    Reach out to {child.name}&apos;s teachers
                  </p>
                </div>
              </CardContent>
            </Card>
          </Link>
          <Link href={`/parent/child/${currentChildId}`}>
            <Card className="group cursor-pointer rounded-xl border-0 shadow-sm transition-shadow hover:shadow-md">
              <CardContent className="flex items-center gap-4 py-5">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-amber-50 text-amber-600 transition-transform group-hover:scale-110">
                  <FileText className="h-6 w-6" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-gray-800">
                    View Report Card
                  </p>
                  <p className="text-xs text-gray-400">
                    Full academic details for {child.name}
                  </p>
                </div>
              </CardContent>
            </Card>
          </Link>
        </div>
      </section>
    </div>
  );
}
