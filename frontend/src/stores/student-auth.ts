"use client";
import { create } from "zustand";
import { persist } from "zustand/middleware";

interface StudentUser {
  id: string;
  email: string;
  first_name: string;
  role: "student";
  student_id: string;
  grade_level: string;
}

interface StudentAuthState {
  token: string | null;
  user: StudentUser | null;
  isAuthenticated: boolean;
  login: (token: string, user: StudentUser) => void;
  logout: () => void;
}

export const useStudentAuth = create<StudentAuthState>()(
  persist(
    (set) => ({
      token: null,
      user: null,
      isAuthenticated: false,
      login: (token, user) => set({ token, user, isAuthenticated: true }),
      logout: () => set({ token: null, user: null, isAuthenticated: false }),
    }),
    { name: "sis-student-auth" }
  )
);
