"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { api, endpoints } from "@/lib/api/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  AlertTriangle,
  BookOpen,
  Calendar,
  CheckCircle,
  Clock,
  FileText,
  GraduationCap,
  MessageSquare,
  Bell,
  ArrowRight,
  TrendingUp,
  Award,
} from "lucide-react";

interface StudentInfo {
  id: string;
  name: string;
  grade: string;
  section: string;
  rollNumber: string;
  photoUrl?: string;
  admissionNumber: string;
  classTeacher: string;
}

interface ScheduleItem {
  id: string;
  subject: string;
  teacher: string;
  startTime: string;
  endTime: string;
  room: string;
  isCurrent: boolean;
}

interface GradeSummary {
  subject: string;
  score: number;
  total: number;
  grade: string;
  trend: "up" | "down" | "stable";
}

interface Assignment {
  id: string;
  title: string;
  subject: string;
  dueDate: string;
  status: "pending" | "submitted" | "graded";
  maxScore: number;
  obtainedScore?: number;
}

interface AttendanceSummary {
  thisMonth: number;
  thisTerm: number;
  daysPresent: number;
  daysAbsent: number;
  daysLate: number;
}

interface DashboardData {
  student: StudentInfo;
  todaySchedule: ScheduleItem[];
  recentGrades: GradeSummary[];
  attendance: AttendanceSummary;
  upcomingAssignments: Assignment[];
  announcements: Array<{
    id: string;
    title: string;
    content: string;
    date: string;
  }>;
  gpa: number;
  rank: number;
  totalStudents: number;
}

