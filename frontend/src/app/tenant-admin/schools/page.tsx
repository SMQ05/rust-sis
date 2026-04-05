"use client";

import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from "@/components/ui/table";
import { Search, Plus, Download, Filter } from "lucide-react";

interface SchoolRow {
  id: string;
  name: string;
  campuses: number;
  owner: string;
  students: number;
  plan: "Free" | "Starter" | "Professional" | "Enterprise";
  collectionPct: number;
  attendancePct: number;
  status: "Active" | "Suspended" | "Trial";
}

const schoolsData: SchoolRow[] = [
  { id: "1", name: "Lincoln High School", campuses: 2, owner: "James Carter", students: 4820, plan: "Enterprise", collectionPct: 91, attendancePct: 94, status: "Active" },
  { id: "2", name: "Jefferson Middle School", campuses: 1, owner: "Maria Lopez", students: 2150, plan: "Professional", collectionPct: 85, attendancePct: 89, status: "Active" },
  { id: "3", name: "Washington Elementary", campuses: 3, owner: "Robert Chen", students: 5200, plan: "Enterprise", collectionPct: 93, attendancePct: 96, status: "Active" },
  { id: "4", name: "Roosevelt High School", campuses: 1, owner: "Sarah Williams", students: 3800, plan: "Professional", collectionPct: 78, attendancePct: 91, status: "Active" },
  { id: "5", name: "Adams Middle School", campuses: 1, owner: "David Park", students: 1900, plan: "Starter", collectionPct: 82, attendancePct: 88, status: "Active" },
  { id: "6", name: "Madison Elementary", campuses: 2, owner: "Emily Johnson", students: 4100, plan: "Professional", collectionPct: 90, attendancePct: 95, status: "Active" },
  { id: "7", name: "Monroe Academy", campuses: 1, owner: "Michael Brown", students: 3200, plan: "Professional", collectionPct: 86, attendancePct: 90, status: "Active" },
  { id: "8", name: "Jackson Preparatory", campuses: 2, owner: "Lisa Anderson", students: 2800, plan: "Enterprise", collectionPct: 94, attendancePct: 93, status: "Active" },
  { id: "9", name: "Harrison School", campuses: 1, owner: "Thomas Davis", students: 1500, plan: "Starter", collectionPct: 72, attendancePct: 86, status: "Trial" },
  { id: "10", name: "Tyler Academy", campuses: 1, owner: "Karen Wilson", students: 2400, plan: "Professional", collectionPct: 88, attendancePct: 92, status: "Active" },
  { id: "11", name: "Polk Elementary", campuses: 1, owner: "Jason Lee", students: 1800, plan: "Starter", collectionPct: 65, attendancePct: 84, status: "Suspended" },
  { id: "12", name: "Taylor Institute", campuses: 1, owner: "Amanda Garcia", students: 1201, plan: "Free", collectionPct: 60, attendancePct: 80, status: "Trial" },
];

const planColors: Record<string, string> = {
  Free: "bg-slate-100 text-slate-600 border-slate-200",
  Starter: "bg-blue-100 text-blue-700 border-blue-200",
  Professional: "bg-purple-100 text-purple-700 border-purple-200",
  Enterprise: "bg-amber-100 text-amber-700 border-amber-200",
};

const statusColors: Record<string, string> = {
  Active: "bg-green-100 text-green-700 border-green-200",
  Suspended: "bg-red-100 text-red-700 border-red-200",
  Trial: "bg-sky-100 text-sky-700 border-sky-200",
};

