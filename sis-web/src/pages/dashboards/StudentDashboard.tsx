import { useState, useEffect, useMemo } from 'react';
import {
  Box,
  Typography,
  Grid,
  Card,
  CardContent,
  Chip,
  LinearProgress,
  Avatar,
  IconButton,
  Button,
  Paper,
  Skeleton,
  Divider,
  Tooltip,
  useTheme,
  useMediaQuery,
} from '@mui/material';
import {
  CalendarMonth,
  Assignment as AssignmentIcon,
  AccessTime,
  TrendingUp,
  School,
  EmojiEvents,
  Notifications,
  CheckCircle,
  Warning,
  Error,
  NavigateNext,
  Timer,
} from '@mui/icons-material';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '../../stores/authStore';
import {
  useProgressData,
  useMyAssignments,
  useMySchedule,
  useMyGrades,
  useAnnouncements,
  useAchievements,
  type Assignment,
  type ScheduleItem,
} from '../../hooks/useStudentData';

// Local type alias for Assignment to avoid conflicts
type AssignmentType = Assignment;

// Motivational quotes
const MOTIVATIONAL_QUOTES = [
  { text: "Education is the passport to the future.", author: "Malcolm X" },
  { text: "The beautiful thing about learning is that no one can take it away from you.", author: "B.B. King" },
  { text: "Success is the sum of small efforts, repeated day in and day out.", author: "Robert Collier" },
  { text: "Don't watch the clock; do what it does. Keep going.", author: "Sam Levenson" },
  { text: "The expert in anything was once a beginner.", author: "Helen Hayes" },
  { text: "Your future is created by what you do today, not tomorrow.", author: "Robert Kiyosaki" },
];

// Simple Circular Progress Component
const CircularProgress = ({ 
  value, 
  max = 100, 
  size = 120, 
  strokeWidth = 10, 
  color = '#4caf50',
  label 
}: { 
  value: number; 
  max?: number; 
  size?: number; 
  strokeWidth?: number; 
  color?: string;
  label?: string;
}) => {
  const percentage = Math.min((value / max) * 100, 100);
  const radius = (size - strokeWidth) / 2;
  const circumference = radius * 2 * Math.PI;
  const offset = circumference - (percentage / 100) * circumference;

  return (
    <Box sx={{ position: 'relative', display: 'inline-flex', flexDirection: 'column', alignItems: 'center' }}>
      <svg width={size} height={size}>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="#e0e0e0"
          strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          style={{ transition: 'stroke-dashoffset 0.5s ease-in-out', transform: 'rotate(-90deg)', transformOrigin: '50% 50%' }}
        />
      </svg>
      <Box
        sx={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexDirection: 'column',
        }}
      >
        <Typography variant="h5" fontWeight="bold" color={color}>
          {value.toFixed(2)}
        </Typography>
        {label && (
          <Typography variant="caption" color="text.secondary">
            {label}
          </Typography>
        )}
      </Box>
    </Box>
  );
};

// Countdown Timer Component
const CountdownTimer = ({ targetDate }: { targetDate: string }) => {
  const [timeLeft, setTimeLeft] = useState({ hours: 0, minutes: 0, seconds: 0 });

  useEffect(() => {
    const calculateTimeLeft = () => {
      const difference = new Date(targetDate).getTime() - new Date().getTime();
      
      if (difference > 0) {
        return {
          hours: Math.floor(difference / (1000 * 60 * 60)),
          minutes: Math.floor((difference / 1000 / 60) % 60),
          seconds: Math.floor((difference / 1000) % 60),
        };
      }
      return { hours: 0, minutes: 0, seconds: 0 };
    };

    setTimeLeft(calculateTimeLeft());
    const timer = setInterval(() => setTimeLeft(calculateTimeLeft()), 1000);
    return () => clearInterval(timer);
  }, [targetDate]);

  const isUrgent = timeLeft.hours < 24;

  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, color: isUrgent ? 'error.main' : 'text.secondary' }}>
      <Timer fontSize="small" />
      <Typography variant="caption" fontWeight={isUrgent ? 'bold' : 'normal'}>
        {timeLeft.hours}h {timeLeft.minutes}m {timeLeft.seconds}s
      </Typography>
    </Box>
  );
};

