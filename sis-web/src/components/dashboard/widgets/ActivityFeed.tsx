import React from 'react';
import {
  Box,
  Card,
  CardContent,
  CardHeader,
  Typography,
  Skeleton,
  Avatar,
  useTheme,
} from '@mui/material';
import {
  CheckCircle,
  Payment,
  PersonAdd,
  Grade,
  ReportProblem,
  Settings,
  Gavel,
} from '@mui/icons-material';
import type { ActivityFeedItem } from '../../../types/dashboard';

interface ActivityFeedWidgetProps {
  data?: ActivityFeedItem[];
  loading?: boolean;
}

const typeConfig: Record<string, { icon: React.ReactNode; color: string }> = {
  attendance: { icon: <CheckCircle sx={{ fontSize: 16 }} />, color: '#22c55e' },
  payment: { icon: <Payment sx={{ fontSize: 16 }} />, color: '#f97316' },
  admission: { icon: <PersonAdd sx={{ fontSize: 16 }} />, color: '#6366f1' },
  grade: { icon: <Grade sx={{ fontSize: 16 }} />, color: '#3b82f6' },
  behavior: { icon: <ReportProblem sx={{ fontSize: 16 }} />, color: '#f59e0b' },
  system: { icon: <Settings sx={{ fontSize: 16 }} />, color: '#64748b' },
  approval: { icon: <Gavel sx={{ fontSize: 16 }} />, color: '#8b5cf6' },
};

const formatTimeAgo = (timestamp: string): string => {
  const seconds = Math.floor((Date.now() - new Date(timestamp).getTime()) / 1000);
  if (seconds < 60) return `${seconds}s ago`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  return 'Yesterday';
};

const ActivityFeedWidget: React.FC<ActivityFeedWidgetProps> = ({ data, loading }) => {
  const theme = useTheme();

  if (loading) {
    return (
      <Card sx={{ borderRadius: 3, height: '100%' }}>
        <CardContent>
          <Skeleton variant="text" width="40%" height={28} />
          {[1, 2, 3, 4, 5].map((i) => (
            <Box key={i} sx={{ display: 'flex', gap: 1, mt: 1 }}>
              <Skeleton variant="circular" width={28} height={28} />
              <Box sx={{ flex: 1 }}>
                <Skeleton variant="text" width="80%" height={18} />
                <Skeleton variant="text" width="40%" height={14} />
              </Box>
            </Box>
          ))}
        </CardContent>
      </Card>
    );
  }

  const items = data?.slice(0, 10) || [];

  return (
    <Card sx={{ borderRadius: 3, height: '100%' }}>
      <CardHeader
        title={
          <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
            Recent Activity
          </Typography>
        }
        subheader="Live feed – last 50 actions"
        sx={{ pb: 0 }}
      />
      <CardContent
        sx={{
          pt: 1,
          maxHeight: 380,
          overflowY: 'auto',
          '&::-webkit-scrollbar': { width: 4 },
          '&::-webkit-scrollbar-thumb': {
            bgcolor: 'divider',
            borderRadius: 2,
          },
        }}
      >
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
          {items.map((item, idx) => {
            const conf = typeConfig[item.type] || typeConfig.system;
            return (
              <Box
                key={item.id}
                sx={{
                  display: 'flex',
                  gap: 1.5,
                  py: 1,
                  borderBottom: idx < items.length - 1 ? '1px solid' : 'none',
                  borderColor: 'divider',
                  cursor: item.route ? 'pointer' : 'default',
                  '&:hover': item.route
                    ? { bgcolor: 'action.hover', borderRadius: 1, mx: -1, px: 1 }
                    : {},
                }}
              >
                <Avatar
                  sx={{
                    width: 28,
                    height: 28,
                    bgcolor: `${conf.color}18`,
                    color: conf.color,
                  }}
                >
                  {conf.icon}
                </Avatar>
                <Box sx={{ flex: 1, minWidth: 0 }}>
                  <Typography
                    variant="caption"
                    sx={{
                      display: 'block',
                      fontWeight: 500,
                      lineHeight: 1.3,
                      wordBreak: 'break-word',
                    }}
                  >
                    {item.message}
                  </Typography>
                  <Typography variant="caption" sx={{ color: 'text.disabled', fontSize: '0.65rem' }}>
                    {formatTimeAgo(item.timestamp)} • {item.actor}
                  </Typography>
                </Box>
              </Box>
            );
          })}
        </Box>
      </CardContent>
    </Card>
  );
};

export default ActivityFeedWidget;
