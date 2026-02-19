import { useState } from 'react';
import {
    Dialog, DialogTitle, DialogContent, DialogActions,
    Button, Alert, Table, TableHead, TableRow, TableCell, TableBody,
    Chip, Typography, CircularProgress, Box
} from '@mui/material';
import { CloudUpload } from '@mui/icons-material';

// Mock Preview Data
const MOCK_PREVIEW = {
    totalRows: 15,
    duplicates: [],
    validRows: 15,
    rows: [
        { rowNumber: 1, firstName: "Alice", lastName: "Wonder", email: "alice@example.com", existingMatch: null },
        { rowNumber: 2, firstName: "Bob", lastName: "Builder", email: "bob@example.com", existingMatch: { similarity: 0.9, fullName: "Bob Builder" } },
    ]
};

export const ImportModal = ({ open, onClose }: { open: boolean; onClose: () => void }) => {
    const [file, setFile] = useState<File | null>(null);
    const [preview, setPreview] = useState<any | null>(null);
    const [isProcessing, setIsProcessing] = useState(false);

    const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files && e.target.files[0]) {
            const selected = e.target.files[0];
            setFile(selected);
            // Simulate API Upload for preview
            setTimeout(() => setPreview(MOCK_PREVIEW), 1000);
        }
    };

    const confirmImport = async () => {
        setIsProcessing(true);
        // Simulate API Call
        setTimeout(() => {
            setIsProcessing(false);
            onClose();
        }, 1500);
    };

    return (
        <Dialog open={open} maxWidth="lg" fullWidth>
            <DialogTitle>Import Applicants</DialogTitle>
            <DialogContent>
                {!preview ? (
                    <Box
                        sx={{
                            border: '2px dashed #ccc',
                            borderRadius: 2,
                            p: 5,
                            textAlign: 'center',
                            cursor: 'pointer',
                            '&:hover': { bgcolor: 'grey.50' }
                        }}
                    >
                        <input
                            type="file"
                            accept=".csv,.xlsx"
                            id="file-upload"
                            style={{ display: 'none' }}
                            onChange={handleFileSelect}
                        />
                        <label htmlFor="file-upload">
                            <CloudUpload sx={{ fontSize: 48, color: 'text.secondary' }} />
                            <Typography>Click to upload CSV or Excel</Typography>
                        </label>
                    </Box>
                ) : (
                    <>
                        <Alert severity="info" sx={{ mb: 2 }}>
                            {preview.totalRows} rows found. {preview.rows.filter((r: any) => r.existingMatch).length} potential duplicates detected.
                        </Alert>
                        <Table size="small">
                            <TableHead>
                                <TableRow>
                                    <TableCell>Name</TableCell>
                                    <TableCell>Email</TableCell>
                                    <TableCell>Status</TableCell>
                                    <TableCell>Match Confidence</TableCell>
                                </TableRow>
                            </TableHead>
                            <TableBody>
                                {preview.rows.map((row: any) => (
                                    <TableRow key={row.rowNumber} sx={row.existingMatch ? { bgcolor: 'warning.light' } : {}}>
                                        <TableCell>{row.firstName} {row.lastName}</TableCell>
                                        <TableCell>{row.email}</TableCell>
                                        <TableCell>
                                            <Chip
                                                size="small"
                                                label={row.existingMatch ? 'Duplicate?' : 'New'}
                                                color={row.existingMatch ? 'warning' : 'success'}
                                            />
                                        </TableCell>
                                        <TableCell>
                                            {row.existingMatch && (
                                                <Typography variant="caption">
                                                    {Math.round(row.existingMatch.similarity * 100)}% match with {row.existingMatch.fullName}
                                                </Typography>
                                            )}
                                        </TableCell>
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                    </>
                )}
            </DialogContent>
            <DialogActions>
                <Button onClick={() => { setFile(null); setPreview(null); onClose(); }}>Cancel</Button>
                <Button
                    variant="contained"
                    disabled={!preview || isProcessing}
                    onClick={confirmImport}
                >
                    {isProcessing ? <CircularProgress size={20} /> : `Import ${preview?.validRows || 0} Applicants`}
                </Button>
            </DialogActions>
        </Dialog>
    );
};
