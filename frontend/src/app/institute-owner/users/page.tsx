"use client";

import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from "@/components/ui/table";
import { Check, X, Clock, Users } from "lucide-react";

interface ApprovalItem {
  id: string;
  type: string;
  from: string;
  summary: string;
  date: string;
  status: "pending" | "approved" | "denied";
}

const initialApprovals: ApprovalItem[] = [
  { id: "1", type: "Leave", from: "Ms. Fatima Noor", summary: "Sick leave — 2 days", date: "2025-01-15", status: "pending" },
  { id: "2", type: "Admission", from: "Zara Khan (Parent)", summary: "New admission Grade 6", date: "2025-01-15", status: "pending" },
  { id: "3", type: "Expense", from: "Mr. Adeel (Admin)", summary: "Lab equipment — PKR 45,000", date: "2025-01-14", status: "pending" },
  { id: "4", type: "Leave", from: "Mr. Hamza Ali", summary: "Personal leave — 1 day", date: "2025-01-14", status: "pending" },
  { id: "5", type: "Transfer", from: "Ali Raza (Grade 8)", summary: "Transfer to Branch B", date: "2025-01-13", status: "pending" },
  { id: "6", type: "Expense", from: "Ms. Sara (Sports)", summary: "Sports day supplies — PKR 12,000", date: "2025-01-13", status: "pending" },
  { id: "7", type: "Leave", from: "Ms. Ayesha Khan", summary: "Maternity leave — 3 months", date: "2025-01-12", status: "pending" },
  { id: "8", type: "Admission", from: "Omar Farooq", summary: "Admission approved Grade 4", date: "2025-01-10", status: "approved" },
  { id: "9", type: "Expense", from: "Mr. Bilal", summary: "Printer repair — PKR 8,000", date: "2025-01-09", status: "approved" },
  { id: "10", type: "Leave", from: "Mr. Usman", summary: "Casual leave denied — coverage unavailable", date: "2025-01-08", status: "denied" },
];

const staffMembers = [
  { name: "Ms. Fatima Noor", role: "Science Teacher", department: "Science", permissions: "Teacher" },
  { name: "Mr. Adeel Ahmed", role: "Admin Officer", department: "Admin", permissions: "Admin" },
  { name: "Ms. Sara Malik", role: "Sports Coordinator", department: "Sports", permissions: "Teacher" },
  { name: "Mr. Hamza Ali", role: "Math Teacher", department: "Mathematics", permissions: "Teacher" },
  { name: "Ms. Ayesha Khan", role: "English Teacher", department: "English", permissions: "Teacher" },
  { name: "Mr. Bilal Hussain", role: "IT Support", department: "IT", permissions: "Admin" },
];

