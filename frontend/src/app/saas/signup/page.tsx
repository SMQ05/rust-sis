"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

export default function SaasSignupRedirect() {
  const router = useRouter();

  useEffect(() => {
    // Redirect to tenant signup - SaaS signup is not available
    router.replace("/signup");
  }, [router]);

  return null;
}
