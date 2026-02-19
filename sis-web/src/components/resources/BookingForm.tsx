import React, { useState } from 'react';
import {
    Box,
    Typography,
    TextField,
    Button,
    Grid,
    FormControl,
    InputLabel,
    Select,
    MenuItem,
    Paper,
    Stepper,
    Step,
    StepLabel,
    Alert,
    Checkbox,
    FormControlLabel,
    Divider,
    Chip,
} from '@mui/material';
import {
    Event as EventIcon,
    AccessTime as TimeIcon,
    People as PeopleIcon,
    CheckCircle as SuccessIcon,
} from '@mui/icons-material';
import { useMutation, useQuery } from '@tanstack/react-query';
import { format, addHours } from 'date-fns';

interface Resource {
    id: string;
    name: string;
    resource_type: string;
    capacity?: number;
    hourly_rate?: number;
    min_booking_duration_minutes: number;
    max_booking_duration_hours: number;
    features?: string[];
    requires_approval: boolean;
}

interface BookingFormProps {
    resourceId?: string;
    initialDate?: Date;
    onSuccess?: () => void;
    onCancel?: () => void;
}

const STEPS = ['Select Resource & Time', 'Booking Details', 'Review & Confirm'];

export const BookingForm: React.FC<BookingFormProps> = ({
    resourceId: initialResourceId,
    initialDate,
    onSuccess,
    onCancel,
}) => {
    const [activeStep, setActiveStep] = useState(0);
    const [formData, setFormData] = useState({
        resource_id: initialResourceId || '',
        date: initialDate ? format(initialDate, 'yyyy-MM-dd') : format(new Date(), 'yyyy-MM-dd'),
        start_time: initialDate ? format(initialDate, 'HH:mm') : '09:00',
        duration_hours: 1,
        purpose: '',
        event_title: '',
        attendees: 1,
        setup_requirements: '',
        av_requirements: '',
        catering_required: false,
        catering_details: '',
    });
    const [error, setError] = useState<string | null>(null);

    // Fetch resources
    const { data: resources } = useQuery({
        queryKey: ['resources'],
        queryFn: async () => {
            const response = await fetch('/api/resources?available=true');
            if (!response.ok) throw new Error('Failed to fetch resources');
            return response.json() as Promise<Resource[]>;
        },
    });

    const selectedResource = resources?.find((r) => r.id === formData.resource_id);

    // Check availability
    const { data: availability } = useQuery({
        queryKey: [
            'resource-availability',
            formData.resource_id,
            formData.date,
            formData.start_time,
        ],
        queryFn: async () => {
            if (!formData.resource_id) return null;
            const response = await fetch(
                `/api/resources/${formData.resource_id}/availability?start_date=${formData.date}&end_date=${formData.date}`
            );
            if (!response.ok) throw new Error('Failed to check availability');
            return response.json();
        },
        enabled: !!formData.resource_id && activeStep >= 0,
    });

    // Create booking mutation
    const bookingMutation = useMutation({
        mutationFn: async () => {
            const startDateTime = new Date(`${formData.date}T${formData.start_time}`);
            const endDateTime = addHours(startDateTime, formData.duration_hours);

            const response = await fetch('/api/resource-bookings', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    resource_id: formData.resource_id,
                    start_time: startDateTime.toISOString(),
                    end_time: endDateTime.toISOString(),
                    purpose: formData.purpose,
                    event_title: formData.event_title || undefined,
                    attendees: formData.attendees,
                    setup_requirements: formData.setup_requirements || undefined,
                    av_requirements: formData.av_requirements || undefined,
                    catering_required: formData.catering_required,
                    catering_details: formData.catering_required ? formData.catering_details : undefined,
                }),
            });
            if (!response.ok) {
                const error = await response.json();
                throw new Error(error.error || 'Booking failed');
            }
            return response.json();
        },
        onSuccess: () => {
            setActiveStep(3); // Success step
            onSuccess?.();
        },
        onError: (err: Error) => {
            setError(err.message);
        },
    });

    const handleNext = () => {
        // Validation
        if (activeStep === 0) {
            if (!formData.resource_id) {
                setError('Please select a resource');
                return;
            }
            if (!formData.date || !formData.start_time) {
                setError('Please select date and time');
                return;
            }
        }
        if (activeStep === 1) {
            if (!formData.purpose.trim()) {
                setError('Please enter a purpose');
                return;
            }
        }
        setError(null);
        setActiveStep((prev) => prev + 1);
    };

    const handleBack = () => {
        setError(null);
        setActiveStep((prev) => prev - 1);
    };

    const calculateTotalCost = () => {
        if (!selectedResource?.hourly_rate) return 0;
        return selectedResource.hourly_rate * formData.duration_hours;
    };

    const renderStepContent = () => {
        switch (activeStep) {
            case 0:
                return (
                    <Grid container spacing={3}>
                        <Grid size={{ xs: 12 }}>
                            <FormControl fullWidth required>
                                <InputLabel>Resource</InputLabel>
                                <Select
                                    value={formData.resource_id}
                                    label="Resource"
                                    onChange={(e) =>
                                        setFormData({ ...formData, resource_id: e.target.value as string })
                                    }
                                >
                                    {resources?.map((resource) => (
                                        <MenuItem key={resource.id} value={resource.id}>
                                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                                <span>{resource.name}</span>
                                                {resource.capacity && (
                                                    <Chip label={`Capacity: ${resource.capacity}`} size="small" />
                                                )}
                                                {resource.hourly_rate > 0 && (
                                                    <Chip
                                                        label={`$${resource.hourly_rate}/hr`}
                                                        size="small"
                                                        color="primary"
                                                        variant="outlined"
                                                    />
                                                )}
                                            </Box>
                                        </MenuItem>
                                    ))}
                                </Select>
                            </FormControl>
                        </Grid>

                        {selectedResource && (
                            <Grid size={{ xs: 12 }}>
                                <Paper variant="outlined" sx={{ p: 2, bgcolor: 'grey.50' }}>
                                    <Typography variant="subtitle2" gutterBottom>
                                        Resource Details
                                    </Typography>
                                    <Typography variant="body2" color="text.secondary">
                                        Type: {selectedResource.resource_type}
                                    </Typography>
                                    {selectedResource.capacity && (
                                        <Typography variant="body2" color="text.secondary">
                                            Capacity: {selectedResource.capacity} people
                                        </Typography>
                                    )}
                                    {selectedResource.features && selectedResource.features.length > 0 && (
                                        <Box sx={{ mt: 1 }}>
                                            <Typography variant="body2" color="text.secondary">
                                                Features:
                                            </Typography>
                                            <Box sx={{ display: 'flex', gap: 0.5, flexWrap: 'wrap', mt: 0.5 }}>
                                                {selectedResource.features.map((feature) => (
                                                    <Chip key={feature} label={feature} size="small" />
                                                ))}
                                            </Box>
                                        </Box>
                                    )}
                                    {selectedResource.requires_approval && (
                                        <Alert severity="info" sx={{ mt: 1 }}>
                                            This resource requires approval for booking.
                                        </Alert>
                                    )}
                                </Paper>
                            </Grid>
                        )}

                        <Grid size={{ xs: 12, sm: 6 }}>
                            <TextField
                                fullWidth
                                label="Date"
                                type="date"
                                value={formData.date}
                                onChange={(e) => setFormData({ ...formData, date: e.target.value })}
                                InputLabelProps={{ shrink: true }}
                                inputProps={{ min: format(new Date(), 'yyyy-MM-dd') }}
                            />
                        </Grid>

                        <Grid size={{ xs: 12, sm: 6 }}>
                            <TextField
                                fullWidth
                                label="Start Time"
                                type="time"
                                value={formData.start_time}
                                onChange={(e) => setFormData({ ...formData, start_time: e.target.value })}
                                InputLabelProps={{ shrink: true }}
                            />
                        </Grid>

                        <Grid size={{ xs: 12 }}>
                            <FormControl fullWidth>
                                <InputLabel>Duration</InputLabel>
                                <Select
                                    value={formData.duration_hours}
                                    label="Duration"
                                    onChange={(e) =>
                                        setFormData({ ...formData, duration_hours: e.target.value as number })
                                    }
                                >
                                    {[0.5, 1, 1.5, 2, 3, 4, 5, 6, 8].map((hours) => (
                                        <MenuItem key={hours} value={hours}>
                                            {hours} hour{hours !== 1 ? 's' : ''}
                                        </MenuItem>
                                    ))}
                                </Select>
                            </FormControl>
                        </Grid>
                    </Grid>
                );

            case 1:
                return (
                    <Grid container spacing={3}>
                        <Grid size={{ xs: 12 }}>
                            <TextField
                                fullWidth
                                label="Event Title"
                                value={formData.event_title}
                                onChange={(e) => setFormData({ ...formData, event_title: e.target.value })}
                                placeholder="e.g., Math Department Meeting"
                            />
                        </Grid>

                        <Grid size={{ xs: 12 }}>
                            <TextField
                                fullWidth
                                required
                                label="Purpose"
                                multiline
                                rows={2}
                                value={formData.purpose}
                                onChange={(e) => setFormData({ ...formData, purpose: e.target.value })}
                                placeholder="Describe the purpose of this booking"
                            />
                        </Grid>

                        <Grid size={{ xs: 12, sm: 6 }}>
                            <TextField
                                fullWidth
                                type="number"
                                label="Number of Attendees"
                                value={formData.attendees}
                                onChange={(e) =>
                                    setFormData({ ...formData, attendees: parseInt(e.target.value) || 1 })
                                }
                                InputProps={{
                                    startAdornment: <PeopleIcon sx={{ mr: 1, color: 'text.secondary' }} />,
                                }}
                            />
                        </Grid>

                        <Grid size={{ xs: 12 }}>
                            <TextField
                                fullWidth
                                label="Setup Requirements"
                                multiline
                                rows={2}
                                value={formData.setup_requirements}
                                onChange={(e) =>
                                    setFormData({ ...formData, setup_requirements: e.target.value })
                                }
                                placeholder="Any special setup requirements (chairs, tables, etc.)"
                            />
                        </Grid>

                        <Grid size={{ xs: 12 }}>
                            <TextField
                                fullWidth
                                label="A/V Requirements"
                                value={formData.av_requirements}
                                onChange={(e) => setFormData({ ...formData, av_requirements: e.target.value })}
                                placeholder="Projector, microphone, etc."
                            />
                        </Grid>

                        <Grid size={{ xs: 12 }}>
                            <FormControlLabel
                                control={
                                    <Checkbox
                                        checked={formData.catering_required}
                                        onChange={(e) =>
                                            setFormData({ ...formData, catering_required: e.target.checked })
                                        }
                                    />
                                }
                                label="Catering Required"
                            />
                        </Grid>

                        {formData.catering_required && (
                            <Grid size={{ xs: 12 }}>
                                <TextField
                                    fullWidth
                                    label="Catering Details"
                                    multiline
                                    rows={2}
                                    value={formData.catering_details}
                                    onChange={(e) =>
                                        setFormData({ ...formData, catering_details: e.target.value })
                                    }
                                    placeholder="Describe catering requirements"
                                />
                            </Grid>
                        )}
                    </Grid>
                );

            case 2:
                const startDateTime = new Date(`${formData.date}T${formData.start_time}`);
                const endDateTime = addHours(startDateTime, formData.duration_hours);
                const totalCost = calculateTotalCost();

                return (
                    <Box>
                        <Paper variant="outlined" sx={{ p: 3 }}>
                            <Typography variant="h6" gutterBottom>
                                Booking Summary
                            </Typography>

                            <Grid container spacing={2}>
                                <Grid size={{ xs: 12, sm: 6 }}>
                                    <Typography variant="subtitle2" color="text.secondary">
                                        Resource
                                    </Typography>
                                    <Typography>{selectedResource?.name}</Typography>
                                </Grid>

                                <Grid size={{ xs: 12, sm: 6 }}>
                                    <Typography variant="subtitle2" color="text.secondary">
                                        Date & Time
                                    </Typography>
                                    <Typography>
                                        {format(startDateTime, 'EEEE, MMMM d, yyyy')}
                                        <br />
                                        {format(startDateTime, 'h:mm a')} - {format(endDateTime, 'h:mm a')}
                                    </Typography>
                                </Grid>

                                <Grid size={{ xs: 12 }}>
                                    <Divider sx={{ my: 1 }} />
                                </Grid>

                                <Grid size={{ xs: 12 }}>
                                    <Typography variant="subtitle2" color="text.secondary">
                                        Event
                                    </Typography>
                                    <Typography>{formData.event_title || 'Untitled Event'}</Typography>
                                </Grid>

                                <Grid size={{ xs: 12 }}>
                                    <Typography variant="subtitle2" color="text.secondary">
                                        Purpose
                                    </Typography>
                                    <Typography>{formData.purpose}</Typography>
                                </Grid>

                                <Grid size={{ xs: 12, sm: 6 }}>
                                    <Typography variant="subtitle2" color="text.secondary">
                                        Attendees
                                    </Typography>
                                    <Typography>{formData.attendees} people</Typography>
                                </Grid>

                                {totalCost > 0 && (
                                    <Grid size={{ xs: 12, sm: 6 }}>
                                        <Typography variant="subtitle2" color="text.secondary">
                                            Estimated Cost
                                        </Typography>
                                        <Typography variant="h6" color="primary">
                                            ${totalCost.toFixed(2)}
                                        </Typography>
                                    </Grid>
                                )}

                                {selectedResource?.requires_approval && (
                                    <Grid size={{ xs: 12 }}>
                                        <Alert severity="info">
                                            This booking requires approval. You will be notified once it's reviewed.
                                        </Alert>
                                    </Grid>
                                )}
                            </Grid>
                        </Paper>
                    </Box>
                );

            case 3:
                return (
                    <Box sx={{ textAlign: 'center', py: 4 }}>
                        <SuccessIcon sx={{ fontSize: 64, color: 'success.main', mb: 2 }} />
                        <Typography variant="h5" gutterBottom>
                            Booking Created Successfully!
                        </Typography>
                        <Typography color="text.secondary">
                            {selectedResource?.requires_approval
                                ? 'Your booking is pending approval.'
                                : 'Your booking has been confirmed.'}
                        </Typography>
                    </Box>
                );

            default:
                return null;
        }
    };

    return (
        <Box sx={{ maxWidth: 800, mx: 'auto', p: 2 }}>
            <Typography variant="h5" gutterBottom>
                <EventIcon sx={{ mr: 1, verticalAlign: 'middle' }} />
                Book a Resource
            </Typography>

            <Stepper activeStep={activeStep} sx={{ mb: 4 }}>
                {STEPS.map((label) => (
                    <Step key={label}>
                        <StepLabel>{label}</StepLabel>
                    </Step>
                ))}
            </Stepper>

            {error && (
                <Alert severity="error" sx={{ mb: 3 }}>
                    {error}
                </Alert>
            )}

            <Box sx={{ mb: 3 }}>{renderStepContent()}</Box>

            {activeStep < 3 && (
                <Box sx={{ display: 'flex', justifyContent: 'space-between', mt: 3 }}>
                    <Button disabled={activeStep === 0} onClick={handleBack}>
                        Back
                    </Button>
                    <Box sx={{ display: 'flex', gap: 1 }}>
                        <Button onClick={onCancel} color="inherit">
                            Cancel
                        </Button>
                        {activeStep === 2 ? (
                            <Button
                                variant="contained"
                                onClick={() => bookingMutation.mutate()}
                                disabled={bookingMutation.isPending}
                            >
                                {bookingMutation.isPending ? 'Creating...' : 'Confirm Booking'}
                            </Button>
                        ) : (
                            <Button variant="contained" onClick={handleNext}>
                                Next
                            </Button>
                        )}
                    </Box>
                </Box>
            )}

            {activeStep === 3 && (
                <Box sx={{ textAlign: 'center', mt: 3 }}>
                    <Button variant="contained" onClick={onCancel}>
                        Close
                    </Button>
                </Box>
            )}
        </Box>
    );
};

export default BookingForm;
