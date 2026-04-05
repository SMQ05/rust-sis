"use client";

import React, { useState, useCallback, useEffect } from "react";
import { api, endpoints } from "@/lib/api/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from "@/components/ui/table";
import { Download, BookOpen, Save, AlertTriangle } from "lucide-react";

interface StudentGrade {
  id: string;
  name: string;
  scores: Record<string, number | null>;
}

interface Assignment {
  id: string;
  name: string;
  totalMarks: number;
  weightage: number;
}

interface Class {
  id: string;
  name: string;
  grade: string;
  section: string;
  subject: string;
}

function getGrade(score: number): string {
  if (score >= 90) return "A";
  if (score >= 80) return "B";
  if (score >= 70) return "C";
  if (score >= 60) return "D";
  return "F";
}

function getGradeColor(score: number): string {
  if (score >= 90) return "bg-emerald-50 text-emerald-700";
  if (score >= 80) return "bg-blue-50 text-blue-700";
  if (score >= 70) return "bg-amber-50 text-amber-700";
  return "bg-red-50 text-red-700";
}

function calcAverage(scores: Record<string, number | null>): number | null {
  const vals = Object.values(scores).filter((v): v is number => v !== null);
  if (vals.length === 0) return null;
  return Math.round(vals.reduce((a, b) => a + b, 0) / vals.length);
}

