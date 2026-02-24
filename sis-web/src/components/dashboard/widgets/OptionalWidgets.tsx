import React from 'react';
import {
  Box,
  Card,
  CardContent,
  CardHeader,
  Typography,
  Skeleton,
} from '@mui/material';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as RechartsTooltip,
  ResponsiveContainer,
  AreaChart,
  Area,
  LineChart,
  Line,
  Legend,
} from 'recharts';
import type { EnrollmentFunnelData, BehaviorTrendPoint } from '../../../types/dashboard';

// ======================================
// Enrollment Funnel Widget
// ======================================
export const EnrollmentFunnelWidget: React.FC<{
  data?: EnrollmentFunnelData[];
  loading?: boolean;
}> = ({ data, loading }) => {
  if (loading) {
    return (
      <Card sx={{ borderRadius: 3, height: '100%' }}>
        <CardContent>
          <Skeleton variant="text" width="40%" height={28} />
          <Skeleton variant="rectangular" height={200} sx={{ mt: 2, borderRadius: 2 }} />
        </CardContent>
      </Card>
    );
  }

  return (
    <Card sx={{ borderRadius: 3, height: '100%' }}>
      <CardHeader
        title={<Typography variant="subtitle1" sx={{ fontWeight: 700 }}>Enrollment Funnel</Typography>}
        subheader="Last 90 days – inquiry to enrollment"
        sx={{ pb: 0 }}
      />
      <CardContent sx={{ pt: 1 }}>
        <Box sx={{ height: 220 }}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data || []} layout="vertical" margin={{ left: 10, right: 20 }}>
              <CartesianGrid strokeDasharray="3 3" opacity={0.1} horizontal={false} />
              <XAxis type="number" tick={{ fontSize: 10 }} />
              <YAxis dataKey="stage" type="category" width={80} tick={{ fontSize: 11 }} />
              <RechartsTooltip
                contentStyle={{ borderRadius: 8, border: 'none', boxShadow: '0 4px 12px rgba(0,0,0,0.15)', fontSize: 12 }}
              />
              <Bar dataKey="count" radius={[0, 6, 6, 0]} barSize={20}>
                {(data || []).map((entry, index) => (
                  <rect key={index} fill={entry.color} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </Box>
        {data && data.length >= 2 && (
          <Typography variant="caption" sx={{ color: 'text.secondary', mt: 1, display: 'block' }}>
            Conversion: {((data[data.length - 1].count / data[0].count) * 100).toFixed(1)}% end-to-end
          </Typography>
        )}
      </CardContent>
    </Card>
  );
};

// ======================================
// Behavior Trends Widget
// ======================================
export const BehaviorTrendsWidget: React.FC<{
  data?: BehaviorTrendPoint[];
  loading?: boolean;
}> = ({ data, loading }) => {
  if (loading) {
    return (
      <Card sx={{ borderRadius: 3, height: '100%' }}>
        <CardContent>
          <Skeleton variant="text" width="40%" height={28} />
          <Skeleton variant="rectangular" height={200} sx={{ mt: 2, borderRadius: 2 }} />
        </CardContent>
      </Card>
    );
  }

  return (
    <Card sx={{ borderRadius: 3, height: '100%' }}>
      <CardHeader
        title={<Typography variant="subtitle1" sx={{ fontWeight: 700 }}>Behavior Trends</Typography>}
        subheader="Weekly positive vs negative incidents"
        sx={{ pb: 0 }}
      />
      <CardContent sx={{ pt: 1 }}>
        <Box sx={{ height: 220 }}>
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data || []}>
              <defs>
                <linearGradient id="positiveGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#22c55e" stopOpacity={0.3} />
                  <stop offset="100%" stopColor="#22c55e" stopOpacity={0} />
                </linearGradient>
                <linearGradient id="negativeGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#ef4444" stopOpacity={0.3} />
                  <stop offset="100%" stopColor="#ef4444" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" opacity={0.1} />
              <XAxis dataKey="week" tick={{ fontSize: 10 }} />
              <YAxis tick={{ fontSize: 10 }} />
              <RechartsTooltip
                contentStyle={{ borderRadius: 8, border: 'none', boxShadow: '0 4px 12px rgba(0,0,0,0.15)', fontSize: 12 }}
              />
              <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 11 }} />
              <Area
                type="monotone"
                dataKey="positiveCount"
                name="Positive"
                stroke="#22c55e"
                fill="url(#positiveGrad)"
                strokeWidth={2}
              />
              <Area
                type="monotone"
                dataKey="negativeCount"
                name="Negative"
                stroke="#ef4444"
                fill="url(#negativeGrad)"
                strokeWidth={2}
              />
            </AreaChart>
          </ResponsiveContainer>
        </Box>
      </CardContent>
    </Card>
  );
};

