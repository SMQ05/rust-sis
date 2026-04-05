"use client";

import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  ClipboardCheck,
  DollarSign,
  GraduationCap,
  ShieldCheck,
  Download,
  Calendar,
} from "lucide-react";

interface ReportCard {
  id: string;
  title: string;
  description: string;
  icon: React.ElementType;
  iconColor: string;
  iconBg: string;
  lastGenerated: string;
  frequency: string;
}

const reports: ReportCard[] = [
  {
    id: "attendance",
    title: "Attendance Report",
    description: "Daily, weekly, and monthly attendance summaries across all schools with trend analysis and absence patterns.",
    icon: ClipboardCheck,
    iconColor: "text-blue-600",
    iconBg: "bg-blue-50",
    lastGenerated: "2024-01-15",
    frequency: "Weekly",
  },
  {
    id: "financial",
    title: "Financial Summary",
    description: "Revenue collection, outstanding fees, payment trends, and school-wise financial performance breakdown.",
    icon: DollarSign,
    iconColor: "text-green-600",
    iconBg: "bg-green-50",
    lastGenerated: "2024-01-14",
    frequency: "Monthly",
  },
  {
    id: "academic",
    title: "Academic Performance",
    description: "Exam results, grade distributions, comparative school rankings, and student progress tracking.",
    icon: GraduationCap,
    iconColor: "text-purple-600",
    iconBg: "bg-purple-50",
    lastGenerated: "2024-01-10",
    frequency: "Quarterly",
  },
  {
    id: "compliance",
    title: "Compliance Audit",
    description: "Regulatory compliance status, policy adherence checks, safety audit results, and remediation tracking.",
    icon: ShieldCheck,
    iconColor: "text-amber-600",
    iconBg: "bg-amber-50",
    lastGenerated: "2024-01-01",
    frequency: "Monthly",
  },
];

export default function ReportsPage() {
  const [dateRange, setDateRange] = useState<Record<string, { from: string; to: string }>>({});

  const getRange = (id: string) =>
    dateRange[id] || { from: "", to: "" };

  const setRange = (id: string, field: "from" | "to", value: string) => {
    setDateRange((prev) => ({
      ...prev,
      [id]: { ...getRange(id), [field]: value },
    }));
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Reports</h1>
        <p className="text-slate-500 mt-1">Generate and download district-wide reports.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {reports.map((report) => {
          const range = getRange(report.id);
          return (
            <Card key={report.id} className="border-slate-200 bg-white">
              <CardHeader>
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-3">
                    <div className={`flex h-10 w-10 items-center justify-center rounded-lg ${report.iconBg}`}>
                      <report.icon className={`h-5 w-5 ${report.iconColor}`} />
                    </div>
                    <div>
                      <CardTitle className="text-base text-slate-900">{report.title}</CardTitle>
                      <div className="flex items-center gap-2 mt-1">
                        <Badge variant="outline" className="bg-slate-50 text-slate-500 border-slate-200 text-[10px]">
                          {report.frequency}
                        </Badge>
                      </div>
                    </div>
                  </div>
                </div>
                <CardDescription className="text-slate-500 mt-2">
                  {report.description}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <div className="flex items-center gap-2">
                    <Calendar className="h-4 w-4 text-slate-400" />
                    <span className="text-xs text-slate-500">Date Range</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Input
                      type="date"
                      value={range.from}
                      onChange={(e) => setRange(report.id, "from", e.target.value)}
                      className="border-slate-200 text-sm"
                    />
                    <span className="text-slate-400 text-sm">to</span>
                    <Input
                      type="date"
                      value={range.to}
                      onChange={(e) => setRange(report.id, "to", e.target.value)}
                      className="border-slate-200 text-sm"
                    />
                  </div>
                  <div className="flex items-center justify-between pt-1">
                    <span className="text-xs text-slate-400">
                      Last generated: {report.lastGenerated}
                    </span>
                    <Button size="sm" className="bg-blue-600 hover:bg-blue-700 text-white">
                      <Download className="h-3.5 w-3.5 mr-1.5" />
                      Download
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
