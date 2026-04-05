"use client";

import React, { useEffect, useState } from "react";
import { api, endpoints } from "@/lib/api/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Separator } from "@/components/ui/separator";
import {
  AlertTriangle,
  User,
  Mail,
  Phone,
  MapPin,
  GraduationCap,
  Save,
  CheckCircle,
  Camera,
  Hash,
  Building,
} from "lucide-react";

interface StudentProfile {
  id: string;
  studentId: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  address: string;
  className: string;
  section: string;
  rollNumber: string;
  admissionNumber: string;
  dateOfBirth: string;
  gender: string;
  bloodGroup?: string;
  photoUrl?: string;
  parentName: string;
  parentPhone: string;
  academicYear: string;
}

export default function StudentProfilePage() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [profile, setProfile] = useState<StudentProfile | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  // Editable fields
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [address, setAddress] = useState("");

  useEffect(() => {
    fetchProfile();
  }, []);

  const fetchProfile = async () => {
    try {
      setLoading(true);
      setError(null);

      const data = await api.get<StudentProfile>(endpoints.student.profile);
      setProfile(data);
      setPhone(data.phone || "");
      setEmail(data.email || "");
      setAddress(data.address || "");
    } catch (err) {
      console.error("Failed to fetch profile:", err);
      setError("Failed to load profile. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    try {
      setSaving(true);
      setSaveError(null);
      setSaveSuccess(false);

      await api.put(endpoints.student.profile, {
        phone,
        email,
        address,
      });

      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 3000);
    } catch (err: unknown) {
      console.error("Failed to save profile:", err);
      const apiErr = err as { message?: string };
      setSaveError(apiErr.message || "Failed to save profile. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <ProfileSkeleton />;
  }

  if (error) {
    return (
      <div className="space-y-6">
        <Alert variant="destructive">
          <AlertTriangle className="h-4 w-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
        <Button onClick={fetchProfile}>Retry</Button>
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="space-y-6">
        <Alert>
          <AlertTriangle className="h-4 w-4" />
          <AlertDescription>No profile data available</AlertDescription>
        </Alert>
      </div>
    );
  }

  const initials = `${profile.firstName?.[0] || ""}${profile.lastName?.[0] || ""}`.toUpperCase();

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-gray-900">My Profile</h1>
        <p className="mt-1 text-gray-500">View and update your personal information</p>
      </div>

      {/* Success / Error Messages */}
      {saveSuccess && (
        <Alert className="bg-green-50 border-green-200">
          <CheckCircle className="h-4 w-4 text-green-600" />
          <AlertDescription className="text-green-800">
            Profile updated successfully!
          </AlertDescription>
        </Alert>
      )}
      {saveError && (
        <Alert variant="destructive">
          <AlertTriangle className="h-4 w-4" />
          <AlertDescription>{saveError}</AlertDescription>
        </Alert>
      )}

      {/* Profile Card */}
      <Card className="rounded-2xl border-0 shadow-sm">
        <CardContent className="p-6">
          <div className="flex flex-col sm:flex-row items-center gap-6">
            <div className="relative">
              <Avatar className="w-24 h-24 border-4 border-indigo-200">
                <AvatarImage src={profile.photoUrl} alt={`${profile.firstName} ${profile.lastName}`} />
                <AvatarFallback className="bg-gradient-to-br from-indigo-500 to-violet-500 text-white text-2xl font-bold">
                  {initials}
                </AvatarFallback>
              </Avatar>
              <button className="absolute bottom-0 right-0 w-8 h-8 bg-indigo-600 rounded-full flex items-center justify-center text-white hover:bg-indigo-700 transition-colors">
                <Camera className="w-4 h-4" />
              </button>
            </div>
            <div className="text-center sm:text-left">
              <h2 className="text-xl font-bold text-gray-900">
                {profile.firstName} {profile.lastName}
              </h2>
              <div className="flex flex-wrap gap-2 mt-2 justify-center sm:justify-start">
                <Badge className="bg-indigo-100 text-indigo-800 border-indigo-200">
                  <GraduationCap className="w-3 h-3 mr-1" />
                  {profile.className} - {profile.section}
                </Badge>
                <Badge variant="outline">
                  <Hash className="w-3 h-3 mr-1" />
                  Roll: {profile.rollNumber}
                </Badge>
                <Badge variant="outline">
                  ID: {profile.studentId}
                </Badge>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Non-Editable Information */}
        <Card className="rounded-2xl border-0 shadow-sm">
          <CardHeader className="pb-3">
            <CardTitle className="text-lg font-semibold text-gray-900 flex items-center gap-2">
              <Building className="w-5 h-5 text-gray-500" />
              Academic Information
            </CardTitle>
            <p className="text-sm text-gray-400">These fields cannot be edited by students</p>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label className="text-xs text-gray-400">Student ID</Label>
                <Input value={profile.studentId} disabled className="bg-gray-50 text-gray-600" />
              </div>
              <div>
                <Label className="text-xs text-gray-400">Admission No.</Label>
                <Input value={profile.admissionNumber} disabled className="bg-gray-50 text-gray-600" />
              </div>
              <div>
                <Label className="text-xs text-gray-400">Class</Label>
                <Input value={profile.className} disabled className="bg-gray-50 text-gray-600" />
              </div>
              <div>
                <Label className="text-xs text-gray-400">Section</Label>
                <Input value={profile.section} disabled className="bg-gray-50 text-gray-600" />
              </div>
              <div>
                <Label className="text-xs text-gray-400">Roll Number</Label>
                <Input value={profile.rollNumber} disabled className="bg-gray-50 text-gray-600" />
              </div>
              <div>
                <Label className="text-xs text-gray-400">Academic Year</Label>
                <Input value={profile.academicYear} disabled className="bg-gray-50 text-gray-600" />
              </div>
            </div>

            <Separator />

            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label className="text-xs text-gray-400">Date of Birth</Label>
                <Input
                  value={
                    profile.dateOfBirth
                      ? new Date(profile.dateOfBirth).toLocaleDateString("en-US", {
                          month: "long",
                          day: "numeric",
                          year: "numeric",
                        })
                      : "N/A"
                  }
                  disabled
                  className="bg-gray-50 text-gray-600"
                />
              </div>
              <div>
                <Label className="text-xs text-gray-400">Gender</Label>
                <Input value={profile.gender || "N/A"} disabled className="bg-gray-50 text-gray-600" />
              </div>
              {profile.bloodGroup && (
                <div>
                  <Label className="text-xs text-gray-400">Blood Group</Label>
                  <Input value={profile.bloodGroup} disabled className="bg-gray-50 text-gray-600" />
                </div>
              )}
              <div>
                <Label className="text-xs text-gray-400">Parent/Guardian</Label>
                <Input value={profile.parentName || "N/A"} disabled className="bg-gray-50 text-gray-600" />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Editable Information */}
        <Card className="rounded-2xl border-0 shadow-sm border-l-4 border-l-indigo-400">
          <CardHeader className="pb-3">
            <CardTitle className="text-lg font-semibold text-gray-900 flex items-center gap-2">
              <User className="w-5 h-5 text-indigo-500" />
              Contact Information
            </CardTitle>
            <p className="text-sm text-gray-400">You can update these fields</p>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="email" className="flex items-center gap-1.5">
                <Mail className="w-3.5 h-3.5 text-gray-400" />
                Email Address
              </Label>
              <Input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="your.email@example.com"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="phone" className="flex items-center gap-1.5">
                <Phone className="w-3.5 h-3.5 text-gray-400" />
                Phone Number
              </Label>
              <Input
                id="phone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+1 234 567 8900"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="address" className="flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-gray-400" />
                Address
              </Label>
              <Textarea
                id="address"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Enter your address..."
                rows={3}
              />
            </div>

            <Button
              onClick={handleSave}
              disabled={saving}
              className="w-full gap-2 bg-indigo-600 text-white hover:bg-indigo-700"
            >
              <Save className="w-4 h-4" />
              {saving ? "Saving..." : "Save Changes"}
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function ProfileSkeleton() {
  return (
    <div className="space-y-6">
      <div>
        <Skeleton className="h-8 w-36 mb-2" />
        <Skeleton className="h-4 w-56" />
      </div>
      <Skeleton className="h-40 w-full rounded-2xl" />
      <div className="grid gap-6 lg:grid-cols-2">
        <Skeleton className="h-80 rounded-2xl" />
        <Skeleton className="h-80 rounded-2xl" />
      </div>
    </div>
  );
}
