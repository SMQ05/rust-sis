"use client";

import { useState, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { api, endpoints } from "@/lib/api/client";
import {
  ArrowLeft, Building2, MapPin, Phone, Mail, Globe,
  Users, Edit2, UserPlus, CheckCircle, XCircle, Loader2
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

interface Campus {
  id: string;
  school_id: string;
  name: string;
  code: string | null;
  address: string | null;
  city: string | null;
  state: string | null;
  country: string | null;
  phone: string | null;
  email: string | null;
  is_active: boolean;
  is_main_campus: boolean;
  created_at: string | null;
  updated_at: string | null;
}

export default function CampusDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [campus, setCampus] = useState<Campus | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const load = async () => {
      try {
        const data = await api.get<Campus>(endpoints.multiCampus.campusDetail(id));
        setCampus(data);
      } catch (err: any) {
        setError(err.message || "Failed to load campus");
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [id]);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-48">
        <Loader2 className="w-6 h-6 animate-spin text-indigo-600" />
      </div>
    );
  }

  if (error || !campus) {
    return (
      <div className="space-y-4 max-w-3xl">
        <Link href="/multi-campus-head/campuses">
          <Button variant="ghost" size="sm" className="gap-2">
            <ArrowLeft className="w-4 h-4" /> Back to Campuses
          </Button>
        </Link>
        <div className="bg-red-50 border border-red-200 text-red-800 px-4 py-3 rounded-lg text-sm">
          {error || "Campus not found."}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-3xl">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div className="flex items-center gap-3">
          <Link href="/multi-campus-head/campuses">
            <Button variant="ghost" size="icon" className="h-8 w-8">
              <ArrowLeft className="w-4 h-4" />
            </Button>
          </Link>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-bold text-slate-900">{campus.name}</h1>
              {campus.is_main_campus && (
                <Badge className="bg-indigo-100 text-indigo-700 border-indigo-200">Main</Badge>
              )}
              {campus.is_active ? (
                <Badge className="bg-green-100 text-green-700 border-green-200 flex items-center gap-1">
                  <CheckCircle className="w-3 h-3" /> Active
                </Badge>
              ) : (
                <Badge className="bg-slate-100 text-slate-600 border-slate-200 flex items-center gap-1">
                  <XCircle className="w-3 h-3" /> Inactive
                </Badge>
              )}
            </div>
            {campus.code && (
              <p className="text-sm text-slate-500 font-mono mt-0.5">{campus.code}</p>
            )}
          </div>
        </div>
        <div className="flex gap-2">
          <Link href={`/multi-campus-head/campuses/${id}/owners`}>
            <Button variant="outline" size="sm" className="gap-2">
              <UserPlus className="w-4 h-4" /> Manage Owners
            </Button>
          </Link>
          <Link href={`/multi-campus-head/campuses/${id}/edit`}>
            <Button size="sm" className="gap-2 bg-indigo-600 hover:bg-indigo-700">
              <Edit2 className="w-4 h-4" /> Edit Campus
            </Button>
          </Link>
        </div>
      </div>

      {/* Info cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Location */}
        <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-3">
          <h2 className="font-semibold text-slate-900 flex items-center gap-2 text-sm">
            <MapPin className="w-4 h-4 text-indigo-500" /> Location
          </h2>
          {campus.address || campus.city || campus.state || campus.country ? (
            <div className="text-sm text-slate-700 space-y-1">
              {campus.address && <p>{campus.address}</p>}
              <p>
                {[campus.city, campus.state, campus.country].filter(Boolean).join(", ")}
              </p>
            </div>
          ) : (
            <p className="text-sm text-slate-400 italic">No address provided</p>
          )}
        </div>

        {/* Contact */}
        <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-3">
          <h2 className="font-semibold text-slate-900 flex items-center gap-2 text-sm">
            <Phone className="w-4 h-4 text-indigo-500" /> Contact
          </h2>
          <div className="space-y-2 text-sm">
            {campus.phone ? (
              <div className="flex items-center gap-2 text-slate-700">
                <Phone className="w-3.5 h-3.5 text-slate-400" />
                <span>{campus.phone}</span>
              </div>
            ) : null}
            {campus.email ? (
              <div className="flex items-center gap-2 text-slate-700">
                <Mail className="w-3.5 h-3.5 text-slate-400" />
                <span>{campus.email}</span>
              </div>
            ) : null}
            {!campus.phone && !campus.email && (
              <p className="text-slate-400 italic">No contact details</p>
            )}
          </div>
        </div>
      </div>

      {/* Stats placeholder */}
      <div className="grid grid-cols-3 gap-4">
        {[
          { label: "Students", value: "—", icon: Users },
          { label: "Staff", icon: Users, value: "—" },
          { label: "Classes", icon: Building2, value: "—" },
        ].map((stat) => (
          <div key={stat.label} className="bg-white border border-slate-200 rounded-lg p-5 text-center">
            <stat.icon className="w-5 h-5 text-slate-400 mx-auto mb-2" />
            <p className="text-2xl font-bold text-slate-900">{stat.value}</p>
            <p className="text-xs text-slate-500 mt-0.5">{stat.label}</p>
          </div>
        ))}
      </div>

      {/* Meta */}
      {campus.created_at && (
        <p className="text-xs text-slate-400">
          Created {new Date(campus.created_at).toLocaleDateString()}
          {campus.updated_at && campus.updated_at !== campus.created_at
            ? ` · Updated ${new Date(campus.updated_at).toLocaleDateString()}`
            : ""}
        </p>
      )}
    </div>
  );
}
