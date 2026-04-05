"use client";

import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Moon, Sun, LogOut, User, Shield } from "lucide-react";
import { useTheme } from "next-themes";

interface SaasUser {
  sub: string;
  email: string;
  role: string;
}

export function SaasTopbar({ user }: { user: SaasUser }) {
  const router = useRouter();
  const { theme, setTheme } = useTheme();

  const handleLogout = async () => {
    // Clear SaaS-specific cookies
    document.cookie = "saas_token=; path=/; max-age=0; secure; samesite=strict";
    document.cookie = "saas_refresh=; path=/; max-age=0; secure; samesite=strict";
    router.push("/super-admin/login");
  };

  return (
    <header className="flex h-16 items-center justify-between border-b border-gray-800 bg-[#0d0d14] px-6">
      {/* Left - Breadcrumb or Title */}
      <div className="flex items-center gap-4">
        <div className="flex items-center gap-2 text-sm text-gray-400">
          <Shield className="h-4 w-4 text-blue-400" />
          <span>System Administration</span>
        </div>
      </div>

      {/* Right - Actions */}
      <div className="flex items-center gap-3">
        {/* Theme Toggle */}
        <Button
          variant="ghost"
          size="icon"
          onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
          className="text-gray-400 hover:text-gray-200 hover:bg-gray-800"
        >
          <Sun className="h-4 w-4 rotate-0 scale-100 transition-all dark:-rotate-90 dark:scale-0" />
          <Moon className="absolute h-4 w-4 rotate-90 scale-0 transition-all dark:rotate-0 dark:scale-100" />
          <span className="sr-only">Toggle theme</span>
        </Button>

        {/* User Menu */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              className="flex items-center gap-2 text-gray-300 hover:text-white hover:bg-gray-800"
            >
              <div className="flex h-7 w-7 items-center justify-center rounded-full bg-blue-600/20 ring-1 ring-blue-500/30">
                <User className="h-3.5 w-3.5 text-blue-400" />
              </div>
              <span className="hidden sm:inline text-sm">{user.email}</span>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            align="end"
            className="w-56 bg-[#1a1a24] border-gray-800 text-gray-200"
          >
            <DropdownMenuLabel className="text-gray-400">
              <p className="text-sm text-gray-200">{user.email}</p>
              <p className="text-xs text-gray-500 mt-0.5">Role: Super Admin</p>
            </DropdownMenuLabel>
            <DropdownMenuSeparator className="bg-gray-800" />
            <DropdownMenuItem
              onClick={handleLogout}
              className="text-red-400 focus:text-red-400 focus:bg-red-500/10 cursor-pointer"
            >
              <LogOut className="mr-2 h-4 w-4" />
              Sign Out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
