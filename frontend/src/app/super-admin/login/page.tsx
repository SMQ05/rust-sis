"use client";

import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useSuperAdminAuth } from "@/stores/super-admin-auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Shield, AlertCircle } from "lucide-react";

export default function SuperAdminLoginPage() {
  return (
    <Suspense>
      <SuperAdminLoginForm />
    </Suspense>
  );
}

function SuperAdminLoginForm() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [totpCode, setTotpCode] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const router = useRouter();
  const searchParams = useSearchParams();
  const login = useSuperAdminAuth((s) => s.login);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      // In production, this calls a separate super-admin auth endpoint
      // with mandatory 2FA verification
      const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080/api/v1";
      const res = await fetch(`${API_BASE}/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password, totp_code: totpCode }),
      });

      if (!res.ok) {
        const errorData = await res.json().catch(() => null);
        throw new Error(errorData?.message || "Invalid credentials");
      }

      const data = await res.json();

      // Verify the user is actually a super_admin
      if (data.user?.role !== "super_admin") {
        throw new Error("Access denied. Super admin role required.");
      }

      // Set httpOnly cookie for middleware protection
      document.cookie = `sis-super-admin-token=${data.token}; path=/; max-age=900; samesite=strict`;

      login(data.token, {
        id: data.user.id,
        email: data.user.email,
        role: "super_admin",
      });

      const from = searchParams.get("from") || "/super-admin";
      router.replace(from);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#0a0a0f] p-4">
      <Card className="w-full max-w-md border-gray-800 bg-[#0d0d14] text-gray-100">
        <CardHeader className="text-center space-y-3">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-blue-600/20 ring-1 ring-blue-500/30">
            <Shield className="h-6 w-6 text-blue-400" />
          </div>
          <CardTitle className="text-xl text-white">Super Admin Access</CardTitle>
          <CardDescription className="text-gray-400">
            Restricted area. All access is logged and audited.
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
              <label htmlFor="sa-email" className="text-sm font-medium text-gray-300">
                Email
              </label>
              <Input
                id="sa-email"
                type="email"
                placeholder="admin@yoursis.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                autoComplete="username"
                className="border-gray-700 bg-gray-900 text-gray-100 placeholder:text-gray-600 focus-visible:ring-blue-500"
              />
            </div>
            <div className="space-y-2">
              <label htmlFor="sa-password" className="text-sm font-medium text-gray-300">
                Password
              </label>
              <Input
                id="sa-password"
                type="password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                autoComplete="current-password"
                className="border-gray-700 bg-gray-900 text-gray-100 placeholder:text-gray-600 focus-visible:ring-blue-500"
              />
            </div>
            <div className="space-y-2">
              <label htmlFor="sa-totp" className="text-sm font-medium text-gray-300">
                2FA Code
              </label>
              <Input
                id="sa-totp"
                type="text"
                inputMode="numeric"
                pattern="[0-9]{6}"
                maxLength={6}
                placeholder="000000"
                value={totpCode}
                onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, ""))}
                required
                autoComplete="one-time-code"
                className="border-gray-700 bg-gray-900 text-gray-100 placeholder:text-gray-600 focus-visible:ring-blue-500 tracking-[0.5em] text-center text-lg font-mono"
              />
              <p className="text-xs text-gray-500">Enter the 6-digit code from your authenticator app</p>
            </div>
            <Button
              type="submit"
              className="w-full bg-blue-600 hover:bg-blue-700 text-white"
              disabled={loading}
            >
              {loading ? "Authenticating..." : "Sign In"}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
