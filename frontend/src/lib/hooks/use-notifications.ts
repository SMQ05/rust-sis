"use client";

import { useState, useEffect, useCallback } from "react";
import { useAuthStore } from "@/stores/auth";
import { apiFetch } from "@/lib/api";

export interface NotificationItem {
  id: string;
  tenant_id: string;
  user_id: string;
  title: string;
  body: string;
  category: "attendance" | "assignment" | "fee" | "event" | "health" | "transport" | "manual";
  priority: "normal" | "urgent";
  deep_link: string | null;
  related_id: string | null;
  source: "system" | "manual";
  created_by: string | null;
  channels_sent: string[];
  delivered_at: string | null;
  failed_at: string | null;
  read_at: string | null;
  created_at: string;
}

export function useNotifications() {
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const token = useAuthStore((s) => s.token);

  const fetchNotifications = useCallback(async () => {
    if (!token) return;
    try {
      const data = await apiFetch<NotificationItem[]>("/notifications", { token });
      setNotifications(data);
    } catch (e) {
      console.error("Failed to fetch notifications:", e);
    } finally {
      setLoading(false);
    }
  }, [token]);

  const fetchUnreadCount = useCallback(async () => {
    if (!token) return;
    try {
      const data = await apiFetch<{ count: number }>("/notifications/unread-count", { token });
      setUnreadCount(data.count);
    } catch (e) {
      // Silently fail for count
    }
  }, [token]);

  const markAsRead = useCallback(async (id: string) => {
    if (!token) return;
    try {
      await apiFetch(`/notifications/${id}/read`, { method: "PUT", token });
      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, read_at: new Date().toISOString() } : n))
      );
      setUnreadCount((prev) => Math.max(0, prev - 1));
    } catch (e) {
      console.error("Failed to mark notification as read:", e);
    }
  }, [token]);

  const markAllRead = useCallback(async () => {
    if (!token) return;
    try {
      await apiFetch("/notifications/read-all", { method: "PUT", token });
      setNotifications((prev) =>
        prev.map((n) => ({ ...n, read_at: n.read_at || new Date().toISOString() }))
      );
      setUnreadCount(0);
    } catch (e) {
      console.error("Failed to mark all as read:", e);
    }
  }, [token]);

  useEffect(() => {
    fetchNotifications();
    fetchUnreadCount();

    // Poll every 30 seconds for new notifications
    const interval = setInterval(() => {
      fetchNotifications();
      fetchUnreadCount();
    }, 30000);

    return () => clearInterval(interval);
  }, [fetchNotifications, fetchUnreadCount]);

  return { notifications, unreadCount, loading, markAsRead, markAllRead, refetch: fetchNotifications };
}
