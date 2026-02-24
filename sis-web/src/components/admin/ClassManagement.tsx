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
  Tooltip,
  Skeleton,
  LinearProgress,
  Avatar,
  AvatarGroup,
} from '@mui/material';
import {
  Add,
  Edit,
  Delete,
  Class,
  School,
  People,
  Visibility,
} from '@mui/icons-material';
import { useClasses, useCreateClass, useUpdateClass } from '../../hooks/useAdminData';
import type { ClassDetails } from '../../types/admin';

interface ClassFormData {
  name: string;
  grade: string;
  section: string;
  classTeacherId: string;
  roomNumber: string;
  capacity: number;
}

const initialFormData: ClassFormData = {
  name: '',
  grade: '',
  section: '',
  classTeacherId: '',
  roomNumber: '',
  capacity: 30,
};

const GRADES = ['Nursery', 'LKG', 'UKG', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12'];
const SECTIONS = ['A', 'B', 'C', 'D', 'E', 'F'];

export default function ClassManagement() {
  const { data: classes, isLoading } = useClasses();
  const createClass = useCreateClass();
  const updateClass = useUpdateClass();
  
  const [openDialog, setOpenDialog] = useState(false);
  const [editingClass, setEditingClass] = useState<ClassDetails | null>(null);
  const [formData, setFormData] = useState<ClassFormData>(initialFormData);
  const [viewClass, setViewClass] = useState<ClassDetails | null>(null);

  const handleOpenAdd = () => {
    setEditingClass(null);
    setFormData(initialFormData);
    setOpenDialog(true);
  };

  const handleOpenEdit = (cls: ClassDetails) => {
    setEditingClass(cls);
    setFormData({
      name: cls.name,
      grade: cls.grade,
      section: cls.section,
      classTeacherId: cls.classTeacherId,
      roomNumber: cls.roomNumber || '',
      capacity: cls.capacity,
    });
    setOpenDialog(true);
  };

  const handleCloseDialog = () => {
    setOpenDialog(false);
    setEditingClass(null);
    setFormData(initialFormData);
  };

  const handleSubmit = async () => {
    if (editingClass) {
      await updateClass.mutateAsync({ classId: editingClass.id, data: formData });
    } else {
      await createClass.mutateAsync(formData);
    }
    handleCloseDialog();
  };

  const totalStudents = classes?.reduce((sum, c) => sum + c.enrolledStudents, 0) || 0;
  const totalCapacity = classes?.reduce((sum, c) => sum + c.capacity, 0) || 0;
  const averageOccupancy = totalCapacity > 0 ? (totalStudents / totalCapacity) * 100 : 0;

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
          <Class color="primary" />
          Class Management
        </Typography>
        <Button
          variant="contained"
          startIcon={<Add />}
          onClick={handleOpenAdd}
        >
          Add Class
        </Button>
      </Box>

      {/* Stats */}
      <Grid container spacing={3} sx={{ mb: 3 }}>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <Paper sx={{ p: 2, textAlign: 'center' }}>
            <Typography variant="h4" color="primary">{classes?.length || 0}</Typography>
            <Typography variant="body2" color="text.secondary">Total Classes</Typography>
          </Paper>
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <Paper sx={{ p: 2, textAlign: 'center' }}>
            <Typography variant="h4" color="success.main">{totalStudents}</Typography>
            <Typography variant="body2" color="text.secondary">Enrolled Students</Typography>
          </Paper>
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <Paper sx={{ p: 2, textAlign: 'center' }}>
            <Typography variant="h4">{totalCapacity}</Typography>
            <Typography variant="body2" color="text.secondary">Total Capacity</Typography>
          </Paper>
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <Paper sx={{ p: 2 }}>
            <Typography variant="body2" color="text.secondary" gutterBottom>
              Avg Occupancy: {averageOccupancy.toFixed(1)}%
            </Typography>
            <LinearProgress 
              variant="determinate" 
              value={averageOccupancy}
              color={averageOccupancy > 90 ? 'error' : averageOccupancy > 75 ? 'warning' : 'success'}
              sx={{ height: 8, borderRadius: 4 }}
            />
          </Paper>
        </Grid>
      </Grid>

      {/* Classes Table */}
      <TableContainer component={Paper} variant="outlined">
        <Table>
          <TableHead>
            <TableRow>
              <TableCell>Class</TableCell>
              <TableCell>Class Teacher</TableCell>
              <TableCell>Students</TableCell>
              <TableCell>Subjects</TableCell>
              <TableCell>Room</TableCell>
              <TableCell align="right">Actions</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {classes?.map((cls) => (
              <TableRow key={cls.id} hover>
                <TableCell>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <Avatar sx={{ bgcolor: 'primary.main', width: 32, height: 32 }}>
                      <Class fontSize="small" />
                    </Avatar>
                    <Box>
                      <Typography variant="subtitle2" fontWeight="bold">
                        {cls.name}
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        Grade {cls.grade} - Section {cls.section}
                      </Typography>
                    </Box>
                  </Box>
                </TableCell>
                <TableCell>
                  <Typography variant="body2">{cls.classTeacherName}</Typography>
                </TableCell>
                <TableCell>
                  <Box>
                    <Typography variant="body2">
                      {cls.enrolledStudents} / {cls.capacity}
                    </Typography>
                    <LinearProgress
                      variant="determinate"
                      value={(cls.enrolledStudents / cls.capacity) * 100}
                      sx={{ 
                        height: 4, 
                        borderRadius: 2,
                        mt: 0.5,
                        width: 60
                      }}
                    />
                  </Box>
                </TableCell>
                <TableCell>
                  <AvatarGroup max={3} sx={{ justifyContent: 'flex-start' }}>
                    {(cls.subjects || []).map((subject) => (
                      <Tooltip key={subject.id} title={`${subject.name} - ${subject.teacherName}`}>
                        <Chip 
                          size="small" 
                          label={subject.name.substring(0, 2).toUpperCase()}
                          sx={{ width: 28, height: 28 }}
                        />
                      </Tooltip>
                    ))}
                  </AvatarGroup>
                </TableCell>
                <TableCell>
                  <Chip 
                    size="small" 
                    variant="outlined"
                    label={cls.roomNumber || 'Not assigned'}
                  />
                </TableCell>
                <TableCell align="right">
                  <Tooltip title="View Details">
                    <IconButton size="small" onClick={() => setViewClass(cls)}>
                      <Visibility fontSize="small" />
                    </IconButton>
                  </Tooltip>
                  <Tooltip title="Edit">
                    <IconButton size="small" onClick={() => handleOpenEdit(cls)}>
                      <Edit fontSize="small" />
                    </IconButton>
                  </Tooltip>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>

      {/* Add/Edit Dialog */}
      <Dialog open={openDialog} onClose={handleCloseDialog} maxWidth="sm" fullWidth>
        <DialogTitle>
          {editingClass ? 'Edit Class' : 'Add New Class'}
        </DialogTitle>
        <DialogContent>
          <Grid container spacing={2} sx={{ mt: 0.5 }}>
            <Grid size={{ xs: 12 }}>
              <TextField
                fullWidth
                label="Class Name"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                placeholder="e.g., Class 10A"
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <FormControl fullWidth>
                <InputLabel>Grade</InputLabel>
                <Select
                  value={formData.grade}
                  label="Grade"
                  onChange={(e) => setFormData({ ...formData, grade: e.target.value })}
                >
                  {GRADES.map((grade) => (
                    <MenuItem key={grade} value={grade}>Grade {grade}</MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <FormControl fullWidth>
                <InputLabel>Section</InputLabel>
                <Select
                  value={formData.section}
                  label="Section"
                  onChange={(e) => setFormData({ ...formData, section: e.target.value })}
                >
                  {SECTIONS.map((section) => (
                    <MenuItem key={section} value={section}>Section {section}</MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Grid>
            <Grid size={{ xs: 12 }}>
              <FormControl fullWidth>
                <InputLabel>Class Teacher</InputLabel>
                <Select
                  value={formData.classTeacherId}
                  label="Class Teacher"
                  onChange={(e) => setFormData({ ...formData, classTeacherId: e.target.value })}
                >
                  <MenuItem value="">Select Teacher</MenuItem>
                  {/* Teachers would be populated from API */}
                </Select>
              </FormControl>
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField
                fullWidth
                label="Room Number"
                value={formData.roomNumber}
                onChange={(e) => setFormData({ ...formData, roomNumber: e.target.value })}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField
                fullWidth
                type="number"
                label="Capacity"
                value={formData.capacity}
                onChange={(e) => setFormData({ ...formData, capacity: parseInt(e.target.value) || 0 })}
              />
            </Grid>
          </Grid>
        </DialogContent>
        <DialogActions>
          <Button onClick={handleCloseDialog}>Cancel</Button>
          <Button 
            variant="contained" 
            onClick={handleSubmit}
            disabled={!formData.name || !formData.grade || !formData.section}
          >
            {editingClass ? 'Update' : 'Create'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* View Class Details Dialog */}
      <Dialog 
        open={!!viewClass} 
        onClose={() => setViewClass(null)}
        maxWidth="md"
        fullWidth
      >
        <DialogTitle>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <Class color="primary" />
            {viewClass?.name}
          </Box>
        </DialogTitle>
        <DialogContent>
          {viewClass && (
            <Grid container spacing={3}>
              <Grid size={{ xs: 12, sm: 6 }}>
                <Paper sx={{ p: 2 }}>
                  <Typography variant="subtitle2" color="text.secondary" gutterBottom>
                    Basic Information
                  </Typography>
                  <Typography variant="body2"><strong>Grade:</strong> {viewClass.grade}</Typography>
                  <Typography variant="body2"><strong>Section:</strong> {viewClass.section}</Typography>
                  <Typography variant="body2"><strong>Room:</strong> {viewClass.roomNumber || 'Not assigned'}</Typography>
                  <Typography variant="body2"><strong>Academic Year:</strong> {viewClass.academicYear}</Typography>
                </Paper>
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }}>
                <Paper sx={{ p: 2 }}>
                  <Typography variant="subtitle2" color="text.secondary" gutterBottom>
                    Enrollment
                  </Typography>
                  <Typography variant="h4">{viewClass.enrolledStudents} / {viewClass.capacity}</Typography>
                  <LinearProgress 
                    variant="determinate" 
                    value={(viewClass.enrolledStudents / viewClass.capacity) * 100}
                    sx={{ mt: 1, height: 8, borderRadius: 4 }}
                  />
                  <Typography variant="caption" color="text.secondary">
                    {((viewClass.enrolledStudents / viewClass.capacity) * 100).toFixed(1)}% full
                  </Typography>
                </Paper>
              </Grid>
              <Grid size={{ xs: 12 }}>
                <Typography variant="subtitle2" gutterBottom>Subjects & Teachers</Typography>
                <TableContainer component={Paper} variant="outlined">
                  <Table size="small">
                    <TableHead>
                      <TableRow>
                        <TableCell>Subject</TableCell>
                        <TableCell>Teacher</TableCell>
                        <TableCell>Periods/Week</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {(viewClass.subjects || []).map((subject) => (
                        <TableRow key={subject.id}>
                          <TableCell>{subject.name}</TableCell>
                          <TableCell>{subject.teacherName}</TableCell>
                          <TableCell>{subject.periodsPerWeek}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </TableContainer>
              </Grid>
            </Grid>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setViewClass(null)}>Close</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
