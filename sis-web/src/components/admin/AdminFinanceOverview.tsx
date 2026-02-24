import { useState } from 'react';
import {
  Box, Typography, Paper, Grid, Chip, Avatar, Skeleton, LinearProgress,
  Table, TableBody, TableCell, TableContainer, TableHead, TableRow,
  Card, CardContent, Divider, Button, Tabs, Tab,
} from '@mui/material';
import {
  AttachMoney, TrendingUp, Warning, PieChart as PieChartIcon,
  Receipt, AccountBalance, CreditCard, ArrowUpward, ArrowDownward,
} from '@mui/icons-material';
import {
  PieChart, Pie, Cell, ResponsiveContainer, Tooltip as RechartsTooltip,
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Legend,
} from 'recharts';
import { useQuery } from '@tanstack/react-query';
import { apiClient } from '../../services/api';

interface FinanceSnapshot {
  totalPaid: number;
  totalOutstanding: number;
  paidPercent: number;
  donutData: { name: string; value: number; color: string }[];
  topDelinquent: { familyId: string; anonymizedName: string; amount: number; privacyFlag: boolean }[];
}

function useFinanceSnapshot() {
  return useQuery<FinanceSnapshot>({
    queryKey: ['dashboard', 'finance-snapshot'],
    queryFn: async () => {
      const { data } = await apiClient.get('/dashboard/finance-snapshot');
      return data;
    },
  });
}

const COLORS = ['#22c55e', '#f97316', '#ef4444', '#3b82f6'];

