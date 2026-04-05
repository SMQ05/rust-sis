"use client";

import { useState, useEffect } from "react";
import { api, endpoints } from "@/lib/api/client";
import { useParentAuth } from "@/stores/parent-auth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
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
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Shield,
  Loader2,
  AlertCircle,
  Award,
  AlertTriangle,
  Info,
  Star,
} from "lucide-react";

interface BehaviorRecord {
  id: string;
  date: string;
  type: "warning" | "achievement" | "note" | "disciplinary";
  description: string;
  teacher_name: string;
  action_taken?: string;
}

interface BehaviorSummary {
  total_records: number;
  achievements: number;
  warnings: number;
  disciplinary: number;
  notes: number;
}

export default function ParentBehaviorPage() {
  const { user, selectedChildId, selectChild } = useParentAuth();
  const [loading, setLoading] = useState(true);
  const [records, setRecords] = useState<BehaviorRecord[]>([]);
  const [summary, setSummary] = useState<BehaviorSummary | null>(null);
  const [currentChild, setCurrentChild] = useState(selectedChildId || "");

  useEffect(() => {
    if (currentChild) {
      fetchBehavior(currentChild);
    } else if (user?.children?.[0]?.id) {
      setCurrentChild(user.children[0].id);
    }
  }, [currentChild, user]);

  const fetchBehavior = async (childId: string) => {
    try {
      setLoading(true);
      const [behaviorData, summaryData] = await Promise.all([
        api.get<BehaviorRecord[]>(endpoints.parent.behavior.reports(childId)),
        api.get<BehaviorSummary>(endpoints.parent.behavior.summary(childId)),
      ]);
      setRecords(Array.isArray(behaviorData) ? behaviorData : []);
      setSummary(summaryData || null);
    } catch {
      setRecords([]);
      setSummary(null);
    } finally {
      setLoading(false);
    }
  };

  const handleChildChange = (childId: string) => {
    setCurrentChild(childId);
    selectChild(childId);
  };

  const getTypeBadge = (type: string) => {
    switch (type) {
      case "warning":
        return (
          <Badge className="bg-orange-100 text-orange-800 border-orange-200">
            <AlertTriangle className="w-3 h-3 mr-1" />
            Warning
          </Badge>
        );
      case "achievement":
        return (
          <Badge className="bg-green-100 text-green-800 border-green-200">
            <Award className="w-3 h-3 mr-1" />
            Achievement
          </Badge>
        );
      case "note":
        return (
          <Badge className="bg-blue-100 text-blue-800 border-blue-200">
            <Info className="w-3 h-3 mr-1" />
            Note
          </Badge>
        );
      case "disciplinary":
        return (
          <Badge className="bg-red-100 text-red-800 border-red-200">
            <Shield className="w-3 h-3 mr-1" />
            Disciplinary
          </Badge>
        );
      default:
        return <Badge variant="secondary">{type}</Badge>;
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
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Behavior Reports
          </h1>
          <p className="text-slate-500">
            View behavior records and achievements
          </p>
        </div>
        {user && user.children.length > 1 && (
          <Select value={currentChild} onValueChange={handleChildChange}>
            <SelectTrigger className="w-[200px]">
              <SelectValue placeholder="Select child" />
            </SelectTrigger>
            <SelectContent>
              {user.children.map((child) => (
                <SelectItem key={child.id} value={child.id}>
                  {child.name} - Grade {child.grade}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      </div>

      {/* Summary Cards */}
      {summary && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <Card>
            <CardContent className="p-4 text-center">
              <div className="w-10 h-10 rounded-full bg-green-100 flex items-center justify-center mx-auto mb-2">
                <Star className="w-5 h-5 text-green-600" />
              </div>
              <p className="text-2xl font-bold text-green-700">
                {summary.achievements}
              </p>
              <p className="text-xs text-green-600">Achievements</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4 text-center">
              <div className="w-10 h-10 rounded-full bg-orange-100 flex items-center justify-center mx-auto mb-2">
                <AlertTriangle className="w-5 h-5 text-orange-600" />
              </div>
              <p className="text-2xl font-bold text-orange-700">
                {summary.warnings}
              </p>
              <p className="text-xs text-orange-600">Warnings</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4 text-center">
              <div className="w-10 h-10 rounded-full bg-blue-100 flex items-center justify-center mx-auto mb-2">
                <Info className="w-5 h-5 text-blue-600" />
              </div>
              <p className="text-2xl font-bold text-blue-700">
                {summary.notes}
              </p>
              <p className="text-xs text-blue-600">Notes</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4 text-center">
              <div className="w-10 h-10 rounded-full bg-red-100 flex items-center justify-center mx-auto mb-2">
                <Shield className="w-5 h-5 text-red-600" />
              </div>
              <p className="text-2xl font-bold text-red-700">
                {summary.disciplinary}
              </p>
              <p className="text-xs text-red-600">Disciplinary</p>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Behavior Records Table */}
      {records.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <Shield className="w-12 h-12 text-slate-300 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-slate-900">
              No Behavior Records
            </h3>
            <p className="text-slate-500 mt-1">
              Behavior reports will appear here once recorded by teachers.
            </p>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Shield className="w-5 h-5 text-teal-600" />
              Behavior Records
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Description</TableHead>
                  <TableHead>Teacher</TableHead>
                  <TableHead>Action Taken</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {records.map((record) => (
                  <TableRow
                    key={record.id}
                    className={
                      record.type === "achievement"
                        ? "bg-green-50/50"
                        : undefined
                    }
                  >
                    <TableCell>
                      {new Date(record.date).toLocaleDateString("en-US", {
                        month: "short",
                        day: "numeric",
                        year: "numeric",
                      })}
                    </TableCell>
                    <TableCell>{getTypeBadge(record.type)}</TableCell>
                    <TableCell className="max-w-[250px]">
                      {record.description}
                    </TableCell>
                    <TableCell>{record.teacher_name}</TableCell>
                    <TableCell className="text-sm text-slate-500">
                      {record.action_taken || "—"}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
