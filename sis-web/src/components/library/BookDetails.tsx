import React, { useState } from 'react';
import {
    Box,
    Card,
    CardContent,
    CardMedia,
    Typography,
    Grid,
    Chip,
    Button,
    Divider,
    Table,
    TableBody,
    TableCell,
    TableRow,
    Alert,
    Snackbar,
    Dialog,
    DialogTitle,
    DialogContent,
    DialogActions,
    TextField,
    List,
    ListItem,
    ListItemText,
    ListItemIcon,
} from '@mui/material';
import {
    Book as BookIcon,
    Person as AuthorIcon,
    Business as PublisherIcon,
    CalendarToday as CalendarIcon,
    LocalLibrary as LibraryIcon,
    QrCode as BarcodeIcon,
    CheckCircle as AvailableIcon,
    Cancel as UnavailableIcon,
    BookmarkBorder as HoldIcon,
    Warning as WarningIcon,
} from '@mui/icons-material';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';

interface BookCopy {
    id: string;
    copy_number: number;
    barcode: string;
    status: string;
    condition: string;
    location_code: string;
    shelf_location: string;
}

interface LibraryItem {
    id: string;
    title: string;
    subtitle?: string;
    authors: string[];
    publisher?: string;
    publication_year?: number;
    isbn?: string;
    issn?: string;
    item_type: string;
    cover_image_url?: string;
    subjects: string[];
    genres: string[];
    available_copies: number;
    total_copies: number;
    call_number: string;
    description?: string;
    pages?: number;
    language: string;
    dewey_decimal?: string;
    reading_level?: string;
    copies?: BookCopy[];
}

interface BookDetailsProps {
    itemId: string;
    onClose?: () => void;
}

