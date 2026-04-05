"use client";

import { useState, useEffect } from "react";
import { api, endpoints } from "@/lib/api/client";
import { Users, Loader2, AlertCircle, Building2 } from "lucide-react";

interface CampusStaff {
  campus_id: string;
  campus_name: string;
  total_staff: number;
  teachers: number;
  admin_staff: number;
  support_staff: number;
  active: number;
  inactive: number;
  student_to_teacher_ratio?: number;
}

interface StaffData {
  campuses: CampusStaff[];
  total_staff: number;
  total_teachers: number;
  total_admin: number;
}

export default function StaffOverviewPage() {
  const [data, setData] = useState<StaffData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    api.get<StaffData>(endpoints.multiCampus.staffOverview)
      .then(setData)
      .catch((err) => setError(err.message || "Failed to load staff data"))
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
        <p className="text-sm font-medium text-red-800">Failed to load staff data</p>
        <p className="text-xs text-red-600">{error}</p>
      </div>
    </div>
  );

  const campuses = data?.campuses || [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Staff Overview</h1>
        <p className="text-sm text-slate-500 mt-1">Network-wide staff distribution</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-lg border border-slate-200 p-5">
          <p className="text-xs text-slate-500">Total Staff</p>
          <p className="text-2xl font-bold text-slate-900 mt-1">{(data?.total_staff || 0).toLocaleString()}</p>
        </div>
        <div className="bg-white rounded-lg border border-slate-200 p-5">
          <p className="text-xs text-slate-500">Total Teachers</p>
          <p className="text-2xl font-bold text-slate-900 mt-1">{(data?.total_teachers || 0).toLocaleString()}</p>
        </div>
        <div className="bg-white rounded-lg border border-slate-200 p-5">
          <p className="text-xs text-slate-500">Admin Staff</p>
          <p className="text-2xl font-bold text-slate-900 mt-1">{(data?.total_admin || 0).toLocaleString()}</p>
        </div>
      </div>

      <div className="bg-white rounded-lg border border-slate-200 overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100">
          <h2 className="font-semibold text-slate-900">By Campus</h2>
        </div>
        {campuses.length === 0 ? (
          <div className="text-center py-12">
            <Users className="w-10 h-10 text-slate-300 mx-auto mb-2" />
            <p className="text-slate-500 text-sm">No staff data available</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50">
                  <th className="text-left px-6 py-3 font-medium text-slate-600">Campus</th>
                  <th className="text-left px-6 py-3 font-medium text-slate-600">Total</th>
                  <th className="text-left px-6 py-3 font-medium text-slate-600">Teachers</th>
                  <th className="text-left px-6 py-3 font-medium text-slate-600">Admin</th>
                  <th className="text-left px-6 py-3 font-medium text-slate-600">Support</th>
                  <th className="text-left px-6 py-3 font-medium text-slate-600">Active</th>
                  <th className="text-left px-6 py-3 font-medium text-slate-600">S:T Ratio</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {campuses.map((c) => (
                  <tr key={c.campus_id} className="hover:bg-slate-50">
                    <td className="px-6 py-3 font-medium text-slate-900">{c.campus_name}</td>
                    <td className="px-6 py-3">{c.total_staff}</td>
                    <td className="px-6 py-3">{c.teachers}</td>
                    <td className="px-6 py-3">{c.admin_staff}</td>
                    <td className="px-6 py-3">{c.support_staff}</td>
                    <td className="px-6 py-3 text-green-700">{c.active}</td>
                    <td className="px-6 py-3 text-slate-500">
                      {c.student_to_teacher_ratio ? `${c.student_to_teacher_ratio.toFixed(1)}:1` : "—"}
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
