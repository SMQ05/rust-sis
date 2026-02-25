"use client";

import React from "react";
import Link from "next/link";
import { useStudentAuth } from "@/stores/student-auth";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Radar,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  ResponsiveContainer,
} from "recharts";
import {
  BookOpen,
  ClipboardList,
  BarChart3,
  Calendar,
  MessageSquare,
  Library,
  Flame,
  Clock,
  ArrowRight,
  CheckCircle2,
  TrendingUp,
  Star,
} from "lucide-react";

function getGreeting(): { text: string; emoji: string } {
  const h = new Date().getHours();
  if (h < 12) return { text: "Good morning", emoji: "🌟" };
  if (h < 17) return { text: "Good afternoon", emoji: "☀️" };
  return { text: "Good evening", emoji: "🌙" };
}

const radarData = [
  { subject: "Math", score: 88 },
  { subject: "Science", score: 76 },
  { subject: "English", score: 92 },
  { subject: "History", score: 80 },
  { subject: "Art", score: 95 },
  { subject: "PE", score: 90 },
];

const upcomingAssignments = [
  {
    id: "1",
    title: "Quadratic Equations Worksheet",
    subject: "Mathematics",
    color: "bg-blue-500",
    due: "Today, 11:59 PM",
    status: "In Progress",
  },
  {
    id: "2",
    title: "Lab Report: Photosynthesis",
    subject: "Biology",
    color: "bg-emerald-500",
    due: "Tomorrow, 3:00 PM",
    status: "Not Started",
  },
  {
    id: "3",
    title: "Essay: Romeo & Juliet",
    subject: "English",
    color: "bg-violet-500",
    due: "Friday, 11:59 PM",
    status: "Not Started",
  },
  {
    id: "4",
    title: "History Timeline Project",
    subject: "History",
    color: "bg-amber-500",
    due: "Next Monday",
    status: "In Progress",
  },
];

const recentResults = [
  { title: "Algebra Quiz #5", subject: "Math", score: 92, total: 100, color: "bg-blue-500" },
  { title: "Vocab Test", subject: "English", score: 88, total: 100, color: "bg-violet-500" },
  { title: "Lab Practical", subject: "Science", score: 45, total: 50, color: "bg-emerald-500" },
  { title: "Art Portfolio", subject: "Art", score: 97, total: 100, color: "bg-pink-500" },
  { title: "History Essay", subject: "History", score: 85, total: 100, color: "bg-amber-500" },
];

const todaySchedule = [
  { time: "8:00 AM", subject: "Mathematics", teacher: "Mr. Johnson", room: "Room 204", current: true },
  { time: "9:15 AM", subject: "English Literature", teacher: "Ms. Davis", room: "Room 112", current: false },
  { time: "10:30 AM", subject: "Biology", teacher: "Dr. Smith", room: "Lab 3", current: false },
  { time: "12:00 PM", subject: "Lunch Break", teacher: "", room: "Cafeteria", current: false },
  { time: "1:00 PM", subject: "World History", teacher: "Mrs. Lee", room: "Room 308", current: false },
  { time: "2:15 PM", subject: "Art Studio", teacher: "Ms. Chen", room: "Art Room", current: false },
];

const quickNavItems = [
  { href: "/student/classes", label: "My Classes", icon: BookOpen, color: "bg-blue-50 text-blue-600" },
  { href: "/student/assignments", label: "Assignments", icon: ClipboardList, color: "bg-violet-50 text-violet-600" },
  { href: "/student/grades", label: "Grades", icon: BarChart3, color: "bg-emerald-50 text-emerald-600" },
  { href: "/student/calendar", label: "Calendar", icon: Calendar, color: "bg-amber-50 text-amber-600" },
  { href: "/student/messages", label: "Messages", icon: MessageSquare, color: "bg-pink-50 text-pink-600" },
  { href: "/student/library", label: "Library", icon: Library, color: "bg-indigo-50 text-indigo-600" },
];

