import React from 'react';
import {
  Box,
  Card,
  CardContent,
  CardHeader,
  Typography,
  IconButton,
  Skeleton,
  Chip,
} from '@mui/material';
import { OpenInNew, Lock } from '@mui/icons-material';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as RechartsTooltip,
  ResponsiveContainer,
} from 'recharts';
import type { AcademicSnapshot } from '../../../types/dashboard';

interface AcademicPerformanceProps {
  data?: AcademicSnapshot;
  loading?: boolean;
}

const AcademicPerformanceWidget: React.FC<AcademicPerformanceProps> = ({ data, loading }) => {
  if (loading) {
    return (
      <Card sx={{ borderRadius: 3, height: '100%' }}>
        <CardContent>
          <Skeleton variant="text" width="50%" height={28} />
          <Skeleton variant="rectangular" height={180} sx={{ mt: 2, borderRadius: 2 }} />
        </CardContent>
      </Card>
    );
  }

  const subjectData = data?.bySubject || [];

  return (
    <Card sx={{ borderRadius: 3, height: '100%' }}>
      <CardHeader
        title={
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
              Academic Performance
            </Typography>
            <Chip
              icon={<Lock sx={{ fontSize: '0.7rem !important' }} />}
              label="Read-Only"
              size="small"
              variant="outlined"
              color="info"
              sx={{ fontSize: '0.6rem', height: 20 }}
            />
          </Box>
        }
        subheader="School-wide average – no individual drill-down"
        sx={{ pb: 0 }}
      />
      <CardContent sx={{ pt: 1 }}>
        {/* GPA + Mastery */}
        <Box sx={{ display: 'flex', gap: 3, mb: 2 }}>
          <Box>
            <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600 }}>
              School-wide GPA
            </Typography>
            <Typography variant="h5" sx={{ fontWeight: 700 }}>
              {data?.schoolWideGPA?.toFixed(2) || '—'}
            </Typography>
          </Box>
          <Box>
            <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600 }}>
              Mastery Score
            </Typography>
            <Typography variant="h5" sx={{ fontWeight: 700 }}>
              {data?.masteryScore?.toFixed(1) || '—'}%
            </Typography>
          </Box>
        </Box>

        {/* Bar chart by subject */}
        <Box sx={{ height: 180 }}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={subjectData} layout="vertical" margin={{ left: 0, right: 12 }}>
              <CartesianGrid strokeDasharray="3 3" opacity={0.1} horizontal={false} />
              <XAxis type="number" domain={[0, 100]} tick={{ fontSize: 10 }} />
              <YAxis
                dataKey="subject"
                type="category"
                width={80}
                tick={{ fontSize: 10 }}
              />
              <RechartsTooltip
                formatter={(value: number) => `${value}%`}
                contentStyle={{
                  borderRadius: 8,
                  border: 'none',
                  boxShadow: '0 4px 12px rgba(0,0,0,0.15)',
                  fontSize: 12,
                }}
              />
              <Bar
                dataKey="averageScore"
                fill="#6366f1"
                radius={[0, 4, 4, 0]}
                barSize={14}
              />
            </BarChart>
          </ResponsiveContainer>
        </Box>

        {/* Top / Bottom classes */}
        <Box sx={{ display: 'flex', gap: 2, mt: 2 }}>
          <Box sx={{ flex: 1 }}>
            <Typography variant="caption" sx={{ fontWeight: 600, color: 'success.main', display: 'block', mb: 0.5 }}>
              Top 3 Classes
            </Typography>
            {data?.topClasses?.map((c) => (
              <Box key={c.className} sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.25 }}>
                <Typography variant="caption">{c.className}</Typography>
                <Typography variant="caption" sx={{ fontWeight: 600, color: 'success.main' }}>
                  {c.averageScore}%
                </Typography>
              </Box>
            ))}
          </Box>
          <Box sx={{ flex: 1 }}>
            <Typography variant="caption" sx={{ fontWeight: 600, color: 'error.main', display: 'block', mb: 0.5 }}>
              Bottom 3 Classes
            </Typography>
            {data?.bottomClasses?.map((c) => (
              <Box key={c.className} sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.25 }}>
                <Typography variant="caption">{c.className}</Typography>
                <Typography variant="caption" sx={{ fontWeight: 600, color: 'error.main' }}>
                  {c.averageScore}%
                </Typography>
              </Box>
            ))}
          </Box>
        </Box>
      </CardContent>
    </Card>
  );
};

export default AcademicPerformanceWidget;
