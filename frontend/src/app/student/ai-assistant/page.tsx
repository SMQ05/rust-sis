"use client";

import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Brain,
  Sparkles,
  Lock,
  BookOpen,
  MessageSquare,
  Calendar,
  TrendingUp,
  Globe,
  ArrowRight,
  CheckCircle2,
  Zap,
} from "lucide-react";

const features = [
  {
    icon: Brain,
    title: "Socratic Tutor Mode",
    desc: "AI that guides you to answers with questions — builds real understanding, not shortcuts.",
    color: "purple",
  },
  {
    icon: BookOpen,
    title: "Concept Simplifier",
    desc: "Complex topics broken down with relatable analogies and simple language.",
    color: "blue",
  },
  {
    icon: Calendar,
    title: "Personalized Revision Planner",
    desc: "Auto-generated day-by-day study schedule based on your weak topics, 30 days before exams.",
    color: "green",
  },
  {
    icon: Globe,
    title: "Roman Urdu / Urdu Support",
    desc: "Explains concepts in your native language — removing the language barrier completely.",
    color: "orange",
  },
  {
    icon: TrendingUp,
    title: "Progress-Aware Assistance",
    desc: "AI that knows your grades and attendance to give you targeted help where you need it most.",
    color: "pink",
  },
  {
    icon: MessageSquare,
    title: "24/7 Academic Support",
    desc: "Always available — get help with any subject, any time, from anywhere.",
    color: "teal",
  },
];

const colorMap: Record<string, string> = {
  purple: "bg-purple-100 text-purple-600",
  blue: "bg-blue-100 text-blue-600",
  green: "bg-green-100 text-green-600",
  orange: "bg-orange-100 text-orange-600",
  pink: "bg-pink-100 text-pink-600",
  teal: "bg-teal-100 text-teal-600",
};

export default function StudentAIAssistantPage() {
  const router = useRouter();
  return (
    <div className="min-h-screen bg-gradient-to-br from-purple-50 via-blue-50 to-white flex flex-col">
      <div className="flex-1 flex flex-col items-center justify-center px-4 py-16 text-center">

        {/* Lock Icon + Badge */}
        <div className="relative mb-6">
          <div className="w-24 h-24 bg-gradient-to-br from-purple-500 to-blue-600 rounded-3xl flex items-center justify-center mx-auto shadow-xl">
            <Brain className="h-12 w-12 text-white" />
          </div>
          <div className="absolute -top-2 -right-2 w-8 h-8 bg-white rounded-full flex items-center justify-center shadow-md">
            <Lock className="h-4 w-4 text-gray-500" />
          </div>
        </div>

        <Badge className="mb-4 bg-purple-100 text-purple-700 border-purple-200 px-4 py-1 text-sm">
          <Sparkles className="h-3.5 w-3.5 mr-1.5" />
          Kynex Intelligence — Premium Addon
        </Badge>

        <h1 className="text-3xl md:text-4xl font-bold text-gray-900 mb-4 max-w-xl">
          Your Personal AI Tutor is Waiting
        </h1>
        <p className="text-lg text-gray-600 max-w-lg mb-8">
          The <strong>Kynex Intelligence</strong> addon unlocks a 24/7 AI academic assistant
          that guides you through concepts, builds personalized study plans, and supports
          you in English or Urdu — all without ever doing your homework for you.
        </p>

        <div className="flex flex-col sm:flex-row gap-3 mb-12">
          <Button
            size="lg"
            onClick={() => router.push("/admin/addons/ai")}
            className="bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-700 hover:to-blue-700 text-white shadow-lg"
          >
            <Zap className="h-5 w-5 mr-2" />
            Activate Kynex Intelligence
            <ArrowRight className="h-4 w-4 ml-2" />
          </Button>
          <Button variant="outline" size="lg" onClick={() => router.push("/student")}>
            Back to Dashboard
          </Button>
        </div>

        {/* Pricing Callout */}
        <div className="bg-white border border-purple-200 rounded-2xl px-6 py-4 mb-12 shadow-sm max-w-sm mx-auto">
          <p className="text-sm text-gray-500 mb-1">Pay-as-you-go pricing</p>
          <p className="text-3xl font-bold text-gray-900">
            ~$30 <span className="text-base font-normal text-gray-500">/ 500 students / month</span>
          </p>
          <p className="text-xs text-gray-400 mt-1">$0.06 per student · Scale as you grow</p>
          <div className="flex items-center gap-2 mt-3 text-xs text-green-700">
            <CheckCircle2 className="h-4 w-4 text-green-500" />
            Only pay for what you use
          </div>
        </div>

        {/* Feature Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 max-w-4xl w-full">
          {features.map(({ icon: Icon, title, desc, color }) => (
            <Card key={title} className="text-left border border-gray-100 hover:border-purple-200 transition-colors">
              <CardContent className="p-5">
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center mb-3 ${colorMap[color]}`}>
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="font-semibold text-gray-900 mb-1">{title}</h3>
                <p className="text-sm text-gray-500">{desc}</p>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Safety note */}
        <div className="mt-10 p-4 bg-amber-50 border border-amber-200 rounded-xl max-w-lg text-left">
          <p className="text-sm font-medium text-amber-800 mb-1">🛡️ Academic Integrity Guaranteed</p>
          <p className="text-xs text-amber-700">
            Kynex AI is hardcoded to <strong>never complete homework or exams</strong> for students.
            It only guides, explains, and encourages — all interactions are logged and visible to teachers.
          </p>
        </div>
      </div>
    </div>
  );
}
