"use client";

import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useRef,
  useMemo,
} from "react";
import { api, endpoints } from "@/lib/api/client";

// ============================================
// Types
// ============================================

export interface PlanInfo {
  name: string;
  tier_level: number;
  slug: string;
}

export interface ModuleState {
  enabled: boolean;
  source: string;
}

export interface CommunicationConfig {
  sms_type: string;
  whatsapp_type: string;
  max_sms_per_month: number;
  max_whatsapp_per_month: number;
  sms_used: number;
  whatsapp_used: number;
}

export interface Addon {
  id: string;
  name: string;
  slug: string;
  enabled: boolean;
}

export interface TenantFeaturesResponse {
  plan: PlanInfo;
  modules: Record<string, ModuleState>;
  communication: CommunicationConfig;
  addons: Addon[];
}

export interface FeatureContextValue {
  /** Check if a single module is enabled */
  hasModule: (moduleKey: string) => boolean;
  /** Check if ANY of the given modules is enabled */
  hasAnyModule: (moduleKeys: string[]) => boolean;
  /** Check if ALL of the given modules are enabled */
  hasAllModules: (moduleKeys: string[]) => boolean;
  /** Get current plan info, or null if not loaded */
  getPlan: () => PlanInfo | null;
  /** Get communication config, or null if not loaded */
  getCommunication: () => CommunicationConfig | null;
  /** Whether the initial fetch is still in progress */
  isLoading: boolean;
  /** Error message if the fetch failed, null otherwise */
  error: string | null;
  /** Re-fetch tenant features from the API */
  refresh: () => void;
  /** Raw features data (for advanced usage) */
  features: TenantFeaturesResponse | null;
}

// ============================================
// Context
// ============================================

const FeatureContext = createContext<FeatureContextValue | undefined>(undefined);

// Auto-refresh interval: 5 minutes
const REFRESH_INTERVAL_MS = 5 * 60 * 1000;

// ============================================
// Provider
// ============================================

interface FeatureProviderProps {
  children: React.ReactNode;
  /**
   * Optional: skip fetching features (useful for portals that don't need it,
   * e.g. super-admin SaaS portal). When true, all modules return true.
   */
  disabled?: boolean;
}

export function FeatureProvider({ children, disabled = false }: FeatureProviderProps) {
  const [features, setFeatures] = useState<TenantFeaturesResponse | null>(null);
  const [isLoading, setIsLoading] = useState(!disabled);
  const [error, setError] = useState<string | null>(null);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const fetchFeatures = useCallback(async () => {
    if (disabled) return;

    try {
      setIsLoading(true);
      setError(null);
      const raw = await api.get<TenantFeaturesResponse>(endpoints.tenant.features);
      // Normalize modules: backend may return flat { key: boolean } or { key: { enabled, source } }
      const normalizedModules: Record<string, ModuleState> = {};
      if (raw?.modules) {
        for (const [key, val] of Object.entries(raw.modules)) {
          if (typeof val === "boolean") {
            normalizedModules[key] = { enabled: val, source: "plan" };
          } else if (typeof val === "object" && val !== null && "enabled" in val) {
            normalizedModules[key] = val as ModuleState;
          } else {
            normalizedModules[key] = { enabled: Boolean(val), source: "plan" };
          }
        }
      }
      const data: TenantFeaturesResponse = { ...raw, modules: normalizedModules };
      setFeatures(data);
    } catch (err: unknown) {
      const message =
        err instanceof Error
          ? err.message
          : typeof err === "object" && err !== null && "message" in err
            ? String((err as { message: unknown }).message)
            : "Failed to load tenant features";
      setError(message);
      // Graceful fallback: don't block the UI.
      // features remains null — helper functions treat null as "allow all"
      console.warn("[FeatureContext] Failed to fetch tenant features:", message);
    } finally {
      setIsLoading(false);
    }
  }, [disabled]);

  // Fetch on mount
  useEffect(() => {
    fetchFeatures();
  }, [fetchFeatures]);

  // Auto-refresh every 5 minutes
  useEffect(() => {
    if (disabled) return;

    intervalRef.current = setInterval(() => {
      fetchFeatures();
    }, REFRESH_INTERVAL_MS);

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
    };
  }, [disabled, fetchFeatures]);

  // ---- Helper functions ----

  const hasModule = useCallback(
    (moduleKey: string): boolean => {
      if (disabled) return true;
      // Fallback: if features failed to load, assume all enabled (don't block UI)
      if (!features) return true;
      const mod = features.modules[moduleKey];
      return mod ? mod.enabled : false;
    },
    [features, disabled]
  );

  const hasAnyModule = useCallback(
    (moduleKeys: string[]): boolean => {
      if (disabled) return true;
      if (!features) return true;
      return moduleKeys.some((key) => {
        const mod = features.modules[key];
        return mod ? mod.enabled : false;
      });
    },
    [features, disabled]
  );

  const hasAllModules = useCallback(
    (moduleKeys: string[]): boolean => {
      if (disabled) return true;
      if (!features) return true;
      return moduleKeys.every((key) => {
        const mod = features.modules[key];
        return mod ? mod.enabled : false;
      });
    },
    [features, disabled]
  );

  const getPlan = useCallback((): PlanInfo | null => {
    if (disabled || !features) return null;
    return features.plan;
  }, [features, disabled]);

  const getCommunication = useCallback((): CommunicationConfig | null => {
    if (disabled || !features) return null;
    return features.communication;
  }, [features, disabled]);

  const refresh = useCallback(() => {
    fetchFeatures();
  }, [fetchFeatures]);

  const value = useMemo<FeatureContextValue>(
    () => ({
      hasModule,
      hasAnyModule,
      hasAllModules,
      getPlan,
      getCommunication,
      isLoading,
      error,
      refresh,
      features,
    }),
    [hasModule, hasAnyModule, hasAllModules, getPlan, getCommunication, isLoading, error, refresh, features]
  );

  return (
    <FeatureContext.Provider value={value}>
      {children}
    </FeatureContext.Provider>
  );
}

// ============================================
// Hook
// ============================================

/**
 * Access the feature context. Must be used within a `<FeatureProvider>`.
 *
 * @example
 * ```tsx
 * const { hasModule, getPlan, isLoading } = useFeatures();
 *
 * if (hasModule('library')) {
 *   // Show library navigation item
 * }
 * ```
 */
export function useFeatures(): FeatureContextValue {
  const context = useContext(FeatureContext);
  if (context === undefined) {
    throw new Error("useFeatures must be used within a <FeatureProvider>");
  }
  return context;
}
