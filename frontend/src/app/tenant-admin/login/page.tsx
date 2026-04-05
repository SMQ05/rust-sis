"use client";

import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useTenantAdminAuth } from "@/stores/tenant-admin-auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Building, AlertCircle } from "lucide-react";

export default function TenantAdminLoginPage() {
  return (
    <Suspense>
      <TenantAdminLoginForm />
    </Suspense>
  );
}

function TenantAdminLoginForm() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const router = useRouter();
  const searchParams = useSearchParams();
  const login = useTenantAdminAuth((s) => s.login);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080/api/v1";
      const res = await fetch(`${API_BASE}/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });

      if (!res.ok) {
        const errorData = await res.json().catch(() => null);
        throw new Error(errorData?.message || "Invalid credentials");
      }

      const data = await res.json();

      if (data.user?.role !== "super_admin") {
        throw new Error("Access denied. Tenant admin role required.");
      }

      document.cookie = `sis-tenant-admin-token=${data.token}; path=/; max-age=86400; samesite=strict`;

      login(data.token, {
        id: data.user.id,
        email: data.user.email,
        role: "tenant_admin",
        tenant_id: data.user.tenant_id,
      });

      const from = searchParams.get("from") || "/tenant-admin";
      router.replace(from);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-900 via-blue-950 to-slate-900 p-4">
      <Card className="w-full max-w-md border-slate-700 bg-slate-800/80 text-slate-100 backdrop-blur">
        <CardHeader className="text-center space-y-3">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-blue-600/20 ring-1 ring-blue-500/30">
            <Building className="h-6 w-6 text-blue-400" />
          </div>
          <CardTitle className="text-xl text-white">District Admin Portal</CardTitle>
          <CardDescription className="text-slate-400">
            Sign in to manage your district schools and operations.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <div className="flex items-center gap-2 rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-400">
                <AlertCircle className="h-4 w-4 shrink-0" />
                {error}
              </div>
            )}
            <div className="space-y-2">
              <label htmlFor="ta-email" className="text-sm font-medium text-slate-300">
                Email
              </label>
              <Input
                id="ta-email"
                type="email"
                placeholder="admin@district.edu"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                autoComplete="username"
                className="border-slate-600 bg-slate-900 text-slate-100 placeholder:text-slate-500 focus-visible:ring-blue-500"
              />
            </div>
            <div className="space-y-2">
              <label htmlFor="ta-password" className="text-sm font-medium text-slate-300">
                Password
              </label>
              <Input
                id="ta-password"
                type="password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                autoComplete="current-password"
                className="border-slate-600 bg-slate-900 text-slate-100 placeholder:text-slate-500 focus-visible:ring-blue-500"
              />
            </div>
            <Button
              type="submit"
              className="w-full bg-blue-600 hover:bg-blue-700 text-white"
              disabled={loading}
            >
              {loading ? "Signing in..." : "Sign In"}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
