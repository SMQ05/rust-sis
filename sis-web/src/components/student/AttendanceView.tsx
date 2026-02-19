import { useState, useMemo } from 'react';
import {
  Box,
  Typography,
  Card,
  CardContent,
  Grid,
  Paper,
  Chip,
  Button,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  IconButton,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Skeleton,
  Tooltip,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  useTheme,
  useMediaQuery,
  ToggleButton,
  ToggleButtonGroup,
} from '@mui/material';
import {
  CalendarMonth,
  CheckCircle,
  Cancel,
  Warning,
  Info,
  Close,
  RequestPage,
  TrendingUp,
  Schedule,
  ChevronLeft,
  ChevronRight,
  Today,
} from '@mui/icons-material';
import {
  useMyAttendance,
  useAttendanceStats,
  useRequestAttendanceCorrection,
  type AttendanceRecord,
} from '../../hooks/useStudentData';

// Status Config
const STATUS_CONFIG = {
  present: { color: 'success', icon: CheckCircle, label: 'Present', bgColor: '#e8f5e9' },
  absent: { color: 'error', icon: Cancel, label: 'Absent', bgColor: '#ffebee' },
  late: { color: 'warning', icon: Schedule, label: 'Late', bgColor: '#fff3e0' },
  excused: { color: 'info', icon: Info, label: 'Excused', bgColor: '#e3f2fd' },
};

// Calendar Day Component
const CalendarDay = ({
  date,
  records,
  isCurrentMonth,
  isToday,
  onClick,
}: {
  date: Date;
  records: AttendanceRecord[];
  isCurrentMonth: boolean;
  isToday: boolean;
  onClick: () => void;
}) => {
  const dayRecords = records.filter(
    (r) => new Date(r.date).toDateString() === date.toDateString()
  );

  const primaryStatus = dayRecords[0]?.status || null;
  const statusConfig = primaryStatus ? STATUS_CONFIG[primaryStatus] : null;

  return (
    <Paper
      onClick={onClick}
      sx={{
        aspectRatio: '1',
        p: 0.5,
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        cursor: dayRecords.length > 0 ? 'pointer' : 'default',
        opacity: isCurrentMonth ? 1 : 0.3,
        border: isToday ? '2px solid' : '1px solid',
        borderColor: isToday ? 'primary.main' : 'divider',
        bgcolor: statusConfig ? statusConfig.bgColor : 'background.paper',
        '&:hover': dayRecords.length > 0 ? { boxShadow: 1 } : {},
        transition: 'all 0.2s',
      }}
    >
      <Typography
        variant="caption"
        fontWeight={isToday ? 'bold' : 'normal'}
        color={isToday ? 'primary.main' : 'text.primary'}
      >
        {date.getDate()}
      </Typography>
      {dayRecords.length > 0 && statusConfig && (
        <Box sx={{ display: 'flex', justifyContent: 'center' }}>
          <Tooltip title={`${statusConfig.label}${dayRecords.length > 1 ? ` (${dayRecords.length} records)` : ''}`}>
            <statusConfig.icon
              fontSize="small"
              color={statusConfig.color as 'success' | 'error' | 'warning' | 'info'}
            />
          </Tooltip>
        </Box>
      )}
    </Paper>
  );
};

