import { useState } from 'react';
import {
  Box,
  Card,
  CardContent,
  Typography,
  Button,
  Grid,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  MenuItem,
  FormControl,
  InputLabel,
  Select,
  IconButton,
  Tooltip,
  Chip,
  Skeleton,
  Tabs,
  Tab,
} from '@mui/material';
import {
  Add,
  Edit,
  Delete,
  Schedule,
  Save,
  ContentCopy,
  CalendarMonth,
} from '@mui/icons-material';
import { useClasses, useClassSchedule, useUpdateClassSchedule } from '../../hooks/useAdminData';
import type { ClassSchedule } from '../../types/admin';

const DAYS = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'] as const;
const PERIODS = [1, 2, 3, 4, 5, 6, 7, 8];

interface ScheduleFormData {
  day: typeof DAYS[number];
  period: number;
  subjectId: string;
  teacherId: string;
  roomNumber: string;
  startTime: string;
  endTime: string;
}

const initialFormData: ScheduleFormData = {
  day: 'monday',
  period: 1,
  subjectId: '',
  teacherId: '',
  roomNumber: '',
  startTime: '08:00',
  endTime: '09:00',
};

export default function ScheduleManagement() {
  const { data: classes, isLoading: classesLoading } = useClasses();
  const [selectedClassId, setSelectedClassId] = useState<string | null>(null);
  const [activeDay, setActiveDay] = useState(0);
  const [openDialog, setOpenDialog] = useState(false);
  const [editingSlot, setEditingSlot] = useState<ClassSchedule | null>(null);
  const [formData, setFormData] = useState<ScheduleFormData>(initialFormData);

  const { data: schedule, isLoading: scheduleLoading } = useClassSchedule(selectedClassId);
  const updateClassSchedule = useUpdateClassSchedule();

  const selectedClass = classes?.find(c => c.id === selectedClassId);

  const handleOpenAdd = () => {
    setEditingSlot(null);
    setFormData({
      ...initialFormData,
      day: DAYS[activeDay],
    });
    setOpenDialog(true);
  };

  const handleOpenEdit = (slot: ClassSchedule) => {
    setEditingSlot(slot);
    setFormData({
      day: slot.day,
      period: slot.period,
      subjectId: slot.subjectId,
      teacherId: slot.teacherId,
      roomNumber: slot.roomNumber || '',
      startTime: slot.startTime,
      endTime: slot.endTime,
    });
    setOpenDialog(true);
  };

  const handleCloseDialog = () => {
    setOpenDialog(false);
    setEditingSlot(null);
    setFormData(initialFormData);
  };

  const handleSaveSchedule = async () => {
    if (!selectedClassId) return;
    
    const newSchedule = schedule ? [...schedule] : [];
    
    if (editingSlot) {
      const index = newSchedule.findIndex(s => s.id === editingSlot.id);
      if (index !== -1) {
        newSchedule[index] = {
          ...editingSlot,
          ...formData,
        };
      }
    } else {
      newSchedule.push({
        id: `temp-${Date.now()}`,
        ...formData,
        subjectName: '', // Would be populated from API
        teacherName: '', // Would be populated from API
      });
    }

    await updateClassSchedule.mutateAsync({ classId: selectedClassId, schedule: newSchedule });
    handleCloseDialog();
  };

  const handleDeleteSlot = async (slotId: string) => {
    if (!selectedClassId || !schedule) return;
    
    const newSchedule = schedule.filter(s => s.id !== slotId);
    await updateClassSchedule.mutateAsync({ classId: selectedClassId, schedule: newSchedule });
  };

  const getScheduleForDay = (day: typeof DAYS[number]) => {
    return schedule
      ?.filter(s => s.day === day)
      .sort((a, b) => a.period - b.period) || [];
  };

  if (classesLoading) {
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
          <Schedule color="primary" />
          Schedule Management
        </Typography>
        <Box sx={{ display: 'flex', gap: 1 }}>
          <FormControl sx={{ minWidth: 200 }}>
            <InputLabel>Select Class</InputLabel>
            <Select
              value={selectedClassId || ''}
              label="Select Class"
              onChange={(e) => setSelectedClassId(e.target.value || null)}
            >
              {classes?.map((cls) => (
                <MenuItem key={cls.id} value={cls.id}>
                  {cls.name} (Grade {cls.grade})
                </MenuItem>
              ))}
            </Select>
          </FormControl>
          {selectedClassId && (
            <Button
              variant="contained"
              startIcon={<Add />}
              onClick={handleOpenAdd}
            >
              Add Period
            </Button>
          )}
        </Box>
      </Box>

      {!selectedClassId ? (
        <Paper sx={{ p: 4, textAlign: 'center' }}>
          <Schedule sx={{ fontSize: 48, color: 'text.secondary', mb: 2 }} />
          <Typography variant="h6" color="text.secondary">
            Select a class to manage its schedule
          </Typography>
        </Paper>
      ) : scheduleLoading ? (
        <Skeleton variant="rectangular" height={400} />
      ) : (
        <>
          {/* Day Tabs */}
          <Paper sx={{ mb: 2 }}>
            <Tabs
              value={activeDay}
              onChange={(_, value) => setActiveDay(value)}
              variant="scrollable"
              scrollButtons="auto"
            >
              {DAYS.map((day, index) => (
                <Tab 
                  key={day} 
                  label={day.charAt(0).toUpperCase() + day.slice(1)}
                  sx={{ textTransform: 'capitalize' }}
                />
              ))}
            </Tabs>
          </Paper>

          {/* Schedule Table */}
          <TableContainer component={Paper} variant="outlined">
            <Table>
              <TableHead>
                <TableRow>
                  <TableCell>Period</TableCell>
                  <TableCell>Time</TableCell>
                  <TableCell>Subject</TableCell>
                  <TableCell>Teacher</TableCell>
                  <TableCell>Room</TableCell>
                  <TableCell align="right">Actions</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {getScheduleForDay(DAYS[activeDay]).length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} align="center">
                      <Typography variant="body2" color="text.secondary" sx={{ py: 4 }}>
                        No periods scheduled for {DAYS[activeDay]}
                      </Typography>
                    </TableCell>
                  </TableRow>
                ) : (
                  getScheduleForDay(DAYS[activeDay]).map((slot) => (
                    <TableRow key={slot.id} hover>
                      <TableCell>
                        <Chip size="small" label={`Period ${slot.period}`} />
                      </TableCell>
                      <TableCell>
                        <Typography variant="body2">
                          {slot.startTime} - {slot.endTime}
                        </Typography>
                      </TableCell>
                      <TableCell>
                        <Typography variant="body2" fontWeight="medium">
                          {slot.subjectName}
                        </Typography>
                      </TableCell>
                      <TableCell>
                        <Typography variant="body2">{slot.teacherName}</Typography>
                      </TableCell>
                      <TableCell>
                        <Chip 
                          size="small" 
                          variant="outlined"
                          label={slot.roomNumber || 'Not assigned'}
                        />
                      </TableCell>
                      <TableCell align="right">
                        <Tooltip title="Edit">
                          <IconButton size="small" onClick={() => handleOpenEdit(slot)}>
                            <Edit fontSize="small" />
                          </IconButton>
                        </Tooltip>
                        <Tooltip title="Delete">
                          <IconButton size="small" color="error" onClick={() => handleDeleteSlot(slot.id)}>
                            <Delete fontSize="small" />
                          </IconButton>
                        </Tooltip>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </TableContainer>
        </>
      )}

      {/* Add/Edit Dialog */}
      <Dialog open={openDialog} onClose={handleCloseDialog} maxWidth="sm" fullWidth>
        <DialogTitle>
          {editingSlot ? 'Edit Schedule Slot' : 'Add Schedule Slot'}
        </DialogTitle>
        <DialogContent>
          <Grid container spacing={2} sx={{ mt: 0.5 }}>
            <Grid size={{ xs: 12, sm: 6 }}>
              <FormControl fullWidth>
                <InputLabel>Day</InputLabel>
                <Select
                  value={formData.day}
                  label="Day"
                  onChange={(e) => setFormData({ ...formData, day: e.target.value as typeof DAYS[number] })}
                >
                  {DAYS.map((day) => (
                    <MenuItem key={day} value={day} sx={{ textTransform: 'capitalize' }}>
                      {day}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <FormControl fullWidth>
                <InputLabel>Period</InputLabel>
                <Select
                  value={formData.period}
                  label="Period"
                  onChange={(e) => setFormData({ ...formData, period: e.target.value as number })}
                >
                  {PERIODS.map((period) => (
                    <MenuItem key={period} value={period}>Period {period}</MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField
                fullWidth
                type="time"
                label="Start Time"
                value={formData.startTime}
                onChange={(e) => setFormData({ ...formData, startTime: e.target.value })}
                InputLabelProps={{ shrink: true }}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField
                fullWidth
                type="time"
                label="End Time"
                value={formData.endTime}
                onChange={(e) => setFormData({ ...formData, endTime: e.target.value })}
                InputLabelProps={{ shrink: true }}
              />
            </Grid>
            <Grid size={{ xs: 12 }}>
              <FormControl fullWidth>
                <InputLabel>Subject</InputLabel>
                <Select
                  value={formData.subjectId}
                  label="Subject"
                  onChange={(e) => setFormData({ ...formData, subjectId: e.target.value })}
                >
                  <MenuItem value="">Select Subject</MenuItem>
                  {/* Would be populated from API */}
                </Select>
              </FormControl>
            </Grid>
            <Grid size={{ xs: 12 }}>
              <FormControl fullWidth>
                <InputLabel>Teacher</InputLabel>
                <Select
                  value={formData.teacherId}
                  label="Teacher"
                  onChange={(e) => setFormData({ ...formData, teacherId: e.target.value })}
                >
                  <MenuItem value="">Select Teacher</MenuItem>
                  {/* Would be populated from API */}
                </Select>
              </FormControl>
            </Grid>
            <Grid size={{ xs: 12 }}>
              <TextField
                fullWidth
                label="Room Number"
                value={formData.roomNumber}
                onChange={(e) => setFormData({ ...formData, roomNumber: e.target.value })}
              />
            </Grid>
          </Grid>
        </DialogContent>
        <DialogActions>
          <Button onClick={handleCloseDialog}>Cancel</Button>
          <Button 
            variant="contained" 
            onClick={handleSaveSchedule}
            disabled={!formData.subjectId || !formData.teacherId}
          >
            Save
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
