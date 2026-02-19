import React, { useState } from 'react';
import {
    Box,
    Paper,
    Typography,
    Button,
    Grid,
    Chip,
    IconButton,
    Tooltip,
    Dialog,
    DialogTitle,
    DialogContent,
    DialogActions,
    List,
    ListItem,
    ListItemText,
    FormControl,
    InputLabel,
    Select,
    MenuItem,
} from '@mui/material';
import {
    ChevronLeft as PrevIcon,
    ChevronRight as NextIcon,
    Today as TodayIcon,
    Add as AddIcon,
    Event as EventIcon,
    AccessTime as TimeIcon,
} from '@mui/icons-material';
import { useQuery } from '@tanstack/react-query';
import { format, addDays, startOfWeek, isSameDay, parseISO } from 'date-fns';

interface Resource {
    id: string;
    name: string;
    resource_type: string;
    capacity?: number;
    location?: string;
}

interface Booking {
    id: string;
    resource_id: string;
    event_title?: string;
    purpose: string;
    start_time: string;
    end_time: string;
    status: string;
    booked_by_name?: string;
}

interface ResourceCalendarProps {
    selectedResourceId?: string;
    onBookingClick?: (booking: Booking) => void;
    onCreateBooking?: (date: Date, resourceId: string) => void;
}

const HOURS = Array.from({ length: 14 }, (_, i) => i + 7); // 7 AM to 8 PM
const DAYS_TO_SHOW = 7;

