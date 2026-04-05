"use client";

import { useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { Calendar, Tag, ArrowRight, Search, Newspaper } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

const newsData = [
  {
    id: "1",
    title: "Annual Science Exhibition 2024 - A Grand Success",
    excerpt: "Students from grades 6-12 showcased innovative science projects at the annual exhibition. The event drew participation from over 200 students and was attended by parents, teachers, and distinguished guests.",
    category: "Events",
    date: "March 15, 2024",
    image: null,
    featured: true,
  },
  {
    id: "2",
    title: "Board Examination Results - 95% Pass Rate",
    excerpt: "We are proud to announce exceptional board examination results. Our students achieved a 95% pass rate with 40 students scoring A+ grades in all subjects.",
    category: "Academics",
    date: "March 10, 2024",
    image: null,
    featured: true,
  },
  {
    id: "3",
    title: "Admissions Open for Academic Year 2024-25",
    excerpt: "Applications are now being accepted for the new academic year. Early admissions are encouraged. Visit our admissions portal or contact the school office for details.",
    category: "Admissions",
    date: "March 5, 2024",
    image: null,
    featured: false,
  },
  {
    id: "4",
    title: "Inter-School Sports Championship Victory",
    excerpt: "Our football team has won the regional inter-school championship for the third consecutive year. Congratulations to all the players and coaching staff.",
    category: "Sports",
    date: "February 28, 2024",
    image: null,
    featured: false,
  },
  {
    id: "5",
    title: "New Computer Lab Inauguration",
    excerpt: "A state-of-the-art computer lab with 50 high-performance workstations has been inaugurated. The lab will support coding, digital literacy, and modern technology education.",
    category: "Facilities",
    date: "February 20, 2024",
    image: null,
    featured: false,
  },
  {
    id: "6",
    title: "Teacher of the Year Award Ceremony",
    excerpt: "The annual Teacher of the Year Award was presented to Ms. Amina Tariq for her exceptional contribution to mathematics education and student mentorship.",
    category: "Achievements",
    date: "February 14, 2024",
    image: null,
    featured: false,
  },
  {
    id: "7",
    title: "Student Council Elections 2024",
    excerpt: "Elections for the Student Council 2024-25 were held. Congratulations to the newly elected President, Vice President, and all council members.",
    category: "Student Life",
    date: "February 8, 2024",
    image: null,
    featured: false,
  },
  {
    id: "8",
    title: "Parent-Teacher Meeting Schedule",
    excerpt: "The quarterly parent-teacher meeting is scheduled for March 25, 2024. Parents are requested to collect their meeting tokens from the school office.",
    category: "Announcements",
    date: "February 1, 2024",
    image: null,
    featured: false,
  },
];

const categories = ["All", "Academics", "Events", "Sports", "Admissions", "Facilities", "Achievements", "Student Life", "Announcements"];

const categoryColors: Record<string, string> = {
  Academics: "bg-blue-100 text-blue-700",
  Events: "bg-purple-100 text-purple-700",
  Sports: "bg-green-100 text-green-700",
  Admissions: "bg-orange-100 text-orange-700",
  Facilities: "bg-cyan-100 text-cyan-700",
  Achievements: "bg-yellow-100 text-yellow-700",
  "Student Life": "bg-pink-100 text-pink-700",
  Announcements: "bg-red-100 text-red-700",
};

export default function NewsPage() {
  const params = useParams();
  const schoolSlug = params.school_slug as string;
  const [search, setSearch] = useState("");
  const [activeCategory, setActiveCategory] = useState("All");

  const filtered = newsData.filter((n) => {
    const matchSearch =
      n.title.toLowerCase().includes(search.toLowerCase()) ||
      n.excerpt.toLowerCase().includes(search.toLowerCase());
    const matchCategory = activeCategory === "All" || n.category === activeCategory;
    return matchSearch && matchCategory;
  });

  const featured = newsData.filter((n) => n.featured);

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Hero */}
      <section className="bg-gradient-to-br from-blue-700 to-blue-900 text-white py-16">
        <div className="container mx-auto px-4 text-center">
          <Newspaper className="h-12 w-12 mx-auto mb-4 opacity-80" />
          <h1 className="text-4xl font-bold mb-3">Latest News</h1>
          <p className="text-blue-200 text-lg max-w-xl mx-auto">
            Stay updated with the latest happenings at our school
          </p>
        </div>
      </section>

      {/* Featured News */}
      <section className="py-12 bg-white">
        <div className="container mx-auto px-4">
          <h2 className="text-2xl font-bold mb-6 text-gray-900">Featured Stories</h2>
          <div className="grid md:grid-cols-2 gap-6">
            {featured.map((item) => (
              <Card key={item.id} className="overflow-hidden hover:shadow-lg transition-shadow cursor-pointer">
                <div className="h-48 bg-gradient-to-br from-blue-100 to-indigo-200 flex items-center justify-center">
                  <Newspaper className="h-16 w-16 text-blue-400" />
                </div>
                <CardContent className="p-6">
                  <div className="flex items-center gap-2 mb-3">
                    <span className={`text-xs font-medium px-2.5 py-1 rounded-full ${categoryColors[item.category] || "bg-gray-100 text-gray-700"}`}>
                      {item.category}
                    </span>
                    <span className="text-xs text-gray-400 flex items-center gap-1">
                      <Calendar className="h-3 w-3" /> {item.date}
                    </span>
                  </div>
                  <h3 className="font-bold text-lg text-gray-900 mb-2 line-clamp-2">{item.title}</h3>
                  <p className="text-gray-600 text-sm line-clamp-3 mb-4">{item.excerpt}</p>
                  <Link href={`/${schoolSlug}/news/${item.id}`}>
                    <Button variant="link" className="p-0 h-auto text-blue-600 text-sm font-medium">
                      Read More <ArrowRight className="h-4 w-4 ml-1" />
                    </Button>
                  </Link>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* All News */}
      <section className="py-12">
        <div className="container mx-auto px-4">
          {/* Search + Filter */}
          <div className="flex flex-col md:flex-row gap-4 mb-8">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
              <Input
                placeholder="Search news..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-10"
              />
            </div>
          </div>

          {/* Category Filter */}
          <div className="flex flex-wrap gap-2 mb-8">
            {categories.map((cat) => (
              <button
                key={cat}
                onClick={() => setActiveCategory(cat)}
                className={`px-4 py-1.5 rounded-full text-sm font-medium transition-colors ${
                  activeCategory === cat
                    ? "bg-blue-600 text-white"
                    : "bg-white text-gray-600 border hover:bg-gray-50"
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          {/* News Grid */}
          {filtered.length === 0 ? (
            <div className="text-center py-16 text-gray-500">
              <Newspaper className="h-12 w-12 mx-auto mb-3 opacity-40" />
              <p>No news found matching your criteria</p>
            </div>
          ) : (
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filtered.map((item) => (
                <Card key={item.id} className="overflow-hidden hover:shadow-md transition-shadow">
                  <div className="h-40 bg-gradient-to-br from-gray-100 to-gray-200 flex items-center justify-center">
                    <Newspaper className="h-12 w-12 text-gray-300" />
                  </div>
                  <CardContent className="p-5">
                    <div className="flex items-center gap-2 mb-2">
                      <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${categoryColors[item.category] || "bg-gray-100 text-gray-700"}`}>
                        {item.category}
                      </span>
                    </div>
                    <h3 className="font-semibold text-gray-900 mb-2 line-clamp-2 text-sm">{item.title}</h3>
                    <p className="text-gray-500 text-xs line-clamp-2 mb-3">{item.excerpt}</p>
                    <div className="flex items-center justify-between">
                      <span className="text-xs text-gray-400 flex items-center gap-1">
                        <Calendar className="h-3 w-3" /> {item.date}
                      </span>
                      <Link href={`/${schoolSlug}/news/${item.id}`}>
                        <Button variant="link" className="p-0 h-auto text-blue-600 text-xs">
                          Read More <ArrowRight className="h-3 w-3 ml-0.5" />
                        </Button>
                      </Link>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
