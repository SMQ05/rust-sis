import { useState } from 'react';
import {
  Box, Typography, Paper, Grid, Chip, Avatar, LinearProgress, Tabs, Tab,
  Table, TableBody, TableCell, TableContainer, TableHead, TableRow,
  Card, CardContent, Divider, Button, IconButton, Tooltip,
} from '@mui/material';
import {
  LocalHospital, Vaccines, Psychology, FitnessCenter, Warning,
  CheckCircle, Schedule, TrendingUp, Person, Add, Visibility,
} from '@mui/icons-material';
import { useQuery } from '@tanstack/react-query';
import { apiClient } from '../../services/api';

// Mock data since there's no dedicated health endpoint yet
const HEALTH_STATS = {
  totalRecords: 847,
  upToDateVaccinations: 92,
  pendingCheckups: 23,
  incidents: 5,
  nurseVisitsToday: 12,
  allergyAlerts: 38,
};

const RECENT_INCIDENTS = [
  { id: '1', student: 'Emma Wilson', type: 'Minor Injury', date: '2025-06-23', status: 'Resolved', severity: 'low' },
  { id: '2', student: 'Liam Chen', type: 'Allergic Reaction', date: '2025-06-22', status: 'Monitoring', severity: 'medium' },
  { id: '3', student: 'Sophia Martinez', type: 'Fever', date: '2025-06-22', status: 'Sent Home', severity: 'medium' },
  { id: '4', student: 'Noah Johnson', type: 'Headache', date: '2025-06-21', status: 'Resolved', severity: 'low' },
  { id: '5', student: 'Olivia Brown', type: 'Asthma Episode', date: '2025-06-21', status: 'Monitoring', severity: 'high' },
];

const VACCINATION_STATUS = [
  { vaccine: 'MMR', administered: 95, required: 100 },
  { vaccine: 'DPT', administered: 92, required: 100 },
  { vaccine: 'Polio', administered: 98, required: 100 },
  { vaccine: 'Hepatitis B', administered: 88, required: 100 },
  { vaccine: 'Flu (seasonal)', administered: 67, required: 100 },
];

