"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function BursarLoginPage() {
    const router = useRouter();
    const [email, setEmail] = useState("bursar@lgs.edu");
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
                body: JSON.stringify({ email, password, role: "bursar" }),
            });

            if (res.ok) {
                document.cookie = "auth_token=mock-jwt-token; path=/";
                document.cookie = "role=bursar; path=/";
                document.cookie = "sis-bursar-token=mock-bursar; path=/";
                router.push("/bursar");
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
        <div className="min-h-screen bg-slate-50 flex flex-col justify-center py-12 sm:px-6 lg:px-8">
            <div className="sm:mx-auto sm:w-full sm:max-w-md">
                <h2 className="mt-6 text-center text-3xl font-extrabold text-slate-900">
                    Finance Manager Login
                </h2>
                <p className="mt-2 text-center text-sm text-slate-600">
                    Sign in to the Bursar Portal
                </p>
            </div>

            <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
                <div className="bg-white py-8 px-4 shadow sm:rounded-lg sm:px-10 border border-slate-200">
                    <form className="space-y-6" onSubmit={handleLogin}>
                        {error && (
                            <div className="bg-red-50 border border-red-200 text-red-600 px-4 py-3 rounded-md text-sm">
                                {error}
                            </div>
                        )}
                        <div>
                            <label className="block text-sm font-medium text-slate-700 flex justify-between">
                                <span>Email address</span>
                                <span className="text-emerald-600 font-mono text-xs">bursar@lgs.edu</span>
                            </label>
                            <div className="mt-1">
                                <input
                                    type="email"
                                    required
                                    value={email}
                                    onChange={(e) => setEmail(e.target.value)}
                                    className="appearance-none block w-full px-3 py-2 border border-slate-300 rounded-md shadow-sm placeholder-slate-400 focus:outline-none focus:ring-emerald-500 focus:border-emerald-500 sm:text-sm"
                                />
                            </div>
                        </div>

                        <div>
                            <label className="block text-sm font-medium text-slate-700 flex justify-between">
                                <span>Password</span>
                                <span className="text-emerald-600 font-mono text-xs">Password123!</span>
                            </label>
                            <div className="mt-1">
                                <input
                                    type="password"
                                    required
                                    value={password}
                                    onChange={(e) => setPassword(e.target.value)}
                                    className="appearance-none block w-full px-3 py-2 border border-slate-300 rounded-md shadow-sm placeholder-slate-400 focus:outline-none focus:ring-emerald-500 focus:border-emerald-500 sm:text-sm"
                                />
                            </div>
                        </div>

                        <div>
                            <button
                                type="submit"
                                disabled={loading}
                                className="w-full flex justify-center py-2 px-4 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-emerald-500"
                            >
                                {loading ? "Signing in..." : "Sign in to Financial Portal"}
                            </button>
                        </div>

                        <div className="mt-4 text-center text-xs text-slate-500 border-t border-slate-100 pt-4">
                            Authorized personnel only. All access is audited.
                        </div>
                    </form>
                </div>
            </div>
        </div>
    );
}
