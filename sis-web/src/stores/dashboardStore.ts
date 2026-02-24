import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { WidgetId, WidgetLayoutItem, WidgetConfig } from '../types/dashboard';

// Default widget registry
export const WIDGET_REGISTRY: WidgetConfig[] = [
  // KPI Row
  { id: 'kpi-students', title: 'Total Students', description: 'Student count with trends', category: 'kpi', defaultVisible: true, minWidth: 1, defaultWidth: 1 },
  { id: 'kpi-attendance', title: "Today's Attendance", description: 'Live attendance rate', category: 'kpi', requiredPermission: 'attendance.read', defaultVisible: true, minWidth: 1, defaultWidth: 1 },
  { id: 'kpi-fees', title: 'Fee Collection', description: 'Fee collection progress', category: 'kpi', requiredPermission: 'finance.read', defaultVisible: true, minWidth: 1, defaultWidth: 1 },
  { id: 'kpi-atrisk', title: 'At-Risk Students', description: 'AI-powered risk detection', category: 'kpi', defaultVisible: true, minWidth: 1, defaultWidth: 1 },
  // Core Row
  { id: 'attendance-heatmap', title: 'Attendance Heatmap', description: 'Last 30 days calendar view', category: 'core', requiredPermission: 'attendance.read', defaultVisible: true, minWidth: 2, defaultWidth: 2 },
  { id: 'pending-approvals', title: 'Pending Approvals', description: 'Approval workflow inbox', category: 'core', requiredPermission: 'approvals.read', defaultVisible: true, minWidth: 2, defaultWidth: 2 },
  { id: 'financial-snapshot', title: 'Financial Snapshot', description: 'Aggregate financial overview', category: 'core', requiredPermission: 'finance.read', defaultVisible: true, minWidth: 2, defaultWidth: 2 },
  { id: 'academic-performance', title: 'Academic Performance', description: 'School-wide academic summary', category: 'core', requiredPermission: 'academic.read', defaultVisible: true, minWidth: 2, defaultWidth: 2 },
  // Intelligence Row
  { id: 'ai-insights', title: 'AI Insights', description: 'Predictive analytics and recommendations', category: 'intelligence', defaultVisible: true, minWidth: 2, defaultWidth: 2 },
  { id: 'activity-feed', title: 'Recent Activity', description: 'Live school activity stream', category: 'intelligence', defaultVisible: true, minWidth: 2, defaultWidth: 2 },
  { id: 'quick-actions', title: 'Quick Actions', description: 'Common tasks at one click', category: 'intelligence', defaultVisible: true, minWidth: 2, defaultWidth: 2 },
  // Optional
  { id: 'enrollment-funnel', title: 'Enrollment Funnel', description: 'Last 90 days enrollment pipeline', category: 'optional', defaultVisible: false, minWidth: 2, defaultWidth: 2 },
  { id: 'behavior-trends', title: 'Behavior Trends', description: 'Weekly behavior incident trends', category: 'optional', defaultVisible: false, minWidth: 2, defaultWidth: 2 },
  { id: 'transport-alerts', title: 'Transport Alerts', description: 'Transport delay notifications', category: 'optional', defaultVisible: false, minWidth: 2, defaultWidth: 2 },
  { id: 'library-summary', title: 'Library Summary', description: 'Circulation stats overview', category: 'optional', defaultVisible: false, minWidth: 2, defaultWidth: 2 },
  { id: 'cafeteria-overview', title: 'Cafeteria Overview', description: 'Meal balance summary', category: 'optional', defaultVisible: false, minWidth: 2, defaultWidth: 2 },
];

const getDefaultLayout = (): WidgetLayoutItem[] =>
  WIDGET_REGISTRY.map((w, i) => ({
    widgetId: w.id,
    order: i,
    visible: w.defaultVisible,
    width: w.defaultWidth,
  }));

interface DashboardState {
  layout: WidgetLayoutItem[];
  rightSidebarOpen: boolean;
  sidebarCollapsed: boolean;
  editMode: boolean;
  // Actions
  setLayout: (layout: WidgetLayoutItem[]) => void;
  reorderWidgets: (activeId: WidgetId, overId: WidgetId) => void;
  toggleWidgetVisibility: (widgetId: WidgetId) => void;
  setWidgetWidth: (widgetId: WidgetId, width: 1 | 2 | 3 | 4) => void;
  toggleRightSidebar: () => void;
  toggleSidebar: () => void;
  toggleEditMode: () => void;
  resetLayout: () => void;
}

export const useDashboardStore = create<DashboardState>()(
  persist(
    (set) => ({
      layout: getDefaultLayout(),
      rightSidebarOpen: true,
      sidebarCollapsed: false,
      editMode: false,

      setLayout: (layout) => set({ layout }),

      reorderWidgets: (activeId, overId) =>
        set((state) => {
          const items = [...state.layout];
          const activeIdx = items.findIndex((i) => i.widgetId === activeId);
          const overIdx = items.findIndex((i) => i.widgetId === overId);
          if (activeIdx === -1 || overIdx === -1) return state;
          const [moved] = items.splice(activeIdx, 1);
          items.splice(overIdx, 0, moved);
          return { layout: items.map((item, idx) => ({ ...item, order: idx })) };
        }),

      toggleWidgetVisibility: (widgetId) =>
        set((state) => ({
          layout: state.layout.map((item) =>
            item.widgetId === widgetId ? { ...item, visible: !item.visible } : item
          ),
        })),

      setWidgetWidth: (widgetId, width) =>
        set((state) => ({
          layout: state.layout.map((item) =>
            item.widgetId === widgetId ? { ...item, width } : item
          ),
        })),

      toggleRightSidebar: () => set((s) => ({ rightSidebarOpen: !s.rightSidebarOpen })),
      toggleSidebar: () => set((s) => ({ sidebarCollapsed: !s.sidebarCollapsed })),
      toggleEditMode: () => set((s) => ({ editMode: !s.editMode })),
      resetLayout: () => set({ layout: getDefaultLayout() }),
    }),
    {
      name: 'sis-dashboard-layout',
    }
  )
);
