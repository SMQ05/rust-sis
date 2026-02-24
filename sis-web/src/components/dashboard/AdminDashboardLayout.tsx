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
  Badge,
  TextField,
  InputAdornment,
  Select,
  Chip,
  alpha,
  useTheme,
  useMediaQuery,
  FormControl,
} from '@mui/material';
import type { SelectChangeEvent } from '@mui/material/Select';
import {
  Menu as MenuIcon,
  Dashboard,
  People,
  School,
  MenuBook,
  HowToReg,
  AccountBalance,
  EventAvailable,
  LocalHospital,
  DirectionsBus,
  Assessment,
  Campaign,
  Gavel,
  Settings,
  SwapHoriz,
  Search,
  Notifications,
  Add,
  Logout,
  DarkMode,
  LightMode,
  ChevronLeft,
  ChevronRight,
  Language,
  HelpOutline,
  Tune,
  WifiOff,
  Wifi,
  VisibilityOff,
} from '@mui/icons-material';
import { Outlet, useNavigate, useLocation } from 'react-router-dom';
import { useAuthStore } from '../../stores/authStore';
import { useThemeStore } from '../../stores/themeStore';
import { useDashboardStore } from '../../stores/dashboardStore';
import { useRBAC } from '../../hooks/useRBAC';
import { useSyncStatus } from '../../hooks/useDashboardData';

const SIDEBAR_WIDTH = 280;
const SIDEBAR_COLLAPSED = 72;
const NAVBAR_HEIGHT = 64;

interface NavItem {
  id: string;
  label: string;
  icon: React.ReactNode;
  route: string;
  badge?: number;
  requiredPermission?: string;
  highlighted?: boolean;
  dividerAfter?: boolean;
}

