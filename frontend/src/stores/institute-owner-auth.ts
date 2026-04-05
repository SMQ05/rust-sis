"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";

interface InstituteOwnerUser {
  id: string;
  email: string;
  role: "institute_owner" | "admin";
  tenant_id: string;
  first_name: string;
  last_name: string;
}

interface InstituteOwnerAuthState {
  token: string | null;
  user: InstituteOwnerUser | null;
  isAuthenticated: boolean;
  login: (token: string, user: InstituteOwnerUser) => void;
  logout: () => void;
  checkAuth: () => boolean;
}

// Helper to get cookie value
function getCookie(name: string): string | null {
  if (typeof document === "undefined") return null;
  const match = document.cookie.match(new RegExp("(^| )" + name + "=([^;]+)"));
  return match ? match[2] : null;
}

export const useInstituteOwnerAuth = create<InstituteOwnerAuthState>()(
  persist(
    (set, get) => ({
      token: null,
      user: null,
      isAuthenticated: false,
      login: (token, user) => {
        document.cookie = `sis-institute-owner-token=${token}; path=/; max-age=86400; samesite=strict`;
        set({ token, user, isAuthenticated: true });
      },
      logout: () => {
        document.cookie = "sis-institute-owner-token=; path=/; max-age=0";
        set({ token: null, user: null, isAuthenticated: false });
      },
      checkAuth: () => {
        const cookieToken = getCookie("sis-institute-owner-token");
        const state = get();
        // If we have a cookie but state says not authenticated, we need to restore from cookie
        if (cookieToken && !state.isAuthenticated) {
          // Token exists but state was lost (e.g., page refresh), keep token but mark as needing verification
          // For now, we'll trust the cookie and mark as authenticated
          // In production, you should validate the token with the backend
          set({ token: cookieToken, isAuthenticated: true });
          return true;
        }
        return state.isAuthenticated && !!cookieToken;
      },
    }),
    { name: "sis-institute-owner-auth" }
  )
);
