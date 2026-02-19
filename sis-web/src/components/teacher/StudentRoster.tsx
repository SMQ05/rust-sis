import { useState, useMemo } from 'react';
import {
    Box,
    Typography,
    Paper,
    Grid,
    Card,
    CardContent,
    CardActions,
    Avatar,
    Button,
    Chip,
    IconButton,
    TextField,
    Dialog,
    DialogTitle,
    DialogContent,
    DialogActions,
    List,
    ListItem,
    ListItemText,
    ListItemIcon,
    MenuItem,
    Divider,
    Tooltip,
    Alert,
    Skeleton,
    Badge,
    Tabs,
    Tab,
    Table,
    TableBody,
    TableCell,
    TableContainer,
    TableHead,
    TableRow,
    FormControlLabel,
    Switch,
} from '@mui/material';
import {
    Search,
    Person,
    Email,
    Phone,
    Grade,
    Warning,
    Add,
    Visibility,
    Mail,
    Phone as PhoneIcon,
    ContactPage,
    School,
    CalendarMonth,
    Accessibility,
    MoreVert,
    FilterList,
} from '@mui/icons-material';
import { useTeacherStore } from '../../stores/teacherStore';
import { useClassStudents, useCreateBehaviorIncident, Student, BehaviorIncident } from '../../hooks/useTeacherData';
import { useRBAC } from '../../hooks/useRBAC';

const BEHAVIOR_CATEGORIES = [
    { value: 'academic', label: 'Academic' },
    { value: 'behavior', label: 'Behavior' },
    { value: 'attendance', label: 'Attendance' },
    { value: 'participation', label: 'Participation' },
    { value: 'other', label: 'Other' },
];

const BEHAVIOR_SEVERITIES = [
    { value: 'low', label: 'Low', color: 'info' as const },
    { value: 'medium', label: 'Medium', color: 'warning' as const },
    { value: 'high', label: 'High', color: 'error' as const },
];

interface StudentGradesSnapshot {
    assignment: string;
    score: number;
    maxScore: number;
    date: string;
}

// Generate mock grades for demo
const generateMockGrades = (studentId: string): StudentGradesSnapshot[] => {
    return [
        { assignment: 'Math Quiz 1', score: 85, maxScore: 100, date: '2024-01-15' },
        { assignment: 'Homework #3', score: 100, maxScore: 100, date: '2024-01-14' },
        { assignment: 'Science Lab', score: 90, maxScore: 100, date: '2024-01-12' },
        { assignment: 'English Essay', score: 78, maxScore: 100, date: '2024-01-10' },
        { assignment: 'History Test', score: 92, maxScore: 100, date: '2024-01-08' },
    ];
};

