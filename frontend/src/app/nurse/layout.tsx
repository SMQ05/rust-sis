"use client";

import { usePathname } from "next/navigation";
import { FeatureProvider } from "@/contexts/FeatureContext";

export default function NurseLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    const pathname = usePathname();

    // Don't show sidebar on login page
    const isLoginPage = pathname?.includes("/login");

    if (isLoginPage) {
        return <>{children}</>;
    }

    return (
        <FeatureProvider>
        <div className="flex h-screen bg-slate-50 flex-col md:flex-row text-slate-900 font-sans">
            {/* Sidebar Focus: Clean, Medical White with subtle borders */}
            <aside className="w-full md:w-64 bg-white border-r border-slate-200 flex flex-col hidden md:flex shadow-sm z-10">
                <div className="p-6 border-b border-slate-100">
                    <div className="flex items-center gap-2">
                        <div className="w-8 h-8 rounded-md bg-rose-600 flex items-center justify-center text-white font-bold text-lg">+</div>
                        <div>
                            <h1 className="text-lg font-bold tracking-tight text-slate-800">Health Clinic</h1>
                            <p className="text-xs text-slate-500 font-medium tracking-wide uppercase">Nurse Portal</p>
                        </div>
                    </div>
                </div>
                <nav className="flex-1 p-4 space-y-1">
                    <a href="/nurse" className="flex items-center gap-3 px-3 py-2.5 rounded-lg bg-blue-50 text-blue-700 font-semibold transition-colors">
                        Dashboard
                    </a>
                    <a href="/nurse/medications" className="flex items-center gap-3 px-3 py-2.5 rounded-lg hover:bg-slate-50 text-slate-600 hover:text-slate-900 font-medium transition-colors">
                        Daily Medications
                    </a>
                    <a href="#" className="flex items-center gap-3 px-3 py-2.5 rounded-lg hover:bg-slate-50 text-slate-600 hover:text-slate-900 font-medium transition-colors">
                        Health Records
                    </a>
                    <a href="#" className="flex items-center gap-3 px-3 py-2.5 rounded-lg hover:bg-slate-50 text-slate-600 hover:text-slate-900 font-medium transition-colors">
                        Clinic Visit Log
                    </a>
                    <a href="#" className="flex items-center gap-3 px-3 py-2.5 rounded-lg hover:bg-slate-50 text-slate-600 hover:text-slate-900 font-medium transition-colors">
                        Allergies & Plans
                    </a>
                    <div className="pt-4 mt-2 border-t border-slate-100">
                        <a href="#" className="flex items-center gap-3 px-3 py-2.5 rounded-lg hover:bg-slate-50 text-slate-600 hover:text-slate-900 font-medium transition-colors">
                            Medical Settings
                        </a>
                    </div>
                </nav>
                <div className="p-4 border-t border-slate-100">
                    <a href="/login" className="flex items-center justify-center gap-2 w-full px-4 py-2 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-600 transition-colors text-sm font-semibold">
                        Sign Out
                    </a>
                </div>
            </aside>

            <main className="flex-1 flex flex-col overflow-hidden relative">
                <header className="h-16 bg-white border-b border-slate-200 flex items-center justify-between px-6 shrink-0 z-10 shadow-sm">
                    <div className="flex items-center space-x-4 flex-1">
                        <div className="relative w-full max-w-md hidden sm:block">
                            <input
                                type="text"
                                placeholder="Emergency Search (Student Name or ID)..."
                                className="w-full pl-4 pr-10 py-2 bg-slate-100 border-transparent rounded-full text-sm focus:bg-white focus:border-rose-500 focus:ring-2 focus:ring-rose-200 transition-all outline-none"
                            />
                        </div>
                    </div>
                    <div className="flex items-center gap-3">
                        <div className="hidden sm:flex items-center gap-2 text-xs font-semibold px-3 py-1.5 bg-green-50 text-green-700 rounded-full border border-green-200">
                            <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse"></span>
                            Allergies Synced
                        </div>
                        <button className="bg-rose-600 hover:bg-rose-700 text-white px-5 py-2 rounded-full text-sm font-bold shadow-sm transition-colors flex items-center gap-2">
                            Log Visit
                        </button>
                    </div>
                </header>
                <div className="flex-1 overflow-auto p-4 sm:p-6 md:p-8">
                    <div className="max-w-6xl mx-auto">
                        {children}
                    </div>
                </div>
            </main>
        </div>
        </FeatureProvider>
    );
}
