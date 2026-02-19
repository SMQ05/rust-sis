import { useState, useMemo } from 'react';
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
    Button,
    Chip,
    IconButton,
    Menu,
    MenuItem,
    Dialog,
    DialogTitle,
    DialogContent,
    DialogActions,
    TextField,
    FormControl,
    InputLabel,
    Select,
    Grid,
    List,
    ListItem,
    ListItemText,
    ListItemIcon,
    Checkbox,
    Tooltip,
    Alert,
    Skeleton,
    Tabs,
    Tab,
    Avatar,
    Divider,
    InputAdornment,
} from '@mui/material';
import {
    Add,
    MoreVert,
    Edit,
    Delete,
    ContentCopy,
    Archive,
    Visibility,
    AttachFile,
    Link as LinkIcon,
    CloudUpload,
    FilterList,
    Search,
    CalendarMonth,
    School,
    CheckCircle,
    Pending,
    Close,
} from '@mui/icons-material';
import { useTeacherStore } from '../../stores/teacherStore';
import {
    useClassAssignments,
    useCreateAssignment,
    useUpdateAssignment,
    useDeleteAssignment,
    Assignment,
} from '../../hooks/useTeacherData';
import { useRBAC } from '../../hooks/useRBAC';

const ASSIGNMENT_TYPES = [
    { value: 'homework', label: 'Homework', color: 'default' as const },
    { value: 'quiz', label: 'Quiz', color: 'warning' as const },
    { value: 'test', label: 'Test', color: 'error' as const },
    { value: 'project', label: 'Project', color: 'info' as const },
    { value: 'lab', label: 'Lab', color: 'secondary' as const },
    { value: 'participation', label: 'Participation', color: 'success' as const },
];

const STANDARDS = [
    'CCSS.MATH.CONTENT.4.OA.A.1',
    'CCSS.MATH.CONTENT.4.OA.A.2',
    'CCSS.ELA.LITERACY.RL.4.1',
    'CCSS.ELA.LITERACY.RL.4.2',
    'NGSS.MS-PS1-1',
    'NGSS.MS-PS1-2',
    'State.Math.4.NBT.4',
    'State.ELA.4.RI.1',
];

interface AssignmentFormData {
    title: string;
    description: string;
    type: 'homework' | 'quiz' | 'test' | 'project' | 'lab' | 'participation';
    maxScore: number;
    dueDate: string;
    status: 'draft' | 'published' | 'closed';
    standards: string[];
    attachments: { name: string; size: number; type: string }[];
}

const initialFormData: AssignmentFormData = {
    title: '',
    description: '',
    type: 'homework',
    maxScore: 100,
    dueDate: new Date().toISOString().split('T')[0],
    status: 'draft',
    standards: [],
    attachments: [],
};

