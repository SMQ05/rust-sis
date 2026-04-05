"use client";

import React, { useState } from "react";
import { cn } from "@/lib/utils";
import {
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  Search,
  MoreHorizontal,
  Loader2,
} from "lucide-react";
import { PrimaryInput } from "./PrimaryInput";
import { IconButton } from "./PrimaryButton";
import { SelectOption } from "./PrimarySelect";

// ============================================
// Types
// ============================================

export interface TableColumn<T = any> {
  key: string;
  header: string;
  width?: string;
  sortable?: boolean;
  align?: "left" | "center" | "right";
  render?: (row: T) => React.ReactNode;
}

export interface TableAction<T = any> {
  icon: React.ReactNode;
  label: string;
  onClick: (row: T) => void;
  variant?: "primary" | "danger" | "warning" | "info" | "default";
  show?: (row: T) => boolean;
}

interface DataTableProps<T = any> {
  columns: TableColumn<T>[];
  data: T[];
  actions?: TableAction<T>[];
  loading?: boolean;
  emptyMessage?: string;
  keyExtractor: (row: T) => string;
  sortable?: boolean;
  pagination?: {
    page: number;
    perPage: number;
    total: number;
    onPageChange: (page: number) => void;
    onPerPageChange?: (perPage: number) => void;
  };
  searchable?: boolean;
  onSearch?: (query: string) => void;
  selection?: {
    selectedIds: string[];
    onSelectionChange: (selectedIds: string[]) => void;
  };
  rowClassName?: (row: T) => string;
  onRowClick?: (row: T) => void;
}

// ============================================
// Data Table Component
// ============================================

