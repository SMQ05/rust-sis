"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Globe, Eye, FileText, GraduationCap, Newspaper, Images, Bell,
  Palette, Users, CheckCircle, AlertCircle, TrendingUp, Settings,
  ArrowRight, ExternalLink, Package, BarChart3
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

export default function WebsiteAdminDashboard() {
  const [isLive] = useState(true);
  const schoolSlug = "demo-school";

  const stats = [
    { label: "Total Page Views", value: "2,847", change: "+12%", icon: Eye, color: "text-blue-600", bg: "bg-blue-50" },
    { label: "Applications Received", value: "45", change: "+8", icon: GraduationCap, color: "text-green-600", bg: "bg-green-50" },
    { label: "Published Pages", value: "8", change: "of 10", icon: FileText, color: "text-purple-600", bg: "bg-purple-50" },
    { label: "Gallery Photos", value: "64", change: "active", icon: Images, color: "text-orange-600", bg: "bg-orange-50" },
  ];

  const quickActions = [
    { label: "Manage Pages", desc: "Edit page content & sections", href: "/admin/website/pages", icon: FileText, color: "bg-blue-600" },
    { label: "Admissions", desc: "Review & manage applications", href: "/admin/website/admissions", icon: GraduationCap, color: "bg-green-600" },
    { label: "News & Events", desc: "Publish news and events", href: "/admin/website/news", icon: Newspaper, color: "bg-purple-600" },
    { label: "Gallery", desc: "Upload and manage photos", href: "/admin/website/gallery", icon: Images, color: "bg-orange-600" },
    { label: "Notice Board", desc: "Post announcements", href: "/admin/website/notices", icon: Bell, color: "bg-red-500" },
    { label: "Theme Settings", desc: "Customize look & feel", href: "/admin/website/theme", icon: Palette, color: "bg-teal-600" },
  ];

  const recentApplications = [
    { name: "Ali Hassan", grade: "Grade 9", status: "submitted", date: "Mar 19" },
    { name: "Sara Ahmed", grade: "Grade 6", status: "under_review", date: "Mar 18" },
    { name: "Usman Khan", grade: "Grade 1", status: "short_listed", date: "Mar 17" },
    { name: "Fatima Malik", grade: "Grade 11", status: "enrolled", date: "Mar 16" },
    { name: "Bilal Raza", grade: "Grade 4", status: "rejected", date: "Mar 15" },
  ];

  const statusBadge = (status: string) => {
    const map: Record<string, { label: string; class: string }> = {
      submitted: { label: "Submitted", class: "bg-blue-100 text-blue-700" },
      under_review: { label: "Under Review", class: "bg-yellow-100 text-yellow-700" },
      short_listed: { label: "Shortlisted", class: "bg-purple-100 text-purple-700" },
      enrolled: { label: "Enrolled", class: "bg-green-100 text-green-700" },
      rejected: { label: "Rejected", class: "bg-red-100 text-red-700" },
    };
    const cfg = map[status] || { label: status, class: "bg-gray-100 text-gray-700" };
    return (
      <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${cfg.class}`}>
        {cfg.label}
      </span>
    );
  };

  const pageStatus = [
    { slug: "home", title: "Home Page", published: true },
    { slug: "about", title: "About Us", published: true },
    { slug: "admissions", title: "Admissions", published: true },
    { slug: "faculty", title: "Faculty & Staff", published: true },
    { slug: "news", title: "News", published: true },
    { slug: "events", title: "Events", published: true },
    { slug: "gallery", title: "Gallery", published: true },
    { slug: "contact", title: "Contact", published: true },
    { slug: "fee-structure", title: "Fee Structure", published: false },
    { slug: "results", title: "Results", published: false },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Website Dashboard</h1>
          <p className="text-gray-500 text-sm mt-0.5">Manage your school's public website and admission portal</p>
        </div>
        <div className="flex items-center gap-3">
          <div className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium ${isLive ? "bg-green-100 text-green-700" : "bg-yellow-100 text-yellow-700"}`}>
            <span className={`h-2 w-2 rounded-full ${isLive ? "bg-green-500" : "bg-yellow-500"}`} />
            {isLive ? "Website Live" : "Offline / Draft"}
          </div>
          <a href={`/${schoolSlug}`} target="_blank" rel="noopener noreferrer">
            <Button size="sm" variant="outline" className="gap-2">
              <ExternalLink className="h-3.5 w-3.5" /> View Live Site
            </Button>
          </a>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map((stat) => (
          <Card key={stat.label}>
            <CardContent className="p-5">
              <div className="flex items-center justify-between mb-3">
                <div className={`h-10 w-10 rounded-lg ${stat.bg} flex items-center justify-center`}>
                  <stat.icon className={`h-5 w-5 ${stat.color}`} />
                </div>
                <span className="text-xs text-gray-400">{stat.change}</span>
              </div>
              <div className="text-2xl font-bold text-gray-900">{stat.value}</div>
              <div className="text-xs text-gray-500 mt-0.5">{stat.label}</div>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        {/* Quick Actions */}
        <div className="lg:col-span-2">
          <h2 className="text-base font-semibold text-gray-900 mb-4">Quick Actions</h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {quickActions.map((action) => (
              <Link key={action.href} href={action.href}>
                <div className="bg-white rounded-xl p-4 border hover:shadow-md hover:border-blue-200 transition-all cursor-pointer group">
                  <div className={`h-10 w-10 rounded-lg ${action.color} flex items-center justify-center mb-3`}>
                    <action.icon className="h-5 w-5 text-white" />
                  </div>
                  <h3 className="font-semibold text-gray-900 text-sm group-hover:text-blue-700">{action.label}</h3>
                  <p className="text-xs text-gray-500 mt-0.5">{action.desc}</p>
                  <ArrowRight className="h-3.5 w-3.5 text-gray-300 group-hover:text-blue-500 mt-2 transition-colors" />
                </div>
              </Link>
            ))}
          </div>
        </div>

        {/* Page Status */}
        <div>
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold text-gray-900">Page Status</h2>
            <Link href="/admin/website/pages">
              <span className="text-xs text-blue-600 hover:underline">Manage</span>
            </Link>
          </div>
          <Card>
            <CardContent className="p-0">
              <div className="divide-y">
                {pageStatus.map((page) => (
                  <div key={page.slug} className="flex items-center justify-between px-4 py-2.5">
                    <span className="text-sm text-gray-700">{page.title}</span>
                    {page.published ? (
                      <span className="flex items-center gap-1 text-xs text-green-600">
                        <CheckCircle className="h-3.5 w-3.5" /> Live
                      </span>
                    ) : (
                      <span className="flex items-center gap-1 text-xs text-gray-400">
                        <AlertCircle className="h-3.5 w-3.5" /> Draft
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Recent Applications */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-base font-semibold text-gray-900">Recent Applications</h2>
          <Link href="/admin/website/admissions">
            <span className="text-xs text-blue-600 hover:underline flex items-center gap-1">
              View All <ArrowRight className="h-3 w-3" />
            </span>
          </Link>
        </div>
        <Card>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b bg-gray-50">
                    <th className="text-left px-4 py-3 font-semibold text-gray-600 text-xs">Student Name</th>
                    <th className="text-left px-4 py-3 font-semibold text-gray-600 text-xs">Applying For</th>
                    <th className="text-left px-4 py-3 font-semibold text-gray-600 text-xs">Date</th>
                    <th className="text-left px-4 py-3 font-semibold text-gray-600 text-xs">Status</th>
                    <th className="text-right px-4 py-3 font-semibold text-gray-600 text-xs">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {recentApplications.map((app) => (
                    <tr key={app.name} className="hover:bg-gray-50">
                      <td className="px-4 py-3 font-medium text-gray-900">{app.name}</td>
                      <td className="px-4 py-3 text-gray-600">{app.grade}</td>
                      <td className="px-4 py-3 text-gray-500">{app.date}</td>
                      <td className="px-4 py-3">{statusBadge(app.status)}</td>
                      <td className="px-4 py-3 text-right">
                        <Link href="/admin/website/admissions">
                          <Button variant="ghost" size="sm" className="text-xs h-7">Review</Button>
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Addon Status */}
      <Card className="border-blue-100 bg-blue-50">
        <CardContent className="p-5">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 bg-blue-600 rounded-lg flex items-center justify-center">
                <Package className="h-5 w-5 text-white" />
              </div>
              <div>
                <h3 className="font-semibold text-gray-900">School Website Addon</h3>
                <p className="text-xs text-gray-600 mt-0.5">
                  Active until <strong>December 31, 2024</strong> · Custom domain enabled
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <div className="text-right">
                <div className="text-xs text-gray-500">Renewal</div>
                <div className="font-bold text-gray-900">PKR 20,000 / year</div>
                <div className="text-xs text-gray-400">or USD 100 / year</div>
              </div>
              <Link href="/admin/website/addon">
                <Button size="sm" className="bg-blue-600 hover:bg-blue-700">Manage</Button>
              </Link>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
