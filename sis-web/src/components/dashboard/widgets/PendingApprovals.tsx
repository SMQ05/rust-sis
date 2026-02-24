import React, { useState } from 'react';
import {
  Box,
  Card,
  CardContent,
  CardHeader,
  Typography,
  IconButton,
  Button,
  Chip,
  TextField,
  Collapse,
  Skeleton,
  Badge,
  Divider,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Checkbox,
} from '@mui/material';
import {
  CheckCircle,
  Cancel,
  ExpandMore,
  ExpandLess,
  OpenInNew,
  Gavel,
} from '@mui/icons-material';
import { useNavigate } from 'react-router-dom';
import type { DashboardApproval } from '../../../types/dashboard';

interface PendingApprovalsWidgetProps {
  data?: DashboardApproval[];
  loading?: boolean;
  onApprove?: (id: string, reason: string) => void;
  onDeny?: (id: string, reason: string) => void;
  onBulkApprove?: (ids: string[], reason: string) => void;
}

const priorityColors: Record<string, 'error' | 'warning' | 'info' | 'default'> = {
  urgent: 'error',
  high: 'warning',
  medium: 'info',
  low: 'default',
};

const PendingApprovalsWidget: React.FC<PendingApprovalsWidgetProps> = ({
  data,
  loading,
  onApprove,
  onDeny,
  onBulkApprove,
}) => {
  const navigate = useNavigate();
  const [expanded, setExpanded] = useState(true);
  const [activeItemId, setActiveItemId] = useState<string | null>(null);
  const [reason, setReason] = useState('');
  const [bulkMode, setBulkMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkDialogOpen, setBulkDialogOpen] = useState(false);
  const [bulkReason, setBulkReason] = useState('');

  if (loading) {
    return (
      <Card sx={{ borderRadius: 3, height: '100%' }}>
        <CardContent>
          <Skeleton variant="text" width="50%" height={28} />
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} variant="rectangular" height={60} sx={{ mt: 1, borderRadius: 2 }} />
          ))}
        </CardContent>
      </Card>
    );
  }

  const pending = data?.filter((d) => d.status === 'pending') || [];

  const handleApprove = (id: string) => {
    if (!reason.trim()) return;
    onApprove?.(id, reason);
    setActiveItemId(null);
    setReason('');
  };

  const handleDeny = (id: string) => {
    if (!reason.trim()) return;
    onDeny?.(id, reason);
    setActiveItemId(null);
    setReason('');
  };

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleBulkApprove = () => {
    if (!bulkReason.trim() || selectedIds.length === 0) return;
    onBulkApprove?.(selectedIds, bulkReason);
    setBulkDialogOpen(false);
    setBulkReason('');
    setSelectedIds([]);
    setBulkMode(false);
  };

  return (
    <>
      <Card sx={{ borderRadius: 3, height: '100%' }}>
        <CardHeader
          avatar={
            <Badge badgeContent={pending.length} color="warning" max={99}>
              <Gavel sx={{ color: 'warning.main' }} />
            </Badge>
          }
          title={
            <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
              Pending Approvals
            </Typography>
          }
          subheader={`${pending.length} action${pending.length !== 1 ? 's' : ''} required`}
          action={
            <Box sx={{ display: 'flex', gap: 0.5 }}>
              <IconButton size="small" onClick={() => setExpanded(!expanded)}>
                {expanded ? <ExpandLess /> : <ExpandMore />}
              </IconButton>
              <IconButton size="small" onClick={() => navigate('/school-overview/approvals')}>
                <OpenInNew fontSize="small" />
              </IconButton>
            </Box>
          }
          sx={{ pb: 0 }}
        />
        <CardContent sx={{ pt: 1 }}>
          <Collapse in={expanded}>
            {/* Action row */}
            <Box sx={{ display: 'flex', gap: 1, mb: 1.5, flexWrap: 'wrap' }}>
              <Button
                size="small"
                variant={bulkMode ? 'contained' : 'outlined'}
                onClick={() => {
                  setBulkMode(!bulkMode);
                  setSelectedIds([]);
                }}
                sx={{ fontSize: '0.7rem', textTransform: 'none' }}
              >
                {bulkMode ? 'Cancel Bulk' : 'Bulk Select'}
              </Button>
              {bulkMode && selectedIds.length > 0 && (
                <Button
                  size="small"
                  variant="contained"
                  color="success"
                  onClick={() => setBulkDialogOpen(true)}
                  sx={{ fontSize: '0.7rem', textTransform: 'none' }}
                >
                  Approve {selectedIds.length} Selected
                </Button>
              )}
            </Box>

            {/* Items */}
            {pending.length === 0 ? (
              <Box sx={{ textAlign: 'center', py: 4 }}>
                <CheckCircle sx={{ fontSize: 48, color: 'success.main', mb: 1 }} />
                <Typography variant="body2" color="text.secondary">
                  All caught up! No pending approvals.
                </Typography>
              </Box>
            ) : (
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                {pending.map((item) => (
                  <Box
                    key={item.id}
                    sx={{
                      p: 1.5,
                      borderRadius: 2,
                      border: '1px solid',
                      borderColor: 'divider',
                      bgcolor: activeItemId === item.id ? 'action.selected' : 'transparent',
                      transition: 'all 0.15s',
                      '&:hover': { bgcolor: 'action.hover' },
                    }}
                  >
                    <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1 }}>
                      {bulkMode && (
                        <Checkbox
                          size="small"
                          checked={selectedIds.includes(item.id)}
                          onChange={() => toggleSelect(item.id)}
                          sx={{ mt: -0.5, ml: -0.5 }}
                        />
                      )}
                      <Box sx={{ flex: 1, minWidth: 0 }}>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
                          <Chip
                            size="small"
                            label={item.type}
                            color={priorityColors[item.priority]}
                            sx={{ fontSize: '0.65rem', height: 20 }}
                          />
                          <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                            {item.requestedBy} • {item.requestedByRole}
                          </Typography>
                        </Box>
                        <Typography
                          variant="body2"
                          sx={{
                            mt: 0.5,
                            fontWeight: 500,
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            display: '-webkit-box',
                            WebkitLineClamp: 2,
                            WebkitBoxOrient: 'vertical',
                          }}
                        >
                          {item.description}
                        </Typography>
                        <Typography variant="caption" sx={{ color: 'text.disabled', mt: 0.5, display: 'block' }}>
                          {new Date(item.requestedAt).toLocaleString()}
                        </Typography>
                      </Box>
                      {!bulkMode && (
                        <Box sx={{ display: 'flex', gap: 0.5, flexShrink: 0 }}>
                          <IconButton
                            size="small"
                            color="success"
                            onClick={() => setActiveItemId(activeItemId === item.id ? null : item.id)}
                            title="Approve"
                          >
                            <CheckCircle fontSize="small" />
                          </IconButton>
                          <IconButton
                            size="small"
                            color="error"
                            onClick={() => setActiveItemId(activeItemId === item.id ? null : item.id)}
                            title="Deny"
                          >
                            <Cancel fontSize="small" />
                          </IconButton>
                        </Box>
                      )}
                    </Box>

                    {/* Reason input (shown when acting on this item) */}
                    <Collapse in={activeItemId === item.id}>
                      <Box sx={{ mt: 1.5 }}>
                        <TextField
                          fullWidth
                          size="small"
                          placeholder="Reason (required for audit log)"
                          value={reason}
                          onChange={(e) => setReason(e.target.value)}
                          sx={{ mb: 1 }}
                        />
                        <Box sx={{ display: 'flex', gap: 1 }}>
                          <Button
                            size="small"
                            variant="contained"
                            color="success"
                            disabled={!reason.trim()}
                            onClick={() => handleApprove(item.id)}
                            sx={{ textTransform: 'none', fontSize: '0.75rem' }}
                          >
                            Approve
                          </Button>
                          <Button
                            size="small"
                            variant="contained"
                            color="error"
                            disabled={!reason.trim()}
                            onClick={() => handleDeny(item.id)}
                            sx={{ textTransform: 'none', fontSize: '0.75rem' }}
                          >
                            Deny
                          </Button>
                          <Button
                            size="small"
                            onClick={() => {
                              setActiveItemId(null);
                              setReason('');
                            }}
                            sx={{ textTransform: 'none', fontSize: '0.75rem' }}
                          >
                            Cancel
                          </Button>
                        </Box>
                      </Box>
                    </Collapse>
                  </Box>
                ))}
              </Box>
            )}
          </Collapse>
        </CardContent>
      </Card>

      {/* Bulk Approve Dialog */}
      <Dialog open={bulkDialogOpen} onClose={() => setBulkDialogOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Bulk Approve {selectedIds.length} Requests</DialogTitle>
        <DialogContent>
          <Typography variant="body2" sx={{ mb: 2 }}>
            Please provide a reason for approving all selected requests. This will be recorded in the audit log.
          </Typography>
          <TextField
            fullWidth
            multiline
            rows={3}
            placeholder="Reason for bulk approval (required)"
            value={bulkReason}
            onChange={(e) => setBulkReason(e.target.value)}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setBulkDialogOpen(false)}>Cancel</Button>
          <Button
            variant="contained"
            color="success"
            disabled={!bulkReason.trim()}
            onClick={handleBulkApprove}
          >
            Approve All
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
};

export default PendingApprovalsWidget;