export default function StudentRoster() {
    const { selectedClassId, studentSearchQuery, setStudentSearchQuery, showIEPOnly, setShowIEPOnly } = useTeacherStore();
    const { can } = useRBAC();
    const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
    const [selectedStudent, setSelectedStudent] = useState<Student | null>(null);
    const [profileOpen, setProfileOpen] = useState(false);
    const [behaviorOpen, setBehaviorOpen] = useState(false);
    const [gradesOpen, setGradesOpen] = useState(false);
    const [activeTab, setActiveTab] = useState(0);

    // Behavior form state
    const [behaviorForm, setBehaviorForm] = useState({
        type: 'negative' as 'positive' | 'negative',
        category: 'behavior' as string,
        description: '',
        severity: 'medium' as 'low' | 'medium' | 'high',
        actionTaken: '',
        parentNotified: false,
    });

    // Data fetching
    const { data: students, isLoading } = useClassStudents(selectedClassId);
    const createBehaviorIncident = useCreateBehaviorIncident();

    // Filter students
    const filteredStudents = useMemo(() => {
        if (!students) return [];
        
        let filtered = students;
        
        if (showIEPOnly) {
            filtered = filtered.filter((s) => s.hasIEP);
        }
        
        if (studentSearchQuery) {
            filtered = filtered.filter(
                (s) =>
                    s.firstName.toLowerCase().includes(studentSearchQuery.toLowerCase()) ||
                    s.lastName.toLowerCase().includes(studentSearchQuery.toLowerCase()) ||
                    s.rollNumber.toLowerCase().includes(studentSearchQuery.toLowerCase())
            );
        }
        
        return filtered;
    }, [students, studentSearchQuery, showIEPOnly]);

    const handleViewProfile = (student: Student) => {
        setSelectedStudent(student);
        setProfileOpen(true);
    };

    const handleAddBehavior = (student: Student) => {
        setSelectedStudent(student);
        setBehaviorForm({
            type: 'negative',
            category: 'behavior',
            description: '',
            severity: 'medium',
            actionTaken: '',
            parentNotified: false,
        });
        setBehaviorOpen(true);
    };

    const handleViewGrades = (student: Student) => {
        setSelectedStudent(student);
        setGradesOpen(true);
    };

    const handleSaveBehavior = async () => {
        if (!selectedStudent || !selectedClassId) return;

        await createBehaviorIncident.mutateAsync({
            studentId: selectedStudent.id,
            type: behaviorForm.type,
            category: behaviorForm.category,
            description: behaviorForm.description,
            severity: behaviorForm.severity,
            actionTaken: behaviorForm.actionTaken,
            parentNotified: behaviorForm.parentNotified,
        });

        setBehaviorOpen(false);
    };

    const handleContactParent = (method: 'email' | 'phone') => {
        if (!selectedStudent) return;
        
        if (method === 'email') {
            window.location.href = `mailto:${selectedStudent.parentEmail}`;
        } else {
            window.location.href = `tel:${selectedStudent.parentPhone}`;
        }
    };

    const calculateAverage = (grades: StudentGradesSnapshot[]) => {
        if (grades.length === 0) return 0;
        const total = grades.reduce((sum, g) => sum + (g.score / g.maxScore) * 100, 0);
        return total / grades.length;
    };

    if (!selectedClassId) {
        return (
            <Alert severity="warning">
                Please select a class to view the student roster.
            </Alert>
        );
    }

    if (isLoading) {
        return (
            <Box>
                <Skeleton variant="rectangular" height={60} sx={{ mb: 2 }} />
                <Grid container spacing={2}>
                    {[1, 2, 3, 4, 5, 6].map((i) => (
                        <Grid item xs={12} sm={6} md={4} key={i}>
                            <Skeleton variant="rectangular" height={200} />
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
                    <Typography variant="h6" fontWeight="bold">
                        Student Roster
                        <Chip label={`${filteredStudents.length} students`} size="small" sx={{ ml: 2 }} />
                    </Typography>

                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                        <FormControlLabel
                            control={
                                <Switch
                                    checked={showIEPOnly}
                                    onChange={(e) => setShowIEPOnly(e.target.checked)}
                                />
                            }
                            label="IEP Students Only"
                        />
                        
                        <TextField
                            placeholder="Search students..."
                            size="small"
                            value={studentSearchQuery}
                            onChange={(e) => setStudentSearchQuery(e.target.value)}
                            InputProps={{ startAdornment: <Search sx={{ mr: 1, color: 'text.secondary' }} /> }}
                        />

                        <Tabs
                            value={viewMode}
                            onChange={(_, value) => setViewMode(value)}
                            size="small"
                        >
                            <Tab value="grid" label="Grid" />
                            <Tab value="list" label="List" />
                        </Tabs>
                    </Box>
                </Box>
            </Paper>

            {/* Grid View */}
            {viewMode === 'grid' && (
                <Grid container spacing={2}>
                    {filteredStudents.map((student) => (
                        <Grid item xs={12} sm={6} md={4} lg={3} key={student.id}>
                            <Card variant="outlined" sx={{ position: 'relative' }}>
                                {student.hasIEP && (
                                    <Tooltip title="IEP - Individualized Education Program">
                                        <Chip
                                            icon={<Accessibility />}
                                            label="IEP"
                                            size="small"
                                            color="info"
                                            sx={{ position: 'absolute', top: 8, right: 8 }}
                                        />
                                    </Tooltip>
                                )}
                                <CardContent>
                                    <Box sx={{ textAlign: 'center', mb: 2 }}>
                                        <Badge
                                            overlap="circular"
                                            anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
                                            badgeContent={
                                                <Box
                                                    sx={{
                                                        width: 12,
                                                        height: 12,
                                                        bgcolor: 'success.main',
                                                        borderRadius: '50%',
                                                        border: 2,
                                                        borderColor: 'background.paper',
                                                    }}
                                                />
                                            }
                                        >
                                            <Avatar
                                                src={student.photoUrl}
                                                sx={{ width: 80, height: 80, mx: 'auto' }}
                                            >
                                                {student.firstName[0]}{student.lastName[0]}
                                            </Avatar>
                                        </Badge>
                                        <Typography variant="h6" fontWeight="bold" sx={{ mt: 1 }}>
                                            {student.firstName} {student.lastName}
                                        </Typography>
                                        <Typography variant="body2" color="text.secondary">
                                            Roll: {student.rollNumber}
                                        </Typography>
                                        <Typography variant="caption" color="text.secondary" display="block">
                                            {student.email}
                                        </Typography>
                                    </Box>

                                    <Divider sx={{ my: 1 }} />

                                    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                        <Box>
                                            <Typography variant="caption" color="text.secondary">
                                                Parent
                                            </Typography>
                                            <Typography variant="body2" fontWeight="medium">
                                                {student.parentName}
                                            </Typography>
                                        </Box>
                                        <Box sx={{ display: 'flex', gap: 0.5 }}>
                                            <Tooltip title="Email Parent">
                                                <IconButton
                                                    size="small"
                                                    onClick={() => handleContactParent('email')}
                                                >
                                                    <Mail fontSize="small" />
                                                </IconButton>
                                            </Tooltip>
                                            <Tooltip title="Call Parent">
                                                <IconButton
                                                    size="small"
                                                    onClick={() => handleContactParent('phone')}
                                                >
                                                    <Phone fontSize="small" />
                                                </IconButton>
                                            </Tooltip>
                                        </Box>
                                    </Box>
                                </CardContent>
                                <CardActions sx={{ justifyContent: 'space-between' }}>
                                    <Button
                                        size="small"
                                        startIcon={<Visibility />}
                                        onClick={() => handleViewProfile(student)}
                                    >
                                        Profile
                                    </Button>
                                    <Box>
                                        <Button
                                            size="small"
                                            startIcon={<Grade />}
                                            onClick={() => handleViewGrades(student)}
                                            sx={{ mr: 1 }}
                                        >
                                            Grades
                                        </Button>
                                        <Button
                                            size="small"
                                            color="warning"
                                            startIcon={<Warning />}
                                            onClick={() => handleAddBehavior(student)}
                                        >
                                            Incident
                                        </Button>
                                    </Box>
                                </CardActions>
                            </Card>
                        </Grid>
                    ))}
                </Grid>
            )}

            {/* List View */}
            {viewMode === 'list' && (
                <TableContainer component={Paper} variant="outlined">
                    <Table size="small">
                        <TableHead>
                            <TableRow>
                                <TableCell>Student</TableCell>
                                <TableCell>Roll #</TableCell>
                                <TableCell>Parent</TableCell>
                                <TableCell>IEP</TableCell>
                                <TableCell align="right">Actions</TableCell>
                            </TableRow>
                        </TableHead>
                        <TableBody>
                            {filteredStudents.map((student) => (
                                <TableRow key={student.id} hover>
                                    <TableCell>
                                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                                            <Avatar src={student.photoUrl} sx={{ width: 40, height: 40 }}>
                                                {student.firstName[0]}
                                            </Avatar>
                                            <Box>
                                                <Typography variant="body2" fontWeight="medium">
                                                    {student.firstName} {student.lastName}
                                                </Typography>
                                                <Typography variant="caption" color="text.secondary">
                                                    {student.email}
                                                </Typography>
                                            </Box>
                                        </Box>
                                    </TableCell>
                                    <TableCell>{student.rollNumber}</TableCell>
                                    <TableCell>
                                        <Typography variant="body2">{student.parentName}</Typography>
                                        <Typography variant="caption" color="text.secondary">
                                            {student.parentPhone}
                                        </Typography>
                                    </TableCell>
                                    <TableCell>
                                        {student.hasIEP && (
                                            <Chip icon={<Accessibility />} label="IEP" size="small" color="info" />
                                        )}
                                    </TableCell>
                                    <TableCell align="right">
                                        <Button
                                            size="small"
                                            startIcon={<Visibility />}
                                            onClick={() => handleViewProfile(student)}
                                        >
                                            View
                                        </Button>
                                        <Button
                                            size="small"
                                            startIcon={<Mail />}
                                            onClick={() => handleContactParent('email')}
                                        >
                                            Contact
                                        </Button>
                                        <Button
                                            size="small"
                                            color="warning"
                                            startIcon={<Warning />}
                                            onClick={() => handleAddBehavior(student)}
                                        >
                                            Incident
                                        </Button>
                                    </TableCell>
                                </TableRow>
                            ))}
                        </TableBody>
                    </Table>
                </TableContainer>
            )}

            {/* Profile Dialog */}
            <Dialog open={profileOpen} onClose={() => setProfileOpen(false)} maxWidth="sm" fullWidth>
                <DialogTitle>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                        <Avatar src={selectedStudent?.photoUrl} sx={{ width: 60, height: 60 }}>
                            {selectedStudent?.firstName[0]}
                        </Avatar>
                        <Box>
                            <Typography variant="h6">
                                {selectedStudent?.firstName} {selectedStudent?.lastName}
                            </Typography>
                            <Typography variant="body2" color="text.secondary">
                                Roll: {selectedStudent?.rollNumber}
                            </Typography>
                        </Box>
                    </Box>
                </DialogTitle>
                <DialogContent>
                    <Tabs value={activeTab} onChange={(_, v) => setActiveTab(v)} sx={{ mb: 2 }}>
                        <Tab label="Info" />
                        <Tab label="Contact" />
                        <Tab label="IEP" />
                    </Tabs>

                    {activeTab === 0 && (
                        <List dense>
                            <ListItem>
                                <ListItemIcon><Person /></ListItemIcon>
                                <ListItemText primary="Full Name" secondary={`${selectedStudent?.firstName} ${selectedStudent?.lastName}`} />
                            </ListItem>
                            <ListItem>
                                <ListItemIcon><Email /></ListItemIcon>
                                <ListItemText primary="Email" secondary={selectedStudent?.email} />
                            </ListItem>
                            <ListItem>
                                <ListItemIcon><CalendarMonth /></ListItemIcon>
                                <ListItemText primary="Date of Birth" secondary={selectedStudent?.dateOfBirth} />
                            </ListItem>
                            <ListItem>
                                <ListItemIcon><School /></ListItemIcon>
                                <ListItemText primary="Gender" secondary={selectedStudent?.gender} />
                            </ListItem>
                        </List>
                    )}

                    {activeTab === 1 && (
                        <List dense>
                            <ListItem>
                                <ListItemIcon><Person /></ListItemIcon>
                                <ListItemText primary="Parent/Guardian" secondary={selectedStudent?.parentName} />
                            </ListItem>
                            <ListItem>
                                <ListItemIcon><Email /></ListItemIcon>
                                <ListItemText primary="Parent Email" secondary={selectedStudent?.parentEmail} />
                            </ListItem>
                            <ListItem>
                                <ListItemIcon><Phone /></ListItemIcon>
                                <ListItemText primary="Parent Phone" secondary={selectedStudent?.parentPhone} />
                            </ListItem>
                            <ListItem>
                                <ListItemIcon><Phone /></ListItemIcon>
                                <ListItemText primary="Emergency Contact" secondary={selectedStudent?.emergencyContact} />
                            </ListItem>
                        </List>
                    )}

                    {activeTab === 2 && (
                        <Box>
                            {selectedStudent?.hasIEP ? (
                                <Alert severity="info" sx={{ mb: 2 }}>
                                    This student has an Individualized Education Program (IEP)
                                </Alert>
                            ) : (
                                <Alert severity="info">No IEP on file for this student</Alert>
                            )}
                            {selectedStudent?.iepDetails && (
                                <Paper variant="outlined" sx={{ p: 2 }}>
                                    <Typography variant="subtitle2" gutterBottom>
                                        IEP Details
                                    </Typography>
                                    <Typography variant="body2">{selectedStudent.iepDetails}</Typography>
                                </Paper>
                            )}
                        </Box>
                    )}
                </DialogContent>
                <DialogActions>
                    <Button onClick={() => setProfileOpen(false)}>Close</Button>
                    <Button
                        variant="contained"
                        startIcon={<Mail />}
                        onClick={() => handleContactParent('email')}
                    >
                        Contact Parent
                    </Button>
                </DialogActions>
            </Dialog>

            {/* Behavior Incident Dialog */}
            <Dialog open={behaviorOpen} onClose={() => setBehaviorOpen(false)} maxWidth="sm" fullWidth>
                <DialogTitle>
                    Add Behavior Incident
                    <Typography variant="subtitle2" color="text.secondary">
                        {selectedStudent?.firstName} {selectedStudent?.lastName}
                    </Typography>
                </DialogTitle>
                <DialogContent>
                    <Grid container spacing={2} sx={{ mt: 0.5 }}>
                        <Grid item xs={6}>
                            <TextField
                                select
                                label="Type"
                                fullWidth
                                value={behaviorForm.type}
                                onChange={(e) => setBehaviorForm({ ...behaviorForm, type: e.target.value as any })}
                            >
                                <MenuItem value="positive">Positive</MenuItem>
                                <MenuItem value="negative">Negative</MenuItem>
                            </TextField>
                        </Grid>
                        <Grid item xs={6}>
                            <TextField
                                select
                                label="Category"
                                fullWidth
                                value={behaviorForm.category}
                                onChange={(e) => setBehaviorForm({ ...behaviorForm, category: e.target.value })}
                            >
                                {BEHAVIOR_CATEGORIES.map((cat) => (
                                    <MenuItem key={cat.value} value={cat.value}>
                                        {cat.label}
                                    </MenuItem>
                                ))}
                            </TextField>
                        </Grid>
                        <Grid item xs={12}>
                            <TextField
                                select
                                label="Severity"
                                fullWidth
                                value={behaviorForm.severity}
                                onChange={(e) => setBehaviorForm({ ...behaviorForm, severity: e.target.value as any })}
                            >
                                {BEHAVIOR_SEVERITIES.map((sev) => (
                                    <MenuItem key={sev.value} value={sev.value}>
                                        {sev.label}
                                    </MenuItem>
                                ))}
                            </TextField>
                        </Grid>
                        <Grid item xs={12}>
                            <TextField
                                label="Description"
                                multiline
                                rows={3}
                                fullWidth
                                required
                                value={behaviorForm.description}
                                onChange={(e) => setBehaviorForm({ ...behaviorForm, description: e.target.value })}
                                placeholder="Describe the incident or behavior..."
                            />
                        </Grid>
                        <Grid item xs={12}>
                            <TextField
                                label="Action Taken"
                                multiline
                                rows={2}
                                fullWidth
                                value={behaviorForm.actionTaken}
                                onChange={(e) => setBehaviorForm({ ...behaviorForm, actionTaken: e.target.value })}
                                placeholder="What action was taken in response?"
                            />
                        </Grid>
                        <Grid item xs={12}>
                            <FormControlLabel
                                control={
                                    <Switch
                                        checked={behaviorForm.parentNotified}
                                        onChange={(e) => setBehaviorForm({ ...behaviorForm, parentNotified: e.target.checked })}
                                    />
                                }
                                label="Parent has been notified"
                            />
                        </Grid>
                    </Grid>
                </DialogContent>
                <DialogActions>
                    <Button onClick={() => setBehaviorOpen(false)}>Cancel</Button>
                    <Button
                        variant="contained"
                        color="warning"
                        onClick={handleSaveBehavior}
                        disabled={!behaviorForm.description || createBehaviorIncident.isPending}
                    >
                        {createBehaviorIncident.isPending ? 'Saving...' : 'Record Incident'}
                    </Button>
                </DialogActions>
            </Dialog>

            {/* Grades Snapshot Dialog */}
            <Dialog open={gradesOpen} onClose={() => setGradesOpen(false)} maxWidth="sm" fullWidth>
                <DialogTitle>
                    Recent Grades
                    <Typography variant="subtitle2" color="text.secondary">
                        {selectedStudent?.firstName} {selectedStudent?.lastName}
                    </Typography>
                </DialogTitle>
                <DialogContent>
                    {selectedStudent && (
                        <>
                            <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 2 }}>
                                <Typography variant="h4" fontWeight="bold" color="primary">
                                    {calculateAverage(generateMockGrades(selectedStudent.id)).toFixed(1)}%
                                </Typography>
                                <Chip
                                    label={calculateAverage(generateMockGrades(selectedStudent.id)) >= 80 ? 'Good Standing' : 'Needs Improvement'}
                                    color={calculateAverage(generateMockGrades(selectedStudent.id)) >= 80 ? 'success' : 'warning'}
                                />
                            </Box>
                            <Table size="small">
                                <TableHead>
                                    <TableRow>
                                        <TableCell>Assignment</TableCell>
                                        <TableCell align="right">Score</TableCell>
                                        <TableCell align="right">%</TableCell>
                                    </TableRow>
                                </TableHead>
                                <TableBody>
                                    {generateMockGrades(selectedStudent.id).map((grade, idx) => (
                                        <TableRow key={idx}>
                                            <TableCell>
                                                <Typography variant="body2">{grade.assignment}</Typography>
                                                <Typography variant="caption" color="text.secondary">
                                                    {grade.date}
                                                </Typography>
                                            </TableCell>
                                            <TableCell align="right">
                                                {grade.score} / {grade.maxScore}
                                            </TableCell>
                                            <TableCell align="right">
                                                <Typography
                                                    variant="body2"
                                                    fontWeight="medium"
                                                    color={(grade.score / grade.maxScore) >= 0.6 ? 'success.main' : 'error.main'}
                                                >
                                                    {((grade.score / grade.maxScore) * 100).toFixed(0)}%
                                                </Typography>
                                            </TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        </>
                    )}
                </DialogContent>
                <DialogActions>
                    <Button onClick={() => setGradesOpen(false)}>Close</Button>
                    <Button variant="contained" onClick={() => setGradesOpen(false)}>
                        View Full Gradebook
                    </Button>
                </DialogActions>
            </Dialog>
        </Box>
    );
}
