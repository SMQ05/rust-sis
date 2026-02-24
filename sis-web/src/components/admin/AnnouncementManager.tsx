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
  MenuItem,
  FormControl,
  InputLabel,
  Select,
  FormGroup,
  FormControlLabel,
  Checkbox,
  Tooltip,
  Skeleton,
  Avatar,
} from '@mui/material';
import {
  Add,
  Edit,
  Delete,
  Campaign,
  Visibility,
  VisibilityOff,
  AttachFile,
} from '@mui/icons-material';
import { useAnnouncements, useCreateAnnouncement, useUpdateAnnouncement, useDeleteAnnouncement } from '../../hooks/useAdminData';
import type { Announcement } from '../../types/admin';

type AnnouncementPriority = 'low' | 'normal' | 'high' | 'urgent';
type AnnouncementCategory = 'general' | 'academic' | 'event' | 'emergency' | 'fee' | 'transport';
type TargetAudience = 'all' | 'teachers' | 'students' | 'parents' | 'staff';

interface AnnouncementFormData {
  title: string;
  content: string;
  category: AnnouncementCategory;
  priority: AnnouncementPriority;
  targetAudience: TargetAudience[];
  expiresAt?: string;
}

const initialFormData: AnnouncementFormData = {
  title: '',
  content: '',
  category: 'general',
  priority: 'normal',
  targetAudience: ['all'],
};

const PRIORITY_COLORS: Record<AnnouncementPriority, 'default' | 'info' | 'warning' | 'error'> = {
  low: 'default',
  normal: 'info',
  high: 'warning',
  urgent: 'error',
};

const CATEGORY_COLORS: Record<AnnouncementCategory, 'default' | 'primary' | 'secondary' | 'success' | 'warning' | 'error'> = {
  general: 'default',
  academic: 'primary',
  event: 'secondary',
  emergency: 'error',
  fee: 'success',
  transport: 'warning',
};

