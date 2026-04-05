'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { saasApi } from '@/lib/api/client';
import {
  Building2,
  Search,
  Plus,
  MoreVertical,
  Eye,
  Pause,
  Play,
  KeyRound,
  ExternalLink,
  ChevronLeft,
  ChevronRight,
  Loader2,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { toast } from 'sonner';

interface School {
  id: string;
  name: string;
  subdomain: string;
  domain: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  state: string;
  country: string;
  subscription_status: string;
  plan_name: string;
  current_students_count: number;
  max_students: number;
  is_active: boolean;
  created_at: string;
  trial_ends_at: string | null;
}

interface Plan {
  id: string;
  name: string;
  price: number;
  billing_cycle: string;
}

export default function SchoolsPage() {
  const router = useRouter();
  const [schools, setSchools] = useState<School[]>([]);
  const [plans, setPlans] = useState<Plan[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [page, setPage] = useState(1);
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [creating, setCreating] = useState(false);
  const [newSchool, setNewSchool] = useState({
    name: '',
    subdomain: '',
    email: '',
    plan_id: '',
    phone: '',
    address: '',
  });

  const perPage = 20;

  useEffect(() => {
    fetchSchools();
    fetchPlans();
  }, []);

  const fetchSchools = async () => {
    try {
      const data = await saasApi.get<School[]>('/saas/schools');
      setSchools(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error('Failed to fetch schools:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchPlans = async () => {
    try {
      const data = await saasApi.get<Plan[]>('/saas/plans');
      setPlans(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error('Failed to fetch plans:', error);
    }
  };

  const handleCreateSchool = async () => {
    if (!newSchool.name || !newSchool.subdomain || !newSchool.email) {
      toast.error('Name, subdomain, and email are required');
      return;
    }
    setCreating(true);
    try {
      await saasApi.post('/saas/schools', newSchool);
      toast.success('School created successfully');
      setShowCreateDialog(false);
      setNewSchool({ name: '', subdomain: '', email: '', plan_id: '', phone: '', address: '' });
      fetchSchools();
    } catch (error: any) {
      toast.error(error?.message || 'Failed to create school');
    } finally {
      setCreating(false);
    }
  };

  const handleSuspend = async (id: string) => {
    try {
      await saasApi.post(`/saas/schools/${id}/suspend`);
      toast.success('School suspended');
      fetchSchools();
    } catch (error: any) {
      toast.error(error?.message || 'Failed to suspend school');
    }
  };

  const handleActivate = async (id: string) => {
    try {
      await saasApi.post(`/saas/schools/${id}/activate`);
      toast.success('School activated');
      fetchSchools();
    } catch (error: any) {
      toast.error(error?.message || 'Failed to activate school');
    }
  };

  const handleResetPassword = async (id: string) => {
    try {
      await saasApi.post(`/saas/schools/${id}/reset-password`);
      toast.success('Password reset email sent');
    } catch (error: any) {
      toast.error(error?.message || 'Failed to send password reset');
    }
  };

  const handleImpersonate = async (id: string) => {
    try {
      const data = await saasApi.post<{ token: string; redirect_url: string }>(
        `/saas/schools/${id}/impersonate`
      );
      if (data.redirect_url) {
        window.open(data.redirect_url, '_blank');
      } else {
        toast.success('Impersonation token generated');
      }
    } catch (error: any) {
      toast.error(error?.message || 'Failed to impersonate');
    }
  };

  // Filter schools
  const filtered = schools.filter((school) => {
    const matchesSearch =
      !search ||
      school.name.toLowerCase().includes(search.toLowerCase()) ||
      school.subdomain.toLowerCase().includes(search.toLowerCase()) ||
      school.email.toLowerCase().includes(search.toLowerCase());
    const matchesStatus =
      statusFilter === 'all' || school.subscription_status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const totalPages = Math.ceil(filtered.length / perPage);
  const paginated = filtered.slice((page - 1) * perPage, page * perPage);

  const statusCounts = {
    all: schools.length,
    active: schools.filter((s) => s.subscription_status === 'active').length,
    trial: schools.filter((s) => s.subscription_status === 'trial').length,
    expired: schools.filter((s) => s.subscription_status === 'expired').length,
    suspended: schools.filter((s) => s.subscription_status === 'suspended').length,
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Schools</h1>
          <p className="text-sm text-slate-500 mt-1">
            Manage all registered schools, subscriptions, and access
          </p>
        </div>
        <Button className="bg-blue-600 hover:bg-blue-700" onClick={() => setShowCreateDialog(true)}>
          <Plus className="w-4 h-4 mr-2" />
          Add School
        </Button>
      </div>

      {/* Status filter tabs */}
      <div className="flex gap-2 flex-wrap">
        {(Object.entries(statusCounts) as [string, number][]).map(([key, count]) => (
          <Button
            key={key}
            variant={statusFilter === key ? 'default' : 'outline'}
            size="sm"
            onClick={() => {
              setStatusFilter(key);
              setPage(1);
            }}
            className={statusFilter === key ? 'bg-blue-600 hover:bg-blue-700' : ''}
          >
            {key === 'all' ? 'All' : key.charAt(0).toUpperCase() + key.slice(1)}
            <Badge variant="secondary" className="ml-2 text-xs">
              {count}
            </Badge>
          </Button>
        ))}
      </div>

      {/* Search */}
      <div className="relative max-w-md">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
        <Input
          placeholder="Search schools by name, subdomain, or email..."
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
          className="pl-10"
        />
      </div>

      {/* Schools table */}
      <Card>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50">
                  <th className="text-left px-6 py-3 text-xs font-medium text-slate-500 uppercase tracking-wider">
                    School
                  </th>
                  <th className="text-left px-6 py-3 text-xs font-medium text-slate-500 uppercase tracking-wider">
                    Plan
                  </th>
                  <th className="text-left px-6 py-3 text-xs font-medium text-slate-500 uppercase tracking-wider">
                    Status
                  </th>
                  <th className="text-left px-6 py-3 text-xs font-medium text-slate-500 uppercase tracking-wider">
                    Students
                  </th>
                  <th className="text-left px-6 py-3 text-xs font-medium text-slate-500 uppercase tracking-wider">
                    Created
                  </th>
                  <th className="text-right px-6 py-3 text-xs font-medium text-slate-500 uppercase tracking-wider">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {paginated.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-6 py-12 text-center text-sm text-slate-500">
                      {search ? 'No schools match your search' : 'No schools registered yet'}
                    </td>
                  </tr>
                ) : (
                  paginated.map((school) => (
                    <tr
                      key={school.id}
                      className="hover:bg-slate-50 cursor-pointer transition-colors"
                      onClick={() => router.push(`/saas/schools/${school.id}`)}
                    >
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-lg bg-blue-50 flex items-center justify-center flex-shrink-0">
                            <Building2 className="w-5 h-5 text-blue-600" />
                          </div>
                          <div>
                            <p className="text-sm font-medium text-slate-900">{school.name}</p>
                            <p className="text-xs text-slate-500">{school.subdomain}.kynexsis.com</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <span className="text-sm text-slate-700">{school.plan_name || 'No plan'}</span>
                      </td>
                      <td className="px-6 py-4">
                        <StatusBadge status={school.subscription_status} />
                      </td>
                      <td className="px-6 py-4">
                        <span className="text-sm text-slate-700">
                          {school.current_students_count}
                          {school.max_students > 0 && (
                            <span className="text-slate-400"> / {school.max_students}</span>
                          )}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        <span className="text-sm text-slate-500">
                          {new Date(school.created_at).toLocaleDateString()}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-right" onClick={(e) => e.stopPropagation()}>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon">
                              <MoreVertical className="w-4 h-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem onClick={() => router.push(`/saas/schools/${school.id}`)}>
                              <Eye className="w-4 h-4 mr-2" />
                              View Details
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => handleImpersonate(school.id)}>
                              <ExternalLink className="w-4 h-4 mr-2" />
                              Impersonate
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => handleResetPassword(school.id)}>
                              <KeyRound className="w-4 h-4 mr-2" />
                              Reset Password
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            {school.is_active ? (
                              <DropdownMenuItem
                                onClick={() => handleSuspend(school.id)}
                                className="text-red-600"
                              >
                                <Pause className="w-4 h-4 mr-2" />
                                Suspend
                              </DropdownMenuItem>
                            ) : (
                              <DropdownMenuItem
                                onClick={() => handleActivate(school.id)}
                                className="text-green-600"
                              >
                                <Play className="w-4 h-4 mr-2" />
                                Activate
                              </DropdownMenuItem>
                            )}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between px-6 py-3 border-t border-slate-200">
              <p className="text-sm text-slate-500">
                Showing {(page - 1) * perPage + 1} to {Math.min(page * perPage, filtered.length)} of{' '}
                {filtered.length} schools
              </p>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page <= 1}
                  onClick={() => setPage(page - 1)}
                >
                  <ChevronLeft className="w-4 h-4" />
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page >= totalPages}
                  onClick={() => setPage(page + 1)}
                >
                  <ChevronRight className="w-4 h-4" />
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Create School Dialog */}
      <Dialog open={showCreateDialog} onOpenChange={setShowCreateDialog}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Add New School</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>School Name *</Label>
              <Input
                value={newSchool.name}
                onChange={(e) => setNewSchool({ ...newSchool, name: e.target.value })}
                placeholder="Springfield Elementary"
              />
            </div>
            <div className="space-y-2">
              <Label>Subdomain *</Label>
              <div className="flex items-center gap-2">
                <Input
                  value={newSchool.subdomain}
                  onChange={(e) =>
                    setNewSchool({
                      ...newSchool,
                      subdomain: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ''),
                    })
                  }
                  placeholder="springfield"
                />
                <span className="text-sm text-slate-500 whitespace-nowrap">.kynexsis.com</span>
              </div>
            </div>
            <div className="space-y-2">
              <Label>Admin Email *</Label>
              <Input
                type="email"
                value={newSchool.email}
                onChange={(e) => setNewSchool({ ...newSchool, email: e.target.value })}
                placeholder="admin@school.edu"
              />
            </div>
            <div className="space-y-2">
              <Label>Plan</Label>
              <Select
                value={newSchool.plan_id}
                onValueChange={(v) => setNewSchool({ ...newSchool, plan_id: v })}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select a plan" />
                </SelectTrigger>
                <SelectContent>
                  {plans.map((plan) => (
                    <SelectItem key={plan.id} value={plan.id}>
                      {plan.name} - ${plan.price}/{plan.billing_cycle}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Phone</Label>
              <Input
                value={newSchool.phone}
                onChange={(e) => setNewSchool({ ...newSchool, phone: e.target.value })}
                placeholder="+1 (555) 123-4567"
              />
            </div>
            <div className="space-y-2">
              <Label>Address</Label>
              <Input
                value={newSchool.address}
                onChange={(e) => setNewSchool({ ...newSchool, address: e.target.value })}
                placeholder="123 Main St, City, State"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowCreateDialog(false)}>
              Cancel
            </Button>
            <Button onClick={handleCreateSchool} disabled={creating} className="bg-blue-600 hover:bg-blue-700">
              {creating ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Creating...
                </>
              ) : (
                'Create School'
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  const colors: Record<string, string> = {
    active: 'bg-green-100 text-green-800',
    trial: 'bg-blue-100 text-blue-800',
    expired: 'bg-red-100 text-red-800',
    suspended: 'bg-yellow-100 text-yellow-800',
    cancelled: 'bg-gray-100 text-gray-800',
  };

  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
        colors[status] || 'bg-gray-100 text-gray-800'
      }`}
    >
      {status?.replace(/_/g, ' ') || 'unknown'}
    </span>
  );
}
