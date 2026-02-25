import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

const ROLES = [
  "super-admin",
  "tenant-admin",
  "institute-owner",
  "student",
  "parent",
  "teacher",
  "bursar",
  "nurse",
  "registrar",
  "counselor",
  "transport",
  "hr",
  "attendance-clerk",
  "cafeteria",
  "librarian"
];

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  for (const role of ROLES) {
    if (pathname.startsWith(`/${role}`) && pathname !== `/${role}/login`) {
      const token = request.cookies.get(`sis-${role}-token`)?.value;
      if (!token) {
        const url = new URL(`/${role}/login`, request.url);
        url.searchParams.set("from", pathname);
        return NextResponse.redirect(url);
      }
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
    "/bursar/:path*",
    "/nurse/:path*",
    "/registrar/:path*",
    "/counselor/:path*",
    "/transport/:path*",
    "/hr/:path*",
    "/attendance-clerk/:path*",
    "/cafeteria/:path*",
    "/librarian/:path*"
  ],
};
