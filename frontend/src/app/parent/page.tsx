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
  Bus,
  CreditCard,
  TrendingUp,
  MessageSquare,
  FileText,
  ArrowRight,
  CheckCircle2,
  Star,
  Calendar,
  GraduationCap,
  Users,
  Bell,
} from "lucide-react";

interface Child {
  id: string;
  name: string;
  grade: string;
  section: string;
  rollNumber: string;
  photoUrl?: string;
  gpa: number;
  gpaTrend: number;
  attendancePercent: number;
  outstandingFees: number;
  feeDueDate: string;
  upcomingExams: number;
  unreadMessages: number;
}

interface DashboardData {
  children: Child[];
  notifications: Array<{
    id: string;
    title: string;
    message: string;
    type: string;
    createdAt: string;
  }>;
}

export default function ParentDashboardPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<DashboardData | null>(null);
  const [selectedChild, setSelectedChild] = useState<string | null>(null);

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const fetchDashboardData = async () => {
    try {
      setLoading(true);
      setError(null);
      
      // Fetch real data from API
      const dashboardData = await api.get<DashboardData>(endpoints.parent.dashboard);
      setData(dashboardData);
      
      if (dashboardData.children.length > 0 && !selectedChild) {
        setSelectedChild(dashboardData.children[0].id);
      }
    } catch (err) {
      console.error("Failed to fetch dashboard:", err);
      setError("Failed to load dashboard data. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const currentChild = data?.children.find((c) => c.id === selectedChild);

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

  if (!data || data.children.length === 0) {
    return (
      <div className="p-6">
        <Card>
          <CardContent className="p-8 text-center">
            <Users className="w-12 h-12 text-slate-300 mx-auto mb-4" />
            <h2 className="text-xl font-semibold text-slate-900 mb-2">No Children Found</h2>
            <p className="text-slate-500">No student records are linked to your account.</p>
            <Button className="mt-4" onClick={() => router.push("/parent/support")}>
              Contact Support
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-rose-50 via-slate-50 to-amber-50">
      {/* Header */}
      <header className="bg-white shadow-sm border-b sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold text-slate-900">Parent Dashboard</h1>
              <p className="text-sm text-slate-500">Welcome back! Here's how your children are doing.</p>
            </div>
            <div className="flex items-center gap-3">
              <Button variant="ghost" size="icon" className="relative">
                <Bell className="w-5 h-5" />
                {data.notifications.filter((n) => !n.type.includes("read")).length > 0 && (
                  <span className="absolute -top-1 -right-1 w-5 h-5 bg-red-500 text-white text-xs rounded-full flex items-center justify-center">
                    {data.notifications.filter((n) => !n.type.includes("read")).length}
                  </span>
                )}
              </Button>
              <Button variant="outline" onClick={() => router.push("/parent/messages")}>
                <MessageSquare className="w-4 h-4 mr-2" />
                Messages
              </Button>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Child Selector */}
        {data.children.length > 1 && (
          <div className="mb-6">
            <div className="flex gap-3 overflow-x-auto pb-2">
              {data.children.map((child) => (
                <button
                  key={child.id}
                  onClick={() => setSelectedChild(child.id)}
                  className={`flex items-center gap-3 px-4 py-3 rounded-xl border-2 transition-all whitespace-nowrap ${
                    selectedChild === child.id
                      ? "border-rose-500 bg-rose-50"
                      : "border-slate-200 bg-white hover:border-rose-200"
                  }`}
                >
                  <Avatar className="w-10 h-10">
                    <AvatarImage src={child.photoUrl} alt={child.name} />
                    <AvatarFallback className="bg-rose-100 text-rose-700">
                      {child.name.split(" ").map((n) => n[0]).join("")}
                    </AvatarFallback>
                  </Avatar>
                  <div className="text-left">
                    <p className="font-semibold text-slate-900">{child.name}</p>
                    <p className="text-sm text-slate-500">{child.grade}</p>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        {currentChild && (
          <>
            {/* Quick Stats */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
              <Card className="bg-gradient-to-br from-emerald-50 to-green-50 border-green-200">
                <CardContent className="p-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm text-green-700 font-medium">GPA</p>
                      <p className="text-2xl font-bold text-green-900">{currentChild.gpa.toFixed(2)}</p>
                    </div>
                    <TrendingUp className={`w-8 h-8 ${currentChild.gpaTrend >= 0 ? "text-green-600" : "text-red-600"}`} />
                  </div>
                  <p className={`text-xs mt-1 ${currentChild.gpaTrend >= 0 ? "text-green-600" : "text-red-600"}`}>
                    {currentChild.gpaTrend >= 0 ? "+" : ""}{currentChild.gpaTrend} from last term
                  </p>
                </CardContent>
              </Card>

              <Card className="bg-gradient-to-br from-blue-50 to-indigo-50 border-blue-200">
                <CardContent className="p-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm text-blue-700 font-medium">Attendance</p>
                      <p className="text-2xl font-bold text-blue-900">{currentChild.attendancePercent}%</p>
                    </div>
                    <CheckCircle2 className="w-8 h-8 text-blue-600" />
                  </div>
                  <p className="text-xs text-blue-600 mt-1">
                    {currentChild.attendancePercent >= 90 ? "Excellent!" : "Needs improvement"}
                  </p>
                </CardContent>
              </Card>

              <Card className="bg-gradient-to-br from-amber-50 to-orange-50 border-amber-200">
                <CardContent className="p-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm text-amber-700 font-medium">Outstanding Fees</p>
                      <p className="text-2xl font-bold text-amber-900">
                        ${currentChild.outstandingFees.toLocaleString()}
                      </p>
                    </div>
                    <CreditCard className="w-8 h-8 text-amber-600" />
                  </div>
                  {currentChild.outstandingFees > 0 && (
                    <p className="text-xs text-amber-700 mt-1">Due {currentChild.feeDueDate}</p>
                  )}
                </CardContent>
              </Card>

              <Card className="bg-gradient-to-br from-purple-50 to-pink-50 border-purple-200">
                <CardContent className="p-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm text-purple-700 font-medium">Upcoming Exams</p>
                      <p className="text-2xl font-bold text-purple-900">{currentChild.upcomingExams}</p>
                    </div>
                    <FileText className="w-8 h-8 text-purple-600" />
                  </div>
                  <p className="text-xs text-purple-600 mt-1">
                    {currentChild.upcomingExams > 0 ? "Study schedule available" : "No upcoming exams"}
                  </p>
                </CardContent>
              </Card>
            </div>

            {/* Main Content */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Left Column */}
              <div className="lg:col-span-2 space-y-6">
                {/* Quick Actions */}
                <Card>
                  <CardHeader>
                    <CardTitle className="text-lg">Quick Actions</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                      <Link href={`/parent/children/${currentChild.id}/grades`}>
                        <Button variant="outline" className="w-full h-auto py-4 flex flex-col items-center gap-2">
                          <Star className="w-5 h-5 text-amber-500" />
                          <span className="text-sm">View Grades</span>
                        </Button>
                      </Link>
                      <Link href={`/parent/children/${currentChild.id}/attendance`}>
                        <Button variant="outline" className="w-full h-auto py-4 flex flex-col items-center gap-2">
                          <Calendar className="w-5 h-5 text-blue-500" />
                          <span className="text-sm">Attendance</span>
                        </Button>
                      </Link>
                      <Link href={`/parent/children/${currentChild.id}/fees`}>
                        <Button variant="outline" className="w-full h-auto py-4 flex flex-col items-center gap-2">
                          <CreditCard className="w-5 h-5 text-green-500" />
                          <span className="text-sm">Pay Fees</span>
                        </Button>
                      </Link>
                      <Link href={`/parent/children/${currentChild.id}/teachers`}>
                        <Button variant="outline" className="w-full h-auto py-4 flex flex-col items-center gap-2">
                          <MessageSquare className="w-5 h-5 text-purple-500" />
                          <span className="text-sm">Contact Teachers</span>
                        </Button>
                      </Link>
                    </div>
                  </CardContent>
                </Card>

                {/* Recent Activity */}
                <Card>
                  <CardHeader>
                    <CardTitle className="text-lg flex items-center gap-2">
                      <Bell className="w-5 h-5" />
                      Recent Notifications
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    {data.notifications.length === 0 ? (
                      <p className="text-slate-500 text-center py-4">No recent notifications</p>
                    ) : (
                      <div className="space-y-3">
                        {data.notifications.slice(0, 5).map((notification) => (
                          <div
                            key={notification.id}
                            className="flex items-start gap-3 p-3 bg-slate-50 rounded-lg"
                          >
                            <div className="w-2 h-2 mt-2 rounded-full bg-rose-500" />
                            <div className="flex-1">
                              <p className="font-medium text-slate-900">{notification.title}</p>
                              <p className="text-sm text-slate-500">{notification.message}</p>
                              <p className="text-xs text-slate-400 mt-1">
                                {new Date(notification.createdAt).toLocaleString()}
                              </p>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </CardContent>
                </Card>
              </div>

              {/* Right Column */}
              <div className="space-y-6">
                {/* Child Info Card */}
                <Card className="bg-gradient-to-br from-rose-100 to-amber-100 border-rose-200">
                  <CardContent className="p-6">
                    <div className="flex items-center gap-4">
                      <Avatar className="w-16 h-16 border-4 border-white">
                        <AvatarImage src={currentChild.photoUrl} alt={currentChild.name} />
                        <AvatarFallback className="bg-rose-200 text-rose-800 text-xl">
                          {currentChild.name.split(" ").map((n) => n[0]).join("")}
                        </AvatarFallback>
                      </Avatar>
                      <div>
                        <h3 className="font-bold text-lg text-slate-900">{currentChild.name}</h3>
                        <p className="text-slate-600">{currentChild.grade} - {currentChild.section}</p>
                        <p className="text-sm text-slate-500">Roll: {currentChild.rollNumber}</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                {/* Transport Info */}
                <Card>
                  <CardHeader className="pb-3">
                    <CardTitle className="text-base flex items-center gap-2">
                      <Bus className="w-4 h-4" />
                      Transport
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="flex items-center justify-between">
                      <span className="text-slate-600">Bus Route 12</span>
                      <Badge variant="outline" className="text-green-600">Active</Badge>
                    </div>
                    <Button variant="link" className="p-0 h-auto mt-2" onClick={() => router.push("/parent/transport")}>
                      Track Bus <ArrowRight className="w-4 h-4 ml-1" />
                    </Button>
                  </CardContent>
                </Card>
              </div>
            </div>
          </>
        )}
      </main>
    </div>
  );
}

function DashboardSkeleton() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-rose-50 via-slate-50 to-amber-50 p-6">
      <div className="max-w-7xl mx-auto">
        <Skeleton className="h-8 w-64 mb-2" />
        <Skeleton className="h-4 w-96 mb-8" />
        
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-32" />
          ))}
        </div>
        
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-6">
            <Skeleton className="h-48" />
            <Skeleton className="h-64" />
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
