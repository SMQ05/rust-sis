import React, { useState } from 'react';
import {
    Box,
    Card,
    CardContent,
    Typography,
    Button,
    Chip,
    List,
    ListItem,
    ListItemText,
    Divider,
    Dialog,
    DialogTitle,
    DialogContent,
    DialogActions,
    Grid,
    Paper,
    Table,
    TableBody,
    TableCell,
    TableContainer,
    TableHead,
    TableRow,
    IconButton,
    LinearProgress,
    Alert,
    AlertTitle,
    Tooltip,
    useTheme,
} from '@mui/material';
import {
    Payment,
    Download,
    Receipt,
    AccountBalanceWallet,
    Warning,
    CheckCircle,
    Schedule,
    CreditCard,
    Info,
    Close,
} from '@mui/icons-material';
import {
    useFamilyLedger,
    useInvoices,
    usePaymentMethods,
    usePaymentHistory,
    useMakePayment,
    useDownloadInvoice,
} from '../../hooks/useParentData';
import { Invoice, PaymentMethod, InvoiceLineItem } from '../../types/parent';

// Invoice Detail Dialog
const InvoiceDetailDialog: React.FC<{
    invoice: Invoice | null;
    open: boolean;
    onClose: () => void;
    onPay: (invoice: Invoice) => void;
}> = ({ invoice, open, onClose, onPay }) => {
    const downloadMutation = useDownloadInvoice();

    if (!invoice) return null;

    const getCategoryColor = (category: string) => {
        switch (category) {
            case 'tuition': return 'primary';
            case 'transport': return 'info';
            case 'food': return 'success';
            case 'activities': return 'secondary';
            case 'materials': return 'warning';
            default: return 'default';
        }
    };

    return (
        <Dialog open={open} onClose={onClose} maxWidth="md" fullWidth>
            <DialogTitle>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <Receipt />
                        Invoice #{invoice.invoiceNumber}
                    </Box>
                    <IconButton onClick={onClose} size="small">
                        <Close />
                    </IconButton>
                </Box>
            </DialogTitle>
            <DialogContent>
                <Grid container spacing={3}>
                    <Grid item xs={12} md={6}>
                        <Typography variant="subtitle2" color="textSecondary">Invoice Details</Typography>
                        <Box sx={{ mt: 1 }}>
                            <Typography variant="body2"><strong>Issue Date:</strong> {new Date(invoice.issueDate).toLocaleDateString()}</Typography>
                            <Typography variant="body2"><strong>Due Date:</strong> {new Date(invoice.dueDate).toLocaleDateString()}</Typography>
                            {invoice.childName && (
                                <Typography variant="body2"><strong>For:</strong> {invoice.childName}</Typography>
                            )}
                        </Box>
                    </Grid>
                    <Grid item xs={12} md={6}>
                        <Typography variant="subtitle2" color="textSecondary">Payment Status</Typography>
                        <Box sx={{ mt: 1 }}>
                            <Chip
                                label={invoice.status.toUpperCase()}
                                color={invoice.status === 'paid' ? 'success' : invoice.status === 'overdue' ? 'error' : 'warning'}
                                size="small"
                            />
                            <Typography variant="body2" sx={{ mt: 1 }}>
                                <strong>Total:</strong> ${invoice.totalAmount.toFixed(2)}
                            </Typography>
                            <Typography variant="body2">
                                <strong>Paid:</strong> ${invoice.paidAmount.toFixed(2)}
                            </Typography>
                            <Typography variant="body2" color={invoice.balance > 0 ? 'error.main' : 'success.main'}>
                                <strong>Balance:</strong> ${invoice.balance.toFixed(2)}
                            </Typography>
                        </Box>
                    </Grid>
                </Grid>

                <Typography variant="subtitle2" sx={{ mt: 3, mb: 1 }}>Line Items</Typography>
                <TableContainer component={Paper} variant="outlined">
                    <Table size="small">
                        <TableHead>
                            <TableRow>
                                <TableCell>Description</TableCell>
                                <TableCell>Category</TableCell>
                                <TableCell align="right">Qty</TableCell>
                                <TableCell align="right">Unit Price</TableCell>
                                <TableCell align="right">Total</TableCell>
                            </TableRow>
                        </TableHead>
                        <TableBody>
                            {(invoice.lineItems || []).map((item) => (
                                <TableRow key={item.id}>
                                    <TableCell>{item.description}</TableCell>
                                    <TableCell>
                                        <Chip
                                            label={item.category}
                                            size="small"
                                            color={getCategoryColor(item.category) as 'primary' | 'info' | 'success' | 'secondary' | 'warning' | 'default'}
                                        />
                                    </TableCell>
                                    <TableCell align="right">{item.quantity}</TableCell>
                                    <TableCell align="right">${item.unitPrice.toFixed(2)}</TableCell>
                                    <TableCell align="right">${item.total.toFixed(2)}</TableCell>
                                </TableRow>
                            ))}
                            <TableRow>
                                <TableCell colSpan={4} align="right"><strong>Total</strong></TableCell>
                                <TableCell align="right"><strong>${invoice.totalAmount.toFixed(2)}</strong></TableCell>
                            </TableRow>
                        </TableBody>
                    </Table>
                </TableContainer>
            </DialogContent>
            <DialogActions>
                <Button
                    startIcon={<Download />}
                    onClick={() => downloadMutation.mutate(invoice.id)}
                    disabled={downloadMutation.isPending}
                >
                    Download PDF
                </Button>
                {invoice.balance > 0 && (
                    <Button
                        variant="contained"
                        startIcon={<Payment />}
                        onClick={() => onPay(invoice)}
                        color="primary"
                    >
                        Pay Now
                    </Button>
                )}
            </DialogActions>
        </Dialog>
    );
};

