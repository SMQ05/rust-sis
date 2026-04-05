"use client";

import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Loader2, Search } from "lucide-react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { saasOwnerApi } from "@/lib/api";

interface User {
  id: string;
  email: string;
  first_name?: string;
  last_name?: string;
  name?: string;
  role: string;
  status?: string;
  is_active?: boolean;
  tenant_id?: string;
  created_at?: string;
}

interface ImpersonationLog {
  id: string;
  admin_email?: string;
  admin_id?: string;
  target_user_email?: string;
  target_user_id?: string;
  reason?: string;
  started_at?: string;
  ended_at?: string;
  duration_minutes?: number;
}

const roleBadge: Record<string, string> = {
  super_admin: "bg-purple-500/10 text-purple-400 border-purple-500/30",
  admin: "bg-blue-500/10 text-blue-400 border-blue-500/30",
  teacher: "bg-emerald-500/10 text-emerald-400 border-emerald-500/30",
  student: "bg-indigo-500/10 text-indigo-400 border-indigo-500/30",
  parent: "bg-teal-500/10 text-teal-400 border-teal-500/30",
  institute_owner: "bg-amber-500/10 text-amber-400 border-amber-500/30",
  multi_campus_head: "bg-orange-500/10 text-orange-400 border-orange-500/30",
};

export default function UsersPage() {
  const [users, setUsers] = useState<User[]>([]);
  const [impersonationLog, setImpersonationLog] = useState<ImpersonationLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      setLoading(true);
      setError(null);
      const [usersRes, impRes] = await Promise.allSettled([
        saasOwnerApi.getUsers({ perPage: 100 }),
        saasOwnerApi.getImpersonationLog({ perPage: 50 }),
      ]);

      if (usersRes.status === "fulfilled") {
        const data = usersRes.value as unknown as Record<string, unknown>;
        setUsers((data?.items || data?.users || []) as User[]);
      }
      if (impRes.status === "fulfilled") {
        const data = impRes.value as unknown as Record<string, unknown>;
        setImpersonationLog((data?.items || data?.logs || []) as ImpersonationLog[]);
      }
    } catch (err) {
      console.error("Failed to fetch users:", err);
      setError("Failed to load users.");
    } finally {
      setLoading(false);
    }
  };

  const filteredUsers = users.filter(
    (u) =>
      u.email?.toLowerCase().includes(search.toLowerCase()) ||
      u.name?.toLowerCase().includes(search.toLowerCase()) ||
      u.first_name?.toLowerCase().includes(search.toLowerCase()) ||
      u.role?.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white">Users &amp; Impersonation</h1>
        <p className="text-gray-400 mt-1">Manage system users and view impersonation history.</p>
      </div>

      <Tabs defaultValue="users">
        <TabsList className="bg-gray-800/50 border border-gray-700">
          <TabsTrigger value="users" className="text-gray-300 data-[state=active]:text-white data-[state=active]:bg-gray-700">
            Users ({users.length})
          </TabsTrigger>
          <TabsTrigger value="impersonation" className="text-gray-300 data-[state=active]:text-white data-[state=active]:bg-gray-700">
            Impersonation Log ({impersonationLog.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="users">
          <Card className="border-gray-800 bg-[#0d0d14]">
            <CardHeader className="pb-3">
              <div className="relative w-full sm:w-80">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-500" />
                <Input
                  placeholder="Search users..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="pl-10 bg-gray-800/50 border-gray-700 text-white placeholder:text-gray-500"
                />
              </div>
            </CardHeader>
            <CardContent className="p-0">
              {loading ? (
                <div className="flex items-center justify-center py-12">
                  <Loader2 className="h-6 w-6 animate-spin text-blue-500" />
                  <span className="ml-2 text-gray-400">Loading users...</span>
                </div>
              ) : error ? (
                <div className="text-center py-12">
                  <p className="text-red-400 mb-3">{error}</p>
                  <Button onClick={fetchData} variant="outline" className="text-white border-gray-600">Retry</Button>
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow className="border-gray-800 hover:bg-transparent">
                      <TableHead className="text-gray-500">User</TableHead>
                      <TableHead className="text-gray-500">Role</TableHead>
                      <TableHead className="text-gray-500">Status</TableHead>
                      <TableHead className="text-gray-500 text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredUsers.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={4} className="text-center py-8 text-gray-500">
                          {search ? "No users match your search." : "No users found."}
                        </TableCell>
                      </TableRow>
                    ) : (
                      filteredUsers.map((user) => (
                        <TableRow key={user.id} className="border-gray-800 hover:bg-gray-800/30">
                          <TableCell>
                            <div>
                              <p className="font-medium text-white">
                                {user.name || `${user.first_name || ""} ${user.last_name || ""}`.trim() || user.email}
                              </p>
                              <p className="text-xs text-gray-500">{user.email}</p>
                            </div>
                          </TableCell>
                          <TableCell>
                            <Badge variant="outline" className={roleBadge[user.role] || "bg-gray-500/10 text-gray-400 border-gray-500/30"}>
                              {user.role}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            <Badge variant="outline" className={
                              (user.status === "active" || user.is_active)
                                ? "bg-green-500/10 text-green-400 border-green-500/30"
                                : "bg-red-500/10 text-red-400 border-red-500/30"
                            }>
                              {user.status || (user.is_active ? "Active" : "Inactive")}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-right">
                            <Button
                              variant="outline"
                              size="sm"
                              className="text-blue-400 border-blue-800 hover:bg-blue-900/20 hover:text-blue-300"
                            >
                              Impersonate
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="impersonation">
          <Card className="border-gray-800 bg-[#0d0d14]">
            <CardContent className="p-0 pt-4">
              <Table>
                <TableHeader>
                  <TableRow className="border-gray-800 hover:bg-transparent">
                    <TableHead className="text-gray-500">Admin</TableHead>
                    <TableHead className="text-gray-500">Target User</TableHead>
                    <TableHead className="text-gray-500">Reason</TableHead>
                    <TableHead className="text-gray-500">Started</TableHead>
                    <TableHead className="text-gray-500">Duration</TableHead>
                    <TableHead className="text-gray-500">Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {impersonationLog.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={6} className="text-center py-8 text-gray-500">
                        No impersonation sessions recorded.
                      </TableCell>
                    </TableRow>
                  ) : (
                    impersonationLog.map((imp) => (
                      <TableRow key={imp.id} className="border-gray-800 hover:bg-gray-800/30">
                        <TableCell>
                          <p className="text-sm text-white">{imp.admin_email || imp.admin_id || "—"}</p>
                        </TableCell>
                        <TableCell>
                          <p className="text-sm text-white">{imp.target_user_email || imp.target_user_id || "—"}</p>
                        </TableCell>
                        <TableCell>
                          <p className="text-sm text-gray-300">{imp.reason || "—"}</p>
                        </TableCell>
                        <TableCell className="text-sm text-gray-400">
                          {imp.started_at ? new Date(imp.started_at).toLocaleString() : "—"}
                        </TableCell>
                        <TableCell className="text-sm text-gray-400">
                          {imp.duration_minutes ? `${imp.duration_minutes}m` : "—"}
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline" className={
                            imp.ended_at
                              ? "bg-gray-500/10 text-gray-400 border-gray-500/30"
                              : "bg-yellow-500/10 text-yellow-400 border-yellow-500/30"
                          }>
                            {imp.ended_at ? "Ended" : "Active"}
                          </Badge>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
