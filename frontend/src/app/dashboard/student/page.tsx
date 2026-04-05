"use client";

import { StatCard } from "@/components/dashboard/stat-card";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { BookOpen, ClipboardCheck, GraduationCap, Calendar } from "lucide-react";

export default function StudentDashboard() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Student Dashboard</h1>
        <p className="text-muted-foreground">Welcome back! Here&apos;s your academic overview.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard title="GPA" value="3.75" icon={GraduationCap} trend={{ value: 0.15, label: "from last semester" }} />
        <StatCard title="Attendance" value="96%" icon={ClipboardCheck} description="This semester" />
        <StatCard title="Enrolled Courses" value={6} icon={BookOpen} description="Spring 2026" />
        <StatCard title="Upcoming Exams" value={3} icon={Calendar} description="Next 2 weeks" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">My Courses</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {[
                { name: "Mathematics 201", teacher: "Dr. Smith", grade: "A", room: "201" },
                { name: "Physics Advanced", teacher: "Prof. Johnson", grade: "B+", room: "Lab 3" },
                { name: "English Literature", teacher: "Ms. Davis", grade: "A-", room: "105" },
                { name: "Computer Science", teacher: "Mr. Wilson", grade: "A", room: "CS Lab" },
              ].map((course) => (
                <div key={course.name} className="flex items-center justify-between p-3 rounded-lg border">
                  <div>
                    <p className="text-sm font-medium">{course.name}</p>
                    <p className="text-xs text-muted-foreground">{course.teacher} • {course.room}</p>
                  </div>
                  <Badge variant="secondary">{course.grade}</Badge>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Upcoming Schedule</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {[
                { time: "8:00 AM", name: "Mathematics 201", type: "Lecture" },
                { time: "10:00 AM", name: "Physics Lab", type: "Lab" },
                { time: "1:00 PM", name: "English Literature", type: "Lecture" },
                { time: "3:00 PM", name: "CS Project Work", type: "Workshop" },
              ].map((item) => (
                <div key={item.time} className="flex items-center gap-4 p-3 rounded-lg border">
                  <span className="text-sm font-mono text-muted-foreground w-20">{item.time}</span>
                  <div>
                    <p className="text-sm font-medium">{item.name}</p>
                    <p className="text-xs text-muted-foreground">{item.type}</p>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
