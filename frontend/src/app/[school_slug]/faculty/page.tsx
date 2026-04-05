"use client";

import { useState } from "react";
import { useParams } from "next/navigation";
import { Users, Search, BookOpen, Mail, Phone } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";

const facultyData = [
  // Administration
  { id: "1", name: "Dr. Ahmed Khan", role: "Principal", department: "Administration", qualification: "PhD Education – Cambridge University", subjects: [], experience: "20 years", email: "principal@school.edu.pk" },
  { id: "2", name: "Prof. Sara Ali", role: "Vice Principal", department: "Administration", qualification: "M.Ed – University of Lahore", subjects: [], experience: "15 years", email: "vp@school.edu.pk" },
  { id: "3", name: "Mr. Usman Sheikh", role: "Head of Academics", department: "Administration", qualification: "MS Mathematics – LUMS", subjects: ["Mathematics"], experience: "12 years", email: "academics@school.edu.pk" },
  // Science Department
  { id: "4", name: "Ms. Fatima Mirza", role: "Senior Teacher", department: "Science", qualification: "MSc Physics – Quaid-e-Azam University", subjects: ["Physics", "Mathematics"], experience: "10 years", email: "f.mirza@school.edu.pk" },
  { id: "5", name: "Mr. Hassan Raza", role: "Senior Teacher", department: "Science", qualification: "MSc Chemistry – University of Punjab", subjects: ["Chemistry", "Biology"], experience: "8 years", email: "h.raza@school.edu.pk" },
  { id: "6", name: "Ms. Ayesha Tariq", role: "Teacher", department: "Science", qualification: "BSc Biology – PUCIT", subjects: ["Biology", "Lab Coordinator"], experience: "5 years", email: "a.tariq@school.edu.pk" },
  // Mathematics Department
  { id: "7", name: "Mr. Bilal Hussain", role: "Senior Teacher", department: "Mathematics", qualification: "MS Mathematics – COMSATS", subjects: ["Mathematics", "Statistics"], experience: "11 years", email: "b.hussain@school.edu.pk" },
  { id: "8", name: "Ms. Sana Malik", role: "Teacher", department: "Mathematics", qualification: "BSc Mathematics – UCP", subjects: ["Mathematics", "Computer Science"], experience: "6 years", email: "s.malik@school.edu.pk" },
  // English Department
  { id: "9", name: "Ms. Zara Ahmad", role: "Head of English", department: "English", qualification: "MA English Literature – GCU", subjects: ["English", "Literature"], experience: "14 years", email: "z.ahmad@school.edu.pk" },
  { id: "10", name: "Mr. Ali Hassan", role: "Teacher", department: "English", qualification: "BA English – University of Lahore", subjects: ["English", "Creative Writing"], experience: "4 years", email: "a.hassan@school.edu.pk" },
  // Social Sciences
  { id: "11", name: "Mr. Kamran Ali", role: "Senior Teacher", department: "Social Sciences", qualification: "MA History – Punjab University", subjects: ["Pakistan Studies", "History", "Islamiat"], experience: "9 years", email: "k.ali@school.edu.pk" },
  { id: "12", name: "Ms. Nadia Baig", role: "Teacher", department: "Social Sciences", qualification: "MA Political Science – LUMS", subjects: ["Civics", "Geography"], experience: "7 years", email: "n.baig@school.edu.pk" },
  // Computer Science
  { id: "13", name: "Mr. Zeeshan Abbas", role: "Head of IT", department: "Computer Science", qualification: "MS Computer Science – FAST", subjects: ["Computer Science", "Programming"], experience: "10 years", email: "z.abbas@school.edu.pk" },
  { id: "14", name: "Ms. Hira Shahid", role: "Teacher", department: "Computer Science", qualification: "BS Software Engineering – COMSATS", subjects: ["ICT", "Web Development"], experience: "3 years", email: "h.shahid@school.edu.pk" },
  // Arts & PE
  { id: "15", name: "Mr. Faisal Khan", role: "Sports Coach", department: "Physical Education", qualification: "BS Sports Sciences – IUB", subjects: ["Physical Education", "Football Coach"], experience: "8 years", email: "f.khan@school.edu.pk" },
  { id: "16", name: "Ms. Rabia Noor", role: "Arts Teacher", department: "Arts", qualification: "BFA – National College of Arts", subjects: ["Fine Arts", "Crafts"], experience: "6 years", email: "r.noor@school.edu.pk" },
];

const departments = ["All", "Administration", "Science", "Mathematics", "English", "Social Sciences", "Computer Science", "Physical Education", "Arts"];

const deptColors: Record<string, string> = {
  Administration: "bg-purple-100 text-purple-700",
  Science: "bg-green-100 text-green-700",
  Mathematics: "bg-blue-100 text-blue-700",
  English: "bg-yellow-100 text-yellow-700",
  "Social Sciences": "bg-orange-100 text-orange-700",
  "Computer Science": "bg-cyan-100 text-cyan-700",
  "Physical Education": "bg-red-100 text-red-700",
  Arts: "bg-pink-100 text-pink-700",
};

