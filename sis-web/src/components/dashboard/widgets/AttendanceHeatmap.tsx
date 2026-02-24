import React, { useState } from 'react';
import {
  Box,
  Card,
  CardContent,
  CardHeader,
  Typography,
  Tooltip,
  IconButton,
  Skeleton,
  useTheme,
} from '@mui/material';
import { OpenInNew } from '@mui/icons-material';
import { useNavigate } from 'react-router-dom';
import type { AttendanceHeatmapDay } from '../../../types/dashboard';

const DAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const getColor = (pct: number, mode: 'dark' | 'light'): string => {
  if (pct === 0) return mode === 'dark' ? '#1e1e2e' : '#f1f5f9'; // Weekend / no data
  if (pct >= 98) return '#22c55e';
  if (pct >= 95) return '#4ade80';
  if (pct >= 92) return '#86efac';
  if (pct >= 88) return '#fbbf24';
  if (pct >= 84) return '#f97316';
  return '#ef4444';
};

interface AttendanceHeatmapProps {
  data?: AttendanceHeatmapDay[];
  loading?: boolean;
}

const AttendanceHeatmap: React.FC<AttendanceHeatmapProps> = ({ data, loading }) => {
  const theme = useTheme();
  const navigate = useNavigate();
  const [hoveredDay, setHoveredDay] = useState<AttendanceHeatmapDay | null>(null);
  const mode = theme.palette.mode;

  if (loading) {
    return (
      <Card sx={{ borderRadius: 3, height: '100%' }}>
        <CardContent>
          <Skeleton variant="text" width="40%" height={28} />
          <Skeleton variant="rectangular" height={180} sx={{ mt: 2, borderRadius: 2 }} />
        </CardContent>
      </Card>
    );
  }

  const days = data || [];

  // Organize into weeks (rows) for calendar display
  const weeks: (AttendanceHeatmapDay | null)[][] = [];
  if (days.length > 0) {
    const firstDate = new Date(days[0].date);
    const startDow = firstDate.getDay();
    let currentWeek: (AttendanceHeatmapDay | null)[] = Array(startDow).fill(null);

    days.forEach((day) => {
      const dow = new Date(day.date).getDay();
      if (dow === 0 && currentWeek.length > 0) {
        while (currentWeek.length < 7) currentWeek.push(null);
        weeks.push(currentWeek);
        currentWeek = [];
      }
      currentWeek.push(day);
    });
    if (currentWeek.length > 0) {
      while (currentWeek.length < 7) currentWeek.push(null);
      weeks.push(currentWeek);
    }
  }

  return (
    <Card sx={{ borderRadius: 3, height: '100%' }}>
      <CardHeader
        title={
          <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
            Attendance Heatmap
          </Typography>
        }
        subheader="Last 30 days – hover for details, click for drill-down"
        action={
          <IconButton size="small" onClick={() => navigate('/school-overview/attendance')}>
            <OpenInNew fontSize="small" />
          </IconButton>
        }
        sx={{ pb: 0 }}
      />
      <CardContent sx={{ pt: 1 }}>
        {/* Day labels */}
        <Box sx={{ display: 'flex', gap: 0.5, mb: 0.5, pl: 0.5 }}>
          {DAY_LABELS.map((d) => (
            <Typography
              key={d}
              variant="caption"
              sx={{
                width: 32,
                textAlign: 'center',
                color: 'text.secondary',
                fontSize: '0.6rem',
                fontWeight: 600,
              }}
            >
              {d}
            </Typography>
          ))}
        </Box>

        {/* Grid */}
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
          {weeks.map((week, wi) => (
            <Box key={wi} sx={{ display: 'flex', gap: 0.5 }}>
              {week.map((day, di) => {
                if (!day) {
                  return (
                    <Box
                      key={`empty-${wi}-${di}`}
                      sx={{
                        width: 32,
                        height: 32,
                        borderRadius: 1,
                        bgcolor: mode === 'dark' ? 'rgba(255,255,255,0.03)' : '#f8fafc',
                      }}
                    />
                  );
                }

                const isWeekend = new Date(day.date).getDay() === 0 || new Date(day.date).getDay() === 6;

                return (
                  <Tooltip
                    key={day.date}
                    title={
                      isWeekend
                        ? `${new Date(day.date).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })} – Weekend`
                        : `${new Date(day.date).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}
Present: ${day.presentCount} | Absent: ${day.absentCount} | Late: ${day.lateCount}
Attendance: ${day.attendancePercent}%`
                    }
                    arrow
                    placement="top"
                  >
                    <Box
                      onClick={() => !isWeekend && navigate(`/school-overview/attendance?date=${day.date}`)}
                      onMouseEnter={() => setHoveredDay(day)}
                      onMouseLeave={() => setHoveredDay(null)}
                      sx={{
                        width: 32,
                        height: 32,
                        borderRadius: 1,
                        bgcolor: getColor(day.attendancePercent, mode),
                        cursor: isWeekend ? 'default' : 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        transition: 'all 0.15s',
                        border: hoveredDay?.date === day.date ? '2px solid' : '2px solid transparent',
                        borderColor: hoveredDay?.date === day.date ? 'primary.main' : 'transparent',
                        '&:hover': {
                          transform: 'scale(1.1)',
                        },
                      }}
                    >
                      <Typography
                        variant="caption"
                        sx={{
                          fontSize: '0.55rem',
                          fontWeight: 700,
                          color: isWeekend
                            ? 'text.disabled'
                            : day.attendancePercent >= 92
                              ? '#fff'
                              : 'text.primary',
                        }}
                      >
                        {new Date(day.date).getDate()}
                      </Typography>
                    </Box>
                  </Tooltip>
                );
              })}
            </Box>
          ))}
        </Box>

        {/* Legend */}
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mt: 2 }}>
          <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: '0.6rem' }}>
            Low
          </Typography>
          {['#ef4444', '#f97316', '#fbbf24', '#86efac', '#4ade80', '#22c55e'].map((c) => (
            <Box key={c} sx={{ width: 16, height: 12, borderRadius: 0.5, bgcolor: c }} />
          ))}
          <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: '0.6rem' }}>
            High
          </Typography>
        </Box>

        {/* Hovered day detail */}
        {hoveredDay && hoveredDay.attendancePercent > 0 && (
          <Box
            sx={{
              mt: 1.5,
              p: 1.5,
              borderRadius: 2,
              bgcolor: 'action.hover',
              display: 'flex',
              gap: 2,
              alignItems: 'center',
            }}
          >
            <Typography variant="caption" sx={{ fontWeight: 600 }}>
              {new Date(hoveredDay.date).toLocaleDateString('en-US', {
                weekday: 'long',
                month: 'long',
                day: 'numeric',
              })}
            </Typography>
            <Typography variant="caption" sx={{ color: 'success.main' }}>
              Present: {hoveredDay.presentCount}
            </Typography>
            <Typography variant="caption" sx={{ color: 'error.main' }}>
              Absent: {hoveredDay.absentCount}
            </Typography>
            <Typography variant="caption" sx={{ color: 'warning.main' }}>
              Late: {hoveredDay.lateCount}
            </Typography>
          </Box>
        )}
      </CardContent>
    </Card>
  );
};

export default AttendanceHeatmap;
