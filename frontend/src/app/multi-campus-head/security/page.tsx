"use client";

import { useState } from "react";
import { api, endpoints } from "@/lib/api/client";
import {
  AlertTriangle,
  Send,
  Loader2,
  CheckCircle2,
  AlertCircle,
  ShieldAlert,
  ShieldOff,
  Lock,
  Unlock,
  Ban,
  UserX,
  DollarSign,
  Shield,
  Activity,
  RefreshCw,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";

interface SecurityAction {
  id: string;
  label: string;
  description: string;
  icon: React.ReactNode;
  color: string;
  bgColor: string;
  borderColor: string;
  action: (reason: string) => Promise<void>;
  confirmText: string;
  severity: "critical" | "high" | "medium";
}

export default function SecurityControlsPage() {
  const [form, setForm] = useState({ title: "", message: "", type: "alert", scope: "all" });
  const [sending, setSending] = useState(false);
  const [success, setSuccess] = useState("");
  const [error, setError] = useState("");
  const [confirmed, setConfirmed] = useState(false);

  // Security controls state
  const [securityStatus, setSecurityStatus] = useState({
    financialFrozen: false,
    leadershipSuspended: false,
    roleChangesDisabled: false,
    forceAuditRunning: false,
  });
  const [showActionDialog, setShowActionDialog] = useState(false);
  const [pendingAction, setPendingAction] = useState<SecurityAction | null>(null);
  const [actionReason, setActionReason] = useState("");
  const [actionConfirmed, setActionConfirmed] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);

  const handleSendAlert = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!confirmed) { setError("Please confirm before sending an emergency alert."); return; }
    setSending(true);
    setSuccess("");
    setError("");
    try {
      await api.post(endpoints.multiCampus.emergency.alert, form);
      setSuccess("Emergency alert sent to all campuses!");
      setForm({ title: "", message: "", type: "alert", scope: "all" });
      setConfirmed(false);
    } catch (err: any) {
      setError(err.message || "Failed to send emergency alert");
    } finally {
      setSending(false);
    }
  };

  const executeSecurityAction = async () => {
    if (!pendingAction || !actionConfirmed || !actionReason) return;
    setActionLoading(true);
    try {
      await pendingAction.action(actionReason);
      setSuccess(`Security action executed: ${pendingAction.label}`);
      setShowActionDialog(false);
      setActionReason("");
      setActionConfirmed(false);
      setPendingAction(null);
      // Toggle the corresponding status
      if (pendingAction.id === "freeze_financial") setSecurityStatus(s => ({ ...s, financialFrozen: !s.financialFrozen }));
      if (pendingAction.id === "suspend_leadership") setSecurityStatus(s => ({ ...s, leadershipSuspended: !s.leadershipSuspended }));
      if (pendingAction.id === "disable_roles") setSecurityStatus(s => ({ ...s, roleChangesDisabled: !s.roleChangesDisabled }));
      if (pendingAction.id === "force_audit") setSecurityStatus(s => ({ ...s, forceAuditRunning: true }));
    } catch (err: any) {
      setError(err.message || "Failed to execute security action");
    } finally {
      setActionLoading(false);
    }
  };

  const openSecurityAction = (action: SecurityAction) => {
    setPendingAction(action);
    setActionReason("");
    setActionConfirmed(false);
    setShowActionDialog(true);
  };

  const securityActions: SecurityAction[] = [
    {
      id: "freeze_financial",
      label: securityStatus.financialFrozen ? "Unfreeze Financial Approvals" : "Freeze Financial Approvals",
      description: securityStatus.financialFrozen
        ? "Re-enable all financial transactions and approvals across campuses."
        : "Immediately halt all financial transactions and approvals across all campuses. No payments, refunds, or disbursements can be processed.",
      icon: securityStatus.financialFrozen ? <Unlock className="w-6 h-6" /> : <DollarSign className="w-6 h-6" />,
      color: securityStatus.financialFrozen ? "text-green-600" : "text-red-600",
      bgColor: securityStatus.financialFrozen ? "bg-green-50" : "bg-red-50",
      borderColor: securityStatus.financialFrozen ? "border-green-200" : "border-red-200",
      action: async (reason: string) => {
        await api.post(endpoints.multiCampus.emergency.freezeFinancial, { reason, campuses: "all" });
      },
      confirmText: securityStatus.financialFrozen
        ? "I confirm I want to re-enable financial operations across all campuses."
        : "I confirm I want to freeze ALL financial operations across all campuses.",
      severity: "critical",
    },
    {
      id: "suspend_leadership",
      label: securityStatus.leadershipSuspended ? "Restore Campus Leadership" : "Suspend Campus Leadership",
      description: securityStatus.leadershipSuspended
        ? "Re-enable all suspended campus leaders and restore their access."
        : "Temporarily suspend all campus leaders (Institute Owners). They will lose access until reinstated. Only use for serious breaches.",
      icon: securityStatus.leadershipSuspended ? <RefreshCw className="w-6 h-6" /> : <UserX className="w-6 h-6" />,
      color: securityStatus.leadershipSuspended ? "text-green-600" : "text-red-600",
      bgColor: securityStatus.leadershipSuspended ? "bg-green-50" : "bg-red-50",
      borderColor: securityStatus.leadershipSuspended ? "border-green-200" : "border-red-200",
      action: async (reason: string) => {
        await api.post(endpoints.multiCampus.emergency.suspendLeadership, { reason, campuses: "all" });
      },
      confirmText: securityStatus.leadershipSuspended
        ? "I confirm I want to restore all suspended campus leaders."
        : "I confirm I want to suspend ALL campus leadership immediately.",
      severity: "critical",
    },
    {
      id: "disable_roles",
      label: securityStatus.roleChangesDisabled ? "Enable Role Modifications" : "Disable Role Modifications",
      description: securityStatus.roleChangesDisabled
        ? "Allow role changes and permission modifications to resume across all campuses."
        : "Prevent any role assignments, permission changes, or administrative modifications across all campuses.",
      icon: securityStatus.roleChangesDisabled ? <Shield className="w-6 h-6" /> : <ShieldOff className="w-6 h-6" />,
      color: securityStatus.roleChangesDisabled ? "text-green-600" : "text-amber-600",
      bgColor: securityStatus.roleChangesDisabled ? "bg-green-50" : "bg-amber-50",
      borderColor: securityStatus.roleChangesDisabled ? "border-green-200" : "border-amber-200",
      action: async (reason: string) => {
        await api.post(endpoints.multiCampus.emergency.disableRoleChanges, { reason, campuses: "all" });
      },
      confirmText: securityStatus.roleChangesDisabled
        ? "I confirm I want to re-enable role modifications across all campuses."
        : "I confirm I want to disable ALL role modifications across all campuses.",
      severity: "high",
    },
    {
      id: "force_audit",
      label: "Force Security Audit",
      description: "Trigger a comprehensive security audit across all campuses. This will generate detailed reports on all access patterns, permission usage, and anomalies.",
      icon: <Activity className="w-6 h-6" />,
      color: "text-blue-600",
      bgColor: "bg-blue-50",
      borderColor: "border-blue-200",
      action: async (reason: string) => {
        await api.post(endpoints.multiCampus.auditLogs, { type: "force_audit", reason });
      },
      confirmText: "I confirm I want to trigger a comprehensive security audit across all campuses.",
      severity: "medium",
    },
  ];

  const getSeverityBadge = (severity: string) => {
    switch (severity) {
      case "critical":
        return <Badge className="bg-red-100 text-red-700 hover:bg-red-100">Critical</Badge>;
      case "high":
        return <Badge className="bg-amber-100 text-amber-700 hover:bg-amber-100">High Impact</Badge>;
      case "medium":
        return <Badge className="bg-blue-100 text-blue-700 hover:bg-blue-100">Standard</Badge>;
      default:
        return <Badge variant="outline">{severity}</Badge>;
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 bg-red-100 rounded-lg flex items-center justify-center">
          <ShieldAlert className="w-6 h-6 text-red-600" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Security Controls</h1>
          <p className="text-sm text-slate-500">Emergency actions and security management across all campuses</p>
        </div>
      </div>

      {/* Messages */}
      {success && (
        <div className="flex items-center gap-2 bg-green-50 border border-green-200 text-green-800 px-4 py-3 rounded-lg text-sm">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          {success}
          <button onClick={() => setSuccess("")} className="ml-auto text-green-600 hover:text-green-800">✕</button>
        </div>
      )}
      {error && (
        <div className="flex items-center gap-2 bg-red-50 border border-red-200 text-red-800 px-4 py-3 rounded-lg text-sm">
          <AlertCircle className="w-4 h-4 shrink-0" />
          {error}
          <button onClick={() => setError("")} className="ml-auto text-red-600 hover:text-red-800">✕</button>
        </div>
      )}

      {/* Active Security Status */}
      {(securityStatus.financialFrozen || securityStatus.leadershipSuspended || securityStatus.roleChangesDisabled || securityStatus.forceAuditRunning) && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-semibold text-red-900">Active Security Controls</p>
              <div className="flex flex-wrap gap-2 mt-2">
                {securityStatus.financialFrozen && (
                  <Badge variant="destructive"><Lock className="w-3 h-3 mr-1" />Financial Frozen</Badge>
                )}
                {securityStatus.leadershipSuspended && (
                  <Badge variant="destructive"><UserX className="w-3 h-3 mr-1" />Leadership Suspended</Badge>
                )}
                {securityStatus.roleChangesDisabled && (
                  <Badge variant="destructive"><ShieldOff className="w-3 h-3 mr-1" />Role Changes Disabled</Badge>
                )}
                {securityStatus.forceAuditRunning && (
                  <Badge className="bg-blue-100 text-blue-700 hover:bg-blue-100"><Activity className="w-3 h-3 mr-1" />Audit Running</Badge>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      <Tabs defaultValue="controls" className="w-full">
        <TabsList className="grid w-full grid-cols-2 lg:w-[400px]">
          <TabsTrigger value="controls">Security Controls</TabsTrigger>
          <TabsTrigger value="alerts">Emergency Alerts</TabsTrigger>
        </TabsList>

        {/* Security Controls Tab */}
        <TabsContent value="controls" className="mt-4 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {securityActions.map((action) => (
              <Card key={action.id} className={`${action.borderColor} hover:shadow-md transition-shadow`}>
                <CardContent className="p-5">
                  <div className="flex items-start justify-between">
                    <div className={`w-12 h-12 ${action.bgColor} rounded-lg flex items-center justify-center ${action.color}`}>
                      {action.icon}
                    </div>
                    {getSeverityBadge(action.severity)}
                  </div>
                  <h3 className="font-semibold text-slate-900 mt-4">{action.label}</h3>
                  <p className="text-sm text-slate-500 mt-1 line-clamp-2">{action.description}</p>
                  <Button
                    className="mt-4 w-full"
                    variant={action.severity === "critical" ? "destructive" : action.severity === "high" ? "outline" : "default"}
                    onClick={() => openSecurityAction(action)}
                  >
                    {action.label}
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>

          {/* Security Guidelines */}
          <Card className="border-slate-200">
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <Shield className="w-5 h-5 text-slate-600" />
                Security Guidelines
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
                <div className="p-3 bg-red-50 border border-red-100 rounded-lg">
                  <p className="font-medium text-red-800 mb-1">Critical Actions</p>
                  <p className="text-red-700 text-xs">
                    Financial freezes and leadership suspensions take immediate effect across all campuses. Use only in genuine emergencies.
                  </p>
                </div>
                <div className="p-3 bg-amber-50 border border-amber-100 rounded-lg">
                  <p className="font-medium text-amber-800 mb-1">High Impact Actions</p>
                  <p className="text-amber-700 text-xs">
                    Disabling role modifications prevents all permission changes. Useful during security investigations.
                  </p>
                </div>
                <div className="p-3 bg-blue-50 border border-blue-100 rounded-lg">
                  <p className="font-medium text-blue-800 mb-1">Standard Actions</p>
                  <p className="text-blue-700 text-xs">
                    Security audits are non-disruptive and generate reports for review. Can be run periodically.
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Emergency Alerts Tab */}
        <TabsContent value="alerts" className="mt-4">
          <div className="max-w-2xl space-y-4">
            <div className="bg-red-50 border border-red-200 rounded-lg p-4">
              <div className="flex items-start gap-3">
                <AlertTriangle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-semibold text-red-900">Emergency Use Only</p>
                  <p className="text-xs text-red-700 mt-0.5">
                    Emergency alerts are immediately broadcast to all selected campuses and will interrupt normal operations.
                    Only use this for genuine emergencies such as safety threats, critical system failures, or urgent policy mandates.
                  </p>
                </div>
              </div>
            </div>

            <Card className="border-red-200">
              <CardContent className="p-6">
                <form onSubmit={handleSendAlert} className="space-y-5">
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">Alert Title</label>
                    <input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })}
                      className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-red-500"
                      placeholder="e.g. Campus Evacuation Required" />
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-1">Alert Type</label>
                      <select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}
                        className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-red-500">
                        <option value="alert">General Alert</option>
                        <option value="evacuation">Evacuation</option>
                        <option value="lockdown">Lockdown</option>
                        <option value="safety">Safety Threat</option>
                        <option value="system">System Outage</option>
                        <option value="weather">Weather Emergency</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-1">Scope</label>
                      <select value={form.scope} onChange={(e) => setForm({ ...form, scope: e.target.value })}
                        className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-red-500">
                        <option value="all">All Campuses</option>
                        <option value="staff">Staff Only</option>
                        <option value="students">Students &amp; Parents</option>
                        <option value="admins">Admins Only</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">Emergency Message</label>
                    <textarea required value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })}
                      rows={4} className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-red-500"
                      placeholder="Describe the emergency situation and required actions..." />
                  </div>

                  <div className="flex items-start gap-3 p-3 bg-red-50 border border-red-200 rounded-lg">
                    <input type="checkbox" id="confirm" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)}
                      className="mt-0.5 accent-red-600" />
                    <label htmlFor="confirm" className="text-sm text-red-800 cursor-pointer">
                      I confirm this is a genuine emergency and I authorize broadcasting this alert to all affected campuses.
                    </label>
                  </div>

                  <Button type="submit" disabled={sending || !confirmed} className="w-full bg-red-600 hover:bg-red-700 text-white">
                    {sending ? (
                      <><Loader2 className="w-4 h-4 animate-spin mr-2" />Sending Emergency Alert...</>
                    ) : (
                      <><AlertTriangle className="w-4 h-4 mr-2" />Send Emergency Alert</>
                    )}
                  </Button>
                </form>
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>

      {/* Security Action Confirmation Dialog */}
      <Dialog open={showActionDialog} onOpenChange={setShowActionDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <ShieldAlert className={`w-5 h-5 ${pendingAction?.color || "text-red-600"}`} />
              {pendingAction?.label}
            </DialogTitle>
            <DialogDescription>
              {pendingAction?.description}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            {pendingAction?.severity === "critical" && (
              <div className="bg-red-50 border border-red-200 rounded-lg p-3">
                <div className="flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 text-red-500 mt-0.5" />
                  <div className="text-sm text-red-800">
                    <p className="font-medium">Critical Action</p>
                    <p className="text-xs mt-0.5">This action takes effect immediately across all campuses and cannot be automatically undone.</p>
                  </div>
                </div>
              </div>
            )}
            <div className="space-y-2">
              <label className="text-sm font-medium">Reason <span className="text-red-500">*</span></label>
              <Textarea value={actionReason} onChange={(e) => setActionReason(e.target.value)}
                placeholder="Provide a detailed reason for this security action..." rows={4} />
            </div>
            <div className="flex items-start gap-3 p-3 bg-slate-50 border border-slate-200 rounded-lg">
              <input type="checkbox" id="actionConfirm" checked={actionConfirmed} onChange={(e) => setActionConfirmed(e.target.checked)}
                className="mt-0.5 accent-red-600" />
              <label htmlFor="actionConfirm" className="text-sm text-slate-700 cursor-pointer">
                {pendingAction?.confirmText}
              </label>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setShowActionDialog(false); setPendingAction(null); }}>
              Cancel
            </Button>
            <Button
              variant={pendingAction?.severity === "critical" ? "destructive" : "default"}
              onClick={executeSecurityAction}
              disabled={actionLoading || !actionConfirmed || !actionReason}
            >
              {actionLoading ? (
                <><Loader2 className="w-4 h-4 animate-spin mr-2" />Executing...</>
              ) : (
                <>Execute Action</>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
