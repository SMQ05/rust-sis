import { useState, useCallback } from 'react';
import { Box, Paper, Typography, Chip } from '@mui/material';
import { DndContext, DragOverlay, closestCorners, useSensor, useSensors, PointerSensor, type DragStartEvent, type DragEndEvent } from '@dnd-kit/core';
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { useDroppable } from '@dnd-kit/core';
import { useRBAC } from '../../hooks/useRBAC';
import { ApplicantCard } from './ApplicantCard';

interface Applicant {
    id: string;
    firstName: string;
    lastName: string;
    score: number;
    source: string;
    currentStageId: string;
}

interface Stage {
    id: string;
    name: string;
    applicants: Applicant[];
}

// Mock Data
const MOCK_STAGES: Stage[] = [
    { id: 'stage-1', name: 'Inquiry', applicants: [{ id: 'a1', firstName: 'John', lastName: 'Doe', score: 85, source: 'Website', currentStageId: 'stage-1' }] },
    { id: 'stage-2', name: 'Applied', applicants: [{ id: 'a2', firstName: 'Jane', lastName: 'Smith', score: 92, source: 'Referral', currentStageId: 'stage-2' }] },
    { id: 'stage-3', name: 'Interview', applicants: [] },
    { id: 'stage-4', name: 'Accepted', applicants: [] },
];

// Droppable column wrapper
const StageColumn = ({ stage, children }: { stage: Stage; children: React.ReactNode }) => {
    const { setNodeRef, isOver } = useDroppable({ id: stage.id });
    return (
        <Paper
            ref={setNodeRef}
            sx={{
                minWidth: 280,
                maxWidth: 280,
                bgcolor: isOver ? 'primary.50' : 'grey.100',
                p: 1,
                display: 'flex',
                flexDirection: 'column',
                transition: 'background-color 0.2s',
                border: isOver ? '2px solid' : '2px solid transparent',
                borderColor: isOver ? 'primary.main' : 'transparent',
            }}
        >
            <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 2 }}>
                <Typography variant="subtitle2" fontWeight="bold">{stage.name}</Typography>
                <Chip label={stage.applicants.length} size="small" />
            </Box>
            {children}
        </Paper>
    );
};

export const KanbanBoard = () => {
    const { can } = useRBAC();
    const [activeId, setActiveId] = useState<string | null>(null);
    const [stages, setStages] = useState<Stage[]>(MOCK_STAGES);

    const sensors = useSensors(
        useSensor(PointerSensor, { activationConstraint: { distance: 5 } })
    );

    const findApplicantStage = useCallback((applicantId: string): Stage | undefined => {
        return stages.find(stage => stage.applicants.some(a => a.id === applicantId));
    }, [stages]);

    const activeApplicant = activeId
        ? stages.flatMap(s => s.applicants).find(a => a.id === activeId)
        : null;

    const handleDragStart = (event: DragStartEvent) => {
        setActiveId(event.active.id as string);
    };

    const handleDragEnd = (event: DragEndEvent) => {
        const { active, over } = event;
        setActiveId(null);
        if (!over) return;

        const applicantId = active.id as string;
        const overId = over.id as string;

        // Find source stage
        const sourceStage = findApplicantStage(applicantId);
        if (!sourceStage) return;

        // Determine target stage: over could be a stage or another applicant
        let targetStage = stages.find(s => s.id === overId);
        if (!targetStage) {
            targetStage = findApplicantStage(overId);
        }
        if (!targetStage || sourceStage.id === targetStage.id) return;

        // Move applicant between stages
        setStages(prev => prev.map(stage => {
            if (stage.id === sourceStage.id) {
                return { ...stage, applicants: stage.applicants.filter(a => a.id !== applicantId) };
            }
            if (stage.id === targetStage!.id) {
                const movedApplicant = sourceStage.applicants.find(a => a.id === applicantId);
                if (!movedApplicant) return stage;
                return { ...stage, applicants: [...stage.applicants, { ...movedApplicant, currentStageId: targetStage!.id }] };
            }
            return stage;
        }));

        // TODO: Call API to persist the move
        // apiClient.put(`/leads/${applicantId}/status`, { stageId: targetStage.id });
    };

    return (
        <DndContext sensors={sensors} collisionDetection={closestCorners} onDragStart={handleDragStart} onDragEnd={handleDragEnd}>
            <Box sx={{ display: 'flex', gap: 2, overflowX: 'auto', p: 2, height: 'calc(100vh - 100px)' }}>
                {stages.map((stage) => (
                    <StageColumn key={stage.id} stage={stage}>
                        <SortableContext items={stage.applicants.map(a => a.id)} strategy={verticalListSortingStrategy}>
                            <Box sx={{ flexGrow: 1, minHeight: 100 }}>
                                {stage.applicants.map(app => {
                                    // Using 'users' write permission as proxy for admissions drag-drop access
                                    return <ApplicantCard key={app.id} applicant={app} disabled={!can('users', 'write')} />;
                                })}
                            </Box>
                        </SortableContext>
                    </StageColumn>
                ))}
            </Box>
            <DragOverlay>
                {activeApplicant ? <ApplicantCard applicant={activeApplicant} isDragging /> : null}
            </DragOverlay>
        </DndContext>
    );
};
