import React, { useState, useCallback, useMemo } from 'react';
import {
  Box,
  Typography,
  Button,
  IconButton,
  Tooltip,
  Chip,
  Paper,
  useTheme,
  useMediaQuery,
  alpha,
} from '@mui/material';
import {
  Tune,
  Edit,
  Close,
  CalendarMonth,
  Visibility,
} from '@mui/icons-material';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '../../stores/authStore';
import { useDashboardStore } from '../../stores/dashboardStore';
import { useRBAC } from '../../hooks/useRBAC';
import {
  useDashboardKPI,
  useAttendanceHeatmap,
  usePendingApprovals,
  useApproveRequest,
  useDenyRequest,
  useBulkApprove,
  useFinancialSnapshotData,
  useAcademicSnapshotData,
  useAIInsights,
  useActivityFeed,
  useEnrollmentFunnel,
  useBehaviorTrends,
  useTodayAgenda,
  useTermInfo,
} from '../../hooks/useDashboardData';

import WidgetGrid from '../../components/dashboard/WidgetGrid';
import RightSidebar from '../../components/dashboard/RightSidebar';
import WidgetCustomizer from '../../components/dashboard/WidgetCustomizer';

import {
  KPITotalStudents,
  KPIAttendance,
  KPIFeeCollection,
  KPIAtRisk,
  AttendanceHeatmap,
  PendingApprovalsWidget,
  FinancialSnapshotWidget,
  AcademicPerformanceWidget,
  AIInsightsWidget,
  ActivityFeedWidget,
  QuickActionsWidget,
  EnrollmentFunnelWidget,
  BehaviorTrendsWidget,
  TransportAlertsWidget,
  LibrarySummaryWidget,
  CafeteriaOverviewWidget,
} from '../../components/dashboard/widgets';

import type { WidgetId } from '../../types/dashboard';

