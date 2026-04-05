"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Loader2, Check, Building2, Globe, ArrowLeft, Mail, CheckCircle, Smartphone, MessageSquare, Bot, Mail as MailIcon, BadgeCheck } from "lucide-react";

interface SignupForm {
  schoolName: string;
  subdomain: string;
  email: string;
  firstName: string;
  lastName: string;
  phone: string;
  country: string;
  city: string;
  accountType: "single" | "multi";
  planType: "basic" | "premium";
}

const initialForm: SignupForm = {
  schoolName: "",
  subdomain: "",
  email: "",
  firstName: "",
  lastName: "",
  phone: "",
  country: "PK",
  city: "",
  accountType: "single",
  planType: "basic",
};

// Pricing information
const PLANS = {
  basic: {
    name: "Basic Communication",
    priceUSD: 1,
    pricePKR: 100,
    features: [
      "TextBee SMS Integration",
      "Baileys WhatsApp Integration",
      "Standard messaging",
      "5,000 SMS / month",
      "2,000 WhatsApp / month",
      "All core modules",
    ],
  },
  premium: {
    name: "Premium Communication",
    priceUSD: 2,
    pricePKR: 200,
    features: [
      "Branded SMS Messaging",
      "Official WhatsApp",
      "AI Chatbots Support",
      "Email Sending Capability",
      "50,000 SMS / month",
      "20,000 WhatsApp / month",
      "Everything in Basic",
    ],
  },
};

