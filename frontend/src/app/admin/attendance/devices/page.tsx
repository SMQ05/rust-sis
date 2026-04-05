"use client";

import { useEffect, useState } from "react";
import {
  Monitor,
  Plus,
  Trash2,
  Edit2,
  Wifi,
  WifiOff,
  Wrench,
  RefreshCw,
  AlertTriangle,
  X,
  Save,
  Cpu,
  MapPin,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080/api/v1";

function getToken() {
  if (typeof document === "undefined") return null;
  const cookies = document.cookie.split(";").map((c) => c.trim());
  for (const name of ["admin_token", "token", "auth_token"]) {
    const c = cookies.find((c) => c.startsWith(`${name}=`));
    if (c) return c.split("=")[1];
  }
  return localStorage.getItem("admin_token") || localStorage.getItem("token");
}

async function apiFetch(path: string, options?: RequestInit) {
  const token = getToken();
  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options?.headers || {}),
    },
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  if (res.status === 204) return null;
  return res.json();
}

interface Device {
  id: string;
  school_id: string;
  campus_id: string | null;
  serial_number: string;
  device_alias: string | null;
  device_model: string | null;
  ip_address: string | null;
  adms_domain: string | null;
  adms_port: number | null;
  status: "online" | "offline" | "maintenance";
  last_heartbeat: string | null;
  last_punch_at: string | null;
  device_purpose: "entry" | "exit" | "entry_exit" | "classroom";
  firmware_version: string | null;
  is_active: boolean;
  created_at: string;
}

type DevicePurpose = "entry" | "exit" | "entry_exit" | "classroom";

const emptyForm = {
  serial_number: "",
  device_alias: "",
  device_model: "",
  adms_domain: "",
  adms_port: 443,
  device_purpose: "entry" as DevicePurpose,
  campus_id: "",
};

