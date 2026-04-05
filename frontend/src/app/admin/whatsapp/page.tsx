"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import {
  MessageCircle,
  Phone,
  Wifi,
  WifiOff,
  Loader2,
  CheckCircle,
  XCircle,
  AlertCircle,
  RefreshCw,
  Send,
  Clock,
  Smartphone,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Separator } from "@/components/ui/separator";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { api } from "@/lib/api/client";

type ConnectionStatus = "disconnected" | "connecting" | "connected";

interface MessageLogEntry {
  id: string;
  time: string;
  recipient: string;
  message: string;
  status: "delivered" | "failed" | "pending";
}

const WS_GATEWAY_URL = process.env.NEXT_PUBLIC_WA_GATEWAY_WS_URL || "ws://localhost:3002/ws";

/**
 * Retrieve the school_id from the stored user info (set at login).
 * Falls back to a placeholder if not available.
 */
function getSchoolId(): string {
  if (typeof window === "undefined") return "default";
  try {
    const stored = localStorage.getItem("sis-user");
    if (stored) {
      const parsed = JSON.parse(stored);
      if (parsed.school_id) return parsed.school_id;
      if (parsed.tenant_id) return parsed.tenant_id;
    }
  } catch {
    // ignore
  }
  // TODO: Replace with actual school_id from auth context/JWT when available
  return "default";
}

function getAdminToken(): string | null {
  if (typeof window === "undefined") return null;
  const match = document.cookie.match(/(?:^|;\s*)sis-admin-token=([^;]+)/);
  return match ? decodeURIComponent(match[1]) : null;
}

