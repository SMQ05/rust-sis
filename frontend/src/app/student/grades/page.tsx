"use client";

import React, { useEffect, useState } from "react";
import { api, endpoints } from "@/lib/api/client";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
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
import { Download, TrendingUp, TrendingDown, Minus, AlertTriangle } from "lucide-react";

interface SubjectGrade {
  subject: string;
  grade: string;
  percentage: number;
  color: string;
  textColor: string;
  lightColor: string;
  trend: "up" | "down" | "stable";
  sparkline: number[];
}

interface RecentGrade {
  id: string;
  title: string;
  subject: string;
  date: string;
  score: string;
  grade: string;
  totalMarks: number;
  obtainedMarks: number;
}

interface ExamResult {
  examId: string;
  examName: string;
  totalMarks: number;
  obtainedMarks: number;
  percentage: number;
  grade: string;
  rank: number;
  publishedAt: string;
}

interface GradesData {
  gpa: number;
  overallPercentage: number;
  subjectGrades: SubjectGrade[];
  recentGrades: RecentGrade[];
  examResults: ExamResult[];
}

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
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<GradesData | null>(null);
  const [selectedExam, setSelectedExam] = useState<string>("current");

  useEffect(() => {
    fetchGrades();
  }, []);

  const fetchGrades = async () => {
    try {
      setLoading(true);
      setError(null);
      
      const gradesData = await api.get<GradesData>(endpoints.student.grades);
      setData(gradesData);
    } catch (err) {
      console.error("Failed to fetch grades:", err);
      setError("Failed to load grades. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleDownloadReportCard = async () => {
    try {
      const response = await api.get(`/student/report-card/${selectedExam}/download`);
      // Handle file download
      if (response && response.url) {
        window.open(response.url, '_blank');
      }
    } catch (err) {
      console.error("Failed to download report card:", err);
      setError("Failed to download report card.");
    }
  };

  if (loading) {
    return <GradesSkeleton />;
  }

  if (error) {
    return (
      <div className="space-y-6">
        <Alert variant="destructive">
          <AlertTriangle className="h-4 w-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
        <Button onClick={fetchGrades}>Retry</Button>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="p-6">
        <Alert>
          <AlertTriangle className="h-4 w-4" />
          <AlertDescription>No grade data available</AlertDescription>
        </Alert>
      </div>
    );
  }

  const { gpa, overallPercentage, subjectGrades, recentGrades, examResults } = data;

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
        <div className="flex items-center gap-2">
          <Select value={selectedExam} onValueChange={setSelectedExam}>
            <SelectTrigger className="w-[180px]">
              <SelectValue placeholder="Select exam" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="current">Current Semester</SelectItem>
              {examResults.map((exam) => (
                <SelectItem key={exam.examId} value={exam.examId}>
                  {exam.examName}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button 
            className="gap-2 rounded-xl bg-indigo-600 text-white hover:bg-indigo-700"
            onClick={handleDownloadReportCard}
          >
            <Download className="h-4 w-4" /> Download Report Card
          </Button>
        </div>
      </div>

      {/* GPA Card */}
      <div className="grid gap-5 sm:grid-cols-3">
        <Card className="rounded-2xl border-0 shadow-sm">
          <CardContent className="flex flex-col items-center justify-center py-8">
            <p className="text-sm font-medium text-gray-400">Cumulative GPA</p>
            <p className="mt-1 text-5xl font-bold text-indigo-600">{gpa.toFixed(2)}</p>
            <p className="mt-1 text-xs text-gray-400">out of 4.00</p>
          </CardContent>
        </Card>
        <Card className="rounded-2xl border-0 shadow-sm">
          <CardContent className="flex flex-col items-center justify-center py-8">
            <p className="text-sm font-medium text-gray-400">Overall Average</p>
            <p className="mt-1 text-5xl font-bold text-violet-600">
              {overallPercentage}%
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

      {/* Exam Results Summary */}
      {examResults.length > 0 && (
        <Card className="rounded-2xl border-0 shadow-sm">
          <CardHeader className="pb-2">
            <CardTitle className="text-lg font-semibold text-gray-900">
              Exam Results
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {examResults.map((exam) => (
                <div
                  key={exam.examId}
                  className="p-4 bg-slate-50 rounded-xl border border-slate-100"
                >
                  <p className="text-sm font-medium text-slate-500">{exam.examName}</p>
                  <p className="text-2xl font-bold text-slate-900 mt-1">
                    {exam.obtainedMarks}/{exam.totalMarks}
                  </p>
                  <div className="flex items-center justify-between mt-2">
                    <Badge className="bg-indigo-50 text-indigo-700 border-0">
                      {exam.grade}
                    </Badge>
                    <span className="text-sm text-slate-500">Rank #{exam.rank}</span>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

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
                <TableHead className="text-right">Progress</TableHead>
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
              {recentGrades.map((item) => (
                <TableRow key={item.id}>
                  <TableCell className="font-medium">
                    {item.title}
                  </TableCell>
                  <TableCell className="text-gray-500">
                    {item.subject}
                  </TableCell>
                  <TableCell className="text-center text-gray-500">
                    {new Date(item.date).toLocaleDateString()}
                  </TableCell>
                  <TableCell className="text-center font-semibold">
                    {item.obtainedMarks}/{item.totalMarks}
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

function GradesSkeleton() {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <Skeleton className="h-8 w-48 mb-2" />
          <Skeleton className="h-4 w-64" />
        </div>
        <Skeleton className="h-10 w-40" />
      </div>
      
      <div className="grid gap-5 sm:grid-cols-3">
        <Skeleton className="h-40" />
        <Skeleton className="h-40" />
        <Skeleton className="h-40" />
      </div>
      
      <Skeleton className="h-80" />
      <Skeleton className="h-80" />
    </div>
  );
}
