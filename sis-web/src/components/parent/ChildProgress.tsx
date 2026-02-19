import React from 'react';
import {
    Box,
    Card,
    CardContent,
    Typography,
    Tabs,
    Tab,
    Avatar,
    Chip,
    LinearProgress,
    List,
    ListItem,
    ListItemText,
    Divider,
    Paper,
    Grid2,
    useTheme,
} from '@mui/material';
import {
    TrendingUp,
    TrendingDown,
    TrendingFlat,
    School,
    CheckCircle,
    Warning,
    Comment,
} from '@mui/icons-material';
import { useChildProgress, useChildGrades } from '../../hooks/useParentData';
import { Child, SubjectProgress, TeacherComment, StandardMastery } from '../../types/parent';

interface ChildProgressProps {
    children: Child[];
    selectedChildId: string;
    onChildChange: (childId: string) => void;
}

interface TabPanelProps {
    children?: React.ReactNode;
    index: number;
    value: number;
}

function TabPanel(props: TabPanelProps) {
    const { children, value, index, ...other } = props;
    return (
        <div role="tabpanel" hidden={value !== index} {...other}>
            {value === index && <Box sx={{ p: 2 }}>{children}</Box>}
        </div>
    );
}

// GPA Trend Chart Component (Simple CSS-based visualization)
const GPATrendChart: React.FC<{ data: number[] }> = ({ data }) => {
    const theme = useTheme();
    const max = Math.max(...data, 4.0);
    const min = Math.min(...data, 0);
    const range = max - min || 1;

    return (
        <Box sx={{ display: 'flex', alignItems: 'flex-end', height: 80, gap: 1, mt: 1 }}>
            {data.map((value, index) => {
                const height = ((value - min) / range) * 100;
                const isHighest = value === Math.max(...data);
                return (
                    <Box
                        key={index}
                        sx={{
                            flex: 1,
                            height: `${height}%`,
                            bgcolor: isHighest ? theme.palette.success.main : theme.palette.primary.main,
                            borderRadius: 1,
                            position: 'relative',
                            minWidth: 20,
                            transition: 'height 0.3s ease',
                        }}
                        title={`Month ${index + 1}: ${value.toFixed(2)}`}
                    >
                        <Typography
                            variant="caption"
                            sx={{
                                position: 'absolute',
                                top: -18,
                                left: '50%',
                                transform: 'translateX(-50%)',
                                fontSize: '0.65rem',
                                fontWeight: isHighest ? 'bold' : 'normal',
                            }}
                        >
                            {value.toFixed(1)}
                        </Typography>
                    </Box>
                );
            })}
        </Box>
    );
};

// Standards Mastery Visualization
const StandardsMastery: React.FC<{ standards: StandardMastery[] }> = ({ standards }) => {
    const getColor = (level: string) => {
        switch (level) {
            case 'mastered': return 'success';
            case 'proficient': return 'info';
            case 'developing': return 'warning';
            default: return 'error';
        }
    };

    return (
        <Box sx={{ mt: 2 }}>
            <Typography variant="subtitle2" gutterBottom>Standards Mastery</Typography>
            {standards.slice(0, 4).map((standard, idx) => (
                <Box key={idx} sx={{ mb: 1.5 }}>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.5 }}>
                        <Typography variant="caption" noWrap sx={{ maxWidth: '70%' }}>
                            {standard.standard}
                        </Typography>
                        <Chip
                            size="small"
                            label={standard.masteryLevel.replace('_', ' ')}
                            color={getColor(standard.masteryLevel) as 'success' | 'info' | 'warning' | 'error'}
                            sx={{ fontSize: '0.6rem', height: 18 }}
                        />
                    </Box>
                    <LinearProgress
                        variant="determinate"
                        value={standard.score}
                        color={getColor(standard.masteryLevel) as 'success' | 'info' | 'warning' | 'error'}
                        sx={{ height: 6, borderRadius: 3 }}
                    />
                </Box>
            ))}
        </Box>
    );
};

