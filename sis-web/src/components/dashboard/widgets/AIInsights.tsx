import React from 'react';
import {
  Box,
  Card,
  CardContent,
  CardHeader,
  Typography,
  Button,
  Chip,
  Skeleton,
} from '@mui/material';
import {
  TrendingDown,
  ReportProblem,
  Campaign,
  Psychology,
  ArrowForward,
} from '@mui/icons-material';
import { useNavigate } from 'react-router-dom';
import type { AIInsight } from '../../../types/dashboard';

interface AIInsightsWidgetProps {
  data?: AIInsight[];
  loading?: boolean;
}

const severityConfig: Record<string, { icon: React.ReactNode; color: string; bg: string }> = {
  critical: {
    icon: <TrendingDown />,
    color: '#ef4444',
    bg: 'rgba(239, 68, 68, 0.08)',
  },
  warning: {
    icon: <ReportProblem />,
    color: '#f59e0b',
    bg: 'rgba(245, 158, 11, 0.08)',
  },
  info: {
    icon: <Campaign />,
    color: '#6366f1',
    bg: 'rgba(99, 102, 241, 0.08)',
  },
};

const AIInsightsWidget: React.FC<AIInsightsWidgetProps> = ({ data, loading }) => {
  const navigate = useNavigate();

  if (loading) {
    return (
      <Card sx={{ borderRadius: 3, height: '100%' }}>
        <CardContent>
          <Skeleton variant="text" width="40%" height={28} />
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} variant="rectangular" height={80} sx={{ mt: 1, borderRadius: 2 }} />
          ))}
        </CardContent>
      </Card>
    );
  }

  const insights = data || [];

  return (
    <Card sx={{ borderRadius: 3, height: '100%' }}>
      <CardHeader
        avatar={<Psychology sx={{ color: '#6366f1' }} />}
        title={
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
              AI Insights
            </Typography>
            <Chip
              label="Enterprise"
              size="small"
              sx={{
                fontSize: '0.6rem',
                height: 18,
                background: 'linear-gradient(135deg, #6366f1, #8b5cf6)',
                color: '#fff',
              }}
            />
          </Box>
        }
        subheader="Predictive analytics & recommendations"
        sx={{ pb: 0 }}
      />
      <CardContent sx={{ pt: 1 }}>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
          {insights.map((insight) => {
            const config = severityConfig[insight.severity] || severityConfig.info;
            return (
              <Box
                key={insight.id}
                sx={{
                  p: 2,
                  borderRadius: 2,
                  bgcolor: config.bg,
                  borderLeft: `3px solid ${config.color}`,
                }}
              >
                <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1.5 }}>
                  <Box sx={{ color: config.color, mt: 0.25 }}>
                    {config.icon}
                  </Box>
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Typography variant="body2" sx={{ fontWeight: 600, mb: 0.5 }}>
                      {insight.title}
                    </Typography>
                    <Typography
                      variant="caption"
                      sx={{
                        color: 'text.secondary',
                        display: '-webkit-box',
                        WebkitLineClamp: 2,
                        WebkitBoxOrient: 'vertical',
                        overflow: 'hidden',
                      }}
                    >
                      {insight.description}
                    </Typography>
                    {insight.actionLabel && insight.actionRoute && (
                      <Button
                        size="small"
                        endIcon={<ArrowForward sx={{ fontSize: '0.8rem !important' }} />}
                        onClick={() => navigate(insight.actionRoute!)}
                        sx={{
                          mt: 1,
                          textTransform: 'none',
                          fontSize: '0.7rem',
                          p: 0,
                          minWidth: 0,
                          color: config.color,
                          '&:hover': { bgcolor: 'transparent' },
                        }}
                      >
                        {insight.actionLabel}
                      </Button>
                    )}
                  </Box>
                </Box>
              </Box>
            );
          })}
        </Box>
      </CardContent>
    </Card>
  );
};

export default AIInsightsWidget;
