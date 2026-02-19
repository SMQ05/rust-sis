import { useState, useMemo } from 'react';
import {
    Box,
    Typography,
    Grid,
    Paper,
    Card,
    CardContent,
    Button,
    Chip,
    IconButton,
    MenuItem,
    Select,
    FormControl,
    InputLabel,
    Avatar,
    Tooltip,
    Badge,
    Divider,
    Alert,
    Skeleton,
} from '@mui/material';
import {
    CalendarMonth,
    Assignment,
    CheckCircle,
    AccessTime,
    Warning,
    Mail,
    People,
    School,
    MenuBook,
    Grading,
    Add,
    Quiz,
    VideoCameraBack,
    ArrowForward,
    Notifications,
} from '@mui/icons-material';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '../../stores/authStore';
import { useTeacherStore } from '../../stores/teacherStore';
import {
    useMyClasses,
    useClassStudents,
    useClassAssignments,
    useDashboardStats,
    useSubmissions,
    useBehaviorIncidents,
    ClassSchedule,
} from '../../hooks/useTeacherData';
import { useRBAC } from '../../hooks/useRBAC';

// Mock schedule generator for today's classes
const generateTodaySchedule = (classes: { id: string; name: string; subject: string; schedule: ClassSchedule[] }[]) => {
    const today = new Date().toLocaleDateString('en-US', { weekday: 'lowercase' });
    const timeSlots = [
        { time: '08:00 AM', duration: '45 min' },
        { time: '09:00 AM', duration: '45 min' },
        { time: '10:00 AM', duration: '45 min' },
        { time: '11:00 AM', duration: '45 min' },
        { time: '01:00 PM', duration: '45 min' },
        { time: '02:00 PM', duration: '45 min' },
    ];

    return classes.slice(0, 4).map((cls, index) => ({
        id: cls.id,
        time: timeSlots[index]?.time || '09:00 AM',
        duration: timeSlots[index]?.duration || '45 min',
        className: cls.name,
        subject: cls.subject,
        status: index === 0 ? 'in_progress' : index === 1 ? 'upcoming' : 'completed',
        room: `Room ${101 + index}`,
    }));
};

const getTodayDate = () => {
    return new Date().toLocaleDateString('en-US', {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric',
    });
};