export default function AdminFinanceOverview() {
  const { data, isLoading } = useFinanceSnapshot();
  const [tab, setTab] = useState(0);

  if (isLoading) {
    return (
      <Box>
        <Skeleton variant="text" width="40%" height={40} />
        <Grid container spacing={3} sx={{ mt: 1 }}>
          {[1, 2, 3, 4].map((i) => (
            <Grid size={{ xs: 12, sm: 6, md: 3 }} key={i}>
              <Skeleton variant="rectangular" height={120} sx={{ borderRadius: 2 }} />
            </Grid>
          ))}
        </Grid>
        <Skeleton variant="rectangular" height={300} sx={{ mt: 3, borderRadius: 2 }} />
      </Box>
    );
  }

  const totalRevenue = (data?.totalPaid || 0) + (data?.totalOutstanding || 0);

  return (
    <Box>
      <Typography variant="h6" sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 3 }}>
        <AccountBalance color="primary" />
        Finance Overview
      </Typography>

      {/* KPI Cards */}
      <Grid container spacing={3} sx={{ mb: 4 }}>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <Paper sx={{ p: 2.5, borderRadius: 2, borderLeft: '4px solid #3b82f6' }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <Box>
                <Typography variant="body2" color="text.secondary" sx={{ fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: 0.5 }}>
                  Total Revenue
                </Typography>
                <Typography variant="h5" fontWeight="bold" sx={{ mt: 0.5 }}>
                  ${totalRevenue.toLocaleString()}
                </Typography>
              </Box>
              <Avatar sx={{ bgcolor: 'primary.light', width: 44, height: 44 }}>
                <AttachMoney />
              </Avatar>
            </Box>
            <Box sx={{ mt: 1.5, display: 'flex', alignItems: 'center', gap: 0.5 }}>
              <ArrowUpward sx={{ fontSize: 14, color: 'success.main' }} />
              <Typography variant="caption" color="success.main">+8.2% from last term</Typography>
            </Box>
          </Paper>
        </Grid>

        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <Paper sx={{ p: 2.5, borderRadius: 2, borderLeft: '4px solid #22c55e' }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <Box>
                <Typography variant="body2" color="text.secondary" sx={{ fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: 0.5 }}>
                  Total Collected
                </Typography>
                <Typography variant="h5" fontWeight="bold" color="success.main" sx={{ mt: 0.5 }}>
                  ${data?.totalPaid?.toLocaleString() || '0'}
                </Typography>
              </Box>
              <Avatar sx={{ bgcolor: 'success.light', width: 44, height: 44 }}>
                <CreditCard sx={{ color: 'success.dark' }} />
              </Avatar>
            </Box>
            <Box sx={{ mt: 1.5 }}>
              <LinearProgress
                variant="determinate"
                value={data?.paidPercent || 0}
                color="success"
                sx={{ height: 6, borderRadius: 3 }}
              />
              <Typography variant="caption" color="text.secondary" sx={{ mt: 0.5, display: 'block' }}>
                {data?.paidPercent?.toFixed(1)}% collected
              </Typography>
            </Box>
          </Paper>
        </Grid>

        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <Paper sx={{ p: 2.5, borderRadius: 2, borderLeft: '4px solid #f97316' }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <Box>
                <Typography variant="body2" color="text.secondary" sx={{ fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: 0.5 }}>
                  Outstanding
                </Typography>
                <Typography variant="h5" fontWeight="bold" color="warning.main" sx={{ mt: 0.5 }}>
                  ${data?.totalOutstanding?.toLocaleString() || '0'}
                </Typography>
              </Box>
              <Avatar sx={{ bgcolor: 'warning.light', width: 44, height: 44 }}>
                <Warning sx={{ color: 'warning.dark' }} />
              </Avatar>
            </Box>
            <Box sx={{ mt: 1.5, display: 'flex', alignItems: 'center', gap: 0.5 }}>
              <ArrowDownward sx={{ fontSize: 14, color: 'success.main' }} />
              <Typography variant="caption" color="success.main">-3.1% from last month</Typography>
            </Box>
          </Paper>
        </Grid>

        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <Paper sx={{ p: 2.5, borderRadius: 2, borderLeft: '4px solid #8b5cf6' }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <Box>
                <Typography variant="body2" color="text.secondary" sx={{ fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: 0.5 }}>
                  Collection Rate
                </Typography>
                <Typography variant="h5" fontWeight="bold" sx={{ mt: 0.5 }}>
                  {data?.paidPercent?.toFixed(1) || '0'}%
                </Typography>
              </Box>
              <Avatar sx={{ bgcolor: 'secondary.light', width: 44, height: 44 }}>
                <TrendingUp sx={{ color: 'secondary.dark' }} />
              </Avatar>
            </Box>
            <Chip
              size="small"
              label="Above target (80%)"
              color="success"
              variant="outlined"
              sx={{ mt: 1.5, fontSize: '0.7rem', height: 24 }}
            />
          </Paper>
        </Grid>
      </Grid>

      {/* Tabs */}
      <Tabs value={tab} onChange={(_, v) => setTab(v)} sx={{ mb: 3 }}>
        <Tab label="Overview" />
        <Tab label="Delinquent Accounts" />
      </Tabs>

      {tab === 0 && (
        <Grid container spacing={3}>
          {/* Donut Chart */}
          <Grid size={{ xs: 12, md: 5 }}>
            <Paper sx={{ p: 3, borderRadius: 2, height: '100%' }}>
              <Typography variant="subtitle1" fontWeight="bold" sx={{ mb: 2, display: 'flex', alignItems: 'center', gap: 1 }}>
                <PieChartIcon color="primary" fontSize="small" />
                Fee Collection Breakdown
              </Typography>
              <Box sx={{ height: 260, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={data?.donutData || []}
                      cx="50%"
                      cy="50%"
                      innerRadius={65}
                      outerRadius={100}
                      paddingAngle={3}
                      dataKey="value"
                    >
                      {data?.donutData?.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color || COLORS[index % COLORS.length]} />
                      ))}
                    </Pie>
                    <RechartsTooltip
                      formatter={(value: number) => `$${value.toLocaleString()}`}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </Box>
              <Divider sx={{ my: 2 }} />
              <Box sx={{ display: 'flex', justifyContent: 'center', gap: 3 }}>
                {data?.donutData?.map((entry) => (
                  <Box key={entry.name} sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                    <Box sx={{ width: 12, height: 12, borderRadius: '50%', bgcolor: entry.color }} />
                    <Typography variant="caption">
                      {entry.name}: ${entry.value.toLocaleString()}
                    </Typography>
                  </Box>
                ))}
              </Box>
            </Paper>
          </Grid>

          {/* Monthly Trend */}
          <Grid size={{ xs: 12, md: 7 }}>
            <Paper sx={{ p: 3, borderRadius: 2 }}>
              <Typography variant="subtitle1" fontWeight="bold" sx={{ mb: 2, display: 'flex', alignItems: 'center', gap: 1 }}>
                <TrendingUp color="primary" fontSize="small" />
                Monthly Collection Trend
              </Typography>
              <Box sx={{ height: 260 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={[
                    { month: 'Sep', collected: 42000, target: 50000 },
                    { month: 'Oct', collected: 48000, target: 50000 },
                    { month: 'Nov', collected: 46000, target: 50000 },
                    { month: 'Dec', collected: 38000, target: 50000 },
                    { month: 'Jan', collected: 52000, target: 50000 },
                    { month: 'Feb', collected: 19000, target: 50000 },
                  ]}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(0,0,0,0.1)" />
                    <XAxis dataKey="month" />
                    <YAxis tickFormatter={(v) => `$${(v / 1000).toFixed(0)}k`} />
                    <RechartsTooltip formatter={(value: number) => `$${value.toLocaleString()}`} />
                    <Legend />
                    <Bar dataKey="collected" fill="#22c55e" name="Collected" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="target" fill="#e2e8f0" name="Target" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </Box>
            </Paper>
          </Grid>
        </Grid>
      )}

      {tab === 1 && (
        <Paper sx={{ borderRadius: 2 }}>
          <Box sx={{ p: 2, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <Typography variant="subtitle1" fontWeight="bold" sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <Warning color="warning" fontSize="small" />
              Top Outstanding Accounts
            </Typography>
            <Button variant="outlined" size="small" startIcon={<Receipt />}>
              Send Reminders
            </Button>
          </Box>
          <TableContainer>
            <Table>
              <TableHead>
                <TableRow>
                  <TableCell>Family</TableCell>
                  <TableCell align="right">Outstanding Amount</TableCell>
                  <TableCell align="center">Privacy</TableCell>
                  <TableCell align="right">Action</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {data?.topDelinquent?.map((family) => (
                  <TableRow key={family.familyId} hover>
                    <TableCell>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                        <Avatar sx={{ width: 36, height: 36, bgcolor: 'warning.light', fontSize: 14 }}>
                          {family.anonymizedName?.[0] || 'F'}
                        </Avatar>
                        <Typography variant="body2" fontWeight="medium">
                          {family.anonymizedName}
                        </Typography>
                      </Box>
                    </TableCell>
                    <TableCell align="right">
                      <Typography variant="body2" fontWeight="bold" color="error.main">
                        ${family.amount.toLocaleString()}
                      </Typography>
                    </TableCell>
                    <TableCell align="center">
                      {family.privacyFlag && (
                        <Chip size="small" label="Protected" variant="outlined" sx={{ fontSize: '0.7rem', height: 22 }} />
                      )}
                    </TableCell>
                    <TableCell align="right">
                      <Button size="small" variant="outlined" color="warning">
                        Notify
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
                {(!data?.topDelinquent || data.topDelinquent.length === 0) && (
                  <TableRow>
                    <TableCell colSpan={4} align="center" sx={{ py: 4 }}>
                      <Typography variant="body2" color="text.secondary">
                        No outstanding accounts
                      </Typography>
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </TableContainer>
        </Paper>
      )}
    </Box>
  );
}
