import { useState, useEffect, useCallback } from 'react';
import {
    Box, Typography, Paper, Grid, Chip, Avatar, IconButton, Button, TextField,
    Dialog, DialogTitle, DialogContent, DialogActions, LinearProgress,
    Select, MenuItem, FormControl, InputLabel, Badge, Tooltip, Skeleton, Tabs, Tab,
    Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Divider,
    InputAdornment, useTheme, alpha,
} from '@mui/material';
import {
    DndContext, DragOverlay, closestCorners, useSensor, useSensors, PointerSensor,
    type DragStartEvent, type DragEndEvent,
} from '@dnd-kit/core';
import { SortableContext, verticalListSortingStrategy, useSortable } from '@dnd-kit/sortable';
import { useDroppable } from '@dnd-kit/core';
import { CSS } from '@dnd-kit/utilities';
import {
    School, TrendingUp, PersonAdd, Assignment, CheckCircle, AccessTime,
    Search, FilterList, Add, ArrowForward, Description,
    AttachMoney, VerifiedUser, Refresh, BarChart,
    PriorityHigh, Schedule, Visibility, Download, Email,
} from '@mui/icons-material';
import { apiClient } from '../../services/api';

// --------------- TYPES ---------------
interface Application {
    id: string;
    student_first_name: string;
    student_last_name: string;
    parent_name: string;
    parent_email: string;
    grade_applying: string;
    source: string;
    stage: string;
    priority: string;
    applied_at: string;
    documents_complete: boolean;
    fee_paid: boolean;
    notes: string;
}

interface PipelineColumn {
    stage: string;
    count: number;
    applications: {
        id: string;
        name: string;
        grade: string;
        priority: string;
        docs_complete: boolean;
        fee_paid: boolean;
    }[];
}

interface FunnelData {
    total_inquiries: number;
    total_applications: number;
    total_interviews: number;
    total_accepted: number;
    total_enrolled: number;
    conversion_rates: {
        inquiry_to_application: number;
        application_to_interview: number;
        interview_to_accepted: number;
        accepted_to_enrolled: number;
    };
    by_source: { source: string; count: number; enrolled: number; rate: number }[];
}

// --------------- CONSTANTS ---------------
const STAGE_COLORS: Record<string, string> = {
    submitted: '#6366f1',
    review: '#f59e0b',
    interview: '#3b82f6',
    assessment: '#8b5cf6',
    accepted: '#10b981',
    enrolled: '#059669',
    waitlisted: '#f97316',
    rejected: '#ef4444',
};

const STAGE_ICONS: Record<string, React.ReactElement> = {
    submitted: <PersonAdd fontSize="small" />,
    review: <Assignment fontSize="small" />,
    interview: <Schedule fontSize="small" />,
    assessment: <BarChart fontSize="small" />,
    accepted: <CheckCircle fontSize="small" />,
    enrolled: <School fontSize="small" />,
    waitlisted: <AccessTime fontSize="small" />,
    rejected: <PriorityHigh fontSize="small" />,
};

const GLASS_BG = 'rgba(30, 30, 46, 0.75)';
const GLASS_BORDER = 'rgba(255, 255, 255, 0.08)';
const CARD_BG = 'rgba(40, 40, 60, 0.6)';

