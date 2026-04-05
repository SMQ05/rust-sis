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
import { useStudents } from "@/hooks/useInfixData";

// ============================================
// Types
// ============================================

interface Student {
  id: string;
  student_no: string;
  first_name: string;
  last_name: string;
  email: string;
  phone?: string;
  class_name?: string;
  section_name?: string;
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

export default function StudentListPage() {
  const router = useRouter();
  const [page, setPage] = useState(1);
  const [searchQuery, setSearchQuery] = useState("");
  const [perPage, setPerPage] = useState(25);

  const { data, isLoading } = useStudents({
    page,
    per_page: perPage,
    search: searchQuery,
  });

  const columns: TableColumn<Student>[] = [
    {
      key: "student_no",
      header: "Student No",
      sortable: true,
    },
    {
      key: "name",
      header: "Name",
      render: (row) => (
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-full bg-gradient-to-br from-[#7c32ff] to-[#c738d8] flex items-center justify-center text-white text-xs font-medium">
            {row.first_name.charAt(0)}{row.last_name.charAt(0)}
          </div>
          <span>{row.first_name} {row.last_name}</span>
        </div>
      ),
    },
    {
      key: "class",
      header: "Class",
      render: (row) => row.class_name || "-",
    },
    {
      key: "section",
      header: "Section",
      render: (row) => row.section_name || "-",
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
      onClick: (row: Student) => router.push(`/infix/admin/students/view/${row.id}`),
      variant: "primary" as const,
    },
    {
      icon: <Edit size={16} />,
      label: "Edit",
      onClick: (row: Student) => router.push(`/infix/admin/students/edit/${row.id}`),
      variant: "info" as const,
    },
    {
      icon: <Trash2 size={16} />,
      label: "Delete",
      onClick: (row: Student) => {
        // Handle delete
        console.log("Delete student:", row.id);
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
            <h2 className="text-lg font-semibold text-[#415094]">Student List</h2>
            <p className="text-sm text-[#828bb2]">
              Manage all students in the system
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
              variant="primary"
              leftIcon={<Plus size={18} />}
              onClick={() => router.push("/infix/admin/students/admission")}
            >
              Add Student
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
                placeholder="Search students..."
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
        emptyMessage="No students found"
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
