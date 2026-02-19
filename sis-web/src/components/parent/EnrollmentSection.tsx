import React, { useState } from 'react';
import {
    Box,
    Card,
    CardContent,
    Typography,
    Grid2,
    Paper,
    Button,
    Chip,
    List,
    ListItem,
    ListItemText,
    ListItemIcon,
    Dialog,
    DialogTitle,
    DialogContent,
    DialogActions,
    TextField,
    IconButton,
    Alert,
    AlertTitle,
    Stepper,
    Step,
    StepLabel,
    StepContent,
    LinearProgress,
    Table,
    TableBody,
    TableCell,
    TableContainer,
    TableHead,
    TableRow,
    Divider,
} from '@mui/material';
import {
    School,
    Person,
    LocalHospital,
    ContactPhone,
    Edit,
    CheckCircle,
    Warning,
    ChevronRight,
    Close,
    Save,
    Add,
    Delete,
} from '@mui/icons-material';
import {
    useEnrollments,
    useReEnrollments,
    useSubmitReEnrollment,
    useEmergencyContacts,
    useUpdateEmergencyContacts,
    useHealthInfo,
    useUpdateHealthInfo,
} from '../../hooks/useParentData';
import { Child, Enrollment, ReEnrollment, EmergencyContact, HealthInfo, FeeStructure } from '../../types/parent';

interface EnrollmentSectionProps {
    children: Child[];
}

// Fee Structure Display
const FeeStructureDisplay: React.FC<{ fees: FeeStructure }> = ({ fees }) => (
    <TableContainer component={Paper} variant="outlined">
        <Table size="small">
            <TableBody>
                <TableRow>
                    <TableCell>Tuition Fee</TableCell>
                    <TableCell align="right">${fees.tuitionFee.toFixed(2)}</TableCell>
                </TableRow>
                {fees.transportFee !== undefined && (
                    <TableRow>
                        <TableCell>Transport Fee</TableCell>
                        <TableCell align="right">${fees.transportFee.toFixed(2)}</TableCell>
                    </TableRow>
                )}
                {fees.foodFee !== undefined && (
                    <TableRow>
                        <TableCell>Food & Cafeteria</TableCell>
                        <TableCell align="right">${fees.foodFee.toFixed(2)}</TableCell>
                    </TableRow>
                )}
                {fees.activityFee !== undefined && (
                    <TableRow>
                        <TableCell>Activities & Clubs</TableCell>
                        <TableCell align="right">${fees.activityFee.toFixed(2)}</TableCell>
                    </TableRow>
                )}
                {fees.materialFee !== undefined && (
                    <TableRow>
                        <TableCell>Books & Materials</TableCell>
                        <TableCell align="right">${fees.materialFee.toFixed(2)}</TableCell>
                    </TableRow>
                )}
                {fees.otherFees !== undefined && (
                    <TableRow>
                        <TableCell>Other Fees</TableCell>
                        <TableCell align="right">${fees.otherFees.toFixed(2)}</TableCell>
                    </TableRow>
                )}
                <TableRow sx={{ bgcolor: 'primary.light' }}>
                    <TableCell><strong>Total Annual Fee</strong></TableCell>
                    <TableCell align="right"><strong>${fees.total.toFixed(2)}</strong></TableCell>
                </TableRow>
            </TableBody>
        </Table>
    </TableContainer>
);

