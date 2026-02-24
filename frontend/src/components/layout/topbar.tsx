"use client";

import { Bell, Search } from "lucide-react";
import { useAuthStore } from "@/stores/auth";
import { Input } from "@/components/ui/input";

export function TopBar() {
  const user = useAuthStore((s) => s.user);

  return (
    <header className="h-16 border-b bg-white flex items-center justify-between px-6">
      <div className="flex items-center gap-4 flex-1">
        <div className="relative w-96">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" size={16} />
          <Input placeholder="Search students, courses, etc..." className="pl-10" />
        </div>
      </div>

      <div className="flex items-center gap-4">
        <button className="relative p-2 rounded-full hover:bg-slate-100">
          <Bell size={20} />
          <span className="absolute top-1 right-1 w-2 h-2 bg-red-500 rounded-full" />
        </button>

        {user && (
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-full bg-blue-500 flex items-center justify-center text-white text-sm font-medium">
              {user.first_name[0]}
              {user.last_name[0]}
            </div>
            <span className="text-sm font-medium">
              {user.first_name} {user.last_name}
            </span>
          </div>
        )}
      </div>
    </header>
  );
}
