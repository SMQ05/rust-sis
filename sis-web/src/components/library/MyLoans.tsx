import React, { useState } from 'react';
import {
    Box,
    Typography,
    Card,
    CardContent,
    Grid,
    Chip,
    Button,
    Alert,
    Dialog,
    DialogTitle,
    DialogContent,
    DialogActions,
    List,
    ListItem,
    ListItemText,
    ListItemSecondaryAction,
    Divider,
    Paper,
    Table,
    TableBody,
    TableCell,
    TableContainer,
    TableHead,
    TableRow,
    IconButton,
    Tooltip,
    Tabs,
    Tab,
} from '@mui/material';
import {
    Refresh as RenewIcon,
    Warning as OverdueIcon,
    CalendarToday as DateIcon,
    Book as BookIcon,
    ArrowBack as ReturnIcon,
    Payment as PaymentIcon,
} from '@mui/icons-material';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';

interface Loan {
    id: string;
    library_item: {
        id: string;
        title: string;
        cover_image_url?: string;
    };
    book_copy: {
        barcode: string;
    };
    checked_out_at: string;
    due_date: string;
    returned_at?: string;
    status: 'active' | 'returned' | 'overdue' | 'renewed';
    renewal_count: number;
    max_renewals: number;
    condition_out: string;
}

interface Hold {
    id: string;
    library_item: {
        id: string;
        title: string;
        cover_image_url?: string;
    };
    queue_position: number;
    status: 'pending' | 'available' | 'fulfilled' | 'cancelled' | 'expired';
    requested_at: string;
    expires_at: string;
    pickup_location: string;
}

interface Fine {
    id: string;
    loan_id: string;
    fine_type: string;
    description: string;
    amount: number;
    balance_due: number;
    status: 'unpaid' | 'partial' | 'paid' | 'waived';
    created_at: string;
}

interface MyLoansProps {
    patronId: string;
}