// Welcome Section Component
const WelcomeSection = () => {
  const { user } = useAuthStore();
  const [quote] = useState(() => MOTIVATIONAL_QUOTES[Math.floor(Math.random() * MOTIVATIONAL_QUOTES.length)]);

  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good morning';
    if (hour < 17) return 'Good afternoon';
    return 'Good evening';
  };

  return (
    <Card sx={{ mb: 3, background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)', color: 'white' }}>
      <CardContent>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 2 }}>
          <Box>
            <Typography variant="h4" fontWeight="bold" gutterBottom>
              {getGreeting()}, {user?.name?.split(' ')[0] || 'Student'}! 👋
            </Typography>
            <Typography variant="body1" sx={{ opacity: 0.9, maxWidth: 600 }}>
              &ldquo;{quote.text}&rdquo;
            </Typography>
            <Typography variant="caption" sx={{ opacity: 0.7, mt: 1, display: 'block' }}>
              — {quote.author}
            </Typography>
          </Box>
          <Avatar
            sx={{ width: 64, height: 64, bgcolor: 'rgba(255,255,255,0.2)', fontSize: '1.5rem' }}
          >
            {user?.name?.charAt(0) || 'S'}
          </Avatar>
        </Box>
      </CardContent>
    </Card>
  );
};

// Progress Card Component
const ProgressCard = () => {
  const { data: progress, isLoading } = useProgressData();

  if (isLoading) {
    return (
      <Card>
        <CardContent>
          <Skeleton variant="text" width="60%" height={32} />
          <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
            <Skeleton variant="circular" width={120} height={120} />
          </Box>
          <Skeleton variant="text" />
          <Skeleton variant="text" width="80%" />
        </CardContent>
      </Card>
    );
  }

  if (!progress) return null;

  const gpaPercentage = (progress.currentGPA / progress.maxGPA) * 100;
  let gpaColor = '#4caf50';
  if (gpaPercentage < 60) gpaColor = '#f44336';
  else if (gpaPercentage < 80) gpaColor = '#ff9800';

  return (
    <Card>
      <CardContent>
        <Typography variant="h6" gutterBottom sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <TrendingUp color="primary" />
          Academic Progress
        </Typography>
        
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 2 }}>
          <CircularProgress 
            value={progress.currentGPA} 
            max={progress.maxGPA} 
            color={gpaColor}
            label="GPA"
          />
        </Box>

        <Box sx={{ mt: 2 }}>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
            <Typography variant="body2" color="text.secondary">Semester Progress</Typography>
            <Typography variant="body2" fontWeight="bold">{progress.semesterProgress}%</Typography>
          </Box>
          <LinearProgress 
            variant="determinate" 
            value={progress.semesterProgress} 
            sx={{ height: 8, borderRadius: 4 }}
          />
        </Box>

        <Box sx={{ mt: 2, display: 'flex', gap: 2 }}>
          <Box sx={{ flex: 1, textAlign: 'center', p: 1, bgcolor: 'background.default', borderRadius: 1 }}>
            <Typography variant="h6" color="primary">{progress.completedCredits}</Typography>
            <Typography variant="caption" color="text.secondary">Credits</Typography>
          </Box>
          <Box sx={{ flex: 1, textAlign: 'center', p: 1, bgcolor: 'background.default', borderRadius: 1 }}>
            <Typography variant="h6" color={progress.overallTrend === 'up' ? 'success.main' : 'warning.main'}>
              {progress.overallTrend === 'up' ? '↑' : progress.overallTrend === 'down' ? '↓' : '→'}
            </Typography>
            <Typography variant="caption" color="text.secondary">Trend</Typography>
          </Box>
        </Box>
      </CardContent>
    </Card>
  );
};

