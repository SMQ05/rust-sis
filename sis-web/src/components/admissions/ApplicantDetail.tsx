import { Box, Typography, Grid, Paper, Card, CardContent, Chip, Button, List, ListItem, ListItemText, ListItemIcon } from '@mui/material';
import { Description, CheckCircle, Warning } from '@mui/icons-material';
import { useRBAC } from '../../hooks/useRBAC';

// Mock Data
const MOCK_APPLICANT = {
    id: 'a1',
    firstName: 'John',
    lastName: 'Doe',
    email: 'john.doe@example.com',
    phone: '+1 555 0123',
    source: 'Website',
    appliedAt: '2026-02-15',
    currentStage: 'Inquiry',
    documents: [
        { id: 'd1', name: 'Transcript.pdf', status: 'verified', type: 'application/pdf' },
        { id: 'd2', name: 'ID_Card.jpg', status: 'pending', type: 'image/jpeg' },
    ]
};

export default function ApplicantDetail() {
    const { can } = useRBAC();
    const applicant = MOCK_APPLICANT;

    return (
        <Box sx={{ p: 3 }}>
            <Grid container spacing={3}>
                {/* Header / Personal Info */}
                <Grid item xs={12} md={8}>
                    <Card>
                        <CardContent>
                            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
                                <Typography variant="h4">{applicant.firstName} {applicant.lastName}</Typography>
                                <Chip label={applicant.currentStage} color="primary" />
                            </Box>

                            <Grid container spacing={2}>
                                <Grid item xs={6}>
                                    <Typography color="textSecondary" variant="caption">Email</Typography>
                                    <Typography>{applicant.email}</Typography>
                                </Grid>
                                <Grid item xs={6}>
                                    <Typography color="textSecondary" variant="caption">Phone</Typography>
                                    <Typography>{applicant.phone}</Typography>
                                </Grid>
                                <Grid item xs={6}>
                                    <Typography color="textSecondary" variant="caption">Source</Typography>
                                    <Typography>{applicant.source}</Typography>
                                </Grid>
                                <Grid item xs={6}>
                                    <Typography color="textSecondary" variant="caption">Applied Date</Typography>
                                    <Typography>{applicant.appliedAt}</Typography>
                                </Grid>
                            </Grid>
                        </CardContent>
                    </Card>

                    {/* Documents Section */}
                    <Card sx={{ mt: 3 }}>
                        <CardContent>
                            <Typography variant="h6" gutterBottom>Documents</Typography>
                            <List>
                                {applicant.documents.map((doc) => (
                                    <ListItem key={doc.id}>
                                        <ListItemIcon><Description /></ListItemIcon>
                                        <ListItemText
                                            primary={doc.name}
                                            secondary={doc.status === 'verified' ? 'Verified by System' : 'Pending Verification'}
                                        />
                                        {doc.status === 'verified' ? <CheckCircle color="success" /> : <Warning color="warning" />}
                                        {can('users', 'write') && <Button size="small" sx={{ ml: 2 }}>Verify</Button>}
                                    </ListItem>
                                ))}
                            </List>
                            {can('users', 'write') && <Button variant="outlined" startIcon={<Description />}>Upload Document</Button>}
                        </CardContent>
                    </Card>
                </Grid>

                {/* Sidebar / Actions */}
                <Grid item xs={12} md={4}>
                    <Paper sx={{ p: 2 }}>
                        <Typography variant="h6" gutterBottom>Actions</Typography>
                        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                            <Button variant="contained" fullWidth>Move Helper</Button>
                            <Button variant="outlined" fullWidth color="error">Reject Application</Button>
                        </Box>
                    </Paper>
                </Grid>
            </Grid>
        </Box>
    );
}
