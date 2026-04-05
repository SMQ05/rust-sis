"use client";

import React from "react";
import { cn } from "@/lib/utils";

// ============================================
// Types
// ============================================

interface WhiteBoxProps {
  children: React.ReactNode;
  className?: string;
  padding?: "none" | "sm" | "md" | "lg";
}

interface WhiteBoxHeaderProps {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
  className?: string;
}

interface WhiteBoxFooterProps {
  children: React.ReactNode;
  className?: string;
  align?: "left" | "center" | "right";
}

// ============================================
// White Box Component (Main Container)
// ============================================

export function WhiteBox({
  children,
  className,
  padding = "md",
}: WhiteBoxProps) {
  const paddingClasses = {
    none: "",
    sm: "p-4",
    md: "p-6",
    lg: "p-8",
  };

  return (
    <div
      className={cn(
        "infix-white-box",
        paddingClasses[padding],
        className
      )}
    >
      {children}
    </div>
  );
}

// ============================================
// White Box Header
// ============================================

export function WhiteBoxHeader({
  title,
  subtitle,
  action,
  className,
}: WhiteBoxHeaderProps) {
  return (
    <div
      className={cn(
        "flex items-center justify-between pb-4 mb-6 border-b border-[#e5e5e5]",
        className
      )}
    >
      <div>
        <h2 className="text-lg font-semibold text-[#415094]">{title}</h2>
        {subtitle && (
          <p className="text-sm text-[#828bb2] mt-1">{subtitle}</p>
        )}
      </div>
      {action && <div>{action}</div>}
    </div>
  );
}

// ============================================
// White Box Footer
// ============================================

export function WhiteBoxFooter({
  children,
  className,
  align = "right",
}: WhiteBoxFooterProps) {
  const alignClasses = {
    left: "justify-start",
    center: "justify-center",
    right: "justify-end",
  };

  return (
    <div
      className={cn(
        "flex flex-wrap items-center gap-3 pt-6 mt-6 border-t border-[#e5e5e5]",
        alignClasses[align],
        className
      )}
    >
      {children}
    </div>
  );
}

// ============================================
// White Box Body (for explicit structure)
// ============================================

interface WhiteBoxBodyProps {
  children: React.ReactNode;
  className?: string;
}

export function WhiteBoxBody({ children, className }: WhiteBoxBodyProps) {
  return <div className={cn("", className)}>{children}</div>;
}

// ============================================
// Complete White Box with all sections
// ============================================

interface CompleteWhiteBoxProps {
  title: string;
  subtitle?: string;
  headerAction?: React.ReactNode;
  children: React.ReactNode;
  footer?: React.ReactNode;
  footerAlign?: "left" | "center" | "right";
  className?: string;
  padding?: "none" | "sm" | "md" | "lg";
}

export function CompleteWhiteBox({
  title,
  subtitle,
  headerAction,
  children,
  footer,
  footerAlign = "right",
  className,
  padding = "md",
}: CompleteWhiteBoxProps) {
  return (
    <WhiteBox className={className} padding={padding}>
      <WhiteBoxHeader
        title={title}
        subtitle={subtitle}
        action={headerAction}
      />
      <WhiteBoxBody>{children}</WhiteBoxBody>
      {footer && (
        <WhiteBoxFooter align={footerAlign}>{footer}</WhiteBoxFooter>
      )}
    </WhiteBox>
  );
}

// ============================================
// Stats Card Component
// ============================================

interface StatsCardProps {
  title: string;
  value: string | number;
  icon: React.ReactNode;
  trend?: {
    value: number;
    isPositive: boolean;
  };
  color?: "purple" | "green" | "blue" | "orange" | "red";
  className?: string;
}

export function StatsCard({
  title,
  value,
  icon,
  trend,
  color = "purple",
  className,
}: StatsCardProps) {
  const colorClasses = {
    purple: "from-[#7c32ff] to-[#c738d8]",
    green: "from-[#4caf50] to-[#45a049]",
    blue: "from-[#2196f3] to-[#1976d2]",
    orange: "from-[#ff9800] to-[#f57c00]",
    red: "from-[#f44336] to-[#d32f2f]",
  };

  return (
    <div
      className={cn(
        "infix-white-box p-5 flex items-center gap-4",
        className
      )}
    >
      <div
        className={cn(
          "w-14 h-14 rounded-xl bg-gradient-to-br flex items-center justify-center text-white flex-shrink-0",
          colorClasses[color]
        )}
      >
        {icon}
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm text-[#828bb2] truncate">{title}</p>
        <p className="text-2xl font-bold text-[#415094]">{value}</p>
        {trend && (
          <p
            className={cn(
              "text-xs mt-1",
              trend.isPositive ? "text-[#4caf50]" : "text-[#f44336]"
            )}
          >
            {trend.isPositive ? "+" : ""}
            {trend.value}% from last month
          </p>
        )}
      </div>
    </div>
  );
}

// ============================================
// Info Card Component
// ============================================

interface InfoCardProps {
  title: string;
  children: React.ReactNode;
  className?: string;
  icon?: React.ReactNode;
}

export function InfoCard({ title, children, className, icon }: InfoCardProps) {
  return (
    <div className={cn("infix-white-box p-5", className)}>
      <div className="flex items-center gap-3 mb-4">
        {icon && (
          <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-[#7c32ff] to-[#c738d8] flex items-center justify-center text-white">
            {icon}
          </div>
        )}
        <h3 className="text-base font-semibold text-[#415094]">{title}</h3>
      </div>
      <div className="text-sm text-[#828bb2]">{children}</div>
    </div>
  );
}

// ============================================
// Section Title Component
// ============================================

interface SectionTitleProps {
  title: string;
  description?: string;
  className?: string;
}

export function SectionTitle({ title, description, className }: SectionTitleProps) {
  return (
    <div className={cn("mb-6", className)}>
      <h3 className="text-base font-semibold text-[#415094] pb-2 border-b border-[#e5e5e5]">
        {title}
      </h3>
      {description && (
        <p className="text-sm text-[#828bb2] mt-2">{description}</p>
      )}
    </div>
  );
}
