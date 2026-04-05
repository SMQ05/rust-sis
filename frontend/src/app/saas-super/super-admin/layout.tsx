/**
 * SaaS Super Admin Layout
 * 
 * Completely isolated from the main school application.
 * Uses separate authentication, dark mode by default, and enterprise-grade security.
 */

import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { jwtVerify } from "jose";
import { SaasSidebar } from "@/components/saas/layout/sidebar";
import { SaasTopbar } from "@/components/saas/layout/topbar";
import { SaasProvider } from "@/components/saas/layout/provider";

// JWT secret for SaaS admin (different from main app)
const SAAS_JWT_SECRET = new TextEncoder().encode(
  process.env.SAAS_JWT_SECRET || "saas-super-admin-secret-key-min-32-chars"
);

interface SaasUser {
  sub: string;
  email: string;
  role: string;
  iat: number;
  exp: number;
}

async function verifySaasToken(): Promise<SaasUser | null> {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get("saas_token")?.value;
    
    if (!token) return null;
    
    const { payload } = await jwtVerify(token, SAAS_JWT_SECRET);
    
    // Strict role check - only super_admin allowed
    if (payload.role !== "super_admin") {
      return null;
    }
    
    return payload as SaasUser;
  } catch {
    return null;
  }
}

export default async function SaasSuperAdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // Server-side auth check
  const user = await verifySaasToken();
  
  if (!user) {
    redirect("/super-admin/login");
  }
  
  return (
    <SaasProvider>
      <div className="min-h-screen bg-[#0a0a0f] text-gray-100">
        <div className="flex h-screen overflow-hidden">
          {/* Sidebar */}
          <SaasSidebar user={user} />
          
          {/* Main Content */}
          <div className="flex flex-col flex-1 overflow-hidden">
            <SaasTopbar user={user} />
            <main className="flex-1 overflow-y-auto bg-[#0a0a0f] p-6">
              {children}
            </main>
          </div>
        </div>
      </div>
    </SaasProvider>
  );
}