// SVG circular progress ring
function ProgressRing({
  percentage,
  size = 140,
  strokeWidth = 10,
}: {
  percentage: number;
  size?: number;
  strokeWidth?: number;
}) {
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (percentage / 100) * circumference;

  return (
    <svg width={size} height={size} className="drop-shadow-sm">
      <circle
        cx={size / 2}
        cy={size / 2}
        r={radius}
        fill="none"
        stroke="#e0e7ff"
        strokeWidth={strokeWidth}
      />
      <circle
        cx={size / 2}
        cy={size / 2}
        r={radius}
        fill="none"
        stroke="url(#progressGradient)"
        strokeWidth={strokeWidth}
        strokeDasharray={circumference}
        strokeDashoffset={offset}
        strokeLinecap="round"
        transform={`rotate(-90 ${size / 2} ${size / 2})`}
        className="transition-all duration-1000"
      />
      <defs>
        <linearGradient id="progressGradient" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#6366f1" />
          <stop offset="100%" stopColor="#8b5cf6" />
        </linearGradient>
      </defs>
      <text
        x="50%"
        y="44%"
        textAnchor="middle"
        dominantBaseline="middle"
        className="fill-gray-900 text-3xl font-bold"
        fontSize={size * 0.22}
      >
        {percentage}%
      </text>
      <text
        x="50%"
        y="62%"
        textAnchor="middle"
        dominantBaseline="middle"
        className="fill-gray-400 text-xs"
        fontSize={size * 0.1}
      >
        Overall
      </text>
    </svg>
  );
}