export default function TeacherDashboard() {
    const navigate = useNavigate();
    const { user } = useAuthStore();
    const { can } = useRBAC();
    const { selectedClassId, setSelectedClass } = useTeacherStore();

    // Data fetching
    const { data: classes, isLoading: classesLoading } = useMyClasses();
    const { data: stats, isLoading: statsLoading } = useDashboardStats();
    const { data: submissions, isLoading: submissionsLoading } = useSubmissions({ status: 'submitted' });
    const { data: incidents, isLoading: incidentsLoading } = useBehaviorIncidents();
    const { data: assignments, isLoading: assignmentsLoading } = useClassAssignments(selectedClassId);

    // Set default class on first load
    useMemo(() => {
        if (classes && classes.length > 0 && !selectedClassId) {
            setSelectedClass(classes[0].id, classes[0]);
        }
    }, [classes, selectedClassId, setSelectedClass]);

    const todaySchedule = useMemo(() => {
        if (!classes) return [];
        return generateTodaySchedule(classes);
    }, [classes]);

    const pendingAttendanceCount = todaySchedule.filter(s => s.status === 'upcoming' || s.status === 'in_progress').length;

    const handleClassChange = (classId: string) => {
        const selected = classes?.find(c => c.id === classId);
        setSelectedClass(classId, selected || null);
    };

    const handleQuickAction = (action: string) => {
        switch (action) {
            case 'attendance':
                navigate('/teacher/attendance');
                break;
            case 'assignment':
                navigate('/teacher/assignments?create=true');
                break;
            case 'quiz':
                navigate('/teacher/assignments?type=quiz');
                break;
            case 'video':
                // Handle video upload
                break;
        }
    };

    if (classesLoading) {
        return (
            <Box sx={{ p: 3 }}>
                <Skeleton variant="rectangular" height={200} sx={{ mb: 3 }} />
                <Grid container spacing={3}>
                    <Grid item xs={12} md={8}>
                        <Skeleton variant="rectangular" height={400} />
                    </Grid>
                    <Grid item xs={12} md={4}>
                        <Skeleton variant="rectangular" height={400} />
                    </Grid>
                </Grid>
            </Box>
        );
    }

    return (
        <Box sx={{ p: 3, maxWidth: 1600, margin: '0 auto' }}>
            {/* Header Section */}
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 4, flexWrap: 'wrap', gap: 2 }}>
                <Box>
                    <Typography variant="h4" fontWeight="bold" gutterBottom>
                        Welcome back, {user?.name?.split(' ')[0] || 'Teacher'}! 👋
                    </Typography>
                    <Typography variant="body1" color="text.secondary">
                        {getTodayDate()}
                    </Typography>
                </Box>

                {/* Class Selector */}
                <FormControl sx={{ minWidth: 250 }}>
                    <InputLabel>Select Class</InputLabel>
                    <Select
                        value={selectedClassId || ''}
                        label="Select Class"
                        onChange={(e) => handleClassChange(e.target.value)}
                    >
                        {classes?.map((cls) => (
                            <MenuItem key={cls.id} value={cls.id}>
                                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                    <School fontSize="small" />
                                    {cls.name} - {cls.subject}
                                </Box>
                            </MenuItem>
                        ))}
                    </Select>
                </FormControl>
            </Box>

            {/* Stats Row */}
            <Grid container spacing={2} sx={{ mb: 4 }}>
                <Grid item xs={6} sm={4} md={2}>
                    <StatCard
                        icon={<People color="primary" />}
                        value={stats?.totalStudents || 0}
                        label="Total Students"
                        loading={statsLoading}
                    />
                </Grid>
                <Grid item xs={6} sm={4} md={2}>
                    <StatCard
                        icon={<AccessTime color="warning" />}
                        value={stats?.classesToday || todaySchedule.length}
                        label="Classes Today"
                        loading={statsLoading}
                    />
                </Grid>
                <Grid item xs={6} sm={4} md={2}>
                    <StatCard
                        icon={<Assignment color="info" />}
                        value={stats?.pendingAssignments || assignments?.filter(a => a.status === 'published').length || 0}
                        label="Active Assignments"
                        loading={statsLoading || assignmentsLoading}
                    />
                </Grid>
                <Grid item xs={6} sm={4} md={2}>
                    <StatCard
                        icon={<Grading color="success" />}
                        value={stats?.ungradedSubmissions || submissions?.length || 0}
                        label="To Grade"
                        loading={statsLoading || submissionsLoading}
                        badge={submissions && submissions.length > 0 ? submissions.length : undefined}
                    />
                </Grid>
                <Grid item xs={6} sm={4} md={2}>
                    <StatCard
                        icon={<CheckCircle color={pendingAttendanceCount > 0 ? 'warning' : 'success'} />}
                        value={pendingAttendanceCount}
                        label="Pending Attendance"
                        loading={statsLoading}
                    />
                </Grid>
                <Grid item xs={6} sm={4} md={2}>
                    <StatCard
                        icon={<Mail color="secondary" />}
                        value={stats?.unreadMessages || 0}
                        label="New Messages"
                        loading={statsLoading}
                    />
                </Grid>
            </Grid>

            {/* Quick Actions */}
            <Paper sx={{ p: 2, mb: 4, bgcolor: 'primary.light', color: 'primary.contrastText' }}>
                <Typography variant="subtitle2" sx={{ mb: 2, fontWeight: 'bold' }}>
                    Quick Actions
                </Typography>
                <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap' }}>
                    <QuickActionButton
                        icon={<CheckCircle />}
                        label="Take Attendance"
                        onClick={() => handleQuickAction('attendance')}
                    />
                    <QuickActionButton
                        icon={<Add />}
                        label="Add Assignment"
                        onClick={() => handleQuickAction('assignment')}
                    />
                    <QuickActionButton
                        icon={<Quiz />}
                        label="Add Quiz"
                        onClick={() => handleQuickAction('quiz')}
                    />
                    <QuickActionButton
                        icon={<VideoCameraBack />}
                        label="Upload Video"
                        onClick={() => handleQuickAction('video')}
                    />
                </Box>
            </Paper>

            {/* Main Grid */}
            <Grid container spacing={3}>
                {/* Left Column */}
                <Grid item xs={12} lg={8}>
                    {/* Today's Schedule */}
                    <Card sx={{ mb: 3 }}>
                        <CardContent>
                            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
                                <Typography variant="h6" fontWeight="bold">
                                    <CalendarMonth sx={{ mr: 1, verticalAlign: 'middle' }} />
                                    Today's Schedule
                                </Typography>
                                <Button size="small" endIcon={<ArrowForward />}>
                                    Full Schedule
                                </Button>
                            </Box>
                            {todaySchedule.length === 0 ? (
                                <Alert severity="info">No classes scheduled for today.</Alert>
                            ) : (
                                todaySchedule.map((cls) => (
                                    <Paper
                                        key={cls.id}
                                        variant="outlined"
                                        sx={{
                                            p: 2,
                                            mb: 1,
                                            display: 'flex',
                                            justifyContent: 'space-between',
                                            alignItems: 'center',
                                            borderLeft: 4,
                                            borderColor: cls.status === 'in_progress' ? 'success.main' : cls.status === 'upcoming' ? 'warning.main' : 'grey.300',
                                        }}
                                    >
                                        <Box>
                                            <Typography variant="subtitle1" fontWeight="bold">
                                                {cls.time} — {cls.subject}
                                            </Typography>
                                            <Typography variant="body2" color="text.secondary">
                                                {cls.className} • {cls.room}
                                            </Typography>
                                        </Box>
                                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                            {cls.status === 'in_progress' && (
                                                <Chip label="In Progress" size="small" color="success" />
                                            )}
                                            {cls.status === 'upcoming' && (
                                                <Button
                                                    variant="outlined"
                                                    size="small"
                                                    startIcon={<CheckCircle />}
                                                    onClick={() => navigate('/teacher/attendance')}
                                                >
                                                    Take Attendance
                                                </Button>
                                            )}
                                            {cls.status === 'completed' && (
                                                <Chip label="Completed" size="small" variant="outlined" />
                                            )}
                                        </Box>
                                    </Paper>
                                ))
                            )}
                        </CardContent>
                    </Card>

                    {/* Due Assignments */}
                    <Card sx={{ mb: 3 }}>
                        <CardContent>
                            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
                                <Typography variant="h6" fontWeight="bold">
                                    <MenuBook sx={{ mr: 1, verticalAlign: 'middle' }} />
                                    Due This Week
                                </Typography>
                                <Badge badgeContent={assignments?.filter(a => a.status === 'published').length || 0} color="primary">
                                    <Button size="small" onClick={() => navigate('/teacher/assignments')}>
                                        View All
                                    </Button>
                                </Badge>
                            </Box>
                            {assignmentsLoading ? (
                                <Skeleton variant="rectangular" height={150} />
                            ) : assignments?.filter(a => a.status === 'published').length === 0 ? (
                                <Alert severity="info">No assignments due this week.</Alert>
                            ) : (
                                assignments?.filter(a => a.status === 'published').slice(0, 3).map((assignment) => (
                                    <Paper key={assignment.id} variant="outlined" sx={{ p: 2, mb: 1 }}>
                                        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                                            <Box>
                                                <Typography variant="subtitle2" fontWeight="bold">
                                                    {assignment.title}
                                                </Typography>
                                                <Typography variant="body2" color="text.secondary">
                                                    Due: {new Date(assignment.dueDate).toLocaleDateString()}
                                                </Typography>
                                            </Box>
                                            <Chip
                                                label={assignment.type}
                                                size="small"
                                                color={assignment.type === 'test' ? 'error' : assignment.type === 'quiz' ? 'warning' : 'default'}
                                            />
                                        </Box>
                                        <Box sx={{ mt: 1, display: 'flex', gap: 1 }}>
                                            <Typography variant="caption" color="text.secondary">
                                                Submissions: {assignment.submissionCount}
                                            </Typography>
                                            <Typography variant="caption" color="text.secondary">
                                                •
                                            </Typography>
                                            <Typography variant="caption" color="text.secondary">
                                                Graded: {assignment.gradedCount}
                                            </Typography>
                                        </Box>
                                    </Paper>
                                ))
                            )}
                        </CardContent>
                    </Card>

                    {/* Recent Submissions */}
                    <Card>
                        <CardContent>
                            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
                                <Typography variant="h6" fontWeight="bold">
                                    <Grading sx={{ mr: 1, verticalAlign: 'middle' }} />
                                    Recent Submissions to Grade
                                </Typography>
                                <Button size="small" onClick={() => navigate('/teacher/gradebook')}>
                                    Gradebook
                                </Button>
                            </Box>
                            {submissionsLoading ? (
                                <Skeleton variant="rectangular" height={150} />
                            ) : !submissions || submissions.length === 0 ? (
                                <Alert severity="success">All caught up! No pending submissions to grade.</Alert>
                            ) : (
                                submissions.slice(0, 4).map((submission) => (
                                    <Paper key={submission.id} variant="outlined" sx={{ p: 2, mb: 1 }}>
                                        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                                                <Avatar sx={{ width: 32, height: 32 }}>
                                                    {submission.studentName.charAt(0)}
                                                </Avatar>
                                                <Box>
                                                    <Typography variant="subtitle2">
                                                        {submission.studentName}
                                                    </Typography>
                                                    <Typography variant="caption" color="text.secondary">
                                                        {submission.assignmentTitle}
                                                    </Typography>
                                                </Box>
                                            </Box>
                                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                                <Typography variant="caption" color="text.secondary">
                                                    {new Date(submission.submittedAt).toLocaleDateString()}
                                                </Typography>
                                                <Chip
                                                    label={submission.status === 'late' ? 'Late' : 'Submitted'}
                                                    size="small"
                                                    color={submission.status === 'late' ? 'warning' : 'default'}
                                                />
                                            </Box>
                                        </Box>
                                    </Paper>
                                ))
                            )}
                        </CardContent>
                    </Card>
                </Grid>

                {/* Right Column */}
                <Grid item xs={12} lg={4}>
                    {/* NFC/Hardware Token Status */}
                    <Card sx={{ mb: 3, bgcolor: 'success.light', color: 'success.contrastText' }}>
                        <CardContent>
                            <Typography variant="h6" fontWeight="bold">
                                <Notifications sx={{ mr: 1, verticalAlign: 'middle' }} />
                                Hardware Token Connected
                            </Typography>
                            <Typography variant="body2" sx={{ mt: 1 }}>
                                NFC Reader is active. You can take biometric attendance for today's classes.
                            </Typography>
                        </CardContent>
                    </Card>

                    {/* Behavior Alerts */}
                    <Card sx={{ mb: 3 }}>
                        <CardContent>
                            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
                                <Typography variant="h6" fontWeight="bold">
                                    <Warning sx={{ mr: 1, verticalAlign: 'middle', color: 'warning.main' }} />
                                    Behavior Alerts
                                </Typography>
                                <Chip
                                    label={incidents?.filter(i => i.severity === 'high').length || 0}
                                    size="small"
                                    color="error"
                                />
                            </Box>
                            {incidentsLoading ? (
                                <Skeleton variant="rectangular" height={100} />
                            ) : !incidents || incidents.filter(i => i.severity === 'high').length === 0 ? (
                                <Alert severity="success">No high-priority behavior incidents.</Alert>
                            ) : (
                                incidents.filter(i => i.severity === 'high').slice(0, 3).map((incident) => (
                                    <Paper key={incident.id} variant="outlined" sx={{ p: 2, mb: 1, borderLeft: 3, borderColor: 'error.main' }}>
                                        <Typography variant="subtitle2" fontWeight="bold">
                                            {incident.studentName}
                                        </Typography>
                                        <Typography variant="body2" color="text.secondary" noWrap>
                                            {incident.description}
                                        </Typography>
                                        <Typography variant="caption" color="error">
                                            {new Date(incident.date).toLocaleDateString()}
                                        </Typography>
                                    </Paper>
                                ))
                            )}
                        </CardContent>
                    </Card>

                    {/* Messages Preview */}
                    <Card sx={{ mb: 3 }}>
                        <CardContent>
                            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
                                <Typography variant="h6" fontWeight="bold">
                                    <Mail sx={{ mr: 1, verticalAlign: 'middle' }} />
                                    Recent Messages
                                </Typography>
                                <Button size="small" onClick={() => navigate('/teacher/messages')}>
                                    View All
                                </Button>
                            </Box>
                            <Alert severity="info" sx={{ mb: 1 }}>
                                3 new messages from parents
                            </Alert>
                            <Button
                                variant="contained"
                                fullWidth
                                startIcon={<Add />}
                                onClick={() => navigate('/teacher/messages')}
                            >
                                Send Announcement
                            </Button>
                        </CardContent>
                    </Card>

                    {/* Class Overview */}
                    {selectedClassId && (
                        <Card>
                            <CardContent>
                                <Typography variant="h6" fontWeight="bold" gutterBottom>
                                    Class Overview
                                </Typography>
                                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                                    <Box>
                                        <Typography variant="body2" color="text.secondary">
                                            Total Students
                                        </Typography>
                                        <Typography variant="h5" fontWeight="bold">
                                            {classes?.find(c => c.id === selectedClassId)?.studentCount || 0}
                                        </Typography>
                                    </Box>
                                    <Divider />
                                    <Box>
                                        <Typography variant="body2" color="text.secondary">
                                            Average Attendance
                                        </Typography>
                                        <Typography variant="h5" fontWeight="bold" color="success.main">
                                            94%
                                        </Typography>
                                    </Box>
                                    <Divider />
                                    <Box>
                                        <Typography variant="body2" color="text.secondary">
                                            Class Average
                                        </Typography>
                                        <Typography variant="h5" fontWeight="bold" color="primary.main">
                                            B+
                                        </Typography>
                                    </Box>
                                </Box>
                            </CardContent>
                        </Card>
                    )}
                </Grid>
            </Grid>
        </Box>
    );
}

