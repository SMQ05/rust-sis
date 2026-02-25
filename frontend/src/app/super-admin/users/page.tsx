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
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Search, UserCog, Clock, Shield } from "lucide-react";

const mockUsers = [
  { id: "U-001", email: "admin@oxford.edu", name: "Sarah Johnson", role: "admin", tenant: "Oxford Grammar", lastLogin: "2m ago", status: "Active" },
  { id: "U-002", email: "teacher1@oxford.edu", name: "John Smith", role: "teacher", tenant: "Oxford Grammar", lastLogin: "1h ago", status: "Active" },
  { id: "U-003", email: "head@alhilal.edu", name: "Ahmed Khan", role: "admin", tenant: "Al-Hilal Academy", lastLogin: "5m ago", status: "Active" },
  { id: "U-004", email: "parent@gmail.com", name: "Lisa Chen", role: "parent", tenant: "Green Valley", lastLogin: "3d ago", status: "Active" },
  { id: "U-005", email: "registrar@sunrise.edu", name: "Maria Garcia", role: "registrar", tenant: "Sunrise Academy", lastLogin: "30m ago", status: "Active" },
  { id: "U-006", email: "nurse@royal.edu.pk", name: "Fatima Ali", role: "nurse", tenant: "Royal Institute", lastLogin: "2h ago", status: "Active" },
];

const mockImpersonationLog = [
  { id: "IMP-001", requestedBy: "ops@sis.com", targetUser: "admin@oxford.edu", tenant: "Oxford Grammar", reason: "Support ticket #4521", duration: "30 min", status: "Active", startedAt: "2025-02-25 10:15" },
  { id: "IMP-002", requestedBy: "support@sis.com", targetUser: "head@alhilal.edu", tenant: "Al-Hilal Academy", reason: "Billing issue investigation", duration: "15 min", status: "Expired", startedAt: "2025-02-25 08:30" },
  { id: "IMP-003", requestedBy: "ops@sis.com", targetUser: "admin@gvs.edu", tenant: "Green Valley", reason: "Data migration verification", duration: "60 min", status: "Expired", startedAt: "2025-02-24 14:00" },
];

const roleColors: Record<string, string> = {
  admin: "bg-purple-500/20 text-purple-400 border-purple-600",
  teacher: "bg-blue-500/20 text-blue-400 border-blue-600",
  parent: "bg-green-500/20 text-green-400 border-green-600",
  student: "bg-cyan-500/20 text-cyan-400 border-cyan-600",
  registrar: "bg-amber-500/20 text-amber-400 border-amber-600",
  nurse: "bg-pink-500/20 text-pink-400 border-pink-600",
};

export default function UsersPage() {
  const [search, setSearch] = useState("");

  const filteredUsers = mockUsers.filter(
    (u) =>
      u.email.toLowerCase().includes(search.toLowerCase()) ||
      u.name.toLowerCase().includes(search.toLowerCase()) ||
      u.tenant.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white">Users & Impersonation</h1>
        <p className="text-gray-400 mt-1">Search users across all tenants and manage impersonation sessions.</p>
      </div>

      <Tabs defaultValue="users">
        <TabsList className="bg-gray-800/50 border border-gray-700">
          <TabsTrigger value="users" className="data-[state=active]:bg-gray-700 data-[state=active]:text-white text-gray-400">
            All Users
          </TabsTrigger>
          <TabsTrigger value="impersonation" className="data-[state=active]:bg-gray-700 data-[state=active]:text-white text-gray-400">
            Impersonation Log
          </TabsTrigger>
        </TabsList>

        <TabsContent value="users">
          <Card className="border-gray-800 bg-[#0d0d14]">
            <CardHeader className="pb-3">
              <div className="relative w-full sm:w-80">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-500" />
                <Input
                  placeholder="Search by email, name, or tenant..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="pl-9 border-gray-700 bg-gray-900 text-gray-100 placeholder:text-gray-600"
                />
              </div>
            </CardHeader>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow className="border-gray-800 hover:bg-transparent">
                    <TableHead className="text-gray-500">User</TableHead>
                    <TableHead className="text-gray-500">Role</TableHead>
                    <TableHead className="text-gray-500">Tenant</TableHead>
                    <TableHead className="text-gray-500">Last Login</TableHead>
                    <TableHead className="text-gray-500">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredUsers.map((user) => (
                    <TableRow key={user.id} className="border-gray-800 hover:bg-gray-800/30">
                      <TableCell>
                        <div>
                          <p className="font-medium text-gray-200">{user.name}</p>
                          <p className="text-xs text-gray-500">{user.email}</p>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge className={`text-xs border ${roleColors[user.role] || "bg-gray-500/20 text-gray-400 border-gray-600"}`}>
                          {user.role}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-gray-400 text-sm">{user.tenant}</TableCell>
                      <TableCell className="text-gray-500 text-sm">{user.lastLogin}</TableCell>
                      <TableCell>
                        <Button variant="outline" size="sm" className="border-gray-700 text-gray-300 hover:bg-gray-800 hover:text-amber-400">
                          <UserCog className="h-3 w-3 mr-1" /> Impersonate
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="impersonation">
          <Card className="border-gray-800 bg-[#0d0d14]">
            <CardContent className="p-0 pt-4">
              <Table>
                <TableHeader>
                  <TableRow className="border-gray-800 hover:bg-transparent">
                    <TableHead className="text-gray-500">Session</TableHead>
                    <TableHead className="text-gray-500">Requested By</TableHead>
                    <TableHead className="text-gray-500">Target User</TableHead>
                    <TableHead className="text-gray-500">Reason</TableHead>
                    <TableHead className="text-gray-500">Duration</TableHead>
                    <TableHead className="text-gray-500">Status</TableHead>
                    <TableHead className="text-gray-500">Started</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {mockImpersonationLog.map((imp) => (
                    <TableRow key={imp.id} className="border-gray-800 hover:bg-gray-800/30">
                      <TableCell className="text-gray-500 text-xs font-mono">{imp.id}</TableCell>
                      <TableCell className="text-gray-200 text-sm">{imp.requestedBy}</TableCell>
                      <TableCell>
                        <div>
                          <p className="text-gray-200 text-sm">{imp.targetUser}</p>
                          <p className="text-xs text-gray-500">{imp.tenant}</p>
                        </div>
                      </TableCell>
                      <TableCell className="text-gray-400 text-sm max-w-48 truncate">{imp.reason}</TableCell>
                      <TableCell>
                        <span className="flex items-center gap-1 text-gray-400 text-sm">
                          <Clock className="h-3 w-3" /> {imp.duration}
                        </span>
                      </TableCell>
                      <TableCell>
                        <Badge className={`text-xs border ${imp.status === "Active" ? "bg-green-500/20 text-green-400 border-green-600" : "bg-gray-500/20 text-gray-500 border-gray-600"}`}>
                          {imp.status}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-gray-500 text-sm">{imp.startedAt}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
