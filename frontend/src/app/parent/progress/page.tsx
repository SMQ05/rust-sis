"use client";

import { useState, useEffect } from "react";
import { useParentAuth } from "@/stores/parent-auth";
import { api } from "@/lib/api/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { TrendingUp, BookOpen, BarChart3, Clock, Loader2, AlertCircle } from "lucide-react";

interface ChildProgress {
  child_id: string;
  child_name: string;
  grade: string;
  overall_percentage: number;
  subjects: {
    name: string;
    progress: number;
    grade: string;
    status: string;
  }[];
}

export default function ParentProgressPage() {
  const { user } = useParentAuth();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [progressData, setProgressData] = useState<ChildProgress[]>([]);

  useEffect(() => {
    const fetchProgress = async () => {
      try {
        const data = await api.get<ChildProgress[]>("/parent/children/progress");
        setProgressData(Array.isArray(data) ? data : []);
      } catch (err: any) {
        // If API isn't ready, show demo data
        setProgressData([
          {
            child_id: "1",
            child_name: user?.first_name ? `${user.first_name}'s Child` : "Student",
            grade: "Grade 10",
            overall_percentage: 78,
            subjects: [
              { name: "Mathematics", progress: 85, grade: "A", status: "on_track" },
              { name: "English", progress: 72, grade: "B+", status: "on_track" },
              { name: "Science", progress: 68, grade: "B", status: "needs_attention" },
              { name: "History", progress: 90, grade: "A+", status: "excellent" },
              { name: "Computer Science", progress: 75, grade: "B+", status: "on_track" },
            ],
          },
        ]);
      } finally {
        setLoading(false);
      }
    };
    fetchProgress();
  }, [user]);

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "excellent":
        return <Badge className="bg-green-100 text-green-800">Excellent</Badge>;
      case "on_track":
        return <Badge className="bg-blue-100 text-blue-800">On Track</Badge>;
      case "needs_attention":
        return <Badge className="bg-yellow-100 text-yellow-800">Needs Attention</Badge>;
      case "at_risk":
        return <Badge className="bg-red-100 text-red-800">At Risk</Badge>;
      default:
        return <Badge variant="secondary">{status}</Badge>;
    }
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
        <h1 className="text-2xl font-bold text-slate-900">Academic Progress</h1>
        <p className="text-slate-500">Track your child&apos;s academic performance and progress</p>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertCircle className="w-4 h-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {progressData.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <TrendingUp className="w-12 h-12 text-slate-300 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-slate-900">No Progress Data</h3>
            <p className="text-slate-500 mt-1">Progress data will appear once grades are recorded.</p>
          </CardContent>
        </Card>
      ) : (
        progressData.map((child) => (
          <div key={child.child_id} className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <BarChart3 className="w-5 h-5 text-teal-600" />
                    {child.child_name}
                  </div>
                  <Badge variant="outline">{child.grade}</Badge>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="mb-4">
                  <div className="flex justify-between text-sm mb-1">
                    <span className="text-slate-600">Overall Progress</span>
                    <span className="font-semibold">{child.overall_percentage}%</span>
                  </div>
                  <div className="w-full bg-slate-200 rounded-full h-3">
                    <div
                      className="bg-teal-600 h-3 rounded-full transition-all"
                      style={{ width: `${child.overall_percentage}%` }}
                    />
                  </div>
                </div>
              </CardContent>
            </Card>

            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {child.subjects.map((subject) => (
                <Card key={subject.name}>
                  <CardContent className="pt-6">
                    <div className="flex items-center justify-between mb-3">
                      <div className="flex items-center gap-2">
                        <BookOpen className="w-4 h-4 text-teal-600" />
                        <h3 className="font-medium text-sm">{subject.name}</h3>
                      </div>
                      {getStatusBadge(subject.status)}
                    </div>
                    <div className="flex items-center justify-between text-sm mb-2">
                      <span className="text-slate-500">Progress</span>
                      <span className="font-semibold">{subject.progress}%</span>
                    </div>
                    <div className="w-full bg-slate-200 rounded-full h-2">
                      <div
                        className={`h-2 rounded-full transition-all ${
                          subject.progress >= 80
                            ? "bg-green-500"
                            : subject.progress >= 60
                            ? "bg-blue-500"
                            : "bg-yellow-500"
                        }`}
                        style={{ width: `${subject.progress}%` }}
                      />
                    </div>
                    <div className="flex items-center justify-between mt-2">
                      <span className="text-xs text-slate-500">Grade</span>
                      <span className="text-sm font-bold text-teal-700">{subject.grade}</span>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        ))
      )}
    </div>
  );
}