export default function HealthWellness() {
  const [tab, setTab] = useState(0);

  const getSeverityColor = (severity: string) => {
    switch (severity) {
      case 'high': return 'error';
      case 'medium': return 'warning';
      default: return 'success';
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'Resolved': return 'success';
      case 'Monitoring': return 'warning';
      case 'Sent Home': return 'info';
      default: return 'default';
    }
  };

  return (
    <Box>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3, flexWrap: 'wrap', gap: 2 }}>
        <Typography variant="h6" sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <LocalHospital color="error" />
          Health & Wellness
        </Typography>
        <Button variant="contained" startIcon={<Add />} size="small">
          Log Health Visit
        </Button>
      </Box>

      {/* Stats Cards */}
      <Grid container spacing={2} sx={{ mb: 3 }}>
        <Grid size={{ xs: 6, sm: 4, md: 2 }}>
          <Paper sx={{ p: 2, textAlign: 'center', borderRadius: 2 }}>
            <Avatar sx={{ width: 40, height: 40, bgcolor: 'primary.light', mx: 'auto', mb: 1 }}>
              <Person sx={{ color: 'primary.dark' }} />
            </Avatar>
            <Typography variant="h5" fontWeight="bold">{HEALTH_STATS.totalRecords}</Typography>
            <Typography variant="caption" color="text.secondary">Health Records</Typography>
          </Paper>
        </Grid>
        <Grid size={{ xs: 6, sm: 4, md: 2 }}>
          <Paper sx={{ p: 2, textAlign: 'center', borderRadius: 2 }}>
            <Avatar sx={{ width: 40, height: 40, bgcolor: 'success.light', mx: 'auto', mb: 1 }}>
              <Vaccines sx={{ color: 'success.dark' }} />
            </Avatar>
            <Typography variant="h5" fontWeight="bold" color="success.main">{HEALTH_STATS.upToDateVaccinations}%</Typography>
            <Typography variant="caption" color="text.secondary">Vaccinated</Typography>
          </Paper>
        </Grid>
        <Grid size={{ xs: 6, sm: 4, md: 2 }}>
          <Paper sx={{ p: 2, textAlign: 'center', borderRadius: 2 }}>
            <Avatar sx={{ width: 40, height: 40, bgcolor: 'warning.light', mx: 'auto', mb: 1 }}>
              <Schedule sx={{ color: 'warning.dark' }} />
            </Avatar>
            <Typography variant="h5" fontWeight="bold" color="warning.main">{HEALTH_STATS.pendingCheckups}</Typography>
            <Typography variant="caption" color="text.secondary">Pending Checkups</Typography>
          </Paper>
        </Grid>
        <Grid size={{ xs: 6, sm: 4, md: 2 }}>
          <Paper sx={{ p: 2, textAlign: 'center', borderRadius: 2 }}>
            <Avatar sx={{ width: 40, height: 40, bgcolor: 'error.light', mx: 'auto', mb: 1 }}>
              <Warning sx={{ color: 'error.dark' }} />
            </Avatar>
            <Typography variant="h5" fontWeight="bold" color="error.main">{HEALTH_STATS.incidents}</Typography>
            <Typography variant="caption" color="text.secondary">Incidents (Week)</Typography>
          </Paper>
        </Grid>
        <Grid size={{ xs: 6, sm: 4, md: 2 }}>
          <Paper sx={{ p: 2, textAlign: 'center', borderRadius: 2 }}>
            <Avatar sx={{ width: 40, height: 40, bgcolor: 'info.light', mx: 'auto', mb: 1 }}>
              <LocalHospital sx={{ color: 'info.dark' }} />
            </Avatar>
            <Typography variant="h5" fontWeight="bold">{HEALTH_STATS.nurseVisitsToday}</Typography>
            <Typography variant="caption" color="text.secondary">Visits Today</Typography>
          </Paper>
        </Grid>
        <Grid size={{ xs: 6, sm: 4, md: 2 }}>
          <Paper sx={{ p: 2, textAlign: 'center', borderRadius: 2 }}>
            <Avatar sx={{ width: 40, height: 40, bgcolor: 'secondary.light', mx: 'auto', mb: 1 }}>
              <FitnessCenter sx={{ color: 'secondary.dark' }} />
            </Avatar>
            <Typography variant="h5" fontWeight="bold">{HEALTH_STATS.allergyAlerts}</Typography>
            <Typography variant="caption" color="text.secondary">Allergy Alerts</Typography>
          </Paper>
        </Grid>
      </Grid>

      <Tabs value={tab} onChange={(_, v) => setTab(v)} sx={{ mb: 3 }}>
        <Tab label="Recent Incidents" />
        <Tab label="Vaccination Status" />
        <Tab label="Wellness Programs" />
      </Tabs>

      {/* Tab 0: Recent Incidents */}
      {tab === 0 && (
        <TableContainer component={Paper} variant="outlined" sx={{ borderRadius: 2 }}>
          <Table>
            <TableHead>
              <TableRow>
                <TableCell>Student</TableCell>
                <TableCell>Incident Type</TableCell>
                <TableCell>Date</TableCell>
                <TableCell>Severity</TableCell>
                <TableCell>Status</TableCell>
                <TableCell align="right">Actions</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {RECENT_INCIDENTS.map((incident) => (
                <TableRow key={incident.id} hover>
                  <TableCell>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <Avatar sx={{ width: 32, height: 32, bgcolor: 'primary.light', fontSize: 14 }}>
                        {incident.student.split(' ').map(n => n[0]).join('')}
                      </Avatar>
                      <Typography variant="body2" fontWeight="medium">{incident.student}</Typography>
                    </Box>
                  </TableCell>
                  <TableCell>
                    <Typography variant="body2">{incident.type}</Typography>
                  </TableCell>
                  <TableCell>
                    <Typography variant="body2" color="text.secondary">
                      {new Date(incident.date).toLocaleDateString()}
                    </Typography>
                  </TableCell>
                  <TableCell>
                    <Chip
                      size="small"
                      label={incident.severity}
                      color={getSeverityColor(incident.severity) as any}
                      sx={{ textTransform: 'capitalize', fontSize: '0.7rem', height: 24 }}
                    />
                  </TableCell>
                  <TableCell>
                    <Chip
                      size="small"
                      label={incident.status}
                      color={getStatusColor(incident.status) as any}
                      variant="outlined"
                      sx={{ fontSize: '0.7rem', height: 24 }}
                    />
                  </TableCell>
                  <TableCell align="right">
                    <Tooltip title="View Details">
                      <IconButton size="small"><Visibility fontSize="small" /></IconButton>
                    </Tooltip>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}

      {/* Tab 1: Vaccination Status */}
      {tab === 1 && (
        <Paper sx={{ p: 3, borderRadius: 2 }}>
          <Typography variant="subtitle1" fontWeight="bold" sx={{ mb: 3, display: 'flex', alignItems: 'center', gap: 1 }}>
            <Vaccines color="success" fontSize="small" />
            Vaccination Compliance
          </Typography>
          {VACCINATION_STATUS.map((vax) => (
            <Box key={vax.vaccine} sx={{ mb: 2.5 }}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.5 }}>
                <Typography variant="body2" fontWeight="medium">{vax.vaccine}</Typography>
                <Typography variant="body2" color={vax.administered >= 90 ? 'success.main' : 'warning.main'} fontWeight="bold">
                  {vax.administered}%
                </Typography>
              </Box>
              <LinearProgress
                variant="determinate"
                value={vax.administered}
                color={vax.administered >= 90 ? 'success' : 'warning'}
                sx={{ height: 8, borderRadius: 4, bgcolor: 'grey.200' }}
              />
            </Box>
          ))}
          <Divider sx={{ my: 2 }} />
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <Typography variant="body2" color="text.secondary">
              Overall compliance: 88% (Target: 95%)
            </Typography>
            <Button size="small" variant="outlined" color="warning">
              Send Vaccination Reminders
            </Button>
          </Box>
        </Paper>
      )}

      {/* Tab 2: Wellness Programs */}
      {tab === 2 && (
        <Grid container spacing={2}>
          {[
            { title: 'Mental Health Support', icon: <Psychology />, desc: 'Counseling sessions, stress management workshops', participants: 124, color: '#8b5cf6' },
            { title: 'Physical Fitness', icon: <FitnessCenter />, desc: 'Sports activities, fitness assessments, health camps', participants: 312, color: '#22c55e' },
            { title: 'Nutrition Program', icon: <LocalHospital />, desc: 'Meal plan oversight, dietary accommodations', participants: 847, color: '#f97316' },
            { title: 'Eye & Dental Checkup', icon: <Visibility />, desc: 'Annual screening program for all students', participants: 430, color: '#3b82f6' },
          ].map((program) => (
            <Grid size={{ xs: 12, sm: 6 }} key={program.title}>
              <Card variant="outlined" sx={{ borderRadius: 2, '&:hover': { boxShadow: 2 }, transition: 'box-shadow 0.2s' }}>
                <CardContent>
                  <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 2 }}>
                    <Avatar sx={{ bgcolor: `${program.color}20`, color: program.color, width: 48, height: 48 }}>
                      {program.icon}
                    </Avatar>
                    <Box sx={{ flex: 1 }}>
                      <Typography variant="subtitle1" fontWeight="bold">{program.title}</Typography>
                      <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                        {program.desc}
                      </Typography>
                      <Box sx={{ mt: 1.5, display: 'flex', alignItems: 'center', gap: 1 }}>
                        <Chip size="small" label={`${program.participants} enrolled`} sx={{ fontSize: '0.7rem', height: 24 }} />
                        <Chip
                          size="small"
                          label="Active"
                          color="success"
                          variant="outlined"
                          icon={<CheckCircle sx={{ fontSize: '14px !important' }} />}
                          sx={{ fontSize: '0.7rem', height: 24 }}
                        />
                      </Box>
                    </Box>
                  </Box>
                </CardContent>
              </Card>
            </Grid>
          ))}
        </Grid>
      )}
    </Box>
  );
}
