"use client";

import { useState, useEffect } from "react";
import { api, endpoints } from "@/lib/api/client";
import { useParentAuth } from "@/stores/parent-auth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  Megaphone,
  Loader2,
  AlertCircle,
  Calendar,
  ChevronDown,
  ChevronUp,
  Bell,
  CheckCircle,
  Circle,
  School,
  GraduationCap,
  Palmtree,
  AlertTriangle,
  CreditCard,
  Info,
} from "lucide-react";

interface Announcement {
  id: string;
  title: string;
  content: string;
  category: string;
  date: string;
  is_read: boolean;
  author?: string;
}

const CATEGORY_CONFIG: Record<
  string,
  { label: string; color: string; icon: React.ComponentType<{ className?: string }> }
> = {
  school_event: {
    label: "School Event",
    color: "bg-purple-100 text-purple-800 border-purple-200",
    icon: School,
  },
  exam: {
    label: "Exam",
    color: "bg-blue-100 text-blue-800 border-blue-200",
    icon: GraduationCap,
  },
  holiday: {
    label: "Holiday",
    color: "bg-green-100 text-green-800 border-green-200",
    icon: Palmtree,
  },
  emergency: {
    label: "Emergency",
    color: "bg-red-100 text-red-800 border-red-200",
    icon: AlertTriangle,
  },
  fee: {
    label: "Fee",
    color: "bg-yellow-100 text-yellow-800 border-yellow-200",
    icon: CreditCard,
  },
  general: {
    label: "General",
    color: "bg-slate-100 text-slate-800 border-slate-200",
    icon: Info,
  },
};

export default function ParentAnnouncementsPage() {
  const { user } = useParentAuth();
  const [loading, setLoading] = useState(true);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    fetchAnnouncements();
    fetchUnreadCount();
  }, []);

  const fetchAnnouncements = async () => {
    try {
      setLoading(true);
      const data = await api.get<Announcement[]>(
        endpoints.parent.announcements
      );
      const sorted = (Array.isArray(data) ? data : []).sort(
        (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
      );
      setAnnouncements(sorted);
    } catch {
      setAnnouncements([]);
    } finally {
      setLoading(false);
    }
  };

  const fetchUnreadCount = async () => {
    try {
      const data = await api.get<{ count: number }>(
        endpoints.parent.unreadCount
      );
      setUnreadCount(data?.count || 0);
    } catch {
      // Ignore
    }
  };

  const handleToggle = async (id: string) => {
    if (expandedId === id) {
      setExpandedId(null);
      return;
    }
    setExpandedId(id);

    // Mark as read when expanded
    const announcement = announcements.find((a) => a.id === id);
    if (announcement && !announcement.is_read) {
      try {
        await api.post(endpoints.parent.markAnnouncementRead(id), {});
        setAnnouncements((prev) =>
          prev.map((a) => (a.id === id ? { ...a, is_read: true } : a))
        );
        setUnreadCount((prev) => Math.max(0, prev - 1));
      } catch {
        // Silently fail
      }
    }
  };

  const getCategoryBadge = (category: string) => {
    const config = CATEGORY_CONFIG[category] || CATEGORY_CONFIG.general;
    const Icon = config.icon;
    return (
      <Badge className={config.color}>
        <Icon className="w-3 h-3 mr-1" />
        {config.label}
      </Badge>
    );
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-8 h-8 animate-spin text-teal-600" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Announcements</h1>
          <p className="text-slate-500">
            School announcements and important notices
          </p>
        </div>
        {unreadCount > 0 && (
          <Badge className="bg-teal-600 text-white text-sm px-3 py-1">
            <Bell className="w-4 h-4 mr-1" />
            {unreadCount} Unread
          </Badge>
        )}
      </div>

      {announcements.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <Megaphone className="w-12 h-12 text-slate-300 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-slate-900">
              No Announcements
            </h3>
            <p className="text-slate-500 mt-1">
              School announcements will appear here.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {announcements.map((announcement) => {
            const isExpanded = expandedId === announcement.id;
            return (
              <Card
                key={announcement.id}
                className={`cursor-pointer transition-all hover:shadow-md ${
                  !announcement.is_read
                    ? "border-teal-300 bg-teal-50/30"
                    : ""
                }`}
                onClick={() => handleToggle(announcement.id)}
              >
                <CardContent className="p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3 flex-1 min-w-0">
                      <div className="mt-0.5">
                        {announcement.is_read ? (
                          <CheckCircle className="w-5 h-5 text-slate-300" />
                        ) : (
                          <Circle className="w-5 h-5 text-teal-500 fill-teal-500" />
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap mb-1">
                          <h3
                            className={`text-sm font-semibold ${
                              !announcement.is_read
                                ? "text-slate-900"
                                : "text-slate-700"
                            }`}
                          >
                            {announcement.title}
                          </h3>
                          {getCategoryBadge(announcement.category)}
                        </div>
                        <div className="flex items-center gap-3 text-xs text-slate-500">
                          <span className="flex items-center gap-1">
                            <Calendar className="w-3 h-3" />
                            {new Date(announcement.date).toLocaleDateString(
                              "en-US",
                              {
                                weekday: "short",
                                month: "short",
                                day: "numeric",
                                year: "numeric",
                              }
                            )}
                          </span>
                          {announcement.author && (
                            <span>by {announcement.author}</span>
                          )}
                        </div>
                        {!isExpanded && (
                          <p className="text-sm text-slate-600 mt-2 line-clamp-2">
                            {announcement.content}
                          </p>
                        )}
                        {isExpanded && (
                          <div className="mt-3 text-sm text-slate-700 whitespace-pre-wrap border-t border-slate-100 pt-3">
                            {announcement.content}
                          </div>
                        )}
                      </div>
                    </div>
                    <div className="flex-shrink-0">
                      {isExpanded ? (
                        <ChevronUp className="w-5 h-5 text-slate-400" />
                      ) : (
                        <ChevronDown className="w-5 h-5 text-slate-400" />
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
