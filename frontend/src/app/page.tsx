"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import {
  GraduationCap,
  Users,
  Building2,
  BookOpen,
  ArrowRight,
  Shield,
  Zap,
  Globe,
  School,
  UserCircle,
  Wallet,
  Heart,
  ClipboardList,
  BookMarked,
  HeartHandshake,
  UserCog,
  Bus,
  ClipboardCheck,
  UtensilsCrossed,
  Settings,
  CheckCircle2,
  Sparkles,
  Brain,
  Cpu,
  FileText,
  UsersRound,
  Calendar,
  CreditCard,
  Library,
  Truck,
  Package,
  Mail,
  Layout,
  Award,
  BarChart3,
  FlaskConical,
  MessageSquare,
  Bell,
  Video,
  Lock,
  Smartphone,
  Cog,
  Star,
  TrendingUp,
  Database,
  Key,
  Eye
} from "lucide-react";

const fadeInUp = {
  initial: { opacity: 0, y: 20 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.6 }
};

const staggerContainer = {
  animate: {
    transition: {
      staggerChildren: 0.05
    }
  }
};

// AI Features
const aiFeatures = [
  {
    icon: Brain,
    title: "AI-Powered Analytics",
    description: "Predictive insights for student performance, attendance patterns, and enrollment trends."
  },
  {
    icon: Sparkles,
    title: "Smart Automation",
    description: "Automated fee reminders, attendance alerts, and personalized notifications."
  },
  {
    icon: FlaskConical,
    title: "Intelligent Grading",
    description: "AI-assisted mark analysis and anomaly detection in exam results."
  },
  {
    icon: MessageSquare,
    title: "AI Assistant",
    description: "24/7 virtual assistant for teachers, parents, and administrators."
  }
];

// Core Features
const features = [
  {
    icon: Zap,
    title: "Real-time Updates",
    description: "WebSocket-based live notifications with WhatsApp/SMS/Email fallback."
  },
  {
    icon: Shield,
    title: "Enterprise Security",
    description: "PostgreSQL RLS, Argon2 hashing, JWT auth, Casbin RBAC, 2FA."
  },
  {
    icon: Building2,
    title: "Multi-Campus",
    description: "Manage multiple campuses with consolidated reporting and isolated data."
  },
  {
    icon: Globe,
    title: "Cloud Ready SaaS",
    description: "Scalable multi-tenant architecture with subdomain support."
  },
  {
    icon: Database,
    title: "150+ Database Tables",
    description: "Comprehensive schema covering all academic and administrative needs."
  },
  {
    icon: Key,
    title: "200+ API Endpoints",
    description: "RESTful APIs with full mobile app support and third-party integrations."
  }
];

// Module Categories
const modules = [
  {
    category: "Administration",
    icon: Building2,
    items: [
      "Multi-Tenant School Management",
      "Subscription Plans & Billing",
      "Payment Gateways (Stripe, PayPal)",
      "Support Ticket System",
      "Academic Year Management",
      "Class & Section Management",
      "Subject Management",
      "Class Routine/Schedule"
    ]
  },
  {
    category: "Student Management",
    icon: Users,
    items: [
      "Student Admission (Quick & Bulk)",
      "Student Profile & Records",
      "Attendance Tracking",
      "Student Promotion",
      "Student Categories/Groups",
      "Disabled Students Management",
      "Import/Export (CSV/Excel)"
    ]
  },
  {
    category: "Human Resources",
    icon: UserCog,
    items: [
      "Staff Directory",
      "Department Management",
      "Designation Management",
      "Staff Attendance",
      "Payroll Management",
      "Payslip Generation",
      "Leave Management",
      "Staff Import/Export"
    ]
  },
  {
    category: "Examination",
    icon: FileText,
    items: [
      "Exam Setup & Scheduling",
      "Marks Management",
      "Grading System",
      "Online Exams",
      "Question Banks (MCQ, Essay)",
      "Merit Lists",
      "Progress Cards",
      "Admit Cards & Seat Plans"
    ]
  },
  {
    category: "Finance",
    icon: CreditCard,
    items: [
      "Fees Master Setup",
      "Fee Collection",
      "Due Fees Management",
      "Fees Discounts",
      "Bank Payments",
      "Chart of Accounts",
      "Income/Expense Tracking",
      "Financial Reports (P&L, Balance Sheet)"
    ]
  },
  {
    category: "Resources",
    icon: Library,
    items: [
      "Library Management",
      "Book Categories & Catalog",
      "Issue/Return Tracking",
      "Transport Management",
      "Vehicle & Route Management",
      "Hostel/Dormitory",
      "Room Allocation",
      "Inventory Management"
    ]
  },
  {
    category: "Communication",
    icon: Mail,
    items: [
      "Notice Board",
      "Event Calendar",
      "SMS/Email Broadcasting",
      "Chat System",
      "News Management",
      "Public Website (CMS)",
      "Push Notifications",
      "Parent Portal"
    ]
  },
  {
    category: "Advanced",
    icon: Star,
    items: [
      "Wallet System",
      "Bulk Print (IDs, Certificates)",
      "Behaviour Records",
      "Lesson Planning",
      "Two-Factor Authentication",
      "Video Learning",
      "Custom Reports Builder",
      "API Integrations"
    ]
  }
];

