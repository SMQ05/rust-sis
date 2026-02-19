import React, { useState } from 'react';
import {
    Box,
    Typography,
    Grid,
    Card,
    CardContent,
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
    Chip,
    IconButton,
    Dialog,
    DialogTitle,
    DialogContent,
    DialogActions,
    TextField,
    Alert,
    Tooltip,
    Badge,
} from '@mui/material';
import {
    QrCodeScanner as ScannerIcon,
    CheckCircle as CheckinIcon,
    Warning as OverdueIcon,
    People as PatronsIcon,
    AttachMoney as FineIcon,
    Notifications as NotifyIcon,
    Refresh as RefreshIcon,
    PersonAdd as AddPatronIcon,
    Search as SearchIcon,
} from '@mui/icons-material';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';

interface DashboardStats {
    total_items: number;
    checked_out: number;
    overdue: number;
    holds_pending: number;
    total_patrons: number;
    outstanding_fines: number;
}

interface OverdueItem {
    loan: {
        id: string;
        due_date: string;
        days_overdue: number;
        patron_id: string;
        library_item: {
            title: string;
        };
        patron: {
            patron_number: string;
            first_name: string;
            last_name: string;
            email?: string;
        };
    };
    estimated_fine_amount: number;
}

export const LibrarianDashboard: React.FC = () => {
    const queryClient = useQueryClient();
    const [activeTab, setActiveTab] = useState(0);
    const [checkoutDialogOpen, setCheckoutDialogOpen] = useState(false);
    const [checkinDialogOpen, setCheckinDialogOpen] = useState(false);
    const [patronDialogOpen, setPatronDialogOpen] = useState(false);
    const [barcodeInput, setBarcodeInput] = useState('');

    // Fetch dashboard stats
    const { data: stats, isLoading: statsLoading } = useQuery({
        queryKey: ['library-stats'],
        queryFn: async () => {
            // Combine multiple API calls for dashboard data
            const [itemsRes, loansRes, holdsRes, patronsRes, finesRes] = await Promise.all([
                fetch('/api/library/catalog?page_size=1'),
                fetch('/api/library/circulation/loans?status=active'),
                fetch('/api/library/holds?status=pending'),
                fetch('/api/library/patrons'),
                fetch('/api/library/fines?outstanding=true'),
            ]);

            const items = await itemsRes.json();
            const loans = await loansRes.json();
            const holds = await holdsRes.json();
            const patrons = await patronsRes.json();
            const fines = await finesRes.json();

            const overdueLoans = loans?.filter((l: any) => new Date(l.due_date) < new Date()) || [];
            const totalFines = fines?.reduce((sum: number, f: any) => sum + (f.balance_due || 0), 0) || 0;

            return {
                total_items: items?.total || 0,
                checked_out: loans?.length || 0,
                overdue: overdueLoans.length,
                holds_pending: holds?.length || 0,
                total_patrons: patrons?.length || 0,
                outstanding_fines: totalFines,
            } as DashboardStats;
        },
    });

    // Fetch overdue report
    const { data: overdueReport, refetch: refetchOverdue } = useQuery({
        queryKey: ['overdue-report'],
        queryFn: async () => {
            const response = await fetch('/api/library/reports/overdue');
            if (!response.ok) throw new Error('Failed to fetch overdue report');
            return response.json() as Promise<{ overdue_items: OverdueItem[] }>;
        },
    });

    // Checkout mutation
    const checkoutMutation = useMutation({
        mutationFn: async (data: { barcode: string; patronId: string }) => {
            // First get copy by barcode
            const copyRes = await fetch(`/api/library/catalog/barcode/${data.barcode}`);
            if (!copyRes.ok) throw new Error('Item not found');
            const copy = await copyRes.json();

            // Then checkout
            const response = await fetch('/api/library/circulation/checkout', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    book_copy_id: copy.id,
                    patron_id: data.patronId,
                }),
            });
            if (!response.ok) {
                const error = await response.json();
                throw new Error(error.error || 'Checkout failed');
            }
            return response.json();
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['library-stats'] });
            setCheckoutDialogOpen(false);
            setBarcodeInput('');
        },
    });

    // Checkin mutation
    const checkinMutation = useMutation({
        mutationFn: async (barcode: string) => {
            // First get copy by barcode
            const copyRes = await fetch(`/api/library/catalog/barcode/${barcode}`);
            if (!copyRes.ok) throw new Error('Item not found');
            const copy = await copyRes.json();

            // Then checkin
            const response = await fetch('/api/library/circulation/checkin', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ book_copy_id: copy.id }),
            });
            if (!response.ok) {
                const error = await response.json();
                throw new Error(error.error || 'Checkin failed');
            }
            return response.json();
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['library-stats'] });
            setCheckinDialogOpen(false);
            setBarcodeInput('');
        },
    });

    // Send overdue notices mutation
    const sendNoticesMutation = useMutation({
        mutationFn: async () => {
            const response = await fetch('/api/library/reports/overdue/send-notices', {
                method: 'POST',
            });
            if (!response.ok) throw new Error('Failed to send notices');
            return response.json();
        },
    });

    // Create patron mutation
    const createPatronMutation = useMutation({
        mutationFn: async (data: any) => {
            const response = await fetch('/api/library/patrons', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(data),
            });
            if (!response.ok) throw new Error('Failed to create patron');
            return response.json();
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['library-stats'] });
            setPatronDialogOpen(false);
        },
    });

    const formatDate = (dateString: string) => {
        return new Date(dateString).toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'short',
            day: 'numeric',
        });
    };

    const StatCard: React.FC<{
        title: string;
        value: string | number;
        icon: React.ReactNode;
        color: string;
        onClick?: () => void;
    }> = ({ title, value, icon, color, onClick }) => (
        <Card
            sx={{
                cursor: onClick ? 'pointer' : 'default',
                '&:hover': onClick ? { boxShadow: 4 } : {},
                borderLeft: 4,
                borderColor: color,
            }}
            onClick={onClick}
        >
            <CardContent>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Box>
                        <Typography color="text.secondary" variant="body2">
                            {title}
                        </Typography>
                        <Typography variant="h4" sx={{ mt: 1 }}>
                            {value}
                        </Typography>
                    </Box>
                    <Box sx={{ color }}>{icon}</Box>
                </Box>
            </CardContent>
        </Card>
    );

    return (
        <Box sx={{ p: 2 }}>
            <Typography variant="h4" gutterBottom>
                Librarian Dashboard
            </Typography>

            {/* Quick Actions */}
            <Box sx={{ mb: 3, display: 'flex', gap: 2 }}>
                <Button
                    variant="contained"
                    startIcon={<ScannerIcon />}
                    onClick={() => setCheckoutDialogOpen(true)}
                >
                    Check Out
                </Button>
                <Button
                    variant="contained"
                    color="secondary"
                    startIcon={<CheckinIcon />}
                    onClick={() => setCheckinDialogOpen(true)}
                >
                    Check In
                </Button>
                <Button
                    variant="outlined"
                    startIcon={<AddPatronIcon />}
                    onClick={() => setPatronDialogOpen(true)}
                >
                    New Patron
                </Button>
                <Button
                    variant="outlined"
                    startIcon={<SearchIcon />}
                    onClick={() => window.location.href = '/library/catalog'}
                >
                    Search Catalog
                </Button>
            </Box>

            {/* Stats Grid */}
            <Grid container spacing={2} sx={{ mb: 3 }}>
                <Grid size={{ xs: 12, sm: 6, md: 4, lg: 2 }}>
                    <StatCard
                        title="Total Items"
                        value={stats?.total_items.toLocaleString() || '-'}
                        icon={<SearchIcon sx={{ fontSize: 40 }} />}
                        color="#1976d2"
                    />
                </Grid>
                <Grid size={{ xs: 12, sm: 6, md: 4, lg: 2 }}>
                    <StatCard
                        title="Checked Out"
                        value={stats?.checked_out || '-'}
                        icon={<CheckinIcon sx={{ fontSize: 40 }} />}
                        color="#2e7d32"
                    />
                </Grid>
                <Grid size={{ xs: 12, sm: 6, md: 4, lg: 2 }}>
                    <StatCard
                        title="Overdue"
                        value={stats?.overdue || '-'}
                        icon={<OverdueIcon sx={{ fontSize: 40 }} />}
                        color="#d32f2f"
                        onClick={() => setActiveTab(1)}
                    />
                </Grid>
                <Grid size={{ xs: 12, sm: 6, md: 4, lg: 2 }}>
                    <StatCard
                        title="Holds"
                        value={stats?.holds_pending || '-'}
                        icon={<Badge badgeContent={stats?.holds_pending} color="primary">
                            <NotifyIcon sx={{ fontSize: 40 }} />
                        </Badge>}
                        color="#ed6c02"
                    />
                </Grid>
                <Grid size={{ xs: 12, sm: 6, md: 4, lg: 2 }}>
                    <StatCard
                        title="Patrons"
                        value={stats?.total_patrons || '-'}
                        icon={<PatronsIcon sx={{ fontSize: 40 }} />}
                        color="#9c27b0"
                    />
                </Grid>
                <Grid size={{ xs: 12, sm: 6, md: 4, lg: 2 }}>
                    <StatCard
                        title="Fines Due"
                        value={`$${(stats?.outstanding_fines || 0).toFixed(2)}`}
                        icon={<FineIcon sx={{ fontSize: 40 }} />}
                        color="#d32f2f"
                    />
                </Grid>
            </Grid>

            {/* Tabs */}
            <Tabs value={activeTab} onChange={(_, v) => setActiveTab(v)} sx={{ mb: 2 }}>
                <Tab label="Overview" />
                <Tab label={`Overdue (${stats?.overdue || 0})`} />
            </Tabs>

            {/* Overview Tab */}
            {activeTab === 0 && (
                <Card>
                    <CardContent>
                        <Typography variant="h6" gutterBottom>
                            Recent Activity
                        </Typography>
                        <Alert severity="info">
                            Welcome to the Library Dashboard. Use the quick actions above to manage circulation.
                        </Alert>
                    </CardContent>
                </Card>
            )}

            {/* Overdue Tab */}
            {activeTab === 1 && (
                <Card>
                    <CardContent>
                        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
                            <Typography variant="h6">
                                Overdue Items Report
                            </Typography>
                            <Box sx={{ display: 'flex', gap: 1 }}>
                                <Button
                                    variant="outlined"
                                    size="small"
                                    startIcon={<RefreshIcon />}
                                    onClick={() => refetchOverdue()}
                                >
                                    Refresh
                                </Button>
                                <Button
                                    variant="contained"
                                    size="small"
                                    startIcon={<NotifyIcon />}
                                    onClick={() => sendNoticesMutation.mutate()}
                                    disabled={sendNoticesMutation.isPending}
                                >
                                    Send Notices
                                </Button>
                            </Box>
                        </Box>

                        {overdueReport?.overdue_items?.length === 0 ? (
                            <Alert severity="success">No overdue items!</Alert>
                        ) : (
                            <TableContainer component={Paper} variant="outlined">
                                <Table size="small">
                                    <TableHead>
                                        <TableRow>
                                            <TableCell>Item</TableCell>
                                            <TableCell>Patron</TableCell>
                                            <TableCell>Due Date</TableCell>
                                            <TableCell>Days Overdue</TableCell>
                                            <TableCell>Est. Fine</TableCell>
                                        </TableRow>
                                    </TableHead>
                                    <TableBody>
                                        {overdueReport?.overdue_items?.map((item) => (
                                            <TableRow key={item.loan.id}>
                                                <TableCell>{item.loan.library_item.title}</TableCell>
                                                <TableCell>
                                                    {item.loan.patron.first_name} {item.loan.patron.last_name}
                                                    <br />
                                                    <Typography variant="caption" color="text.secondary">
                                                        {item.loan.patron.patron_number}
                                                    </Typography>
                                                </TableCell>
                                                <TableCell>{formatDate(item.loan.due_date)}</TableCell>
                                                <TableCell>
                                                    <Chip
                                                        label={item.loan.days_overdue}
                                                        color={item.loan.days_overdue > 7 ? 'error' : 'warning'}
                                                        size="small"
                                                    />
                                                </TableCell>
                                                <TableCell>${item.estimated_fine_amount.toFixed(2)}</TableCell>
                                            </TableRow>
                                        ))}
                                    </TableBody>
                                </Table>
                            </TableContainer>
                        )}
                    </CardContent>
                </Card>
            )}

            {/* Checkout Dialog */}
            <Dialog open={checkoutDialogOpen} onClose={() => setCheckoutDialogOpen(false)} maxWidth="sm" fullWidth>
                <DialogTitle>Check Out Item</DialogTitle>
                <DialogContent>
                    <TextField
                        autoFocus
                        margin="dense"
                        label="Item Barcode"
                        fullWidth
                        variant="outlined"
                        value={barcodeInput}
                        onChange={(e) => setBarcodeInput(e.target.value)}
                        placeholder="Scan or enter barcode"
                        InputProps={{
                            startAdornment: <ScannerIcon sx={{ mr: 1, color: 'text.secondary' }} />,
                        }}
                    />
                    <TextField
                        margin="dense"
                        label="Patron ID"
                        fullWidth
                        variant="outlined"
                        id="checkout-patron-id"
                        placeholder="Enter patron ID"
                    />
                    {checkoutMutation.isError && (
                        <Alert severity="error" sx={{ mt: 2 }}>
                            {checkoutMutation.error?.message}
                        </Alert>
                    )}
                </DialogContent>
                <DialogActions>
                    <Button onClick={() => setCheckoutDialogOpen(false)}>Cancel</Button>
                    <Button
                        onClick={() => {
                            const patronId = (document.getElementById('checkout-patron-id') as HTMLInputElement)?.value;
                            if (patronId && barcodeInput) {
                                checkoutMutation.mutate({ barcode: barcodeInput, patronId });
                            }
                        }}
                        variant="contained"
                        disabled={checkoutMutation.isPending || !barcodeInput}
                    >
                        {checkoutMutation.isPending ? 'Processing...' : 'Check Out'}
                    </Button>
                </DialogActions>
            </Dialog>

            {/* Checkin Dialog */}
            <Dialog open={checkinDialogOpen} onClose={() => setCheckinDialogOpen(false)} maxWidth="sm" fullWidth>
                <DialogTitle>Check In Item</DialogTitle>
                <DialogContent>
                    <TextField
                        autoFocus
                        margin="dense"
                        label="Item Barcode"
                        fullWidth
                        variant="outlined"
                        value={barcodeInput}
                        onChange={(e) => setBarcodeInput(e.target.value)}
                        placeholder="Scan or enter barcode"
                        InputProps={{
                            startAdornment: <ScannerIcon sx={{ mr: 1, color: 'text.secondary' }} />,
                        }}
                    />
                    {checkinMutation.isError && (
                        <Alert severity="error" sx={{ mt: 2 }}>
                            {checkinMutation.error?.message}
                        </Alert>
                    )}
                </DialogContent>
                <DialogActions>
                    <Button onClick={() => setCheckinDialogOpen(false)}>Cancel</Button>
                    <Button
                        onClick={() => barcodeInput && checkinMutation.mutate(barcodeInput)}
                        variant="contained"
                        color="secondary"
                        disabled={checkinMutation.isPending || !barcodeInput}
                    >
                        {checkinMutation.isPending ? 'Processing...' : 'Check In'}
                    </Button>
                </DialogActions>
            </Dialog>

            {/* New Patron Dialog */}
            <Dialog open={patronDialogOpen} onClose={() => setPatronDialogOpen(false)} maxWidth="sm" fullWidth>
                <DialogTitle>Register New Patron</DialogTitle>
                <DialogContent>
                    <Grid container spacing={2} sx={{ mt: 0.5 }}>
                        <Grid size={{ xs: 6 }}>
                            <TextField label="First Name" fullWidth id="patron-first-name" />
                        </Grid>
                        <Grid size={{ xs: 6 }}>
                            <TextField label="Last Name" fullWidth id="patron-last-name" />
                        </Grid>
                        <Grid size={{ xs: 12 }}>
                            <TextField label="Email" fullWidth type="email" id="patron-email" />
                        </Grid>
                        <Grid size={{ xs: 12 }}>
                            <TextField label="Phone" fullWidth id="patron-phone" />
                        </Grid>
                        <Grid size={{ xs: 6 }}>
                            <TextField
                                label="Patron Type"
                                fullWidth
                                select
                                SelectProps={{ native: true }}
                                id="patron-type"
                            >
                                <option value="student">Student</option>
                                <option value="teacher">Teacher</option>
                                <option value="staff">Staff</option>
                                <option value="parent">Parent</option>
                                <option value="community">Community</option>
                            </TextField>
                        </Grid>
                        <Grid size={{ xs: 6 }}>
                            <TextField label="Grade Level" fullWidth id="patron-grade" />
                        </Grid>
                    </Grid>
                </DialogContent>
                <DialogActions>
                    <Button onClick={() => setPatronDialogOpen(false)}>Cancel</Button>
                    <Button
                        onClick={() => {
                            const data = {
                                first_name: (document.getElementById('patron-first-name') as HTMLInputElement)?.value,
                                last_name: (document.getElementById('patron-last-name') as HTMLInputElement)?.value,
                                email: (document.getElementById('patron-email') as HTMLInputElement)?.value,
                                phone: (document.getElementById('patron-phone') as HTMLInputElement)?.value,
                                patron_type: (document.getElementById('patron-type') as HTMLSelectElement)?.value,
                                grade_level: (document.getElementById('patron-grade') as HTMLInputElement)?.value,
                            };
                            createPatronMutation.mutate(data);
                        }}
                        variant="contained"
                        disabled={createPatronMutation.isPending}
                    >
                        Register
                    </Button>
                </DialogActions>
            </Dialog>
        </Box>
    );
};

export default LibrarianDashboard;
