"use client";

import React, { forwardRef } from "react";
import { cn } from "@/lib/utils";
import { Loader2 } from "lucide-react";

// ============================================
// Types
// ============================================

interface PrimaryButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "success" | "danger" | "secondary" | "outline";
  size?: "sm" | "md" | "lg" | "icon";
  loading?: boolean;
  loadingText?: string;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
}

// ============================================
// Primary Button Component
// ============================================

export const PrimaryButton = forwardRef<HTMLButtonElement, PrimaryButtonProps>(
  (
    {
      children,
      variant = "primary",
      size = "md",
      loading = false,
      loadingText,
      leftIcon,
      rightIcon,
      className,
      disabled,
      ...props
    },
    ref
  ) => {
    // Size classes
    const sizeClasses = {
      sm: "h-9 px-4 text-xs",
      md: "h-11 px-6 text-sm",
      lg: "h-13 px-8 text-base",
      icon: "w-11 h-11 p-0",
    };

    // Variant classes
    const variantClasses = {
      primary: "infix-btn-primary",
      success: "infix-btn-success",
      danger: "infix-btn-danger",
      secondary: "infix-btn-secondary",
      outline: "infix-btn-outline",
    };

    return (
      <button
        ref={ref}
        className={cn(
          "infix-btn",
          variantClasses[variant],
          sizeClasses[size],
          (disabled || loading) && "opacity-60 cursor-not-allowed",
          className
        )}
        disabled={disabled || loading}
        {...props}
      >
        {loading ? (
          <>
            <Loader2 size={18} className="animate-spin" />
            {loadingText && <span>{loadingText}</span>}
          </>
        ) : (
          <>
            {leftIcon && <span className="flex-shrink-0">{leftIcon}</span>}
            {children}
            {rightIcon && <span className="flex-shrink-0">{rightIcon}</span>}
          </>
        )}
      </button>
    );
  }
);

PrimaryButton.displayName = "PrimaryButton";

// ============================================
// Button Group Component
// ============================================

interface ButtonGroupProps {
  children: React.ReactNode;
  className?: string;
  align?: "left" | "center" | "right";
}

export function ButtonGroup({
  children,
  className,
  align = "left",
}: ButtonGroupProps) {
  const alignClasses = {
    left: "justify-start",
    center: "justify-center",
    right: "justify-end",
  };

  return (
    <div
      className={cn(
        "flex flex-wrap items-center gap-3",
        alignClasses[align],
        className
      )}
    >
      {children}
    </div>
  );
}

// ============================================
// Action Buttons
// ============================================

interface ActionButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  action: "edit" | "delete" | "view" | "print" | "download";
  loading?: boolean;
}

export function ActionButton({
  action,
  loading = false,
  className,
  ...props
}: ActionButtonProps) {
  const actionConfig = {
    edit: {
      label: "Edit",
      variant: "outline" as const,
      className: "text-[#2196f3] border-[#2196f3] hover:bg-[#2196f3]",
    },
    delete: {
      label: "Delete",
      variant: "outline" as const,
      className: "text-[#f44336] border-[#f44336] hover:bg-[#f44336]",
    },
    view: {
      label: "View",
      variant: "outline" as const,
      className: "text-[#7c32ff] border-[#7c32ff] hover:bg-[#7c32ff]",
    },
    print: {
      label: "Print",
      variant: "secondary" as const,
      className: "",
    },
    download: {
      label: "Download",
      variant: "secondary" as const,
      className: "",
    },
  };

  const config = actionConfig[action];

  return (
    <PrimaryButton
      variant={config.variant}
      size="sm"
      loading={loading}
      className={cn(config.className, className)}
      {...props}
    >
      {config.label}
    </PrimaryButton>
  );
}

// ============================================
// Icon Button Component
// ============================================

interface IconButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  icon: React.ReactNode;
  variant?: "primary" | "success" | "danger" | "secondary" | "outline" | "ghost";
  size?: "sm" | "md" | "lg";
  loading?: boolean;
}

export const IconButton = forwardRef<HTMLButtonElement, IconButtonProps>(
  (
    { icon, variant = "secondary", size = "md", loading = false, className, ...props },
    ref
  ) => {
    const sizeClasses = {
      sm: "w-8 h-8",
      md: "w-10 h-10",
      lg: "w-12 h-12",
    };

    const variantClasses = {
      primary: "bg-gradient-to-r from-[#7c32ff] to-[#c738d8] text-white",
      success: "bg-gradient-to-r from-[#4caf50] to-[#45a049] text-white",
      danger: "bg-gradient-to-r from-[#f44336] to-[#d32f2f] text-white",
      secondary: "bg-[#f5f5f5] text-[#415094] hover:bg-[#ebebeb]",
      outline: "border border-[#e0e0e0] text-[#415094] hover:border-[#7c32ff] hover:text-[#7c32ff]",
      ghost: "text-[#828bb2] hover:text-[#7c32ff] hover:bg-[#f9f5ff]",
    };

    return (
      <button
        ref={ref}
        className={cn(
          "inline-flex items-center justify-center rounded transition-all",
          sizeClasses[size],
          variantClasses[variant],
          (props.disabled || loading) && "opacity-50 cursor-not-allowed",
          className
        )}
        disabled={props.disabled || loading}
        {...props}
      >
        {loading ? <Loader2 size={18} className="animate-spin" /> : icon}
      </button>
    );
  }
);

IconButton.displayName = "IconButton";

// ============================================
// Save/Cancel Button Group
// ============================================

interface FormActionsProps {
  onCancel?: () => void;
  onSave?: () => void;
  saveText?: string;
  cancelText?: string;
  loading?: boolean;
  align?: "left" | "center" | "right";
  showSave?: boolean;
  showCancel?: boolean;
  saveVariant?: "primary" | "success";
}

export function FormActions({
  onCancel,
  onSave,
  saveText = "Save",
  cancelText = "Cancel",
  loading = false,
  align = "left",
  showSave = true,
  showCancel = true,
  saveVariant = "success",
}: FormActionsProps) {
  return (
    <ButtonGroup align={align} className="mt-6 pt-6 border-t border-[#e5e5e5]">
      {showCancel && (
        <PrimaryButton variant="secondary" onClick={onCancel} disabled={loading}>
          {cancelText}
        </PrimaryButton>
      )}
      {showSave && (
        <PrimaryButton
          variant={saveVariant}
          onClick={onSave}
          loading={loading}
          loadingText="Saving..."
        >
          {saveText}
        </PrimaryButton>
      )}
    </ButtonGroup>
  );
}