// --------------- KANBAN CARD ---------------
const DraggableCard = ({ app, onClick }: { app: PipelineColumn['applications'][0]; onClick: () => void }) => {
    const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: app.id });
    const style = {
        transform: CSS.Transform.toString(transform),
        transition,
        opacity: isDragging ? 0.4 : 1,
    };

    return (
        <Paper
            ref={setNodeRef}
            style={style}
            {...attributes}
            {...listeners}
            onClick={onClick}
            sx={{
                p: 1.5,
                mb: 1,
                bgcolor: CARD_BG,
                backdropFilter: 'blur(10px)',
                border: `1px solid ${GLASS_BORDER}`,
                borderRadius: 2,
                cursor: 'grab',
                transition: 'all 0.2s ease',
                '&:hover': {
                    bgcolor: 'rgba(55, 55, 80, 0.7)',
                    transform: 'translateY(-2px)',
                    boxShadow: '0 8px 24px rgba(0,0,0,0.3)',
                    borderColor: 'rgba(99, 102, 241, 0.4)',
                },
            }}
        >
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 0.5 }}>
                <Typography variant="subtitle2" sx={{ color: '#e2e8f0', fontWeight: 600, fontSize: '0.82rem' }}>
                    {app.name}
                </Typography>
                {app.priority === 'high' && (
                    <PriorityHigh sx={{ fontSize: 16, color: '#f97316' }} />
                )}
            </Box>
            <Typography variant="caption" sx={{ color: '#94a3b8', display: 'block', mb: 1 }}>
                {app.grade}
            </Typography>
            <Box sx={{ display: 'flex', gap: 0.5 }}>
                <Chip
                    size="small"
                    icon={<Description sx={{ fontSize: '14px !important' }} />}
                    label={app.docs_complete ? 'Docs ✓' : 'Docs ✗'}
                    sx={{
                        height: 22,
                        fontSize: '0.68rem',
                        bgcolor: app.docs_complete ? 'rgba(16, 185, 129, 0.15)' : 'rgba(239, 68, 68, 0.15)',
                        color: app.docs_complete ? '#34d399' : '#f87171',
                        border: `1px solid ${app.docs_complete ? 'rgba(16, 185, 129, 0.3)' : 'rgba(239, 68, 68, 0.3)'}`,
                        '& .MuiChip-icon': { color: 'inherit' },
                    }}
                />
                <Chip
                    size="small"
                    icon={<AttachMoney sx={{ fontSize: '14px !important' }} />}
                    label={app.fee_paid ? 'Paid' : 'Unpaid'}
                    sx={{
                        height: 22,
                        fontSize: '0.68rem',
                        bgcolor: app.fee_paid ? 'rgba(16, 185, 129, 0.15)' : 'rgba(245, 158, 11, 0.15)',
                        color: app.fee_paid ? '#34d399' : '#fbbf24',
                        border: `1px solid ${app.fee_paid ? 'rgba(16, 185, 129, 0.3)' : 'rgba(245, 158, 11, 0.3)'}`,
                        '& .MuiChip-icon': { color: 'inherit' },
                    }}
                />
            </Box>
        </Paper>
    );
};

// --------------- KANBAN COLUMN ---------------
const KanbanColumn = ({ column, children }: { column: PipelineColumn; children: React.ReactNode }) => {
    const { setNodeRef, isOver } = useDroppable({ id: column.stage });
    const color = STAGE_COLORS[column.stage] || '#64748b';

    return (
        <Box
            ref={setNodeRef}
            sx={{
                minWidth: 260,
                maxWidth: 260,
                display: 'flex',
                flexDirection: 'column',
                bgcolor: isOver ? alpha(color, 0.12) : 'rgba(20, 20, 35, 0.5)',
                backdropFilter: 'blur(12px)',
                border: `1px solid ${isOver ? alpha(color, 0.5) : GLASS_BORDER}`,
                borderRadius: 3,
                transition: 'all 0.3s ease',
                overflow: 'hidden',
            }}
        >
            <Box sx={{
                px: 2, py: 1.5,
                background: `linear-gradient(135deg, ${alpha(color, 0.25)}, ${alpha(color, 0.08)})`,
                borderBottom: `1px solid ${GLASS_BORDER}`,
                display: 'flex', alignItems: 'center', gap: 1,
            }}>
                <Box sx={{ color, display: 'flex' }}>
                    {STAGE_ICONS[column.stage]}
                </Box>
                <Typography sx={{
                    textTransform: 'capitalize', fontWeight: 700, fontSize: '0.82rem',
                    color: '#e2e8f0', flex: 1,
                }}>
                    {column.stage}
                </Typography>
                <Badge
                    badgeContent={column.count}
                    sx={{
                        '& .MuiBadge-badge': {
                            bgcolor: color, color: '#fff', fontWeight: 700,
                            fontSize: '0.7rem', minWidth: 22, height: 22, borderRadius: 11,
                        },
                    }}
                />
            </Box>
            <Box sx={{ p: 1, flexGrow: 1, minHeight: 120, overflowY: 'auto', maxHeight: 'calc(100vh - 340px)' }}>
                {children}
            </Box>
        </Box>
    );
};

