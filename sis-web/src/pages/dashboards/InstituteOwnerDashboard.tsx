import { useState } from 'react';
import {
  Box,
  Typography,
  Grid,
  Paper,
  Card,
  CardContent,
  Button,
  Chip,
  Avatar,
  AvatarGroup,
  LinearProgress,
  Tooltip,
  IconButton,
  Divider,
  Skeleton,
} from '@mui/material';
import {
  School,
  People,
  AttachMoney,
  TrendingUp,
  TrendingDown,
  Warning,
  CheckCircle,
  Add,
  Visibility,
  ArrowForward,
  CalendarMonth,
  Business,
  Assessment,
} from '@mui/icons-material';
import { useNavigate } from 'react-router-dom';
import { useRBAC } from '../../hooks/useRBAC';
import { 
  useSchools, 
  useSchoolStats, 
  useFinancialSummary, 
  useEnrollmentTrends,
  useApprovalRequests,
  useSubscription,
} from '../../hooks/useInstituteData';
import type { EnrollmentTrend, ApprovalRequest } from '../../types/institute';

// Chart placeholder component
const ChartPlaceholder = ({ title, height = 200 }: { title: string; height?: number }) => (
  <Box 
    sx={{ 
      height, 
      display: 'flex', 
      flexDirection: 'column',
      alignItems: 'center', 
      justifyContent: 'center',
      bgcolor: 'grey.50',
      borderRadius: 1,
      p: 2
    }}
  >
    <Assessment color="action" sx={{ mb: 1 }} />
    <Typography variant="caption" color="text.secondary">
      {title}
    </Typography>
  </Box>
);

const StatCard = ({ 
  title, 
  value, 
  trend, 
  trendValue,
  icon: Icon,
  color = 'primary',
  loading = false
}: { 
  title: string; 
  value: string | number; 
  trend?: 'up' | 'down' | 'neutral';
  trendValue?: string;
  icon: React.ElementType;
  color?: 'primary' | 'success' | 'warning' | 'error';
  loading?: boolean;
}) => {
  const colors = {
    primary: { bg: 'primary.50', icon: 'primary.main' },
    success: { bg: 'success.50', icon: 'success.main' },
    warning: { bg: 'warning.50', icon: 'warning.main' },
    error: { bg: 'error.50', icon: 'error.main' },
  };

  if (loading) {
    return (
      <Card>
        <CardContent>
          <Skeleton variant="text" width="60%" />
          <Skeleton variant="text" width="40%" height={40} />
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardContent>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
          <Box>
            <Typography color="text.secondary" variant="body2" gutterBottom>
              {title}
            </Typography>
            <Typography variant="h4" fontWeight="bold">
              {value}
            </Typography>
            {trend && trendValue && (
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, mt: 0.5 }}>
                {trend === 'up' ? (
                  <TrendingUp fontSize="small" color="success" />
                ) : trend === 'down' ? (
                  <TrendingDown fontSize="small" color="error" />
                ) : null}
                <Typography 
                  variant="caption" 
                  color={trend === 'up' ? 'success.main' : trend === 'down' ? 'error.main' : 'text.secondary'}
                >
                  {trendValue}
                </Typography>
              </Box>
            )}
          </Box>
          <Avatar sx={{ bgcolor: colors[color].bg }}>
            <Icon sx={{ color: colors[color].icon }} />
          </Avatar>
        </Box>
      </CardContent>
    </Card>
  );
};

