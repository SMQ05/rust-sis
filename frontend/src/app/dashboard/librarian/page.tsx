"use client";

import { StatCard } from "@/components/dashboard/stat-card";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Library,
  BookOpen,
  Users,
  AlertTriangle,
  BookCheck,
  Search,
  BarChart3,
} from "lucide-react";

const mockBooks = [
  { id: "1", title: "To Kill a Mockingbird", author: "Harper Lee", isbn: "978-0061120084", copies: 5, available: 2, category: "Fiction" },
  { id: "2", title: "Calculus Early Transcendentals", author: "James Stewart", isbn: "978-1285741550", copies: 8, available: 0, category: "Textbook" },
  { id: "3", title: "1984", author: "George Orwell", isbn: "978-0451524935", copies: 4, available: 3, category: "Fiction" },
  { id: "4", title: "Physics: Principles", author: "Serway", isbn: "978-1133104261", copies: 6, available: 1, category: "Textbook" },
  { id: "5", title: "The Great Gatsby", author: "F. Scott Fitzgerald", isbn: "978-0743273565", copies: 3, available: 3, category: "Fiction" },
];

const mockCheckouts = [
  { id: "1", student: "Ali Ahmed", book: "To Kill a Mockingbird", dueDate: "Mar 1", overdue: false },
  { id: "2", student: "Sara Khan", book: "Calculus Early Transcendentals", dueDate: "Feb 22", overdue: true },
  { id: "3", student: "Hassan Raza", book: "Physics: Principles", dueDate: "Mar 5", overdue: false },
  { id: "4", student: "Zainab Malik", book: "1984", dueDate: "Feb 20", overdue: true },
  { id: "5", student: "Omar Khan", book: "Calculus Early Transcendentals", dueDate: "Mar 10", overdue: false },
];

const mockPopular = [
  { title: "Calculus Early Transcendentals", checkouts: 45 },
  { title: "To Kill a Mockingbird", checkouts: 38 },
  { title: "1984", checkouts: 32 },
  { title: "Physics: Principles", checkouts: 28 },
  { title: "The Great Gatsby", checkouts: 25 },
];

export default function LibrarianDashboard() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Library Dashboard</h1>
        <p className="text-muted-foreground">Catalog management, checkouts, returns, and library analytics.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard title="Total Books" value={2450} icon={Library} description="In catalog" />
        <StatCard title="Checked Out" value={186} icon={BookOpen} description="Currently active" />
        <StatCard title="Overdue Returns" value={12} icon={AlertTriangle} description="Past due date" />
        <StatCard title="Active Members" value={890} icon={Users} description="This semester" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Catalog Overview */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Search size={18} />
              Catalog Overview
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {mockBooks.map((b) => (
                <div key={b.id} className="flex items-center justify-between p-3 rounded-lg border">
                  <div>
                    <p className="text-sm font-medium">{b.title}</p>
                    <p className="text-xs text-muted-foreground">{b.author} • {b.isbn}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant="outline">{b.category}</Badge>
                    <Badge variant={b.available > 0 ? "success" : "destructive"}>{b.available}/{b.copies} avail.</Badge>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Active Checkouts */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <BookCheck size={18} />
              Recent Checkouts
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {mockCheckouts.map((c) => (
                <div key={c.id} className="flex items-center justify-between p-3 rounded-lg border">
                  <div>
                    <p className="text-sm font-medium">{c.student}</p>
                    <p className="text-xs text-muted-foreground">{c.book}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-muted-foreground">Due: {c.dueDate}</span>
                    {c.overdue && <Badge variant="destructive">Overdue</Badge>}
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Popular Books */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <BarChart3 size={18} />
            Most Popular Books (This Semester)
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-2">
            {mockPopular.map((b, i) => (
              <div key={b.title} className="flex items-center gap-3">
                <span className="text-sm font-bold text-muted-foreground w-6">#{i + 1}</span>
                <div className="flex-1">
                  <div className="h-6 bg-slate-100 rounded-full overflow-hidden">
                    <div className="h-full bg-indigo-500 rounded-full" style={{ width: `${(b.checkouts / 50) * 100}%` }} />
                  </div>
                </div>
                <span className="text-sm w-40 truncate">{b.title}</span>
                <span className="text-sm font-medium w-16 text-right">{b.checkouts}</span>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