// --------------- STAT CARD ---------------
const GlassStatCard = ({ title, value, subtitle, icon, color, trend }: {
    title: string; value: string | number; subtitle?: string;
    icon: React.ReactElement; color: string; trend?: string;
}) => (
    <Paper sx={{
        p: 2.5, bgcolor: GLASS_BG, backdropFilter: 'blur(16px)',
        border: `1px solid ${GLASS_BORDER}`, borderRadius: 3,
        transition: 'all 0.3s ease',
        '&:hover': { transform: 'translateY(-4px)', boxShadow: `0 12px 40px ${alpha(color, 0.2)}`, borderColor: alpha(color, 0.3) },
    }}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <Box>
                <Typography sx={{ color: '#94a3b8', fontSize: '0.75rem', fontWeight: 500, mb: 0.5, textTransform: 'uppercase', letterSpacing: 1 }}>
                    {title}
                </Typography>
                <Typography sx={{ color: '#f1f5f9', fontSize: '1.8rem', fontWeight: 800, lineHeight: 1.1 }}>
                    {value}
                </Typography>
                {subtitle && <Typography sx={{ color: '#64748b', fontSize: '0.72rem', mt: 0.5 }}>{subtitle}</Typography>}
                {trend && <Chip size="small" label={trend} icon={<TrendingUp sx={{ fontSize: '14px !important' }} />} sx={{
                    mt: 1, height: 22, fontSize: '0.68rem',
                    bgcolor: 'rgba(16, 185, 129, 0.15)', color: '#34d399', border: '1px solid rgba(16, 185, 129, 0.3)',
                    '& .MuiChip-icon': { color: '#34d399' },
                }} />}
            </Box>
            <Avatar sx={{
                bgcolor: alpha(color, 0.15), width: 48, height: 48,
                border: `2px solid ${alpha(color, 0.3)}`,
            }}>
                {icon}
            </Avatar>
        </Box>
    </Paper>
);

// --------------- FUNNEL BAR ---------------
const FunnelBar = ({ label, value, max, color }: { label: string; value: number; max: number; color: string }) => (
    <Box sx={{ mb: 1.5 }}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.5 }}>
            <Typography sx={{ color: '#e2e8f0', fontSize: '0.78rem', fontWeight: 500 }}>{label}</Typography>
            <Typography sx={{ color, fontSize: '0.78rem', fontWeight: 700 }}>{value}</Typography>
        </Box>
        <Box sx={{
            height: 8, borderRadius: 4, bgcolor: 'rgba(255,255,255,0.06)', overflow: 'hidden',
        }}>
            <Box sx={{
                height: '100%', borderRadius: 4,
                width: `${Math.max((value / max) * 100, 2)}%`,
                background: `linear-gradient(90deg, ${color}, ${alpha(color, 0.6)})`,
                transition: 'width 1s ease',
            }} />
        </Box>
    </Box>
);

