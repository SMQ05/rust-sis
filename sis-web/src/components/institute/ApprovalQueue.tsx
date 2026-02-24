import { useState } from 'react';
import {
  Box,
  Card,
  CardContent,
  Typography,
  Button,
  Grid,
  Chip,
  IconButton,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  Tooltip,
  Skeleton,
  Alert,
  Avatar,
} from '@mui/material';
import {
  CheckCircle,
  Cancel,
  Visibility,
  Delete,
  Warning,
  Person,
  School,
  AttachMoney,
  ExitToApp,
} from '@mui/icons-material';
import { 
  useApprovalRequests, 
  useApproveRequest, 
  useRejectRequest 
} from '../../hooks/useInstituteData';
import type { ApprovalRequest } from '../../types/institute';

export default function ApprovalQueue() {
  const { data: requests, isLoading } = useApprovalRequests('pending');
  const approveRequest = useApproveRequest();
  const rejectRequest = useRejectRequest();
  
  const [selectedRequest, setSelectedRequest] = useState<ApprovalRequest | null>(null);
  const [openDialog, setOpenDialog] = useState(false);
  const [actionType, setActionType] = useState<'approve' | 'reject' | null>(null);
  const [notes, setNotes] = useState('');

  const handleOpenAction = (request: ApprovalRequest, action: 'approve' | 'reject') => {
    setSelectedRequest(request);
    setActionType(action);
    setNotes('');
    setOpenDialog(true);
  };

  const handleCloseDialog = () => {
    setOpenDialog(false);
    setSelectedRequest(null);
    setActionType(null);
    setNotes('');
  };

  const handleConfirmAction = async () => {
    if (!selectedRequest) return;

    if (actionType === 'approve') {
      await approveRequest.mutateAsync({ requestId: selectedRequest.id, notes });
    } else {
      await rejectRequest.mutateAsync({ requestId: selectedRequest.id, reason: notes });
    }
    handleCloseDialog();
  };

  const getRequestIcon = (type: string) => {
    switch (type) {
      case 'user_delete': return <Delete color="error" />;
      case 'record_delete': return <Warning color="warning" />;
      case 'fee_waiver': return <AttachMoney color="success" />;
      case 'enrollment_approval': return <School color="primary" />;
      case 'data_export': return <ExitToApp color="info" />;
      default: return <Person />;
    }
  };

  const getRequestTypeLabel = (type: string) => {
    return type.split('_').map(word => 
      word.charAt(0).toUpperCase() + word.slice(1)
    ).join(' ');
  };

  const getPriorityColor = (priority: string): 'error' | 'warning' | 'info' | 'default' => {
    switch (priority) {
      case 'urgent': return 'error';
      case 'high': return 'warning';
      case 'medium': return 'info';
      default: return 'default';
    }
  };

  const pendingCount = requests?.length || 0;

  if (isLoading) {
    return (
      <Card>
        <CardContent>
          <Skeleton variant="text" width="40%" height={40} />
          <Skeleton variant="rectangular" height={200} sx={{ mt: 2 }} />
        </CardContent>
      </Card>
    );
  }

  return (
    <Box>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
        <Typography variant="h6" sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <Warning color="primary" />
          Approval Queue
        </Typography>
        {pendingCount > 0 && (
          <Chip 
            color="error" 
            label={`${pendingCount} Pending`}
            sx={{ fontWeight: 'bold' }}
          />
        )}
      </Box>

      {pendingCount === 0 ? (
        <Alert severity="success" sx={{ py: 4 }}>
          <Typography variant="h6">All Caught Up!</Typography>
          <Typography variant="body2">No pending approval requests at this time.</Typography>
        </Alert>
      ) : (
        <TableContainer component={Paper} variant="outlined">
          <Table>
            <TableHead>
              <TableRow>
                <TableCell>Type</TableCell>
                <TableCell>Requested By</TableCell>
                <TableCell>Target</TableCell>
                <TableCell>Reason</TableCell>
                <TableCell>Priority</TableCell>
                <TableCell>Date</TableCell>
                <TableCell align="right">Actions</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {requests?.map((request) => (
                <TableRow key={request.id} hover>
                  <TableCell>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      {getRequestIcon(request.type)}
                      <Typography variant="body2">
                        {getRequestTypeLabel(request.type)}
                      </Typography>
                    </Box>
                  </TableCell>
                  <TableCell>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <Avatar sx={{ width: 32, height: 32, fontSize: '0.875rem' }}>
                        {(request.requestedByName || request.requestedBy || '?').charAt(0)}
                      </Avatar>
                      <Box>
                        <Typography variant="body2" fontWeight="medium">
                          {request.requestedByName || request.requestedBy || 'Unknown'}
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          {request.requestedByRole || ''}
                        </Typography>
                      </Box>
                    </Box>
                  </TableCell>
                  <TableCell>
                    <Typography variant="body2" fontWeight="medium">
                      {request.targetEntityName || (request as any).description || '—'}
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      {request.targetEntity || ''}
                    </Typography>
                  </TableCell>
                  <TableCell>
                    <Tooltip title={request.reason || ''}>
                      <Typography 
                        variant="body2" 
                        sx={{ 
                          maxWidth: 150, 
                          overflow: 'hidden', 
                          textOverflow: 'ellipsis', 
                          whiteSpace: 'nowrap' 
                        }}
                      >
                        {request.reason || (request as any).description || '—'}
                      </Typography>
                    </Tooltip>
                  </TableCell>
                  <TableCell>
                    <Chip
                      size="small"
                      color={getPriorityColor(request.priority || 'normal')}
                      label={(request.priority || 'normal').toUpperCase()}
                    />
                  </TableCell>
                  <TableCell>
                    <Typography variant="body2" color="text.secondary">
                      {new Date(request.requestedAt || (request as any).createdAt || Date.now()).toLocaleDateString()}
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      {new Date(request.requestedAt || (request as any).createdAt || Date.now()).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </Typography>
                  </TableCell>
                  <TableCell align="right">
                    <Tooltip title="Approve">
                      <IconButton 
                        size="small" 
                        color="success"
                        onClick={() => handleOpenAction(request, 'approve')}
                      >
                        <CheckCircle fontSize="small" />
                      </IconButton>
                    </Tooltip>
                    <Tooltip title="Reject">
                      <IconButton 
                        size="small" 
                        color="error"
                        onClick={() => handleOpenAction(request, 'reject')}
                      >
                        <Cancel fontSize="small" />
                      </IconButton>
                    </Tooltip>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}

      {/* Action Dialog */}
      <Dialog open={openDialog} onClose={handleCloseDialog} maxWidth="sm" fullWidth>
        <DialogTitle>
          {actionType === 'approve' ? 'Approve Request' : 'Reject Request'}
        </DialogTitle>
        <DialogContent>
          {selectedRequest && (
            <Box sx={{ mb: 2 }}>
              <Typography variant="subtitle2" gutterBottom>
                Request Details:
              </Typography>
              <Paper variant="outlined" sx={{ p: 2, bgcolor: 'grey.50' }}>
                <Typography variant="body2">
                  <strong>Type:</strong> {getRequestTypeLabel(selectedRequest.type)}
                </Typography>
                <Typography variant="body2">
                  <strong>Requested By:</strong> {selectedRequest.requestedByName || selectedRequest.requestedBy || 'Unknown'}
                </Typography>
                <Typography variant="body2">
                  <strong>Target:</strong> {selectedRequest.targetEntityName || (selectedRequest as any).description || '—'}
                </Typography>
                <Typography variant="body2">
                  <strong>Reason:</strong> {selectedRequest.reason || (selectedRequest as any).description || '—'}
                </Typography>
              </Paper>
            </Box>
          )}
          <TextField
            fullWidth
            multiline
            rows={3}
            label={actionType === 'approve' ? 'Approval Notes (Optional)' : 'Rejection Reason (Required)'}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            required={actionType === 'reject'}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={handleCloseDialog}>Cancel</Button>
          <Button
            variant="contained"
            color={actionType === 'approve' ? 'success' : 'error'}
            onClick={handleConfirmAction}
            disabled={actionType === 'reject' && !notes}
            startIcon={actionType === 'approve' ? <CheckCircle /> : <Cancel />}
          >
            {actionType === 'approve' ? 'Approve' : 'Reject'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
