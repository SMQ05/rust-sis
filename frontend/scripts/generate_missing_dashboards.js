const fs = require('fs');
const path = require('path');

const routesToCreate = [
    // Student
    '/student/classes',
    '/student/assignments',
    '/student/grades',
    '/student/calendar',
    '/student/messages',
    '/student/library',
    // Teacher
    '/teacher/class/current/attendance',
    '/teacher/gradebook',
    '/teacher/messages',
    '/teacher/assignments',
    '/teacher/schedule',
    '/teacher/students',
    // Parent
    '/parent/payments',
    '/parent/messages',
    '/parent/attendance',
    '/parent/grades',
    '/parent/calendar',
    '/parent/teachers',
    // Bursar
    '/bursar/invoicing',
    '/bursar/payments',
    '/bursar/settings',
    '/bursar/reports',
    '/bursar/ledgers/edit',
    // Nurse
    '/nurse/records',
    '/nurse/visits',
    '/nurse/allergies',
    '/nurse/settings',
    // Super Admin
    '/super-admin/schools',
    '/super-admin/users',
    '/super-admin/settings',
    '/super-admin/billing',
    '/super-admin/reports',
    // Tenant admin
    '/tenant-admin/schools',
    '/tenant-admin/reports',
    '/tenant-admin/subscriptions',
    '/tenant-admin/users',
    '/tenant-admin/settings',
    // Institute owner
    '/institute-owner/campuses',
    '/institute-owner/staff',
    '/institute-owner/students',
    '/institute-owner/finance',
    '/institute-owner/settings'
];

const genericPage = (title) => `"use client";

import { Construction, ArrowLeft } from "lucide-react";
import { useRouter } from "next/navigation";

export default function PlaceholderPage() {
  const router = useRouter();
  
  return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] space-y-6">
      <div className="p-4 rounded-full bg-slate-100 text-slate-500 mb-4 animate-pulse duration-1000">
        <Construction className="w-16 h-16" />
      </div>
      <h1 className="text-3xl font-bold text-slate-800 text-center tracking-tight">${title}</h1>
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
}`;

let created = 0;

routesToCreate.forEach(route => {
    const routePath = path.join('./src/app', route);
    const pagePath = path.join(routePath, 'page.tsx');

    if (!fs.existsSync(routePath)) {
        fs.mkdirSync(routePath, { recursive: true });
    }

    if (!fs.existsSync(pagePath)) {
        const parts = route.split('/').filter(Boolean);
        const title = parts.map(p => p.charAt(0).toUpperCase() + p.slice(1).replace(/-/g, ' ')).join(' - ');
        fs.writeFileSync(pagePath, genericPage(title));
        created++;
    }
});

console.log(`Created ${created} missing page routes.`);