export default function DevicesPage() {
  const [devices, setDevices] = useState<Device[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState({ ...emptyForm });
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  useEffect(() => {
    fetchDevices();
  }, []);

  async function fetchDevices() {
    setLoading(true);
    try {
      const res = await apiFetch("/attendance/devices");
      setDevices(res.data || []);
    } catch {
      setError("Failed to load devices");
    } finally {
      setLoading(false);
    }
  }

  function openAdd() {
    setForm({ ...emptyForm });
    setEditingId(null);
    setShowForm(true);
  }

  function openEdit(d: Device) {
    setForm({
      serial_number: d.serial_number,
      device_alias: d.device_alias || "",
      device_model: d.device_model || "",
      adms_domain: d.adms_domain || "",
      adms_port: d.adms_port || 443,
      device_purpose: d.device_purpose,
      campus_id: d.campus_id || "",
    });
    setEditingId(d.id);
    setShowForm(true);
  }

  async function saveDevice() {
    setSaving(true);
    setError(null);
    try {
      if (editingId) {
        await apiFetch(`/attendance/devices/${editingId}`, {
          method: "PUT",
          body: JSON.stringify(form),
        });
        setSuccess("Device updated successfully.");
      } else {
        await apiFetch("/attendance/devices", {
          method: "POST",
          body: JSON.stringify(form),
        });
        setSuccess("Device added. Configure it to point to your ADMS domain.");
      }
      setShowForm(false);
      fetchDevices();
    } catch (e: any) {
      setError(editingId ? "Failed to update device." : "Failed to add device. Serial number may already exist.");
    } finally {
      setSaving(false);
    }
  }

  async function deleteDevice(id: string) {
    if (!confirm("Delete this device? All punch logs will be preserved.")) return;
    setDeletingId(id);
    try {
      await apiFetch(`/attendance/devices/${id}`, { method: "DELETE" });
      setDevices((prev) => prev.filter((d) => d.id !== id));
      setSuccess("Device removed.");
    } catch {
      setError("Failed to delete device.");
    } finally {
      setDeletingId(null);
    }
  }

  const statusIcon = (status: string) => {
    if (status === "online") return <Wifi className="h-4 w-4 text-green-500" />;
    if (status === "maintenance") return <Wrench className="h-4 w-4 text-yellow-500" />;
    return <WifiOff className="h-4 w-4 text-gray-400" />;
  };

  const purposeLabel = (p: string) =>
    ({ entry: "Entry", exit: "Exit", entry_exit: "Entry/Exit", classroom: "Classroom" }[p] || p);

  return (
    <div className="p-6 space-y-6 max-w-5xl mx-auto">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">ZKTeco Devices</h1>
          <p className="text-sm text-gray-500 mt-1">
            Register your biometric machines and configure their ADMS server address.
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={fetchDevices} className="gap-2">
            <RefreshCw className="h-4 w-4" />
          </Button>
          <Button onClick={openAdd} className="gap-2">
            <Plus className="h-4 w-4" /> Add Device
          </Button>
        </div>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertTriangle className="h-4 w-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
      {success && (
        <Alert className="border-green-200 bg-green-50">
          <AlertDescription className="text-green-800">{success}</AlertDescription>
        </Alert>
      )}

      {/* ADMS Setup Guide */}
      <Card className="border-blue-100 bg-blue-50">
        <CardContent className="py-4">
          <div className="flex gap-3">
            <Cpu className="h-5 w-5 text-blue-600 shrink-0 mt-0.5" />
            <div className="text-sm text-blue-800">
              <strong>Device Setup Guide:</strong> On your ZKTeco machine, go to{" "}
              <em>Menu → Cloud Server Settings (ADMS)</em>. Set the server address to your API
              domain (e.g. <code className="bg-blue-100 px-1 rounded">api.yourschool.com</code>)
              and port <code className="bg-blue-100 px-1 rounded">443</code>. The machine's Serial
              Number (SN) is used to identify which school it belongs to — enter it exactly here.
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Add/Edit Form */}
      {showForm && (
        <Card className="border-2 border-blue-200">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="text-base">{editingId ? "Edit Device" : "Add New Device"}</CardTitle>
              <Button variant="ghost" size="sm" onClick={() => setShowForm(false)}>
                <X className="h-4 w-4" />
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="serial">Serial Number *</Label>
                <Input
                  id="serial"
                  placeholder="e.g. ABCD123456"
                  value={form.serial_number}
                  onChange={(e) => setForm({ ...form, serial_number: e.target.value })}
                  disabled={!!editingId}
                />
                <p className="text-xs text-gray-500">Found on the back of the device or in its settings menu.</p>
              </div>
              <div className="space-y-2">
                <Label htmlFor="alias">Device Name / Location</Label>
                <Input
                  id="alias"
                  placeholder="e.g. Main Gate, Block A"
                  value={form.device_alias}
                  onChange={(e) => setForm({ ...form, device_alias: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="model">Device Model</Label>
                <Input
                  id="model"
                  placeholder="e.g. ZKTeco F22, SpeedFace-V5L"
                  value={form.device_model}
                  onChange={(e) => setForm({ ...form, device_model: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="purpose">Device Purpose</Label>
                <Select
                  value={form.device_purpose}
                  onValueChange={(v: any) => setForm({ ...form, device_purpose: v })}
                >
                  <SelectTrigger id="purpose">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="entry">Entry Only</SelectItem>
                    <SelectItem value="exit">Exit Only</SelectItem>
                    <SelectItem value="entry_exit">Entry + Exit</SelectItem>
                    <SelectItem value="classroom">Classroom</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="adms_domain">ADMS Domain (configured on device)</Label>
                <Input
                  id="adms_domain"
                  placeholder="e.g. api.yourschool.com"
                  value={form.adms_domain}
                  onChange={(e) => setForm({ ...form, adms_domain: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="adms_port">ADMS Port</Label>
                <Input
                  id="adms_port"
                  type="number"
                  placeholder="443"
                  value={form.adms_port}
                  onChange={(e) => setForm({ ...form, adms_port: parseInt(e.target.value) || 443 })}
                />
              </div>
            </div>
            <div className="flex gap-3 mt-6">
              <Button onClick={saveDevice} disabled={saving || !form.serial_number} className="gap-2">
                {saving ? <RefreshCw className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                {editingId ? "Save Changes" : "Add Device"}
              </Button>
              <Button variant="outline" onClick={() => setShowForm(false)}>Cancel</Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Devices List */}
      {loading ? (
        <div className="flex justify-center py-12">
          <RefreshCw className="h-8 w-8 animate-spin text-blue-600" />
        </div>
      ) : devices.length === 0 ? (
        <Card>
          <CardContent className="py-16 text-center">
            <Monitor className="h-12 w-12 text-gray-300 mx-auto mb-4" />
            <h3 className="text-lg font-semibold text-gray-600 mb-2">No devices registered</h3>
            <p className="text-sm text-gray-400 mb-4">
              Add your first ZKTeco biometric device to start collecting attendance data.
            </p>
            <Button onClick={openAdd} className="gap-2">
              <Plus className="h-4 w-4" /> Add First Device
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {devices.map((device) => (
            <Card key={device.id} className={`${!device.is_active ? "opacity-60" : ""}`}>
              <CardContent className="p-5">
                <div className="flex items-start justify-between mb-3">
                  <div className="flex items-center gap-3">
                    {statusIcon(device.status)}
                    <div>
                      <div className="font-semibold text-gray-800">
                        {device.device_alias || device.serial_number}
                      </div>
                      <div className="text-xs text-gray-500">
                        SN: {device.serial_number}
                        {device.device_model && ` · ${device.device_model}`}
                      </div>
                    </div>
                  </div>
                  <div className="flex gap-1">
                    <Button variant="ghost" size="sm" onClick={() => openEdit(device)}>
                      <Edit2 className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => deleteDevice(device.id)}
                      disabled={deletingId === device.id}
                      className="text-red-500 hover:text-red-700 hover:bg-red-50"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>

                <div className="space-y-1.5 text-xs text-gray-600">
                  <div className="flex gap-2">
                    <Badge variant="outline" className="text-xs">{purposeLabel(device.device_purpose)}</Badge>
                    <Badge
                      variant={device.status === "online" ? "default" : "secondary"}
                      className="capitalize text-xs"
                    >
                      {device.status}
                    </Badge>
                    {!device.is_active && <Badge variant="destructive" className="text-xs">Inactive</Badge>}
                  </div>
                  {device.adms_domain && (
                    <div className="flex items-center gap-1 text-gray-500">
                      <MapPin className="h-3 w-3" />
                      {device.adms_domain}:{device.adms_port}
                    </div>
                  )}
                  {device.last_heartbeat && (
                    <div className="text-gray-400">
                      Last heartbeat: {new Date(device.last_heartbeat).toLocaleString()}
                    </div>
                  )}
                  {device.last_punch_at && (
                    <div className="text-gray-400">
                      Last punch: {new Date(device.last_punch_at).toLocaleString()}
                    </div>
                  )}
                  {device.firmware_version && (
                    <div className="text-gray-400">Firmware: {device.firmware_version}</div>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
