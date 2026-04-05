"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { Calendar, CheckCircle, GraduationCap, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

export default function AdmissionsPage() {
  const params = useParams();
  const schoolSlug = params.school_slug as string;

  const requirements = [
    "Completed application form",
    "Birth certificate",
    "Previous school records",
    "Passport-sized photographs",
    "Parent/guardian ID",
  ];

  const grades = [
    "Nursery", "Kindergarten", "Grade 1", "Grade 2", "Grade 3", 
    "Grade 4", "Grade 5", "Grade 6", "Grade 7", "Grade 8", 
    "Grade 9", "Grade 10", "Grade 11", "Grade 12"
  ];

  const timeline = [
    { phase: "Phase 1", date: "January - February", description: "Application submission" },
    { phase: "Phase 2", date: "March", description: "Entrance test & interview" },
    { phase: "Phase 3", date: "April", description: "Results announcement" },
    { phase: "Phase 4", date: "May - June", description: "Fee submission & enrollment" },
  ];

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Hero */}
      <section className="bg-blue-600 text-white py-20">
        <div className="container mx-auto px-4 text-center">
          <GraduationCap className="h-16 w-16 mx-auto mb-4" />
          <h1 className="text-4xl font-bold mb-4">Admissions</h1>
          <p className="text-xl text-blue-100 max-w-2xl mx-auto">
            Join our community of learners and give your child the best start in life.
          </p>
          <div className="mt-8">
            <Link href={`/${schoolSlug}/admissions/apply`}>
              <Button size="lg" className="bg-white text-blue-600 hover:bg-blue-50">
                Apply Now <ArrowRight className="ml-2 h-5 w-5" />
              </Button>
            </Link>
          </div>
        </div>
      </section>

      {/* Programs */}
      <section className="py-16">
        <div className="container mx-auto px-4">
          <h2 className="text-3xl font-bold text-center mb-12">Programs Offered</h2>
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {grades.slice(0, 6).map((grade, index) => (
              <Card key={index}>
                <CardContent className="p-6 text-center">
                  <h3 className="font-semibold text-lg">{grade}</h3>
                  <p className="text-gray-500 text-sm mt-2">Quality education with experienced faculty</p>
                </CardContent>
              </Card>
            ))}
          </div>
          <p className="text-center text-gray-500 mt-4">
            And more grades available... Contact us for details.
          </p>
        </div>
      </section>

      {/* Requirements */}
      <section className="py-16 bg-white">
        <div className="container mx-auto px-4">
          <div className="max-w-3xl mx-auto">
            <h2 className="text-3xl font-bold text-center mb-12">Admission Requirements</h2>
            <div className="grid md:grid-cols-2 gap-4">
              {requirements.map((req, index) => (
                <div key={index} className="flex items-center gap-3 p-4 bg-gray-50 rounded-lg">
                  <CheckCircle className="h-5 w-5 text-green-500 flex-shrink-0" />
                  <span>{req}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Timeline */}
      <section className="py-16 bg-gray-50">
        <div className="container mx-auto px-4">
          <h2 className="text-3xl font-bold text-center mb-12">Admission Timeline</h2>
          <div className="max-w-4xl mx-auto">
            <div className="grid md:grid-cols-4 gap-6">
              {timeline.map((item, index) => (
                <div key={index} className="text-center">
                  <div className="w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-4">
                    <Calendar className="h-8 w-8 text-blue-600" />
                  </div>
                  <h3 className="font-semibold text-blue-600">{item.phase}</h3>
                  <p className="text-sm font-medium mt-2">{item.date}</p>
                  <p className="text-sm text-gray-500 mt-1">{item.description}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="py-16 bg-blue-600 text-white">
        <div className="container mx-auto px-4 text-center">
          <h2 className="text-3xl font-bold mb-4">Ready to Apply?</h2>
          <p className="text-xl text-blue-100 mb-8">
            Take the first step towards your child's bright future.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Link href={`/${schoolSlug}/admissions/apply`}>
              <Button size="lg" className="bg-white text-blue-600 hover:bg-blue-50">
                Apply Now
              </Button>
            </Link>
            <Link href={`/${schoolSlug}/contact`}>
              <Button size="lg" variant="outline" className="border-white text-white hover:bg-blue-700">
                Contact Admissions
              </Button>
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
