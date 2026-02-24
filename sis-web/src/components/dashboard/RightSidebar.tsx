import React from 'react';
import {
  Box,
  Typography,
  Divider,
  Avatar,
  Skeleton,
  IconButton,
  Chip,
  useTheme,
} from '@mui/material';
import {
  Event,
  Groups,
  AccessTime,
  Flag,
  NotificationsActive,
  ChevronRight,
  Close,
} from '@mui/icons-material';
import type { AgendaItem, ActivityFeedItem } from '../../types/dashboard';

const agendaTypeConfig: Record<string, { icon: React.ReactNode; color: string }> = {
  meeting: { icon: <Groups sx={{ fontSize: 16 }} />, color: '#6366f1' },
  event: { icon: <Event sx={{ fontSize: 16 }} />, color: '#22c55e' },
  deadline: { icon: <Flag sx={{ fontSize: 16 }} />, color: '#ef4444' },
  reminder: { icon: <NotificationsActive sx={{ fontSize: 16 }} />, color: '#f59e0b' },
};

const formatTimeAgo = (timestamp: string): string => {
  const seconds = Math.floor((Date.now() - new Date(timestamp).getTime()) / 1000);
  if (seconds < 60) return 'just now';
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  return 'yesterday';
};

interface RightSidebarProps {
  agenda?: AgendaItem[];
  activityFeed?: ActivityFeedItem[];
  agendaLoading?: boolean;
  feedLoading?: boolean;
  onClose?: () => void;
}

