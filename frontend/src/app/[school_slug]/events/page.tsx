"use client";

import { useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { Calendar, Clock, MapPin, Users, Tag, Search, Filter } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

const eventsData = [
  {
    id: "1",
    title: "Annual Sports Day 2024",
    description: "A day-long celebration of sportsmanship, fitness, and healthy competition. All students from Nursery to Grade 12 participate in various athletic events.",
    date: "March 30, 2024",
    time: "8:00 AM – 4:00 PM",
    location: "School Sports Ground",
    category: "Sports",
    attendees: "All Students",
    color: "bg-green-500",
  },
  {
    id: "2",
    title: "Parent-Teacher Conference",
    description: "Quarterly meeting for parents to discuss their child's academic progress, behavior, and future goals with class teachers.",
    date: "March 25, 2024",
    time: "9:00 AM – 1:00 PM",
    location: "School Hall",
    category: "Academic",
    attendees: "Parents & Teachers",
    color: "bg-blue-500",
  },
  {
    id: "3",
    title: "Science & Technology Fair",
    description: "Students showcase their innovative science projects and inventions. Open to students from Grade 6 to Grade 12.",
    date: "April 5, 2024",
    time: "10:00 AM – 3:00 PM",
    location: "Science Block",
    category: "Academic",
    attendees: "Grade 6-12",
    color: "bg-purple-500",
  },
  {
    id: "4",
    title: "Annual Drama & Arts Festival",
    description: "Students perform plays, recitations, and showcase artwork. A platform for creative expression and cultural appreciation.",
    date: "April 12, 2024",
    time: "5:00 PM – 8:00 PM",
    location: "School Auditorium",
    category: "Arts",
    attendees: "All Students & Parents",
    color: "bg-pink-500",
  },
  {
    id: "5",
    title: "Quran Recitation Competition",
    description: "Annual competition for students to recite from the Holy Quran with proper Tajweed. Open to all Muslim students.",
    date: "April 18, 2024",
    time: "9:00 AM – 12:00 PM",
    location: "School Hall",
    category: "Religious",
    attendees: "All Muslim Students",
    color: "bg-emerald-500",
  },
  {
    id: "6",
    title: "Career Counseling Session",
    description: "Professionals from various fields will guide Grade 10-12 students about career options, university admissions, and future planning.",
    date: "April 22, 2024",
    time: "2:00 PM – 4:00 PM",
    location: "Conference Room",
    category: "Counseling",
    attendees: "Grade 10-12",
    color: "bg-orange-500",
  },
  {
    id: "7",
    title: "Eco-School Drive: Tree Plantation",
    description: "Environmental awareness event where students plant trees in the school and nearby community areas.",
    date: "May 2, 2024",
    time: "8:00 AM – 11:00 AM",
    location: "School Campus & Community",
    category: "Community",
    attendees: "All Students",
    color: "bg-teal-500",
  },
  {
    id: "8",
    title: "Graduation Ceremony 2024",
    description: "Annual graduation ceremony for the outgoing class. Awards, speeches, and a celebration of academic achievement.",
    date: "May 20, 2024",
    time: "5:00 PM – 8:00 PM",
    location: "Grand Hall",
    category: "Academic",
    attendees: "Grade 12 & Parents",
    color: "bg-indigo-500",
  },
];

const categories = ["All", "Academic", "Sports", "Arts", "Religious", "Counseling", "Community"];

export default function EventsPage() {
  const params = useParams();
  const schoolSlug = params.school_slug as string;
  const [search, setSearch] = useState("");
  const [activeCategory, setActiveCategory] = useState("All");

  const filtered = eventsData.filter((e) => {
    const matchSearch =
      e.title.toLowerCase().includes(search.toLowerCase()) ||
      e.description.toLowerCase().includes(search.toLowerCase()) ||
      e.location.toLowerCase().includes(search.toLowerCase());
    const matchCategory = activeCategory === "All" || e.category === activeCategory;
    return matchSearch && matchCategory;
  });

  const upcoming = eventsData.slice(0, 3);

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Hero */}
      <section className="bg-gradient-to-br from-purple-700 to-blue-800 text-white py-16">
        <div className="container mx-auto px-4 text-center">
          <Calendar className="h-12 w-12 mx-auto mb-4 opacity-80" />
          <h1 className="text-4xl font-bold mb-3">School Events</h1>
          <p className="text-purple-200 text-lg max-w-xl mx-auto">
            Stay informed about all upcoming events, activities, and important dates
          </p>
        </div>
      </section>

      {/* Upcoming Events Highlight */}
      <section className="py-12 bg-white">
        <div className="container mx-auto px-4">
          <h2 className="text-2xl font-bold mb-6 text-gray-900">Upcoming Events</h2>
          <div className="grid md:grid-cols-3 gap-6">
            {upcoming.map((event) => (
              <div key={event.id} className={`${event.color} rounded-xl p-6 text-white`}>
                <div className="text-white/70 text-xs font-medium uppercase tracking-wide mb-2">{event.category}</div>
                <h3 className="font-bold text-lg mb-3 leading-tight">{event.title}</h3>
                <div className="space-y-1.5 text-white/85 text-sm">
                  <div className="flex items-center gap-2">
                    <Calendar className="h-4 w-4" />
                    <span>{event.date}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Clock className="h-4 w-4" />
                    <span>{event.time}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <MapPin className="h-4 w-4" />
                    <span>{event.location}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* All Events */}
      <section className="py-12">
        <div className="container mx-auto px-4">
          {/* Search */}
          <div className="flex flex-col md:flex-row gap-4 mb-6">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
              <Input
                placeholder="Search events..."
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
                    ? "bg-purple-600 text-white"
                    : "bg-white text-gray-600 border hover:bg-gray-50"
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          {/* Events List */}
          {filtered.length === 0 ? (
            <div className="text-center py-16 text-gray-500">
              <Calendar className="h-12 w-12 mx-auto mb-3 opacity-40" />
              <p>No events found</p>
            </div>
          ) : (
            <div className="space-y-4">
              {filtered.map((event) => (
                <Card key={event.id} className="hover:shadow-md transition-shadow overflow-hidden">
                  <CardContent className="p-0">
                    <div className="flex">
                      <div className={`${event.color} w-2 flex-shrink-0`} />
                      <div className="p-5 flex-1">
                        <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-3">
                          <div className="flex-1">
                            <div className="flex items-center gap-2 mb-2">
                              <span className="text-xs font-medium text-gray-500 bg-gray-100 px-2 py-0.5 rounded-full">
                                {event.category}
                              </span>
                            </div>
                            <h3 className="font-bold text-gray-900 text-lg mb-2">{event.title}</h3>
                            <p className="text-gray-600 text-sm mb-3 leading-relaxed">{event.description}</p>
                            <div className="flex flex-wrap items-center gap-4 text-sm text-gray-500">
                              <span className="flex items-center gap-1">
                                <Calendar className="h-4 w-4 text-gray-400" />
                                {event.date}
                              </span>
                              <span className="flex items-center gap-1">
                                <Clock className="h-4 w-4 text-gray-400" />
                                {event.time}
                              </span>
                              <span className="flex items-center gap-1">
                                <MapPin className="h-4 w-4 text-gray-400" />
                                {event.location}
                              </span>
                              <span className="flex items-center gap-1">
                                <Users className="h-4 w-4 text-gray-400" />
                                {event.attendees}
                              </span>
                            </div>
                          </div>
                          <div className="md:text-right flex-shrink-0">
                            <div className="text-sm font-bold text-gray-900">{event.date.split(",")[0]}</div>
                            <div className="text-xs text-gray-400">{event.date.split(",")[1]}</div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* CTA */}
      <section className="py-12 bg-purple-700 text-white">
        <div className="container mx-auto px-4 text-center">
          <h2 className="text-2xl font-bold mb-3">Don't Miss Out!</h2>
          <p className="text-purple-200 mb-6">
            Follow us on social media for real-time updates on school events.
          </p>
          <Link href={`/${schoolSlug}/contact`}>
            <Button size="lg" className="bg-white text-purple-700 hover:bg-purple-50">
              Subscribe to Updates
            </Button>
          </Link>
        </div>
      </section>
    </div>
  );
}
