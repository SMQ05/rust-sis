import React from 'react';
import {
  Box,
  Card,
  CardContent,
  CardHeader,
  Typography,
  Button,
  useTheme,
} from '@mui/material';
import {
  PersonAdd,
  Campaign,
  Assessment,
  EventNote,
  People,
  NotificationsActive,
  SwapHoriz,
  CheckCircle,
} from '@mui/icons-material';
import { useNavigate } from 'react-router-dom';

interface QuickAction {
  label: string;
  icon: React.ReactNode;
  color: string;
  route?: string;
  onClick?: () => void;
}

interface QuickActionsWidgetProps {
  onApproveAll?: () => void;
}

const QuickActionsWidget: React.FC<QuickActionsWidgetProps> = ({ onApproveAll }) => {
  const navigate = useNavigate();
  const theme = useTheme();

  const actions: QuickAction[] = [
    {
      label: 'Add New Student',
      icon: <PersonAdd />,
      color: '#6366f1',
      route: '/school-overview/admissions?action=enroll',
    },
    {
      label: 'Send Announcement',
      icon: <Campaign />,
      color: '#22c55e',
      route: '/school-overview/announcements?action=new',
    },
    {
      label: 'Generate Report',
      icon: <Assessment />,
      color: '#3b82f6',
      route: '/school-overview/reports',
    },
    {
      label: 'Create Event',
      icon: <EventNote />,
      color: '#f97316',
      route: '/school-overview/schedule?action=new-event',
    },
    {
      label: 'View Students',
      icon: <People />,
      color: '#8b5cf6',
      route: '/school-overview/users?role=student',
    },
    {
      label: 'Notification Config',
      icon: <NotificationsActive />,
      color: '#ec4899',
      route: '/school-overview/settings?tab=notifications',
    },
    {
      label: 'Registrar View',
      icon: <SwapHoriz />,
      color: '#14b8a6',
      route: '/specialized/registrar',
    },
    {
      label: 'Approve All',
      icon: <CheckCircle />,
      color: '#22c55e',
      onClick: onApproveAll,
    },
  ];

  return (
    <Card sx={{ borderRadius: 3, height: '100%' }}>
      <CardHeader
        title={
          <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
            Quick Actions
          </Typography>
        }
        sx={{ pb: 0 }}
      />
      <CardContent sx={{ pt: 1 }}>
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(100px, 1fr))',
            gap: 1.5,
          }}
        >
          {actions.map((action) => (
            <Button
              key={action.label}
              onClick={() => {
                if (action.onClick) action.onClick();
                else if (action.route) navigate(action.route);
              }}
              sx={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: 0.75,
                p: 1.5,
                minHeight: 80,
                borderRadius: 2,
                border: '1px solid',
                borderColor: 'divider',
                textTransform: 'none',
                color: 'text.primary',
                bgcolor: 'transparent',
                transition: 'all 0.2s',
                '&:hover': {
                  bgcolor: `${action.color}0D`,
                  borderColor: action.color,
                  transform: 'translateY(-1px)',
                  boxShadow: `0 4px 12px ${action.color}20`,
                },
              }}
            >
              <Box
                sx={{
                  width: 36,
                  height: 36,
                  borderRadius: 1.5,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  bgcolor: `${action.color}14`,
                  color: action.color,
                  '& .MuiSvgIcon-root': { fontSize: 20 },
                }}
              >
                {action.icon}
              </Box>
              <Typography
                variant="caption"
                sx={{
                  fontWeight: 600,
                  lineHeight: 1.2,
                  textAlign: 'center',
                  fontSize: '0.65rem',
                }}
              >
                {action.label}
              </Typography>
            </Button>
          ))}
        </Box>
      </CardContent>
    </Card>
  );
};

export default QuickActionsWidget;
