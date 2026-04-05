"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Brain,
  Sparkles,
  Lock,
  CheckCircle2,
  Zap,
  Users,
  Shield,
  BarChart3,
  BookOpen,
  MessageSquare,
  RefreshCw,
  Globe,
  ChevronDown,
  ChevronUp,
  AlertCircle,
  CreditCard,
  Info,
} from "lucide-react";

const layers = [
  {
    label: "Management & Owner Intelligence",
    target: "Institute Owners, Campus Heads, Admins",
    color: "blue",
    icon: BarChart3,
    features: [
      { name: "Predictive At-Risk Radar", desc: "Continuously scans attendance, grades, and behavior to flag students likely to fail or drop out — before it happens." },
      { name: "Fee Default & Churn Predictor", desc: "Analyzes payment history to predict which families will miss the next installment, enabling proactive, soft reminders." },
      { name: "Automated Executive Briefings", desc: "Generates a weekly, one-page natural-language summary of campus health — no charts to decipher." },
      { name: "Conversational Data Querying", desc: 'Ask in plain English: "Show Grade 9 students who failed Math but have 95%+ attendance." No SQL needed.' },
    ],
  },
  {
    label: "Teacher Intelligence",
    target: "Teaching Staff",
    color: "green",
    icon: BookOpen,
    features: [
      { name: "One-Click Lesson Auto-Planner", desc: "Generates a structured 45-minute lesson plan (objectives, activities, assessment) from a syllabus topic in seconds." },
      { name: "Dynamic Assessment Generator", desc: "Creates MCQs, short-answer questions, and rubrics per topic and difficulty. Teacher must approve before publishing." },
      { name: "Automated Grading Feedback", desc: "Suggests constructive, grammatically correct feedback on student essays. Teacher selects tone and must approve before sending." },
      { name: "Syllabus Optimization Advisor", desc: "Alerts when a teacher falls behind the academic calendar and suggests combined topics or adjusted pacing." },
    ],
  },
  {
    label: "Student Intelligence",
    target: "Enrolled Students (age-gated, parental consent required)",
    color: "purple",
    icon: Brain,
    features: [
      { name: "Socratic Tutor Mode", desc: "Refuses to give direct answers. Asks guiding questions so students discover solutions themselves — builds real understanding." },
      { name: "Concept Simplifier (ELI5)", desc: "Breaks down complex textbook sections using relatable analogies. Restricted from giving personal or non-academic opinions." },
      { name: "Native Language Localization", desc: "Translates and explains advanced English concepts in Roman Urdu or Urdu script — removes the language barrier." },
      { name: "Personalized Revision Planner", desc: "30 days before exams: generates a custom day-by-day study schedule targeting each student's weak topics." },
    ],
  },
  {
    label: "Parent Intelligence",
    target: "Parents & Guardians",
    color: "orange",
    icon: MessageSquare,
    features: [
      { name: "Conversational Progress Reports", desc: "Translates raw grade and attendance data into warm, easy-to-read narrative summaries parents actually understand." },
      { name: "Conflict-Resolution Drafter", desc: "Drafts calm, empathetic replies to emotional parent messages. Staff must review, edit, and manually click Send." },
      { name: "Auto-Translated School Notices", desc: "Instantly translates administrative notices to Urdu in the parent dashboard. Schools can disable per notice." },
    ],
  },
];

const guardrails = [
  { title: "Academic Integrity Lock", desc: "Hardcoded system prompts in every student-facing API call ensure the AI never completes assignments or exams." },
  { title: "Sensitive Subject Ban", desc: "Keyword blocklists for medical advice, psychological terms, self-harm, and politics immediately terminate and flag the query." },
  { title: "Human-in-the-Loop Delivery", desc: "All outbound AI text (feedback, reports, parent messages) stays in 'Draft' state until manually approved by staff." },
  { title: "Cost & Usage Throttling", desc: "Daily API token limits enforced at DB level: Students 10/day · Teachers 50/day · Admins configurable." },
  { title: "Comprehensive Audit Trail", desc: "Every AI interaction is logged immutably in PostgreSQL: user_id, prompt, response, token_count, timestamp." },
  { title: "Total Owner Visibility", desc: "Institute Owners have a dedicated dashboard to monitor all AI usage and can disable the entire AI layer at any time." },
];