const RightSidebar: React.FC<RightSidebarProps> = ({
  agenda,
  activityFeed,
  agendaLoading,
  feedLoading,
  onClose,
}) => {
  const theme = useTheme();

  return (
    <Box
      sx={{
        width: 320,
        height: '100%',
        borderLeft: '1px solid',
        borderColor: 'divider',
        display: 'flex',
        flexDirection: 'column',
        bgcolor: 'background.paper',
        overflow: 'hidden',
      }}
    >
      {/* Today's Agenda */}
      <Box sx={{ p: 2, pb: 1 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <Typography variant="subtitle2" sx={{ fontWeight: 700, display: 'flex', alignItems: 'center', gap: 0.5 }}>
            <AccessTime sx={{ fontSize: 16, color: 'primary.main' }} />
            Today's Agenda
          </Typography>
          {onClose && (
            <IconButton size="small" onClick={onClose}>
              <Close sx={{ fontSize: 16 }} />
            </IconButton>
          )}
        </Box>
      </Box>

      <Box
        sx={{
          flex: '0 0 auto',
          maxHeight: 280,
          overflowY: 'auto',
          px: 2,
          '&::-webkit-scrollbar': { width: 3 },
          '&::-webkit-scrollbar-thumb': { bgcolor: 'divider', borderRadius: 2 },
        }}
      >
        {agendaLoading ? (
          [1, 2, 3, 4].map((i) => (
            <Box key={i} sx={{ display: 'flex', gap: 1, mb: 1 }}>
              <Skeleton variant="circular" width={24} height={24} />
              <Box sx={{ flex: 1 }}>
                <Skeleton variant="text" width="80%" height={16} />
                <Skeleton variant="text" width="50%" height={14} />
              </Box>
            </Box>
          ))
        ) : (
          <Box sx={{ display: 'flex', flexDirection: 'column' }}>
            {(agenda || []).map((item, idx) => {
              const conf = agendaTypeConfig[item.type] || agendaTypeConfig.event;
              return (
                <Box
                  key={item.id}
                  sx={{
                    display: 'flex',
                    gap: 1.5,
                    py: 1,
                    borderBottom: idx < (agenda?.length || 0) - 1 ? '1px solid' : 'none',
                    borderColor: 'divider',
                    cursor: 'pointer',
                    '&:hover': { bgcolor: 'action.hover', borderRadius: 1, mx: -1, px: 1 },
                  }}
                >
                  {/* Timeline dot */}
                  <Box
                    sx={{
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      pt: 0.25,
                    }}
                  >
                    <Avatar
                      sx={{
                        width: 24,
                        height: 24,
                        bgcolor: `${conf.color}18`,
                        color: conf.color,
                      }}
                    >
                      {conf.icon}
                    </Avatar>
                    {idx < (agenda?.length || 0) - 1 && (
                      <Box
                        sx={{
                          width: 1,
                          flex: 1,
                          bgcolor: 'divider',
                          mt: 0.5,
                          minHeight: 12,
                        }}
                      />
                    )}
                  </Box>
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Typography
                      variant="caption"
                      sx={{
                        fontWeight: 600,
                        display: 'block',
                        lineHeight: 1.3,
                      }}
                    >
                      {item.title}
                    </Typography>
                    <Box sx={{ display: 'flex', gap: 0.5, alignItems: 'center', mt: 0.25 }}>
                      <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: '0.6rem' }}>
                        {item.time}
                      </Typography>
                      {item.location && (
                        <Typography variant="caption" sx={{ color: 'text.disabled', fontSize: '0.6rem' }}>
                          • {item.location}
                        </Typography>
                      )}
                    </Box>
                  </Box>
                </Box>
              );
            })}
          </Box>
        )}
      </Box>

      <Divider sx={{ my: 1 }} />

      {/* Live Activity Feed */}
      <Box sx={{ px: 2, pb: 1 }}>
        <Typography variant="subtitle2" sx={{ fontWeight: 700, display: 'flex', alignItems: 'center', gap: 0.5 }}>
          <Box
            sx={{
              width: 6,
              height: 6,
              borderRadius: '50%',
              bgcolor: '#22c55e',
              animation: 'pulse 2s infinite',
              '@keyframes pulse': {
                '0%, 100%': { opacity: 1 },
                '50%': { opacity: 0.4 },
              },
            }}
          />
          Live Activity
        </Typography>
      </Box>

      <Box
        sx={{
          flex: 1,
          overflowY: 'auto',
          px: 2,
          pb: 2,
          '&::-webkit-scrollbar': { width: 3 },
          '&::-webkit-scrollbar-thumb': { bgcolor: 'divider', borderRadius: 2 },
        }}
      >
        {feedLoading ? (
          [1, 2, 3, 4, 5].map((i) => (
            <Box key={i} sx={{ display: 'flex', gap: 1, mb: 1.5 }}>
              <Skeleton variant="circular" width={20} height={20} />
              <Box sx={{ flex: 1 }}>
                <Skeleton variant="text" width="90%" height={14} />
                <Skeleton variant="text" width="40%" height={12} />
              </Box>
            </Box>
          ))
        ) : (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
            {(activityFeed || []).slice(0, 15).map((item) => (
              <Box
                key={item.id}
                sx={{
                  display: 'flex',
                  gap: 1,
                  py: 0.75,
                  cursor: item.route ? 'pointer' : 'default',
                  '&:hover': { bgcolor: 'action.hover', borderRadius: 1, mx: -0.5, px: 0.5 },
                }}
              >
                <Box
                  sx={{
                    width: 4,
                    borderRadius: 2,
                    bgcolor:
                      item.type === 'attendance'
                        ? '#22c55e'
                        : item.type === 'payment'
                          ? '#f97316'
                          : item.type === 'behavior'
                            ? '#f59e0b'
                            : '#64748b',
                    flexShrink: 0,
                  }}
                />
                <Box sx={{ flex: 1, minWidth: 0 }}>
                  <Typography
                    variant="caption"
                    sx={{
                      display: 'block',
                      fontSize: '0.65rem',
                      lineHeight: 1.3,
                      wordBreak: 'break-word',
                    }}
                  >
                    {item.message}
                  </Typography>
                  <Typography variant="caption" sx={{ color: 'text.disabled', fontSize: '0.55rem' }}>
                    {formatTimeAgo(item.timestamp)}
                  </Typography>
                </Box>
              </Box>
            ))}
          </Box>
        )}
      </Box>
    </Box>
  );
};

export default RightSidebar;