export const MyLoans: React.FC<MyLoansProps> = ({ patronId }) => {
    const queryClient = useQueryClient();
    const [activeTab, setActiveTab] = useState(0);
    const [renewDialogOpen, setRenewDialogOpen] = useState<string | null>(null);
    const [paymentDialogOpen, setPaymentDialogOpen] = useState<string | null>(null);

    // Fetch active loans
    const { data: loans, isLoading: loansLoading } = useQuery({
        queryKey: ['patron-loans', patronId, 'active'],
        queryFn: async () => {
            const response = await fetch(`/api/library/patrons/${patronId}/loans?status=active`);
            if (!response.ok) throw new Error('Failed to fetch loans');
            return response.json() as Promise<Loan[]>;
        },
    });

    // Fetch holds
    const { data: holds, isLoading: holdsLoading } = useQuery({
        queryKey: ['patron-holds', patronId],
        queryFn: async () => {
            const response = await fetch(`/api/library/patrons/${patronId}/holds`);
            if (!response.ok) throw new Error('Failed to fetch holds');
            return response.json() as Promise<Hold[]>;
        },
    });

    // Fetch fines
    const { data: fines, isLoading: finesLoading } = useQuery({
        queryKey: ['patron-fines', patronId],
        queryFn: async () => {
            const response = await fetch(`/api/library/fines?patron_id=${patronId}`);
            if (!response.ok) throw new Error('Failed to fetch fines');
            return response.json() as Promise<Fine[]>;
        },
    });

    // Renew mutation
    const renewMutation = useMutation({
        mutationFn: async (loanId: string) => {
            const response = await fetch(`/api/library/circulation/loans/${loanId}/renew`, {
                method: 'POST',
            });
            if (!response.ok) {
                const error = await response.json();
                throw new Error(error.error || 'Renewal failed');
            }
            return response.json();
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['patron-loans', patronId] });
            setRenewDialogOpen(null);
        },
    });

    // Cancel hold mutation
    const cancelHoldMutation = useMutation({
        mutationFn: async (holdId: string) => {
            const response = await fetch(`/api/library/holds/${holdId}`, {
                method: 'DELETE',
            });
            if (!response.ok) throw new Error('Failed to cancel hold');
            return response.json();
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['patron-holds', patronId] });
        },
    });

    // Pay fine mutation
    const payFineMutation = useMutation({
        mutationFn: async ({ fineId, amount }: { fineId: string; amount: number }) => {
            const response = await fetch(`/api/library/fines/${fineId}/pay`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ amount, payment_method: 'cash' }),
            });
            if (!response.ok) throw new Error('Payment failed');
            return response.json();
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['patron-fines', patronId] });
            setPaymentDialogOpen(null);
        },
    });

    const isOverdue = (dueDate: string) => new Date(dueDate) < new Date();

    const getDaysRemaining = (dueDate: string) => {
        const diff = new Date(dueDate).getTime() - new Date().getTime();
        return Math.ceil(diff / (1000 * 3600 * 24));
    };

    const formatDate = (dateString: string) => {
        return new Date(dateString).toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'short',
            day: 'numeric',
        });
    };

    const activeLoans = loans?.filter(l => l.status === 'active' || l.status === 'overdue') || [];
    const loanHistory = loans?.filter(l => l.status === 'returned' || l.status === 'renewed') || [];
    const activeHolds = holds?.filter(h => h.status === 'pending' || h.status === 'available') || [];
    const outstandingFines = fines?.filter(f => f.status === 'unpaid' || f.status === 'partial') || [];
    const totalFineAmount = outstandingFines.reduce((sum, f) => sum + f.balance_due, 0);

    const renderLoansTab = () => (
        <Box>
            {activeLoans.length === 0 ? (
                <Alert severity="info">You have no active loans</Alert>
            ) : (
                <Grid container spacing={2}>
                    {activeLoans.map((loan) => {
                        const overdue = isOverdue(loan.due_date);
                        const daysRemaining = getDaysRemaining(loan.due_date);
                        const canRenew = loan.renewal_count < loan.max_renewals && !overdue;

                        return (
                            <Grid size={{ xs: 12, md: 6 }} key={loan.id}>
                                <Card variant="outlined">
                                    <CardContent>
                                        <Box sx={{ display: 'flex', gap: 2, mb: 2 }}>
                                            {loan.library_item.cover_image_url ? (
                                                <Box
                                                    component="img"
                                                    src={loan.library_item.cover_image_url}
                                                    alt={loan.library_item.title}
                                                    sx={{ width: 80, height: 120, objectFit: 'cover', borderRadius: 1 }}
                                                />
                                            ) : (
                                                <Box
                                                    sx={{
                                                        width: 80,
                                                        height: 120,
                                                        bgcolor: 'grey.200',
                                                        display: 'flex',
                                                        alignItems: 'center',
                                                        justifyContent: 'center',
                                                        borderRadius: 1,
                                                    }}
                                                >
                                                    <BookIcon />
                                                </Box>
                                            )}
                                            <Box sx={{ flexGrow: 1 }}>
                                                <Typography variant="h6" sx={{ fontSize: '1.1rem' }}>
                                                    {loan.library_item.title}
                                                </Typography>
                                                <Typography variant="body2" color="text.secondary">
                                                    Barcode: {loan.book_copy.barcode}
                                                </Typography>
                                                <Box sx={{ mt: 1 }}>
                                                    {overdue ? (
                                                        <Chip
                                                            icon={<OverdueIcon />}
                                                            label={`Overdue by ${Math.abs(daysRemaining)} days`}
                                                            color="error"
                                                            size="small"
                                                        />
                                                    ) : daysRemaining <= 3 ? (
                                                        <Chip
                                                            icon={<DateIcon />}
                                                            label={`Due in ${daysRemaining} days`}
                                                            color="warning"
                                                            size="small"
                                                        />
                                                    ) : (
                                                        <Chip
                                                            icon={<DateIcon />}
                                                            label={`Due ${formatDate(loan.due_date)}`}
                                                            color="primary"
                                                            variant="outlined"
                                                            size="small"
                                                        />
                                                    )}
                                                </Box>
                                            </Box>
                                        </Box>

                                        <Divider sx={{ my: 1 }} />

                                        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                            <Typography variant="body2" color="text.secondary">
                                                Renewals: {loan.renewal_count} / {loan.max_renewals}
                                            </Typography>
                                            <Box>
                                                {canRenew && (
                                                    <Button
                                                        size="small"
                                                        startIcon={<RenewIcon />}
                                                        onClick={() => setRenewDialogOpen(loan.id)}
                                                    >
                                                        Renew
                                                    </Button>
                                                )}
                                            </Box>
                                        </Box>
                                    </CardContent>
                                </Card>
                            </Grid>
                        );
                    })}
                </Grid>
            )}

            {/* Loan History */}
            {loanHistory.length > 0 && (
                <>
                    <Typography variant="h6" sx={{ mt: 4, mb: 2 }}>
                        Loan History
                    </Typography>
                    <TableContainer component={Paper} variant="outlined">
                        <Table size="small">
                            <TableHead>
                                <TableRow>
                                    <TableCell>Title</TableCell>
                                    <TableCell>Checked Out</TableCell>
                                    <TableCell>Returned</TableCell>
                                    <TableCell>Status</TableCell>
                                </TableRow>
                            </TableHead>
                            <TableBody>
                                {loanHistory.slice(0, 5).map((loan) => (
                                    <TableRow key={loan.id}>
                                        <TableCell>{loan.library_item.title}</TableCell>
                                        <TableCell>{formatDate(loan.checked_out_at)}</TableCell>
                                        <TableCell>{loan.returned_at ? formatDate(loan.returned_at) : '-'}</TableCell>
                                        <TableCell>
                                            <Chip
                                                label={loan.status}
                                                size="small"
                                                color={loan.status === 'returned' ? 'success' : 'default'}
                                            />
                                        </TableCell>
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                    </TableContainer>
                </>
            )}
        </Box>
    );

    const renderHoldsTab = () => (
        <Box>
            {activeHolds.length === 0 ? (
                <Alert severity="info">You have no active holds</Alert>
            ) : (
                <List>
                    {activeHolds.map((hold) => (
                        <Paper key={hold.id} sx={{ mb: 2 }}>
                            <ListItem>
                                <ListItemText
                                    primary={hold.library_item.title}
                                    secondary={
                                        <>
                                            <Typography component="span" variant="body2">
                                                Position: #{hold.queue_position} in queue
                                            </Typography>
                                            <br />
                                            <Typography component="span" variant="body2" color="text.secondary">
                                                Pickup: {hold.pickup_location} | Expires: {formatDate(hold.expires_at)}
                                            </Typography>
                                        </>
                                    }
                                />
                                <ListItemSecondaryAction>
                                    <Button
                                        size="small"
                                        color="error"
                                        onClick={() => cancelHoldMutation.mutate(hold.id)}
                                        disabled={cancelHoldMutation.isPending}
                                    >
                                        Cancel
                                    </Button>
                                </ListItemSecondaryAction>
                            </ListItem>
                        </Paper>
                    ))}
                </List>
            )}
        </Box>
    );

    const renderFinesTab = () => (
        <Box>
            {totalFineAmount > 0 && (
                <Alert severity="warning" sx={{ mb: 2 }}>
                    Outstanding balance: ${totalFineAmount.toFixed(2)}
                </Alert>
            )}

            {outstandingFines.length === 0 ? (
                <Alert severity="success">You have no outstanding fines</Alert>
            ) : (
                <TableContainer component={Paper} variant="outlined">
                    <Table>
                        <TableHead>
                            <TableRow>
                                <TableCell>Description</TableCell>
                                <TableCell>Amount</TableCell>
                                <TableCell>Balance Due</TableCell>
                                <TableCell>Date</TableCell>
                                <TableCell>Action</TableCell>
                            </TableRow>
                        </TableHead>
                        <TableBody>
                            {outstandingFines.map((fine) => (
                                <TableRow key={fine.id}>
                                    <TableCell>{fine.description}</TableCell>
                                    <TableCell>${fine.amount.toFixed(2)}</TableCell>
                                    <TableCell>
                                        <strong>${fine.balance_due.toFixed(2)}</strong>
                                    </TableCell>
                                    <TableCell>{formatDate(fine.created_at)}</TableCell>
                                    <TableCell>
                                        <Button
                                            size="small"
                                            variant="contained"
                                            startIcon={<PaymentIcon />}
                                            onClick={() => setPaymentDialogOpen(fine.id)}
                                        >
                                            Pay
                                        </Button>
                                    </TableCell>
                                </TableRow>
                            ))}
                        </TableBody>
                    </Table>
                </TableContainer>
            )}
        </Box>
    );

    if (loansLoading || holdsLoading || finesLoading) {
        return (
            <Box sx={{ p: 2 }}>
                <Typography>Loading...</Typography>
            </Box>
        );
    }

    return (
        <Box sx={{ p: 2 }}>
            <Typography variant="h5" gutterBottom>
                My Library Account
            </Typography>

            <Tabs value={activeTab} onChange={(_, value) => setActiveTab(value)} sx={{ mb: 2 }}>
                <Tab
                    label={`Checked Out (${activeLoans.length})`}
                    icon={activeLoans.some(l => isOverdue(l.due_date)) ? <OverdueIcon color="error" /> : <BookIcon />}
                    iconPosition="start"
                />
                <Tab label={`Holds (${activeHolds.length})`} iconPosition="start" />
                <Tab
                    label={`Fines (${outstandingFines.length})`}
                    icon={totalFineAmount > 0 ? <PaymentIcon color="error" /> : undefined}
                    iconPosition="start"
                />
            </Tabs>

            {activeTab === 0 && renderLoansTab()}
            {activeTab === 1 && renderHoldsTab()}
            {activeTab === 2 && renderFinesTab()}

            {/* Renew Dialog */}
            <Dialog open={!!renewDialogOpen} onClose={() => setRenewDialogOpen(null)}>
                <DialogTitle>Renew Item</DialogTitle>
                <DialogContent>
                    <Typography>
                        Are you sure you want to renew this item?
                    </Typography>
                    <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
                        Your due date will be extended by 14 days.
                    </Typography>
                </DialogContent>
                <DialogActions>
                    <Button onClick={() => setRenewDialogOpen(null)}>Cancel</Button>
                    <Button
                        onClick={() => renewDialogOpen && renewMutation.mutate(renewDialogOpen)}
                        variant="contained"
                        disabled={renewMutation.isPending}
                    >
                        {renewMutation.isPending ? 'Renewing...' : 'Renew'}
                    </Button>
                </DialogActions>
            </Dialog>

            {/* Payment Dialog */}
            <Dialog open={!!paymentDialogOpen} onClose={() => setPaymentDialogOpen(null)}>
                <DialogTitle>Pay Fine</DialogTitle>
                <DialogContent>
                    <Typography gutterBottom>
                        Pay fine: ${outstandingFines.find(f => f.id === paymentDialogOpen)?.balance_due.toFixed(2)}
                    </Typography>
                </DialogContent>
                <DialogActions>
                    <Button onClick={() => setPaymentDialogOpen(null)}>Cancel</Button>
                    <Button
                        onClick={() => {
                            const fine = outstandingFines.find(f => f.id === paymentDialogOpen);
                            if (fine && paymentDialogOpen) {
                                payFineMutation.mutate({ fineId: paymentDialogOpen, amount: fine.balance_due });
                            }
                        }}
                        variant="contained"
                        disabled={payFineMutation.isPending}
                    >
                        {payFineMutation.isPending ? 'Processing...' : 'Pay Now'}
                    </Button>
                </DialogActions>
            </Dialog>
        </Box>
    );
};

export default MyLoans;
