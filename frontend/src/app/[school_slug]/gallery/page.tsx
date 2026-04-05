"use client";

import { useState } from "react";
import { useParams } from "next/navigation";
import { Images, X, ChevronLeft, ChevronRight, ZoomIn } from "lucide-react";
import { Button } from "@/components/ui/button";

const galleryData = [
  { id: "1", category: "Campus", title: "Main Building", description: "Our school's main academic building" },
  { id: "2", category: "Campus", title: "Library", description: "Well-stocked school library" },
  { id: "3", category: "Campus", title: "Science Lab", description: "Modern science laboratory" },
  { id: "4", category: "Campus", title: "Computer Lab", description: "State-of-the-art computer lab" },
  { id: "5", category: "Sports", title: "Football Field", description: "Full-size sports ground" },
  { id: "6", category: "Sports", title: "Basketball Court", description: "Indoor basketball court" },
  { id: "7", category: "Events", title: "Annual Sports Day", description: "Students competing in track events" },
  { id: "8", category: "Events", title: "Science Exhibition", description: "Student science projects" },
  { id: "9", category: "Events", title: "Drama Festival", description: "Annual theater performance" },
  { id: "10", category: "Events", title: "Graduation Ceremony", description: "Class of 2023 graduation" },
  { id: "11", category: "Classrooms", title: "Smart Classroom", description: "Interactive digital learning" },
  { id: "12", category: "Classrooms", title: "Art Room", description: "Creative arts studio" },
  { id: "13", category: "Achievements", title: "Trophy Cabinet", description: "Our collection of awards" },
  { id: "14", category: "Achievements", title: "Award Ceremony", description: "Annual prize distribution" },
  { id: "15", category: "Activities", title: "Music Room", description: "School band practice" },
  { id: "16", category: "Activities", title: "Garden Project", description: "Students in the eco garden" },
];

const categories = ["All", "Campus", "Sports", "Events", "Classrooms", "Achievements", "Activities"];

const gradients = [
  "from-blue-400 to-blue-600",
  "from-purple-400 to-purple-600",
  "from-green-400 to-green-600",
  "from-orange-400 to-orange-600",
  "from-pink-400 to-pink-600",
  "from-teal-400 to-teal-600",
  "from-indigo-400 to-indigo-600",
  "from-red-400 to-red-600",
];

export default function GalleryPage() {
  const params = useParams();
  const schoolSlug = params.school_slug as string;
  const [activeCategory, setActiveCategory] = useState("All");
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  const filtered = galleryData.filter(
    (item) => activeCategory === "All" || item.category === activeCategory
  );

  const openLightbox = (index: number) => setLightboxIndex(index);
  const closeLightbox = () => setLightboxIndex(null);
  const prevImage = () => setLightboxIndex((i) => (i !== null ? (i - 1 + filtered.length) % filtered.length : null));
  const nextImage = () => setLightboxIndex((i) => (i !== null ? (i + 1) % filtered.length : null));

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Hero */}
      <section className="bg-gradient-to-br from-teal-600 to-blue-700 text-white py-16">
        <div className="container mx-auto px-4 text-center">
          <Images className="h-12 w-12 mx-auto mb-4 opacity-80" />
          <h1 className="text-4xl font-bold mb-3">Photo Gallery</h1>
          <p className="text-teal-100 text-lg max-w-xl mx-auto">
            A visual journey through life at our school — memories, moments, and milestones
          </p>
        </div>
      </section>

      {/* Gallery */}
      <section className="py-12">
        <div className="container mx-auto px-4">
          {/* Category Filter */}
          <div className="flex flex-wrap gap-2 mb-8 justify-center">
            {categories.map((cat) => (
              <button
                key={cat}
                onClick={() => setActiveCategory(cat)}
                className={`px-5 py-2 rounded-full text-sm font-medium transition-all ${
                  activeCategory === cat
                    ? "bg-teal-600 text-white shadow-md"
                    : "bg-white text-gray-600 border hover:bg-gray-50"
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <p className="text-center text-gray-500 text-sm mb-6">
            Showing {filtered.length} photos{activeCategory !== "All" ? ` in ${activeCategory}` : ""}
          </p>

          {/* Masonry Grid */}
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
            {filtered.map((item, idx) => (
              <div
                key={item.id}
                className="group relative cursor-pointer overflow-hidden rounded-xl shadow-sm hover:shadow-lg transition-all"
                onClick={() => openLightbox(idx)}
              >
                <div
                  className={`bg-gradient-to-br ${gradients[idx % gradients.length]} aspect-square flex items-center justify-center`}
                >
                  <Images className="h-12 w-12 text-white/40" />
                </div>
                <div className="absolute inset-0 bg-black/0 group-hover:bg-black/50 transition-all flex items-center justify-center">
                  <ZoomIn className="h-8 w-8 text-white opacity-0 group-hover:opacity-100 transition-opacity" />
                </div>
                <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/70 to-transparent p-3 translate-y-full group-hover:translate-y-0 transition-transform">
                  <p className="text-white text-xs font-medium">{item.title}</p>
                  <p className="text-white/70 text-xs">{item.category}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Lightbox */}
      {lightboxIndex !== null && (
        <div className="fixed inset-0 z-50 bg-black/95 flex items-center justify-center p-4">
          <button
            onClick={closeLightbox}
            className="absolute top-4 right-4 text-white/70 hover:text-white p-2"
          >
            <X className="h-8 w-8" />
          </button>
          <button
            onClick={prevImage}
            className="absolute left-4 text-white/70 hover:text-white p-2"
          >
            <ChevronLeft className="h-10 w-10" />
          </button>
          <div className="max-w-3xl w-full">
            <div
              className={`bg-gradient-to-br ${gradients[lightboxIndex % gradients.length]} rounded-xl aspect-video flex items-center justify-center mb-4`}
            >
              <Images className="h-24 w-24 text-white/30" />
            </div>
            <div className="text-center">
              <h3 className="text-white font-semibold text-lg">{filtered[lightboxIndex].title}</h3>
              <p className="text-white/60 text-sm mt-1">{filtered[lightboxIndex].description}</p>
              <p className="text-white/40 text-xs mt-1">{lightboxIndex + 1} / {filtered.length}</p>
            </div>
          </div>
          <button
            onClick={nextImage}
            className="absolute right-4 text-white/70 hover:text-white p-2"
          >
            <ChevronRight className="h-10 w-10" />
          </button>
        </div>
      )}
    </div>
  );
}
