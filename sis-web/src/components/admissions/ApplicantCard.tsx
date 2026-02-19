import { Card, CardContent, Typography, Box, Chip } from '@mui/material';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';

interface Applicant {
    id: string;
    firstName: string;
    lastName: string;
    score: number;
    source: string;
    currentStageId: string;
}

export const ApplicantCard = ({ applicant, isDragging, disabled }: { applicant: Applicant, isDragging?: boolean, disabled?: boolean }) => {
    const {
        attributes,
        listeners,
        setNodeRef,
        transform,
        transition,
    } = useSortable({ id: applicant.id, disabled });

    const style = {
        transform: CSS.Transform.toString(transform),
        transition,
        opacity: isDragging ? 0.5 : 1,
        cursor: disabled ? 'default' : 'grab',
    };

    return (
        <div ref={setNodeRef} style={style} {...attributes} {...listeners}>
            <Card variant="outlined" sx={{ mb: 1, '&:hover': { boxShadow: 2 } }}>
                <CardContent sx={{ p: '12px !important' }}>
                    <Typography variant="subtitle2" fontWeight="bold">
                        {applicant.firstName} {applicant.lastName}
                    </Typography>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', mt: 1 }}>
                        <Chip label={`${applicant.score}%`} size="small" color={applicant.score > 80 ? 'success' : 'default'} sx={{ height: 20, fontSize: '10px' }} />
                        <Typography variant="caption" color="text.secondary">{applicant.source}</Typography>
                    </Box>
                </CardContent>
            </Card>
        </div>
    );
};
