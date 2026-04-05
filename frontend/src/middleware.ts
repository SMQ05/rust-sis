import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

/**
 * Role-to-cookie name mapping.
 * The URL path prefix uses kebab-case (e.g. /multi-campus-head)
 * but some cookie names differ from the simple `sis-${role}-token` pattern.
 */
const COOKIE_MAP: Record<string, string> = {
  "admin": "sis-admin-token",
  "super-admin": "sis-super-admin-token",
  "tenant-admin": "sis-tenant-admin-token",
  "institute-owner": "sis-institute-owner-token",
  "multi-campus-head": "sis-multi-campus-head-token",
  "student": "sis-student-token",
  "parent": "sis-parent-token",
  "teacher": "sis-teacher-token",
  "bursar": "sis-bursar-token",
  "nurse": "sis-nurse-token",
  "registrar": "sis-registrar-token",
  "counselor": "sis-counselor-token",
  "transport": "sis-transport-token",
  "hr": "sis-hr-token",
  "attendance-clerk": "sis-attendance-clerk-token",
  "cafeteria": "sis-cafeteria-token",
  "librarian": "sis-librarian-token",
};

const ROLES = Object.keys(COOKIE_MAP);

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Public sub-paths that don't require auth (e.g. set-password links)
  const PUBLIC_SUFFIXES = ["/login", "/set-password", "/reset-password", "/forgot-password"];

  for (const role of ROLES) {
    if (pathname.startsWith(`/${role}`)) {
      const isPublic = PUBLIC_SUFFIXES.some((suffix) =>
        pathname === `/${role}${suffix}` || pathname.startsWith(`/${role}${suffix}?`)
      );
      if (!isPublic) {
        const cookieName = COOKIE_MAP[role];
        const token = request.cookies.get(cookieName)?.value;
        if (!token) {
          const url = new URL(`/${role}/login`, request.url);
          url.searchParams.set("from", pathname);
          return NextResponse.redirect(url);
        }
      }
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/admin/:path*",
    "/super-admin/:path*",
    "/tenant-admin/:path*",
    "/institute-owner/:path*",
    "/multi-campus-head/:path*",
    "/student/:path*",
    "/parent/:path*",
    "/teacher/:path*",
    "/bursar/:path*",
    "/nurse/:path*",
    "/registrar/:path*",
    "/counselor/:path*",
    "/transport/:path*",
    "/hr/:path*",
    "/attendance-clerk/:path*",
    "/cafeteria/:path*",
    "/librarian/:path*",
  ],
};
