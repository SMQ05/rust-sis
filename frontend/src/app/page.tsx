import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function Home() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-gradient-to-br from-blue-50 to-indigo-100">
      <div className="text-center space-y-6 max-w-2xl px-4">
        <h1 className="text-5xl font-bold tracking-tight text-slate-900">
          School Information System
        </h1>
        <p className="text-xl text-slate-600">
          A modern, secure, multi-tenant school management platform built with
          Rust and Next.js for maximum speed and security.
        </p>
        <div className="flex gap-4 justify-center">
          <Link href="/login">
            <Button size="lg">Sign In</Button>
          </Link>
        </div>
        <div className="grid grid-cols-3 gap-6 mt-12 text-left">
          <div className="p-4 rounded-lg bg-white shadow-sm">
            <h3 className="font-semibold text-slate-900">13+ Role Dashboards</h3>
            <p className="text-sm text-slate-600 mt-1">
              Admin, Teacher, Student, Parent, Registrar, Bursar, Nurse, and more.
            </p>
          </div>
          <div className="p-4 rounded-lg bg-white shadow-sm">
            <h3 className="font-semibold text-slate-900">Real-time Updates</h3>
            <p className="text-sm text-slate-600 mt-1">
              WebSocket-based live notifications with WhatsApp/SMS fallback.
            </p>
          </div>
          <div className="p-4 rounded-lg bg-white shadow-sm">
            <h3 className="font-semibold text-slate-900">Enterprise Security</h3>
            <p className="text-sm text-slate-600 mt-1">
              PostgreSQL RLS, Argon2 hashing, JWT auth, Casbin RBAC.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
