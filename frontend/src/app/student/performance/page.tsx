"use client";

import React, { useEffect, useState } from "react";
import { api, endpoints } from "@/lib/api/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Progress } from "@/components/ui/progress";
import {
  AlertTriangle,
  TrendingUp,
  TrendingDown,
  CheckCircle,
  Target,
  Award,
  BarChart3,
  BookOpen,
  Calendar,
} from "lucide-react";

interface SubjectPerformance {
  subject: string;
  averageMarks: number;
  totalMarks: number;
  percentage: number;
  grade: string;
  trend: "up" | "down" | "stable";
  assignments: {
    completed: number;
    total: number;
  };
}

interface PerformanceData {
  attendancePercentage: number;
  assignmentsCompleted: number;
  assignmentsTotal: number;
  averageMarks: number;
  bestSubject: string;
  needsImprovement: string;
  overallGrade: string;
  classRank?: number;
  totalStudents?: number;
  subjects: SubjectPerformance[];
}

export default function StudentPerformancePage() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<PerformanceData | null>(null);

  useEffect(() => {
    fetchPerformance();
  }, []);

  const fetchPerformance = async () => {
    try {
      setLoading(true);
      setError(null);

      const perfData = await api.get<PerformanceData>(endpoints.student.performanceInsights);
      setData(perfData);
    } catch (err) {
      console.error("Failed to fetch performance:", err);
      setError("Failed to load performance data. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const getPerformanceColor = (percentage: number) => {
    if (percentage >= 80) return "text-green-600";
    if (percentage >= 60) return "text-blue-600";
    if (percentage >= 40) return "text-yellow-600";
    return "text-red-600";
  };

  const getProgressBarColor = (percentage: number) => {
    if (percentage >= 80) return "[&>div]:bg-green-500";
    if (percentage >= 60) return "[&>div]:bg-blue-500";
    if (percentage >= 40) return "[&>div]:bg-yellow-500";
    return "[&>div]:bg-red-500";
  };

  const getGradeColor = (grade: string) => {
    const g = grade.toUpperCase();
    if (g.startsWith("A")) return "bg-green-100 text-green-800";
    if (g.startsWith("B")) return "bg-blue-100 text-blue-800";
    if (g.startsWith("C")) return "bg-yellow-100 text-yellow-800";
    return "bg-red-100 text-red-800";
  };

  if (loading) {
    return <PerformanceSkeleton />;
  }

  if (error) {
    return (
      <div className="space-y-6">
        <Alert variant="destructive">
          <AlertTriangle className="h-4 w-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
        <Button onClick={fetchPerformance}>Retry</Button>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="space-y-6">
        <Alert>
          <AlertTriangle className="h-4 w-4" />
          <AlertDescription>No performance data available</AlertDescription>
        </Alert>
      </div>
    );
  }

  const assignmentPercentage =
    data.assignmentsTotal > 0
      ? Math.round((data.assignmentsCompleted / data.assignmentsTotal) * 100)
      : 0;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Performance Insights</h1>
        <p className="mt-1 text-gray-500">Overview of your academic performance</p>
      </div>

      {/* Overview Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <Card className="bg-gradient-to-br from-indigo-50 to-blue-50 border-indigo-200">
          <CardContent className="p-4 text-center">
            <Calendar className="w-6 h-6 text-indigo-500 mx-auto mb-1" />
            <p className="text-xs text-indigo-700 font-medium">Attendance</p>
            <p className={`text-2xl font-bold ${getPerformanceColor(data.attendancePercentage)}`}>
              {data.attendancePercentage}%
            </p>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-green-50 to-emerald-50 border-green-200">
          <CardContent className="p-4 text-center">
            <CheckCircle className="w-6 h-6 text-green-500 mx-auto mb-1" />
            <p className="text-xs text-green-700 font-medium">Assignments</p>
            <p className="text-2xl font-bold text-green-900">
              {data.assignmentsCompleted}/{data.assignmentsTotal}
            </p>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-violet-50 to-purple-50 border-violet-200">
          <CardContent className="p-4 text-center">
            <BarChart3 className="w-6 h-6 text-violet-500 mx-auto mb-1" />
            <p className="text-xs text-violet-700 font-medium">Average Marks</p>
            <p className={`text-2xl font-bold ${getPerformanceColor(data.averageMarks)}`}>
              {data.averageMarks}%
            </p>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-amber-50 to-yellow-50 border-amber-200">
          <CardContent className="p-4 text-center">
            <Award className="w-6 h-6 text-amber-500 mx-auto mb-1" />
            <p className="text-xs text-amber-700 font-medium">Best Subject</p>
            <p className="text-lg font-bold text-amber-900 truncate" title={data.bestSubject}>
              {data.bestSubject}
            </p>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-red-50 to-orange-50 border-red-200">
          <CardContent className="p-4 text-center">
            <Target className="w-6 h-6 text-red-500 mx-auto mb-1" />
            <p className="text-xs text-red-700 font-medium">Needs Work</p>
            <p className="text-lg font-bold text-red-900 truncate" title={data.needsImprovement}>
              {data.needsImprovement}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Overall Grade & Rank */}
      <div className="grid gap-4 sm:grid-cols-2">
        <Card className="rounded-2xl border-0 shadow-sm">
          <CardContent className="p-5 flex items-center gap-4">
            <div className="w-16 h-16 rounded-full bg-gradient-to-br from-indigo-500 to-violet-500 flex items-center justify-center">
              <span className="text-2xl font-bold text-white">{data.overallGrade}</span>
            </div>
            <div>
              <p className="text-sm text-gray-400 font-medium">Overall Grade</p>
              <p className="text-lg font-bold text-gray-900">Academic Performance</p>
              <p className="text-sm text-gray-500">Based on all subjects this term</p>
            </div>
          </CardContent>
        </Card>

        {data.classRank && data.totalStudents && (
          <Card className="rounded-2xl border-0 shadow-sm">
            <CardContent className="p-5 flex items-center gap-4">
              <div className="w-16 h-16 rounded-full bg-gradient-to-br from-amber-400 to-orange-500 flex items-center justify-center">
                <span className="text-2xl font-bold text-white">#{data.classRank}</span>
              </div>
              <div>
                <p className="text-sm text-gray-400 font-medium">Class Rank</p>
                <p className="text-lg font-bold text-gray-900">
                  Out of {data.totalStudents} students
                </p>
                <p className="text-sm text-gray-500">
                  Top {Math.round((data.classRank / data.totalStudents) * 100)}% of class
                </p>
              </div>
            </CardContent>
          </Card>
        )}
      </div>

      {/* Attendance & Assignment Progress */}
      <div className="grid gap-4 sm:grid-cols-2">
        <Card className="rounded-2xl border-0 shadow-sm">
          <CardHeader className="pb-2">
            <CardTitle className="text-base font-semibold text-gray-900 flex items-center gap-2">
              <Calendar className="w-4 h-4 text-indigo-500" />
              Attendance Progress
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm text-gray-500">
                {data.attendancePercentage >= 75 ? "Good standing" : "Below requirement"}
              </span>
              <span className={`font-bold ${getPerformanceColor(data.attendancePercentage)}`}>
                {data.attendancePercentage}%
              </span>
            </div>
            <Progress
              value={data.attendancePercentage}
              className={`h-3 ${getProgressBarColor(data.attendancePercentage)}`}
            />
            {data.attendancePercentage < 75 && (
              <p className="text-xs text-red-500 mt-2">
                ⚠ Minimum 75% attendance required. Please improve your attendance.
              </p>
            )}
          </CardContent>
        </Card>

        <Card className="rounded-2xl border-0 shadow-sm">
          <CardHeader className="pb-2">
            <CardTitle className="text-base font-semibold text-gray-900 flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-green-500" />
              Assignments Progress
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm text-gray-500">
                {data.assignmentsCompleted} of {data.assignmentsTotal} completed
              </span>
              <span className={`font-bold ${getPerformanceColor(assignmentPercentage)}`}>
                {assignmentPercentage}%
              </span>
            </div>
            <Progress
              value={assignmentPercentage}
              className={`h-3 ${getProgressBarColor(assignmentPercentage)}`}
            />
          </CardContent>
        </Card>
      </div>

      {/* Subject-wise Performance */}
      <Card className="rounded-2xl border-0 shadow-sm">
        <CardHeader className="pb-2">
          <CardTitle className="text-lg font-semibold text-gray-900">
            Subject-wise Performance
          </CardTitle>
        </CardHeader>
        <CardContent>
          {data.subjects.length === 0 ? (
            <div className="p-8 text-center">
              <BarChart3 className="w-12 h-12 text-gray-300 mx-auto mb-4" />
              <p className="text-gray-500">No subject data available</p>
            </div>
          ) : (
            <div className="space-y-4">
              {data.subjects.map((subject) => (
                <div
                  key={subject.subject}
                  className="p-4 bg-gray-50 rounded-xl border border-gray-100"
                >
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <h4 className="font-semibold text-gray-900">{subject.subject}</h4>
                      <Badge className={`border-0 text-xs ${getGradeColor(subject.grade)}`}>
                        {subject.grade}
                      </Badge>
                      {subject.trend === "up" && (
                        <TrendingUp className="w-4 h-4 text-green-500" />
                      )}
                      {subject.trend === "down" && (
                        <TrendingDown className="w-4 h-4 text-red-500" />
                      )}
                    </div>
                    <span className={`text-lg font-bold ${getPerformanceColor(subject.percentage)}`}>
                      {subject.percentage}%
                    </span>
                  </div>
                  <Progress
                    value={subject.percentage}
                    className={`h-2.5 mb-2 ${getProgressBarColor(subject.percentage)}`}
                  />
                  <div className="flex items-center justify-between text-xs text-gray-500">
                    <span>
                      Marks: {subject.averageMarks}/{subject.totalMarks}
                    </span>
                    <span>
                      Assignments: {subject.assignments.completed}/{subject.assignments.total}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function PerformanceSkeleton() {
  return (
    <div className="space-y-6">
      <div>
        <Skeleton className="h-8 w-48 mb-2" />
        <Skeleton className="h-4 w-64" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {Array.from({ length: 5 }).map((_, i) => (
          <Skeleton key={i} className="h-28 rounded-xl" />
        ))}
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Skeleton className="h-28 rounded-2xl" />
        <Skeleton className="h-28 rounded-2xl" />
      </div>
      <Skeleton className="h-80 rounded-2xl" />
    </div>
  );
}
