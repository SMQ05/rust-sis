"use client";

import { Construction, ArrowLeft } from "lucide-react";
import { useRouter } from "next/navigation";

export default function PlaceholderPage() {
  const router = useRouter();
  
  return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] space-y-6">
      <div className="p-4 rounded-full bg-slate-100 text-slate-500 mb-4 animate-pulse duration-1000">
        <Construction className="w-16 h-16" />
      </div>
      <h1 className="text-3xl font-bold text-slate-800 text-center tracking-tight">Teacher - Class - Current - Attendance</h1>
      <p className="text-lg text-slate-500 text-center max-w-md">
        This module is currently being configured. Check back soon!
      </p>
      <button 
        onClick={() => router.back()}
        className="mt-8 flex items-center gap-2 px-6 py-2.5 bg-slate-800 text-white font-semibold rounded-lg hover:bg-slate-700 transition-colors shadow-sm"
      >
        <ArrowLeft className="w-4 h-4" /> Go Back
      </button>
    </div>
  );
}