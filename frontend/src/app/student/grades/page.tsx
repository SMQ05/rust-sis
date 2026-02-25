"use client";

import React from "react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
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
import {
  Line,
  LineChart,
  ResponsiveContainer,
} from "recharts";
import { Download, TrendingUp, TrendingDown, Minus } from "lucide-react";

const subjectGrades = [
  {
    subject: "Mathematics",
    grade: "A-",
    percentage: 91,
    color: "bg-blue-500",
    textColor: "text-blue-700",
    lightColor: "bg-blue-50",
    trend: "up" as const,
    sparkline: [78, 82, 85, 88, 91],
  },
  {
    subject: "English Literature",
    grade: "A",
    percentage: 93,
    color: "bg-violet-500",
    textColor: "text-violet-700",
    lightColor: "bg-violet-50",
    trend: "up" as const,
    sparkline: [85, 87, 90, 92, 93],
  },
  {
    subject: "Biology",
    grade: "B+",
    percentage: 86,
    color: "bg-emerald-500",
    textColor: "text-emerald-700",
    lightColor: "bg-emerald-50",
    trend: "stable" as const,
    sparkline: [84, 86, 85, 87, 86],
  },
  {
    subject: "World History",
    grade: "B+",
    percentage: 85,
    color: "bg-amber-500",
    textColor: "text-amber-700",
    lightColor: "bg-amber-50",
    trend: "down" as const,
    sparkline: [90, 88, 87, 86, 85],
  },
  {
    subject: "Art Studio",
    grade: "A+",
    percentage: 97,
    color: "bg-pink-500",
    textColor: "text-pink-700",
    lightColor: "bg-pink-50",
    trend: "up" as const,
    sparkline: [92, 93, 95, 96, 97],
  },
  {
    subject: "Physical Education",
    grade: "A",
    percentage: 94,
    color: "bg-orange-500",
    textColor: "text-orange-700",
    lightColor: "bg-orange-50",
    trend: "stable" as const,
    sparkline: [93, 94, 93, 94, 94],
  },
];

const recentGradedItems = [
  { title: "Algebra Quiz #5", subject: "Mathematics", date: "Dec 15", score: "92/100", grade: "A" },
  { title: "Vocabulary Test Ch. 8", subject: "English", date: "Dec 14", score: "88/100", grade: "B+" },
  { title: "Lab Practical: Cells", subject: "Biology", date: "Dec 13", score: "45/50", grade: "A" },
  { title: "Art Portfolio Review", subject: "Art Studio", date: "Dec 12", score: "97/100", grade: "A+" },
  { title: "History Essay: WWI", subject: "World History", date: "Dec 11", score: "85/100", grade: "B+" },
  { title: "Geometry Proof HW", subject: "Mathematics", date: "Dec 10", score: "18/20", grade: "A" },
  { title: "Fitness Assessment", subject: "PE", date: "Dec 9", score: "47/50", grade: "A" },
];

function TrendIcon({ trend }: { trend: "up" | "down" | "stable" }) {
  if (trend === "up") return <TrendingUp className="h-4 w-4 text-emerald-500" />;
  if (trend === "down") return <TrendingDown className="h-4 w-4 text-amber-500" />;
  return <Minus className="h-4 w-4 text-gray-400" />;
}

