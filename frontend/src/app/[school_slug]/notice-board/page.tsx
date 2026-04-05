"use client";

import { useState } from "react";
import { useParams } from "next/navigation";
import { Bell, Pin, AlertCircle, Info, Calendar, Tag, Download, ChevronRight } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

type NoticeCategory = "all" | "general" | "academic" | "exam" | "holiday" | "urgent" | "fee";

const notices = [
  {
    id: "1",
    title: "Board Exam Schedule – Grade 9 & 10",
    content: "Board examinations for Grade 9 and Grade 10 will commence from April 15, 2024. Students are advised to complete their preparation accordingly. Admit cards will be distributed by April 5, 2024.",
    category: "exam",
    date: "March 18, 2024",
    pinned: true,
    urgent: false,
    attachment: null,
  },
  {
    id: "2",
    title: "URGENT: School Closed on March 23 – Public Holiday",
    content: "The school will remain CLOSED on Saturday, March 23, 2024, due to a public holiday. All scheduled classes and activities for that day are cancelled.",
    category: "holiday",
    date: "March 17, 2024",
    pinned: true,
    urgent: true,
    attachment: null,
  },
  {
    id: "3",
    title: "Fee Submission Deadline – March 31",
    content: "Kindly note that the monthly fee for March 2024 must be submitted by March 31, 2024. A late fee surcharge of Rs. 200 will be charged after the due date.",
    category: "fee",
    date: "March 15, 2024",
    pinned: false,
    urgent: false,
    attachment: "fee_schedule_march.pdf",
  },
  {
    id: "4",
    title: "Class Test Schedule – Grades 6-8 (April Week 1)",
    content: "Class tests for Grades 6, 7, and 8 will be held in the first week of April 2024. Subject teachers will provide detailed schedules. Students are required to attend and prepare thoroughly.",
    category: "exam",
    date: "March 14, 2024",
    pinned: false,
    urgent: false,
    attachment: null,
  },
  {
    id: "5",
    title: "Sports Day Registration Open",
    content: "Registration for the Annual Sports Day 2024 is now open. Students interested in participating in track, field, or team sports should register with their class teacher by March 25, 2024.",
    category: "general",
    date: "March 12, 2024",
    pinned: false,
    urgent: false,
    attachment: null,
  },
  {
    id: "6",
    title: "Parent-Teacher Meeting – Grade 5 & 6",
    content: "A Parent-Teacher Meeting for Grade 5 and Grade 6 is scheduled for March 28, 2024 from 9:00 AM to 12:00 PM. Parents are requested to collect their meeting tokens from the school office.",
    category: "academic",
    date: "March 10, 2024",
    pinned: false,
    urgent: false,
    attachment: null,
  },
  {
    id: "7",
    title: "Revised Academic Calendar 2024",
    content: "The revised academic calendar for the remaining session has been uploaded. Key dates include mid-term exams in April, final exams in June, and summer break from July 1 to August 15.",
    category: "academic",
    date: "March 5, 2024",
    pinned: false,
    urgent: false,
    attachment: "academic_calendar_2024.pdf",
  },
  {
    id: "8",
    title: "Scholarship Applications Now Open",
    content: "Applications for need-based and merit-based scholarships for the 2024-25 academic year are now being accepted. Eligible students can collect application forms from the school office.",
    category: "general",
    date: "March 1, 2024",
    pinned: false,
    urgent: false,
    attachment: null,
  },
];

const categoryConfig: Record<string, { label: string; color: string; bg: string; icon: any }> = {
  general: { label: "General", color: "text-blue-700", bg: "bg-blue-50 border-blue-200", icon: Info },
  academic: { label: "Academic", color: "text-purple-700", bg: "bg-purple-50 border-purple-200", icon: Calendar },
  exam: { label: "Exam", color: "text-orange-700", bg: "bg-orange-50 border-orange-200", icon: Tag },
  holiday: { label: "Holiday", color: "text-green-700", bg: "bg-green-50 border-green-200", icon: Calendar },
  urgent: { label: "Urgent", color: "text-red-700", bg: "bg-red-50 border-red-200", icon: AlertCircle },
  fee: { label: "Fee", color: "text-yellow-700", bg: "bg-yellow-50 border-yellow-200", icon: Tag },
};

const categories: { value: NoticeCategory; label: string }[] = [
  { value: "all", label: "All Notices" },
  { value: "urgent", label: "Urgent" },
  { value: "exam", label: "Exams" },
  { value: "academic", label: "Academic" },
  { value: "fee", label: "Fee" },
  { value: "holiday", label: "Holidays" },
  { value: "general", label: "General" },
];