// ================ MAIN DASHBOARD ================
export default function AdmissionsDashboard() {
    const [pipeline, setPipeline] = useState<PipelineColumn[]>([]);
    const [funnel, setFunnel] = useState<FunnelData | null>(null);
    const [applications, setApplications] = useState<Application[]>([]);
    const [selectedApp, setSelectedApp] = useState<Application | null>(null);
    const [loading, setLoading] = useState(true);
    const [activeId, setActiveId] = useState<string | null>(null);
    const [tab, setTab] = useState(0);
    const [searchTerm, setSearchTerm] = useState('');

    const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 8 } }));

    const fetchData = useCallback(async () => {
        setLoading(true);
        try {
            const [pipelineRes, funnelRes, appsRes] = await Promise.all([
                apiClient.get('/admissions/pipeline'),
                apiClient.get('/admissions/funnel'),
                apiClient.get('/admissions/applications'),
            ]);
            setPipeline(pipelineRes.data);
            setFunnel(funnelRes.data);
            setApplications(appsRes.data);
        } catch (_) {
            // Silently handle — will show skeletons
        }
        setLoading(false);
    }, []);

    useEffect(() => { fetchData(); }, [fetchData]);

    const handleDragStart = (e: DragStartEvent) => setActiveId(e.active.id as string);

    const handleDragEnd = async (e: DragEndEvent) => {
        setActiveId(null);
        const { active, over } = e;
        if (!over) return;

        const appId = active.id as string;
        const targetStage = over.id as string;

        // Find source stage
        const srcCol = pipeline.find(c => c.applications.some(a => a.id === appId));
        if (!srcCol || srcCol.stage === targetStage) return;

        // Optimistic UI update
        setPipeline(prev => prev.map(col => {
            if (col.stage === srcCol.stage) {
                return { ...col, count: col.count - 1, applications: col.applications.filter(a => a.id !== appId) };
            }
            if (col.stage === targetStage) {
                const moved = srcCol.applications.find(a => a.id === appId)!;
                return { ...col, count: col.count + 1, applications: [...col.applications, moved] };
            }
            return col;
        }));

        // Persist stage change
        try {
            await apiClient.patch(`/admissions/applications/${appId}`, { stage: targetStage });
        } catch (_) { fetchData(); }
    };

    const openDetail = (id: string) => {
        const app = applications.find(a => a.id === id);
        if (app) setSelectedApp(app);
    };

    const activeApp = activeId ? pipeline.flatMap(c => c.applications).find(a => a.id === activeId) : null;

    const totalApps = pipeline.reduce((s, c) => s + c.count, 0);
    const enrolledCount = pipeline.find(c => c.stage === 'enrolled')?.count || 0;
    const acceptedCount = pipeline.find(c => c.stage === 'accepted')?.count || 0;
    const submittedCount = pipeline.find(c => c.stage === 'submitted')?.count || 0;

    return (
        <Box sx={{
            minHeight: 0,
            flex: 1,
            p: { xs: 1, sm: 2, md: 3 },
            fontFamily: '"Inter", "Roboto", sans-serif',
            overflow: 'auto',
        }}>
            {/* ===== HEADER ===== */}
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3, flexWrap: 'wrap', gap: 2 }}>
                <Box>
                    <Typography sx={{
                        fontSize: '1.7rem', fontWeight: 800,
                        background: 'linear-gradient(135deg, #6366f1, #8b5cf6, #a78bfa)',
                        WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent',
                    }}>
                        Admissions Pipeline
                    </Typography>
                    <Typography sx={{ color: '#64748b', fontSize: '0.85rem', mt: 0.3 }}>
                        {new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}
                    </Typography>
                </Box>
                <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
                    <TextField
                        size="small"
                        placeholder="Search applicants..."
                        value={searchTerm}
                        onChange={e => setSearchTerm(e.target.value)}
                        InputProps={{
                            startAdornment: <InputAdornment position="start"><Search sx={{ color: '#64748b', fontSize: 20 }} /></InputAdornment>,
                        }}
                        sx={{
                            width: { xs: '100%', sm: 240 },
                            '& .MuiOutlinedInput-root': {
                                bgcolor: 'rgba(30, 30, 46, 0.8)', borderRadius: 2,
                                '& fieldset': { borderColor: GLASS_BORDER },
                                '&:hover fieldset': { borderColor: 'rgba(99, 102, 241, 0.4)' },
                                '&.Mui-focused fieldset': { borderColor: '#6366f1' },
                            },
                            '& input': { color: '#e2e8f0', fontSize: '0.85rem' },
                        }}
                    />
                    <Tooltip title="Refresh data">
                        <IconButton onClick={fetchData} sx={{ color: '#94a3b8', '&:hover': { color: '#6366f1' } }}>
                            <Refresh />
                        </IconButton>
                    </Tooltip>
                    <Button
                        variant="contained"
                        startIcon={<Add />}
                        sx={{
                            background: 'linear-gradient(135deg, #6366f1, #8b5cf6)',
                            borderRadius: 2, textTransform: 'none', fontWeight: 600,
                            boxShadow: '0 4px 16px rgba(99, 102, 241, 0.4)',
                            '&:hover': { background: 'linear-gradient(135deg, #4f46e5, #7c3aed)', transform: 'translateY(-1px)' },
                        }}
                    >
                        New Application
                    </Button>
                </Box>
            </Box>

            {/* ===== STAT CARDS ===== */}
            <Grid container spacing={2} sx={{ mb: 3 }}>
                <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                    <GlassStatCard title="Total Applications" value={totalApps} subtitle="2025-2026 cycle"
                        icon={<PersonAdd sx={{ color: '#6366f1' }} />} color="#6366f1" trend="+12% vs last year" />
                </Grid>
                <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                    <GlassStatCard title="New Submissions" value={submittedCount} subtitle="Awaiting review"
                        icon={<Assignment sx={{ color: '#f59e0b' }} />} color="#f59e0b" />
                </Grid>
                <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                    <GlassStatCard title="Accepted" value={acceptedCount} subtitle="Pending enrollment"
                        icon={<CheckCircle sx={{ color: '#10b981' }} />} color="#10b981" />
                </Grid>
                <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                    <GlassStatCard title="Enrolled" value={enrolledCount} subtitle="Confirmed students"
                        icon={<School sx={{ color: '#059669' }} />} color="#059669" trend={`${funnel?.conversion_rates?.accepted_to_enrolled || 0}% rate`} />
                </Grid>
            </Grid>

            {/* ===== TABS ===== */}
            <Tabs
                value={tab}
                onChange={(_, v) => setTab(v)}
                sx={{
                    mb: 2,
                    '& .MuiTabs-indicator': { background: 'linear-gradient(90deg, #6366f1, #8b5cf6)', height: 3, borderRadius: 3 },
                    '& .MuiTab-root': { color: '#64748b', textTransform: 'none', fontWeight: 600, '&.Mui-selected': { color: '#e2e8f0' } },
                }}
            >
                <Tab label="Pipeline Board" />
                <Tab label="Analytics" />
                <Tab label="All Applications" />
            </Tabs>

            {/* ===== TAB 0: KANBAN ===== */}
            {tab === 0 && (
                <DndContext sensors={sensors} collisionDetection={closestCorners} onDragStart={handleDragStart} onDragEnd={handleDragEnd}>
                    <Box sx={{ display: 'flex', gap: 2, overflowX: 'auto', pb: 2, '::-webkit-scrollbar': { height: 8 }, '::-webkit-scrollbar-thumb': { bgcolor: '#374151', borderRadius: 4 } }}>
                        {loading ? (
                            Array.from({ length: 6 }).map((_, i) => (
                                <Box key={i} sx={{ minWidth: 260 }}>
                                    <Skeleton variant="rounded" width={260} height={400} sx={{ bgcolor: 'rgba(40,40,60,0.5)' }} />
                                </Box>
                            ))
                        ) : (
                            pipeline.map(col => (
                                <KanbanColumn key={col.stage} column={col}>
                                    <SortableContext items={col.applications.map(a => a.id)} strategy={verticalListSortingStrategy}>
                                        {col.applications.map(app => (
                                            <DraggableCard key={app.id} app={app} onClick={() => openDetail(app.id)} />
                                        ))}
                                        {col.applications.length === 0 && (
                                            <Box sx={{ p: 2, textAlign: 'center' }}>
                                                <Typography sx={{ color: '#475569', fontSize: '0.75rem', fontStyle: 'italic' }}>
                                                    Drop applications here
                                                </Typography>
                                            </Box>
                                        )}
                                    </SortableContext>
                                </KanbanColumn>
                            ))
                        )}
                    </Box>
                    <DragOverlay>
                        {activeApp && (
                            <Paper sx={{ p: 1.5, bgcolor: 'rgba(99, 102, 241, 0.2)', backdropFilter: 'blur(10px)', border: '2px solid #6366f1', borderRadius: 2, width: 244, boxShadow: '0 16px 48px rgba(0,0,0,0.5)' }}>
                                <Typography sx={{ color: '#e2e8f0', fontWeight: 600, fontSize: '0.82rem' }}>{activeApp.name}</Typography>
                                <Typography sx={{ color: '#94a3b8', fontSize: '0.72rem' }}>{activeApp.grade}</Typography>
                            </Paper>
                        )}
                    </DragOverlay>
                </DndContext>
            )}

            {/* ===== TAB 1: ANALYTICS ===== */}
            {tab === 1 && funnel && (
                <Grid container spacing={2}>
                    <Grid size={{ xs: 12, md: 6 }}>
                        <Paper sx={{ p: 3, bgcolor: GLASS_BG, backdropFilter: 'blur(16px)', border: `1px solid ${GLASS_BORDER}`, borderRadius: 3 }}>
                            <Typography sx={{ color: '#e2e8f0', fontWeight: 700, mb: 2.5, fontSize: '1rem' }}>Admissions Funnel</Typography>
                            <FunnelBar label="Inquiries" value={funnel.total_inquiries} max={funnel.total_inquiries} color="#6366f1" />
                            <FunnelBar label="Applications" value={funnel.total_applications} max={funnel.total_inquiries} color="#3b82f6" />
                            <FunnelBar label="Interviews" value={funnel.total_interviews} max={funnel.total_inquiries} color="#8b5cf6" />
                            <FunnelBar label="Accepted" value={funnel.total_accepted} max={funnel.total_inquiries} color="#10b981" />
                            <FunnelBar label="Enrolled" value={funnel.total_enrolled} max={funnel.total_inquiries} color="#059669" />
                        </Paper>
                    </Grid>
                    <Grid size={{ xs: 12, md: 6 }}>
                        <Paper sx={{ p: 3, bgcolor: GLASS_BG, backdropFilter: 'blur(16px)', border: `1px solid ${GLASS_BORDER}`, borderRadius: 3 }}>
                            <Typography sx={{ color: '#e2e8f0', fontWeight: 700, mb: 2.5, fontSize: '1rem' }}>Conversion Rates</Typography>
                            {Object.entries(funnel.conversion_rates || {}).map(([key, val]) => (
                                <Box key={key} sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', py: 1.5, borderBottom: `1px solid ${GLASS_BORDER}` }}>
                                    <Typography sx={{ color: '#94a3b8', fontSize: '0.82rem', textTransform: 'capitalize' }}>
                                        {key.replace(/_/g, ' → ').replace('to', '')}
                                    </Typography>
                                    <Chip size="small" label={`${val}%`} sx={{
                                        bgcolor: val >= 70 ? 'rgba(16, 185, 129, 0.15)' : val >= 50 ? 'rgba(245, 158, 11, 0.15)' : 'rgba(239, 68, 68, 0.15)',
                                        color: val >= 70 ? '#34d399' : val >= 50 ? '#fbbf24' : '#f87171',
                                        fontWeight: 700, height: 24,
                                    }} />
                                </Box>
                            ))}
                        </Paper>
                        <Paper sx={{ p: 3, mt: 2, bgcolor: GLASS_BG, backdropFilter: 'blur(16px)', border: `1px solid ${GLASS_BORDER}`, borderRadius: 3 }}>
                            <Typography sx={{ color: '#e2e8f0', fontWeight: 700, mb: 2, fontSize: '1rem' }}>By Source</Typography>
                            {(funnel.by_source || []).map(s => (
                                <Box key={s.source} sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', py: 1, borderBottom: `1px solid ${GLASS_BORDER}` }}>
                                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                        <Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: STAGE_COLORS[s.source] || '#6366f1' }} />
                                        <Typography sx={{ color: '#e2e8f0', fontSize: '0.82rem', textTransform: 'capitalize' }}>{s.source}</Typography>
                                    </Box>
                                    <Box sx={{ display: 'flex', gap: 2, alignItems: 'center' }}>
                                        <Typography sx={{ color: '#94a3b8', fontSize: '0.78rem' }}>{s.count} apps</Typography>
                                        <Typography sx={{ color: '#34d399', fontSize: '0.78rem', fontWeight: 600 }}>{s.enrolled} enrolled</Typography>
                                    </Box>
                                </Box>
                            ))}
                        </Paper>
                    </Grid>
                </Grid>
            )}

            {/* ===== TAB 2: TABLE ===== */}
            {tab === 2 && (
                <TableContainer component={Paper} sx={{ bgcolor: GLASS_BG, backdropFilter: 'blur(16px)', border: `1px solid ${GLASS_BORDER}`, borderRadius: 3 }}>
                    <Table size="small">
                        <TableHead>
                            <TableRow>
                                {['Student', 'Grade', 'Source', 'Stage', 'Documents', 'Fee', 'Applied', 'Actions'].map(h => (
                                    <TableCell key={h} sx={{ color: '#94a3b8', fontWeight: 700, fontSize: '0.75rem', borderBottom: `1px solid ${GLASS_BORDER}`, textTransform: 'uppercase' }}>{h}</TableCell>
                                ))}
                            </TableRow>
                        </TableHead>
                        <TableBody>
                            {applications.filter(a =>
                                !searchTerm || `${a.student_first_name} ${a.student_last_name}`.toLowerCase().includes(searchTerm.toLowerCase())
                            ).map(app => (
                                <TableRow key={app.id} hover sx={{
                                    cursor: 'pointer', '&:hover': { bgcolor: 'rgba(99, 102, 241, 0.06)' },
                                    '& td': { borderBottom: `1px solid ${GLASS_BORDER}` },
                                }} onClick={() => setSelectedApp(app)}>
                                    <TableCell sx={{ color: '#e2e8f0', fontWeight: 600, fontSize: '0.82rem' }}>
                                        {app.student_first_name} {app.student_last_name}
                                    </TableCell>
                                    <TableCell sx={{ color: '#94a3b8', fontSize: '0.8rem' }}>{app.grade_applying}</TableCell>
                                    <TableCell>
                                        <Chip size="small" label={app.source} sx={{ height: 22, fontSize: '0.68rem', bgcolor: 'rgba(99, 102, 241, 0.1)', color: '#a5b4fc', textTransform: 'capitalize' }} />
                                    </TableCell>
                                    <TableCell>
                                        <Chip size="small" label={app.stage} sx={{
                                            height: 22, fontSize: '0.68rem', fontWeight: 600, textTransform: 'capitalize',
                                            bgcolor: alpha(STAGE_COLORS[app.stage] || '#64748b', 0.15),
                                            color: STAGE_COLORS[app.stage] || '#94a3b8',
                                        }} />
                                    </TableCell>
                                    <TableCell>{app.documents_complete ? <CheckCircle sx={{ color: '#34d399', fontSize: 18 }} /> : <AccessTime sx={{ color: '#f59e0b', fontSize: 18 }} />}</TableCell>
                                    <TableCell>{app.fee_paid ? <CheckCircle sx={{ color: '#34d399', fontSize: 18 }} /> : <AccessTime sx={{ color: '#f59e0b', fontSize: 18 }} />}</TableCell>
                                    <TableCell sx={{ color: '#64748b', fontSize: '0.78rem' }}>{new Date(app.applied_at).toLocaleDateString()}</TableCell>
                                    <TableCell>
                                        <IconButton size="small" sx={{ color: '#94a3b8' }}><Visibility fontSize="small" /></IconButton>
                                        <IconButton size="small" sx={{ color: '#94a3b8' }}><Email fontSize="small" /></IconButton>
                                    </TableCell>
                                </TableRow>
                            ))}
                        </TableBody>
                    </Table>
                </TableContainer>
            )}

            {/* ===== DETAIL DIALOG ===== */}
            <Dialog
                open={!!selectedApp}
                onClose={() => setSelectedApp(null)}
                maxWidth="sm" fullWidth
                PaperProps={{
                    sx: {
                        bgcolor: '#1a1a2e', color: '#e2e8f0',
                        border: `1px solid ${GLASS_BORDER}`, borderRadius: 3,
                        backgroundImage: 'none',
                    },
                }}
            >
                {selectedApp && (
                    <>
                        <DialogTitle sx={{ borderBottom: `1px solid ${GLASS_BORDER}`, pb: 2 }}>
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                                <Avatar sx={{ bgcolor: alpha(STAGE_COLORS[selectedApp.stage] || '#6366f1', 0.2), color: STAGE_COLORS[selectedApp.stage] || '#6366f1', width: 48, height: 48 }}>
                                    {selectedApp.student_first_name[0]}{selectedApp.student_last_name[0]}
                                </Avatar>
                                <Box>
                                    <Typography sx={{ fontWeight: 700, fontSize: '1.1rem' }}>
                                        {selectedApp.student_first_name} {selectedApp.student_last_name}
                                    </Typography>
                                    <Typography sx={{ color: '#64748b', fontSize: '0.82rem' }}>{selectedApp.grade_applying}</Typography>
                                </Box>
                                <Chip label={selectedApp.stage} sx={{
                                    ml: 'auto', fontWeight: 600, textTransform: 'capitalize',
                                    bgcolor: alpha(STAGE_COLORS[selectedApp.stage] || '#64748b', 0.15),
                                    color: STAGE_COLORS[selectedApp.stage] || '#94a3b8',
                                }} />
                            </Box>
                        </DialogTitle>
                        <DialogContent sx={{ pt: 3 }}>
                            <Grid container spacing={2}>
                                <Grid size={{ xs: 6 }}>
                                    <Typography sx={{ color: '#64748b', fontSize: '0.72rem', textTransform: 'uppercase', letterSpacing: 0.5 }}>Parent</Typography>
                                    <Typography sx={{ fontWeight: 600, fontSize: '0.9rem' }}>{selectedApp.parent_name}</Typography>
                                </Grid>
                                <Grid size={{ xs: 6 }}>
                                    <Typography sx={{ color: '#64748b', fontSize: '0.72rem', textTransform: 'uppercase', letterSpacing: 0.5 }}>Email</Typography>
                                    <Typography sx={{ fontWeight: 600, fontSize: '0.9rem' }}>{selectedApp.parent_email}</Typography>
                                </Grid>
                                <Grid size={{ xs: 6 }}>
                                    <Typography sx={{ color: '#64748b', fontSize: '0.72rem', textTransform: 'uppercase', letterSpacing: 0.5 }}>Source</Typography>
                                    <Chip size="small" label={selectedApp.source} sx={{ mt: 0.5, bgcolor: 'rgba(99,102,241,0.1)', color: '#a5b4fc', textTransform: 'capitalize' }} />
                                </Grid>
                                <Grid size={{ xs: 6 }}>
                                    <Typography sx={{ color: '#64748b', fontSize: '0.72rem', textTransform: 'uppercase', letterSpacing: 0.5 }}>Priority</Typography>
                                    <Chip size="small" label={selectedApp.priority} sx={{
                                        mt: 0.5, textTransform: 'capitalize',
                                        bgcolor: selectedApp.priority === 'high' ? 'rgba(239,68,68,0.15)' : 'rgba(245,158,11,0.15)',
                                        color: selectedApp.priority === 'high' ? '#f87171' : '#fbbf24',
                                    }} />
                                </Grid>
                                <Grid size={{ xs: 6 }}>
                                    <Typography sx={{ color: '#64748b', fontSize: '0.72rem', textTransform: 'uppercase', letterSpacing: 0.5 }}>Documents</Typography>
                                    <Chip size="small" label={selectedApp.documents_complete ? 'Complete' : 'Pending'}
                                        icon={selectedApp.documents_complete ? <CheckCircle sx={{ fontSize: '14px !important' }} /> : <AccessTime sx={{ fontSize: '14px !important' }} />}
                                        sx={{ mt: 0.5, bgcolor: selectedApp.documents_complete ? 'rgba(16,185,129,0.15)' : 'rgba(245,158,11,0.15)', color: selectedApp.documents_complete ? '#34d399' : '#fbbf24', '& .MuiChip-icon': { color: 'inherit' } }} />
                                </Grid>
                                <Grid size={{ xs: 6 }}>
                                    <Typography sx={{ color: '#64748b', fontSize: '0.72rem', textTransform: 'uppercase', letterSpacing: 0.5 }}>Fee</Typography>
                                    <Chip size="small" label={selectedApp.fee_paid ? 'Paid' : 'Unpaid'}
                                        icon={selectedApp.fee_paid ? <CheckCircle sx={{ fontSize: '14px !important' }} /> : <AttachMoney sx={{ fontSize: '14px !important' }} />}
                                        sx={{ mt: 0.5, bgcolor: selectedApp.fee_paid ? 'rgba(16,185,129,0.15)' : 'rgba(245,158,11,0.15)', color: selectedApp.fee_paid ? '#34d399' : '#fbbf24', '& .MuiChip-icon': { color: 'inherit' } }} />
                                </Grid>
                                {selectedApp.notes && (
                                    <Grid size={{ xs: 12 }}>
                                        <Typography sx={{ color: '#64748b', fontSize: '0.72rem', textTransform: 'uppercase', letterSpacing: 0.5, mb: 0.5 }}>Notes</Typography>
                                        <Paper sx={{ p: 1.5, bgcolor: 'rgba(40,40,60,0.5)', border: `1px solid ${GLASS_BORDER}`, borderRadius: 2 }}>
                                            <Typography sx={{ fontSize: '0.85rem', color: '#cbd5e1' }}>{selectedApp.notes}</Typography>
                                        </Paper>
                                    </Grid>
                                )}
                            </Grid>
                        </DialogContent>
                        <DialogActions sx={{ borderTop: `1px solid ${GLASS_BORDER}`, p: 2 }}>
                            <Button onClick={() => setSelectedApp(null)} sx={{ color: '#94a3b8' }}>Close</Button>
                            <Button variant="contained" sx={{ background: 'linear-gradient(135deg, #6366f1, #8b5cf6)', textTransform: 'none', fontWeight: 600 }}>
                                Move to Next Stage
                            </Button>
                        </DialogActions>
                    </>
                )}
            </Dialog>
        </Box>
    );
}
