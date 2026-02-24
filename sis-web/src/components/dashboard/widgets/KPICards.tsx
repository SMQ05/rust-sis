import React from 'react';
import {
  Box,
  Card,
  CardContent,
  Typography,
  Skeleton,
  Tooltip,
  CircularProgress,
} from '@mui/material';
import {
  People as PeopleIcon,
  EventAvailable as AttendanceIcon,
  AccountBalance as FeeIcon,
  Warning as WarningIcon,
  TrendingUp,
} from '@mui/icons-material';
import { AreaChart, Area, ResponsiveContainer } from 'recharts';
import type { KPIData } from '../../../types/dashboard';

// ======================================
// Shared KPI Card Shell
// ======================================
interface KPICardProps {
  title: string;
  value: string;
  subtitle?: string;
  icon: React.ReactNode;
  iconBg: string;
  iconColor: string;
  loading?: boolean;
  onClick?: () => void;
  children?: React.ReactNode;
}

const KPICard: React.FC<KPICardProps> = ({
  title,
  value,
  subtitle,
  icon,
  iconBg,
  iconColor,
  loading,
  onClick,
  children,
}) => {
  if (loading) {
    return (
      <Card
        sx={{
          height: '100%',
          cursor: 'default',
          borderRadius: 3,
          transition: 'all 0.2s',
        }}
      >
        <CardContent sx={{ p: 2.5, '&:last-child': { pb: 2.5 } }}>
          <Skeleton variant="text" width="60%" height={20} />
          <Skeleton variant="text" width="40%" height={40} sx={{ mt: 1 }} />
          <Skeleton variant="rectangular" height={40} sx={{ mt: 1, borderRadius: 1 }} />
        </CardContent>
      </Card>
    );
  }

  return (
    <Card
      onClick={onClick}
      sx={{
        height: '100%',
        cursor: onClick ? 'pointer' : 'default',
        borderRadius: 3,
        transition: 'all 0.2s ease',
        '&:hover': onClick
          ? {
              transform: 'translateY(-2px)',
              boxShadow: (theme) => theme.shadows[8],
            }
          : {},
      }}
    >
      <CardContent sx={{ p: 2.5, '&:last-child': { pb: 2.5 } }}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Typography
              variant="caption"
              sx={{
                color: 'text.secondary',
                fontWeight: 600,
                textTransform: 'uppercase',
                letterSpacing: '0.5px',
                fontSize: '0.7rem',
              }}
            >
              {title}
            </Typography>
            <Typography
              variant="h4"
              sx={{
                fontWeight: 700,
                mt: 0.5,
                lineHeight: 1.2,
                fontSize: { xs: '1.5rem', md: '1.8rem' },
              }}
            >
              {value}
            </Typography>
            {subtitle && (
              <Typography variant="caption" sx={{ color: 'text.secondary', mt: 0.5, display: 'block' }}>
                {subtitle}
              </Typography>
            )}
          </Box>
          <Box
            sx={{
              width: 48,
              height: 48,
              borderRadius: 2,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              bgcolor: iconBg,
              color: iconColor,
              flexShrink: 0,
            }}
          >
            {icon}
          </Box>
        </Box>
        {children && <Box sx={{ mt: 1.5 }}>{children}</Box>}
      </CardContent>
    </Card>
  );
};

// ======================================
// 1. Total Students KPI
// ======================================
export const KPITotalStudents: React.FC<{
  data?: KPIData;
  loading?: boolean;
  onClick?: () => void;
}> = ({ data, loading, onClick }) => {
  const sparkData = (data?.studentSparkline || []).map((v, i) => ({ idx: i, value: v }));

  return (
    <KPICard
      title="Total Students"
      value={data?.totalStudents?.toLocaleString() || '—'}
      subtitle={
        data
          ? `+${data.studentChangeThisMonth} this month`
          : undefined
      }
      icon={<PeopleIcon />}
      iconBg="rgba(99, 102, 241, 0.12)"
      iconColor="#6366f1"
      loading={loading}
      onClick={onClick}
    >
      {sparkData.length > 0 && (
        <Box sx={{ height: 36, width: '100%' }}>
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={sparkData}>
              <defs>
                <linearGradient id="sparkGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#6366f1" stopOpacity={0.3} />
                  <stop offset="100%" stopColor="#6366f1" stopOpacity={0} />
                </linearGradient>
              </defs>
              <Area
                type="monotone"
                dataKey="value"
                stroke="#6366f1"
                strokeWidth={2}
                fill="url(#sparkGrad)"
                dot={false}
                isAnimationActive={false}
              />
            </AreaChart>
          </ResponsiveContainer>
        </Box>
      )}
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, mt: 0.5 }}>
        <TrendingUp sx={{ fontSize: 14, color: 'success.main' }} />
        <Typography variant="caption" sx={{ color: 'success.main', fontWeight: 600 }}>
          +{data?.studentChangeThisMonth || 0} enrolled
        </Typography>
      </Box>
    </KPICard>
  );
};

