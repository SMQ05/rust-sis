"use client";

import { useState } from "react";
import { useParams } from "next/navigation";
import { Search, AlertCircle, CheckCircle, Clock, XCircle, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { api } from "@/lib/api/client";

interface ApplicationStatus {
  application_number: string;
  first_name: string;
  last_name: string;
  status: string;
  applying_grade: string;
  submitted_at: string;
  rejection_reason: string | null;
}

const statusConfig: Record<string, { color: string; icon: any; label: string }> = {
  submitted: { color: "text-blue-600", icon: Clock, label: "Submitted" },
  under_review: { color: "text-yellow-600", icon: Clock, label: "Under Review" },
  short_listed: { color: "text-purple-600", icon: CheckCircle, label: "Short Listed" },
  enrolled: { color: "text-green-600", icon: CheckCircle, label: "Enrolled" },
  rejected: { color: "text-red-600", icon: XCircle, label: "Rejected" },
};

export default function ApplicationStatusPage() {
  const params = useParams();
  const schoolSlug = params.school_slug as string;
  
  const [appNumber, setAppNumber] = useState("");
  const [application, setApplication] = useState<ApplicationStatus | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [searched, setSearched] = useState(false);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!appNumber.trim()) return;
    
    setLoading(true);
    setError("");
    setSearched(true);

    try {
      const response = await api.get<ApplicationStatus>(
        `/public/school/${schoolSlug}/status/${appNumber}`
      );
      setApplication(response);
    } catch (err: any) {
      setError("Application not found. Please check your application number.");
      setApplication(null);
    } finally {
      setLoading(false);
    }
  };

  const getStatusConfig = (status: string) => {
    return statusConfig[status] || { color: "text-gray-600", icon: Clock, label: status };
  };

  return (
    <div className="min-h-screen bg-gray-50 py-12">
      <div className="container mx-auto px-4">
        <div className="max-w-lg mx-auto">
          <div className="text-center mb-8">
            <h1 className="text-3xl font-bold text-blue-600 mb-2">Check Application Status</h1>
            <p className="text-gray-600">
              Enter your application number to check your admission status
            </p>
          </div>

          <Card className="mb-6">
            <CardContent className="pt-6">
              <form onSubmit={handleSearch} className="flex gap-4">
                <Input
                  type="text"
                  placeholder="Enter application number (e.g., APP-2026-12345)"
                  value={appNumber}
                  onChange={(e) => setAppNumber(e.target.value)}
                  className="flex-1"
                />
                <Button type="submit" disabled={loading} className="bg-blue-600 hover:bg-blue-700">
                  {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
                </Button>
              </form>
            </CardContent>
          </Card>

          {error && (
            <Card className="mb-6 border-red-200">
              <CardContent className="pt-6 flex items-center gap-3">
                <AlertCircle className="h-5 w-5 text-red-500 flex-shrink-0" />
                <p className="text-red-600">{error}</p>
              </CardContent>
            </Card>
          )}

          {application && (
            <Card>
              <CardHeader>
                <CardTitle>Application Status</CardTitle>
                <CardDescription>Application Number: {application.application_number}</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
                  <div>
                    <p className="text-sm text-gray-500">Status</p>
                    <div className={`flex items-center gap-2 font-semibold ${getStatusConfig(application.status).color}`}>
                      {(() => {
                        const Config = getStatusConfig(application.status);
                        return <Config.icon className="h-5 w-5" />;
                      })()}
                      <span>{getStatusConfig(application.status).label}</span>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-sm text-gray-500">Applied Grade</p>
                    <p className="font-semibold">{application.applying_grade}</p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-sm text-gray-500">Applicant Name</p>
                    <p className="font-medium">{application.first_name} {application.last_name}</p>
                  </div>
                  <div>
                    <p className="text-sm text-gray-500">Submitted On</p>
                    <p className="font-medium">
                      {new Date(application.submitted_at).toLocaleDateString()}
                    </p>
                  </div>
                </div>

                {application.status === "rejected" && application.rejection_reason && (
                  <div className="p-4 bg-red-50 rounded-lg">
                    <p className="text-sm font-medium text-red-700">Rejection Reason:</p>
                    <p className="text-red-600">{application.rejection_reason}</p>
                  </div>
                )}

                {(application.status === "submitted" || application.status === "under_review") && (
                  <div className="p-4 bg-blue-50 rounded-lg">
                    <p className="text-sm text-blue-700">
                      Your application is being processed. We will notify you once a decision has been made.
                    </p>
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {searched && !application && !loading && !error && (
            <Card>
              <CardContent className="pt-6 text-center">
                <AlertCircle className="h-12 w-12 mx-auto mb-4 text-gray-400" />
                <p className="text-gray-600">
                  No application found with this number. Please verify and try again.
                </p>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