export default function AnnouncementManager() {
  const { data: announcements, isLoading } = useAnnouncements();
  const createAnnouncement = useCreateAnnouncement();
  const updateAnnouncement = useUpdateAnnouncement();
  const deleteAnnouncement = useDeleteAnnouncement();
  
  const [openDialog, setOpenDialog] = useState(false);
  const [editingAnnouncement, setEditingAnnouncement] = useState<Announcement | null>(null);
  const [formData, setFormData] = useState<AnnouncementFormData>(initialFormData);
  const [viewAnnouncement, setViewAnnouncement] = useState<Announcement | null>(null);

  const handleOpenAdd = () => {
    setEditingAnnouncement(null);
    setFormData(initialFormData);
    setOpenDialog(true);
  };

  const handleOpenEdit = (announcement: Announcement) => {
    setEditingAnnouncement(announcement);
    setFormData({
      title: announcement.title,
      content: announcement.content,
      category: announcement.category,
      priority: announcement.priority,
      targetAudience: announcement.targetAudience as TargetAudience[],
      expiresAt: announcement.expiresAt,
    });
    setOpenDialog(true);
  };

  const handleCloseDialog = () => {
    setOpenDialog(false);
    setEditingAnnouncement(null);
    setFormData(initialFormData);
  };

  const handleSubmit = async () => {
    if (editingAnnouncement) {
      await updateAnnouncement.mutateAsync({ 
        announcementId: editingAnnouncement.id, 
        data: formData 
      });
    } else {
      await createAnnouncement.mutateAsync(formData);
    }
    handleCloseDialog();
  };

  const handleDelete = async (id: string) => {
    if (window.confirm('Are you sure you want to delete this announcement?')) {
      await deleteAnnouncement.mutateAsync(id);
    }
  };

  const handleAudienceChange = (audience: TargetAudience) => {
    if (audience === 'all') {
      setFormData({ ...formData, targetAudience: ['all'] });
    } else {
      const newAudience = formData.targetAudience.filter(a => a !== 'all');
      if (newAudience.includes(audience)) {
        setFormData({ 
          ...formData, 
          targetAudience: newAudience.filter(a => a !== audience) 
        });
      } else {
        setFormData({ 
          ...formData, 
          targetAudience: [...newAudience, audience] 
        });
      }
    }
  };

  const isExpired = (expiresAt?: string) => {
    if (!expiresAt) return false;
    return new Date(expiresAt) < new Date();
  };

  if (isLoading) {
    return (
      <Card>
        <CardContent>
          <Skeleton variant="text" width="40%" height={40} />
          <Skeleton variant="rectangular" height={400} sx={{ mt: 2 }} />
        </CardContent>
      </Card>
    );
  }

  return (
    <Box>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
        <Typography variant="h6" sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <Campaign color="primary" />
          Announcement Manager
        </Typography>
        <Button
          variant="contained"
          startIcon={<Add />}
          onClick={handleOpenAdd}
        >
          New Announcement
        </Button>
      </Box>

      {/* Stats */}
      <Grid container spacing={2} sx={{ mb: 3 }}>
        <Grid size={{ xs: 6, sm: 3 }}>
          <Paper sx={{ p: 2, textAlign: 'center' }}>
            <Typography variant="h5">{announcements?.length || 0}</Typography>
            <Typography variant="body2" color="text.secondary">Total</Typography>
          </Paper>
        </Grid>
        <Grid size={{ xs: 6, sm: 3 }}>
          <Paper sx={{ p: 2, textAlign: 'center' }}>
            <Typography variant="h5" color="error.main">
              {announcements?.filter(a => a.priority === 'urgent' && !isExpired(a.expiresAt)).length || 0}
            </Typography>
            <Typography variant="body2" color="text.secondary">Urgent</Typography>
          </Paper>
        </Grid>
        <Grid size={{ xs: 6, sm: 3 }}>
          <Paper sx={{ p: 2, textAlign: 'center' }}>
            <Typography variant="h5" color="success.main">
              {announcements?.filter(a => !isExpired(a.expiresAt)).length || 0}
            </Typography>
            <Typography variant="body2" color="text.secondary">Active</Typography>
          </Paper>
        </Grid>
        <Grid size={{ xs: 6, sm: 3 }}>
          <Paper sx={{ p: 2, textAlign: 'center' }}>
            <Typography variant="h5">
              {announcements?.filter(a => isExpired(a.expiresAt)).length || 0}
            </Typography>
            <Typography variant="body2" color="text.secondary">Expired</Typography>
          </Paper>
        </Grid>
      </Grid>

      {/* Announcements Table */}
      <TableContainer component={Paper} variant="outlined">
        <Table>
          <TableHead>
            <TableRow>
              <TableCell>Announcement</TableCell>
              <TableCell>Category</TableCell>
              <TableCell>Priority</TableCell>
              <TableCell>Audience</TableCell>
              <TableCell>Published</TableCell>
              <TableCell>Status</TableCell>
              <TableCell align="right">Actions</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {announcements?.map((announcement) => (
              <TableRow 
                key={announcement.id} 
                hover
                sx={{ opacity: isExpired(announcement.expiresAt) ? 0.6 : 1 }}
              >
                <TableCell>
                  <Box>
                    <Typography variant="subtitle2" fontWeight="bold">
                      {announcement.title}
                    </Typography>
                    <Typography 
                      variant="caption" 
                      color="text.secondary"
                      sx={{ 
                        display: 'block',
                        maxWidth: 200,
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap'
                      }}
                    >
                      {announcement.content}
                    </Typography>
                  </Box>
                </TableCell>
                <TableCell>
                  <Chip
                    size="small"
                    color={CATEGORY_COLORS[announcement.category]}
                    label={announcement.category.charAt(0).toUpperCase() + announcement.category.slice(1)}
                  />
                </TableCell>
                <TableCell>
                  <Chip
                    size="small"
                    color={PRIORITY_COLORS[announcement.priority]}
                    label={announcement.priority.toUpperCase()}
                  />
                </TableCell>
                <TableCell>
                  <Box sx={{ display: 'flex', gap: 0.5, flexWrap: 'wrap' }}>
                    {(announcement.targetAudience || []).map((audience) => (
                      <Chip
                        key={audience}
                        size="small"
                        variant="outlined"
                        label={audience.charAt(0).toUpperCase() + audience.slice(1)}
                      />
                    ))}
                  </Box>
                </TableCell>
                <TableCell>
                  <Typography variant="body2">
                    {new Date(announcement.publishedAt).toLocaleDateString()}
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    by {announcement.publishedByName}
                  </Typography>
                </TableCell>
                <TableCell>
                  {isExpired(announcement.expiresAt) ? (
                    <Chip size="small" label="Expired" color="default" />
                  ) : (
                    <Chip size="small" label="Active" color="success" />
                  )}
                </TableCell>
                <TableCell align="right">
                  <Tooltip title="View">
                    <IconButton size="small" onClick={() => setViewAnnouncement(announcement)}>
                      <Visibility fontSize="small" />
                    </IconButton>
                  </Tooltip>
                  <Tooltip title="Edit">
                    <IconButton size="small" onClick={() => handleOpenEdit(announcement)}>
                      <Edit fontSize="small" />
                    </IconButton>
                  </Tooltip>
                  <Tooltip title="Delete">
                    <IconButton size="small" color="error" onClick={() => handleDelete(announcement.id)}>
                      <Delete fontSize="small" />
                    </IconButton>
                  </Tooltip>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>

      {/* Add/Edit Dialog */}
      <Dialog open={openDialog} onClose={handleCloseDialog} maxWidth="md" fullWidth>
        <DialogTitle>
          {editingAnnouncement ? 'Edit Announcement' : 'New Announcement'}
        </DialogTitle>
        <DialogContent>
          <Grid container spacing={2} sx={{ mt: 0.5 }}>
            <Grid size={{ xs: 12 }}>
              <TextField
                fullWidth
                label="Title"
                value={formData.title}
                onChange={(e) => setFormData({ ...formData, title: e.target.value })}
              />
            </Grid>
            <Grid size={{ xs: 12 }}>
              <TextField
                fullWidth
                multiline
                rows={4}
                label="Content"
                value={formData.content}
                onChange={(e) => setFormData({ ...formData, content: e.target.value })}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <FormControl fullWidth>
                <InputLabel>Category</InputLabel>
                <Select
                  value={formData.category}
                  label="Category"
                  onChange={(e) => setFormData({ ...formData, category: e.target.value as AnnouncementCategory })}
                >
                  <MenuItem value="general">General</MenuItem>
                  <MenuItem value="academic">Academic</MenuItem>
                  <MenuItem value="event">Event</MenuItem>
                  <MenuItem value="emergency">Emergency</MenuItem>
                  <MenuItem value="fee">Fee</MenuItem>
                  <MenuItem value="transport">Transport</MenuItem>
                </Select>
              </FormControl>
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <FormControl fullWidth>
                <InputLabel>Priority</InputLabel>
                <Select
                  value={formData.priority}
                  label="Priority"
                  onChange={(e) => setFormData({ ...formData, priority: e.target.value as AnnouncementPriority })}
                >
                  <MenuItem value="low">Low</MenuItem>
                  <MenuItem value="normal">Normal</MenuItem>
                  <MenuItem value="high">High</MenuItem>
                  <MenuItem value="urgent">Urgent</MenuItem>
                </Select>
              </FormControl>
            </Grid>
            <Grid size={{ xs: 12 }}>
              <Typography variant="subtitle2" gutterBottom>Target Audience</Typography>
              <FormGroup row>
                {(['all', 'teachers', 'students', 'parents', 'staff'] as TargetAudience[]).map((audience) => (
                  <FormControlLabel
                    key={audience}
                    control={
                      <Checkbox
                        checked={formData.targetAudience.includes(audience)}
                        onChange={() => handleAudienceChange(audience)}
                      />
                    }
                    label={audience.charAt(0).toUpperCase() + audience.slice(1)}
                  />
                ))}
              </FormGroup>
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField
                fullWidth
                type="date"
                label="Expiry Date (Optional)"
                value={formData.expiresAt || ''}
                onChange={(e) => setFormData({ ...formData, expiresAt: e.target.value || undefined })}
                InputLabelProps={{ shrink: true }}
              />
            </Grid>
          </Grid>
        </DialogContent>
        <DialogActions>
          <Button onClick={handleCloseDialog}>Cancel</Button>
          <Button 
            variant="contained" 
            onClick={handleSubmit}
            disabled={!formData.title || !formData.content}
          >
            {editingAnnouncement ? 'Update' : 'Publish'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* View Dialog */}
      <Dialog open={!!viewAnnouncement} onClose={() => setViewAnnouncement(null)} maxWidth="md" fullWidth>
        <DialogTitle>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <Campaign color="primary" />
            {viewAnnouncement?.title}
          </Box>
        </DialogTitle>
        <DialogContent>
          {viewAnnouncement && (
            <Box>
              <Box sx={{ display: 'flex', gap: 1, mb: 2, flexWrap: 'wrap' }}>
                <Chip
                  size="small"
                  color={CATEGORY_COLORS[viewAnnouncement.category]}
                  label={viewAnnouncement.category}
                />
                <Chip
                  size="small"
                  color={PRIORITY_COLORS[viewAnnouncement.priority]}
                  label={viewAnnouncement.priority}
                />
                {(viewAnnouncement.targetAudience || []).map((audience) => (
                  <Chip
                    key={audience}
                    size="small"
                    variant="outlined"
                    label={audience}
                  />
                ))}
              </Box>
              <Typography variant="body1" sx={{ mb: 3, whiteSpace: 'pre-wrap' }}>
                {viewAnnouncement.content}
              </Typography>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', color: 'text.secondary' }}>
                <Typography variant="caption">
                  Published by {viewAnnouncement.publishedByName} on {new Date(viewAnnouncement.publishedAt).toLocaleString()}
                </Typography>
                <Typography variant="caption">
                  Read by {viewAnnouncement.readCount} of {viewAnnouncement.totalRecipients} recipients
                </Typography>
              </Box>
            </Box>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setViewAnnouncement(null)}>Close</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
