import React, { useState } from 'react';
import {
  Box,
  Paper,
  TextField,
  Button,
  Typography,
  Container,
  Alert,
  CircularProgress,
  Tab,
  Tabs,
} from '@mui/material';
import { useAuthStore } from '../stores/authStore';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';

interface TabPanelProps {
  children?: React.ReactNode;
  index: number;
  value: number;
}

function TabPanel(props: TabPanelProps) {
  const { children, value, index, ...other } = props;
  return (
    <div hidden={value !== index} {...other}>
      {value === index && <Box sx={{ p: 3 }}>{children}</Box>}
    </div>
  );
}

export default function LoginPage() {
  const [tabValue, setTabValue] = useState(0);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const login = useAuthStore((state) => state.login);
  const navigate = useNavigate();

  const handleTabChange = (_: React.SyntheticEvent, newValue: number) => {
    setTabValue(newValue);
    setError('');
    // Set default emails + passwords for demo
    if (newValue === 0) { setEmail('teacher@school.edu'); setPassword('teacher123'); }
    else if (newValue === 1) { setEmail('admin@school.edu'); setPassword('admin123'); }
    else if (newValue === 2) { setEmail('student@school.edu'); setPassword('student123'); }
    else if (newValue === 3) { setEmail('parent@school.edu'); setPassword('parent123'); }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      const response = await axios.post('http://localhost:8080/api/v1/auth/login', {
        email,
        password,
      });

      const { token, user } = response.data;
      login(token, user);
      // Route based on role
      if (user.role === 'admin' || user.role === 'institute_owner') {
        navigate('/school-overview');
      } else {
        navigate('/dashboard');
      }
    } catch (err: any) {
      setError(err.response?.data?.error || 'Login failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const quickLogin = (roleEmail: string) => {
    const role = roleEmail.split('@')[0];
    setEmail(roleEmail);
    setPassword(role + '123');
  };

  return (
    <Container maxWidth="sm">
      <Box
        sx={{
          minHeight: '100vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Paper elevation={3} sx={{ width: '100%', overflow: 'hidden' }}>
          <Box sx={{ bgcolor: 'primary.main', color: 'white', p: 3, textAlign: 'center' }}>
            <Typography variant="h4" component="h1" gutterBottom>
              SIS Portal
            </Typography>
            <Typography variant="subtitle1">
              School Information System
            </Typography>
          </Box>

          <Tabs
            value={tabValue}
            onChange={handleTabChange}
            variant="fullWidth"
            textColor="primary"
            indicatorColor="primary"
          >
            <Tab label="Teacher" />
            <Tab label="Admin" />
            <Tab label="Student" />
            <Tab label="Parent" />
          </Tabs>

          <TabPanel value={tabValue} index={0}>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
              Demo: teacher@school.edu / teacher123
            </Typography>
          </TabPanel>
          <TabPanel value={tabValue} index={1}>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
              Demo: admin@school.edu / admin123
            </Typography>
          </TabPanel>
          <TabPanel value={tabValue} index={2}>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
              Demo: student@school.edu / student123
            </Typography>
          </TabPanel>
          <TabPanel value={tabValue} index={3}>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
              Demo: parent@school.edu / parent123
            </Typography>
          </TabPanel>

          <Box component="form" onSubmit={handleSubmit} sx={{ p: 3, pt: 0 }}>
            {error && (
              <Alert severity="error" sx={{ mb: 2 }}>
                {error}
              </Alert>
            )}

            <TextField
              fullWidth
              label="Email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              margin="normal"
              required
              autoFocus
            />

            <TextField
              fullWidth
              label="Password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              margin="normal"
              placeholder="Enter password"
            />

            <Button
              type="submit"
              fullWidth
              variant="contained"
              size="large"
              disabled={loading}
              sx={{ mt: 3, mb: 2 }}
            >
              {loading ? <CircularProgress size={24} /> : 'Sign In'}
            </Button>

            <Box sx={{ mt: 2, display: 'flex', gap: 1, flexWrap: 'wrap', justifyContent: 'center' }}>
              <Typography variant="caption" color="text.secondary">
                Quick login:
              </Typography>
              {['teacher@school.edu', 'admin@school.edu'].map((em) => (
                <Button
                  key={em}
                  size="small"
                  onClick={() => quickLogin(em)}
                  sx={{ textTransform: 'none' }}
                >
                  {em.split('@')[0]}
                </Button>
              ))}
            </Box>
          </Box>
        </Paper>
      </Box>
    </Container>
  );
}
