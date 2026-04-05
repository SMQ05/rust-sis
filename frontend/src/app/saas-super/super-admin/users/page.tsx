/**
 * SaaS Super Admin - Global Users & Impersonation Page
 */

"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Users, Search, UserCog, Shield } from "lucide-react";

const users = [
  {
    id: "usr_001",
    email: "admin@greenfield.edu",
    name: "John Smith",
    role: "admin",
    tenant: "Greenfield Academy",
    lastLogin: "2024-03-12 10:30",
    status: "active",
  },
  {
    id: "usr_002",
    email: "principal@sunrise.edu",
    name: "Sarah Johnson",
    role: "principal",
    tenant: "Sunrise International",
    lastLogin: "2024-03-12 09:15",
    status: "active",
  },
];

export default function UsersPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white">Global Users & Impersonation</h1>
        <p className="text-gray-400 mt-1">Search and manage users across all tenants</p>
      </div>

      <Card className="bg-[#1a1a24] border-gray-800">
        <CardHeader>
          <div className="relative max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-500" />
            <Input
              placeholder="Search users by email or name..."
              className="pl-10 bg-[#0d0d14] border-gray-700 text-white"
            />
          </div>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {users.map((user) => (
              <div
                key={user.id}
                className="flex items-center justify-between p-4 rounded-lg bg-[#0d0d14] border border-gray-800"
              >
                <div className="flex items-center gap-4">
                  <div className="w-10 h-10 rounded-full bg-blue-600/20 flex items-center justify-center">
                    <Users className="w-5 h-5 text-blue-400" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-white">{user.name}</span>
                      <Badge variant="outline" className="bg-gray-800 text-gray-300">
                        {user.role}
                      </Badge>
                    </div>
                    <p className="text-sm text-gray-400">{user.email}</p>
                    <p className="text-xs text-gray-500 mt-0.5">
                      {user.tenant} • Last login: {user.lastLogin}
                    </p>
                  </div>
                </div>
                <Button size="sm" variant="outline" className="border-blue-500/50 text-blue-400">
                  <UserCog className="w-4 h-4 mr-2" />
                  Impersonate
                </Button>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Impersonation Log */}
      <Card className="bg-[#1a1a24] border-gray-800">
        <CardHeader>
          <CardTitle className="text-white flex items-center gap-2">
            <Shield className="w-4 h-4 text-yellow-400" />
            Recent Impersonation Requests
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-2 text-sm text-gray-400">
            <p>No recent impersonation requests</p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
