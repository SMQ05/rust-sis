import React from 'react';
import {
  Drawer,
  Box,
  Typography,
  Switch,
  Button,
  Divider,
  IconButton,
  Chip,
} from '@mui/material';
import { Close, RestartAlt } from '@mui/icons-material';
import { WIDGET_REGISTRY, useDashboardStore } from '../../stores/dashboardStore';
import { useRBAC } from '../../hooks/useRBAC';
import type { WidgetId } from '../../types/dashboard';

interface WidgetCustomizerProps {
  open: boolean;
  onClose: () => void;
}

const categoryLabels: Record<string, string> = {
  kpi: 'KPI Summary Cards',
  core: 'Core Overview',
  intelligence: 'Intelligence & Quick Actions',
  optional: 'Optional Widgets',
};

const WidgetCustomizer: React.FC<WidgetCustomizerProps> = ({ open, onClose }) => {
  const { layout, toggleWidgetVisibility, resetLayout } = useDashboardStore();
  const { can } = useRBAC();

  const categories = ['kpi', 'core', 'intelligence', 'optional'];

  const isVisible = (widgetId: WidgetId) =>
    layout.find((l) => l.widgetId === widgetId)?.visible || false;

  const hasPermission = (widgetId: WidgetId): boolean => {
    const config = WIDGET_REGISTRY.find((w) => w.id === widgetId);
    if (!config?.requiredPermission) return true;
    const [resource, action] = config.requiredPermission.split('.');
    return can(resource, action);
  };

  return (
    <Drawer
      anchor="right"
      open={open}
      onClose={onClose}
      PaperProps={{
        sx: {
          width: 360,
          p: 2.5,
        },
      }}
    >
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 2 }}>
        <Typography variant="h6" sx={{ fontWeight: 700 }}>
          Customize Widgets
        </Typography>
        <IconButton size="small" onClick={onClose}>
          <Close />
        </IconButton>
      </Box>

      <Typography variant="body2" sx={{ color: 'text.secondary', mb: 2 }}>
        Toggle widgets on/off and drag to reorder on the main grid. Preferences are saved automatically.
      </Typography>

      <Button
        variant="outlined"
        size="small"
        startIcon={<RestartAlt />}
        onClick={() => {
          resetLayout();
        }}
        sx={{ mb: 3, textTransform: 'none' }}
      >
        Reset to Defaults
      </Button>

      {categories.map((cat) => {
        const widgets = WIDGET_REGISTRY.filter((w) => w.category === cat);
        return (
          <Box key={cat} sx={{ mb: 3 }}>
            <Typography
              variant="caption"
              sx={{
                fontWeight: 700,
                textTransform: 'uppercase',
                letterSpacing: '0.5px',
                color: 'text.secondary',
                mb: 1,
                display: 'block',
              }}
            >
              {categoryLabels[cat]}
            </Typography>
            {widgets.map((widget) => {
              const permitted = hasPermission(widget.id);
              return (
                <Box
                  key={widget.id}
                  sx={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    py: 1,
                    px: 1.5,
                    borderRadius: 2,
                    mb: 0.5,
                    bgcolor: isVisible(widget.id) ? 'action.selected' : 'transparent',
                    opacity: permitted ? 1 : 0.5,
                    '&:hover': { bgcolor: 'action.hover' },
                  }}
                >
                  <Box sx={{ flex: 1, minWidth: 0, mr: 1 }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                      <Typography variant="body2" sx={{ fontWeight: 500 }}>
                        {widget.title}
                      </Typography>
                      {!permitted && (
                        <Chip
                          label="No Access"
                          size="small"
                          color="error"
                          variant="outlined"
                          sx={{ fontSize: '0.55rem', height: 16 }}
                        />
                      )}
                    </Box>
                    <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: '0.65rem' }}>
                      {widget.description}
                    </Typography>
                  </Box>
                  <Switch
                    size="small"
                    checked={isVisible(widget.id)}
                    onChange={() => toggleWidgetVisibility(widget.id)}
                    disabled={!permitted}
                  />
                </Box>
              );
            })}
            <Divider sx={{ mt: 1 }} />
          </Box>
        );
      })}
    </Drawer>
  );
};

export default WidgetCustomizer;