// Subject Card Component
const SubjectCard: React.FC<{ subject: SubjectProgress }> = ({ subject }) => {
    const theme = useTheme();
    const getTrendIcon = () => {
        switch (subject.trend) {
            case 'up': return <TrendingUp fontSize="small" color="success" />;
            case 'down': return <TrendingDown fontSize="small" color="error" />;
            default: return <TrendingFlat fontSize="small" color="disabled" />;
        }
    };

    const getGradeColor = (grade: string) => {
        if (grade.startsWith('A')) return theme.palette.success.main;
        if (grade.startsWith('B')) return theme.palette.info.main;
        if (grade.startsWith('C')) return theme.palette.warning.main;
        return theme.palette.error.main;
    };

    return (
        <Paper variant="outlined" sx={{ p: 2, mb: 2 }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <School fontSize="small" color="primary" />
                    <Typography variant="subtitle1" fontWeight="medium">{subject.subject}</Typography>
                </Box>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                    {getTrendIcon()}
                    <Typography
                        variant="h6"
                        sx={{ color: getGradeColor(subject.grade), fontWeight: 'bold' }}
                    >
                        {subject.grade}
                    </Typography>
                </Box>
            </Box>
            <LinearProgress
                variant="determinate"
                value={subject.percentage}
                sx={{ height: 8, borderRadius: 4, mb: 1 }}
            />
            <Typography variant="caption" color="textSecondary">
                {subject.percentage}% overall score
            </Typography>
            <StandardsMastery standards={subject.standards} />
        </Paper>
    );
};

// Teacher Comments Component
const TeacherComments: React.FC<{ comments: TeacherComment[] }> = ({ comments }) => {
    const getCommentIcon = (type: string) => {
        switch (type) {
            case 'positive': return <CheckCircle fontSize="small" color="success" />;
            case 'concern': return <Warning fontSize="small" color="warning" />;
            default: return <Comment fontSize="small" color="info" />;
        }
    };

    const getCommentColor = (type: string) => {
        switch (type) {
            case 'positive': return 'success.light';
            case 'concern': return 'warning.light';
            default: return 'info.light';
        }
    };

    if (comments.length === 0) {
        return (
            <Paper variant="outlined" sx={{ p: 2, textAlign: 'center' }}>
                <Typography variant="body2" color="textSecondary">No recent comments</Typography>
            </Paper>
        );
    }

    return (
        <List sx={{ p: 0 }}>
            {comments.map((comment, idx) => (
                <React.Fragment key={comment.id}>
                    <ListItem
                        alignItems="flex-start"
                        sx={{
                            bgcolor: getCommentColor(comment.type),
                            borderRadius: 1,
                            mb: 1,
                        }}
                    >
                        <Box sx={{ mr: 1.5, mt: 0.5 }}>{getCommentIcon(comment.type)}</Box>
                        <ListItemText
                            primary={
                                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                    <Typography variant="subtitle2">{comment.teacherName}</Typography>
                                    <Typography variant="caption" color="textSecondary">
                                        {new Date(comment.date).toLocaleDateString()}
                                    </Typography>
                                </Box>
                            }
                            secondary={
                                <>
                                    {comment.subject && (
                                        <Typography variant="caption" color="primary" display="block">
                                            {comment.subject}
                                        </Typography>
                                    )}
                                    <Typography variant="body2" color="textPrimary">
                                        {comment.comment}
                                    </Typography>
                                </>
                            }
                        />
                    </ListItem>
                </React.Fragment>
            ))}
        </List>
    );
};

// Recent Grades Component
const RecentGrades: React.FC<{ childId: string }> = ({ childId }) => {
    const { data: grades, isLoading } = useChildGrades(childId, 5);

    if (isLoading) {
        return <LinearProgress sx={{ my: 2 }} />;
    }

    if (!grades || grades.length === 0) {
        return (
            <Paper variant="outlined" sx={{ p: 2, textAlign: 'center' }}>
                <Typography variant="body2" color="textSecondary">No recent grades</Typography>
            </Paper>
        );
    }

    return (
        <List sx={{ p: 0 }}>
            {grades.map((grade, idx) => (
                <React.Fragment key={grade.id}>
                    <ListItem sx={{ px: 0 }}>
                        <ListItemText
                            primary={
                                <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                                    <Typography variant="body2" fontWeight="medium">{grade.assessmentName}</Typography>
                                    <Typography variant="body2" color={grade.percentage >= 70 ? 'success.main' : grade.percentage >= 60 ? 'warning.main' : 'error.main'}>
                                        {grade.score}/{grade.maxScore} ({grade.grade})
                                    </Typography>
                                </Box>
                            }
                            secondary={`${grade.subject} • ${new Date(grade.date).toLocaleDateString()}`}
                        />
                    </ListItem>
                    {idx < grades.length - 1 && <Divider />}
                </React.Fragment>
            ))}
        </List>
    );
};

export const ChildProgress: React.FC<ChildProgressProps> = ({
    children,
    selectedChildId,
    onChildChange,
}) => {
    const theme = useTheme();
    const selectedIndex = children.findIndex(c => c.id === selectedChildId);
    const { data: progress, isLoading } = useChildProgress(selectedChildId);

    const handleTabChange = (_: React.SyntheticEvent, newValue: number) => {
        onChildChange(children[newValue].id);
    };

    if (children.length === 0) {
        return (
            <Card>
                <CardContent>
                    <Typography variant="body1" color="textSecondary" align="center">
                        No children found
                    </Typography>
                </CardContent>
            </Card>
        );
    }

    return (
        <Card>
            <CardContent>
                {/* Child Selector Tabs */}
                {children.length > 1 && (
                    <Tabs
                        value={selectedIndex >= 0 ? selectedIndex : 0}
                        onChange={handleTabChange}
                        variant="scrollable"
                        scrollButtons="auto"
                        sx={{ mb: 2, borderBottom: 1, borderColor: 'divider' }}
                    >
                        {children.map((child) => (
                            <Tab
                                key={child.id}
                                label={
                                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                        <Avatar
                                            src={child.photoUrl}
                                            alt={child.name}
                                            sx={{ width: 24, height: 24 }}
                                        >
                                            {child.name.charAt(0)}
                                        </Avatar>
                                        <Typography variant="body2">{child.name}</Typography>
                                    </Box>
                                }
                            />
                        ))}
                    </Tabs>
                )}

                {isLoading ? (
                    <Box sx={{ py: 4 }}>
                        <LinearProgress />
                    </Box>
                ) : progress ? (
                    <Box>
                        {/* Academic Summary Cards */}
                        <Grid container spacing={2} sx={{ mb: 3 }}>
                            <Grid item xs={12} sm={6} md={3}>
                                <Paper variant="outlined" sx={{ p: 2, textAlign: 'center' }}>
                                    <Typography variant="h4" color="primary" fontWeight="bold">
                                        {progress.gpa.toFixed(2)}
                                    </Typography>
                                    <Typography variant="caption" color="textSecondary">Current GPA</Typography>
                                    <GPATrendChart data={progress.gpaTrend} />
                                </Paper>
                            </Grid>
                            <Grid item xs={12} sm={6} md={3}>
                                <Paper variant="outlined" sx={{ p: 2, textAlign: 'center' }}>
                                    <Typography variant="h4" color="success.main" fontWeight="bold">
                                        {progress.attendanceRate}%
                                    </Typography>
                                    <Typography variant="caption" color="textSecondary">Attendance</Typography>
                                    <LinearProgress
                                        variant="determinate"
                                        value={progress.attendanceRate}
                                        color="success"
                                        sx={{ mt: 1, height: 8, borderRadius: 4 }}
                                    />
                                </Paper>
                            </Grid>
                            <Grid item xs={12} sm={6} md={3}>
                                <Paper variant="outlined" sx={{ p: 2, textAlign: 'center' }}>
                                    <Typography variant="h4" color="info.main" fontWeight="bold">
                                        {progress.assignmentCompletionRate}%
                                    </Typography>
                                    <Typography variant="caption" color="textSecondary">Assignment Completion</Typography>
                                    <LinearProgress
                                        variant="determinate"
                                        value={progress.assignmentCompletionRate}
                                        color="info"
                                        sx={{ mt: 1, height: 8, borderRadius: 4 }}
                                    />
                                </Paper>
                            </Grid>
                            <Grid item xs={12} sm={6} md={3}>
                                <Paper variant="outlined" sx={{ p: 2, textAlign: 'center' }}>
                                    <Typography variant="h4" color="secondary.main" fontWeight="bold">
                                        {progress.subjects.length}
                                    </Typography>
                                    <Typography variant="caption" color="textSecondary">Subjects</Typography>
                                </Paper>
                            </Grid>
                        </Grid>

                        {/* Subject Breakdown */}
                        <Typography variant="h6" gutterBottom>Subject Performance</Typography>
                        <Grid2 container spacing={2}>
                            {progress.subjects.map((subject) => (
                                <Grid2 size={{ xs: 12, md: 6 }} key={subject.subject}>
                                    <SubjectCard subject={subject} />
                                </Grid2>
                            ))}
                        </Grid2>

                        {/* Recent Grades & Teacher Comments */}
                        <Grid2 container spacing={3} sx={{ mt: 2 }}>
                            <Grid2 size={{ xs: 12, md: 6 }}>
                                <Typography variant="h6" gutterBottom>Recent Grades</Typography>
                                <RecentGrades childId={selectedChildId} />
                            </Grid2>
                            <Grid2 size={{ xs: 12, md: 6 }}>
                                <Typography variant="h6" gutterBottom>Teacher Comments</Typography>
                                <TeacherComments comments={progress.teacherComments} />
                            </Grid2>
                        </Grid2>
                    </Box>
                ) : (
                    <Typography variant="body1" color="error" align="center">
                        Failed to load progress data
                    </Typography>
                )}
            </CardContent>
        </Card>
    );
};

export default ChildProgress;