// ======================================
// 2. Today's Attendance KPI (Live Circular)
// ======================================
export const KPIAttendance: React.FC<{
  data?: KPIData;
  loading?: boolean;
  onClick?: () => void;
}> = ({ data, loading, onClick }) => {
  const pct = data?.todayAttendancePercent || 0;

  return (
    <KPICard
      title="Today's Attendance"
      value={`${pct}%`}
      icon={<AttendanceIcon />}
      iconBg="rgba(34, 197, 94, 0.12)"
      iconColor="#22c55e"
      loading={loading}
      onClick={onClick}
    >
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
        <Box sx={{ position: 'relative', display: 'inline-flex' }}>
          <CircularProgress
            variant="determinate"
            value={pct}
            size={52}
            thickness={5}
            sx={{
              color: pct >= 95 ? '#22c55e' : pct >= 90 ? '#f59e0b' : '#ef4444',
              '& .MuiCircularProgress-circle': {
                strokeLinecap: 'round',
              },
            }}
          />
          <CircularProgress
            variant="determinate"
            value={100}
            size={52}
            thickness={5}
            sx={{
              color: 'action.hover',
              position: 'absolute',
              left: 0,
              zIndex: -1,
            }}
          />
          <Box
            sx={{
              position: 'absolute',
              inset: 0,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Typography variant="caption" sx={{ fontWeight: 700, fontSize: '0.65rem' }}>
              {pct}%
            </Typography>
          </Box>
        </Box>
        <Box sx={{ flex: 1 }}>
          <Typography variant="caption" sx={{ display: 'block', color: 'text.secondary' }}>
            Updates every 30s
          </Typography>
          {data?.attendanceByCampus?.slice(0, 2).map((c) => (
            <Typography key={c.campus} variant="caption" sx={{ display: 'block', color: 'text.secondary', fontSize: '0.65rem' }}>
              {c.campus}: {c.percent}%
            </Typography>
          ))}
        </Box>
      </Box>
    </KPICard>
  );
};

// ======================================
// 3. Fee Collection KPI
// ======================================
export const KPIFeeCollection: React.FC<{
  data?: KPIData;
  loading?: boolean;
  onClick?: () => void;
}> = ({ data, loading, onClick }) => {
  const pct = data?.feeCollectionPercent || 0;
  const collected = data?.feeCollected || 0;
  const target = data?.feeTarget || 1;

  return (
    <KPICard
      title="Fee Collection"
      value={`$${(collected / 1000).toFixed(0)}k`}
      subtitle={`${pct}% of $${(target / 1000).toFixed(0)}k target`}
      icon={<FeeIcon />}
      iconBg="rgba(249, 115, 22, 0.12)"
      iconColor="#f97316"
      loading={loading}
      onClick={onClick}
    >
      <Tooltip title={`$${collected.toLocaleString()} / $${target.toLocaleString()}`}>
        <Box sx={{ width: '100%' }}>
          <Box
            sx={{
              width: '100%',
              height: 8,
              borderRadius: 4,
              bgcolor: 'action.hover',
              overflow: 'hidden',
            }}
          >
            <Box
              sx={{
                width: `${Math.min(pct, 100)}%`,
                height: '100%',
                borderRadius: 4,
                bgcolor: pct >= 90 ? '#22c55e' : pct >= 70 ? '#f97316' : '#ef4444',
                transition: 'width 0.6s ease',
              }}
            />
          </Box>
        </Box>
      </Tooltip>
    </KPICard>
  );
};

// ======================================
// 4. At-Risk Students KPI
// ======================================
export const KPIAtRisk: React.FC<{
  data?: KPIData;
  loading?: boolean;
  onClick?: () => void;
}> = ({ data, loading, onClick }) => {
  const total = data?.atRiskStudents || 0;
  const breakdown = data?.atRiskBreakdown || [];

  const levelColors: Record<string, string> = {
    critical: '#ef4444',
    warning: '#f59e0b',
    watch: '#22c55e',
  };

  return (
    <KPICard
      title="At-Risk Students"
      value={total.toString()}
      subtitle="AI-powered detection"
      icon={<WarningIcon />}
      iconBg="rgba(239, 68, 68, 0.12)"
      iconColor="#ef4444"
      loading={loading}
      onClick={onClick}
    >
      <Box sx={{ display: 'flex', gap: 1 }}>
        {breakdown.map((b) => (
          <Tooltip key={b.level} title={`${b.level}: ${b.count} students`}>
            <Box
              sx={{
                display: 'flex',
                alignItems: 'center',
                gap: 0.5,
                px: 1,
                py: 0.25,
                borderRadius: 1,
                bgcolor: `${levelColors[b.level]}18`,
              }}
            >
              <Box
                sx={{
                  width: 8,
                  height: 8,
                  borderRadius: '50%',
                  bgcolor: levelColors[b.level],
                }}
              />
              <Typography
                variant="caption"
                sx={{ fontWeight: 600, color: levelColors[b.level], fontSize: '0.7rem' }}
              >
                {b.count}
              </Typography>
            </Box>
          </Tooltip>
        ))}
      </Box>
    </KPICard>
  );
};