// Re-enrollment Card
const ReEnrollmentCard: React.FC<{
    reEnrollment: ReEnrollment;
    onSubmit: () => void;
}> = ({ reEnrollment, onSubmit }) => {
    const daysUntilDeadline = Math.ceil(
        (new Date(reEnrollment.deadline).getTime() - new Date().getTime()) / (1000 * 60 * 60 * 24)
    );

    const getStatusColor = (status: string) => {
        switch (status) {
            case 'approved': return 'success';
            case 'submitted': return 'info';
            case 'rejected': return 'error';
            default: return 'warning';
        }
    };

    return (
        <Paper variant="outlined" sx={{ p: 3, mb: 3, borderLeft: 4, borderColor: 'primary.main' }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 2 }}>
                <Box>
                    <Typography variant="h6">{reEnrollment.childName}</Typography>
                    <Typography variant="body2" color="textSecondary">
                        Current: Grade {reEnrollment.currentGrade} → Next: Grade {reEnrollment.nextGrade}
                    </Typography>
                </Box>
                <Chip
                    label={reEnrollment.status.toUpperCase()}
                    color={getStatusColor(reEnrollment.status) as 'success' | 'info' | 'error' | 'warning'}
                />
            </Box>

            {reEnrollment.status === 'pending' && (
                <>
                    <Alert
                        severity={daysUntilDeadline < 7 ? 'error' : 'warning'}
                        sx={{ mb: 2 }}
                    >
                        <AlertTitle>Re-enrollment Required</AlertTitle>
                        Deadline: {new Date(reEnrollment.deadline).toLocaleDateString()}
                        {daysUntilDeadline < 0
                            ? ' (Overdue!)'
                            : ` (${daysUntilDeadline} days remaining)`}
                    </Alert>

                    <Typography variant="subtitle2" gutterBottom>Fee Structure for {reEnrollment.academicYear}</Typography>
                    <FeeStructureDisplay fees={reEnrollment.feeStructure} />

                    <Box sx={{ mt: 2 }}>
                        <Button
                            variant="contained"
                            onClick={onSubmit}
                            startIcon={<CheckCircle />}
                        >
                            Confirm Re-enrollment
                        </Button>
                    </Box>
                </>
            )}

            {reEnrollment.status === 'submitted' && (
                <Alert severity="info">
                    Your re-enrollment application has been submitted and is under review.
                </Alert>
            )}

            {reEnrollment.status === 'approved' && (
                <Alert severity="success">
                    Re-enrollment approved! Your child's spot for {reEnrollment.academicYear} is confirmed.
                </Alert>
            )}
        </Paper>
    );
};

// Emergency Contacts Dialog
const EmergencyContactsDialog: React.FC<{
    open: boolean;
    onClose: () => void;
    childId: string;
}> = ({ open, onClose, childId }) => {
    const { data: contacts, isLoading } = useEmergencyContacts(childId);
    const updateContacts = useUpdateEmergencyContacts();
    const [localContacts, setLocalContacts] = useState<EmergencyContact[]>([]);

    React.useEffect(() => {
        if (contacts) {
            setLocalContacts(contacts);
        }
    }, [contacts]);

    const handleAdd = () => {
        setLocalContacts([
            ...localContacts,
            {
                id: `temp-${Date.now()}`,
                name: '',
                relationship: '',
                phone: '',
                isPrimary: false,
            },
        ]);
    };

    const handleRemove = (id: string) => {
        setLocalContacts(localContacts.filter((c) => c.id !== id));
    };

    const handleUpdate = (id: string, field: keyof EmergencyContact, value: string | boolean) => {
        setLocalContacts(
            localContacts.map((c) =>
                c.id === id ? { ...c, [field]: value } : c
            )
        );
    };

    const handleSave = () => {
        updateContacts.mutate(
            { childId, contacts: localContacts },
            { onSuccess: onClose }
        );
    };

    return (
        <Dialog open={open} onClose={onClose} maxWidth="md" fullWidth>
            <DialogTitle>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    Emergency Contacts
                    <IconButton onClick={onClose}><Close /></IconButton>
                </Box>
            </DialogTitle>
            <DialogContent>
                {localContacts.map((contact, index) => (
                    <Paper key={contact.id} variant="outlined" sx={{ p: 2, mb: 2 }}>
                        <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 2 }}>
                            <Typography variant="subtitle2">Contact #{index + 1}</Typography>
                            <IconButton
                                size="small"
                                color="error"
                                onClick={() => handleRemove(contact.id)}
                            >
                                <Delete />
                            </IconButton>
                        </Box>
                        <Grid2 container spacing={2}>
                            <Grid2 size={{ xs: 12, sm: 6 }}>
                                <TextField
                                    fullWidth
                                    label="Name"
                                    value={contact.name}
                                    onChange={(e) => handleUpdate(contact.id, 'name', e.target.value)}
                                    size="small"
                                />
                            </Grid2>
                            <Grid2 size={{ xs: 12, sm: 6 }}>
                                <TextField
                                    fullWidth
                                    label="Relationship"
                                    value={contact.relationship}
                                    onChange={(e) => handleUpdate(contact.id, 'relationship', e.target.value)}
                                    size="small"
                                    placeholder="e.g., Parent, Guardian, Aunt"
                                />
                            </Grid2>
                            <Grid2 size={{ xs: 12, sm: 6 }}>
                                <TextField
                                    fullWidth
                                    label="Phone"
                                    value={contact.phone}
                                    onChange={(e) => handleUpdate(contact.id, 'phone', e.target.value)}
                                    size="small"
                                />
                            </Grid2>
                            <Grid2 size={{ xs: 12, sm: 6 }}>
                                <TextField
                                    fullWidth
                                    label="Email (Optional)"
                                    value={contact.email || ''}
                                    onChange={(e) => handleUpdate(contact.id, 'email', e.target.value)}
                                    size="small"
                                />
                            </Grid2>
                        </Grid2>
                    </Paper>
                ))}
                <Button
                    startIcon={<Add />}
                    onClick={handleAdd}
                    variant="outlined"
                    fullWidth
                >
                    Add Contact
                </Button>
            </DialogContent>
            <DialogActions>
                <Button onClick={onClose}>Cancel</Button>
                <Button
                    variant="contained"
                    onClick={handleSave}
                    startIcon={<Save />}
                    disabled={updateContacts.isPending}
                >
                    Save Changes
                </Button>
            </DialogActions>
        </Dialog>
    );
};

