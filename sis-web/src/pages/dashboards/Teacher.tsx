import { useState } from 'react';
import { Box, Typography, Grid, Paper, Card, CardContent, Button, Chip } from '@mui/material';
import { CalendarMonth, Assignment, CheckCircle } from '@mui/icons-material';

export default function TeacherDashboard() {
    const [activeClass, setActiveClass] = useState<string | null>(null);

    // Mock Data
    const schedule = [
        { id: '1', time: '09:00 AM', class: 'Class 10-A', subject: 'Mathematics', status: 'Upcoming' },
        { id: '2', time: '10:30 AM', class: 'Class 9-B', subject: 'Physics', status: 'Pending Attendance' },
        { id: '3', time: '01:00 PM', class: 'Class 10-A', subject: 'Mathematics', status: 'Done' },
    ];

    return (
        <Box sx={{ p: 3 }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 4 }}>
                <Typography variant="h4">Teacher Dashboard</Typography>
                <Button variant="contained" startIcon={<Assignment />}>Create Assignment</Button>
            </Box>

            <Grid container spacing={3}>
                {/* Left Column: Schedule & Classes */}
                <Grid item xs={12} md={8}>
                    <Card sx={{ mb: 3 }}>
                        <CardContent>
                            <Typography variant="h6" gutterBottom>Today's Schedule</Typography>
                            {schedule.map((cls) => (
                                <Paper
                                    key={cls.id}
                                    variant="outlined"
                                    sx={{ p: 2, mb: 1, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}
                                >
                                    <Box>
                                        <Typography variant="subtitle1" fontWeight="bold">{cls.time} — {cls.subject}</Typography>
                                        <Typography variant="body2" color="textSecondary">{cls.class}</Typography>
                                    </Box>
                                    <Box>
                                        {cls.status === 'Pending Attendance' ? (
                                            <Button variant="outlined" startIcon={<CalendarMonth />} size="small" color="warning">
                                                Take Attendance
                                            </Button>
                                        ) : (
                                            <Chip label={cls.status} size="small" color={cls.status === 'Done' ? 'default' : 'primary'} />
                                        )}
                                    </Box>
                                </Paper>
                            ))}
                        </CardContent>
                    </Card>

                    <Card>
                        <CardContent>
                            <Typography variant="h6" gutterBottom>Pending Grading</Typography>
                            <Typography color="textSecondary">No pending assignments to grade.</Typography>
                        </CardContent>
                    </Card>
                </Grid>

                {/* Right Column: Alerts & Quick Actions */}
                <Grid item xs={12} md={4}>
                    <Card sx={{ mb: 3, bgcolor: 'primary.light', color: 'primary.contrastText' }}>
                        <CardContent>
                            <Typography variant="h6">Hardware Token Connected</Typography>
                            <Typography variant="body2">NFC Reader is active. You can take biometric attendance.</Typography>
                        </CardContent>
                    </Card>

                    <Paper sx={{ p: 2 }}>
                        <Typography variant="subtitle2" gutterBottom>Quick Actions</Typography>
                        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                            <Button variant="outlined" fullWidth startIcon={<CheckCircle />}>Mark Bulk Attendance</Button>
                            <Button variant="outlined" fullWidth startIcon={<Assignment />}>Post Homework</Button>
                        </Box>
                    </Paper>
                </Grid>
            </Grid>
        </Box>
    );
}
