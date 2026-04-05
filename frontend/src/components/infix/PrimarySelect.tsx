"use client";

import React, { forwardRef } from "react";
import { cn } from "@/lib/utils";

// ============================================
// Types
// ============================================

export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

interface PrimarySelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  error?: string;
  hint?: string;
  required?: boolean;
  options: SelectOption[];
  placeholder?: string;
  loading?: boolean;
}

// ============================================
// Primary Select Component
// ============================================

export const PrimarySelect = forwardRef<HTMLSelectElement, PrimarySelectProps>(
  (
    {
      label,
      error,
      hint,
      required,
      options,
      placeholder = "Select an option",
      loading = false,
      className,
      disabled,
      ...props
    },
    ref
  ) => {
    return (
      <div className="infix-input-group">
        {label && (
          <label className="infix-input-label">
            {label}
            {required && <span className="required">*</span>}
          </label>
        )}
        <div className="infix-select-wrapper">
          <select
            ref={ref}
            className={cn("infix-select", error && "error", className)}
            disabled={disabled || loading}
            {...props}
          >
            {loading ? (
              <option value="">Loading...</option>
            ) : (
              <>
                <option value="">{placeholder}</option>
                {options.map((option) => (
                  <option
                    key={option.value}
                    value={option.value}
                    disabled={option.disabled}
                  >
                    {option.label}
                  </option>
                ))}
              </>
            )}
          </select>
        </div>
        {hint && !error && <p className="infix-input-hint">{hint}</p>}
        {error && <p className="infix-input-error">{error}</p>}
      </div>
    );
  }
);

PrimarySelect.displayName = "PrimarySelect";

// ============================================
// Primary Multi-Select Component
// ============================================

interface PrimaryMultiSelectProps {
  label?: string;
  error?: string;
  hint?: string;
  required?: boolean;
  options: SelectOption[];
  value: string[];
  onChange: (value: string[]) => void;
  placeholder?: string;
  loading?: boolean;
  disabled?: boolean;
}

export function PrimaryMultiSelect({
  label,
  error,
  hint,
  required,
  options,
  value,
  onChange,
  placeholder = "Select options",
  loading = false,
  disabled,
}: PrimaryMultiSelectProps) {
  const handleChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const selectedOptions = Array.from(e.target.selectedOptions).map(
      (option) => option.value
    );
    onChange(selectedOptions);
  };

  return (
    <div className="infix-input-group">
      {label && (
        <label className="infix-input-label">
          {label}
          {required && <span className="required">*</span>}
        </label>
      )}
      <select
        multiple
        value={value}
        onChange={handleChange}
        disabled={disabled || loading}
        className={cn(
          "infix-input min-h-[120px] py-2",
          error && "error"
        )}
      >
        {loading ? (
          <option disabled>Loading...</option>
        ) : (
          options.map((option) => (
            <option
              key={option.value}
              value={option.value}
              disabled={option.disabled}
            >
              {option.label}
            </option>
          ))
        )}
      </select>
      {hint && !error && <p className="infix-input-hint">{hint}</p>}
      {error && <p className="infix-input-error">{error}</p>}
    </div>
  );
}

// ============================================
// Searchable Select Component (Custom)
// ============================================

import { useState, useRef, useEffect } from "react";
import { ChevronDown, Search, X } from "lucide-react";

interface SearchableSelectProps {
  label?: string;
  error?: string;
  hint?: string;
  required?: boolean;
  options: SelectOption[];
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  loading?: boolean;
  disabled?: boolean;
  searchable?: boolean;
  clearable?: boolean;
}

export function SearchableSelect({
  label,
  error,
  hint,
  required,
  options,
  value,
  onChange,
  placeholder = "Select an option",
  loading = false,
  disabled,
  searchable = true,
  clearable = true,
}: SearchableSelectProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const containerRef = useRef<HTMLDivElement>(null);
  
  const selectedOption = options.find((opt) => opt.value === value);
  
  const filteredOptions = options.filter((option) =>
    option.label.toLowerCase().includes(searchQuery.toLowerCase())
  );

  // Close dropdown when clicking outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleSelect = (optionValue: string) => {
    onChange(optionValue);
    setIsOpen(false);
    setSearchQuery("");
  };

  const handleClear = (e: React.MouseEvent) => {
    e.stopPropagation();
    onChange("");
  };

  return (
    <div className="infix-input-group" ref={containerRef}>
      {label && (
        <label className="infix-input-label">
          {label}
          {required && <span className="required">*</span>}
        </label>
      )}
      <div className="relative">
        {/* Selected Value Display */}
        <button
          type="button"
          onClick={() => !disabled && !loading && setIsOpen(!isOpen)}
          className={cn(
            "w-full h-[46px] border rounded px-4 text-left flex items-center justify-between transition-all",
            error
              ? "border-red-500 focus:ring-2 focus:ring-red-100"
              : "border-[#e0e0e0] hover:border-[#c0c0c0] focus:border-[#7c32ff] focus:ring-2 focus:ring-[#7c32ff]/10",
            (disabled || loading) && "bg-[#f5f5f5] cursor-not-allowed",
            "text-sm"
          )}
          disabled={disabled || loading}
        >
          <span className={selectedOption ? "text-[#415094]" : "text-[#a0a0a0]"}>
            {loading ? "Loading..." : selectedOption?.label || placeholder}
          </span>
          <div className="flex items-center gap-2">
            {clearable && selectedOption && !disabled && (
              <button
                type="button"
                onClick={handleClear}
                className="p-1 hover:bg-[#f5f5f5] rounded"
              >
                <X size={14} className="text-[#828bb2]" />
              </button>
            )}
            <ChevronDown
              size={18}
              className={cn(
                "text-[#828bb2] transition-transform",
                isOpen && "rotate-180"
              )}
            />
          </div>
        </button>

        {/* Dropdown */}
        {isOpen && (
          <div className="absolute top-full left-0 right-0 mt-1 bg-white border border-[#e5e5e5] rounded shadow-lg z-50 max-h-60 overflow-auto">
            {/* Search Input */}
            {searchable && (
              <div className="sticky top-0 bg-white border-b border-[#e5e5e5] p-2">
                <div className="relative">
                  <Search
                    size={16}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-[#828bb2]"
                  />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search..."
                    className="w-full h-9 pl-9 pr-3 border border-[#e0e0e0] rounded text-sm focus:outline-none focus:border-[#7c32ff]"
                    autoFocus
                  />
                </div>
              </div>
            )}

            {/* Options List */}
            <div className="py-1">
              {filteredOptions.length === 0 ? (
                <div className="px-4 py-3 text-sm text-[#828bb2] text-center">
                  No options found
                </div>
              ) : (
                filteredOptions.map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => handleSelect(option.value)}
                    className={cn(
                      "w-full px-4 py-2.5 text-left text-sm transition-colors",
                      option.value === value
                        ? "bg-[#f9f5ff] text-[#7c32ff] font-medium"
                        : "text-[#415094] hover:bg-[#f5f5f5]"
                    )}
                  >
                    {option.label}
                  </button>
                ))
              )}
            </div>
          </div>
        )}
      </div>
      {hint && !error && <p className="infix-input-hint">{hint}</p>}
      {error && <p className="infix-input-error">{error}</p>}
    </div>
  );
}