export default function SchoolsPage() {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [selected, setSelected] = useState<Set<string>>(new Set());

  const filtered = schoolsData.filter((s) => {
    const matchSearch =
      s.name.toLowerCase().includes(search.toLowerCase()) ||
      s.owner.toLowerCase().includes(search.toLowerCase());
    const matchStatus = statusFilter === "all" || s.status === statusFilter;
    return matchSearch && matchStatus;
  });

  const toggleAll = () => {
    if (selected.size === filtered.length) {
      setSelected(new Set());
    } else {
      setSelected(new Set(filtered.map((s) => s.id)));
    }
  };

  const toggleOne = (id: string) => {
    const next = new Set(selected);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelected(next);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Schools</h1>
          <p className="text-slate-500 mt-1">Manage all schools in your district.</p>
        </div>
        <Button className="bg-blue-600 hover:bg-blue-700 text-white">
          <Plus className="h-4 w-4 mr-2" />
          Add School
        </Button>
      </div>

      <Card className="border-slate-200 bg-white">
        <CardHeader className="pb-3">
          <div className="flex flex-col sm:flex-row gap-3 sm:items-center sm:justify-between">
            <div className="relative flex-1 max-w-sm">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <Input
                placeholder="Search schools or owners..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-9 border-slate-200"
              />
            </div>
            <div className="flex items-center gap-2">
              <div className="flex items-center gap-1 border border-slate-200 rounded-lg p-1">
                {["all", "Active", "Suspended", "Trial"].map((s) => (
                  <button
                    key={s}
                    onClick={() => setStatusFilter(s)}
                    className={`px-3 py-1 rounded-md text-xs font-medium transition-colors ${
                      statusFilter === s
                        ? "bg-blue-600 text-white"
                        : "text-slate-500 hover:text-slate-700"
                    }`}
                  >
                    {s === "all" ? "All" : s}
                  </button>
                ))}
              </div>
              {selected.size > 0 && (
                <Button variant="outline" size="sm" className="border-slate-200 text-slate-600">
                  <Download className="h-3.5 w-3.5 mr-1.5" />
                  Export ({selected.size})
                </Button>
              )}
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow className="border-slate-200 hover:bg-transparent">
                <TableHead className="w-10 pl-6">
                  <input
                    type="checkbox"
                    checked={selected.size === filtered.length && filtered.length > 0}
                    onChange={toggleAll}
                    className="rounded border-slate-300"
                  />
                </TableHead>
                <TableHead className="text-slate-500 font-medium">School</TableHead>
                <TableHead className="text-slate-500 font-medium">Campuses</TableHead>
                <TableHead className="text-slate-500 font-medium">Owner</TableHead>
                <TableHead className="text-slate-500 font-medium text-right">Students</TableHead>
                <TableHead className="text-slate-500 font-medium">Plan</TableHead>
                <TableHead className="text-slate-500 font-medium text-right">Collection %</TableHead>
                <TableHead className="text-slate-500 font-medium text-right">Attendance %</TableHead>
                <TableHead className="text-slate-500 font-medium">Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((school) => (
                <TableRow key={school.id} className="border-slate-100">
                  <TableCell className="pl-6">
                    <input
                      type="checkbox"
                      checked={selected.has(school.id)}
                      onChange={() => toggleOne(school.id)}
                      className="rounded border-slate-300"
                    />
                  </TableCell>
                  <TableCell className="font-medium text-slate-900">{school.name}</TableCell>
                  <TableCell className="text-slate-600">{school.campuses}</TableCell>
                  <TableCell className="text-slate-600">{school.owner}</TableCell>
                  <TableCell className="text-right text-slate-600">{school.students.toLocaleString()}</TableCell>
                  <TableCell>
                    <Badge variant="outline" className={planColors[school.plan]}>
                      {school.plan}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <span className={school.collectionPct >= 85 ? "text-green-600" : school.collectionPct >= 70 ? "text-amber-600" : "text-red-600"}>
                      {school.collectionPct}%
                    </span>
                  </TableCell>
                  <TableCell className="text-right">
                    <span className={school.attendancePct >= 90 ? "text-green-600" : school.attendancePct >= 80 ? "text-amber-600" : "text-red-600"}>
                      {school.attendancePct}%
                    </span>
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline" className={statusColors[school.status]}>
                      {school.status}
                    </Badge>
                  </TableCell>
                </TableRow>
              ))}
              {filtered.length === 0 && (
                <TableRow>
                  <TableCell colSpan={9} className="text-center py-8 text-slate-400">
                    No schools match your search.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
