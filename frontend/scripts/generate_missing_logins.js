const fs = require('fs');
const path = require('path');

const roles = [
  { path: 'super-admin', email: 'owner@sis.app', role: 'super_admin', title: 'Super Admin Login' },
  { path: 'tenant-admin', email: 'owner@sis.app', role: 'tenant_admin', title: 'Tenant Admin Login' },
  { path: 'institute-owner', email: 'admin@lgs.edu', role: 'admin', title: 'Institute Owner Login' },
  { path: 'teacher', email: 'teacher@lgs.edu', role: 'teacher', title: 'Teacher Dashboard Login' },
  { path: 'student', email: 'student@lgs.edu', role: 'student', title: 'Student Portal Login' },
  { path: 'parent', email: 'parent@lgs.edu', role: 'parent', title: 'Parent Portal Login' },
  { path: 'registrar', email: 'registrar@lgs.edu', role: 'registrar', title: 'Registrar Login' },
  { path: 'counselor', email: 'counselor@lgs.edu', role: 'counselor', title: 'Counselor Login' },
  { path: 'transport', email: 'transport@lgs.edu', role: 'transport_manager', title: 'Transport Manager Login' },
  { path: 'hr', email: 'hr@lgs.edu', role: 'hr_manager', title: 'HR Manager Login' },
  { path: 'attendance-clerk', email: 'attendance@lgs.edu', role: 'attendance_clerk', title: 'Attendance Clerk Login' },
  { path: 'cafeteria', email: 'cafeteria@lgs.edu', role: 'cafeteria_manager', title: 'Cafeteria Manager Login' },
  { path: 'librarian', email: 'librarian@lgs.edu', role: 'librarian', title: 'Librarian Login' }
];

roles.forEach(r => {
  // Skip tenant-admin and institute-owner as they have custom layouts in the repo
  if (r.path === 'tenant-admin' || r.path === 'institute-owner') return;

  const dir = path.join('src/app', r.path, 'login');
  fs.mkdirSync(dir, { recursive: true });

  const content = `"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("${r.email}");
  const [password, setPassword] = useState("Password123!");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");

    try {
      const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080/api/v1";
      const res = await fetch(\`\${API_BASE}/auth/login\`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password, role: "${r.role}" }),
      });

      if (res.ok) {
        const data = await res.json();
        // if (data.user?.role !== "${r.role}") {
        //   setError(\`Access denied. Requires role: ${r.role}\`);
        //   return;
        // }
        
        document.cookie = \`sis-${r.path}-token=\${data.token}; path=/; max-age=86400; samesite=strict\`;
        
        router.push("/${r.path}");
        router.refresh();
      } else {
        const data = await res.json().catch(() => null);
        setError(data?.message || data?.error || "Invalid credentials");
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
        <h2 className="mt-6 text-center text-3xl font-extrabold text-slate-900">${r.title}</h2>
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
                <span>Email</span>
                <span className="text-blue-600 font-mono text-xs">${r.email}</span>
              </label>
              <input 
                type="email" 
                required 
                value={email} 
                onChange={(e) => setEmail(e.target.value)}
                className="mt-1 appearance-none block w-full px-3 py-2 border border-slate-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500 sm:text-sm text-black" 
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 flex justify-between">
                <span>Password</span>
                <span className="text-blue-600 font-mono text-xs">Password123!</span>
              </label>
              <input 
                type="password" 
                required 
                value={password} 
                onChange={(e) => setPassword(e.target.value)}
                className="mt-1 appearance-none block w-full px-3 py-2 border border-slate-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500 sm:text-sm text-black" 
              />
            </div>

            <button 
              type="submit" 
              disabled={loading}
              className="w-full flex justify-center py-2 px-4 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
            >
              {loading ? "Signing in..." : "Sign In"}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}`;
  fs.writeFileSync(path.join(dir, 'page.tsx'), content);
});
