"use client";

import { useEffect, useState, useCallback } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Receipt,
  DollarSign,
  AlertCircle,
  Users,
  Search,
  Loader2,
  Plus,
  Eye,
  CreditCard,
  Calendar,
  Filter,
  RefreshCw,
  FileText,
  CheckCircle2,
  Clock,
  XCircle,
  Send,
  Settings2,
  Mail,
  MessageSquare,
  Download,
  MoreHorizontal,
} from "lucide-react";
import { saasApi } from "@/lib/api/client";
import { saasOwnerApi } from "@/lib/api";

// ─── Types ───────────────────────────────────────────────────────────────────

interface BillingSummary {
  total_revenue: number;
  total_revenue_this_month: number;
  outstanding_balance: number;
  overdue_invoices: number;
  total_students_billed: number;
  total_invoices: number;
  paid_invoices: number;
  pending_invoices: number;
}

interface Invoice {
  id: string;
  invoice_number?: string;
  school_id: string;
  school_name?: string;
  student_count?: number;
  per_student_rate?: number;
  amount: number;
  total_amount?: number;
  status: string;
  due_date?: string;
  billing_period_start?: string;
  billing_period_end?: string;
  paid_at?: string;
  created_at?: string;
  notes?: string;
}

interface School {
  id: string;
  name: string;
  slug?: string;
  student_count?: number;
  studentCount?: number;
  plan?: string;
  plan_id?: string;
  subscription_plan?: string;
  status?: string;
}

interface Plan {
  id: string;
  name: string;
  per_student_price?: string | number;
  base_price?: string | number;
  price_usd?: string | number;
  price_pkr?: string | number;
  currency?: string;
}

// ─── Status badge styles ─────────────────────────────────────────────────────

const invoiceStatusBadge: Record<string, { class: string; icon: React.ReactNode }> = {
  paid: {
    class: "bg-green-500/10 text-green-400 border-green-500/30",
    icon: <CheckCircle2 className="h-3 w-3" />,
  },
  pending: {
    class: "bg-yellow-500/10 text-yellow-400 border-yellow-500/30",
    icon: <Clock className="h-3 w-3" />,
  },
  overdue: {
    class: "bg-red-500/10 text-red-400 border-red-500/30",
    icon: <AlertCircle className="h-3 w-3" />,
  },
  cancelled: {
    class: "bg-gray-500/10 text-gray-400 border-gray-500/30",
    icon: <XCircle className="h-3 w-3" />,
  },
  draft: {
    class: "bg-blue-500/10 text-blue-400 border-blue-500/30",
    icon: <FileText className="h-3 w-3" />,
  },
};

// ─── Component ───────────────────────────────────────────────────────────────

