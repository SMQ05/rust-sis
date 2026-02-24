import React, { useState, useEffect } from 'react';
import {
  Box,
  Card,
  CardContent,
  Typography,
  Button,
  Grid,
  Paper,
  TextField,
  MenuItem,
  FormControl,
  InputLabel,
  Select,
  FormGroup,
  FormControlLabel,
  Checkbox,
  Switch,
  Divider,
  Tabs,
  Tab,
  Alert,
  Snackbar,
  Skeleton,
} from '@mui/material';
import {
  Settings,
  School,
  Schedule,
  AttachMoney,
  Notifications,
  Security,
  Save,
  Refresh,
  CheckCircle,
} from '@mui/icons-material';
import { useSchoolSettings, useUpdateSchoolSettings } from '../../hooks/useAdminData';

const WORKING_DAYS = [
  { id: 'monday', label: 'Monday' },
  { id: 'tuesday', label: 'Tuesday' },
  { id: 'wednesday', label: 'Wednesday' },
  { id: 'thursday', label: 'Thursday' },
  { id: 'friday', label: 'Friday' },
  { id: 'saturday', label: 'Saturday' },
] as const;

const TIMEZONES = [
  'UTC',
  'America/New_York',
  'America/Chicago',
  'America/Denver',
  'America/Los_Angeles',
  'Europe/London',
  'Europe/Paris',
  'Asia/Dubai',
  'Asia/Kolkata',
  'Asia/Singapore',
  'Asia/Tokyo',
  'Australia/Sydney',
];

const CURRENCIES = [
  { code: 'USD', symbol: '$', name: 'US Dollar' },
  { code: 'EUR', symbol: '€', name: 'Euro' },
  { code: 'GBP', symbol: '£', name: 'British Pound' },
  { code: 'INR', symbol: '₹', name: 'Indian Rupee' },
  { code: 'AED', symbol: 'د.إ', name: 'UAE Dirham' },
  { code: 'SGD', symbol: 'S$', name: 'Singapore Dollar' },
  { code: 'AUD', symbol: 'A$', name: 'Australian Dollar' },
];

