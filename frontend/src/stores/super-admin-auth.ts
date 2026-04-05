"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";

interface SuperAdminUser {
  id: string;
  email: string;
  role: "super_admin";
}

interface SuperAdminAuthState {
  token: string | null;
  user: SuperAdminUser | null;
  isAuthenticated: boolean;
  login: (token: string, user: SuperAdminUser) => void;
  logout: () => void;
  checkAuth: () => boolean;
}

// Helper to get cookie value
function getCookie(name: string): string | null {
  if (typeof document === "undefined") return null;
  const match = document.cookie.match(new RegExp("(^| )" + name + "=([^;]+)"));
  return match ? match[2] : null;
}

// Helper to decode JWT payload (without verification)
function decodeJwtPayload(token: string): Record<string, unknown> | null {
  try {
    const parts = token.split(".");
    if (parts.length !== 3) return null;
    const payload = JSON.parse(atob(parts[1].replace(/-/g, "+").replace(/_/g, "/")));
    return payload;
  } catch {
    return null;
  }
}

export const useSuperAdminAuth = create<SuperAdminAuthState>()(
  persist(
    (set, get) => ({
      token: null,
      user: null,
      isAuthenticated: false,
      login: (token, user) => {
        document.cookie = `sis-super-admin-token=${token}; path=/; max-age=86400; samesite=strict`;
        set({ token, user, isAuthenticated: true });
      },
      logout: () => {
        document.cookie = "sis-super-admin-token=; path=/; max-age=0";
        set({ token: null, user: null, isAuthenticated: false });
      },
      checkAuth: () => {
        const cookieToken = getCookie("sis-super-admin-token");
        const state = get();

        // No cookie → not authenticated
        if (!cookieToken) {
          if (state.isAuthenticated) {
            set({ token: null, user: null, isAuthenticated: false });
          }
          return false;
        }

        // Cookie exists but user is null → try to restore from JWT
        if (!state.user) {
          const payload = decodeJwtPayload(cookieToken);
          if (payload && payload.sub) {
            const restoredUser: SuperAdminUser = {
              id: String(payload.sub),
              email: (payload.email as string) || "super_admin@sis.app",
              role: "super_admin",
            };
            set({ token: cookieToken, user: restoredUser, isAuthenticated: true });
            return true;
          }
          // Can't decode JWT → force re-login
          set({ token: null, user: null, isAuthenticated: false });
          return false;
        }

        // Cookie + user both exist
        if (!state.isAuthenticated) {
          set({ token: cookieToken, isAuthenticated: true });
        }
        return true;
      },
    }),
    { name: "sis-super-admin-auth" }
  )
);
