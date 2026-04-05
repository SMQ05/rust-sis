"use client";

import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  BrainCircuit,
  Lock,
  Sparkles,
  BarChart3,
  TrendingUp,
  Users,
  AlertTriangle,
  MessageSquare,
  Zap,
  CheckCircle2,
  ArrowRight,
} from "lucide-react";

const previewFeatures = [
  {
    icon: AlertTriangle,
    title: "Predictive At-Risk Radar",
    desc: "Identify students likely to fail before exam season — based on attendance + grade trends.",
    color: "red",
  },
  {
    icon: TrendingUp,
    title: "Fee Default Predictor",
    desc: "Know which families will miss payments before they do — and send proactive reminders.",
    color: "orange",
  },
  {
    icon: BarChart3,
    title: "Executive AI Briefings",
    desc: "Receive a weekly natural-language summary of your school's academic and operational health.",
    color: "blue",
  },
  {
    icon: MessageSquare,
    title: "Conversational Data Queries",
    desc: 'Ask in plain English: "Which Grade 9 students failed Math but have over 90% attendance?"',
    color: "purple",
  },
  {
    icon: Users,
    title: "Enrollment Trend Forecasting",
    desc: "Predict next term's enrollment based on historical patterns and current inquiry rates.",
    color: "green",
  },
];

const colorMap: Record<string, string> = {
  red: "bg-red-100 text-red-600",
  orange: "bg-orange-100 text-orange-600",
  blue: "bg-blue-100 text-blue-600",
  purple: "bg-purple-100 text-purple-600",
  green: "bg-green-100 text-green-600",
};

export default function AdminAIReportsPage() {
  const router = useRouter();

  return (
    <div className="min-h-[80vh] flex flex-col items-center justify-center px-4 py-16 text-center max-w-4xl mx-auto">
      {/* Lock icon */}
      <div className="relative mb-6">
        <div className="w-20 h-20 bg-gradient-to-br from-blue-600 to-purple-600 rounded-2xl flex items-center justify-center mx-auto shadow-xl">
          <BrainCircuit className="h-10 w-10 text-white" />
        </div>
        <div className="absolute -top-2 -right-2 w-8 h-8 bg-white rounded-full flex items-center justify-center shadow-md border">
          <Lock className="h-4 w-4 text-gray-500" />
        </div>
      </div>

      <Badge className="mb-4 bg-blue-100 text-blue-700 border-blue-200 px-4 py-1 text-sm">
        <Sparkles className="h-3.5 w-3.5 mr-1.5" />
        Kynex Intelligence — Premium Addon
      </Badge>

      <h1 className="text-3xl font-bold text-gray-900 mb-3 max-w-xl">
        AI-Powered Reports & Insights
      </h1>
      <p className="text-gray-500 max-w-lg mb-8 text-base">
        Unlock predictive analytics, automated executive briefings, and conversational data
        queries — all powered by <strong>Kynex Intelligence</strong>.
      </p>

      {/* Pricing pill */}
      <div className="bg-gradient-to-r from-purple-50 to-blue-50 border border-purple-200 rounded-2xl px-6 py-4 mb-10 inline-block">
        <p className="text-sm text-gray-500 mb-0.5">Pay-as-you-go</p>
        <p className="text-3xl font-bold text-gray-900">
          ~$30
          <span className="text-base font-normal text-gray-500"> / 500 students / month</span>
        </p>
        <p className="text-xs text-gray-400 mt-1">$0.06 per student · No contract · Cancel anytime</p>
      </div>

      {/* Feature preview grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 w-full mb-10">
        {previewFeatures.map(({ icon: Icon, title, desc, color }) => (
          <Card key={title} className="text-left hover:shadow-md transition-shadow">
            <CardContent className="p-5">
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center mb-3 ${colorMap[color]}`}>
                <Icon className="h-5 w-5" />
              </div>
              <h3 className="font-semibold text-gray-900 mb-1 text-sm">{title}</h3>
              <p className="text-xs text-gray-500">{desc}</p>
            </CardContent>
          </Card>
        ))}
        {/* Blurred placeholder card */}
        <Card className="text-left relative overflow-hidden">
          <div className="absolute inset-0 bg-white/80 backdrop-blur-sm flex items-center justify-center z-10">
            <div className="text-center">
              <Lock className="h-6 w-6 text-gray-400 mx-auto mb-2" />
              <p className="text-xs text-gray-500">+12 more features</p>
            </div>
          </div>
          <CardContent className="p-5 blur-sm select-none pointer-events-none">
            <div className="w-10 h-10 rounded-xl bg-gray-100 mb-3" />
            <div className="h-4 bg-gray-200 rounded w-3/4 mb-2" />
            <div className="h-3 bg-gray-100 rounded w-full" />
            <div className="h-3 bg-gray-100 rounded w-5/6 mt-1" />
          </CardContent>
        </Card>
      </div>

      {/* What's included checklist */}
      <div className="bg-gray-50 rounded-2xl p-6 w-full max-w-xl mb-8 text-left">
        <h3 className="font-semibold text-gray-900 mb-3">Management Layer includes:</h3>
        <div className="space-y-2">
          {[
            "Predictive at-risk student detection",
            "Fee default probability scoring",
            "Weekly AI-generated executive briefings",
            "Plain-English data queries (semantic SQL)",
            "Enrollment forecasting & trend analysis",
            "Behavior pattern analysis across grades",
          ].map((item) => (
            <div key={item} className="flex items-center gap-2 text-sm text-gray-700">
              <CheckCircle2 className="h-4 w-4 text-green-500 flex-shrink-0" />
              {item}
            </div>
          ))}
        </div>
      </div>

      {/* CTA buttons */}
      <div className="flex flex-col sm:flex-row gap-3">
        <Button
          size="lg"
          onClick={() => router.push("/admin/addons/ai")}
          className="bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 text-white shadow-lg"
        >
          <Zap className="h-5 w-5 mr-2" />
          Activate Kynex Intelligence
          <ArrowRight className="h-4 w-4 ml-2" />
        </Button>
        <Button
          variant="outline"
          size="lg"
          onClick={() => router.push("/admin")}
        >
          Back to Dashboard
        </Button>
      </div>
    </div>
  );
}
