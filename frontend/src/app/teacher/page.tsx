"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { api, endpoints } from "@/lib/api/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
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
  Users,
  Bell,
  ArrowRight,
  ClipboardList,
} from "lucide-react";

interface Class {
  id: string;
  name: string;
  grade: string;
  section: string;
  subject: string;
  studentCount: number;
  schedule: string;
  room: string;
}

interface PendingTask {
  id: string;
  type: "grading" | "attendance" | "homework" | "message";
  title: string;
  description: string;
  deadline: string;
  priority: "high" | "medium" | "low";
}

interface TodaySchedule {
  id: string;
  subject: string;
  className: string;
  startTime: string;
  endTime: string;
  room: string;
  status: "completed" | "ongoing" | "upcoming";
}

interface DashboardData {
  teacherName: string;
  totalClasses: number;
  totalStudents: number;
  pendingGrading: number;
  unreadMessages: number;
  classes: Class[];
  pendingTasks: PendingTask[];
  todaySchedule: TodaySchedule[];
  announcements: Array<{
    id: string;
    title: string;
    content: string;
    date: string;
  }>;
}

export default function TeacherDashboardPage() {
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
      
      const dashboardData = await api.get<DashboardData>(endpoints.teacher.dashboard);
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

  const getTaskIcon = (type: string) => {
    switch (type) {
      case "grading":
        return <ClipboardList className="w-5 h-5 text-amber-500" />;
      case "attendance":
        return <CheckCircle className="w-5 h-5 text-blue-500" />;
      case "homework":
        return <BookOpen className="w-5 h-5 text-purple-500" />;
      case "message":
        return <MessageSquare className="w-5 h-5 text-green-500" />;
      default:
        return <FileText className="w-5 h-5 text-slate-500" />;
    }
  };

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case "high":
        return "bg-red-100 text-red-700 border-red-200";
      case "medium":
        return "bg-amber-100 text-amber-700 border-amber-200";
      case "low":
        return "bg-green-100 text-green-700 border-green-200";
      default:
        return "bg-slate-100 text-slate-700";
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-indigo-50">
      {/* Header */}
      <header className="bg-white shadow-sm border-b sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold text-slate-900">Teacher Dashboard</h1>
              <p className="text-sm text-slate-500">Welcome back, {data.teacherName}!</p>
            </div>
            <div className="flex items-center gap-3">
              <Button variant="ghost" size="icon" className="relative">
                <Bell className="w-5 h-5" />
                {data.unreadMessages > 0 && (
                  <span className="absolute -top-1 -right-1 w-5 h-5 bg-red-500 text-white text-xs rounded-full flex items-center justify-center">
                    {data.unreadMessages}
                  </span>
                )}
              </Button>
              <Button variant="outline" onClick={() => router.push("/teacher/messages")}>
                <MessageSquare className="w-4 h-4 mr-2" />
                Messages
              </Button>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Quick Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
          <Card className="bg-gradient-to-br from-blue-50 to-indigo-50 border-blue-200">
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-blue-700 font-medium">My Classes</p>
                  <p className="text-2xl font-bold text-blue-900">{data.totalClasses}</p>
                </div>
                <BookOpen className="w-8 h-8 text-blue-600" />
              </div>
            </CardContent>
          </Card>

          <Card className="bg-gradient-to-br from-green-50 to-emerald-50 border-green-200">
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-green-700 font-medium">Total Students</p>
                  <p className="text-2xl font-bold text-green-900">{data.totalStudents}</p>
                </div>
                <Users className="w-8 h-8 text-green-600" />
              </div>
            </CardContent>
          </Card>

          <Card className="bg-gradient-to-br from-amber-50 to-orange-50 border-amber-200">
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-amber-700 font-medium">Pending Grading</p>
                  <p className="text-2xl font-bold text-amber-900">{data.pendingGrading}</p>
                </div>
                <ClipboardList className="w-8 h-8 text-amber-600" />
              </div>
              {data.pendingGrading > 0 && (
                <p className="text-xs text-amber-600 mt-1">Needs attention</p>
              )}
            </CardContent>
          </Card>

          <Card className="bg-gradient-to-br from-purple-50 to-pink-50 border-purple-200">
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-purple-700 font-medium">Messages</p>
                  <p className="text-2xl font-bold text-purple-900">{data.unreadMessages}</p>
                </div>
                <MessageSquare className="w-8 h-8 text-purple-600" />
              </div>
              {data.unreadMessages > 0 && (
                <p className="text-xs text-purple-600 mt-1">Unread</p>
              )}
            </CardContent>
          </Card>
        </div>

        <Tabs defaultValue="schedule" className="space-y-6">
          <TabsList className="grid w-full grid-cols-4 lg:w-[400px]">
            <TabsTrigger value="schedule">Today's Schedule</TabsTrigger>
            <TabsTrigger value="classes">My Classes</TabsTrigger>
            <TabsTrigger value="tasks">Tasks</TabsTrigger>
            <TabsTrigger value="announcements">Announcements</TabsTrigger>
          </TabsList>

          <TabsContent value="schedule" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Calendar className="w-5 h-5" />
                  Today's Schedule
                </CardTitle>
              </CardHeader>
              <CardContent>
                {data.todaySchedule.length === 0 ? (
                  <p className="text-slate-500 text-center py-8">No classes scheduled for today</p>
                ) : (
                  <div className="space-y-3">
                    {data.todaySchedule.map((item) => (
                      <div
                        key={item.id}
                        className={`flex items-center justify-between p-4 rounded-lg border ${
                          item.status === "ongoing"
                            ? "bg-green-50 border-green-200"
                            : item.status === "completed"
                            ? "bg-slate-50 border-slate-200"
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
                              {item.className} • Room {item.room}
                            </p>
                          </div>
                        </div>
                        <Badge
                          variant={item.status === "ongoing" ? "default" : "secondary"}
                          className={
                            item.status === "ongoing"
                              ? "bg-green-100 text-green-800"
                              : item.status === "completed"
                              ? "bg-slate-100 text-slate-800"
                              : ""
                          }
                        >
                          {item.status === "ongoing" ? "In Progress" : item.status === "completed" ? "Completed" : "Upcoming"}
                        </Badge>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="classes" className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {data.classes.map((cls) => (
                <Link key={cls.id} href={`/teacher/class/${cls.id}`}>
                  <Card className="hover:border-blue-300 cursor-pointer transition-colors h-full">
                    <CardContent className="p-5">
                      <div className="flex items-start justify-between mb-3">
                        <div>
                          <h3 className="font-semibold text-slate-900">{cls.name}</h3>
                          <p className="text-sm text-slate-500">{cls.grade} - {cls.section}</p>
                        </div>
                        <Badge variant="outline">{cls.subject}</Badge>
                      </div>
                      <div className="space-y-2 text-sm text-slate-600">
                        <div className="flex items-center gap-2">
                          <Users className="w-4 h-4" />
                          <span>{cls.studentCount} students</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <Clock className="w-4 h-4" />
                          <span>{cls.schedule}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <BookOpen className="w-4 h-4" />
                          <span>Room {cls.room}</span>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </Link>
              ))}
            </div>
          </TabsContent>

          <TabsContent value="tasks" className="space-y-4">
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle className="flex items-center gap-2">
                    <CheckCircle className="w-5 h-5" />
                    Pending Tasks
                  </CardTitle>
                  <Badge variant="secondary">{data.pendingTasks.length} pending</Badge>
                </div>
              </CardHeader>
              <CardContent>
                {data.pendingTasks.length === 0 ? (
                  <div className="text-center py-8">
                    <CheckCircle className="w-12 h-12 text-green-500 mx-auto mb-3" />
                    <p className="text-slate-600 font-medium">All caught up!</p>
                    <p className="text-sm text-slate-500">No pending tasks</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {data.pendingTasks.map((task) => (
                      <div
                        key={task.id}
                        className="flex items-start gap-3 p-4 border rounded-lg hover:bg-slate-50 transition-colors"
                      >
                        <div className="mt-0.5">{getTaskIcon(task.type)}</div>
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-1">
                            <h4 className="font-semibold text-slate-900">{task.title}</h4>
                            <Badge variant="outline" className={getPriorityColor(task.priority)}>
                              {task.priority}
                            </Badge>
                          </div>
                          <p className="text-sm text-slate-500">{task.description}</p>
                          <p className="text-xs text-slate-400 mt-1">Due: {task.deadline}</p>
                        </div>
                        <Button size="sm" variant="outline">
                          Action
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="announcements" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Bell className="w-5 h-5" />
                  School Announcements
                </CardTitle>
              </CardHeader>
              <CardContent>
                {data.announcements.length === 0 ? (
                  <p className="text-slate-500 text-center py-8">No announcements</p>
                ) : (
                  <div className="space-y-4">
                    {data.announcements.map((announcement) => (
                      <div key={announcement.id} className="p-4 bg-slate-50 rounded-lg">
                        <h4 className="font-semibold text-slate-900">{announcement.title}</h4>
                        <p className="text-sm text-slate-600 mt-1">{announcement.content}</p>
                        <p className="text-xs text-slate-400 mt-2">
                          Posted on {new Date(announcement.date).toLocaleDateString()}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>

        {/* Quick Actions */}
        <div className="mt-8">
          <h2 className="text-lg font-semibold mb-4">Quick Actions</h2>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <Link href="/teacher/gradebook">
              <Button variant="outline" className="w-full h-auto py-4 flex flex-col items-center gap-2">
                <GraduationCap className="w-5 h-5" />
                <span>Gradebook</span>
              </Button>
            </Link>
            <Link href="/teacher/attendance">
              <Button variant="outline" className="w-full h-auto py-4 flex flex-col items-center gap-2">
                <CheckCircle className="w-5 h-5" />
                <span>Attendance</span>
              </Button>
            </Link>
            <Link href="/teacher/homework">
              <Button variant="outline" className="w-full h-auto py-4 flex flex-col items-center gap-2">
                <FileText className="w-5 h-5" />
                <span>Homework</span>
              </Button>
            </Link>
            <Link href="/teacher/schedule">
              <Button variant="outline" className="w-full h-auto py-4 flex flex-col items-center gap-2">
                <Calendar className="w-5 h-5" />
                <span>Schedule</span>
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
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-indigo-50 p-6">
      <div className="max-w-7xl mx-auto">
        <Skeleton className="h-8 w-64 mb-2" />
        <Skeleton className="h-4 w-48 mb-8" />
        
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-32" />
          ))}
        </div>
        
        <Skeleton className="h-12 w-96 mb-6" />
        <Skeleton className="h-96" />
      </div>
    </div>
  );
}
