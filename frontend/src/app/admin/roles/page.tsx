"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Shield,
  Plus,
  Users,
  MoreHorizontal,
  CheckCircle,
  AlertTriangle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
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
import { Alert, AlertDescription } from "@/components/ui/alert";

interface Role {
  id: string;
  name: string;
  type: "system" | "custom";
  description: string;
  is_protected: boolean;
  user_count: number;
  permissions?: string[];
}

export default function RolesPage() {
  const [roles] = useState<Role[]>([
    { id: "1", name: "teacher", type: "system", description: "Teaching staff", is_protected: false, user_count: 28 },
    { id: "2", name: "attendance_clerk", type: "system", description: "Manages attendance", is_protected: false, user_count: 3 },
    { id: "3", name: "librarian", type: "system", description: "Library management", is_protected: false, user_count: 2 },
    { id: "4", name: "nurse", type: "system", description: "Health services", is_protected: false, user_count: 1 },
    { id: "5", name: "counselor", type: "system", description: "Student counseling", is_protected: false, user_count: 2 },
    { id: "6", name: "hr", type: "system", description: "Human resources", is_protected: false, user_count: 1 },
    { id: "7", name: "bursar", type: "system", description: "Financial management", is_protected: true, user_count: 1 },
    { id: "8", name: "exam_admin", type: "system", description: "Exam management", is_protected: true, user_count: 1 },
    { id: "9", name: "admission_officer", type: "custom", description: "Custom role for admissions", is_protected: false, user_count: 2, permissions: ["Student Registration", "Event Coordination"] },
  ]);

  const systemRoles = roles.filter((r) => r.type === "system");
  const customRoles = roles.filter((r) => r.type === "custom");

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Role Management</h1>
          <p className="text-slate-500">Assign and manage staff roles</p>
        </div>
        <Link href="/admin/roles/create">
          <Button>
            <Plus className="w-4 h-4 mr-2" />
            Create Custom Role
          </Button>
        </Link>
      </div>

      <Alert className="bg-amber-50 border-amber-200">
        <AlertTriangle className="w-4 h-4 text-amber-600" />
        <AlertDescription className="text-amber-800">
          <span className="font-medium">Protected roles</span> (Bursar, Exam Admin) require Institute Owner approval to assign.
        </AlertDescription>
      </Alert>

      {/* System Roles */}
      <Card>
        <CardHeader>
          <CardTitle>System Roles</CardTitle>
          <CardDescription>Built-in roles for the institution</CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Role</TableHead>
                <TableHead>Description</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Users</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {systemRoles.map((role) => (
                <TableRow key={role.id}>
                  <TableCell className="font-medium capitalize">{role.name.replace("_", " ")}</TableCell>
                  <TableCell>{role.description}</TableCell>
                  <TableCell>
                    {role.is_protected ? (
                      <Badge variant="outline" className="text-amber-600 border-amber-200">
                        <AlertTriangle className="w-3 h-3 mr-1" />
                        Protected
                      </Badge>
                    ) : (
                      <Badge variant="outline" className="text-green-600 border-green-200">
                        <CheckCircle className="w-3 h-3 mr-1" />
                        Available
                      </Badge>
                    )}
                  </TableCell>
                  <TableCell>
                    <span className="flex items-center gap-1">
                      <Users className="w-4 h-4 text-slate-400" />
                      {role.user_count}
                    </span>
                  </TableCell>
                  <TableCell className="text-right">
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="sm">
                          <MoreHorizontal className="w-4 h-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem>View Details</DropdownMenuItem>
                        <DropdownMenuItem>View Users</DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Custom Roles */}
      <Card>
        <CardHeader>
          <CardTitle>Custom Roles</CardTitle>
          <CardDescription>Roles created by you for specific needs</CardDescription>
        </CardHeader>
        <CardContent>
          {customRoles.length === 0 ? (
            <div className="text-center py-8">
              <Shield className="w-12 h-12 text-slate-300 mx-auto mb-3" />
              <p className="text-slate-600">No custom roles created yet</p>
              <Link href="/admin/roles/create">
                <Button variant="link">Create your first custom role</Button>
              </Link>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Role</TableHead>
                  <TableHead>Description</TableHead>
                  <TableHead>Permissions</TableHead>
                  <TableHead>Users</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {customRoles.map((role) => (
                  <TableRow key={role.id}>
                    <TableCell className="font-medium">{role.name}</TableCell>
                    <TableCell>{role.description}</TableCell>
                    <TableCell>
                      <div className="flex flex-wrap gap-1">
                        {role.permissions?.map((perm) => (
                          <Badge key={perm} variant="outline" className="text-xs">
                            {perm}
                          </Badge>
                        ))}
                      </div>
                    </TableCell>
                    <TableCell>
                      <span className="flex items-center gap-1">
                        <Users className="w-4 h-4 text-slate-400" />
                        {role.user_count}
                      </span>
                    </TableCell>
                    <TableCell className="text-right">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="sm">
                            <MoreHorizontal className="w-4 h-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem>Edit Role</DropdownMenuItem>
                          <DropdownMenuItem>View Users</DropdownMenuItem>
                          <DropdownMenuItem className="text-red-600">Delete Role</DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
