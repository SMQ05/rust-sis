import { useState, useMemo } from 'react';
import {
    Box,
    Typography,
    Paper,
    Button,
    ButtonGroup,
    Avatar,
    Chip,
    IconButton,
    Tooltip,
    Table,
    TableBody,
    TableCell,
    TableContainer,
    TableHead,
    TableRow,
    TextField,
    ToggleButton,
    ToggleButtonGroup,
    Alert,
    AlertTitle,
    Dialog,
    DialogTitle,
    DialogContent,
    DialogActions,
    Skeleton,
    Grid,
    Badge,
    Checkbox,
    FormControlLabel,
} from '@mui/material';
import {
    GridView,
    ViewList,
    CheckCircle,
    Cancel,
    AccessTime,
    Help,
    Save,
    History,
    CalendarMonth,
    Search,
    FilterList,
    Person,
} from '@mui/icons-material';
import { DatePicker } from '@mui/x-date-pickers';
import { AdapterDateFns } from '@mui/x-date-pickers/AdapterDateFns';
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider';
import { useTeacherStore } from '../../stores/teacherStore';
import {
    useClassStudents,
    useAttendanceSession,
    useSaveAttendance,
    AttendanceRecord,
} from '../../hooks/useTeacherData';
import { useRBAC } from '../../hooks/useRBAC';

type AttendanceStatus = 'present' | 'absent' | 'late' | 'excused';

const STATUS_CONFIG: Record<AttendanceStatus, { label: string; color: 'success' | 'error' | 'warning' | 'info'; icon: React.ReactNode }> = {
    present: { label: 'Present', color: 'success', icon: <CheckCircle /> },
    absent: { label: 'Absent', color: 'error', icon: <Cancel /> },
    late: { label: 'Late', color: 'warning', icon: <AccessTime /> },
    excused: { label: 'Excused', color: 'info', icon: <Help /> },
};

// Generate mock attendance history
const generateMockHistory = (studentId: string) => {
    const history = [];
    for (let i = 1; i <= 10; i++) {
        const date = new Date();
        date.setDate(date.getDate() - i);
        const statuses: AttendanceStatus[] = ['present', 'present', 'present', 'present', 'late', 'absent', 'excused'];
        history.push({
            date: date.toISOString().split('T')[0],
            status: statuses[Math.floor(Math.random() * statuses.length)],
        });
    }
    return history;
};

