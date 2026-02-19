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
  LinearProgress,
  Tooltip,
  IconButton,
  Alert,
  Skeleton,
} from '@mui/material';
import {
  CalendarMonth,
  People,
  School,
  Warning,
  CheckCircle,
  AccessTime,
  TrendingUp,
  TrendingDown,
  AttachMoney,
  Event,
  PersonOff,
  MeetingRoom,
  ArrowForward,
  Notifications,
} from '@mui/icons-material';
import { useNavigate } from 'react-router-dom';
import { 
  useDailyStats, 
  useOperationsData,
  useAttendanceSummary,
  useBehaviorIncidents,
  usePendingFees,
  useUpcomingEvents,
  useStaffOnLeave,
  useResourceUtilization,
} from '../../hooks/useAdminData';
import type { BehaviorIncident, FeePayment, SchoolEvent, StaffLeave } from '../../types/admin';

const StatCard = ({ 
  title, 
  value, 
  subtitle,
  icon: Icon,
  color = 'primary',
  alert,
  loading = false
}: { 
  title: string; 
  value: string | number; 
  subtitle?: string;
  icon: React.ElementType;
  color?: 'primary' | 'success' | 'warning' | 'error';
  alert?: boolean;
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
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <Typography color="text.secondary" variant="body2">
                {title}
              </Typography>
              {alert && <Warning color="error" fontSize="small" />}
            </Box>
            <Typography variant="h4" fontWeight="bold" sx={{ mt: 0.5 }}>
              {value}
            </Typography>
            {subtitle && (
              <Typography variant="caption" color="text.secondary">
                {subtitle}
              </Typography>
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

const AttendanceSummary = ({ 
  present, 
  absent, 
  late, 
  total,
  loading 
}: { 
  present: number; 
  absent: number; 
  late: number;
  total: number;
  loading: boolean;
}) => {
  if (loading) {
    return <Skeleton variant="rectangular" height={150} />;
  }

  const presentPercent = total > 0 ? (present / total) * 100 : 0;
  const absentPercent = total > 0 ? (absent / total) * 100 : 0;
  const latePercent = total > 0 ? (late / total) * 100 : 0;

  return (
    <Paper sx={{ p: 2 }}>
      <Typography variant="h6" gutterBottom sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
        <People color="primary" />
        Today&apos;s Attendance
      </Typography>
      
      <Box sx={{ mb: 2 }}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.5 }}>
          <Typography variant="body2">Present</Typography>
          <Typography variant="body2" fontWeight="bold">{present} ({presentPercent.toFixed(1)}%)</Typography>
        </Box>
        <LinearProgress 
          variant="determinate" 
          value={presentPercent}
          color="success"
          sx={{ height: 8, borderRadius: 4 }}
        />
      </Box>

      <Box sx={{ mb: 2 }}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.5 }}>
          <Typography variant="body2">Late</Typography>
          <Typography variant="body2" fontWeight="bold">{late} ({latePercent.toFixed(1)}%)</Typography>
        </Box>
        <LinearProgress 
          variant="determinate" 
          value={latePercent}
          color="warning"
          sx={{ height: 8, borderRadius: 4 }}
        />
      </Box>

      <Box>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.5 }}>
          <Typography variant="body2">Absent</Typography>
          <Typography variant="body2" fontWeight="bold">{absent} ({absentPercent.toFixed(1)}%)</Typography>
        </Box>
        <LinearProgress 
          variant="determinate" 
          value={absentPercent}
          color="error"
          sx={{ height: 8, borderRadius: 4 }}
        />
      </Box>
    </Paper>
  );
};

