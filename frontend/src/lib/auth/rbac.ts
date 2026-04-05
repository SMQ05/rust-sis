import type { UserRole } from "@/types";

/**
 * Maps each role to its primary dashboard route.
 */
export const roleDashboardMap: Record<UserRole, string> = {
  super_admin: "/super-admin",
  tenant_admin: "/tenant-admin",
  institute_owner: "/institute-owner",
  admin: "/dashboard/admin",
  teacher: "/teacher",
  student: "/student",
  parent: "/parent",
  registrar: "/dashboard/registrar",
  bursar: "/dashboard/bursar",
  nurse: "/dashboard/nurse",
  counselor: "/dashboard/counselor",
  transport_manager: "/dashboard/transport",
  hr_manager: "/dashboard/hr",
  attendance_clerk: "/dashboard/attendance-clerk",
  librarian: "/dashboard/librarian",
  cafeteria_manager: "/dashboard/cafeteria",
};

/**
 * Maps each dashboard route prefix to the roles that may access it.
 */
const dashboardAllowedRoles: Record<string, UserRole[]> = {
  "/super-admin": ["super_admin"],
  "/tenant-admin": ["tenant_admin"],
  "/institute-owner": ["institute_owner"],
  "/dashboard/admin": ["admin"],
  "/teacher": ["teacher"],
  "/student": ["student"],
  "/parent": ["parent"],
  "/dashboard/registrar": ["registrar"],
  "/dashboard/bursar": ["bursar"],
  "/dashboard/nurse": ["nurse"],
  "/dashboard/counselor": ["counselor"],
  "/dashboard/transport": ["transport_manager"],
  "/dashboard/hr": ["hr_manager"],
  "/dashboard/attendance-clerk": ["attendance_clerk"],
  "/dashboard/librarian": ["librarian"],
  "/dashboard/cafeteria": ["cafeteria_manager"],
};

/**
 * Returns true if the given role is allowed to access the given pathname.
 */
export function canAccessRoute(role: UserRole, pathname: string): boolean {
  for (const [prefix, roles] of Object.entries(dashboardAllowedRoles)) {
    if (pathname === prefix || pathname.startsWith(prefix + "/")) {
      return roles.includes(role);
    }
  }
  // If route doesn't match any known dashboard, allow access
  return true;
}
