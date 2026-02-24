import React from 'react';
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import type { DragEndEvent } from '@dnd-kit/core';
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  rectSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { Box, IconButton, Tooltip, useTheme, alpha } from '@mui/material';
import { DragIndicator, Close, Settings } from '@mui/icons-material';
import { useDashboardStore } from '../../stores/dashboardStore';
import type { WidgetId, WidgetLayoutItem } from '../../types/dashboard';

// ======================================
// Sortable Widget Wrapper
// ======================================
interface SortableWidgetProps {
  id: WidgetId;
  editMode: boolean;
  width: number; // 1-4 grid columns
  children: React.ReactNode;
  onRemove?: () => void;
}

const SortableWidget: React.FC<SortableWidgetProps> = ({
  id,
  editMode,
  width,
  children,
  onRemove,
}) => {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id, disabled: !editMode });

  const theme = useTheme();

  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
    gridColumn: `span ${width}`,
    opacity: isDragging ? 0.5 : 1,
    position: 'relative' as const,
    zIndex: isDragging ? 10 : 1,
  };

  return (
    <Box ref={setNodeRef} style={style} {...attributes}>
      {editMode && (
        <Box
          sx={{
            position: 'absolute',
            top: 4,
            right: 4,
            zIndex: 20,
            display: 'flex',
            gap: 0.25,
            bgcolor: alpha(theme.palette.background.paper, 0.9),
            borderRadius: 1,
            px: 0.5,
            py: 0.25,
            backdropFilter: 'blur(4px)',
            border: '1px solid',
            borderColor: 'divider',
          }}
        >
          <Tooltip title="Drag to reorder">
            <IconButton
              size="small"
              {...listeners}
              sx={{ cursor: 'grab', '&:active': { cursor: 'grabbing' } }}
            >
              <DragIndicator sx={{ fontSize: 16 }} />
            </IconButton>
          </Tooltip>
          <Tooltip title="Remove widget">
            <IconButton size="small" onClick={onRemove} color="error">
              <Close sx={{ fontSize: 16 }} />
            </IconButton>
          </Tooltip>
        </Box>
      )}
      {editMode && (
        <Box
          sx={{
            position: 'absolute',
            inset: 0,
            border: '2px dashed',
            borderColor: 'primary.main',
            borderRadius: 3,
            pointerEvents: 'none',
            zIndex: 15,
            opacity: 0.4,
          }}
        />
      )}
      {children}
    </Box>
  );
};

// ======================================
// Widget Grid Container
// ======================================
interface WidgetGridProps {
  items: WidgetLayoutItem[];
  editMode: boolean;
  renderWidget: (widgetId: WidgetId) => React.ReactNode;
  onReorder: (activeId: WidgetId, overId: WidgetId) => void;
  onRemove: (widgetId: WidgetId) => void;
}

const WidgetGrid: React.FC<WidgetGridProps> = ({
  items,
  editMode,
  renderWidget,
  onReorder,
  onRemove,
}) => {
  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 8,
      },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  const visibleItems = items.filter((i) => i.visible).sort((a, b) => a.order - b.order);
  const itemIds = visibleItems.map((i) => i.widgetId);

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (over && active.id !== over.id) {
      onReorder(active.id as WidgetId, over.id as WidgetId);
    }
  };

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragEnd={handleDragEnd}
    >
      <SortableContext items={itemIds} strategy={rectSortingStrategy}>
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: {
              xs: '1fr',
              sm: 'repeat(2, 1fr)',
              lg: 'repeat(4, 1fr)',
            },
            gap: 3,
            alignItems: 'start',
          }}
        >
          {visibleItems.map((item) => (
            <SortableWidget
              key={item.widgetId}
              id={item.widgetId}
              editMode={editMode}
              width={item.width}
              onRemove={() => onRemove(item.widgetId)}
            >
              {renderWidget(item.widgetId)}
            </SortableWidget>
          ))}
        </Box>
      </SortableContext>
    </DndContext>
  );
};

export default WidgetGrid;
