"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";

interface TenantAdminUser {
  id: string;
  email: string;
  role: "tenant_admin";
  tenant_id: string;
}

interface TenantAdminAuthState {
  token: string | null;
  user: TenantAdminUser | null;
  isAuthenticated: boolean;
  login: (token: string, user: TenantAdminUser) => void;
  logout: () => void;
}

export const useTenantAdminAuth = create<TenantAdminAuthState>()(
  persist(
    (set) => ({
      token: null,
      user: null,
      isAuthenticated: false,
      login: (token, user) => set({ token, user, isAuthenticated: true }),
      logout: () => set({ token: null, user: null, isAuthenticated: false }),
    }),
    { name: "sis-tenant-admin-auth" }
  )
);
