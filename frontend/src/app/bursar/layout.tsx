"use client";

import { usePathname } from "next/navigation";
import { FeatureProvider } from "@/contexts/FeatureContext";

export default function BursarLayout({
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
        <div className="flex h-screen bg-gray-50 flex-col md:flex-row">
            <aside className="w-full md:w-64 bg-slate-900 text-white flex flex-col hidden md:flex">
                <div className="p-6 border-b border-slate-800">
                    <h1 className="text-xl font-bold tracking-tight text-emerald-400">Finance Manager</h1>
                    <p className="text-xs text-slate-400 mt-1">Bursar Dashboard</p>
                </div>
                <nav className="flex-1 p-4 space-y-2">
                    <a href="/bursar" className="block px-4 py-2 rounded-md bg-slate-800 text-emerald-300 font-medium">
                        Dashboard
                    </a>
                    <a href="/bursar/ledgers" className="block px-4 py-2 rounded-md hover:bg-slate-800 text-slate-300 transition-colors">
                        Student Ledgers
                    </a>
                    <a href="#" className="block px-4 py-2 rounded-md hover:bg-slate-800 text-slate-300 transition-colors">
                        Invoicing & Billing
                    </a>
                    <a href="#" className="block px-4 py-2 rounded-md hover:bg-slate-800 text-slate-300 transition-colors">
                        Payments & Refunds
                    </a>
                    <a href="#" className="block px-4 py-2 rounded-md hover:bg-slate-800 text-slate-300 transition-colors">
                        Gateway Settings
                    </a>
                    <a href="#" className="block px-4 py-2 rounded-md hover:bg-slate-800 text-slate-300 transition-colors">
                        Financial Reports
                    </a>
                </nav>
                <div className="p-4 border-t border-slate-800">
                    <a href="/login" className="block w-full text-center px-4 py-2 rounded-md bg-rose-900/50 hover:bg-rose-900 text-rose-300 transition-colors text-sm font-medium">
                        Sign Out
                    </a>
                </div>
            </aside>

            <main className="flex-1 flex flex-col overflow-hidden">
                <header className="h-16 bg-white border-b border-gray-200 flex items-center justify-between px-6 shrink-0">
                    <div className="flex items-center space-x-4">
                        <span className="text-sm font-medium text-gray-500">Period: Fall 2026</span>
                    </div>
                    <div className="flex items-center space-x-4">
                        <button className="bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 rounded-md text-sm font-medium shadow-sm transition-colors">
                            New Invoice
                        </button>
                        <div className="h-8 w-8 rounded-full bg-slate-200 flex items-center justify-center text-slate-600 font-bold text-sm">
                            BM
                        </div>
                    </div>
                </header>
                <div className="flex-1 overflow-auto bg-slate-50 p-6 md:p-8">
                    {children}
                </div>
            </main>
        </div>
        </FeatureProvider>
    );
}
