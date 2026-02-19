import { useState } from 'react';
import { Box, Paper, Typography, Chip } from '@mui/material';
import { DndContext, DragOverlay, closestCorners, useSensor, useSensors, PointerSensor } from '@dnd-kit/core';
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { useRBAC } from '../../hooks/useRBAC';
import { ApplicantCard } from './ApplicantCard';

// Mock Data
const MOCK_STAGES = [
    { id: 'stage-1', name: 'Inquiry', applicants: [{ id: 'a1', firstName: 'John', lastName: 'Doe', score: 85, source: 'Website', currentStageId: 'stage-1' }] },
    { id: 'stage-2', name: 'Applied', applicants: [{ id: 'a2', firstName: 'Jane', lastName: 'Smith', score: 92, source: 'Referral', currentStageId: 'stage-2' }] },
    { id: 'stage-3', name: 'Interview', applicants: [] },
    { id: 'stage-4', name: 'Accepted', applicants: [] },
];

export const KanbanBoard = () => {
    const { can } = useRBAC();
    const [activeId, setActiveId] = useState<string | null>(null);
    const [stages, setStages] = useState(MOCK_STAGES);

    const sensors = useSensors(
        useSensor(PointerSensor, { activationConstraint: { distance: 5 } })
    );

    const handleDragEnd = (event: any) => {
        const { active, over } = event;
        if (!over) return;

        const activeId = active.id;
        const overId = over.id;

        // Find source and diff
        // In real implementation, we would mutate React Query cache or state
        console.log(`Moved ${activeId} to ${overId}`);
        setActiveId(null);
    };

    return (
        <DndContext sensors={sensors} collisionDetection={closestCorners} onDragStart={(e) => setActiveId(e.active.id as string)} onDragEnd={handleDragEnd}>
            <Box sx={{ display: 'flex', gap: 2, overflowX: 'auto', p: 2, height: 'calc(100vh - 100px)' }}>
                {stages.map((stage) => (
                    <Paper key={stage.id} sx={{ minWidth: 280, maxWidth: 280, bgcolor: 'grey.100', p: 1, display: 'flex', flexDirection: 'column' }}>
                        <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 2 }}>
                            <Typography variant="subtitle2" fontWeight="bold">{stage.name}</Typography>
                            <Chip label={stage.applicants.length} size="small" />
                        </Box>

                        <SortableContext items={stage.applicants.map(a => a.id)} strategy={verticalListSortingStrategy}>
                            <Box sx={{ flexGrow: 1, minHeight: 100 }}>
                                {stage.applicants.map(app => (
                                    <ApplicantCard key={app.id} applicant={app} disabled={!can('users', 'write')} /> // Using 'users' permission as proxy for admissions
                                ))}
                            </Box>
                        </SortableContext>
                    </Paper>
                ))}
            </Box>
            <DragOverlay>
                {activeId ? <ApplicantCard applicant={{ id: 'temp', firstName: 'Moving', lastName: '...', score: 0, source: '', currentStageId: '' }} isDragging /> : null}
            </DragOverlay>
        </DndContext>
    );
};
