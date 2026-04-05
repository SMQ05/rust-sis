"use client";

import { useState, useEffect } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { api, endpoints } from "@/lib/api/client";
import {
  ArrowLeft, UserPlus, Loader2, AlertCircle, User, Mail, Phone, ShieldCheck
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

interface Owner {
  id: string;
  user_id?: string;
  name?: string;
  email?: string;
  phone?: string;
  role?: string;
  is_active?: boolean;
}

export default function CampusOwnersPage() {
  const { id } = useParams<{ id: string }>();
  const [owners, setOwners] = useState<Owner[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [campusName, setCampusName] = useState("Campus");

  // Assign owner form
  const [showForm, setShowForm] = useState(false);
  const [assignEmail, setAssignEmail] = useState("");
  const [assigning, setAssigning] = useState(false);
  const [assignError, setAssignError] = useState("");

  useEffect(() => {
    const load = async () => {
      try {
        // Load campus name
        const campus = await api.get<{ name: string }>(
          endpoints.multiCampus.campusDetail(id)
        );
        setCampusName(campus.name);

        // Load owners
        const data = await api.get<Owner[]>(endpoints.multiCampus.campusOwners(id));
        setOwners(Array.isArray(data) ? data : []);
      } catch (err: any) {
        setError(err.message || "Failed to load owners");
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [id]);

  const handleAssign = async (e: React.FormEvent) => {
    e.preventDefault();
    setAssigning(true);
    setAssignError("");
    try {
      await api.post(endpoints.multiCampus.assignOwner(id), { email: assignEmail });
      // Refresh owners list
      const data = await api.get<Owner[]>(endpoints.multiCampus.campusOwners(id));
      setOwners(Array.isArray(data) ? data : []);
      setAssignEmail("");
      setShowForm(false);
    } catch (err: any) {
      setAssignError(err.message || "Failed to assign owner");
    } finally {
      setAssigning(false);
    }
  };

  return (
    <div className="space-y-6 max-w-2xl">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Link href={`/multi-campus-head/campuses/${id}`}>
            <Button variant="ghost" size="icon" className="h-8 w-8">
              <ArrowLeft className="w-4 h-4" />
            </Button>
          </Link>
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Campus Owners</h1>
            <p className="text-sm text-slate-500">{campusName}</p>
          </div>
        </div>
        <Button
          onClick={() => setShowForm(!showForm)}
          size="sm"
          className="gap-2 bg-indigo-600 hover:bg-indigo-700"
        >
          <UserPlus className="w-4 h-4" />
          Assign Owner
        </Button>
      </div>

      {/* Assign form */}
      {showForm && (
        <form
          onSubmit={handleAssign}
          className="bg-white border-2 border-indigo-200 rounded-lg p-5 space-y-3"
        >
          <h3 className="font-semibold text-slate-900 text-sm">Assign New Owner</h3>
          {assignError && (
            <div className="flex items-center gap-2 bg-red-50 border border-red-200 text-red-800 px-3 py-2 rounded text-sm">
              <AlertCircle className="w-4 h-4 shrink-0" />
              {assignError}
            </div>
          )}
          <div className="flex gap-3">
            <input
              required
              type="email"
              value={assignEmail}
              onChange={(e) => setAssignEmail(e.target.value)}
              placeholder="owner@school.edu"
              className="flex-1 px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
            <Button
              type="submit"
              disabled={assigning}
              size="sm"
              className="gap-2 bg-indigo-600 hover:bg-indigo-700"
            >
              {assigning ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
              Assign
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setShowForm(false)}
            >
              Cancel
            </Button>
          </div>
          <p className="text-xs text-slate-500">
            Enter the email of a registered user to assign them as an owner of this campus.
          </p>
        </form>
      )}

      {error && (
        <div className="flex items-center gap-2 bg-red-50 border border-red-200 text-red-800 px-4 py-3 rounded-lg text-sm">
          <AlertCircle className="w-4 h-4 shrink-0" />
          {error}
        </div>
      )}

      {/* Owners list */}
      {loading ? (
        <div className="flex items-center justify-center h-32">
          <Loader2 className="w-6 h-6 animate-spin text-indigo-600" />
        </div>
      ) : owners.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-lg p-12 text-center">
          <ShieldCheck className="w-10 h-10 text-slate-300 mx-auto mb-3" />
          <p className="text-slate-600 font-medium">No owners assigned</p>
          <p className="text-sm text-slate-400 mt-1">
            Assign a campus owner to give them management access to this campus.
          </p>
          <Button
            onClick={() => setShowForm(true)}
            size="sm"
            className="mt-4 gap-2 bg-indigo-600 hover:bg-indigo-700"
          >
            <UserPlus className="w-4 h-4" />
            Assign First Owner
          </Button>
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-lg divide-y divide-slate-100">
          {owners.map((owner) => (
            <div key={owner.id} className="p-4 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-full bg-indigo-100 flex items-center justify-center">
                  <User className="w-4 h-4 text-indigo-600" />
                </div>
                <div>
                  <p className="text-sm font-medium text-slate-900">
                    {owner.name || "Unknown User"}
                  </p>
                  <div className="flex items-center gap-3 mt-0.5">
                    {owner.email && (
                      <span className="flex items-center gap-1 text-xs text-slate-500">
                        <Mail className="w-3 h-3" /> {owner.email}
                      </span>
                    )}
                    {owner.phone && (
                      <span className="flex items-center gap-1 text-xs text-slate-500">
                        <Phone className="w-3 h-3" /> {owner.phone}
                      </span>
                    )}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {owner.role && (
                  <Badge className="bg-slate-100 text-slate-700 border-slate-200 text-xs">
                    {owner.role}
                  </Badge>
                )}
                {owner.is_active !== undefined && (
                  <Badge
                    className={
                      owner.is_active
                        ? "bg-green-100 text-green-700 border-green-200 text-xs"
                        : "bg-slate-100 text-slate-500 border-slate-200 text-xs"
                    }
                  >
                    {owner.is_active ? "Active" : "Inactive"}
                  </Badge>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
