"use client";

import React from "react";
import Link from "next/link";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Clock, MapPin, User } from "lucide-react";

const classes = [
  {
    id: "math-101",
    subject: "Mathematics",
    teacher: "Mr. Johnson",
    schedule: "Mon, Wed, Fri · 8:00 AM",
    room: "Room 204",
    color: "bg-blue-500",
    lightColor: "bg-blue-50",
    textColor: "text-blue-700",
    progress: 72,
    grade: "A-",
  },
  {
    id: "eng-201",
    subject: "English Literature",
    teacher: "Ms. Davis",
    schedule: "Tue, Thu · 9:15 AM",
    room: "Room 112",
    color: "bg-violet-500",
    lightColor: "bg-violet-50",
    textColor: "text-violet-700",
    progress: 85,
    grade: "A",
  },
  {
    id: "bio-101",
    subject: "Biology",
    teacher: "Dr. Smith",
    schedule: "Mon, Wed · 10:30 AM",
    room: "Lab 3",
    color: "bg-emerald-500",
    lightColor: "bg-emerald-50",
    textColor: "text-emerald-700",
    progress: 68,
    grade: "B+",
  },
  {
    id: "hist-301",
    subject: "World History",
    teacher: "Mrs. Lee",
    schedule: "Tue, Thu · 1:00 PM",
    room: "Room 308",
    color: "bg-amber-500",
    lightColor: "bg-amber-50",
    textColor: "text-amber-700",
    progress: 79,
    grade: "B+",
  },
  {
    id: "art-101",
    subject: "Art Studio",
    teacher: "Ms. Chen",
    schedule: "Mon, Wed, Fri · 2:15 PM",
    room: "Art Room",
    color: "bg-pink-500",
    lightColor: "bg-pink-50",
    textColor: "text-pink-700",
    progress: 95,
    grade: "A+",
  },
  {
    id: "pe-101",
    subject: "Physical Education",
    teacher: "Coach Williams",
    schedule: "Tue, Thu · 2:15 PM",
    room: "Gymnasium",
    color: "bg-orange-500",
    lightColor: "bg-orange-50",
    textColor: "text-orange-700",
    progress: 90,
    grade: "A",
  },
];

export default function StudentClassesPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">My Classes</h1>
        <p className="mt-1 text-gray-500">
          Your enrolled courses this semester
        </p>
      </div>

      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {classes.map((cls) => (
          <Link key={cls.id} href={`/student/classes/${cls.id}`}>
            <Card className="group rounded-2xl border-0 shadow-sm transition-all hover:shadow-md cursor-pointer">
              {/* Subject color bar */}
              <div className={`h-2 rounded-t-2xl ${cls.color}`} />
              <CardHeader className="pb-2">
                <div className="flex items-start justify-between">
                  <CardTitle className="text-base font-semibold text-gray-900">
                    {cls.subject}
                  </CardTitle>
                  <Badge
                    className={`rounded-full ${cls.lightColor} ${cls.textColor} border-0 text-xs font-bold`}
                  >
                    {cls.grade}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="space-y-1.5 text-sm text-gray-500">
                  <div className="flex items-center gap-2">
                    <User className="h-3.5 w-3.5" />
                    <span>{cls.teacher}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Clock className="h-3.5 w-3.5" />
                    <span>{cls.schedule}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <MapPin className="h-3.5 w-3.5" />
                    <span>{cls.room}</span>
                  </div>
                </div>

                {/* Progress bar */}
                <div>
                  <div className="mb-1 flex items-center justify-between text-xs">
                    <span className="text-gray-400">Course progress</span>
                    <span className="font-semibold text-gray-700">
                      {cls.progress}%
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-gray-100">
                    <div
                      className={`h-full rounded-full ${cls.color} transition-all duration-500`}
                      style={{ width: `${cls.progress}%` }}
                    />
                  </div>
                </div>
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>
    </div>
  );
}
