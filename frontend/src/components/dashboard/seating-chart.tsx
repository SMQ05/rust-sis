"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

interface SeatingChartProps {
  students: Array<{
    id: string;
    name: string;
    seat: number;
    status: "present" | "absent" | "late" | "excused" | "unknown";
  }>;
  rows: number;
  cols: number;
  onSeatClick?: (studentId: string) => void;
}

const statusColors: Record<string, string> = {
  present: "bg-green-100 border-green-400 text-green-800",
  absent: "bg-red-100 border-red-400 text-red-800",
  late: "bg-yellow-100 border-yellow-400 text-yellow-800",
  excused: "bg-blue-100 border-blue-400 text-blue-800",
  unknown: "bg-gray-100 border-gray-300 text-gray-600",
};

export function SeatingChart({ students, rows, cols, onSeatClick }: SeatingChartProps) {
  const grid = Array.from({ length: rows * cols }, (_, i) => {
    return students.find((s) => s.seat === i + 1);
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center justify-between">
          Seating Chart
          <div className="flex gap-2">
            <Badge variant="success">Present</Badge>
            <Badge variant="destructive">Absent</Badge>
            <Badge variant="warning">Late</Badge>
            <Badge variant="secondary">Excused</Badge>
          </div>
        </CardTitle>
      </CardHeader>
      <CardContent>
        {/* Teacher desk */}
        <div className="mb-6 mx-auto w-48 h-8 bg-slate-200 rounded flex items-center justify-center text-xs text-slate-600 font-medium">
          Teacher&apos;s Desk
        </div>

        {/* Student grid */}
        <div
          className="grid gap-2"
          style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}
        >
          {grid.map((student, i) => (
            <button
              key={i}
              onClick={() => student && onSeatClick?.(student.id)}
              className={cn(
                "p-2 rounded-lg border-2 text-center transition-all hover:scale-105 min-h-[60px] flex flex-col items-center justify-center",
                student ? statusColors[student.status] : "bg-gray-50 border-dashed border-gray-200"
              )}
              disabled={!student}
            >
              {student ? (
                <>
                  <span className="text-xs font-medium truncate w-full">{student.name}</span>
                  <span className="text-[10px] capitalize">{student.status}</span>
                </>
              ) : (
                <span className="text-xs text-gray-400">Empty</span>
              )}
            </button>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