export default function GradebookPage() {
  const [classes, setClasses] = useState<Class[]>([]);
  const [selectedClass, setSelectedClass] = useState<string>("");
  const [students, setStudents] = useState<StudentGrade[]>([]);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [editingCell, setEditingCell] = useState<{ studentId: string; assignment: string } | null>(null);
  const [editValue, setEditValue] = useState("");

  useEffect(() => {
    fetchClasses();
  }, []);

  useEffect(() => {
    if (selectedClass) {
      fetchGradebookData(selectedClass);
    }
  }, [selectedClass]);

  const fetchClasses = async () => {
    try {
      const data = await api.get<Class[]>(endpoints.teacher.classes);
      setClasses(data);
      if (data.length > 0) {
        setSelectedClass(data[0].id);
      }
    } catch (err) {
      console.error("Failed to fetch classes:", err);
      setError("Failed to load classes.");
    } finally {
      setLoading(false);
    }
  };

  const fetchGradebookData = async (classId: string) => {
    try {
      setLoading(true);
      setError(null);
      
      // Fetch gradebook data for the selected class
      const data = await api.get<{
        students: StudentGrade[];
        assignments: Assignment[];
      }>(`/teacher/classes/${classId}/gradebook`);
      
      setStudents(data.students);
      setAssignments(data.assignments);
    } catch (err) {
      console.error("Failed to fetch gradebook:", err);
      setError("Failed to load gradebook data.");
    } finally {
      setLoading(false);
    }
  };

  const startEdit = useCallback((studentId: string, assignment: string, current: number | null) => {
    setEditingCell({ studentId, assignment });
    setEditValue(current !== null ? String(current) : "");
  }, []);

  const commitEdit = useCallback(() => {
    if (!editingCell) return;
    const numVal = editValue === "" ? null : Math.min(100, Math.max(0, parseInt(editValue, 10)));
    setStudents((prev) =>
      prev.map((s) => {
        if (s.id !== editingCell.studentId) return s;
        return { ...s, scores: { ...s.scores, [editingCell.assignment]: isNaN(numVal as number) ? null : numVal } };
      })
    );
    setEditingCell(null);
  }, [editingCell, editValue]);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === "Enter") commitEdit();
      if (e.key === "Escape") setEditingCell(null);
    },
    [commitEdit]
  );

  const handleSave = async () => {
    if (!selectedClass) return;
    
    try {
      setSaving(true);
      await api.post(`/teacher/classes/${selectedClass}/grades`, {
        students: students.map(s => ({
          studentId: s.id,
          scores: s.scores,
        })),
      });
    } catch (err) {
      console.error("Failed to save grades:", err);
      setError("Failed to save grades. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  const handleExport = () => {
    const assignmentNames = assignments.map(a => a.name);
    const header = ["Student", ...assignmentNames, "Average"].join(",");
    const rows = students.map((s) => {
      const avg = calcAverage(s.scores);
      return [s.name, ...assignmentNames.map((a) => s.scores[a] ?? ""), avg ?? ""].join(",");
    });
    const csv = [header, ...rows].join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `gradebook_${selectedClass}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Class averages per assignment
  const classAverages: Record<string, number | null> = {};
  for (const a of assignments) {
    const vals = students.map((s) => s.scores[a.name]).filter((v): v is number => v !== null);
    classAverages[a.name] = vals.length ? Math.round(vals.reduce((x, y) => x + y, 0) / vals.length) : null;
  }
  const overallClassAvg = (() => {
    const avgs = students.map((s) => calcAverage(s.scores)).filter((v): v is number => v !== null);
    return avgs.length ? Math.round(avgs.reduce((a, b) => a + b, 0) / avgs.length) : null;
  })();

  const selectedClassInfo = classes.find(c => c.id === selectedClass);

  if (loading && classes.length === 0) {
    return <GradebookSkeleton />;
  }

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <BookOpen className="h-5 w-5 text-emerald-600" />
            <h1 className="text-xl font-bold text-gray-900">Gradebook</h1>
          </div>
          <p className="text-sm text-gray-500">
            {selectedClassInfo ? `${selectedClassInfo.name} • ${selectedClassInfo.subject}` : "Select a class to view gradebook"}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Select value={selectedClass} onValueChange={setSelectedClass}>
            <SelectTrigger className="w-[200px]">
              <SelectValue placeholder="Select class" />
            </SelectTrigger>
            <SelectContent>
              {classes.map((cls) => (
                <SelectItem key={cls.id} value={cls.id}>
                  {cls.name} - {cls.subject}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button onClick={handleSave} disabled={saving || !selectedClass} className="rounded-xl text-sm">
            <Save className="mr-1.5 h-4 w-4" />
            {saving ? "Saving..." : "Save"}
          </Button>
          <Button onClick={handleExport} variant="outline" className="rounded-xl text-sm" disabled={!selectedClass}>
            <Download className="mr-1.5 h-4 w-4" />
            Export CSV
          </Button>
        </div>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertTriangle className="h-4 w-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {loading ? (
        <GradebookSkeleton />
      ) : !selectedClass ? (
        <Card className="border-0 shadow-sm p-8 text-center">
          <p className="text-gray-500">Please select a class to view the gradebook</p>
        </Card>
      ) : assignments.length === 0 ? (
        <Card className="border-0 shadow-sm p-8 text-center">
          <p className="text-gray-500">No assignments found for this class</p>
        </Card>
      ) : (
        /* Gradebook Table */
        <Card className="border-0 shadow-sm">
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow className="bg-gray-50">
                  <TableHead className="font-semibold text-gray-900 min-w-[160px]">Student</TableHead>
                  {assignments.map((a) => (
                    <TableHead key={a.id} className="font-semibold text-gray-900 text-center min-w-[100px]">
                      {a.name}
                      <span className="block text-xs font-normal text-gray-500">/{a.totalMarks}</span>
                    </TableHead>
                  ))}
                  <TableHead className="font-semibold text-gray-900 text-center min-w-[90px]">Average</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {students.map((student) => {
                  const avg = calcAverage(student.scores);
                  return (
                    <TableRow key={student.id} className="hover:bg-gray-50/50">
                      <TableCell className="font-medium text-gray-900">{student.name}</TableCell>
                      {assignments.map((a) => {
                        const score = student.scores[a.name];
                        const isEditing = editingCell?.studentId === student.id && editingCell?.assignment === a.name;
                        return (
                          <TableCell key={a.id} className="text-center p-1">
                            {isEditing ? (
                              <input
                                type="number"
                                min={0}
                                max={a.totalMarks}
                                value={editValue}
                                onChange={(e) => setEditValue(e.target.value)}
                                onBlur={commitEdit}
                                onKeyDown={handleKeyDown}
                                autoFocus
                                className="w-16 rounded-lg border border-emerald-300 bg-white px-2 py-1 text-center text-sm font-medium focus:outline-none focus:ring-2 focus:ring-emerald-500"
                              />
                            ) : (
                              <button
                                onClick={() => startEdit(student.id, a.name, score)}
                                className={`inline-flex min-w-[48px] items-center justify-center rounded-lg px-2 py-1 text-sm font-medium transition-colors ${
                                  score !== null
                                    ? getGradeColor((score / a.totalMarks) * 100)
                                    : "bg-gray-100 text-gray-400"
                                } hover:ring-2 hover:ring-emerald-300`}
                              >
                                {score !== null ? score : "—"}
                              </button>
                            )}
                          </TableCell>
                        );
                      })}
                      <TableCell className="text-center">
                        {avg !== null ? (
                          <Badge className={`${getGradeColor(avg)} border-0 font-bold`}>
                            {avg} ({getGrade(avg)})
                          </Badge>
                        ) : (
                          <span className="text-sm text-gray-400">—</span>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })}
                {/* Class Average Row */}
                <TableRow className="bg-emerald-50/50 border-t-2 border-emerald-200">
                  <TableCell className="font-bold text-emerald-700">Class Average</TableCell>
                  {assignments.map((a) => (
                    <TableCell key={a.id} className="text-center">
                      <span className="text-sm font-bold text-emerald-700">
                        {classAverages[a.name] !== null ? classAverages[a.name] : "—"}
                      </span>
                    </TableCell>
                  ))}
                  <TableCell className="text-center">
                    {overallClassAvg !== null ? (
                      <Badge className="bg-emerald-100 text-emerald-700 border-0 font-bold">
                        {overallClassAvg} ({getGrade(overallClassAvg)})
                      </Badge>
                    ) : (
                      <span className="text-sm text-gray-400">—</span>
                    )}
                  </TableCell>
                </TableRow>
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

function GradebookSkeleton() {
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-10 w-32" />
      </div>
      <Skeleton className="h-96" />
    </div>
  );
}
