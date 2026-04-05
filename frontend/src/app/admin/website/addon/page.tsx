"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Globe,
  CheckCircle,
  Star,
  Calendar,
  CreditCard,
  RefreshCw,
  AlertCircle,
  ExternalLink,
  Package,
  Zap,
  Shield,
  BarChart3,
  Users,
  Image,
  Bell,
  Award,
  Clock,
  DollarSign,
} from "lucide-react";

const features = [
  { icon: Globe, label: "Custom Domain Support", desc: "Connect your own domain (e.g. yourschool.edu.pk)" },
  { icon: Star, label: "Full Public Website", desc: "Home, About, Admissions, Gallery, Contact & more" },
  { icon: Users, label: "Online Admission Portal", desc: "Students can apply and check status online" },
  { icon: Bell, label: "Notice Board", desc: "Publish notices, circulars and announcements" },
  { icon: Image, label: "Photo Gallery", desc: "Showcase school events and activities" },
  { icon: BarChart3, label: "News & Events", desc: "Keep parents updated with latest news" },
  { icon: Shield, label: "SEO Optimized", desc: "Built for Google — attract more admissions" },
  { icon: Zap, label: "Fast & Mobile-Ready", desc: "Optimized for speed and all screen sizes" },
  { icon: Award, label: "Faculty Directory", desc: "Showcase your teaching staff" },
  { icon: Package, label: "Fee Structure Page", desc: "Transparent fee information for parents" },
];

const plans = [
  {
    currency: "PKR",
    symbol: "₨",
    price: "20,000",
    period: "per year",
    label: "Pakistan",
    flag: "🇵🇰",
    color: "green",
    monthly_equiv: "~₨1,667/month",
    highlight: false,
  },
  {
    currency: "USD",
    symbol: "$",
    price: "100",
    period: "per year",
    label: "International",
    flag: "🌍",
    color: "blue",
    monthly_equiv: "~$8.33/month",
    highlight: true,
  },
];