// Payment Dialog
const PaymentDialog: React.FC<{
    invoice: Invoice | null;
    open: boolean;
    onClose: () => void;
}> = ({ invoice, open, onClose }) => {
    const { data: paymentMethods } = usePaymentMethods();
    const paymentMutation = useMakePayment();
    const [selectedMethod, setSelectedMethod] = useState<string>('');

    React.useEffect(() => {
        if (paymentMethods && paymentMethods.length > 0) {
            const defaultMethod = paymentMethods.find(m => m.isDefault);
            setSelectedMethod(defaultMethod?.id || paymentMethods[0].id);
        }
    }, [paymentMethods]);

    const handlePay = () => {
        if (invoice && selectedMethod) {
            paymentMutation.mutate(
                {
                    invoiceId: invoice.id,
                    amount: invoice.balance,
                    paymentMethodId: selectedMethod,
                },
                {
                    onSuccess: () => {
                        onClose();
                    },
                }
            );
        }
    };

    if (!invoice) return null;

    return (
        <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
            <DialogTitle>Make Payment</DialogTitle>
            <DialogContent>
                <Box sx={{ mb: 3 }}>
                    <Typography variant="subtitle2" gutterBottom>Invoice #{invoice.invoiceNumber}</Typography>
                    <Typography variant="h5" color="primary.main" fontWeight="bold">
                        ${invoice.balance.toFixed(2)}
                    </Typography>
                    <Typography variant="caption" color="textSecondary">Amount to pay</Typography>
                </Box>

                <Typography variant="subtitle2" gutterBottom>Select Payment Method</Typography>
                {paymentMethods?.map((method) => (
                    <Paper
                        key={method.id}
                        variant="outlined"
                        sx={{
                            p: 2,
                            mb: 1,
                            cursor: 'pointer',
                            borderColor: selectedMethod === method.id ? 'primary.main' : 'divider',
                            bgcolor: selectedMethod === method.id ? 'primary.light' : 'background.paper',
                        }}
                        onClick={() => setSelectedMethod(method.id)}
                    >
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                            <CreditCard color={selectedMethod === method.id ? 'primary' : 'action'} />
                            <Box sx={{ flex: 1 }}>
                                <Typography variant="body1" fontWeight={method.isDefault ? 'bold' : 'normal'}>
                                    {method.name}
                                    {method.isDefault && (
                                        <Chip label="Default" size="small" color="primary" sx={{ ml: 1 }} />
                                    )}
                                </Typography>
                                {method.last4 && (
                                    <Typography variant="caption" color="textSecondary">
                                        •••• {method.last4}
                                        {method.expiryMonth && ` | Expires ${method.expiryMonth}/${method.expiryYear}`}
                                    </Typography>
                                )}
                            </Box>
                        </Box>
                    </Paper>
                ))}

                {paymentMutation.isError && (
                    <Alert severity="error" sx={{ mt: 2 }}>
                        Payment failed. Please try again.
                    </Alert>
                )}
            </DialogContent>
            <DialogActions>
                <Button onClick={onClose}>Cancel</Button>
                <Button
                    variant="contained"
                    onClick={handlePay}
                    disabled={!selectedMethod || paymentMutation.isPending}
                    startIcon={<Payment />}
                >
                    {paymentMutation.isPending ? 'Processing...' : 'Confirm Payment'}
                </Button>
            </DialogActions>
        </Dialog>
    );
};

