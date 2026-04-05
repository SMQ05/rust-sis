"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Plus,
  Search,
  Filter,
  Download,
  Eye,
  Edit,
  Trash2,
} from "lucide-react";
import {
  WhiteBox,
  PrimaryButton,
  DataTable,
  type TableColumn,
} from "@/components/infix";
import { useStaff } from "@/hooks/useInfixData";

// ============================================
// Types
// ============================================

interface Staff {
  id: string;
  staff_no: string;
  first_name: string;
  last_name: string;
  email: string;
  phone?: string;
  department_name?: string;
  designation_name?: string;
  role_name?: string;
  is_active: boolean;
}

// ============================================
// Status Badge Component
// ============================================

function StatusBadge({ active }: { active: boolean }) {
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
        active
          ? "bg-green-100 text-green-800"
          : "bg-red-100 text-red-800"
      }`}
    >
      {active ? "Active" : "Inactive"}
    </span>
  );
}

// ============================================
// Main Page Component
// ============================================

export default function StaffListPage() {
  const router = useRouter();
  const [page, setPage] = useState(1);
  const [searchQuery, setSearchQuery] = useState("");
  const [perPage, setPerPage] = useState(25);

  const { data, isLoading } = useStaff({
    page,
    per_page: perPage,
    search: searchQuery,
  });

  const columns: TableColumn<Staff>[] = [
    {
      key: "staff_no",
      header: "Staff No",
      sortable: true,
    },
    {
      key: "name",
      header: "Name",
      render: (row) => (
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-full bg-gradient-to-br from-[#4caf50] to-[#45a049] flex items-center justify-center text-white text-xs font-medium">
            {row.first_name.charAt(0)}{row.last_name.charAt(0)}
          </div>
          <span>{row.first_name} {row.last_name}</span>
        </div>
      ),
    },
    {
      key: "department",
      header: "Department",
      render: (row) => row.department_name || "-",
    },
    {
      key: "designation",
      header: "Designation",
      render: (row) => row.designation_name || "-",
    },
    {
      key: "role",
      header: "Role",
      render: (row) => row.role_name || "-",
    },
    {
      key: "email",
      header: "Email",
    },
    {
      key: "phone",
      header: "Phone",
      render: (row) => row.phone || "-",
    },
    {
      key: "status",
      header: "Status",
      render: (row) => <StatusBadge active={row.is_active} />,
    },
  ];

  const actions = [
    {
      icon: <Eye size={16} />,
      label: "View",
      onClick: (row: Staff) => router.push(`/infix/admin/hr/staff/view/${row.id}`),
      variant: "primary" as const,
    },
    {
      icon: <Edit size={16} />,
      label: "Edit",
      onClick: (row: Staff) => router.push(`/infix/admin/hr/staff/edit/${row.id}`),
      variant: "info" as const,
    },
    {
      icon: <Trash2 size={16} />,
      label: "Delete",
      onClick: (row: Staff) => {
        // Handle delete
        console.log("Delete staff:", row.id);
      },
      variant: "danger" as const,
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <WhiteBox padding="md">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-[#415094]">Staff List</h2>
            <p className="text-sm text-[#828bb2]">
              Manage all staff members in the system
            </p>
          </div>
          <div className="flex items-center gap-3">
            <PrimaryButton
              variant="secondary"
              leftIcon={<Download size={18} />}
            >
              Export
            </PrimaryButton>
            <PrimaryButton
              variant="success"
              leftIcon={<Plus size={18} />}
              onClick={() => router.push("/infix/admin/hr/staff/add")}
            >
              Add Staff
            </PrimaryButton>
          </div>
        </div>
      </WhiteBox>

      {/* Filters */}
      <WhiteBox padding="md">
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex-1 min-w-[200px]">
            <div className="relative">
              <Search
                size={18}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-[#828bb2]"
              />
              <input
                type="text"
                placeholder="Search staff..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full h-10 pl-10 pr-4 border border-[#e0e0e0] rounded text-sm focus:outline-none focus:border-[#7c32ff]"
              />
            </div>
          </div>
          <PrimaryButton variant="secondary" leftIcon={<Filter size={18} />}>
            Filters
          </PrimaryButton>
        </div>
      </WhiteBox>

      {/* Table */}
      <DataTable
        columns={columns}
        data={data?.items || []}
        actions={actions}
        loading={isLoading}
        keyExtractor={(row) => row.id}
        emptyMessage="No staff members found"
        pagination={
          data
            ? {
                page,
                perPage,
                total: data.total,
                onPageChange: setPage,
                onPerPageChange: setPerPage,
              }
            : undefined
        }
      />
    </div>
  );
}
