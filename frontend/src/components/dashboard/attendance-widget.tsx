"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { Check, X, Clock, AlertCircle } from "lucide-react";

interface StudentAttendance {
  id: string;
  name: string;
  status: "present" | "absent" | "late" | "excused" | null;
}

interface AttendanceWidgetProps {
  students: StudentAttendance[];
  date: string;
  courseName: string;
  onMarkAttendance: (studentId: string, status: string) => void;
}

const statusConfig = {
  present: { icon: Check, color: "text-green-600 bg-green-100", label: "Present" },
  absent: { icon: X, color: "text-red-600 bg-red-100", label: "Absent" },
  late: { icon: Clock, color: "text-yellow-600 bg-yellow-100", label: "Late" },
  excused: { icon: AlertCircle, color: "text-blue-600 bg-blue-100", label: "Excused" },
};

export function AttendanceWidget({ students, date, courseName, onMarkAttendance }: AttendanceWidgetProps) {
  const present = students.filter((s) => s.status === "present").length;
  const total = students.length;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center justify-between text-base">
          <span>Attendance — {courseName}</span>
          <Badge variant="outline">{date}</Badge>
        </CardTitle>
        <p className="text-sm text-muted-foreground">
          {present}/{total} present ({total > 0 ? Math.round((present / total) * 100) : 0}%)
        </p>
      </CardHeader>
      <CardContent>
        <div className="space-y-2 max-h-[400px] overflow-y-auto">
          {students.map((student) => (
            <div
              key={student.id}
              className="flex items-center justify-between p-2 rounded-lg hover:bg-slate-50"
            >
              <span className="text-sm font-medium">{student.name}</span>
              <div className="flex gap-1">
                {(Object.entries(statusConfig) as [string, typeof statusConfig.present][]).map(
                  ([key, config]) => {
                    const Icon = config.icon;
                    return (
                      <button
                        key={key}
                        onClick={() => onMarkAttendance(student.id, key)}
                        className={cn(
                          "p-1.5 rounded-md transition-colors",
                          student.status === key ? config.color : "text-gray-400 hover:bg-gray-100"
                        )}
                        title={config.label}
                      >
                        <Icon size={16} />
                      </button>
                    );
                  }
                )}
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
