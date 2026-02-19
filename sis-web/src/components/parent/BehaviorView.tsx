import React from 'react';
import {
    Box,
    Card,
    CardContent,
    Typography,
    Grid2,
    Paper,
    Chip,
    List,
    ListItem,
    ListItemText,
    ListItemIcon,
    LinearProgress,
    Avatar,
    Divider,
    Alert,
    useTheme,
} from '@mui/material';
import {
    EmojiEvents,
    Warning,
    Schedule,
    TrendingUp,
    TrendingDown,
    TrendingFlat,
    CheckCircle,
    Flag,
    SentimentVerySatisfied,
    SentimentVeryDissatisfied,
} from '@mui/icons-material';
import { useBehaviorSummary } from '../../hooks/useParentData';
import { Child, BehaviorRecord, Detention, ImprovementPlan } from '../../types/parent';

interface BehaviorViewProps {
    children: Child[];
    selectedChildId: string;
    onChildChange: (childId: string) => void;
}

// Merit Points Card
const MeritPointsCard: React.FC<{ totalPoints: number }> = ({ totalPoints }) => {
    const theme = useTheme();
    const level = totalPoints >= 100 ? 'Gold' : totalPoints >= 50 ? 'Silver' : totalPoints >= 20 ? 'Bronze' : 'Starter';
    const color = totalPoints >= 100 ? '#FFD700' : totalPoints >= 50 ? '#C0C0C0' : totalPoints >= 20 ? '#CD7F32' : theme.palette.primary.main;

    return (
        <Paper
            variant="outlined"
            sx={{
                p: 3,
                textAlign: 'center',
                background: `linear-gradient(135deg, ${color}20 0%, ${color}40 100%)`,
                borderColor: color,
            }}
        >
            <EmojiEvents sx={{ fontSize: 48, color }} />
            <Typography variant="h3" fontWeight="bold" color="primary.main">
                {totalPoints}
            </Typography>
            <Typography variant="subtitle1" fontWeight="medium">
                Merit Points
            </Typography>
            <Chip
                label={level}
                size="small"
                sx={{
                    mt: 1,
                    bgcolor: color,
                    color: totalPoints >= 20 ? 'white' : 'inherit',
                    fontWeight: 'bold',
                }}
            />
        </Paper>
    );
};

// Behavior Record Item
const BehaviorRecordItem: React.FC<{ record: BehaviorRecord; type: 'positive' | 'negative' }> = ({ record, type }) => {
    const isPositive = type === 'positive';

    return (
        <ListItem
            sx={{
                bgcolor: isPositive ? 'success.light' : 'error.light',
                borderRadius: 1,
                mb: 1,
            }}
        >
            <ListItemIcon>
                {isPositive ? (
                    <SentimentVerySatisfied color="success" />
                ) : (
                    <SentimentVeryDissatisfied color="error" />
                )}
            </ListItemIcon>
            <ListItemText
                primary={
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <Typography variant="subtitle2">{record.category}</Typography>
                        <Chip
                            size="small"
                            label={`${isPositive ? '+' : ''}${record.points} pts`}
                            color={isPositive ? 'success' : 'error'}
                        />
                    </Box>
                }
                secondary={
                    <>
                        <Typography variant="body2" display="block">
                            {record.description}
                        </Typography>
                        <Typography variant="caption" color="textSecondary">
                            {record.teacherName} • {record.location} • {new Date(record.date).toLocaleDateString()}
                        </Typography>
                    </>
                }
            />
        </ListItem>
    );
};

