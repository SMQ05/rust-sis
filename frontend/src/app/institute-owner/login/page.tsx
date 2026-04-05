"use client";

import { Suspense, useState, useEffect, useRef } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { setPortalToken } from "@/lib/api/client";
import { Crown, AlertCircle, Loader2 } from "lucide-react";
import { toast } from "sonner";

export default function InstituteOwnerLoginPage() {
  return (
    <Suspense>
      <InstituteOwnerLoginForm />
    </Suspense>
  );
}

function InstituteOwnerLoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const sessionExpiredShown = useRef(false);

  // Show toast notification when redirected due to session expiry
  useEffect(() => {
    if (searchParams.get("session_expired") === "1" && !sessionExpiredShown.current) {
      sessionExpiredShown.current = true;
      toast.error("Session expired, please login again", {
        duration: 5000,
        id: "session-expired",
      });
      // Clean up the URL without reloading
      const url = new URL(window.location.href);
      url.searchParams.delete("session_expired");
      window.history.replaceState({}, "", url.toString());
    }
  }, [searchParams]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080/api/v1";
      const res = await fetch(`${API_BASE}/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      if (res.ok) {
        const data = await res.json();
        const role = data.user?.role || data.role;
        if (role === "multi_campus_head") {
          // MCH users should use the MCH portal, redirect them
          setError("You have a Multi-Campus Head account. Redirecting to the correct portal...");
          setTimeout(() => router.push("/multi-campus-head/login"), 1500);
          return;
        }
        if (!["institute_owner", "super_admin"].includes(role)) {
          setError("Access denied. Institute Owner role required.");
          return;
        }
        setPortalToken("institute_owner", data.token || data.access_token);
        localStorage.setItem("sis-user", JSON.stringify(data.user || {}));
        router.push(searchParams.get("from") || "/institute-owner");
      } else {
        const data = await res.json().catch(() => null);
        setError(data?.message || data?.error || "Invalid credentials.");
      }
    } catch {
      setError("Failed to connect to server.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-amber-950 via-amber-900 to-orange-900 flex flex-col justify-center py-12 sm:px-6 lg:px-8">
      <div className="sm:mx-auto sm:w-full sm:max-w-md">
        <div className="flex justify-center">
          <div className="w-14 h-14 bg-amber-600/20 border border-amber-500/30 rounded-2xl flex items-center justify-center">
            <Crown className="w-8 h-8 text-amber-400" />
          </div>
        </div>
        <h2 className="mt-6 text-center text-3xl font-extrabold text-white">Institute Owner</h2>
        <p className="mt-2 text-center text-sm text-amber-300">Campus administration portal</p>
      </div>
      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
        <div className="bg-white/10 backdrop-blur border border-white/20 py-8 px-4 shadow-xl rounded-xl sm:px-10">
          <form className="space-y-5" onSubmit={handleLogin}>
            {error && (
              <div className="flex items-start gap-2 bg-red-500/10 border border-red-500/30 text-red-300 px-4 py-3 rounded-lg text-sm">
                <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
                <span>{error}</span>
              </div>
            )}
            <div>
              <label className="block text-sm font-medium text-amber-200 mb-1">Email Address</label>
              <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3 py-2 bg-white/10 border border-white/20 rounded-lg text-white placeholder-amber-400 focus:outline-none focus:ring-2 focus:ring-amber-500 sm:text-sm"
                placeholder="owner@school.edu" />
            </div>
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-sm font-medium text-amber-200">Password</label>
                <a href="/forgot-password" className="text-xs text-amber-400 hover:text-amber-300">Forgot password?</a>
              </div>
              <input type="password" required value={password} onChange={(e) => setPassword(e.target.value)}
                className="w-full px-3 py-2 bg-white/10 border border-white/20 rounded-lg text-white placeholder-amber-400 focus:outline-none focus:ring-2 focus:ring-amber-500 sm:text-sm"
                placeholder="••••••••" />
            </div>
            <button type="submit" disabled={loading}
              className="w-full flex justify-center items-center gap-2 py-2.5 px-4 rounded-lg text-sm font-medium text-white bg-amber-600 hover:bg-amber-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors">
              {loading ? <><Loader2 className="w-4 h-4 animate-spin" />Signing in...</> : "Sign In to Owner Portal"}
            </button>
          </form>
          <div className="mt-4 text-center">
            <a href="/login" className="text-sm text-amber-400 hover:text-amber-300 transition-colors">← Back to role selection</a>
          </div>
        </div>
      </div>
    </div>
  );
}