export default function AddonPage() {
  const [isActive] = useState(true);
  const [billingCycle] = useState("yearly");
  const [currency] = useState("PKR");
  const [renewLoading, setRenewLoading] = useState(false);
  const [cancelConfirm, setCancelConfirm] = useState(false);

  const subscription = {
    status: "active",
    plan: "Website Addon",
    currency: "PKR",
    amount: "20,000",
    billing_cycle: "yearly",
    start_date: "2025-01-01",
    end_date: "2026-01-01",
    days_remaining: 286,
    auto_renew: true,
    domain: "kynexschool.edu.pk",
    custom_domain_connected: false,
  };

  const handleRenew = async () => {
    setRenewLoading(true);
    await new Promise((r) => setTimeout(r, 1500));
    setRenewLoading(false);
  };

  const daysPercent = Math.round((subscription.days_remaining / 365) * 100);

  return (
    <div className="p-6 space-y-6 max-w-5xl">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Website Addon</h1>
        <p className="text-sm text-gray-500 mt-1">
          Manage your school website subscription and billing
        </p>
      </div>

      {/* Current Subscription Status */}
      <Card className="border-green-200 bg-green-50">
        <CardContent className="p-6">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-start gap-4">
              <div className="p-3 bg-green-100 rounded-xl">
                <Globe className="h-8 w-8 text-green-600" />
              </div>
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <h2 className="text-lg font-semibold text-gray-900">School Website Addon</h2>
                  <Badge className="bg-green-100 text-green-700 border-green-200">
                    <CheckCircle className="h-3 w-3 mr-1" />
                    Active
                  </Badge>
                </div>
                <p className="text-sm text-gray-600">
                  Your school website is live and accessible to the public
                </p>
                <div className="flex items-center gap-4 mt-3 text-sm text-gray-500">
                  <span className="flex items-center gap-1">
                    <Calendar className="h-4 w-4" />
                    Expires: {new Date(subscription.end_date).toLocaleDateString("en-PK", {
                      day: "numeric",
                      month: "long",
                      year: "numeric",
                    })}
                  </span>
                  <span className="flex items-center gap-1">
                    <Clock className="h-4 w-4" />
                    {subscription.days_remaining} days remaining
                  </span>
                </div>
                {/* Progress Bar */}
                <div className="mt-3 w-64">
                  <div className="flex justify-between text-xs text-gray-400 mb-1">
                    <span>Subscription Progress</span>
                    <span>{daysPercent}% remaining</span>
                  </div>
                  <div className="h-2 bg-gray-200 rounded-full">
                    <div
                      className="h-2 bg-green-500 rounded-full"
                      style={{ width: `${daysPercent}%` }}
                    />
                  </div>
                </div>
              </div>
            </div>
            <div className="text-right flex-shrink-0">
              <p className="text-3xl font-bold text-gray-900">₨{subscription.amount}</p>
              <p className="text-sm text-gray-500">per year</p>
              <Button
                className="mt-3 bg-green-600 hover:bg-green-700"
                size="sm"
                onClick={handleRenew}
                disabled={renewLoading}
              >
                {renewLoading ? (
                  <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                ) : (
                  <RefreshCw className="h-4 w-4 mr-2" />
                )}
                {renewLoading ? "Processing..." : "Renew Now"}
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Domain Info */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Globe className="h-5 w-5" />
            Domain & Access
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-4 bg-gray-50 rounded-lg">
              <p className="text-xs text-gray-500 mb-1">Default Website URL</p>
              <p className="font-mono text-sm text-blue-600">
                https://sis.kynex.app/kynex-school
              </p>
              <Button variant="ghost" size="sm" className="mt-2 h-7 text-xs">
                <ExternalLink className="h-3 w-3 mr-1" />
                Open Website
              </Button>
            </div>
            <div className="p-4 bg-gray-50 rounded-lg">
              <p className="text-xs text-gray-500 mb-1">Custom Domain</p>
              {subscription.custom_domain_connected ? (
                <p className="font-mono text-sm text-green-600">{subscription.domain}</p>
              ) : (
                <div>
                  <div className="flex items-center gap-2 mb-2">
                    <AlertCircle className="h-4 w-4 text-amber-500" />
                    <p className="text-sm text-amber-600">Not connected</p>
                  </div>
                  <Button size="sm" className="h-7 text-xs bg-blue-600 hover:bg-blue-700">
                    Connect Domain
                  </Button>
                </div>
              )}
            </div>
          </div>

          <div className="p-4 border border-blue-100 bg-blue-50 rounded-lg">
            <div className="flex items-start gap-3">
              <AlertCircle className="h-5 w-5 text-blue-500 flex-shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-medium text-blue-800">How to connect your custom domain</p>
                <ol className="text-xs text-blue-700 mt-1 space-y-1 list-decimal ml-4">
                  <li>Purchase a domain from a registrar (e.g. Namecheap, GoDaddy)</li>
                  <li>Add a CNAME record pointing to: <code className="bg-blue-100 px-1 rounded">website.kynex.app</code></li>
                  <li>Enter your domain in Settings → Website Settings → Custom Domain</li>
                  <li>SSL certificate will be auto-provisioned within 24 hours</li>
                </ol>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Pricing Plans */}
      <div>
        <h2 className="text-lg font-semibold text-gray-900 mb-4">Pricing Plans</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {plans.map((plan) => (
            <Card
              key={plan.currency}
              className={`relative ${
                plan.highlight
                  ? "border-blue-400 ring-2 ring-blue-200"
                  : "border-gray-200"
              }`}
            >
              {plan.highlight && (
                <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                  <Badge className="bg-blue-600 text-white px-3">Most Popular</Badge>
                </div>
              )}
              <CardContent className="p-6">
                <div className="flex items-center gap-2 mb-4">
                  <span className="text-2xl">{plan.flag}</span>
                  <div>
                    <p className="font-semibold text-gray-900">{plan.label}</p>
                    <p className="text-xs text-gray-500">Billed in {plan.currency}</p>
                  </div>
                </div>
                <div className="mb-1">
                  <span className="text-4xl font-bold text-gray-900">
                    {plan.symbol}{plan.price}
                  </span>
                  <span className="text-gray-500 ml-2">{plan.period}</span>
                </div>
                <p className="text-sm text-gray-400 mb-6">{plan.monthly_equiv}</p>

                <Button
                  className={`w-full ${
                    subscription.currency === plan.currency
                      ? "bg-gray-100 text-gray-600 cursor-default"
                      : plan.highlight
                      ? "bg-blue-600 hover:bg-blue-700"
                      : "bg-green-600 hover:bg-green-700"
                  }`}
                  disabled={subscription.currency === plan.currency}
                >
                  {subscription.currency === plan.currency ? (
                    <>
                      <CheckCircle className="h-4 w-4 mr-2" />
                      Current Plan
                    </>
                  ) : (
                    <>
                      <CreditCard className="h-4 w-4 mr-2" />
                      Switch to {plan.currency}
                    </>
                  )}
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>

      {/* What's Included */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">What&apos;s Included</CardTitle>
          <CardDescription>Everything in the Website Addon package</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {features.map(({ icon: Icon, label, desc }) => (
              <div key={label} className="flex items-start gap-3 p-3 rounded-lg hover:bg-gray-50">
                <div className="p-1.5 bg-blue-100 rounded-lg flex-shrink-0">
                  <Icon className="h-4 w-4 text-blue-600" />
                </div>
                <div>
                  <p className="text-sm font-medium text-gray-900">{label}</p>
                  <p className="text-xs text-gray-500">{desc}</p>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Billing History */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <DollarSign className="h-5 w-5" />
            Billing History
          </CardTitle>
        </CardHeader>
        <CardContent>
          <table className="w-full text-sm">
            <thead>
              <tr className="text-xs text-gray-500 border-b">
                <th className="text-left pb-2">Date</th>
                <th className="text-left pb-2">Description</th>
                <th className="text-left pb-2">Amount</th>
                <th className="text-left pb-2">Status</th>
                <th className="text-left pb-2">Invoice</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {[
                { date: "Jan 1, 2025", desc: "Website Addon – Yearly", amount: "₨20,000", status: "Paid" },
                { date: "Jan 1, 2024", desc: "Website Addon – Yearly", amount: "₨20,000", status: "Paid" },
              ].map((row, i) => (
                <tr key={i} className="py-3">
                  <td className="py-3 text-gray-600">{row.date}</td>
                  <td className="py-3 text-gray-900">{row.desc}</td>
                  <td className="py-3 font-medium text-gray-900">{row.amount}</td>
                  <td className="py-3">
                    <Badge className="bg-green-100 text-green-700 text-xs">{row.status}</Badge>
                  </td>
                  <td className="py-3">
                    <Button variant="ghost" size="sm" className="h-7 text-xs text-blue-600">
                      <ExternalLink className="h-3 w-3 mr-1" />
                      Download
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>

      {/* Danger Zone */}
      <Card className="border-red-200">
        <CardHeader>
          <CardTitle className="text-base text-red-600">Cancel Subscription</CardTitle>
          <CardDescription>
            Your website will be taken offline when the current period ends.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {cancelConfirm ? (
            <div className="p-4 bg-red-50 rounded-lg border border-red-200">
              <p className="text-sm text-red-700 mb-3 font-medium">
                ⚠️ Are you sure? Your public school website will be disabled on{" "}
                {new Date(subscription.end_date).toLocaleDateString("en-PK", {
                  day: "numeric",
                  month: "long",
                  year: "numeric",
                })}
                .
              </p>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  className="border-red-300 text-red-600 hover:bg-red-50"
                >
                  Yes, Cancel Subscription
                </Button>
                <Button
                  size="sm"
                  onClick={() => setCancelConfirm(false)}
                  className="bg-gray-800 hover:bg-gray-900"
                >
                  Keep Subscription
                </Button>
              </div>
            </div>
          ) : (
            <Button
              variant="outline"
              size="sm"
              className="border-red-300 text-red-600 hover:bg-red-50"
              onClick={() => setCancelConfirm(true)}
            >
              Cancel Subscription
            </Button>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