export default function NoticeBoardPage() {
  const [activeCategory, setActiveCategory] = useState<NoticeCategory>("all");
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const filtered = notices.filter((n) => {
    if (activeCategory === "all") return true;
    if (activeCategory === "urgent") return n.urgent;
    return n.category === activeCategory;
  });

  const pinned = filtered.filter((n) => n.pinned);
  const regular = filtered.filter((n) => !n.pinned);

  const NoticeCard = ({ notice }: { notice: typeof notices[0] }) => {
    const config = notice.urgent ? categoryConfig.urgent : categoryConfig[notice.category] || categoryConfig.general;
    const CatIcon = config.icon;
    const isExpanded = expandedId === notice.id;

    return (
      <div
        className={`border-2 rounded-xl overflow-hidden transition-shadow hover:shadow-md ${config.bg} ${
          notice.urgent ? "border-red-300" : ""
        } ${notice.pinned ? "border-l-4" : ""}`}
        style={notice.pinned ? { borderLeftColor: "#2563eb" } : {}}
      >
        <div className="p-5">
          <div className="flex items-start gap-3">
            <div className={`flex-shrink-0 mt-0.5 ${config.color}`}>
              {notice.pinned ? <Pin className="h-4 w-4" /> : <CatIcon className="h-4 w-4" />}
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex flex-wrap items-center gap-2 mb-1.5">
                {notice.urgent && (
                  <span className="text-xs font-bold text-red-600 bg-red-100 px-2 py-0.5 rounded-full uppercase tracking-wide">
                    Urgent
                  </span>
                )}
                {notice.pinned && (
                  <span className="text-xs font-medium text-blue-600 bg-blue-100 px-2 py-0.5 rounded-full">
                    Pinned
                  </span>
                )}
                <span className={`text-xs font-medium px-2 py-0.5 rounded-full bg-white border ${config.color}`}>
                  {categoryConfig[notice.category]?.label || "General"}
                </span>
                <span className="text-xs text-gray-400 ml-auto">{notice.date}</span>
              </div>
              <h3 className="font-semibold text-gray-900 text-base leading-snug mb-2">{notice.title}</h3>
              <p className={`text-gray-600 text-sm leading-relaxed ${!isExpanded ? "line-clamp-2" : ""}`}>
                {notice.content}
              </p>
              <div className="flex items-center gap-3 mt-3">
                <button
                  onClick={() => setExpandedId(isExpanded ? null : notice.id)}
                  className={`text-xs font-medium flex items-center gap-1 ${config.color} hover:underline`}
                >
                  {isExpanded ? "Show Less" : "Read More"}
                  <ChevronRight className={`h-3 w-3 transition-transform ${isExpanded ? "rotate-90" : ""}`} />
                </button>
                {notice.attachment && (
                  <button className="text-xs text-gray-500 hover:text-gray-700 flex items-center gap-1">
                    <Download className="h-3 w-3" />
                    Download Attachment
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Hero */}
      <section className="bg-gradient-to-br from-amber-600 to-orange-700 text-white py-16">
        <div className="container mx-auto px-4 text-center">
          <Bell className="h-12 w-12 mx-auto mb-4 opacity-80" />
          <h1 className="text-4xl font-bold mb-3">Notice Board</h1>
          <p className="text-amber-100 text-lg max-w-xl mx-auto">
            Important announcements, circulars, and updates from school administration
          </p>
        </div>
      </section>

      <section className="py-10">
        <div className="container mx-auto px-4 max-w-3xl">
          {/* Category Filter */}
          <div className="flex flex-wrap gap-2 mb-8 justify-center">
            {categories.map((cat) => (
              <button
                key={cat.value}
                onClick={() => setActiveCategory(cat.value)}
                className={`px-4 py-1.5 rounded-full text-sm font-medium transition-colors ${
                  activeCategory === cat.value
                    ? "bg-amber-600 text-white shadow-sm"
                    : "bg-white text-gray-600 border hover:bg-gray-50"
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>

          {filtered.length === 0 ? (
            <div className="text-center py-16 text-gray-500">
              <Bell className="h-12 w-12 mx-auto mb-3 opacity-40" />
              <p>No notices found</p>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Pinned */}
              {pinned.length > 0 && (
                <div>
                  <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wide mb-3 flex items-center gap-2">
                    <Pin className="h-4 w-4" /> Pinned Notices
                  </h2>
                  <div className="space-y-3">
                    {pinned.map((notice) => (
                      <NoticeCard key={notice.id} notice={notice} />
                    ))}
                  </div>
                </div>
              )}

              {/* Regular */}
              {regular.length > 0 && (
                <div>
                  {pinned.length > 0 && (
                    <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wide mb-3 mt-6">
                      All Notices
                    </h2>
                  )}
                  <div className="space-y-3">
                    {regular.map((notice) => (
                      <NoticeCard key={notice.id} notice={notice} />
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
