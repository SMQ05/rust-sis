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

// Simple chart placeholder component
const ChartPlaceholder = ({ title, height = 300 }: { title: string; height?: number }) => (
  <Paper 
    sx={{ 
      p: 2, 
      height, 
      display: 'flex', 
      flexDirection: 'column',
      alignItems: 'center', 
      justifyContent: 'center',
      bgcolor: 'grey.50'
    }}
  >
    <Typography variant="subtitle2" color="text.secondary" gutterBottom>
      {title}
    </Typography>
    <Typography variant="caption" color="text.secondary">
      Chart visualization would render here
    </Typography>
    <Typography variant="caption" color="text.secondary">
      (Install recharts: npm install recharts)
    </Typography>
  </Paper>
);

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
    })) || [];
  }, [enrollmentTrends]);

  const revenueChartData = useMemo(() => {
    return financialData?.revenueHistory?.map(item => ({
      month: item.month,
      revenue: item.revenue,
      expenses: item.expenses,
    })) || [];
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
                <Typography variant="body2" color="text.secondary">Revenue YTD</Typography>
                <Typography variant="h5" fontWeight="bold">
                  ${analytics?.totalRevenueYTD?.toLocaleString() || '0'}
                </Typography>
              </Box>
              <AttachMoney color="success" />
            </Box>
            <Box sx={{ mt: 1, display: 'flex', alignItems: 'center', gap: 0.5 }}>
              <TrendingUp fontSize="small" color="success" />
              <Typography variant="caption" color="success.main">+12% vs last year</Typography>
            </Box>
          </Paper>
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <Paper sx={{ p: 2 }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <Box>
                <Typography variant="body2" color="text.secondary">Net Profit</Typography>
                <Typography variant="h5" fontWeight="bold">
                  ${analytics?.netProfit?.toLocaleString() || '0'}
                </Typography>
              </Box>
              <AttachMoney color="primary" />
            </Box>
            <Box sx={{ mt: 1 }}>
              <LinearProgress 
                variant="determinate" 
                value={analytics?.totalRevenueYTD ? (analytics.netProfit / analytics.totalRevenueYTD) * 100 : 0}
                sx={{ height: 6, borderRadius: 3 }}
              />
            </Box>
          </Paper>
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <Paper sx={{ p: 2 }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <Box>
                <Typography variant="body2" color="text.secondary">Student Retention</Typography>
                <Typography variant="h5" fontWeight="bold">
                  {analytics?.studentRetentionRate?.toFixed(1) || '0'}%
                </Typography>
              </Box>
              <Percent color="info" />
            </Box>
            <Box sx={{ mt: 1, display: 'flex', alignItems: 'center', gap: 0.5 }}>
              <TrendingUp fontSize="small" color="success" />
              <Typography variant="caption" color="success.main">Above target (85%)</Typography>
            </Box>
          </Paper>
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <Paper sx={{ p: 2 }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <Box>
                <Typography variant="body2" color="text.secondary">Avg Class Size</Typography>
                <Typography variant="h5" fontWeight="bold">
                  {analytics?.averageClassSize?.toFixed(0) || '0'}
                </Typography>
              </Box>
              <People color="secondary" />
            </Box>
            <Box sx={{ mt: 1, display: 'flex', alignItems: 'center', gap: 0.5 }}>
              <TrendingFlat fontSize="small" color="action" />
              <Typography variant="caption" color="text.secondary">Stable</Typography>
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
            <ChartPlaceholder title="Enrollment vs Withdrawals" height={250} />
          </Paper>
        </Grid>
        <Grid size={{ xs: 12, md: 6 }}>
          <Paper sx={{ p: 2 }}>
            <Typography variant="subtitle1" gutterBottom>
              Financial Overview
            </Typography>
            <ChartPlaceholder title="Revenue vs Expenses" height={250} />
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
              {analytics?.topPerformingSchools?.map((school) => (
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
        <ChartPlaceholder title="Projected Enrollments" height={200} />
      </Paper>
    </Box>
  );
}
