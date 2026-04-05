"use client";

import React, { useState, useCallback, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import { api, endpoints } from "@/lib/api/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  CheckCircle2,
  XCircle,
  Clock,
  Shield,
  Users,
  Save,
  ArrowLeft,
  AlertTriangle,
} from "lucide-react";

type Status = "present" | "absent" | "late" | "excused";

interface Student {
  id: string;
  name: string;
  initials: string;
  status: Status;
}

interface ClassDetails {
  id: string;
  name: string;
  grade: string;
  section: string;
  subject: string;
  students: Student[];
}

const statusConfig: Record<Status, { bg: string; text: string; border: string; icon: React.ElementType; label: string }> = {
  present: { bg: "bg-emerald-50", text: "text-emerald-700", border: "border-emerald-300", icon: CheckCircle2, label: "Present" },
  absent: { bg: "bg-red-50", text: "text-red-700", border: "border-red-300", icon: XCircle, label: "Absent" },
  late: { bg: "bg-amber-50", text: "text-amber-700", border: "border-amber-300", icon: Clock, label: "Late" },
  excused: { bg: "bg-blue-50", text: "text-blue-700", border: "border-blue-300", icon: Shield, label: "Excused" },
};

const statusCycle: Status[] = ["present", "absent", "late", "excused"];

export default function AttendancePage() {
  const params = useParams();
  const router = useRouter();
  const classId = params.id as string;
  
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [students, setStudents] = useState<Student[]>([]);
  const [classDetails, setClassDetails] = useState<ClassDetails | null>(null);
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    fetchClassData();
  }, [classId]);

  const fetchClassData = async () => {
    try {
      setLoading(true);
      setError(null);
      
      // Fetch class details with students
      const response = await api.get<ClassDetails>(endpoints.teacher.students(classId));
      setClassDetails(response);
      
      // Initialize students with 'present' status by default
      if (response.students) {
        setStudents(response.students.map(s => ({ ...s, status: "present" })));
      }
    } catch (err) {
      console.error("Failed to fetch class data:", err);
      setError("Failed to load class data. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const toggleStatus = useCallback((id: string) => {
    setStudents((prev) =>
      prev.map((student) => {
        if (student.id !== id) return student;
        const idx = statusCycle.indexOf(student.status);
        return { ...student, status: statusCycle[(idx + 1) % statusCycle.length] };
      })
    );
  }, []);

  const markAllPresent = useCallback(() => {
    setStudents((prev) => prev.map((student) => ({ ...student, status: "present" as Status })));
  }, []);

  const handleSubmit = async () => {
    try {
      setSaving(true);
      
      const attendanceData = {
        classId,
        date: new Date().toISOString().split("T")[0],
        students: students.map(s => ({ studentId: s.id, status: s.status })),
      };
      
      await api.post("/teacher/attendance", attendanceData);
      setSubmitted(true);
    } catch (err) {
      console.error("Failed to submit attendance:", err);
      setError("Failed to submit attendance. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  const counts = students.reduce(
    (acc, s) => {
      acc[s.status]++;
      return acc;
    },
    { present: 0, absent: 0, late: 0, excused: 0 } as Record<Status, number>
  );

  if (loading) {
    return <AttendanceSkeleton />;
  }

  if (error) {
    return (
      <div className="p-6">
        <Alert variant="destructive">
          <AlertTriangle className="h-4 w-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
        <Button onClick={fetchClassData} className="mt-4">
          Retry
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={() => router.push("/teacher")}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div>
            <h1 className="text-xl font-bold text-gray-900">Attendance</h1>
            <p className="text-sm text-gray-500">
              {classDetails?.name || "Class"} • {new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}
            </p>
          </div>
        </div>
        <div className="flex gap-2">
          <Button
            variant="outline"
            onClick={markAllPresent}
            className="rounded-xl text-sm"
          >
            <CheckCircle2 className="mr-1.5 h-4 w-4" />
            Mark All Present
          </Button>
          <Button
            onClick={handleSubmit}
            disabled={submitted || saving}
            className="rounded-xl bg-emerald-600 text-white hover:bg-emerald-700 text-sm"
          >
            <Save className="mr-1.5 h-4 w-4" />
            {saving ? "Saving..." : submitted ? "Submitted ✓" : "Submit Attendance"}
          </Button>
        </div>
      </div>

      {submitted && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-700">
          ✓ Attendance submitted successfully
        </div>
      )}

      {/* Legend */}
      <div className="flex flex-wrap gap-3">
        {statusCycle.map((s) => {
          const cfg = statusConfig[s];
          return (
            <span key={s} className="flex items-center gap-1.5 text-xs font-medium text-gray-600">
              <cfg.icon className={`h-3.5 w-3.5 ${cfg.text}`} />
              {cfg.label} — click to cycle
            </span>
          );
        })}
      </div>

      {/* Seating Chart */}
      <Card className="border-0 shadow-sm">
        <CardHeader className="pb-2">
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4 text-emerald-600" />
            <CardTitle className="text-base font-semibold text-gray-900">Seating Chart</CardTitle>
            <Badge variant="secondary">{students.length} students</Badge>
          </div>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-4 gap-3 sm:grid-cols-6">
            {students.map((student) => {
              const cfg = statusConfig[student.status];
              return (
                <button
                  key={student.id}
                  onClick={() => toggleStatus(student.id)}
                  className={`flex flex-col items-center gap-1 rounded-xl border-2 p-3 transition-all hover:shadow-md ${cfg.bg} ${cfg.border}`}
                >
                  <div className={`flex h-10 w-10 items-center justify-center rounded-full text-sm font-bold ${cfg.bg} ${cfg.text}`}>
                    {student.initials}
                  </div>
                  <span className={`text-xs font-medium leading-tight text-center ${cfg.text}`}>
                    {student.name.split(" ")[0]}
                  </span>
                  <cfg.icon className={`h-3.5 w-3.5 ${cfg.text}`} />
                </button>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* Summary Bar */}
      <div className="flex items-center justify-center gap-6 rounded-xl bg-white p-4 shadow-sm">
        {statusCycle.map((s) => {
          const cfg = statusConfig[s];
          return (
            <div key={s} className="flex items-center gap-2">
              <Badge className={`${cfg.bg} ${cfg.text} border-0 font-bold text-lg px-3`}>
                {counts[s]}
              </Badge>
              <span className="text-sm text-gray-600">{cfg.label}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function AttendanceSkeleton() {
  return (
    <div className="space-y-4 p-6">
      <div className="flex items-center justify-between">
        <div>
          <Skeleton className="h-8 w-48 mb-2" />
          <Skeleton className="h-4 w-32" />
        </div>
        <div className="flex gap-2">
          <Skeleton className="h-10 w-32" />
          <Skeleton className="h-10 w-36" />
        </div>
      </div>
      <Skeleton className="h-96" />
    </div>
  );
}
