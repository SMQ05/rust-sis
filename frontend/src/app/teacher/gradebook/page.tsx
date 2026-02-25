"use client";

import React, { useState, useCallback } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from "@/components/ui/table";
import { Download, BookOpen } from "lucide-react";

interface StudentRow {
  id: string;
  name: string;
  scores: Record<string, number | null>;
}

const assignments = ["Assignment 1", "Assignment 2", "Quiz 1", "Midterm"];

const initialStudents: StudentRow[] = [
  { id: "s1", name: "Alice Johnson", scores: { "Assignment 1": 92, "Assignment 2": 88, "Quiz 1": 95, "Midterm": 90 } },
  { id: "s2", name: "Bob Smith", scores: { "Assignment 1": 78, "Assignment 2": 82, "Quiz 1": 70, "Midterm": 75 } },
  { id: "s3", name: "Carol Davis", scores: { "Assignment 1": 95, "Assignment 2": 97, "Quiz 1": 98, "Midterm": 96 } },
  { id: "s4", name: "Dan Wilson", scores: { "Assignment 1": 65, "Assignment 2": 60, "Quiz 1": 58, "Midterm": 62 } },
  { id: "s5", name: "Emma Brown", scores: { "Assignment 1": 88, "Assignment 2": 85, "Quiz 1": 90, "Midterm": 87 } },
  { id: "s6", name: "Frank Lee", scores: { "Assignment 1": 72, "Assignment 2": 76, "Quiz 1": 80, "Midterm": 74 } },
  { id: "s7", name: "Grace Kim", scores: { "Assignment 1": 98, "Assignment 2": 95, "Quiz 1": 100, "Midterm": 97 } },
  { id: "s8", name: "Henry Chen", scores: { "Assignment 1": 84, "Assignment 2": 80, "Quiz 1": 82, "Midterm": 83 } },
  { id: "s9", name: "Iris Patel", scores: { "Assignment 1": 90, "Assignment 2": 92, "Quiz 1": 88, "Midterm": 91 } },
  { id: "s10", name: "Jack Taylor", scores: { "Assignment 1": 55, "Assignment 2": null, "Quiz 1": 62, "Midterm": 58 } },
];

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
  const [students, setStudents] = useState<StudentRow[]>(initialStudents);
  const [editingCell, setEditingCell] = useState<{ studentId: string; assignment: string } | null>(null);
  const [editValue, setEditValue] = useState("");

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

  // Class averages per assignment
  const classAverages: Record<string, number | null> = {};
  for (const a of assignments) {
    const vals = students.map((s) => s.scores[a]).filter((v): v is number => v !== null);
    classAverages[a] = vals.length ? Math.round(vals.reduce((x, y) => x + y, 0) / vals.length) : null;
  }
  const overallClassAvg = (() => {
    const avgs = students.map((s) => calcAverage(s.scores)).filter((v): v is number => v !== null);
    return avgs.length ? Math.round(avgs.reduce((a, b) => a + b, 0) / avgs.length) : null;
  })();

  const handleExport = () => {
    const header = ["Student", ...assignments, "Average"].join(",");
    const rows = students.map((s) => {
      const avg = calcAverage(s.scores);
      return [s.name, ...assignments.map((a) => s.scores[a] ?? ""), avg ?? ""].join(",");
    });
    const csv = [header, ...rows].join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "gradebook.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <BookOpen className="h-5 w-5 text-emerald-600" />
            <h1 className="text-xl font-bold text-gray-900">Gradebook</h1>
          </div>
          <p className="text-sm text-gray-500">Grade 10-A Science • Click any cell to edit</p>
        </div>
        <Button onClick={handleExport} variant="outline" className="rounded-xl text-sm">
          <Download className="mr-1.5 h-4 w-4" />
          Export CSV
        </Button>
      </div>

      {/* Gradebook Table */}
      <Card className="border-0 shadow-sm">
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow className="bg-gray-50">
                <TableHead className="font-semibold text-gray-900 min-w-[160px]">Student</TableHead>
                {assignments.map((a) => (
                  <TableHead key={a} className="font-semibold text-gray-900 text-center min-w-[100px]">
                    {a}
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
                      const score = student.scores[a];
                      const isEditing = editingCell?.studentId === student.id && editingCell?.assignment === a;
                      return (
                        <TableCell key={a} className="text-center p-1">
                          {isEditing ? (
                            <input
                              type="number"
                              min={0}
                              max={100}
                              value={editValue}
                              onChange={(e) => setEditValue(e.target.value)}
                              onBlur={commitEdit}
                              onKeyDown={handleKeyDown}
                              autoFocus
                              className="w-16 rounded-lg border border-emerald-300 bg-white px-2 py-1 text-center text-sm font-medium focus:outline-none focus:ring-2 focus:ring-emerald-500"
                            />
                          ) : (
                            <button
                              onClick={() => startEdit(student.id, a, score)}
                              className={`inline-flex min-w-[48px] items-center justify-center rounded-lg px-2 py-1 text-sm font-medium transition-colors ${
                                score !== null
                                  ? getGradeColor(score)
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
                  <TableCell key={a} className="text-center">
                    <span className="text-sm font-bold text-emerald-700">
                      {classAverages[a] !== null ? classAverages[a] : "—"}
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
    </div>
  );
}
