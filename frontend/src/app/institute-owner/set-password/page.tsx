"use client";

import { Suspense, useState, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Crown, Eye, EyeOff, CheckCircle2, AlertCircle, Loader2, KeyRound } from "lucide-react";
import Link from "next/link";

export default function SetPasswordPage() {
  return (
    <Suspense>
      <SetPasswordForm />
    </Suspense>
  );
}

function SetPasswordForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get("token") || "";

  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    if (!token) {
      setError("Invalid or missing activation link. Please contact your administrator.");
    }
  }, [token]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    if (password !== confirm) {
      setError("Passwords do not match.");
      return;
    }

    setLoading(true);
    try {
      const API_BASE =
        process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080/api/v1";

      const res = await fetch(`${API_BASE}/saas/public/set-password`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, password }),
      });

      const data = await res.json().catch(() => ({}));

      if (res.ok && data.success !== false) {
        setSuccess(true);
        // Redirect to login after 3 seconds
        setTimeout(() => {
          router.push("/institute-owner/login");
        }, 3000);
      } else {
        setError(
          data.error ||
            data.message ||
            "Failed to set password. The link may have expired."
        );
      }
    } catch {
      setError("Failed to connect to server. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  if (success) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-amber-950 via-amber-900 to-orange-900 flex flex-col justify-center py-12 sm:px-6 lg:px-8">
        <div className="sm:mx-auto sm:w-full sm:max-w-md">
          <div className="bg-white/10 backdrop-blur border border-white/20 py-10 px-6 shadow-xl rounded-xl text-center">
            <div className="flex justify-center mb-4">
              <div className="w-16 h-16 bg-green-500/20 border border-green-400/40 rounded-full flex items-center justify-center">
                <CheckCircle2 className="w-9 h-9 text-green-400" />
              </div>
            </div>
            <h2 className="text-2xl font-bold text-white mb-2">Password Set!</h2>
            <p className="text-amber-200 text-sm mb-6">
              Your account is now active. Redirecting you to login…
            </p>
            <Link
              href="/institute-owner/login"
              className="inline-block bg-amber-600 hover:bg-amber-700 text-white px-6 py-2.5 rounded-lg font-medium transition-colors"
            >
              Go to Login
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-amber-950 via-amber-900 to-orange-900 flex flex-col justify-center py-12 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="sm:mx-auto sm:w-full sm:max-w-md">
        <div className="flex justify-center">
          <div className="w-14 h-14 bg-amber-600/20 border border-amber-500/30 rounded-2xl flex items-center justify-center">
            <Crown className="w-8 h-8 text-amber-400" />
          </div>
        </div>
        <h2 className="mt-6 text-center text-3xl font-extrabold text-white">
          Activate Your Account
        </h2>
        <p className="mt-2 text-center text-sm text-amber-300">
          Set a password to access your campus owner portal
        </p>
      </div>

      {/* Card */}
      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
        <div className="bg-white/10 backdrop-blur border border-white/20 py-8 px-4 shadow-xl rounded-xl sm:px-10">
          {/* Error from token check */}
          {!token && (
            <div className="flex items-start gap-2 bg-red-500/10 border border-red-500/30 text-red-300 px-4 py-3 rounded-lg text-sm mb-5">
              <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
              <span>
                Invalid activation link. Please contact your administrator or
                request a new link.
              </span>
            </div>
          )}

          {token && (
            <form className="space-y-5" onSubmit={handleSubmit}>
              {/* General error */}
              {error && (
                <div className="flex items-start gap-2 bg-red-500/10 border border-red-500/30 text-red-300 px-4 py-3 rounded-lg text-sm">
                  <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              {/* Info box */}
              <div className="bg-amber-500/10 border border-amber-400/30 rounded-lg px-4 py-3 flex items-start gap-2">
                <KeyRound className="w-4 h-4 text-amber-400 mt-0.5 shrink-0" />
                <p className="text-amber-200 text-xs">
                  Choose a strong password with at least 8 characters. You will
                  use your assigned email and this password to sign in.
                </p>
              </div>

              {/* New Password */}
              <div>
                <label className="block text-sm font-medium text-amber-100 mb-1.5">
                  New Password
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    minLength={8}
                    placeholder="Min. 8 characters"
                    className="w-full pr-10 bg-white/10 border border-white/20 text-white placeholder-white/40 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-amber-400/50 focus:border-amber-400/50"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-white/40 hover:text-white/70"
                  >
                    {showPassword ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
                {/* Strength hint */}
                {password.length > 0 && (
                  <div className="mt-1.5 flex gap-1">
                    {[1, 2, 3, 4].map((i) => (
                      <div
                        key={i}
                        className={`h-1 flex-1 rounded-full transition-colors ${
                          password.length >= i * 3
                            ? password.length >= 12
                              ? "bg-green-400"
                              : password.length >= 8
                              ? "bg-amber-400"
                              : "bg-red-400"
                            : "bg-white/20"
                        }`}
                      />
                    ))}
                  </div>
                )}
              </div>

              {/* Confirm Password */}
              <div>
                <label className="block text-sm font-medium text-amber-100 mb-1.5">
                  Confirm Password
                </label>
                <div className="relative">
                  <input
                    type={showConfirm ? "text" : "password"}
                    value={confirm}
                    onChange={(e) => setConfirm(e.target.value)}
                    required
                    placeholder="Repeat your password"
                    className={`w-full pr-10 bg-white/10 border text-white placeholder-white/40 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-amber-400/50 ${
                      confirm.length > 0 && confirm !== password
                        ? "border-red-400/60 focus:border-red-400/60"
                        : confirm.length > 0 && confirm === password
                        ? "border-green-400/60 focus:border-green-400/60"
                        : "border-white/20 focus:border-amber-400/50"
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirm((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-white/40 hover:text-white/70"
                  >
                    {showConfirm ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
                {confirm.length > 0 && confirm !== password && (
                  <p className="mt-1 text-xs text-red-300">
                    Passwords do not match
                  </p>
                )}
              </div>

              {/* Submit */}
              <button
                type="submit"
                disabled={loading || !password || !confirm}
                className="w-full flex justify-center items-center gap-2 bg-amber-600 hover:bg-amber-700 disabled:bg-amber-800/60 disabled:cursor-not-allowed text-white py-2.5 px-4 rounded-lg font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-amber-400 focus:ring-offset-2 focus:ring-offset-transparent"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Activating…
                  </>
                ) : (
                  "Activate Account"
                )}
              </button>

              <p className="text-center text-xs text-amber-300/70 mt-2">
                Already have a password?{" "}
                <Link
                  href="/institute-owner/login"
                  className="text-amber-300 hover:text-amber-200 underline"
                >
                  Sign in
                </Link>
              </p>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
