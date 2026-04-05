"use client";

import React from "react";
import { Lock, ArrowUpCircle, Crown, Sparkles } from "lucide-react";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

// ============================================
// Types
// ============================================

/** Tier level to human-readable plan name mapping */
const TIER_NAMES: Record<number, string> = {
  1: "Starter",
  2: "Growth",
  3: "Enterprise",
};

/** Tier level to color mapping for badges */
const TIER_COLORS: Record<number, "default" | "secondary" | "warning"> = {
  1: "secondary",
  2: "default",
  3: "warning",
};

interface UpgradePromptProps {
  /** Name of the locked feature (e.g. "AI Reports") */
  feature: string;
  /** Optional description of what the feature provides */
  description?: string;
  /** Current plan tier level (1=Starter, 2=Growth, 3=Enterprise) */
  currentTier?: number;
  /** Required plan tier level to unlock this feature */
  requiredTier?: number;
  /**
   * User's role context. When "admin" or "institute_owner", shows "Upgrade Plan" button.
   * Otherwise shows "Contact Admin to Upgrade".
   */
  role?: string;
  /** Optional callback when the upgrade/contact button is clicked */
  onUpgradeClick?: () => void;
  /** Optional custom className for the outer card */
  className?: string;
}

// ============================================
// Component
// ============================================

/**
 * A reusable component shown when a feature is locked behind a higher plan tier.
 *
 * @example
 * ```tsx
 * <UpgradePrompt
 *   feature="AI Reports"
 *   description="Get AI-powered analytics and insights for your institution"
 *   currentTier={1}
 *   requiredTier={3}
 * />
 * ```
 */
export function UpgradePrompt({
  feature,
  description,
  currentTier,
  requiredTier,
  role,
  onUpgradeClick,
  className,
}: UpgradePromptProps) {
  const currentPlanName = currentTier ? TIER_NAMES[currentTier] || `Tier ${currentTier}` : null;
  const requiredPlanName = requiredTier ? TIER_NAMES[requiredTier] || `Tier ${requiredTier}` : null;

  const isOwnerOrAdmin = role === "admin" || role === "institute_owner" || role === "multi_campus_head";

  const handleClick = () => {
    if (onUpgradeClick) {
      onUpgradeClick();
      return;
    }
    // Default: no-op. In Phase 4B, this could navigate to a plan management page.
  };

  return (
    <Card className={className}>
      <CardHeader className="text-center pb-2">
        <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-muted">
          <Lock className="h-7 w-7 text-muted-foreground" />
        </div>
        <CardTitle className="text-lg">{feature}</CardTitle>
        {description && (
          <CardDescription className="mt-1">
            {description}
          </CardDescription>
        )}
      </CardHeader>
      <CardContent className="text-center space-y-4">
        {/* Plan comparison */}
        {currentPlanName && requiredPlanName && (
          <div className="flex items-center justify-center gap-3">
            <div className="flex flex-col items-center gap-1">
              <Badge variant={currentTier ? TIER_COLORS[currentTier] || "secondary" : "secondary"}>
                {currentPlanName}
              </Badge>
              <span className="text-xs text-muted-foreground">Current Plan</span>
            </div>
            <ArrowUpCircle className="h-5 w-5 text-muted-foreground" />
            <div className="flex flex-col items-center gap-1">
              <Badge variant={requiredTier ? TIER_COLORS[requiredTier] || "default" : "default"}>
                <Crown className="mr-1 h-3 w-3" />
                {requiredPlanName}
              </Badge>
              <span className="text-xs text-muted-foreground">Required</span>
            </div>
          </div>
        )}

        {/* Message */}
        <p className="text-sm text-muted-foreground">
          {requiredPlanName
            ? `This feature requires the ${requiredPlanName} plan or higher.`
            : "This feature is not available on your current plan."}
        </p>

        {/* Action button */}
        <Button
          variant="default"
          size="sm"
          onClick={handleClick}
          className="gap-2"
        >
          <Sparkles className="h-4 w-4" />
          {isOwnerOrAdmin ? "Upgrade Plan" : "Contact Admin to Upgrade"}
        </Button>
      </CardContent>
    </Card>
  );
}
