/**
 * SaaS Super Admin - Feature Flags Page
 */

"use client";

import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Flag, Plus, Search } from "lucide-react";

interface FeatureFlag {
  id: string;
  name: string;
  description: string;
  enabled: boolean;
  scope: "all" | "plan" | "tenant";
  scopeValue?: string;
  rolloutPercent: number;
  createdBy: string;
  createdAt: string;
}

const mockFlags: FeatureFlag[] = [
  {
    id: "ff_001",
    name: "new_dashboard_ui",
    description: "Enable new dashboard design",
    enabled: true,
    scope: "all",
    rolloutPercent: 100,
    createdBy: "admin@kynexsis.com",
    createdAt: "2024-03-01",
  },
  {
    id: "ff_002",
    name: "advanced_analytics",
    description: "Advanced analytics module",
    enabled: true,
    scope: "plan",
    scopeValue: "enterprise",
    rolloutPercent: 100,
    createdBy: "admin@kynexsis.com",
    createdAt: "2024-02-15",
  },
];

export default function FeatureFlagsPage() {
  const [flags, setFlags] = useState<FeatureFlag[]>(mockFlags);
  const [search, setSearch] = useState("");

  const toggleFlag = (id: string) => {
    setFlags(flags.map(f => 
      f.id === id ? { ...f, enabled: !f.enabled } : f
    ));
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Feature Flags</h1>
          <p className="text-gray-400 mt-1">Manage feature rollouts</p>
        </div>
        <Button className="bg-blue-600 hover:bg-blue-700">
          <Plus className="w-4 h-4 mr-2" />
          Create Flag
        </Button>
      </div>

      <Card className="bg-[#1a1a24] border-gray-800">
        <CardHeader>
          <div className="relative max-w-sm">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-500" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search flags..."
              className="pl-10 bg-[#0d0d14] border-gray-700 text-white"
            />
          </div>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {flags
              .filter(f => f.name.toLowerCase().includes(search.toLowerCase()))
              .map((flag) => (
              <div
                key={flag.id}
                className="flex items-center justify-between p-4 rounded-lg bg-[#0d0d14] border border-gray-800"
              >
                <div className="flex-1">
                  <div className="flex items-center gap-3">
                    <Flag className="w-4 h-4 text-blue-400" />
                    <span className="font-medium text-white">{flag.name}</span>
                    <Badge variant="outline" className="bg-gray-800 text-gray-300">
                      {flag.scope}
                    </Badge>
                  </div>
                  <p className="text-sm text-gray-400 mt-1">{flag.description}</p>
                  <div className="flex items-center gap-4 mt-2 text-xs text-gray-500">
                    <span>Rollout: {flag.rolloutPercent}%</span>
                    <span>Created: {flag.createdAt}</span>
                    <span>By: {flag.createdBy}</span>
                  </div>
                </div>
                <Switch
                  checked={flag.enabled}
                  onCheckedChange={() => toggleFlag(flag.id)}
                />
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