// Today's Schedule Widget
const TodayScheduleWidget = () => {
  const { data: schedule, isLoading } = useMySchedule();
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('sm'));

  const todaySchedule = useMemo(() => {
    if (!schedule) return [];
    const today = new Date().getDay();
    return schedule
      .filter((item) => item.dayOfWeek === today)
      .sort((a, b) => a.startTime.localeCompare(b.startTime));
  }, [schedule]);

  const currentClassIndex = useMemo(() => {
    const now = new Date();
    const currentTime = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    
    return todaySchedule.findIndex((item) => {
      return currentTime >= item.startTime && currentTime < item.endTime;
    });
  }, [todaySchedule]);

  if (isLoading) {
    return (
      <Card>
        <CardContent>
          <Skeleton variant="text" width="60%" height={32} />
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} variant="rectangular" height={60} sx={{ my: 1 }} />
          ))}
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardContent>
        <Typography variant="h6" gutterBottom sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <CalendarMonth color="primary" />
          Today&apos;s Schedule
        </Typography>

        {todaySchedule.length === 0 ? (
          <Box sx={{ py: 4, textAlign: 'center' }}>
            <School sx={{ fontSize: 48, color: 'text.disabled', mb: 1 }} />
            <Typography color="text.secondary">No classes scheduled for today</Typography>
          </Box>
        ) : (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            {todaySchedule.slice(0, isMobile ? 3 : 4).map((item, index) => (
              <Paper
                key={item.id}
                variant="outlined"
                sx={{
                  p: 2,
                  borderLeft: 4,
                  borderColor: index === currentClassIndex ? 'success.main' : 'primary.main',
                  bgcolor: index === currentClassIndex ? 'success.50' : 'background.paper',
                }}
              >
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                  <Box>
                    <Typography variant="subtitle2" fontWeight="bold">
                      {item.subject}
                      {index === currentClassIndex && (
                        <Chip 
                          size="small" 
                          color="success" 
                          label="Current" 
                          sx={{ ml: 1, height: 20 }}
                        />
                      )}
                    </Typography>
                    <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                      {item.startTime} - {item.endTime}
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      Room {item.room} • {item.teacher}
                    </Typography>
                  </Box>
                </Box>
              </Paper>
            ))}
          </Box>
        )}
      </CardContent>
    </Card>
  );
};

// Due Assignments Widget
const DueAssignmentsWidget = () => {
  const { data: assignments, isLoading } = useMyAssignments();
  const navigate = useNavigate();
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('sm'));

  const pendingAssignments = useMemo(() => {
    if (!assignments) return [];
    return assignments
      .filter((a) => a.status === 'pending')
      .sort((a, b) => new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime())
      .slice(0, isMobile ? 3 : 5);
  }, [assignments, isMobile]);

  const getStatusIcon = (dueDate: string) => {
    const hoursUntil = (new Date(dueDate).getTime() - new Date().getTime()) / (1000 * 60 * 60);
    if (hoursUntil < 0) return <Error color="error" />;
    if (hoursUntil < 24) return <Warning color="warning" />;
    return <AccessTime color="action" />;
  };

  if (isLoading) {
    return (
      <Card>
        <CardContent>
          <Skeleton variant="text" width="60%" height={32} />
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} variant="rectangular" height={80} sx={{ my: 1 }} />
          ))}
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardContent>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
          <Typography variant="h6" sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <AssignmentIcon color="primary" />
            Due Assignments
          </Typography>
          <Button size="small" onClick={() => navigate('/student/assignments')} endIcon={<NavigateNext />}>
            View All
          </Button>
        </Box>

        {pendingAssignments.length === 0 ? (
          <Box sx={{ py: 4, textAlign: 'center' }}>
            <CheckCircle sx={{ fontSize: 48, color: 'success.main', mb: 1 }} />
            <Typography color="text.secondary">All caught up! No pending assignments.</Typography>
          </Box>
        ) : (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            {pendingAssignments.map((assignment) => (
              <Paper
                key={assignment.id}
                variant="outlined"
                sx={{ p: 2, cursor: 'pointer', '&:hover': { bgcolor: 'action.hover' } }}
                onClick={() => navigate('/student/assignments')}
              >
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                  <Box sx={{ flex: 1 }}>
                    <Typography variant="subtitle2" fontWeight="bold" noWrap>
                      {assignment.title}
                    </Typography>
                    <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                      {assignment.subject}
                    </Typography>
                    <CountdownTimer targetDate={assignment.dueDate} />
                  </Box>
                  <Tooltip title="Due soon">
                    <IconButton size="small">
                      {getStatusIcon(assignment.dueDate)}
                    </IconButton>
                  </Tooltip>
                </Box>
              </Paper>
            ))}
          </Box>
        )}
      </CardContent>
    </Card>
  );
};

