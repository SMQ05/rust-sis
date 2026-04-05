'use client';

import { motion } from 'framer-motion';
import {
  GraduationCap,
  Building2,
  School,
  BookOpen,
  Users,
  UserCircle,
  Wallet,
  Heart,
  ArrowRight,
  Zap,
  ShieldCheck,
  Building,
  Cloud,
  CheckCircle2,
  Globe,
  ClipboardList,
  BookMarked,
  HeartHandshake,
  UserCog,
  Bus,
  ClipboardCheck,
  UtensilsCrossed,
  Settings
} from 'lucide-react';
import Link from 'next/link';

const roles = [
  {
    value: 'mch',
    label: 'Multi-Campus Head',
    description: 'Strategic Oversight',
    url: '/multi-campus-head/login',
    icon: Globe,
    color: 'from-indigo-600 to-purple-600',
    bgColor: 'bg-indigo-500/10',
    borderColor: 'border-indigo-500/20',
    credentials: 'mch@lgs.edu / Password123!'
  },
  { 
    value: 'institute', 
    label: 'Institute Owner', 
    description: 'Campus Administration',
    url: '/institute-owner/login', 
    icon: Building2,
    color: 'from-amber-600 to-orange-600',
    bgColor: 'bg-amber-500/10',
    borderColor: 'border-amber-500/20',
    credentials: 'io@lgs.edu / Password123!'
  },
  {
    value: 'school', 
    label: 'School Admin', 
    description: 'School Management',
    url: '/admin/login', 
    icon: School,
    color: 'from-blue-600 to-cyan-600',
    bgColor: 'bg-blue-500/10',
    borderColor: 'border-blue-500/20',
    credentials: 'admin@sis.local / admin123'
  },
  { 
    value: 'teacher', 
    label: 'Teacher', 
    description: 'Teaching Portal',
    url: '/teacher/login', 
    icon: BookOpen,
    color: 'from-green-600 to-emerald-600',
    bgColor: 'bg-green-500/10',
    borderColor: 'border-green-500/20',
    credentials: 'teacher@school.edu / teacher123'
  },
  { 
    value: 'student', 
    label: 'Student', 
    description: 'Student Portal',
    url: '/student/login', 
    icon: Users,
    color: 'from-yellow-600 to-orange-600',
    bgColor: 'bg-yellow-500/10',
    borderColor: 'border-yellow-500/20',
    credentials: 'student@school.edu / student123'
  },
  { 
    value: 'parent', 
    label: 'Parent', 
    description: 'Parent Portal',
    url: '/parent/login', 
    icon: UserCircle,
    color: 'from-teal-600 to-cyan-600',
    bgColor: 'bg-teal-500/10',
    borderColor: 'border-teal-500/20',
    credentials: 'parent@school.edu / parent123'
  },
  { 
    value: 'registrar', 
    label: 'Registrar', 
    description: 'Admissions & Records',
    url: '/registrar/login', 
    icon: ClipboardList,
    color: 'from-sky-600 to-blue-600',
    bgColor: 'bg-sky-500/10',
    borderColor: 'border-sky-500/20',
    credentials: 'registrar@school.edu / registrar123'
  },
  { 
    value: 'bursar', 
    label: 'Bursar', 
    description: 'Finance Management',
    url: '/bursar/login', 
    icon: Wallet,
    color: 'from-emerald-600 to-green-600',
    bgColor: 'bg-emerald-500/10',
    borderColor: 'border-emerald-500/20',
    credentials: 'bursar@school.edu / bursar123'
  },
  { 
    value: 'hr', 
    label: 'HR Manager', 
    description: 'Human Resources',
    url: '/hr/login', 
    icon: UserCog,
    color: 'from-violet-600 to-purple-600',
    bgColor: 'bg-violet-500/10',
    borderColor: 'border-violet-500/20',
    credentials: 'hr@school.edu / hr123'
  },
  { 
    value: 'librarian', 
    label: 'Librarian', 
    description: 'Library Management',
    url: '/librarian/login', 
    icon: BookMarked,
    color: 'from-orange-600 to-red-600',
    bgColor: 'bg-orange-500/10',
    borderColor: 'border-orange-500/20',
    credentials: 'librarian@school.edu / librarian123'
  },
  { 
    value: 'counselor', 
    label: 'Counselor', 
    description: 'Student Counseling',
    url: '/counselor/login', 
    icon: HeartHandshake,
    color: 'from-pink-600 to-rose-600',
    bgColor: 'bg-pink-500/10',
    borderColor: 'border-pink-500/20',
    credentials: 'counselor@school.edu / counselor123'
  },
  { 
    value: 'nurse', 
    label: 'Nurse', 
    description: 'Health Center',
    url: '/nurse/login', 
    icon: Heart,
    color: 'from-rose-600 to-pink-600',
    bgColor: 'bg-rose-500/10',
    borderColor: 'border-rose-500/20',
    credentials: 'nurse@school.edu / nurse123'
  },
  { 
    value: 'transport', 
    label: 'Transport', 
    description: 'Transport Management',
    url: '/transport/login', 
    icon: Bus,
    color: 'from-cyan-600 to-teal-600',
    bgColor: 'bg-cyan-500/10',
    borderColor: 'border-cyan-500/20',
    credentials: 'transport@school.edu / transport123'
  },
  { 
    value: 'attendance', 
    label: 'Attendance Clerk', 
    description: 'Attendance Tracking',
    url: '/attendance-clerk/login', 
    icon: ClipboardCheck,
    color: 'from-lime-600 to-green-600',
    bgColor: 'bg-lime-500/10',
    borderColor: 'border-lime-500/20',
    credentials: 'clerk@school.edu / clerk123'
  },
  { 
    value: 'cafeteria', 
    label: 'Cafeteria', 
    description: 'Cafeteria Management',
    url: '/cafeteria/login', 
    icon: UtensilsCrossed,
    color: 'from-red-600 to-orange-600',
    bgColor: 'bg-red-500/10',
    borderColor: 'border-red-500/20',
    credentials: 'cafeteria@school.edu / cafeteria123'
  },
  { 
    value: 'tenant', 
    label: 'Tenant Admin', 
    description: 'Tenant Configuration',
    url: '/tenant-admin/login', 
    icon: Settings,
    color: 'from-slate-600 to-gray-600',
    bgColor: 'bg-slate-500/10',
    borderColor: 'border-slate-500/20',
    credentials: 'tenant@school.edu / tenant123'
  },
];