export default function StudentDashboardPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<DashboardData | null>(null);

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const fetchDashboardData = async () => {
    try {
      setLoading(true);
      setError(null);
      
      const dashboardData = await api.get<DashboardData>(endpoints.student.dashboard);
      setData(dashboardData);
    } catch (err) {
      console.error("Failed to fetch dashboard:", err);
      setError("Failed to load dashboard data. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return <DashboardSkeleton />;
  }

  if (error) {
    return (
      <div className="p-6">
        <Alert variant="destructive">
          <AlertTriangle className="h-4 w-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
        <Button onClick={fetchDashboardData} className="mt-4">
          Retry
        </Button>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="p-6">
        <Alert>
          <AlertTriangle className="h-4 w-4" />
          <AlertDescription>No data available</AlertDescription>
        </Alert>
      </div>
    );
  }

  const { student, todaySchedule, recentGrades, attendance, upcomingAssignments, announcements, gpa, rank, totalStudents } = data;

  return (
    <div className="min-h-screen bg-gradient-to-br from-indigo-50 via-purple-50 to-pink-50">
      {/* Header */}
      <header className="bg-white shadow-sm border-b sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <Avatar className="w-12 h-12 border-2 border-indigo-200">
                <AvatarImage src={student.photoUrl} alt={student.name} />
                <AvatarFallback className="bg-indigo-100 text-indigo-700">
                  {student.name.split(" ").map((n) => n[0]).join("")}
                </AvatarFallback>
              </Avatar>
              <div>
                <h1 className="text-xl font-bold text-slate-900">{student.name}</h1>
                <p className="text-sm text-slate-500">
                  {student.grade} {student.section} • Roll: {student.rollNumber}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <Button variant="ghost" size="icon" className="relative">
                <Bell className="w-5 h-5" />
                <span className="absolute -top-1 -right-1 w-5 h-5 bg-red-500 text-white text-xs rounded-full flex items-center justify-center">
                  3
                </span>
              </Button>
              <Button variant="outline" onClick={() => router.push("/student/messages")}>
                <MessageSquare className="w-4 h-4 mr-2" />
                Messages
              </Button>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Stats Row */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
          <Card className="bg-gradient-to-br from-indigo-50 to-blue-50 border-indigo-200">
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-indigo-700 font-medium">GPA</p>
                  <p className="text-2xl font-bold text-indigo-900">{gpa.toFixed(2)}</p>
                </div>
                <GraduationCap className="w-8 h-8 text-indigo-600" />
              </div>
            </CardContent>
          </Card>

          <Card className="bg-gradient-to-br from-green-50 to-emerald-50 border-green-200">
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-green-700 font-medium">Class Rank</p>
                  <p className="text-2xl font-bold text-green-900">#{rank}</p>
                </div>
                <p className="text-xs text-green-600">of {totalStudents}</p>
              </div>
              <Progress value={((totalStudents - rank) / totalStudents) * 100} className="h-1.5 mt-2" />
            </CardContent>
          </Card>

          <Card className="bg-gradient-to-br from-amber-50 to-orange-50 border-amber-200">
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-amber-700 font-medium">Attendance</p>
                  <p className="text-2xl font-bold text-amber-900">{attendance.thisMonth}%</p>
                </div>
                <CheckCircle className="w-8 h-8 text-amber-600" />
              </div>
              <p className="text-xs text-amber-600 mt-1">This month</p>
            </CardContent>
          </Card>

          <Card className="bg-gradient-to-br from-purple-50 to-pink-50 border-purple-200">
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-purple-700 font-medium">Assignments</p>
                  <p className="text-2xl font-bold text-purple-900">
                    {upcomingAssignments.filter((a) => a.status === "pending").length}
                  </p>
                </div>
                <FileText className="w-8 h-8 text-purple-600" />
              </div>
              <p className="text-xs text-purple-600 mt-1">Pending</p>
            </CardContent>
          </Card>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left Column */}
          <div className="lg:col-span-2 space-y-6">
            {/* Today's Schedule */}
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle className="flex items-center gap-2">
                    <Calendar className="w-5 h-5" />
                    Today's Schedule
                  </CardTitle>
                  <Link href="/student/schedule">
                    <Button variant="ghost" size="sm">
                      View Full <ArrowRight className="w-4 h-4 ml-1" />
                    </Button>
                  </Link>
                </div>
              </CardHeader>
              <CardContent>
                {todaySchedule.length === 0 ? (
                  <p className="text-slate-500 text-center py-8">No classes scheduled for today</p>
                ) : (
                  <div className="space-y-3">
                    {todaySchedule.map((item) => (
                      <div
                        key={item.id}
                        className={`flex items-center justify-between p-4 rounded-lg border ${
                          item.isCurrent
                            ? "bg-indigo-50 border-indigo-200"
                            : "bg-white border-slate-200"
                        }`}
                      >
                        <div className="flex items-center gap-4">
                          <div className="text-center min-w-[60px]">
                            <p className="text-sm font-semibold text-slate-900">{item.startTime}</p>
                            <p className="text-xs text-slate-500">{item.endTime}</p>
                          </div>
                          <div>
                            <p className="font-semibold text-slate-900">{item.subject}</p>
                            <p className="text-sm text-slate-500">
                              {item.teacher} • Room {item.room}
                            </p>
                          </div>
                        </div>
                        {item.isCurrent && (
                          <Badge className="bg-indigo-100 text-indigo-800">Current</Badge>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Recent Grades */}
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle className="flex items-center gap-2">
                    <Award className="w-5 h-5" />
                    Recent Grades
                  </CardTitle>
                  <Link href="/student/grades">
                    <Button variant="ghost" size="sm">
                      View All <ArrowRight className="w-4 h-4 ml-1" />
                    </Button>
                  </Link>
                </div>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {recentGrades.map((grade, index) => (
                    <div key={index} className="p-4 border rounded-lg">
                      <div className="flex items-center justify-between mb-2">
                        <span className="font-medium text-slate-900">{grade.subject}</span>
                        <Badge
                          variant={grade.score >= 80 ? "default" : grade.score >= 60 ? "secondary" : "destructive"}
                        >
                          {grade.grade}
                        </Badge>
                      </div>
                      <div className="flex items-center gap-2">
                        <Progress value={(grade.score / grade.total) * 100} className="flex-1" />
                        <span className="text-sm font-semibold">{grade.score}/{grade.total}</span>
                      </div>
                      <div className="flex items-center gap-1 mt-2 text-xs">
                        {grade.trend === "up" && <TrendingUp className="w-3 h-3 text-green-500" />}
                        {grade.trend === "down" && <TrendingUp className="w-3 h-3 text-red-500 rotate-180" />}
                        <span
                          className={
                            grade.trend === "up"
                              ? "text-green-600"
                              : grade.trend === "down"
                              ? "text-red-600"
                              : "text-slate-500"
                          }
                        >
                          {grade.trend === "up" ? "Improving" : grade.trend === "down" ? "Declining" : "Stable"}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Right Column */}
          <div className="space-y-6">
            {/* Upcoming Assignments */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Clock className="w-5 h-5" />
                  Upcoming Assignments
                </CardTitle>
              </CardHeader>
              <CardContent>
                {upcomingAssignments.length === 0 ? (
                  <p className="text-slate-500 text-center py-4">No upcoming assignments</p>
                ) : (
                  <div className="space-y-3">
                    {upcomingAssignments.slice(0, 5).map((assignment) => (
                      <div key={assignment.id} className="p-3 border rounded-lg hover:bg-slate-50 transition-colors">
                        <div className="flex items-start justify-between">
                          <div>
                            <p className="font-medium text-slate-900">{assignment.title}</p>
                            <p className="text-sm text-slate-500">{assignment.subject}</p>
                          </div>
                          <Badge
                            variant={
                              assignment.status === "submitted"
                                ? "secondary"
                                : assignment.status === "graded"
                                ? "default"
                                : "outline"
                            }
                          >
                            {assignment.status}
                          </Badge>
                        </div>
                        <p className="text-xs text-slate-400 mt-2">
                          Due: {new Date(assignment.dueDate).toLocaleDateString()}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Attendance Summary */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <CheckCircle className="w-5 h-5" />
                  Attendance Summary
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-600">Present</span>
                    <span className="font-semibold text-green-600">{attendance.daysPresent} days</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-600">Absent</span>
                    <span className="font-semibold text-red-600">{attendance.daysAbsent} days</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-600">Late</span>
                    <span className="font-semibold text-amber-600">{attendance.daysLate} days</span>
                  </div>
                  <Link href="/student/attendance">
                    <Button variant="outline" className="w-full mt-2">
                      View Details
                    </Button>
                  </Link>
                </div>
              </CardContent>
            </Card>

            {/* Announcements */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Bell className="w-5 h-5" />
                  Announcements
                </CardTitle>
              </CardHeader>
              <CardContent>
                {announcements.length === 0 ? (
                  <p className="text-slate-500 text-center py-4">No announcements</p>
                ) : (
                  <div className="space-y-3">
                    {announcements.slice(0, 3).map((announcement) => (
                      <div key={announcement.id} className="p-3 bg-slate-50 rounded-lg">
                        <p className="font-medium text-slate-900 text-sm">{announcement.title}</p>
                        <p className="text-xs text-slate-500 mt-1 line-clamp-2">{announcement.content}</p>
                        <p className="text-xs text-slate-400 mt-1">
                          {new Date(announcement.date).toLocaleDateString()}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </div>

        {/* Quick Actions */}
        <div className="mt-8">
          <h2 className="text-lg font-semibold mb-4">Quick Actions</h2>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <Link href="/student/grades">
              <Button variant="outline" className="w-full h-auto py-4 flex flex-col items-center gap-2">
                <Award className="w-5 h-5" />
                <span>View Grades</span>
              </Button>
            </Link>
            <Link href="/student/assignments">
              <Button variant="outline" className="w-full h-auto py-4 flex flex-col items-center gap-2">
                <FileText className="w-5 h-5" />
                <span>Assignments</span>
              </Button>
            </Link>
            <Link href="/student/attendance">
              <Button variant="outline" className="w-full h-auto py-4 flex flex-col items-center gap-2">
                <CheckCircle className="w-5 h-5" />
                <span>Attendance</span>
              </Button>
            </Link>
            <Link href="/student/library">
              <Button variant="outline" className="w-full h-auto py-4 flex flex-col items-center gap-2">
                <BookOpen className="w-5 h-5" />
                <span>Library</span>
              </Button>
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}

function DashboardSkeleton() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-indigo-50 via-purple-50 to-pink-50 p-6">
      <div className="max-w-7xl mx-auto">
        <div className="flex items-center gap-4 mb-8">
          <Skeleton className="w-12 h-12 rounded-full" />
          <div>
            <Skeleton className="h-6 w-48 mb-2" />
            <Skeleton className="h-4 w-32" />
          </div>
        </div>
        
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-32" />
          ))}
        </div>
        
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-6">
            <Skeleton className="h-64" />
            <Skeleton className="h-48" />
          </div>
          <div className="space-y-6">
            <Skeleton className="h-48" />
            <Skeleton className="h-32" />
          </div>
        </div>
      </div>
    </div>
  );
}
