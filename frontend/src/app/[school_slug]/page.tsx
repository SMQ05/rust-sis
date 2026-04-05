"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowRight, Users, BookOpen, Award, Clock, CheckCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { api } from "@/lib/api/client";

interface SchoolTheme {
  id: string;
  school_name: string;
  tagline: string;
  logo_url: string | null;
  primary_color: string;
  secondary_color: string;
  accent_color: string;
}

interface PageSection {
  id: string;
  section_type: string;
  section_title: string | null;
  section_content: {
    heading?: string;
    subheading?: string;
    description?: string;
    image_url?: string;
    cta_text?: string;
    cta_link?: string;
    items?: Array<{ title: string; description: string; icon?: string }>;
  };
}

interface PageWithSections {
  page: { page_slug: string; page_title: string };
  sections: PageSection[];
}

export default function SchoolHomePage() {
  const params = useParams();
  const schoolSlug = params.school_slug as string;
  const [pageData, setPageData] = useState<PageWithSections | null>(null);
  const [loading, setLoading] = useState(true);

  const theme = {
    primary_color: "#1e40af",
    secondary_color: "#64748b",
    accent_color: "#3b82f6",
    school_name: "School",
    tagline: "Excellence in Education",
  };

  useEffect(() => {
    async function fetchPageData() {
      try {
        const response = await api.get<PageWithSections>(`/public/school/${schoolSlug}/page/home`);
        setPageData(response);
      } catch (error) {
        // Use default content if page not found
        console.log("Using default home page content");
      } finally {
        setLoading(false);
      }
    }
    fetchPageData();
  }, [schoolSlug]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2" style={{ borderColor: theme.primary_color }}></div>
      </div>
    );
  }

  return (
    <div>
      {/* Hero Section */}
      <section className="relative bg-gradient-to-br from-blue-50 to-indigo-100 py-20">
        <div className="container mx-auto px-4">
          <div className="flex flex-col md:flex-row items-center">
            <div className="md:w-1/2 mb-10 md:mb-0">
              <h1 className="text-4xl md:text-5xl font-bold mb-4" style={{ color: theme.primary_color }}>
                Welcome to {theme.school_name}
              </h1>
              <p className="text-xl text-gray-600 mb-8">
                {theme.tagline} - Nurturing bright futures through quality education.
              </p>
              <div className="flex flex-col sm:flex-row gap-4">
                <Link href={`/${schoolSlug}/admissions/apply`}>
                  <Button size="lg" style={{ backgroundColor: theme.primary_color }}>
                    Apply Now <ArrowRight className="ml-2 h-5 w-5" />
                  </Button>
                </Link>
                <Link href={`/${schoolSlug}/about`}>
                  <Button size="lg" variant="outline">
                    Learn More
                  </Button>
                </Link>
              </div>
            </div>
            <div className="md:w-1/2">
              <div className="bg-white rounded-2xl shadow-xl p-8">
                <img 
                  src="/api/placeholder/600/400" 
                  alt="School Building" 
                  className="w-full rounded-lg"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Stats Section */}
      <section className="py-16 bg-white">
        <div className="container mx-auto px-4">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-8">
            {[
              { icon: Users, value: "1000+", label: "Students" },
              { icon: BookOpen, value: "50+", label: "Teachers" },
              { icon: Award, value: "20+", label: "Programs" },
              { icon: Clock, value: "25+", label: "Years of Excellence" },
            ].map((stat, index) => (
              <div key={index} className="text-center">
                <stat.icon className="h-10 w-10 mx-auto mb-4" style={{ color: theme.primary_color }} />
                <div className="text-3xl font-bold" style={{ color: theme.primary_color }}>
                  {stat.value}
                </div>
                <div className="text-gray-600">{stat.label}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* About Preview */}
      <section className="py-20 bg-gray-50">
        <div className="container mx-auto px-4">
          <div className="max-w-3xl mx-auto text-center mb-12">
            <h2 className="text-3xl font-bold mb-4" style={{ color: theme.primary_color }}>
              About Our School
            </h2>
            <p className="text-gray-600">
              We are committed to providing holistic education that nurtures academic excellence, 
              character development, and practical skills for the future.
            </p>
          </div>
          <div className="grid md:grid-cols-3 gap-8">
            {[
              { title: "Academic Excellence", description: "Rigorous curriculum with expert faculty" },
              { title: "Holistic Development", description: "Sports, arts, and extracurricular activities" },
              { title: "Modern Facilities", description: "State-of-the-art labs and infrastructure" },
            ].map((feature, index) => (
              <Card key={index}>
                <CardContent className="p-6">
                  <CheckCircle className="h-8 w-8 mb-4" style={{ color: theme.accent_color }} />
                  <h3 className="font-bold text-lg mb-2">{feature.title}</h3>
                  <p className="text-gray-600">{feature.description}</p>
                </CardContent>
              </Card>
            ))}
          </div>
          <div className="text-center mt-12">
            <Link href={`/${schoolSlug}/about`}>
              <Button variant="outline" size="lg">
                Read More About Us <ArrowRight className="ml-2 h-5 w-5" />
              </Button>
            </Link>
          </div>
        </div>
      </section>

      {/* Admissions CTA */}
      <section className="py-20" style={{ backgroundColor: theme.primary_color }}>
        <div className="container mx-auto px-4 text-center">
          <h2 className="text-3xl font-bold text-white mb-4">
            Join Our Community
          </h2>
          <p className="text-blue-100 text-lg mb-8 max-w-2xl mx-auto">
            Admissions are now open for the upcoming academic year. Give your child the best start in life.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Link href={`/${schoolSlug}/admissions/apply`}>
              <Button size="lg" className="bg-white" style={{ color: theme.primary_color }}>
                Apply Now
              </Button>
            </Link>
            <Link href={`/${schoolSlug}/admissions`}>
              <Button size="lg" variant="outline" className="border-white text-white hover:bg-blue-700">
                View Requirements
              </Button>
            </Link>
          </div>
        </div>
      </section>

      {/* Gallery Preview */}
      <section className="py-20 bg-white">
        <div className="container mx-auto px-4">
          <div className="text-center mb-12">
            <h2 className="text-3xl font-bold mb-4" style={{ color: theme.primary_color }}>
              Life at Our School
            </h2>
            <p className="text-gray-600">Explore our campus and activities</p>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
              <div key={i} className="aspect-square bg-gray-200 rounded-lg overflow-hidden">
                <img 
                  src={`/api/placeholder/300/300`} 
                  alt={`Gallery ${i}`} 
                  className="w-full h-full object-cover hover:scale-105 transition-transform"
                />
              </div>
            ))}
          </div>
          <div className="text-center mt-8">
            <Link href={`/${schoolSlug}/gallery`}>
              <Button variant="outline" size="lg">
                View Full Gallery
              </Button>
            </Link>
          </div>
        </div>
      </section>

      {/* Contact CTA */}
      <section className="py-20 bg-gray-50">
        <div className="container mx-auto px-4">
          <div className="max-w-2xl mx-auto text-center">
            <h2 className="text-3xl font-bold mb-4" style={{ color: theme.primary_color }}>
              Have Questions?
            </h2>
            <p className="text-gray-600 mb-8">
              Our admissions team is here to help. Reach out to us for any inquiries about admissions or school programs.
            </p>
            <Link href={`/${schoolSlug}/contact`}>
              <Button size="lg" style={{ backgroundColor: theme.primary_color }}>
                Contact Us
              </Button>
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
