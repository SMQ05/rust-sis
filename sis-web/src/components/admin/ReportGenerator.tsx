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
  FormControlLabel,
  Checkbox,
  Tooltip,
  Skeleton,
  LinearProgress,
  Divider,
  List,
  ListItem,
  ListItemIcon,
  ListItemText,
  ListItemSecondaryAction,
} from '@mui/material';
import {
  Add,
  Delete,
  PictureAsPdf,
  TableChart,
  Description,
  Download,
  PlayArrow,
  Schedule,
  Assessment,
  BarChart,
  People,
  School,
  AttachMoney,
  TrendingUp,
} from '@mui/icons-material';
import { useReports, useGenerateReport, useCreateReportConfig } from '../../hooks/useAdminData';
import type { ReportConfig } from '../../types/admin';

type ReportType = 'attendance' | 'academic' | 'financial' | 'behavior' | 'enrollment' | 'custom';
type ReportFormat = 'pdf' | 'excel' | 'csv';
type ReportFrequency = 'daily' | 'weekly' | 'monthly' | 'once';

interface ReportFormData {
  name: string;
  type: ReportType;
  format: ReportFormat;
  dateRange: {
    start: string;
    end: string;
  };
  schedule?: {
    frequency: ReportFrequency;
  };
}

const initialFormData: ReportFormData = {
  name: '',
  type: 'attendance',
  format: 'pdf',
  dateRange: {
    start: new Date().toISOString().split('T')[0],
    end: new Date().toISOString().split('T')[0],
  },
};

const REPORT_TYPES: { type: ReportType; label: string; icon: React.ReactNode; description: string }[] = [
  { type: 'attendance', label: 'Attendance Report', icon: <People />, description: 'Student and staff attendance summaries' },
  { type: 'academic', label: 'Academic Report', icon: <School />, description: 'Grades, assessments, and academic performance' },
  { type: 'financial', label: 'Financial Report', icon: <AttachMoney />, description: 'Fee collection, expenses, and revenue' },
  { type: 'behavior', label: 'Behavior Report', icon: <TrendingUp />, description: 'Incidents and behavior tracking' },
  { type: 'enrollment', label: 'Enrollment Report', icon: <Assessment />, description: 'Student enrollment and demographics' },
  { type: 'custom', label: 'Custom Report', icon: <BarChart />, description: 'Build your own custom report' },
];

const FORMAT_ICONS: Record<ReportFormat, React.ReactNode> = {
  pdf: <PictureAsPdf color="error" />,
  excel: <TableChart color="success" />,
  csv: <Description color="primary" />,
};

