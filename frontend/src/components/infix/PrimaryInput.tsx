"use client";

import React, { forwardRef } from "react";
import { cn } from "@/lib/utils";

// ============================================
// Types
// ============================================

interface PrimaryInputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  hint?: string;
  required?: boolean;
  icon?: React.ReactNode;
}

interface PrimaryTextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  error?: string;
  hint?: string;
  required?: boolean;
}

// ============================================
// Primary Input Component
// ============================================

export const PrimaryInput = forwardRef<HTMLInputElement, PrimaryInputProps>(
  ({ label, error, hint, required, icon, className, ...props }, ref) => {
    return (
      <div className="infix-input-group">
        {label && (
          <label className="infix-input-label">
            {label}
            {required && <span className="required">*</span>}
          </label>
        )}
        <div className="relative">
          {icon && (
            <div className="absolute left-4 top-1/2 -translate-y-1/2 text-[#828bb2]">
              {icon}
            </div>
          )}
          <input
            ref={ref}
            className={cn(
              "infix-input",
              error && "error",
              icon && "pl-12",
              className
            )}
            {...props}
          />
        </div>
        {hint && !error && <p className="infix-input-hint">{hint}</p>}
        {error && <p className="infix-input-error">{error}</p>}
      </div>
    );
  }
);

PrimaryInput.displayName = "PrimaryInput";

// ============================================
// Primary Textarea Component
// ============================================

export const PrimaryTextarea = forwardRef<HTMLTextAreaElement, PrimaryTextareaProps>(
  ({ label, error, hint, required, className, ...props }, ref) => {
    return (
      <div className="infix-input-group">
        {label && (
          <label className="infix-input-label">
            {label}
            {required && <span className="required">*</span>}
          </label>
        )}
        <textarea
          ref={ref}
          className={cn("infix-textarea", error && "error", className)}
          {...props}
        />
        {hint && !error && <p className="infix-input-hint">{hint}</p>}
        {error && <p className="infix-input-error">{error}</p>}
      </div>
    );
  }
);

PrimaryTextarea.displayName = "PrimaryTextarea";

// ============================================
// Primary Date Input Component
// ============================================

interface PrimaryDateInputProps extends Omit<PrimaryInputProps, "type"> {
  max?: string;
  min?: string;
}

export const PrimaryDateInput = forwardRef<HTMLInputElement, PrimaryDateInputProps>(
  ({ label, error, hint, required, className, ...props }, ref) => {
    return (
      <div className="infix-input-group">
        {label && (
          <label className="infix-input-label">
            {label}
            {required && <span className="required">*</span>}
          </label>
        )}
        <input
          ref={ref}
          type="date"
          className={cn("infix-input", error && "error", className)}
          {...props}
        />
        {hint && !error && <p className="infix-input-hint">{hint}</p>}
        {error && <p className="infix-input-error">{error}</p>}
      </div>
    );
  }
);

PrimaryDateInput.displayName = "PrimaryDateInput";

// ============================================
// Primary Number Input Component
// ============================================

interface PrimaryNumberInputProps extends Omit<PrimaryInputProps, "type"> {
  min?: number;
  max?: number;
  step?: number;
}

export const PrimaryNumberInput = forwardRef<HTMLInputElement, PrimaryNumberInputProps>(
  ({ label, error, hint, required, className, ...props }, ref) => {
    return (
      <div className="infix-input-group">
        {label && (
          <label className="infix-input-label">
            {label}
            {required && <span className="required">*</span>}
          </label>
        )}
        <input
          ref={ref}
          type="number"
          className={cn("infix-input", error && "error", className)}
          {...props}
        />
        {hint && !error && <p className="infix-input-hint">{hint}</p>}
        {error && <p className="infix-input-error">{error}</p>}
      </div>
    );
  }
);

PrimaryNumberInput.displayName = "PrimaryNumberInput";

// ============================================
// Primary Email Input Component
// ============================================

export const PrimaryEmailInput = forwardRef<HTMLInputElement, PrimaryInputProps>(
  ({ label, error, hint, required, className, ...props }, ref) => {
    return (
      <div className="infix-input-group">
        {label && (
          <label className="infix-input-label">
            {label}
            {required && <span className="required">*</span>}
          </label>
        )}
        <input
          ref={ref}
          type="email"
          className={cn("infix-input", error && "error", className)}
          {...props}
        />
        {hint && !error && <p className="infix-input-hint">{hint}</p>}
        {error && <p className="infix-input-error">{error}</p>}
      </div>
    );
  }
);

PrimaryEmailInput.displayName = "PrimaryEmailInput";