const RecentIncidents = ({ incidents, loading }: { incidents?: BehaviorIncident[]; loading: boolean }) => {
  const navigate = useNavigate();

  if (loading) {
    return <Skeleton variant="rectangular" height={200} />;
  }

  const recentIncidents = incidents?.slice(0, 5) || [];

  return (
    <Paper sx={{ p: 2 }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
        <Typography variant="h6" sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <Warning color="warning" />
          Recent Behavior Incidents
        </Typography>
      </Box>

      {recentIncidents.length === 0 ? (
        <Box sx={{ textAlign: 'center', py: 3 }}>
          <CheckCircle color="success" sx={{ fontSize: 40, mb: 1 }} />
          <Typography variant="body2" color="text.secondary">
            No recent incidents
          </Typography>
        </Box>
      ) : (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          {recentIncidents.map((incident) => (
            <Paper 
              key={incident.id} 
              variant="outlined" 
              sx={{ p: 1.5 }}
            >
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <Box>
                  <Typography variant="body2" fontWeight="medium">
                    {incident.studentName} - Grade {incident.studentGrade}
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    {incident.category} • {new Date(incident.date).toLocaleDateString()}
                  </Typography>
                </Box>
                <Chip 
                  size="small" 
                  color={incident.severity === 'high' ? 'error' : incident.severity === 'medium' ? 'warning' : 'default'}
                  label={incident.severity}
                />
              </Box>
            </Paper>
          ))}
        </Box>
      )}
    </Paper>
  );
};

const PendingFeesWidget = ({ fees, loading }: { fees?: FeePayment[]; loading: boolean }) => {
  const navigate = useNavigate();

  if (loading) {
    return <Skeleton variant="rectangular" height={200} />;
  }

  const pendingFees = fees?.slice(0, 5) || [];
  const totalPending = fees?.reduce((sum, f) => sum + f.amount, 0) || 0;

  return (
    <Paper sx={{ p: 2 }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
        <Typography variant="h6" sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <AttachMoney color="primary" />
          Pending Fees
        </Typography>
        <Chip 
          color="warning" 
          label={`$${totalPending.toLocaleString()}`}
        />
      </Box>

      {pendingFees.length === 0 ? (
        <Box sx={{ textAlign: 'center', py: 3 }}>
          <CheckCircle color="success" sx={{ fontSize: 40, mb: 1 }} />
          <Typography variant="body2" color="text.secondary">
            No pending fees
          </Typography>
        </Box>
      ) : (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          {pendingFees.map((fee) => (
            <Paper 
              key={fee.id} 
              variant="outlined" 
              sx={{ p: 1.5 }}
            >
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <Box>
                  <Typography variant="body2" fontWeight="medium">
                    {fee.studentName}
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    {fee.feeType} • Due {new Date(fee.dueDate).toLocaleDateString()}
                  </Typography>
                </Box>
                <Typography variant="body2" fontWeight="bold" color="warning.main">
                  ${fee.amount}
                </Typography>
              </Box>
            </Paper>
          ))}
        </Box>
      )}
    </Paper>
  );
};

const UpcomingEventsWidget = ({ events, loading }: { events?: SchoolEvent[]; loading: boolean }) => {
  if (loading) {
    return <Skeleton variant="rectangular" height={200} />;
  }

  const upcomingEvents = events?.slice(0, 5) || [];

  return (
    <Paper sx={{ p: 2 }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
        <Typography variant="h6" sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <Event color="primary" />
          Upcoming Events
        </Typography>
      </Box>

      {upcomingEvents.length === 0 ? (
        <Box sx={{ textAlign: 'center', py: 3 }}>
          <Event color="disabled" sx={{ fontSize: 40, mb: 1 }} />
          <Typography variant="body2" color="text.secondary">
            No upcoming events
          </Typography>
        </Box>
      ) : (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          {upcomingEvents.map((event) => (
            <Paper 
              key={event.id} 
              variant="outlined" 
              sx={{ p: 1.5 }}
            >
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <Box>
                  <Typography variant="body2" fontWeight="medium">
                    {event.title}
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    {new Date(event.startDate).toLocaleDateString()} • {event.type}
                  </Typography>
                </Box>
                <Chip 
                  size="small" 
                  color={event.type === 'exam' ? 'error' : event.type === 'holiday' ? 'success' : 'primary'}
                  label={event.type}
                />
              </Box>
            </Paper>
          ))}
        </Box>
      )}
    </Paper>
  );
};

const StaffOnLeaveWidget = ({ leaves, loading }: { leaves?: StaffLeave[]; loading: boolean }) => {
  if (loading) {
    return <Skeleton variant="rectangular" height={200} />;
  }

  const staffOnLeave = leaves?.slice(0, 5) || [];

  return (
    <Paper sx={{ p: 2 }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
        <Typography variant="h6" sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <PersonOff color="primary" />
          Staff on Leave
        </Typography>
        <Chip label={`${staffOnLeave.length} today`} />
      </Box>

      {staffOnLeave.length === 0 ? (
        <Box sx={{ textAlign: 'center', py: 3 }}>
          <CheckCircle color="success" sx={{ fontSize: 40, mb: 1 }} />
          <Typography variant="body2" color="text.secondary">
            All staff present
          </Typography>
        </Box>
      ) : (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          {staffOnLeave.map((leave) => (
            <Paper 
              key={leave.id} 
              variant="outlined" 
              sx={{ p: 1.5 }}
            >
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <Box>
                  <Typography variant="body2" fontWeight="medium">
                    {leave.staffName}
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    {leave.leaveType} • {new Date(leave.startDate).toLocaleDateString()}
                  </Typography>
                </Box>
                <Chip 
                  size="small" 
                  color={leave.substituteAssigned ? 'success' : 'warning'}
                  label={leave.substituteAssigned ? 'Substitute Assigned' : 'No Substitute'}
                />
              </Box>
            </Paper>
          ))}
        </Box>
      )}
    </Paper>
  );
};

export default function AdminDashboard() {
  const navigate = useNavigate();

  const { data: dailyStats, isLoading: statsLoading } = useDailyStats();
  const { data: operations, isLoading: operationsLoading } = useOperationsData();
  const { data: attendance, isLoading: attendanceLoading } = useAttendanceSummary();
  const { data: incidents, isLoading: incidentsLoading } = useBehaviorIncidents();
  const { data: pendingFees, isLoading: feesLoading } = usePendingFees();
  const { data: events, isLoading: eventsLoading } = useUpcomingEvents(7);
  const { data: staffOnLeave, isLoading: leaveLoading } = useStaffOnLeave();

  const today = new Date().toLocaleDateString('en-US', { 
    weekday: 'long', 
    year: 'numeric', 
    month: 'long', 
    day: 'numeric' 
  });

  return (
    <Box sx={{ p: 3 }}>
      {/* Header */}
      <Box sx={{ mb: 4 }}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 2 }}>
          <Box>
            <Typography variant="h4" gutterBottom>
              Daily Operations
            </Typography>
            <Typography variant="body1" color="text.secondary">
              {today}
            </Typography>
          </Box>
          <Box sx={{ display: 'flex', gap: 1 }}>
            {operations?.lowAttendanceAlert && (
              <Alert severity="warning" sx={{ py: 0 }}>
                Low attendance alert!
              </Alert>
            )}
            <Button
              variant="outlined"
              startIcon={<Notifications />}
              onClick={() => navigate('/admin/announcements')}
            >
              Announcement
            </Button>
          </Box>
        </Box>
      </Box>

      {/* Stats Row */}
      <Grid container spacing={3} sx={{ mb: 3 }}>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <StatCard
            title="Total Students"
            value={dailyStats?.totalStudents || 0}
            icon={People}
            color="primary"
            loading={statsLoading}
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <StatCard
            title="Present Today"
            value={attendance?.present || 0}
            subtitle={`${attendance?.total ? ((attendance.present / attendance.total) * 100).toFixed(1) : 0}% attendance rate`}
            icon={CheckCircle}
            color="success"
            loading={attendanceLoading}
            alert={operations?.lowAttendanceAlert}
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <StatCard
            title="Classes Today"
            value={dailyStats?.classesToday || 0}
            subtitle={`${dailyStats?.classesCompleted || 0} completed`}
            icon={School}
            color="primary"
            loading={statsLoading}
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <StatCard
            title="Pending Fees"
            value={operations?.pendingFeePayments || 0}
            icon={AttachMoney}
            color="warning"
            loading={operationsLoading}
          />
        </Grid>
      </Grid>

      {/* Main Content */}
      <Grid container spacing={3}>
        {/* Left Column */}
        <Grid size={{ xs: 12, lg: 8 }}>
          <Grid container spacing={3}>
            <Grid size={{ xs: 12, md: 6 }}>
              <AttendanceSummary 
                present={attendance?.present || 0}
                absent={attendance?.absent || 0}
                late={attendance?.late || 0}
                total={attendance?.total || 0}
                loading={attendanceLoading}
              />
            </Grid>
            <Grid size={{ xs: 12, md: 6 }}>
              <RecentIncidents incidents={incidents} loading={incidentsLoading} />
            </Grid>
            <Grid size={{ xs: 12 }}>
              <PendingFeesWidget fees={pendingFees} loading={feesLoading} />
            </Grid>
          </Grid>
        </Grid>

        {/* Right Column */}
        <Grid size={{ xs: 12, lg: 4 }}>
          <Grid container spacing={3}>
            <Grid size={{ xs: 12 }}>
              <UpcomingEventsWidget events={events} loading={eventsLoading} />
            </Grid>
            <Grid size={{ xs: 12 }}>
              <StaffOnLeaveWidget leaves={staffOnLeave} loading={leaveLoading} />
            </Grid>
            <Grid size={{ xs: 12 }}>
              <Paper sx={{ p: 2 }}>
                <Typography variant="h6" gutterBottom>
                  Quick Actions
                </Typography>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <Button 
                    variant="outlined" 
                    fullWidth 
                    startIcon={<People />}
                    onClick={() => navigate('/admin/users')}
                  >
                    Manage Users
                  </Button>
                  <Button 
                    variant="outlined" 
                    fullWidth 
                    startIcon={<School />}
                    onClick={() => navigate('/admin/classes')}
                  >
                    Manage Classes
                  </Button>
                  <Button 
                    variant="outlined" 
                    fullWidth 
                    startIcon={<CalendarMonth />}
                    onClick={() => navigate('/admin/schedule')}
                  >
                    View Schedule
                  </Button>
                  <Button 
                    variant="outlined" 
                    fullWidth 
                    startIcon={<Notifications />}
                    onClick={() => navigate('/admin/announcements')}
                  >
                    Post Announcement
                  </Button>
                </Box>
              </Paper>
            </Grid>
          </Grid>
        </Grid>
      </Grid>
    </Box>
  );
}