export default function StudentDashboard() {
  const { user } = useStudentAuth();
  const greeting = getGreeting();
  const firstName = user?.first_name ?? "Student";

  return (
    <div className="space-y-8">
      {/* Hero Greeting */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 sm:text-3xl">
            {greeting.text}, {firstName}! {greeting.emoji}
          </h1>
          <p className="mt-1 text-gray-500">
            Here&apos;s what&apos;s happening with your learning today.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Badge className="rounded-full bg-emerald-50 px-3 py-1 text-emerald-700 border-emerald-200">
            <CheckCircle2 className="mr-1 h-3.5 w-3.5" /> On Track
          </Badge>
          <Badge className="rounded-full bg-indigo-50 px-3 py-1 text-indigo-700 border-indigo-200">
            <TrendingUp className="mr-1 h-3.5 w-3.5" /> All Submitted
          </Badge>
        </div>
      </div>

      {/* Progress + Streak */}
      <div className="grid gap-6 md:grid-cols-3">
        <Card className="rounded-2xl border-0 shadow-sm md:col-span-1">
          <CardContent className="flex flex-col items-center justify-center py-8">
            <ProgressRing percentage={87} />
            <div className="mt-4 flex items-center gap-2 rounded-full bg-orange-50 px-4 py-1.5">
              <Flame className="h-4 w-4 text-orange-500" />
              <span className="text-sm font-semibold text-orange-700">
                7-day streak 🔥
              </span>
            </div>
            <p className="mt-3 text-sm text-gray-500">
              Keep it up — you&apos;re doing great!
            </p>
          </CardContent>
        </Card>

        {/* Subject Radar Chart */}
        <Card className="rounded-2xl border-0 shadow-sm md:col-span-2">
          <CardHeader className="pb-2">
            <CardTitle className="text-lg font-semibold text-gray-900">
              Subject Performance
            </CardTitle>
          </CardHeader>
          <CardContent className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <RadarChart data={radarData} outerRadius="70%">
                <PolarGrid stroke="#e0e7ff" />
                <PolarAngleAxis
                  dataKey="subject"
                  tick={{ fill: "#6b7280", fontSize: 12 }}
                />
                <PolarRadiusAxis
                  angle={30}
                  domain={[0, 100]}
                  tick={{ fill: "#9ca3af", fontSize: 10 }}
                />
                <Radar
                  name="Score"
                  dataKey="score"
                  stroke="#6366f1"
                  fill="#6366f1"
                  fillOpacity={0.2}
                  strokeWidth={2}
                />
              </RadarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      {/* Upcoming Assignments */}
      <section>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-gray-900">
            Upcoming &amp; Due Today
          </h2>
          <Link
            href="/student/assignments"
            className="flex items-center gap-1 text-sm font-medium text-indigo-600 hover:text-indigo-700"
          >
            View all <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
        <div className="flex gap-4 overflow-x-auto pb-2 -mx-4 px-4 sm:mx-0 sm:px-0">
          {upcomingAssignments.map((a) => (
            <Card
              key={a.id}
              className="min-w-[260px] flex-shrink-0 rounded-2xl border-0 shadow-sm"
            >
              <CardContent className="p-5">
                <div className="flex items-start gap-3">
                  <div
                    className={`mt-0.5 h-3 w-3 rounded-full ${a.color}`}
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-medium text-gray-400">
                      {a.subject}
                    </p>
                    <h3 className="mt-0.5 text-sm font-semibold text-gray-900 truncate">
                      {a.title}
                    </h3>
                    <div className="mt-2 flex items-center gap-2">
                      <Clock className="h-3.5 w-3.5 text-gray-400" />
                      <span className="text-xs text-gray-500">{a.due}</span>
                    </div>
                    <div className="mt-3 flex items-center justify-between">
                      <Badge
                        className={`rounded-full text-xs ${
                          a.status === "In Progress"
                            ? "bg-amber-50 text-amber-700 border-amber-200"
                            : "bg-gray-50 text-gray-600 border-gray-200"
                        }`}
                      >
                        {a.status}
                      </Badge>
                      <Button
                        size="sm"
                        className="h-7 rounded-lg bg-indigo-600 px-3 text-xs text-white hover:bg-indigo-700"
                      >
                        Start Now
                      </Button>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      {/* Recent Results + Today's Schedule */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Recent Results */}
        <Card className="rounded-2xl border-0 shadow-sm">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-lg font-semibold text-gray-900">
              <Star className="h-5 w-5 text-amber-400" /> Recent Results
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {recentResults.map((r, i) => (
              <div
                key={i}
                className="flex items-center justify-between rounded-xl bg-gray-50 px-4 py-3"
              >
                <div className="flex items-center gap-3">
                  <div
                    className={`h-2.5 w-2.5 rounded-full ${r.color}`}
                  />
                  <div>
                    <p className="text-sm font-medium text-gray-900">
                      {r.title}
                    </p>
                    <p className="text-xs text-gray-400">{r.subject}</p>
                  </div>
                </div>
                <span
                  className={`text-sm font-bold ${
                    r.score / r.total >= 0.9
                      ? "text-emerald-600"
                      : r.score / r.total >= 0.7
                        ? "text-indigo-600"
                        : "text-amber-600"
                  }`}
                >
                  {r.score}/{r.total}
                </span>
              </div>
            ))}
          </CardContent>
        </Card>

        {/* Today's Schedule */}
        <Card className="rounded-2xl border-0 shadow-sm">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-lg font-semibold text-gray-900">
              <Calendar className="h-5 w-5 text-indigo-500" /> Today&apos;s
              Schedule
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {todaySchedule.map((s, i) => (
              <div
                key={i}
                className={`flex items-center gap-4 rounded-xl px-4 py-3 transition-colors ${
                  s.current
                    ? "bg-indigo-50 ring-1 ring-indigo-200"
                    : "bg-gray-50"
                }`}
              >
                <span
                  className={`text-xs font-mono font-semibold ${
                    s.current ? "text-indigo-600" : "text-gray-400"
                  }`}
                >
                  {s.time}
                </span>
                <div className="flex-1 min-w-0">
                  <p
                    className={`text-sm font-medium ${
                      s.current ? "text-indigo-900" : "text-gray-900"
                    }`}
                  >
                    {s.subject}
                    {s.current && (
                      <span className="ml-2 inline-block rounded-full bg-indigo-600 px-2 py-0.5 text-[10px] text-white">
                        NOW
                      </span>
                    )}
                  </p>
                  {s.teacher && (
                    <p className="text-xs text-gray-400">
                      {s.teacher} · {s.room}
                    </p>
                  )}
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      {/* Quick Navigation */}
      <section>
        <h2 className="mb-4 text-lg font-semibold text-gray-900">
          Quick Access
        </h2>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
          {quickNavItems.map((item) => (
            <Link key={item.href} href={item.href}>
              <Card className="group rounded-2xl border-0 shadow-sm transition-shadow hover:shadow-md cursor-pointer">
                <CardContent className="flex flex-col items-center gap-3 py-6">
                  <div
                    className={`flex h-12 w-12 items-center justify-center rounded-xl ${item.color} transition-transform group-hover:scale-110`}
                  >
                    <item.icon className="h-6 w-6" />
                  </div>
                  <span className="text-sm font-medium text-gray-700">
                    {item.label}
                  </span>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
