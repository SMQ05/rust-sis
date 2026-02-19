import React, { useState } from 'react';
import {
    Box,
    Typography,
    Card,
    CardContent,
    Grid,
    Chip,
    Button,
    Tabs,
    Tab,
    Table,
    TableBody,
    TableCell,
    TableContainer,
    TableHead,
    TableRow,
    Paper,
    IconButton,
    Dialog,
    DialogTitle,
    DialogContent,
    DialogActions,
    Alert,
    Tooltip,
} from '@mui/material';
import {
    CalendarToday as CalendarIcon,
    LocationOn as LocationIcon,
    AccessTime as TimeIcon,
    Cancel as CancelIcon,
    Edit as EditIcon,
    CheckCircle as ApprovedIcon,
    Pending as PendingIcon,
    EventAvailable as ConfirmedIcon,
    Payment as PaymentIcon,
} from '@mui/icons-material';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { format, parseISO, isPast } from 'date-fns';

interface Booking {
    id: string;
    resource: {
        id: string;
        name: string;
        location_details?: string;
    };
    event_title?: string;
    purpose: string;
    start_time: string;
    end_time: string;
    status: 'pending' | 'approved' | 'denied' | 'cancelled' | 'confirmed' | 'completed';
    is_billable: boolean;
    total_amount: number;
    billing_status?: string;
    created_at: string;
}