// Upcoming Exams Widget
const UpcomingExamsWidget = () => {
  const { data: assignments, isLoading } = useMyAssignments();

  const upcomingExams = useMemo(() => {
    if (!assignments) return [];
    return assignments
      .filter((a) => a.type === 'exam' && new Date(a.dueDate) > new Date())
      .sort((a, b) => new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime())
      .slice(0, 3);
  }, [assignments]);

  if (isLoading) {
    return (
      <Card>
        <CardContent>
          <Skeleton variant="text" width="60%" height={32} />
          {[1, 2].map((i) => (
            <Skeleton key={i} variant="rectangular" height={60} sx={{ my: 1 }} />
          ))}
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardContent>
        <Typography variant="h6" gutterBottom sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <School color="primary" />
          Upcoming Exams
        </Typography>

        {upcomingExams.length === 0 ? (
          <Box sx={{ py: 3, textAlign: 'center' }}>
            <Typography color="text.secondary" variant="body2">No upcoming exams scheduled</Typography>
          </Box>
        ) : (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            {upcomingExams.map((exam) => (
              <Paper key={exam.id} variant="outlined" sx={{ p: 2 }}>
                <Typography variant="subtitle2" fontWeight="bold">
                  {exam.title}
                </Typography>
                <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                  {exam.subject}
                </Typography>
                <Typography variant="caption" color="primary">
                  {new Date(exam.dueDate).toLocaleDateString('en-US', { 
                    weekday: 'short', 
                    month: 'short', 
                    day: 'numeric' 
                  })}
                </Typography>
              </Paper>
            ))}
          </Box>
        )}
      </CardContent>
    </Card>
  );
};

// Recent Grades Widget
const RecentGradesWidget = () => {
  const { data: grades, isLoading } = useMyGrades();
  const navigate = useNavigate();

  const recentGrades = useMemo(() => {
    if (!grades) return [];
    const allGrades = grades.flatMap((g) => g.grades);
    return allGrades
      .sort((a, b) => new Date(b.gradedAt).getTime() - new Date(a.gradedAt).getTime())
      .slice(0, 4);
  }, [grades]);

  const getGradeColor = (percentage: number) => {
    if (percentage >= 90) return 'success';
    if (percentage >= 70) return 'warning';
    return 'error';
  };

  if (isLoading) {
    return (
      <Card>
        <CardContent>
          <Skeleton variant="text" width="60%" height={32} />
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} variant="rectangular" height={60} sx={{ my: 1 }} />
          ))}
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardContent>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
          <Typography variant="h6" sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <TrendingUp color="primary" />
            Recent Grades
          </Typography>
          <Button size="small" onClick={() => navigate('/student/grades')} endIcon={<NavigateNext />}>
            View All
          </Button>
        </Box>

        {recentGrades.length === 0 ? (
          <Box sx={{ py: 4, textAlign: 'center' }}>
            <Typography color="text.secondary">No grades available yet</Typography>
          </Box>
        ) : (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            {recentGrades.map((grade) => (
              <Paper
                key={grade.id}
                variant="outlined"
                sx={{ p: 2, cursor: 'pointer', '&:hover': { bgcolor: 'action.hover' } }}
                onClick={() => navigate('/student/grades')}
              >
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Box>
                    <Typography variant="subtitle2" fontWeight="bold">
                      {grade.assignmentTitle}
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      {grade.subject}
                    </Typography>
                  </Box>
                  <Chip
                    label={`${grade.letterGrade} (${grade.score}/${grade.maxScore})`}
                    color={getGradeColor(grade.percentage) as 'success' | 'warning' | 'error'}
                    size="small"
                  />
                </Box>
              </Paper>
            ))}
          </Box>
        )}
      </CardContent>
    </Card>
  );
};

