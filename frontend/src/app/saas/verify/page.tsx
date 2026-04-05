"use client";

import { useState, useEffect, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader2, Check, X, Mail, KeyRound } from "lucide-react";

function VerifyContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get("token");

  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [verified, setVerified] = useState(false);
  const [resending, setResending] = useState(false);

  useEffect(() => {
    if (token) {
      verifyWithToken();
    }
  }, [token]);

  const verifyWithToken = async () => {
    if (!token) return;
    setLoading(true);
    setMessage(null);

    try {
      const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080/api/v1";
      const res = await fetch(`${API_BASE}/saas/public/verify-email`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token }),
      });

      const data = await res.json();

      if (data.success) {
        setVerified(true);
        setMessage({ type: "success", text: data.message });
        setTimeout(() => {
          // Redirect to set password page with token/email
          const verificationToken = data.verification?.token;
          const userEmail = data.verification?.email;
          if (verificationToken) {
            router.push(`/saas/verify/set-password?token=${verificationToken}`);
          } else if (userEmail) {
            router.push(`/saas/verify/set-password?email=${encodeURIComponent(userEmail)}`);
          } else {
            // Fallback to login
            const accountType = data.user?.account_type || data.school?.account_type;
            if (accountType === "multi_campus") {
              router.push("/multi-campus-head/login");
            } else {
              router.push("/institute-owner/login");
            }
          }
        }, 2000);
      } else {
        setMessage({ type: "error", text: data.error });
      }
    } catch (err) {
      setMessage({ type: "error", text: "Failed to verify email" });
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async () => {
    if (!email || !otp) {
      setMessage({ type: "error", text: "Please enter email and OTP" });
      return;
    }

    setLoading(true);
    setMessage(null);

    try {
      const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080/api/v1";
      const res = await fetch(`${API_BASE}/saas/public/verify-email`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, otp }),
      });

      const data = await res.json();

      if (data.success) {
        setVerified(true);
        setMessage({ type: "success", text: data.message });
        setTimeout(() => {
          // Redirect to set password page with token/email
          const verificationToken = data.verification?.token;
          const userEmail = data.verification?.email;
          if (verificationToken) {
            router.push(`/saas/verify/set-password?token=${verificationToken}`);
          } else if (userEmail) {
            router.push(`/saas/verify/set-password?email=${encodeURIComponent(userEmail)}`);
          } else {
            // Fallback to login
            const accountType = data.user?.account_type || data.school?.account_type;
            if (accountType === "multi_campus") {
              router.push("/multi-campus-head/login");
            } else {
              router.push("/institute-owner/login");
            }
          }
        }, 2000);
      } else {
        setMessage({ type: "error", text: data.error });
      }
    } catch (err) {
      setMessage({ type: "error", text: "Failed to verify email" });
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    if (!email) {
      setMessage({ type: "error", text: "Please enter your email address" });
      return;
    }

    setResending(true);
    setMessage(null);

    try {
      const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080/api/v1";
      const res = await fetch(`${API_BASE}/saas/public/resend-verification`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });

      const data = await res.json();

      if (data.success) {
        setMessage({ type: "success", text: `Verification OTP sent to ${email}. OTP: ${data.verification?.otp}` });
      } else {
        setMessage({ type: "error", text: data.error });
      }
    } catch (err) {
      setMessage({ type: "error", text: "Failed to resend verification" });
    } finally {
      setResending(false);
    }
  };

  if (verified) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-900 via-blue-900 to-slate-900 flex items-center justify-center p-4">
        <Card className="bg-white/10 backdrop-blur-sm border-white/20 text-white max-w-md w-full">
          <CardContent className="pt-6 text-center">
            <div className="w-16 h-16 bg-green-500/20 rounded-full flex items-center justify-center mx-auto mb-4">
              <Check className="w-8 h-8 text-green-400" />
            </div>
            <h2 className="text-2xl font-bold mb-2">Email Verified!</h2>
            <p className="text-gray-300 mb-4">Redirecting to login...</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-blue-900 to-slate-900 flex items-center justify-center p-4">
      <Card className="bg-white/10 backdrop-blur-sm border-white/20 text-white max-w-md w-full">
        <CardHeader className="text-center">
          <CardTitle className="text-2xl flex items-center justify-center gap-2">
            <Mail className="w-6 h-6 text-blue-400" />
            Verify Your Email
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {message && (
            <div className={`p-3 rounded-lg text-sm ${
              message.type === "success"
                ? "bg-green-500/20 border border-green-500/30 text-green-300"
                : "bg-red-500/20 border border-red-500/30 text-red-300"
            }`}>
            {message.text}
          </div>
          )}

          {token ? (
            <div className="text-center py-4">
              <Loader2 className="w-8 h-8 animate-spin mx-auto mb-4 text-blue-400" />
              <p>Verifying your email...</p>
            </div>
          ) : (
            <>
              <div className="space-y-2">
                <Label className="text-gray-300">Email Address</Label>
                <Input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@school.edu"
                  className="bg-white/10 border-white/20 text-white placeholder:text-gray-400"
                />
              </div>

              <div className="space-y-2">
                <Label className="text-gray-300">One-Time Password (OTP)</Label>
                <div className="flex gap-2">
                  <Input
                    type="text"
                    value={otp}
                    onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
                    placeholder="123456"
                    className="bg-white/10 border-white/20 text-white placeholder:text-gray-400 flex-1"
                  />
                </div>
                <p className="text-xs text-gray-400">
                  Check your email for the 6-digit OTP
                </p>
              </div>

              <div className="flex gap-2">
                <Button
                  onClick={handleVerifyOtp}
                  disabled={loading}
                  className="flex-1 bg-blue-500 hover:bg-blue-600"
                >
                  {loading ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <KeyRound className="w-4 h-4 mr-2" />}
                  Verify OTP
                </Button>
              </div>

              <div className="pt-4 border-t border-white/10">
                <p className="text-sm text-gray-400 mb-2">Didn't receive the email?</p>
                <Button
                  onClick={handleResend}
                  disabled={resending}
                  variant="outline"
                  className="w-full border-white/20 text-white hover:bg-white/10"
                >
                  {resending ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <Mail className="w-4 h-4 mr-2" />}
                  Resend OTP
                </Button>
              </div>
            </>
          )}

          <div className="text-center pt-4">
            <Button
              variant="link"
              onClick={() => router.push("/saas/login")}
              className="text-gray-400 hover:text-white"
            >
              Back to Login
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

export default function VerifyEmailPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-gradient-to-br from-slate-900 via-blue-900 to-slate-900 flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-blue-400" />
      </div>
    }>
      <VerifyContent />
    </Suspense>
  );
}