// ======================================
// Transport Alerts Widget (placeholder)
// ======================================
export const TransportAlertsWidget: React.FC<{ loading?: boolean }> = ({ loading }) => {
  if (loading) {
    return (
      <Card sx={{ borderRadius: 3, height: '100%' }}>
        <CardContent>
          <Skeleton variant="text" width="40%" height={28} />
          <Skeleton variant="rectangular" height={100} sx={{ mt: 2 }} />
        </CardContent>
      </Card>
    );
  }

  return (
    <Card sx={{ borderRadius: 3, height: '100%' }}>
      <CardHeader
        title={<Typography variant="subtitle1" sx={{ fontWeight: 700 }}>Transport Alerts</Typography>}
        subheader="Active route delays & issues"
        sx={{ pb: 0 }}
      />
      <CardContent sx={{ pt: 1 }}>
        <Box sx={{ textAlign: 'center', py: 4 }}>
          <Typography variant="h4" sx={{ mb: 1 }}>🚌</Typography>
          <Typography variant="body2" color="success.main">
            All routes on time
          </Typography>
          <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block', mt: 0.5 }}>
            12 buses active • 0 delays
          </Typography>
        </Box>
      </CardContent>
    </Card>
  );
};

// ======================================
// Library Summary Widget (placeholder)
// ======================================
export const LibrarySummaryWidget: React.FC<{ loading?: boolean }> = ({ loading }) => {
  if (loading) {
    return (
      <Card sx={{ borderRadius: 3, height: '100%' }}>
        <CardContent>
          <Skeleton variant="text" width="40%" height={28} />
          <Skeleton variant="rectangular" height={100} sx={{ mt: 2 }} />
        </CardContent>
      </Card>
    );
  }

  return (
    <Card sx={{ borderRadius: 3, height: '100%' }}>
      <CardHeader
        title={<Typography variant="subtitle1" sx={{ fontWeight: 700 }}>Library Circulation</Typography>}
        subheader="Current month overview"
        sx={{ pb: 0 }}
      />
      <CardContent sx={{ pt: 1 }}>
        <Box sx={{ display: 'flex', gap: 2, justifyContent: 'center' }}>
          {[
            { label: 'Checked Out', value: 342, color: '#6366f1' },
            { label: 'Returned', value: 285, color: '#22c55e' },
            { label: 'Overdue', value: 18, color: '#ef4444' },
          ].map((s) => (
            <Box key={s.label} sx={{ textAlign: 'center' }}>
              <Typography variant="h5" sx={{ fontWeight: 700, color: s.color }}>
                {s.value}
              </Typography>
              <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                {s.label}
              </Typography>
            </Box>
          ))}
        </Box>
      </CardContent>
    </Card>
  );
};

// ======================================
// Cafeteria Overview Widget (placeholder)
// ======================================
export const CafeteriaOverviewWidget: React.FC<{ loading?: boolean }> = ({ loading }) => {
  if (loading) {
    return (
      <Card sx={{ borderRadius: 3, height: '100%' }}>
        <CardContent>
          <Skeleton variant="text" width="40%" height={28} />
          <Skeleton variant="rectangular" height={100} sx={{ mt: 2 }} />
        </CardContent>
      </Card>
    );
  }

  return (
    <Card sx={{ borderRadius: 3, height: '100%' }}>
      <CardHeader
        title={<Typography variant="subtitle1" sx={{ fontWeight: 700 }}>Cafeteria Overview</Typography>}
        subheader="Meal balance summary"
        sx={{ pb: 0 }}
      />
      <CardContent sx={{ pt: 1 }}>
        <Box sx={{ display: 'flex', gap: 2, justifyContent: 'center' }}>
          {[
            { label: 'Meals Today', value: 892, color: '#22c55e' },
            { label: 'Low Balance', value: 24, color: '#f59e0b' },
            { label: 'Allergies', value: 47, color: '#ef4444' },
          ].map((s) => (
            <Box key={s.label} sx={{ textAlign: 'center' }}>
              <Typography variant="h5" sx={{ fontWeight: 700, color: s.color }}>
                {s.value}
              </Typography>
              <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                {s.label}
              </Typography>
            </Box>
          ))}
        </Box>
      </CardContent>
    </Card>
  );
};