const features = [
  { icon: ShieldCheck, title: '16+ Role Dashboards', desc: 'Multi-Campus Head, Institute Owner, Admin, Teacher, Student, Parent, Registrar, Bursar, HR, Librarian, and more.' },
  { icon: Zap, title: 'Real-time Updates', desc: 'WebSocket-based live notifications with WhatsApp/SMS fallback.' },
  { icon: ShieldCheck, title: 'Enterprise Security', desc: 'PostgreSQL RLS, Argon2 hashing, JWT auth, Casbin RBAC.' },
  { icon: Building, title: 'Multi-Campus', desc: 'Manage multiple campuses with consolidated reporting.' },
  { icon: GraduationCap, title: 'Complete Academic', desc: 'Admissions, examinations, attendance, grades, and certifications.' },
  { icon: Cloud, title: 'Cloud Ready', desc: 'Scalable SaaS architecture with tenant isolation.' },
];

const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.05, delayChildren: 0.2 }
  }
};

const itemVariants = {
  hidden: { opacity: 0, y: 20 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.4 } }
};

export default function LoginPage() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900 overflow-hidden relative">
      {/* Animated Background Elements */}
      <motion.div 
        className="fixed top-0 left-0 w-[500px] h-[500px] bg-purple-500/20 rounded-full blur-3xl"
        animate={{ scale: [1, 1.2, 1], x: [0, 50, 0], y: [0, 30, 0] }}
        transition={{ duration: 8, repeat: Infinity, ease: "easeInOut" }}
      />
      <motion.div 
        className="fixed bottom-0 right-0 w-[600px] h-[600px] bg-blue-500/20 rounded-full blur-3xl"
        animate={{ scale: [1.2, 1, 1.2], x: [0, -30, 0], y: [0, -50, 0] }}
        transition={{ duration: 10, repeat: Infinity, ease: "easeInOut" }}
      />

      <div className="relative z-10">
        {/* Header */}
        <motion.header 
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="w-full p-6 flex items-center justify-between"
        >
          <Link href="/" className="flex items-center gap-3">
            <div className="w-12 h-12 bg-gradient-to-br from-purple-500 to-blue-500 rounded-xl flex items-center justify-center shadow-lg">
              <GraduationCap className="w-7 h-7 text-white" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-white">Kynex SIS</h1>
              <p className="text-white/50 text-sm">School Information System</p>
            </div>
          </Link>
          <div className="hidden md:flex items-center gap-6 text-sm text-white/60">
            <span className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-green-400"/> Secure</span>
            <span className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-green-400"/> Fast</span>
            <span className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-green-400"/> Reliable</span>
          </div>
        </motion.header>

        {/* Hero Section */}
        <section className="w-full px-6 py-8 md:py-12 text-center">
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8 }}
            className="max-w-4xl mx-auto"
          >
            <motion.div 
              className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/5 border border-white/10 text-white/70 text-sm mb-6"
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: 0.2 }}
            >
              <span className="w-2 h-2 rounded-full bg-green-400 animate-pulse" />
              Next Generation School Management
            </motion.div>
            
            <h2 className="text-4xl md:text-6xl font-bold text-white mb-4 leading-tight">
              Manage Your School
              <span className="block bg-gradient-to-r from-purple-400 via-pink-400 to-blue-400 bg-clip-text text-transparent">
                Smarter
              </span>
            </h2>
            
            <p className="text-lg text-white/60 max-w-2xl mx-auto mb-8">
              A modern, secure, multi-tenant school management platform built with Rust and Next.js for maximum speed and security.
            </p>

            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.4 }}
              className="flex gap-4 justify-center"
            >
              <Link
                href="/signup"
                className="inline-flex items-center gap-2 px-8 py-3 bg-gradient-to-r from-purple-600 to-blue-600 rounded-xl text-white font-semibold hover:from-purple-700 hover:to-blue-700 transition-all shadow-lg shadow-purple-500/25"
              >
                Get Started
                <ArrowRight className="w-5 h-5" />
              </Link>
            </motion.div>
          </motion.div>
        </section>

        {/* Role Selection */}
        <section id="portals" className="w-full px-6 pb-12">
          <motion.div
            variants={containerVariants}
            initial="hidden"
            animate="visible"
            className="max-w-7xl mx-auto"
          >
            <motion.div variants={itemVariants} className="text-center mb-8">
              <h3 className="text-2xl font-semibold text-white mb-2">Sign In to Your Portal</h3>
              <p className="text-white/50">Select your role to access your dashboard</p>
              <p className="mt-3 text-white/40 text-sm">
                Don&apos;t have an account?{' '}
                <Link href="/signup" className="text-purple-400 hover:text-purple-300 underline">
                  Sign up here
                </Link>
                {' · '}
                <Link href="/forgot-password" className="text-purple-400 hover:text-purple-300 underline">
                  Forgot password?
                </Link>
              </p>
            </motion.div>

            {/* Management Roles */}
            <motion.div variants={itemVariants} className="mb-4">
              <p className="text-xs font-medium text-purple-400/80 uppercase tracking-wider mb-3 px-1">Management & Administration</p>
            </motion.div>
            <motion.div 
              variants={containerVariants}
              className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-4 gap-3 mb-6"
            >
              {roles.slice(0, 4).map((role) => (
                <motion.div key={role.value} variants={itemVariants}>
                  <Link href={role.url}>
                    <div className={`group relative overflow-hidden rounded-2xl ${role.bgColor} ${role.borderColor} border-2 p-4 hover:scale-[1.03] transition-all duration-300 cursor-pointer h-full`}>
                      <div className={`absolute inset-0 bg-gradient-to-br ${role.color} opacity-0 group-hover:opacity-10 transition-opacity`} />
                      <div className={`w-11 h-11 rounded-xl bg-gradient-to-br ${role.color} flex items-center justify-center shadow-lg mb-3 group-hover:scale-110 transition-transform`}>
                        <role.icon className="w-5 h-5 text-white" />
                      </div>
                      <h4 className="text-white font-semibold text-sm mb-0.5">{role.label}</h4>
                      <p className="text-white/50 text-xs mb-2">{role.description}</p>
                      <div className="pt-2 border-t border-white/10">
                        <p className="text-[10px] text-white/30 font-mono truncate">{role.credentials}</p>
                      </div>
                    </div>
                  </Link>
                </motion.div>
              ))}
            </motion.div>

            {/* Core Users */}
            <motion.div variants={itemVariants} className="mb-4">
              <p className="text-xs font-medium text-blue-400/80 uppercase tracking-wider mb-3 px-1">Core Users</p>
            </motion.div>
            <motion.div 
              variants={containerVariants}
              className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-4 gap-3 mb-6"
            >
              {roles.slice(4, 8).map((role) => (
                <motion.div key={role.value} variants={itemVariants}>
                  <Link href={role.url}>
                    <div className={`group relative overflow-hidden rounded-2xl ${role.bgColor} ${role.borderColor} border-2 p-4 hover:scale-[1.03] transition-all duration-300 cursor-pointer h-full`}>
                      <div className={`absolute inset-0 bg-gradient-to-br ${role.color} opacity-0 group-hover:opacity-10 transition-opacity`} />
                      <div className={`w-11 h-11 rounded-xl bg-gradient-to-br ${role.color} flex items-center justify-center shadow-lg mb-3 group-hover:scale-110 transition-transform`}>
                        <role.icon className="w-5 h-5 text-white" />
                      </div>
                      <h4 className="text-white font-semibold text-sm mb-0.5">{role.label}</h4>
                      <p className="text-white/50 text-xs mb-2">{role.description}</p>
                      <div className="pt-2 border-t border-white/10">
                        <p className="text-[10px] text-white/30 font-mono truncate">{role.credentials}</p>
                      </div>
                    </div>
                  </Link>
                </motion.div>
              ))}
            </motion.div>

            {/* Support Staff */}
            <motion.div variants={itemVariants} className="mb-4">
              <p className="text-xs font-medium text-emerald-400/80 uppercase tracking-wider mb-3 px-1">Support & Specialist Staff</p>
            </motion.div>
            <motion.div 
              variants={containerVariants}
              className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-4 gap-3 mb-6"
            >
              {roles.slice(8).map((role) => (
                <motion.div key={role.value} variants={itemVariants}>
                  <Link href={role.url}>
                    <div className={`group relative overflow-hidden rounded-2xl ${role.bgColor} ${role.borderColor} border-2 p-4 hover:scale-[1.03] transition-all duration-300 cursor-pointer h-full`}>
                      <div className={`absolute inset-0 bg-gradient-to-br ${role.color} opacity-0 group-hover:opacity-10 transition-opacity`} />
                      <div className={`w-11 h-11 rounded-xl bg-gradient-to-br ${role.color} flex items-center justify-center shadow-lg mb-3 group-hover:scale-110 transition-transform`}>
                        <role.icon className="w-5 h-5 text-white" />
                      </div>
                      <h4 className="text-white font-semibold text-sm mb-0.5">{role.label}</h4>
                      <p className="text-white/50 text-xs mb-2">{role.description}</p>
                      <div className="pt-2 border-t border-white/10">
                        <p className="text-[10px] text-white/30 font-mono truncate">{role.credentials}</p>
                      </div>
                    </div>
                  </Link>
                </motion.div>
              ))}
            </motion.div>
          </motion.div>
        </section>

        {/* Features Grid */}
        <section className="w-full px-6 py-12 border-t border-white/5">
          <motion.div
            initial={{ opacity: 0 }}
            whileInView={{ opacity: 1 }}
            transition={{ duration: 0.8 }}
            className="max-w-6xl mx-auto"
          >
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {features.map((feature, index) => (
                <motion.div
                  key={index}
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  transition={{ delay: index * 0.1 }}
                  className="flex items-start gap-4 p-4 rounded-xl bg-white/5 border border-white/5 hover:bg-white/10 transition-colors"
                >
                  <div className="w-12 h-12 rounded-lg bg-gradient-to-br from-purple-500/20 to-blue-500/20 flex items-center justify-center flex-shrink-0">
                    <feature.icon className="w-6 h-6 text-purple-400" />
                  </div>
                  <div>
                    <h4 className="text-white font-semibold mb-1">{feature.title}</h4>
                    <p className="text-white/50 text-sm leading-relaxed">{feature.desc}</p>
                  </div>
                </motion.div>
              ))}
            </div>
          </motion.div>
        </section>

        {/* Footer */}
        <footer className="w-full px-6 py-8 border-t border-white/5">
          <div className="max-w-6xl mx-auto">
            <div className="flex flex-col md:flex-row items-center justify-between gap-4">
              <div className="flex items-center gap-2">
                <span className="text-white/40 text-sm">Created by</span>
                <a 
                  href="https://kynexsolutions.com" 
                  target="_blank" 
                  rel="noopener noreferrer"
                  className="text-purple-400 hover:text-purple-300 font-semibold"
                >
                  Kynex Solutions
                </a>
              </div>
              <div className="flex items-center gap-6 text-sm text-white/40">
                <span className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-green-400"/> PostgreSQL Ready</span>
                <span className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-green-400"/> Redis Connected</span>
                <span className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-green-400"/> API Online</span>
              </div>
              <p className="text-white/30 text-sm">© 2026 Kynex SIS. All rights reserved.</p>
            </div>
          </div>
        </footer>
      </div>
    </div>
  );
}
