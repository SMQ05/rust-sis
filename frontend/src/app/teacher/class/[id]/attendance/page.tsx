"use client";

import React, { useState, useCallback } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  CheckCircle2,
  XCircle,
  Clock,
  Shield,
  Users,
  Save,
} from "lucide-react";

type Status = "present" | "absent" | "late" | "excused";

interface Seat {
  id: string;
  name: string;
  initials: string;
  status: Status;
}

const statusConfig: Record<Status, { bg: string; text: string; border: string; icon: React.ElementType; label: string }> = {
  present: { bg: "bg-emerald-50", text: "text-emerald-700", border: "border-emerald-300", icon: CheckCircle2, label: "Present" },
  absent: { bg: "bg-red-50", text: "text-red-700", border: "border-red-300", icon: XCircle, label: "Absent" },
  late: { bg: "bg-amber-50", text: "text-amber-700", border: "border-amber-300", icon: Clock, label: "Late" },
  excused: { bg: "bg-blue-50", text: "text-blue-700", border: "border-blue-300", icon: Shield, label: "Excused" },
};

const statusCycle: Status[] = ["present", "absent", "late", "excused"];

const initialSeats: Seat[] = [
  { id: "s1", name: "Alice Johnson", initials: "AJ", status: "present" },
  { id: "s2", name: "Bob Smith", initials: "BS", status: "present" },
  { id: "s3", name: "Carol Davis", initials: "CD", status: "present" },
  { id: "s4", name: "Dan Wilson", initials: "DW", status: "absent" },
  { id: "s5", name: "Emma Brown", initials: "EB", status: "present" },
  { id: "s6", name: "Frank Lee", initials: "FL", status: "present" },
  { id: "s7", name: "Grace Kim", initials: "GK", status: "late" },
  { id: "s8", name: "Henry Chen", initials: "HC", status: "present" },
  { id: "s9", name: "Iris Patel", initials: "IP", status: "present" },
  { id: "s10", name: "Jack Taylor", initials: "JT", status: "present" },
  { id: "s11", name: "Kate Miller", initials: "KM", status: "absent" },
  { id: "s12", name: "Leo Garcia", initials: "LG", status: "present" },
  { id: "s13", name: "Mia White", initials: "MW", status: "present" },
  { id: "s14", name: "Noah Clark", initials: "NC", status: "present" },
  { id: "s15", name: "Olivia Hall", initials: "OH", status: "excused" },
  { id: "s16", name: "Paul Adams", initials: "PA", status: "present" },
  { id: "s17", name: "Quinn Evans", initials: "QE", status: "present" },
  { id: "s18", name: "Ruby Scott", initials: "RS", status: "present" },
  { id: "s19", name: "Sam Turner", initials: "ST", status: "absent" },
  { id: "s20", name: "Tina Moore", initials: "TM", status: "present" },
  { id: "s21", name: "Uma Shah", initials: "US", status: "present" },
  { id: "s22", name: "Vince Ross", initials: "VR", status: "present" },
  { id: "s23", name: "Wendy Liu", initials: "WL", status: "late" },
  { id: "s24", name: "Xavier Cruz", initials: "XC", status: "present" },
];

export default function AttendancePage() {
  const [seats, setSeats] = useState<Seat[]>(initialSeats);
  const [submitted, setSubmitted] = useState(false);

  const toggleStatus = useCallback((id: string) => {
    setSeats((prev) =>
      prev.map((seat) => {
        if (seat.id !== id) return seat;
        const idx = statusCycle.indexOf(seat.status);
        return { ...seat, status: statusCycle[(idx + 1) % statusCycle.length] };
      })
    );
  }, []);

  const markAllPresent = useCallback(() => {
    setSeats((prev) => prev.map((seat) => ({ ...seat, status: "present" as Status })));
  }, []);

  const counts = seats.reduce(
    (acc, s) => {
      acc[s.status]++;
      return acc;
    },
    { present: 0, absent: 0, late: 0, excused: 0 } as Record<Status, number>
  );

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold text-gray-900">Attendance</h1>
          <p className="text-sm text-gray-500">Grade 10-A Science • {new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}</p>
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
            onClick={() => setSubmitted(true)}
            disabled={submitted}
            className="rounded-xl bg-emerald-600 text-white hover:bg-emerald-700 text-sm"
          >
            <Save className="mr-1.5 h-4 w-4" />
            {submitted ? "Submitted ✓" : "Submit Attendance"}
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
          </div>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-4 gap-3 sm:grid-cols-6">
            {seats.map((seat) => {
              const cfg = statusConfig[seat.status];
              return (
                <button
                  key={seat.id}
                  onClick={() => toggleStatus(seat.id)}
                  className={`flex flex-col items-center gap-1 rounded-xl border-2 p-3 transition-all hover:shadow-md ${cfg.bg} ${cfg.border}`}
                >
                  <div className={`flex h-10 w-10 items-center justify-center rounded-full text-sm font-bold ${cfg.bg} ${cfg.text}`}>
                    {seat.initials}
                  </div>
                  <span className={`text-xs font-medium leading-tight text-center ${cfg.text}`}>
                    {seat.name.split(" ")[0]}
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
