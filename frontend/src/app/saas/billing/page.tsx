'use client';

import { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { saasApi } from '@/lib/api/client';
import {
  DollarSign,
  CreditCard,
  FileText,
  Download,
  Search,
  Filter,
  Loader2,
  TrendingUp,
  TrendingDown,
  Building2,
  Calendar,
  Send,
  Eye,
  ChevronLeft,
  ChevronRight,
  AlertCircle,
  CheckCircle,
  Clock,
  XCircle,
  Plus,
  Receipt,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

interface BillingSummary {
  total_revenue: number;
  revenue_this_month: number;
  revenue_last_month: number;
  outstanding_amount: number;
  overdue_amount: number;
  total_invoices: number;
  paid_invoices: number;
  pending_invoices: number;
  overdue_invoices: number;
  average_payment_time_days: number;
}

interface Invoice {
  id: string;
  invoice_number: string;
  school_id: string;
  school_name: string;
  amount: number;
  tax_amount: number;
  total_amount: number;
  status: string;
  due_date: string;
  paid_date: string | null;
  period_start: string;
  period_end: string;
  description: string;
  created_at: string;
}

interface TransactionStats {
  total_transactions: number;
  total_amount: number;
  successful_count: number;
  failed_count: number;
  pending_count: number;
  average_amount: number;
}

interface Transaction {
  id: string;
  transaction_id: string;
  school_name: string;
  amount: number;
  currency: string;
  status: string;
  gateway: string;
  created_at: string;
  description: string;
}

interface School {
  id: string;
  name: string;
}

const statusColors: Record<string, string> = {
  paid: 'bg-green-100 text-green-700',
  pending: 'bg-yellow-100 text-yellow-700',
  overdue: 'bg-red-100 text-red-700',
  draft: 'bg-slate-100 text-slate-700',
  cancelled: 'bg-slate-100 text-slate-500',
  void: 'bg-slate-100 text-slate-500',
  sent: 'bg-blue-100 text-blue-700',
};

const statusIcons: Record<string, React.ElementType> = {
  paid: CheckCircle,
  pending: Clock,
  overdue: AlertCircle,
  draft: FileText,
  cancelled: XCircle,
  sent: Send,
};

export default function BillingPage() {
  const [summary, setSummary] = useState<BillingSummary | null>(null);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [txStats, setTxStats] = useState<TransactionStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [activeTab, setActiveTab] = useState('invoices');

  // Generate invoice dialog
  const [showGenerateDialog, setShowGenerateDialog] = useState(false);
  const [schools, setSchools] = useState<School[]>([]);
  const [generateForm, setGenerateForm] = useState({
    school_id: '',
    period_start: '',
    period_end: '',
    description: '',
  });
  const [generating, setGenerating] = useState(false);
  const [generateError, setGenerateError] = useState('');

  const fetchBillingSummary = useCallback(async () => {
    try {
      const data = await saasApi.get<BillingSummary>('/saas/billing/summary');
      setSummary(data);
    } catch (err) {
      console.error('Failed to fetch billing summary:', err);
    }
  }, []);

  const fetchInvoices = useCallback(async (page = 1, status = 'all', query = '') => {
    try {
      const params: Record<string, string | number> = { page, per_page: 20 };
      if (status !== 'all') params.status = status;
      if (query) params.search = query;

      const data = await saasApi.get<{
        invoices: Invoice[];
        total: number;
        page: number;
        per_page: number;
        total_pages: number;
      } | Invoice[]>('/saas/billing/invoices', params);

      if (Array.isArray(data)) {
        setInvoices(data);
        setTotalPages(1);
      } else {
        setInvoices(data.invoices || []);
        setTotalPages(data.total_pages || 1);
      }
    } catch (err) {
      console.error('Failed to fetch invoices:', err);
      setInvoices([]);
    }
  }, []);

  const fetchTransactions = useCallback(async () => {
    try {
      const [txData, statsData] = await Promise.all([
        saasApi.get<{ transactions: Transaction[] } | Transaction[]>('/saas/transactions'),
        saasApi.get<TransactionStats>('/saas/transactions/stats'),
      ]);
      const txList = Array.isArray(txData) ? txData : (txData.transactions || []);
      setTransactions(txList);
      setTxStats(statsData);
    } catch (err) {
      console.error('Failed to fetch transactions:', err);
    }
  }, []);

  useEffect(() => {
    const loadAll = async () => {
      setLoading(true);
      await Promise.all([fetchBillingSummary(), fetchInvoices(), fetchTransactions()]);
      setLoading(false);
    };
    loadAll();
  }, [fetchBillingSummary, fetchInvoices, fetchTransactions]);

  useEffect(() => {
    fetchInvoices(currentPage, statusFilter, search);
  }, [currentPage, statusFilter, search, fetchInvoices]);

  const openGenerateDialog = async () => {
    setShowGenerateDialog(true);
    setGenerateError('');
    try {
      const data = await saasApi.get<School[] | { schools: School[] }>('/saas/schools');
      const list = Array.isArray(data) ? data : (data.schools || []);
      setSchools(list);
    } catch (err) {
      console.error('Failed to fetch schools for invoice generation:', err);
    }
  };

  const handleGenerateInvoice = async () => {
    try {
      setGenerating(true);
      setGenerateError('');
      await saasApi.post('/saas/billing/invoices/generate', generateForm);
      setShowGenerateDialog(false);
      setGenerateForm({ school_id: '', period_start: '', period_end: '', description: '' });
      fetchInvoices(currentPage, statusFilter, search);
      fetchBillingSummary();
    } catch (err: unknown) {
      setGenerateError(err instanceof Error ? err.message : 'Failed to generate invoice');
    } finally {
      setGenerating(false);
    }
  };

  const handleSendEmail = async (invoiceId: string) => {
    try {
      await saasApi.post(`/saas/invoices/${invoiceId}/send-email`);
    } catch (err) {
      console.error('Failed to send invoice email:', err);
    }
  };

  const handleDownloadPdf = async (invoiceId: string) => {
    try {
      // Open in new tab for PDF download
      const token = localStorage.getItem('saas_token') || localStorage.getItem('token') || '';
      const baseUrl = process.env.NEXT_PUBLIC_API_URL_SAAS || process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8080';
      window.open(
        `${baseUrl}/saas/invoices/${invoiceId}/pdf?token=${encodeURIComponent(token)}`,
        '_blank'
      );
    } catch (err) {
      console.error('Failed to download PDF:', err);
    }
  };

  const formatCurrency = (amount: number) =>
    new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(amount);

  const formatDate = (dateStr: string) => {
    if (!dateStr) return '—';
    return new Date(dateStr).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
      </div>
    );
  }

  const revenueChange = summary
    ? summary.revenue_last_month > 0
      ? ((summary.revenue_this_month - summary.revenue_last_month) / summary.revenue_last_month) * 100
      : 0
    : 0;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Billing Dashboard</h1>
          <p className="text-sm text-slate-500 mt-1">
            Invoice management, payments, and revenue tracking
          </p>
        </div>
        <Button onClick={openGenerateDialog}>
          <Plus className="w-4 h-4 mr-2" />
          Generate Invoice
        </Button>
      </div>

      {/* Summary Cards */}
      {summary && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-slate-500">Revenue This Month</p>
                  <p className="text-2xl font-bold text-slate-900">
                    {formatCurrency(summary.revenue_this_month)}
                  </p>
                  <div className="flex items-center gap-1 mt-1">
                    {revenueChange >= 0 ? (
                      <TrendingUp className="w-3 h-3 text-green-600" />
                    ) : (
                      <TrendingDown className="w-3 h-3 text-red-600" />
                    )}
                    <span
                      className={`text-xs font-medium ${
                        revenueChange >= 0 ? 'text-green-600' : 'text-red-600'
                      }`}
                    >
                      {revenueChange >= 0 ? '+' : ''}
                      {revenueChange.toFixed(1)}%
                    </span>
                    <span className="text-xs text-slate-400">vs last month</span>
                  </div>
                </div>
                <div className="w-12 h-12 bg-green-100 rounded-lg flex items-center justify-center">
                  <DollarSign className="w-6 h-6 text-green-600" />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-slate-500">Total Revenue</p>
                  <p className="text-2xl font-bold text-slate-900">
                    {formatCurrency(summary.total_revenue)}
                  </p>
                  <p className="text-xs text-slate-400 mt-1">All-time</p>
                </div>
                <div className="w-12 h-12 bg-blue-100 rounded-lg flex items-center justify-center">
                  <TrendingUp className="w-6 h-6 text-blue-600" />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-slate-500">Outstanding</p>
                  <p className="text-2xl font-bold text-slate-900">
                    {formatCurrency(summary.outstanding_amount)}
                  </p>
                  <p className="text-xs text-slate-400 mt-1">
                    {summary.pending_invoices} pending invoices
                  </p>
                </div>
                <div className="w-12 h-12 bg-yellow-100 rounded-lg flex items-center justify-center">
                  <Clock className="w-6 h-6 text-yellow-600" />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-slate-500">Overdue</p>
                  <p className="text-2xl font-bold text-red-600">
                    {formatCurrency(summary.overdue_amount)}
                  </p>
                  <p className="text-xs text-slate-400 mt-1">
                    {summary.overdue_invoices} overdue invoices
                  </p>
                </div>
                <div className="w-12 h-12 bg-red-100 rounded-lg flex items-center justify-center">
                  <AlertCircle className="w-6 h-6 text-red-600" />
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Tabs: Invoices / Transactions */}
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList>
          <TabsTrigger value="invoices">
            <FileText className="w-4 h-4 mr-2" />
            Invoices
          </TabsTrigger>
          <TabsTrigger value="transactions">
            <CreditCard className="w-4 h-4 mr-2" />
            Transactions
          </TabsTrigger>
        </TabsList>

        {/* Invoices Tab */}
        <TabsContent value="invoices" className="space-y-4 mt-4">
          {/* Filters */}
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1 max-w-sm">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <Input
                placeholder="Search invoices..."
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setCurrentPage(1);
                }}
                className="pl-10"
              />
            </div>
            <Select
              value={statusFilter}
              onValueChange={(val) => {
                setStatusFilter(val);
                setCurrentPage(1);
              }}
            >
              <SelectTrigger className="w-40">
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Statuses</SelectItem>
                <SelectItem value="paid">Paid</SelectItem>
                <SelectItem value="pending">Pending</SelectItem>
                <SelectItem value="overdue">Overdue</SelectItem>
                <SelectItem value="draft">Draft</SelectItem>
                <SelectItem value="sent">Sent</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Invoice Table */}
          <Card>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-slate-200">
                    <th className="text-left py-3 px-4 text-xs font-semibold text-slate-500 uppercase">
                      Invoice
                    </th>
                    <th className="text-left py-3 px-4 text-xs font-semibold text-slate-500 uppercase">
                      School
                    </th>
                    <th className="text-left py-3 px-4 text-xs font-semibold text-slate-500 uppercase">
                      Amount
                    </th>
                    <th className="text-left py-3 px-4 text-xs font-semibold text-slate-500 uppercase">
                      Status
                    </th>
                    <th className="text-left py-3 px-4 text-xs font-semibold text-slate-500 uppercase">
                      Due Date
                    </th>
                    <th className="text-left py-3 px-4 text-xs font-semibold text-slate-500 uppercase">
                      Period
                    </th>
                    <th className="text-right py-3 px-4 text-xs font-semibold text-slate-500 uppercase">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {invoices.map((invoice) => {
                    const StatusIcon = statusIcons[invoice.status] || FileText;
                    return (
                      <tr key={invoice.id} className="hover:bg-slate-50">
                        <td className="py-3 px-4">
                          <p className="text-sm font-medium text-slate-900">
                            {invoice.invoice_number}
                          </p>
                          <p className="text-xs text-slate-500">
                            {formatDate(invoice.created_at)}
                          </p>
                        </td>
                        <td className="py-3 px-4">
                          <Link
                            href={`/saas/schools/${invoice.school_id}`}
                            className="text-sm text-blue-600 hover:underline"
                          >
                            {invoice.school_name}
                          </Link>
                        </td>
                        <td className="py-3 px-4">
                          <p className="text-sm font-medium text-slate-900">
                            {formatCurrency(invoice.total_amount)}
                          </p>
                          {invoice.tax_amount > 0 && (
                            <p className="text-xs text-slate-500">
                              Tax: {formatCurrency(invoice.tax_amount)}
                            </p>
                          )}
                        </td>
                        <td className="py-3 px-4">
                          <Badge
                            className={`text-xs ${
                              statusColors[invoice.status] || 'bg-slate-100 text-slate-700'
                            }`}
                          >
                            <StatusIcon className="w-3 h-3 mr-1" />
                            {invoice.status}
                          </Badge>
                        </td>
                        <td className="py-3 px-4 text-sm text-slate-600">
                          {formatDate(invoice.due_date)}
                        </td>
                        <td className="py-3 px-4 text-sm text-slate-600">
                          {formatDate(invoice.period_start)} — {formatDate(invoice.period_end)}
                        </td>
                        <td className="py-3 px-4 text-right">
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" size="sm">
                                Actions
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <DropdownMenuItem asChild>
                                <Link href={`/saas/schools/${invoice.school_id}`}>
                                  <Eye className="w-4 h-4 mr-2" /> View School
                                </Link>
                              </DropdownMenuItem>
                              <DropdownMenuItem onClick={() => handleDownloadPdf(invoice.id)}>
                                <Download className="w-4 h-4 mr-2" /> Download PDF
                              </DropdownMenuItem>
                              <DropdownMenuItem onClick={() => handleSendEmail(invoice.id)}>
                                <Send className="w-4 h-4 mr-2" /> Send Email
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </td>
                      </tr>
                    );
                  })}
                  {invoices.length === 0 && (
                    <tr>
                      <td colSpan={7} className="py-12 text-center text-slate-500">
                        <Receipt className="w-10 h-10 text-slate-300 mx-auto mb-2" />
                        <p>No invoices found</p>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="flex items-center justify-between px-4 py-3 border-t border-slate-200">
                <p className="text-sm text-slate-500">
                  Page {currentPage} of {totalPages}
                </p>
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={currentPage <= 1}
                    onClick={() => setCurrentPage((p) => p - 1)}
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={currentPage >= totalPages}
                    onClick={() => setCurrentPage((p) => p + 1)}
                  >
                    <ChevronRight className="w-4 h-4" />
                  </Button>
                </div>
              </div>
            )}
          </Card>
        </TabsContent>

        {/* Transactions Tab */}
        <TabsContent value="transactions" className="space-y-4 mt-4">
          {/* Transaction Stats */}
          {txStats && (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <Card>
                <CardContent className="pt-4 pb-4">
                  <p className="text-xs text-slate-500">Total Transactions</p>
                  <p className="text-xl font-bold">{txStats.total_transactions}</p>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="pt-4 pb-4">
                  <p className="text-xs text-slate-500">Total Amount</p>
                  <p className="text-xl font-bold">{formatCurrency(txStats.total_amount)}</p>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="pt-4 pb-4">
                  <p className="text-xs text-green-600">Successful</p>
                  <p className="text-xl font-bold text-green-700">{txStats.successful_count}</p>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="pt-4 pb-4">
                  <p className="text-xs text-red-600">Failed</p>
                  <p className="text-xl font-bold text-red-700">{txStats.failed_count}</p>
                </CardContent>
              </Card>
            </div>
          )}

          {/* Transactions Table */}
          <Card>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-slate-200">
                    <th className="text-left py-3 px-4 text-xs font-semibold text-slate-500 uppercase">
                      Transaction ID
                    </th>
                    <th className="text-left py-3 px-4 text-xs font-semibold text-slate-500 uppercase">
                      School
                    </th>
                    <th className="text-left py-3 px-4 text-xs font-semibold text-slate-500 uppercase">
                      Amount
                    </th>
                    <th className="text-left py-3 px-4 text-xs font-semibold text-slate-500 uppercase">
                      Gateway
                    </th>
                    <th className="text-left py-3 px-4 text-xs font-semibold text-slate-500 uppercase">
                      Status
                    </th>
                    <th className="text-left py-3 px-4 text-xs font-semibold text-slate-500 uppercase">
                      Date
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {transactions.map((tx) => (
                    <tr key={tx.id} className="hover:bg-slate-50">
                      <td className="py-3 px-4 text-sm font-mono text-slate-900">
                        {tx.transaction_id?.slice(0, 12) || tx.id.slice(0, 12)}...
                      </td>
                      <td className="py-3 px-4 text-sm text-slate-700">{tx.school_name}</td>
                      <td className="py-3 px-4 text-sm font-medium text-slate-900">
                        {formatCurrency(tx.amount)}
                      </td>
                      <td className="py-3 px-4 text-sm text-slate-600">{tx.gateway || '—'}</td>
                      <td className="py-3 px-4">
                        <Badge
                          className={`text-xs ${
                            tx.status === 'success' || tx.status === 'completed'
                              ? 'bg-green-100 text-green-700'
                              : tx.status === 'pending'
                              ? 'bg-yellow-100 text-yellow-700'
                              : tx.status === 'failed'
                              ? 'bg-red-100 text-red-700'
                              : 'bg-slate-100 text-slate-700'
                          }`}
                        >
                          {tx.status}
                        </Badge>
                      </td>
                      <td className="py-3 px-4 text-sm text-slate-600">
                        {formatDate(tx.created_at)}
                      </td>
                    </tr>
                  ))}
                  {transactions.length === 0 && (
                    <tr>
                      <td colSpan={6} className="py-12 text-center text-slate-500">
                        <CreditCard className="w-10 h-10 text-slate-300 mx-auto mb-2" />
                        <p>No transactions found</p>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Generate Invoice Dialog */}
      <Dialog open={showGenerateDialog} onOpenChange={setShowGenerateDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Generate Invoice</DialogTitle>
          </DialogHeader>

          {generateError && (
            <div className="bg-red-50 text-red-700 p-3 rounded-lg text-sm">
              {generateError}
            </div>
          )}

          <div className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-sm font-medium text-slate-700">School *</label>
              <Select
                value={generateForm.school_id}
                onValueChange={(val) =>
                  setGenerateForm((prev) => ({ ...prev, school_id: val }))
                }
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select a school" />
                </SelectTrigger>
                <SelectContent>
                  {schools.map((school) => (
                    <SelectItem key={school.id} value={school.id}>
                      {school.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-sm font-medium text-slate-700">Period Start</label>
                <Input
                  type="date"
                  value={generateForm.period_start}
                  onChange={(e) =>
                    setGenerateForm((prev) => ({ ...prev, period_start: e.target.value }))
                  }
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-sm font-medium text-slate-700">Period End</label>
                <Input
                  type="date"
                  value={generateForm.period_end}
                  onChange={(e) =>
                    setGenerateForm((prev) => ({ ...prev, period_end: e.target.value }))
                  }
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-sm font-medium text-slate-700">Description</label>
              <textarea
                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
                rows={2}
                placeholder="Monthly subscription - March 2026"
                value={generateForm.description}
                onChange={(e) =>
                  setGenerateForm((prev) => ({ ...prev, description: e.target.value }))
                }
              />
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setShowGenerateDialog(false)}>
              Cancel
            </Button>
            <Button
              onClick={handleGenerateInvoice}
              disabled={generating || !generateForm.school_id}
            >
              {generating && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              Generate
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