// Monthly Calendar Component
const AttendanceCalendar = ({
  year,
  month,
  records,
  onDayClick,
}: {
  year: number;
  month: number;
  records: AttendanceRecord[];
  onDayClick: (date: Date) => void;
}) => {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('sm'));

  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const firstDayOfMonth = new Date(year, month, 1).getDay();

  const calendarDays = useMemo(() => {
    const days = [];
    // Previous month days
    const prevMonthDays = new Date(year, month, 0).getDate();
    for (let i = firstDayOfMonth - 1; i >= 0; i--) {
      days.push({
        date: new Date(year, month - 1, prevMonthDays - i),
        isCurrentMonth: false,
      });
    }
    // Current month days
    for (let i = 1; i <= daysInMonth; i++) {
      days.push({
        date: new Date(year, month, i),
        isCurrentMonth: true,
      });
    }
    // Next month days
    const remainingCells = 42 - days.length; // 6 rows x 7 days
    for (let i = 1; i <= remainingCells; i++) {
      days.push({
        date: new Date(year, month + 1, i),
        isCurrentMonth: false,
      });
    }
    return days;
  }, [year, month, firstDayOfMonth, daysInMonth]);

  const weekDays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const today = new Date();

  return (
    <Box>
      <Grid container spacing={0.5}>
        {weekDays.map((day) => (
          <Grid size={{ xs: Math.floor(12/7) }} key={day}>
            <Typography
              variant="caption"
              align="center"
              display="block"
              fontWeight="bold"
              color="text.secondary"
              sx={{ py: 1 }}
            >
              {isMobile ? day[0] : day}
            </Typography>
          </Grid>
        ))}
        {calendarDays.map((day, index) => (
          <Grid size={{ xs: Math.floor(12/7) }} key={index}>
            <CalendarDay
              date={day.date}
              records={records}
              isCurrentMonth={day.isCurrentMonth}
              isToday={day.date.toDateString() === today.toDateString()}
              onClick={() => day.isCurrentMonth && onDayClick(day.date)}
            />
          </Grid>
        ))}
      </Grid>
    </Box>
  );
};