export default function SettingsPanel() {
  const { data: settings, isLoading } = useSchoolSettings();
  const updateSettings = useUpdateSchoolSettings();

  const [activeTab, setActiveTab] = useState(0);
  const [formData, setFormData] = useState<Partial<typeof settings>>({});
  const [showSuccess, setShowSuccess] = useState(false);

  // Initialize form data when settings load
  useEffect(() => {
    if (settings) {
      setFormData(settings);
    }
  }, [settings]);

  const handleSave = async () => {
    await updateSettings.mutateAsync(formData);
    setShowSuccess(true);
  };

  const handleWorkingDayToggle = (dayId: string) => {
    const currentDays = (formData.workingDays || []) as string[];
    const newDays = currentDays.includes(dayId)
      ? currentDays.filter(d => d !== dayId)
      : [...currentDays, dayId];
    setFormData({ ...formData, workingDays: newDays });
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
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3, flexWrap: 'wrap', gap: 1 }}>
        <Typography variant="h6" sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <Settings color="primary" />
          School Settings
        </Typography>
        <Box sx={{ display: 'flex', gap: 1 }}>
          <Button
            variant="outlined"
            size="small"
            startIcon={<Refresh />}
            onClick={() => setFormData(settings || {})}
          >
            Reset
          </Button>
          <Button
            variant="contained"
            size="small"
            startIcon={<Save />}
            onClick={handleSave}
            disabled={updateSettings.isPending}
          >
            Save Changes
          </Button>
        </Box>
      </Box>

      <Grid container spacing={3}>
        {/* Sidebar Tabs */}
        <Grid size={{ xs: 12, md: 3 }}>
          <Paper sx={{ borderRadius: 2, overflow: 'hidden' }}>
            <Tabs
              value={activeTab}
              onChange={(_e: React.SyntheticEvent, value: number) => setActiveTab(value)}
              orientation="vertical"
              variant="scrollable"
              sx={{
                borderRight: { md: 1 },
                borderColor: 'divider',
                '& .MuiTab-root': {
                  minHeight: 48,
                  justifyContent: 'flex-start',
                  textAlign: 'left',
                  textTransform: 'none',
                  fontWeight: 500,
                  px: 2,
                },
                '& .Mui-selected': {
                  fontWeight: 700,
                },
              }}
            >
              <Tab icon={<School />} label="General" iconPosition="start" />
              <Tab icon={<Schedule />} label="Academic" iconPosition="start" />
              <Tab icon={<AttachMoney />} label="Finance" iconPosition="start" />
              <Tab icon={<Notifications />} label="Notifications" iconPosition="start" />
              <Tab icon={<Security />} label="Security" iconPosition="start" />
            </Tabs>
          </Paper>
        </Grid>

        {/* Settings Content */}
        <Grid size={{ xs: 12, md: 9 }}>
          <Paper sx={{ p: { xs: 2, sm: 3 }, borderRadius: 2 }}>
            {/* General Settings */}
            {activeTab === 0 && (
              <Box>
                <Typography variant="h6" gutterBottom>
                  General Settings
                </Typography>
                <Grid container spacing={3}>
                  <Grid size={{ xs: 12 }}>
                    <TextField
                      fullWidth
                      label="School Name"
                      value={formData.schoolName || ''}
                      onChange={(e: React.ChangeEvent<HTMLInputElement>) => setFormData({ ...formData, schoolName: e.target.value })}
                    />
                  </Grid>
                  <Grid size={{ xs: 12, sm: 6 }}>
                    <TextField
                      fullWidth
                      label="Contact Email"
                      type="email"
                      value={formData.contactEmail || ''}
                      onChange={(e: React.ChangeEvent<HTMLInputElement>) => setFormData({ ...formData, contactEmail: e.target.value })}
                    />
                  </Grid>
                  <Grid size={{ xs: 12, sm: 6 }}>
                    <TextField
                      fullWidth
                      label="Contact Phone"
                      value={formData.contactPhone || ''}
                      onChange={(e: React.ChangeEvent<HTMLInputElement>) => setFormData({ ...formData, contactPhone: e.target.value })}
                    />
                  </Grid>
                  <Grid size={{ xs: 12, sm: 6 }}>
                    <FormControl fullWidth>
                      <InputLabel>Timezone</InputLabel>
                      <Select
                        value={formData.timezone || 'UTC'}
                        label="Timezone"
                        onChange={(e) => setFormData({ ...formData, timezone: e.target.value as string })}
                      >
                        {TIMEZONES.map((tz) => (
                          <MenuItem key={tz} value={tz}>{tz}</MenuItem>
                        ))}
                      </Select>
                    </FormControl>
                  </Grid>
                  <Grid size={{ xs: 12, sm: 6 }}>
                    <FormControl fullWidth>
                      <InputLabel>Currency</InputLabel>
                      <Select
                        value={formData.currency || 'USD'}
                        label="Currency"
                        onChange={(e) => setFormData({ ...formData, currency: e.target.value as string })}
                      >
                        {CURRENCIES.map((curr) => (
                          <MenuItem key={curr.code} value={curr.code}>
                            {curr.symbol} - {curr.name}
                          </MenuItem>
                        ))}
                      </Select>
                    </FormControl>
                  </Grid>
                </Grid>
              </Box>
            )}

            {/* Academic Settings */}
            {activeTab === 1 && (
              <Box>
                <Typography variant="h6" gutterBottom>
                  Academic Settings
                </Typography>
                <Grid container spacing={3}>
                  <Grid size={{ xs: 12, sm: 6 }}>
                    <TextField
                      fullWidth
                      label="Academic Year"
                      value={formData.academicYear || ''}
                      onChange={(e: React.ChangeEvent<HTMLInputElement>) => setFormData({ ...formData, academicYear: e.target.value })}
                      placeholder="e.g., 2025-2026"
                    />
                  </Grid>
                  <Grid size={{ xs: 12, sm: 6 }}>
                    <FormControl fullWidth>
                      <InputLabel>Grading System</InputLabel>
                      <Select
                        value={formData.gradingSystem || 'percentage'}
                        label="Grading System"
                        onChange={(e) => setFormData({ ...formData, gradingSystem: e.target.value as 'percentage' | 'gpa' | 'letter' })}
                      >
                        <MenuItem value="percentage">Percentage (%)</MenuItem>
                        <MenuItem value="gpa">GPA (4.0 Scale)</MenuItem>
                        <MenuItem value="letter">Letter Grades (A-F)</MenuItem>
                      </Select>
                    </FormControl>
                  </Grid>
                  <Grid size={{ xs: 12, sm: 6 }}>
                    <TextField
                      fullWidth
                      type="date"
                      label="Academic Year Start"
                      value={formData.startDate || ''}
                      onChange={(e: React.ChangeEvent<HTMLInputElement>) => setFormData({ ...formData, startDate: e.target.value })}
                      InputLabelProps={{ shrink: true }}
                    />
                  </Grid>
                  <Grid size={{ xs: 12, sm: 6 }}>
                    <TextField
                      fullWidth
                      type="date"
                      label="Academic Year End"
                      value={formData.endDate || ''}
                      onChange={(e: React.ChangeEvent<HTMLInputElement>) => setFormData({ ...formData, endDate: e.target.value })}
                      InputLabelProps={{ shrink: true }}
                    />
                  </Grid>
                  <Grid size={{ xs: 12 }}>
                    <Divider sx={{ my: 2 }} />
                    <Typography variant="subtitle2" gutterBottom>
                      Working Days
                    </Typography>
                    <FormGroup row>
                      {WORKING_DAYS.map((day) => (
                        <FormControlLabel
                          key={day.id}
                          control={
                            <Checkbox
                              checked={(formData.workingDays || []).includes(day.id)}
                              onChange={() => handleWorkingDayToggle(day.id)}
                            />
                          }
                          label={day.label}
                        />
                      ))}
                    </FormGroup>
                  </Grid>
                  <Grid size={{ xs: 12 }}>
                    <Divider sx={{ my: 2 }} />
                    <Typography variant="subtitle2" gutterBottom>
                      Schedule Configuration
                    </Typography>
                    <Grid container spacing={2}>
                      <Grid size={{ xs: 12, sm: 4 }}>
                        <TextField
                          fullWidth
                          type="number"
                          label="Periods Per Day"
                          value={formData.periodsPerDay || 6}
                          onChange={(e: React.ChangeEvent<HTMLInputElement>) => setFormData({ ...formData, periodsPerDay: parseInt(e.target.value) || 0 })}
                        />
                      </Grid>
                      <Grid size={{ xs: 12, sm: 4 }}>
                        <TextField
                          fullWidth
                          type="number"
                          label="Period Duration (minutes)"
                          value={formData.periodDuration || 45}
                          onChange={(e: React.ChangeEvent<HTMLInputElement>) => setFormData({ ...formData, periodDuration: parseInt(e.target.value) || 0 })}
                        />
                      </Grid>
                      <Grid size={{ xs: 12, sm: 4 }}>
                        <TextField
                          fullWidth
                          type="number"
                          label="Break Duration (minutes)"
                          value={formData.breakDuration || 15}
                          onChange={(e: React.ChangeEvent<HTMLInputElement>) => setFormData({ ...formData, breakDuration: parseInt(e.target.value) || 0 })}
                        />
                      </Grid>
                    </Grid>
                  </Grid>
                </Grid>
              </Box>
            )}

            {/* Finance Settings */}
            {activeTab === 2 && (
              <Box>
                <Typography variant="h6" gutterBottom>
                  Finance Settings
                </Typography>
                <Grid container spacing={3}>
                  <Grid size={{ xs: 12, sm: 6 }}>
                    <TextField
                      fullWidth
                      type="number"
                      label="Late Fee Percentage"
                      value={formData.lateThresholdMinutes || 5}
                      onChange={(e: React.ChangeEvent<HTMLInputElement>) => setFormData({ ...formData, lateThresholdMinutes: parseInt(e.target.value) || 0 })}
                      helperText="Percentage charged for late payments"
                    />
                  </Grid>
                  <Grid size={{ xs: 12, sm: 6 }}>
                    <FormControlLabel
                      control={
                        <Switch
                          checked={true}
                          onChange={() => { }}
                        />
                      }
                      label="Enable Online Payments"
                    />
                  </Grid>
                  <Grid size={{ xs: 12 }}>
                    <Alert severity="info">
                      Payment gateway settings can be configured in the Integrations section.
                    </Alert>
                  </Grid>
                </Grid>
              </Box>
            )}

            {/* Notification Settings */}
            {activeTab === 3 && (
              <Box>
                <Typography variant="h6" gutterBottom>
                  Notification Settings
                </Typography>
                <Grid container spacing={3}>
                  <Grid size={{ xs: 12 }}>
                    <Paper variant="outlined" sx={{ p: 2 }}>
                      <FormControlLabel
                        control={<Switch defaultChecked />}
                        label="Email Notifications"
                      />
                      <Typography variant="caption" color="text.secondary" display="block">
                        Send email notifications for important events
                      </Typography>
                    </Paper>
                  </Grid>
                  <Grid size={{ xs: 12 }}>
                    <Paper variant="outlined" sx={{ p: 2 }}>
                      <FormControlLabel
                        control={<Switch defaultChecked />}
                        label="SMS Notifications"
                      />
                      <Typography variant="caption" color="text.secondary" display="block">
                        Send SMS alerts for urgent matters
                      </Typography>
                    </Paper>
                  </Grid>
                  <Grid size={{ xs: 12 }}>
                    <Paper variant="outlined" sx={{ p: 2 }}>
                      <FormControlLabel
                        control={<Switch />}
                        label="Push Notifications"
                      />
                      <Typography variant="caption" color="text.secondary" display="block">
                        Send push notifications to mobile apps
                      </Typography>
                    </Paper>
                  </Grid>
                  <Grid size={{ xs: 12 }}>
                    <Paper variant="outlined" sx={{ p: 2 }}>
                      <FormControlLabel
                        control={<Switch defaultChecked />}
                        label="Absence Alerts"
                      />
                      <Typography variant="caption" color="text.secondary" display="block">
                        Notify parents when student is marked absent
                      </Typography>
                    </Paper>
                  </Grid>
                </Grid>
              </Box>
            )}

            {/* Security Settings */}
            {activeTab === 4 && (
              <Box>
                <Typography variant="h6" gutterBottom>
                  Security Settings
                </Typography>
                <Grid container spacing={3}>
                  <Grid size={{ xs: 12 }}>
                    <Paper variant="outlined" sx={{ p: 2 }}>
                      <FormControlLabel
                        control={<Switch defaultChecked />}
                        label="Two-Factor Authentication (2FA)"
                      />
                      <Typography variant="caption" color="text.secondary" display="block">
                        Require 2FA for admin and teacher accounts
                      </Typography>
                    </Paper>
                  </Grid>
                  <Grid size={{ xs: 12 }}>
                    <Paper variant="outlined" sx={{ p: 2 }}>
                      <FormControlLabel
                        control={<Switch defaultChecked />}
                        label="Session Timeout"
                      />
                      <Typography variant="caption" color="text.secondary" display="block">
                        Automatically log out inactive users after 30 minutes
                      </Typography>
                    </Paper>
                  </Grid>
                  <Grid size={{ xs: 12 }}>
                    <Paper variant="outlined" sx={{ p: 2 }}>
                      <FormControlLabel
                        control={<Switch />}
                        label="IP Restriction"
                      />
                      <Typography variant="caption" color="text.secondary" display="block">
                        Restrict access to specific IP addresses
                      </Typography>
                    </Paper>
                  </Grid>
                  <Grid size={{ xs: 12 }}>
                    <Alert severity="warning">
                      Changing security settings may require users to re-authenticate.
                    </Alert>
                  </Grid>
                </Grid>
              </Box>
            )}
          </Paper>
        </Grid>
      </Grid>

      <Snackbar
        open={showSuccess}
        autoHideDuration={3000}
        onClose={() => setShowSuccess(false)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
      >
        <Alert severity="success" icon={<CheckCircle />}>
          Settings saved successfully!
        </Alert>
      </Snackbar>
    </Box>
  );
}
