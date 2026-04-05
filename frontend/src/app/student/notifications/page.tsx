"use client";

import React, { useEffect, useState } from "react";
import { api, endpoints } from "@/lib/api/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
  AlertTriangle,
  Bell,
  BookOpen,
  Calendar,
  FileText,
  GraduationCap,
  Clock,
  CheckCircle,
  Megaphone,
  ChevronDown,
  ChevronUp,
} from "lucide-react";

interface Notification {
  id: string;
  title: string;
  message: string;
  type: "assignment" | "exam" | "announcement" | "grade" | "schedule" | "general";
  read: boolean;
  createdAt: string;
  metadata?: Record<string, string>;
}

export default function StudentNotificationsPage() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [filter, setFilter] = useState<string>("all");
  const [expandedId, setExpandedId] = useState<string | null>(null);

  useEffect(() => {
    fetchNotifications();
  }, []);

  const fetchNotifications = async () => {
    try {
      setLoading(true);
      setError(null);

      const data = await api.get<Notification[]>(endpoints.student.notifications);
      setNotifications(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error("Failed to fetch notifications:", err);
      setError("Failed to load notifications. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleMarkAsRead = async (id: string) => {
    try {
      await api.post(endpoints.student.markNotificationRead(id));
      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, read: true } : n))
      );
    } catch (err) {
      console.error("Failed to mark notification as read:", err);
    }
  };

  const toggleExpand = (id: string) => {
    if (expandedId === id) {
      setExpandedId(null);
    } else {
      setExpandedId(id);
      // Mark as read when expanded
      const notification = notifications.find((n) => n.id === id);
      if (notification && !notification.read) {
        handleMarkAsRead(id);
      }
    }
  };

  const getTypeIcon = (type: Notification["type"]) => {
    switch (type) {
      case "assignment":
        return <FileText className="w-5 h-5 text-blue-500" />;
      case "exam":
        return <GraduationCap className="w-5 h-5 text-purple-500" />;
      case "announcement":
        return <Megaphone className="w-5 h-5 text-orange-500" />;
      case "grade":
        return <BookOpen className="w-5 h-5 text-green-500" />;
      case "schedule":
        return <Calendar className="w-5 h-5 text-indigo-500" />;
      default:
        return <Bell className="w-5 h-5 text-gray-500" />;
    }
  };

  const getTypeBadge = (type: Notification["type"]) => {
    const colors: Record<string, string> = {
      assignment: "bg-blue-100 text-blue-800",
      exam: "bg-purple-100 text-purple-800",
      announcement: "bg-orange-100 text-orange-800",
      grade: "bg-green-100 text-green-800",
      schedule: "bg-indigo-100 text-indigo-800",
      general: "bg-gray-100 text-gray-800",
    };
    return (
      <Badge className={`border-0 text-[10px] capitalize ${colors[type] || colors.general}`}>
        {type}
      </Badge>
    );
  };

  const formatTime = (dateStr: string) => {
    const date = new Date(dateStr);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMin = Math.floor(diffMs / 60000);
    const diffHr = Math.floor(diffMin / 60);
    const diffDays = Math.floor(diffHr / 24);

    if (diffMin < 1) return "Just now";
    if (diffMin < 60) return `${diffMin}m ago`;
    if (diffHr < 24) return `${diffHr}h ago`;
    if (diffDays < 7) return `${diffDays}d ago`;
    return date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
  };

  const filteredNotifications =
    filter === "all"
      ? notifications
      : notifications.filter((n) => n.type === filter);

  const unreadCount = notifications.filter((n) => !n.read).length;

  if (loading) {
    return <NotificationsSkeleton />;
  }

  if (error) {
    return (
      <div className="space-y-6">
        <Alert variant="destructive">
          <AlertTriangle className="h-4 w-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
        <Button onClick={fetchNotifications}>Retry</Button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Notifications</h1>
            <p className="mt-1 text-gray-500">Stay updated with your academic activities</p>
          </div>
          {unreadCount > 0 && (
            <Badge className="bg-red-500 text-white border-0 text-sm">
              {unreadCount} new
            </Badge>
          )}
        </div>
        <Select value={filter} onValueChange={setFilter}>
          <SelectTrigger className="w-[180px]">
            <SelectValue placeholder="Filter by type" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Notifications</SelectItem>
            <SelectItem value="assignment">Assignments</SelectItem>
            <SelectItem value="exam">Exams</SelectItem>
            <SelectItem value="announcement">Announcements</SelectItem>
            <SelectItem value="grade">Grades</SelectItem>
            <SelectItem value="schedule">Schedule</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Notifications List */}
      {filteredNotifications.length === 0 ? (
        <Card className="p-8 text-center">
          <Bell className="w-12 h-12 text-gray-300 mx-auto mb-4" />
          <p className="text-gray-500">
            {filter === "all" ? "No notifications yet" : `No ${filter} notifications`}
          </p>
        </Card>
      ) : (
        <div className="space-y-2">
          {filteredNotifications
            .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
            .map((notification) => {
              const isExpanded = expandedId === notification.id;

              return (
                <Card
                  key={notification.id}
                  className={`rounded-xl border-0 shadow-sm transition-all cursor-pointer hover:shadow-md ${
                    !notification.read
                      ? "bg-indigo-50/50 border-l-4 border-l-indigo-500"
                      : ""
                  }`}
                  onClick={() => toggleExpand(notification.id)}
                >
                  <CardContent className="p-4">
                    <div className="flex items-start gap-3">
                      <div className="mt-0.5 flex-shrink-0">
                        {getTypeIcon(notification.type)}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          <h3
                            className={`text-sm font-medium truncate ${
                              !notification.read ? "text-gray-900" : "text-gray-700"
                            }`}
                          >
                            {notification.title}
                          </h3>
                          {getTypeBadge(notification.type)}
                          {!notification.read && (
                            <div className="w-2 h-2 bg-indigo-500 rounded-full flex-shrink-0" />
                          )}
                        </div>
                        <p
                          className={`text-sm ${
                            isExpanded ? "text-gray-700" : "text-gray-500 truncate"
                          }`}
                        >
                          {notification.message}
                        </p>
                        <div className="flex items-center gap-2 mt-2">
                          <Clock className="w-3 h-3 text-gray-400" />
                          <span className="text-xs text-gray-400">
                            {formatTime(notification.createdAt)}
                          </span>
                          {notification.read && (
                            <span className="flex items-center gap-1 text-xs text-gray-400">
                              <CheckCircle className="w-3 h-3" />
                              Read
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="flex-shrink-0">
                        {isExpanded ? (
                          <ChevronUp className="w-4 h-4 text-gray-400" />
                        ) : (
                          <ChevronDown className="w-4 h-4 text-gray-400" />
                        )}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
        </div>
      )}
    </div>
  );
}

function NotificationsSkeleton() {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <Skeleton className="h-8 w-48 mb-2" />
          <Skeleton className="h-4 w-64" />
        </div>
        <Skeleton className="h-10 w-44" />
      </div>
      <div className="space-y-2">
        {Array.from({ length: 8 }).map((_, i) => (
          <Skeleton key={i} className="h-20 w-full rounded-xl" />
        ))}
      </div>
    </div>
  );
}
