"use client";

import React from "react";
import { useFeatures } from "@/contexts/FeatureContext";

// ============================================
// Types
// ============================================

interface FeatureGateProps {
  /** Single module key to check */
  module?: string;
  /** Multiple module keys to check */
  modules?: string[];
  /** How to combine multiple modules: "any" (default) or "all" */
  require?: "any" | "all";
  /** Minimum plan tier required (1=Starter, 2=Growth, 3=Enterprise) */
  minTier?: number;
  /** What to render when access is denied (default: null / nothing) */
  fallback?: React.ReactNode;
  /** Content to render when access is granted */
  children: React.ReactNode;
}

// ============================================
// Component
// ============================================

/**
 * Conditionally renders children based on feature/module access.
 *
 * @example
 * ```tsx
 * // Single module check
 * <FeatureGate module="library">
 *   <LibrarySection />
 * </FeatureGate>
 *
 * // ANY of multiple modules
 * <FeatureGate modules={["sms_alerts", "whatsapp_alerts"]} require="any">
 *   <CommunicationSection />
 * </FeatureGate>
 *
 * // ALL of multiple modules
 * <FeatureGate modules={["ai_reports", "analytics"]} require="all">
 *   <AIAnalyticsSection />
 * </FeatureGate>
 *
 * // Minimum plan tier
 * <FeatureGate minTier={2}>
 *   <AdvancedFeatures />
 * </FeatureGate>
 *
 * // With fallback
 * <FeatureGate module="ai_reports" fallback={<UpgradePrompt feature="AI Reports" />}>
 *   <AIReportsPage />
 * </FeatureGate>
 * ```
 */
export function FeatureGate({
  module,
  modules,
  require = "any",
  minTier,
  fallback = null,
  children,
}: FeatureGateProps) {
  const { hasModule, hasAnyModule, hasAllModules, getPlan, isLoading } = useFeatures();

  // While features are loading, render nothing (avoid flash of fallback content)
  if (isLoading) {
    return null;
  }

  let hasAccess = true;

  // Check single module
  if (module) {
    hasAccess = hasModule(module);
  }

  // Check multiple modules
  if (hasAccess && modules && modules.length > 0) {
    if (require === "all") {
      hasAccess = hasAllModules(modules);
    } else {
      hasAccess = hasAnyModule(modules);
    }
  }

  // Check minimum plan tier
  if (hasAccess && minTier !== undefined) {
    const plan = getPlan();
    if (plan) {
      hasAccess = plan.tier_level >= minTier;
    }
    // If plan is null (failed to load), we grant access (graceful fallback)
  }

  if (!hasAccess) {
    return <>{fallback}</>;
  }

  return <>{children}</>;
}
