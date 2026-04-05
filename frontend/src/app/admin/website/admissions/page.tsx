"use client";

import { useState } from "react";
import {
  GraduationCap, Search, Filter, Eye, CheckCircle, XCircle,
  Clock, AlertCircle, User, Phone, Mail, Download, ChevronDown, MoreHorizontal
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";

type Status = "submitted" | "under_review" | "short_listed" | "enrolled" | "rejected";

interface Application {
  id: string;
  app_number: string;
  name: string;
  grade: string;
  dob: string;
  gender: string;
  phone: string;
  email: string;
  guardian: string;
  guardian_phone: string;
  current_school: string;
  message: string;
  status: Status;
  date: string;
}

const applications: Application[] = [
  { id: "1", app_number: "APP-2024-001", name: "Ali Hassan Khan", grade: "Grade 9", dob: "2009-05-15", gender: "Male", phone: "+92 300 1111111", email: "ali@example.com", guardian: "Hassan Khan", guardian_phone: "+92 300 2222222", current_school: "Beacon House", message: "Looking for better academics", status: "submitted", date: "2024-03-19" },
  { id: "2", app_number: "APP-2024-002", name: "Sara Ahmed", grade: "Grade 6", dob: "2012-02-20", gender: "Female", phone: "+92 300 3333333", email: "sara@example.com", guardian: "Ahmed Ali", guardian_phone: "+92 300 4444444", current_school: "City School", message: "Recommended by a parent", status: "under_review", date: "2024-03-18" },
  { id: "3", app_number: "APP-2024-003", name: "Usman Raza", grade: "Grade 1", dob: "2018-08-10", gender: "Male", phone: "+92 300 5555555", email: "usman@example.com", guardian: "Raza Khan", guardian_phone: "+92 300 6666666", current_school: "N/A", message: "First time admission", status: "short_listed", date: "2024-03-17" },
  { id: "4", app_number: "APP-2024-004", name: "Fatima Malik", grade: "Grade 11", dob: "2007-11-25", gender: "Female", phone: "+92 300 7777777", email: "fatima@example.com", guardian: "Malik Tariq", guardian_phone: "+92 300 8888888", current_school: "Grammar School", message: "Wants O-Level track", status: "enrolled", date: "2024-03-16" },
  { id: "5", app_number: "APP-2024-005", name: "Bilal Hussain", grade: "Grade 4", dob: "2015-03-05", gender: "Male", phone: "+92 300 9999999", email: "bilal@example.com", guardian: "Hussain Ali", guardian_phone: "+92 300 0000000", current_school: "FG School", message: "Transfer student", status: "rejected", date: "2024-03-15" },
  { id: "6", app_number: "APP-2024-006", name: "Aisha Noor", grade: "Grade 7", dob: "2011-07-18", gender: "Female", phone: "+92 321 1111111", email: "aisha@example.com", guardian: "Noor Ahmad", guardian_phone: "+92 321 2222222", current_school: "St. Mary's", message: "Seeking scholarship", status: "submitted", date: "2024-03-14" },
];

const statusConfig: Record<Status, { label: string; color: string; bg: string; icon: any }> = {
  submitted: { label: "Submitted", color: "text-blue-700", bg: "bg-blue-50", icon: Clock },
  under_review: { label: "Under Review", color: "text-yellow-700", bg: "bg-yellow-50", icon: AlertCircle },
  short_listed: { label: "Shortlisted", color: "text-purple-700", bg: "bg-purple-50", icon: CheckCircle },
  enrolled: { label: "Enrolled", color: "text-green-700", bg: "bg-green-50", icon: CheckCircle },
  rejected: { label: "Rejected", color: "text-red-700", bg: "bg-red-50", icon: XCircle },
};

export default function WebsiteAdmissionsAdmin() {
  const [search, setSearch] = useState("");
  const [filterStatus, setFilterStatus] = useState("all");
  const [filterGrade, setFilterGrade] = useState("all");
  const [selectedApp, setSelectedApp] = useState<Application | null>(null);
  const [updatingStatus, setUpdatingStatus] = useState<Status | "">("");
  const [rejectionReason, setRejectionReason] = useState("");
  const [apps, setApps] = useState(applications);

  const filtered = apps.filter((a) => {
    const matchSearch =
      a.name.toLowerCase().includes(search.toLowerCase()) ||
      a.app_number.toLowerCase().includes(search.toLowerCase());
    const matchStatus = filterStatus === "all" || a.status === filterStatus;
    const matchGrade = filterGrade === "all" || a.grade === filterGrade;
    return matchSearch && matchStatus && matchGrade;
  });

  const updateStatus = (id: string, status: Status) => {
    setApps(prev => prev.map(a => a.id === id ? { ...a, status } : a));
    setSelectedApp(prev => prev ? { ...prev, status } : null);
  };

  const statusCounts = {
    all: apps.length,
    submitted: apps.filter(a => a.status === "submitted").length,
    under_review: apps.filter(a => a.status === "under_review").length,
    short_listed: apps.filter(a => a.status === "short_listed").length,
    enrolled: apps.filter(a => a.status === "enrolled").length,
    rejected: apps.filter(a => a.status === "rejected").length,
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Admissions Manager</h1>
          <p className="text-gray-500 text-sm mt-0.5">Review and manage student admission applications</p>
        </div>
        <Button size="sm" variant="outline" className="gap-2">
          <Download className="h-4 w-4" /> Export CSV
        </Button>
      </div>

      {/* Status Summary */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
        {(Object.entries(statusCounts) as [string, number][]).map(([key, count]) => {
          const cfg = key === "all" ? null : statusConfig[key as Status];
          return (
            <button
              key={key}
              onClick={() => setFilterStatus(key)}
              className={`p-3 rounded-lg border text-center transition-all ${
                filterStatus === key ? "border-blue-500 bg-blue-50" : "border-gray-200 bg-white hover:bg-gray-50"
              }`}
            >
              <div className="text-xl font-bold text-gray-900">{count}</div>
              <div className="text-xs text-gray-500 capitalize">{key === "all" ? "Total" : cfg?.label || key}</div>
            </button>
          );
        })}
      </div>

      <div className={`grid gap-6 ${selectedApp ? "lg:grid-cols-2" : "grid-cols-1"}`}>
        {/* Applications Table */}
        <div className="space-y-4">
          {/* Filters */}
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
              <Input placeholder="Search by name or app number..." value={search} onChange={e => setSearch(e.target.value)} className="pl-9" />
            </div>
            <Select value={filterGrade} onValueChange={setFilterGrade}>
              <SelectTrigger className="w-40">
                <SelectValue placeholder="All Grades" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Grades</SelectItem>
                {["Grade 1", "Grade 4", "Grade 6", "Grade 7", "Grade 9", "Grade 11"].map(g => (
                  <SelectItem key={g} value={g}>{g}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <Card>
            <CardContent className="p-0">
              <div className="divide-y">
                {filtered.length === 0 ? (
                  <div className="py-12 text-center text-gray-500 text-sm">No applications found</div>
                ) : filtered.map((app) => {
                  const cfg = statusConfig[app.status];
                  return (
                    <div
                      key={app.id}
                      className={`px-4 py-3.5 cursor-pointer hover:bg-gray-50 transition-colors ${selectedApp?.id === app.id ? "bg-blue-50 border-l-2 border-blue-500" : ""}`}
                      onClick={() => setSelectedApp(app)}
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="h-9 w-9 bg-gray-100 rounded-full flex items-center justify-center flex-shrink-0">
                            <User className="h-4 w-4 text-gray-400" />
                          </div>
                          <div className="min-w-0">
                            <div className="font-medium text-gray-900 text-sm truncate">{app.name}</div>
                            <div className="text-xs text-gray-500 flex items-center gap-2">
                              <span>{app.app_number}</span>
                              <span>·</span>
                              <span>{app.grade}</span>
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 flex-shrink-0">
                          <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${cfg.bg} ${cfg.color}`}>
                            {cfg.label}
                          </span>
                          <span className="text-xs text-gray-400">{app.date}</span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Application Detail */}
        {selectedApp && (
          <div>
            <Card>
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-base">Application Detail</CardTitle>
                  <button onClick={() => setSelectedApp(null)} className="text-gray-400 hover:text-gray-600 text-xs">✕</button>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                {/* Student Info */}
                <div className="bg-gray-50 rounded-lg p-4">
                  <h4 className="font-semibold text-gray-900 mb-3 text-sm">Student Information</h4>
                  <div className="grid grid-cols-2 gap-y-2 text-sm">
                    <div><span className="text-gray-500">Name:</span> <span className="font-medium">{selectedApp.name}</span></div>
                    <div><span className="text-gray-500">Grade:</span> <span className="font-medium">{selectedApp.grade}</span></div>
                    <div><span className="text-gray-500">DOB:</span> <span className="font-medium">{selectedApp.dob}</span></div>
                    <div><span className="text-gray-500">Gender:</span> <span className="font-medium">{selectedApp.gender}</span></div>
                    <div><span className="text-gray-500">Phone:</span> <span className="font-medium">{selectedApp.phone}</span></div>
                    <div><span className="text-gray-500">Email:</span> <span className="font-medium text-xs">{selectedApp.email}</span></div>
                  </div>
                </div>

                <div className="bg-gray-50 rounded-lg p-4">
                  <h4 className="font-semibold text-gray-900 mb-3 text-sm">Guardian Information</h4>
                  <div className="grid grid-cols-2 gap-y-2 text-sm">
                    <div><span className="text-gray-500">Name:</span> <span className="font-medium">{selectedApp.guardian}</span></div>
                    <div><span className="text-gray-500">Phone:</span> <span className="font-medium">{selectedApp.guardian_phone}</span></div>
                    <div className="col-span-2"><span className="text-gray-500">Previous School:</span> <span className="font-medium">{selectedApp.current_school}</span></div>
                  </div>
                </div>

                {selectedApp.message && (
                  <div>
                    <Label className="text-xs text-gray-500">Message from Parent</Label>
                    <p className="text-sm text-gray-700 mt-1 bg-gray-50 rounded p-3">{selectedApp.message}</p>
                  </div>
                )}

                {/* Current Status */}
                <div>
                  <Label className="text-sm font-medium">Current Status</Label>
                  <div className={`mt-1.5 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-medium ${statusConfig[selectedApp.status].bg} ${statusConfig[selectedApp.status].color}`}>
                    {selectedApp.status === "enrolled" ? <CheckCircle className="h-4 w-4" /> : <Clock className="h-4 w-4" />}
                    {statusConfig[selectedApp.status].label}
                  </div>
                </div>

                {/* Update Status */}
                <div className="border-t pt-4">
                  <Label className="text-sm font-medium mb-2 block">Update Status</Label>
                  <div className="grid grid-cols-2 gap-2">
                    {(["under_review", "short_listed", "enrolled", "rejected"] as Status[]).map(status => (
                      <Button
                        key={status}
                        size="sm"
                        variant={selectedApp.status === status ? "default" : "outline"}
                        className={`text-xs h-8 ${selectedApp.status === status ? "opacity-60" : ""}`}
                        onClick={() => updateStatus(selectedApp.id, status)}
                        disabled={selectedApp.status === status}
                      >
                        {statusConfig[status].label}
                      </Button>
                    ))}
                  </div>
                </div>

                {selectedApp.status === "rejected" && (
                  <div>
                    <Label className="text-sm">Rejection Reason (optional)</Label>
                    <Textarea
                      value={rejectionReason}
                      onChange={e => setRejectionReason(e.target.value)}
                      placeholder="Reason for rejection..."
                      rows={2}
                      className="mt-1 text-sm"
                    />
                  </div>
                )}

                {/* Actions */}
                <div className="flex gap-2 pt-2">
                  <Button variant="outline" size="sm" className="flex-1 gap-1">
                    <Mail className="h-3.5 w-3.5" /> Email
                  </Button>
                  <Button variant="outline" size="sm" className="flex-1 gap-1">
                    <Phone className="h-3.5 w-3.5" /> Call
                  </Button>
                  <Button variant="outline" size="sm" className="gap-1">
                    <Download className="h-3.5 w-3.5" /> PDF
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>
        )}
      </div>
    </div>
  );
}
