"use client";

import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useInstituteOwnerAuth } from "@/stores/institute-owner-auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { School, AlertCircle } from "lucide-react";

export default function InstituteOwnerLoginPage() {
  return (
    <Suspense>
      <InstituteOwnerLoginForm />
    </Suspense>
  );
}

function InstituteOwnerLoginForm() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const router = useRouter();
  const searchParams = useSearchParams();
  const login = useInstituteOwnerAuth((s) => s.login);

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

      if (data.user?.role !== "institute_owner") {
        throw new Error("Access denied. Institute owner role required.");
      }

      document.cookie = `sis-institute-owner-token=${data.token}; path=/; max-age=86400; samesite=strict`;

      login(data.token, {
        id: data.user.id,
        email: data.user.email,
        role: "institute_owner",
        school_id: data.user.school_id,
        school_name: data.user.school_name,
      });

      const from = searchParams.get("from") || "/institute-owner";
      router.replace(from);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-amber-950 via-orange-950 to-amber-900 p-4">
      <Card className="w-full max-w-md border-amber-800/50 bg-amber-950/80 text-amber-100 backdrop-blur">
        <CardHeader className="text-center space-y-3">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-amber-600/20 ring-1 ring-amber-500/30">
            <School className="h-6 w-6 text-amber-400" />
          </div>
          <CardTitle className="text-xl text-white">School Owner Portal</CardTitle>
          <CardDescription className="text-amber-300/60">
            Sign in to manage your school operations.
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
              <label htmlFor="io-email" className="text-sm font-medium text-amber-200">
                Email
              </label>
              <Input
                id="io-email"
                type="email"
                placeholder="owner@school.edu"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                autoComplete="username"
                className="border-amber-700/50 bg-amber-950 text-amber-100 placeholder:text-amber-600/50 focus-visible:ring-amber-500"
              />
            </div>
            <div className="space-y-2">
              <label htmlFor="io-password" className="text-sm font-medium text-amber-200">
                Password
              </label>
              <Input
                id="io-password"
                type="password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                autoComplete="current-password"
                className="border-amber-700/50 bg-amber-950 text-amber-100 placeholder:text-amber-600/50 focus-visible:ring-amber-500"
              />
            </div>
            <Button
              type="submit"
              className="w-full bg-amber-600 hover:bg-amber-700 text-white"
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
