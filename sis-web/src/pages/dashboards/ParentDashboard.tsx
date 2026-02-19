import React, { useState, useEffect } from 'react';
import {
    Box,
    Typography,
    Grid2,
    Paper,
    Card,
    CardContent,
    Avatar,
    Chip,
    Button,
    IconButton,
    Badge,
    LinearProgress,
    Alert,
    Divider,
    List,
    ListItem,
    ListItemText,
    ListItemAvatar,
    useTheme,
    useMediaQuery,
} from '@mui/material';
import {
    Welcome,
    Payment,
    CalendarMonth,
    School,
    Notifications,
    TrendingUp,
    TrendingDown,
    AccessTime,
    CheckCircle,
    Warning,
    ChevronRight,
    Menu,
    Grade,
    Flag,
    Message,
} from '@mui/icons-material';
import { useNavigate } from 'react-router-dom';
import {
    useMyChildren,
    useChildProgress,
    useChildGrades,
    useInvoices,
    useFamilyLedger,
    useEvents,
    useNotifications,
    useMarkNotificationRead,
    useBehaviorSummary,
    useConferences,
} from '../../hooks/useParentData';
import { Child, Notification, Event, Grade as GradeType } from '../../types/parent';

// Welcome Header Component
const WelcomeHeader: React.FC<{
    children: Child[];
    selectedChildId: string;
    onChildChange: (childId: string) => void;
    parentName: string;
}> = ({ children, selectedChildId, onChildChange, parentName }) => {
    const selectedChild = children.find(c => c.id === selectedChildId);

    return (
        <Paper sx={{ p: 3, mb: 3, background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)', color: 'white' }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 2 }}>
                <Box>
                    <Typography variant="h4" gutterBottom fontWeight="bold">
                        Welcome back, {parentName}!
                    </Typography>
                    <Typography variant="body1" sx={{ opacity: 0.9 }}>
                        Here's what's happening with your family today
                    </Typography>
                </Box>
                {children.length > 1 && (
                    <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
                        {children.map((child) => (
                            <Chip
                                key={child.id}
                                avatar={<Avatar src={child.photoUrl}>{child.name.charAt(0)}</Avatar>}
                                label={child.name}
                                onClick={() => onChildChange(child.id)}
                                sx={{
                                    bgcolor: child.id === selectedChildId ? 'white' : 'rgba(255,255,255,0.2)',
                                    color: child.id === selectedChildId ? 'primary.main' : 'white',
                                    '&:hover': {
                                        bgcolor: child.id === selectedChildId ? 'white' : 'rgba(255,255,255,0.3)',
                                    },
                                }}
                            />
                        ))}
                    </Box>
                )}
            </Box>
            {selectedChild && (
                <Box sx={{ mt: 3, display: 'flex', alignItems: 'center', gap: 2, flexWrap: 'wrap' }}>
                    <Avatar
                        src={selectedChild.photoUrl}
                        sx={{ width: 64, height: 64, border: 3, borderColor: 'white' }}
                    >
                        {selectedChild.name.charAt(0)}
                    </Avatar>
                    <Box>
                        <Typography variant="h5" fontWeight="medium">{selectedChild.name}</Typography>
                        <Typography variant="body1" sx={{ opacity: 0.9 }}>
                            Grade {selectedChild.grade} - Section {selectedChild.section} • Roll #{selectedChild.rollNumber}
                        </Typography>
                    </Box>
                </Box>
            )}
        </Paper>
    );
};

// Quick Stats Component
const QuickStats: React.FC<{ childId: string }> = ({ childId }) => {
    const { data: progress, isLoading: progressLoading } = useChildProgress(childId);
    const { data: ledger, isLoading: ledgerLoading } = useFamilyLedger();
    const { data: behavior, isLoading: behaviorLoading } = useBehaviorSummary(childId);
    const { data: invoices } = useInvoices('unpaid');

    const outstandingAmount = invoices?.reduce((sum, inv) => sum + inv.balance, 0) || 0;

    if (progressLoading || ledgerLoading || behaviorLoading) {
        return <LinearProgress />;
    }

    return (
        <>
            <Grid2 size={{ xs: 6, sm: 3 }}>
                <Card>
                    <CardContent sx={{ textAlign: 'center' }}>
                        <AccessTime color="primary" sx={{ fontSize: 32, mb: 1 }} />
                        <Typography variant="h5" fontWeight="bold">
                            {progress?.attendanceRate || 0}%
                        </Typography>
                        <Typography variant="caption" color="textSecondary">Attendance</Typography>
                    </CardContent>
                </Card>
            </Grid2>
            <Grid2 size={{ xs: 6, sm: 3 }}>
                <Card>
                    <CardContent sx={{ textAlign: 'center' }}>
                        <Grade color="success" sx={{ fontSize: 32, mb: 1 }} />
                        <Typography variant="h5" fontWeight="bold">
                            {progress?.gpa?.toFixed(2) || 'N/A'}
                        </Typography>
                        <Typography variant="caption" color="textSecondary">Current GPA</Typography>
                    </CardContent>
                </Card>
            </Grid2>
            <Grid2 size={{ xs: 6, sm: 3 }}>
                <Card>
                    <CardContent sx={{ textAlign: 'center' }}>
                        <Payment color={outstandingAmount > 0 ? 'error' : 'success'} sx={{ fontSize: 32, mb: 1 }} />
                        <Typography variant="h5" fontWeight="bold" color={outstandingAmount > 0 ? 'error.main' : 'inherit'}>
                            ${outstandingAmount.toFixed(0)}
                        </Typography>
                        <Typography variant="caption" color="textSecondary">Pending Fees</Typography>
                    </CardContent>
                </Card>
            </Grid2>
            <Grid2 size={{ xs: 6, sm: 3 }}>
                <Card>
                    <CardContent sx={{ textAlign: 'center' }}>
                        <Flag color="warning" sx={{ fontSize: 32, mb: 1 }} />
                        <Typography variant="h5" fontWeight="bold">
                            {behavior?.totalMeritPoints || 0}
                        </Typography>
                        <Typography variant="caption" color="textSecondary">Merit Points</Typography>
                    </CardContent>
                </Card>
            </Grid2>
        </>
    );
};

// Recent Grades Component
const RecentGrades: React.FC<{ childId: string }> = ({ childId }) => {
    const { data: grades, isLoading } = useChildGrades(childId, 5);
    const navigate = useNavigate();

    if (isLoading) return <LinearProgress />;

    return (
        <Card sx={{ height: '100%' }}>
            <CardContent>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
                    <Typography variant="h6">
                        <Grade sx={{ mr: 1, verticalAlign: 'middle' }} />
                        Recent Grades
                    </Typography>
                    <Button size="small" onClick={() => navigate(`/parent/children/${childId}/progress`)}>
                        View All
                    </Button>
                </Box>
                {grades && grades.length > 0 ? (
                    <List dense>
                        {grades.map((grade, idx) => (
                            <React.Fragment key={grade.id}>
                                <ListItem>
                                    <ListItemText
                                        primary={
                                            <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                                                <Typography variant="body2" fontWeight="medium">{grade.assessmentName}</Typography>
                                                <Chip
                                                    size="small"
                                                    label={grade.grade}
                                                    color={grade.percentage >= 70 ? 'success' : grade.percentage >= 60 ? 'warning' : 'error'}
                                                />
                                            </Box>
                                        }
                                        secondary={`${grade.subject} • ${grade.score}/${grade.maxScore}`}
                                    />
                                </ListItem>
                                {idx < grades.length - 1 && <Divider />}
                            </React.Fragment>
                        ))}
                    </List>
                ) : (
                    <Typography variant="body2" color="textSecondary" align="center" sx={{ py: 4 }}>
                        No recent grades
                    </Typography>
                )}
            </CardContent>
        </Card>
    );
};

// Upcoming Events Component
const UpcomingEvents: React.FC = () => {
    const { data: events, isLoading } = useEvents(true);

    if (isLoading) return <LinearProgress />;

    return (
        <Card sx={{ height: '100%' }}>
            <CardContent>
                <Typography variant="h6" gutterBottom>
                    <CalendarMonth sx={{ mr: 1, verticalAlign: 'middle' }} />
                    Upcoming Events
                </Typography>
                {events && events.length > 0 ? (
                    <List dense>
                        {events.slice(0, 5).map((event, idx) => (
                            <React.Fragment key={event.id}>
                                <ListItem>
                                    <ListItemAvatar>
                                        <Avatar sx={{ bgcolor: 'primary.main' }}>
                                            <CalendarMonth />
                                        </Avatar>
                                    </ListItemAvatar>
                                    <ListItemText
                                        primary={event.title}
                                        secondary={
                                            <>
                                                {new Date(event.date).toLocaleDateString()}
                                                {event.time && ` at ${event.time}`}
                                                {event.location && ` • ${event.location}`}
                                            </>
                                        }
                                    />
                                </ListItem>
                                {idx < Math.min(events.length, 5) - 1 && <Divider />}
                            </React.Fragment>
                        ))}
                    </List>
                ) : (
                    <Typography variant="body2" color="textSecondary" align="center" sx={{ py: 4 }}>
                        No upcoming events
                    </Typography>
                )}
            </CardContent>
        </Card>
    );
};

// Notifications & Alerts Component
const NotificationsPanel: React.FC = () => {
    const { data: notifications, isLoading } = useNotifications();
    const markRead = useMarkNotificationRead();
    const navigate = useNavigate();

    const getNotificationIcon = (type: string) => {
        switch (type) {
            case 'grade': return <Grade color="success" />;
            case 'attendance': return <AccessTime color="warning" />;
            case 'behavior': return <Flag color="error" />;
            case 'fee': return <Payment color="error" />;
            case 'message': return <Message color="info" />;
            case 'conference': return <CalendarMonth color="primary" />;
            default: return <Notifications color="action" />;
        }
    };

    const handleNotificationClick = (notification: Notification) => {
        if (!notification.isRead) {
            markRead.mutate(notification.id);
        }
        if (notification.actionUrl) {
            navigate(notification.actionUrl);
        }
    };

    if (isLoading) return <LinearProgress />;

    const unreadCount = notifications?.filter(n => !n.isRead).length || 0;

    return (
        <Card sx={{ height: '100%' }}>
            <CardContent>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
                    <Typography variant="h6">
                        <Badge badgeContent={unreadCount} color="error">
                            <Notifications sx={{ mr: 1, verticalAlign: 'middle' }} />
                        </Badge>
                        Alerts & Notifications
                    </Typography>
                </Box>
                {notifications && notifications.length > 0 ? (
                    <List dense sx={{ maxHeight: 300, overflow: 'auto' }}>
                        {notifications.slice(0, 8).map((notification, idx) => (
                            <React.Fragment key={notification.id}>
                                <ListItem
                                    button
                                    onClick={() => handleNotificationClick(notification)}
                                    sx={{
                                        bgcolor: notification.isRead ? 'transparent' : 'action.hover',
                                        borderRadius: 1,
                                    }}
                                >
                                    <ListItemAvatar>
                                        <Avatar sx={{ width: 32, height: 32 }}>
                                            {getNotificationIcon(notification.type)}
                                        </Avatar>
                                    </ListItemAvatar>
                                    <ListItemText
                                        primary={
                                            <Typography variant="body2" fontWeight={notification.isRead ? 'normal' : 'bold'}>
                                                {notification.title}
                                            </Typography>
                                        }
                                        secondary={
                                            <>
                                                {notification.childName && `${notification.childName} • `}
                                                {new Date(notification.date).toLocaleDateString()}
                                            </>
                                        }
                                    />
                                </ListItem>
                                {idx < Math.min(notifications.length, 8) - 1 && <Divider />}
                            </React.Fragment>
                        ))}
                    </List>
                ) : (
                    <Typography variant="body2" color="textSecondary" align="center" sx={{ py: 4 }}>
                        No notifications
                    </Typography>
                )}
            </CardContent>
        </Card>
    );
};

// Upcoming Conferences Component
const UpcomingConferences: React.FC = () => {
    const { data: conferences, isLoading } = useConferences('scheduled');

    if (isLoading) return <LinearProgress />;

    return (
        <Card>
            <CardContent>
                <Typography variant="h6" gutterBottom>
                    <CalendarMonth sx={{ mr: 1, verticalAlign: 'middle' }} />
                    Upcoming Conferences
                </Typography>
                {conferences && conferences.length > 0 ? (
                    <Grid container spacing={2}>
                        {conferences.map((conference) => (
                            <Grid item xs={12} sm={6} key={conference.id}>
                                <Paper variant="outlined" sx={{ p: 2, borderLeft: 3, borderColor: 'primary.main' }}>
                                    <Typography variant="subtitle2">{conference.teacherName}</Typography>
                                    <Typography variant="body2" color="textSecondary">
                                        For: {conference.childName}
                                    </Typography>
                                    <Typography variant="body2">
                                        {new Date(conference.date).toLocaleDateString()} at {conference.time}
                                    </Typography>
                                    <Chip
                                        size="small"
                                        label={conference.type}
                                        variant="outlined"
                                        sx={{ mt: 1 }}
                                    />
                                </Paper>
                            </Grid>
                        ))}
                    </Grid>
                ) : (
                    <Typography variant="body2" color="textSecondary" align="center" sx={{ py: 3 }}>
                        No upcoming conferences
                    </Typography>
                )}
            </CardContent>
        </Card>
    );
};

// Pay Now Button Component
const PayNowButton: React.FC = () => {
    const { data: invoices } = useInvoices('unpaid');
    const navigate = useNavigate();

    const outstandingAmount = invoices?.reduce((sum, inv) => sum + inv.balance, 0) || 0;

    if (outstandingAmount === 0) return null;

    return (
        <Alert
            severity="warning"
            action={
                <Button
                    variant="contained"
                    color="warning"
                    size="small"
                    onClick={() => navigate('/parent/fees')}
                    startIcon={<Payment />}
                >
                    Pay Now
                </Button>
            }
            sx={{ mb: 3 }}
        >
            <AlertTitle>Outstanding Fees</AlertTitle>
            You have ${outstandingAmount.toFixed(2)} in unpaid fees.
        </Alert>
    );
};

export default function ParentDashboard() {
    const theme = useTheme();
    const isMobile = useMediaQuery(theme.breakpoints.down('md'));
    const navigate = useNavigate();

    const { data: children, isLoading: childrenLoading } = useMyChildren();
    const [selectedChildId, setSelectedChildId] = useState<string>('');

    // Set first child as selected when data loads
    useEffect(() => {
        if (children && children.length > 0 && !selectedChildId) {
            setSelectedChildId(children[0].id);
        }
    }, [children, selectedChildId]);

    if (childrenLoading) {
        return (
            <Box sx={{ p: 3 }}>
                <LinearProgress />
            </Box>
        );
    }

    if (!children || children.length === 0) {
        return (
            <Box sx={{ p: 3 }}>
                <Alert severity="info">
                    <AlertTitle>No Children Found</AlertTitle>
                    You don't have any children enrolled in the system. Please contact the school administration.
                </Alert>
            </Box>
        );
    }

    return (
        <Box sx={{ p: { xs: 1, sm: 2, md: 3 } }}>
            {/* Welcome Header */}
            <WelcomeHeader
                children={children}
                selectedChildId={selectedChildId}
                onChildChange={setSelectedChildId}
                parentName="Parent" // TODO: Get from auth store
            />

            {/* Pay Now Alert */}
            <PayNowButton />

            {/* Quick Stats */}
            <Box sx={{ mb: 3 }}>
                <Grid2 container spacing={2}>
                    <QuickStats childId={selectedChildId} />
                </Grid2>
            </Box>

            {/* Main Content Grid */}
            <Grid2 container spacing={3}>
                {/* Left Column */}
                <Grid2 size={{ xs: 12, lg: 8 }}>
                    <Grid2 container spacing={3}>
                        <Grid2 size={{ xs: 12, md: 6 }}>
                            <RecentGrades childId={selectedChildId} />
                        </Grid2>
                        <Grid2 size={{ xs: 12, md: 6 }}>
                            <UpcomingEvents />
                        </Grid2>
                        <Grid2 size={{ xs: 12 }}>
                            <UpcomingConferences />
                        </Grid2>
                    </Grid2>
                </Grid2>

                {/* Right Column */}
                <Grid2 size={{ xs: 12, lg: 4 }}>
                    <NotificationsPanel />
                </Grid2>
            </Grid2>

            {/* Quick Actions */}
            <Paper sx={{ p: 2, mt: 3 }}>
                <Typography variant="subtitle1" gutterBottom>Quick Actions</Typography>
                <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap' }}>
                    <Button
                        variant="outlined"
                        startIcon={<Payment />}
                        onClick={() => navigate('/parent/fees')}
                    >
                        Pay Fees
                    </Button>
                    <Button
                        variant="outlined"
                        startIcon={<CalendarMonth />}
                        onClick={() => navigate('/parent/attendance')}
                    >
                        View Attendance
                    </Button>
                    <Button
                        variant="outlined"
                        startIcon={<Flag />}
                        onClick={() => navigate('/parent/behavior')}
                    >
                        Behavior Report
                    </Button>
                    <Button
                        variant="outlined"
                        startIcon={<Message />}
                        onClick={() => navigate('/parent/messages')}
                    >
                        Messages
                    </Button>
                </Box>
            </Paper>
        </Box>
    );
}
