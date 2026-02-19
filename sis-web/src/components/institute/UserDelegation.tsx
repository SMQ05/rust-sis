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
  Avatar,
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
  Tabs,
  Tab,
  Switch,
  FormControlLabel,
} from '@mui/material';
import {
  Add,
  Edit,
  Person,
  School,
  AdminPanelSettings,
  CheckCircle,
  Cancel,
  MoreVert,
} from '@mui/icons-material';
import { useUsers, useInviteUser, useUpdateUserStatus } from '../../hooks/useInstituteData';
import type { UserSummary } from '../../types/institute';

type UserRole = 'admin' | 'teacher' | 'parent' | 'student';
type UserStatus = 'active' | 'inactive' | 'suspended';

interface InviteFormData {
  firstName: string;
  lastName: string;
  email: string;
  role: UserRole;
  schoolId: string;
}

const initialInviteData: InviteFormData = {
  firstName: '',
  lastName: '',
  email: '',
  role: 'teacher',
  schoolId: '',
};

export default function UserDelegation() {
  const [activeTab, setActiveTab] = useState(0);
  const [searchQuery, setSearchQuery] = useState('');
  const [openInviteDialog, setOpenInviteDialog] = useState(false);
  const [inviteData, setInviteData] = useState<InviteFormData>(initialInviteData);
  const [selectedUser, setSelectedUser] = useState<UserSummary | null>(null);

  const { data: users, isLoading } = useUsers();
  const inviteUser = useInviteUser();
  const updateUserStatus = useUpdateUserStatus();

  const roleFilter: UserRole | undefined = activeTab === 0 ? undefined : 
    activeTab === 1 ? 'admin' : 
    activeTab === 2 ? 'teacher' : 
    activeTab === 3 ? 'parent' : undefined;

  const filteredUsers = users?.filter(user => {
    const matchesRole = !roleFilter || user.role === roleFilter;
    const matchesSearch = !searchQuery || 
      user.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      user.email.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesRole && matchesSearch;
  });

  const handleInviteSubmit = async () => {
    await inviteUser.mutateAsync({
      ...inviteData,
      role: inviteData.role,
    });
    setOpenInviteDialog(false);
    setInviteData(initialInviteData);
  };

  const handleStatusToggle = async (user: UserSummary) => {
    const newStatus: UserStatus = user.status === 'active' ? 'suspended' : 'active';
    await updateUserStatus.mutateAsync({ userId: user.id, status: newStatus });
  };

  const getRoleIcon = (role: string) => {
    switch (role) {
      case 'admin': return <AdminPanelSettings fontSize="small" />;
      case 'teacher': return <School fontSize="small" />;
      default: return <Person fontSize="small" />;
    }
  };

  const getRoleColor = (role: string): 'primary' | 'secondary' | 'success' | 'default' => {
    switch (role) {
      case 'admin': return 'primary';
      case 'teacher': return 'secondary';
      case 'parent': return 'success';
      default: return 'default';
    }
  };

  const getStatusColor = (status: string): 'success' | 'default' | 'error' => {
    switch (status) {
      case 'active': return 'success';
      case 'inactive': return 'default';
      case 'suspended': return 'error';
      default: return 'default';
    }
  };

  if (isLoading) {
    return (
      <Card>
        <CardContent>
          <Skeleton variant="text" width="40%" height={40} />
          <Skeleton variant="rectangular" height={300} sx={{ mt: 2 }} />
        </CardContent>
      </Card>
    );
  }

  return (
    <Box>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
        <Typography variant="h6" sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <AdminPanelSettings color="primary" />
          User Management & Delegation
        </Typography>
        <Button
          variant="contained"
          startIcon={<Add />}
          onClick={() => setOpenInviteDialog(true)}
        >
          Invite User
        </Button>
      </Box>

      <Grid container spacing={2} sx={{ mb: 3 }}>
        {['All Users', 'Admins', 'Teachers', 'Parents'].map((label, index) => (
          <Grid size={{ xs: 6, sm: 3 }} key={label}>
            <Paper 
              sx={{ 
                p: 2, 
                textAlign: 'center',
                bgcolor: activeTab === index ? 'primary.main' : 'background.paper',
                color: activeTab === index ? 'primary.contrastText' : 'inherit',
                cursor: 'pointer',
              }}
              onClick={() => setActiveTab(index)}
            >
              <Typography variant="h5">
                {index === 0 ? users?.length || 0 :
                 index === 1 ? users?.filter(u => u.role === 'admin').length || 0 :
                 index === 2 ? users?.filter(u => u.role === 'teacher').length || 0 :
                 users?.filter(u => u.role === 'parent').length || 0}
              </Typography>
              <Typography variant="body2">{label}</Typography>
            </Paper>
          </Grid>
        ))}
      </Grid>

      <TextField
        fullWidth
        placeholder="Search users by name or email..."
        value={searchQuery}
        onChange={(e) => setSearchQuery(e.target.value)}
        sx={{ mb: 2 }}
      />

      <TableContainer component={Paper} variant="outlined">
        <Table>
          <TableHead>
            <TableRow>
              <TableCell>User</TableCell>
              <TableCell>School</TableCell>
              <TableCell>Role</TableCell>
              <TableCell>Status</TableCell>
              <TableCell>Last Login</TableCell>
              <TableCell align="right">Actions</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {filteredUsers?.map((user) => (
              <TableRow key={user.id} hover>
                <TableCell>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                    <Avatar sx={{ bgcolor: 'primary.main' }}>
                      {user.name.charAt(0).toUpperCase()}
                    </Avatar>
                    <Box>
                      <Typography variant="subtitle2" fontWeight="bold">
                        {user.name}
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        {user.email}
                      </Typography>
                    </Box>
                  </Box>
                </TableCell>
                <TableCell>
                  <Typography variant="body2">{user.schoolName}</Typography>
                </TableCell>
                <TableCell>
                  <Chip
                    size="small"
                    icon={getRoleIcon(user.role)}
                    color={getRoleColor(user.role)}
                    label={user.role.charAt(0).toUpperCase() + user.role.slice(1)}
                  />
                </TableCell>
                <TableCell>
                  <Chip
                    size="small"
                    color={getStatusColor(user.status)}
                    label={user.status}
                  />
                </TableCell>
                <TableCell>
                  <Typography variant="body2" color="text.secondary">
                    {user.lastLoginAt 
                      ? new Date(user.lastLoginAt).toLocaleDateString()
                      : 'Never'}
                  </Typography>
                </TableCell>
                <TableCell align="right">
                  <FormControlLabel
                    control={
                      <Switch
                        size="small"
                        checked={user.status === 'active'}
                        onChange={() => handleStatusToggle(user)}
                      />
                    }
                    label=""
                  />
                  <Tooltip title="More Actions">
                    <IconButton size="small">
                      <MoreVert fontSize="small" />
                    </IconButton>
                  </Tooltip>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>

      {/* Invite User Dialog */}
      <Dialog open={openInviteDialog} onClose={() => setOpenInviteDialog(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Invite New User</DialogTitle>
        <DialogContent>
          <Grid container spacing={2} sx={{ mt: 0.5 }}>
            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField
                fullWidth
                label="First Name"
                value={inviteData.firstName}
                onChange={(e) => setInviteData({ ...inviteData, firstName: e.target.value })}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField
                fullWidth
                label="Last Name"
                value={inviteData.lastName}
                onChange={(e) => setInviteData({ ...inviteData, lastName: e.target.value })}
              />
            </Grid>
            <Grid size={{ xs: 12 }}>
              <TextField
                fullWidth
                label="Email"
                type="email"
                value={inviteData.email}
                onChange={(e) => setInviteData({ ...inviteData, email: e.target.value })}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <FormControl fullWidth>
                <InputLabel>Role</InputLabel>
                <Select
                  value={inviteData.role}
                  label="Role"
                  onChange={(e) => setInviteData({ ...inviteData, role: e.target.value as UserRole })}
                >
                  <MenuItem value="admin">Admin</MenuItem>
                  <MenuItem value="teacher">Teacher</MenuItem>
                  <MenuItem value="parent">Parent</MenuItem>
                </Select>
              </FormControl>
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <FormControl fullWidth>
                <InputLabel>School</InputLabel>
                <Select
                  value={inviteData.schoolId}
                  label="School"
                  onChange={(e) => setInviteData({ ...inviteData, schoolId: e.target.value })}
                >
                  <MenuItem value="">Select School</MenuItem>
                  {/* School options would be populated from useSchools */}
                </Select>
              </FormControl>
            </Grid>
          </Grid>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpenInviteDialog(false)}>Cancel</Button>
          <Button 
            variant="contained" 
            onClick={handleInviteSubmit}
            disabled={!inviteData.email || !inviteData.firstName || !inviteData.lastName}
          >
            Send Invite
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
