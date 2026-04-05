"use client";

import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Loader2, Plus, MessageCircle, Phone, Settings2, Trash2, RefreshCw } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { saasOwnerApi } from "@/lib/api";

interface School {
  id: string;
  name: string;
  subdomain: string;
  email?: string;
}

interface Integration {
  id: string;
  school_id: string;
  integration_type: "whatsapp" | "sms";
  provider: string;
  config: Record<string, unknown>;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

interface WhatsAppForm {
  provider: string;
  api_key: string;
  phone_number_id: string;
  business_account_id: string;
  twilio_account_sid: string;
  twilio_auth_token: string;
  twilio_phone_number: string;
  session_id: string;
  is_active: boolean;
}

interface SmsForm {
  provider: string;
  api_key: string;
  api_secret: string;
  sender_id: string;
  host24_api_key: string;
  host24_sender_id: string;
  is_active: boolean;
}

const defaultWhatsApp: WhatsAppForm = {
  provider: "baileys",
  api_key: "",
  phone_number_id: "",
  business_account_id: "",
  twilio_account_sid: "",
  twilio_auth_token: "",
  twilio_phone_number: "",
  session_id: "",
  is_active: false,
};

const defaultSms: SmsForm = {
  provider: "textbee",
  api_key: "",
  api_secret: "",
  sender_id: "",
  host24_api_key: "",
  host24_sender_id: "",
  is_active: false,
};

export default function IntegrationsPage() {
  const [schools, setSchools] = useState<School[]>([]);
  const [integrations, setIntegrations] = useState<Integration[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedSchool, setSelectedSchool] = useState<string>("");

  // WhatsApp dialog
  const [showWhatsApp, setShowWhatsApp] = useState(false);
  const [whatsAppForm, setWhatsAppForm] = useState<WhatsAppForm>(defaultWhatsApp);
  const [savingWhatsApp, setSavingWhatsApp] = useState(false);

  // SMS dialog
  const [showSms, setShowSms] = useState(false);
  const [smsForm, setSmsForm] = useState<SmsForm>(defaultSms);
  const [savingSms, setSavingSms] = useState(false);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [schoolsRes, integrationsRes] = await Promise.all([
        saasOwnerApi.getSchoolsForIntegration(),
        saasOwnerApi.getIntegrations({}),
      ]);
      setSchools((schoolsRes as { schools: School[] }).schools || []);
      setIntegrations((integrationsRes as { integrations: Integration[] }).integrations || []);
    } catch (err) {
      console.error("Failed to fetch data:", err);
    } finally {
      setLoading(false);
    }
  };

  const getSchoolName = (schoolId: string) => {
    const school = schools.find(s => s.id === schoolId);
    return school?.name || schoolId;
  };

  const getIntegrationForSchool = (schoolId: string, type: "whatsapp" | "sms") => {
    return integrations.find(i => i.school_id === schoolId && i.integration_type === type);
  };

  const openWhatsAppConfig = (schoolId: string) => {
    setSelectedSchool(schoolId);
    const existing = getIntegrationForSchool(schoolId, "whatsapp");
    if (existing?.config) {
      setWhatsAppForm({
        provider: existing.provider || "baileys",
        api_key: String(existing.config.api_key || ""),
        phone_number_id: String(existing.config.phone_number_id || ""),
        business_account_id: String(existing.config.business_account_id || ""),
        twilio_account_sid: String(existing.config.twilio_account_sid || ""),
        twilio_auth_token: String(existing.config.twilio_auth_token || ""),
        twilio_phone_number: String(existing.config.twilio_phone_number || ""),
        session_id: String(existing.config.session_id || ""),
        is_active: existing.is_active,
      });
    } else {
      setWhatsAppForm(defaultWhatsApp);
    }
    setShowWhatsApp(true);
  };

  const openSmsConfig = (schoolId: string) => {
    setSelectedSchool(schoolId);
    const existing = getIntegrationForSchool(schoolId, "sms");
    if (existing?.config) {
      setSmsForm({
        provider: existing.provider || "textbee",
        api_key: String(existing.config.api_key || ""),
        api_secret: String(existing.config.api_secret || ""),
        sender_id: String(existing.config.sender_id || ""),
        host24_api_key: String(existing.config.host24_api_key || ""),
        host24_sender_id: String(existing.config.host24_sender_id || ""),
        is_active: existing.is_active,
      });
    } else {
      setSmsForm(defaultSms);
    }
    setShowSms(true);
  };

  const saveWhatsApp = async () => {
    if (!selectedSchool) return;
    setSavingWhatsApp(true);
    try {
      await saasOwnerApi.configureWhatsApp(selectedSchool, {
        provider: whatsAppForm.provider,
        api_key: whatsAppForm.api_key || undefined,
        phone_number_id: whatsAppForm.phone_number_id || undefined,
        business_account_id: whatsAppForm.business_account_id || undefined,
        twilio_account_sid: whatsAppForm.twilio_account_sid || undefined,
        twilio_auth_token: whatsAppForm.twilio_auth_token || undefined,
        twilio_phone_number: whatsAppForm.twilio_phone_number || undefined,
        session_id: whatsAppForm.session_id || undefined,
        is_active: whatsAppForm.is_active,
      });
      setShowWhatsApp(false);
      await fetchData();
    } catch (err) {
      console.error("Failed to save WhatsApp:", err);
    } finally {
      setSavingWhatsApp(false);
    }
  };

  const saveSms = async () => {
    if (!selectedSchool) return;
    setSavingSms(true);
    try {
      await saasOwnerApi.configureSms(selectedSchool, {
        provider: smsForm.provider,
        api_key: smsForm.api_key || undefined,
        api_secret: smsForm.api_secret || undefined,
        sender_id: smsForm.sender_id || undefined,
        host24_api_key: smsForm.host24_api_key || undefined,
        host24_sender_id: smsForm.host24_sender_id || undefined,
        is_active: smsForm.is_active,
      });
      setShowSms(false);
      await fetchData();
    } catch (err) {
      console.error("Failed to save SMS:", err);
    } finally {
      setSavingSms(false);
    }
  };

  const activeWhatsApp = integrations.filter(i => i.integration_type === "whatsapp" && i.is_active).length;
  const activeSms = integrations.filter(i => i.integration_type === "sms" && i.is_active).length;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Communication Integrations</h1>
          <p className="text-gray-400 mt-1">Configure WhatsApp and SMS providers for each school.</p>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={fetchData}
          className="border-gray-700 text-gray-300 hover:bg-gray-800"
        >
          <RefreshCw className={`h-4 w-4 mr-1 ${loading ? "animate-spin" : ""}`} />
          Refresh
        </Button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        <Card className="border-gray-800 bg-[#0d0d14]">
          <CardContent className="p-4">
            <div className="flex items-center gap-2">
              <MessageCircle className="h-5 w-5 text-green-400" />
              <div>
                <p className="text-2xl font-bold text-white">{activeWhatsApp}</p>
                <p className="text-xs text-gray-500">Active WhatsApp</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="border-gray-800 bg-[#0d0d14]">
          <CardContent className="p-4">
            <div className="flex items-center gap-2">
              <Phone className="h-5 w-5 text-blue-400" />
              <div>
                <p className="text-2xl font-bold text-white">{activeSms}</p>
                <p className="text-xs text-gray-500">Active SMS</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="border-gray-800 bg-[#0d0d14]">
          <CardContent className="p-4">
            <p className="text-2xl font-bold text-white">{schools.length}</p>
            <p className="text-xs text-gray-500">Total Schools</p>
          </CardContent>
        </Card>
        <Card className="border-gray-800 bg-[#0d0d14]">
          <CardContent className="p-4">
            <p className="text-2xl font-bold text-white">{integrations.length}</p>
            <p className="text-xs text-gray-500">Total Configurations</p>
          </CardContent>
        </Card>
      </div>

      {/* Schools Table */}
      <Card className="border-gray-800 bg-[#0d0d14]">
        <CardHeader className="pb-3">
          <CardTitle className="text-lg text-white">Schools & Integrations</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-6 w-6 animate-spin text-blue-500" />
              <span className="ml-2 text-gray-400">Loading...</span>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="border-gray-800 hover:bg-transparent">
                  <TableHead className="text-gray-500">School</TableHead>
                  <TableHead className="text-gray-500">WhatsApp</TableHead>
                  <TableHead className="text-gray-500">SMS</TableHead>
                  <TableHead className="text-gray-500 text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {schools.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={4} className="text-center py-8 text-gray-500">
                      No schools found.
                    </TableCell>
                  </TableRow>
                ) : (
                  schools.map((school) => {
                    const waIntegration = getIntegrationForSchool(school.id, "whatsapp");
                    const smsIntegration = getIntegrationForSchool(school.id, "sms");
                    return (
                      <TableRow key={school.id} className="border-gray-800 hover:bg-gray-800/30">
                        <TableCell>
                          <div>
                            <p className="font-medium text-white">{school.name}</p>
                            <p className="text-xs text-gray-500">{school.subdomain}</p>
                          </div>
                        </TableCell>
                        <TableCell>
                          {waIntegration ? (
                            <Badge variant="outline" className={waIntegration.is_active ? "bg-green-500/10 text-green-400 border-green-500/30" : "bg-gray-500/10 text-gray-400 border-gray-500/30"}>
                              {waIntegration.provider} {waIntegration.is_active ? "✓" : "✗"}
                            </Badge>
                          ) : (
                            <span className="text-gray-500 text-sm">Not configured</span>
                          )}
                        </TableCell>
                        <TableCell>
                          {smsIntegration ? (
                            <Badge variant="outline" className={smsIntegration.is_active ? "bg-green-500/10 text-green-400 border-green-500/30" : "bg-gray-500/10 text-gray-400 border-gray-500/30"}>
                              {smsIntegration.provider} {smsIntegration.is_active ? "✓" : "✗"}
                            </Badge>
                          ) : (
                            <span className="text-gray-500 text-sm">Not configured</span>
                          )}
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex justify-end gap-2">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => openWhatsAppConfig(school.id)}
                              className="text-green-400 hover:text-green-300 hover:bg-green-500/10"
                              title="Configure WhatsApp"
                            >
                              <MessageCircle className="h-4 w-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => openSmsConfig(school.id)}
                              className="text-blue-400 hover:text-blue-300 hover:bg-blue-500/10"
                              title="Configure SMS"
                            >
                              <Phone className="h-4 w-4" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* WhatsApp Dialog */}
      <Dialog open={showWhatsApp} onOpenChange={setShowWhatsApp}>
        <DialogContent className="bg-[#0d0d14] border-gray-700 text-white max-w-lg max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-white flex items-center gap-2">
              <MessageCircle className="h-5 w-5 text-green-400" />
              WhatsApp Configuration
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label className="text-gray-300">Provider</Label>
              <Select value={whatsAppForm.provider} onValueChange={(v) => setWhatsAppForm(f => ({ ...f, provider: v }))}>
                <SelectTrigger className="bg-gray-800 border-gray-600 text-white">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="bg-gray-800 border-gray-700">
                  <SelectItem value="baileys" className="text-white focus:bg-gray-700">Baileys (Self-hosted)</SelectItem>
                  <SelectItem value="meta" className="text-white focus:bg-gray-700">Meta Official API</SelectItem>
                  <SelectItem value="twilio" className="text-white focus:bg-gray-700">Twilio</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {whatsAppForm.provider === "baileys" && (
              <>
                <div className="space-y-1.5">
                  <Label className="text-gray-300">Session ID</Label>
                  <Input
                    value={whatsAppForm.session_id}
                    onChange={(e) => setWhatsAppForm(f => ({ ...f, session_id: e.target.value }))}
                    placeholder="baileys-session-001"
                    className="bg-gray-800 border-gray-600 text-white"
                  />
                </div>
              </>
            )}

            {whatsAppForm.provider === "meta" && (
              <>
                <div className="space-y-1.5">
                  <Label className="text-gray-300">Access Token</Label>
                  <Input
                    type="password"
                    value={whatsAppForm.api_key}
                    onChange={(e) => setWhatsAppForm(f => ({ ...f, api_key: e.target.value }))}
                    placeholder="Enter Meta access token"
                    className="bg-gray-800 border-gray-600 text-white"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-gray-300">Phone Number ID</Label>
                  <Input
                    value={whatsAppForm.phone_number_id}
                    onChange={(e) => setWhatsAppForm(f => ({ ...f, phone_number_id: e.target.value }))}
                    placeholder="Enter phone number ID"
                    className="bg-gray-800 border-gray-600 text-white"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-gray-300">Business Account ID</Label>
                  <Input
                    value={whatsAppForm.business_account_id}
                    onChange={(e) => setWhatsAppForm(f => ({ ...f, business_account_id: e.target.value }))}
                    placeholder="Enter business account ID"
                    className="bg-gray-800 border-gray-600 text-white"
                  />
                </div>
              </>
            )}

            {whatsAppForm.provider === "twilio" && (
              <>
                <div className="space-y-1.5">
                  <Label className="text-gray-300">Account SID</Label>
                  <Input
                    value={whatsAppForm.twilio_account_sid}
                    onChange={(e) => setWhatsAppForm(f => ({ ...f, twilio_account_sid: e.target.value }))}
                    placeholder="ACxxxxxxxxxxxxxxx"
                    className="bg-gray-800 border-gray-600 text-white"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-gray-300">Auth Token</Label>
                  <Input
                    type="password"
                    value={whatsAppForm.twilio_auth_token}
                    onChange={(e) => setWhatsAppForm(f => ({ ...f, twilio_auth_token: e.target.value }))}
                    placeholder="Enter Twilio auth token"
                    className="bg-gray-800 border-gray-600 text-white"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-gray-300">WhatsApp Phone Number</Label>
                  <Input
                    value={whatsAppForm.twilio_phone_number}
                    onChange={(e) => setWhatsAppForm(f => ({ ...f, twilio_phone_number: e.target.value }))}
                    placeholder="+1234567890"
                    className="bg-gray-800 border-gray-600 text-white"
                  />
                </div>
              </>
            )}

            <div className="flex items-center justify-between">
              <Label className="text-gray-300">Active</Label>
              <Switch
                checked={whatsAppForm.is_active}
                onCheckedChange={(checked) => setWhatsAppForm(f => ({ ...f, is_active: checked }))}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowWhatsApp(false)} className="border-gray-600 text-gray-300 hover:bg-gray-800">
              Cancel
            </Button>
            <Button onClick={saveWhatsApp} disabled={savingWhatsApp} className="bg-green-600 hover:bg-green-700 text-white">
              {savingWhatsApp ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Saving...</> : "Save WhatsApp"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* SMS Dialog */}
      <Dialog open={showSms} onOpenChange={setShowSms}>
        <DialogContent className="bg-[#0d0d14] border-gray-700 text-white max-w-lg max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-white flex items-center gap-2">
              <Phone className="h-5 w-5 text-blue-400" />
              SMS Configuration
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label className="text-gray-300">Provider</Label>
              <Select value={smsForm.provider} onValueChange={(v) => setSmsForm(f => ({ ...f, provider: v }))}>
                <SelectTrigger className="bg-gray-800 border-gray-600 text-white">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="bg-gray-800 border-gray-700">
                  <SelectItem value="textbee" className="text-white focus:bg-gray-700">TextBee</SelectItem>
                  <SelectItem value="host24" className="text-white focus:bg-gray-700">Host24</SelectItem>
                  <SelectItem value="twilio" className="text-white focus:bg-gray-700">Twilio</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {smsForm.provider === "textbee" && (
              <>
                <div className="space-y-1.5">
                  <Label className="text-gray-300">API Key</Label>
                  <Input
                    type="password"
                    value={smsForm.api_key}
                    onChange={(e) => setSmsForm(f => ({ ...f, api_key: e.target.value }))}
                    placeholder="Enter TextBee API key"
                    className="bg-gray-800 border-gray-600 text-white"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-gray-300">API Secret</Label>
                  <Input
                    type="password"
                    value={smsForm.api_secret}
                    onChange={(e) => setSmsForm(f => ({ ...f, api_secret: e.target.value }))}
                    placeholder="Enter TextBee API secret"
                    className="bg-gray-800 border-gray-600 text-white"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-gray-300">Sender ID</Label>
                  <Input
                    value={smsForm.sender_id}
                    onChange={(e) => setSmsForm(f => ({ ...f, sender_id: e.target.value }))}
                    placeholder="SCHOOL"
                    className="bg-gray-800 border-gray-600 text-white"
                  />
                </div>
              </>
            )}

            {smsForm.provider === "host24" && (
              <>
                <div className="space-y-1.5">
                  <Label className="text-gray-300">API Key</Label>
                  <Input
                    type="password"
                    value={smsForm.host24_api_key}
                    onChange={(e) => setSmsForm(f => ({ ...f, host24_api_key: e.target.value }))}
                    placeholder="Enter Host24 API key"
                    className="bg-gray-800 border-gray-600 text-white"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-gray-300">Sender ID</Label>
                  <Input
                    value={smsForm.host24_sender_id}
                    onChange={(e) => setSmsForm(f => ({ ...f, host24_sender_id: e.target.value }))}
                    placeholder="SCHOOL"
                    className="bg-gray-800 border-gray-600 text-white"
                  />
                </div>
              </>
            )}

            {smsForm.provider === "twilio" && (
              <>
                <div className="space-y-1.5">
                  <Label className="text-gray-300">Account SID</Label>
                  <Input
                    value={smsForm.api_key}
                    onChange={(e) => setSmsForm(f => ({ ...f, api_key: e.target.value }))}
                    placeholder="ACxxxxxxxxxxxxxxx"
                    className="bg-gray-800 border-gray-600 text-white"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-gray-300">Auth Token</Label>
                  <Input
                    type="password"
                    value={smsForm.api_secret}
                    onChange={(e) => setSmsForm(f => ({ ...f, api_secret: e.target.value }))}
                    placeholder="Enter Twilio auth token"
                    className="bg-gray-800 border-gray-600 text-white"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-gray-300">Phone Number</Label>
                  <Input
                    value={smsForm.sender_id}
                    onChange={(e) => setSmsForm(f => ({ ...f, sender_id: e.target.value }))}
                    placeholder="+1234567890"
                    className="bg-gray-800 border-gray-600 text-white"
                  />
                </div>
              </>
            )}

            <div className="flex items-center justify-between">
              <Label className="text-gray-300">Active</Label>
              <Switch
                checked={smsForm.is_active}
                onCheckedChange={(checked) => setSmsForm(f => ({ ...f, is_active: checked }))}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowSms(false)} className="border-gray-600 text-gray-300 hover:bg-gray-800">
              Cancel
            </Button>
            <Button onClick={saveSms} disabled={savingSms} className="bg-blue-600 hover:bg-blue-700 text-white">
              {savingSms ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Saving...</> : "Save SMS"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
