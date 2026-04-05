"use client";

import { useState, useEffect, useCallback } from "react";
import { api, endpoints } from "@/lib/api/client";
import { instituteOwnerApi } from "@/lib/api";
import {
  ShieldAlert,
  Shield,
  ShieldOff,
  Lock,
  Unlock,
  AlertTriangle,
  CheckCircle2,
  AlertCircle,
  Loader2,
  DollarSign,
  FileText,
  Bell,
  BellOff,
  Activity,
  Clock,
  RefreshCw,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";

interface EmergencyStatus {
  financial_frozen: boolean;
  role_changes_disabled: boolean;
  exam_modifications_locked: boolean;
  notifications_disabled: boolean;
  last_updated?: string;
}

interface SecurityAction {
  id: string;
  label: string;
  description: string;
  icon: React.ReactNode;
  color: string;
  bgColor: string;
  borderColor: string;
  isActive: boolean;
  activateEndpoint: string;
  deactivateEndpoint: string;
  severity: "critical" | "high" | "medium";
  confirmText: string;
}

export default function SecurityControlsPage() {
  const [status, setStatus] = useState<EmergencyStatus>({
    financial_frozen: false,
    role_changes_disabled: false,
    exam_modifications_locked: false,
    notifications_disabled: false,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // Action dialog
  const [showDialog, setShowDialog] = useState(false);
  const [pendingAction, setPendingAction] = useState<SecurityAction | null>(null);
  const [actionReason, setActionReason] = useState("");
  const [actionConfirmed, setActionConfirmed] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);

  // Recent actions log (fetched from audit API)
  const [recentActions, setRecentActions] = useState<Array<{
    action: string;
    timestamp: string;
    by: string;
    reason: string;
  }>>([]);
  const [logsLoading, setLogsLoading] = useState(false);

  const fetchRecentActions = useCallback(async () => {
    setLogsLoading(true);
    try {
      // Backend returns AuditLogEntry with snake_case fields
      const response = await instituteOwnerApi.getAuditLogs({ perPage: 20, page: 1 });
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const items = (response.items || []) as any[];
      // Filter to only emergency_control actions (resource_type field from backend)
      const securityLogs = items.filter(
        (l) => l.resource_type === "emergency_control" || l.entityType === "emergency_control"
      );
      setRecentActions(
        securityLogs.map((l) => ({
          action: (l.action || "").replace(/_/g, " ").replace(/\b\w/g, (c: string) => c.toUpperCase()),
          timestamp: (() => {
            const ts = l.created_at || l.createdAt;
            return ts ? new Date(ts).toLocaleString("en-US", {
              month: "short",
              day: "numeric",
              year: "numeric",
              hour: "2-digit",
              minute: "2-digit",
            }) : "";
          })(),
          by: l.user_name || l.performedByName || "Owner",
          reason: l.details || l.description || "",
        }))
      );
    } catch {
      // Silently fail — non-critical
    } finally {
      setLogsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchStatus();
    fetchRecentActions();
  }, [fetchRecentActions]);

  const fetchStatus = async () => {
    setLoading(true);
    try {
      const res = await api.get<EmergencyStatus>(endpoints.instituteOwner.emergency.status);
      setStatus(res);
    } catch {
      // Use default state
    } finally {
      setLoading(false);
    }
  };

  const executeAction = async () => {
    if (!pendingAction || !actionConfirmed || !actionReason) return;
    setActionLoading(true);
    try {
      const endpoint = pendingAction.isActive
        ? pendingAction.deactivateEndpoint
        : pendingAction.activateEndpoint;
      await api.post(endpoint, { reason: actionReason });

      // Toggle the status
      if (pendingAction.id === "freeze_financial") {
        setStatus(s => ({ ...s, financial_frozen: !s.financial_frozen }));
      } else if (pendingAction.id === "disable_roles") {
        setStatus(s => ({ ...s, role_changes_disabled: !s.role_changes_disabled }));
      } else if (pendingAction.id === "lock_exams") {
        setStatus(s => ({ ...s, exam_modifications_locked: !s.exam_modifications_locked }));
      } else if (pendingAction.id === "disable_notifications") {
        setStatus(s => ({ ...s, notifications_disabled: !s.notifications_disabled }));
      }

      setSuccess(`Security action executed: ${pendingAction.label}`);
      // Refresh recent actions from API after executing
      fetchRecentActions();
      setShowDialog(false);
      setPendingAction(null);
      setActionReason("");
      setActionConfirmed(false);
    } catch (err: any) {
      setError(err.message || "Failed to execute security action");
    } finally {
      setActionLoading(false);
    }
  };

  const openAction = (action: SecurityAction) => {
    setPendingAction(action);
    setActionReason("");
    setActionConfirmed(false);
    setShowDialog(true);
  };

  const securityActions: SecurityAction[] = [
    {
      id: "freeze_financial",
      label: status.financial_frozen ? "Unfreeze Financial Transactions" : "Freeze Financial Transactions",
      description: status.financial_frozen
        ? "Re-enable all financial transactions, payments, refunds, and disbursements."
        : "Immediately halt all financial transactions including payments, refunds, fee collection, and disbursements. No financial operations can be processed.",
      icon: status.financial_frozen ? <Unlock className="w-6 h-6" /> : <DollarSign className="w-6 h-6" />,
      color: status.financial_frozen ? "text-green-600" : "text-red-600",
      bgColor: status.financial_frozen ? "bg-green-50" : "bg-red-50",
      borderColor: status.financial_frozen ? "border-green-200" : "border-red-200",
      isActive: status.financial_frozen,
      activateEndpoint: endpoints.instituteOwner.emergency.freezeFinancial,
      deactivateEndpoint: endpoints.instituteOwner.emergency.unfreezeFinancial,
      severity: "critical",
      confirmText: status.financial_frozen
        ? "I confirm I want to re-enable all financial transactions."
        : "I confirm I want to freeze ALL financial transactions immediately.",
    },
    {
      id: "disable_roles",
      label: status.role_changes_disabled ? "Enable Role Changes" : "Disable Role Changes",
      description: status.role_changes_disabled
        ? "Allow role assignments, permission changes, and administrative modifications to resume."
        : "Prevent any role assignments, permission modifications, or access level changes. Useful during security investigations.",
      icon: status.role_changes_disabled ? <Shield className="w-6 h-6" /> : <ShieldOff className="w-6 h-6" />,
      color: status.role_changes_disabled ? "text-green-600" : "text-amber-600",
      bgColor: status.role_changes_disabled ? "bg-green-50" : "bg-amber-50",
      borderColor: status.role_changes_disabled ? "border-green-200" : "border-amber-200",
      isActive: status.role_changes_disabled,
      activateEndpoint: endpoints.instituteOwner.emergency.disableRoleChanges,
      deactivateEndpoint: endpoints.instituteOwner.emergency.enableRoleChanges,
      severity: "high",
      confirmText: status.role_changes_disabled
        ? "I confirm I want to re-enable role modifications."
        : "I confirm I want to disable ALL role changes.",
    },
    {
      id: "lock_exams",
      label: status.exam_modifications_locked ? "Unlock Exam Modifications" : "Lock Exam Modifications",
      description: status.exam_modifications_locked
        ? "Allow exam schedules, results, and grade entries to be modified again."
        : "Lock all exam-related modifications including schedules, results entry, grade changes, and report card generation. Prevents any tampering during sensitive periods.",
      icon: status.exam_modifications_locked ? <Unlock className="w-6 h-6" /> : <Lock className="w-6 h-6" />,
      color: status.exam_modifications_locked ? "text-green-600" : "text-orange-600",
      bgColor: status.exam_modifications_locked ? "bg-green-50" : "bg-orange-50",
      borderColor: status.exam_modifications_locked ? "border-green-200" : "border-orange-200",
      isActive: status.exam_modifications_locked,
      activateEndpoint: endpoints.instituteOwner.emergency.lockExamModifications,
      deactivateEndpoint: endpoints.instituteOwner.emergency.unlockExamModifications,
      severity: "high",
      confirmText: status.exam_modifications_locked
        ? "I confirm I want to unlock exam modifications."
        : "I confirm I want to lock ALL exam modifications.",
    },
    {
      id: "disable_notifications",
      label: status.notifications_disabled ? "Enable Notifications" : "Disable Notifications",
      description: status.notifications_disabled
        ? "Resume all notification channels including email, SMS, and in-app notifications."
        : "Disable all outgoing notifications (email, SMS, in-app). Use during system maintenance or to prevent information leaks during investigations.",
      icon: status.notifications_disabled ? <Bell className="w-6 h-6" /> : <BellOff className="w-6 h-6" />,
      color: status.notifications_disabled ? "text-green-600" : "text-blue-600",
      bgColor: status.notifications_disabled ? "bg-green-50" : "bg-blue-50",
      borderColor: status.notifications_disabled ? "border-green-200" : "border-blue-200",
      isActive: status.notifications_disabled,
      activateEndpoint: endpoints.instituteOwner.emergency.disableNotifications,
      deactivateEndpoint: endpoints.instituteOwner.emergency.enableNotifications,
      severity: "medium",
      confirmText: status.notifications_disabled
        ? "I confirm I want to re-enable all notifications."
        : "I confirm I want to disable ALL outgoing notifications.",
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

  const activeControls = securityActions.filter(a => a.isActive);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 bg-red-100 rounded-lg flex items-center justify-center">
          <ShieldAlert className="w-6 h-6 text-red-600" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Security Controls</h1>
          <p className="text-sm text-slate-500">Emergency controls and security management for your institution</p>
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

      {/* Active Controls Alert */}
      {activeControls.length > 0 && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-semibold text-red-900">Active Emergency Controls ({activeControls.length})</p>
              <div className="flex flex-wrap gap-2 mt-2">
                {status.financial_frozen && (
                  <Badge variant="destructive"><Lock className="w-3 h-3 mr-1" />Financial Frozen</Badge>
                )}
                {status.role_changes_disabled && (
                  <Badge variant="destructive"><ShieldOff className="w-3 h-3 mr-1" />Role Changes Disabled</Badge>
                )}
                {status.exam_modifications_locked && (
                  <Badge variant="destructive"><Lock className="w-3 h-3 mr-1" />Exams Locked</Badge>
                )}
                {status.notifications_disabled && (
                  <Badge variant="destructive"><BellOff className="w-3 h-3 mr-1" />Notifications Off</Badge>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Security Control Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {securityActions.map((action) => (
          <Card key={action.id} className={`${action.borderColor} hover:shadow-md transition-shadow`}>
            <CardContent className="p-5">
              <div className="flex items-start justify-between">
                <div className={`w-12 h-12 ${action.bgColor} rounded-lg flex items-center justify-center ${action.color}`}>
                  {action.icon}
                </div>
                <div className="flex items-center gap-2">
                  {action.isActive && (
                    <Badge variant="destructive" className="text-xs">ACTIVE</Badge>
                  )}
                  {getSeverityBadge(action.severity)}
                </div>
              </div>
              <h3 className="font-semibold text-slate-900 mt-4">{action.label}</h3>
              <p className="text-sm text-slate-500 mt-1 line-clamp-2">{action.description}</p>
              <Button
                className="mt-4 w-full"
                variant={action.isActive ? "default" : action.severity === "critical" ? "destructive" : "outline"}
                onClick={() => openAction(action)}
              >
                {action.isActive ? (
                  <><RefreshCw className="w-4 h-4 mr-2" />Deactivate</>
                ) : (
                  action.label
                )}
              </Button>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Recent Security Actions */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Activity className="w-5 h-5 text-slate-600" />
            Recent Security Actions
          </CardTitle>
          <CardDescription>History of emergency control activations and deactivations</CardDescription>
        </CardHeader>
        <CardContent>
          {logsLoading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="w-5 h-5 animate-spin text-slate-400" />
            </div>
          ) : recentActions.length === 0 ? (
            <div className="text-center py-8 text-slate-500">
              <Shield className="w-8 h-8 mx-auto mb-2 text-slate-300" />
              <p className="text-sm">No recent security actions</p>
            </div>
          ) : (
            <div className="space-y-3">
              {recentActions.map((action, i) => (
                <div key={i} className="flex items-start gap-3 p-3 bg-slate-50 rounded-lg">
                  <Clock className="w-4 h-4 text-slate-400 mt-0.5 shrink-0" />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-slate-900">{action.action}</p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {action.timestamp} • by {action.by}
                    </p>
                    <p className="text-xs text-slate-600 mt-1">Reason: {action.reason}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Security Guidelines */}
      <Card className="border-slate-200">
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Shield className="w-5 h-5 text-amber-600" />
            Security Guidelines
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
            <div className="p-3 bg-red-50 border border-red-100 rounded-lg">
              <p className="font-medium text-red-800 mb-1">Critical Actions</p>
              <p className="text-red-700 text-xs">
                Financial freezes take immediate effect. All pending transactions will be paused. Use only in cases of fraud or security breach.
              </p>
            </div>
            <div className="p-3 bg-amber-50 border border-amber-100 rounded-lg">
              <p className="font-medium text-amber-800 mb-1">High Impact Actions</p>
              <p className="text-amber-700 text-xs">
                Disabling role changes and locking exams prevent modifications campus-wide. Useful during investigations or sensitive exam periods.
              </p>
            </div>
            <div className="p-3 bg-blue-50 border border-blue-100 rounded-lg">
              <p className="font-medium text-blue-800 mb-1">Audit Trail</p>
              <p className="text-blue-700 text-xs">
                All security actions are logged with timestamps, actor identity, and reasons. These logs cannot be modified or deleted.
              </p>
            </div>
            <div className="p-3 bg-green-50 border border-green-100 rounded-lg">
              <p className="font-medium text-green-800 mb-1">Recovery</p>
              <p className="text-green-700 text-xs">
                All emergency controls can be reversed from this page. Deactivation also requires a reason and is recorded in the audit log.
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Action Confirmation Dialog */}
      <Dialog open={showDialog} onOpenChange={setShowDialog}>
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
            {pendingAction?.severity === "critical" && !pendingAction?.isActive && (
              <div className="bg-red-50 border border-red-200 rounded-lg p-3">
                <div className="flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 text-red-500 mt-0.5" />
                  <div className="text-sm text-red-800">
                    <p className="font-medium">Critical Action</p>
                    <p className="text-xs mt-0.5">This action takes effect immediately and impacts all operations.</p>
                  </div>
                </div>
              </div>
            )}
            <div className="space-y-2">
              <label className="text-sm font-medium">Reason <span className="text-red-500">*</span></label>
              <Textarea value={actionReason} onChange={(e) => setActionReason(e.target.value)}
                placeholder="Provide a detailed reason for this action..." rows={4} />
            </div>
            <div className="flex items-start gap-3 p-3 bg-slate-50 border border-slate-200 rounded-lg">
              <input type="checkbox" id="securityConfirm" checked={actionConfirmed}
                onChange={(e) => setActionConfirmed(e.target.checked)}
                className="mt-0.5 accent-amber-600" />
              <label htmlFor="securityConfirm" className="text-sm text-slate-700 cursor-pointer">
                {pendingAction?.confirmText}
              </label>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setShowDialog(false); setPendingAction(null); }}>
              Cancel
            </Button>
            <Button
              variant={pendingAction?.severity === "critical" && !pendingAction?.isActive ? "destructive" : "default"}
              onClick={executeAction}
              disabled={actionLoading || !actionConfirmed || !actionReason}
              className={pendingAction?.isActive ? "bg-green-600 hover:bg-green-700" : ""}
            >
              {actionLoading ? (
                <><Loader2 className="w-4 h-4 animate-spin mr-2" />Executing...</>
              ) : pendingAction?.isActive ? (
                <><RefreshCw className="w-4 h-4 mr-2" />Deactivate</>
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
