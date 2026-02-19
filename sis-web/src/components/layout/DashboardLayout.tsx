import React, { useState } from 'react';
import {
  Box,
  AppBar,
  Toolbar,
  Typography,
  Drawer,
  List,
  ListItem,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  IconButton,
  Avatar,
  Menu,
  MenuItem,
  Divider,
  Tooltip,
} from '@mui/material';
import {
  Menu as MenuIcon,
  Dashboard,
  School,
  People,
  Class,
  Schedule,
  Announcement,
  Assessment,
  Settings,
  Logout,
  LibraryBooks,
  MeetingRoom,
  Payment,
  ChildCare,
  Assignment,
  Grade,
  EventNote,
  CheckCircle,
} from '@mui/icons-material';
import { Outlet, useNavigate, useLocation } from 'react-router-dom';
import { useAuthStore } from '../../stores/authStore';

const DRAWER_WIDTH = 240;

export default function DashboardLayout() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);
  const { user, logout } = useAuthStore();
  const navigate = useNavigate();
  const location = useLocation();

  const handleDrawerToggle = () => {
    setMobileOpen(!mobileOpen);
  };

  const handleProfileMenuOpen = (event: React.MouseEvent<HTMLElement>) => {
    setAnchorEl(event.currentTarget);
  };

  const handleProfileMenuClose = () => {
    setAnchorEl(null);
  };

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const getMenuItems = () => {
    const role = user?.role;
    
    const common = [
      { text: 'Dashboard', icon: <Dashboard />, path: '/dashboard' },
    ];

    switch (role) {
      case 'institute_owner':
        return [
          ...common,
          { text: 'Schools', icon: <School />, path: '/institute/schools' },
          { text: 'Users', icon: <People />, path: '/institute/users' },
          { text: 'Approvals', icon: <CheckCircle />, path: '/institute/approvals' },
          { text: 'Subscription', icon: <Payment />, path: '/institute/subscription' },
          { text: 'Features', icon: <Settings />, path: '/institute/features' },
          { text: 'Analytics', icon: <Assessment />, path: '/institute/analytics' },
        ];
      case 'admin':
        return [
          ...common,
          { text: 'Users', icon: <People />, path: '/admin/users' },
          { text: 'Classes', icon: <Class />, path: '/admin/classes' },
          { text: 'Schedule', icon: <Schedule />, path: '/admin/schedule' },
          { text: 'Announcements', icon: <Announcement />, path: '/admin/announcements' },
          { text: 'Reports', icon: <Assessment />, path: '/admin/reports' },
          { text: 'Settings', icon: <Settings />, path: '/admin/settings' },
        ];
      case 'teacher':
        return [
          ...common,
          { text: 'My Classes', icon: <Class />, path: '/teacher' },
          { text: 'Library', icon: <LibraryBooks />, path: '/library' },
          { text: 'Resources', icon: <MeetingRoom />, path: '/resources' },
        ];
      case 'student':
        return [
          ...common,
          { text: 'Assignments', icon: <Assignment />, path: '/student/assignments' },
          { text: 'Grades', icon: <Grade />, path: '/student/grades' },
          { text: 'Schedule', icon: <EventNote />, path: '/student/schedule' },
          { text: 'Attendance', icon: <CheckCircle />, path: '/student/attendance' },
          { text: 'Library', icon: <LibraryBooks />, path: '/library' },
          { text: 'Resources', icon: <MeetingRoom />, path: '/resources' },
        ];
      case 'parent':
        return [
          ...common,
          { text: 'Children', icon: <ChildCare />, path: '/parent/dashboard' },
          { text: 'Fees', icon: <Payment />, path: '/parent/fees' },
          { text: 'Attendance', icon: <CheckCircle />, path: '/parent/attendance' },
          { text: 'Messages', icon: <Announcement />, path: '/parent/messages' },
        ];
      default:
        return common;
    }
  };

  const menuItems = getMenuItems();

  const drawer = (
    <Box>
      <Toolbar>
        <Typography variant="h6" noWrap component="div">
          SIS Portal
        </Typography>
      </Toolbar>
      <Divider />
      <List>
        {menuItems.map((item) => (
          <ListItem key={item.path} disablePadding>
            <ListItemButton
              selected={location.pathname.startsWith(item.path)}
              onClick={() => {
                navigate(item.path);
                setMobileOpen(false);
              }}
            >
              <ListItemIcon>{item.icon}</ListItemIcon>
              <ListItemText primary={item.text} />
            </ListItemButton>
          </ListItem>
        ))}
      </List>
    </Box>
  );

  return (
    <Box sx={{ display: 'flex' }}>
      <AppBar
        position="fixed"
        sx={{
          width: { sm: `calc(100% - ${DRAWER_WIDTH}px)` },
          ml: { sm: `${DRAWER_WIDTH}px` },
        }}
      >
        <Toolbar>
          <IconButton
            color="inherit"
            edge="start"
            onClick={handleDrawerToggle}
            sx={{ mr: 2, display: { sm: 'none' } }}
          >
            <MenuIcon />
          </IconButton>
          <Typography variant="h6" noWrap component="div" sx={{ flexGrow: 1 }}>
            {menuItems.find((i) => location.pathname.startsWith(i.path))?.text || 'Dashboard'}
          </Typography>
          <Typography variant="body2" sx={{ mr: 2 }}>
            {user?.name || user?.email}
          </Typography>
          <Tooltip title="Account settings">
            <IconButton onClick={handleProfileMenuOpen} color="inherit">
              <Avatar sx={{ width: 32, height: 32 }}>
                {user?.name?.[0] || user?.email?.[0] || 'U'}
              </Avatar>
            </IconButton>
          </Tooltip>
        </Toolbar>
      </AppBar>

      <Menu
        anchorEl={anchorEl}
        open={Boolean(anchorEl)}
        onClose={handleProfileMenuClose}
      >
        <MenuItem disabled>
          <Typography variant="body2">Role: {user?.role}</Typography>
        </MenuItem>
        <Divider />
        <MenuItem onClick={handleLogout}>
          <ListItemIcon>
            <Logout fontSize="small" />
          </ListItemIcon>
          Logout
        </MenuItem>
      </Menu>

      <Box
        component="nav"
        sx={{ width: { sm: DRAWER_WIDTH }, flexShrink: { sm: 0 } }}
      >
        <Drawer
          variant="temporary"
          open={mobileOpen}
          onClose={handleDrawerToggle}
          ModalProps={{ keepMounted: true }}
          sx={{
            display: { xs: 'block', sm: 'none' },
            '& .MuiDrawer-paper': { boxSizing: 'border-box', width: DRAWER_WIDTH },
          }}
        >
          {drawer}
        </Drawer>
        <Drawer
          variant="permanent"
          sx={{
            display: { xs: 'none', sm: 'block' },
            '& .MuiDrawer-paper': { boxSizing: 'border-box', width: DRAWER_WIDTH },
          }}
          open
        >
          {drawer}
        </Drawer>
      </Box>

      <Box
        component="main"
        sx={{
          flexGrow: 1,
          p: 3,
          width: { sm: `calc(100% - ${DRAWER_WIDTH}px)` },
          mt: 8,
        }}
      >
        <Outlet />
      </Box>
    </Box>
  );
}
