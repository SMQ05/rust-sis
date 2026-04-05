"use client";

import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Globe,
  Brain,
  Sparkles,
  CheckCircle2,
  Lock,
  Zap,
  ArrowRight,
  Package,
  DollarSign,
  Users,
  Star,
} from "lucide-react";

const addons = [
  {
    id: "website",
    icon: Globe,
    name: "School Website",
    tagline: "Public-facing school website with admission portal",
    status: "active",
    billing: "PKR 20,000/year or $100 USD/year",
    billingType: "flat",
    color: "blue",
    features: [
      "Full public school website",
      "Online admission application",
      "Notice board & gallery",
      "News, events & faculty directory",
      "Custom domain support",
      "SEO optimized",
    ],
    manageHref: "/admin/website",
    upgradeHref: "/admin/website/addon",
  },
  {
    id: "ai",
    icon: Brain,
    name: "Kynex Intelligence",
    tagline: "AI-powered academic operating system for every role",
    status: "inactive",
    billing: "~$30/month for 500 students",
    billingType: "pay_per_student",
    color: "purple",
    features: [
      "Predictive at-risk student radar",
      "AI lesson planner for teachers",
      "24/7 student Socratic tutor",
      "Parent progress report generation",
      "Conversational data queries",
      "Full audit trail & usage controls",
    ],
    manageHref: "/institute-owner/ai",
    upgradeHref: "/admin/addons/ai",
  },
];

const colorConfig: Record<string, { bg: string; text: string; border: string; badge: string; btn: string }> = {
  blue: {
    bg: "bg-blue-50",
    text: "text-blue-600",
    border: "border-blue-200",
    badge: "bg-blue-100 text-blue-700",
    btn: "bg-blue-600 hover:bg-blue-700",
  },
  purple: {
    bg: "bg-purple-50",
    text: "text-purple-600",
    border: "border-purple-200",
    badge: "bg-purple-100 text-purple-700",
    btn: "bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-700 hover:to-blue-700",
  },
};

export default function AdminAddonsPage() {
  const router = useRouter();

  return (
    <div className="p-6 space-y-6 max-w-4xl">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
          <Package className="h-6 w-6 text-gray-600" />
          Addons & Integrations
        </h1>
        <p className="text-sm text-gray-500 mt-1">
          Extend Kynex SIS with powerful addons — pay only for what you use
        </p>
      </div>

      {/* Pricing Philosophy Banner */}
      <div className="p-4 bg-gradient-to-r from-gray-900 to-gray-800 rounded-xl text-white flex items-center gap-4">
        <div className="p-2 bg-white/10 rounded-lg">
          <DollarSign className="h-6 w-6 text-yellow-300" />
        </div>
        <div>
          <p className="font-semibold">Transparent, Flexible Pricing</p>
          <p className="text-sm text-gray-300">
            Addons are optional. Pay flat-rate for website hosting or pay-per-student for AI.
            No hidden fees. Cancel anytime.
          </p>
        </div>
      </div>

      {/* Addon Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {addons.map((addon) => {
          const c = colorConfig[addon.color];
          const Icon = addon.icon;
          const isActive = addon.status === "active";

          return (
            <Card
              key={addon.id}
              className={`border-2 ${isActive ? c.border : "border-gray-200"} overflow-hidden`}
            >
              {/* Card Header */}
              <div className={`p-5 ${isActive ? c.bg : "bg-gray-50"}`}>
                <div className="flex items-start justify-between mb-3">
                  <div className={`p-2.5 rounded-xl bg-white shadow-sm`}>
                    <Icon className={`h-6 w-6 ${c.text}`} />
                  </div>
                  {isActive ? (
                    <Badge className="bg-green-100 text-green-700 border-green-200">
                      <CheckCircle2 className="h-3 w-3 mr-1" />
                      Active
                    </Badge>
                  ) : (
                    <Badge className="bg-gray-100 text-gray-500 border-gray-200">
                      <Lock className="h-3 w-3 mr-1" />
                      Not Purchased
                    </Badge>
                  )}
                </div>
                <h2 className="text-lg font-bold text-gray-900">{addon.name}</h2>
                <p className="text-sm text-gray-600 mt-0.5">{addon.tagline}</p>
                <div className={`mt-3 inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium ${c.badge}`}>
                  {addon.billingType === "pay_per_student" ? (
                    <Users className="h-3 w-3" />
                  ) : (
                    <DollarSign className="h-3 w-3" />
                  )}
                  {addon.billing}
                </div>
              </div>

              {/* Features */}
              <CardContent className="p-5">
                <ul className="space-y-2 mb-5">
                  {addon.features.map((f) => (
                    <li key={f} className="flex items-center gap-2 text-sm text-gray-700">
                      <CheckCircle2 className={`h-4 w-4 flex-shrink-0 ${isActive ? c.text : "text-gray-300"}`} />
                      {f}
                    </li>
                  ))}
                </ul>

                <div className="flex gap-2">
                  {isActive ? (
                    <>
                      <Button
                        className={`flex-1 ${c.btn} text-white`}
                        size="sm"
                        onClick={() => router.push(addon.manageHref)}
                      >
                        Manage Addon
                        <ArrowRight className="h-4 w-4 ml-1" />
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => router.push(addon.upgradeHref)}
                      >
                        Billing
                      </Button>
                    </>
                  ) : (
                    <Button
                      className={`w-full ${c.btn} text-white`}
                      size="sm"
                      onClick={() => router.push(addon.upgradeHref)}
                    >
                      <Zap className="h-4 w-4 mr-2" />
                      {addon.id === "ai" ? "Activate Kynex Intelligence" : "Purchase Addon"}
                      <ArrowRight className="h-4 w-4 ml-1" />
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Coming Soon */}
      <Card className="border-dashed border-gray-300">
        <CardContent className="p-6 text-center">
          <Star className="h-8 w-8 text-gray-300 mx-auto mb-3" />
          <h3 className="font-semibold text-gray-600">More Addons Coming Soon</h3>
          <p className="text-sm text-gray-400 mt-1">
            WhatsApp Integration · SMS Gateway · Biometric Sync · Video Classes · Parent App
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
