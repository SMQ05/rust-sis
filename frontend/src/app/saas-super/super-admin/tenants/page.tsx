/**
 * SaaS Super Admin - Tenants Management Page
 * 
 * TanStack Table v8 with sortable, filterable, paginated data
 */

"use client";

import { useState } from "react";
import {
  useReactTable,
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  flexRender,
  createColumnHelper,
  type SortingState,
} from "@tanstack/react-table";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
import {
  Building2,
  Search,
  MoreHorizontal,
  Eye,
  UserCog,
  Trash2,
  Download,
  Plus,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
} from "lucide-react";

interface Tenant {
  id: string;
  name: string;
  customDomain: string | null;
  ownerEmail: string;
  plan: "free" | "starter" | "professional" | "enterprise";
  studentCount: number;
  status: "active" | "trial" | "suspended" | "deleted";
  createdAt: string;
  lastActivity: string;
}

const mockTenants: Tenant[] = [
  {
    id: "ten_001",
    name: "Greenfield Academy",
    customDomain: "portal.greenfield.edu",
    ownerEmail: "admin@greenfield.edu",
    plan: "enterprise",
    studentCount: 2450,
    status: "active",
    createdAt: "2023-01-15",
    lastActivity: "2 minutes ago",
  },
  {
    id: "ten_002",
    name: "Sunrise International School",
    customDomain: null,
    ownerEmail: "principal@sunrise.edu",
    plan: "professional",
    studentCount: 1820,
    status: "active",
    createdAt: "2023-03-22",
    lastActivity: "5 minutes ago",
  },
  {
    id: "ten_003",
    name: "St. Mary's High School",
    customDomain: "stmarys.sis.app",
    ownerEmail: "admin@stmarys.edu",
    plan: "starter",
    studentCount: 890,
    status: "trial",
    createdAt: "2024-01-10",
    lastActivity: "1 hour ago",
  },
];

const columnHelper = createColumnHelper<Tenant>();

const planColors = {
  free: "bg-gray-500/10 text-gray-400 border-gray-500/30",
  starter: "bg-blue-500/10 text-blue-400 border-blue-500/30",
  professional: "bg-purple-500/10 text-purple-400 border-purple-500/30",
  enterprise: "bg-green-500/10 text-green-400 border-green-500/30",
};

const statusColors = {
  active: "bg-green-500/10 text-green-400 border-green-500/30",
  trial: "bg-yellow-500/10 text-yellow-400 border-yellow-500/30",
  suspended: "bg-red-500/10 text-red-400 border-red-500/30",
  deleted: "bg-gray-500/10 text-gray-400 border-gray-500/30",
};

