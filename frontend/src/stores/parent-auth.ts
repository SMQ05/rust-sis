"use client";
import { create } from "zustand";
import { persist } from "zustand/middleware";

interface ParentUser {
  id: string;
  email: string;
  first_name: string;
  last_name: string;
  role: "parent";
  children: Array<{ id: string; name: string; grade: string }>;
}

interface ParentAuthState {
  token: string | null;
  user: ParentUser | null;
  isAuthenticated: boolean;
  selectedChildId: string | null;
  login: (token: string, user: ParentUser) => void;
  logout: () => void;
  selectChild: (childId: string) => void;
}

export const useParentAuth = create<ParentAuthState>()(
  persist(
    (set) => ({
      token: null,
      user: null,
      isAuthenticated: false,
      selectedChildId: null,
      login: (token, user) =>
        set({
          token,
          user,
          isAuthenticated: true,
          selectedChildId: user.children[0]?.id || null,
        }),
      logout: () =>
        set({
          token: null,
          user: null,
          isAuthenticated: false,
          selectedChildId: null,
        }),
      selectChild: (childId) => set({ selectedChildId: childId }),
    }),
    { name: "sis-parent-auth" }
  )
);
