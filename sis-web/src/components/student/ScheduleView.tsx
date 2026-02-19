import { useState, useMemo } from 'react';
import {
  Box,
  Typography,
  Card,
  CardContent,
  Paper,
  Chip,
  Button,
  Dialog,
  DialogTitle,
  DialogContent,
  IconButton,
  Grid,
  Skeleton,
  Tooltip,
  useTheme,
  useMediaQuery,
  ToggleButton,
  ToggleButtonGroup,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Avatar,
  Divider,
} from '@mui/material';
import {
  Schedule,
  AccessTime,
  LocationOn,
  Person,
  School,
  ChevronLeft,
  ChevronRight,
  Today,
  CalendarViewWeek,
  Download,
  Close,
  Class,
} from '@mui/icons-material';
import { useMySchedule, type ScheduleItem } from '../../hooks/useStudentData';

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];




// Generate time slots between start and end
const generateTimeSlots = (start: string, end: string): string[] => {
  const slots = [];
  const [startHour] = start.split(':').map(Number);
  const [endHour] = end.split(':').map(Number);
  
  for (let hour = startHour; hour <= endHour; hour++) {
    slots.push(`${String(hour).padStart(2, '0')}:00`);
  }
  return slots;
};

// Subject Color Map
const getSubjectColor = (subject: string): string => {
  const colors: Record<string, string> = {
    'Mathematics': '#e3f2fd',
    'Physics': '#f3e5f5',
    'Chemistry': '#e8f5e9',
    'Biology': '#fff3e0',
    'English': '#fce4ec',
    'History': '#fff8e1',
    'Geography': '#e0f2f1',
    'Computer Science': '#f1f8e9',
    'Art': '#fbe9e7',
    'Music': '#efebe9',
    'Physical Education': '#e8eaf6',
  };
  return colors[subject] || '#f5f5f5';
};

