"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";

interface InstituteOwnerUser {
  id: string;
  email: string;
  role: "institute_owner";
  school_id: string;
  school_name: string;
}

interface InstituteOwnerAuthState {
  token: string | null;
  user: InstituteOwnerUser | null;
  isAuthenticated: boolean;
  login: (token: string, user: InstituteOwnerUser) => void;
  logout: () => void;
}

export const useInstituteOwnerAuth = create<InstituteOwnerAuthState>()(
  persist(
    (set) => ({
      token: null,
      user: null,
      isAuthenticated: false,
      login: (token, user) => set({ token, user, isAuthenticated: true }),
      logout: () => set({ token: null, user: null, isAuthenticated: false }),
    }),
    { name: "sis-institute-owner-auth" }
  )
);
