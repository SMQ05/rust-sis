"use client";

import { useState, useEffect } from "react";
import { api, endpoints } from "@/lib/api/client";
import { GraduationCap, Loader2, AlertCircle } from "lucide-react";

interface CampusStudents {
  campus_id: string;
  campus_name: string;
  total_students: number;
  enrolled: number;
  graduated: number;
  dropped_out: number;
  retention_rate: number;
}

interface StudentData {
  campuses: CampusStudents[];
  total_students: number;
  total_enrolled: number;
  avg_retention_rate: number;
}

export default function StudentsPage() {
  const [data, setData] = useState<StudentData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    api.get<StudentData>(endpoints.multiCampus.studentInsights)
      .then(setData)
      .catch((err) => setError(err.message || "Failed to load student data"))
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
        <p className="text-sm font-medium text-red-800">Failed to load student data</p>
        <p className="text-xs text-red-600">{error}</p>
      </div>
    </div>
  );

  const campuses = data?.campuses || [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Student Insights</h1>
        <p className="text-sm text-slate-500 mt-1">Enrollment and retention metrics across all campuses</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-lg border border-slate-200 p-5">
          <p className="text-xs text-slate-500">Total Students</p>
          <p className="text-2xl font-bold text-slate-900 mt-1">{(data?.total_students || 0).toLocaleString()}</p>
        </div>
        <div className="bg-white rounded-lg border border-slate-200 p-5">
          <p className="text-xs text-slate-500">Currently Enrolled</p>
          <p className="text-2xl font-bold text-slate-900 mt-1">{(data?.total_enrolled || 0).toLocaleString()}</p>
        </div>
        <div className="bg-white rounded-lg border border-slate-200 p-5">
          <p className="text-xs text-slate-500">Avg Retention Rate</p>
          <p className="text-2xl font-bold text-slate-900 mt-1">{data?.avg_retention_rate?.toFixed(1) || "—"}%</p>
        </div>
      </div>

      <div className="bg-white rounded-lg border border-slate-200 overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100">
          <h2 className="font-semibold text-slate-900">By Campus</h2>
        </div>
        {campuses.length === 0 ? (
          <div className="text-center py-12">
            <GraduationCap className="w-10 h-10 text-slate-300 mx-auto mb-2" />
            <p className="text-slate-500 text-sm">No student data available</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50">
                  <th className="text-left px-6 py-3 font-medium text-slate-600">Campus</th>
                  <th className="text-left px-6 py-3 font-medium text-slate-600">Total</th>
                  <th className="text-left px-6 py-3 font-medium text-slate-600">Enrolled</th>
                  <th className="text-left px-6 py-3 font-medium text-slate-600">Graduated</th>
                  <th className="text-left px-6 py-3 font-medium text-slate-600">Dropped Out</th>
                  <th className="text-left px-6 py-3 font-medium text-slate-600">Retention</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {campuses.map((c) => (
                  <tr key={c.campus_id} className="hover:bg-slate-50">
                    <td className="px-6 py-3 font-medium text-slate-900">{c.campus_name}</td>
                    <td className="px-6 py-3">{c.total_students.toLocaleString()}</td>
                    <td className="px-6 py-3 text-blue-700">{c.enrolled.toLocaleString()}</td>
                    <td className="px-6 py-3 text-green-700">{c.graduated.toLocaleString()}</td>
                    <td className="px-6 py-3 text-red-600">{c.dropped_out.toLocaleString()}</td>
                    <td className="px-6 py-3">
                      <span className={c.retention_rate >= 85 ? "text-green-700 font-medium" : "text-amber-600 font-medium"}>
                        {c.retention_rate.toFixed(1)}%
                      </span>
                    </td>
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