const PendingApprovalsList = ({ requests, loading }: { requests?: ApprovalRequest[]; loading: boolean }) => {
  const navigate = useNavigate();

  if (loading) {
    return (
      <Paper sx={{ p: 2 }}>
        <Skeleton variant="text" width="50%" />
        <Skeleton variant="rectangular" height={100} sx={{ mt: 1 }} />
      </Paper>
    );
  }

  const pendingRequests = requests?.filter(r => r.status === 'pending').slice(0, 5) || [];

  return (
    <Paper sx={{ p: 2 }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
        <Typography variant="h6" sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <Warning color="warning" />
          Pending Approvals
        </Typography>
        <Button 
          size="small" 
          endIcon={<ArrowForward />}
          onClick={() => navigate('/institute/approvals')}
        >
          View All
        </Button>
      </Box>
      
      {pendingRequests.length === 0 ? (
        <Box sx={{ textAlign: 'center', py: 3 }}>
          <CheckCircle color="success" sx={{ fontSize: 40, mb: 1 }} />
          <Typography variant="body2" color="text.secondary">
            No pending approvals
          </Typography>
        </Box>
      ) : (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          {pendingRequests.map((request) => (
            <Paper 
              key={request.id} 
              variant="outlined" 
              sx={{ p: 1.5, cursor: 'pointer', '&:hover': { bgcolor: 'action.hover' } }}
              onClick={() => navigate('/institute/approvals')}
            >
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <Box>
                  <Typography variant="body2" fontWeight="medium">
                    {request.type.split('_').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ')}
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    {request.requestedByName} • {new Date(request.requestedAt).toLocaleDateString()}
                  </Typography>
                </Box>
                <Chip 
                  size="small" 
                  color={request.priority === 'urgent' ? 'error' : request.priority === 'high' ? 'warning' : 'default'}
                  label={request.priority}
                />
              </Box>
            </Paper>
          ))}
        </Box>
      )}
    </Paper>
  );
};

const SchoolOverview = ({ schools, loading }: { schools?: { id: string; name: string; studentCount: number; status: string }[]; loading: boolean }) => {
  const navigate = useNavigate();

  if (loading) {
    return (
      <Paper sx={{ p: 2 }}>
        <Skeleton variant="text" width="50%" />
        <Skeleton variant="rectangular" height={150} sx={{ mt: 1 }} />
      </Paper>
    );
  }

  return (
    <Paper sx={{ p: 2 }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
        <Typography variant="h6" sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <Business color="primary" />
          Schools Overview
        </Typography>
        <Button 
          size="small" 
          endIcon={<ArrowForward />}
          onClick={() => navigate('/institute/schools')}
        >
          Manage
        </Button>
      </Box>
      
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
        {schools?.slice(0, 4).map((school) => (
          <Paper 
            key={school.id} 
            variant="outlined" 
            sx={{ p: 1.5, cursor: 'pointer', '&:hover': { bgcolor: 'action.hover' } }}
            onClick={() => navigate('/institute/schools')}
          >
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <Avatar sx={{ width: 32, height: 32 }}>
                  <School fontSize="small" />
                </Avatar>
                <Box>
                  <Typography variant="body2" fontWeight="medium">
                    {school.name}
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    {school.studentCount} students
                  </Typography>
                </Box>
              </Box>
              <Chip 
                size="small" 
                color={school.status === 'active' ? 'success' : 'default'}
                label={school.status}
              />
            </Box>
          </Paper>
        ))}
      </Box>
    </Paper>
  );
};

export default function InstituteOwnerDashboard() {
  const navigate = useNavigate();
  const { isReadOnlyAcademic } = useRBAC();

  const { data: schools, isLoading: schoolsLoading } = useSchools();
  const { data: stats, isLoading: statsLoading } = useSchoolStats();
  const { data: financialData, isLoading: financialLoading } = useFinancialSummary();
  const { data: enrollmentTrends, isLoading: enrollmentLoading } = useEnrollmentTrends('1y');
  const { data: approvalRequests, isLoading: approvalsLoading } = useApprovalRequests('pending');
  const { data: subscription, isLoading: subscriptionLoading } = useSubscription();

  const totalStudents = schools?.reduce((sum, s) => sum + s.studentCount, 0) || 0;
  const totalTeachers = schools?.reduce((sum, s) => sum + s.teacherCount, 0) || 0;
  const totalClasses = schools?.reduce((sum, s) => sum + s.classCount, 0) || 0;

  return (
    <Box sx={{ p: 3 }}>
      {/* Header */}
      <Box sx={{ mb: 4 }}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 2 }}>
          <Box>
            <Typography variant="h4" gutterBottom>
              Institute Overview
            </Typography>
            <Typography variant="body1" color="text.secondary">
              Welcome back! Here&apos;s what&apos;s happening across your schools.
            </Typography>
          </Box>
          <Box sx={{ display: 'flex', gap: 1 }}>
            <Button
              variant="outlined"
              startIcon={<Add />}
              onClick={() => navigate('/institute/schools')}
            >
              Add School
            </Button>
            <Button
              variant="contained"
              startIcon={<People />}
              onClick={() => navigate('/institute/users')}
            >
              Add Admin
            </Button>
          </Box>
        </Box>
        
        {isReadOnlyAcademic() && (
          <Paper sx={{ mt: 2, p: 1, px: 2, bgcolor: 'info.light', display: 'inline-flex' }}>
            <Typography variant="caption" color="info.contrastText">
              Academic Data is Read-Only (Compliance Mode)
            </Typography>
          </Paper>
        )}
      </Box>

      {/* Stats Row */}
      <Grid container spacing={3} sx={{ mb: 3 }}>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <StatCard
            title="Total Students"
            value={totalStudents.toLocaleString()}
            trend="up"
            trendValue="+5% this month"
            icon={People}
            color="primary"
            loading={schoolsLoading}
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <StatCard
            title="Total Teachers"
            value={totalTeachers.toLocaleString()}
            trend="up"
            trendValue="+3 new hires"
            icon={School}
            color="success"
            loading={schoolsLoading}
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <StatCard
            title="Total Classes"
            value={totalClasses.toString()}
            icon={Business}
            loading={schoolsLoading}
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <StatCard
            title="Fee Collection"
            value={`$${(financialData?.totalRevenue || 0).toLocaleString()}`}
            trend="up"
            trendValue="92% collection rate"
            icon={AttachMoney}
            color="success"
            loading={financialLoading}
          />
        </Grid>
      </Grid>

      {/* Main Content */}
      <Grid container spacing={3}>
        {/* Left Column */}
        <Grid size={{ xs: 12, lg: 8 }}>
          {/* Enrollment Trends */}
          <Paper sx={{ p: 2, mb: 3 }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
              <Typography variant="h6" sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <TrendingUp color="primary" />
                Enrollment Trends
              </Typography>
              <Button size="small" endIcon={<ArrowForward />} onClick={() => navigate('/institute/analytics')}>
                View Reports
              </Button>
            </Box>
            <ChartPlaceholder title="Enrollment vs Withdrawals (Last 12 Months)" height={250} />
          </Paper>

          {/* Financial Summary */}
          <Paper sx={{ p: 2, mb: 3 }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
              <Typography variant="h6" sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <AttachMoney color="primary" />
                Financial Summary
              </Typography>
              <Button size="small" endIcon={<ArrowForward />}>
                View Details
              </Button>
            </Box>
            <Grid container spacing={2}>
              <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                <Paper sx={{ p: 2, textAlign: 'center', bgcolor: 'success.50' }}>
                  <Typography variant="h6" color="success.main">
                    ${(financialData?.totalRevenue || 0).toLocaleString()}
                  </Typography>
                  <Typography variant="caption" color="text.secondary">Total Revenue</Typography>
                </Paper>
              </Grid>
              <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                <Paper sx={{ p: 2, textAlign: 'center', bgcolor: 'warning.50' }}>
                  <Typography variant="h6" color="warning.main">
                    ${(financialData?.outstandingFees || 0).toLocaleString()}
                  </Typography>
                  <Typography variant="caption" color="text.secondary">Outstanding</Typography>
                </Paper>
              </Grid>
              <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                <Paper sx={{ p: 2, textAlign: 'center', bgcolor: 'info.50' }}>
                  <Typography variant="h6" color="info.main">
                    {financialData?.collectionRate?.toFixed(1) || 0}%
                  </Typography>
                  <Typography variant="caption" color="text.secondary">Collection Rate</Typography>
                </Paper>
              </Grid>
              <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                <Paper sx={{ p: 2, textAlign: 'center', bgcolor: 'error.50' }}>
                  <Typography variant="h6" color="error.main">
                    ${(financialData?.overdueAmount || 0).toLocaleString()}
                  </Typography>
                  <Typography variant="caption" color="text.secondary">Overdue</Typography>
                </Paper>
              </Grid>
            </Grid>
          </Paper>

          {/* Subscription Status */}
          <Paper sx={{ p: 2 }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                <Box>
                  <Typography variant="h6">Subscription Status</Typography>
                  <Typography variant="body2" color="text.secondary">
                    {subscription?.plan?.charAt(0).toUpperCase()}{subscription?.plan?.slice(1)} Plan • 
                    Expires {subscription?.endDate ? new Date(subscription.endDate).toLocaleDateString() : 'N/A'}
                  </Typography>
                </Box>
              </Box>
              <Box sx={{ display: 'flex', gap: 1 }}>
                <Chip 
                  color={subscription?.status === 'active' ? 'success' : 'warning'}
                  label={subscription?.status?.toUpperCase() || 'ACTIVE'}
                />
                <Button 
                  variant="outlined" 
                  size="small"
                  onClick={() => navigate('/institute/subscription')}
                >
                  Manage
                </Button>
              </Box>
            </Box>
            <Box sx={{ mt: 2 }}>
              <Typography variant="body2" color="text.secondary" gutterBottom>
                Feature Usage
              </Typography>
              <LinearProgress 
                variant="determinate" 
                value={65}
                sx={{ height: 8, borderRadius: 4 }}
              />
              <Typography variant="caption" color="text.secondary">
                65% of plan limits used
              </Typography>
            </Box>
          </Paper>
        </Grid>

        {/* Right Column */}
        <Grid size={{ xs: 12, lg: 4 }}>
          {/* Quick Actions */}
          <Paper sx={{ p: 2, mb: 3 }}>
            <Typography variant="h6" gutterBottom>
              Quick Actions
            </Typography>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Button 
                variant="outlined" 
                fullWidth 
                startIcon={<School />}
                onClick={() => navigate('/institute/schools')}
              >
                Add School
              </Button>
              <Button 
                variant="outlined" 
                fullWidth 
                startIcon={<People />}
                onClick={() => navigate('/institute/users')}
              >
                Add Admin
              </Button>
              <Button 
                variant="outlined" 
                fullWidth 
                startIcon={<Assessment />}
                onClick={() => navigate('/institute/analytics')}
              >
                View Reports
              </Button>
              <Button 
                variant="outlined" 
                fullWidth 
                startIcon={<CalendarMonth />}
                onClick={() => navigate('/institute/approvals')}
              >
                Pending Approvals
              </Button>
            </Box>
          </Paper>

          {/* Pending Approvals */}
          <Box sx={{ mb: 3 }}>
            <PendingApprovalsList 
              requests={approvalRequests} 
              loading={approvalsLoading} 
            />
          </Box>

          {/* Schools List */}
          <SchoolOverview schools={schools} loading={schoolsLoading} />
        </Grid>
      </Grid>
    </Box>
  );
}
