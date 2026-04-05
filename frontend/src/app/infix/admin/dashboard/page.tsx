"use client";

import React from "react";
import {
  Users,
  UserCheck,
  GraduationCap,
  Wallet,
  Calendar,
  TrendingUp,
  Bell,
  BookOpen,
  School,
  Bus,
  BedDouble,
  Library,
  Award,
  ArrowRight,
} from "lucide-react";
import {
  WhiteBox,
  StatsCard,
  SectionTitle,
} from "@/components/infix";
import { useDashboardStats, useRecentActivities } from "@/hooks/useInfixData";

// ============================================
// Stats Data Configuration
// ============================================

const statsConfig = [
  {
    key: "total_students",
    title: "Total Students",
    icon: <GraduationCap size={24} />,
    color: "purple" as const,
  },
  {
    key: "total_staff",
    title: "Total Staff",
    icon: <UserCheck size={24} />,
    color: "green" as const,
  },
  {
    key: "total_teachers",
    title: "Total Teachers",
    icon: <School size={24} />,
    color: "blue" as const,
  },
  {
    key: "total_parents",
    title: "Total Parents",
    icon: <Users size={24} />,
    color: "orange" as const,
  },
  {
    key: "pending_fees",
    title: "Pending Fees",
    icon: <Wallet size={24} />,
    color: "red" as const,
  },
  {
    key: "today_attendance",
    title: "Today's Attendance",
    icon: <Calendar size={24} />,
    color: "green" as const,
  },
];

// ============================================
// Quick Links Configuration
// ============================================

const quickLinks = [
  { name: "Student Admission", icon: <GraduationCap size={20} />, path: "/infix/admin/students/admission", color: "from-[#7c32ff] to-[#c738d8]" },
  { name: "Add Staff", icon: <UserCheck size={20} />, path: "/infix/admin/hr/staff/add", color: "from-[#4caf50] to-[#45a049]" },
  { name: "Collect Fees", icon: <Wallet size={20} />, path: "/infix/admin/fees/collect", color: "from-[#2196f3] to-[#1976d2]" },
  { name: "Exam Results", icon: <Award size={20} />, path: "/infix/admin/examination/results", color: "from-[#ff9800] to-[#f57c00]" },
  { name: "Library", icon: <Library size={20} />, path: "/infix/admin/library/books", color: "from-[#9c27b0] to-[#7b1fa2]" },
  { name: "Transport", icon: <Bus size={20} />, path: "/infix/admin/transport/routes", color: "from-[#00bcd4] to-[#0097a7]" },
  { name: "Dormitory", icon: <BedDouble size={20} />, path: "/infix/admin/dormitory/allocation", color: "from-[#e91e63] to-[#c2185b]" },
  { name: "Notice Board", icon: <Bell size={20} />, path: "/infix/admin/communication/notices", color: "from-[#3f51b5] to-[#303f9f]" },
];

// ============================================
// Activity Item Component
// ============================================

function ActivityItem({
  title,
  description,
  time,
  type,
}: {
  title: string;
  description: string;
  time: string;
  type: string;
}) {
  const typeColors: Record<string, string> = {
    admission: "bg-[#7c32ff]",
    attendance: "bg-[#4caf50]",
    fee: "bg-[#2196f3]",
    exam: "bg-[#ff9800]",
    general: "bg-[#828bb2]",
  };

  return (
    <div className="flex gap-4 pb-4 mb-4 border-b border-[#e5e5e5] last:border-0 last:pb-0 last:mb-0">
      <div
        className={`w-2 h-2 rounded-full mt-2 flex-shrink-0 ${
          typeColors[type] || typeColors.general
        }`}
      />
      <div className="flex-1">
        <h4 className="text-sm font-medium text-[#415094]">{title}</h4>
        <p className="text-xs text-[#828bb2] mt-1">{description}</p>
        <p className="text-xs text-[#a0a0a0] mt-1">{time}</p>
      </div>
    </div>
  );
}

// ============================================
// Main Dashboard Page
// ============================================