const AdminDashboardLayout: React.FC = () => {
  const theme = useTheme();
  const navigate = useNavigate();
  const location = useLocation();
  const isMobile = useMediaQuery(theme.breakpoints.down('md'));
  const isTablet = useMediaQuery(theme.breakpoints.down('lg'));
  const { user, logout } = useAuthStore();
  const { mode, toggleTheme } = useThemeStore();
  const { sidebarCollapsed, toggleSidebar } = useDashboardStore();
  const { can } = useRBAC();
  const { data: syncStatus } = useSyncStatus();

  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);
  const [notifAnchor, setNotifAnchor] = useState<null | HTMLElement>(null);
  const [quickActionAnchor, setQuickActionAnchor] = useState<null | HTMLElement>(null);
  const [selectedCampus, setSelectedCampus] = useState('all');
  const [searchValue, setSearchValue] = useState('');

  const collapsed = isMobile ? false : sidebarCollapsed;
  const drawerWidth = collapsed ? SIDEBAR_COLLAPSED : SIDEBAR_WIDTH;

  // Navigation items — all routes within /school-overview so they render inside this layout
  const navItems: NavItem[] = [
    { id: 'dashboard', label: 'Dashboard', icon: <Dashboard />, route: '/school-overview' },
    { id: 'students', label: 'Students', icon: <People />, route: '/school-overview/students' },
    { id: 'staff', label: 'Staff & Users', icon: <School />, route: '/school-overview/users' },
    { id: 'academics', label: 'Academics', icon: <MenuBook />, route: '/school-overview/classes', requiredPermission: 'academic.read' },
    { id: 'admissions', label: 'Admissions & Enrollment', icon: <HowToReg />, route: '/school-overview/admissions' },
    { id: 'finance', label: 'Finance Overview', icon: <AccountBalance />, route: '/school-overview/fees', requiredPermission: 'finance.read' },
    { id: 'attendance', label: 'Attendance & Behavior', icon: <EventAvailable />, route: '/school-overview/attendance', requiredPermission: 'attendance.read' },
    { id: 'health', label: 'Health & Wellness', icon: <LocalHospital />, route: '/school-overview/health' },
    { id: 'transport', label: 'Transport & Library', icon: <DirectionsBus />, route: '/school-overview/library' },
    { id: 'reports', label: 'Reports & Analytics', icon: <Assessment />, route: '/school-overview/reports', dividerAfter: true },
    { id: 'communications', label: 'Communications', icon: <Campaign />, route: '/school-overview/announcements' },
    { id: 'approvals', label: 'Approvals & Workflows', icon: <Gavel />, route: '/school-overview/approvals', highlighted: true, badge: 7 },
    { id: 'settings', label: 'Settings & Config', icon: <Settings />, route: '/school-overview/settings' },
    { id: 'specialized', label: 'Specialized Dashboards', icon: <SwapHoriz />, route: '/school-overview/specialized', dividerAfter: true },
  ];

  const getGreeting = (): string => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good morning';
    if (hour < 17) return 'Good afternoon';
    return 'Good evening';
  };

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const isActive = (route: string) => {
    if (route === '/school-overview') return location.pathname === '/school-overview';
    return location.pathname.startsWith(route.split('?')[0]);
  };

  // Sidebar content
  const sidebarContent = (
    <Box
      sx={{
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        pt: `${NAVBAR_HEIGHT}px`,
      }}
    >
      {/* School branding */}
      <Box
        sx={{
          px: collapsed ? 1 : 2,
          py: 1.5,
          display: 'flex',
          alignItems: 'center',
          gap: 1.5,
        }}
      >
        <Avatar
          sx={{
            width: 36,
            height: 36,
            bgcolor: 'primary.main',
            fontWeight: 700,
            fontSize: 14,
          }}
        >
          SA
        </Avatar>
        {!collapsed && (
          <Box sx={{ minWidth: 0, flex: 1 }}>
            <Typography variant="body2" sx={{ fontWeight: 700, lineHeight: 1.2 }} noWrap>
              Springfield Academy
            </Typography>
            <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: '0.6rem' }} noWrap>
              Main Campus
            </Typography>
          </Box>
        )}
      </Box>

      <Divider sx={{ mx: collapsed ? 0.5 : 2, mb: 0.5 }} />

      {/* Navigation */}
      <Box
        sx={{
          flex: 1,
          overflowY: 'auto',
          overflowX: 'hidden',
          px: collapsed ? 0.5 : 1,
          '&::-webkit-scrollbar': { width: 3 },
          '&::-webkit-scrollbar-thumb': { bgcolor: 'divider', borderRadius: 2 },
        }}
      >
        <List disablePadding>
          {navItems.map((item) => {
            // Check permission
            if (item.requiredPermission) {
              const [resource, action] = item.requiredPermission.split('.');
              if (!can(resource, action)) {
                if (user?.role !== 'institute_owner') return null;
              }
            }

            const active = isActive(item.route);

            return (
              <React.Fragment key={item.id}>
                <ListItem disablePadding sx={{ mb: 0.25 }}>
                  <Tooltip title={collapsed ? item.label : ''} placement="right">
                    <ListItemButton
                      selected={active}
                      onClick={() => {
                        navigate(item.route);
                        if (isMobile) setMobileDrawerOpen(false);
                      }}
                      sx={{
                        borderRadius: 2,
                        minHeight: 40,
                        px: collapsed ? 1.5 : 2,
                        justifyContent: collapsed ? 'center' : 'flex-start',
                        bgcolor: active
                          ? alpha(theme.palette.primary.main, 0.12)
                          : 'transparent',
                        color: active ? 'primary.main' : 'text.primary',
                        '&:hover': {
                          bgcolor: active
                            ? alpha(theme.palette.primary.main, 0.16)
                            : 'action.hover',
                        },
                        ...(item.highlighted && !active
                          ? {
                              bgcolor: alpha(theme.palette.warning.main, 0.08),
                              borderLeft: `3px solid`,
                              borderColor: 'warning.main',
                            }
                          : {}),
                      }}
                    >
                      <ListItemIcon
                        sx={{
                          minWidth: collapsed ? 0 : 36,
                          color: active ? 'primary.main' : 'text.secondary',
                          justifyContent: 'center',
                        }}
                      >
                        {item.badge ? (
                          <Badge
                            badgeContent={item.badge}
                            color="error"
                            max={99}
                            sx={{
                              '& .MuiBadge-badge': {
                                fontSize: '0.6rem',
                                minWidth: 16,
                                height: 16,
                              },
                            }}
                          >
                            {item.icon}
                          </Badge>
                        ) : (
                          item.icon
                        )}
                      </ListItemIcon>
                      {!collapsed && (
                        <ListItemText
                          primary={item.label}
                          primaryTypographyProps={{
                            fontSize: '0.8rem',
                            fontWeight: active ? 600 : 400,
                          }}
                        />
                      )}
                    </ListItemButton>
                  </Tooltip>
                </ListItem>
                {item.dividerAfter && <Divider sx={{ my: 0.5, mx: collapsed ? 0.5 : 1 }} />}
              </React.Fragment>
            );
          })}
        </List>
      </Box>

      {/* Collapse toggle (desktop only) */}
      {!isMobile && (
        <Box sx={{ p: 1, textAlign: 'center' }}>
          <IconButton size="small" onClick={toggleSidebar}>
            {collapsed ? <ChevronRight /> : <ChevronLeft />}
          </IconButton>
        </Box>
      )}
    </Box>
  );

  return (
    <Box sx={{ display: 'flex', height: '100vh', overflow: 'hidden' }}>
      {/* ============== Top Navbar ============== */}
      <AppBar
        position="fixed"
        elevation={0}
        sx={{
          height: NAVBAR_HEIGHT,
          bgcolor: 'background.paper',
          color: 'text.primary',
          borderBottom: '1px solid',
          borderColor: 'divider',
          zIndex: theme.zIndex.drawer + 1,
        }}
      >
        <Toolbar sx={{ height: NAVBAR_HEIGHT, gap: 1 }}>
          {/* Left: Logo + Campus Selector */}
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, minWidth: 0 }}>
            {isMobile && (
              <IconButton onClick={() => setMobileDrawerOpen(true)} edge="start">
                <MenuIcon />
              </IconButton>
            )}
            <Avatar sx={{ width: 32, height: 32, bgcolor: 'primary.main', fontSize: 14, fontWeight: 700 }}>
              SA
            </Avatar>
            {!isMobile && (
              <>
                <Typography variant="subtitle1" sx={{ fontWeight: 700, whiteSpace: 'nowrap' }}>
                  Springfield Academy
                </Typography>
                <FormControl size="small" sx={{ minWidth: 120 }}>
                  <Select
                    value={selectedCampus}
                    onChange={(e: SelectChangeEvent) => setSelectedCampus(e.target.value)}
                    variant="outlined"
                    sx={{
                      fontSize: '0.75rem',
                      height: 32,
                      '& .MuiSelect-select': { py: 0.5 },
                    }}
                  >
                    <MenuItem value="all">All Campuses</MenuItem>
                    <MenuItem value="main">Main Campus</MenuItem>
                    <MenuItem value="west">West Campus</MenuItem>
                  </Select>
                </FormControl>
              </>
            )}
          </Box>

          {/* Center: Global Search */}
          <Box sx={{ flex: 1, display: 'flex', justifyContent: 'center', maxWidth: 480, mx: 'auto' }}>
            <TextField
              size="small"
              placeholder='Search students, reports, actions...'
              value={searchValue}
              onChange={(e) => setSearchValue(e.target.value)}
              slotProps={{
                input: {
                  startAdornment: (
                    <InputAdornment position="start">
                      <Search sx={{ fontSize: 18, color: 'text.secondary' }} />
                    </InputAdornment>
                  ),
                },
              }}
              sx={{
                width: '100%',
                '& .MuiOutlinedInput-root': {
                  borderRadius: 3,
                  bgcolor: alpha(theme.palette.text.primary, 0.04),
                  fontSize: '0.8rem',
                  height: 36,
                },
              }}
            />
          </Box>

          {/* Right: Actions */}
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
            <Tooltip title="Notifications">
              <IconButton
                size="small"
                onClick={(e) => setNotifAnchor(e.currentTarget)}
              >
                <Badge badgeContent={3} color="error" max={99}>
                  <Notifications sx={{ fontSize: 20 }} />
                </Badge>
              </IconButton>
            </Tooltip>

            <Tooltip title="Quick Add">
              <IconButton size="small" onClick={(e) => setQuickActionAnchor(e.currentTarget)}>
                <Add sx={{ fontSize: 20 }} />
              </IconButton>
            </Tooltip>

            <Tooltip title={mode === 'dark' ? 'Light mode' : 'Dark mode'}>
              <IconButton size="small" onClick={toggleTheme}>
                {mode === 'dark' ? <LightMode sx={{ fontSize: 18 }} /> : <DarkMode sx={{ fontSize: 18 }} />}
              </IconButton>
            </Tooltip>

            {!isMobile && (
              <>
                <Tooltip title="Language">
                  <IconButton size="small">
                    <Language sx={{ fontSize: 18 }} />
                  </IconButton>
                </Tooltip>
                <Tooltip title="Help">
                  <IconButton size="small">
                    <HelpOutline sx={{ fontSize: 18 }} />
                  </IconButton>
                </Tooltip>
              </>
            )}

            <Divider orientation="vertical" flexItem sx={{ mx: 0.5, height: 28, my: 'auto' }} />

            <Tooltip title="Account">
              <Box
                onClick={(e) => setAnchorEl(e.currentTarget)}
                sx={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 1,
                  cursor: 'pointer',
                  borderRadius: 2,
                  px: 1,
                  py: 0.5,
                  '&:hover': { bgcolor: 'action.hover' },
                }}
              >
                <Avatar sx={{ width: 32, height: 32, bgcolor: 'primary.main', fontSize: 14 }}>
                  {user?.name?.[0] || 'U'}
                </Avatar>
                {!isTablet && (
                  <Box sx={{ minWidth: 0 }}>
                    <Typography variant="caption" sx={{ fontWeight: 600, display: 'block', lineHeight: 1.2 }} noWrap>
                      {user?.name || 'User'}
                    </Typography>
                    <Typography variant="caption" sx={{ fontSize: '0.6rem', color: 'text.secondary' }} noWrap>
                      {user?.role === 'institute_owner' ? 'Institute Owner' : user?.role === 'admin' ? 'Delegated Admin' : user?.role}
                    </Typography>
                  </Box>
                )}
              </Box>
            </Tooltip>
          </Box>
        </Toolbar>
      </AppBar>

      {/* Notification dropdown */}
      <Menu
        anchorEl={notifAnchor}
        open={Boolean(notifAnchor)}
        onClose={() => setNotifAnchor(null)}
        PaperProps={{ sx: { width: 320, maxHeight: 400 } }}
      >
        <Box sx={{ px: 2, py: 1 }}>
          <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>Notifications</Typography>
        </Box>
        <Divider />
        {['New approval request: Fee waiver', 'Attendance below 90% in 7B', 'Parent payment received: $450'].map((msg, i) => (
          <MenuItem key={i} onClick={() => setNotifAnchor(null)}>
            <Typography variant="caption" sx={{ whiteSpace: 'normal' }}>{msg}</Typography>
          </MenuItem>
        ))}
      </Menu>

      {/* Quick Action dropdown */}
      <Menu
        anchorEl={quickActionAnchor}
        open={Boolean(quickActionAnchor)}
        onClose={() => setQuickActionAnchor(null)}
      >
        {[
          { label: 'Add Student', route: '/school-overview/admissions?action=enroll' },
          { label: 'Send Announcement', route: '/school-overview/announcements?action=new' },
          { label: 'Generate Report', route: '/school-overview/reports' },
          { label: 'Create Event', route: '/school-overview/schedule?action=new-event' },
        ].map((action) => (
          <MenuItem
            key={action.label}
            onClick={() => {
              navigate(action.route);
              setQuickActionAnchor(null);
            }}
          >
            <Typography variant="body2">{action.label}</Typography>
          </MenuItem>
        ))}
      </Menu>

      {/* Profile Menu */}
      <Menu anchorEl={anchorEl} open={Boolean(anchorEl)} onClose={() => setAnchorEl(null)}>
        <Box sx={{ px: 2, py: 1 }}>
          <Typography variant="body2" sx={{ fontWeight: 600 }}>{user?.name}</Typography>
          <Typography variant="caption" sx={{ color: 'text.secondary' }}>{user?.email}</Typography>
        </Box>
        <Divider />
        <MenuItem disabled>
          <Typography variant="caption">
            Role: {user?.role === 'institute_owner' ? 'Institute Owner' : user?.role}
          </Typography>
        </MenuItem>
        <Divider />
        <MenuItem onClick={handleLogout}>
          <ListItemIcon><Logout fontSize="small" /></ListItemIcon>
          <ListItemText>Logout</ListItemText>
        </MenuItem>
      </Menu>

      {/* ============== Sidebar ============== */}
      {isMobile ? (
        <Drawer
          variant="temporary"
          open={mobileDrawerOpen}
          onClose={() => setMobileDrawerOpen(false)}
          ModalProps={{ keepMounted: true }}
          PaperProps={{
            sx: {
              width: SIDEBAR_WIDTH,
              bgcolor: 'background.paper',
              borderRight: '1px solid',
              borderColor: 'divider',
            },
          }}
        >
          {sidebarContent}
        </Drawer>
      ) : (
        <Drawer
          variant="permanent"
          PaperProps={{
            sx: {
              width: drawerWidth,
              bgcolor: 'background.paper',
              borderRight: '1px solid',
              borderColor: 'divider',
              transition: 'width 0.2s ease',
              overflowX: 'hidden',
            },
          }}
        >
          {sidebarContent}
        </Drawer>
      )}

      {/* ============== Main Content ============== */}
      <Box
        component="main"
        sx={{
          flexGrow: 1,
          display: 'flex',
          flexDirection: 'column',
          height: '100vh',
          overflow: 'hidden',
          transition: 'width 0.2s ease',
        }}
      >
        {/* Toolbar spacer */}
        <Toolbar sx={{ minHeight: `${NAVBAR_HEIGHT}px !important` }} />

        {/* Content */}
        <Box
          sx={{
            flex: 1,
            overflow: 'auto',
            display: 'flex',
            flexDirection: 'column',
            p: { xs: 1.5, sm: 2, md: 3 },
          }}
        >
          <Outlet />
        </Box>

        {/* ============== Bottom Status Bar ============== */}
        <Box
          sx={{
            height: 28,
            px: 2,
            display: { xs: 'none', md: 'flex' },
            alignItems: 'center',
            justifyContent: 'space-between',
            borderTop: '1px solid',
            borderColor: 'divider',
            bgcolor: 'background.paper',
            flexShrink: 0,
          }}
        >
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
              {syncStatus?.online ? (
                <Wifi sx={{ fontSize: 12, color: 'success.main' }} />
              ) : (
                <WifiOff sx={{ fontSize: 12, color: 'error.main' }} />
              )}
              <Typography variant="caption" sx={{ fontSize: '0.6rem', color: 'text.secondary' }}>
                {syncStatus?.online ? 'Online' : 'Offline'}
              </Typography>
            </Box>
            <Typography variant="caption" sx={{ fontSize: '0.6rem', color: 'text.secondary' }}>
              Last sync: {syncStatus?.lastSync ? `${Math.floor((Date.now() - new Date(syncStatus.lastSync).getTime()) / 1000)}s ago` : '—'}
            </Typography>
          </Box>
          <Typography variant="caption" sx={{ fontSize: '0.6rem', color: 'text.secondary' }}>
            {syncStatus?.uptime ? `${syncStatus.uptime}% uptime` : ''}
          </Typography>
        </Box>
      </Box>
    </Box>
  );
};

export default AdminDashboardLayout;