// Health Info Dialog
const HealthInfoDialog: React.FC<{
    open: boolean;
    onClose: () => void;
    childId: string;
}> = ({ open, onClose, childId }) => {
    const { data: healthInfo, isLoading } = useHealthInfo(childId);
    const updateHealth = useUpdateHealthInfo();
    const [formData, setFormData] = useState<Partial<HealthInfo>>({});

    React.useEffect(() => {
        if (healthInfo) {
            setFormData(healthInfo);
        }
    }, [healthInfo]);

    const handleSave = () => {
        updateHealth.mutate(
            { childId, data: formData },
            { onSuccess: onClose }
        );
    };

    return (
        <Dialog open={open} onClose={onClose} maxWidth="md" fullWidth>
            <DialogTitle>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    Medical & Health Information
                    <IconButton onClick={onClose}><Close /></IconButton>
                </Box>
            </DialogTitle>
            <DialogContent>
                <Grid2 container spacing={2}>
                    <Grid2 size={{ xs: 12, sm: 6 }}>
                        <TextField
                            fullWidth
                            label="Blood Group"
                            value={formData.bloodGroup || ''}
                            onChange={(e) => setFormData({ ...formData, bloodGroup: e.target.value })}
                            placeholder="e.g., A+, O-, B+"
                            margin="normal"
                        />
                    </Grid2>
                    <Grid2 size={{ xs: 12, sm: 6 }}>
                        <TextField
                            fullWidth
                            label="Doctor Name"
                            value={formData.doctorName || ''}
                            onChange={(e) => setFormData({ ...formData, doctorName: e.target.value })}
                            margin="normal"
                        />
                    </Grid2>
                    <Grid2 size={{ xs: 12, sm: 6 }}>
                        <TextField
                            fullWidth
                            label="Doctor Phone"
                            value={formData.doctorPhone || ''}
                            onChange={(e) => setFormData({ ...formData, doctorPhone: e.target.value })}
                            margin="normal"
                        />
                    </Grid2>
                    <Grid2 size={{ xs: 12 }}>
                        <TextField
                            fullWidth
                            label="Allergies (comma separated)"
                            value={formData.allergies?.join(', ') || ''}
                            onChange={(e) => setFormData({ ...formData, allergies: e.target.value.split(',').map(s => s.trim()) })}
                            margin="normal"
                            placeholder="e.g., Peanuts, Shellfish, Latex"
                        />
                    </Grid2>
                    <Grid2 size={{ xs: 12 }}>
                        <TextField
                            fullWidth
                            label="Medical Conditions (comma separated)"
                            value={formData.medicalConditions?.join(', ') || ''}
                            onChange={(e) => setFormData({ ...formData, medicalConditions: e.target.value.split(',').map(s => s.trim()) })}
                            margin="normal"
                            placeholder="e.g., Asthma, Diabetes, ADHD"
                        />
                    </Grid2>
                </Grid2>
            </DialogContent>
            <DialogActions>
                <Button onClick={onClose}>Cancel</Button>
                <Button
                    variant="contained"
                    onClick={handleSave}
                    startIcon={<Save />}
                    disabled={updateHealth.isPending}
                >
                    Save Changes
                </Button>
            </DialogActions>
        </Dialog>
    );
};