export const ResourceCalendar: React.FC<ResourceCalendarProps> = ({
    selectedResourceId,
    onBookingClick,
    onCreateBooking,
}) => {
    const [currentDate, setCurrentDate] = useState(new Date());
    const [view, setView] = useState<'week' | 'day'>('week');
    const [selectedBooking, setSelectedBooking] = useState<Booking | null>(null);

    // Calculate week range
    const weekStart = startOfWeek(currentDate, { weekStartsOn: 1 }); // Monday
    const weekDays = Array.from({ length: DAYS_TO_SHOW }, (_, i) => addDays(weekStart, i));

    // Fetch resources
    const { data: resources } = useQuery({
        queryKey: ['resources'],
        queryFn: async () => {
            const response = await fetch('/api/resources?available=true');
            if (!response.ok) throw new Error('Failed to fetch resources');
            return response.json() as Promise<Resource[]>;
        },
    });

    const activeResourceId = selectedResourceId || resources?.[0]?.id;

    // Fetch bookings for the week
    const { data: bookings } = useQuery({
        queryKey: ['resource-bookings', activeResourceId, weekStart.toISOString()],
        queryFn: async () => {
            if (!activeResourceId) return [];
            const start = weekStart.toISOString();
            const end = addDays(weekStart, DAYS_TO_SHOW).toISOString();
            const response = await fetch(
                `/api/resource-bookings?resource_id=${activeResourceId}&from=${start}&to=${end}`
            );
            if (!response.ok) throw new Error('Failed to fetch bookings');
            return response.json() as Promise<Booking[]>;
        },
        enabled: !!activeResourceId,
    });

    const navigateWeek = (direction: 'prev' | 'next') => {
        setCurrentDate((prev) => addDays(prev, direction === 'prev' ? -7 : 7));
    };

    const goToToday = () => {
        setCurrentDate(new Date());
    };

    const getBookingsForDayAndHour = (day: Date, hour: number) => {
        if (!bookings) return [];
        return bookings.filter((booking) => {
            const bookingStart = parseISO(booking.start_time);
            const bookingEnd = parseISO(booking.end_time);
            return (
                isSameDay(bookingStart, day) &&
                bookingStart.getHours() <= hour &&
                bookingEnd.getHours() > hour
            );
        });
    };

    const getStatusColor = (status: string) => {
        switch (status) {
            case 'confirmed':
            case 'approved':
                return 'success';
            case 'pending':
                return 'warning';
            case 'in_progress':
                return 'info';
            default:
                return 'default';
        }
    };

    return (
        <Box sx={{ p: 2 }}>
            {/* Header */}
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                    <Typography variant="h6">
                        {format(weekStart, 'MMMM yyyy')}
                    </Typography>
                    <Box sx={{ display: 'flex', gap: 0.5 }}>
                        <IconButton onClick={() => navigateWeek('prev')} size="small">
                            <PrevIcon />
                        </IconButton>
                        <IconButton onClick={goToToday} size="small">
                            <TodayIcon />
                        </IconButton>
                        <IconButton onClick={() => navigateWeek('next')} size="small">
                            <NextIcon />
                        </IconButton>
                    </Box>
                </Box>

                <Box sx={{ display: 'flex', gap: 2, alignItems: 'center' }}>
                    {!selectedResourceId && (
                        <FormControl size="small" sx={{ minWidth: 200 }}>
                            <InputLabel>Resource</InputLabel>
                            <Select
                                value={activeResourceId || ''}
                                label="Resource"
                                onChange={(e) => {
                                    // Resource changed
                                }}
                            >
                                {resources?.map((resource) => (
                                    <MenuItem key={resource.id} value={resource.id}>
                                        {resource.name}
                                    </MenuItem>
                                ))}
                            </Select>
                        </FormControl>
                    )}
                    <Button
                        variant="contained"
                        startIcon={<AddIcon />}
                        onClick={() => onCreateBooking?.(currentDate, activeResourceId || '')}
                    >
                        Book
                    </Button>
                </Box>
            </Box>

            {/* Calendar Grid */}
            <Paper variant="outlined">
                {/* Day Headers */}
                <Grid container sx={{ borderBottom: 1, borderColor: 'divider' }}>
                    <Grid size={{ xs: 1.5 }} sx={{ p: 1, borderRight: 1, borderColor: 'divider' }}>
                        <Typography variant="caption" fontWeight="bold">
                            Time
                        </Typography>
                    </Grid>
                    {weekDays.map((day) => (
                        <Grid
                            key={day.toISOString()}
                            size={{ xs: 1.5 }}
                            sx={{
                                p: 1,
                                textAlign: 'center',
                                borderRight: 1,
                                borderColor: 'divider',
                                bgcolor: isSameDay(day, new Date()) ? 'primary.light' : 'transparent',
                            }}
                        >
                            <Typography variant="caption" display="block" fontWeight="bold">
                                {format(day, 'EEE')}
                            </Typography>
                            <Typography variant="body2">{format(day, 'd')}</Typography>
                        </Grid>
                    ))}
                </Grid>

                {/* Time Slots */}
                <Box sx={{ maxHeight: 600, overflow: 'auto' }}>
                    {HOURS.map((hour) => (
                        <Grid container key={hour} sx={{ borderBottom: 1, borderColor: 'divider' }}>
                            <Grid
                                size={{ xs: 1.5 }}
                                sx={{
                                    p: 1,
                                    borderRight: 1,
                                    borderColor: 'divider',
                                    bgcolor: 'grey.50',
                                }}
                            >
                                <Typography variant="caption">
                                    {format(new Date().setHours(hour, 0), 'h a')}
                                </Typography>
                            </Grid>
                            {weekDays.map((day) => {
                                const slotBookings = getBookingsForDayAndHour(day, hour);
                                return (
                                    <Grid
                                        key={`${day.toISOString()}-${hour}`}
                                        size={{ xs: 1.5 }}
                                        sx={{
                                            p: 0.5,
                                            borderRight: 1,
                                            borderColor: 'divider',
                                            minHeight: 60,
                                            bgcolor: isSameDay(day, new Date())
                                                ? 'rgba(25, 118, 210, 0.05)'
                                                : 'transparent',
                                            cursor: 'pointer',
                                            '&:hover': {
                                                bgcolor: 'action.hover',
                                            },
                                        }}
                                        onClick={() =>
                                            onCreateBooking?.(
                                                new Date(day.setHours(hour)),
                                                activeResourceId || ''
                                            )
                                        }
                                    >
                                        {slotBookings.map((booking) => (
                                            <Tooltip
                                                key={booking.id}
                                                title={`${booking.event_title || booking.purpose} (${format(
                                                    parseISO(booking.start_time),
                                                    'h:mm a'
                                                )} - ${format(parseISO(booking.end_time), 'h:mm a')})`}
                                            >
                                                <Chip
                                                    label={booking.event_title || 'Booking'}
                                                    size="small"
                                                    color={getStatusColor(booking.status) as any}
                                                    sx={{
                                                        width: '100%',
                                                        mb: 0.5,
                                                        fontSize: '0.7rem',
                                                    }}
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        setSelectedBooking(booking);
                                                    }}
                                                />
                                            </Tooltip>
                                        ))}
                                    </Grid>
                                );
                            })}
                        </Grid>
                    ))}
                </Box>
            </Paper>

            {/* Booking Detail Dialog */}
            <Dialog
                open={!!selectedBooking}
                onClose={() => setSelectedBooking(null)}
                maxWidth="sm"
                fullWidth
            >
                <DialogTitle>
                    <EventIcon sx={{ mr: 1, verticalAlign: 'middle' }} />
                    Booking Details
                </DialogTitle>
                <DialogContent>
                    {selectedBooking && (
                        <List>
                            <ListItem>
                                <ListItemText
                                    primary="Event"
                                    secondary={selectedBooking.event_title || selectedBooking.purpose}
                                />
                            </ListItem>
                            <ListItem>
                                <ListItemText
                                    primary="Time"
                                    secondary={
                                        <>
                                            <TimeIcon sx={{ fontSize: 14, mr: 0.5, verticalAlign: 'middle' }} />
                                            {format(parseISO(selectedBooking.start_time), 'MMM d, yyyy h:mm a')} -
                                            {format(parseISO(selectedBooking.end_time), 'h:mm a')}
                                        </>
                                    }
                                />
                            </ListItem>
                            <ListItem>
                                <ListItemText
                                    primary="Status"
                                    secondary={
                                        <Chip
                                            label={selectedBooking.status}
                                            color={getStatusColor(selectedBooking.status) as any}
                                            size="small"
                                        />
                                    }
                                />
                            </ListItem>
                            {selectedBooking.booked_by_name && (
                                <ListItem>
                                    <ListItemText
                                        primary="Booked By"
                                        secondary={selectedBooking.booked_by_name}
                                    />
                                </ListItem>
                            )}
                        </List>
                    )}
                </DialogContent>
                <DialogActions>
                    <Button onClick={() => setSelectedBooking(null)}>Close</Button>
                    <Button
                        variant="contained"
                        onClick={() => {
                            if (selectedBooking) {
                                onBookingClick?.(selectedBooking);
                                setSelectedBooking(null);
                            }
                        }}
                    >
                        View Full Details
                    </Button>
                </DialogActions>
            </Dialog>
        </Box>
    );
};

export default ResourceCalendar;
