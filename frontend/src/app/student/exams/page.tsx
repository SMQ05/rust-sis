"use client";

import React, { useEffect, useState } from "react";
import { api, endpoints } from "@/lib/api/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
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
  Calendar,
  Clock,
  MapPin,
  FileText,
  Award,
  Timer,
} from "lucide-react";

interface ExamSchedule {
  id: string;
  examName: string;
  subject: string;
  date: string;
  startTime: string;
  endTime: string;
  location: string;
  instructions?: string;
  totalMarks: number;
}

interface ExamResult {
  id: string;
  examName: string;
  subject: string;
  date: string;
  obtainedMarks: number;
  totalMarks: number;
  grade: string;
  percentage: number;
  remarks?: string;
}

export default function StudentExamsPage() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [schedules, setSchedules] = useState<ExamSchedule[]>([]);
  const [results, setResults] = useState<ExamResult[]>([]);

  useEffect(() => {
    fetchExams();
  }, []);

  const fetchExams = async () => {
    try {
      setLoading(true);
      setError(null);

      const [scheduleData, resultData] = await Promise.all([
        api.get<ExamSchedule[]>(endpoints.student.exams.schedule),
        api.get<ExamResult[]>(endpoints.student.exams.results),
      ]);

      setSchedules(Array.isArray(scheduleData) ? scheduleData : []);
      setResults(Array.isArray(resultData) ? resultData : []);
    } catch (err) {
      console.error("Failed to fetch exams:", err);
      setError("Failed to load exam data. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const getGradeColor = (grade: string) => {
    const g = grade.toUpperCase();
    if (g.startsWith("A")) return "bg-green-100 text-green-800 border-green-200";
    if (g.startsWith("B")) return "bg-blue-100 text-blue-800 border-blue-200";
    if (g.startsWith("C")) return "bg-yellow-100 text-yellow-800 border-yellow-200";
    return "bg-red-100 text-red-800 border-red-200";
  };

  const getCountdown = (dateStr: string) => {
    const examDate = new Date(dateStr);
    const now = new Date();
    const diff = examDate.getTime() - now.getTime();
    if (diff <= 0) return null;
    const days = Math.floor(diff / (1000 * 60 * 60 * 24));
    const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
    if (days > 0) return `${days}d ${hours}h`;
    return `${hours}h`;
  };

  if (loading) {
    return <ExamsSkeleton />;
  }

  if (error) {
    return (
      <div className="space-y-6">
        <Alert variant="destructive">
          <AlertTriangle className="h-4 w-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
        <Button onClick={fetchExams}>Retry</Button>
      </div>
    );
  }

  const upcomingExams = schedules.filter((s) => new Date(s.date) >= new Date());
  const pastExams = schedules.filter((s) => new Date(s.date) < new Date());

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Exams &amp; Results</h1>
          <p className="mt-1 text-gray-500">View your exam schedule and results</p>
        </div>
      </div>

      {/* Stats */}
      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-500">Upcoming Exams</p>
              <p className="text-2xl font-bold text-indigo-700">{upcomingExams.length}</p>
            </div>
            <Calendar className="w-8 h-8 text-indigo-500" />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-500">Exams Completed</p>
              <p className="text-2xl font-bold text-green-700">{results.length}</p>
            </div>
            <FileText className="w-8 h-8 text-green-500" />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-500">Average Score</p>
              <p className="text-2xl font-bold text-violet-700">
                {results.length > 0
                  ? `${Math.round(results.reduce((a, r) => a + r.percentage, 0) / results.length)}%`
                  : "N/A"}
              </p>
            </div>
            <Award className="w-8 h-8 text-violet-500" />
          </CardContent>
        </Card>
      </div>

      {/* Tabs */}
      <Tabs defaultValue="upcoming" className="space-y-4">
        <TabsList>
          <TabsTrigger value="upcoming">Upcoming ({upcomingExams.length})</TabsTrigger>
          <TabsTrigger value="results">Results ({results.length})</TabsTrigger>
        </TabsList>

        {/* Upcoming Exams */}
        <TabsContent value="upcoming" className="space-y-4">
          {upcomingExams.length === 0 ? (
            <Card className="p-8 text-center">
              <Calendar className="w-12 h-12 text-gray-300 mx-auto mb-4" />
              <p className="text-gray-500">No upcoming exams scheduled</p>
            </Card>
          ) : (
            <Card className="rounded-2xl border-0 shadow-sm">
              <CardContent className="p-0">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Exam</TableHead>
                      <TableHead>Subject</TableHead>
                      <TableHead>Date &amp; Time</TableHead>
                      <TableHead>Location</TableHead>
                      <TableHead>Total Marks</TableHead>
                      <TableHead className="text-center">Countdown</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {upcomingExams.map((exam) => {
                      const countdown = getCountdown(exam.date);
                      return (
                        <TableRow key={exam.id}>
                          <TableCell className="font-semibold text-gray-900">
                            {exam.examName}
                          </TableCell>
                          <TableCell>{exam.subject}</TableCell>
                          <TableCell>
                            <div className="flex items-center gap-2 text-sm">
                              <Calendar className="w-3.5 h-3.5 text-gray-400" />
                              <span>
                                {new Date(exam.date).toLocaleDateString("en-US", {
                                  weekday: "short",
                                  month: "short",
                                  day: "numeric",
                                })}
                              </span>
                            </div>
                            <div className="flex items-center gap-2 text-xs text-gray-500 mt-1">
                              <Clock className="w-3 h-3" />
                              <span>
                                {exam.startTime} - {exam.endTime}
                              </span>
                            </div>
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center gap-1.5 text-sm">
                              <MapPin className="w-3.5 h-3.5 text-gray-400" />
                              {exam.location}
                            </div>
                          </TableCell>
                          <TableCell className="font-medium">{exam.totalMarks}</TableCell>
                          <TableCell className="text-center">
                            {countdown ? (
                              <Badge className="bg-amber-100 text-amber-800 border-amber-200">
                                <Timer className="w-3 h-3 mr-1" />
                                {countdown}
                              </Badge>
                            ) : (
                              <Badge className="bg-green-100 text-green-800 border-green-200">
                                Today
                              </Badge>
                            )}
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          )}

          {/* Instructions Section */}
          {upcomingExams.filter((e) => e.instructions).length > 0 && (
            <Card className="rounded-2xl border-0 shadow-sm">
              <CardHeader className="pb-2">
                <CardTitle className="text-lg font-semibold text-gray-900">
                  Exam Instructions
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {upcomingExams
                  .filter((e) => e.instructions)
                  .map((exam) => (
                    <div
                      key={exam.id}
                      className="p-3 bg-amber-50 rounded-xl border border-amber-100"
                    >
                      <p className="text-sm font-medium text-amber-900">
                        {exam.examName} - {exam.subject}
                      </p>
                      <p className="text-sm text-amber-700 mt-1">{exam.instructions}</p>
                    </div>
                  ))}
              </CardContent>
            </Card>
          )}
        </TabsContent>

        {/* Results */}
        <TabsContent value="results" className="space-y-4">
          {results.length === 0 ? (
            <Card className="p-8 text-center">
              <Award className="w-12 h-12 text-gray-300 mx-auto mb-4" />
              <p className="text-gray-500">No exam results available yet</p>
            </Card>
          ) : (
            <Card className="rounded-2xl border-0 shadow-sm">
              <CardContent className="p-0">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Exam</TableHead>
                      <TableHead>Subject</TableHead>
                      <TableHead className="text-center">Marks</TableHead>
                      <TableHead className="text-center">Total</TableHead>
                      <TableHead className="text-center">Percentage</TableHead>
                      <TableHead className="text-center">Grade</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {results.map((result) => (
                      <TableRow key={result.id}>
                        <TableCell className="font-semibold text-gray-900">
                          {result.examName}
                        </TableCell>
                        <TableCell>{result.subject}</TableCell>
                        <TableCell className="text-center font-semibold">
                          {result.obtainedMarks}
                        </TableCell>
                        <TableCell className="text-center text-gray-500">
                          {result.totalMarks}
                        </TableCell>
                        <TableCell className="text-center">
                          <span
                            className={`font-semibold ${
                              result.percentage >= 80
                                ? "text-green-600"
                                : result.percentage >= 60
                                  ? "text-blue-600"
                                  : result.percentage >= 40
                                    ? "text-yellow-600"
                                    : "text-red-600"
                            }`}
                          >
                            {result.percentage}%
                          </span>
                        </TableCell>
                        <TableCell className="text-center">
                          <Badge className={`rounded-full border-0 text-xs font-bold ${getGradeColor(result.grade)}`}>
                            {result.grade}
                          </Badge>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}

function ExamsSkeleton() {
  return (
    <div className="space-y-6">
      <div>
        <Skeleton className="h-8 w-48 mb-2" />
        <Skeleton className="h-4 w-64" />
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        {Array.from({ length: 3 }).map((_, i) => (
          <Skeleton key={i} className="h-24 rounded-xl" />
        ))}
      </div>
      <Skeleton className="h-10 w-64" />
      <div className="space-y-2">
        {Array.from({ length: 6 }).map((_, i) => (
          <Skeleton key={i} className="h-14 w-full" />
        ))}
      </div>
    </div>
  );
}
