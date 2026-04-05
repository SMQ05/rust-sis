"use client";

import { useState, useEffect } from "react";
import {
  FileText,
  Calendar,
  Users,
  TrendingUp,
  CheckCircle,
  Clock,
  AlertCircle,
  Download,
  BarChart3,
  Award,
  GraduationCap,
  Loader2,
  RefreshCw,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Progress } from "@/components/ui/progress";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { api, endpoints } from "@/lib/api/client";

interface Exam {
  id: string;
  name: string;
  exam_type: string;
  grade?: string;
  start_date?: string;
  end_date?: string;
  status: string;
  total_students?: number;
  appeared?: number;
  pass_rate?: number;
}

interface ExamStats {
  total: number;
  ongoing: number;
  completed: number;
  upcoming: number;
  avg_pass_rate: number;
}

export default function InstituteOwnerExamsPage() {
  const [exams, setExams] = useState<Exam[]>([]);
  const [stats, setStats] = useState<ExamStats>({
    total: 0, ongoing: 0, completed: 0, upcoming: 0, avg_pass_rate: 0,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchExams = async () => {
    setLoading(true);
    setError(null);
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const res = await api.get<any>(endpoints.instituteOwner.exams.list);
      const data: Exam[] = Array.isArray(res) ? res : (res?.data || res?.items || res?.exams || []);
      setExams(data);

      // Compute stats
      const ongoing = data.filter((e) => e.status === "ongoing" || e.status === "in_progress").length;
      const completed = data.filter((e) => e.status === "completed" || e.status === "published").length;
      const upcoming = data.filter((e) => e.status === "upcoming" || e.status === "scheduled").length;
      const passRates = data.filter((e) => e.pass_rate !== undefined).map((e) => e.pass_rate as number);
      const avg_pass_rate = passRates.length > 0
        ? passRates.reduce((a, b) => a + b, 0) / passRates.length
        : 0;

      setStats({ total: data.length, ongoing, completed, upcoming, avg_pass_rate });
    } catch (err) {
      console.error("Failed to fetch exams:", err);
      setError("Failed to load exam data. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchExams();
  }, []);

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "ongoing":
      case "in_progress":
        return <Badge className="bg-blue-100 text-blue-700">Ongoing</Badge>;
      case "completed":
      case "published":
        return <Badge className="bg-green-100 text-green-700">Completed</Badge>;
      case "upcoming":
      case "scheduled":
        return <Badge className="bg-amber-100 text-amber-700">Upcoming</Badge>;
      case "draft":
        return <Badge variant="outline">Draft</Badge>;
      default:
        return <Badge variant="secondary">{status}</Badge>;
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Exam Management</h1>
          <p className="text-slate-500">Monitor exams, approve structures, and resolve grade disputes</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={fetchExams}>
            <RefreshCw className="w-4 h-4 mr-2" />
            Refresh
          </Button>
          <Button variant="outline" size="sm">
            <Download className="w-4 h-4 mr-2" />
            Export
          </Button>
        </div>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertCircle className="w-4 h-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="bg-gradient-to-br from-blue-50 to-indigo-50 border-blue-200">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-blue-700 flex items-center justify-between">
              Total Exams
              <FileText className="w-4 h-4 text-blue-500" />
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-blue-900">{stats.total}</div>
            <p className="text-xs text-blue-600 mt-1">All time</p>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-amber-50 to-orange-50 border-amber-200">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-amber-700 flex items-center justify-between">
              Ongoing
              <Clock className="w-4 h-4 text-amber-500" />
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-amber-900">{stats.ongoing}</div>
            <p className="text-xs text-amber-600 mt-1">Currently active</p>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-green-50 to-emerald-50 border-green-200">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-green-700 flex items-center justify-between">
              Completed
              <CheckCircle className="w-4 h-4 text-green-500" />
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-900">{stats.completed}</div>
            <p className="text-xs text-green-600 mt-1">Finished exams</p>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-purple-50 to-violet-50 border-purple-200">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-purple-700 flex items-center justify-between">
              Avg Pass Rate
              <TrendingUp className="w-4 h-4 text-purple-500" />
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-purple-900">{stats.avg_pass_rate.toFixed(1)}%</div>
            <p className="text-xs text-purple-600 mt-1">Across all exams</p>
          </CardContent>
        </Card>
      </div>

      {/* Exams Tabs */}
      <Tabs defaultValue="all" className="w-full">
        <TabsList>
          <TabsTrigger value="all">All Exams</TabsTrigger>
          <TabsTrigger value="ongoing">Ongoing ({stats.ongoing})</TabsTrigger>
          <TabsTrigger value="upcoming">Upcoming ({stats.upcoming})</TabsTrigger>
          <TabsTrigger value="completed">Completed ({stats.completed})</TabsTrigger>
        </TabsList>

        {["all", "ongoing", "upcoming", "completed"].map((tab) => {
          const filtered = tab === "all"
            ? exams
            : exams.filter((e) => {
                if (tab === "ongoing") return e.status === "ongoing" || e.status === "in_progress";
                if (tab === "upcoming") return e.status === "upcoming" || e.status === "scheduled";
                if (tab === "completed") return e.status === "completed" || e.status === "published";
                return true;
              });

          return (
            <TabsContent key={tab} value={tab} className="mt-4">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <BarChart3 className="w-5 h-5" />
                    {tab === "all" ? "All Exams" : `${tab.charAt(0).toUpperCase() + tab.slice(1)} Exams`}
                  </CardTitle>
                  <CardDescription>
                    {filtered.length} exam{filtered.length !== 1 ? "s" : ""} found
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  {filtered.length === 0 ? (
                    <div className="text-center py-12 text-slate-500">
                      <GraduationCap className="w-12 h-12 mx-auto mb-3 opacity-30" />
                      <p className="text-sm">No {tab === "all" ? "" : tab} exams found</p>
                    </div>
                  ) : (
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Exam Name</TableHead>
                          <TableHead>Type</TableHead>
                          <TableHead>Grade</TableHead>
                          <TableHead>Dates</TableHead>
                          <TableHead>Students</TableHead>
                          <TableHead>Pass Rate</TableHead>
                          <TableHead>Status</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {filtered.map((exam) => (
                          <TableRow key={exam.id}>
                            <TableCell className="font-medium">{exam.name}</TableCell>
                            <TableCell>
                              <Badge variant="outline" className="text-xs">
                                {exam.exam_type || "—"}
                              </Badge>
                            </TableCell>
                            <TableCell>{exam.grade || "—"}</TableCell>
                            <TableCell>
                              {exam.start_date ? (
                                <div className="text-xs">
                                  <div>{new Date(exam.start_date).toLocaleDateString()}</div>
                                  {exam.end_date && (
                                    <div className="text-slate-400">
                                      to {new Date(exam.end_date).toLocaleDateString()}
                                    </div>
                                  )}
                                </div>
                              ) : "—"}
                            </TableCell>
                            <TableCell>
                              {exam.appeared !== undefined && exam.total_students !== undefined ? (
                                <div className="text-xs">
                                  <div>{exam.appeared}/{exam.total_students}</div>
                                  <Progress
                                    value={exam.total_students > 0 ? (exam.appeared / exam.total_students) * 100 : 0}
                                    className="h-1 mt-1"
                                  />
                                </div>
                              ) : (
                                <span className="text-slate-400 text-xs">—</span>
                              )}
                            </TableCell>
                            <TableCell>
                              {exam.pass_rate !== undefined ? (
                                <div className="flex items-center gap-1">
                                  <Award className="w-3 h-3 text-green-500" />
                                  <span className="text-sm font-medium">{exam.pass_rate.toFixed(1)}%</span>
                                </div>
                              ) : (
                                <span className="text-slate-400 text-xs">—</span>
                              )}
                            </TableCell>
                            <TableCell>
                              <div className="flex items-center gap-1">
                                {(exam.status === "ongoing" || exam.status === "in_progress") && (
                                  <Calendar className="w-3 h-3 text-blue-500" />
                                )}
                                {getStatusBadge(exam.status)}
                              </div>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  )}
                </CardContent>
              </Card>
            </TabsContent>
          );
        })}
      </Tabs>

      {/* Quick Actions */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Users className="w-5 h-5" />
            Institute Owner Actions
          </CardTitle>
          <CardDescription>Actions available to you as Institute Owner</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="p-3 rounded-lg border border-blue-200 bg-blue-50">
              <p className="text-sm font-medium text-blue-900">Approve Exam Structure</p>
              <p className="text-xs text-blue-700 mt-1">Review and approve exam structure changes submitted by Admin</p>
            </div>
            <div className="p-3 rounded-lg border border-amber-200 bg-amber-50">
              <p className="text-sm font-medium text-amber-900">Resolve Grade Disputes</p>
              <p className="text-xs text-amber-700 mt-1">Review grade dispute requests from students or parents</p>
            </div>
            <div className="p-3 rounded-lg border border-green-200 bg-green-50">
              <p className="text-sm font-medium text-green-900">Approve Curriculum Changes</p>
              <p className="text-xs text-green-700 mt-1">Review and approve curriculum modification requests</p>
            </div>
            <div className="p-3 rounded-lg border border-purple-200 bg-purple-50">
              <p className="text-sm font-medium text-purple-900">Approve Exam Schedule</p>
              <p className="text-xs text-purple-700 mt-1">Approve or reject exam schedule proposals from Admin</p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