export default function DashboardPage() {
  const { data: stats, isLoading: statsLoading } = useDashboardStats();
  const { data: activities, isLoading: activitiesLoading } = useRecentActivities();

  return (
    <div className="space-y-6">
      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {statsLoading
          ? // Skeleton loading
            Array.from({ length: 6 }).map((_, index) => (
              <div
                key={index}
                className="infix-white-box p-5 h-28 animate-pulse"
              >
                <div className="flex items-center gap-4">
                  <div className="w-14 h-14 rounded-xl bg-[#f0f0f0]" />
                  <div className="flex-1 space-y-2">
                    <div className="h-4 bg-[#f0f0f0] rounded w-24" />
                    <div className="h-6 bg-[#f0f0f0] rounded w-16" />
                  </div>
                </div>
              </div>
            ))
          : statsConfig.map((stat) => (
              <StatsCard
                key={stat.key}
                title={stat.title}
                value={stats?.[stat.key as keyof typeof stats] || 0}
                icon={stat.icon}
                color={stat.color}
              />
            ))}
      </div>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Quick Links */}
        <div className="lg:col-span-2">
          <WhiteBox padding="md">
            <SectionTitle title="Quick Links" />
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
              {quickLinks.map((link) => (
                <a
                  key={link.name}
                  href={link.path}
                  className="group flex flex-col items-center gap-3 p-4 rounded-xl border border-[#e5e5e5] hover:border-[#7c32ff] transition-all hover:shadow-md"
                >
                  <div
                    className={`w-12 h-12 rounded-xl bg-gradient-to-br ${link.color} flex items-center justify-center text-white group-hover:scale-110 transition-transform`}
                  >
                    {link.icon}
                  </div>
                  <span className="text-xs font-medium text-[#415094] text-center">
                    {link.name}
                  </span>
                </a>
              ))}
            </div>
          </WhiteBox>
        </div>

        {/* Recent Activities */}
        <div>
          <WhiteBox padding="md">
            <div className="flex items-center justify-between mb-4">
              <SectionTitle title="Recent Activities" className="mb-0" />
              <a
                href="#"
                className="text-xs text-[#7c32ff] hover:underline flex items-center gap-1"
              >
                View All <ArrowRight size={14} />
              </a>
            </div>
            <div>
              {activitiesLoading
                ? // Skeleton loading
                  Array.from({ length: 5 }).map((_, index) => (
                    <div key={index} className="flex gap-4 pb-4 mb-4">
                      <div className="w-2 h-2 rounded-full mt-2 bg-[#f0f0f0]" />
                      <div className="flex-1 space-y-2">
                        <div className="h-4 bg-[#f0f0f0] rounded w-3/4" />
                        <div className="h-3 bg-[#f0f0f0] rounded w-1/2" />
                      </div>
                    </div>
                  ))
                : activities?.map((activity: any) => (
                    <ActivityItem
                      key={activity.id}
                      title={activity.title}
                      description={activity.description}
                      time={activity.timestamp}
                      type={activity.type}
                    />
                  ))}
            </div>
          </WhiteBox>
        </div>
      </div>

      {/* Additional Sections */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Today's Attendance Overview */}
        <WhiteBox padding="md">
          <SectionTitle
            title="Today's Attendance"
            description="Overview of student and staff attendance"
          />
          <div className="space-y-4">
            <div>
              <div className="flex justify-between text-sm mb-2">
                <span className="text-[#828bb2]">Student Attendance</span>
                <span className="font-medium text-[#415094]">85%</span>
              </div>
              <div className="h-2 bg-[#f0f0f0] rounded-full overflow-hidden">
                <div className="h-full w-[85%] bg-gradient-to-r from-[#7c32ff] to-[#c738d8] rounded-full" />
              </div>
            </div>
            <div>
              <div className="flex justify-between text-sm mb-2">
                <span className="text-[#828bb2]">Staff Attendance</span>
                <span className="font-medium text-[#415094]">92%</span>
              </div>
              <div className="h-2 bg-[#f0f0f0] rounded-full overflow-hidden">
                <div className="h-full w-[92%] bg-gradient-to-r from-[#4caf50] to-[#45a049] rounded-full" />
              </div>
            </div>
          </div>
        </WhiteBox>

        {/* Fee Collection Summary */}
        <WhiteBox padding="md">
          <SectionTitle
            title="Fee Collection Summary"
            description="Monthly fee collection overview"
          />
          <div className="grid grid-cols-2 gap-4">
            <div className="p-4 bg-gradient-to-br from-[#f9f5ff] to-white rounded-lg border border-[#e5e5e5]">
              <p className="text-xs text-[#828bb2]">Total Collected</p>
              <p className="text-xl font-bold text-[#415094] mt-1">$45,250</p>
              <p className="text-xs text-[#4caf50] mt-1">+12% from last month</p>
            </div>
            <div className="p-4 bg-gradient-to-br from-[#fff5f5] to-white rounded-lg border border-[#e5e5e5]">
              <p className="text-xs text-[#828bb2]">Pending Amount</p>
              <p className="text-xl font-bold text-[#415094] mt-1">$12,450</p>
              <p className="text-xs text-[#f44336] mt-1">-5% from last month</p>
            </div>
          </div>
        </WhiteBox>
      </div>
    </div>
  );
}
