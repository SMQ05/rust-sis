'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { cn } from '@/lib/utils';
import {
  LayoutDashboard,
  Building2,
  CreditCard,
  Package,
  Settings,
  Menu,
  X,
  LogOut,
  GraduationCap,
  ChevronDown,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

// Pages that should NOT show the sidebar (auth/public pages)
const PUBLIC_PAGES = [
  '/saas/login',
  '/saas/signup',
  '/saas/verify',
  '/saas/forgot-password',
  '/saas/reset-password',
];

const navigation = [
  { name: 'Dashboard', href: '/saas', icon: LayoutDashboard },
  { name: 'Schools', href: '/saas/schools', icon: Building2 },
  { name: 'Plans', href: '/saas/plans', icon: Package },
  { name: 'Billing', href: '/saas/billing', icon: CreditCard },
  { name: 'Settings', href: '/saas/settings', icon: Settings },
];

interface AdminInfo {
  id?: string;
  email?: string;
  full_name?: string;
  role?: string;
}

function getSaasToken(): string | null {
  if (typeof window === 'undefined') return null;
  // Check cookie first
  const match = document.cookie.match(/(?:^|;\s*)sis-saas-admin-token=([^;]+)/);
  if (match) return decodeURIComponent(match[1]);
  // Fallback to localStorage
  return localStorage.getItem('saas_token') || localStorage.getItem('token') || null;
}

export default function SaasLayout({ children }: { children: React.ReactNode }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [admin, setAdmin] = useState<AdminInfo>({});
  const pathname = usePathname();
  const router = useRouter();

  const isPublicPage = PUBLIC_PAGES.some(
    (p) => pathname === p || pathname.startsWith(p + '/')
  );

  useEffect(() => {
    if (isPublicPage) return;
    // Load admin info
    try {
      const stored = localStorage.getItem('saas_admin');
      if (stored) setAdmin(JSON.parse(stored));
    } catch {}

    // Check auth
    const token = getSaasToken();
    if (!token) {
      router.push('/saas/login');
    }
  }, [isPublicPage, router]);

  const handleLogout = useCallback(() => {
    // Clear all SaaS auth data
    document.cookie = 'sis-saas-admin-token=; path=/; max-age=0';
    document.cookie = 'saas_token=; path=/; max-age=0';
    localStorage.removeItem('saas_token');
    localStorage.removeItem('saas_admin');
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    router.push('/saas/login');
  }, [router]);

  // Public pages get no sidebar
  if (isPublicPage) {
    return <div className="min-h-screen bg-gray-50">{children}</div>;
  }

  const displayName = admin.full_name || admin.email || 'Super Admin';
  const initials = admin.full_name
    ? admin.full_name
        .split(' ')
        .map((n) => n[0])
        .join('')
        .toUpperCase()
        .slice(0, 2)
    : 'SA';

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Mobile sidebar overlay */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/50"
            onClick={() => setSidebarOpen(false)}
          />
          <div className="fixed inset-y-0 left-0 w-64 bg-white border-r border-slate-200 flex flex-col">
            <div className="flex items-center justify-between h-16 px-4 border-b border-slate-200">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 bg-gradient-to-br from-blue-600 to-purple-600 rounded-lg flex items-center justify-center">
                  <GraduationCap className="w-5 h-5 text-white" />
                </div>
                <span className="text-sm font-semibold">SaaS Admin</span>
              </div>
              <Button variant="ghost" size="icon" onClick={() => setSidebarOpen(false)}>
                <X className="w-5 h-5" />
              </Button>
            </div>
            <SidebarContent pathname={pathname} />
          </div>
        </div>
      )}

      {/* Desktop sidebar */}
      <div className="hidden lg:fixed lg:inset-y-0 lg:flex lg:w-64 lg:flex-col">
        <div className="flex flex-col flex-1 min-h-0 bg-white border-r border-slate-200">
          {/* Logo */}
          <div className="flex items-center h-16 px-6 border-b border-slate-200">
            <div className="w-8 h-8 bg-gradient-to-br from-blue-600 to-purple-600 rounded-lg flex items-center justify-center mr-3">
              <GraduationCap className="w-5 h-5 text-white" />
            </div>
            <div>
              <p className="text-sm font-semibold text-slate-900">Kynex SIS</p>
              <p className="text-xs text-slate-500">SaaS Administration</p>
            </div>
          </div>
          <SidebarContent pathname={pathname} />
        </div>
      </div>

      {/* Main content */}
      <div className="lg:pl-64">
        {/* Top header */}
        <header className="sticky top-0 z-40 bg-white border-b border-slate-200">
          <div className="flex items-center justify-between h-16 px-4 sm:px-6 lg:px-8">
            <div className="flex items-center gap-3">
              <Button
                variant="ghost"
                size="icon"
                className="lg:hidden"
                onClick={() => setSidebarOpen(true)}
              >
                <Menu className="w-5 h-5" />
              </Button>
              <div className="hidden lg:flex items-center">
                <GraduationCap className="w-5 h-5 mr-2 text-blue-600" />
                <div>
                  <h1 className="text-base font-semibold text-slate-900">Super Admin Portal</h1>
                  <p className="text-xs text-slate-500">Platform Management</p>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {/* User menu */}
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" className="relative h-9 gap-2">
                    <Avatar className="h-8 w-8">
                      <AvatarFallback className="bg-blue-100 text-blue-700 text-sm font-semibold">
                        {initials}
                      </AvatarFallback>
                    </Avatar>
                    <span className="hidden sm:inline text-sm font-medium">{displayName}</span>
                    <ChevronDown className="w-4 h-4 text-slate-400" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent className="w-56" align="end" forceMount>
                  <DropdownMenuLabel>
                    <div className="flex flex-col space-y-0.5">
                      <p className="text-sm font-medium">{displayName}</p>
                      <p className="text-xs text-muted-foreground">{admin.email || 'admin@kynexsis.com'}</p>
                    </div>
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem asChild>
                    <Link href="/saas/settings">
                      <Settings className="mr-2 h-4 w-4" />
                      Settings
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    className="text-red-600 focus:text-red-600 focus:bg-red-50 cursor-pointer"
                    onClick={handleLogout}
                  >
                    <LogOut className="mr-2 h-4 w-4" />
                    Log out
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>
        </header>

        {/* Page content */}
        <main className="py-6 px-4 sm:px-6 lg:px-8">{children}</main>
      </div>
    </div>
  );
}

function SidebarContent({ pathname }: { pathname: string }) {
  return (
    <nav className="flex-1 px-4 py-4 space-y-1 overflow-y-auto">
      {navigation.map((item) => {
        const isActive =
          pathname === item.href ||
          (item.href !== '/saas' && pathname.startsWith(`${item.href}/`));

        return (
          <Link
            key={item.name}
            href={item.href}
            className={cn(
              'flex items-center gap-3 px-3 py-2 text-sm font-medium rounded-lg transition-colors',
              isActive
                ? 'bg-blue-50 text-blue-700'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            )}
          >
            <item.icon
              className={cn('w-5 h-5 flex-shrink-0', isActive ? 'text-blue-600' : 'text-slate-400')}
            />
            {item.name}
          </Link>
        );
      })}
    </nav>
  );
}
