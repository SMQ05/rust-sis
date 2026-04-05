"use client";

import React, { useEffect, useState } from "react";
import { api, endpoints } from "@/lib/api/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  FileText,
  Clock,
  CheckCircle,
  AlertTriangle,
  Upload,
  ExternalLink,
  Calendar,
  BookOpen,
} from "lucide-react";

interface Assignment {
  id: string;
  title: string;
  subject: string;
  description: string;
  dueDate: string;
  status: "pending" | "submitted" | "graded" | "overdue";
  maxScore: number;
  obtainedScore?: number;
  attachments: Array<{
    id: string;
    name: string;
    url: string;
  }>;
  submittedAt?: string;
  feedback?: string;
}

export default function StudentAssignmentsPage() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [assignments, setAssignments] = useState<Assignment[]>([]);

  useEffect(() => {
    fetchAssignments();
  }, []);

  const fetchAssignments = async () => {
    try {
      setLoading(true);
      setError(null);
      
      const data = await api.get<Assignment[]>(endpoints.student.assignments);
      setAssignments(data);
    } catch (err) {
      console.error("Failed to fetch assignments:", err);
      setError("Failed to load assignments. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const getStatusBadge = (status: Assignment["status"]) => {
    const variants = {
      pending: { variant: "outline" as const, className: "bg-amber-50 text-amber-700 border-amber-200" },
      submitted: { variant: "secondary" as const, className: "bg-blue-50 text-blue-700 border-blue-200" },
      graded: { variant: "default" as const, className: "bg-green-50 text-green-700 border-green-200" },
      overdue: { variant: "destructive" as const, className: "bg-red-50 text-red-700 border-red-200" },
    };
    return variants[status];
  };

  const getStatusIcon = (status: Assignment["status"]) => {
    switch (status) {
      case "pending":
        return <Clock className="w-4 h-4 text-amber-500" />;
      case "submitted":
        return <CheckCircle className="w-4 h-4 text-blue-500" />;
      case "graded":
        return <CheckCircle className="w-4 h-4 text-green-500" />;
      case "overdue":
        return <AlertTriangle className="w-4 h-4 text-red-500" />;
    }
  };

  const isOverdue = (dueDate: string, status: Assignment["status"]) => {
    if (status !== "pending") return false;
    return new Date(dueDate) < new Date();
  };

  const filterAssignments = (status: Assignment["status"] | "all") => {
    if (status === "all") return assignments;
    return assignments.filter((a) => a.status === status);
  };

  if (loading) {
    return <AssignmentsSkeleton />;
  }

  if (error) {
    return (
      <div className="space-y-6">
        <Alert variant="destructive">
          <AlertTriangle className="h-4 w-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
        <Button onClick={fetchAssignments}>Retry</Button>
      </div>
    );
  }

  const pendingCount = assignments.filter((a) => a.status === "pending").length;
  const submittedCount = assignments.filter((a) => a.status === "submitted").length;
  const gradedCount = assignments.filter((a) => a.status === "graded").length;
  const overdueCount = assignments.filter((a) => a.status === "overdue" || isOverdue(a.dueDate, a.status)).length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">My Assignments</h1>
          <p className="mt-1 text-gray-500">View and submit your assignments</p>
        </div>
      </div>

      {/* Stats */}
      <div className="grid gap-4 sm:grid-cols-4">
        <Card>
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-500">Total</p>
              <p className="text-2xl font-bold">{assignments.length}</p>
            </div>
            <FileText className="w-8 h-8 text-gray-400" />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-sm text-amber-600">Pending</p>
              <p className="text-2xl font-bold text-amber-700">{pendingCount}</p>
            </div>
            <Clock className="w-8 h-8 text-amber-500" />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-sm text-green-600">Graded</p>
              <p className="text-2xl font-bold text-green-700">{gradedCount}</p>
            </div>
            <CheckCircle className="w-8 h-8 text-green-500" />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-sm text-red-600">Overdue</p>
              <p className="text-2xl font-bold text-red-700">{overdueCount}</p>
            </div>
            <AlertTriangle className="w-8 h-8 text-red-500" />
          </CardContent>
        </Card>
      </div>

      {/* Tabs */}
      <Tabs defaultValue="all" className="space-y-4">
        <TabsList>
          <TabsTrigger value="all">All ({assignments.length})</TabsTrigger>
          <TabsTrigger value="pending">Pending ({pendingCount})</TabsTrigger>
          <TabsTrigger value="submitted">Submitted ({submittedCount})</TabsTrigger>
          <TabsTrigger value="graded">Graded ({gradedCount})</TabsTrigger>
        </TabsList>

        {["all", "pending", "submitted", "graded"].map((tab) => (
          <TabsContent key={tab} value={tab} className="space-y-4">
            {filterAssignments(tab as Assignment["status"] | "all").length === 0 ? (
              <Card className="p-8 text-center">
                <FileText className="w-12 h-12 text-gray-300 mx-auto mb-4" />
                <p className="text-gray-500">No {tab} assignments</p>
              </Card>
            ) : (
              <div className="grid gap-4">
                {filterAssignments(tab as Assignment["status"] | "all").map((assignment) => (
                  <Card key={assignment.id} className="hover:shadow-md transition-shadow">
                    <CardContent className="p-5">
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <div className="flex items-center gap-3 mb-2">
                            <h3 className="font-semibold text-gray-900">{assignment.title}</h3>
                            <Badge
                              variant={getStatusBadge(assignment.status).variant}
                              className={getStatusBadge(assignment.status).className}
                            >
                              {getStatusIcon(assignment.status)}
                              <span className="ml-1 capitalize">{assignment.status}</span>
                            </Badge>
                            {isOverdue(assignment.dueDate, assignment.status) && (
                              <Badge variant="destructive" className="text-xs">Overdue</Badge>
                            )}
                          </div>
                          <div className="flex items-center gap-4 text-sm text-gray-500 mb-3">
                            <span className="flex items-center gap-1">
                              <BookOpen className="w-4 h-4" />
                              {assignment.subject}
                            </span>
                            <span className="flex items-center gap-1">
                              <Calendar className="w-4 h-4" />
                              Due: {new Date(assignment.dueDate).toLocaleDateString()}
                            </span>
                            {assignment.obtainedScore !== undefined && (
                              <span className="font-semibold text-green-600">
                                Score: {assignment.obtainedScore}/{assignment.maxScore}
                              </span>
                            )}
                          </div>
                          <p className="text-sm text-gray-600 line-clamp-2">{assignment.description}</p>
                          
                          {assignment.feedback && (
                            <div className="mt-3 p-3 bg-blue-50 rounded-lg text-sm">
                              <span className="font-medium text-blue-700">Feedback:</span>{" "}
                              <span className="text-blue-600">{assignment.feedback}</span>
                            </div>
                          )}

                          {assignment.attachments.length > 0 && (
                            <div className="flex flex-wrap gap-2 mt-3">
                              {assignment.attachments.map((attachment) => (
                                <Button
                                  key={attachment.id}
                                  variant="outline"
                                  size="sm"
                                  className="text-xs"
                                  onClick={() => window.open(attachment.url, "_blank")}
                                >
                                  <ExternalLink className="w-3 h-3 mr-1" />
                                  {attachment.name}
                                </Button>
                              ))}
                            </div>
                          )}
                        </div>

                        {assignment.status === "pending" && (
                          <Button className="ml-4" size="sm">
                            <Upload className="w-4 h-4 mr-2" />
                            Submit
                          </Button>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </TabsContent>
        ))}
      </Tabs>
    </div>
  );
}

function AssignmentsSkeleton() {
  return (
    <div className="space-y-6">
      <Skeleton className="h-8 w-48" />
      <div className="grid gap-4 sm:grid-cols-4">
        {[1, 2, 3, 4].map((i) => (
          <Skeleton key={i} className="h-24" />
        ))}
      </div>
      <Skeleton className="h-12 w-96" />
      <div className="space-y-4">
        {[1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-40" />
        ))}
      </div>
    </div>
  );
}
