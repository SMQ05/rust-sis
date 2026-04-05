"use client";

import React, { useEffect, useState } from "react";
import { api, endpoints } from "@/lib/api/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Progress } from "@/components/ui/progress";
import {
  AlertTriangle,
  BookOpen,
  CheckCircle,
  Clock,
  Pin,
  ChevronDown,
  ChevronRight,
} from "lucide-react";

interface Topic {
  id: string;
  name: string;
  status: "completed" | "in_progress" | "upcoming" | "skipped";
  completedAt?: string;
}

interface Chapter {
  id: string;
  name: string;
  topics: Topic[];
  completionPercentage: number;
}

interface SubjectProgress {
  subjectId: string;
  subjectName: string;
  overallProgress: number;
  chapters: Chapter[];
  totalTopics: number;
  completedTopics: number;
  inProgressTopics: number;
}

export default function StudentSyllabusPage() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [subjects, setSubjects] = useState<SubjectProgress[]>([]);
  const [expandedChapters, setExpandedChapters] = useState<Set<string>>(new Set());

  useEffect(() => {
    fetchSyllabus();
  }, []);

  const fetchSyllabus = async () => {
    try {
      setLoading(true);
      setError(null);

      const data = await api.get<SubjectProgress[]>(endpoints.student.syllabus.progress);
      setSubjects(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error("Failed to fetch syllabus:", err);
      setError("Failed to load syllabus progress. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const toggleChapter = (chapterId: string) => {
    setExpandedChapters((prev) => {
      const next = new Set(prev);
      if (next.has(chapterId)) {
        next.delete(chapterId);
      } else {
        next.add(chapterId);
      }
      return next;
    });
  };

  const getStatusIcon = (status: Topic["status"]) => {
    switch (status) {
      case "completed":
        return <CheckCircle className="w-4 h-4 text-green-500" />;
      case "in_progress":
        return <Clock className="w-4 h-4 text-yellow-500" />;
      case "upcoming":
        return <Pin className="w-4 h-4 text-gray-400" />;
      case "skipped":
        return <AlertTriangle className="w-4 h-4 text-orange-400" />;
    }
  };

  const getStatusLabel = (status: Topic["status"]) => {
    switch (status) {
      case "completed":
        return <span className="text-xs text-green-600 font-medium">Completed</span>;
      case "in_progress":
        return <span className="text-xs text-yellow-600 font-medium">In Progress</span>;
      case "upcoming":
        return <span className="text-xs text-gray-400 font-medium">Upcoming</span>;
      case "skipped":
        return <span className="text-xs text-orange-500 font-medium">Skipped</span>;
    }
  };

  const getProgressColor = (percentage: number) => {
    if (percentage >= 75) return "[&>div]:bg-green-500";
    if (percentage >= 50) return "[&>div]:bg-yellow-500";
    if (percentage >= 25) return "[&>div]:bg-orange-500";
    return "[&>div]:bg-red-500";
  };

  if (loading) {
    return <SyllabusSkeleton />;
  }

  if (error) {
    return (
      <div className="space-y-6">
        <Alert variant="destructive">
          <AlertTriangle className="h-4 w-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
        <Button onClick={fetchSyllabus}>Retry</Button>
      </div>
    );
  }

  if (subjects.length === 0) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Syllabus Progress</h1>
          <p className="mt-1 text-gray-500">Track your syllabus completion</p>
        </div>
        <Card className="p-8 text-center">
          <BookOpen className="w-12 h-12 text-gray-300 mx-auto mb-4" />
          <p className="text-gray-500">No syllabus data available yet</p>
        </Card>
      </div>
    );
  }

  const totalCompleted = subjects.reduce((a, s) => a + s.completedTopics, 0);
  const totalTopics = subjects.reduce((a, s) => a + s.totalTopics, 0);
  const overallProgress = totalTopics > 0 ? Math.round((totalCompleted / totalTopics) * 100) : 0;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Syllabus Progress</h1>
        <p className="mt-1 text-gray-500">Track your syllabus completion across all subjects</p>
      </div>

      {/* Overall Progress */}
      <Card className="rounded-2xl border-0 shadow-sm bg-gradient-to-br from-indigo-50 to-violet-50 border-indigo-200">
        <CardContent className="p-5">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h3 className="font-semibold text-indigo-900">Overall Progress</h3>
              <p className="text-sm text-indigo-600">
                {totalCompleted} of {totalTopics} topics completed
              </p>
            </div>
            <span className="text-3xl font-bold text-indigo-700">{overallProgress}%</span>
          </div>
          <Progress value={overallProgress} className="h-3 [&>div]:bg-indigo-600" />
        </CardContent>
      </Card>

      {/* Subject-wise Progress */}
      <div className="space-y-4">
        {subjects.map((subject) => (
          <Card key={subject.subjectId} className="rounded-2xl border-0 shadow-sm">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-lg font-semibold text-gray-900 flex items-center gap-2">
                  <BookOpen className="w-5 h-5 text-indigo-500" />
                  {subject.subjectName}
                </CardTitle>
                <div className="flex items-center gap-3">
                  <span className="text-sm text-gray-500">
                    {subject.completedTopics}/{subject.totalTopics} topics
                  </span>
                  <span
                    className={`text-lg font-bold ${
                      subject.overallProgress >= 75
                        ? "text-green-600"
                        : subject.overallProgress >= 50
                          ? "text-yellow-600"
                          : "text-red-600"
                    }`}
                  >
                    {subject.overallProgress}%
                  </span>
                </div>
              </div>
              <Progress
                value={subject.overallProgress}
                className={`h-2.5 mt-2 ${getProgressColor(subject.overallProgress)}`}
              />
            </CardHeader>
            <CardContent className="pt-0">
              <div className="space-y-1">
                {subject.chapters.map((chapter) => {
                  const isExpanded = expandedChapters.has(chapter.id);
                  const hasInProgress = chapter.topics.some((t) => t.status === "in_progress");

                  return (
                    <div key={chapter.id}>
                      <button
                        onClick={() => toggleChapter(chapter.id)}
                        className={`w-full flex items-center justify-between p-3 rounded-lg transition-colors hover:bg-gray-50 ${
                          hasInProgress ? "bg-yellow-50/50" : ""
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          {isExpanded ? (
                            <ChevronDown className="w-4 h-4 text-gray-400" />
                          ) : (
                            <ChevronRight className="w-4 h-4 text-gray-400" />
                          )}
                          <span className="font-medium text-gray-800 text-sm">
                            {chapter.name}
                          </span>
                          {hasInProgress && (
                            <Badge className="bg-yellow-100 text-yellow-700 border-0 text-[10px]">
                              Current
                            </Badge>
                          )}
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs text-gray-400">
                            {chapter.completionPercentage}%
                          </span>
                          <div className="w-16">
                            <Progress
                              value={chapter.completionPercentage}
                              className={`h-1.5 ${getProgressColor(chapter.completionPercentage)}`}
                            />
                          </div>
                        </div>
                      </button>

                      {/* Topics List */}
                      {isExpanded && (
                        <div className="ml-8 pl-4 border-l-2 border-gray-100 space-y-1 pb-2">
                          {chapter.topics.map((topic) => (
                            <div
                              key={topic.id}
                              className={`flex items-center justify-between py-2 px-3 rounded-lg text-sm ${
                                topic.status === "in_progress"
                                  ? "bg-yellow-50 border border-yellow-100"
                                  : "hover:bg-gray-50"
                              }`}
                            >
                              <div className="flex items-center gap-2">
                                {getStatusIcon(topic.status)}
                                <span
                                  className={`${
                                    topic.status === "completed"
                                      ? "text-gray-500 line-through"
                                      : topic.status === "in_progress"
                                        ? "text-gray-900 font-medium"
                                        : "text-gray-600"
                                  }`}
                                >
                                  {topic.name}
                                </span>
                              </div>
                              {getStatusLabel(topic.status)}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}

function SyllabusSkeleton() {
  return (
    <div className="space-y-6">
      <div>
        <Skeleton className="h-8 w-48 mb-2" />
        <Skeleton className="h-4 w-64" />
      </div>
      <Skeleton className="h-24 w-full rounded-2xl" />
      {Array.from({ length: 3 }).map((_, i) => (
        <Skeleton key={i} className="h-48 w-full rounded-2xl" />
      ))}
    </div>
  );
}
