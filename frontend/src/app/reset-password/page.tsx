"use client";

import { Suspense, useEffect } from "react";
import { useSearchParams } from "next/navigation";

function ResetPasswordRedirectInner() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token");

  useEffect(() => {
    if (token) {
      window.location.href = `/saas/reset-password?token=${token}`;
    } else {
      window.location.href = "/saas/reset-password";
    }
  }, [token]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900">
      <div className="text-white">Loading...</div>
    </div>
  );
}

export default function ResetPasswordRedirect() {
  return (
    <Suspense fallback={
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900">
        <div className="text-white">Loading...</div>
      </div>
    }>
      <ResetPasswordRedirectInner />
    </Suspense>
  );
}