// Achievements Widget
const AchievementsWidget = () => {
  const { data: achievements, isLoading } = useAchievements();

  const totalPoints = useMemo(() => {
    return achievements?.reduce((sum, a) => sum + a.points, 0) || 0;
  }, [achievements]);

  if (isLoading) {
    return (
      <Card>
        <CardContent>
          <Skeleton variant="text" width="60%" height={32} />
          <Skeleton variant="rectangular" height={80} />
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardContent>
        <Typography variant="h6" gutterBottom sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <EmojiEvents color="primary" />
          Achievements
        </Typography>

        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mb: 2 }}>
          <Avatar sx={{ bgcolor: 'warning.main', width: 56, height: 56 }}>
            <EmojiEvents />
          </Avatar>
          <Box>
            <Typography variant="h4" fontWeight="bold">{totalPoints}</Typography>
            <Typography variant="caption" color="text.secondary">Merit Points</Typography>
          </Box>
        </Box>

        <Divider sx={{ my: 1 }} />

        <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
          {achievements?.slice(0, 3).map((achievement) => (
            <Tooltip key={achievement.id} title={achievement.description}>
              <Chip
                icon={<span>{achievement.icon}</span>}
                label={achievement.title}
                size="small"
                variant="outlined"
              />
            </Tooltip>
          ))}
          {(achievements?.length || 0) > 3 && (
            <Chip
              label={`+${(achievements?.length || 0) - 3} more`}
              size="small"
              color="primary"
            />
          )}
        </Box>
      </CardContent>
    </Card>
  );
};

// Announcements Ticker
const AnnouncementsTicker = () => {
  const { data: announcements, isLoading } = useAnnouncements();
  const [currentIndex, setCurrentIndex] = useState(0);

  useEffect(() => {
    if (!announcements || announcements.length === 0) return;
    const interval = setInterval(() => {
      setCurrentIndex((prev) => (prev + 1) % announcements.length);
    }, 5000);
    return () => clearInterval(interval);
  }, [announcements]);

  if (isLoading) return <Skeleton variant="rectangular" height={48} />;
  if (!announcements || announcements.length === 0) return null;

  const current = announcements[currentIndex];
  const priorityColors: Record<string, string> = {
    urgent: '#f44336',
    high: '#ff9800',
    normal: '#2196f3',
    low: '#9e9e9e',
  };

  return (
    <Paper
      sx={{
        p: 2,
        mb: 3,
        display: 'flex',
        alignItems: 'center',
        gap: 2,
        borderLeft: 4,
        borderColor: priorityColors[current.priority] || 'primary.main',
      }}
    >
      <Notifications color="primary" />
      <Box sx={{ flex: 1, overflow: 'hidden' }}>
        <Typography variant="subtitle2" fontWeight="bold" noWrap>
          {current.title}
        </Typography>
        <Typography variant="caption" color="text.secondary" noWrap sx={{ display: 'block' }}>
          {current.content}
        </Typography>
      </Box>
      <Chip
        label={current.priority.toUpperCase()}
        size="small"
        sx={{
          bgcolor: priorityColors[current.priority],
          color: 'white',
          fontSize: '0.65rem',
        }}
      />
    </Paper>
  );
};

// Main Dashboard Component
export default function StudentDashboard() {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('md'));

  return (
    <Box sx={{ p: { xs: 1, sm: 2, md: 3 } }}>
      <WelcomeSection />
      <AnnouncementsTicker />

      <Grid container spacing={3}>
        {/* Left Column */}
        <Grid size={{ xs: 12, lg: 8 }}>
          <Grid container spacing={2}>
            <Grid size={{ xs: 12, sm: 6 }}>
              <ProgressCard />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <AchievementsWidget />
            </Grid>
            <Grid size={{ xs: 12 }}>
              <TodayScheduleWidget />
            </Grid>
            <Grid size={{ xs: 12 }}>
              <DueAssignmentsWidget />
            </Grid>
          </Grid>
        </Grid>

        {/* Right Column */}
        <Grid size={{ xs: 12, lg: 4 }}>
          <Grid container spacing={2}>
            <Grid size={{ xs: 12, sm: 6, lg: 12 }}>
              <UpcomingExamsWidget />
            </Grid>
            <Grid size={{ xs: 12, sm: 6, lg: 12 }}>
              <RecentGradesWidget />
            </Grid>
          </Grid>
        </Grid>
      </Grid>
    </Box>
  );
}
