'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { saasApi } from '@/lib/api/client';
import {
  Building2,
  Users,
  DollarSign,
  TrendingUp,
  ArrowRight,
  Plus,
  AlertCircle,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';

interface DashboardStats {
  total_schools: number;
  active_schools: number;
  trial_schools: number;
  expired_schools: number;
  total_students: number;
  total_staff: number;
  monthly_recurring_revenue: number;
  total_revenue_this_month: number;
  total_revenue_last_month: number;
  new_schools_this_month: number;
  new_schools_last_month: number;
  pending_support_tickets: number;
}

interface RecentSchool {
  id: string;
  name: string;
  subdomain: string;
  email: string;
  subscription_status: string;
  current_students_count: number;
  is_active: boolean;
  created_at: string;
}

interface RecentTicket {
  id: string;
  ticket_number: string;
  subject: string;
  category: string;
  priority: string;
  status: string;
  school_name: string;
  created_at: string;
}

export default function SaasDashboardPage() {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [schools, setSchools] = useState<RecentSchool[]>([]);
  const [tickets, setTickets] = useState<RecentTicket[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [statsData, schoolsData, ticketsData] = await Promise.allSettled([
          saasApi.get<DashboardStats>('/saas/dashboard/stats'),
          saasApi.get<RecentSchool[]>('/saas/dashboard/recent-schools'),
          saasApi.get<RecentTicket[]>('/saas/dashboard/recent-tickets'),
        ]);

        if (statsData.status === 'fulfilled') setStats(statsData.value);
        if (schoolsData.status === 'fulfilled') setSchools(schoolsData.value);
        if (ticketsData.status === 'fulfilled') setTickets(ticketsData.value);
      } catch (error) {
        console.error('Failed to fetch dashboard data:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, []);

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {[...Array(4)].map((_, i) => (
            <Card key={i} className="animate-pulse">
              <CardContent className="p-6">
                <div className="h-4 bg-slate-200 rounded w-1/2 mb-3" />
                <div className="h-8 bg-slate-200 rounded w-1/3 mb-2" />
                <div className="h-3 bg-slate-200 rounded w-2/3" />
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Page header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Dashboard</h1>
          <p className="text-sm text-slate-500 mt-1">Platform overview and key metrics</p>
        </div>
        <Link href="/saas/schools">
          <Button className="bg-blue-600 hover:bg-blue-700">
            <Plus className="w-4 h-4 mr-2" />
            Add School
          </Button>
        </Link>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <StatCard
          title="Total Schools"
          value={stats?.total_schools ?? 0}
          subtitle={`${stats?.active_schools ?? 0} active, ${stats?.trial_schools ?? 0} trial`}
          icon={Building2}
          color="blue"
        />
        <StatCard
          title="Total Students"
          value={stats?.total_students ?? 0}
          subtitle="Across all schools"
          icon={Users}
          color="green"
        />
        <StatCard
          title="Monthly Revenue"
          value={`$${(stats?.monthly_recurring_revenue ?? 0).toLocaleString()}`}
          subtitle={`$${(stats?.total_revenue_this_month ?? 0).toLocaleString()} this month`}
          icon={DollarSign}
          color="purple"
        />
        <StatCard
          title="New Schools"
          value={stats?.new_schools_this_month ?? 0}
          subtitle={`${stats?.new_schools_last_month ?? 0} last month`}
          icon={TrendingUp}
          color="amber"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent Schools */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-lg font-semibold">Recent Schools</CardTitle>
            <Link href="/saas/schools" className="text-sm text-blue-600 hover:text-blue-800 flex items-center gap-1">
              View All <ArrowRight className="w-4 h-4" />
            </Link>
          </CardHeader>
          <CardContent>
            {schools.length === 0 ? (
              <p className="text-sm text-slate-500 text-center py-6">No schools registered yet</p>
            ) : (
              <div className="divide-y divide-slate-100">
                {schools.slice(0, 5).map((school) => (
                  <Link
                    key={school.id}
                    href={`/saas/schools/${school.id}`}
                    className="flex items-center justify-between py-3 hover:bg-slate-50 -mx-4 px-4 rounded-lg transition-colors"
                  >
                    <div>
                      <p className="text-sm font-medium text-slate-900">{school.name}</p>
                      <p className="text-xs text-slate-500">{school.subdomain}.kynexsis.com</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-slate-500">{school.current_students_count} students</span>
                      <StatusBadge status={school.subscription_status} />
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Recent Support Tickets */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-lg font-semibold">Support Tickets</CardTitle>
            {(stats?.pending_support_tickets ?? 0) > 0 && (
              <Badge variant="destructive" className="text-xs">
                {stats?.pending_support_tickets} pending
              </Badge>
            )}
          </CardHeader>
          <CardContent>
            {tickets.length === 0 ? (
              <p className="text-sm text-slate-500 text-center py-6">No support tickets</p>
            ) : (
              <div className="divide-y divide-slate-100">
                {tickets.slice(0, 5).map((ticket) => (
                  <div key={ticket.id} className="flex items-center justify-between py-3">
                    <div>
                      <p className="text-sm font-medium text-slate-900">{ticket.subject}</p>
                      <p className="text-xs text-slate-500">
                        {ticket.school_name} • {ticket.ticket_number}
                      </p>
                    </div>
                    <div className="flex flex-col items-end gap-1">
                      <PriorityBadge priority={ticket.priority} />
                      <StatusBadge status={ticket.status} />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Quick Actions */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg font-semibold">Quick Actions</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-3">
            <Link href="/saas/schools">
              <Button variant="outline" size="sm">
                <Building2 className="w-4 h-4 mr-2" />
                Manage Schools
              </Button>
            </Link>
            <Link href="/saas/plans">
              <Button variant="outline" size="sm">
                <AlertCircle className="w-4 h-4 mr-2" />
                Manage Plans
              </Button>
            </Link>
            <Link href="/saas/billing">
              <Button variant="outline" size="sm">
                <DollarSign className="w-4 h-4 mr-2" />
                Billing Dashboard
              </Button>
            </Link>
            <Link href="/saas/settings">
              <Button variant="outline" size="sm">
                Settings
              </Button>
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function StatCard({
  title,
  value,
  subtitle,
  icon: Icon,
  color,
}: {
  title: string;
  value: string | number;
  subtitle: string;
  icon: React.ComponentType<{ className?: string }>;
  color: 'blue' | 'green' | 'purple' | 'amber';
}) {
  const colorMap = {
    blue: { bg: 'bg-blue-50', border: 'border-blue-100', icon: 'text-blue-600', iconBg: 'bg-blue-100' },
    green: { bg: 'bg-green-50', border: 'border-green-100', icon: 'text-green-600', iconBg: 'bg-green-100' },
    purple: { bg: 'bg-purple-50', border: 'border-purple-100', icon: 'text-purple-600', iconBg: 'bg-purple-100' },
    amber: { bg: 'bg-amber-50', border: 'border-amber-100', icon: 'text-amber-600', iconBg: 'bg-amber-100' },
  };
  const c = colorMap[color];

  return (
    <Card className={`${c.bg} ${c.border} border`}>
      <CardContent className="p-6">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm font-medium text-slate-600">{title}</p>
            <p className="mt-2 text-3xl font-bold text-slate-900">{value}</p>
            <p className="mt-1 text-xs text-slate-500">{subtitle}</p>
          </div>
          <div className={`${c.iconBg} p-3 rounded-xl`}>
            <Icon className={`w-6 h-6 ${c.icon}`} />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function StatusBadge({ status }: { status: string }) {
  const colors: Record<string, string> = {
    active: 'bg-green-100 text-green-800',
    trial: 'bg-blue-100 text-blue-800',
    expired: 'bg-red-100 text-red-800',
    suspended: 'bg-yellow-100 text-yellow-800',
    cancelled: 'bg-gray-100 text-gray-800',
    open: 'bg-red-100 text-red-800',
    in_progress: 'bg-yellow-100 text-yellow-800',
    resolved: 'bg-green-100 text-green-800',
    closed: 'bg-gray-100 text-gray-800',
  };

  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${
        colors[status] || 'bg-gray-100 text-gray-800'
      }`}
    >
      {status.replace(/_/g, ' ')}
    </span>
  );
}

function PriorityBadge({ priority }: { priority: string }) {
  const colors: Record<string, string> = {
    low: 'bg-gray-100 text-gray-700',
    medium: 'bg-blue-100 text-blue-700',
    high: 'bg-orange-100 text-orange-700',
    urgent: 'bg-red-100 text-red-700',
  };

  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${
        colors[priority] || 'bg-gray-100 text-gray-700'
      }`}
    >
      {priority}
    </span>
  );
}
