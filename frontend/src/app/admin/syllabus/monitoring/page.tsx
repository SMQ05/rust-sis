"use client";

import { useState, useEffect } from "react";
import { api, endpoints } from "@/lib/api/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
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
  BarChart3,
  Loader2,
  AlertCircle,
  AlertTriangle,
  BookOpen,
  CheckCircle,
  Clock,
  Users,
  TrendingDown,
  Target,
} from "lucide-react";

interface MonitoringOverview {
  total_subjects: number;
  total_topics: number;
  covered_topics: number;
  coverage_percentage: number;
  delayed_topics: number;
  on_track_topics: number;
  ahead_topics: number;
}

interface TeacherProgress {
  teacher_id: string;
  teacher_name: string;
  subject_name: string;
  class_name: string;
  total_topics: number;
  completed_topics: number;
  completion_percentage: number;
  status: "on_track" | "behind" | "ahead" | "at_risk";
}

interface DelayAlert {
  id: string;
  teacher_name: string;
  subject_name: string;
  class_name: string;
  topic_name: string;
  expected_week: number;
  current_week: number;
  weeks_behind: number;
  priority: "high" | "medium" | "low";
}

export default function SyllabusMonitoringPage() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [overview, setOverview] = useState<MonitoringOverview | null>(null);
  const [teacherProgress, setTeacherProgress] = useState<TeacherProgress[]>([]);
  const [delays, setDelays] = useState<DelayAlert[]>([]);
  const [filterClass, setFilterClass] = useState("all");
  const [filterSubject, setFilterSubject] = useState("all");

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      setLoading(true);
      const [overviewData, teacherData, delayData] = await Promise.all([
        api.get<MonitoringOverview>(endpoints.syllabusAdmin.monitoring.overview),
        api.get<TeacherProgress[]>(endpoints.syllabusAdmin.monitoring.teachers),
        api.get<DelayAlert[]>(endpoints.syllabusAdmin.delays),
      ]);
      setOverview(overviewData || null);
      setTeacherProgress(Array.isArray(teacherData) ? teacherData : []);
      setDelays(Array.isArray(delayData) ? delayData : []);
    } catch {
      setOverview(null);
      setTeacherProgress([]);
      setDelays([]);
    } finally {
      setLoading(false);
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "on_track":
        return (
          <Badge className="bg-green-100 text-green-800 border-green-200">
            <CheckCircle className="w-3 h-3 mr-1" />
            On Track
          </Badge>
        );
      case "ahead":
        return (
          <Badge className="bg-blue-100 text-blue-800 border-blue-200">
            <TrendingDown className="w-3 h-3 mr-1 rotate-180" />
            Ahead
          </Badge>
        );
      case "behind":
        return (
          <Badge className="bg-yellow-100 text-yellow-800 border-yellow-200">
            <Clock className="w-3 h-3 mr-1" />
            Behind
          </Badge>
        );
      case "at_risk":
        return (
          <Badge className="bg-red-100 text-red-800 border-red-200">
            <AlertTriangle className="w-3 h-3 mr-1" />
            At Risk
          </Badge>
        );
      default:
        return <Badge variant="secondary">{status}</Badge>;
    }
  };

  const getProgressColor = (percentage: number) => {
    if (percentage >= 80) return "text-green-700";
    if (percentage >= 60) return "text-blue-700";
    if (percentage >= 40) return "text-yellow-700";
    return "text-red-700";
  };

  // Filter logic
  const uniqueClasses = [
    ...new Set(teacherProgress.map((t) => t.class_name)),
  ];
  const uniqueSubjects = [
    ...new Set(teacherProgress.map((t) => t.subject_name)),
  ];

  const filteredProgress = teacherProgress.filter((t) => {
    if (filterClass !== "all" && t.class_name !== filterClass) return false;
    if (filterSubject !== "all" && t.subject_name !== filterSubject)
      return false;
    return true;
  });

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-64" />
        <div className="grid gap-4 md:grid-cols-4">
          <Skeleton className="h-28" />
          <Skeleton className="h-28" />
          <Skeleton className="h-28" />
          <Skeleton className="h-28" />
        </div>
        <Skeleton className="h-96" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-slate-900">
          Syllabus Monitoring
        </h1>
        <p className="text-slate-500">
          Track curriculum progress across all teachers and subjects
        </p>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertCircle className="w-4 h-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {/* Overview Cards */}
      {overview && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Card className="bg-gradient-to-br from-blue-50 to-indigo-50 border-blue-200">
            <CardContent className="p-4">
              <div className="flex items-center justify-between mb-2">
                <BookOpen className="w-5 h-5 text-blue-600" />
                <span className="text-xs text-blue-600 font-medium">
                  Total
                </span>
              </div>
              <p className="text-2xl font-bold text-blue-900">
                {overview.total_subjects}
              </p>
              <p className="text-xs text-blue-700">Subjects</p>
            </CardContent>
          </Card>

          <Card className="bg-gradient-to-br from-green-50 to-emerald-50 border-green-200">
            <CardContent className="p-4">
              <div className="flex items-center justify-between mb-2">
                <Target className="w-5 h-5 text-green-600" />
                <span className="text-xs text-green-600 font-medium">
                  Coverage
                </span>
              </div>
              <p className="text-2xl font-bold text-green-900">
                {overview.coverage_percentage}%
              </p>
              <p className="text-xs text-green-700">
                {overview.covered_topics} / {overview.total_topics} topics
              </p>
              <Progress
                value={overview.coverage_percentage}
                className="mt-2 h-2"
              />
            </CardContent>
          </Card>

          <Card className="bg-gradient-to-br from-red-50 to-orange-50 border-red-200">
            <CardContent className="p-4">
              <div className="flex items-center justify-between mb-2">
                <AlertTriangle className="w-5 h-5 text-red-600" />
                <span className="text-xs text-red-600 font-medium">
                  Delayed
                </span>
              </div>
              <p className="text-2xl font-bold text-red-900">
                {overview.delayed_topics}
              </p>
              <p className="text-xs text-red-700">Topics behind schedule</p>
            </CardContent>
          </Card>

          <Card className="bg-gradient-to-br from-teal-50 to-cyan-50 border-teal-200">
            <CardContent className="p-4">
              <div className="flex items-center justify-between mb-2">
                <CheckCircle className="w-5 h-5 text-teal-600" />
                <span className="text-xs text-teal-600 font-medium">
                  On Track
                </span>
              </div>
              <p className="text-2xl font-bold text-teal-900">
                {overview.on_track_topics + overview.ahead_topics}
              </p>
              <p className="text-xs text-teal-700">
                Topics on track or ahead
              </p>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Teacher Progress Table */}
      <Card>
        <CardHeader>
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <CardTitle className="flex items-center gap-2">
              <Users className="w-5 h-5 text-blue-600" />
              Teacher Progress
            </CardTitle>
            <div className="flex gap-2">
              <Select value={filterClass} onValueChange={setFilterClass}>
                <SelectTrigger className="w-[150px]">
                  <SelectValue placeholder="All Classes" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Classes</SelectItem>
                  {uniqueClasses.map((c) => (
                    <SelectItem key={c} value={c}>
                      {c}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={filterSubject} onValueChange={setFilterSubject}>
                <SelectTrigger className="w-[150px]">
                  <SelectValue placeholder="All Subjects" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Subjects</SelectItem>
                  {uniqueSubjects.map((s) => (
                    <SelectItem key={s} value={s}>
                      {s}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {filteredProgress.length === 0 ? (
            <div className="py-12 text-center">
              <BarChart3 className="w-12 h-12 text-slate-300 mx-auto mb-4" />
              <h3 className="text-lg font-medium text-slate-900">
                No Progress Data
              </h3>
              <p className="text-slate-500 mt-1">
                Teacher progress data will appear here once available.
              </p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Teacher</TableHead>
                  <TableHead>Subject</TableHead>
                  <TableHead>Class</TableHead>
                  <TableHead>Progress</TableHead>
                  <TableHead>Completion</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredProgress.map((teacher, i) => (
                  <TableRow key={`${teacher.teacher_id}-${teacher.subject_name}-${i}`}>
                    <TableCell className="font-medium">
                      {teacher.teacher_name}
                    </TableCell>
                    <TableCell>{teacher.subject_name}</TableCell>
                    <TableCell>{teacher.class_name}</TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <Progress
                          value={teacher.completion_percentage}
                          className="w-20 h-2"
                        />
                        <span
                          className={`text-xs font-medium ${getProgressColor(
                            teacher.completion_percentage
                          )}`}
                        >
                          {teacher.completed_topics}/{teacher.total_topics}
                        </span>
                      </div>
                    </TableCell>
                    <TableCell>
                      <span
                        className={`text-sm font-semibold ${getProgressColor(
                          teacher.completion_percentage
                        )}`}
                      >
                        {teacher.completion_percentage}%
                      </span>
                    </TableCell>
                    <TableCell>{getStatusBadge(teacher.status)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Delay Alerts */}
      {delays.length > 0 && (
        <Card className="border-red-200">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-red-700">
              <AlertTriangle className="w-5 h-5" />
              Delay Alerts ({delays.length})
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {delays.map((delay) => (
                <div
                  key={delay.id}
                  className="flex items-center justify-between p-3 rounded-lg bg-red-50/50 border border-red-100"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-red-100 flex items-center justify-center">
                      <Clock className="w-5 h-5 text-red-600" />
                    </div>
                    <div>
                      <p className="text-sm font-medium text-slate-900">
                        {delay.teacher_name}
                      </p>
                      <p className="text-xs text-slate-500">
                        {delay.subject_name} - {delay.class_name}
                      </p>
                      <p className="text-xs text-slate-400">
                        Topic: {delay.topic_name}
                      </p>
                    </div>
                  </div>
                  <div className="text-right">
                    <Badge className="bg-red-100 text-red-800 border-red-200">
                      {delay.weeks_behind} week
                      {delay.weeks_behind > 1 ? "s" : ""} behind
                    </Badge>
                    <p className="text-xs text-slate-500 mt-1">
                      Expected: Week {delay.expected_week} | Current: Week{" "}
                      {delay.current_week}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
