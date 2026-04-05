"use client";

import { useRouter } from "next/navigation";
import { useNotifications, NotificationItem } from "@/lib/hooks/use-notifications";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Bell,
  CheckCheck,
  Clock,
  AlertTriangle,
  BookOpen,
  DollarSign,
  Calendar,
  Heart,
  Bus,
  MessageSquare,
  X,
} from "lucide-react";

const categoryConfig: Record<string, { icon: typeof Bell; color: string; bg: string }> = {
  attendance: { icon: Clock, color: "text-blue-600", bg: "bg-blue-50" },
  assignment: { icon: BookOpen, color: "text-orange-600", bg: "bg-orange-50" },
  fee: { icon: DollarSign, color: "text-red-600", bg: "bg-red-50" },
  event: { icon: Calendar, color: "text-purple-600", bg: "bg-purple-50" },
  health: { icon: Heart, color: "text-pink-600", bg: "bg-pink-50" },
  transport: { icon: Bus, color: "text-green-600", bg: "bg-green-50" },
  manual: { icon: MessageSquare, color: "text-slate-600", bg: "bg-slate-50" },
};

function timeAgo(dateStr: string): string {
  const now = new Date();
  const date = new Date(dateStr);
  const diff = Math.floor((now.getTime() - date.getTime()) / 1000);
  if (diff < 60) return "just now";
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  return `${Math.floor(diff / 86400)}d ago`;
}

interface NotificationCenterProps {
  onClose: () => void;
}

export function NotificationCenter({ onClose }: NotificationCenterProps) {
  const router = useRouter();
  const { notifications, loading, markAsRead, markAllRead, unreadCount } = useNotifications();

  const handleClick = async (notification: NotificationItem) => {
    if (!notification.read_at) {
      await markAsRead(notification.id);
    }
    if (notification.deep_link) {
      router.push(notification.deep_link);
      onClose();
    }
  };

  return (
    <div className="flex flex-col max-h-[80vh]">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100">
        <div className="flex items-center gap-2">
          <h3 className="font-semibold text-slate-900">Notifications</h3>
          {unreadCount > 0 && (
            <Badge className="bg-red-100 text-red-700 border-red-200 text-xs">
              {unreadCount} new
            </Badge>
          )}
        </div>
        <div className="flex items-center gap-1">
          {unreadCount > 0 && (
            <Button
              variant="ghost"
              size="sm"
              onClick={markAllRead}
              className="text-xs text-slate-500 hover:text-slate-700"
            >
              <CheckCheck className="h-3 w-3 mr-1" />
              Mark all read
            </Button>
          )}
          <button onClick={onClose} className="p-1 rounded hover:bg-slate-100">
            <X className="h-4 w-4 text-slate-400" />
          </button>
        </div>
      </div>

      {/* List */}
      <div className="overflow-y-auto flex-1">
        {loading ? (
          <div className="p-4 space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="flex gap-3">
                <Skeleton className="h-9 w-9 rounded-full shrink-0" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-4 w-3/4" />
                  <Skeleton className="h-3 w-full" />
                </div>
              </div>
            ))}
          </div>
        ) : notifications.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 text-slate-400">
            <Bell className="h-10 w-10 mb-2 opacity-30" />
            <p className="text-sm">No notifications yet</p>
          </div>
        ) : (
          <div>
            {notifications.map((notification) => {
              const config = categoryConfig[notification.category] || categoryConfig.manual;
              const Icon = config.icon;
              const isUnread = !notification.read_at;

              return (
                <button
                  key={notification.id}
                  onClick={() => handleClick(notification)}
                  className={`w-full flex items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-slate-50 border-b border-slate-50 ${
                    isUnread ? "bg-blue-50/30" : ""
                  }`}
                >
                  <div className={`mt-0.5 p-2 rounded-full shrink-0 ${config.bg}`}>
                    <Icon className={`h-4 w-4 ${config.color}`} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <p className={`text-sm leading-tight ${isUnread ? "font-semibold text-slate-900" : "text-slate-700"}`}>
                        {notification.title}
                      </p>
                      {notification.priority === "urgent" && (
                        <AlertTriangle className="h-3.5 w-3.5 text-red-500 shrink-0 mt-0.5" />
                      )}
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5 line-clamp-2">{notification.body}</p>
                    <div className="flex items-center gap-2 mt-1">
                      <span className="text-[10px] text-slate-400">{timeAgo(notification.created_at)}</span>
                      {isUnread && <span className="w-1.5 h-1.5 rounded-full bg-blue-500" />}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
