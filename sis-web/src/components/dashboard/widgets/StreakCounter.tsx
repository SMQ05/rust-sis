import React from 'react';
import {
  Card,
  CardContent,
  Typography,
  Box,
  LinearProgress,
  Chip,
  Tooltip,
  useTheme,
} from '@mui/material';
import {
  LocalFireDepartment,
  EmojiEvents,
  CalendarMonth,
} from '@mui/icons-material';
import { useStudyStreak } from '../../../hooks/useStudentData';
import { motion } from 'framer-motion';

const StreakCounter: React.FC = () => {
  const theme = useTheme();
  const { data: streak, isLoading } = useStudyStreak();

  if (isLoading) {
    return (
      <Card>
        <CardContent>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 2 }}>
            <LocalFireDepartment color="warning" />
            <Typography variant="h6">Study Streak</Typography>
          </Box>
          <LinearProgress />
        </CardContent>
      </Card>
    );
  }

  if (!streak) return null;

  const isWeeklyGoalMet = streak.weeklyProgress >= streak.weeklyGoal;

  return (
    <Card>
      <CardContent>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 2 }}>
          <LocalFireDepartment color="warning" />
          <Typography variant="h6">Study Streak</Typography>
        </Box>

        {/* Main Streak Display */}
        <Box sx={{ textAlign: 'center', mb: 3 }}>
          <motion.div
            initial={{ scale: 0.8 }}
            animate={{ scale: 1 }}
            transition={{ duration: 0.3 }}
          >
            <Box
              sx={{
                position: 'relative',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <LocalFireDepartment
                sx={{
                  fontSize: 80,
                  color: streak.currentStreak > 0 ? 'warning.main' : 'grey.300',
                }}
              />
              <Typography
                variant="h3"
                sx={{
                  position: 'absolute',
                  top: '50%',
                  left: '50%',
                  transform: 'translate(-50%, -50%)',
                  fontWeight: 'bold',
                  color: streak.currentStreak > 0 ? 'white' : 'grey.500',
                  textShadow: streak.currentStreak > 0 ? '2px 2px 4px rgba(0,0,0,0.3)' : 'none',
                }}
              >
                {streak.currentStreak}
              </Typography>
            </Box>
          </motion.div>
          <Typography variant="h5" fontWeight="bold" sx={{ mt: 1 }}>
            {streak.currentStreak === 0
              ? 'Start your streak today!'
              : streak.currentStreak === 1
              ? '1 Day Streak'
              : `${streak.currentStreak} Day Streak`}
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Keep learning daily to maintain your streak
          </Typography>
        </Box>

        {/* Stats Row */}
        <Box sx={{ display: 'flex', justifyContent: 'space-around', mb: 3 }}>
          <Box sx={{ textAlign: 'center' }}>
            <EmojiEvents color="primary" sx={{ fontSize: 28, mb: 0.5 }} />
            <Typography variant="h6" fontWeight="bold">
              {streak.longestStreak}
            </Typography>
            <Typography variant="caption" color="text.secondary">
              Best Streak
            </Typography>
          </Box>
          <Box sx={{ textAlign: 'center' }}>
            <CalendarMonth color="info" sx={{ fontSize: 28, mb: 0.5 }} />
            <Typography variant="h6" fontWeight="bold">
              {streak.weeklyProgress}/{streak.weeklyGoal}
            </Typography>
            <Typography variant="caption" color="text.secondary">
              This Week
            </Typography>
          </Box>
        </Box>

        {/* Weekly Goal Progress */}
        <Box>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
            <Typography variant="body2" color="text.secondary">
              Weekly Goal Progress
            </Typography>
            <Chip
              size="small"
              label={isWeeklyGoalMet ? 'Goal Met! 🎉' : 'Keep Going!'}
              color={isWeeklyGoalMet ? 'success' : 'default'}
              sx={{ fontSize: '0.7rem' }}
            />
          </Box>
          <LinearProgress
            variant="determinate"
            value={(streak.weeklyProgress / streak.weeklyGoal) * 100}
            sx={{
              height: 10,
              borderRadius: 5,
              bgcolor: theme.palette.grey[200],
              '& .MuiLinearProgress-bar': {
                borderRadius: 5,
                bgcolor: isWeeklyGoalMet ? 'success.main' : 'warning.main',
              },
            }}
          />
        </Box>

        {/* Last 7 Days */}
        <Box sx={{ mt: 3 }}>
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 1 }}>
            Last 7 Days
          </Typography>
          <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
            {streak.streakHistory.slice(-7).map((day, index) => (
              <Tooltip key={index} title={new Date(day.date).toLocaleDateString()}>
                <Box
                  sx={{
                    width: 28,
                    height: 28,
                    borderRadius: '50%',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    bgcolor: day.studied ? 'success.main' : 'grey.200',
                    color: day.studied ? 'white' : 'grey.500',
                    fontSize: '0.65rem',
                    fontWeight: 'bold',
                  }}
                >
                  {new Date(day.date).toLocaleDateString('en-US', { weekday: 'narrow' })}
                </Box>
              </Tooltip>
            ))}
          </Box>
        </Box>
      </CardContent>
    </Card>
  );
};

export default StreakCounter;