export const BookDetails: React.FC<BookDetailsProps> = ({ itemId, onClose }) => {
    const queryClient = useQueryClient();
    const [holdDialogOpen, setHoldDialogOpen] = useState(false);
    const [checkoutDialogOpen, setCheckoutDialogOpen] = useState(false);
    const [snackbar, setSnackbar] = useState<{ open: boolean; message: string; severity: 'success' | 'error' }>({
        open: false,
        message: '',
        severity: 'success',
    });

    const { data: item, isLoading } = useQuery({
        queryKey: ['library-item', itemId],
        queryFn: async () => {
            const response = await fetch(`/api/library/catalog/${itemId}`);
            if (!response.ok) throw new Error('Failed to fetch item details');
            return response.json() as Promise<LibraryItem>;
        },
    });

    const holdMutation = useMutation({
        mutationFn: async (patronId: string) => {
            const response = await fetch('/api/library/holds', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    library_item_id: itemId,
                    patron_id: patronId,
                    pickup_location: 'Main Library',
                }),
            });
            if (!response.ok) throw new Error('Failed to place hold');
            return response.json();
        },
        onSuccess: () => {
            setSnackbar({ open: true, message: 'Hold placed successfully!', severity: 'success' });
            setHoldDialogOpen(false);
            queryClient.invalidateQueries({ queryKey: ['library-item', itemId] });
        },
        onError: (error: Error) => {
            setSnackbar({ open: true, message: error.message, severity: 'error' });
        },
    });

    const checkoutMutation = useMutation({
        mutationFn: async ({ copyId, patronId }: { copyId: string; patronId: string }) => {
            const response = await fetch('/api/library/circulation/checkout', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    book_copy_id: copyId,
                    patron_id: patronId,
                }),
            });
            if (!response.ok) {
                const error = await response.json();
                throw new Error(error.error || 'Checkout failed');
            }
            return response.json();
        },
        onSuccess: () => {
            setSnackbar({ open: true, message: 'Item checked out successfully!', severity: 'success' });
            setCheckoutDialogOpen(false);
            queryClient.invalidateQueries({ queryKey: ['library-item', itemId] });
        },
        onError: (error: Error) => {
            setSnackbar({ open: true, message: error.message, severity: 'error' });
        },
    });

    if (isLoading) {
        return (
            <Box sx={{ p: 3, textAlign: 'center' }}>
                <Typography>Loading...</Typography>
            </Box>
        );
    }

    if (!item) {
        return (
            <Box sx={{ p: 3 }}>
                <Alert severity="error">Item not found</Alert>
            </Box>
        );
    }

    const availableCopies = item.copies?.filter(c => c.status === 'available') || [];
    const isAvailable = availableCopies.length > 0;

    return (
        <Box sx={{ p: 2 }}>
            <Grid container spacing={3}>
                {/* Left Column - Image & Key Info */}
                <Grid size={{ xs: 12, md: 4 }}>
                    <Card>
                        {item.cover_image_url ? (
                            <CardMedia
                                component="img"
                                image={item.cover_image_url}
                                alt={item.title}
                                sx={{ height: 300, objectFit: 'contain', bgcolor: 'grey.100' }}
                            />
                        ) : (
                            <Box
                                sx={{
                                    height: 300,
                                    bgcolor: 'grey.200',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                }}
                            >
                                <BookIcon sx={{ fontSize: 100, color: 'grey.400' }} />
                            </Box>
                        )}
                        <CardContent>
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 2 }}>
                                {isAvailable ? (
                                    <>
                                        <AvailableIcon color="success" />
                                        <Typography color="success.main" fontWeight="bold">
                                            {item.available_copies} Available
                                        </Typography>
                                    </>
                                ) : (
                                    <>
                                        <UnavailableIcon color="error" />
                                        <Typography color="error.main">
                                            Currently Unavailable
                                        </Typography>
                                    </>
                                )}
                            </Box>

                            <Typography variant="body2" color="text.secondary" gutterBottom>
                                Total copies: {item.total_copies}
                            </Typography>

                            {!isAvailable && (
                                <Button
                                    fullWidth
                                    variant="contained"
                                    startIcon={<HoldIcon />}
                                    onClick={() => setHoldDialogOpen(true)}
                                    sx={{ mt: 2 }}
                                >
                                    Place Hold
                                </Button>
                            )}

                            {isAvailable && (
                                <Button
                                    fullWidth
                                    variant="contained"
                                    color="primary"
                                    onClick={() => setCheckoutDialogOpen(true)}
                                    sx={{ mt: 2 }}
                                >
                                    Check Out
                                </Button>
                            )}
                        </CardContent>
                    </Card>
                </Grid>

                {/* Right Column - Details */}
                <Grid size={{ xs: 12, md: 8 }}>
                    <Typography variant="h4" gutterBottom>
                        {item.title}
                    </Typography>
                    {item.subtitle && (
                        <Typography variant="h6" color="text.secondary" gutterBottom>
                            {item.subtitle}
                        </Typography>
                    )}

                    <Box sx={{ mb: 2 }}>
                        <Chip label={item.item_type} color="primary" sx={{ mr: 1 }} />
                        {item.reading_level && (
                            <Chip label={`Reading Level: ${item.reading_level}`} variant="outlined" />
                        )}
                    </Box>

                    <Typography variant="body1" paragraph>
                        {item.description || 'No description available.'}
                    </Typography>

                    <Divider sx={{ my: 2 }} />

                    {/* Bibliographic Information */}
                    <Typography variant="h6" gutterBottom>
                        <LibraryIcon sx={{ verticalAlign: 'middle', mr: 1 }} />
                        Bibliographic Information
                    </Typography>

                    <Table size="small">
                        <TableBody>
                            <TableRow>
                                <TableCell component="th" scope="row" sx={{ width: 150 }}>
                                    <AuthorIcon sx={{ verticalAlign: 'middle', mr: 0.5, fontSize: 16 }} />
                                    Author(s)
                                </TableCell>
                                <TableCell>{item.authors?.join(', ') || 'Unknown'}</TableCell>
                            </TableRow>
                            <TableRow>
                                <TableCell component="th" scope="row">
                                    <PublisherIcon sx={{ verticalAlign: 'middle', mr: 0.5, fontSize: 16 }} />
                                    Publisher
                                </TableCell>
                                <TableCell>{item.publisher || 'Unknown'}</TableCell>
                            </TableRow>
                            <TableRow>
                                <TableCell component="th" scope="row">
                                    <CalendarIcon sx={{ verticalAlign: 'middle', mr: 0.5, fontSize: 16 }} />
                                    Year
                                </TableCell>
                                <TableCell>{item.publication_year || 'Unknown'}</TableCell>
                            </TableRow>
                            <TableRow>
                                <TableCell component="th" scope="row">
                                    <BarcodeIcon sx={{ verticalAlign: 'middle', mr: 0.5, fontSize: 16 }} />
                                    ISBN
                                </TableCell>
                                <TableCell>{item.isbn || 'N/A'}</TableCell>
                            </TableRow>
                            <TableRow>
                                <TableCell component="th" scope="row">Call Number</TableCell>
                                <TableCell>{item.call_number}</TableCell>
                            </TableRow>
                            <TableRow>
                                <TableCell component="th" scope="row">Pages</TableCell>
                                <TableCell>{item.pages || 'Unknown'}</TableCell>
                            </TableRow>
                            <TableRow>
                                <TableCell component="th" scope="row">Language</TableCell>
                                <TableCell>{item.language}</TableCell>
                            </TableRow>
                            {item.dewey_decimal && (
                                <TableRow>
                                    <TableCell component="th" scope="row">Dewey Decimal</TableCell>
                                    <TableCell>{item.dewey_decimal}</TableCell>
                                </TableRow>
                            )}
                        </TableBody>
                    </Table>

                    {/* Subjects */}
                    {item.subjects?.length > 0 && (
                        <>
                            <Divider sx={{ my: 2 }} />
                            <Typography variant="h6" gutterBottom>Subjects</Typography>
                            <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
                                {item.subjects.map((subject, idx) => (
                                    <Chip key={idx} label={subject} variant="outlined" size="small" />
                                ))}
                            </Box>
                        </>
                    )}

                    {/* Genres */}
                    {item.genres?.length > 0 && (
                        <>
                            <Divider sx={{ my: 2 }} />
                            <Typography variant="h6" gutterBottom>Genres</Typography>
                            <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
                                {item.genres.map((genre, idx) => (
                                    <Chip key={idx} label={genre} variant="outlined" size="small" color="secondary" />
                                ))}
                            </Box>
                        </>
                    )}

                    {/* Copies List */}
                    <Divider sx={{ my: 2 }} />
                    <Typography variant="h6" gutterBottom>Copies</Typography>
                    <List dense>
                        {item.copies?.map((copy) => (
                            <ListItem key={copy.id}>
                                <ListItemIcon>
                                    {copy.status === 'available' ? (
                                        <AvailableIcon color="success" />
                                    ) : (
                                        <UnavailableIcon color="disabled" />
                                    )}
                                </ListItemIcon>
                                <ListItemText
                                    primary={`Copy #${copy.copy_number} - ${copy.barcode}`}
                                    secondary={`${copy.location_code} / ${copy.shelf_location} - Condition: ${copy.condition}`}
                                />
                            </ListItem>
                        ))}
                    </List>
                </Grid>
            </Grid>

            {/* Hold Dialog */}
            <Dialog open={holdDialogOpen} onClose={() => setHoldDialogOpen(false)}>
                <DialogTitle>Place Hold</DialogTitle>
                <DialogContent>
                    <Typography gutterBottom>
                        You are placing a hold on: <strong>{item.title}</strong>
                    </Typography>
                    <TextField
                        autoFocus
                        margin="dense"
                        label="Patron ID"
                        fullWidth
                        variant="outlined"
                        id="hold-patron-id"
                    />
                </DialogContent>
                <DialogActions>
                    <Button onClick={() => setHoldDialogOpen(false)}>Cancel</Button>
                    <Button
                        onClick={() => {
                            const patronId = (document.getElementById('hold-patron-id') as HTMLInputElement)?.value;
                            if (patronId) holdMutation.mutate(patronId);
                        }}
                        variant="contained"
                        disabled={holdMutation.isPending}
                    >
                        {holdMutation.isPending ? 'Placing...' : 'Place Hold'}
                    </Button>
                </DialogActions>
            </Dialog>

            {/* Checkout Dialog */}
            <Dialog open={checkoutDialogOpen} onClose={() => setCheckoutDialogOpen(false)}>
                <DialogTitle>Check Out Item</DialogTitle>
                <DialogContent>
                    <Typography gutterBottom>
                        Checking out: <strong>{item.title}</strong>
                    </Typography>
                    <TextField
                        autoFocus
                        margin="dense"
                        label="Patron ID"
                        fullWidth
                        variant="outlined"
                        id="checkout-patron-id"
                    />
                    {availableCopies.length > 1 && (
                        <TextField
                            margin="dense"
                            label="Copy ID (optional)"
                            fullWidth
                            variant="outlined"
                            helperText={`Available copies: ${availableCopies.map(c => c.copy_number).join(', ')}`}
                            id="checkout-copy-id"
                        />
                    )}
                </DialogContent>
                <DialogActions>
                    <Button onClick={() => setCheckoutDialogOpen(false)}>Cancel</Button>
                    <Button
                        onClick={() => {
                            const patronId = (document.getElementById('checkout-patron-id') as HTMLInputElement)?.value;
                            const copyId = (document.getElementById('checkout-copy-id') as HTMLInputElement)?.value;
                            const selectedCopyId = copyId || availableCopies[0]?.id;
                            if (patronId && selectedCopyId) {
                                checkoutMutation.mutate({ copyId: selectedCopyId, patronId });
                            }
                        }}
                        variant="contained"
                        disabled={checkoutMutation.isPending}
                    >
                        {checkoutMutation.isPending ? 'Checking out...' : 'Check Out'}
                    </Button>
                </DialogActions>
            </Dialog>

            {/* Snackbar */}
            <Snackbar
                open={snackbar.open}
                autoHideDuration={6000}
                onClose={() => setSnackbar({ ...snackbar, open: false })}
            >
                <Alert severity={snackbar.severity} onClose={() => setSnackbar({ ...snackbar, open: false })}>
                    {snackbar.message}
                </Alert>
            </Snackbar>
        </Box>
    );
};

export default BookDetails;