// Day Detail Dialog
const DayDetailDialog = ({
  open,
  date,
  records,
  onClose,
  onRequestCorrection,
}: {
  open: boolean;
  date: Date | null;
  records: AttendanceRecord[];
  onClose: () => void;
  onRequestCorrection: (record: AttendanceRecord) => void;
}) => {
  if (!date) return null;

  const dayRecords = records.filter(
    (r) => new Date(r.date).toDateString() === date.toDateString()
  );

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <Typography variant="h6">
            {date.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}
          </Typography>
          <IconButton onClick={onClose}>
            <Close />
          </IconButton>
        </Box>
      </DialogTitle>
      <DialogContent>
        {dayRecords.length === 0 ? (
          <Typography color="text.secondary">No attendance records for this day.</Typography>
        ) : (
          <Box>
            {dayRecords.map((record) => {
              const StatusIcon = STATUS_CONFIG[record.status].icon;
              return (
                <Card key={record.id} variant="outlined" sx={{ mb: 2 }}>
                  <CardContent>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
                      <Chip
                        icon={<StatusIcon />}
                        label={STATUS_CONFIG[record.status].label}
                        color={STATUS_CONFIG[record.status].color as 'success' | 'error' | 'warning' | 'info'}
                      />
                      {record.period && (
                        <Typography variant="caption" color="text.secondary">
                          Period {record.period}
                        </Typography>
                      )}
                    </Box>
                    {record.subject && (
                      <Typography variant="body2" gutterBottom>
                        <strong>Subject:</strong> {record.subject}
                      </Typography>
                    )}
                    {record.notes && (
                      <Typography variant="body2" gutterBottom>
                        <strong>Notes:</strong> {record.notes}
                      </Typography>
                    )}
                    <Typography variant="caption" color="text.secondary" display="block">
                      Recorded by: {record.recordedBy}
                    </Typography>
                    {(record.status === 'absent' || record.status === 'late') && (
                      <Button
                        size="small"
                        startIcon={<RequestPage />}
                        sx={{ mt: 1 }}
                        onClick={() => onRequestCorrection(record)}
                      >
                        Request Correction
                      </Button>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </Box>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Close</Button>
      </DialogActions>
    </Dialog>
  );
};

// Correction Request Dialog
const CorrectionRequestDialog = ({
  open,
  record,
  onClose,
}: {
  open: boolean;
  record: AttendanceRecord | null;
  onClose: () => void;
}) => {
  const [reason, setReason] = useState('');
  const [correctionType, setCorrectionType] = useState<'present' | 'late' | 'excused'>('present');
  const requestMutation = useRequestAttendanceCorrection();

  const handleSubmit = async () => {
    if (!record) return;

    try {
      await requestMutation.mutateAsync({
        attendanceId: record.id,
        reason,
        correctionType,
      });
      onClose();
      setReason('');
      setCorrectionType('present');
    } catch (error) {
      console.error('Correction request failed:', error);
    }
  };

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle>Request Attendance Correction</DialogTitle>
      <DialogContent>
        <Typography variant="body2" color="text.secondary" gutterBottom>
          Current Status: {record && STATUS_CONFIG[record.status].label} on{' '}
          {record && new Date(record.date).toLocaleDateString()}
        </Typography>

        <FormControl fullWidth sx={{ mt: 2 }}>
          <InputLabel>Requested Status</InputLabel>
          <Select
            value={correctionType}
            onChange={(e) => setCorrectionType(e.target.value as 'present' | 'late' | 'excused')}
            label="Requested Status"
          >
            <MenuItem value="present">Present</MenuItem>
            <MenuItem value="late">Late</MenuItem>
            <MenuItem value="excused">Excused</MenuItem>
          </Select>
        </FormControl>

        <TextField
          fullWidth
          multiline
          rows={4}
          label="Reason for Correction"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder="Please explain why this correction is needed..."
          sx={{ mt: 2 }}
          required
        />
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        <Button
          variant="contained"
          onClick={handleSubmit}
          disabled={!reason.trim() || requestMutation.isPending}
        >
          {requestMutation.isPending ? 'Submitting...' : 'Submit Request'}
        </Button>
      </DialogActions>
    </Dialog>
  );
};

// Statistics Card Component
const StatCard = ({
  title,
  value,
  total,
  color,
  icon: Icon,
}: {
  title: string;
  value: number;
  total: number;
  color: string;
  icon: typeof CheckCircle;
}) => (
  <Card>
    <CardContent sx={{ textAlign: 'center' }}>
      <Icon sx={{ fontSize: 40, color, mb: 1 }} />
      <Typography variant="h4" fontWeight="bold">
        {value}
      </Typography>
      <Typography variant="body2" color="text.secondary">
        {title}
      </Typography>
      {total > 0 && (
        <Typography variant="caption" color="text.secondary" display="block">
          ({((value / total) * 100).toFixed(1)}%)
        </Typography>
      )}
    </CardContent>
  </Card>
);

// Main Component
export default function AttendanceView() {
  const [currentDate, setCurrentDate] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const [correctionOpen, setCorrectionOpen] = useState(false);
  const [selectedRecord, setSelectedRecord] = useState<AttendanceRecord | null>(null);
  const [viewMode, setViewMode] = useState<'calendar' | 'list'>('calendar');

  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();

  const { data: attendance, isLoading: attendanceLoading } = useMyAttendance(
    `${year}-${String(month + 1).padStart(2, '0')}`
  );
  const { data: stats, isLoading: statsLoading } = useAttendanceStats();

  const handlePrevMonth = () => {
    setCurrentDate(new Date(year, month - 1, 1));
  };

  const handleNextMonth = () => {
    setCurrentDate(new Date(year, month + 1, 1));
  };

  const handleDayClick = (date: Date) => {
    setSelectedDate(date);
    setDetailOpen(true);
  };

  const handleRequestCorrection = (record: AttendanceRecord) => {
    setSelectedRecord(record);
    setDetailOpen(false);
    setCorrectionOpen(true);
  };

  const isLoading = attendanceLoading || statsLoading;

  const monthName = currentDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });

  return (
    <Box sx={{ p: { xs: 1, sm: 2, md: 3 } }}>
      <Typography variant="h4" gutterBottom sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
        <CalendarMonth color="primary" />
        My Attendance
      </Typography>

      {isLoading ? (
        <Grid container spacing={2}>
          {[1, 2, 3, 4].map((i) => (
            <Grid size={{ xs: 6, sm: 3 }} key={i}>
              <Skeleton variant="rectangular" height={120} />
            </Grid>
          ))}
        </Grid>
      ) : stats ? (
        <Grid container spacing={2} sx={{ mb: 3 }}>
          <Grid size={{ xs: 6, sm: 3 }}>
            <StatCard
              title="Present"
              value={stats.presentCount}
              total={stats.totalDays}
              color="#4caf50"
              icon={CheckCircle}
            />
          </Grid>
          <Grid size={{ xs: 6, sm: 3 }}>
            <StatCard
              title="Absent"
              value={stats.absentCount}
              total={stats.totalDays}
              color="#f44336"
              icon={Cancel}
            />
          </Grid>
          <Grid size={{ xs: 6, sm: 3 }}>
            <StatCard
              title="Late"
              value={stats.lateCount}
              total={stats.totalDays}
              color="#ff9800"
              icon={Schedule}
            />
          </Grid>
          <Grid size={{ xs: 6, sm: 3 }}>
            <Card>
              <CardContent sx={{ textAlign: 'center' }}>
                <TrendingUp sx={{ fontSize: 40, color: 'primary.main', mb: 1 }} />
                <Typography variant="h4" fontWeight="bold" color="primary">
                  {stats.presentPercentage.toFixed(1)}%
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  Attendance Rate
                </Typography>
              </CardContent>
            </Card>
          </Grid>
        </Grid>
      ) : null}

      <Card>
        <CardContent>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <IconButton onClick={handlePrevMonth}>
                <ChevronLeft />
              </IconButton>
              <Typography variant="h6" fontWeight="bold">
                {monthName}
              </Typography>
              <IconButton onClick={handleNextMonth}>
                <ChevronRight />
              </IconButton>
            </Box>
            <ToggleButtonGroup
              value={viewMode}
              exclusive
              onChange={(_, v) => v && setViewMode(v)}
              size="small"
            >
              <ToggleButton value="calendar">
                <CalendarMonth fontSize="small" />
              </ToggleButton>
              <ToggleButton value="list">
                <Today fontSize="small" />
              </ToggleButton>
            </ToggleButtonGroup>
          </Box>

          {isLoading ? (
            <Skeleton variant="rectangular" height={400} />
          ) : viewMode === 'calendar' ? (
            <AttendanceCalendar
              year={year}
              month={month}
              records={attendance || []}
              onDayClick={handleDayClick}
            />
          ) : (
            <TableContainer>
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell>Date</TableCell>
                    <TableCell>Status</TableCell>
                    <TableCell>Subject</TableCell>
                    <TableCell>Notes</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {attendance?.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={4} align="center">
                        <Typography color="text.secondary" sx={{ py: 4 }}>
                          No attendance records for this month
                        </Typography>
                      </TableCell>
                    </TableRow>
                  ) : (
                    attendance?.map((record) => {
                      const StatusIcon = STATUS_CONFIG[record.status].icon;
                      return (
                        <TableRow key={record.id}>
                          <TableCell>
                            {new Date(record.date).toLocaleDateString('en-US', {
                              weekday: 'short',
                              month: 'short',
                              day: 'numeric',
                            })}
                          </TableCell>
                          <TableCell>
                            <Chip
                              icon={<StatusIcon />}
                              label={STATUS_CONFIG[record.status].label}
                              color={STATUS_CONFIG[record.status].color as 'success' | 'error' | 'warning' | 'info'}
                              size="small"
                            />
                          </TableCell>
                          <TableCell>{record.subject || '-'}</TableCell>
                          <TableCell>{record.notes || '-'}</TableCell>
                        </TableRow>
                      );
                    })
                  )}
                </TableBody>
              </Table>
            </TableContainer>
          )}

          <Box sx={{ display: 'flex', gap: 2, mt: 3, flexWrap: 'wrap' }}>
            {Object.entries(STATUS_CONFIG).map(([status, config]) => (
              <Box key={status} sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                <config.icon fontSize="small" color={config.color as 'success' | 'error' | 'warning' | 'info'} />
                <Typography variant="caption">{config.label}</Typography>
              </Box>
            ))}
          </Box>
        </CardContent>
      </Card>

      <DayDetailDialog
        open={detailOpen}
        date={selectedDate}
        records={attendance || []}
        onClose={() => setDetailOpen(false)}
        onRequestCorrection={handleRequestCorrection}
      />

      <CorrectionRequestDialog
        open={correctionOpen}
        record={selectedRecord}
        onClose={() => {
          setCorrectionOpen(false);
          setSelectedRecord(null);
        }}
      />
    </Box>
  );
}