// Invoice List Item
const InvoiceListItem: React.FC<{
    invoice: Invoice;
    onView: (invoice: Invoice) => void;
    onPay: (invoice: Invoice) => void;
}> = ({ invoice, onView, onPay }) => {
    const theme = useTheme();
    const isOverdue = invoice.status === 'overdue';
    const isUnpaid = invoice.status === 'unpaid' || invoice.status === 'partial';

    return (
        <ListItem
            sx={{
                bgcolor: isOverdue ? 'error.light' : 'background.paper',
                borderRadius: 1,
                mb: 1,
                border: 1,
                borderColor: isOverdue ? 'error.main' : 'divider',
            }}
        >
            <ListItemText
                primary={
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <Typography variant="subtitle2">
                            #{invoice.invoiceNumber}
                            {invoice.childName && (
                                <Typography component="span" variant="caption" color="textSecondary" sx={{ ml: 1 }}>
                                    ({invoice.childName})
                                </Typography>
                            )}
                        </Typography>
                        <Chip
                            size="small"
                            label={invoice.status}
                            color={invoice.status === 'paid' ? 'success' : invoice.status === 'overdue' ? 'error' : 'warning'}
                        />
                    </Box>
                }
                secondary={
                    <Box sx={{ mt: 0.5 }}>
                        <Typography variant="caption" display="block">
                            Due: {new Date(invoice.dueDate).toLocaleDateString()}
                        </Typography>
                        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mt: 0.5 }}>
                            <Typography variant="body2" fontWeight="bold" color={isUnpaid ? 'error.main' : 'textPrimary'}>
                                ${invoice.balance.toFixed(2)}
                            </Typography>
                            <Box>
                                <Button size="small" onClick={() => onView(invoice)}>
                                    View
                                </Button>
                                {isUnpaid && (
                                    <Button
                                        size="small"
                                        variant="contained"
                                        color="primary"
                                        onClick={() => onPay(invoice)}
                                        startIcon={<Payment />}
                                    >
                                        Pay
                                    </Button>
                                )}
                            </Box>
                        </Box>
                    </Box>
                }
            />
        </ListItem>
    );
};

