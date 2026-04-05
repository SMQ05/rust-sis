"use client";

import { useState } from "react";
import { useParams } from "next/navigation";
import { MapPin, Phone, Mail, Clock, Send, CheckCircle, MessageSquare } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export default function ContactPage() {
  const params = useParams();
  const schoolSlug = params.school_slug as string;

  const [form, setForm] = useState({ name: "", email: "", phone: "", subject: "", message: "" });
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    await new Promise((r) => setTimeout(r, 1200));
    setSubmitted(true);
    setLoading(false);
  };

  const contactInfo = [
    {
      icon: MapPin,
      title: "Visit Us",
      lines: ["123 Education Street", "Model Town, Lahore", "Punjab, Pakistan"],
      color: "text-blue-600",
      bg: "bg-blue-50",
    },
    {
      icon: Phone,
      title: "Call Us",
      lines: ["+92 42 1234 5678", "+92 300 1234567", "Fax: +92 42 1234 5679"],
      color: "text-green-600",
      bg: "bg-green-50",
    },
    {
      icon: Mail,
      title: "Email Us",
      lines: ["info@school.edu.pk", "admissions@school.edu.pk", "principal@school.edu.pk"],
      color: "text-purple-600",
      bg: "bg-purple-50",
    },
    {
      icon: Clock,
      title: "Office Hours",
      lines: ["Mon–Fri: 7:30 AM – 3:30 PM", "Saturday: 8:00 AM – 1:00 PM", "Sunday: Closed"],
      color: "text-orange-600",
      bg: "bg-orange-50",
    },
  ];

  const departments = [
    { name: "Principal's Office", phone: "+92 42 1234 5678", email: "principal@school.edu.pk" },
    { name: "Admissions", phone: "+92 300 1234567", email: "admissions@school.edu.pk" },
    { name: "Academics", phone: "+92 300 2345678", email: "academics@school.edu.pk" },
    { name: "Finance / Accounts", phone: "+92 300 3456789", email: "accounts@school.edu.pk" },
    { name: "Transport", phone: "+92 300 4567890", email: "transport@school.edu.pk" },
    { name: "IT Support", phone: "+92 300 5678901", email: "it@school.edu.pk" },
  ];

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Hero */}
      <section className="bg-gradient-to-br from-blue-700 to-indigo-800 text-white py-16">
        <div className="container mx-auto px-4 text-center">
          <MessageSquare className="h-12 w-12 mx-auto mb-4 opacity-80" />
          <h1 className="text-4xl font-bold mb-3">Contact Us</h1>
          <p className="text-blue-200 text-lg max-w-xl mx-auto">
            We'd love to hear from you. Reach out with any questions or enquiries.
          </p>
        </div>
      </section>

      {/* Contact Info Cards */}
      <section className="py-12 bg-white">
        <div className="container mx-auto px-4">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {contactInfo.map((item) => (
              <Card key={item.title} className="border-0 shadow-sm hover:shadow-md transition-shadow">
                <CardContent className="p-6">
                  <div className={`h-12 w-12 rounded-xl ${item.bg} flex items-center justify-center mb-4`}>
                    <item.icon className={`h-6 w-6 ${item.color}`} />
                  </div>
                  <h3 className="font-semibold text-gray-900 mb-2">{item.title}</h3>
                  <div className="space-y-1">
                    {item.lines.map((line) => (
                      <p key={line} className="text-gray-600 text-sm">{line}</p>
                    ))}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* Contact Form + Map */}
      <section className="py-12">
        <div className="container mx-auto px-4">
          <div className="grid lg:grid-cols-2 gap-10 max-w-5xl mx-auto">
            {/* Form */}
            <div>
              <h2 className="text-2xl font-bold text-gray-900 mb-6">Send Us a Message</h2>
              {submitted ? (
                <Card className="border-green-100">
                  <CardContent className="p-8 text-center">
                    <CheckCircle className="h-14 w-14 text-green-500 mx-auto mb-4" />
                    <h3 className="text-xl font-bold text-green-700 mb-2">Message Sent!</h3>
                    <p className="text-gray-600 mb-4">
                      Thank you for contacting us. We will get back to you within 24 hours.
                    </p>
                    <Button onClick={() => { setSubmitted(false); setForm({ name: "", email: "", phone: "", subject: "", message: "" }); }} variant="outline">
                      Send Another Message
                    </Button>
                  </CardContent>
                </Card>
              ) : (
                <Card>
                  <CardContent className="p-6">
                    <form onSubmit={handleSubmit} className="space-y-4">
                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <Label htmlFor="name">Full Name *</Label>
                          <Input
                            id="name"
                            required
                            value={form.name}
                            onChange={(e) => setForm({ ...form, name: e.target.value })}
                            placeholder="Your name"
                            className="mt-1"
                          />
                        </div>
                        <div>
                          <Label htmlFor="phone">Phone</Label>
                          <Input
                            id="phone"
                            value={form.phone}
                            onChange={(e) => setForm({ ...form, phone: e.target.value })}
                            placeholder="+92 300 0000000"
                            className="mt-1"
                          />
                        </div>
                      </div>
                      <div>
                        <Label htmlFor="email">Email Address *</Label>
                        <Input
                          id="email"
                          type="email"
                          required
                          value={form.email}
                          onChange={(e) => setForm({ ...form, email: e.target.value })}
                          placeholder="your@email.com"
                          className="mt-1"
                        />
                      </div>
                      <div>
                        <Label>Subject *</Label>
                        <Select onValueChange={(val) => setForm({ ...form, subject: val })}>
                          <SelectTrigger className="mt-1">
                            <SelectValue placeholder="Select a subject" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="admissions">Admissions Enquiry</SelectItem>
                            <SelectItem value="fees">Fee Information</SelectItem>
                            <SelectItem value="academics">Academic Matters</SelectItem>
                            <SelectItem value="complaint">Complaint / Concern</SelectItem>
                            <SelectItem value="general">General Information</SelectItem>
                            <SelectItem value="other">Other</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <div>
                        <Label htmlFor="message">Message *</Label>
                        <Textarea
                          id="message"
                          required
                          rows={5}
                          value={form.message}
                          onChange={(e) => setForm({ ...form, message: e.target.value })}
                          placeholder="Write your message here..."
                          className="mt-1"
                        />
                      </div>
                      <Button type="submit" className="w-full bg-blue-600 hover:bg-blue-700" disabled={loading}>
                        {loading ? (
                          <span className="flex items-center gap-2">
                            <span className="animate-spin h-4 w-4 border-2 border-white border-t-transparent rounded-full" />
                            Sending...
                          </span>
                        ) : (
                          <span className="flex items-center gap-2">
                            <Send className="h-4 w-4" /> Send Message
                          </span>
                        )}
                      </Button>
                    </form>
                  </CardContent>
                </Card>
              )}
            </div>

            {/* Departments + Map */}
            <div className="space-y-6">
              <div>
                <h2 className="text-2xl font-bold text-gray-900 mb-4">Department Contacts</h2>
                <div className="space-y-3">
                  {departments.map((dept) => (
                    <div key={dept.name} className="bg-white rounded-lg p-4 border hover:border-blue-200 transition-colors">
                      <h4 className="font-medium text-gray-900 text-sm mb-1">{dept.name}</h4>
                      <div className="flex flex-wrap gap-4">
                        <a href={`tel:${dept.phone}`} className="text-xs text-blue-600 hover:underline flex items-center gap-1">
                          <Phone className="h-3 w-3" /> {dept.phone}
                        </a>
                        <a href={`mailto:${dept.email}`} className="text-xs text-blue-600 hover:underline flex items-center gap-1">
                          <Mail className="h-3 w-3" /> {dept.email}
                        </a>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Map Placeholder */}
              <div>
                <h2 className="text-xl font-bold text-gray-900 mb-3">Find Us</h2>
                <div className="bg-blue-50 rounded-xl h-52 flex items-center justify-center border border-blue-100">
                  <div className="text-center">
                    <MapPin className="h-12 w-12 text-blue-400 mx-auto mb-2" />
                    <p className="text-blue-600 font-medium text-sm">123 Education Street</p>
                    <p className="text-blue-400 text-xs">Model Town, Lahore, Pakistan</p>
                    <a
                      href="https://maps.google.com"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs text-blue-600 underline mt-2 inline-block"
                    >
                      Open in Google Maps
                    </a>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