export default function TenantsPage() {
  const [sorting, setSorting] = useState<SortingState>([]);
  const [globalFilter, setGlobalFilter] = useState("");
  const [rowSelection, setRowSelection] = useState({});

  const columns = [
    columnHelper.accessor("name", {
      header: "Tenant Name",
      cell: (info) => (
        <div>
          <p className="font-medium text-white">{info.getValue()}</p>
          <p className="text-xs text-gray-500">{info.row.original.id}</p>
        </div>
      ),
    }),
    columnHelper.accessor("customDomain", {
      header: "Custom Domain",
      cell: (info) => info.getValue() || "—",
    }),
    columnHelper.accessor("ownerEmail", {
      header: "Owner Email",
      cell: (info) => info.getValue(),
    }),
    columnHelper.accessor("plan", {
      header: "Plan",
      cell: (info) => (
        <Badge
          variant="outline"
          className={planColors[info.getValue()]}
        >
          {info.getValue()}
        </Badge>
      ),
    }),
    columnHelper.accessor("studentCount", {
      header: "Students",
      cell: (info) => info.getValue().toLocaleString(),
    }),
    columnHelper.accessor("status", {
      header: "Status",
      cell: (info) => (
        <Badge
          variant="outline"
          className={statusColors[info.getValue()]}
        >
          {info.getValue()}
        </Badge>
      ),
    }),
    columnHelper.accessor("createdAt", {
      header: "Created",
      cell: (info) => info.getValue(),
    }),
    columnHelper.accessor("lastActivity", {
      header: "Last Activity",
      cell: (info) => info.getValue(),
    }),
    columnHelper.display({
      id: "actions",
      header: "Actions",
      cell: (info) => (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="sm" className="h-8 w-8 p-0">
              <MoreHorizontal className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            align="end"
            className="bg-[#1a1a24] border-gray-800"
          >
            <DropdownMenuItem className="text-gray-300 focus:text-white focus:bg-gray-800">
              <Eye className="mr-2 h-4 w-4" />
              View Details
            </DropdownMenuItem>
            <DropdownMenuItem className="text-gray-300 focus:text-white focus:bg-gray-800">
              <UserCog className="mr-2 h-4 w-4" />
              Impersonate
            </DropdownMenuItem>
            <DropdownMenuItem className="text-gray-300 focus:text-white focus:bg-gray-800">
              <Download className="mr-2 h-4 w-4" />
              Export Data
            </DropdownMenuItem>
            <DropdownMenuItem className="text-red-400 focus:text-red-400 focus:bg-red-500/10">
              <Trash2 className="mr-2 h-4 w-4" />
              Delete (Soft)
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      ),
    }),
  ];

  const table = useReactTable({
    data: mockTenants,
    columns,
    state: {
      sorting,
      globalFilter,
      rowSelection,
    },
    onSortingChange: setSorting,
    onGlobalFilterChange: setGlobalFilter,
    onRowSelectionChange: setRowSelection,
    getCoreRowModel: getCoreRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    getSortedRowModel: getSortedRowModel(),
    enableRowSelection: true,
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Tenants Management</h1>
          <p className="text-gray-400 mt-1">
            Manage all tenant accounts and their configurations
          </p>
        </div>
        <Button className="bg-blue-600 hover:bg-blue-700">
          <Plus className="w-4 h-4 mr-2" />
          Create Tenant
        </Button>
      </div>

      <Card className="bg-[#1a1a24] border-gray-800">
        <CardHeader className="pb-4">
          <div className="flex items-center justify-between gap-4">
            <div className="relative flex-1 max-w-sm">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-500" />
              <Input
                value={globalFilter}
                onChange={(e) => setGlobalFilter(e.target.value)}
                placeholder="Search tenants..."
                className="pl-10 bg-[#0d0d14] border-gray-700 text-white"
              />
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                className="border-gray-700 text-gray-300 hover:bg-gray-800"
                disabled={Object.keys(rowSelection).length === 0}
              >
                Bulk Actions
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="rounded-md border border-gray-800">
            <Table>
              <TableHeader>
                {table.getHeaderGroups().map((headerGroup) => (
                  <TableRow
                    key={headerGroup.id}
                    className="border-gray-800 hover:bg-transparent"
                  >
                    {headerGroup.headers.map((header) => (
                      <TableHead
                        key={header.id}
                        className="text-gray-400"
                        onClick={header.column.getToggleSortingHandler()}
                      >
                        {flexRender(
                          header.column.columnDef.header,
                          header.getContext()
                        )}
                      </TableHead>
                    ))}
                  </TableRow>
                ))}
              </TableHeader>
              <TableBody>
                {table.getRowModel().rows.length ? (
                  table.getRowModel().rows.map((row) => (
                    <TableRow
                      key={row.id}
                      className="border-gray-800 hover:bg-gray-800/50"
                    >
                      {row.getVisibleCells().map((cell) => (
                        <TableCell key={cell.id} className="text-gray-300">
                          {flexRender(
                            cell.column.columnDef.cell,
                            cell.getContext()
                          )}
                        </TableCell>
                      ))}
                    </TableRow>
                  ))
                ) : (
                  <TableRow>
                    <TableCell
                      colSpan={columns.length}
                      className="h-24 text-center text-gray-500"
                    >
                      No tenants found.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>

          {/* Pagination */}
          <div className="flex items-center justify-between mt-4">
            <div className="text-sm text-gray-500">
              Showing {table.getRowModel().rows.length} of{" "}
              {mockTenants.length} tenants
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                className="border-gray-700"
                onClick={() => table.setPageIndex(0)}
                disabled={!table.getCanPreviousPage()}
              >
                <ChevronsLeft className="h-4 w-4" />
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="border-gray-700"
                onClick={() => table.previousPage()}
                disabled={!table.getCanPreviousPage()}
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <span className="text-sm text-gray-400">
                Page {table.getState().pagination.pageIndex + 1} of{" "}
                {table.getPageCount()}
              </span>
              <Button
                variant="outline"
                size="sm"
                className="border-gray-700"
                onClick={() => table.nextPage()}
                disabled={!table.getCanNextPage()}
              >
                <ChevronRight className="h-4 w-4" />
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="border-gray-700"
                onClick={() => table.setPageIndex(table.getPageCount() - 1)}
                disabled={!table.getCanNextPage()}
              >
                <ChevronsRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
