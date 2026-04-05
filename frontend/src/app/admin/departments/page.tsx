"use client";

import { useState } from "react";
import {
  Building2,
  Plus,
  Users,
  Mail,
  Phone,
  MoreHorizontal,
  Pencil,
  Trash2,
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

interface Department {
  id: string;
  name: string;
  code?: string;
  head_name?: string;
  email?: string;
  phone?: string;
  staff_count: number;
  is_active: boolean;
}

export default function DepartmentsPage() {
  const [departments] = useState<Department[]>([
    { id: "1", name: "Mathematics", code: "MATH", head_name: "Dr. Sarah Johnson", email: "math@school.edu", staff_count: 8, is_active: true },
    { id: "2", name: "Science", code: "SCI", head_name: "Dr. Michael Brown", email: "science@school.edu", staff_count: 12, is_active: true },
    { id: "3", name: "English", code: "ENG", head_name: "Jane Smith", email: "english@school.edu", staff_count: 6, is_active: true },
    { id: "4", name: "Administration", code: "ADM", staff_count: 5, is_active: true },
    { id: "5", name: "Library", code: "LIB", head_name: "Emily Davis", staff_count: 2, is_active: true },
  ]);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Departments</h1>
          <p className="text-slate-500">Manage school departments</p>
        </div>
        <Button>
          <Plus className="w-4 h-4 mr-2" />
          Create Department
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Building2 className="w-5 h-5" />
            All Departments ({departments.length})
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Department</TableHead>
                <TableHead>Head</TableHead>
                <TableHead>Contact</TableHead>
                <TableHead>Staff</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {departments.map((dept) => (
                <TableRow key={dept.id}>
                  <TableCell>
                    <div>
                      <p className="font-medium">{dept.name}</p>
                      {dept.code && (
                        <Badge variant="outline" className="text-xs mt-1">
                          {dept.code}
                        </Badge>
                      )}
                    </div>
                  </TableCell>
                  <TableCell>
                    {dept.head_name || <span className="text-slate-400">Not assigned</span>}
                  </TableCell>
                  <TableCell>
                    <div className="space-y-1">
                      {dept.email && (
                        <p className="text-sm flex items-center gap-1 text-slate-600">
                          <Mail className="w-3 h-3" />
                          {dept.email}
                        </p>
                      )}
                      {dept.phone && (
                        <p className="text-sm flex items-center gap-1 text-slate-600">
                          <Phone className="w-3 h-3" />
                          {dept.phone}
                        </p>
                      )}
                    </div>
                  </TableCell>
                  <TableCell>
                    <span className="flex items-center gap-1">
                      <Users className="w-4 h-4 text-slate-400" />
                      {dept.staff_count}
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
                        <DropdownMenuItem>
                          <Pencil className="w-4 h-4 mr-2" />
                          Edit
                        </DropdownMenuItem>
                        <DropdownMenuItem className="text-red-600">
                          <Trash2 className="w-4 h-4 mr-2" />
                          Delete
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