export default function BillingPage() {
  // Summary
  const [summary, setSummary] = useState<BillingSummary>({
    total_revenue: 0,
    total_revenue_this_month: 0,
    outstanding_balance: 0,
    overdue_invoices: 0,
    total_students_billed: 0,
    total_invoices: 0,
    paid_invoices: 0,
    pending_invoices: 0,
  });
  const [summaryLoading, setSummaryLoading] = useState(true);

  // Invoices
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [invoicesLoading, setInvoicesLoading] = useState(true);
  const [invoiceSearch, setInvoiceSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [schoolFilter, setSchoolFilter] = useState<string>("all");

  // Schools and plans (for generate invoice)
  const [schools, setSchools] = useState<School[]>([]);
  const [plans, setPlans] = useState<Plan[]>([]);

  // Generate Invoice Dialog
  const [showGenerate, setShowGenerate] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [generateError, setGenerateError] = useState<string | null>(null);
  const [selectedSchoolId, setSelectedSchoolId] = useState<string>("");
  const [billingPeriodStart, setBillingPeriodStart] = useState<string>("");
  const [billingPeriodEnd, setBillingPeriodEnd] = useState<string>("");
  const [includeAddons, setIncludeAddons] = useState(false);
  const [generateNotes, setGenerateNotes] = useState("");
  // Dual-currency selector for invoice generation
  const [invoiceCurrency, setInvoiceCurrency] = useState<"USD" | "PKR">("USD");

  // Preview Dialog
  const [showPreview, setShowPreview] = useState(false);
  const [previewData, setPreviewData] = useState<{
    school_name: string;
    plan_name: string;
    students: number;
    per_student: number;
    total: number;
    period: string;
    addons: number;
  } | null>(null);

  // Record Payment Dialog
  const [showPayment, setShowPayment] = useState(false);
  const [paymentInvoice, setPaymentInvoice] = useState<Invoice | null>(null);
  const [paymentAmount, setPaymentAmount] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("bank_transfer");
  const [paymentRef, setPaymentRef] = useState("");
  const [recordingPayment, setRecordingPayment] = useState(false);
  const [paymentError, setPaymentError] = useState<string | null>(null);

  // Auto-generation settings
  const [showAutoSettings, setShowAutoSettings] = useState(false);
  const [autoGenEnabled, setAutoGenEnabled] = useState(false);
  const [autoGenFrequency, setAutoGenFrequency] = useState("monthly");
  const [autoGenDay, setAutoGenDay] = useState("1");
  const [autoSendEmail, setAutoSendEmail] = useState(true);
  const [autoSendWhatsApp, setAutoSendWhatsApp] = useState(false);

  // Toast notifications
  const [toast, setToast] = useState<{ type: "success" | "error"; message: string } | null>(null);

  // Auto-dismiss toast after 4 seconds
  useEffect(() => {
    if (toast) {
      const timer = setTimeout(() => setToast(null), 4000);
      return () => clearTimeout(timer);
    }
  }, [toast]);

  // ─── Invoice Send Actions ──────────────────────────────────────────────────

  const [sendingInvoiceId, setSendingInvoiceId] = useState<string | null>(null);

  const handleSendEmail = async (invoice: Invoice) => {
    setSendingInvoiceId(invoice.id);
    try {
      await saasApi.post(`/saas/billing/invoices/${invoice.id}/send-email`, {});
      setToast({ type: "success", message: `Invoice email sent for ${invoice.invoice_number || invoice.id.slice(0, 8)}` });
    } catch (err) {
      console.error("Failed to send invoice email:", err);
      const msg = err instanceof Error ? err.message : "Failed to send email";
      setToast({ type: "error", message: msg });
    } finally {
      setSendingInvoiceId(null);
    }
  };

  const handleSendWhatsApp = async (invoice: Invoice) => {
    setSendingInvoiceId(invoice.id);
    try {
      await saasApi.post(`/saas/billing/invoices/${invoice.id}/send-whatsapp`, {});
      setToast({ type: "success", message: `WhatsApp notification sent for ${invoice.invoice_number || invoice.id.slice(0, 8)}` });
    } catch (err) {
      console.error("Failed to send WhatsApp notification:", err);
      const msg = err instanceof Error ? err.message : "Failed to send WhatsApp notification";
      setToast({ type: "error", message: msg });
    } finally {
      setSendingInvoiceId(null);
    }
  };

  const handleDownloadPdf = (invoice: Invoice) => {
    // Placeholder: In production, this would generate/download a PDF
    setToast({ type: "success", message: `PDF download started for ${invoice.invoice_number || invoice.id.slice(0, 8)} (placeholder)` });
  };

  // ─── Data fetching ──────────────────────────────────────────────────────────

  const fetchSummary = useCallback(async () => {
    setSummaryLoading(true);
    try {
      const data = await saasApi.get<Record<string, unknown>>("/saas/billing/summary");
      setSummary({
        total_revenue: (data.total_revenue as number) || 0,
        total_revenue_this_month: (data.total_revenue_this_month as number) || (data.monthly_revenue as number) || 0,
        outstanding_balance: (data.outstanding_balance as number) || 0,
        overdue_invoices: (data.overdue_invoices as number) || (data.overdue_count as number) || 0,
        total_students_billed: (data.total_students_billed as number) || (data.total_students as number) || 0,
        total_invoices: (data.total_invoices as number) || 0,
        paid_invoices: (data.paid_invoices as number) || 0,
        pending_invoices: (data.pending_invoices as number) || 0,
      });
    } catch (err) {
      console.error("Failed to fetch billing summary:", err);
    } finally {
      setSummaryLoading(false);
    }
  }, []);

  const fetchInvoices = useCallback(async () => {
    setInvoicesLoading(true);
    try {
      const params: Record<string, string> = { per_page: "100" };
      if (statusFilter !== "all") params.status = statusFilter;
      if (schoolFilter !== "all") params.school_id = schoolFilter;

      const data = await saasApi.get<unknown>("/saas/billing/invoices", params);
      const raw = data as Record<string, unknown>;
      let items: Invoice[] = [];
      if (Array.isArray(raw)) {
        items = raw as Invoice[];
      } else if (raw && typeof raw === "object") {
        items = (raw.items || raw.invoices || raw.data || []) as Invoice[];
      }
      setInvoices(items);
    } catch (err) {
      console.error("Failed to fetch invoices:", err);
    } finally {
      setInvoicesLoading(false);
    }
  }, [statusFilter, schoolFilter]);

  const fetchSchoolsAndPlans = useCallback(async () => {
    try {
      const [schoolData, planData] = await Promise.allSettled([
        saasOwnerApi.getTenants({ perPage: 200 }),
        saasOwnerApi.getPlans({ perPage: 50 }),
      ]);

      if (schoolData.status === "fulfilled") {
        const raw = schoolData.value as unknown;
        let items: School[] = [];
        if (Array.isArray(raw)) items = raw as School[];
        else if (raw && typeof raw === "object") {
          const obj = raw as Record<string, unknown>;
          items = (obj.items || obj.schools || obj.data || []) as School[];
        }
        setSchools(items);
      }

      if (planData.status === "fulfilled") {
        const raw = planData.value as unknown;
        let items: Plan[] = [];
        if (Array.isArray(raw)) items = raw as Plan[];
        else if (raw && typeof raw === "object") {
          const obj = raw as Record<string, unknown>;
          items = (obj.items || obj.plans || obj.data || []) as Plan[];
        }
        setPlans(items);
      }
    } catch (err) {
      console.error("Failed to fetch schools/plans:", err);
    }
  }, []);

  useEffect(() => {
    fetchSummary();
    fetchInvoices();
    fetchSchoolsAndPlans();
  }, [fetchSummary, fetchInvoices, fetchSchoolsAndPlans]);

  // Re-fetch invoices when filters change
  useEffect(() => {
    fetchInvoices();
  }, [statusFilter, schoolFilter, fetchInvoices]);

  // ─── Computed values ────────────────────────────────────────────────────────

  const selectedSchool = schools.find((s) => s.id === selectedSchoolId);
  const schoolStudents = selectedSchool
    ? (selectedSchool.student_count || selectedSchool.studentCount || 0)
    : 0;

  const schoolPlan = selectedSchool
    ? plans.find(
        (p) =>
          p.id === selectedSchool.plan_id ||
          p.name?.toLowerCase() === (selectedSchool.plan || selectedSchool.subscription_plan || "").toLowerCase()
      )
    : null;

  // Dual-currency per-student price based on selected currency
  const perStudentPriceUsd = schoolPlan
    ? parseFloat(String(schoolPlan.price_usd ?? schoolPlan.per_student_price ?? 0))
    : 0;
  const perStudentPricePkr = schoolPlan
    ? parseFloat(String(schoolPlan.price_pkr ?? schoolPlan.per_student_price ?? 0))
    : 0;
  const perStudentPrice = invoiceCurrency === "PKR" ? perStudentPricePkr : perStudentPriceUsd;
  const calculatedTotal = perStudentPrice * schoolStudents;

  // Currency formatting helpers
  const formatInvoiceAmount = (amount: number): string => {
    if (invoiceCurrency === "PKR") {
      return `PKR ${amount.toLocaleString("en-PK", { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`;
    }
    return `$${amount.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  };

  const filteredInvoices = invoices.filter((inv) => {
    if (!invoiceSearch) return true;
    const q = invoiceSearch.toLowerCase();
    return (
      inv.invoice_number?.toLowerCase().includes(q) ||
      inv.school_name?.toLowerCase().includes(q) ||
      inv.id?.toLowerCase().includes(q)
    );
  });

  // ─── Generate Invoice ───────────────────────────────────────────────────────

  const handlePreview = () => {
    if (!selectedSchoolId) {
      setGenerateError("Please select a school.");
      return;
    }
    setGenerateError(null);

    const period =
      billingPeriodStart && billingPeriodEnd
        ? `${new Date(billingPeriodStart).toLocaleDateString()} – ${new Date(billingPeriodEnd).toLocaleDateString()}`
        : "Current billing period";

    setPreviewData({
      school_name: selectedSchool?.name || "Unknown",
      plan_name: schoolPlan?.name || selectedSchool?.plan || "No plan",
      students: schoolStudents,
      per_student: perStudentPrice,
      total: calculatedTotal,
      period,
      addons: includeAddons ? 0 : 0,
    });
    setShowPreview(true);
  };

  const handleGenerate = async () => {
    if (!selectedSchoolId) {
      setGenerateError("Please select a school.");
      return;
    }
    setGenerating(true);
    setGenerateError(null);
    try {
      await saasApi.post("/saas/billing/invoices/generate", {
        school_id: selectedSchoolId,
        billing_period_start: billingPeriodStart || undefined,
        billing_period_end: billingPeriodEnd || undefined,
        include_addons: includeAddons,
        notes: generateNotes || undefined,
      });
      setShowGenerate(false);
      setShowPreview(false);
      resetGenerateForm();
      // Refresh data
      fetchSummary();
      fetchInvoices();
    } catch (err) {
      console.error("Failed to generate invoice:", err);
      const msg = err instanceof Error ? err.message : "Failed to generate invoice.";
      setGenerateError(msg);
    } finally {
      setGenerating(false);
    }
  };

  const resetGenerateForm = () => {
    setSelectedSchoolId("");
    setBillingPeriodStart("");
    setBillingPeriodEnd("");
    setIncludeAddons(false);
    setGenerateNotes("");
    setGenerateError(null);
    setPreviewData(null);
    setInvoiceCurrency("USD");
  };

  // ─── Record Payment ─────────────────────────────────────────────────────────

  const openRecordPayment = (invoice: Invoice) => {
    setPaymentInvoice(invoice);
    setPaymentAmount(String(invoice.total_amount || invoice.amount || 0));
    setPaymentMethod("bank_transfer");
    setPaymentRef("");
    setPaymentError(null);
    setShowPayment(true);
  };

  const handleRecordPayment = async () => {
    if (!paymentInvoice) return;
    setRecordingPayment(true);
    setPaymentError(null);
    try {
      await saasApi.post(`/saas/billing/invoices/${paymentInvoice.id}/payments`, {
        amount: parseFloat(paymentAmount),
        payment_method: paymentMethod,
        reference: paymentRef || undefined,
      });
      setShowPayment(false);
      fetchSummary();
      fetchInvoices();
    } catch (err) {
      console.error("Failed to record payment:", err);
      const msg = err instanceof Error ? err.message : "Failed to record payment.";
      setPaymentError(msg);
    } finally {
      setRecordingPayment(false);
    }
  };

  // ─── Helpers ────────────────────────────────────────────────────────────────

  const formatCurrency = (amount: number): string => {
    return `$${amount.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  };

  const formatDate = (dateStr?: string): string => {
    if (!dateStr) return "—";
    return new Date(dateStr).toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  };

  const getStatusBadge = (status: string) => {
    const s = status?.toLowerCase() || "pending";
    const badge = invoiceStatusBadge[s] || invoiceStatusBadge.pending;
    return badge;
  };

  // ─── Render ─────────────────────────────────────────────────────────────────

  return (
    <div className="space-y-6">
      {/* Toast Notification */}
      {toast && (
        <div
          className={`fixed top-4 right-4 z-50 px-4 py-3 rounded-lg shadow-lg border flex items-center gap-2 animate-in fade-in slide-in-from-top-2 duration-300 ${
            toast.type === "success"
              ? "bg-green-900/90 border-green-700 text-green-200"
              : "bg-red-900/90 border-red-700 text-red-200"
          }`}
        >
          {toast.type === "success" ? (
            <CheckCircle2 className="h-4 w-4 text-green-400 shrink-0" />
          ) : (
            <AlertCircle className="h-4 w-4 text-red-400 shrink-0" />
          )}
          <span className="text-sm">{toast.message}</span>
          <button
            onClick={() => setToast(null)}
            className="ml-2 text-gray-400 hover:text-white"
          >
            <XCircle className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Billing &amp; Invoicing</h1>
          <p className="text-gray-400 mt-1">
            Manage invoices, track revenue, and configure billing automation.
          </p>
        </div>
        <div className="flex gap-2">
          <Button
            variant="outline"
            className="border-gray-700 text-gray-300 hover:bg-gray-800"
            onClick={() => setShowAutoSettings(true)}
          >
            <Settings2 className="h-4 w-4 mr-2" />
            Auto-Generation
          </Button>
          <Button
            className="bg-blue-600 hover:bg-blue-700 text-white"
            onClick={() => {
              resetGenerateForm();
              setShowGenerate(true);
            }}
          >
            <Plus className="h-4 w-4 mr-2" />
            Generate Invoice
          </Button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          {
            label: "Revenue (This Month)",
            value: summaryLoading ? "..." : formatCurrency(summary.total_revenue_this_month),
            icon: DollarSign,
            color: "text-green-400",
            bgColor: "bg-green-500/10",
          },
          {
            label: "Outstanding Balance",
            value: summaryLoading ? "..." : formatCurrency(summary.outstanding_balance),
            icon: CreditCard,
            color: "text-yellow-400",
            bgColor: "bg-yellow-500/10",
          },
          {
            label: "Overdue Invoices",
            value: summaryLoading ? "..." : String(summary.overdue_invoices),
            icon: AlertCircle,
            color: "text-red-400",
            bgColor: "bg-red-500/10",
          },
          {
            label: "Total Students Billed",
            value: summaryLoading ? "..." : summary.total_students_billed.toLocaleString(),
            icon: Users,
            color: "text-blue-400",
            bgColor: "bg-blue-500/10",
          },
        ].map((card) => (
          <Card key={card.label} className="border-gray-800 bg-[#0d0d14]">
            <CardContent className="p-4">
              <div className="flex items-center justify-between mb-2">
                <div className={`p-2 rounded-lg ${card.bgColor}`}>
                  <card.icon className={`h-5 w-5 ${card.color}`} />
                </div>
              </div>
              <p className="text-2xl font-bold text-white">{card.value}</p>
              <p className="text-xs text-gray-500 mt-1">{card.label}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Invoice Management */}
      <Card className="border-gray-800 bg-[#0d0d14]">
        <CardHeader className="pb-3">
          <div className="flex flex-col lg:flex-row gap-3 items-start lg:items-center justify-between">
            <CardTitle className="text-lg text-white flex items-center gap-2">
              <Receipt className="h-5 w-5 text-blue-400" />
              Invoices
            </CardTitle>
            <div className="flex flex-wrap gap-2 items-center">
              {/* Search */}
              <div className="relative w-64">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-500" />
                <Input
                  placeholder="Search invoices..."
                  value={invoiceSearch}
                  onChange={(e) => setInvoiceSearch(e.target.value)}
                  className="pl-10 bg-gray-800/50 border-gray-700 text-white placeholder:text-gray-500 h-9"
                />
              </div>

              {/* Status Filter */}
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger className="w-36 bg-gray-800/50 border-gray-700 text-white h-9">
                  <Filter className="h-3 w-3 mr-1 text-gray-400" />
                  <SelectValue placeholder="Status" />
                </SelectTrigger>
                <SelectContent className="bg-gray-800 border-gray-700">
                  <SelectItem value="all" className="text-white focus:bg-gray-700 focus:text-white">All Statuses</SelectItem>
                  <SelectItem value="pending" className="text-white focus:bg-gray-700 focus:text-white">Pending</SelectItem>
                  <SelectItem value="paid" className="text-white focus:bg-gray-700 focus:text-white">Paid</SelectItem>
                  <SelectItem value="overdue" className="text-white focus:bg-gray-700 focus:text-white">Overdue</SelectItem>
                  <SelectItem value="cancelled" className="text-white focus:bg-gray-700 focus:text-white">Cancelled</SelectItem>
                </SelectContent>
              </Select>

              {/* School Filter */}
              <Select value={schoolFilter} onValueChange={setSchoolFilter}>
                <SelectTrigger className="w-44 bg-gray-800/50 border-gray-700 text-white h-9">
                  <SelectValue placeholder="All Schools" />
                </SelectTrigger>
                <SelectContent className="bg-gray-800 border-gray-700 max-h-60">
                  <SelectItem value="all" className="text-white focus:bg-gray-700 focus:text-white">All Schools</SelectItem>
                  {schools.map((s) => (
                    <SelectItem key={s.id} value={s.id} className="text-white focus:bg-gray-700 focus:text-white">
                      {s.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              {/* Refresh */}
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  fetchInvoices();
                  fetchSummary();
                }}
                className="text-gray-400 hover:text-white"
              >
                <RefreshCw className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {invoicesLoading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-6 w-6 animate-spin text-blue-500" />
              <span className="ml-2 text-gray-400">Loading invoices...</span>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="border-gray-800 hover:bg-transparent">
                  <TableHead className="text-gray-500">Invoice #</TableHead>
                  <TableHead className="text-gray-500">School</TableHead>
                  <TableHead className="text-gray-500 text-right">Students</TableHead>
                  <TableHead className="text-gray-500 text-right">Rate</TableHead>
                  <TableHead className="text-gray-500 text-right">Amount</TableHead>
                  <TableHead className="text-gray-500">Status</TableHead>
                  <TableHead className="text-gray-500">Due Date</TableHead>
                  <TableHead className="text-gray-500 text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredInvoices.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={8} className="text-center py-12 text-gray-500">
                      {invoiceSearch || statusFilter !== "all" || schoolFilter !== "all"
                        ? "No invoices match your filters."
                        : "No invoices yet. Generate your first invoice above."}
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredInvoices.map((invoice) => {
                    const badge = getStatusBadge(invoice.status);
                    return (
                      <TableRow key={invoice.id} className="border-gray-800 hover:bg-gray-800/30">
                        <TableCell className="font-mono text-sm text-white">
                          {invoice.invoice_number || `INV-${invoice.id.slice(0, 8).toUpperCase()}`}
                        </TableCell>
                        <TableCell>
                          <span className="text-white">{invoice.school_name || "—"}</span>
                        </TableCell>
                        <TableCell className="text-right text-gray-300">
                          {invoice.student_count?.toLocaleString() || "—"}
                        </TableCell>
                        <TableCell className="text-right text-gray-300">
                          {invoice.per_student_rate
                            ? `$${parseFloat(String(invoice.per_student_rate)).toFixed(2)}`
                            : "—"}
                        </TableCell>
                        <TableCell className="text-right font-medium text-white">
                          {formatCurrency(invoice.total_amount || invoice.amount || 0)}
                        </TableCell>
                        <TableCell>
                          <Badge
                            variant="outline"
                            className={`${badge.class} flex items-center gap-1 w-fit`}
                          >
                            {badge.icon}
                            {invoice.status}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-gray-400 text-sm">
                          {formatDate(invoice.due_date)}
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex justify-end gap-1">
                            {(invoice.status === "pending" || invoice.status === "overdue") && (
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => openRecordPayment(invoice)}
                                className="text-green-400 hover:text-green-300 hover:bg-green-500/10"
                                title="Record Payment"
                              >
                                <DollarSign className="h-4 w-4" />
                              </Button>
                            )}
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  className="text-gray-400 hover:text-white hover:bg-gray-700/50"
                                  disabled={sendingInvoiceId === invoice.id}
                                >
                                  {sendingInvoiceId === invoice.id ? (
                                    <Loader2 className="h-4 w-4 animate-spin" />
                                  ) : (
                                    <MoreHorizontal className="h-4 w-4" />
                                  )}
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end" className="bg-gray-800 border-gray-700 w-48">
                                <DropdownMenuItem
                                  onClick={() => handleSendEmail(invoice)}
                                  className="text-gray-200 focus:bg-gray-700 focus:text-white cursor-pointer"
                                >
                                  <Mail className="h-4 w-4 mr-2 text-blue-400" />
                                  Send via Email
                                </DropdownMenuItem>
                                <DropdownMenuItem
                                  onClick={() => handleSendWhatsApp(invoice)}
                                  className="text-gray-200 focus:bg-gray-700 focus:text-white cursor-pointer"
                                >
                                  <MessageSquare className="h-4 w-4 mr-2 text-green-400" />
                                  Send via WhatsApp
                                </DropdownMenuItem>
                                <DropdownMenuSeparator className="bg-gray-700" />
                                <DropdownMenuItem
                                  onClick={() => handleDownloadPdf(invoice)}
                                  className="text-gray-200 focus:bg-gray-700 focus:text-white cursor-pointer"
                                >
                                  <Download className="h-4 w-4 mr-2 text-purple-400" />
                                  Download PDF
                                </DropdownMenuItem>
                                <DropdownMenuSeparator className="bg-gray-700" />
                                <DropdownMenuItem
                                  onClick={() => {
                                    alert(
                                      `Invoice: ${invoice.invoice_number || invoice.id}\nSchool: ${invoice.school_name}\nAmount: ${formatCurrency(invoice.total_amount || invoice.amount || 0)}\nStatus: ${invoice.status}\nDue: ${formatDate(invoice.due_date)}\nCreated: ${formatDate(invoice.created_at)}`
                                    );
                                  }}
                                  className="text-gray-200 focus:bg-gray-700 focus:text-white cursor-pointer"
                                >
                                  <Eye className="h-4 w-4 mr-2 text-gray-400" />
                                  View Details
                                </DropdownMenuItem>
                              </DropdownMenuContent>
                            </DropdownMenu>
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

      {/* ─── Generate Invoice Dialog ─────────────────────────────────────────── */}
      <Dialog open={showGenerate} onOpenChange={setShowGenerate}>
        <DialogContent className="bg-[#0d0d14] border-gray-700 text-white max-w-lg">
          <DialogHeader>
            <DialogTitle className="text-white flex items-center gap-2">
              <Receipt className="h-5 w-5 text-blue-400" />
              Generate Invoice
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            {/* Currency Selector */}
            <div className="space-y-1.5">
              <Label className="text-gray-300">Invoice Currency</Label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setInvoiceCurrency("USD")}
                  className={`flex items-center justify-center gap-2 p-3 rounded-lg border transition-all ${
                    invoiceCurrency === "USD"
                      ? "border-blue-500 bg-blue-500/10 text-blue-400"
                      : "border-gray-700 bg-gray-800/50 text-gray-400 hover:border-gray-600"
                  }`}
                >
                  <DollarSign className="h-4 w-4" />
                  <span className="font-medium">USD</span>
                  <span className="text-xs opacity-70">(International)</span>
                </button>
                <button
                  type="button"
                  onClick={() => setInvoiceCurrency("PKR")}
                  className={`flex items-center justify-center gap-2 p-3 rounded-lg border transition-all ${
                    invoiceCurrency === "PKR"
                      ? "border-green-500 bg-green-500/10 text-green-400"
                      : "border-gray-700 bg-gray-800/50 text-gray-400 hover:border-gray-600"
                  }`}
                >
                  <span className="font-medium">🇵🇰 PKR</span>
                  <span className="text-xs opacity-70">(Pakistan)</span>
                </button>
              </div>
            </div>

            {/* School Selection */}
            <div className="space-y-1.5">
              <Label className="text-gray-300">School / Organization</Label>
              <Select value={selectedSchoolId} onValueChange={setSelectedSchoolId}>
                <SelectTrigger className="bg-gray-800 border-gray-600 text-white">
                  <SelectValue placeholder="Select a school" />
                </SelectTrigger>
                <SelectContent className="bg-gray-800 border-gray-700 max-h-60">
                  {schools.map((s) => (
                    <SelectItem key={s.id} value={s.id} className="text-white focus:bg-gray-700 focus:text-white">
                      {s.name} {s.plan || s.subscription_plan ? `(${s.plan || s.subscription_plan})` : ""}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Selected school summary */}
            {selectedSchoolId && selectedSchool && (
              <div className="bg-gray-800/50 rounded-lg p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-gray-400">School</span>
                  <span className="text-white font-medium">{selectedSchool.name}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm text-gray-400">Current Plan</span>
                  <Badge variant="outline" className="bg-blue-500/10 text-blue-400 border-blue-500/30">
                    {schoolPlan?.name || selectedSchool.plan || selectedSchool.subscription_plan || "No plan"}
                  </Badge>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm text-gray-400">Active Students</span>
                  <span className="text-white font-medium">{schoolStudents.toLocaleString()}</span>
                </div>
                {/* Dual-currency pricing reference */}
                {schoolPlan && (
                  <div className="rounded bg-gray-700/40 p-2 space-y-1">
                    <p className="text-xs text-gray-500 uppercase tracking-wide">Plan Rates</p>
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-gray-400">🌍 USD rate</span>
                      <span className={`font-medium ${invoiceCurrency === "USD" ? "text-blue-400" : "text-gray-400"}`}>
                        ${perStudentPriceUsd.toFixed(2)}/student {invoiceCurrency === "USD" && "← selected"}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-gray-400">🇵🇰 PKR rate</span>
                      <span className={`font-medium ${invoiceCurrency === "PKR" ? "text-green-400" : "text-gray-400"}`}>
                        PKR {perStudentPricePkr.toFixed(0)}/student {invoiceCurrency === "PKR" && "← selected"}
                      </span>
                    </div>
                  </div>
                )}
                <div className="flex items-center justify-between">
                  <span className="text-sm text-gray-400">Per-Student Price</span>
                  <span className="text-white font-medium">
                    {perStudentPrice > 0 ? `${invoiceCurrency === "PKR" ? `PKR ${perStudentPrice.toFixed(0)}` : `$${perStudentPrice.toFixed(2)}`}/mo` : "N/A"}
                  </span>
                </div>
                <div className="border-t border-gray-700 my-2" />
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium text-gray-300">Calculated Total</span>
                  <span className="text-xl font-bold text-green-400">
                    {perStudentPrice > 0 ? formatInvoiceAmount(calculatedTotal) : "—"}
                  </span>
                </div>
                {perStudentPrice > 0 && schoolStudents > 0 && (
                  <p className="text-xs text-gray-500">
                    {schoolStudents.toLocaleString()} students × {invoiceCurrency === "PKR" ? `PKR ${perStudentPrice.toFixed(0)}` : `$${perStudentPrice.toFixed(2)}`} = {formatInvoiceAmount(calculatedTotal)}
                  </p>
                )}
              </div>
            )}

            {/* Billing Period */}
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-gray-300">Period Start</Label>
                <Input
                  type="date"
                  value={billingPeriodStart}
                  onChange={(e) => setBillingPeriodStart(e.target.value)}
                  className="bg-gray-800 border-gray-600 text-white"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-gray-300">Period End</Label>
                <Input
                  type="date"
                  value={billingPeriodEnd}
                  onChange={(e) => setBillingPeriodEnd(e.target.value)}
                  className="bg-gray-800 border-gray-600 text-white"
                />
              </div>
            </div>

            {/* Add-ons */}
            <div className="flex items-center justify-between p-3 bg-gray-800/50 rounded-lg">
              <div>
                <p className="text-white text-sm font-medium">Include Add-ons</p>
                <p className="text-gray-500 text-xs">SMS credits, extra storage, etc.</p>
              </div>
              <Switch checked={includeAddons} onCheckedChange={setIncludeAddons} />
            </div>

            {/* Notes */}
            <div className="space-y-1.5">
              <Label className="text-gray-300">Notes (optional)</Label>
              <Input
                value={generateNotes}
                onChange={(e) => setGenerateNotes(e.target.value)}
                placeholder="Any additional notes for this invoice..."
                className="bg-gray-800 border-gray-600 text-white placeholder:text-gray-500"
              />
            </div>

            {generateError && <p className="text-sm text-red-400">{generateError}</p>}
          </div>
          <DialogFooter className="flex gap-2">
            <Button
              variant="outline"
              onClick={() => setShowGenerate(false)}
              className="border-gray-600 text-gray-300 hover:bg-gray-800 hover:text-white"
            >
              Cancel
            </Button>
            <Button
              variant="outline"
              onClick={handlePreview}
              disabled={!selectedSchoolId}
              className="border-blue-600 text-blue-400 hover:bg-blue-500/10 hover:text-blue-300"
            >
              <Eye className="h-4 w-4 mr-2" />
              Preview
            </Button>
            <Button
              onClick={handleGenerate}
              disabled={generating || !selectedSchoolId}
              className="bg-blue-600 hover:bg-blue-700 text-white"
            >
              {generating ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Generating...
                </>
              ) : (
                <>
                  <Send className="h-4 w-4 mr-2" />
                  Generate
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ─── Invoice Preview Dialog ──────────────────────────────────────────── */}
      <Dialog open={showPreview} onOpenChange={setShowPreview}>
        <DialogContent className="bg-[#0d0d14] border-gray-700 text-white max-w-md">
          <DialogHeader>
            <DialogTitle className="text-white flex items-center gap-2">
              <FileText className="h-5 w-5 text-blue-400" />
              Invoice Preview
            </DialogTitle>
          </DialogHeader>
          {previewData && (
            <div className="space-y-4">
              <div className="bg-gray-800/50 rounded-lg p-4 space-y-3">
                {/* Invoice Header */}
                <div className="text-center border-b border-gray-700 pb-3">
                  <h3 className="text-lg font-bold text-white">INVOICE</h3>
                  <p className="text-xs text-gray-500">SIS Platform • Auto-Generated</p>
                </div>

                {/* Bill To */}
                <div>
                  <p className="text-xs text-gray-500 uppercase tracking-wider">Bill To</p>
                  <p className="text-white font-medium">{previewData.school_name}</p>
                  <p className="text-gray-400 text-sm">Plan: {previewData.plan_name}</p>
                </div>

                {/* Period */}
                <div>
                  <p className="text-xs text-gray-500 uppercase tracking-wider">Billing Period</p>
                  <p className="text-white text-sm">{previewData.period}</p>
                </div>

                {/* Line Items */}
                <div className="border-t border-gray-700 pt-3">
                  <div className="flex justify-between text-sm text-gray-400 mb-2">
                    <span>Description</span>
                    <span>Amount</span>
                  </div>
                  <div className="flex justify-between text-sm text-white">
                    <span>
                      {previewData.students.toLocaleString()} students × {
                        invoiceCurrency === "PKR"
                          ? `PKR ${previewData.per_student.toFixed(0)}/mo`
                          : `$${previewData.per_student.toFixed(2)}/mo`
                      }
                    </span>
                    <span>{formatInvoiceAmount(previewData.total)}</span>
                  </div>
                  {previewData.addons > 0 && (
                    <div className="flex justify-between text-sm text-white mt-1">
                      <span>Add-ons</span>
                      <span>{formatInvoiceAmount(previewData.addons)}</span>
                    </div>
                  )}
                  <div className="mt-2 text-xs text-gray-500">
                    Currency: <span className="text-gray-300 font-medium">{invoiceCurrency === "PKR" ? "🇵🇰 PKR" : "🌍 USD"}</span>
                  </div>
                </div>

                {/* Total */}
                <div className="border-t border-gray-700 pt-3">
                  <div className="flex justify-between items-center">
                    <span className="text-lg font-bold text-white">Total Due</span>
                    <span className="text-2xl font-bold text-green-400">
                      {formatInvoiceAmount(previewData.total + previewData.addons)}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setShowPreview(false)}
              className="border-gray-600 text-gray-300 hover:bg-gray-800 hover:text-white"
            >
              Back
            </Button>
            <Button
              onClick={handleGenerate}
              disabled={generating}
              className="bg-green-600 hover:bg-green-700 text-white"
            >
              {generating ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Generating...
                </>
              ) : (
                <>
                  <CheckCircle2 className="h-4 w-4 mr-2" />
                  Confirm &amp; Generate
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ─── Record Payment Dialog ───────────────────────────────────────────── */}
      <Dialog open={showPayment} onOpenChange={setShowPayment}>
        <DialogContent className="bg-[#0d0d14] border-gray-700 text-white max-w-md">
          <DialogHeader>
            <DialogTitle className="text-white flex items-center gap-2">
              <DollarSign className="h-5 w-5 text-green-400" />
              Record Payment
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            {paymentInvoice && (
              <div className="bg-gray-800/50 rounded-lg p-3 space-y-1">
                <p className="text-sm text-gray-400">Invoice</p>
                <p className="text-white font-medium">
                  {paymentInvoice.invoice_number || `INV-${paymentInvoice.id.slice(0, 8).toUpperCase()}`}
                </p>
                <p className="text-sm text-gray-500">{paymentInvoice.school_name}</p>
                <p className="text-sm text-gray-400">
                  Amount Due:{" "}
                  <span className="text-white font-medium">
                    {formatCurrency(paymentInvoice.total_amount || paymentInvoice.amount || 0)}
                  </span>
                </p>
              </div>
            )}

            <div className="space-y-1.5">
              <Label className="text-gray-300">Payment Amount</Label>
              <Input
                type="number"
                step="0.01"
                value={paymentAmount}
                onChange={(e) => setPaymentAmount(e.target.value)}
                className="bg-gray-800 border-gray-600 text-white"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-gray-300">Payment Method</Label>
              <Select value={paymentMethod} onValueChange={setPaymentMethod}>
                <SelectTrigger className="bg-gray-800 border-gray-600 text-white">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="bg-gray-800 border-gray-700">
                  <SelectItem value="bank_transfer" className="text-white focus:bg-gray-700 focus:text-white">Bank Transfer</SelectItem>
                  <SelectItem value="credit_card" className="text-white focus:bg-gray-700 focus:text-white">Credit Card</SelectItem>
                  <SelectItem value="cash" className="text-white focus:bg-gray-700 focus:text-white">Cash</SelectItem>
                  <SelectItem value="mobile_money" className="text-white focus:bg-gray-700 focus:text-white">Mobile Money</SelectItem>
                  <SelectItem value="check" className="text-white focus:bg-gray-700 focus:text-white">Check</SelectItem>
                  <SelectItem value="other" className="text-white focus:bg-gray-700 focus:text-white">Other</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label className="text-gray-300">Reference / Transaction ID</Label>
              <Input
                value={paymentRef}
                onChange={(e) => setPaymentRef(e.target.value)}
                placeholder="e.g. TXN-123456"
                className="bg-gray-800 border-gray-600 text-white placeholder:text-gray-500"
              />
            </div>

            {paymentError && <p className="text-sm text-red-400">{paymentError}</p>}
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setShowPayment(false)}
              className="border-gray-600 text-gray-300 hover:bg-gray-800 hover:text-white"
            >
              Cancel
            </Button>
            <Button
              onClick={handleRecordPayment}
              disabled={recordingPayment || !paymentAmount}
              className="bg-green-600 hover:bg-green-700 text-white"
            >
              {recordingPayment ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Recording...
                </>
              ) : (
                <>
                  <CheckCircle2 className="h-4 w-4 mr-2" />
                  Record Payment
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ─── Auto-Generation Settings Dialog ─────────────────────────────────── */}
      <Dialog open={showAutoSettings} onOpenChange={setShowAutoSettings}>
        <DialogContent className="bg-[#0d0d14] border-gray-700 text-white max-w-md">
          <DialogHeader>
            <DialogTitle className="text-white flex items-center gap-2">
              <Calendar className="h-5 w-5 text-blue-400" />
              Auto-Generation Settings
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            {/* Toggle */}
            <div className="flex items-center justify-between p-3 bg-gray-800/50 rounded-lg">
              <div>
                <p className="text-white font-medium">Enable Auto-Generation</p>
                <p className="text-gray-500 text-xs">Automatically generate invoices on schedule</p>
              </div>
              <Switch checked={autoGenEnabled} onCheckedChange={setAutoGenEnabled} />
            </div>

            {autoGenEnabled && (
              <>
                {/* Frequency */}
                <div className="space-y-1.5">
                  <Label className="text-gray-300">Frequency</Label>
                  <Select value={autoGenFrequency} onValueChange={setAutoGenFrequency}>
                    <SelectTrigger className="bg-gray-800 border-gray-600 text-white">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="bg-gray-800 border-gray-700">
                      <SelectItem value="monthly" className="text-white focus:bg-gray-700 focus:text-white">Monthly</SelectItem>
                      <SelectItem value="quarterly" className="text-white focus:bg-gray-700 focus:text-white">Quarterly</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {/* Day of month */}
                <div className="space-y-1.5">
                  <Label className="text-gray-300">Day of Month</Label>
                  <Select value={autoGenDay} onValueChange={setAutoGenDay}>
                    <SelectTrigger className="bg-gray-800 border-gray-600 text-white">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="bg-gray-800 border-gray-700 max-h-48">
                      {Array.from({ length: 28 }, (_, i) => i + 1).map((d) => (
                        <SelectItem key={d} value={String(d)} className="text-white focus:bg-gray-700 focus:text-white">
                          {d === 1 ? "1st" : d === 2 ? "2nd" : d === 3 ? "3rd" : `${d}th`}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {/* Auto-send options */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between p-3 bg-gray-800/50 rounded-lg">
                    <div>
                      <p className="text-white text-sm font-medium">Send via Email</p>
                      <p className="text-gray-500 text-xs">Email invoice to school admin</p>
                    </div>
                    <Switch checked={autoSendEmail} onCheckedChange={setAutoSendEmail} />
                  </div>
                  <div className="flex items-center justify-between p-3 bg-gray-800/50 rounded-lg">
                    <div>
                      <p className="text-white text-sm font-medium">Send via WhatsApp</p>
                      <p className="text-gray-500 text-xs">Send invoice notification on WhatsApp</p>
                    </div>
                    <Switch checked={autoSendWhatsApp} onCheckedChange={setAutoSendWhatsApp} />
                  </div>
                </div>
              </>
            )}
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setShowAutoSettings(false)}
              className="border-gray-600 text-gray-300 hover:bg-gray-800 hover:text-white"
            >
              Cancel
            </Button>
            <Button
              onClick={() => {
                // Save auto-generation settings (would call API in production)
                setShowAutoSettings(false);
              }}
              className="bg-blue-600 hover:bg-blue-700 text-white"
            >
              Save Settings
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
