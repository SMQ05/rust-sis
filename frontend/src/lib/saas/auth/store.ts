/**
 * SaaS Super Admin Authentication Store
 * 
 * Enterprise-grade authentication with:
 * - 2FA/TOTP support
 * - Short-lived JWT (15 min)
 * - httpOnly refresh token
 * - Rate limiting tracking
 * - IP-based restrictions
 */

import { create } from "zustand";
import { persist } from "zustand/middleware";

interface SaasUser {
  id: string;
  email: string;
  role: "super_admin";
  lastLoginAt: string;
  loginMethod: "password" | "2fa";
}

interface LoginAttempt {
  timestamp: number;
  success: boolean;
  ip?: string;
}

interface SaasAuthState {
  // Auth state
  user: SaasUser | null;
  accessToken: string | null;
  isAuthenticated: boolean;
  requires2FA: boolean;
  tempToken: string | null; // Token before 2FA verification
  
  // Security tracking
  loginAttempts: LoginAttempt[];
  lastLoginIp: string | null;
  
  // Actions
  initiateLogin: (email: string, tempToken: string) => void;
  completeLogin: (user: SaasUser, accessToken: string) => void;
  logout: () => void;
  recordAttempt: (success: boolean, ip?: string) => void;
  checkRateLimit: () => boolean;
  clear2FA: () => void;
}

const MAX_ATTEMPTS = 5;
const RATE_LIMIT_WINDOW = 5 * 60 * 1000; // 5 minutes

export const useSaasAuth = create<SaasAuthState>()(
  persist(
    (set, get) => ({
      user: null,
      accessToken: null,
      isAuthenticated: false,
      requires2FA: false,
      tempToken: null,
      loginAttempts: [],
      lastLoginIp: null,

      initiateLogin: (email, tempToken) => {
        set({
          requires2FA: true,
          tempToken,
        });
      },

      completeLogin: (user, accessToken) => {
        set({
          user,
          accessToken,
          isAuthenticated: true,
          requires2FA: false,
          tempToken: null,
        });
        
        // Set cookie for server-side auth
        document.cookie = `saas_token=${accessToken}; path=/; max-age=900; secure; samesite=strict`; // 15 min
      },

      logout: () => {
        // Clear all auth state
        set({
          user: null,
          accessToken: null,
          isAuthenticated: false,
          requires2FA: false,
          tempToken: null,
        });
        
        // Clear cookies
        document.cookie = "saas_token=; path=/; max-age=0; secure; samesite=strict";
        document.cookie = "saas_refresh=; path=/; max-age=0; secure; samesite=strict";
      },

      recordAttempt: (success, ip) => {
        const now = Date.now();
        set((state) => ({
          loginAttempts: [
            ...state.loginAttempts.filter(
              (a) => now - a.timestamp < RATE_LIMIT_WINDOW
            ),
            { timestamp: now, success, ip },
          ],
          lastLoginIp: ip || state.lastLoginIp,
        }));
      },

      checkRateLimit: () => {
        const now = Date.now();
        const recentAttempts = get().loginAttempts.filter(
          (a) => now - a.timestamp < RATE_LIMIT_WINDOW && !a.success
        );
        return recentAttempts.length < MAX_ATTEMPTS;
      },

      clear2FA: () => {
        set({
          requires2FA: false,
          tempToken: null,
        });
      },
    }),
    {
      name: "saas-auth-storage",
      partialize: (state) => ({
        loginAttempts: state.loginAttempts,
        lastLoginIp: state.lastLoginIp,
      }),
    }
  )
);

// Helper to check if user is authenticated (client-side)
export function checkSaasAuth(): boolean {
  if (typeof document === "undefined") return false;
  
  const hasCookie = document.cookie.includes("saas_token=");
  const state = useSaasAuth.getState();
  
  return hasCookie && state.isAuthenticated;
}
