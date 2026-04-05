"use client";

import { useParams } from "next/navigation";
import Link from "next/link";
import {
  Target, Eye, Heart, Award, Users, BookOpen, Star, CheckCircle,
  GraduationCap, Trophy, Shield, Lightbulb
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

export default function AboutPage() {
  const params = useParams();
  const schoolSlug = params.school_slug as string;

  const values = [
    { icon: Star, title: "Academic Excellence", description: "We uphold the highest standards of academic achievement, encouraging every student to reach their full potential." },
    { icon: Heart, title: "Character Development", description: "We nurture moral values, integrity, and compassion to develop well-rounded individuals." },
    { icon: Lightbulb, title: "Innovation & Creativity", description: "We foster critical thinking and creative problem-solving skills for the challenges of tomorrow." },
    { icon: Shield, title: "Safe Environment", description: "We provide a safe, inclusive, and supportive environment where every student thrives." },
    { icon: Users, title: "Community Engagement", description: "We build strong connections between school, parents, and the wider community." },
    { icon: Trophy, title: "Extracurricular Excellence", description: "We celebrate achievements beyond academics in sports, arts, and co-curricular activities." },
  ];

  const milestones = [
    { year: "1995", event: "School Founded", description: "Established with a vision to provide quality education to all." },
    { year: "2000", event: "First Graduation", description: "Our first batch of graduates went on to prestigious universities." },
    { year: "2008", event: "Campus Expansion", description: "New science labs, library, and sports facilities added." },
    { year: "2015", event: "Digital Transformation", description: "Smart classrooms and e-learning platforms introduced." },
    { year: "2020", event: "ISO Certification", description: "Achieved international quality standards in education." },
    { year: "2024", event: "1000+ Alumni", description: "Our graduates now serve in top positions across the world." },
  ];

  const leadership = [
    { name: "Dr. Ahmed Khan", role: "Principal", qualification: "PhD Education, Cambridge", image: null },
    { name: "Prof. Sara Ali", role: "Vice Principal", qualification: "M.Ed, University of Lahore", image: null },
    { name: "Mr. Bilal Hassan", role: "Head of Academics", qualification: "MS Mathematics, LUMS", image: null },
    { name: "Ms. Fatima Rizvi", role: "Head of Student Affairs", qualification: "MA Psychology, PUCIT", image: null },
  ];

  const accreditations = [
    "Higher Education Commission (HEC) Recognized",
    "Cambridge Assessment International Education (CAIE)",
    "Board of Secondary Education Affiliated",
    "ISO 9001:2015 Certified",
    "Member – Association of Schools",
  ];

  return (
    <div className="min-h-screen bg-white">
      {/* Hero */}
      <section className="bg-gradient-to-br from-blue-700 to-blue-900 text-white py-20">
        <div className="container mx-auto px-4 text-center">
          <h1 className="text-4xl md:text-5xl font-bold mb-4">About Our School</h1>
          <p className="text-xl text-blue-100 max-w-2xl mx-auto">
            A legacy of excellence in education, shaping future leaders since 1995.
          </p>
        </div>
      </section>

      {/* Mission, Vision, Values */}
      <section className="py-16 bg-gray-50">
        <div className="container mx-auto px-4">
          <div className="grid md:grid-cols-3 gap-8">
            <Card className="border-t-4 border-blue-600">
              <CardContent className="p-8">
                <Target className="h-10 w-10 text-blue-600 mb-4" />
                <h3 className="text-xl font-bold mb-3">Our Mission</h3>
                <p className="text-gray-600 leading-relaxed">
                  To provide high-quality, holistic education that equips students with the knowledge, skills, and values 
                  needed to excel in a rapidly changing world—while fostering a love for lifelong learning.
                </p>
              </CardContent>
            </Card>

            <Card className="border-t-4 border-green-600">
              <CardContent className="p-8">
                <Eye className="h-10 w-10 text-green-600 mb-4" />
                <h3 className="text-xl font-bold mb-3">Our Vision</h3>
                <p className="text-gray-600 leading-relaxed">
                  To be the leading institution of academic excellence, known for producing graduates who are 
                  intellectually curious, morally upright, and globally competitive citizens.
                </p>
              </CardContent>
            </Card>

            <Card className="border-t-4 border-purple-600">
              <CardContent className="p-8">
                <Heart className="h-10 w-10 text-purple-600 mb-4" />
                <h3 className="text-xl font-bold mb-3">Our Values</h3>
                <ul className="text-gray-600 space-y-2">
                  {["Integrity & Honesty", "Respect for All", "Academic Rigor", "Community Service", "Continuous Growth"].map((v) => (
                    <li key={v} className="flex items-center gap-2">
                      <CheckCircle className="h-4 w-4 text-purple-500 flex-shrink-0" />
                      {v}
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      {/* Stats */}
      <section className="py-16 bg-blue-700 text-white">
        <div className="container mx-auto px-4">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-8 text-center">
            {[
              { value: "1,200+", label: "Students Enrolled", icon: Users },
              { value: "80+", label: "Qualified Teachers", icon: GraduationCap },
              { value: "25+", label: "Years of Excellence", icon: Award },
              { value: "95%", label: "Board Result Rate", icon: Trophy },
            ].map((stat) => (
              <div key={stat.label}>
                <stat.icon className="h-10 w-10 mx-auto mb-3 opacity-80" />
                <div className="text-3xl md:text-4xl font-bold mb-1">{stat.value}</div>
                <div className="text-blue-200 text-sm">{stat.label}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* School Story */}
      <section className="py-16">
        <div className="container mx-auto px-4">
          <div className="max-w-4xl mx-auto">
            <div className="grid md:grid-cols-2 gap-12 items-center">
              <div>
                <h2 className="text-3xl font-bold mb-6 text-gray-900">Our Story</h2>
                <div className="space-y-4 text-gray-600 leading-relaxed">
                  <p>
                    Founded in 1995, our school began as a small institution with a grand vision — to make quality 
                    education accessible to every child. Over the decades, we have grown into one of the region's most 
                    respected educational institutions.
                  </p>
                  <p>
                    Today, we serve over 1,200 students across multiple grade levels, with a dedicated team of 
                    80+ qualified teachers and staff. Our alumni have gone on to prestigious universities and 
                    careers across Pakistan and internationally.
                  </p>
                  <p>
                    We blend traditional academic rigor with modern teaching methodologies, ensuring our students 
                    are prepared not just for exams, but for life's many challenges.
                  </p>
                </div>
              </div>
              <div className="bg-gradient-to-br from-blue-50 to-indigo-100 rounded-2xl p-8 text-center">
                <BookOpen className="h-20 w-20 mx-auto text-blue-600 mb-4" />
                <h3 className="text-xl font-semibold text-blue-800">Academic Programs</h3>
                <p className="text-blue-600 mt-2">Nursery through Grade 12</p>
                <div className="mt-6 grid grid-cols-2 gap-3">
                  {["Science", "Commerce", "Arts", "O-Levels", "A-Levels", "Vocational"].map((prog) => (
                    <div key={prog} className="bg-white rounded-lg py-2 px-3 text-sm font-medium text-blue-700 shadow-sm">
                      {prog}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Core Values */}
      <section className="py-16 bg-gray-50">
        <div className="container mx-auto px-4">
          <div className="text-center mb-12">
            <h2 className="text-3xl font-bold text-gray-900">What We Stand For</h2>
            <p className="text-gray-600 mt-3 max-w-xl mx-auto">
              Six pillars that define our approach to education
            </p>
          </div>
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6 max-w-5xl mx-auto">
            {values.map((value) => (
              <div key={value.title} className="bg-white rounded-xl p-6 shadow-sm border hover:shadow-md transition-shadow">
                <value.icon className="h-8 w-8 text-blue-600 mb-3" />
                <h3 className="font-semibold text-gray-900 mb-2">{value.title}</h3>
                <p className="text-gray-600 text-sm leading-relaxed">{value.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* History Timeline */}
      <section className="py-16">
        <div className="container mx-auto px-4">
          <div className="text-center mb-12">
            <h2 className="text-3xl font-bold text-gray-900">Our Journey</h2>
            <p className="text-gray-600 mt-3">Milestones that shaped our institution</p>
          </div>
          <div className="max-w-3xl mx-auto">
            <div className="relative">
              <div className="absolute left-8 top-0 bottom-0 w-0.5 bg-blue-200" />
              <div className="space-y-8">
                {milestones.map((milestone, i) => (
                  <div key={milestone.year} className="flex gap-6">
                    <div className="relative flex-shrink-0">
                      <div className="h-16 w-16 rounded-full bg-blue-600 text-white flex items-center justify-center font-bold text-sm z-10 relative">
                        {milestone.year}
                      </div>
                    </div>
                    <div className="bg-white rounded-xl p-5 shadow-sm border flex-1">
                      <h3 className="font-semibold text-gray-900">{milestone.event}</h3>
                      <p className="text-gray-600 text-sm mt-1">{milestone.description}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Leadership */}
      <section className="py-16 bg-gray-50">
        <div className="container mx-auto px-4">
          <div className="text-center mb-12">
            <h2 className="text-3xl font-bold text-gray-900">Leadership Team</h2>
            <p className="text-gray-600 mt-3">Experienced educators guiding our institution</p>
          </div>
          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6 max-w-5xl mx-auto">
            {leadership.map((person) => (
              <Card key={person.name}>
                <CardContent className="p-6 text-center">
                  <div className="h-20 w-20 bg-blue-100 rounded-full mx-auto mb-4 flex items-center justify-center">
                    <Users className="h-10 w-10 text-blue-600" />
                  </div>
                  <h3 className="font-semibold text-gray-900">{person.name}</h3>
                  <p className="text-blue-600 text-sm font-medium mt-1">{person.role}</p>
                  <p className="text-gray-500 text-xs mt-1">{person.qualification}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* Accreditations */}
      <section className="py-16">
        <div className="container mx-auto px-4">
          <div className="max-w-3xl mx-auto">
            <div className="text-center mb-10">
              <h2 className="text-3xl font-bold text-gray-900">Accreditations & Affiliations</h2>
              <p className="text-gray-600 mt-3">Recognized by leading educational authorities</p>
            </div>
            <div className="grid md:grid-cols-2 gap-4">
              {accreditations.map((acc) => (
                <div key={acc} className="flex items-center gap-3 bg-green-50 border border-green-100 rounded-lg p-4">
                  <CheckCircle className="h-5 w-5 text-green-500 flex-shrink-0" />
                  <span className="text-gray-700 text-sm font-medium">{acc}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="py-16 bg-blue-700 text-white">
        <div className="container mx-auto px-4 text-center">
          <h2 className="text-3xl font-bold mb-4">Ready to Join Our School Family?</h2>
          <p className="text-blue-200 text-lg mb-8 max-w-xl mx-auto">
            Give your child the gift of quality education. Apply for admission today.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Link href={`/${schoolSlug}/admissions/apply`}>
              <Button size="lg" className="bg-white text-blue-700 hover:bg-blue-50 font-semibold">
                Apply for Admission
              </Button>
            </Link>
            <Link href={`/${schoolSlug}/contact`}>
              <Button size="lg" variant="outline" className="border-white text-white hover:bg-blue-800">
                Contact Us
              </Button>
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
