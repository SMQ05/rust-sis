"use client";

import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Building2,
  Search,
  Plus,
  MoreHorizontal,
  ArrowUpDown,
  Eye,
  UserCog,
  Trash2,
  Download,
  Pause,
  Play,
} from "lucide-react";

interface Tenant {
  id: string;
  name: string;
  domain: string;
  ownerEmail: string;
  plan: "Free" | "Starter" | "Professional" | "Enterprise";
  students: number;
  status: "Active" | "Trial" | "Suspended" | "Deleted";
  created: string;
  lastActivity: string;
}

const mockTenants: Tenant[] = [
  { id: "T-001", name: "Oxford Grammar School", domain: "oxford.yoursis.com", ownerEmail: "admin@oxford.edu", plan: "Professional", students: 1247, status: "Active", created: "2024-03-15", lastActivity: "2m ago" },
  { id: "T-002", name: "Al-Hilal Academy", domain: "alhilal.yoursis.com", ownerEmail: "head@alhilal.edu", plan: "Enterprise", students: 3200, status: "Active", created: "2024-01-20", lastActivity: "5m ago" },
  { id: "T-003", name: "Green Valley School", domain: "greenvalley.yoursis.com", ownerEmail: "admin@gvs.edu", plan: "Starter", students: 340, status: "Active", created: "2024-06-10", lastActivity: "1h ago" },
  { id: "T-004", name: "City International", domain: "cityintl.yoursis.com", ownerEmail: "director@cityintl.edu", plan: "Free", students: 89, status: "Trial", created: "2025-02-01", lastActivity: "3h ago" },
  { id: "T-005", name: "Sunrise Academy", domain: "sunrise.yoursis.com", ownerEmail: "admin@sunrise.edu", plan: "Professional", students: 890, status: "Active", created: "2024-08-22", lastActivity: "15m ago" },
  { id: "T-006", name: "Test School", domain: "test.yoursis.com", ownerEmail: "test@example.com", plan: "Starter", students: 0, status: "Suspended", created: "2024-11-05", lastActivity: "30d ago" },
  { id: "T-007", name: "Royal Institute", domain: "royal.yoursis.com", ownerEmail: "info@royal.edu.pk", plan: "Enterprise", students: 5100, status: "Active", created: "2023-09-01", lastActivity: "1m ago" },
  { id: "T-008", name: "Beacon House Branch 4", domain: "bh4.yoursis.com", ownerEmail: "branch4@beacon.edu", plan: "Professional", students: 1820, status: "Active", created: "2024-04-12", lastActivity: "8m ago" },
];

const planColors: Record<string, string> = {
  Free: "bg-gray-500/20 text-gray-400 border-gray-600",
  Starter: "bg-blue-500/20 text-blue-400 border-blue-600",
  Professional: "bg-purple-500/20 text-purple-400 border-purple-600",
  Enterprise: "bg-amber-500/20 text-amber-400 border-amber-600",
};

const statusColors: Record<string, string> = {
  Active: "bg-green-500/20 text-green-400 border-green-600",
  Trial: "bg-blue-500/20 text-blue-400 border-blue-600",
  Suspended: "bg-red-500/20 text-red-400 border-red-600",
  Deleted: "bg-gray-500/20 text-gray-500 border-gray-600",
};