export default function SignupPage() {
  const router = useRouter();
  const [form, setForm] = useState<SignupForm>(initialForm);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);
  const [registeredEmail, setRegisteredEmail] = useState("");
  const [registeredSchool, setRegisteredSchool] = useState("");

  const handleSubmit = async () => {
    if (!form.schoolName || !form.email || !form.firstName || !form.lastName) {
      setError("Please fill in all required fields");
      return;
    }

    setLoading(true);
    setError("");

    try {
      const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080/api/v1";
      const res = await fetch(`${API_BASE}/saas/public/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: form.schoolName,
          subdomain: form.subdomain || form.schoolName.toLowerCase().replace(/\s+/g, "-"),
          email: form.email,
          phone: form.phone,
          country: form.country,
          city: form.city,
          language: "en",
          currency: form.country === "PK" ? "PKR" : "USD",
          timezone: form.country === "PK" ? "Asia/Karachi" : "UTC",
          first_name: form.firstName,
          last_name: form.lastName,
          account_type: form.accountType,
          plan_slug: form.planType === "premium" ? "premium_communication" : "basic_communication",
        }),
      });

      const data = await res.json();

      if (res.ok && data.success) {
        setSuccess(true);
        setRegisteredEmail(form.email);
        setRegisteredSchool(form.schoolName);
        // Don't redirect yet - show success message
      } else {
        setError(data.message || data.error || "Failed to create account");
      }
    } catch (err) {
      setError("Failed to connect to server");
    } finally {
      setLoading(false);
    }
  };

  // Get current plan info based on country
  const getCurrentPlan = () => {
    const isPakistan = form.country === "PK";
    const plan = PLANS[form.planType];
    return {
      ...plan,
      price: isPakistan ? plan.pricePKR : plan.priceUSD,
      currency: isPakistan ? "PKR" : "$",
    };
  };

  // Success - Check your email page
  if (success) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-900 via-blue-900 to-slate-900 flex items-center justify-center p-4">
        <Card className="bg-white/10 backdrop-blur-sm border-white/20 text-white max-w-lg w-full">
          <CardContent className="pt-8 pb-8 text-center">
            <div className="w-20 h-20 bg-green-500/20 rounded-full flex items-center justify-center mx-auto mb-6">
              <Mail className="w-10 h-10 text-green-400" />
            </div>
            <h2 className="text-3xl font-bold mb-4">Check Your Email!</h2>
            <p className="text-gray-300 mb-6">
              We&apos;ve sent a verification link to <strong className="text-white">{registeredEmail}</strong>
            </p>
            <div className="bg-white/5 rounded-lg p-4 mb-6 text-left">
              <p className="text-sm text-gray-300 mb-2">What happens next:</p>
              <ul className="text-sm text-gray-400 space-y-2">
                <li className="flex items-center gap-2">
                  <CheckCircle className="w-4 h-4 text-green-400" />
                  Click the link in your email to verify
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle className="w-4 h-4 text-green-400" />
                  Set your password
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle className="w-4 h-4 text-green-400" />
                  Access your {form.accountType === "multi" ? "multi-campus" : "school"} dashboard
                </li>
              </ul>
            </div>
            <p className="text-gray-400 text-sm mb-6">
              Can&apos;t find the email? Check your spam folder or{" "}
              <button className="text-blue-400 hover:text-blue-300">resend</button>
            </p>
            <Button
              variant="outline"
              onClick={() => router.push("/login")}
              className="border-white/30 text-gray-200 hover:bg-white/20 bg-white/5"
            >
              <ArrowLeft className="w-4 h-4 mr-2" />
              Back to Login
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-blue-900 to-slate-900">
      {/* Header */}
      <header className="border-b border-white/10 bg-black/20 backdrop-blur-sm">
        <div className="max-w-5xl mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-10 h-10 bg-blue-500 rounded-lg flex items-center justify-center">
                <Building2 className="w-6 h-6 text-white" />
              </div>
              <span className="text-2xl font-bold text-white">Kynex SIS</span>
            </div>
            <div className="flex items-center gap-4">
              <span className="text-white/60 text-sm">Already have an account?</span>
              <Button
                variant="ghost"
                onClick={() => router.push("/login")}
                className="text-white hover:bg-white/10"
              >
                Sign In
              </Button>
            </div>
          </div>
        </div>
      </header>

      <div className="max-w-2xl mx-auto px-4 py-12">
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-white mb-2">Create Your School Account</h1>
          <p className="text-gray-400">Start your 14-day free trial</p>
        </div>

        <Card className="bg-white/5 border-white/10">
          <CardContent className="p-6">
            {error && (
              <div className="bg-red-500/10 border border-red-500/30 text-red-400 px-4 py-3 rounded-lg text-sm mb-6">
                {error}
              </div>
            )}

            {/* Account Type Selection */}
            <div className="space-y-3 mb-6">
              <Label className="text-gray-300">Account Type *</Label>
              <div className="grid grid-cols-2 gap-3">
                <label
                  className={`flex flex-col items-center gap-2 p-4 rounded-lg border cursor-pointer transition ${
                    form.accountType === "single"
                      ? "border-blue-500 bg-blue-500/10"
                      : "border-gray-700 hover:border-gray-600"
                  }`}
                >
                  <input
                    type="radio"
                    name="accountType"
                    value="single"
                    checked={form.accountType === "single"}
                    onChange={() => setForm((f) => ({ ...f, accountType: "single" }))}
                    className="sr-only"
                  />
                  <Building2 className={`w-8 h-8 ${form.accountType === "single" ? "text-blue-400" : "text-gray-400"}`} />
                  <span className="text-white font-medium">Single School</span>
                  <span className="text-xs text-gray-400 text-center">One campus</span>
                </label>
                <label
                  className={`flex flex-col items-center gap-2 p-4 rounded-lg border cursor-pointer transition ${
                    form.accountType === "multi"
                      ? "border-purple-500 bg-purple-500/10"
                      : "border-gray-700 hover:border-gray-600"
                  }`}
                >
                  <input
                    type="radio"
                    name="accountType"
                    value="multi"
                    checked={form.accountType === "multi"}
                    onChange={() => setForm((f) => ({ ...f, accountType: "multi" }))}
                    className="sr-only"
                  />
                  <Globe className={`w-8 h-8 ${form.accountType === "multi" ? "text-purple-400" : "text-gray-400"}`} />
                  <span className="text-white font-medium">Multi-Campus</span>
                  <span className="text-xs text-gray-400 text-center">Multiple campuses</span>
                </label>
              </div>
            </div>

            {/* Plan Selection */}
            <div className="space-y-3 mb-6">
              <Label className="text-gray-300">Choose Your Plan *</Label>
              <div className="grid grid-cols-2 gap-3">
                {/* Basic Plan */}
                <label
                  className={`flex flex-col p-4 rounded-lg border cursor-pointer transition ${
                    form.planType === "basic"
                      ? "border-blue-500 bg-blue-500/10"
                      : "border-gray-700 hover:border-gray-600"
                  }`}
                >
                  <input
                    type="radio"
                    name="planType"
                    value="basic"
                    checked={form.planType === "basic"}
                    onChange={() => setForm((f) => ({ ...f, planType: "basic" }))}
                    className="sr-only"
                  />
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-white font-medium">Basic</span>
                    <span className="text-xs bg-blue-500/20 text-blue-400 px-2 py-0.5 rounded">Most Popular</span>
                  </div>
                  <div className="text-2xl font-bold text-white mb-1">
                    {form.country === "PK" ? "PKR 100" : "$1"}
                    <span className="text-sm font-normal text-gray-400">/student/mo</span>
                  </div>
                  <div className="text-xs text-gray-400 mb-2">TextBee + Baileys WhatsApp</div>
                  <div className="flex items-center gap-1 text-xs text-green-400">
                    <Check className="w-3 h-3" />
                    SMS + WhatsApp
                  </div>
                </label>

                {/* Premium Plan */}
                <label
                  className={`flex flex-col p-4 rounded-lg border cursor-pointer transition ${
                    form.planType === "premium"
                      ? "border-purple-500 bg-purple-500/10"
                      : "border-gray-700 hover:border-gray-600"
                  }`}
                >
                  <input
                    type="radio"
                    name="planType"
                    value="premium"
                    checked={form.planType === "premium"}
                    onChange={() => setForm((f) => ({ ...f, planType: "premium" }))}
                    className="sr-only"
                  />
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-white font-medium">Premium</span>
                    <span className="text-xs bg-purple-500/20 text-purple-400 px-2 py-0.5 rounded">Best Value</span>
                  </div>
                  <div className="text-2xl font-bold text-white mb-1">
                    {form.country === "PK" ? "PKR 200" : "$2"}
                    <span className="text-sm font-normal text-gray-400">/student/mo</span>
                  </div>
                  <div className="text-xs text-gray-400 mb-2">Branded + AI + Email</div>
                  <div className="flex items-center gap-1 text-xs text-purple-400">
                    <BadgeCheck className="w-3 h-3" />
                    Branded + AI
                  </div>
                </label>
              </div>
            </div>

            {/* Personal Info */}
            <div className="grid grid-cols-2 gap-4 mb-6">
              <div className="space-y-2">
                <Label className="text-gray-300">First Name *</Label>
                <Input
                  value={form.firstName}
                  onChange={(e) => setForm((f) => ({ ...f, firstName: e.target.value }))}
                  placeholder="John"
                  className="bg-gray-800 border-gray-600 text-white"
                  required
                />
              </div>
              <div className="space-y-2">
                <Label className="text-gray-300">Last Name *</Label>
                <Input
                  value={form.lastName}
                  onChange={(e) => setForm((f) => ({ ...f, lastName: e.target.value }))}
                  placeholder="Doe"
                  className="bg-gray-800 border-gray-600 text-white"
                  required
                />
              </div>
            </div>

            {/* School Info */}
            <div className="space-y-4 mb-6">
              <div className="space-y-2">
                <Label className="text-gray-300">School Name *</Label>
                <Input
                  value={form.schoolName}
                  onChange={(e) => setForm((f) => ({ ...f, schoolName: e.target.value }))}
                  placeholder="ABC Public School"
                  className="bg-gray-800 border-gray-600 text-white"
                  required
                />
              </div>

              <div className="space-y-2">
                <Label className="text-gray-300">Email *</Label>
                <Input
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                  placeholder="admin@school.edu"
                  className="bg-gray-800 border-gray-600 text-white"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label className="text-gray-300">Phone</Label>
                  <Input
                    value={form.phone}
                    onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
                    placeholder="+92 300 1234567"
                    className="bg-gray-800 border-gray-600 text-white"
                  />
                </div>
                <div className="space-y-2">
                  <Label className="text-gray-300">City</Label>
                  <Input
                    value={form.city}
                    onChange={(e) => setForm((f) => ({ ...f, city: e.target.value }))}
                    placeholder="Lahore"
                    className="bg-gray-800 border-gray-600 text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label className="text-gray-300">Country</Label>
                  <Select
                    value={form.country}
                    onValueChange={(v) => setForm((f) => ({ ...f, country: v }))}
                  >
                    <SelectTrigger className="bg-gray-800 border-gray-600 text-white">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="bg-gray-800 border-gray-700">
                      <SelectItem value="PK" className="text-white">Pakistan</SelectItem>
                      <SelectItem value="US" className="text-white">United States</SelectItem>
                      <SelectItem value="GB" className="text-white">United Kingdom</SelectItem>
                      <SelectItem value="IN" className="text-white">India</SelectItem>
                      <SelectItem value="NG" className="text-white">Nigeria</SelectItem>
                      <SelectItem value="OTHER" className="text-white">Other</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label className="text-gray-300">Subdomain (optional)</Label>
                  <Input
                    value={form.subdomain}
                    onChange={(e) =>
                      setForm((f) => ({
                        ...f,
                        subdomain: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""),
                      }))
                    }
                    placeholder="abc-school"
                    className="bg-gray-800 border-gray-600 text-white"
                  />
                </div>
              </div>
            </div>

            <div className="flex items-start gap-2 mb-6">
              <Checkbox id="terms" className="mt-1" />
              <label htmlFor="terms" className="text-sm text-gray-400">
                I agree to the{" "}
                <a href="#" className="text-blue-400 hover:underline">Terms of Service</a>
                {" "}and{" "}
                <a href="#" className="text-blue-400 hover:underline">Privacy Policy</a>
              </label>
            </div>

            <Button
              onClick={handleSubmit}
              disabled={loading}
              className="w-full bg-blue-600 hover:bg-blue-700 text-white py-6"
            >
              {loading ? (
                <>
                  <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                  Creating Account...
                </>
              ) : (
                "Start Free Trial"
              )}
            </Button>

            <p className="text-center text-gray-500 text-sm mt-4">
              14-day free trial • No credit card required
            </p>
          </CardContent>
        </Card>

        <div className="text-center mt-8">
          <p className="text-gray-500 text-sm">
            Need help?{" "}
            <a href="#" className="text-blue-400 hover:underline">Contact Sales</a>
          </p>
        </div>
      </div>
    </div>
  );
}
