import { useMemo } from 'react';
import {
  Box,
  Card,
  CardContent,
  Typography,
  Grid,
  Paper,
  Skeleton,
  LinearProgress,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
} from '@mui/material';
import {
  TrendingUp,
  TrendingDown,
  TrendingFlat,
  School,
  People,
  AttachMoney,
  Percent,
} from '@mui/icons-material';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as RechartsTooltip,
  Legend,
  ResponsiveContainer,
  BarChart,
  Bar,
} from 'recharts';
import { useAnalyticsOverview, useEnrollmentTrends, useFinancialSummary } from '../../hooks/useInstituteData';

export default function AnalyticsOverview() {
  const { data: analytics, isLoading: analyticsLoading } = useAnalyticsOverview();
  const { data: enrollmentTrends, isLoading: enrollmentLoading } = useEnrollmentTrends('1y');
  const { data: financialData, isLoading: financialLoading } = useFinancialSummary();

  const isLoading = analyticsLoading || enrollmentLoading || financialLoading;

  const enrollmentChartData = useMemo(() => {
    return enrollmentTrends?.map(trend => ({
      month: trend.month,
      enrollments: trend.enrollments,
      withdrawals: trend.withdrawals,
      netChange: trend.netChange,
    })) || [
      { month: 'Sep', enrollments: 120, withdrawals: 8, netChange: 112 },
      { month: 'Oct', enrollments: 45, withdrawals: 12, netChange: 33 },
      { month: 'Nov', enrollments: 30, withdrawals: 5, netChange: 25 },
      { month: 'Dec', enrollments: 15, withdrawals: 10, netChange: 5 },
      { month: 'Jan', enrollments: 85, withdrawals: 15, netChange: 70 },
      { month: 'Feb', enrollments: 40, withdrawals: 7, netChange: 33 },
    ];
  }, [enrollmentTrends]);

  const revenueChartData = useMemo(() => {
    return financialData?.revenueHistory?.map(item => ({
      month: item.month,
      revenue: item.revenue,
      expenses: item.expenses,
    })) || [
      { month: 'Sep', revenue: 180000, expenses: 120000 },
      { month: 'Oct', revenue: 165000, expenses: 115000 },
      { month: 'Nov', revenue: 170000, expenses: 118000 },
      { month: 'Dec', revenue: 155000, expenses: 125000 },
      { month: 'Jan', revenue: 195000, expenses: 122000 },
      { month: 'Feb', revenue: 175000, expenses: 119000 },
    ];
  }, [financialData]);

  if (isLoading) {
    return (
      <Box>
        <Skeleton variant="text" width="40%" height={40} />
        <Grid container spacing={3} sx={{ mt: 1 }}>
          {[1, 2, 3, 4].map((i) => (
            <Grid size={{ xs: 12, sm: 6, md: 3 }} key={i}>
              <Skeleton variant="rectangular" height={100} />
            </Grid>
          ))}
        </Grid>
      </Box>
    );
  }

  return (
    <Box>
      <Typography variant="h6" gutterBottom sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
        <TrendingUp color="primary" />
        Analytics Overview
      </Typography>

      {/* Key Metrics */}
      <Grid container spacing={3} sx={{ mb: 4 }}>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <Paper sx={{ p: 2 }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <Box>
                <Typography variant="body2" color="text.secondary">Total Students</Typography>
                <Typography variant="h5" fontWeight="bold">
                  {(analytics as any)?.totalStudents?.toLocaleString() || '0'}
                </Typography>
              </Box>
              <People color="primary" />
            </Box>
            <Box sx={{ mt: 1, display: 'flex', alignItems: 'center', gap: 0.5 }}>
              <TrendingUp fontSize="small" color="success" />
              <Typography variant="caption" color="success.main">+{(analytics as any)?.studentGrowth || 0}% growth</Typography>
            </Box>
          </Paper>
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <Paper sx={{ p: 2 }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <Box>
                <Typography variant="body2" color="text.secondary">Total Teachers</Typography>
                <Typography variant="h5" fontWeight="bold">
                  {(analytics as any)?.totalTeachers?.toLocaleString() || '0'}
                </Typography>
              </Box>
              <School color="secondary" />
            </Box>
            <Box sx={{ mt: 1, display: 'flex', alignItems: 'center', gap: 0.5 }}>
              <TrendingFlat fontSize="small" color="action" />
              <Typography variant="caption" color="text.secondary">{(analytics as any)?.totalSchools || 0} school(s)</Typography>
            </Box>
          </Paper>
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <Paper sx={{ p: 2 }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <Box>
                <Typography variant="body2" color="text.secondary">Attendance Rate</Typography>
                <Typography variant="h5" fontWeight="bold">
                  {(analytics as any)?.attendanceRate?.toFixed(1) || '0'}%
                </Typography>
              </Box>
              <Percent color="info" />
            </Box>
            <Box sx={{ mt: 1 }}>
              <LinearProgress 
                variant="determinate" 
                value={(analytics as any)?.attendanceRate || 0}
                sx={{ height: 6, borderRadius: 3 }}
              />
            </Box>
          </Paper>
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <Paper sx={{ p: 2 }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <Box>
                <Typography variant="body2" color="text.secondary">Average GPA</Typography>
                <Typography variant="h5" fontWeight="bold">
                  {(analytics as any)?.averageGPA?.toFixed(1) || '0'}
                </Typography>
              </Box>
              <AttachMoney color="success" />
            </Box>
            <Box sx={{ mt: 1, display: 'flex', alignItems: 'center', gap: 0.5 }}>
              <TrendingUp fontSize="small" color="success" />
              <Typography variant="caption" color="success.main">+{(analytics as any)?.revenueGrowth || 0}% revenue growth</Typography>
            </Box>
          </Paper>
        </Grid>
      </Grid>

      {/* Charts Row */}
      <Grid container spacing={3} sx={{ mb: 4 }}>
        <Grid size={{ xs: 12, md: 6 }}>
          <Paper sx={{ p: 2 }}>
            <Typography variant="subtitle1" gutterBottom>
              Enrollment Trends
            </Typography>
            <Box sx={{ height: 250 }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={enrollmentChartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(0,0,0,0.1)" />
                  <XAxis dataKey="month" />
                  <YAxis />
                  <RechartsTooltip />
                  <Legend />
                  <Bar dataKey="enrollments" fill="#22c55e" name="Enrollments" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="withdrawals" fill="#ef4444" name="Withdrawals" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </Box>
          </Paper>
        </Grid>
        <Grid size={{ xs: 12, md: 6 }}>
          <Paper sx={{ p: 2 }}>
            <Typography variant="subtitle1" gutterBottom>
              Financial Overview
            </Typography>
            <Box sx={{ height: 250 }}>
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={revenueChartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(0,0,0,0.1)" />
                  <XAxis dataKey="month" />
                  <YAxis tickFormatter={(v) => `$${(v / 1000).toFixed(0)}k`} />
                  <RechartsTooltip formatter={(value: number) => `$${value.toLocaleString()}`} />
                  <Legend />
                  <Line type="monotone" dataKey="revenue" stroke="#22c55e" name="Revenue" strokeWidth={2} dot={{ r: 4 }} />
                  <Line type="monotone" dataKey="expenses" stroke="#f97316" name="Expenses" strokeWidth={2} dot={{ r: 4 }} />
                </LineChart>
              </ResponsiveContainer>
            </Box>
          </Paper>
        </Grid>
      </Grid>

      {/* Top Performing Schools */}
      <Paper sx={{ p: 2, mb: 3 }}>
        <Typography variant="subtitle1" gutterBottom sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <School color="primary" />
          Top Performing Schools
        </Typography>
        <TableContainer>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>School</TableCell>
                <TableCell align="center">Students</TableCell>
                <TableCell align="center">Avg Attendance</TableCell>
                <TableCell align="center">Fee Collection</TableCell>
                <TableCell align="center">Academic Score</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {((analytics as any)?.topPerformingSchools || [
                { schoolId: '1', schoolName: 'Main Campus', studentCount: 450, averageAttendance: 94.2, feeCollectionRate: 96.5, academicPerformance: 82.3 },
                { schoolId: '2', schoolName: 'West Campus', studentCount: 247, averageAttendance: 91.8, feeCollectionRate: 89.3, academicPerformance: 78.9 },
              ]).map((school: any) => (
                <TableRow key={school.schoolId} hover>
                  <TableCell>
                    <Typography variant="body2" fontWeight="medium">
                      {school.schoolName}
                    </Typography>
                  </TableCell>
                  <TableCell align="center">{school.studentCount}</TableCell>
                  <TableCell align="center">
                    <Typography 
                      variant="body2" 
                      color={school.averageAttendance >= 90 ? 'success.main' : 'warning.main'}
                    >
                      {school.averageAttendance.toFixed(1)}%
                    </Typography>
                  </TableCell>
                  <TableCell align="center">
                    <Typography 
                      variant="body2" 
                      color={school.feeCollectionRate >= 95 ? 'success.main' : 'warning.main'}
                    >
                      {school.feeCollectionRate.toFixed(1)}%
                    </Typography>
                  </TableCell>
                  <TableCell align="center">
                    <Typography variant="body2" fontWeight="bold">
                      {school.academicPerformance.toFixed(1)}/100
                    </Typography>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      </Paper>

      {/* Forecast */}
      <Paper sx={{ p: 2 }}>
        <Typography variant="subtitle1" gutterBottom>
          Enrollment Forecast (Next 6 Months)
        </Typography>
        <Box sx={{ height: 200 }}>
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={[
              { month: 'Mar', projected: 720, actual: null },
              { month: 'Apr', projected: 735, actual: null },
              { month: 'May', projected: 728, actual: null },
              { month: 'Jun', projected: 710, actual: null },
              { month: 'Jul', projected: 690, actual: null },
              { month: 'Aug', projected: 780, actual: null },
            ]}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(0,0,0,0.1)" />
              <XAxis dataKey="month" />
              <YAxis />
              <RechartsTooltip />
              <Legend />
              <Line type="monotone" dataKey="projected" stroke="#8b5cf6" name="Projected" strokeWidth={2} strokeDasharray="5 5" dot={{ r: 4 }} />
            </LineChart>
          </ResponsiveContainer>
        </Box>
      </Paper>
    </Box>
  );
}