function MiniSparkline({
  data,
  color,
}: {
  data: number[];
  color: string;
}) {
  const chartData = data.map((v, i) => ({ i, v }));
  const strokeColor =
    color === "bg-blue-500"
      ? "#3b82f6"
      : color === "bg-violet-500"
        ? "#8b5cf6"
        : color === "bg-emerald-500"
          ? "#10b981"
          : color === "bg-amber-500"
            ? "#f59e0b"
            : color === "bg-pink-500"
              ? "#ec4899"
              : "#f97316";

  return (
    <div className="h-8 w-20">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={chartData}>
          <Line
            type="monotone"
            dataKey="v"
            stroke={strokeColor}
            strokeWidth={2}
            dot={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

export default function StudentGradesPage() {
  const gpa = 3.72;
  const overallPct = Math.round(
    subjectGrades.reduce((sum, s) => sum + s.percentage, 0) /
      subjectGrades.length
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">
            Grades &amp; Report Card
          </h1>
          <p className="mt-1 text-gray-500">
            Your academic performance this semester
          </p>
        </div>
        <Button className="gap-2 rounded-xl bg-indigo-600 text-white hover:bg-indigo-700">
          <Download className="h-4 w-4" /> Download Report Card
        </Button>
      </div>

      {/* GPA Card */}
      <div className="grid gap-5 sm:grid-cols-3">
        <Card className="rounded-2xl border-0 shadow-sm">
          <CardContent className="flex flex-col items-center justify-center py-8">
            <p className="text-sm font-medium text-gray-400">Cumulative GPA</p>
            <p className="mt-1 text-5xl font-bold text-indigo-600">{gpa}</p>
            <p className="mt-1 text-xs text-gray-400">out of 4.00</p>
          </CardContent>
        </Card>
        <Card className="rounded-2xl border-0 shadow-sm">
          <CardContent className="flex flex-col items-center justify-center py-8">
            <p className="text-sm font-medium text-gray-400">Overall Average</p>
            <p className="mt-1 text-5xl font-bold text-violet-600">
              {overallPct}%
            </p>
            <p className="mt-1 text-xs text-gray-400">across all subjects</p>
          </CardContent>
        </Card>
        <Card className="rounded-2xl border-0 shadow-sm">
          <CardContent className="flex flex-col items-center justify-center py-8">
            <p className="text-sm font-medium text-gray-400">Enrolled Courses</p>
            <p className="mt-1 text-5xl font-bold text-emerald-600">
              {subjectGrades.length}
            </p>
            <p className="mt-1 text-xs text-gray-400">this semester</p>
          </CardContent>
        </Card>
      </div>

      {/* Per-Subject Breakdown */}
      <Card className="rounded-2xl border-0 shadow-sm">
        <CardHeader className="pb-2">
          <CardTitle className="text-lg font-semibold text-gray-900">
            Subject Breakdown
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Subject</TableHead>
                <TableHead className="text-center">Grade</TableHead>
                <TableHead className="text-center">Percentage</TableHead>
                <TableHead className="text-center">Trend</TableHead>
                <TableHead className="text-right">Sparkline</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {subjectGrades.map((s) => (
                <TableRow key={s.subject}>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <div
                        className={`h-2.5 w-2.5 rounded-full ${s.color}`}
                      />
                      <span className="font-medium">{s.subject}</span>
                    </div>
                  </TableCell>
                  <TableCell className="text-center">
                    <Badge
                      className={`rounded-full ${s.lightColor} ${s.textColor} border-0 text-xs font-bold`}
                    >
                      {s.grade}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-center font-semibold">
                    {s.percentage}%
                  </TableCell>
                  <TableCell className="text-center">
                    <div className="flex justify-center">
                      <TrendIcon trend={s.trend} />
                    </div>
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end">
                      <MiniSparkline data={s.sparkline} color={s.color} />
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Recent Graded Items */}
      <Card className="rounded-2xl border-0 shadow-sm">
        <CardHeader className="pb-2">
          <CardTitle className="text-lg font-semibold text-gray-900">
            Recently Graded
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Assignment</TableHead>
                <TableHead>Subject</TableHead>
                <TableHead className="text-center">Date</TableHead>
                <TableHead className="text-center">Score</TableHead>
                <TableHead className="text-center">Grade</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {recentGradedItems.map((item, i) => (
                <TableRow key={i}>
                  <TableCell className="font-medium">
                    {item.title}
                  </TableCell>
                  <TableCell className="text-gray-500">
                    {item.subject}
                  </TableCell>
                  <TableCell className="text-center text-gray-500">
                    {item.date}
                  </TableCell>
                  <TableCell className="text-center font-semibold">
                    {item.score}
                  </TableCell>
                  <TableCell className="text-center">
                    <Badge className="rounded-full bg-indigo-50 text-indigo-700 border-0 text-xs font-bold">
                      {item.grade}
                    </Badge>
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
