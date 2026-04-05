/**
 * SaaS Super Admin Login Page
 * 
 * Enterprise-grade authentication with:
 * - Email + Password
 * - Mandatory 2FA (TOTP)
 * - Rate limiting display
 * - Argon2id password hashing (handled server-side)
 * - IP-based restrictions
 */

"use client";

import { Suspense, useState, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useSaasAuth } from "@/lib/saas/auth/store";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Shield, AlertCircle, Lock, Mail, Key } from "lucide-react";
import { cn } from "@/lib/utils";

export default function SaasLoginPage() {
  return (
    <Suspense fallback={<LoginSkeleton />}>
      <SaasLoginForm />
    </Suspense>
  );
}

function LoginSkeleton() {
  return (
    <div className="min-h-screen bg-[#0a0a0f] flex items-center justify-center p-4">
      <Card className="w-full max-w-md bg-[#1a1a24] border-gray-800">
        <CardContent className="p-8">
          <div className="animate-pulse space-y-4">
            <div className="h-8 bg-gray-800 rounded w-3/4 mx-auto" />
            <div className="h-4 bg-gray-800 rounded w-1/2 mx-auto" />
            <div className="h-10 bg-gray-800 rounded" />
            <div className="h-10 bg-gray-800 rounded" />
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function SaasLoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const {
    requires2FA,
    tempToken,
    recordAttempt,
    checkRateLimit,
    initiateLogin,
    completeLogin,
  } = useSaasAuth();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [totpCode, setTotpCode] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [rateLimited, setRateLimited] = useState(false);

  // Check rate limit on mount
  useEffect(() => {
    if (!checkRateLimit()) {
      setRateLimited(true);
      setError("Too many failed attempts. Please try again in 5 minutes.");
    }
  }, [checkRateLimit]);

  // Get client IP (for audit logging)
  const getClientIp = async (): Promise<string> => {
    try {
      const res = await fetch("https://api.ipify.org?format=json");
      const data = await res.json();
      return data.ip;
    } catch {
      return "unknown";
    }
  };

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (!checkRateLimit()) {
      setRateLimited(true);
      setError("Too many failed attempts. Please try again in 5 minutes.");
      return;
    }

    setLoading(true);

    try {
      const clientIp = await getClientIp();

      // Step 1: Validate credentials
      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080/api/v1"}/saas/auth/login`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email, password, ip: clientIp }),
        }
      );

      const data = await res.json();

      if (!res.ok) {
        recordAttempt(false, clientIp);
        throw new Error(data.message || "Invalid credentials");
      }

      // Check if 2FA is required
      if (data.requires2FA) {
        initiateLogin(email, data.tempToken);
      } else {
        // Direct login (shouldn't happen for SaaS admin)
        throw new Error("2FA is mandatory for SaaS admin access");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed");
    } finally {
      setLoading(false);
    }
  };

  const handle2FASubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const clientIp = await getClientIp();

      // Step 2: Verify TOTP
      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080/api/v1"}/saas/auth/verify-2fa`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            tempToken,
            totpCode: totpCode.replace(/\s/g, ""),
            ip: clientIp,
          }),
        }
      );

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.message || "Invalid 2FA code");
      }

      // Success - complete login
      recordAttempt(true, clientIp);
      completeLogin(
        {
          id: data.user.id,
          email: data.user.email,
          role: "super_admin",
          lastLoginAt: data.user.last_login_at,
          loginMethod: "2fa",
        },
        data.accessToken
      );

      // Redirect to dashboard
      const from = searchParams.get("from") || "/super-admin/dashboard";
      router.push(from);
    } catch (err) {
      setError(err instanceof Error ? err.message : "2FA verification failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0a0a0f] flex items-center justify-center p-4">
      <Card className="w-full max-w-md bg-[#1a1a24] border-gray-800 shadow-2xl">
        <CardHeader className="text-center space-y-4 pb-8">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-blue-600/20 ring-1 ring-blue-500/30">
            <Shield className="h-8 w-8 text-blue-400" />
          </div>
          <div>
            <CardTitle className="text-2xl font-bold text-white">
              SaaS Admin Portal
            </CardTitle>
            <CardDescription className="text-gray-400 mt-2">
              {requires2FA
                ? "Enter your 2FA code to continue"
                : "Secure access for system administrators"}
            </CardDescription>
          </div>
        </CardHeader>

        <CardContent className="space-y-6">
          {error && (
            <Alert
              variant="destructive"
              className="bg-red-500/10 border-red-500/30 text-red-400"
            >
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          {!requires2FA ? (
            // Step 1: Password Login
            <form onSubmit={handlePasswordSubmit} className="space-y-4">
              <div className="space-y-2">
                <label className="text-sm font-medium text-gray-300">
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-500" />
                  <Input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="admin@example.com"
                    required
                    disabled={rateLimited}
                    className="pl-10 bg-[#0d0d14] border-gray-700 text-white placeholder:text-gray-600 focus-visible:ring-blue-500"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium text-gray-300">
                  Password
                </label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-500" />
                  <Input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    required
                    disabled={rateLimited}
                    minLength={12}
                    className="pl-10 bg-[#0d0d14] border-gray-700 text-white placeholder:text-gray-600 focus-visible:ring-blue-500"
                  />
                </div>
              </div>

              <Button
                type="submit"
                disabled={loading || rateLimited}
                className={cn(
                  "w-full bg-blue-600 hover:bg-blue-700 text-white font-medium",
                  loading && "opacity-70 cursor-not-allowed"
                )}
              >
                {loading ? "Authenticating..." : "Continue"}
              </Button>

              <p className="text-xs text-center text-gray-500">
                Protected by Argon2id encryption and mandatory 2FA
              </p>
            </form>
          ) : (
            // Step 2: 2FA Verification
            <form onSubmit={handle2FASubmit} className="space-y-4">
              <div className="space-y-2">
                <label className="text-sm font-medium text-gray-300">
                  Two-Factor Authentication Code
                </label>
                <div className="relative">
                  <Key className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-500" />
                  <Input
                    type="text"
                    value={totpCode}
                    onChange={(e) =>
                      setTotpCode(e.target.value.replace(/\D/g, "").slice(0, 6))
                    }
                    placeholder="000000"
                    required
                    maxLength={6}
                    autoComplete="one-time-code"
                    inputMode="numeric"
                    className="pl-10 bg-[#0d0d14] border-gray-700 text-white placeholder:text-gray-600 focus-visible:ring-blue-500 text-center text-lg tracking-[0.5em] font-mono"
                  />
                </div>
                <p className="text-xs text-gray-500">
                  Enter the 6-digit code from your authenticator app
                </p>
              </div>

              <Button
                type="submit"
                disabled={loading || totpCode.length !== 6}
                className={cn(
                  "w-full bg-blue-600 hover:bg-blue-700 text-white font-medium",
                  loading && "opacity-70 cursor-not-allowed"
                )}
              >
                {loading ? "Verifying..." : "Verify & Sign In"}
              </Button>

              <Button
                type="button"
                variant="ghost"
                onClick={() => useSaasAuth.getState().clear2FA()}
                disabled={loading}
                className="w-full text-gray-400 hover:text-gray-300"
              >
                Back to login
              </Button>
            </form>
          )}

          <div className="pt-4 border-t border-gray-800">
            <div className="flex items-center justify-center gap-2 text-xs text-gray-500">
              <Shield className="h-3 w-3" />
              <span>IP Restricted • Audit Logged • Encrypted</span>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
