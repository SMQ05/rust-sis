import React, { useState } from 'react';
import {
    Box,
    Typography,
    Button,
    Card,
    CardContent,
    Grid,
    Tabs,
    Tab,
    Table,
    TableBody,
    TableCell,
    TableContainer,
    TableHead,
    TableRow,
    Paper,
    Chip,
    IconButton,
    Dialog,
    DialogTitle,
    DialogContent,
    DialogActions,
    TextField,
    FormControl,
    InputLabel,
    Select,
    MenuItem,
    Alert,
    List,
    ListItem,
    ListItemText,
} from '@mui/material';
import {
    Add as AddIcon,
    CheckCircle as ApproveIcon,
    Cancel as DenyIcon,
    Edit as EditIcon,
    Delete as DeleteIcon,
    Build as MaintenanceIcon,
    AccessTime as TimeIcon,
    AttachMoney as RevenueIcon,
} from '@mui/icons-material';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { format, parseISO } from 'date-fns';

interface Resource {
    id: string;
    name: string;
    resource_type: string;
    resource_code: string;
    capacity?: number;
    hourly_rate: number;
    total_bookings: number;
    is_active: boolean;
    is_available_for_booking: boolean;
}

interface Booking {
    id: string;
    resource: {
        name: string;
    };
    event_title?: string;
    purpose: string;
    start_time: string;
    end_time: string;
    status: string;
    booked_by_name?: string;
    total_amount: number;
}

