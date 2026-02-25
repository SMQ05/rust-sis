import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

/**
 * Route protection middleware.
 * Each isolated dashboard checks for its own auth cookie.
 * Login pages are always accessible.
 */
export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Super Admin routes
  if (pathname.startsWith("/super-admin") && pathname !== "/super-admin/login") {
    const token = request.cookies.get("sis-super-admin-token")?.value;
    if (!token) {
      const url = new URL("/super-admin/login", request.url);
      url.searchParams.set("from", pathname);
      return NextResponse.redirect(url);
    }
  }

  // Tenant Admin routes
  if (pathname.startsWith("/tenant-admin") && pathname !== "/tenant-admin/login") {
    const token = request.cookies.get("sis-tenant-admin-token")?.value;
    if (!token) {
      const url = new URL("/tenant-admin/login", request.url);
      url.searchParams.set("from", pathname);
      return NextResponse.redirect(url);
    }
  }

  // Institute Owner routes
  if (pathname.startsWith("/institute-owner") && pathname !== "/institute-owner/login") {
    const token = request.cookies.get("sis-institute-owner-token")?.value;
    if (!token) {
      const url = new URL("/institute-owner/login", request.url);
      url.searchParams.set("from", pathname);
      return NextResponse.redirect(url);
    }
  }

  // Student routes
  if (pathname.startsWith("/student") && pathname !== "/student/login") {
    const token = request.cookies.get("sis-student-token")?.value;
    if (!token) {
      const url = new URL("/student/login", request.url);
      url.searchParams.set("from", pathname);
      return NextResponse.redirect(url);
    }
  }

  // Parent routes
  if (pathname.startsWith("/parent") && pathname !== "/parent/login") {
    const token = request.cookies.get("sis-parent-token")?.value;
    if (!token) {
      const url = new URL("/parent/login", request.url);
      url.searchParams.set("from", pathname);
      return NextResponse.redirect(url);
    }
  }

  // Teacher routes
  if (pathname.startsWith("/teacher") && pathname !== "/teacher/login") {
    const token = request.cookies.get("sis-teacher-token")?.value;
    if (!token) {
      const url = new URL("/teacher/login", request.url);
      url.searchParams.set("from", pathname);
      return NextResponse.redirect(url);
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/super-admin/:path*",
    "/tenant-admin/:path*",
    "/institute-owner/:path*",
    "/student/:path*",
    "/parent/:path*",
    "/teacher/:path*",
  ],
};
