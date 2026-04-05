"use client";

import { useState } from "react";
import Link from "next/link";
import {
  UserCog,
  Plus,
  Shield,
  Building2,
  MoreHorizontal,
  CheckCircle,
  XCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

interface SubAdmin {
  id: string;
  full_name: string;
  email: string;
  department_name?: string;
  permissions: string[];
  is_active: boolean;
  created_at: string;
}

export default function SubAdminsPage() {
  const [subAdmins] = useState<SubAdmin[]>([
    {
      id: "1",
      full_name: "Alice Johnson",
      email: "alice.j@school.edu",
      department_name: "Administration",
      permissions: ["Manage Staff", "Send Notifications"],
      is_active: true,
      created_at: "2024-01-15",
    },
    {
      id: "2",
      full_name: "Bob Williams",
      email: "bob.w@school.edu",
      department_name: "HR",
      permissions: ["View Approvals"],
      is_active: true,
      created_at: "2024-02-20",
    },
    {
      id: "3",
      full_name: "Carol Davis",
      email: "carol.d@school.edu",
      department_name: "Academics",
      permissions: ["Manage Departments", "Send Notifications"],
      is_active: false,
      created_at: "2024-01-10",
    },
  ]);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Sub-Admins</h1>
          <p className="text-slate-500">Manage delegated administrators</p>
        </div>
        <Button>
          <Plus className="w-4 h-4 mr-2" />
          Create Sub-Admin
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <UserCog className="w-5 h-5" />
            Sub-Admin Accounts ({subAdmins.length})
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Department</TableHead>
                <TableHead>Permissions</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {subAdmins.map((subAdmin) => (
                <TableRow key={subAdmin.id}>
                  <TableCell>
                    <div>
                      <p className="font-medium">{subAdmin.full_name}</p>
                      <p className="text-sm text-slate-500">{subAdmin.email}</p>
                    </div>
                  </TableCell>
                  <TableCell>
                    {subAdmin.department_name ? (
                      <span className="flex items-center gap-1">
                        <Building2 className="w-3 h-3 text-slate-400" />
                        {subAdmin.department_name}
                      </span>
                    ) : (
                      <span className="text-slate-400">-</span>
                    )}
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-wrap gap-1">
                      {subAdmin.permissions.map((perm) => (
                        <Badge key={perm} variant="outline" className="text-xs">
                          <Shield className="w-3 h-3 mr-1" />
                          {perm}
                        </Badge>
                      ))}
                    </div>
                  </TableCell>
                  <TableCell>
                    {subAdmin.is_active ? (
                      <Badge className="bg-green-100 text-green-700">
                        <CheckCircle className="w-3 h-3 mr-1" />
                        Active
                      </Badge>
                    ) : (
                      <Badge variant="secondary">
                        <XCircle className="w-3 h-3 mr-1" />
                        Disabled
                      </Badge>
                    )}
                  </TableCell>
                  <TableCell className="text-right">
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="sm">
                          <MoreHorizontal className="w-4 h-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem>Edit Permissions</DropdownMenuItem>
                        <DropdownMenuItem className="text-amber-600">
                          {subAdmin.is_active ? "Disable Account" : "Enable Account"}
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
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