export default function FacultyPage() {
  const params = useParams();
  const [search, setSearch] = useState("");
  const [activeDept, setActiveDept] = useState("All");

  const filtered = facultyData.filter((f) => {
    const matchSearch =
      f.name.toLowerCase().includes(search.toLowerCase()) ||
      f.role.toLowerCase().includes(search.toLowerCase()) ||
      f.subjects.some((s) => s.toLowerCase().includes(search.toLowerCase()));
    const matchDept = activeDept === "All" || f.department === activeDept;
    return matchSearch && matchDept;
  });

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Hero */}
      <section className="bg-gradient-to-br from-indigo-700 to-purple-800 text-white py-16">
        <div className="container mx-auto px-4 text-center">
          <Users className="h-12 w-12 mx-auto mb-4 opacity-80" />
          <h1 className="text-4xl font-bold mb-3">Faculty & Staff</h1>
          <p className="text-indigo-200 text-lg max-w-xl mx-auto">
            Meet our dedicated team of educators committed to your child's success
          </p>
        </div>
      </section>

      {/* Stats */}
      <section className="py-8 bg-white border-b">
        <div className="container mx-auto px-4">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6 text-center">
            {[
              { value: "80+", label: "Total Staff" },
              { value: "8", label: "Departments" },
              { value: "95%", label: "Qualified Teachers" },
              { value: "12 Yrs", label: "Avg. Experience" },
            ].map((stat) => (
              <div key={stat.label}>
                <div className="text-2xl font-bold text-indigo-700">{stat.value}</div>
                <div className="text-gray-500 text-sm mt-0.5">{stat.label}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="py-12">
        <div className="container mx-auto px-4">
          {/* Search */}
          <div className="flex flex-col md:flex-row gap-4 mb-6">
            <div className="relative flex-1 max-w-md">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
              <Input
                placeholder="Search by name, role or subject..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-10"
              />
            </div>
          </div>

          {/* Department Filter */}
          <div className="flex flex-wrap gap-2 mb-8">
            {departments.map((dept) => (
              <button
                key={dept}
                onClick={() => setActiveDept(dept)}
                className={`px-4 py-1.5 rounded-full text-sm font-medium transition-colors ${
                  activeDept === dept
                    ? "bg-indigo-600 text-white"
                    : "bg-white text-gray-600 border hover:bg-gray-50"
                }`}
              >
                {dept}
              </button>
            ))}
          </div>

          {/* Results count */}
          <p className="text-sm text-gray-500 mb-4">
            Showing {filtered.length} staff member{filtered.length !== 1 ? "s" : ""}
          </p>

          {/* Faculty Grid */}
          {filtered.length === 0 ? (
            <div className="text-center py-16 text-gray-500">
              <Users className="h-12 w-12 mx-auto mb-3 opacity-40" />
              <p>No staff found</p>
            </div>
          ) : (
            <div className="grid md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
              {filtered.map((person) => (
                <Card key={person.id} className="hover:shadow-md transition-shadow">
                  <CardContent className="p-5">
                    <div className="flex items-start gap-3 mb-3">
                      <div className="h-12 w-12 rounded-full bg-indigo-100 flex items-center justify-center flex-shrink-0">
                        <Users className="h-6 w-6 text-indigo-600" />
                      </div>
                      <div>
                        <h3 className="font-semibold text-gray-900 text-sm leading-tight">{person.name}</h3>
                        <p className="text-indigo-600 text-xs font-medium mt-0.5">{person.role}</p>
                      </div>
                    </div>
                    <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${deptColors[person.department] || "bg-gray-100 text-gray-700"}`}>
                      {person.department}
                    </span>
                    <div className="mt-3 space-y-1.5">
                      <div className="flex items-start gap-1.5">
                        <BookOpen className="h-3.5 w-3.5 text-gray-400 mt-0.5 flex-shrink-0" />
                        <p className="text-xs text-gray-600">{person.qualification}</p>
                      </div>
                      {person.subjects.length > 0 && (
                        <div className="flex flex-wrap gap-1 mt-2">
                          {person.subjects.map((s) => (
                            <span key={s} className="text-xs bg-gray-100 text-gray-600 px-1.5 py-0.5 rounded">
                              {s}
                            </span>
                          ))}
                        </div>
                      )}
                      <p className="text-xs text-gray-400">{person.experience} experience</p>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Join Us CTA */}
      <section className="py-12 bg-indigo-700 text-white">
        <div className="container mx-auto px-4 text-center">
          <h2 className="text-2xl font-bold mb-3">Join Our Team</h2>
          <p className="text-indigo-200 mb-6">
            We're always looking for passionate educators to join our faculty.
          </p>
          <a href="mailto:hr@school.edu.pk">
            <button className="bg-white text-indigo-700 hover:bg-indigo-50 px-6 py-2.5 rounded-lg font-semibold text-sm transition-colors">
              Apply for Teaching Position
            </button>
          </a>
        </div>
      </section>
    </div>
  );
}