export default function TenantsPage() {
  const [search, setSearch] = useState("");
  const [selectedTenants, setSelectedTenants] = useState<Set<string>>(new Set());
  const [actionMenu, setActionMenu] = useState<string | null>(null);

  const filteredTenants = mockTenants.filter(
    (t) =>
      t.name.toLowerCase().includes(search.toLowerCase()) ||
      t.ownerEmail.toLowerCase().includes(search.toLowerCase()) ||
      t.id.toLowerCase().includes(search.toLowerCase())
  );

  const toggleSelect = (id: string) => {
    setSelectedTenants((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleAll = () => {
    if (selectedTenants.size === filteredTenants.length) {
      setSelectedTenants(new Set());
    } else {
      setSelectedTenants(new Set(filteredTenants.map((t) => t.id)));
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Tenants</h1>
          <p className="text-gray-400 mt-1">Manage all school tenants on the platform.</p>
        </div>
        <Button className="bg-blue-600 hover:bg-blue-700 text-white">
          <Plus className="h-4 w-4 mr-2" />
          Create Tenant
        </Button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: "Total Tenants", value: "247" },
          { label: "Active", value: "198" },
          { label: "Trial", value: "42" },
          { label: "Suspended", value: "7" },
        ].map((stat) => (
          <Card key={stat.label} className="border-gray-800 bg-[#0d0d14]">
            <CardContent className="p-4">
              <p className="text-xs text-gray-500">{stat.label}</p>
              <p className="text-xl font-bold text-white mt-1">{stat.value}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Table */}
      <Card className="border-gray-800 bg-[#0d0d14]">
        <CardHeader className="pb-3">
          <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center justify-between">
            <div className="relative w-full sm:w-80">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-500" />
              <Input
                placeholder="Search tenants..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-9 border-gray-700 bg-gray-900 text-gray-100 placeholder:text-gray-600"
              />
            </div>
            {selectedTenants.size > 0 && (
              <div className="flex gap-2">
                <Button variant="outline" size="sm" className="border-gray-700 text-gray-300 hover:bg-gray-800">
                  <Pause className="h-3 w-3 mr-1" /> Suspend ({selectedTenants.size})
                </Button>
                <Button variant="outline" size="sm" className="border-gray-700 text-gray-300 hover:bg-gray-800">
                  <Play className="h-3 w-3 mr-1" /> Activate ({selectedTenants.size})
                </Button>
              </div>
            )}
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow className="border-gray-800 hover:bg-transparent">
                <TableHead className="w-10 text-gray-500">
                  <input
                    type="checkbox"
                    checked={selectedTenants.size === filteredTenants.length && filteredTenants.length > 0}
                    onChange={toggleAll}
                    className="rounded border-gray-600"
                  />
                </TableHead>
                <TableHead className="text-gray-500">
                  <button className="flex items-center gap-1 hover:text-gray-300">
                    Tenant <ArrowUpDown className="h-3 w-3" />
                  </button>
                </TableHead>
                <TableHead className="text-gray-500">Owner</TableHead>
                <TableHead className="text-gray-500">Plan</TableHead>
                <TableHead className="text-gray-500 text-right">Students</TableHead>
                <TableHead className="text-gray-500">Status</TableHead>
                <TableHead className="text-gray-500">Last Activity</TableHead>
                <TableHead className="text-gray-500 w-10"></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredTenants.map((tenant) => (
                <TableRow key={tenant.id} className="border-gray-800 hover:bg-gray-800/30">
                  <TableCell>
                    <input
                      type="checkbox"
                      checked={selectedTenants.has(tenant.id)}
                      onChange={() => toggleSelect(tenant.id)}
                      className="rounded border-gray-600"
                    />
                  </TableCell>
                  <TableCell>
                    <div>
                      <p className="font-medium text-gray-200">{tenant.name}</p>
                      <p className="text-xs text-gray-500">{tenant.id} · {tenant.domain}</p>
                    </div>
                  </TableCell>
                  <TableCell className="text-gray-400 text-sm">{tenant.ownerEmail}</TableCell>
                  <TableCell>
                    <Badge className={`text-xs border ${planColors[tenant.plan]}`}>{tenant.plan}</Badge>
                  </TableCell>
                  <TableCell className="text-right text-gray-300">{tenant.students.toLocaleString()}</TableCell>
                  <TableCell>
                    <Badge className={`text-xs border ${statusColors[tenant.status]}`}>{tenant.status}</Badge>
                  </TableCell>
                  <TableCell className="text-gray-500 text-sm">{tenant.lastActivity}</TableCell>
                  <TableCell>
                    <div className="relative">
                      <button
                        onClick={() => setActionMenu(actionMenu === tenant.id ? null : tenant.id)}
                        className="p-1 rounded hover:bg-gray-700"
                      >
                        <MoreHorizontal className="h-4 w-4 text-gray-500" />
                      </button>
                      {actionMenu === tenant.id && (
                        <div className="absolute right-0 top-8 z-10 w-48 rounded-lg border border-gray-700 bg-[#141420] shadow-xl py-1">
                          <button className="flex w-full items-center gap-2 px-3 py-2 text-sm text-gray-300 hover:bg-gray-800">
                            <Eye className="h-4 w-4" /> View Details
                          </button>
                          <button className="flex w-full items-center gap-2 px-3 py-2 text-sm text-gray-300 hover:bg-gray-800">
                            <UserCog className="h-4 w-4" /> Impersonate
                          </button>
                          <button className="flex w-full items-center gap-2 px-3 py-2 text-sm text-gray-300 hover:bg-gray-800">
                            <Download className="h-4 w-4" /> Export Data
                          </button>
                          <hr className="my-1 border-gray-700" />
                          <button className="flex w-full items-center gap-2 px-3 py-2 text-sm text-red-400 hover:bg-gray-800">
                            <Trash2 className="h-4 w-4" /> Delete Tenant
                          </button>
                        </div>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          {filteredTenants.length === 0 && (
            <div className="text-center py-12 text-gray-500">
              <Building2 className="h-8 w-8 mx-auto mb-2 opacity-50" />
              <p>No tenants found</p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
