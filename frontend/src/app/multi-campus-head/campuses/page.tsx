"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { api, endpoints } from "@/lib/api/client";
import {
  Building2, Plus, Search, MoreHorizontal, Users, GraduationCap,
  CheckCircle2, XCircle, Loader2, AlertCircle, Eye, Edit, Crown,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

interface Campus {
  id: string;
  name: string;
  code: string;
  address?: string;
  city?: string;
  country?: string;
  status: "active" | "inactive" | "suspended";
  student_count?: number;
  staff_count?: number;
  owner_name?: string;
  owner_email?: string;
  created_at: string;
}

export default function CampusesPage() {
  const [campuses, setCampuses] = useState<Campus[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");

  useEffect(() => {
    fetchCampuses();
  }, []);

  const fetchCampuses = async () => {
    try {
      setLoading(true);
      const data = await api.get<Campus[]>(endpoints.multiCampus.campuses);
      setCampuses(Array.isArray(data) ? data : []);
    } catch (err: any) {
      setError(err.message || "Failed to load campuses");
    } finally {
      setLoading(false);
    }
  };

  const filtered = campuses.filter(
    (c) =>
      c.name.toLowerCase().includes(search.toLowerCase()) ||
      c.code.toLowerCase().includes(search.toLowerCase()) ||
      (c.city || "").toLowerCase().includes(search.toLowerCase())
  );

  const statusColors: Record<string, string> = {
    active: "bg-green-100 text-green-800",
    inactive: "bg-slate-100 text-slate-600",
    suspended: "bg-red-100 text-red-800",
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Campuses</h1>
          <p className="text-sm text-slate-500 mt-1">
            Manage all campuses in the network ({campuses.length} total)
          </p>
        </div>
        <Link href="/multi-campus-head/campuses/new">
          <Button className="bg-indigo-600 hover:bg-indigo-700">
            <Plus className="w-4 h-4 mr-2" />
            Add Campus
          </Button>
        </Link>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-lg border border-slate-200 p-4">
          <p className="text-sm text-slate-500">Total Campuses</p>
          <p className="text-2xl font-bold text-slate-900 mt-1">{campuses.length}</p>
        </div>
        <div className="bg-white rounded-lg border border-slate-200 p-4">
          <p className="text-sm text-slate-500">Active</p>
          <p className="text-2xl font-bold text-green-600 mt-1">
            {campuses.filter((c) => c.status === "active").length}
          </p>
        </div>
        <div className="bg-white rounded-lg border border-slate-200 p-4">
          <p className="text-sm text-slate-500">Total Students</p>
          <p className="text-2xl font-bold text-slate-900 mt-1">
            {campuses.reduce((sum, c) => sum + (c.student_count || 0), 0).toLocaleString()}
          </p>
        </div>
      </div>

      {/* Search */}
      <div className="bg-white rounded-lg border border-slate-200 p-4">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <Input
            placeholder="Search campuses by name, code or city..."
            className="pl-9"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      {/* Content */}
      {loading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="w-8 h-8 animate-spin text-indigo-600" />
        </div>
      ) : error ? (
        <div className="flex items-center gap-3 bg-red-50 border border-red-200 rounded-lg p-4">
          <AlertCircle className="w-5 h-5 text-red-600 shrink-0" />
          <div>
            <p className="text-sm font-medium text-red-800">Failed to load campuses</p>
            <p className="text-xs text-red-600 mt-0.5">{error}</p>
            <button onClick={fetchCampuses} className="text-xs text-red-700 underline mt-1">
              Retry
            </button>
          </div>
        </div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-16 bg-white rounded-lg border border-slate-200">
          <Building2 className="w-12 h-12 text-slate-300 mx-auto mb-3" />
          <p className="text-slate-600 font-medium">No campuses found</p>
          <p className="text-sm text-slate-400 mt-1">
            {search ? "Try a different search term" : "Add your first campus to get started"}
          </p>
          {!search && (
            <Link href="/multi-campus-head/campuses/new">
              <Button className="mt-4 bg-indigo-600 hover:bg-indigo-700" size="sm">
                <Plus className="w-4 h-4 mr-2" />
                Add Campus
              </Button>
            </Link>
          )}
        </div>
      ) : (
        <div className="bg-white rounded-lg border border-slate-200 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50">
                  <th className="text-left px-4 py-3 font-medium text-slate-600">Campus</th>
                  <th className="text-left px-4 py-3 font-medium text-slate-600">Owner</th>
                  <th className="text-left px-4 py-3 font-medium text-slate-600">Students</th>
                  <th className="text-left px-4 py-3 font-medium text-slate-600">Staff</th>
                  <th className="text-left px-4 py-3 font-medium text-slate-600">Status</th>
                  <th className="text-right px-4 py-3 font-medium text-slate-600">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((campus) => (
                  <tr key={campus.id} className="hover:bg-slate-50 transition-colors">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 bg-indigo-50 rounded-lg flex items-center justify-center shrink-0">
                          <Building2 className="w-5 h-5 text-indigo-600" />
                        </div>
                        <div>
                          <p className="font-medium text-slate-900">{campus.name}</p>
                          <p className="text-xs text-slate-500">
                            {campus.code}
                            {campus.city && ` · ${campus.city}`}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      {campus.owner_name ? (
                        <div className="flex items-center gap-2">
                          <Crown className="w-3.5 h-3.5 text-amber-500" />
                          <div>
                            <p className="text-sm text-slate-900">{campus.owner_name}</p>
                            <p className="text-xs text-slate-500">{campus.owner_email}</p>
                          </div>
                        </div>
                      ) : (
                        <span className="text-xs text-slate-400 italic">No owner assigned</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1.5">
                        <GraduationCap className="w-4 h-4 text-slate-400" />
                        <span>{(campus.student_count || 0).toLocaleString()}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1.5">
                        <Users className="w-4 h-4 text-slate-400" />
                        <span>{(campus.staff_count || 0).toLocaleString()}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium capitalize ${statusColors[campus.status] || "bg-slate-100 text-slate-600"}`}>
                        {campus.status === "active" ? (
                          <CheckCircle2 className="w-3 h-3 mr-1" />
                        ) : (
                          <XCircle className="w-3 h-3 mr-1" />
                        )}
                        {campus.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon" className="h-8 w-8">
                            <MoreHorizontal className="w-4 h-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem asChild>
                            <Link href={`/multi-campus-head/campuses/${campus.id}`}>
                              <Eye className="w-4 h-4 mr-2" />
                              View Details
                            </Link>
                          </DropdownMenuItem>
                          <DropdownMenuItem asChild>
                            <Link href={`/multi-campus-head/campuses/${campus.id}/edit`}>
                              <Edit className="w-4 h-4 mr-2" />
                              Edit Campus
                            </Link>
                          </DropdownMenuItem>
                          <DropdownMenuItem asChild>
                            <Link href={`/multi-campus-head/campuses/${campus.id}/owners`}>
                              <Crown className="w-4 h-4 mr-2" />
                              Manage Owners
                            </Link>
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