export const ResourceAdmin: React.FC = () => {
    const queryClient = useQueryClient();
    const [activeTab, setActiveTab] = useState(0);
    const [createDialogOpen, setCreateDialogOpen] = useState(false);
    const [selectedBooking, setSelectedBooking] = useState<Booking | null>(null);
    const [approvalNotes, setApprovalNotes] = useState('');

    // Fetch resources
    const { data: resources } = useQuery({
        queryKey: ['resources-admin'],
        queryFn: async () => {
            const response = await fetch('/api/resources');
            if (!response.ok) throw new Error('Failed to fetch resources');
            return response.json() as Promise<Resource[]>;
        },
    });

    // Fetch pending approvals
    const { data: pendingBookings } = useQuery({
        queryKey: ['pending-approvals'],
        queryFn: async () => {
            const response = await fetch('/api/resource-approvals/pending');
            if (!response.ok) throw new Error('Failed to fetch pending approvals');
            return response.json() as Promise<Booking[]>;
        },
    });

    // Fetch all bookings for billing
    const { data: allBookings } = useQuery({
        queryKey: ['all-resource-bookings'],
        queryFn: async () => {
            const response = await fetch('/api/resource-bookings');
            if (!response.ok) throw new Error('Failed to fetch bookings');
            return response.json() as Promise<Booking[]>;
        },
    });

    // Fetch billing summary
    const { data: billingSummary } = useQuery({
        queryKey: ['resource-billing-summary'],
        queryFn: async () => {
            const response = await fetch('/api/resource-billing/summary');
            if (!response.ok) throw new Error('Failed to fetch billing summary');
            return response.json();
        },
    });

    // Create resource mutation
    const createResourceMutation = useMutation({
        mutationFn: async (data: any) => {
            const response = await fetch('/api/resources', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(data),
            });
            if (!response.ok) throw new Error('Failed to create resource');
            return response.json();
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['resources-admin'] });
            setCreateDialogOpen(false);
        },
    });

    // Approval mutation
    const approveMutation = useMutation({
        mutationFn: async ({ id, action }: { id: string; action: 'approve' | 'deny' }) => {
            const response = await fetch(`/api/resource-approvals/${id}`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ action, notes: approvalNotes }),
            });
            if (!response.ok) throw new Error('Failed to process approval');
            return response.json();
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['pending-approvals'] });
            queryClient.invalidateQueries({ queryKey: ['all-resource-bookings'] });
            setSelectedBooking(null);
            setApprovalNotes('');
        },
    });

    const formatDateTime = (start: string, end: string) => {
        const startDate = parseISO(start);
        const endDate = parseISO(end);
        return {
            date: format(startDate, 'MMM d, yyyy'),
            time: `${format(startDate, 'h:mm a')} - ${format(endDate, 'h:mm a')}`,
        };
    };

    const getStatusChip = (status: string) => {
        const colors: Record<string, any> = {
            pending: 'warning',
            approved: 'info',
            confirmed: 'success',
            completed: 'default',
            cancelled: 'error',
            denied: 'error',
        };
        return (
            <Chip
                label={status.charAt(0).toUpperCase() + status.slice(1)}
                color={colors[status] || 'default'}
                size="small"
            />
        );
    };

    const renderResourcesTab = () => (
        <Box>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 2 }}>
                <Typography variant="h6">Resources</Typography>
                <Button
                    variant="contained"
                    startIcon={<AddIcon />}
                    onClick={() => setCreateDialogOpen(true)}
                >
                    Add Resource
                </Button>
            </Box>

            <TableContainer component={Paper} variant="outlined">
                <Table>
                    <TableHead>
                        <TableRow>
                            <TableCell>Name</TableCell>
                            <TableCell>Type</TableCell>
                            <TableCell>Capacity</TableCell>
                            <TableCell>Rate</TableCell>
                            <TableCell>Bookings</TableCell>
                            <TableCell>Status</TableCell>
                            <TableCell>Actions</TableCell>
                        </TableRow>
                    </TableHead>
                    <TableBody>
                        {resources?.map((resource) => (
                            <TableRow key={resource.id}>
                                <TableCell>
                                    <Typography fontWeight="medium">{resource.name}</Typography>
                                    <Typography variant="caption" color="text.secondary">
                                        {resource.resource_code}
                                    </Typography>
                                </TableCell>
                                <TableCell>{resource.resource_type}</TableCell>
                                <TableCell>{resource.capacity || '-'}</TableCell>
                                <TableCell>
                                    {resource.hourly_rate > 0 ? `$${resource.hourly_rate}/hr` : 'Free'}
                                </TableCell>
                                <TableCell>{resource.total_bookings}</TableCell>
                                <TableCell>
                                    <Chip
                                        label={resource.is_active ? 'Active' : 'Inactive'}
                                        color={resource.is_active ? 'success' : 'default'}
                                        size="small"
                                    />
                                </TableCell>
                                <TableCell>
                                    <IconButton size="small">
                                        <EditIcon fontSize="small" />
                                    </IconButton>
                                </TableCell>
                            </TableRow>
                        ))}
                    </TableBody>
                </Table>
            </TableContainer>
        </Box>
    );

    const renderApprovalsTab = () => (
        <Box>
            <Typography variant="h6" gutterBottom>
                Pending Approvals ({pendingBookings?.length || 0})
            </Typography>

            {pendingBookings?.length === 0 ? (
                <Alert severity="info">No pending approvals</Alert>
            ) : (
                <List>
                    {pendingBookings?.map((booking) => {
                        const { date, time } = formatDateTime(booking.start_time, booking.end_time);
                        return (
                            <Paper key={booking.id} sx={{ mb: 2 }}>
                                <ListItem>
                                    <ListItemText
                                        primary={booking.event_title || 'Untitled Booking'}
                                        secondary={
                                            <>
                                                <Typography component="span" variant="body2">
                                                    {booking.resource.name}
                                                </Typography>
                                                <br />
                                                <Typography component="span" variant="body2" color="text.secondary">
                                                    {date} | {time}
                                                </Typography>
                                                <br />
                                                <Typography component="span" variant="body2">
                                                    Purpose: {booking.purpose}
                                                </Typography>
                                            </>
                                        }
                                    />
                                    <Box sx={{ display: 'flex', gap: 1 }}>
                                        <Button
                                            variant="contained"
                                            color="success"
                                            size="small"
                                            startIcon={<ApproveIcon />}
                                            onClick={() => approveMutation.mutate({ id: booking.id, action: 'approve' })}
                                            disabled={approveMutation.isPending}
                                        >
                                            Approve
                                        </Button>
                                        <Button
                                            variant="outlined"
                                            color="error"
                                            size="small"
                                            startIcon={<DenyIcon />}
                                            onClick={() => setSelectedBooking(booking)}
                                            disabled={approveMutation.isPending}
                                        >
                                            Deny
                                        </Button>
                                    </Box>
                                </ListItem>
                            </Paper>
                        );
                    })}
                </List>
            )}
        </Box>
    );

    const renderBillingTab = () => (
        <Box>
            <Typography variant="h6" gutterBottom>
                Billing Summary
            </Typography>

            <Grid container spacing={2} sx={{ mb: 3 }}>
                <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                    <Card>
                        <CardContent>
                            <Typography color="text.secondary" variant="body2">
                                Total Bookings
                            </Typography>
                            <Typography variant="h4">
                                {billingSummary?.total_bookings || 0}
                            </Typography>
                        </CardContent>
                    </Card>
                </Grid>
                <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                    <Card>
                        <CardContent>
                            <Typography color="text.secondary" variant="body2">
                                Total Revenue
                            </Typography>
                            <Typography variant="h4">
                                ${(billingSummary?.total_revenue || 0).toFixed(2)}
                            </Typography>
                        </CardContent>
                    </Card>
                </Grid>
                <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                    <Card>
                        <CardContent>
                            <Typography color="text.secondary" variant="body2">
                                Pending Invoices
                            </Typography>
                            <Typography variant="h4">
                                {billingSummary?.pending_invoices || 0}
                            </Typography>
                        </CardContent>
                    </Card>
                </Grid>
                <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                    <Card>
                        <CardContent>
                            <Typography color="text.secondary" variant="body2">
                                Pending Amount
                            </Typography>
                            <Typography variant="h4" color="warning.main">
                                ${(billingSummary?.pending_amount || 0).toFixed(2)}
                            </Typography>
                        </CardContent>
                    </Card>
                </Grid>
            </Grid>

            <Typography variant="h6" gutterBottom>
                Recent Paid Bookings
            </Typography>

            <TableContainer component={Paper} variant="outlined">
                <Table size="small">
                    <TableHead>
                        <TableRow>
                            <TableCell>Event</TableCell>
                            <TableCell>Resource</TableCell>
                            <TableCell>Date</TableCell>
                            <TableCell align="right">Amount</TableCell>
                        </TableRow>
                    </TableHead>
                    <TableBody>
                        {allBookings
                            ?.filter((b) => b.is_billable && b.total_amount > 0)
                            .slice(0, 10)
                            .map((booking) => {
                                const { date } = formatDateTime(booking.start_time, booking.end_time);
                                return (
                                    <TableRow key={booking.id}>
                                        <TableCell>{booking.event_title || 'Untitled'}</TableCell>
                                        <TableCell>{booking.resource.name}</TableCell>
                                        <TableCell>{date}</TableCell>
                                        <TableCell align="right">
                                            ${booking.total_amount.toFixed(2)}
                                        </TableCell>
                                    </TableRow>
                                );
                            })}
                    </TableBody>
                </Table>
            </TableContainer>
        </Box>
    );

    return (
        <Box sx={{ p: 2 }}>
            <Typography variant="h4" gutterBottom>
                Resource Administration
            </Typography>

            <Tabs value={activeTab} onChange={(_, v) => setActiveTab(v)} sx={{ mb: 2 }}>
                <Tab label="Resources" />
                <Tab label={`Pending Approvals (${pendingBookings?.length || 0})`} />
                <Tab label="Billing" />
            </Tabs>

            {activeTab === 0 && renderResourcesTab()}
            {activeTab === 1 && renderApprovalsTab()}
            {activeTab === 2 && renderBillingTab()}

            {/* Create Resource Dialog */}
            <Dialog
                open={createDialogOpen}
                onClose={() => setCreateDialogOpen(false)}
                maxWidth="sm"
                fullWidth
            >
                <DialogTitle>Add New Resource</DialogTitle>
                <DialogContent>
                    <Grid container spacing={2} sx={{ mt: 0.5 }}>
                        <Grid size={{ xs: 12 }}>
                            <TextField fullWidth label="Resource Name" id="resource-name" />
                        </Grid>
                        <Grid size={{ xs: 6 }}>
                            <TextField fullWidth label="Resource Code" id="resource-code" />
                        </Grid>
                        <Grid size={{ xs: 6 }}>
                            <FormControl fullWidth>
                                <InputLabel>Type</InputLabel>
                                <Select label="Type" id="resource-type" defaultValue="room">
                                    <MenuItem value="room">Room</MenuItem>
                                    <MenuItem value="equipment">Equipment</MenuItem>
                                    <MenuItem value="vehicle">Vehicle</MenuItem>
                                    <MenuItem value="lab">Lab</MenuItem>
                                    <MenuItem value="sports">Sports</MenuItem>
                                </Select>
                            </FormControl>
                        </Grid>
                        <Grid size={{ xs: 6 }}>
                            <TextField fullWidth type="number" label="Capacity" id="resource-capacity" />
                        </Grid>
                        <Grid size={{ xs: 6 }}>
                            <TextField
                                fullWidth
                                type="number"
                                label="Hourly Rate ($)"
                                id="resource-rate"
                                defaultValue={0}
                            />
                        </Grid>
                        <Grid size={{ xs: 12 }}>
                            <TextField
                                fullWidth
                                multiline
                                rows={2}
                                label="Description"
                                id="resource-description"
                            />
                        </Grid>
                    </Grid>
                </DialogContent>
                <DialogActions>
                    <Button onClick={() => setCreateDialogOpen(false)}>Cancel</Button>
                    <Button
                        onClick={() => {
                            createResourceMutation.mutate({
                                name: (document.getElementById('resource-name') as HTMLInputElement)?.value,
                                resource_code: (document.getElementById('resource-code') as HTMLInputElement)?.value,
                                resource_type: (document.getElementById('resource-type') as HTMLSelectElement)?.value,
                                capacity: parseInt((document.getElementById('resource-capacity') as HTMLInputElement)?.value) || undefined,
                                hourly_rate: parseFloat((document.getElementById('resource-rate') as HTMLInputElement)?.value) || 0,
                                description: (document.getElementById('resource-description') as HTMLInputElement)?.value,
                            });
                        }}
                        variant="contained"
                        disabled={createResourceMutation.isPending}
                    >
                        Create
                    </Button>
                </DialogActions>
            </Dialog>

            {/* Deny Booking Dialog */}
            <Dialog open={!!selectedBooking} onClose={() => setSelectedBooking(null)}>
                <DialogTitle>Deny Booking</DialogTitle>
                <DialogContent>
                    <Typography gutterBottom>
                        Are you sure you want to deny this booking?
                    </Typography>
                    <TextField
                        fullWidth
                        multiline
                        rows={2}
                        label="Reason (optional)"
                        value={approvalNotes}
                        onChange={(e) => setApprovalNotes(e.target.value)}
                        sx={{ mt: 1 }}
                    />
                </DialogContent>
                <DialogActions>
                    <Button onClick={() => setSelectedBooking(null)}>Cancel</Button>
                    <Button
                        onClick={() =>
                            selectedBooking &&
                            approveMutation.mutate({ id: selectedBooking.id, action: 'deny' })
                        }
                        color="error"
                        disabled={approveMutation.isPending}
                    >
                        Deny Booking
                    </Button>
                </DialogActions>
            </Dialog>
        </Box>
    );
};

export default ResourceAdmin;