// Enrollment Card
const EnrollmentCard: React.FC<{
    enrollment: Enrollment;
    onEditContacts: () => void;
    onEditHealth: () => void;
}> = ({ enrollment, onEditContacts, onEditHealth }) => (
    <Paper variant="outlined" sx={{ p: 2, mb: 2 }}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
            <Box>
                <Typography variant="h6">{enrollment.childName}</Typography>
                <Typography variant="body2" color="textSecondary">
                    Grade {enrollment.grade} - Section {enrollment.section}
                </Typography>
            </Box>
            <Chip
                label={enrollment.status.toUpperCase()}
                color={enrollment.status === 'active' ? 'success' : 'default'}
            />
        </Box>
        <Typography variant="caption" color="textSecondary" display="block" gutterBottom>
            Academic Year: {enrollment.academicYear}
        </Typography>
        <Divider sx={{ my: 2 }} />
        <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
            <Button
                size="small"
                startIcon={<ContactPhone />}
                onClick={onEditContacts}
            >
                Emergency Contacts
            </Button>
            <Button
                size="small"
                startIcon={<LocalHospital />}
                onClick={onEditHealth}
            >
                Health Info
            </Button>
        </Box>
    </Paper>
);

export const EnrollmentSection: React.FC<EnrollmentSectionProps> = ({ children }) => {
    const { data: enrollments, isLoading: enrollmentsLoading } = useEnrollments();
    const { data: reEnrollments, isLoading: reEnrollmentsLoading } = useReEnrollments();
    const submitReEnrollment = useSubmitReEnrollment();

    const [selectedChildId, setSelectedChildId] = useState<string>('');
    const [contactsDialogOpen, setContactsDialogOpen] = useState(false);
    const [healthDialogOpen, setHealthDialogOpen] = useState(false);

    const handleSubmitReEnrollment = (childId: string) => {
        submitReEnrollment.mutate({ childId, acceptFeeStructure: true });
    };

    const handleEditContacts = (childId: string) => {
        setSelectedChildId(childId);
        setContactsDialogOpen(true);
    };

    const handleEditHealth = (childId: string) => {
        setSelectedChildId(childId);
        setHealthDialogOpen(true);
    };

    if (enrollmentsLoading || reEnrollmentsLoading) {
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
                    <Typography variant="h6" gutterBottom>
                        <School sx={{ mr: 1, verticalAlign: 'middle' }} />
                        Enrollment & Student Information
                    </Typography>

                    {/* Re-enrollment Section */}
                    {reEnrollments && reEnrollments.length > 0 && (
                        <Box sx={{ mb: 4 }}>
                            <Typography variant="h6" gutterBottom>
                                Re-enrollment for Next Academic Year
                            </Typography>
                            {reEnrollments.map((re) => (
                                <ReEnrollmentCard
                                    key={re.id}
                                    reEnrollment={re}
                                    onSubmit={() => handleSubmitReEnrollment(re.childId)}
                                />
                            ))}
                        </Box>
                    )}

                    <Divider sx={{ my: 3 }} />

                    {/* Current Enrollments */}
                    <Typography variant="h6" gutterBottom>
                        Current Enrollments
                    </Typography>
                    {enrollments && enrollments.length > 0 ? (
                        <Grid2 container spacing={2}>
                            {enrollments.map((enrollment) => (
                                <Grid2 size={{ xs: 12, md: 6 }} key={enrollment.id}>
                                    <EnrollmentCard
                                        enrollment={enrollment}
                                        onEditContacts={() => handleEditContacts(enrollment.childId)}
                                        onEditHealth={() => handleEditHealth(enrollment.childId)}
                                    />
                                </Grid2>
                            ))}
                        </Grid2>
                    ) : (
                        <Paper variant="outlined" sx={{ p: 4, textAlign: 'center' }}>
                            <Typography variant="body1" color="textSecondary">
                                No active enrollments found
                            </Typography>
                        </Paper>
                    )}
                </CardContent>
            </Card>

            {/* Dialogs */}
            {selectedChildId && (
                <>
                    <EmergencyContactsDialog
                        open={contactsDialogOpen}
                        onClose={() => setContactsDialogOpen(false)}
                        childId={selectedChildId}
                    />
                    <HealthInfoDialog
                        open={healthDialogOpen}
                        onClose={() => setHealthDialogOpen(false)}
                        childId={selectedChildId}
                    />
                </>
            )}
        </>
    );
};

export default EnrollmentSection;
