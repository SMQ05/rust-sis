"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { HeartPulse } from "lucide-react";

export default function NurseLoginPage() {
    const router = useRouter();
    const [email, setEmail] = useState("nurse@lgs.edu");
    const [password, setPassword] = useState("Password123!");
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(false);

    const handleLogin = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);
        setError("");

        try {
            const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080/api/v1";
            const res = await fetch(`${API_BASE}/auth/login`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ email, password, role: "nurse" }),
            });

            if (res.ok) {
                document.cookie = "auth_token=mock-jwt-token; path=/";
                document.cookie = "role=nurse; path=/";
                document.cookie = "sis-nurse-token=mock-nurse; path=/";
                router.push("/nurse");
                router.refresh();
            } else {
                const data = await res.json();
                setError(data.error || "Invalid credentials");
            }
        } catch (err) {
            setError("Failed to connect to server");
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="min-h-screen bg-white flex flex-col justify-center py-12 sm:px-6 lg:px-8 font-sans">
            <div className="sm:mx-auto sm:w-full sm:max-w-md">
                <div className="mx-auto w-16 h-16 rounded-2xl bg-rose-600 flex items-center justify-center text-white mb-4 shadow-md">
                    <HeartPulse className="h-8 w-8" />
                </div>
                <h2 className="text-center text-3xl font-black text-slate-800 tracking-tight">
                    Health Clinic Portal
                </h2>
                <p className="mt-2 text-center text-sm text-slate-500 font-medium font-mono uppercase tracking-widest">
                    Secure Medical Login
                </p>
            </div>

            <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
                <div className="bg-white py-8 px-4 shadow-xl shadow-slate-200/50 sm:rounded-2xl sm:px-10 border border-slate-100">
                    <form className="space-y-6" onSubmit={handleLogin}>
                        {error && (
                            <div className="bg-rose-50 border-2 border-rose-200 text-rose-700 px-4 py-3 rounded-xl text-sm font-bold">
                                {error}
                            </div>
                        )}
                        <div>
                            <label className="block text-sm font-bold text-slate-700 flex justify-between">
                                <span>Staff Email</span>
                                <span className="text-blue-600 font-mono text-xs font-normal">nurse@lgs.edu</span>
                            </label>
                            <div className="mt-2">
                                <input
                                    type="email"
                                    required
                                    value={email}
                                    onChange={(e) => setEmail(e.target.value)}
                                    className="appearance-none block w-full px-4 py-3 border-2 border-slate-200 rounded-xl shadow-sm placeholder-slate-400 focus:outline-none focus:ring-0 focus:border-blue-500 sm:text-base font-medium transition-colors"
                                />
                            </div>
                        </div>

                        <div>
                            <label className="block text-sm font-bold text-slate-700 flex justify-between">
                                <span>Password</span>
                                <span className="text-blue-600 font-mono text-xs font-normal">Password123!</span>
                            </label>
                            <div className="mt-2">
                                <input
                                    type="password"
                                    required
                                    value={password}
                                    onChange={(e) => setPassword(e.target.value)}
                                    className="appearance-none block w-full px-4 py-3 border-2 border-slate-200 rounded-xl shadow-sm placeholder-slate-400 focus:outline-none focus:ring-0 focus:border-blue-500 sm:text-base font-medium transition-colors"
                                />
                            </div>
                        </div>

                        <div>
                            <button
                                type="submit"
                                disabled={loading}
                                className="w-full flex justify-center py-3 px-4 border border-transparent rounded-xl shadow-sm text-base font-bold text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-4 focus:ring-blue-100 transition-all active:scale-[0.98]"
                            >
                                {loading ? "Authenticating..." : "Access Patient Records"}
                            </button>
                        </div>
                    </form>

                    <div className="mt-6 pt-6 border-t border-slate-100 text-center">
                        <p className="text-xs text-slate-400 font-medium">
                            Information accessed here is strictly confidential and protected by HIPAA/FERPA guidelines.
                        </p>
                    </div>
                </div>
            </div>
        </div>
    );
}
