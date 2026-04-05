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

// ============================================================
// Module-specific hooks for all role dashboards
// ============================================================

export function useGrades() {
  const token = useAuthStore((s) => s.token);
  return useQuery({
    queryKey: ["grades"],
    queryFn: () => apiFetch("/grades", { token: token || undefined }),
    enabled: !!token,
  });
}

export function useInvoices() {
  const token = useAuthStore((s) => s.token);
  return useQuery({
    queryKey: ["invoices"],
    queryFn: () => apiFetch("/invoices", { token: token || undefined }),
    enabled: !!token,
  });
}

export function usePayments() {
  const token = useAuthStore((s) => s.token);
  return useQuery({
    queryKey: ["payments"],
    queryFn: () => apiFetch("/payments", { token: token || undefined }),
    enabled: !!token,
  });
}

export function useHealthRecords() {
  const token = useAuthStore((s) => s.token);
  return useQuery({
    queryKey: ["health-records"],
    queryFn: () => apiFetch("/health-records", { token: token || undefined }),
    enabled: !!token,
  });
}

export function useLibraryBooks() {
  const token = useAuthStore((s) => s.token);
  return useQuery({
    queryKey: ["library-books"],
    queryFn: () => apiFetch("/library/books", { token: token || undefined }),
    enabled: !!token,
  });
}

export function useLibraryCheckouts() {
  const token = useAuthStore((s) => s.token);
  return useQuery({
    queryKey: ["library-checkouts"],
    queryFn: () => apiFetch("/library/checkouts", { token: token || undefined }),
    enabled: !!token,
  });
}

export function useNotifications() {
  const token = useAuthStore((s) => s.token);
  return useQuery({
    queryKey: ["notifications"],
    queryFn: () => apiFetch("/notifications", { token: token || undefined }),
    enabled: !!token,
  });
}

export function useAdmissionsApplications() {
  const token = useAuthStore((s) => s.token);
  return useQuery({
    queryKey: ["admissions-applications"],
    queryFn: () => apiFetch("/admissions/applications", { token: token || undefined }),
    enabled: !!token,
  });
}

export function useAdmissionsStats() {
  const token = useAuthStore((s) => s.token);
  return useQuery({
    queryKey: ["admissions-stats"],
    queryFn: () => apiFetch("/admissions/stats", { token: token || undefined }),
    enabled: !!token,
  });
}

export function useRegistrarSchedule() {
  const token = useAuthStore((s) => s.token);
  return useQuery({
    queryKey: ["registrar-schedule"],
    queryFn: () => apiFetch("/registrar/schedule", { token: token || undefined }),
    enabled: !!token,
  });
}

export function useTranscripts() {
  const token = useAuthStore((s) => s.token);
  return useQuery({
    queryKey: ["transcripts"],
    queryFn: () => apiFetch("/registrar/transcripts", { token: token || undefined }),
    enabled: !!token,
  });
}

export function useGraduationTracking() {
  const token = useAuthStore((s) => s.token);
  return useQuery({
    queryKey: ["graduation-tracking"],
    queryFn: () => apiFetch("/registrar/graduation-tracking", { token: token || undefined }),
    enabled: !!token,
  });
}

export function useTransportRoutes() {
  const token = useAuthStore((s) => s.token);
  return useQuery({
    queryKey: ["transport-routes"],
    queryFn: () => apiFetch("/transport/routes", { token: token || undefined }),
    enabled: !!token,
  });
}

export function useTransportStats() {
  const token = useAuthStore((s) => s.token);
  return useQuery({
    queryKey: ["transport-stats"],
    queryFn: () => apiFetch("/transport/stats", { token: token || undefined }),
    enabled: !!token,
  });
}

export function useTransportMaintenance() {
  const token = useAuthStore((s) => s.token);
  return useQuery({
    queryKey: ["transport-maintenance"],
    queryFn: () => apiFetch("/transport/maintenance", { token: token || undefined }),
    enabled: !!token,
  });
}

export function useCounselorSessions() {
  const token = useAuthStore((s) => s.token);
  return useQuery({
    queryKey: ["counselor-sessions"],
    queryFn: () => apiFetch("/counselor/sessions", { token: token || undefined }),
    enabled: !!token,
  });
}

export function useCounselorIncidents() {
  const token = useAuthStore((s) => s.token);
  return useQuery({
    queryKey: ["counselor-incidents"],
    queryFn: () => apiFetch("/counselor/incidents", { token: token || undefined }),
    enabled: !!token,
  });
}

export function useCounselorStats() {
  const token = useAuthStore((s) => s.token);
  return useQuery({
    queryKey: ["counselor-stats"],
    queryFn: () => apiFetch("/counselor/stats", { token: token || undefined }),
    enabled: !!token,
  });
}

export function useEmployees() {
  const token = useAuthStore((s) => s.token);
  return useQuery({
    queryKey: ["employees"],
    queryFn: () => apiFetch("/hr/employees", { token: token || undefined }),
    enabled: !!token,
  });
}

export function useLeaveRequests() {
  const token = useAuthStore((s) => s.token);
  return useQuery({
    queryKey: ["leave-requests"],
    queryFn: () => apiFetch("/hr/leave-requests", { token: token || undefined }),
    enabled: !!token,
  });
}

export function usePayrollSummary() {
  const token = useAuthStore((s) => s.token);
  return useQuery({
    queryKey: ["payroll-summary"],
    queryFn: () => apiFetch("/hr/payroll", { token: token || undefined }),
    enabled: !!token,
  });
}

export function useHRStats() {
  const token = useAuthStore((s) => s.token);
  return useQuery({
    queryKey: ["hr-stats"],
    queryFn: () => apiFetch("/hr/stats", { token: token || undefined }),
    enabled: !!token,
  });
}

export function useCafeteriaMenu() {
  const token = useAuthStore((s) => s.token);
  return useQuery({
    queryKey: ["cafeteria-menu"],
    queryFn: () => apiFetch("/cafeteria/menu", { token: token || undefined }),
    enabled: !!token,
  });
}

export function useCafeteriaOrders() {
  const token = useAuthStore((s) => s.token);
  return useQuery({
    queryKey: ["cafeteria-orders"],
    queryFn: () => apiFetch("/cafeteria/orders", { token: token || undefined }),
    enabled: !!token,
  });
}

export function useMealPlans() {
  const token = useAuthStore((s) => s.token);
  return useQuery({
    queryKey: ["meal-plans"],
    queryFn: () => apiFetch("/cafeteria/meal-plans", { token: token || undefined }),
    enabled: !!token,
  });
}

export function useCafeteriaStats() {
  const token = useAuthStore((s) => s.token);
  return useQuery({
    queryKey: ["cafeteria-stats"],
    queryFn: () => apiFetch("/cafeteria/stats", { token: token || undefined }),
    enabled: !!token,
  });
}

export function useAuditLogs() {
  const token = useAuthStore((s) => s.token);
  return useQuery({
    queryKey: ["audit-logs"],
    queryFn: () => apiFetch("/audit/logs", { token: token || undefined }),
    enabled: !!token,
  });
}

export function useRoles() {
  const token = useAuthStore((s) => s.token);
  return useQuery({
    queryKey: ["roles"],
    queryFn: () => apiFetch("/roles", { token: token || undefined }),
    enabled: !!token,
  });
}

export function usePermissionMatrix() {
  const token = useAuthStore((s) => s.token);
  return useQuery({
    queryKey: ["permissions"],
    queryFn: () => apiFetch("/roles/permissions", { token: token || undefined }),
    enabled: !!token,
  });
}