const portalHighlights = [
  { icon: Globe, label: "Super Admin", desc: "SaaS platform management", color: "from-indigo-500 to-purple-500" },
  { icon: Building2, label: "Institute Owner", desc: "Full campus administration", color: "from-amber-500 to-orange-500" },
  { icon: School, label: "School Admin", desc: "Day-to-day management", color: "from-blue-500 to-cyan-500" },
  { icon: UsersRound, label: "Teacher", desc: "Teaching & class management", color: "from-green-500 to-emerald-500" },
  { icon: Users, label: "Student", desc: "Grades, attendance & homework", color: "from-yellow-500 to-orange-500" },
  { icon: UserCircle, label: "Parent", desc: "Monitor child's progress", color: "from-teal-500 to-cyan-500" },
  { icon: ClipboardList, label: "Registrar", desc: "Admissions & records", color: "from-sky-500 to-blue-500" },
  { icon: Wallet, label: "Bursar", desc: "Finance & fee management", color: "from-emerald-500 to-green-500" },
  { icon: UserCog, label: "HR Manager", desc: "Staff & payroll", color: "from-violet-500 to-purple-500" },
  { icon: BookMarked, label: "Librarian", desc: "Library catalog", color: "from-orange-500 to-red-500" },
  { icon: HeartHandshake, label: "Counselor", desc: "Student counseling", color: "from-pink-500 to-rose-500" },
  { icon: Heart, label: "Nurse", desc: "Health center", color: "from-rose-500 to-pink-500" },
  { icon: Bus, label: "Transport", desc: "Route management", color: "from-cyan-500 to-teal-500" },
  { icon: ClipboardCheck, label: "Attendance Clerk", desc: "Attendance tracking", color: "from-lime-500 to-green-500" },
  { icon: UtensilsCrossed, label: "Cafeteria", desc: "Cafeteria ops", color: "from-red-500 to-orange-500" },
  { icon: Settings, label: "Tenant Admin", desc: "Tenant config", color: "from-slate-500 to-gray-500" },
];

const stats = [
  { value: "150+", label: "Database Tables" },
  { value: "318", label: "Migrations" },
  { value: "200+", label: "API Endpoints" },
  { value: "10+", label: "User Roles" },
];

const techStack = [
  { name: "Rust", icon: "🦀" },
  { name: "Next.js", icon: "⚛️" },
  { name: "PostgreSQL", icon: "🐘" },
  { name: "Redis", icon: "🔴" },
  { name: "WebSocket", icon: "⚡" },
  { name: "JWT", icon: "🔐" },
];

