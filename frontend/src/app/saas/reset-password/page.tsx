"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Building2, Loader2, ArrowLeft, CheckCircle, XCircle } from "lucide-react";
import { saasApi } from "@/lib/api/client";

function ResetPasswordForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get("token");

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState<"idle" | "loading" | "success" | "error">("idle");
  const [message, setMessage] = useState("");

  useState(() => {
    if (!token) {
      setStatus("error");
      setMessage("Invalid reset link. Please request a new password reset.");
    } else {
      setStatus("idle");
    }
  });

  useEffect(() => {
    if (!token) {
      setStatus("error");
      setMessage("Invalid reset link. Please request a new password reset.");
    }
  }, [token]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (password !== confirmPassword) {
      setMessage("Passwords do not match");
      return;
    }

    if (password.length < 6) {
      setMessage("Password must be at least 6 characters");
      return;
    }

    setLoading(true);
    setMessage("");

    try {
      const res = await saasApi.post<{ success: boolean; message: string }>("/saas/public/reset-password", {
        token,
        password,
      });

      if (res.success) {
        setStatus("success");
        setMessage(res.message);
      } else {
        setStatus("error");
        setMessage(res.message || "Failed to reset password");
      }
    } catch (err) {
      console.error("Reset password error:", err);
      setStatus("error");
      setMessage("An error occurred. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  if (status === "loading" || !token) {
    return (
      <Card className="w-full max-w-md bg-slate-900/80 backdrop-blur border-purple-500/20">
        <CardContent className="pt-6">
          <div className="flex flex-col items-center justify-center space-y-4">
            <Loader2 className="w-8 h-8 animate-spin text-purple-400" />
            <p className="text-slate-400">Validating reset link...</p>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (status === "success") {
    return (
      <Card className="w-full max-w-md relative bg-slate-900/80 backdrop-blur border-green-500/20">
        <CardHeader className="text-center space-y-4">
          <div className="mx-auto w-12 h-12 bg-green-500/20 rounded-full flex items-center justify-center">
            <CheckCircle className="w-6 h-6 text-green-400" />
          </div>
          <CardTitle className="text-2xl font-bold text-white">Password Reset!</CardTitle>
          <p className="text-slate-400 text-sm">{message}</p>
        </CardHeader>
        <CardContent className="space-y-4">
          <Button
            onClick={() => router.push("/saas/login")}
            className="w-full bg-purple-600 hover:bg-purple-700 text-white"
          >
            Go to Login
          </Button>
        </CardContent>
      </Card>
    );
  }

  if (status === "error") {
    return (
      <Card className="w-full max-w-md relative bg-slate-900/80 backdrop-blur border-red-500/20">
        <CardHeader className="text-center space-y-4">
          <div className="mx-auto w-12 h-12 bg-red-500/20 rounded-full flex items-center justify-center">
            <XCircle className="w-6 h-6 text-red-400" />
          </div>
          <CardTitle className="text-2xl font-bold text-white">Reset Failed</CardTitle>
          <p className="text-slate-400 text-sm">{message}</p>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="text-center">
            <Link
              href="/saas/forgot-password"
              className="text-purple-400 hover:text-purple-300 text-sm"
            >
              Request a new password reset
            </Link>
          </div>
          <Button
            onClick={() => router.push("/saas/login")}
            variant="outline"
            className="w-full border-purple-500/30 text-purple-400 hover:bg-purple-500/10"
          >
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back to Login
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="w-full max-w-md relative bg-slate-900/80 backdrop-blur border-purple-500/20">
      <CardHeader className="text-center space-y-4">
        <div className="mx-auto w-12 h-12 bg-purple-500/20 rounded-full flex items-center justify-center">
          <Building2 className="w-6 h-6 text-purple-400" />
        </div>
        <CardTitle className="text-2xl font-bold text-white">Reset Password</CardTitle>
        <p className="text-slate-400 text-sm">
          Enter your new password below.
        </p>
      </CardHeader>

      <CardContent className="space-y-4">
        {message && (
          <div className="p-3 rounded-lg text-sm bg-red-500/20 text-red-400 border border-red-500/30">
            {message}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <label className="text-sm text-slate-300">New Password</label>
            <Input
              type="password"
              placeholder="Enter new password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              minLength={6}
              className="bg-slate-800/50 border-slate-700 text-white placeholder:text-slate-500 focus:border-purple-500 focus:ring-purple-500"
            />
          </div>

          <div className="space-y-2">
            <label className="text-sm text-slate-300">Confirm Password</label>
            <Input
              type="password"
              placeholder="Confirm new password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              required
              minLength={6}
              className="bg-slate-800/50 border-slate-700 text-white placeholder:text-slate-500 focus:border-purple-500 focus:ring-purple-500"
            />
          </div>

          <Button
            type="submit"
            disabled={loading || !password || !confirmPassword}
            className="w-full bg-purple-600 hover:bg-purple-700 text-white"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Resetting...
              </>
            ) : (
              "Reset Password"
            )}
          </Button>
        </form>

        <div className="text-center pt-4 border-t border-slate-800">
          <Link
            href="/saas/login"
            className="inline-flex items-center text-sm text-purple-400 hover:text-purple-300"
          >
            <ArrowLeft className="w-4 h-4 mr-1" />
            Back to Login
          </Link>
        </div>
      </CardContent>
    </Card>
  );
}

export default function ResetPasswordPage() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900 p-4">
      <div className="absolute inset-0 bg-[url('/grid.svg')] bg-center [mask-image:linear-gradient(180deg,white,rgba(255,255,255,0))]" />

      <Suspense fallback={
        <Card className="w-full max-w-md bg-slate-900/80 backdrop-blur border-purple-500/20">
          <CardContent className="pt-6">
            <div className="flex flex-col items-center justify-center space-y-4">
              <Loader2 className="w-8 h-8 animate-spin text-purple-400" />
              <p className="text-slate-400">Loading...</p>
            </div>
          </CardContent>
        </Card>
      }>
        <ResetPasswordForm />
      </Suspense>
    </div>
  );
}
