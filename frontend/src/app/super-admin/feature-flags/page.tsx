"use client";

import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Flag, Plus, History } from "lucide-react";

interface FeatureFlag {
  id: string;
  name: string;
  description: string;
  enabled: boolean;
  scope: string;
  rollout: number;
  createdBy: string;
  updatedAt: string;
}

const mockFlags: FeatureFlag[] = [
  { id: "ff-1", name: "ai_scheduler", description: "AI-powered class scheduler", enabled: true, scope: "Enterprise", rollout: 100, createdBy: "ops@sis.com", updatedAt: "2025-02-20" },
  { id: "ff-2", name: "realtime_attendance", description: "WebSocket-based live attendance", enabled: true, scope: "Professional+", rollout: 100, createdBy: "ops@sis.com", updatedAt: "2025-01-15" },
  { id: "ff-3", name: "parent_chat", description: "In-app parent-teacher messaging", enabled: false, scope: "All Plans", rollout: 0, createdBy: "product@sis.com", updatedAt: "2025-02-18" },
  { id: "ff-4", name: "gdpr_export", description: "One-click GDPR data export", enabled: true, scope: "All Plans", rollout: 100, createdBy: "ops@sis.com", updatedAt: "2025-02-01" },
  { id: "ff-5", name: "biometric_attendance", description: "Hardware biometric device integration", enabled: true, scope: "Enterprise", rollout: 50, createdBy: "engineering@sis.com", updatedAt: "2025-02-22" },
  { id: "ff-6", name: "multi_campus", description: "Multi-campus management support", enabled: false, scope: "Enterprise", rollout: 0, createdBy: "product@sis.com", updatedAt: "2025-02-10" },
];

export default function FeatureFlagsPage() {
  const [flags, setFlags] = useState(mockFlags);

  const toggleFlag = (id: string) => {
    setFlags((prev) =>
      prev.map((f) => (f.id === id ? { ...f, enabled: !f.enabled, rollout: f.enabled ? 0 : 100 } : f))
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Feature Flags</h1>
          <p className="text-gray-400 mt-1">Control feature rollout across tenants and plans.</p>
        </div>
        <Button className="bg-blue-600 hover:bg-blue-700 text-white">
          <Plus className="h-4 w-4 mr-2" />
          New Flag
        </Button>
      </div>

      <Card className="border-gray-800 bg-[#0d0d14]">
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow className="border-gray-800 hover:bg-transparent">
                <TableHead className="text-gray-500 w-16">Status</TableHead>
                <TableHead className="text-gray-500">Flag</TableHead>
                <TableHead className="text-gray-500">Scope</TableHead>
                <TableHead className="text-gray-500">Rollout</TableHead>
                <TableHead className="text-gray-500">Created By</TableHead>
                <TableHead className="text-gray-500">Updated</TableHead>
                <TableHead className="text-gray-500">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {flags.map((flag) => (
                <TableRow key={flag.id} className="border-gray-800 hover:bg-gray-800/30">
                  <TableCell>
                    <button
                      onClick={() => toggleFlag(flag.id)}
                      className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${flag.enabled ? "bg-blue-600" : "bg-gray-700"}`}
                      role="switch"
                      aria-checked={flag.enabled}
                    >
                      <span className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-lg ring-0 transition-transform ${flag.enabled ? "translate-x-4" : "translate-x-0"}`} />
                    </button>
                  </TableCell>
                  <TableCell>
                    <div>
                      <p className="font-medium text-gray-200 font-mono text-sm">{flag.name}</p>
                      <p className="text-xs text-gray-500">{flag.description}</p>
                    </div>
                  </TableCell>
                  <TableCell>
                    <Badge className="text-xs border bg-gray-500/20 text-gray-400 border-gray-600">{flag.scope}</Badge>
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <div className="h-1.5 w-16 rounded-full bg-gray-800">
                        <div className="h-full rounded-full bg-blue-500" style={{ width: `${flag.rollout}%` }} />
                      </div>
                      <span className="text-xs text-gray-500">{flag.rollout}%</span>
                    </div>
                  </TableCell>
                  <TableCell className="text-gray-500 text-sm">{flag.createdBy}</TableCell>
                  <TableCell className="text-gray-500 text-sm">{flag.updatedAt}</TableCell>
                  <TableCell>
                    <Button variant="ghost" size="sm" className="text-gray-400 hover:text-gray-200 hover:bg-gray-800">
                      <History className="h-3 w-3 mr-1" /> History
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
