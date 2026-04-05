"use client";

import { useEffect } from "react";
import { useRouter, usePathname } from "next/navigation";
import { useAuthStore } from "@/stores/auth";
import { canAccessRoute, roleDashboardMap } from "@/lib/auth/rbac";

/**
 * Wraps dashboard pages to enforce role-based route protection.
 * - Redirects unauthenticated users to /login.
 * - Redirects authenticated users to their own dashboard if they
 *   try to access a dashboard they are not authorized for.
 */
export function RoleGuard({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { user, isAuthenticated } = useAuthStore();

  useEffect(() => {
    if (!isAuthenticated || !user) {
      router.replace("/login");
      return;
    }

    if (!canAccessRoute(user.role, pathname)) {
      router.replace(roleDashboardMap[user.role]);
    }
  }, [isAuthenticated, user, pathname, router]);

  // While checking auth, show nothing to avoid flash of unauthorized content
  if (!isAuthenticated || !user) {
    return null;
  }

  if (!canAccessRoute(user.role, pathname)) {
    return null;
  }

  return <>{children}</>;
}