export function DataTable<T>({
  columns,
  data,
  actions,
  loading = false,
  emptyMessage = "No data available",
  keyExtractor,
  sortable = false,
  pagination,
  searchable = false,
  onSearch,
  selection,
  rowClassName,
  onRowClick,
}: DataTableProps<T>) {
  const [sortConfig, setSortConfig] = useState<{
    key: string;
    direction: "asc" | "desc";
  } | null>(null);
  const [searchQuery, setSearchQuery] = useState("");

  // Handle sort
  const handleSort = (key: string) => {
    if (!sortable) return;

    setSortConfig((current) => {
      if (current?.key === key) {
        return {
          key,
          direction: current.direction === "asc" ? "desc" : "asc",
        };
      }
      return { key, direction: "asc" };
    });
  };

  // Get sort icon
  const getSortIcon = (key: string) => {
    if (!sortable) return null;
    if (sortConfig?.key !== key) {
      return <ArrowUpDown size={14} className="text-[#a0a0a0]" />;
    }
    return sortConfig.direction === "asc" ? (
      <ArrowUp size={14} className="text-[#7c32ff]" />
    ) : (
      <ArrowDown size={14} className="text-[#7c32ff]" />
    );
  };

  // Handle search
  const handleSearch = (value: string) => {
    setSearchQuery(value);
    onSearch?.(value);
  };

  // Handle selection
  const handleSelectAll = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!selection) return;
    if (e.target.checked) {
      selection.onSelectionChange(data.map((row) => keyExtractor(row)));
    } else {
      selection.onSelectionChange([]);
    }
  };

  const handleSelectRow = (id: string, checked: boolean) => {
    if (!selection) return;
    if (checked) {
      selection.onSelectionChange([...selection.selectedIds, id]);
    } else {
      selection.onSelectionChange(
        selection.selectedIds.filter((selectedId) => selectedId !== id)
      );
    }
  };

  const allSelected =
    data.length > 0 && selection?.selectedIds.length === data.length;
  const someSelected =
    selection && selection.selectedIds.length > 0 && selection.selectedIds.length < data.length;

  // Pagination calculations
  const totalPages = pagination ? Math.ceil(pagination.total / pagination.perPage) : 1;
  const startItem = pagination
    ? (pagination.page - 1) * pagination.perPage + 1
    : 1;
  const endItem = pagination
    ? Math.min(pagination.page * pagination.perPage, pagination.total)
    : data.length;

  return (
    <div className="infix-white-box overflow-hidden">
      {/* Search Bar */}
      {(searchable || selection) && (
        <div className="p-4 border-b border-[#e5e5e5] flex items-center justify-between gap-4">
          {searchable && (
            <div className="flex-1 max-w-md">
              <div className="relative">
                <Search
                  size={18}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-[#828bb2]"
                />
                <input
                  type="text"
                  placeholder="Search..."
                  value={searchQuery}
                  onChange={(e) => handleSearch(e.target.value)}
                  className="w-full h-10 pl-10 pr-4 border border-[#e0e0e0] rounded text-sm focus:outline-none focus:border-[#7c32ff]"
                />
              </div>
            </div>
          )}
          {selection && selection.selectedIds.length > 0 && (
            <div className="text-sm text-[#415094]">
              {selection.selectedIds.length} item(s) selected
            </div>
          )}
        </div>
      )}

      {/* Table */}
      <div className="infix-table-wrapper">
        <table className="infix-table">
          <thead>
            <tr>
              {selection && (
                <th className="w-12">
                  <input
                    type="checkbox"
                    checked={allSelected}
                    ref={(input) => {
                      if (input) {
                        input.indeterminate = someSelected || false;
                      }
                    }}
                    onChange={handleSelectAll}
                    className="w-4 h-4 rounded border-[#e0e0e0] text-[#7c32ff] focus:ring-[#7c32ff]"
                  />
                </th>
              )}
              {columns.map((column) => (
                <th
                  key={column.key}
                  style={{ width: column.width }}
                  className={cn(
                    column.sortable && "cursor-pointer select-none",
                    column.align === "center" && "text-center",
                    column.align === "right" && "text-right"
                  )}
                  onClick={() => handleSort(column.key)}
                >
                  <div
                    className={cn(
                      "flex items-center gap-2",
                      column.align === "center" && "justify-center",
                      column.align === "right" && "justify-end"
                    )}
                  >
                    {column.header}
                    {column.sortable && getSortIcon(column.key)}
                  </div>
                </th>
              ))}
              {actions && <th className="text-right">Actions</th>}
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td
                  colSpan={
                    columns.length +
                    (selection ? 1 : 0) +
                    (actions ? 1 : 0)
                  }
                  className="text-center py-12"
                >
                  <div className="flex flex-col items-center gap-3">
                    <Loader2 size={32} className="animate-spin text-[#7c32ff]" />
                    <span className="text-[#828bb2]">Loading...</span>
                  </div>
                </td>
              </tr>
            ) : data.length === 0 ? (
              <tr>
                <td
                  colSpan={
                    columns.length +
                    (selection ? 1 : 0) +
                    (actions ? 1 : 0)
                  }
                  className="text-center py-12"
                >
                  <div className="flex flex-col items-center gap-3">
                    <div className="w-16 h-16 rounded-full bg-[#f5f5f5] flex items-center justify-center">
                      <Search size={24} className="text-[#a0a0a0]" />
                    </div>
                    <span className="text-[#828bb2]">{emptyMessage}</span>
                  </div>
                </td>
              </tr>
            ) : (
              data.map((row) => {
                const rowId = keyExtractor(row);
                const isSelected = selection?.selectedIds.includes(rowId);

                return (
                  <tr
                    key={rowId}
                    className={cn(
                      isSelected && "bg-[#f9f5ff]",
                      onRowClick && "cursor-pointer",
                      rowClassName?.(row)
                    )}
                    onClick={() => onRowClick?.(row)}
                  >
                    {selection && (
                      <td onClick={(e) => e.stopPropagation()}>
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={(e) =>
                            handleSelectRow(rowId, e.target.checked)
                          }
                          className="w-4 h-4 rounded border-[#e0e0e0] text-[#7c32ff] focus:ring-[#7c32ff]"
                        />
                      </td>
                    )}
                    {columns.map((column) => (
                      <td
                        key={`${rowId}-${column.key}`}
                        className={cn(
                          column.align === "center" && "text-center",
                          column.align === "right" && "text-right"
                        )}
                      >
                        {column.render
                          ? column.render(row)
                          : (row as any)[column.key]}
                      </td>
                    ))}
                    {actions && (
                      <td className="text-right">
                        <div
                          className="infix-table-actions justify-end"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {actions.map(
                            (action, index) =>
                              (!action.show || action.show(row)) && (
                                <button
                                  key={index}
                                  onClick={() => action.onClick(row)}
                                  className={cn(
                                    "infix-table-action",
                                    action.variant === "danger" && "delete"
                                  )}
                                  title={action.label}
                                >
                                  {action.icon}
                                </button>
                              )
                          )}
                        </div>
                      </td>
                    )}
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      {pagination && (
        <div className="px-4 py-4 border-t border-[#e5e5e5] flex flex-wrap items-center justify-between gap-4">
          <div className="text-sm text-[#828bb2]">
            Showing {startItem} to {endItem} of {pagination.total} entries
          </div>

          <div className="flex items-center gap-2">
            {/* First Page */}
            <IconButton
              icon={<ChevronsLeft size={18} />}
              variant="ghost"
              size="sm"
              onClick={() => pagination.onPageChange(1)}
              disabled={pagination.page === 1 || loading}
            />

            {/* Previous Page */}
            <IconButton
              icon={<ChevronLeft size={18} />}
              variant="ghost"
              size="sm"
              onClick={() => pagination.onPageChange(pagination.page - 1)}
              disabled={pagination.page === 1 || loading}
            />

            {/* Page Numbers */}
            {Array.from({ length: totalPages }, (_, i) => i + 1)
              .filter(
                (page) =>
                  page === 1 ||
                  page === totalPages ||
                  (page >= pagination.page - 1 && page <= pagination.page + 1)
              )
              .map((page, index, array) => (
                <React.Fragment key={page}>
                  {index > 0 && array[index - 1] !== page - 1 && (
                    <span className="text-[#828bb2] px-2">...</span>
                  )}
                  <button
                    onClick={() => pagination.onPageChange(page)}
                    disabled={loading}
                    className={cn(
                      "w-9 h-9 rounded-lg text-sm font-medium transition-colors",
                      pagination.page === page
                        ? "bg-gradient-to-r from-[#7c32ff] to-[#c738d8] text-white"
                        : "text-[#415094] hover:bg-[#f5f5f5]"
                    )}
                  >
                    {page}
                  </button>
                </React.Fragment>
              ))}

            {/* Next Page */}
            <IconButton
              icon={<ChevronRight size={18} />}
              variant="ghost"
              size="sm"
              onClick={() => pagination.onPageChange(pagination.page + 1)}
              disabled={pagination.page === totalPages || loading}
            />

            {/* Last Page */}
            <IconButton
              icon={<ChevronsRight size={18} />}
              variant="ghost"
              size="sm"
              onClick={() => pagination.onPageChange(totalPages)}
              disabled={pagination.page === totalPages || loading}
            />
          </div>

          {/* Per Page Selector */}
          {pagination.onPerPageChange && (
            <div className="flex items-center gap-2 text-sm">
              <span className="text-[#828bb2]">Show</span>
              <select
                value={pagination.perPage}
                onChange={(e) =>
                  pagination.onPerPageChange?.(parseInt(e.target.value))
                }
                disabled={loading}
                className="h-9 px-3 border border-[#e0e0e0] rounded text-sm focus:outline-none focus:border-[#7c32ff]"
              >
                {[10, 25, 50, 100].map((size) => (
                  <option key={size} value={size}>
                    {size}
                  </option>
                ))}
              </select>
              <span className="text-[#828bb2]">entries</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ============================================
// Simple Table Component
// ============================================

interface SimpleTableProps {
  headers: string[];
  rows: React.ReactNode[][];
  className?: string;
}

export function SimpleTable({ headers, rows, className }: SimpleTableProps) {
  return (
    <div className={cn("infix-table-wrapper", className)}>
      <table className="infix-table">
        <thead>
          <tr>
            {headers.map((header, index) => (
              <th key={index}>{header}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, rowIndex) => (
            <tr key={rowIndex}>
              {row.map((cell, cellIndex) => (
                <td key={cellIndex}>{cell}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
