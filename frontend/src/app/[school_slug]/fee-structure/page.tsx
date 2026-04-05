"use client";

import { useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { DollarSign, CheckCircle, Info, ArrowRight, Download, Calculator } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

const feeStructure = [
  {
    level: "Pre-Primary",
    grades: "Nursery, Prep, KG",
    color: "bg-pink-50 border-pink-200",
    headerColor: "bg-pink-500",
    fees: [
      { name: "Monthly Tuition Fee", amount: "Rs. 3,500" },
      { name: "Admission Fee (One-time)", amount: "Rs. 5,000" },
      { name: "Annual Charges", amount: "Rs. 2,000" },
      { name: "Stationery / Activity", amount: "Rs. 500/month" },
    ],
    total: "Rs. 4,000/month",
  },
  {
    level: "Primary",
    grades: "Grade 1 – Grade 5",
    color: "bg-blue-50 border-blue-200",
    headerColor: "bg-blue-500",
    fees: [
      { name: "Monthly Tuition Fee", amount: "Rs. 4,500" },
      { name: "Admission Fee (One-time)", amount: "Rs. 6,000" },
      { name: "Annual Charges", amount: "Rs. 3,000" },
      { name: "Lab / Computer Fee", amount: "Rs. 500/month" },
    ],
    total: "Rs. 5,000/month",
  },
  {
    level: "Middle",
    grades: "Grade 6 – Grade 8",
    color: "bg-purple-50 border-purple-200",
    headerColor: "bg-purple-500",
    fees: [
      { name: "Monthly Tuition Fee", amount: "Rs. 6,000" },
      { name: "Admission Fee (One-time)", amount: "Rs. 7,000" },
      { name: "Annual Charges", amount: "Rs. 4,000" },
      { name: "Lab / Computer Fee", amount: "Rs. 800/month" },
    ],
    total: "Rs. 6,800/month",
  },
  {
    level: "Secondary",
    grades: "Grade 9 – Grade 10",
    color: "bg-orange-50 border-orange-200",
    headerColor: "bg-orange-500",
    fees: [
      { name: "Monthly Tuition Fee", amount: "Rs. 8,000" },
      { name: "Admission Fee (One-time)", amount: "Rs. 8,000" },
      { name: "Annual Charges", amount: "Rs. 5,000" },
      { name: "Lab / Science Fee", amount: "Rs. 1,000/month" },
    ],
    total: "Rs. 9,000/month",
  },
  {
    level: "Higher Secondary",
    grades: "Grade 11 – Grade 12",
    color: "bg-teal-50 border-teal-200",
    headerColor: "bg-teal-500",
    fees: [
      { name: "Monthly Tuition Fee", amount: "Rs. 10,000" },
      { name: "Admission Fee (One-time)", amount: "Rs. 10,000" },
      { name: "Annual Charges", amount: "Rs. 6,000" },
      { name: "Lab / Practical Fee", amount: "Rs. 1,500/month" },
    ],
    total: "Rs. 11,500/month",
  },
];

const additionalFees = [
  { name: "School Uniform (per set)", amount: "Rs. 1,500" },
  { name: "School Bag", amount: "Rs. 1,200" },
  { name: "Books & Syllabus (approx.)", amount: "Rs. 2,000–5,000" },
  { name: "School Transport (optional)", amount: "Rs. 1,500–3,000/month" },
  { name: "Hostel (optional)", amount: "Rs. 12,000/month" },
  { name: "Sports Fee (optional)", amount: "Rs. 500/month" },
];

const paymentPolicies = [
  "Fee is due by the 10th of each month",
  "Late fee surcharge of Rs. 200 applies after due date",
  "2 months' notice required for leaving school",
  "Admission fee is non-refundable",
  "Discounts available for siblings (10% for 2nd child, 15% for 3rd+)",
  "Need-based scholarships available — apply at the school office",
  "Fee can be paid via bank transfer, online portal, or school cashier",
];

export default function FeeStructurePage() {
  const params = useParams();
  const schoolSlug = params.school_slug as string;
  const [activeLevel, setActiveLevel] = useState<string | null>(null);

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Hero */}
      <section className="bg-gradient-to-br from-green-700 to-teal-700 text-white py-16">
        <div className="container mx-auto px-4 text-center">
          <DollarSign className="h-12 w-12 mx-auto mb-4 opacity-80" />
          <h1 className="text-4xl font-bold mb-3">Fee Structure</h1>
          <p className="text-green-100 text-lg max-w-xl mx-auto">
            Transparent fee information for all grade levels — Academic Year 2024–25
          </p>
        </div>
      </section>

      {/* Important Notice */}
      <div className="bg-yellow-50 border-b border-yellow-200">
        <div className="container mx-auto px-4 py-3">
          <div className="flex items-start gap-2 text-yellow-800 text-sm">
            <Info className="h-4 w-4 mt-0.5 flex-shrink-0 text-yellow-600" />
            <span>
              <strong>Note:</strong> Fees shown are for the current academic year. Please contact the school office for the most up-to-date information.
              Siblings and scholarship discounts are applied at the time of enrollment.
            </span>
          </div>
        </div>
      </div>

      {/* Fee Tables */}
      <section className="py-12">
        <div className="container mx-auto px-4">
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {feeStructure.map((level) => (
              <Card key={level.level} className={`border-2 ${level.color} overflow-hidden hover:shadow-lg transition-shadow`}>
                <div className={`${level.headerColor} text-white px-5 py-4`}>
                  <h3 className="font-bold text-lg">{level.level}</h3>
                  <p className="text-white/80 text-sm">{level.grades}</p>
                </div>
                <CardContent className="p-5">
                  <div className="space-y-2.5 mb-4">
                    {level.fees.map((fee) => (
                      <div key={fee.name} className="flex justify-between items-center">
                        <span className="text-gray-600 text-sm">{fee.name}</span>
                        <span className="font-medium text-gray-900 text-sm">{fee.amount}</span>
                      </div>
                    ))}
                  </div>
                  <div className="border-t pt-3 flex justify-between items-center">
                    <span className="font-semibold text-gray-700 text-sm">Monthly Total</span>
                    <span className="font-bold text-green-600">{level.total}</span>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* Additional Fees */}
      <section className="py-10 bg-white">
        <div className="container mx-auto px-4">
          <div className="max-w-3xl mx-auto">
            <h2 className="text-2xl font-bold text-gray-900 mb-6">Additional / Optional Charges</h2>
            <div className="grid md:grid-cols-2 gap-3">
              {additionalFees.map((fee) => (
                <div key={fee.name} className="flex justify-between items-center bg-gray-50 rounded-lg px-4 py-3 border">
                  <span className="text-gray-700 text-sm">{fee.name}</span>
                  <span className="font-semibold text-gray-900 text-sm">{fee.amount}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Payment Policy */}
      <section className="py-10 bg-gray-50">
        <div className="container mx-auto px-4">
          <div className="max-w-3xl mx-auto">
            <h2 className="text-2xl font-bold text-gray-900 mb-6">Payment Policy</h2>
            <div className="space-y-3">
              {paymentPolicies.map((policy, i) => (
                <div key={i} className="flex items-start gap-3 bg-white rounded-lg px-4 py-3 border">
                  <CheckCircle className="h-5 w-5 text-green-500 flex-shrink-0 mt-0.5" />
                  <span className="text-gray-700 text-sm">{policy}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Scholarships */}
      <section className="py-10 bg-blue-700 text-white">
        <div className="container mx-auto px-4 text-center max-w-2xl">
          <Calculator className="h-10 w-10 mx-auto mb-3 opacity-80" />
          <h2 className="text-2xl font-bold mb-3">Scholarships & Financial Aid</h2>
          <p className="text-blue-200 mb-6">
            We believe every deserving child should have access to quality education.
            Merit-based and need-based scholarships are available. Apply now.
          </p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <Link href={`/${schoolSlug}/admissions/apply`}>
              <Button size="lg" className="bg-white text-blue-700 hover:bg-blue-50 font-semibold">
                Apply for Scholarship <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            </Link>
            <Link href={`/${schoolSlug}/contact`}>
              <Button size="lg" variant="outline" className="border-white text-white hover:bg-blue-800">
                Contact Finance Office
              </Button>
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
