import React, { useState } from 'react';
import {
    Box,
    Card,
    CardContent,
    Typography,
    Grid2,
    Paper,
    Button,
    Dialog,
    DialogTitle,
    DialogContent,
    DialogActions,
    TextField,
    Chip,
    IconButton,
    LinearProgress,
    Alert,
    Tooltip,
    useTheme,
} from '@mui/material';
import {
    CalendarMonth,
    CheckCircle,
    Warning,
    AccessTime,
    NoteAdd,
    ChevronLeft,
    ChevronRight,
    TrendingUp,
    TrendingDown,
} from '@mui/icons-material';
import {
    useChildAttendance,
    useAttendanceSummary,
    useSubmitExcuse,
} from '../../hooks/useParentData';
import { AttendanceRecord, Child } from '../../types/parent';

interface AttendanceMonitorProps {
    children: Child[];
    selectedChildId: string;
    onChildChange: (childId: string) => void;
}

// Calendar View Component
const AttendanceCalendar: React.FC<{
    records: AttendanceRecord[];
    month: Date;
    onMonthChange: (date: Date) => void;
}> = ({ records, month, onMonthChange }) => {
    const theme = useTheme();

    const getDaysInMonth = (date: Date) => {
        return new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
    };

    const getFirstDayOfMonth = (date: Date) => {
        return new Date(date.getFullYear(), date.getMonth(), 1).getDay();
    };

    const getStatusColor = (status: string) => {
        switch (status) {
            case 'present': return theme.palette.success.main;
            case 'absent': return theme.palette.error.main;
            case 'late': return theme.palette.warning.main;
            case 'excused': return theme.palette.info.main;
            default: return theme.palette.grey[300];
        }
    };

    const daysInMonth = getDaysInMonth(month);
    const firstDay = getFirstDayOfMonth(month);
    const days = Array.from({ length: daysInMonth }, (_, i) => i + 1);
    const blanks = Array.from({ length: firstDay }, (_, i) => i);

    const getRecordForDay = (day: number) => {
        const dateStr = new Date(month.getFullYear(), month.getMonth(), day).toISOString().split('T')[0];
        return records.find(r => r.date === dateStr);
    };

    const weekDays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

    return (
        <Paper variant="outlined" sx={{ p: 2 }}>
            {/* Calendar Header */}
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
                <IconButton onClick={() => onMonthChange(new Date(month.getFullYear(), month.getMonth() - 1))}>
                    <ChevronLeft />
                </IconButton>
                <Typography variant="h6">
                    {month.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
                </Typography>
                <IconButton onClick={() => onMonthChange(new Date(month.getFullYear(), month.getMonth() + 1))}>
                    <ChevronRight />
                </IconButton>
            </Box>

            {/* Weekday Headers */}
            <Grid2 container spacing={0.5} sx={{ mb: 1 }}>
                {weekDays.map(day => (
                    <Grid2 size="grow" key={day}>
                        <Typography variant="caption" align="center" display="block" fontWeight="bold">
                            {day}
                        </Typography>
                    </Grid2>
                ))}
            </Grid2>

            {/* Calendar Grid */}
            <Grid2 container spacing={0.5}>
                {blanks.map((_, i) => (
                    <Grid2 size="grow" key={`blank-${i}`}>
                        <Box sx={{ aspectRatio: '1', p: 0.5 }} />
                    </Grid2>
                ))}
                {days.map(day => {
                    const record = getRecordForDay(day);
                    const isWeekend = new Date(month.getFullYear(), month.getMonth(), day).getDay() % 6 === 0;

                    return (
                        <Grid2 size="grow" key={day}>
                            <Tooltip
                                title={record ? `${record.status}${record.checkInTime ? ` (In: ${record.checkInTime})` : ''}` : 'No record'}
                                arrow
                            >
                                <Box
                                    sx={{
                                        aspectRatio: '1',
                                        p: 0.5,
                                        display: 'flex',
                                        flexDirection: 'column',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        bgcolor: record ? getStatusColor(record.status) : isWeekend ? 'grey.100' : 'background.paper',
                                        borderRadius: 1,
                                        cursor: record ? 'pointer' : 'default',
                                        opacity: isWeekend && !record ? 0.5 : 1,
                                        border: record?.status === 'absent' ? 2 : 0,
                                        borderColor: 'error.dark',
                                    }}
                                >
                                    <Typography
                                        variant="body2"
                                        sx={{
                                            fontWeight: record ? 'bold' : 'normal',
                                            color: record ? 'white' : 'textPrimary',
                                        }}
                                    >
                                        {day}
                                    </Typography>
                                    {record?.checkInTime && (
                                        <Typography variant="caption" sx={{ fontSize: '0.6rem', color: 'white' }}>
                                            {record.checkInTime}
                                        </Typography>
                                    )}
                                </Box>
                            </Tooltip>
                        </Grid2>
                    );
                })}
            </Grid2>

            {/* Legend */}
            <Box sx={{ display: 'flex', justifyContent: 'center', gap: 2, mt: 2, flexWrap: 'wrap' }}>
                {['present', 'absent', 'late', 'excused'].map(status => (
                    <Box key={status} sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                        <Box
                            sx={{
                                width: 12,
                                height: 12,
                                borderRadius: 1,
                                bgcolor: getStatusColor(status),
                            }}
                        />
                        <Typography variant="caption" sx={{ textTransform: 'capitalize' }}>{status}</Typography>
                    </Box>
                ))}
            </Box>
        </Paper>
    );
};

// Submit Excuse Dialog
const SubmitExcuseDialog: React.FC<{
    open: boolean;
    onClose: () => void;
    childId: string;
}> = ({ open, onClose, childId }) => {
    const [date, setDate] = useState('');
    const [reason, setReason] = useState('');
    const [note, setNote] = useState('');
    const submitExcuse = useSubmitExcuse();

    const handleSubmit = () => {
        submitExcuse.mutate(
            { childId, date, reason, note },
            {
                onSuccess: () => {
                    setDate('');
                    setReason('');
                    setNote('');
                    onClose();
                },
            }
        );
    };

    return (
        <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
            <DialogTitle>Submit Absence Excuse</DialogTitle>
            <DialogContent>
                <TextField
                    label="Date of Absence"
                    type="date"
                    fullWidth
                    margin="normal"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    InputLabelProps={{ shrink: true }}
                />
                <TextField
                    label="Reason"
                    fullWidth
                    margin="normal"
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    placeholder="e.g., Medical appointment, Family emergency"
                />
                <TextField
                    label="Additional Notes"
                    fullWidth
                    margin="normal"
                    multiline
                    rows={3}
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="Any additional details..."
                />
            </DialogContent>
            <DialogActions>
                <Button onClick={onClose}>Cancel</Button>
                <Button
                    variant="contained"
                    onClick={handleSubmit}
                    disabled={!date || !reason || submitExcuse.isPending}
                >
                    {submitExcuse.isPending ? 'Submitting...' : 'Submit Excuse'}
                </Button>
            </DialogActions>
        </Dialog>
    );
};

// Attendance Trend Chart
const AttendanceTrend: React.FC<{ data: { month: string; present: number; absent: number; late: number }[] }> = ({ data }) => {
    const theme = useTheme();

    return (
        <Paper variant="outlined" sx={{ p: 2 }}>
            <Typography variant="subtitle2" gutterBottom>Monthly Trend</Typography>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                {data.map((month) => {
                    const total = month.present + month.absent + month.late;
                    const presentPct = total > 0 ? (month.present / total) * 100 : 0;
                    const latePct = total > 0 ? (month.late / total) * 100 : 0;

                    return (
                        <Box key={month.month}>
                            <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.5 }}>
                                <Typography variant="caption">{month.month}</Typography>
                                <Typography variant="caption">{Math.round(presentPct)}%</Typography>
                            </Box>
                            <Box sx={{ display: 'flex', height: 8, borderRadius: 4, overflow: 'hidden' }}>
                                <Box sx={{ width: `${presentPct}%`, bgcolor: theme.palette.success.main }} />
                                <Box sx={{ width: `${latePct}%`, bgcolor: theme.palette.warning.main }} />
                                <Box sx={{ flex: 1, bgcolor: theme.palette.error.main }} />
                            </Box>
                        </Box>
                    );
                })}
            </Box>
            <Box sx={{ display: 'flex', justifyContent: 'center', gap: 2, mt: 2 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                    <Box sx={{ width: 12, height: 12, bgcolor: theme.palette.success.main, borderRadius: 1 }} />
                    <Typography variant="caption">Present</Typography>
                </Box>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                    <Box sx={{ width: 12, height: 12, bgcolor: theme.palette.warning.main, borderRadius: 1 }} />
                    <Typography variant="caption">Late</Typography>
                </Box>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                    <Box sx={{ width: 12, height: 12, bgcolor: theme.palette.error.main, borderRadius: 1 }} />
                    <Typography variant="caption">Absent</Typography>
                </Box>
            </Box>
        </Paper>
    );
};

export const AttendanceMonitor: React.FC<AttendanceMonitorProps> = ({
    children,
    selectedChildId,
    onChildChange,
}) => {
    const theme = useTheme();
    const [currentMonth, setCurrentMonth] = useState(new Date());
    const [excuseDialogOpen, setExcuseDialogOpen] = useState(false);

    const monthStr = currentMonth.toISOString().slice(0, 7);
    const { data: attendanceRecords, isLoading: attendanceLoading } = useChildAttendance(selectedChildId, monthStr);
    const { data: summary, isLoading: summaryLoading } = useAttendanceSummary(selectedChildId);

    const selectedChild = children.find(c => c.id === selectedChildId);

    // Recent absences/lates for notifications
    const recentIssues = attendanceRecords?.filter(
        r => r.status === 'absent' || r.status === 'late'
    ).slice(0, 5) || [];

    if (attendanceLoading || summaryLoading) {
        return (
            <Card>
                <CardContent>
                    <LinearProgress />
                </CardContent>
            </Card>
        );
    }

    return (
        <>
            <Card>
                <CardContent>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3, flexWrap: 'wrap', gap: 2 }}>
                        <Typography variant="h6">
                            <CalendarMonth sx={{ mr: 1, verticalAlign: 'middle' }} />
                            Attendance Monitor
                            {selectedChild && (
                                <Typography component="span" variant="body1" color="textSecondary" sx={{ ml: 2 }}>
                                    - {selectedChild.name}
                                </Typography>
                            )}
                        </Typography>
                        <Button
                            variant="outlined"
                            startIcon={<NoteAdd />}
                            onClick={() => setExcuseDialogOpen(true)}
                        >
                            Submit Excuse
                        </Button>
                    </Box>

                    {/* Summary Cards */}
                    {summary && (
                        <Grid container spacing={2} sx={{ mb: 3 }}>
                            <Grid item xs={6} sm={3}>
                                <Paper variant="outlined" sx={{ p: 2, textAlign: 'center' }}>
                                    <CheckCircle color="success" sx={{ fontSize: 32 }} />
                                    <Typography variant="h5" color="success.main" fontWeight="bold">
                                        {summary.presentDays}
                                    </Typography>
                                    <Typography variant="caption" color="textSecondary">Present</Typography>
                                </Paper>
                            </Grid>
                            <Grid item xs={6} sm={3}>
                                <Paper variant="outlined" sx={{ p: 2, textAlign: 'center' }}>
                                    <Warning color="error" sx={{ fontSize: 32 }} />
                                    <Typography variant="h5" color="error.main" fontWeight="bold">
                                        {summary.absentDays}
                                    </Typography>
                                    <Typography variant="caption" color="textSecondary">Absent</Typography>
                                </Paper>
                            </Grid>
                            <Grid item xs={6} sm={3}>
                                <Paper variant="outlined" sx={{ p: 2, textAlign: 'center' }}>
                                    <AccessTime color="warning" sx={{ fontSize: 32 }} />
                                    <Typography variant="h5" color="warning.main" fontWeight="bold">
                                        {summary.lateDays}
                                    </Typography>
                                    <Typography variant="caption" color="textSecondary">Late</Typography>
                                </Paper>
                            </Grid>
                            <Grid item xs={6} sm={3}>
                                <Paper variant="outlined" sx={{ p: 2, textAlign: 'center' }}>
                                    <TrendingUp color="info" sx={{ fontSize: 32 }} />
                                    <Typography variant="h5" color="info.main" fontWeight="bold">
                                        {summary.attendanceRate}%
                                    </Typography>
                                    <Typography variant="caption" color="textSecondary">Rate</Typography>
                                </Paper>
                            </Grid>
                        </Grid>
                    )}

                    {/* Recent Absence/Late Notifications */}
                    {recentIssues.length > 0 && (
                        <Alert severity="warning" sx={{ mb: 3 }}>
                            <AlertTitle>Recent Attendance Issues</AlertTitle>
                            <Box component="ul" sx={{ m: 0, pl: 2 }}>
                                {recentIssues.map((record) => (
                                    <li key={record.id}>
                                        <Typography variant="body2">
                                            {new Date(record.date).toLocaleDateString()} - {record.status.toUpperCase()}
                                            {record.excuseNote && ' (Excuse submitted)'}
                                        </Typography>
                                    </li>
                                ))}
                            </Box>
                        </Alert>
                    )}

                    {/* Calendar and Trend */}
                    <Grid container spacing={3}>
                        <Grid item xs={12} md={7}>
                            <AttendanceCalendar
                                records={attendanceRecords || []}
                                month={currentMonth}
                                onMonthChange={setCurrentMonth}
                            />
                        </Grid>
                        <Grid item xs={12} md={5}>
                            {summary?.monthlyTrend && (
                                <AttendanceTrend data={summary.monthlyTrend} />
                            )}
                        </Grid>
                    </Grid>

                    {/* Child Selector (if multiple children) */}
                    {children.length > 1 && (
                        <Box sx={{ mt: 3 }}>
                            <Typography variant="subtitle2" gutterBottom>Select Child</Typography>
                            <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
                                {children.map((child) => (
                                    <Chip
                                        key={child.id}
                                        label={child.name}
                                        onClick={() => onChildChange(child.id)}
                                        color={child.id === selectedChildId ? 'primary' : 'default'}
                                        variant={child.id === selectedChildId ? 'filled' : 'outlined'}
                                        avatar={<Box component="img" src={child.photoUrl} sx={{ width: 24, height: 24, borderRadius: '50%' }} />}
                                    />
                                ))}
                            </Box>
                        </Box>
                    )}
                </CardContent>
            </Card>

            <SubmitExcuseDialog
                open={excuseDialogOpen}
                onClose={() => setExcuseDialogOpen(false)}
                childId={selectedChildId}
            />
        </>
    );
};

export default AttendanceMonitor;
