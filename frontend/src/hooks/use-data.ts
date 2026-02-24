"use client";

import { useQuery } from "@tanstack/react-query";
import { useAuthStore } from "@/stores/auth";
import { apiFetch } from "@/lib/api";
import type { Student, Course, AttendanceRecord, AttendanceSummary } from "@/types";

export function useStudents() {
  const token = useAuthStore((s) => s.token);
  return useQuery<{ data: Student[]; total: number }>({
    queryKey: ["students"],
    queryFn: () => apiFetch("/students", { token: token || undefined }),
    enabled: !!token,
  });
}

export function useCourses() {
  const token = useAuthStore((s) => s.token);
  return useQuery<Course[]>({
    queryKey: ["courses"],
    queryFn: () => apiFetch("/courses", { token: token || undefined }),
    enabled: !!token,
  });
}

export function useAttendance(date?: string) {
  const token = useAuthStore((s) => s.token);
  const params = date ? `?date=${date}` : "";
  return useQuery<AttendanceRecord[]>({
    queryKey: ["attendance", date],
    queryFn: () => apiFetch(`/attendance${params}`, { token: token || undefined }),
    enabled: !!token,
  });
}

export function useAttendanceSummary(date?: string) {
  const token = useAuthStore((s) => s.token);
  const params = date ? `?date=${date}` : "";
  return useQuery<AttendanceSummary>({
    queryKey: ["attendance-summary", date],
    queryFn: () => apiFetch(`/attendance/summary${params}`, { token: token || undefined }),
    enabled: !!token,
  });
}
