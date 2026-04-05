"use client";

import React, { useEffect, useState, useRef } from "react";
import { api, endpoints } from "@/lib/api/client";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  AlertTriangle,
  Download,
  Printer,
  GraduationCap,
  QrCode,
} from "lucide-react";

interface DigitalIdData {
  studentId: string;
  registrationNumber: string;
  firstName: string;
  lastName: string;
  className: string;
  section: string;
  rollNumber: string;
  dateOfBirth: string;
  bloodGroup?: string;
  photoUrl?: string;
  schoolName: string;
  schoolLogo?: string;
  schoolAddress?: string;
  academicYear: string;
  qrCode: string; // Base64 or data URL for QR code
  validUntil?: string;
}

export default function StudentDigitalIdPage() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<DigitalIdData | null>(null);
  const cardRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetchDigitalId();
  }, []);

  const fetchDigitalId = async () => {
    try {
      setLoading(true);
      setError(null);

      const idData = await api.get<DigitalIdData>(endpoints.student.digitalId);
      setData(idData);
    } catch (err) {
      console.error("Failed to fetch digital ID:", err);
      setError("Failed to load digital ID. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  if (loading) {
    return <DigitalIdSkeleton />;
  }

  if (error) {
    return (
      <div className="space-y-6">
        <Alert variant="destructive">
          <AlertTriangle className="h-4 w-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
        <Button onClick={fetchDigitalId}>Retry</Button>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="space-y-6">
        <Alert>
          <AlertTriangle className="h-4 w-4" />
          <AlertDescription>No digital ID data available</AlertDescription>
        </Alert>
      </div>
    );
  }

  const initials = `${data.firstName?.[0] || ""}${data.lastName?.[0] || ""}`.toUpperCase();

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Digital Student ID</h1>
          <p className="mt-1 text-gray-500">Your digital identity card</p>
        </div>
        <div className="flex gap-2">
          <Button
            variant="outline"
            onClick={handlePrint}
            className="gap-2"
          >
            <Printer className="w-4 h-4" />
            Print
          </Button>
        </div>
      </div>

      {/* ID Card */}
      <div className="flex justify-center">
        <div ref={cardRef} className="w-full max-w-md print:max-w-full">
          <Card className="rounded-2xl border-0 shadow-lg overflow-hidden">
            {/* Card Header - School Branding */}
            <div className="bg-gradient-to-r from-indigo-600 via-indigo-700 to-violet-700 p-5 text-white">
              <div className="flex items-center gap-3">
                {data.schoolLogo ? (
                  <img
                    src={data.schoolLogo}
                    alt="School Logo"
                    className="w-12 h-12 rounded-full bg-white p-1"
                  />
                ) : (
                  <div className="w-12 h-12 rounded-full bg-white/20 flex items-center justify-center">
                    <GraduationCap className="w-7 h-7 text-white" />
                  </div>
                )}
                <div>
                  <h2 className="text-lg font-bold">{data.schoolName}</h2>
                  {data.schoolAddress && (
                    <p className="text-xs text-indigo-200">{data.schoolAddress}</p>
                  )}
                </div>
              </div>
              <div className="mt-3 text-center">
                <p className="text-sm font-semibold tracking-wider uppercase text-indigo-200">
                  Student Identity Card
                </p>
              </div>
            </div>

            {/* Card Body */}
            <CardContent className="p-5">
              <div className="flex gap-5">
                {/* Photo */}
                <div className="flex-shrink-0">
                  <Avatar className="w-24 h-28 rounded-lg border-2 border-indigo-200">
                    <AvatarImage
                      src={data.photoUrl}
                      alt={`${data.firstName} ${data.lastName}`}
                      className="object-cover"
                    />
                    <AvatarFallback className="bg-gradient-to-br from-indigo-500 to-violet-500 text-white text-2xl font-bold rounded-lg">
                      {initials}
                    </AvatarFallback>
                  </Avatar>
                </div>

                {/* Info */}
                <div className="flex-1 space-y-2">
                  <div>
                    <p className="text-xs text-gray-400 uppercase tracking-wide">Name</p>
                    <p className="font-bold text-gray-900 text-lg">
                      {data.firstName} {data.lastName}
                    </p>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <p className="text-xs text-gray-400 uppercase tracking-wide">Student ID</p>
                      <p className="font-semibold text-gray-800 text-sm">{data.studentId}</p>
                    </div>
                    <div>
                      <p className="text-xs text-gray-400 uppercase tracking-wide">Reg. No.</p>
                      <p className="font-semibold text-gray-800 text-sm">{data.registrationNumber}</p>
                    </div>
                    <div>
                      <p className="text-xs text-gray-400 uppercase tracking-wide">Class</p>
                      <p className="font-semibold text-gray-800 text-sm">
                        {data.className} - {data.section}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-gray-400 uppercase tracking-wide">Roll No.</p>
                      <p className="font-semibold text-gray-800 text-sm">{data.rollNumber}</p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Additional Info Row */}
              <div className="mt-4 pt-4 border-t border-gray-100 grid grid-cols-3 gap-2 text-center">
                <div>
                  <p className="text-xs text-gray-400">DOB</p>
                  <p className="text-xs font-medium text-gray-700">
                    {data.dateOfBirth
                      ? new Date(data.dateOfBirth).toLocaleDateString("en-US", {
                          month: "short",
                          day: "numeric",
                          year: "numeric",
                        })
                      : "N/A"}
                  </p>
                </div>
                {data.bloodGroup && (
                  <div>
                    <p className="text-xs text-gray-400">Blood Group</p>
                    <p className="text-xs font-medium text-red-600">{data.bloodGroup}</p>
                  </div>
                )}
                <div>
                  <p className="text-xs text-gray-400">Academic Year</p>
                  <p className="text-xs font-medium text-gray-700">{data.academicYear}</p>
                </div>
              </div>

              {/* QR Code */}
              <div className="mt-4 pt-4 border-t border-gray-100 flex flex-col items-center">
                {data.qrCode ? (
                  <img
                    src={data.qrCode}
                    alt="QR Code"
                    className="w-28 h-28 border rounded-lg p-1"
                  />
                ) : (
                  <div className="w-28 h-28 bg-gray-100 rounded-lg flex items-center justify-center">
                    <QrCode className="w-12 h-12 text-gray-300" />
                  </div>
                )}
                <p className="text-[10px] text-gray-400 mt-1">Scan to verify</p>
              </div>
            </CardContent>

            {/* Card Footer */}
            <div className="bg-gray-50 px-5 py-3 flex items-center justify-between">
              <p className="text-[10px] text-gray-400">
                This is an official digital student ID card
              </p>
              {data.validUntil && (
                <p className="text-[10px] text-gray-400">
                  Valid until:{" "}
                  {new Date(data.validUntil).toLocaleDateString("en-US", {
                    month: "short",
                    year: "numeric",
                  })}
                </p>
              )}
            </div>
          </Card>
        </div>
      </div>

      {/* Usage Info */}
      <Card className="rounded-2xl border-0 shadow-sm">
        <CardContent className="p-5">
          <div className="flex items-start gap-3">
            <QrCode className="w-5 h-5 text-indigo-500 mt-0.5" />
            <div>
              <h3 className="font-semibold text-gray-900">About your Digital ID</h3>
              <p className="text-sm text-gray-500 mt-1">
                Your digital student ID card can be used for identification purposes within the school.
                The QR code can be scanned for verification. Use the print button to create a physical copy.
              </p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function DigitalIdSkeleton() {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <Skeleton className="h-8 w-48 mb-2" />
          <Skeleton className="h-4 w-64" />
        </div>
        <Skeleton className="h-10 w-24" />
      </div>
      <div className="flex justify-center">
        <Skeleton className="h-[500px] w-full max-w-md rounded-2xl" />
      </div>
    </div>
  );
}