export default function AttendanceSection() {
    const { selectedClassId, attendanceView, setAttendanceView, attendanceDate, setAttendanceDate } = useTeacherStore();
    const { can } = useRBAC();
    const [searchQuery, setSearchQuery] = useState('');
    const [selectedStudents, setSelectedStudents] = useState<Set<string>>(new Set());
    const [attendanceData, setAttendanceData] = useState<Record<string, AttendanceStatus>>({});
    const [historyOpen, setHistoryOpen] = useState(false);
    const [historyStudentId, setHistoryStudentId] = useState<string | null>(null);
    const [bulkStatus, setBulkStatus] = useState<AttendanceStatus | null>(null);
    const [showSuccess, setShowSuccess] = useState(false);

    // Data fetching
    const { data: students, isLoading: studentsLoading } = useClassStudents(selectedClassId);
    const { data: session, isLoading: sessionLoading } = useAttendanceSession(selectedClassId, attendanceDate);
    const saveAttendance = useSaveAttendance();

    // Initialize attendance data from session
    useMemo(() => {
        if (session?.records) {
            const initial: Record<string, AttendanceStatus> = {};
            session.records.forEach((record) => {
                initial[record.studentId] = record.status as AttendanceStatus;
            });
            setAttendanceData(initial);
        }
    }, [session]);

    const filteredStudents = useMemo(() => {
        if (!students) return [];
        if (!searchQuery) return students;
        return students.filter(
            (s) =>
                s.firstName.toLowerCase().includes(searchQuery.toLowerCase()) ||
                s.lastName.toLowerCase().includes(searchQuery.toLowerCase()) ||
                s.rollNumber.toLowerCase().includes(searchQuery.toLowerCase())
        );
    }, [students, searchQuery]);

    const stats = useMemo(() => {
        const present = Object.values(attendanceData).filter((s) => s === 'present').length;
        const absent = Object.values(attendanceData).filter((s) => s === 'absent').length;
        const late = Object.values(attendanceData).filter((s) => s === 'late').length;
        const excused = Object.values(attendanceData).filter((s) => s === 'excused').length;
        const unmarked = (students?.length || 0) - present - absent - late - excused;
        return { present, absent, late, excused, unmarked, total: students?.length || 0 };
    }, [attendanceData, students]);

    const handleMarkAttendance = (studentId: string, status: AttendanceStatus) => {
        setAttendanceData((prev) => ({ ...prev, [studentId]: status }));
    };

    const handleSelectAll = () => {
        if (selectedStudents.size === filteredStudents.length) {
            setSelectedStudents(new Set());
        } else {
            setSelectedStudents(new Set(filteredStudents.map((s) => s.id)));
        }
    };

    const handleSelectStudent = (studentId: string) => {
        const newSelected = new Set(selectedStudents);
        if (newSelected.has(studentId)) {
            newSelected.delete(studentId);
        } else {
            newSelected.add(studentId);
        }
        setSelectedStudents(newSelected);
    };

    const handleBulkMark = (status: AttendanceStatus) => {
        const newAttendance = { ...attendanceData };
        selectedStudents.forEach((studentId) => {
            newAttendance[studentId] = status;
        });
        setAttendanceData(newAttendance);
        setSelectedStudents(new Set());
        setBulkStatus(null);
    };

    const handleSave = async () => {
        if (!selectedClassId) return;

        const records: AttendanceRecord[] = Object.entries(attendanceData).map(([studentId, status]) => ({
            studentId,
            status,
        }));

        try {
            await saveAttendance.mutateAsync({ classId: selectedClassId, records, date: attendanceDate });
            setShowSuccess(true);
            setTimeout(() => setShowSuccess(false), 3000);
        } catch (error) {
            console.error('Failed to save attendance:', error);
        }
    };

    const openHistory = (studentId: string) => {
        setHistoryStudentId(studentId);
        setHistoryOpen(true);
    };

    if (!selectedClassId) {
        return (
            <Alert severity="warning">
                <AlertTitle>No Class Selected</AlertTitle>
                Please select a class from the dropdown above to take attendance.
            </Alert>
        );
    }

    if (studentsLoading || sessionLoading) {
        return (
            <Box>
                <Skeleton variant="rectangular" height={60} sx={{ mb: 2 }} />
                <Grid container spacing={2}>
                    {[1, 2, 3, 4, 5, 6].map((i) => (
                        <Grid item xs={12} sm={6} md={4} key={i}>
                            <Skeleton variant="rectangular" height={120} />
                        </Grid>
                    ))}
                </Grid>
            </Box>
        );
    }

    return (
        <Box>
            {/* Header */}
            <Paper sx={{ p: 2, mb: 3 }}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 2 }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                        <Typography variant="h6" fontWeight="bold">
                            Take Attendance
                        </Typography>
                        <TextField
                            type="date"
                            label="Date"
                            value={attendanceDate}
                            onChange={(e) => setAttendanceDate(e.target.value)}
                            size="small"
                            InputLabelProps={{ shrink: true }}
                        />
                    </Box>

                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                        {/* View Toggle */}
                        <ToggleButtonGroup
                            value={attendanceView}
                            exclusive
                            onChange={(_, value) => value && setAttendanceView(value)}
                            size="small"
                        >
                            <ToggleButton value="grid">
                                <GridView />
                            </ToggleButton>
                            <ToggleButton value="list">
                                <ViewList />
                            </ToggleButton>
                        </ToggleButtonGroup>

                        {/* Stats Summary */}
                        <Box sx={{ display: 'flex', gap: 1 }}>
                            <Chip label={`Present: ${stats.present}`} color="success" size="small" variant="outlined" />
                            <Chip label={`Absent: ${stats.absent}`} color="error" size="small" variant="outlined" />
                            <Chip label={`Late: ${stats.late}`} color="warning" size="small" variant="outlined" />
                            {stats.unmarked > 0 && (
                                <Chip label={`Unmarked: ${stats.unmarked}`} color="default" size="small" />
                            )}
                        </Box>
                    </Box>
                </Box>

                {/* Search and Bulk Actions */}
                <Box sx={{ mt: 2, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 2 }}>
                    <TextField
                        placeholder="Search students..."
                        size="small"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        InputProps={{ startAdornment: <Search sx={{ mr: 1, color: 'text.secondary' }} /> }}
                        sx={{ minWidth: 250 }}
                    />

                    {selectedStudents.size > 0 && (
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                            <Typography variant="body2" color="text.secondary">
                                {selectedStudents.size} selected
                            </Typography>
                            <ButtonGroup size="small" variant="outlined">
                                <Button onClick={() => handleBulkMark('present')} color="success">
                                    Mark Present
                                </Button>
                                <Button onClick={() => handleBulkMark('absent')} color="error">
                                    Mark Absent
                                </Button>
                                <Button onClick={() => handleBulkMark('late')} color="warning">
                                    Mark Late
                                </Button>
                                <Button onClick={() => handleBulkMark('excused')}>
                                    Mark Excused
                                </Button>
                            </ButtonGroup>
                            <Button size="small" onClick={() => setSelectedStudents(new Set())}>
                                Clear
                            </Button>
                        </Box>
                    )}
                </Box>
            </Paper>

            {/* Success Alert */}
            {showSuccess && (
                <Alert severity="success" sx={{ mb: 2 }}>
                    Attendance saved successfully!
                </Alert>
            )}

            {/* Grid View */}
            {attendanceView === 'grid' && (
                <Grid container spacing={2}>
                    {filteredStudents.map((student) => {
                        const status = attendanceData[student.id];
                        const isSelected = selectedStudents.has(student.id);

                        return (
                            <Grid item xs={12} sm={6} md={4} lg={3} key={student.id}>
                                <Paper
                                    variant="outlined"
                                    sx={{
                                        p: 2,
                                        position: 'relative',
                                        border: isSelected ? 2 : 1,
                                        borderColor: isSelected ? 'primary.main' : 'divider',
                                        bgcolor: isSelected ? 'action.selected' : 'background.paper',
                                    }}
                                >
                                    <Box sx={{ position: 'absolute', top: 8, left: 8 }}>
                                        <Checkbox
                                            checked={isSelected}
                                            onChange={() => handleSelectStudent(student.id)}
                                            size="small"
                                        />
                                    </Box>

                                    <Box sx={{ textAlign: 'center', mb: 2 }}>
                                        <Avatar
                                            src={student.photoUrl}
                                            sx={{ width: 64, height: 64, mx: 'auto', mb: 1 }}
                                        >
                                            {student.firstName[0]}{student.lastName[0]}
                                        </Avatar>
                                        <Typography variant="subtitle2" fontWeight="bold" noWrap>
                                            {student.firstName} {student.lastName}
                                        </Typography>
                                        <Typography variant="caption" color="text.secondary">
                                            Roll: {student.rollNumber}
                                        </Typography>
                                        {status && (
                                            <Chip
                                                label={STATUS_CONFIG[status].label}
                                                color={STATUS_CONFIG[status].color}
                                                size="small"
                                                sx={{ mt: 1, display: 'block', mx: 'auto' }}
                                            />
                                        )}
                                    </Box>

                                    <ButtonGroup size="small" fullWidth variant="outlined">
                                        <Tooltip title="Present">
                                            <Button
                                                color="success"
                                                variant={status === 'present' ? 'contained' : 'outlined'}
                                                onClick={() => handleMarkAttendance(student.id, 'present')}
                                            >
                                                <CheckCircle fontSize="small" />
                                            </Button>
                                        </Tooltip>
                                        <Tooltip title="Absent">
                                            <Button
                                                color="error"
                                                variant={status === 'absent' ? 'contained' : 'outlined'}
                                                onClick={() => handleMarkAttendance(student.id, 'absent')}
                                            >
                                                <Cancel fontSize="small" />
                                            </Button>
                                        </Tooltip>
                                        <Tooltip title="Late">
                                            <Button
                                                color="warning"
                                                variant={status === 'late' ? 'contained' : 'outlined'}
                                                onClick={() => handleMarkAttendance(student.id, 'late')}
                                            >
                                                <AccessTime fontSize="small" />
                                            </Button>
                                        </Tooltip>
                                        <Tooltip title="Excused">
                                            <Button
                                                variant={status === 'excused' ? 'contained' : 'outlined'}
                                                onClick={() => handleMarkAttendance(student.id, 'excused')}
                                            >
                                                <Help fontSize="small" />
                                            </Button>
                                        </Tooltip>
                                    </ButtonGroup>

                                    <Button
                                        size="small"
                                        startIcon={<History />}
                                        fullWidth
                                        sx={{ mt: 1 }}
                                        onClick={() => openHistory(student.id)}
                                    >
                                        History
                                    </Button>
                                </Paper>
                            </Grid>
                        );
                    })}
                </Grid>
            )}

            {/* List View */}
            {attendanceView === 'list' && (
                <TableContainer component={Paper} variant="outlined">
                    <Table size="small">
                        <TableHead>
                            <TableRow>
                                <TableCell padding="checkbox">
                                    <Checkbox
                                        checked={selectedStudents.size === filteredStudents.length && filteredStudents.length > 0}
                                        indeterminate={selectedStudents.size > 0 && selectedStudents.size < filteredStudents.length}
                                        onChange={handleSelectAll}
                                    />
                                </TableCell>
                                <TableCell>Student</TableCell>
                                <TableCell>Roll Number</TableCell>
                                <TableCell>Status</TableCell>
                                <TableCell align="right">Actions</TableCell>
                            </TableRow>
                        </TableHead>
                        <TableBody>
                            {filteredStudents.map((student) => {
                                const status = attendanceData[student.id];
                                const isSelected = selectedStudents.has(student.id);

                                return (
                                    <TableRow
                                        key={student.id}
                                        selected={isSelected}
                                        hover
                                    >
                                        <TableCell padding="checkbox">
                                            <Checkbox
                                                checked={isSelected}
                                                onChange={() => handleSelectStudent(student.id)}
                                            />
                                        </TableCell>
                                        <TableCell>
                                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                                <Avatar src={student.photoUrl} sx={{ width: 32, height: 32 }}>
                                                    {student.firstName[0]}
                                                </Avatar>
                                                <Typography variant="body2">
                                                    {student.firstName} {student.lastName}
                                                </Typography>
                                            </Box>
                                        </TableCell>
                                        <TableCell>{student.rollNumber}</TableCell>
                                        <TableCell>
                                            {status ? (
                                                <Chip
                                                    label={STATUS_CONFIG[status].label}
                                                    color={STATUS_CONFIG[status].color}
                                                    size="small"
                                                />
                                            ) : (
                                                <Typography variant="body2" color="text.secondary">
                                                    Not marked
                                                </Typography>
                                            )}
                                        </TableCell>
                                        <TableCell align="right">
                                            <ButtonGroup size="small" variant="outlined">
                                                <Button
                                                    color="success"
                                                    variant={status === 'present' ? 'contained' : 'outlined'}
                                                    onClick={() => handleMarkAttendance(student.id, 'present')}
                                                >
                                                    P
                                                </Button>
                                                <Button
                                                    color="error"
                                                    variant={status === 'absent' ? 'contained' : 'outlined'}
                                                    onClick={() => handleMarkAttendance(student.id, 'absent')}
                                                >
                                                    A
                                                </Button>
                                                <Button
                                                    color="warning"
                                                    variant={status === 'late' ? 'contained' : 'outlined'}
                                                    onClick={() => handleMarkAttendance(student.id, 'late')}
                                                >
                                                    L
                                                </Button>
                                                <Button
                                                    variant={status === 'excused' ? 'contained' : 'outlined'}
                                                    onClick={() => handleMarkAttendance(student.id, 'excused')}
                                                >
                                                    E
                                                </Button>
                                            </ButtonGroup>
                                            <IconButton size="small" onClick={() => openHistory(student.id)}>
                                                <History fontSize="small" />
                                            </IconButton>
                                        </TableCell>
                                    </TableRow>
                                );
                            })}
                        </TableBody>
                    </Table>
                </TableContainer>
            )}

            {/* Save Button */}
            <Box sx={{ mt: 3, display: 'flex', justifyContent: 'flex-end', gap: 2 }}>
                <Button
                    variant="outlined"
                    startIcon={<History />}
                    onClick={() => {/* Open attendance report */}}
                >
                    View Report
                </Button>
                <Button
                    variant="contained"
                    startIcon={<Save />}
                    onClick={handleSave}
                    disabled={saveAttendance.isPending || stats.unmarked === stats.total}
                    size="large"
                >
                    {saveAttendance.isPending ? 'Saving...' : 'Save Attendance'}
                </Button>
            </Box>

            {/* History Dialog */}
            <Dialog open={historyOpen} onClose={() => setHistoryOpen(false)} maxWidth="sm" fullWidth>
                <DialogTitle>
                    Attendance History
                    {historyStudentId && (
                        <Typography variant="subtitle2" color="text.secondary">
                            {students?.find((s) => s.id === historyStudentId)?.firstName}{' '}
                            {students?.find((s) => s.id === historyStudentId)?.lastName}
                        </Typography>
                    )}
                </DialogTitle>
                <DialogContent>
                    <Table size="small">
                        <TableHead>
                            <TableRow>
                                <TableCell>Date</TableCell>
                                <TableCell>Status</TableCell>
                            </TableRow>
                        </TableHead>
                        <TableBody>
                            {historyStudentId &&
                                generateMockHistory(historyStudentId).map((record, idx) => (
                                    <TableRow key={idx}>
                                        <TableCell>{record.date}</TableCell>
                                        <TableCell>
                                            <Chip
                                                label={STATUS_CONFIG[record.status as AttendanceStatus].label}
                                                color={STATUS_CONFIG[record.status as AttendanceStatus].color}
                                                size="small"
                                            />
                                        </TableCell>
                                    </TableRow>
                                ))}
                        </TableBody>
                    </Table>
                </DialogContent>
                <DialogActions>
                    <Button onClick={() => setHistoryOpen(false)}>Close</Button>
                </DialogActions>
            </Dialog>
        </Box>
    );
}
