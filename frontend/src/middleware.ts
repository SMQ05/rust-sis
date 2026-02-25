import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Only protect /super-admin routes (except login)
  if (pathname.startsWith("/super-admin") && pathname !== "/super-admin/login") {
    // Check for super admin token cookie
    const token = request.cookies.get("sis-super-admin-token")?.value;

    if (!token) {
      const loginUrl = new URL("/super-admin/login", request.url);
      loginUrl.searchParams.set("from", pathname);
      return NextResponse.redirect(loginUrl);
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/super-admin/:path*"],
};