export const FeesSection: React.FC = () => {
    const theme = useTheme();
    const { data: ledger, isLoading: ledgerLoading } = useFamilyLedger();
    const { data: invoices, isLoading: invoicesLoading } = useInvoices();
    const { data: payments, isLoading: paymentsLoading } = usePaymentHistory(5);

    const [selectedInvoice, setSelectedInvoice] = useState<Invoice | null>(null);
    const [detailOpen, setDetailOpen] = useState(false);
    const [paymentOpen, setPaymentOpen] = useState(false);

    const handleViewInvoice = (invoice: Invoice) => {
        setSelectedInvoice(invoice);
        setDetailOpen(true);
    };

    const handlePayInvoice = (invoice: Invoice) => {
        setSelectedInvoice(invoice);
        setPaymentOpen(true);
    };

    const outstandingInvoices = invoices?.filter(i => i.status !== 'paid') || [];
    const totalOutstanding = outstandingInvoices.reduce((sum, inv) => sum + inv.balance, 0);

    if (ledgerLoading || invoicesLoading) {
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
                        <AccountBalanceWallet sx={{ mr: 1, verticalAlign: 'middle' }} />
                        Fees & Payments
                    </Typography>

                    {/* Financial Summary */}
                    <Grid container spacing={2} sx={{ mb: 3 }}>
                        <Grid item xs={12} sm={6} md={3}>
                            <Paper variant="outlined" sx={{ p: 2, textAlign: 'center' }}>
                                <Warning color="error" sx={{ fontSize: 32 }} />
                                <Typography variant="h5" color="error.main" fontWeight="bold">
                                    ${totalOutstanding.toFixed(2)}
                                </Typography>
                                <Typography variant="caption" color="textSecondary">Total Outstanding</Typography>
                            </Paper>
                        </Grid>
                        <Grid item xs={12} sm={6} md={3}>
                            <Paper variant="outlined" sx={{ p: 2, textAlign: 'center' }}>
                                <CheckCircle color="success" sx={{ fontSize: 32 }} />
                                <Typography variant="h5" color="success.main" fontWeight="bold">
                                    ${ledger?.totalPaidThisYear.toFixed(2) || '0.00'}
                                </Typography>
                                <Typography variant="caption" color="textSecondary">Paid This Year</Typography>
                            </Paper>
                        </Grid>
                        <Grid item xs={12} sm={6} md={3}>
                            <Paper variant="outlined" sx={{ p: 2, textAlign: 'center' }}>
                                <AccountBalanceWallet color="primary" sx={{ fontSize: 32 }} />
                                <Typography variant="h5" color="primary.main" fontWeight="bold">
                                    ${ledger?.walletBalance.toFixed(2) || '0.00'}
                                </Typography>
                                <Typography variant="caption" color="textSecondary">Wallet Balance</Typography>
                            </Paper>
                        </Grid>
                        <Grid item xs={12} sm={6} md={3}>
                            <Paper variant="outlined" sx={{ p: 2, textAlign: 'center' }}>
                                <Schedule color="info" sx={{ fontSize: 32 }} />
                                <Typography variant="h5" color="info.main" fontWeight="bold">
                                    {ledger?.paymentPlanActive ? 'Active' : 'None'}
                                </Typography>
                                <Typography variant="caption" color="textSecondary">Payment Plan</Typography>
                            </Paper>
                        </Grid>
                    </Grid>

                    {/* Payment Plan Info */}
                    {ledger?.paymentPlanActive && ledger.paymentPlan && (
                        <Alert severity="info" sx={{ mb: 3 }}>
                            <AlertTitle>Active Payment Plan</AlertTitle>
                            <Typography variant="body2">
                                Next payment of ${ledger.paymentPlan.installmentAmount.toFixed(2)} due on{' '}
                                {new Date(ledger.paymentPlan.nextPaymentDate).toLocaleDateString()}.
                                {ledger.paymentPlan.remainingInstallments} installments remaining.
                            </Typography>
                        </Alert>
                    )}

                    <Grid container spacing={3}>
                        {/* Outstanding Invoices */}
                        <Grid size={{ xs: 12, md: 6 }}>
                            <Typography variant="subtitle1" gutterBottom>
                                Outstanding Invoices
                                {outstandingInvoices.length > 0 && (
                                    <Chip label={outstandingInvoices.length} size="small" color="error" sx={{ ml: 1 }} />
                                )}
                            </Typography>
                            {outstandingInvoices.length === 0 ? (
                                <Paper variant="outlined" sx={{ p: 3, textAlign: 'center' }}>
                                    <CheckCircle color="success" sx={{ fontSize: 48, mb: 1 }} />
                                    <Typography variant="body1" color="success.main">
                                        All caught up! No outstanding payments.
                                    </Typography>
                                </Paper>
                            ) : (
                                <List sx={{ p: 0 }}>
                                    {outstandingInvoices.map((invoice) => (
                                        <InvoiceListItem
                                            key={invoice.id}
                                            invoice={invoice}
                                            onView={handleViewInvoice}
                                            onPay={handlePayInvoice}
                                        />
                                    ))}
                                </List>
                            )}
                        </Grid>

                        {/* Payment History */}
                        <Grid size={{ xs: 12, md: 6 }}>
                            <Typography variant="subtitle1" gutterBottom>Recent Payments</Typography>
                            {paymentsLoading ? (
                                <LinearProgress />
                            ) : payments && payments.length > 0 ? (
                                <TableContainer component={Paper} variant="outlined">
                                    <Table size="small">
                                        <TableHead>
                                            <TableRow>
                                                <TableCell>Date</TableCell>
                                                <TableCell>Receipt</TableCell>
                                                <TableCell align="right">Amount</TableCell>
                                                <TableCell>Status</TableCell>
                                            </TableRow>
                                        </TableHead>
                                        <TableBody>
                                            {payments.map((payment) => (
                                                <TableRow key={payment.id}>
                                                    <TableCell>{new Date(payment.date).toLocaleDateString()}</TableCell>
                                                    <TableCell>{payment.receiptNumber}</TableCell>
                                                    <TableCell align="right">${payment.amount.toFixed(2)}</TableCell>
                                                    <TableCell>
                                                        <Chip
                                                            size="small"
                                                            label={payment.status}
                                                            color={payment.status === 'completed' ? 'success' : payment.status === 'pending' ? 'warning' : 'error'}
                                                        />
                                                    </TableCell>
                                                </TableRow>
                                            ))}
                                        </TableBody>
                                    </Table>
                                </TableContainer>
                            ) : (
                                <Paper variant="outlined" sx={{ p: 3, textAlign: 'center' }}>
                                    <Typography variant="body2" color="textSecondary">No payment history</Typography>
                                </Paper>
                            )}
                        </Grid>
                    </Grid>
                </CardContent>
            </Card>

            {/* Dialogs */}
            <InvoiceDetailDialog
                invoice={selectedInvoice}
                open={detailOpen}
                onClose={() => setDetailOpen(false)}
                onPay={handlePayInvoice}
            />
            <PaymentDialog
                invoice={selectedInvoice}
                open={paymentOpen}
                onClose={() => setPaymentOpen(false)}
            />
        </>
    );
};

export default FeesSection;

