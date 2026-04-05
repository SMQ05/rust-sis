"use client";
import { create } from "zustand";
import { persist } from "zustand/middleware";

interface TeacherUser {
  id: string;
  email: string;
  first_name: string;
  last_name: string;
  role: "teacher";
  teacher_id: string;
}

interface TeacherAuthState {
  token: string | null;
  user: TeacherUser | null;
  isAuthenticated: boolean;
  activeClassId: string | null;
  login: (token: string, user: TeacherUser) => void;
  logout: () => void;
  setActiveClass: (classId: string) => void;
}

export const useTeacherAuth = create<TeacherAuthState>()(
  persist(
    (set) => ({
      token: null,
      user: null,
      isAuthenticated: false,
      activeClassId: null,
      login: (token, user) => set({ token, user, isAuthenticated: true }),
      logout: () => set({ token: null, user: null, isAuthenticated: false, activeClassId: null }),
      setActiveClass: (classId) => set({ activeClassId: classId }),
    }),
    { name: "sis-teacher-auth" }
  )
);