export default function Home() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900 overflow-hidden">
      {/* Animated Background */}
      <div className="absolute inset-0 overflow-hidden">
        <motion.div
          className="absolute -top-40 -right-40 w-96 h-96 bg-purple-500 rounded-full mix-blend-multiply filter blur-3xl opacity-20"
          animate={{
            scale: [1, 1.2, 1],
            rotate: [0, 90, 0],
          }}
          transition={{ duration: 20, repeat: Infinity }}
        />
        <motion.div
          className="absolute -bottom-40 -left-40 w-96 h-96 bg-blue-500 rounded-full mix-blend-multiply filter blur-3xl opacity-20"
          animate={{
            scale: [1.2, 1, 1.2],
            rotate: [90, 0, 90],
          }}
          transition={{ duration: 20, repeat: Infinity }}
        />
        <motion.div
          className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-indigo-500 rounded-full mix-blend-multiply filter blur-3xl opacity-10"
          animate={{
            scale: [1, 1.1, 1],
          }}
          transition={{ duration: 15, repeat: Infinity }}
        />
        {/* AI Glow */}
        <motion.div
          className="absolute top-20 left-1/4 w-64 h-64 bg-cyan-500 rounded-full mix-blend-multiply filter blur-3xl opacity-15"
          animate={{
            scale: [1, 1.3, 1],
            x: [0, 50, 0],
          }}
          transition={{ duration: 12, repeat: Infinity }}
        />
      </div>

      <div className="relative z-10">
        {/* Header */}
        <motion.header
          className="container mx-auto px-4 py-6 flex justify-between items-center"
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
        >
          <div className="flex items-center gap-3">
            <motion.div
              className="w-12 h-12 bg-gradient-to-br from-purple-500 to-blue-500 rounded-xl flex items-center justify-center"
              whileHover={{ scale: 1.1, rotate: 5 }}
              transition={{ type: "spring", stiffness: 400 }}
            >
              <GraduationCap className="w-7 h-7 text-white" />
            </motion.div>
            <div>
              <h1 className="text-2xl font-bold text-white">Kynex SIS</h1>
              <p className="text-sm text-purple-300">AI-Powered School Management</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <Link href="/saas/signup">
              <Button
                variant="ghost"
                className="text-purple-200 hover:text-white hover:bg-purple-800/50"
              >
                Register School
              </Button>
            </Link>
            <Link href="/login">
              <Button
                className="bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-700 hover:to-blue-700 text-white shadow-lg shadow-purple-500/25"
              >
                Sign In
              </Button>
            </Link>
          </div>
        </motion.header>

        {/* Hero Section */}
        <div className="container mx-auto px-4 text-center max-w-5xl py-16 md:py-24">
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.2 }}
          >
            <span className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-cyan-500/20 text-cyan-300 text-sm font-medium mb-6 border border-cyan-500/30">
              <Brain className="w-4 h-4" />
              Powered by Artificial Intelligence
            </span>
          </motion.div>

          <motion.h1
            className="text-4xl md:text-6xl font-bold text-white mb-6 leading-tight"
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.3 }}
          >
            The Most Complete{" "}
            <span className="bg-gradient-to-r from-cyan-400 via-purple-400 to-pink-400 bg-clip-text text-transparent">
              AI-Powered
            </span>
            {" "}School Management System
          </motion.h1>

          <motion.p
            className="text-lg md:text-xl text-slate-300 mb-8 max-w-3xl mx-auto"
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.4 }}
          >
            A comprehensive Student Information System (SIS) with 21 integrated modules,
            150+ database tables, and AI-driven analytics. Manage admissions, examinations,
            fees, HR, library, transport, and more — all in one platform.
          </motion.p>

          <motion.div
            className="flex gap-4 justify-center flex-wrap mb-12"
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.5 }}
          >
            <Link href="/saas/signup">
              <Button
                size="lg"
                className="bg-gradient-to-r from-cyan-600 to-purple-600 hover:from-cyan-700 hover:to-purple-700 text-white px-8 py-6 text-lg rounded-xl shadow-lg shadow-cyan-500/25"
              >
                Start Free Trial
                <ArrowRight className="ml-2 w-5 h-5" />
              </Button>
            </Link>
            <Link href="/login">
              <Button
                size="lg"
                className="bg-white/10 backdrop-blur-sm border border-purple-400/50 text-white hover:bg-white/20 px-8 py-6 text-lg rounded-xl"
              >
                Sign In to Portal
              </Button>
            </Link>
          </motion.div>

          {/* Tech Stack Pills */}
          <motion.div
            className="flex flex-wrap justify-center gap-3"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.8, delay: 0.6 }}
          >
            {techStack.map((tech) => (
              <span key={tech.name} className="px-4 py-2 rounded-full bg-white/5 border border-white/10 text-white/70 text-sm flex items-center gap-2">
                <span>{tech.icon}</span> {tech.name}
              </span>
            ))}
          </motion.div>
        </div>

        {/* Stats Bar */}
        <motion.div
          className="container mx-auto px-4 max-w-4xl mb-16"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 0.7 }}
        >
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {stats.map((stat, i) => (
              <div key={i} className="text-center p-4 rounded-xl bg-white/5 border border-white/10">
                <p className="text-3xl font-bold bg-gradient-to-r from-cyan-400 to-purple-400 bg-clip-text text-transparent">{stat.value}</p>
                <p className="text-sm text-white/50 mt-1">{stat.label}</p>
              </div>
            ))}
          </div>
        </motion.div>

        {/* AI Features Section */}
        <section className="container mx-auto px-4 max-w-6xl mb-16">
          <motion.div
            initial={{ opacity: 0 }}
            whileInView={{ opacity: 1 }}
            transition={{ duration: 0.6 }}
            className="text-center mb-10"
          >
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-cyan-500/20 text-cyan-300 text-sm font-medium mb-4">
              <Sparkles className="w-4 h-4" />
              AI Integration
            </div>
            <h2 className="text-3xl font-bold text-white mb-3">Intelligent School Management</h2>
            <p className="text-white/50 max-w-xl mx-auto">Leverage the power of artificial intelligence to automate workflows and gain predictive insights.</p>
          </motion.div>
          <motion.div
            className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6"
            variants={staggerContainer}
            initial="initial"
            whileInView="animate"
            viewport={{ once: true }}
          >
            {aiFeatures.map((feature) => (
              <motion.div
                key={feature.title}
                className="group p-6 rounded-2xl bg-gradient-to-br from-cyan-500/10 to-purple-500/10 backdrop-blur-sm border border-cyan-500/20 hover:border-cyan-400/40 transition-all duration-300"
                variants={fadeInUp}
                whileHover={{ y: -5 }}
              >
                <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-cyan-500 to-purple-500 flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
                  <feature.icon className="w-6 h-6 text-white" />
                </div>
                <h3 className="text-lg font-semibold text-white mb-2">{feature.title}</h3>
                <p className="text-slate-400 text-sm">{feature.description}</p>
              </motion.div>
            ))}
          </motion.div>
        </section>

        {/* Core Features */}
        <section className="container mx-auto px-4 max-w-6xl mb-16 border-t border-white/5 pt-16">
          <motion.div
            initial={{ opacity: 0 }}
            whileInView={{ opacity: 1 }}
            transition={{ duration: 0.6 }}
            className="text-center mb-10"
          >
            <h2 className="text-3xl font-bold text-white mb-3">Enterprise-Grade Platform</h2>
            <p className="text-white/50 max-w-xl mx-auto">Built with modern technologies for scalability, security, and performance.</p>
          </motion.div>
          <motion.div
            className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6"
            variants={staggerContainer}
            initial="initial"
            whileInView="animate"
            viewport={{ once: true }}
          >
            {features.map((feature) => (
              <motion.div
                key={feature.title}
                className="group p-6 rounded-2xl bg-white/5 backdrop-blur-sm border border-white/10 hover:bg-white/10 transition-all duration-300"
                variants={fadeInUp}
                whileHover={{ y: -5 }}
              >
                <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-purple-500/20 to-blue-500/20 flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
                  <feature.icon className="w-6 h-6 text-purple-400" />
                </div>
                <h3 className="text-lg font-semibold text-white mb-2">{feature.title}</h3>
                <p className="text-slate-400 text-sm">{feature.description}</p>
              </motion.div>
            ))}
          </motion.div>
        </section>

        {/* Pricing Section */}
        <section className="container mx-auto px-4 max-w-5xl mb-16 border-t border-white/5 pt-16">
          <motion.div
            initial={{ opacity: 0 }}
            whileInView={{ opacity: 1 }}
            transition={{ duration: 0.6 }}
            className="text-center mb-10"
          >
            <h2 className="text-3xl font-bold text-white mb-3">Simple, Transparent Pricing</h2>
            <p className="text-white/50 max-w-xl mx-auto">Pay per student. No hidden fees. Cancel anytime.</p>
          </motion.div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-4xl mx-auto">
            {/* Basic Plan */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5 }}
              className="p-6 rounded-2xl bg-white/5 backdrop-blur-sm border border-white/10 hover:border-blue-400/30 transition-all"
            >
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-xl font-semibold text-white">Basic Communication</h3>
                <span className="px-3 py-1 rounded-full bg-blue-500/20 text-blue-400 text-xs font-medium">Most Popular</span>
              </div>
              <div className="mb-4">
                <span className="text-4xl font-bold text-white">$1</span>
                <span className="text-slate-400">/student/mo</span>
                <p className="text-sm text-slate-500 mt-1">or PKR 100/student/mo in Pakistan</p>
              </div>
              <ul className="space-y-3 mb-6">
                <li className="flex items-center gap-2 text-sm text-slate-300">
                  <CheckCircle2 className="w-4 h-4 text-blue-400" />
                  TextBee SMS Integration
                </li>
                <li className="flex items-center gap-2 text-sm text-slate-300">
                  <CheckCircle2 className="w-4 h-4 text-blue-400" />
                  Baileys WhatsApp Integration
                </li>
                <li className="flex items-center gap-2 text-sm text-slate-300">
                  <CheckCircle2 className="w-4 h-4 text-blue-400" />
                  5,000 SMS / month
                </li>
                <li className="flex items-center gap-2 text-sm text-slate-300">
                  <CheckCircle2 className="w-4 h-4 text-blue-400" />
                  2,000 WhatsApp / month
                </li>
                <li className="flex items-center gap-2 text-sm text-slate-300">
                  <CheckCircle2 className="w-4 h-4 text-blue-400" />
                  All core modules
                </li>
              </ul>
              <Link href="/signup">
                <Button className="w-full bg-blue-600 hover:bg-blue-700">Get Started</Button>
              </Link>
            </motion.div>

            {/* Premium Plan */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.1 }}
              className="p-6 rounded-2xl bg-gradient-to-br from-purple-500/10 to-cyan-500/10 backdrop-blur-sm border border-purple-400/30 hover:border-purple-400/50 transition-all"
            >
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-xl font-semibold text-white">Premium Communication</h3>
                <span className="px-3 py-1 rounded-full bg-purple-500/20 text-purple-400 text-xs font-medium">Best Value</span>
              </div>
              <div className="mb-4">
                <span className="text-4xl font-bold text-white">$2</span>
                <span className="text-slate-400">/student/mo</span>
                <p className="text-sm text-slate-500 mt-1">or PKR 200/student/mo in Pakistan</p>
              </div>
              <ul className="space-y-3 mb-6">
                <li className="flex items-center gap-2 text-sm text-slate-300">
                  <CheckCircle2 className="w-4 h-4 text-purple-400" />
                  Everything in Basic
                </li>
                <li className="flex items-center gap-2 text-sm text-slate-300">
                  <CheckCircle2 className="w-4 h-4 text-purple-400" />
                  Branded SMS Messaging
                </li>
                <li className="flex items-center gap-2 text-sm text-slate-300">
                  <CheckCircle2 className="w-4 h-4 text-purple-400" />
                  Official WhatsApp (Blue Tick)
                </li>
                <li className="flex items-center gap-2 text-sm text-slate-300">
                  <CheckCircle2 className="w-4 h-4 text-purple-400" />
                  AI Chatbots Support
                </li>
                <li className="flex items-center gap-2 text-sm text-slate-300">
                  <CheckCircle2 className="w-4 h-4 text-purple-400" />
                  Email Sending Capability
                </li>
                <li className="flex items-center gap-2 text-sm text-slate-300">
                  <CheckCircle2 className="w-4 h-4 text-purple-400" />
                  50,000 SMS + 20,000 WhatsApp/mo
                </li>
              </ul>
              <Link href="/signup">
                <Button className="w-full bg-gradient-to-r from-purple-600 to-cyan-600 hover:from-purple-700 hover:to-cyan-700">Get Started</Button>
              </Link>
            </motion.div>
          </div>
        </section>

        {/* Modules Grid */}
        <section className="container mx-auto px-4 max-w-7xl mb-16 border-t border-white/5 pt-16">
          <motion.div
            initial={{ opacity: 0 }}
            whileInView={{ opacity: 1 }}
            transition={{ duration: 0.6 }}
            className="text-center mb-10"
          >
            <h2 className="text-3xl font-bold text-white mb-3">21 Integrated Modules</h2>
            <p className="text-white/50 max-w-xl mx-auto">Complete functionality for every aspect of school administration.</p>
          </motion.div>
          <motion.div
            className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6"
            variants={staggerContainer}
            initial="initial"
            whileInView="animate"
            viewport={{ once: true }}
          >
            {modules.map((module) => (
              <motion.div
                key={module.category}
                className="p-5 rounded-2xl bg-white/5 backdrop-blur-sm border border-white/10 hover:bg-white/10 transition-all duration-300"
                variants={fadeInUp}
              >
                <div className="flex items-center gap-3 mb-4">
                  <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-purple-500 to-blue-500 flex items-center justify-center">
                    <module.icon className="w-5 h-5 text-white" />
                  </div>
                  <h3 className="text-lg font-semibold text-white">{module.category}</h3>
                </div>
                <ul className="space-y-2">
                  {module.items.slice(0, 4).map((item, i) => (
                    <li key={i} className="flex items-start gap-2 text-sm text-slate-400">
                      <CheckCircle2 className="w-4 h-4 text-green-400 mt-0.5 flex-shrink-0" />
                      {item}
                    </li>
                  ))}
                  {module.items.length > 4 && (
                    <li className="text-sm text-purple-400">+{module.items.length - 4} more</li>
                  )}
                </ul>
              </motion.div>
            ))}
          </motion.div>
        </section>

        {/* Portal Highlights */}
        <section className="container mx-auto px-4 max-w-7xl mb-16 border-t border-white/5 pt-16">
          <motion.div
            initial={{ opacity: 0 }}
            whileInView={{ opacity: 1 }}
            transition={{ duration: 0.6 }}
            className="text-center mb-10"
          >
            <h2 className="text-3xl font-bold text-white mb-3">16 Role-Based Dashboards</h2>
            <p className="text-white/50 max-w-xl mx-auto">Every stakeholder gets a tailored experience designed for their specific workflow.</p>
          </motion.div>
          <motion.div
            className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-4 gap-3"
            variants={staggerContainer}
            initial="initial"
            whileInView="animate"
            viewport={{ once: true }}
          >
            {portalHighlights.map((portal) => (
              <motion.div
                key={portal.label}
                className="group p-4 rounded-2xl bg-white/5 backdrop-blur-sm border border-white/10 hover:bg-white/10 transition-all duration-300"
                variants={fadeInUp}
                whileHover={{ y: -3 }}
              >
                <div className={`w-10 h-10 rounded-lg bg-gradient-to-br ${portal.color} flex items-center justify-center mb-3 group-hover:scale-110 transition-transform shadow-lg`}>
                  <portal.icon className="w-5 h-5 text-white" />
                </div>
                <h4 className="text-white font-semibold text-sm mb-0.5">{portal.label}</h4>
                <p className="text-white/40 text-xs">{portal.desc}</p>
              </motion.div>
            ))}
          </motion.div>
        </section>

        {/* CTA Section */}
        <section className="container mx-auto px-4 max-w-4xl mb-16">
          <motion.div
            className="text-center p-10 rounded-3xl bg-gradient-to-br from-purple-600/20 to-cyan-600/20 border border-purple-500/20"
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
          >
            <h2 className="text-3xl font-bold text-white mb-3">Ready to Transform Your School?</h2>
            <p className="text-white/60 mb-6 max-w-lg mx-auto">
              Join hundreds of schools using Kynex SIS. Start your 14-day free trial today — no credit card required.
            </p>
            <div className="flex gap-4 justify-center flex-wrap">
              <Link href="/saas/signup">
                <Button
                  size="lg"
                  className="bg-gradient-to-r from-cyan-600 to-purple-600 hover:from-cyan-700 hover:to-purple-700 text-white px-8 rounded-xl shadow-lg shadow-cyan-500/25"
                >
                  Register Your School
                  <ArrowRight className="ml-2 w-5 h-5" />
                </Button>
              </Link>
              <Link href="/login">
                <Button
                  size="lg"
                  className="bg-white/10 backdrop-blur-sm border border-purple-400/50 text-white hover:bg-white/20 px-8 rounded-xl"
                >
                  Sign In
                </Button>
              </Link>
            </div>
          </motion.div>
        </section>

        {/* Footer */}
        <motion.footer
          className="border-t border-white/5 py-8"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.8, delay: 1 }}
        >
          <div className="container mx-auto px-4 max-w-6xl">
            <div className="flex flex-col md:flex-row items-center justify-between gap-4">
              <div className="flex items-center gap-2">
                <span className="text-slate-400 text-sm">Powered by</span>
                <a
                  href="https://kynexsolutions.com"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-purple-400 hover:text-purple-300 font-semibold transition-colors"
                >
                  Kynex Solutions
                </a>
              </div>
              <div className="flex items-center gap-6 text-sm text-white/40">
                <span className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-green-400"/> PostgreSQL</span>
                <span className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-green-400"/> Redis</span>
                <span className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-green-400"/> Rust</span>
                <span className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-cyan-400"/> AI Ready</span>
              </div>
              <p className="text-slate-500 text-sm">
                © 2026 Kynex SIS. All rights reserved.
              </p>
            </div>
          </div>
        </motion.footer>
      </div>
    </div>
  );
}