export default function InstituteOwnerUsersPage() {
  const [approvals, setApprovals] = useState(initialApprovals);

  const pending = approvals.filter((a) => a.status === "pending");
  const approved = approvals.filter((a) => a.status === "approved");
  const denied = approvals.filter((a) => a.status === "denied");

  function updateStatus(id: string, status: "approved" | "denied") {
    setApprovals((prev) => prev.map((a) => (a.id === id ? { ...a, status } : a)));
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-amber-900">Approvals &amp; Staff</h1>
        <p className="text-amber-700/60 mt-1">Manage pending requests and staff permissions.</p>
      </div>

      {/* Kanban Columns */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Pending */}
        <Card className="border-amber-300/60 bg-amber-50/50">
          <CardHeader className="pb-2">
            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-amber-600" />
              <CardTitle className="text-sm font-medium text-amber-800">Pending</CardTitle>
              <Badge className="ml-auto bg-amber-200 text-amber-800 border-amber-300">{pending.length}</Badge>
            </div>
          </CardHeader>
          <CardContent className="space-y-2">
            {pending.map((item) => (
              <div key={item.id} className="rounded-lg border border-amber-200 bg-white p-3">
                <div className="flex items-center justify-between mb-1">
                  <Badge className="bg-amber-100 text-amber-700 border-amber-200 text-xs">{item.type}</Badge>
                  <span className="text-xs text-amber-500">{item.date}</span>
                </div>
                <p className="text-sm font-medium text-amber-900">{item.from}</p>
                <p className="text-xs text-amber-600 mt-0.5">{item.summary}</p>
                <div className="flex gap-2 mt-2">
                  <Button size="sm" className="h-7 bg-amber-600 hover:bg-amber-700 text-white text-xs" onClick={() => updateStatus(item.id, "approved")}>
                    <Check className="h-3 w-3 mr-1" /> Approve
                  </Button>
                  <Button size="sm" variant="outline" className="h-7 border-amber-300 text-amber-700 hover:bg-red-50 hover:text-red-600 text-xs" onClick={() => updateStatus(item.id, "denied")}>
                    <X className="h-3 w-3 mr-1" /> Deny
                  </Button>
                </div>
              </div>
            ))}
            {pending.length === 0 && <p className="text-sm text-amber-500 text-center py-4">All caught up!</p>}
          </CardContent>
        </Card>

        {/* Approved */}
        <Card className="border-green-200/60 bg-green-50/30">
          <CardHeader className="pb-2">
            <div className="flex items-center gap-2">
              <Check className="h-4 w-4 text-green-600" />
              <CardTitle className="text-sm font-medium text-green-800">Approved</CardTitle>
              <Badge className="ml-auto bg-green-100 text-green-700 border-green-200">{approved.length}</Badge>
            </div>
          </CardHeader>
          <CardContent className="space-y-2">
            {approved.map((item) => (
              <div key={item.id} className="rounded-lg border border-green-200 bg-white p-3">
                <div className="flex items-center justify-between mb-1">
                  <Badge className="bg-green-100 text-green-700 border-green-200 text-xs">{item.type}</Badge>
                  <span className="text-xs text-green-500">{item.date}</span>
                </div>
                <p className="text-sm font-medium text-green-900">{item.from}</p>
                <p className="text-xs text-green-600 mt-0.5">{item.summary}</p>
              </div>
            ))}
          </CardContent>
        </Card>

        {/* Denied */}
        <Card className="border-red-200/60 bg-red-50/30">
          <CardHeader className="pb-2">
            <div className="flex items-center gap-2">
              <X className="h-4 w-4 text-red-500" />
              <CardTitle className="text-sm font-medium text-red-800">Denied</CardTitle>
              <Badge className="ml-auto bg-red-100 text-red-700 border-red-200">{denied.length}</Badge>
            </div>
          </CardHeader>
          <CardContent className="space-y-2">
            {denied.map((item) => (
              <div key={item.id} className="rounded-lg border border-red-200 bg-white p-3">
                <div className="flex items-center justify-between mb-1">
                  <Badge className="bg-red-100 text-red-700 border-red-200 text-xs">{item.type}</Badge>
                  <span className="text-xs text-red-400">{item.date}</span>
                </div>
                <p className="text-sm font-medium text-red-900">{item.from}</p>
                <p className="text-xs text-red-600 mt-0.5">{item.summary}</p>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      {/* Staff List */}
      <Card className="border-amber-200/60 bg-white">
        <CardHeader className="pb-3">
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4 text-amber-600" />
            <CardTitle className="text-sm font-medium text-amber-900">Staff Directory</CardTitle>
          </div>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow className="border-amber-100">
                <TableHead className="text-amber-700">Name</TableHead>
                <TableHead className="text-amber-700">Role</TableHead>
                <TableHead className="text-amber-700">Department</TableHead>
                <TableHead className="text-amber-700">Permissions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {staffMembers.map((s) => (
                <TableRow key={s.name} className="border-amber-100/60">
                  <TableCell className="font-medium text-amber-900">{s.name}</TableCell>
                  <TableCell className="text-amber-700">{s.role}</TableCell>
                  <TableCell className="text-amber-700">{s.department}</TableCell>
                  <TableCell>
                    <Badge className={s.permissions === "Admin" ? "bg-amber-100 text-amber-700 border-amber-200" : "bg-orange-100 text-orange-700 border-orange-200"}>
                      {s.permissions}
                    </Badge>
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