// Weekly Schedule Grid Component
const WeeklySchedule = ({
  schedule,
  onClassClick,
}: {
  schedule: ScheduleItem[];
  onClassClick: (item: ScheduleItem) => void;
}) => {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('md'));
  const today = new Date().getDay();
  
  // Generate time slots
  const TIME_SLOTS = useMemo(() => {
    return generateTimeSlots('08:00', '17:00');
  }, []);

  // Group schedule by day
  const scheduleByDay = useMemo(() => {
    const grouped: Record<number, ScheduleItem[]> = {};
    DAYS.forEach((_, index) => {
      grouped[index] = schedule
        .filter((item) => item.dayOfWeek === index)
        .sort((a, b) => a.startTime.localeCompare(b.startTime));
    });
    return grouped;
  }, [schedule]);

  if (schedule.length === 0) {
    return (
      <Box sx={{ textAlign: 'center', py: 8 }}>
        <School sx={{ fontSize: 64, color: 'text.disabled', mb: 2 }} />
        <Typography color="text.secondary">No schedule available</Typography>
      </Box>
    );
  }

  // Mobile view - show only today
  if (isMobile) {
    const todaySchedule = scheduleByDay[today] || [];
    return (
      <Box>
        <Typography variant="h6" gutterBottom align="center" color="primary">
          {DAYS[today]} (Today)
        </Typography>
        {todaySchedule.length === 0 ? (
          <Paper sx={{ p: 4, textAlign: 'center' }}>
            <Typography color="text.secondary">No classes scheduled for today</Typography>
          </Paper>
        ) : (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            {todaySchedule.map((item) => (
              <ClassCard key={item.id} item={item} onClick={() => onClassClick(item)} isCurrentDay />
            ))}
          </Box>
        )}

        <Typography variant="subtitle2" sx={{ mt: 4, mb: 2 }}>
          Other Days
        </Typography>
        {DAYS.map((day, index) => {
          if (index === today) return null;
          const daySchedule = scheduleByDay[index] || [];
          if (daySchedule.length === 0) return null;
          return (
            <Paper key={day} sx={{ mb: 2, overflow: 'hidden' }}>
              <Box sx={{ bgcolor: 'primary.main', color: 'white', p: 1 }}>
                <Typography variant="subtitle2">{day}</Typography>
              </Box>
              <Box sx={{ p: 1 }}>
                {daySchedule.map((item) => (
                  <Typography key={item.id} variant="body2" sx={{ py: 0.5 }}>
                    {item.startTime.substring(0, 5)} - {item.subject}
                  </Typography>
                ))}
              </Box>
            </Paper>
          );
        })}
      </Box>
    );
  }

  // Desktop view - full week grid
  return (
    <TableContainer component={Paper} variant="outlined">
      <Table size="small">
        <TableHead>
          <TableRow>
            <TableCell sx={{ width: 80, fontWeight: 'bold' }}>Time</TableCell>
            {DAYS.slice(1, 6).map((day, index) => (
              <TableCell
                key={day}
                align="center"
                sx={{
                  fontWeight: 'bold',
                  bgcolor: index + 1 === today ? 'primary.50' : 'inherit',
                }}
              >
                {day}
              </TableCell>
            ))}
          </TableRow>
        </TableHead>
        <TableBody>
          {TIME_SLOTS.map((timeSlot) => (
            <TableRow key={timeSlot}>
              <TableCell sx={{ fontWeight: 'medium', color: 'text.secondary' }}>
                {timeSlot}
              </TableCell>
              {DAYS.slice(1, 6).map((day, dayIndex) => {
                const dayNum = dayIndex + 1;
                const classes = scheduleByDay[dayNum]?.filter(
                  (item) => item.startTime.substring(0, 5) === timeSlot
                );
                const isCurrentDay = dayNum === today;

                return (
                  <TableCell
                    key={`${day}-${timeSlot}`}
                    sx={{
                      height: 80,
                      p: 0.5,
                      bgcolor: isCurrentDay ? 'primary.50' : 'inherit',
                      border: isCurrentDay ? '2px solid' : '1px solid',
                      borderColor: isCurrentDay ? 'primary.main' : 'divider',
                    }}
                  >
                    {classes?.map((item) => (
                      <ClassCard
                        key={item.id}
                        item={item}
                        onClick={() => onClassClick(item)}
                        compact
                      />
                    ))}
                  </TableCell>
                );
              })}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableContainer>
  );
};

// Class Card Component
const ClassCard = ({
  item,
  onClick,
  compact = false,
  isCurrentDay = false,
}: {
  item: ScheduleItem;
  onClick: () => void;
  compact?: boolean;
  isCurrentDay?: boolean;
}) => {
  const now = new Date();
  const currentTime = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  const isCurrentClass =
    isCurrentDay &&
    currentTime >= item.startTime.substring(0, 5) &&
    currentTime < item.endTime.substring(0, 5);

  if (compact) {
    return (
      <Paper
        onClick={onClick}
        sx={{
          p: 0.5,
          mb: 0.5,
          cursor: 'pointer',
          bgcolor: getSubjectColor(item.subject),
          border: isCurrentClass ? '2px solid' : 'none',
          borderColor: 'success.main',
          '&:hover': { boxShadow: 1 },
        }}
      >
        <Typography variant="caption" fontWeight="bold" display="block" noWrap>
          {item.subject}
        </Typography>
        <Typography variant="caption" color="text.secondary" display="block" fontSize="0.65rem">
          {item.room}
        </Typography>
      </Paper>
    );
  }

  return (
    <Paper
      onClick={onClick}
      sx={{
        p: 2,
        cursor: 'pointer',
        borderLeft: 4,
        borderColor: isCurrentClass ? 'success.main' : 'primary.main',
        bgcolor: isCurrentClass ? 'success.50' : getSubjectColor(item.subject),
        '&:hover': { boxShadow: 2 },
        transition: 'all 0.2s',
      }}
    >
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <Box>
          <Typography variant="subtitle1" fontWeight="bold">
            {item.subject}
            {isCurrentClass && (
              <Chip
                size="small"
                color="success"
                label="Now"
                sx={{ ml: 1, height: 20 }}
              />
            )}
          </Typography>
          <Typography variant="body2" color="text.secondary">
            {item.startTime.substring(0, 5)} - {item.endTime.substring(0, 5)}
          </Typography>
        </Box>
        <Avatar sx={{ bgcolor: 'primary.main', width: 32, height: 32, fontSize: '0.875rem' }}>
          {item.subject.charAt(0)}
        </Avatar>
      </Box>
      <Box sx={{ mt: 2, display: 'flex', gap: 2, flexWrap: 'wrap' }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
          <Person fontSize="small" color="action" />
          <Typography variant="body2">{item.teacher}</Typography>
        </Box>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
          <LocationOn fontSize="small" color="action" />
          <Typography variant="body2">Room {item.room}</Typography>
        </Box>
      </Box>
    </Paper>
  );
};

// Class Detail Dialog
const ClassDetailDialog = ({
  open,
  item,
  onClose,
}: {
  open: boolean;
  item: ScheduleItem | null;
  onClose: () => void;
}) => {
  if (!item) return null;

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <Typography variant="h6">{item.subject}</Typography>
          <IconButton onClick={onClose}>
            <Close />
          </IconButton>
        </Box>
      </DialogTitle>
      <DialogContent>
        <Card variant="outlined" sx={{ bgcolor: getSubjectColor(item.subject), mb: 2 }}>
          <CardContent>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mb: 2 }}>
              <Avatar sx={{ bgcolor: 'primary.main', width: 56, height: 56 }}>
                <Class />
              </Avatar>
              <Box>
                <Typography variant="h6">{item.subject}</Typography>
                <Typography variant="body2" color="text.secondary">
                  {DAYS[item.dayOfWeek]}
                </Typography>
              </Box>
            </Box>
            <Divider sx={{ my: 2 }} />
            <Grid container spacing={2}>
              <Grid size={{ xs: 6 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <AccessTime color="primary" />
                  <Box>
                    <Typography variant="body2" color="text.secondary">Time</Typography>
                    <Typography variant="body1" fontWeight="medium">
                      {item.startTime.substring(0, 5)} - {item.endTime.substring(0, 5)}
                    </Typography>
                  </Box>
                </Box>
              </Grid>
              <Grid size={{ xs: 6 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <LocationOn color="primary" />
                  <Box>
                    <Typography variant="body2" color="text.secondary">Room</Typography>
                    <Typography variant="body1" fontWeight="medium">{item.room}</Typography>
                  </Box>
                </Box>
              </Grid>
              <Grid size={{ xs: 6 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <Person color="primary" />
                  <Box>
                    <Typography variant="body2" color="text.secondary">Teacher</Typography>
                    <Typography variant="body1" fontWeight="medium">{item.teacher}</Typography>
                  </Box>
                </Box>
              </Grid>
              <Grid size={{ xs: 6 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <School color="primary" />
                  <Box>
                    <Typography variant="body2" color="text.secondary">Class</Typography>
                    <Typography variant="body1" fontWeight="medium">{item.className}</Typography>
                  </Box>
                </Box>
              </Grid>
            </Grid>
          </CardContent>
        </Card>
      </DialogContent>
    </Dialog>
  );
};

// PDF Download (Simulated)
const downloadSchedulePDF = (schedule: ScheduleItem[]) => {
  // In a real app, this would generate a PDF using a library like jsPDF
  // For now, we'll create a printable HTML version
  const printWindow = window.open('', '_blank');
  if (!printWindow) return;

  const scheduleHTML = `
    <html>
      <head>
        <title>My Schedule</title>
        <style>
          body { font-family: Arial, sans-serif; padding: 20px; }
          table { width: 100%; border-collapse: collapse; margin-top: 20px; }
          th, td { border: 1px solid #ccc; padding: 10px; text-align: left; }
          th { background: #f5f5f5; }
          .header { text-align: center; margin-bottom: 30px; }
        </style>
      </head>
      <body>
        <div class="header">
          <h1>My Class Schedule</h1>
          <p>Generated on ${new Date().toLocaleDateString()}</p>
        </div>
        <table>
          <thead>
            <tr>
              <th>Day</th>
              <th>Time</th>
              <th>Subject</th>
              <th>Teacher</th>
              <th>Room</th>
            </tr>
          </thead>
          <tbody>
            ${schedule
              .sort((a, b) => a.dayOfWeek - b.dayOfWeek || a.startTime.localeCompare(b.startTime))
              .map(
                (item) => `
              <tr>
                <td>${DAYS[item.dayOfWeek]}</td>
                <td>${item.startTime.substring(0, 5)} - ${item.endTime.substring(0, 5)}</td>
                <td>${item.subject}</td>
                <td>${item.teacher}</td>
                <td>${item.room}</td>
              </tr>
            `
              )
              .join('')}
          </tbody>
        </table>
      </body>
    </html>
  `;

  printWindow.document.write(scheduleHTML);
  printWindow.document.close();
  printWindow.print();
};

// Main Component
export default function ScheduleView() {
  const [viewMode, setViewMode] = useState<'week' | 'day'>('week');
  const [selectedClass, setSelectedClass] = useState<ScheduleItem | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);

  const { data: schedule, isLoading } = useMySchedule();
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('md'));

  const today = new Date().getDay();
  
  // Generate time slots for the week view
  const TIME_SLOTS = useMemo(() => {
    return generateTimeSlots('08:00', '17:00');
  }, []);

  const handleClassClick = (item: ScheduleItem) => {
    setSelectedClass(item);
    setDetailOpen(true);
  };

  const stats = useMemo(() => {
    if (!schedule) return null;
    const subjects = new Set(schedule.map((s) => s.subject)).size;
    const hours = schedule.reduce((sum, s) => {
      const start = parseInt(s.startTime.substring(0, 2));
      const end = parseInt(s.endTime.substring(0, 2));
      return sum + (end - start);
    }, 0);
    return { subjects, hours, classes: schedule.length };
  }, [schedule]);

  return (
    <Box sx={{ p: { xs: 1, sm: 2, md: 3 } }}>
      <Typography variant="h4" gutterBottom sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
        <Schedule color="primary" />
        My Schedule
      </Typography>

      {isLoading ? (
        <Grid container spacing={2} sx={{ mb: 3 }}>
          {[1, 2, 3].map((i) => (
            <Grid size={{ xs: 4 }} key={i}>
              <Skeleton variant="rectangular" height={100} />
            </Grid>
          ))}
        </Grid>
      ) : stats ? (
        <Grid container spacing={2} sx={{ mb: 3 }}>
          <Grid size={{ xs: 4 }}>
            <Card>
              <CardContent sx={{ textAlign: 'center' }}>
                <School color="primary" sx={{ fontSize: 32, mb: 1 }} />
                <Typography variant="h5" fontWeight="bold">{stats.subjects}</Typography>
                <Typography variant="caption" color="text.secondary">Subjects</Typography>
              </CardContent>
            </Card>
          </Grid>
          <Grid size={{ xs: 4 }}>
            <Card>
              <CardContent sx={{ textAlign: 'center' }}>
                <Class color="primary" sx={{ fontSize: 32, mb: 1 }} />
                <Typography variant="h5" fontWeight="bold">{stats.classes}</Typography>
                <Typography variant="caption" color="text.secondary">Classes/Week</Typography>
              </CardContent>
            </Card>
          </Grid>
          <Grid size={{ xs: 4 }}>
            <Card>
              <CardContent sx={{ textAlign: 'center' }}>
                <AccessTime color="primary" sx={{ fontSize: 32, mb: 1 }} />
                <Typography variant="h5" fontWeight="bold">{stats.hours}</Typography>
                <Typography variant="caption" color="text.secondary">Hours/Week</Typography>
              </CardContent>
            </Card>
          </Grid>
        </Grid>
      ) : null}

      <Card>
        <CardContent>
          <Box
            sx={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              mb: 3,
              flexWrap: 'wrap',
              gap: 2,
            }}
          >
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <ToggleButtonGroup
                value={viewMode}
                exclusive
                onChange={(_, v) => v && setViewMode(v)}
                size="small"
              >
                <ToggleButton value="week">
                  <CalendarViewWeek fontSize="small" sx={{ mr: 0.5 }} />
                  Week
                </ToggleButton>
                <ToggleButton value="day">
                  <Today fontSize="small" sx={{ mr: 0.5 }} />
                  Today
                </ToggleButton>
              </ToggleButtonGroup>
            </Box>
            <Button
              variant="outlined"
              startIcon={<Download />}
              onClick={() => schedule && downloadSchedulePDF(schedule)}
              disabled={!schedule}
            >
              Download PDF
            </Button>
          </Box>

          {isLoading ? (
            <Skeleton variant="rectangular" height={400} />
          ) : (
            <WeeklySchedule schedule={schedule || []} onClassClick={handleClassClick} />
          )}
        </CardContent>
      </Card>

      <ClassDetailDialog
        open={detailOpen}
        item={selectedClass}
        onClose={() => setDetailOpen(false)}
      />
    </Box>
  );
}
