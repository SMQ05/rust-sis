"use client";

import { useState, useEffect } from "react";
import { api, endpoints } from "@/lib/api/client";
import { useParentAuth } from "@/stores/parent-auth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Loader2, BarChart3, AlertCircle, TrendingUp, TrendingDown, Minus } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";

interface GradeRecord {
  subject: string;
  grade: string;
  percentage: number;
  teacher: string;
  exam_type: string;
  date: string;
  trend: "up" | "down" | "stable";
}

interface ChildGrades {
  child_id: string;
  child_name: string;
  class_name: string;
  grades: GradeRecord[];
  gpa: number;
}

export default function ParentGradesPage() {
  const { user } = useParentAuth();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [gradesData, setGradesData] = useState<ChildGrades[]>([]);

  useEffect(() => {
    const fetchGrades = async () => {
      try {
        const children = await api.get<any[]>(endpoints.parent.children);
        if (Array.isArray(children) && children.length > 0) {
          const allGrades: ChildGrades[] = [];
          for (const child of children) {
            try {
              const grades = await api.get<GradeRecord[]>(endpoints.parent.grades(child.id));
              allGrades.push({
                child_id: child.id,
                child_name: `${child.first_name} ${child.last_name}`,
                class_name: child.class_name || "N/A",
                grades: Array.isArray(grades) ? grades : [],
                gpa: 0,
              });
            } catch {
              allGrades.push({
                child_id: child.id,
                child_name: `${child.first_name} ${child.last_name}`,
                class_name: child.class_name || "N/A",
                grades: [],
                gpa: 0,
              });
            }
          }
          setGradesData(allGrades);
        }
      } catch {
        // Show empty state
      } finally {
        setLoading(false);
      }
    };
    fetchGrades();
  }, []);

  const getTrendIcon = (trend: string) => {
    switch (trend) {
      case "up": return <TrendingUp className="w-4 h-4 text-green-500" />;
      case "down": return <TrendingDown className="w-4 h-4 text-red-500" />;
      default: return <Minus className="w-4 h-4 text-slate-400" />;
    }
  };

  const getGradeColor = (percentage: number) => {
    if (percentage >= 90) return "bg-green-100 text-green-800";
    if (percentage >= 80) return "bg-blue-100 text-blue-800";
    if (percentage >= 70) return "bg-yellow-100 text-yellow-800";
    if (percentage >= 60) return "bg-orange-100 text-orange-800";
    return "bg-red-100 text-red-800";
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-8 h-8 animate-spin text-teal-600" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Grades & Results</h1>
        <p className="text-slate-500">View your child&apos;s exam results and grades</p>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertCircle className="w-4 h-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {gradesData.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <BarChart3 className="w-12 h-12 text-slate-300 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-slate-900">No Grades Available</h3>
            <p className="text-slate-500 mt-1">Grades will appear here once exams are graded.</p>
          </CardContent>
        </Card>
      ) : (
        gradesData.map((child) => (
          <Card key={child.child_id}>
            <CardHeader>
              <CardTitle className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <BarChart3 className="w-5 h-5 text-teal-600" />
                  {child.child_name}
                </div>
                <Badge variant="outline">{child.class_name}</Badge>
              </CardTitle>
            </CardHeader>
            <CardContent>
              {child.grades.length === 0 ? (
                <p className="text-sm text-slate-500 text-center py-4">No grades recorded yet</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50">
                        <th className="text-left px-4 py-2 font-medium text-slate-600">Subject</th>
                        <th className="text-left px-4 py-2 font-medium text-slate-600">Exam</th>
                        <th className="text-center px-4 py-2 font-medium text-slate-600">Grade</th>
                        <th className="text-center px-4 py-2 font-medium text-slate-600">Score</th>
                        <th className="text-center px-4 py-2 font-medium text-slate-600">Trend</th>
                        <th className="text-left px-4 py-2 font-medium text-slate-600">Teacher</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {child.grades.map((grade, i) => (
                        <tr key={i} className="hover:bg-slate-50">
                          <td className="px-4 py-3 font-medium">{grade.subject}</td>
                          <td className="px-4 py-3 text-slate-500">{grade.exam_type}</td>
                          <td className="px-4 py-3 text-center">
                            <Badge className={getGradeColor(grade.percentage)}>{grade.grade}</Badge>
                          </td>
                          <td className="px-4 py-3 text-center font-semibold">{grade.percentage}%</td>
                          <td className="px-4 py-3 text-center">{getTrendIcon(grade.trend)}</td>
                          <td className="px-4 py-3 text-slate-500">{grade.teacher}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        ))
      )}
    </div>
  );
}