export default function ReportGenerator() {
  const { data: reports, isLoading } = useReports();
  const generateReport = useGenerateReport();
  const createReportConfig = useCreateReportConfig();
  
  const [openDialog, setOpenDialog] = useState(false);
  const [formData, setFormData] = useState<ReportFormData>(initialFormData);
  const [generatingReport, setGeneratingReport] = useState<string | null>(null);

  const handleOpenDialog = () => {
    setFormData(initialFormData);
    setOpenDialog(true);
  };

  const handleCloseDialog = () => {
    setOpenDialog(false);
    setFormData(initialFormData);
  };

  const handleSubmit = async () => {
    try {
      await createReportConfig.mutateAsync(formData);
      handleCloseDialog();
    } catch (err) {
      console.error('Failed to create report:', err);
      // Still close dialog to avoid stuck state
      handleCloseDialog();
    }
  };

  const handleGenerate = async (reportId: string) => {
    setGeneratingReport(reportId);
    try {
      const result = await generateReport.mutateAsync(reportId);
      // In a real app, this would trigger a download
      console.log('Report generated:', result.downloadUrl);
    } finally {
      setGeneratingReport(null);
    }
  };

  const getReportIcon = (type: string) => {
    const reportType = REPORT_TYPES.find(r => r.type === type);
    return reportType?.icon || <Assessment />;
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
          <Assessment color="primary" />
          Report Generator
        </Typography>
        <Button
          variant="contained"
          startIcon={<Add />}
          onClick={handleOpenDialog}
        >
          Create Report
        </Button>
      </Box>

      {/* Quick Report Types */}
      <Paper sx={{ p: 2, mb: 3 }}>
        <Typography variant="subtitle2" gutterBottom>Quick Generate</Typography>
        <Grid container spacing={2}>
          {REPORT_TYPES.slice(0, 5).map((reportType) => (
            <Grid size={{ xs: 12, sm: 6, md: 4, lg: 2.4 }} key={reportType.type}>
              <Paper
                variant="outlined"
                sx={{ 
                  p: 2, 
                  cursor: 'pointer',
                  '&:hover': { bgcolor: 'action.hover' },
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  textAlign: 'center',
                  gap: 1
                }}
                onClick={() => {
                  setFormData({ ...initialFormData, type: reportType.type });
                  setOpenDialog(true);
                }}
              >
                {reportType.icon}
                <Typography variant="body2" fontWeight="medium">{reportType.label}</Typography>
              </Paper>
            </Grid>
          ))}
        </Grid>
      </Paper>

      {/* Saved Reports */}
      <Typography variant="subtitle1" gutterBottom>Saved Reports</Typography>
      <TableContainer component={Paper} variant="outlined">
        <Table>
          <TableHead>
            <TableRow>
              <TableCell>Report Name</TableCell>
              <TableCell>Type</TableCell>
              <TableCell>Format</TableCell>
              <TableCell>Schedule</TableCell>
              <TableCell>Last Generated</TableCell>
              <TableCell align="right">Actions</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {reports?.map((report) => (
              <TableRow key={report.id} hover>
                <TableCell>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    {getReportIcon(report.type)}
                    <Typography variant="body2" fontWeight="medium">
                      {report.name}
                    </Typography>
                  </Box>
                </TableCell>
                <TableCell>
                  <Chip 
                    size="small" 
                    label={report.type.charAt(0).toUpperCase() + report.type.slice(1)}
                  />
                </TableCell>
                <TableCell>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    {FORMAT_ICONS[report.format]}
                    <Typography variant="body2">{report.format.toUpperCase()}</Typography>
                  </Box>
                </TableCell>
                <TableCell>
                  {report.schedule ? (
                    <Chip 
                      size="small" 
                      color="primary"
                      icon={<Schedule fontSize="small" />}
                      label={report.schedule.frequency.charAt(0).toUpperCase() + report.schedule.frequency.slice(1)}
                    />
                  ) : (
                    <Typography variant="body2" color="text.secondary">Manual</Typography>
                  )}
                </TableCell>
                <TableCell>
                  {report.lastGeneratedAt ? (
                    <Typography variant="body2">
                      {new Date(report.lastGeneratedAt).toLocaleDateString()}
                    </Typography>
                  ) : (
                    <Typography variant="body2" color="text.secondary">Never</Typography>
                  )}
                </TableCell>
                <TableCell align="right">
                  <Tooltip title="Generate Report">
                    <IconButton 
                      size="small" 
                      color="primary"
                      onClick={() => handleGenerate(report.id)}
                      disabled={generatingReport === report.id}
                    >
                      {generatingReport === report.id ? (
                        <LinearProgress sx={{ width: 20 }} />
                      ) : (
                        <PlayArrow fontSize="small" />
                      )}
                    </IconButton>
                  </Tooltip>
                  {report.lastGeneratedUrl && (
                    <Tooltip title="Download">
                      <IconButton size="small" color="success">
                        <Download fontSize="small" />
                      </IconButton>
                    </Tooltip>
                  )}
                  <Tooltip title="Delete">
                    <IconButton size="small" color="error">
                      <Delete fontSize="small" />
                    </IconButton>
                  </Tooltip>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>

      {/* Create Report Dialog */}
      <Dialog open={openDialog} onClose={handleCloseDialog} maxWidth="md" fullWidth>
        <DialogTitle>Create New Report</DialogTitle>
        <DialogContent>
          <Grid container spacing={3}>
            <Grid size={{ xs: 12 }}>
              <TextField
                fullWidth
                label="Report Name"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                placeholder="e.g., Monthly Attendance Summary"
              />
            </Grid>
            <Grid size={{ xs: 12 }}>
              <Typography variant="subtitle2" gutterBottom>Report Type</Typography>
              <Grid container spacing={1}>
                {REPORT_TYPES.map((reportType) => (
                  <Grid size={{ xs: 12, sm: 6, md: 4 }} key={reportType.type}>
                    <Paper
                      variant="outlined"
                      sx={{ 
                        p: 2, 
                        cursor: 'pointer',
                        borderColor: formData.type === reportType.type ? 'primary.main' : 'divider',
                        borderWidth: formData.type === reportType.type ? 2 : 1,
                        bgcolor: formData.type === reportType.type ? 'primary.50' : 'background.paper',
                      }}
                      onClick={() => setFormData({ ...formData, type: reportType.type })}
                    >
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}>
                        {reportType.icon}
                        <Typography variant="body2" fontWeight="medium">{reportType.label}</Typography>
                      </Box>
                      <Typography variant="caption" color="text.secondary">
                        {reportType.description}
                      </Typography>
                    </Paper>
                  </Grid>
                ))}
              </Grid>
            </Grid>
            <Grid size={{ xs: 12 }}>
              <Divider />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <FormControl fullWidth>
                <InputLabel>Format</InputLabel>
                <Select
                  value={formData.format}
                  label="Format"
                  onChange={(e) => setFormData({ ...formData, format: e.target.value as ReportFormat })}
                >
                  <MenuItem value="pdf">
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <PictureAsPdf color="error" />
                      PDF Document
                    </Box>
                  </MenuItem>
                  <MenuItem value="excel">
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <TableChart color="success" />
                      Excel Spreadsheet
                    </Box>
                  </MenuItem>
                  <MenuItem value="csv">
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <Description color="primary" />
                      CSV File
                    </Box>
                  </MenuItem>
                </Select>
              </FormControl>
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <FormControl fullWidth>
                <InputLabel>Schedule (Optional)</InputLabel>
                <Select
                  value={formData.schedule?.frequency || ''}
                  label="Schedule (Optional)"
                  onChange={(e) => setFormData({ 
                    ...formData, 
                    schedule: e.target.value ? { frequency: e.target.value as ReportFrequency } : undefined
                  })}
                >
                  <MenuItem value="">No Schedule (Manual)</MenuItem>
                  <MenuItem value="daily">Daily</MenuItem>
                  <MenuItem value="weekly">Weekly</MenuItem>
                  <MenuItem value="monthly">Monthly</MenuItem>
                </Select>
              </FormControl>
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField
                fullWidth
                type="date"
                label="Start Date"
                value={formData.dateRange.start}
                onChange={(e) => setFormData({ 
                  ...formData, 
                  dateRange: { ...formData.dateRange, start: e.target.value }
                })}
                InputLabelProps={{ shrink: true }}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField
                fullWidth
                type="date"
                label="End Date"
                value={formData.dateRange.end}
                onChange={(e) => setFormData({ 
                  ...formData, 
                  dateRange: { ...formData.dateRange, end: e.target.value }
                })}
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
            disabled={!formData.name}
            startIcon={<Add />}
          >
            Create Report
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