export const MyBookings: React.FC = () => {
    const queryClient = useQueryClient();
    const [activeTab, setActiveTab] = useState(0);
    const [cancelDialogOpen, setCancelDialogOpen] = useState<string | null>(null);
    const [selectedBooking, setSelectedBooking] = useState<Booking | null>(null);

    // Fetch my bookings
    const { data: bookings, isLoading } = useQuery({
        queryKey: ['my-resource-bookings'],
        queryFn: async () => {
            const response = await fetch('/api/resource-bookings?mine=true');
            if (!response.ok) throw new Error('Failed to fetch bookings');
            return response.json() as Promise<Booking[]>;
        },
    });

    // Cancel booking mutation
    const cancelMutation = useMutation({
        mutationFn: async (bookingId: string) => {
            const response = await fetch(`/api/resource-bookings/${bookingId}`, {
                method: 'DELETE',
            });
            if (!response.ok) {
                const error = await response.json();
                throw new Error(error.error || 'Cancellation failed');
            }
            return response.json();
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['my-resource-bookings'] });
            setCancelDialogOpen(null);
        },
    });

    const formatDateTime = (start: string, end: string) => {
        const startDate = parseISO(start);
        const endDate = parseISO(end);
        return {
            date: format(startDate, 'EEEE, MMMM d, yyyy'),
            time: `${format(startDate, 'h:mm a')} - ${format(endDate, 'h:mm a')}`,
        };
    };

    const getStatusChip = (status: string) => {
        const statusConfig: Record<string, { color: any; icon: React.ReactNode }> = {
            pending: { color: 'warning', icon: <PendingIcon /> },
            approved: { color: 'info', icon: <ApprovedIcon /> },
            confirmed: { color: 'success', icon: <ConfirmedIcon /> },
            completed: { color: 'default', icon: <ConfirmedIcon /> },
            cancelled: { color: 'error', icon: <CancelIcon /> },
            denied: { color: 'error', icon: <CancelIcon /> },
        };
        const config = statusConfig[status] || { color: 'default', icon: null };
        return (
            <Chip
                label={status.charAt(0).toUpperCase() + status.slice(1)}
                color={config.color}
                size="small"
                icon={config.icon}
            />
        );
    };

    const canCancel = (booking: Booking) => {
        return ['pending', 'approved', 'confirmed'].includes(booking.status) && !isPast(parseISO(booking.start_time));
    };

    const upcomingBookings = bookings?.filter(
        (b) => !isPast(parseISO(b.end_time)) && b.status !== 'cancelled'
    ) || [];

    const pastBookings = bookings?.filter(
        (b) => isPast(parseISO(b.end_time)) || b.status === 'cancelled' || b.status === 'completed'
    ) || [];

    const pendingApprovals = bookings?.filter((b) => b.status === 'pending') || [];

    if (isLoading) {
        return (
            <Box sx={{ p: 2 }}>
                <Typography>Loading your bookings...</Typography>
            </Box>
        );
    }

    return (
        <Box sx={{ p: 2 }}>
            <Typography variant="h5" gutterBottom>
                My Bookings
            </Typography>

            {/* Stats */}
            <Grid container spacing={2} sx={{ mb: 3 }}>
                <Grid size={{ xs: 6, sm: 3 }}>
                    <Card>
                        <CardContent sx={{ textAlign: 'center' }}>
                            <Typography variant="h4">{upcomingBookings.length}</Typography>
                            <Typography variant="body2" color="text.secondary">
                                Upcoming
                            </Typography>
                        </CardContent>
                    </Card>
                </Grid>
                <Grid size={{ xs: 6, sm: 3 }}>
                    <Card>
                        <CardContent sx={{ textAlign: 'center' }}>
                            <Typography variant="h4">{pendingApprovals.length}</Typography>
                            <Typography variant="body2" color="text.secondary">
                                Pending Approval
                            </Typography>
                        </CardContent>
                    </Card>
                </Grid>
            </Grid>

            <Tabs value={activeTab} onChange={(_, v) => setActiveTab(v)} sx={{ mb: 2 }}>
                <Tab label={`Upcoming (${upcomingBookings.length})`} />
                <Tab label={`Past (${pastBookings.length})`} />
            </Tabs>

            {activeTab === 0 && (
                <>
                    {upcomingBookings.length === 0 ? (
                        <Alert severity="info">You have no upcoming bookings</Alert>
                    ) : (
                        <Grid container spacing={2}>
                            {upcomingBookings.map((booking) => {
                                const { date, time } = formatDateTime(booking.start_time, booking.end_time);
                                return (
                                    <Grid size={{ xs: 12, md: 6 }} key={booking.id}>
                                        <Card variant="outlined">
                                            <CardContent>
                                                <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 2 }}>
                                                    <Typography variant="h6" sx={{ fontSize: '1.1rem' }}>
                                                        {booking.event_title || 'Untitled Booking'}
                                                    </Typography>
                                                    {getStatusChip(booking.status)}
                                                </Box>

                                                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}>
                                                    <LocationIcon fontSize="small" color="action" />
                                                    <Typography variant="body2">
                                                        {booking.resource.name}
                                                    </Typography>
                                                </Box>

                                                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}>
                                                    <CalendarIcon fontSize="small" color="action" />
                                                    <Typography variant="body2">{date}</Typography>
                                                </Box>

                                                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 2 }}>
                                                    <TimeIcon fontSize="small" color="action" />
                                                    <Typography variant="body2">{time}</Typography>
                                                </Box>

                                                {booking.is_billable && booking.total_amount > 0 && (
                                                    <Chip
                                                        icon={<PaymentIcon />}
                                                        label={`$${booking.total_amount.toFixed(2)}`}
                                                        size="small"
                                                        color="primary"
                                                        variant="outlined"
                                                        sx={{ mb: 1 }}
                                                    />
                                                )}

                                                <Box sx={{ display: 'flex', gap: 1, mt: 2 }}>
                                                    <Button
                                                        size="small"
                                                        variant="outlined"
                                                        onClick={() => setSelectedBooking(booking)}
                                                    >
                                                        View Details
                                                    </Button>
                                                    {canCancel(booking) && (
                                                        <Button
                                                            size="small"
                                                            color="error"
                                                            startIcon={<CancelIcon />}
                                                            onClick={() => setCancelDialogOpen(booking.id)}
                                                        >
                                                            Cancel
                                                        </Button>
                                                    )}
                                                </Box>
                                            </CardContent>
                                        </Card>
                                    </Grid>
                                );
                            })}
                        </Grid>
                    )}
                </>
            )}

            {activeTab === 1 && (
                <TableContainer component={Paper} variant="outlined">
                    <Table size="small">
                        <TableHead>
                            <TableRow>
                                <TableCell>Event</TableCell>
                                <TableCell>Resource</TableCell>
                                <TableCell>Date</TableCell>
                                <TableCell>Status</TableCell>
                            </TableRow>
                        </TableHead>
                        <TableBody>
                            {pastBookings.map((booking) => {
                                const { date } = formatDateTime(booking.start_time, booking.end_time);
                                return (
                                    <TableRow key={booking.id}>
                                        <TableCell>{booking.event_title || 'Untitled'}</TableCell>
                                        <TableCell>{booking.resource.name}</TableCell>
                                        <TableCell>{date}</TableCell>
                                        <TableCell>{getStatusChip(booking.status)}</TableCell>
                                    </TableRow>
                                );
                            })}
                        </TableBody>
                    </Table>
                </TableContainer>
            )}

            {/* Booking Detail Dialog */}
            <Dialog
                open={!!selectedBooking}
                onClose={() => setSelectedBooking(null)}
                maxWidth="sm"
                fullWidth
            >
                <DialogTitle>Booking Details</DialogTitle>
                <DialogContent>
                    {selectedBooking && (
                        <Box>
                            <Typography variant="h6" gutterBottom>
                                {selectedBooking.event_title || 'Untitled Booking'}
                            </Typography>

                            <Grid container spacing={2}>
                                <Grid size={{ xs: 12 }}>
                                    <Typography variant="subtitle2" color="text.secondary">
                                        Resource
                                    </Typography>
                                    <Typography>{selectedBooking.resource.name}</Typography>
                                </Grid>

                                <Grid size={{ xs: 12 }}>
                                    <Typography variant="subtitle2" color="text.secondary">
                                        Date & Time
                                    </Typography>
                                    <Typography>
                                        {formatDateTime(selectedBooking.start_time, selectedBooking.end_time).date}
                                        <br />
                                        {formatDateTime(selectedBooking.start_time, selectedBooking.end_time).time}
                                    </Typography>
                                </Grid>

                                <Grid size={{ xs: 12 }}>
                                    <Typography variant="subtitle2" color="text.secondary">
                                        Purpose
                                    </Typography>
                                    <Typography>{selectedBooking.purpose}</Typography>
                                </Grid>

                                <Grid size={{ xs: 12 }}>
                                    <Typography variant="subtitle2" color="text.secondary">
                                        Status
                                    </Typography>
                                    {getStatusChip(selectedBooking.status)}
                                </Grid>

                                {selectedBooking.is_billable && (
                                    <Grid size={{ xs: 12 }}>
                                        <Typography variant="subtitle2" color="text.secondary">
                                            Payment
                                        </Typography>
                                        <Typography>
                                            Amount: ${selectedBooking.total_amount.toFixed(2)}
                                            <br />
                                            Status: {selectedBooking.billing_status || 'Pending'}
                                        </Typography>
                                    </Grid>
                                )}
                            </Grid>
                        </Box>
                    )}
                </DialogContent>
                <DialogActions>
                    <Button onClick={() => setSelectedBooking(null)}>Close</Button>
                </DialogActions>
            </Dialog>

            {/* Cancel Dialog */}
            <Dialog open={!!cancelDialogOpen} onClose={() => setCancelDialogOpen(null)}>
                <DialogTitle>Cancel Booking</DialogTitle>
                <DialogContent>
                    <Typography>
                        Are you sure you want to cancel this booking?
                    </Typography>
                    <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
                        This action cannot be undone.
                    </Typography>
                    {cancelMutation.isError && (
                        <Alert severity="error" sx={{ mt: 2 }}>
                            {cancelMutation.error?.message}
                        </Alert>
                    )}
                </DialogContent>
                <DialogActions>
                    <Button onClick={() => setCancelDialogOpen(null)}>Keep Booking</Button>
                    <Button
                        onClick={() => cancelDialogOpen && cancelMutation.mutate(cancelDialogOpen)}
                        color="error"
                        disabled={cancelMutation.isPending}
                    >
                        {cancelMutation.isPending ? 'Cancelling...' : 'Yes, Cancel'}
                    </Button>
                </DialogActions>
            </Dialog>
        </Box>
    );
};

export default MyBookings;