// Subcomponents
interface StatCardProps {
    icon: React.ReactNode;
    value: number;
    label: string;
    loading?: boolean;
    badge?: number;
}

function StatCard({ icon, value, label, loading, badge }: StatCardProps) {
    if (loading) {
        return (
            <Paper sx={{ p: 2, textAlign: 'center' }}>
                <Skeleton variant="circular" width={40} height={40} sx={{ mx: 'auto', mb: 1 }} />
                <Skeleton variant="text" width={40} sx={{ mx: 'auto' }} />
                <Skeleton variant="text" width={80} sx={{ mx: 'auto' }} />
            </Paper>
        );
    }

    return (
        <Paper sx={{ p: 2, textAlign: 'center', position: 'relative' }}>
            {badge !== undefined && badge > 0 && (
                <Badge badgeContent={badge} color="error" sx={{ position: 'absolute', top: 8, right: 8 }} />
            )}
            <Box sx={{ mb: 1 }}>{icon}</Box>
            <Typography variant="h5" fontWeight="bold">
                {value}
            </Typography>
            <Typography variant="caption" color="text.secondary">
                {label}
            </Typography>
        </Paper>
    );
}

interface QuickActionButtonProps {
    icon: React.ReactNode;
    label: string;
    onClick: () => void;
}

function QuickActionButton({ icon, label, onClick }: QuickActionButtonProps) {
    return (
        <Button
            variant="contained"
            startIcon={icon}
            onClick={onClick}
            sx={{
                bgcolor: 'rgba(255,255,255,0.2)',
                color: 'inherit',
                '&:hover': {
                    bgcolor: 'rgba(255,255,255,0.3)',
                },
            }}
        >
            {label}
        </Button>
    );
}