const SchoolOverviewDashboard: React.FC = () => {
  const theme = useTheme();
  const navigate = useNavigate();
  const isMobile = useMediaQuery(theme.breakpoints.down('md'));
  const isDesktop = useMediaQuery(theme.breakpoints.up('lg'));

  const { user } = useAuthStore();
  const { can, isReadOnlyAcademic } = useRBAC();
  const {
    layout,
    editMode,
    rightSidebarOpen,
    toggleEditMode,
    toggleRightSidebar,
    reorderWidgets,
    toggleWidgetVisibility,
  } = useDashboardStore();

  const [customizerOpen, setCustomizerOpen] = useState(false);

  // Data hooks
  const { data: kpiData, isLoading: kpiLoading } = useDashboardKPI();
  const { data: heatmapData, isLoading: heatmapLoading } = useAttendanceHeatmap();
  const { data: approvalsData, isLoading: approvalsLoading } = usePendingApprovals();
  const { data: financialData, isLoading: financialLoading } = useFinancialSnapshotData();
  const { data: academicData, isLoading: academicLoading } = useAcademicSnapshotData();
  const { data: aiData, isLoading: aiLoading } = useAIInsights();
  const { data: feedData, isLoading: feedLoading } = useActivityFeed();
  const { data: funnelData, isLoading: funnelLoading } = useEnrollmentFunnel();
  const { data: behaviorData, isLoading: behaviorLoading } = useBehaviorTrends();
  const { data: agendaData, isLoading: agendaLoading } = useTodayAgenda();
  const { data: termInfo } = useTermInfo();

  // Mutations
  const approveMutation = useApproveRequest();
  const denyMutation = useDenyRequest();
  const bulkApproveMutation = useBulkApprove();

  const getGreeting = (): string => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good morning';
    if (hour < 17) return 'Good afternoon';
    return 'Good evening';
  };

  const formatDate = (): string => {
    return new Date().toLocaleDateString('en-US', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  };

  // Render widget by ID
  const renderWidget = useCallback(
    (widgetId: WidgetId): React.ReactNode => {
      switch (widgetId) {
        case 'kpi-students':
          return (
            <KPITotalStudents
              data={kpiData}
              loading={kpiLoading}
              onClick={() => navigate('/school-overview/users?role=student')}
            />
          );
        case 'kpi-attendance':
          if (!can('attendance', 'read')) return null;
          return (
            <KPIAttendance
              data={kpiData}
              loading={kpiLoading}
              onClick={() => navigate('/school-overview/attendance')}
            />
          );
        case 'kpi-fees':
          if (!can('finance', 'read')) return null;
          return (
            <KPIFeeCollection
              data={kpiData}
              loading={kpiLoading}
              onClick={() => navigate('/school-overview/fees')}
            />
          );
        case 'kpi-atrisk':
          return (
            <KPIAtRisk
              data={kpiData}
              loading={kpiLoading}
              onClick={() => navigate('/school-overview/users?filter=at-risk')}
            />
          );
        case 'attendance-heatmap':
          if (!can('attendance', 'read')) return null;
          return <AttendanceHeatmap data={heatmapData} loading={heatmapLoading} />;
        case 'pending-approvals':
          if (!can('approvals', 'read')) return null;
          return (
            <PendingApprovalsWidget
              data={approvalsData}
              loading={approvalsLoading}
              onApprove={(id, reason) => approveMutation.mutate({ id, reason })}
              onDeny={(id, reason) => denyMutation.mutate({ id, reason })}
              onBulkApprove={(ids, reason) => bulkApproveMutation.mutate({ ids, reason })}
            />
          );
        case 'financial-snapshot':
          if (!can('finance', 'read')) return null;
          return <FinancialSnapshotWidget data={financialData} loading={financialLoading} />;
        case 'academic-performance':
          if (!can('academic', 'read')) return null;
          return <AcademicPerformanceWidget data={academicData} loading={academicLoading} />;
        case 'ai-insights':
          return <AIInsightsWidget data={aiData} loading={aiLoading} />;
        case 'activity-feed':
          return <ActivityFeedWidget data={feedData} loading={feedLoading} />;
        case 'quick-actions':
          return <QuickActionsWidget />;
        case 'enrollment-funnel':
          return <EnrollmentFunnelWidget data={funnelData} loading={funnelLoading} />;
        case 'behavior-trends':
          return <BehaviorTrendsWidget data={behaviorData} loading={behaviorLoading} />;
        case 'transport-alerts':
          return <TransportAlertsWidget />;
        case 'library-summary':
          return <LibrarySummaryWidget />;
        case 'cafeteria-overview':
          return <CafeteriaOverviewWidget />;
        default:
          return null;
      }
    },
    [
      kpiData, kpiLoading, heatmapData, heatmapLoading,
      approvalsData, approvalsLoading, financialData, financialLoading,
      academicData, academicLoading, aiData, aiLoading,
      feedData, feedLoading, funnelData, funnelLoading,
      behaviorData, behaviorLoading, agendaData,
      can, navigate, approveMutation, denyMutation, bulkApproveMutation,
    ]
  );

  const showRightSidebar = isDesktop && rightSidebarOpen;

  return (
    <Box sx={{ display: 'flex', height: '100%', overflow: 'hidden' }}>
      {/* Main scrollable content */}
      <Box
        sx={{
          flex: 1,
          overflowY: 'auto',
          overflowX: 'hidden',
          p: { xs: 2, sm: 3 },
          '&::-webkit-scrollbar': { width: 6 },
          '&::-webkit-scrollbar-thumb': { bgcolor: 'divider', borderRadius: 3 },
        }}
      >
        {/* ============== Welcome Header ============== */}
        <Box
          sx={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-start',
            flexWrap: 'wrap',
            gap: 2,
            mb: 3,
          }}
        >
          <Box>
            <Typography
              variant="h4"
              sx={{
                fontWeight: 700,
                fontSize: { xs: '1.4rem', md: '1.8rem' },
              }}
            >
              {getGreeting()}, {user?.name?.split(' ')[0] || 'Admin'} 👋
            </Typography>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mt: 0.5, flexWrap: 'wrap' }}>
              <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                {formatDate()}
              </Typography>
              {termInfo && (
                <>
                  <Typography variant="body2" sx={{ color: 'text.disabled' }}>•</Typography>
                  <Chip
                    icon={<CalendarMonth sx={{ fontSize: '0.85rem !important' }} />}
                    label={`${termInfo.termName} – Day ${termInfo.dayNumber}`}
                    size="small"
                    variant="outlined"
                    sx={{ fontSize: '0.7rem', height: 24 }}
                  />
                </>
              )}
            </Box>
            {isReadOnlyAcademic() && (
              <Paper
                sx={{
                  mt: 1,
                  px: 1.5,
                  py: 0.5,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 0.5,
                  bgcolor: alpha(theme.palette.info.main, 0.08),
                  border: '1px solid',
                  borderColor: alpha(theme.palette.info.main, 0.2),
                }}
              >
                <Visibility sx={{ fontSize: 14, color: 'info.main' }} />
                <Typography variant="caption" sx={{ color: 'info.main', fontWeight: 600 }}>
                  Academic Data: Read-Only (Compliance Mode)
                </Typography>
              </Paper>
            )}
          </Box>

          {/* Action buttons */}
          <Box sx={{ display: 'flex', gap: 1, alignItems: 'center' }}>
            <Tooltip title="Customize widgets">
              <IconButton
                onClick={() => setCustomizerOpen(true)}
                size="small"
                sx={{
                  border: '1px solid',
                  borderColor: 'divider',
                  borderRadius: 2,
                }}
              >
                <Tune sx={{ fontSize: 18 }} />
              </IconButton>
            </Tooltip>
            <Button
              variant={editMode ? 'contained' : 'outlined'}
              size="small"
              startIcon={editMode ? <Close /> : <Edit />}
              onClick={toggleEditMode}
              sx={{ textTransform: 'none', fontSize: '0.75rem', borderRadius: 2 }}
            >
              {editMode ? 'Done Editing' : 'Edit Layout'}
            </Button>
            {isDesktop && (
              <Tooltip title={rightSidebarOpen ? 'Hide sidebar' : 'Show sidebar'}>
                <IconButton
                  onClick={toggleRightSidebar}
                  size="small"
                  sx={{
                    border: '1px solid',
                    borderColor: 'divider',
                    borderRadius: 2,
                  }}
                >
                  <Visibility sx={{ fontSize: 18 }} />
                </IconButton>
              </Tooltip>
            )}
          </Box>
        </Box>

        {/* Impersonation banner (if applicable) */}
        {/* This would appear if SaaS Business Owner is viewing */}

        {/* ============== Widget Grid ============== */}
        <WidgetGrid
          items={layout}
          editMode={editMode}
          renderWidget={renderWidget}
          onReorder={reorderWidgets}
          onRemove={toggleWidgetVisibility}
        />
      </Box>

      {/* ============== Right Sidebar ============== */}
      {showRightSidebar && (
        <RightSidebar
          agenda={agendaData}
          activityFeed={feedData}
          agendaLoading={agendaLoading}
          feedLoading={feedLoading}
          onClose={toggleRightSidebar}
        />
      )}

      {/* ============== Widget Customizer Drawer ============== */}
      <WidgetCustomizer open={customizerOpen} onClose={() => setCustomizerOpen(false)} />
    </Box>
  );
};

export default SchoolOverviewDashboard;
