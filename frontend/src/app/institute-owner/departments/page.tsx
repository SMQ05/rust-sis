"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Building2, Plus, Search, Users, Loader2, AlertCircle } from "lucide-react";
import { departmentsApi } from "@/lib/api";

interface Department {
  id: string;
  name: string;
  code: string;
  description: string;
  staffCount: number;
  isActive: boolean;
}

export default function DepartmentsPage() {
  const [departments, setDepartments] = useState<Department[]>([]);
  const [filteredDepartments, setFilteredDepartments] = useState<Department[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchDepartments();
  }, []);

  useEffect(() => {
    let filtered = departments;
    if (searchQuery) {
      filtered = filtered.filter(
        (dept) =>
          dept.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
          dept.code?.toLowerCase().includes(searchQuery.toLowerCase()) ||
          dept.description?.toLowerCase().includes(searchQuery.toLowerCase())
      );
    }
    setFilteredDepartments(filtered);
  }, [departments, searchQuery]);

  const fetchDepartments = async () => {
    try {
      setLoading(true);
      setError(null);
      const response = await departmentsApi.getAll();
      // Normalize backend snake_case fields to frontend camelCase
      const normalized: Department[] = (response || []).map((d: any) => ({
        id: d.id,
        name: d.name,
        code: d.code || "",
        description: d.description || "",
        staffCount: d.staffCount ?? d.staff_count ?? 0,
        isActive: d.isActive ?? d.is_active ?? true,
      }));
      setDepartments(normalized);
      setFilteredDepartments(normalized);
    } catch (err) {
      console.error("Failed to fetch departments:", err);
      setError("Failed to load departments. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Departments</h1>
          <p className="text-slate-500">Manage school departments and their heads</p>
        </div>
        <Link href="/institute-owner/departments/create">
          <Button className="flex items-center gap-2">
            <Plus className="w-4 h-4" />
            Add Department
          </Button>
        </Link>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertCircle className="w-4 h-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Building2 className="w-5 h-5" />
            All Departments
          </CardTitle>
          <CardDescription>View and manage all school departments</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <Input
              placeholder="Search departments..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9"
            />
          </div>

          {filteredDepartments.length === 0 ? (
            <div className="text-center py-8">
              <Building2 className="w-12 h-12 text-slate-300 mx-auto mb-3" />
              <p className="text-slate-600 font-medium">No departments found</p>
              <p className="text-sm text-slate-500">Create your first department to get started</p>
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {filteredDepartments.map((dept) => (
                <Card key={dept.id} className="hover:shadow-md transition-shadow">
                  <CardContent className="p-4">
                    <div className="flex items-start justify-between">
                      <div>
                        <h3 className="font-medium text-slate-900">{dept.name}</h3>
                        <p className="text-sm text-slate-500">{dept.code}</p>
                      </div>
                      <Badge variant={dept.isActive ? "default" : "secondary"}>
                        {dept.isActive ? "Active" : "Inactive"}
                      </Badge>
                    </div>
                    <p className="text-sm text-slate-600 mt-2 line-clamp-2">{dept.description}</p>
                    <div className="flex items-center gap-2 mt-3 text-sm text-slate-500">
                      <Users className="w-4 h-4" />
                      {dept.staffCount || 0} staff members
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
