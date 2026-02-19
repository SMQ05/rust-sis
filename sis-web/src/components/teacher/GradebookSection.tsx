import { useState, useMemo, useCallback } from 'react';
import {
    Box,
    Typography,
    Paper,
    Table,
    TableBody,
    TableCell,
    TableContainer,
    TableHead,
    TableRow,
    TextField,
    Button,
    ButtonGroup,
    IconButton,
    MenuItem,
    Select,
    FormControl,
    InputLabel,
    Chip,
    Dialog,
    DialogTitle,
    DialogContent,
    DialogActions,
    Tooltip,
    Skeleton,
    Alert,
    ToggleButton,
    ToggleButtonGroup,
} from '@mui/material';
import {
    Search,
    FilterList,
    Download,
    Add,
    Edit,
    Calculate,
    TrendingUp,
    TrendingDown,
    Remove,
    Save,
    MoreVert,
} from '@mui/icons-material';
import { useTeacherStore } from '../../stores/teacherStore';
import {
    useClassStudents,
    useClassAssignments,
    useGradebookData,
    useUpdateGrades,
    GradebookEntry,
    Assignment,
} from '../../hooks/useTeacherData';
import { useRBAC } from '../../hooks/useRBAC';

type GradeFilter = 'all' | 'homework' | 'quiz' | 'test' | 'project' | 'lab' | 'participation';

const GRADE_FILTERS: { value: GradeFilter; label: string }[] = [
    { value: 'all', label: 'All Types' },
    { value: 'homework', label: 'Homework' },
    { value: 'quiz', label: 'Quiz' },
    { value: 'test', label: 'Test' },
    { value: 'project', label: 'Project' },
    { value: 'lab', label: 'Lab' },
    { value: 'participation', label: 'Participation' },
];

const getLetterGrade = (percentage: number): string => {
    if (percentage >= 97) return 'A+';
    if (percentage >= 93) return 'A';
    if (percentage >= 90) return 'A-';
    if (percentage >= 87) return 'B+';
    if (percentage >= 83) return 'B';
    if (percentage >= 80) return 'B-';
    if (percentage >= 77) return 'C+';
    if (percentage >= 73) return 'C';
    if (percentage >= 70) return 'C-';
    if (percentage >= 67) return 'D+';
    if (percentage >= 65) return 'D';
    return 'F';
};

const getGradeColor = (grade: string): 'success' | 'warning' | 'error' | 'default' => {
    if (grade.startsWith('A')) return 'success';
    if (grade.startsWith('B')) return 'success';
    if (grade.startsWith('C')) return 'warning';
    return 'error';
};

interface EditableCellProps {
    value: number | null;
    maxScore: number;
    onSave: (value: number | null) => void;
}

function EditableCell({ value, maxScore, onSave }: EditableCellProps) {
    const [isEditing, setIsEditing] = useState(false);
    const [editValue, setEditValue] = useState(value?.toString() || '');

    const handleSave = () => {
        const numValue = editValue === '' ? null : parseFloat(editValue);
        if (numValue === null || (numValue >= 0 && numValue <= maxScore)) {
            onSave(numValue);
        }
        setIsEditing(false);
    };

    const handleKeyDown = (e: React.KeyboardEvent) => {
        if (e.key === 'Enter') {
            handleSave();
        } else if (e.key === 'Escape') {
            setIsEditing(false);
            setEditValue(value?.toString() || '');
        }
    };

    if (isEditing) {
        return (
            <TextField
                type="number"
                size="small"
                autoFocus
                value={editValue}
                onChange={(e) => setEditValue(e.target.value)}
                onBlur={handleSave}
                onKeyDown={handleKeyDown}
                inputProps={{ min: 0, max: maxScore, step: 0.5 }}
                sx={{ width: 70 }}
            />
        );
    }

    const percentage = value !== null ? (value / maxScore) * 100 : null;

    return (
        <Box
            onClick={() => setIsEditing(true)}
            sx={{
                cursor: 'pointer',
                minWidth: 50,
                textAlign: 'center',
                py: 0.5,
                borderRadius: 1,
                '&:hover': { bgcolor: 'action.hover' },
            }}
        >
            {value !== null ? (
                <Tooltip title={`${percentage?.toFixed(1)}%`}>
                    <Typography
                        variant="body2"
                        fontWeight="medium"
                        color={percentage !== null && percentage < 60 ? 'error' : 'inherit'}
                    >
                        {value}
                    </Typography>
                </Tooltip>
            ) : (
                <Typography variant="body2" color="text.disabled">
                    -
                </Typography>
            )}
        </Box>
    );
}

