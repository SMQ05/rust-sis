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
}

export const useSuperAdminAuth = create<SuperAdminAuthState>()(
  persist(
    (set) => ({
      token: null,
      user: null,
      isAuthenticated: false,
      login: (token, user) =>
        set({ token, user, isAuthenticated: true }),
      logout: () =>
        set({ token: null, user: null, isAuthenticated: false }),
    }),
    { name: "sis-super-admin-auth" }
  )
);
