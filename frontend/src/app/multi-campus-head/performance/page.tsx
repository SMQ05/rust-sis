"use client";

import { useState, useEffect } from "react";
import { api, endpoints } from "@/lib/api/client";
import { BarChart3, TrendingUp, TrendingDown, Loader2, AlertCircle, GraduationCap, Users, BookOpen, CheckCircle2 } from "lucide-react";

interface CampusPerformance {
  campus_id: string;
  campus_name: string;
  enrollment: number;
  attendance_rate: number;
  pass_rate: number;
  staff_count: number;
  courses_offered: number;
}

interface PerformanceData {
  campuses: CampusPerformance[];
  avg_attendance: number;
  avg_pass_rate: number;
  total_enrollment: number;
}

export default function PerformancePage() {
  const [data, setData] = useState<PerformanceData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    api.get<PerformanceData>(endpoints.multiCampus.analytics.performance)
      .then(setData)
      .catch((err) => setError(err.message || "Failed to load performance data"))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return (
    <div className="flex items-center justify-center py-20">
      <Loader2 className="w-8 h-8 animate-spin text-indigo-600" />
    </div>
  );

  if (error) return (
    <div className="flex items-center gap-3 bg-red-50 border border-red-200 rounded-lg p-4">
      <AlertCircle className="w-5 h-5 text-red-600 shrink-0" />
      <div>
        <p className="text-sm font-medium text-red-800">Failed to load performance data</p>
        <p className="text-xs text-red-600">{error}</p>
      </div>
    </div>
  );

  const campuses = data?.campuses || [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Performance Analytics</h1>
        <p className="text-sm text-slate-500 mt-1">Academic performance metrics across all campuses</p>
      </div>

      {/* Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-lg border border-slate-200 p-5">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-indigo-50 rounded-lg flex items-center justify-center">
              <GraduationCap className="w-5 h-5 text-indigo-600" />
            </div>
            <div>
              <p className="text-xs text-slate-500">Total Enrollment</p>
              <p className="text-xl font-bold text-slate-900">{(data?.total_enrollment || 0).toLocaleString()}</p>
            </div>
          </div>
        </div>
        <div className="bg-white rounded-lg border border-slate-200 p-5">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-green-50 rounded-lg flex items-center justify-center">
              <CheckCircle2 className="w-5 h-5 text-green-600" />
            </div>
            <div>
              <p className="text-xs text-slate-500">Avg Attendance Rate</p>
              <p className="text-xl font-bold text-slate-900">{data?.avg_attendance?.toFixed(1) || "—"}%</p>
            </div>
          </div>
        </div>
        <div className="bg-white rounded-lg border border-slate-200 p-5">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-blue-50 rounded-lg flex items-center justify-center">
              <BookOpen className="w-5 h-5 text-blue-600" />
            </div>
            <div>
              <p className="text-xs text-slate-500">Avg Pass Rate</p>
              <p className="text-xl font-bold text-slate-900">{data?.avg_pass_rate?.toFixed(1) || "—"}%</p>
            </div>
          </div>
        </div>
      </div>

      {/* Campus breakdown */}
      <div className="bg-white rounded-lg border border-slate-200 overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100">
          <h2 className="font-semibold text-slate-900">Campus Performance Breakdown</h2>
        </div>
        {campuses.length === 0 ? (
          <div className="text-center py-12">
            <BarChart3 className="w-10 h-10 text-slate-300 mx-auto mb-2" />
            <p className="text-slate-500 text-sm">No performance data available</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50">
                  <th className="text-left px-6 py-3 font-medium text-slate-600">Campus</th>
                  <th className="text-left px-6 py-3 font-medium text-slate-600">Enrollment</th>
                  <th className="text-left px-6 py-3 font-medium text-slate-600">Attendance</th>
                  <th className="text-left px-6 py-3 font-medium text-slate-600">Pass Rate</th>
                  <th className="text-left px-6 py-3 font-medium text-slate-600">Staff</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {campuses.map((c) => (
                  <tr key={c.campus_id} className="hover:bg-slate-50">
                    <td className="px-6 py-3 font-medium text-slate-900">{c.campus_name}</td>
                    <td className="px-6 py-3 text-slate-600">{c.enrollment.toLocaleString()}</td>
                    <td className="px-6 py-3">
                      <div className="flex items-center gap-2">
                        <div className="flex-1 bg-slate-100 rounded-full h-1.5 w-20">
                          <div className="bg-green-500 h-1.5 rounded-full" style={{ width: `${c.attendance_rate}%` }} />
                        </div>
                        <span className={c.attendance_rate >= 80 ? "text-green-700" : "text-red-600"}>
                          {c.attendance_rate.toFixed(1)}%
                        </span>
                      </div>
                    </td>
                    <td className="px-6 py-3">
                      <div className="flex items-center gap-2">
                        <div className="flex-1 bg-slate-100 rounded-full h-1.5 w-20">
                          <div className="bg-blue-500 h-1.5 rounded-full" style={{ width: `${c.pass_rate}%` }} />
                        </div>
                        <span className={c.pass_rate >= 70 ? "text-blue-700" : "text-red-600"}>
                          {c.pass_rate.toFixed(1)}%
                        </span>
                      </div>
                    </td>
                    <td className="px-6 py-3 text-slate-600">{c.staff_count}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