export default function GradebookSection() {
    const { selectedClassId, gradebookFilter, setGradebookFilter, gradebookSearchQuery, setGradebookSearchQuery } = useTeacherStore();
    const { can } = useRBAC();
    const [editingGrades, setEditingGrades] = useState<Record<string, number | null>>({});
    const [showAddAssignment, setShowAddAssignment] = useState(false);
    const [hasChanges, setHasChanges] = useState(false);

    // Data fetching
    const { data: students, isLoading: studentsLoading } = useClassStudents(selectedClassId);
    const { data: assignments, isLoading: assignmentsLoading } = useClassAssignments(selectedClassId);
    const { data: gradebookData, isLoading: gradebookLoading } = useGradebookData(selectedClassId);
    const updateGrades = useUpdateGrades();

    // Filter assignments by type
    const filteredAssignments = useMemo(() => {
        if (!assignments) return [];
        if (gradebookFilter === 'all') return assignments;
        return assignments.filter((a) => a.type === gradebookFilter);
    }, [assignments, gradebookFilter]);

    // Filter students by search
    const filteredStudents = useMemo(() => {
        if (!students) return [];
        if (!gradebookSearchQuery) return students;
        return students.filter(
            (s) =>
                s.firstName.toLowerCase().includes(gradebookSearchQuery.toLowerCase()) ||
                s.lastName.toLowerCase().includes(gradebookSearchQuery.toLowerCase()) ||
                s.rollNumber.toLowerCase().includes(gradebookSearchQuery.toLowerCase())
        );
    }, [students, gradebookSearchQuery]);

    // Build gradebook rows
    const gradebookRows = useMemo(() => {
        if (!filteredStudents || !filteredAssignments) return [];
        
        return filteredStudents.map((student) => {
            const grades: Record<string, number | null> = {};
            let totalScore = 0;
            let totalMax = 0;

            filteredAssignments.forEach((assignment) => {
                // Mock grade generation - in real app, this comes from gradebookData
                const grade = editingGrades[`${student.id}-${assignment.id}`] ?? 
                    (Math.random() > 0.2 ? Math.round((assignment.maxScore * (0.6 + Math.random() * 0.4)) * 2) / 2 : null);
                grades[assignment.id] = grade;
                
                if (grade !== null) {
                    totalScore += grade;
                    totalMax += assignment.maxScore;
                }
            });

            const average = totalMax > 0 ? (totalScore / totalMax) * 100 : 0;

            return {
                studentId: student.id,
                studentName: `${student.firstName} ${student.lastName}`,
                rollNumber: student.rollNumber,
                grades,
                totalScore,
                average,
            };
        }).sort((a, b) => b.average - a.average);
    }, [filteredStudents, filteredAssignments, editingGrades]);

    const handleGradeChange = (studentId: string, assignmentId: string, value: number | null) => {
        setEditingGrades((prev) => ({
            ...prev,
            [`${studentId}-${assignmentId}`]: value,
        }));
        setHasChanges(true);
    };

    const handleSaveGrades = async () => {
        if (!selectedClassId) return;

        const gradesToSave = Object.entries(editingGrades)
            .filter(([_, value]) => value !== null)
            .map(([key, score]) => {
                const [studentId, assignmentId] = key.split('-');
                return { studentId, assignmentId, score: score! };
            });

        try {
            await updateGrades.mutateAsync({ classId: selectedClassId, grades: gradesToSave });
            setHasChanges(false);
            setEditingGrades({});
        } catch (error) {
            console.error('Failed to save grades:', error);
        }
    };

    const handleExportCSV = () => {
        if (!filteredAssignments || !gradebookRows) return;

        const headers = ['Student Name', 'Roll Number', ...filteredAssignments.map((a) => a.title), 'Total', 'Average', 'Grade'];
        
        const rows = gradebookRows.map((row) => [
            row.studentName,
            row.rollNumber,
            ...filteredAssignments.map((a) => row.grades[a.id] ?? ''),
            row.totalScore.toFixed(1),
            `${row.average.toFixed(1)}%`,
            getLetterGrade(row.average),
        ]);

        const csvContent = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
        
        const blob = new Blob([csvContent], { type: 'text/csv' });
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `gradebook-${selectedClassId}-${new Date().toISOString().split('T')[0]}.csv`;
        a.click();
        window.URL.revokeObjectURL(url);
    };

    const calculateClassStats = () => {
        if (gradebookRows.length === 0) return null;
        
        const averages = gradebookRows.map((r) => r.average);
        const classAverage = averages.reduce((a, b) => a + b, 0) / averages.length;
        const highest = Math.max(...averages);
        const lowest = Math.min(...averages);
        
        return { classAverage, highest, lowest };
    };

    const stats = calculateClassStats();

    if (!selectedClassId) {
        return (
            <Alert severity="warning">
                Please select a class to view the gradebook.
            </Alert>
        );
    }

    if (studentsLoading || assignmentsLoading || gradebookLoading) {
        return (
            <Box>
                <Skeleton variant="rectangular" height={60} sx={{ mb: 2 }} />
                <Skeleton variant="rectangular" height={400} />
            </Box>
        );
    }

    return (
        <Box>
            {/* Header */}
            <Paper sx={{ p: 2, mb: 3 }}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 2 }}>
                    <Typography variant="h6" fontWeight="bold">
                        Gradebook
                    </Typography>

                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                        {/* Filter */}
                        <FormControl size="small" sx={{ minWidth: 150 }}>
                            <InputLabel>Filter by Type</InputLabel>
                            <Select
                                value={gradebookFilter}
                                label="Filter by Type"
                                onChange={(e) => setGradebookFilter(e.target.value as GradeFilter)}
                            >
                                {GRADE_FILTERS.map((f) => (
                                    <MenuItem key={f.value} value={f.value}>
                                        {f.label}
                                    </MenuItem>
                                ))}
                            </Select>
                        </FormControl>

                        {/* Search */}
                        <TextField
                            placeholder="Search students..."
                            size="small"
                            value={gradebookSearchQuery}
                            onChange={(e) => setGradebookSearchQuery(e.target.value)}
                            InputProps={{ startAdornment: <Search sx={{ mr: 1, color: 'text.secondary' }} /> }}
                        />

                        {/* Actions */}
                        <ButtonGroup variant="outlined" size="small">
                            <Button startIcon={<Add />} onClick={() => setShowAddAssignment(true)}>
                                Add Assignment
                            </Button>
                            <Button startIcon={<Download />} onClick={handleExportCSV}>
                                Export CSV
                            </Button>
                        </ButtonGroup>
                    </Box>
                </Box>

                {/* Class Stats */}
                {stats && (
                    <Box sx={{ mt: 2, display: 'flex', gap: 3, flexWrap: 'wrap' }}>
                        <Box>
                            <Typography variant="caption" color="text.secondary">
                                Class Average
                            </Typography>
                            <Typography variant="h6" fontWeight="bold" color="primary">
                                {stats.classAverage.toFixed(1)}%
                            </Typography>
                        </Box>
                        <Box>
                            <Typography variant="caption" color="text.secondary">
                                Highest
                            </Typography>
                            <Typography variant="h6" fontWeight="bold" color="success.main">
                                {stats.highest.toFixed(1)}%
                            </Typography>
                        </Box>
                        <Box>
                            <Typography variant="caption" color="text.secondary">
                                Lowest
                            </Typography>
                            <Typography variant="h6" fontWeight="bold" color="error.main">
                                {stats.lowest.toFixed(1)}%
                            </Typography>
                        </Box>
                        <Box>
                            <Typography variant="caption" color="text.secondary">
                                Students
                            </Typography>
                            <Typography variant="h6" fontWeight="bold">
                                {gradebookRows.length}
                            </Typography>
                        </Box>
                    </Box>
                )}
            </Paper>

            {/* Save Changes Alert */}
            {hasChanges && (
                <Alert
                    severity="info"
                    sx={{ mb: 2 }}
                    action={
                        <Button
                            color="inherit"
                            size="small"
                            startIcon={<Save />}
                            onClick={handleSaveGrades}
                            disabled={updateGrades.isPending}
                        >
                            {updateGrades.isPending ? 'Saving...' : 'Save Changes'}
                        </Button>
                    }
                >
                    You have unsaved changes in the gradebook.
                </Alert>
            )}

            {/* Gradebook Table */}
            <TableContainer component={Paper} variant="outlined" sx={{ maxHeight: 'calc(100vh - 400px)' }}>
                <Table stickyHeader size="small">
                    <TableHead>
                        <TableRow>
                            <TableCell sx={{ minWidth: 150, position: 'sticky', left: 0, bgcolor: 'background.paper', zIndex: 2 }}>
                                Student
                            </TableCell>
                            <TableCell sx={{ minWidth: 80, position: 'sticky', left: 150, bgcolor: 'background.paper', zIndex: 2 }}>
                                Roll #
                            </TableCell>
                            {filteredAssignments.map((assignment) => (
                                <TableCell key={assignment.id} align="center" sx={{ minWidth: 100 }}>
                                    <Tooltip title={`${assignment.title} (${assignment.maxScore} pts)`}>
                                        <Box>
                                            <Typography variant="caption" fontWeight="bold" noWrap sx={{ display: 'block', maxWidth: 100 }}>
                                                {assignment.title}
                                            </Typography>
                                            <Typography variant="caption" color="text.secondary">
                                                {assignment.maxScore}
                                            </Typography>
                                        </Box>
                                    </Tooltip>
                                </TableCell>
                            ))}
                            <TableCell align="center" sx={{ fontWeight: 'bold', bgcolor: 'action.hover' }}>
                                Total
                            </TableCell>
                            <TableCell align="center" sx={{ fontWeight: 'bold', bgcolor: 'action.hover' }}>
                                Average
                            </TableCell>
                            <TableCell align="center" sx={{ fontWeight: 'bold', bgcolor: 'action.hover' }}>
                                Grade
                            </TableCell>
                        </TableRow>
                    </TableHead>
                    <TableBody>
                        {gradebookRows.map((row, index) => (
                            <TableRow key={row.studentId} hover>
                                <TableCell
                                    sx={{
                                        position: 'sticky',
                                        left: 0,
                                        bgcolor: 'background.paper',
                                        zIndex: 1,
                                    }}
                                >
                                    <Typography variant="body2" fontWeight="medium">
                                        {row.studentName}
                                    </Typography>
                                </TableCell>
                                <TableCell
                                    sx={{
                                        position: 'sticky',
                                        left: 150,
                                        bgcolor: 'background.paper',
                                        zIndex: 1,
                                    }}
                                >
                                    {row.rollNumber}
                                </TableCell>
                                {filteredAssignments.map((assignment) => (
                                    <TableCell key={assignment.id} align="center">
                                        <EditableCell
                                            value={row.grades[assignment.id]}
                                            maxScore={assignment.maxScore}
                                            onSave={(value) => handleGradeChange(row.studentId, assignment.id, value)}
                                        />
                                    </TableCell>
                                ))}
                                <TableCell align="center" sx={{ bgcolor: 'action.hover' }}>
                                    <Typography variant="body2" fontWeight="bold">
                                        {row.totalScore.toFixed(1)}
                                    </Typography>
                                </TableCell>
                                <TableCell align="center" sx={{ bgcolor: 'action.hover' }}>
                                    <Typography
                                        variant="body2"
                                        fontWeight="bold"
                                        color={row.average >= 60 ? 'success.main' : 'error.main'}
                                    >
                                        {row.average.toFixed(1)}%
                                    </Typography>
                                </TableCell>
                                <TableCell align="center" sx={{ bgcolor: 'action.hover' }}>
                                    <Chip
                                        label={getLetterGrade(row.average)}
                                        color={getGradeColor(getLetterGrade(row.average))}
                                        size="small"
                                    />
                                </TableCell>
                            </TableRow>
                        ))}
                    </TableBody>
                </Table>
            </TableContainer>

            {/* Add Assignment Dialog */}
            <Dialog open={showAddAssignment} onClose={() => setShowAddAssignment(false)} maxWidth="sm" fullWidth>
                <DialogTitle>Add New Assignment</DialogTitle>
                <DialogContent>
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, mt: 1 }}>
                        <TextField label="Assignment Title" fullWidth required />
                        <TextField label="Description" multiline rows={3} fullWidth />
                        <Box sx={{ display: 'flex', gap: 2 }}>
                            <FormControl fullWidth>
                                <InputLabel>Type</InputLabel>
                                <Select label="Type" defaultValue="homework">
                                    <MenuItem value="homework">Homework</MenuItem>
                                    <MenuItem value="quiz">Quiz</MenuItem>
                                    <MenuItem value="test">Test</MenuItem>
                                    <MenuItem value="project">Project</MenuItem>
                                    <MenuItem value="lab">Lab</MenuItem>
                                    <MenuItem value="participation">Participation</MenuItem>
                                </Select>
                            </FormControl>
                            <TextField label="Max Score" type="number" defaultValue={100} fullWidth />
                        </Box>
                        <TextField
                            label="Due Date"
                            type="date"
                            InputLabelProps={{ shrink: true }}
                            fullWidth
                        />
                    </Box>
                </DialogContent>
                <DialogActions>
                    <Button onClick={() => setShowAddAssignment(false)}>Cancel</Button>
                    <Button variant="contained" onClick={() => setShowAddAssignment(false)}>
                        Create Assignment
                    </Button>
                </DialogActions>
            </Dialog>
        </Box>
    );
}