export default function AdminWhatsAppPage() {
  const [status, setStatus] = useState<ConnectionStatus>("disconnected");
  const [qrCode, setQrCode] = useState<string | null>(null);
  const [phoneNumber, setPhoneNumber] = useState<string | null>(null);
  const [connectedSince, setConnectedSince] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [qrCountdown, setQrCountdown] = useState(20);
  const [messageLogs, setMessageLogs] = useState<MessageLogEntry[]>([]);
  const [showDisconnectDialog, setShowDisconnectDialog] = useState(false);
  const [disconnecting, setDisconnecting] = useState(false);
  const [initialLoading, setInitialLoading] = useState(true);

  const wsRef = useRef<WebSocket | null>(null);
  const statusPollRef = useRef<NodeJS.Timeout | null>(null);
  const qrTimerRef = useRef<NodeJS.Timeout | null>(null);

  // ---------- Fetch initial status ----------
  const fetchStatus = useCallback(async () => {
    try {
      const token = getAdminToken();
      if (!token) return;

      const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080/api/v1";
      const res = await fetch(`${API_BASE}/admin/whatsapp/status`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (res.ok) {
        const data = await res.json();
        if (data.status === "connected" || data.connected === true) {
          setStatus("connected");
          setPhoneNumber(data.phone_number || data.phoneNumber || null);
          setConnectedSince(data.connected_since || data.connectedSince || null);
          setQrCode(null);
        } else if (data.status === "connecting") {
          setStatus("connecting");
        } else {
          setStatus("disconnected");
          setPhoneNumber(null);
          setConnectedSince(null);
        }
      }
    } catch {
      // Status check failed silently — will retry
    } finally {
      setInitialLoading(false);
    }
  }, []);

  // ---------- Poll status as fallback ----------
  useEffect(() => {
    fetchStatus();
    statusPollRef.current = setInterval(fetchStatus, 5000);
    return () => {
      if (statusPollRef.current) clearInterval(statusPollRef.current);
    };
  }, [fetchStatus]);

  // ---------- QR countdown timer ----------
  useEffect(() => {
    if (status === "connecting" && qrCode) {
      setQrCountdown(20);
      qrTimerRef.current = setInterval(() => {
        setQrCountdown((prev) => {
          if (prev <= 1) {
            // QR expired, try fetching a new one
            fetchQrCode();
            return 20;
          }
          return prev - 1;
        });
      }, 1000);
    } else {
      if (qrTimerRef.current) clearInterval(qrTimerRef.current);
    }
    return () => {
      if (qrTimerRef.current) clearInterval(qrTimerRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, qrCode]);

  // ---------- WebSocket for real-time QR updates ----------
  const connectWebSocket = useCallback(() => {
    const schoolId = getSchoolId();
    const wsUrl = `${WS_GATEWAY_URL}/${schoolId}`;

    try {
      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onopen = () => {
        console.log("[WhatsApp WS] Connected to gateway");
      };

      ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);

          if (data.type === "qr") {
            setQrCode(data.data);
            setStatus("connecting");
            setQrCountdown(20);
          }

          if (data.type === "connected") {
            setStatus("connected");
            setQrCode(null);
            setPhoneNumber(data.phone_number || data.phoneNumber || null);
            setConnectedSince(new Date().toISOString());
          }

          if (data.type === "disconnected") {
            setStatus("disconnected");
            setQrCode(null);
            setPhoneNumber(null);
            setConnectedSince(null);
          }

          if (data.type === "message_log" || data.type === "message_status") {
            setMessageLogs((prev) => [
              {
                id: data.id || crypto.randomUUID(),
                time: data.time || new Date().toLocaleTimeString(),
                recipient: data.recipient || "Unknown",
                message: data.message || data.text || "",
                status: data.status || "pending",
              },
              ...prev,
            ].slice(0, 50));
          }
        } catch {
          // Ignore non-JSON messages
        }
      };

      ws.onerror = () => {
        console.warn("[WhatsApp WS] Connection error");
      };

      ws.onclose = () => {
        console.log("[WhatsApp WS] Connection closed");
        wsRef.current = null;
      };
    } catch {
      console.warn("[WhatsApp WS] Failed to create WebSocket");
    }
  }, []);

  // ---------- Cleanup WebSocket on unmount ----------
  useEffect(() => {
    return () => {
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
    };
  }, []);

  // ---------- Fetch QR code from backend ----------
  const fetchQrCode = async () => {
    try {
      const token = getAdminToken();
      if (!token) return;

      const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080/api/v1";
      const res = await fetch(`${API_BASE}/admin/whatsapp/qr`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (res.ok) {
        const data = await res.json();
        if (data.qr || data.qr_code || data.data) {
          setQrCode(data.qr || data.qr_code || data.data);
          setQrCountdown(20);
        }
      }
    } catch {
      // QR fetch failed silently
    }
  };

  // ---------- Connect WhatsApp ----------
  const handleConnect = async () => {
    setLoading(true);
    setError(null);
    try {
      const token = getAdminToken();
      if (!token) {
        setError("Not authenticated. Please log in again.");
        return;
      }

      const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080/api/v1";
      const res = await fetch(`${API_BASE}/admin/whatsapp/connect`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.message || errData.error || `Failed to start session (${res.status})`);
      }

      setStatus("connecting");

      // Start WebSocket for real-time QR updates
      connectWebSocket();

      // Also fetch initial QR code via REST
      await fetchQrCode();
    } catch (err: any) {
      setError(err?.message || "Failed to connect WhatsApp. Please try again.");
      setStatus("disconnected");
    } finally {
      setLoading(false);
    }
  };

  // ---------- Disconnect WhatsApp ----------
  const handleDisconnect = async () => {
    setDisconnecting(true);
    setError(null);
    try {
      const token = getAdminToken();
      if (!token) {
        setError("Not authenticated. Please log in again.");
        return;
      }

      const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080/api/v1";
      const res = await fetch(`${API_BASE}/admin/whatsapp/disconnect`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.message || errData.error || "Failed to disconnect");
      }

      setStatus("disconnected");
      setQrCode(null);
      setPhoneNumber(null);
      setConnectedSince(null);

      // Close WebSocket
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
    } catch (err: any) {
      setError(err?.message || "Failed to disconnect WhatsApp.");
    } finally {
      setDisconnecting(false);
      setShowDisconnectDialog(false);
    }
  };

  // ---------- Cancel connection attempt ----------
  const handleCancelConnect = () => {
    setStatus("disconnected");
    setQrCode(null);
    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
    }
  };

  // ---------- Send test message ----------
  const handleTestMessage = async () => {
    try {
      const token = getAdminToken();
      if (!token) return;

      const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080/api/v1";
      await fetch(`${API_BASE}/admin/whatsapp/test`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ message: "Test message from SIS Admin" }),
      });
    } catch {
      // Test message silently fails
    }
  };

  // ---------- Format connection duration ----------
  const formatDuration = (since: string): string => {
    try {
      const start = new Date(since);
      const now = new Date();
      const diffMs = now.getTime() - start.getTime();
      const diffMins = Math.floor(diffMs / 60000);
      const diffHours = Math.floor(diffMins / 60);
      const diffDays = Math.floor(diffHours / 24);

      if (diffDays > 0) return `${diffDays}d ${diffHours % 24}h`;
      if (diffHours > 0) return `${diffHours}h ${diffMins % 60}m`;
      return `${diffMins}m`;
    } catch {
      return "Unknown";
    }
  };

  // ---------- Status badge helper ----------
  const getStatusBadge = () => {
    switch (status) {
      case "connected":
        return (
          <Badge className="bg-green-100 text-green-800 hover:bg-green-100 gap-1.5 px-3 py-1 text-sm">
            <div className="w-2 h-2 rounded-full bg-green-500" />
            Connected
          </Badge>
        );
      case "connecting":
        return (
          <Badge className="bg-yellow-100 text-yellow-800 hover:bg-yellow-100 gap-1.5 px-3 py-1 text-sm">
            <Loader2 className="w-3 h-3 animate-spin" />
            Connecting...
          </Badge>
        );
      default:
        return (
          <Badge className="bg-red-100 text-red-800 hover:bg-red-100 gap-1.5 px-3 py-1 text-sm">
            <div className="w-2 h-2 rounded-full bg-red-500" />
            Disconnected
          </Badge>
        );
    }
  };

  // ---------- Message status badge ----------
  const getMessageStatusBadge = (msgStatus: string) => {
    switch (msgStatus) {
      case "delivered":
        return (
          <Badge className="bg-green-100 text-green-700 hover:bg-green-100 text-xs">
            <CheckCircle className="w-3 h-3 mr-1" />
            Delivered
          </Badge>
        );
      case "failed":
        return (
          <Badge className="bg-red-100 text-red-700 hover:bg-red-100 text-xs">
            <XCircle className="w-3 h-3 mr-1" />
            Failed
          </Badge>
        );
      default:
        return (
          <Badge className="bg-yellow-100 text-yellow-700 hover:bg-yellow-100 text-xs">
            <Clock className="w-3 h-3 mr-1" />
            Pending
          </Badge>
        );
    }
  };

  if (initialLoading) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">WhatsApp Integration</h1>
          <p className="text-slate-500">Connect your school&apos;s WhatsApp for automated messaging</p>
        </div>
        <Card>
          <CardContent className="flex items-center justify-center py-16">
            <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
            <span className="ml-3 text-slate-500">Loading WhatsApp status...</span>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Page header */}
      <div>
        <h1 className="text-2xl font-bold text-slate-900">WhatsApp Integration</h1>
        <p className="text-slate-500">Connect your school&apos;s WhatsApp for automated messaging</p>
      </div>

      {/* Error alert */}
      {error && (
        <Alert variant="destructive">
          <AlertCircle className="w-4 h-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {/* ============ Connection Status Card ============ */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${
                status === "connected"
                  ? "bg-green-100"
                  : status === "connecting"
                  ? "bg-yellow-100"
                  : "bg-red-100"
              }`}>
                {status === "connected" ? (
                  <Wifi className="w-6 h-6 text-green-600" />
                ) : status === "connecting" ? (
                  <Loader2 className="w-6 h-6 text-yellow-600 animate-spin" />
                ) : (
                  <WifiOff className="w-6 h-6 text-red-600" />
                )}
              </div>
              <div>
                <CardTitle className="text-lg">WhatsApp Connection</CardTitle>
                <CardDescription>
                  {status === "connected"
                    ? "Your WhatsApp is connected and ready to send messages"
                    : status === "connecting"
                    ? "Waiting for QR code scan..."
                    : "Connect your WhatsApp to enable automated messaging"}
                </CardDescription>
              </div>
            </div>
            {getStatusBadge()}
          </div>
        </CardHeader>
        <CardContent>
          {/* Connected state details */}
          {status === "connected" && (
            <div className="space-y-4">
              <div className="bg-green-50 border border-green-200 rounded-lg p-4">
                <div className="flex items-center gap-3 mb-3">
                  <CheckCircle className="w-6 h-6 text-green-600" />
                  <span className="text-lg font-semibold text-green-800">
                    WhatsApp Connected Successfully!
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-3">
                  {phoneNumber && (
                    <div className="flex items-center gap-2">
                      <Phone className="w-4 h-4 text-green-600" />
                      <span className="text-sm text-slate-600">Phone:</span>
                      <span className="text-sm font-medium text-slate-900">{phoneNumber}</span>
                    </div>
                  )}
                  {connectedSince && (
                    <div className="flex items-center gap-2">
                      <Clock className="w-4 h-4 text-green-600" />
                      <span className="text-sm text-slate-600">Connected for:</span>
                      <span className="text-sm font-medium text-slate-900">
                        {formatDuration(connectedSince)}
                      </span>
                    </div>
                  )}
                </div>
              </div>

              <div className="flex gap-3">
                <Button variant="outline" onClick={handleTestMessage} className="gap-2">
                  <Send className="w-4 h-4" />
                  Send Test Message
                </Button>
                <Button
                  variant="destructive"
                  onClick={() => setShowDisconnectDialog(true)}
                  className="gap-2"
                >
                  <WifiOff className="w-4 h-4" />
                  Disconnect
                </Button>
              </div>
            </div>
          )}

          {/* Disconnected state */}
          {status === "disconnected" && (
            <div className="text-center py-6">
              <div className="w-20 h-20 bg-slate-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <MessageCircle className="w-10 h-10 text-slate-400" />
              </div>
              <p className="text-slate-500 mb-4">
                No WhatsApp account connected. Connect your WhatsApp to send attendance alerts,
                fee reminders, and notifications to parents automatically.
              </p>
              <Button
                onClick={handleConnect}
                disabled={loading}
                size="lg"
                className="gap-2 bg-green-600 hover:bg-green-700"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Starting Session...
                  </>
                ) : (
                  <>
                    <MessageCircle className="w-5 h-5" />
                    Connect WhatsApp
                  </>
                )}
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      {/* ============ QR Code Section (shown when connecting) ============ */}
      {status === "connecting" && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Smartphone className="w-5 h-5" />
              Scan QR Code
            </CardTitle>
            <CardDescription>
              Use your phone to scan the QR code and link your WhatsApp account
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex flex-col lg:flex-row gap-8 items-center">
              {/* QR Code Display */}
              <div className="flex flex-col items-center">
                <div className="w-[300px] h-[300px] bg-white border-2 border-slate-200 rounded-xl flex items-center justify-center p-4 shadow-sm">
                  {qrCode ? (
                    <img
                      src={
                        qrCode.startsWith("data:image")
                          ? qrCode
                          : `data:image/png;base64,${qrCode}`
                      }
                      alt="WhatsApp QR Code"
                      className="w-full h-full object-contain"
                    />
                  ) : (
                    <div className="flex flex-col items-center gap-3">
                      <Loader2 className="w-10 h-10 animate-spin text-blue-500" />
                      <p className="text-sm text-slate-500">Generating QR code...</p>
                    </div>
                  )}
                </div>

                {/* Countdown */}
                {qrCode && (
                  <div className="flex items-center gap-2 mt-3">
                    <RefreshCw className="w-4 h-4 text-slate-400" />
                    <span className="text-sm text-slate-500">
                      QR refreshes in{" "}
                      <span className="font-semibold text-slate-700">{qrCountdown}s</span>
                    </span>
                  </div>
                )}
              </div>

              {/* Instructions */}
              <div className="flex-1 space-y-4">
                <h3 className="text-base font-semibold text-slate-900">How to connect:</h3>
                <ol className="space-y-3">
                  {[
                    "Open WhatsApp on your phone",
                    "Tap Menu (⋮) or Settings",
                    "Tap Linked Devices",
                    "Tap Link a Device",
                    "Point your phone camera at the QR code",
                  ].map((step, i) => (
                    <li key={i} className="flex items-start gap-3">
                      <div className="w-6 h-6 rounded-full bg-blue-100 text-blue-700 flex items-center justify-center flex-shrink-0 text-xs font-bold">
                        {i + 1}
                      </div>
                      <span className="text-sm text-slate-600">{step}</span>
                    </li>
                  ))}
                </ol>

                <Separator />

                <Alert className="bg-amber-50 border-amber-200">
                  <AlertCircle className="w-4 h-4 text-amber-600" />
                  <AlertDescription className="text-amber-700 text-sm">
                    Make sure your phone has an active internet connection. The QR code expires
                    every ~20 seconds and will auto-refresh.
                  </AlertDescription>
                </Alert>

                <Button
                  variant="outline"
                  onClick={handleCancelConnect}
                  className="gap-2"
                >
                  <XCircle className="w-4 h-4" />
                  Cancel
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* ============ Message Log Section ============ */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Send className="w-5 h-5" />
            Recent Messages
          </CardTitle>
          <CardDescription>
            View recent WhatsApp messages sent by the system (attendance alerts, fee reminders, etc.)
          </CardDescription>
        </CardHeader>
        <CardContent>
          {messageLogs.length === 0 ? (
            <div className="text-center py-8">
              <div className="w-16 h-16 bg-slate-100 rounded-full flex items-center justify-center mx-auto mb-3">
                <Send className="w-8 h-8 text-slate-400" />
              </div>
              <p className="text-slate-500 text-sm">
                No messages sent yet. Messages will appear here once WhatsApp is connected and
                the system starts sending automated notifications.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-[140px]">Time</TableHead>
                    <TableHead>Recipient</TableHead>
                    <TableHead className="hidden md:table-cell">Message</TableHead>
                    <TableHead className="w-[120px]">Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {messageLogs.map((log) => (
                    <TableRow key={log.id}>
                      <TableCell className="text-sm text-slate-600">{log.time}</TableCell>
                      <TableCell className="font-medium">{log.recipient}</TableCell>
                      <TableCell className="hidden md:table-cell text-sm text-slate-600 max-w-[300px] truncate">
                        {log.message}
                      </TableCell>
                      <TableCell>{getMessageStatusBadge(log.status)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* ============ Disconnect Confirmation Dialog ============ */}
      <Dialog open={showDisconnectDialog} onOpenChange={setShowDisconnectDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Disconnect WhatsApp?</DialogTitle>
            <DialogDescription>
              This will disconnect your WhatsApp account from the system. Automated messages
              (attendance alerts, fee reminders) will stop being sent until you reconnect.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              variant="outline"
              onClick={() => setShowDisconnectDialog(false)}
              disabled={disconnecting}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={handleDisconnect}
              disabled={disconnecting}
              className="gap-2"
            >
              {disconnecting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Disconnecting...
                </>
              ) : (
                <>
                  <WifiOff className="w-4 h-4" />
                  Disconnect
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
