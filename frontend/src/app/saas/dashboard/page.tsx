'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

export default function SaasDashboardRedirect() {
  const router = useRouter();

  useEffect(() => {
    router.replace('/saas');
  }, [router]);

  return null;
}