export default function AssignmentManager() {
    const { selectedClassId, assignmentFilter, setAssignmentFilter } = useTeacherStore();
    const { can } = useRBAC();
    const [searchQuery, setSearchQuery] = useState('');
    const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);
    const [selectedAssignment, setSelectedAssignment] = useState<Assignment | null>(null);
    const [dialogOpen, setDialogOpen] = useState(false);
    const [viewDialogOpen, setViewDialogOpen] = useState(false);
    const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
    const [formData, setFormData] = useState<AssignmentFormData>(initialFormData);
    const [isEditing, setIsEditing] = useState(false);

    // Data fetching
    const { data: assignments, isLoading } = useClassAssignments(selectedClassId);
    const createAssignment = useCreateAssignment();
    const updateAssignment = useUpdateAssignment();
    const deleteAssignment = useDeleteAssignment();

    // Filter assignments
    const filteredAssignments = useMemo(() => {
        if (!assignments) return [];
        
        let filtered = assignments;
        
        // Filter by status
        if (assignmentFilter !== 'all') {
            filtered = filtered.filter((a) => a.status === assignmentFilter);
        }
        
        // Filter by search
        if (searchQuery) {
            filtered = filtered.filter(
                (a) =>
                    a.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
                    a.description.toLowerCase().includes(searchQuery.toLowerCase())
            );
        }
        
        return filtered.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    }, [assignments, assignmentFilter, searchQuery]);

    const handleMenuOpen = (event: React.MouseEvent<HTMLElement>, assignment: Assignment) => {
        setAnchorEl(event.currentTarget);
        setSelectedAssignment(assignment);
    };

    const handleMenuClose = () => {
        setAnchorEl(null);
        setSelectedAssignment(null);
    };

    const handleCreateNew = () => {
        setFormData(initialFormData);
        setIsEditing(false);
        setDialogOpen(true);
    };

    const handleEdit = () => {
        if (selectedAssignment) {
            setFormData({
                title: selectedAssignment.title,
                description: selectedAssignment.description,
                type: selectedAssignment.type,
                maxScore: selectedAssignment.maxScore,
                dueDate: selectedAssignment.dueDate.split('T')[0],
                status: selectedAssignment.status,
                standards: selectedAssignment.standards,
                attachments: selectedAssignment.attachments.map(a => ({ name: a.name, size: a.size, type: a.type })),
            });
            setIsEditing(true);
            setDialogOpen(true);
        }
        handleMenuClose();
    };

    const handleDuplicate = () => {
        if (selectedAssignment) {
            setFormData({
                title: `${selectedAssignment.title} (Copy)`,
                description: selectedAssignment.description,
                type: selectedAssignment.type,
                maxScore: selectedAssignment.maxScore,
                dueDate: new Date().toISOString().split('T')[0],
                status: 'draft',
                standards: selectedAssignment.standards,
                attachments: [],
            });
            setIsEditing(false);
            setDialogOpen(true);
        }
        handleMenuClose();
    };

    const handleView = () => {
        setViewDialogOpen(true);
        handleMenuClose();
    };

    const handleDeleteClick = () => {
        setDeleteConfirmOpen(true);
        handleMenuClose();
    };

    const handleDeleteConfirm = async () => {
        if (selectedAssignment) {
            await deleteAssignment.mutateAsync(selectedAssignment.id);
        }
        setDeleteConfirmOpen(false);
        setSelectedAssignment(null);
    };

    const handleSave = async () => {
        const assignmentData = {
            ...formData,
            classId: selectedClassId!,
        };

        if (isEditing && selectedAssignment) {
            await updateAssignment.mutateAsync({ id: selectedAssignment.id, data: assignmentData });
        } else {
            await createAssignment.mutateAsync(assignmentData);
        }

        setDialogOpen(false);
        setFormData(initialFormData);
    };

    const getStatusColor = (status: string) => {
        switch (status) {
            case 'published':
                return 'success';
            case 'draft':
                return 'default';
            case 'closed':
                return 'error';
            default:
                return 'default';
        }
    };

    const getStatusIcon = (status: string) => {
        switch (status) {
            case 'published':
                return <CheckCircle fontSize="small" />;
            case 'draft':
                return <Pending fontSize="small" />;
            case 'closed':
                return <Close fontSize="small" />;
            default:
                return null;
        }
    };

    if (!selectedClassId) {
        return (
            <Alert severity="warning">
                Please select a class to manage assignments.
            </Alert>
        );
    }

    if (isLoading) {
        return (
            <Box>
                <Skeleton variant="rectangular" height={60} sx={{ mb: 2 }} />
                {[1, 2, 3, 4].map((i) => (
                    <Skeleton key={i} variant="rectangular" height={80} sx={{ mb: 1 }} />
                ))}
            </Box>
        );
    }

    return (
        <Box>
            {/* Header */}
            <Paper sx={{ p: 2, mb: 3 }}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 2 }}>
                    <Typography variant="h6" fontWeight="bold">
                        Assignments
                    </Typography>

                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                        {/* Search */}
                        <TextField
                            placeholder="Search assignments..."
                            size="small"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            InputProps={{ startAdornment: <Search sx={{ mr: 1, color: 'text.secondary' }} /> }}
                        />

                        {/* Filter Tabs */}
                        <Tabs
                            value={assignmentFilter}
                            onChange={(_, value) => setAssignmentFilter(value)}
                            size="small"
                        >
                            <Tab value="all" label="All" />
                            <Tab value="draft" label="Draft" />
                            <Tab value="published" label="Published" />
                            <Tab value="closed" label="Closed" />
                        </Tabs>

                        <Button
                            variant="contained"
                            startIcon={<Add />}
                            onClick={handleCreateNew}
                        >
                            New Assignment
                        </Button>
                    </Box>
                </Box>
            </Paper>

            {/* Assignments List */}
            <TableContainer component={Paper} variant="outlined">
                <Table>
                    <TableHead>
                        <TableRow>
                            <TableCell>Assignment</TableCell>
                            <TableCell>Type</TableCell>
                            <TableCell>Due Date</TableCell>
                            <TableCell align="center">Max Score</TableCell>
                            <TableCell align="center">Submissions</TableCell>
                            <TableCell>Status</TableCell>
                            <TableCell align="right">Actions</TableCell>
                        </TableRow>
                    </TableHead>
                    <TableBody>
                        {filteredAssignments.length === 0 ? (
                            <TableRow>
                                <TableCell colSpan={7} align="center" sx={{ py: 4 }}>
                                    <Typography color="text.secondary">
                                        No assignments found. Create your first assignment!
                                    </Typography>
                                </TableCell>
                            </TableRow>
                        ) : (
                            filteredAssignments.map((assignment) => (
                                <TableRow key={assignment.id} hover>
                                    <TableCell>
                                        <Box>
                                            <Typography variant="subtitle2" fontWeight="bold">
                                                {assignment.title}
                                            </Typography>
                                            <Typography variant="caption" color="text.secondary" noWrap sx={{ maxWidth: 300, display: 'block' }}>
                                                {assignment.description.substring(0, 60)}...
                                            </Typography>
                                            {assignment.attachments.length > 0 && (
                                                <Chip
                                                    icon={<AttachFile fontSize="small" />}
                                                    label={`${assignment.attachments.length} file(s)`}
                                                    size="small"
                                                    variant="outlined"
                                                    sx={{ mt: 0.5 }}
                                                />
                                            )}
                                        </Box>
                                    </TableCell>
                                    <TableCell>
                                        <Chip
                                            label={ASSIGNMENT_TYPES.find(t => t.value === assignment.type)?.label || assignment.type}
                                            size="small"
                                            color={ASSIGNMENT_TYPES.find(t => t.value === assignment.type)?.color || 'default'}
                                        />
                                    </TableCell>
                                    <TableCell>
                                        {new Date(assignment.dueDate).toLocaleDateString()}
                                    </TableCell>
                                    <TableCell align="center">{assignment.maxScore}</TableCell>
                                    <TableCell align="center">
                                        <Tooltip title={`${assignment.gradedCount} of ${assignment.submissionCount} graded`}>
                                            <Box>
                                                <Typography variant="body2">
                                                    {assignment.submissionCount}
                                                </Typography>
                                                {assignment.submissionCount > 0 && (
                                                    <Typography variant="caption" color="text.secondary">
                                                        {assignment.gradedCount} graded
                                                    </Typography>
                                                )}
                                            </Box>
                                        </Tooltip>
                                    </TableCell>
                                    <TableCell>
                                        <Chip
                                            icon={getStatusIcon(assignment.status)}
                                            label={assignment.status}
                                            size="small"
                                            color={getStatusColor(assignment.status)}
                                        />
                                    </TableCell>
                                    <TableCell align="right">
                                        <IconButton
                                            size="small"
                                            onClick={(e) => handleMenuOpen(e, assignment)}
                                        >
                                            <MoreVert />
                                        </IconButton>
                                    </TableCell>
                                </TableRow>
                            ))
                        )}
                    </TableBody>
                </Table>
            </TableContainer>

            {/* Action Menu */}
            <Menu
                anchorEl={anchorEl}
                open={Boolean(anchorEl)}
                onClose={handleMenuClose}
            >
                <MenuItem onClick={handleView}>
                    <ListItemIcon>
                        <Visibility fontSize="small" />
                    </ListItemIcon>
                    View Details
                </MenuItem>
                <MenuItem onClick={handleEdit}>
                    <ListItemIcon>
                        <Edit fontSize="small" />
                    </ListItemIcon>
                    Edit
                </MenuItem>
                <MenuItem onClick={handleDuplicate}>
                    <ListItemIcon>
                        <ContentCopy fontSize="small" />
                    </ListItemIcon>
                    Duplicate
                </MenuItem>
                <Divider />
                <MenuItem onClick={handleDeleteClick} sx={{ color: 'error.main' }}>
                    <ListItemIcon>
                        <Delete fontSize="small" color="error" />
                    </ListItemIcon>
                    Delete
                </MenuItem>
            </Menu>

            {/* Create/Edit Dialog */}
            <Dialog open={dialogOpen} onClose={() => setDialogOpen(false)} maxWidth="md" fullWidth>
                <DialogTitle>
                    {isEditing ? 'Edit Assignment' : 'Create New Assignment'}
                </DialogTitle>
                <DialogContent>
                    <Grid container spacing={2} sx={{ mt: 0.5 }}>
                        <Grid item xs={12}>
                            <TextField
                                label="Assignment Title"
                                fullWidth
                                required
                                value={formData.title}
                                onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                            />
                        </Grid>
                        <Grid item xs={12}>
                            <TextField
                                label="Description"
                                multiline
                                rows={4}
                                fullWidth
                                value={formData.description}
                                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                                placeholder="Provide detailed instructions for students..."
                            />
                        </Grid>
                        <Grid item xs={12} sm={4}>
                            <FormControl fullWidth>
                                <InputLabel>Assignment Type</InputLabel>
                                <Select
                                    value={formData.type}
                                    label="Assignment Type"
                                    onChange={(e) => setFormData({ ...formData, type: e.target.value as any })}
                                >
                                    {ASSIGNMENT_TYPES.map((type) => (
                                        <MenuItem key={type.value} value={type.value}>
                                            {type.label}
                                        </MenuItem>
                                    ))}
                                </Select>
                            </FormControl>
                        </Grid>
                        <Grid item xs={12} sm={4}>
                            <TextField
                                label="Maximum Score"
                                type="number"
                                fullWidth
                                value={formData.maxScore}
                                onChange={(e) => setFormData({ ...formData, maxScore: parseInt(e.target.value) })}
                            />
                        </Grid>
                        <Grid item xs={12} sm={4}>
                            <TextField
                                label="Due Date"
                                type="date"
                                fullWidth
                                InputLabelProps={{ shrink: true }}
                                value={formData.dueDate}
                                onChange={(e) => setFormData({ ...formData, dueDate: e.target.value })}
                            />
                        </Grid>
                        <Grid item xs={12} sm={6}>
                            <FormControl fullWidth>
                                <InputLabel>Status</InputLabel>
                                <Select
                                    value={formData.status}
                                    label="Status"
                                    onChange={(e) => setFormData({ ...formData, status: e.target.value as any })}
                                >
                                    <MenuItem value="draft">Draft</MenuItem>
                                    <MenuItem value="published">Published</MenuItem>
                                    <MenuItem value="closed">Closed</MenuItem>
                                </Select>
                            </FormControl>
                        </Grid>
                        <Grid item xs={12} sm={6}>
                            <FormControl fullWidth>
                                <InputLabel>Learning Standards</InputLabel>
                                <Select
                                    multiple
                                    value={formData.standards}
                                    label="Learning Standards"
                                    onChange={(e) => setFormData({ ...formData, standards: e.target.value as string[] })}
                                    renderValue={(selected) => (
                                        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
                                            {(selected as string[]).map((value) => (
                                                <Chip key={value} label={value.split('.').pop()} size="small" />
                                            ))}
                                        </Box>
                                    )}
                                >
                                    {STANDARDS.map((standard) => (
                                        <MenuItem key={standard} value={standard}>
                                            <Checkbox checked={formData.standards.indexOf(standard) > -1} />
                                            <ListItemText primary={standard} />
                                        </MenuItem>
                                    ))}
                                </Select>
                            </FormControl>
                        </Grid>
                        <Grid item xs={12}>
                            <Paper variant="outlined" sx={{ p: 2, bgcolor: 'grey.50' }}>
                                <Typography variant="subtitle2" gutterBottom>
                                    <AttachFile sx={{ mr: 1, verticalAlign: 'middle' }} />
                                    Attachments
                                </Typography>
                                <Button
                                    variant="outlined"
                                    startIcon={<CloudUpload />}
                                    component="label"
                                    size="small"
                                >
                                    Upload Files
                                    <input type="file" hidden multiple />
                                </Button>
                                {formData.attachments.length > 0 && (
                                    <List dense sx={{ mt: 1 }}>
                                        {formData.attachments.map((file, idx) => (
                                            <ListItem key={idx}>
                                                <ListItemIcon>
                                                    <AttachFile fontSize="small" />
                                                </ListItemIcon>
                                                <ListItemText
                                                    primary={file.name}
                                                    secondary={`${(file.size / 1024).toFixed(1)} KB`}
                                                />
                                            </ListItem>
                                        ))}
                                    </List>
                                )}
                            </Paper>
                        </Grid>
                    </Grid>
                </DialogContent>
                <DialogActions>
                    <Button onClick={() => setDialogOpen(false)}>Cancel</Button>
                    <Button
                        variant="contained"
                        onClick={handleSave}
                        disabled={!formData.title || createAssignment.isPending || updateAssignment.isPending}
                    >
                        {createAssignment.isPending || updateAssignment.isPending
                            ? 'Saving...'
                            : isEditing
                            ? 'Update Assignment'
                            : 'Create Assignment'}
                    </Button>
                </DialogActions>
            </Dialog>

            {/* View Dialog */}
            <Dialog open={viewDialogOpen} onClose={() => setViewDialogOpen(false)} maxWidth="sm" fullWidth>
                <DialogTitle>{selectedAssignment?.title}</DialogTitle>
                <DialogContent>
                    {selectedAssignment && (
                        <Box>
                            <Typography variant="body1" paragraph>
                                {selectedAssignment.description}
                            </Typography>
                            <Grid container spacing={2}>
                                <Grid item xs={6}>
                                    <Typography variant="caption" color="text.secondary">
                                        Type
                                    </Typography>
                                    <Typography variant="body2">
                                        {ASSIGNMENT_TYPES.find(t => t.value === selectedAssignment.type)?.label}
                                    </Typography>
                                </Grid>
                                <Grid item xs={6}>
                                    <Typography variant="caption" color="text.secondary">
                                        Due Date
                                    </Typography>
                                    <Typography variant="body2">
                                        {new Date(selectedAssignment.dueDate).toLocaleDateString()}
                                    </Typography>
                                </Grid>
                                <Grid item xs={6}>
                                    <Typography variant="caption" color="text.secondary">
                                        Max Score
                                    </Typography>
                                    <Typography variant="body2">{selectedAssignment.maxScore}</Typography>
                                </Grid>
                                <Grid item xs={6}>
                                    <Typography variant="caption" color="text.secondary">
                                        Status
                                    </Typography>
                                    <Chip
                                        label={selectedAssignment.status}
                                        size="small"
                                        color={getStatusColor(selectedAssignment.status)}
                                    />
                                </Grid>
                            </Grid>
                            {selectedAssignment.attachments.length > 0 && (
                                <Box sx={{ mt: 2 }}>
                                    <Typography variant="subtitle2" gutterBottom>
                                        Attachments
                                    </Typography>
                                    {selectedAssignment.attachments.map((att, idx) => (
                                        <Chip
                                            key={idx}
                                            icon={<AttachFile fontSize="small" />}
                                            label={att.name}
                                            size="small"
                                            sx={{ mr: 1, mb: 1 }}
                                        />
                                    ))}
                                </Box>
                            )}
                        </Box>
                    )}
                </DialogContent>
                <DialogActions>
                    <Button onClick={() => setViewDialogOpen(false)}>Close</Button>
                </DialogActions>
            </Dialog>

            {/* Delete Confirmation */}
            <Dialog open={deleteConfirmOpen} onClose={() => setDeleteConfirmOpen(false)}>
                <DialogTitle>Delete Assignment?</DialogTitle>
                <DialogContent>
                    <Typography>
                        Are you sure you want to delete "{selectedAssignment?.title}"? This action cannot be undone.
                    </Typography>
                </DialogContent>
                <DialogActions>
                    <Button onClick={() => setDeleteConfirmOpen(false)}>Cancel</Button>
                    <Button
                        color="error"
                        variant="contained"
                        onClick={handleDeleteConfirm}
                        disabled={deleteAssignment.isPending}
                    >
                        {deleteAssignment.isPending ? 'Deleting...' : 'Delete'}
                    </Button>
                </DialogActions>
            </Dialog>
        </Box>
    );
}