// Detention Card
const DetentionCard: React.FC<{ detention: Detention }> = ({ detention }) => {
    const getStatusColor = (status: string) => {
        switch (status) {
            case 'completed': return 'success';
            case 'skipped': return 'error';
            default: return 'warning';
        }
    };

    return (
        <Paper variant="outlined" sx={{ p: 2, mb: 1, borderLeft: 4, borderColor: 'warning.main' }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <Typography variant="subtitle2">Detention</Typography>
                <Chip
                    size="small"
                    label={detention.status}
                    color={getStatusColor(detention.status) as 'success' | 'error' | 'warning'}
                />
            </Box>
            <Typography variant="body2" color="textSecondary">
                {new Date(detention.date).toLocaleDateString()} at {detention.time}
            </Typography>
            <Typography variant="body2">
                Duration: {detention.duration} minutes
            </Typography>
            <Typography variant="caption" color="textSecondary">
                Supervisor: {detention.supervisor}
            </Typography>
            <Typography variant="body2" sx={{ mt: 1, fontStyle: 'italic' }}>
                Reason: {detention.reason}
            </Typography>
        </Paper>
    );
};

// Improvement Plan Card
const ImprovementPlanCard: React.FC<{ plan: ImprovementPlan }> = ({ plan }) => {
    return (
        <Paper variant="outlined" sx={{ p: 2, mb: 2 }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
                <Typography variant="subtitle1" fontWeight="medium">{plan.title}</Typography>
                <Chip
                    size="small"
                    label={`${plan.progress}%`}
                    color={plan.progress >= 75 ? 'success' : plan.progress >= 50 ? 'warning' : 'error'}
                />
            </Box>
            <Typography variant="body2" color="textSecondary" gutterBottom>
                {plan.description}
            </Typography>
            <LinearProgress
                variant="determinate"
                value={plan.progress}
                sx={{ height: 8, borderRadius: 4, mb: 2 }}
            />
            <Typography variant="subtitle2" gutterBottom>Goals:</Typography>
            <Box component="ul" sx={{ m: 0, pl: 2 }}>
                {plan.goals.map((goal, idx) => (
                    <li key={idx}>
                        <Typography variant="body2">{goal}</Typography>
                    </li>
                ))}
            </Box>
            <Typography variant="caption" color="textSecondary" display="block" sx={{ mt: 1 }}>
                Supervised by: {plan.teacherName}
            </Typography>
            <Typography variant="caption" color="textSecondary" display="block">
                {new Date(plan.startDate).toLocaleDateString()} - {new Date(plan.endDate).toLocaleDateString()}
            </Typography>
        </Paper>
    );
};

// Stats Card
const StatCard: React.FC<{ title: string; value: number; icon: React.ReactNode; color: string }> = ({
    title,
    value,
    icon,
    color,
}) => (
    <Paper variant="outlined" sx={{ p: 2, textAlign: 'center' }}>
        <Box sx={{ color, mb: 1 }}>{icon}</Box>
        <Typography variant="h4" fontWeight="bold">{value}</Typography>
        <Typography variant="caption" color="textSecondary">{title}</Typography>
    </Paper>
);

export const BehaviorView: React.FC<BehaviorViewProps> = ({
    children,
    selectedChildId,
    onChildChange,
}) => {
    const theme = useTheme();
    const { data: behavior, isLoading } = useBehaviorSummary(selectedChildId);

    const selectedChild = children.find(c => c.id === selectedChildId);

    if (isLoading) {
        return (
            <Card>
                <CardContent>
                    <LinearProgress />
                </CardContent>
            </Card>
        );
    }

    if (!behavior) {
        return (
            <Card>
                <CardContent>
                    <Typography color="error" align="center">
                        Failed to load behavior data
                    </Typography>
                </CardContent>
            </Card>
        );
    }

    return (
        <Card>
            <CardContent>
                <Typography variant="h6" gutterBottom>
                    <Flag sx={{ mr: 1, verticalAlign: 'middle' }} />
                    Behavior & Conduct
                    {selectedChild && (
                        <Typography component="span" variant="body1" color="textSecondary" sx={{ ml: 2 }}>
                            - {selectedChild.name}
                        </Typography>
                    )}
                </Typography>

                {/* Merit Points & Stats */}
                <Grid2 container spacing={2} sx={{ mb: 3 }}>
                    <Grid2 size={{ xs: 12, sm: 6, md: 3 }}>
                        <MeritPointsCard totalPoints={behavior.totalMeritPoints} />
                    </Grid2>
                    <Grid2 size={{ xs: 6, sm: 3, md: 3 }}>
                        <StatCard
                            title="Positive Behaviors"
                            value={behavior.positiveBehaviors}
                            icon={<TrendingUp sx={{ fontSize: 32 }} />}
                            color={theme.palette.success.main}
                        />
                    </Grid2>
                    <Grid2 size={{ xs: 6, sm: 3, md: 3 }}>
                        <StatCard
                            title="Incidents"
                            value={behavior.negativeBehaviors}
                            icon={<TrendingDown sx={{ fontSize: 32 }} />}
                            color={theme.palette.error.main}
                        />
                    </Grid2>
                    <Grid2 size={{ xs: 12, sm: 6, md: 3 }}>
                        <Paper variant="outlined" sx={{ p: 2, height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
                            <Typography variant="subtitle2" align="center" gutterBottom>
                                Behavior Ratio
                            </Typography>
                            {behavior.positiveBehaviors + behavior.negativeBehaviors > 0 ? (
                                <>
                                    <LinearProgress
                                        variant="determinate"
                                        value={(behavior.positiveBehaviors / (behavior.positiveBehaviors + behavior.negativeBehaviors)) * 100}
                                        color="success"
                                        sx={{ height: 10, borderRadius: 5 }}
                                    />
                                    <Typography variant="caption" align="center" display="block" sx={{ mt: 1 }}>
                                        {Math.round((behavior.positiveBehaviors / (behavior.positiveBehaviors + behavior.negativeBehaviors)) * 100)}% Positive
                                    </Typography>
                                </>
                            ) : (
                                <Typography variant="body2" align="center" color="textSecondary">
                                    No records yet
                                </Typography>
                            )}
                        </Paper>
                    </Grid2>
                </Grid2>

                <Grid container spacing={3}>
                    {/* Recent Positive Behaviors */}
                    <Grid item xs={12} md={6}>
                        <Typography variant="subtitle1" gutterBottom sx={{ color: 'success.main' }}>
                            <SentimentVerySatisfied sx={{ mr: 0.5, verticalAlign: 'middle' }} />
                            Recent Positive Behaviors
                        </Typography>
                        {behavior.recentPositive.length > 0 ? (
                            <List sx={{ p: 0 }}>
                                {behavior.recentPositive.map((record) => (
                                    <BehaviorRecordItem key={record.id} record={record} type="positive" />
                                ))}
                            </List>
                        ) : (
                            <Paper variant="outlined" sx={{ p: 3, textAlign: 'center' }}>
                                <Typography variant="body2" color="textSecondary">
                                    No recent positive behaviors recorded
                                </Typography>
                            </Paper>
                        )}
                    </Grid>

                    {/* Recent Incidents */}
                    <Grid item xs={12} md={6}>
                        <Typography variant="subtitle1" gutterBottom sx={{ color: 'error.main' }}>
                            <SentimentVeryDissatisfied sx={{ mr: 0.5, verticalAlign: 'middle' }} />
                            Recent Incidents
                        </Typography>
                        {behavior.recentIncidents.length > 0 ? (
                            <List sx={{ p: 0 }}>
                                {behavior.recentIncidents.map((record) => (
                                    <BehaviorRecordItem key={record.id} record={record} type="negative" />
                                ))}
                            </List>
                        ) : (
                            <Paper variant="outlined" sx={{ p: 3, textAlign: 'center', bgcolor: 'success.light' }}>
                                <CheckCircle color="success" sx={{ mb: 1 }} />
                                <Typography variant="body1" color="success.main">
                                    Great job! No recent incidents.
                                </Typography>
                            </Paper>
                        )}
                    </Grid>
                </Grid>

                {/* Detentions */}
                {behavior.detentions.length > 0 && (
                    <Box sx={{ mt: 3 }}>
                        <Typography variant="subtitle1" gutterBottom>
                            <Schedule sx={{ mr: 0.5, verticalAlign: 'middle' }} />
                            Detention Schedule
                        </Typography>
                        <Grid container spacing={2}>
                            {behavior.detentions.map((detention) => (
                                <Grid item xs={12} sm={6} md={4} key={detention.id}>
                                    <DetentionCard detention={detention} />
                                </Grid>
                            ))}
                        </Grid>
                    </Box>
                )}

                {/* Improvement Plans */}
                {behavior.improvementPlans.length > 0 && (
                    <Box sx={{ mt: 3 }}>
                        <Alert severity="info" sx={{ mb: 2 }}>
                            <AlertTitle>Behavior Improvement Plans</AlertTitle>
                            Your child is working on the following improvement plans with their teachers.
                        </Alert>
                        <Grid container spacing={2}>
                            {behavior.improvementPlans.map((plan) => (
                                <Grid item xs={12} md={6} key={plan.id}>
                                    <ImprovementPlanCard plan={plan} />
                                </Grid>
                            ))}
                        </Grid>
                    </Box>
                )}

                {/* Child Selector */}
                {children.length > 1 && (
                    <Box sx={{ mt: 3 }}>
                        <Typography variant="subtitle2" gutterBottom>Select Child</Typography>
                        <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
                            {children.map((child) => (
                                <Chip
                                    key={child.id}
                                    label={child.name}
                                    onClick={() => onChildChange(child.id)}
                                    color={child.id === selectedChildId ? 'primary' : 'default'}
                                    variant={child.id === selectedChildId ? 'filled' : 'outlined'}
                                    avatar={<Avatar src={child.photoUrl}>{child.name.charAt(0)}</Avatar>}
                                />
                            ))}
                        </Box>
                    </Box>
                )}
            </CardContent>
        </Card>
    );
};

export default BehaviorView;