const colorMap: Record<string, { bg: string; text: string; border: string; badge: string }> = {
  blue:   { bg: "bg-blue-50",   text: "text-blue-600",   border: "border-blue-200",   badge: "bg-blue-100 text-blue-700" },
  green:  { bg: "bg-green-50",  text: "text-green-600",  border: "border-green-200",  badge: "bg-green-100 text-green-700" },
  purple: { bg: "bg-purple-50", text: "text-purple-600", border: "border-purple-200", badge: "bg-purple-100 text-purple-700" },
  orange: { bg: "bg-orange-50", text: "text-orange-600", border: "border-orange-200", badge: "bg-orange-100 text-orange-700" },
};

export default function AIAddonPage() {
  const router = useRouter();
  const [studentCount, setStudentCount] = useState(500);
  const [activating, setActivating] = useState(false);
  const [expandedLayer, setExpandedLayer] = useState<number | null>(0);

  const pricePerStudent = 0.06; // USD per student per month
  const monthlyPrice = (studentCount * pricePerStudent).toFixed(2);
  const annualPrice = (studentCount * pricePerStudent * 12).toFixed(2);

  const handleActivate = async () => {
    setActivating(true);
    await new Promise((r) => setTimeout(r, 1500));
    setActivating(false);
    router.push("/institute-owner/ai");
  };

  return (
    <div className="p-6 space-y-8 max-w-5xl">

      {/* Hero Banner */}
      <div className="relative rounded-2xl overflow-hidden bg-gradient-to-br from-gray-900 via-purple-950 to-blue-950 p-8 text-white">
        <div className="absolute inset-0 opacity-10 pointer-events-none">
          <div className="absolute top-4 left-4 w-40 h-40 bg-purple-400 rounded-full blur-3xl" />
          <div className="absolute bottom-4 right-4 w-56 h-56 bg-blue-400 rounded-full blur-3xl" />
        </div>
        <div className="relative z-10">
          <div className="flex items-center gap-3 mb-4">
            <div className="p-3 bg-white/10 rounded-xl backdrop-blur-sm">
              <Brain className="h-8 w-8 text-purple-300" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-2xl font-bold">Kynex Intelligence</h1>
                <Badge className="bg-purple-500/30 text-purple-200 border-purple-400/30 text-xs">
                  <Sparkles className="h-3 w-3 mr-1" />
                  AI Addon — Pay as you go
                </Badge>
              </div>
              <p className="text-purple-200 text-sm">Intelligent Academic Operating System</p>
            </div>
          </div>
          <p className="text-white/80 max-w-2xl text-base leading-relaxed mb-6">
            Transform Kynex from a digital filing cabinet into an{" "}
            <strong className="text-white">Intelligent Academic Operating System</strong>.
            Predict dropout risks, automate repetitive admin work, provide 24/7 student tutoring,
            and enable empathetic parent communication — all while remaining{" "}
            <strong className="text-white">100% secure, auditable, and firmly under your control</strong>.
          </p>
          <div className="flex flex-wrap gap-3">
            {[
              { icon: Shield, color: "text-green-400", text: "Human-in-the-loop always" },
              { icon: Lock, color: "text-yellow-400", text: "No homework answers — ever" },
              { icon: Globe, color: "text-blue-400", text: "English + Urdu + Roman Urdu" },
              { icon: Users, color: "text-pink-400", text: "4 user roles supported" },
            ].map(({ icon: Icon, color, text }) => (
              <div key={text} className="flex items-center gap-2 bg-white/10 rounded-lg px-3 py-2 text-sm">
                <Icon className={`h-4 w-4 ${color}`} />
                {text}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* ── PRICING SECTION ── */}
      <Card className="border-purple-300 bg-gradient-to-br from-purple-50 to-blue-50">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-purple-900">
            <CreditCard className="h-5 w-5" />
            Pay-as-you-go Pricing
          </CardTitle>
          <CardDescription className="text-purple-700">
            One simple model. No bundles. No contracts. No surprises.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">

          {/* Pricing Explanation Text */}
          <div className="p-4 bg-white border border-purple-200 rounded-xl space-y-3 text-sm text-gray-700 leading-relaxed">
            <p className="flex items-start gap-2">
              <Info className="h-4 w-4 text-purple-500 mt-0.5 flex-shrink-0" />
              <span>
                <strong>Kynex Intelligence is billed at $0.06 USD per active student per month.</strong>{" "}
                An "active student" is any enrolled student at your institute during the billing month.
                You are only charged for the students on your roll — not for teachers, parents, or admins.
              </span>
            </p>
            <p className="flex items-start gap-2">
              <Info className="h-4 w-4 text-blue-500 mt-0.5 flex-shrink-0" />
              <span>
                A typical school with <strong>500 students</strong> pays approximately{" "}
                <strong>$30 USD per month</strong>. A school with 200 students pays ~$12/month.
                A school with 1,000 students pays ~$60/month. The price scales linearly with your student count.
              </span>
            </p>
            <p className="flex items-start gap-2">
              <Info className="h-4 w-4 text-green-500 mt-0.5 flex-shrink-0" />
              <span>
                Billing is <strong>monthly and usage-based</strong>. There is no annual contract and no
                upfront fee. You can activate or cancel at any time from the Kynex Intelligence dashboard.
                Unused months are not charged.
              </span>
            </p>
          </div>

          {/* Interactive Calculator */}
          <div>
            <Label className="text-sm font-semibold text-gray-800 mb-3 block">
              Estimate Your Monthly Cost
            </Label>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
              <div>
                <div className="flex items-center gap-3 mb-3">
                  <Input
                    type="number"
                    value={studentCount}
                    onChange={(e) => setStudentCount(Math.max(1, parseInt(e.target.value) || 1))}
                    min={1}
                    max={10000}
                    className="w-28 text-center text-xl font-bold border-purple-300 focus-visible:ring-purple-400"
                  />
                  <span className="text-gray-600">students</span>
                </div>
                <input
                  type="range"
                  min={50}
                  max={5000}
                  step={50}
                  value={studentCount}
                  onChange={(e) => setStudentCount(parseInt(e.target.value))}
                  className="w-full accent-purple-600"
                />
                <div className="flex justify-between text-xs text-gray-400 mt-1">
                  <span>50</span>
                  <span>2,500</span>
                  <span>5,000</span>
                </div>
                {/* Quick picks */}
                <div className="flex gap-2 mt-3 flex-wrap">
                  {[200, 500, 1000, 2000].map((n) => (
                    <button
                      key={n}
                      onClick={() => setStudentCount(n)}
                      className={`px-3 py-1 rounded-full text-xs font-medium border transition-all ${
                        studentCount === n
                          ? "bg-purple-600 text-white border-purple-600"
                          : "bg-white text-gray-600 border-gray-300 hover:border-purple-400"
                      }`}
                    >
                      {n}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-3">
                <div className="p-5 bg-white rounded-2xl border-2 border-purple-300 shadow-sm">
                  <p className="text-xs text-gray-500 mb-1">Monthly charge</p>
                  <p className="text-4xl font-bold text-purple-700">${monthlyPrice}</p>
                  <p className="text-sm text-gray-500 mt-1">
                    {studentCount.toLocaleString()} students × $0.06
                  </p>
                </div>
                <div className="p-4 bg-white rounded-xl border border-gray-200">
                  <p className="text-xs text-gray-500 mb-0.5">If you run a full year</p>
                  <p className="text-xl font-semibold text-gray-800">${annualPrice} / year</p>
                  <p className="text-xs text-gray-400">Billed monthly · No annual lock-in</p>
                </div>
              </div>
            </div>
          </div>

          {/* What's included */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2 border-t border-purple-200">
            {[
              "Unlimited AI queries (within daily per-user limits)",
              "All 4 intelligence layers included",
              "Immutable audit trail for every query",
              "Per-role daily usage limits enforced at DB level",
              "Owner kill switch — disable AI at any time",
              "English, Urdu & Roman Urdu language support",
              "Human-in-the-loop delivery for all outbound content",
              "No setup fee — activate instantly",
            ].map((item) => (
              <div key={item} className="flex items-center gap-2 text-sm text-gray-700">
                <CheckCircle2 className="h-4 w-4 text-purple-500 flex-shrink-0" />
                {item}
              </div>
            ))}
          </div>

          {/* CTA */}
          <div className="flex flex-col sm:flex-row gap-3 pt-2">
            <Button
              className="flex-1 bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-700 hover:to-blue-700 text-white shadow-md"
              size="lg"
              onClick={handleActivate}
              disabled={activating}
            >
              {activating ? (
                <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
              ) : (
                <Zap className="h-4 w-4 mr-2" />
              )}
              {activating ? "Activating..." : `Activate for $${monthlyPrice}/month`}
            </Button>
            <Button variant="outline" size="lg">
              Request a Demo
            </Button>
          </div>

          <p className="text-xs text-gray-400 flex items-start gap-1.5">
            <AlertCircle className="h-3.5 w-3.5 text-amber-500 flex-shrink-0 mt-0.5" />
            Billing starts on the day of activation and is prorated for the first month.
            You can cancel anytime from the AI dashboard. No refunds for partial months already billed.
          </p>
        </CardContent>
      </Card>

      {/* 4 Layers Accordion */}
      <div>
        <h2 className="text-xl font-bold text-gray-900 mb-1">The 4 Layers of Kynex Intelligence</h2>
        <p className="text-gray-500 text-sm mb-5">
          All 4 layers are included in the single pay-as-you-go price. No tiers, no feature gating.
        </p>
        <div className="space-y-3">
          {layers.map((layer, i) => {
            const c = colorMap[layer.color];
            const Icon = layer.icon;
            const isOpen = expandedLayer === i;
            return (
              <Card key={i} className={`border ${c.border} overflow-hidden`}>
                <button
                  className="w-full text-left"
                  onClick={() => setExpandedLayer(isOpen ? null : i)}
                >
                  <CardContent className={`p-4 flex items-center justify-between ${c.bg}`}>
                    <div className="flex items-center gap-3">
                      <div className="p-2 rounded-lg bg-white shadow-sm">
                        <Icon className={`h-5 w-5 ${c.text}`} />
                      </div>
                      <div>
                        <p className="font-semibold text-gray-900">{layer.label}</p>
                        <p className="text-xs text-gray-500">For: {layer.target}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 flex-shrink-0">
                      <Badge className={`text-xs ${c.badge}`}>{layer.features.length} features</Badge>
                      {isOpen ? (
                        <ChevronUp className="h-4 w-4 text-gray-400" />
                      ) : (
                        <ChevronDown className="h-4 w-4 text-gray-400" />
                      )}
                    </div>
                  </CardContent>
                </button>
                {isOpen && (
                  <div className="divide-y bg-white">
                    {layer.features.map((f) => (
                      <div key={f.name} className="flex items-start gap-3 p-4">
                        <CheckCircle2 className={`h-4 w-4 mt-0.5 flex-shrink-0 ${c.text}`} />
                        <div>
                          <p className="text-sm font-medium text-gray-900">{f.name}</p>
                          <p className="text-xs text-gray-500 mt-0.5 leading-relaxed">{f.desc}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      </div>

      {/* Guardrails */}
      <Card className="border-amber-200 bg-amber-50">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-amber-900">
            <Shield className="h-5 w-5" />
            Technical Guardrails & Safety Controls
          </CardTitle>
          <CardDescription className="text-amber-700">
            Trust is the product. Kynex AI operates under a strict <strong>Human-in-the-Loop</strong> philosophy.
            Every safeguard below is mandatory architecture — not optional configuration.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {guardrails.map(({ title, desc }) => (
              <div key={title} className="flex items-start gap-3 p-3 bg-white rounded-lg border border-amber-100">
                <Lock className="h-4 w-4 text-amber-600 flex-shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-semibold text-gray-900">{title}</p>
                  <p className="text-xs text-gray-500 mt-0.5 leading-relaxed">{desc}</p>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Bottom CTA */}
      <Card className="bg-gradient-to-r from-purple-600 to-blue-600 border-0 text-white">
        <CardContent className="p-6 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div>
            <h3 className="text-lg font-bold">Ready to transform your school?</h3>
            <p className="text-purple-200 text-sm mt-0.5">
              Pay only for your students · ${monthlyPrice}/month for {studentCount} students · Cancel anytime
            </p>
          </div>
          <Button
            className="bg-white text-purple-700 hover:bg-purple-50 flex-shrink-0"
            onClick={handleActivate}
            disabled={activating}
          >
            {activating ? (
              <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
            ) : (
              <Zap className="h-4 w-4 mr-2" />
            )}
            {activating ? "Activating..." : "Activate Now"}
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
