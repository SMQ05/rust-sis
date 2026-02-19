import { useState, useMemo } from 'react';
import {
  Box,
  Typography,
  Card,
  CardContent,
  Grid,
  Paper,
  Chip,
  Tabs,
  Tab,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Button,
  Dialog,
  DialogTitle,
  DialogContent,
  IconButton,
  Skeleton,
  useTheme,
  useMediaQuery,
  Tooltip,
  Avatar,
} from '@mui/material';
import {
  TrendingUp,
  TrendingDown,
  TrendingFlat,
  School,
  CalendarToday,
  Close,
  Grade as GradeIcon,
  BarChart as BarChartIcon,
  CompareArrows,
} from '@mui/icons-material';
import {
  useMyGrades,
  type SubjectGrades as SubjectGradesType,
  type Grade as GradeType,
} from '../../hooks/useStudentData';

// Simple Line Chart Component (SVG-based)
const LineChart = ({ data, width = 300, height = 150 }: { data: number[]; width?: number; height?: number }) => {
  if (data.length < 2) return <Typography variant="caption" color="text.secondary">Not enough data</Typography>;

  const padding = 20;
  const chartWidth = width - 2 * padding;
  const chartHeight = height - 2 * padding;
  const maxValue = Math.max(...data, 100);
  const minValue = Math.min(...data, 0);
  const range = maxValue - minValue || 1;

  const points = data.map((value, index) => {
    const x = padding + (index / (data.length - 1)) * chartWidth;
    const y = padding + chartHeight - ((value - minValue) / range) * chartHeight;
    return `${x},${y}`;
  }).join(' ');

  return (
    <svg width={width} height={height} style={{ overflow: 'visible' }}>
      {/* Grid lines */}
      {[0, 25, 50, 75, 100].map((tick) => {
        const y = padding + chartHeight - ((tick - minValue) / range) * chartHeight;
        return (
          <g key={tick}>
            <line x1={padding} y1={y} x2={width - padding} y2={y} stroke="#e0e0e0" strokeDasharray="4" />
            <text x={padding - 5} y={y + 3} fontSize="10" textAnchor="end" fill="#999">
              {tick}
            </text>
          </g>
        );
      })}
      
      {/* Line */}
      <polyline
        fill="none"
        stroke="#4caf50"
        strokeWidth="2"
        points={points}
      />
      
      {/* Points */}
      {data.map((value, index) => {
        const x = padding + (index / (data.length - 1)) * chartWidth;
        const y = padding + chartHeight - ((value - minValue) / range) * chartHeight;
        return (
          <circle
            key={index}
            cx={x}
            cy={y}
            r="4"
            fill="#4caf50"
            stroke="white"
            strokeWidth="2"
          />
        );
      })}
    </svg>
  );
};

// Bar Chart Component
const BarChart = ({ data }: { data: { label: string; value: number; classAverage?: number }[] }) => {
  const maxValue = Math.max(...data.map((d) => Math.max(d.value, d.classAverage || 0)), 100);
  
  return (
    <Box sx={{ display: 'flex', alignItems: 'flex-end', gap: 2, height: 200, p: 2 }}>
      {data.map((item, index) => (
        <Box key={index} sx={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
          <Tooltip title={`Your score: ${item.value}%${item.classAverage ? `, Class avg: ${item.classAverage}%` : ''}`}>
            <Box sx={{ display: 'flex', gap: 0.5, alignItems: 'flex-end', height: 150 }}>
              {item.classAverage && (
                <Box
                  sx={{
                    width: 16,
                    height: `${(item.classAverage / maxValue) * 100}%`,
                    bgcolor: 'grey.300',
                    borderRadius: 1,
                  }}
                />
              )}
              <Box
                sx={{
                  width: 16,
                  height: `${(item.value / maxValue) * 100}%`,
                  bgcolor: item.value >= 70 ? 'success.main' : item.value >= 60 ? 'warning.main' : 'error.main',
                  borderRadius: 1,
                }}
              />
            </Box>
          </Tooltip>
          <Typography variant="caption" sx={{ mt: 1, fontSize: '0.65rem', textAlign: 'center', writingMode: 'vertical-rl' }}>
            {item.label}
          </Typography>
        </Box>
      ))}
    </Box>
  );
};

// Grade Letter Color
const getGradeColor = (letter: string): 'success' | 'warning' | 'error' | 'info' | 'default' => {
  if (['A+', 'A', 'A-'].includes(letter)) return 'success';
  if (['B+', 'B', 'B-'].includes(letter)) return 'info';
  if (['C+', 'C', 'C-'].includes(letter)) return 'warning';
  return 'error';
};

// Subject Card Component
const SubjectCard = ({ subject, onClick }: { subject: SubjectGradesType; onClick: () => void }) => {
  const TrendIcon = subject.trend === 'up' ? TrendingUp : subject.trend === 'down' ? TrendingDown : TrendingFlat;
  const trendColor = subject.trend === 'up' ? 'success' : subject.trend === 'down' ? 'error' : 'default';

  const gradeHistory = useMemo(() => {
    return subject.grades.map((g: GradeType) => g.percentage);
  }, [subject.grades]);

  return (
    <Card variant="outlined" sx={{ '&:hover': { boxShadow: 2 }, cursor: 'pointer', transition: 'box-shadow 0.2s' }} onClick={onClick}>
      <CardContent>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 2 }}>
          <Box>
            <Typography variant="h6" fontWeight="bold">
              {subject.subject}
            </Typography>
            <Typography variant="caption" color="text.secondary">
              {subject.teacher}
            </Typography>
          </Box>
          <Chip
            label={subject.letterGrade}
            color={getGradeColor(subject.letterGrade)}
            size="medium"
            sx={{ fontSize: '1.2rem', fontWeight: 'bold' }}
          />
        </Box>

        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
          <Box>
            <Typography variant="h4" fontWeight="bold" color="primary">
              {subject.currentGrade.toFixed(1)}%
            </Typography>
            <Typography variant="caption" color="text.secondary">
              Current Average
            </Typography>
          </Box>
          <Box sx={{ textAlign: 'right' }}>
            <TrendIcon color={trendColor as 'success' | 'error' | 'action'} />
            <Typography variant="caption" color="text.secondary" display="block">
              vs Class: {subject.classAverage.toFixed(1)}%
            </Typography>
          </Box>
        </Box>

        {gradeHistory.length > 1 && (
          <Box sx={{ display: 'flex', justifyContent: 'center' }}>
            <LineChart data={gradeHistory} width={250} height={100} />
          </Box>
        )}

        <Box sx={{ mt: 2 }}>
          <Typography variant="caption" color="text.secondary">
            {subject.grades.length} graded {subject.grades.length === 1 ? 'item' : 'items'}
          </Typography>
        </Box>
      </CardContent>
    </Card>
  );
};

// Grade Detail Dialog
const GradeDetailDialog = ({
  open,
  subject,
  onClose,
}: {
  open: boolean;
  subject: SubjectGradesType | null;
  onClose: () => void;
}) => {
  const [viewMode, setViewMode] = useState<'list' | 'chart'>('list');

  if (!subject) return null;

  const chartData = subject.grades.map((g) => ({
    label: g.assignmentTitle.substring(0, 15) + (g.assignmentTitle.length > 15 ? '...' : ''),
    value: g.percentage,
    classAverage: g.percentage - 5 + Math.random() * 10, // Simulated class average
  }));

  return (
    <Dialog open={open} onClose={onClose} maxWidth="md" fullWidth>
      <DialogTitle>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <Typography variant="h6">{subject.subject} - Grade Details</Typography>
          <IconButton onClick={onClose}>
            <Close />
          </IconButton>
        </Box>
      </DialogTitle>
      <DialogContent>
        <Box sx={{ display: 'flex', gap: 2, mb: 3 }}>
          <Card variant="outlined" sx={{ flex: 1, textAlign: 'center', p: 2 }}>
            <Typography variant="h3" fontWeight="bold" color="primary">
              {subject.currentGrade.toFixed(1)}%
            </Typography>
            <Typography variant="caption" color="text.secondary">Your Average</Typography>
          </Card>
          <Card variant="outlined" sx={{ flex: 1, textAlign: 'center', p: 2 }}>
            <Typography variant="h3" fontWeight="bold">
              {subject.letterGrade}
            </Typography>
            <Typography variant="caption" color="text.secondary">Letter Grade</Typography>
          </Card>
          <Card variant="outlined" sx={{ flex: 1, textAlign: 'center', p: 2 }}>
            <Typography variant="h3" fontWeight="bold" color="text.secondary">
              {subject.classAverage.toFixed(1)}%
            </Typography>
            <Typography variant="caption" color="text.secondary">Class Average</Typography>
          </Card>
        </Box>

        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
          <Typography variant="h6">Grade History</Typography>
          <Button
            size="small"
            startIcon={viewMode === 'list' ? <BarChart /> : <Grade />}
            onClick={() => setViewMode(viewMode === 'list' ? 'chart' : 'list')}
          >
            {viewMode === 'list' ? 'View Chart' : 'View List'}
          </Button>
        </Box>

        {viewMode === 'list' ? (
          <TableContainer component={Paper} variant="outlined">
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Assignment</TableCell>
                  <TableCell>Type</TableCell>
                  <TableCell align="center">Score</TableCell>
                  <TableCell align="center">%</TableCell>
                  <TableCell align="center">Grade</TableCell>
                  <TableCell>Date</TableCell>
                  <TableCell>Feedback</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {subject.grades.map((grade: GradeType) => (
                  <TableRow key={grade.id}>
                    <TableCell>{grade.assignmentTitle}</TableCell>
                    <TableCell>
                      <Chip label={grade.type} size="small" variant="outlined" />
                    </TableCell>
                    <TableCell align="center">
                      {grade.score}/{grade.maxScore}
                    </TableCell>
                    <TableCell align="center">
                      <Typography
                        fontWeight="bold"
                        color={grade.percentage >= 70 ? 'success.main' : grade.percentage >= 60 ? 'warning.main' : 'error.main'}
                      >
                        {grade.percentage.toFixed(1)}%
                      </Typography>
                    </TableCell>
                    <TableCell align="center">
                      <Chip
                        label={grade.letterGrade}
                        color={getGradeColor(grade.letterGrade)}
                        size="small"
                      />
                    </TableCell>
                    <TableCell>{new Date(grade.gradedAt).toLocaleDateString()}</TableCell>
                    <TableCell>
                      {grade.feedback ? (
                        <Tooltip title={grade.feedback}>
                          <Chip label="View" size="small" color="info" />
                        </Tooltip>
                      ) : (
                        '-'
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        ) : (
          <Paper variant="outlined">
            <BarChart data={chartData} />
            <Box sx={{ display: 'flex', justifyContent: 'center', gap: 3, pb: 2 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <Box sx={{ width: 16, height: 16, bgcolor: 'success.main', borderRadius: 1 }} />
                <Typography variant="caption">Your Score</Typography>
              </Box>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <Box sx={{ width: 16, height: 16, bgcolor: 'grey.300', borderRadius: 1 }} />
                <Typography variant="caption">Class Average</Typography>
              </Box>
            </Box>
          </Paper>
        )}
      </DialogContent>
    </Dialog>
  );
};

// Transcript View Component
const TranscriptView = ({ subjects }: { subjects: SubjectGradesType[] }) => {
  if (!subjects) return null;
  const overallGPA = useMemo(() => {
    if (subjects.length === 0) return 0;
    return subjects.reduce((sum, s) => sum + s.currentGrade, 0) / subjects.length;
  }, [subjects]);

  const totalCredits = subjects.length * 3; // Assuming 3 credits per subject

  return (
    <Card variant="outlined">
      <CardContent>
        <Typography variant="h6" gutterBottom>
          Academic Transcript
        </Typography>
        
        <Box sx={{ display: 'flex', gap: 3, mb: 3 }}>
          <Paper sx={{ flex: 1, p: 2, textAlign: 'center' }}>
            <Typography variant="h4" fontWeight="bold" color="primary">
              {overallGPA.toFixed(2)}%
            </Typography>
            <Typography variant="caption" color="text.secondary">Cumulative Average</Typography>
          </Paper>
          <Paper sx={{ flex: 1, p: 2, textAlign: 'center' }}>
            <Typography variant="h4" fontWeight="bold">
              {totalCredits}
            </Typography>
            <Typography variant="caption" color="text.secondary">Total Credits</Typography>
          </Paper>
          <Paper sx={{ flex: 1, p: 2, textAlign: 'center' }}>
            <Typography variant="h4" fontWeight="bold" color="success.main">
              {subjects.filter((s) => s.currentGrade >= 60).length}/{subjects.length}
            </Typography>
            <Typography variant="caption" color="text.secondary">Passing</Typography>
          </Paper>
        </Box>

        <TableContainer>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Subject</TableCell>
                <TableCell>Teacher</TableCell>
                <TableCell align="center">Current Grade</TableCell>
                <TableCell align="center">Letter Grade</TableCell>
                <TableCell align="center">Class Avg</TableCell>
                <TableCell align="center">Trend</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {subjects.map((subject) => (
                <TableRow key={subject.subjectId}>
                  <TableCell sx={{ fontWeight: 'medium' }}>{subject.subject}</TableCell>
                  <TableCell>{subject.teacher}</TableCell>
                  <TableCell align="center">
                    <Typography fontWeight="bold">{subject.currentGrade.toFixed(1)}%</Typography>
                  </TableCell>
                  <TableCell align="center">
                    <Chip
                      label={subject.letterGrade}
                      color={getGradeColor(subject.letterGrade)}
                      size="small"
                    />
                  </TableCell>
                  <TableCell align="center">{subject.classAverage.toFixed(1)}%</TableCell>
                  <TableCell align="center">
                    {subject.trend === 'up' ? (
                      <TrendingUp color="success" />
                    ) : subject.trend === 'down' ? (
                      <TrendingDown color="error" />
                    ) : (
                      <TrendingFlat color="action" />
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      </CardContent>
    </Card>
  );
};

// Standards-Based Grading View
const StandardsView = () => {
  const standards = [
    { code: 'MA.1', name: 'Mathematical Reasoning', levels: [4, 3, 4, 3] },
    { code: 'ELA.2', name: 'Reading Comprehension', levels: [3, 4, 3, 4] },
    { code: 'SCI.3', name: 'Scientific Inquiry', levels: [3, 3, 4, 3] },
    { code: 'SS.4', name: 'Historical Analysis', levels: [4, 4, 3, 4] },
  ];

  const getLevelColor = (level: number) => {
    switch (level) {
      case 4: return 'success';
      case 3: return 'info';
      case 2: return 'warning';
      default: return 'error';
    }
  };

  const getLevelLabel = (level: number) => {
    switch (level) {
      case 4: return 'Exceeds';
      case 3: return 'Meets';
      case 2: return 'Approaching';
      case 1: return 'Beginning';
      default: return 'N/A';
    }
  };

  return (
    <Card variant="outlined">
      <CardContent>
        <Typography variant="h6" gutterBottom>
          Standards-Based Progress
        </Typography>
        <Typography variant="body2" color="text.secondary" gutterBottom>
          Scale: 4=Exceeds, 3=Meets, 2=Approaching, 1=Beginning
        </Typography>

        <TableContainer>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Standard</TableCell>
                <TableCell>Q1</TableCell>
                <TableCell>Q2</TableCell>
                <TableCell>Q3</TableCell>
                <TableCell>Q4</TableCell>
                <TableCell>Trend</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {standards.map((standard) => (
                <TableRow key={standard.code}>
                  <TableCell>
                    <Typography variant="body2" fontWeight="bold">{standard.code}</Typography>
                    <Typography variant="caption" color="text.secondary">{standard.name}</Typography>
                  </TableCell>
                  {standard.levels.map((level, idx) => (
                    <TableCell key={idx}>
                      <Chip
                        label={level}
                        color={getLevelColor(level) as 'success' | 'info' | 'warning' | 'error'}
                        size="small"
                      />
                    </TableCell>
                  ))}
                  <TableCell>
                    {standard.levels[3] > standard.levels[0] ? (
                      <TrendingUp color="success" fontSize="small" />
                    ) : standard.levels[3] < standard.levels[0] ? (
                      <TrendingDown color="error" fontSize="small" />
                    ) : (
                      <TrendingFlat color="action" fontSize="small" />
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      </CardContent>
    </Card>
  );
};

// Main Component
export default function GradesSection() {
  const [activeTab, setActiveTab] = useState<'current' | 'transcript' | 'standards'>('current');
  const [selectedSubject, setSelectedSubject] = useState<SubjectGradesType | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);

  const { data: grades, isLoading } = useMyGrades();
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('sm'));

  const overallStats = useMemo(() => {
    if (!grades || grades.length === 0) return null;
    const avg = grades.reduce((sum, g) => sum + g.currentGrade, 0) / grades.length;
    const highest = Math.max(...grades.map((g) => g.currentGrade));
    const lowest = Math.min(...grades.map((g) => g.currentGrade));
    return { avg, highest, lowest, count: grades.length };
  }, [grades]);

  const handleViewDetails = (subject: SubjectGradesType) => {
    setSelectedSubject(subject);
    setDetailOpen(true);
  };

  if (isLoading) {
    return (
      <Box sx={{ p: { xs: 1, sm: 2, md: 3 } }}>
        <Skeleton variant="text" width="40%" height={40} />
        <Grid container spacing={2} sx={{ mt: 2 }}>
          {[1, 2, 3, 4].map((i) => (
            <Grid size={{ xs: 12, sm: 6, md: 4 }} key={i}>
              <Skeleton variant="rectangular" height={200} />
            </Grid>
          ))}
        </Grid>
      </Box>
    );
  }

  return (
    <Box sx={{ p: { xs: 1, sm: 2, md: 3 } }}>
      <Typography variant="h4" gutterBottom sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
        <GradeIcon color="primary" />
        My Grades
      </Typography>

      {overallStats && (
        <Grid container spacing={2} sx={{ mb: 3 }}>
          <Grid size={{ xs: 6, sm: 3 }}>
            <Card>
              <CardContent sx={{ textAlign: 'center' }}>
                <Typography variant="h4" fontWeight="bold" color="primary">
                  {overallStats.avg.toFixed(1)}%
                </Typography>
                <Typography variant="caption" color="text.secondary">Overall Average</Typography>
              </CardContent>
            </Card>
          </Grid>
          <Grid size={{ xs: 6, sm: 3 }}>
            <Card>
              <CardContent sx={{ textAlign: 'center' }}>
                <Typography variant="h4" fontWeight="bold" color="success.main">
                  {overallStats.highest.toFixed(1)}%
                </Typography>
                <Typography variant="caption" color="text.secondary">Highest Grade</Typography>
              </CardContent>
            </Card>
          </Grid>
          <Grid size={{ xs: 6, sm: 3 }}>
            <Card>
              <CardContent sx={{ textAlign: 'center' }}>
                <Typography variant="h4" fontWeight="bold" color="error.main">
                  {overallStats.lowest.toFixed(1)}%
                </Typography>
                <Typography variant="caption" color="text.secondary">Lowest Grade</Typography>
              </CardContent>
            </Card>
          </Grid>
          <Grid size={{ xs: 6, sm: 3 }}>
            <Card>
              <CardContent sx={{ textAlign: 'center' }}>
                <Typography variant="h4" fontWeight="bold">
                  {overallStats.count}
                </Typography>
                <Typography variant="caption" color="text.secondary">Subjects</Typography>
              </CardContent>
            </Card>
          </Grid>
        </Grid>
      )}

      <Paper sx={{ mb: 3 }}>
        <Tabs
          value={activeTab}
          onChange={(_, v) => setActiveTab(v)}
          variant={isMobile ? 'scrollable' : 'standard'}
          scrollButtons={isMobile ? 'auto' : false}
        >
          <Tab value="current" label="Current Grades" icon={<GradeIcon />} iconPosition="start" />
          <Tab value="transcript" label="Transcript" icon={<CalendarToday />} iconPosition="start" />
          <Tab value="standards" label="Standards" icon={<BarChartIcon />} iconPosition="start" />
        </Tabs>
      </Paper>

      {activeTab === 'current' && grades && (
        <Grid container spacing={2}>
          {grades.map((subject) => (
            <Grid size={{ xs: 12, sm: 6 }} lg={4} key={subject.subjectId}>
              <SubjectCard subject={subject} onClick={() => handleViewDetails(subject)} />
            </Grid>
          ))}
        </Grid>
      )}

      {activeTab === 'transcript' && grades && <TranscriptView subjects={grades} />}
      {activeTab === 'standards' && grades && <StandardsView />}

      {!grades || grades.length === 0 && (
        <Card>
          <CardContent sx={{ textAlign: 'center', py: 6 }}>
            <School sx={{ fontSize: 64, color: 'text.disabled', mb: 2 }} />
            <Typography variant="h6" gutterBottom>
              No grades available yet
            </Typography>
            <Typography color="text.secondary">
              Your grades will appear here once assignments are graded.
            </Typography>
          </CardContent>
        </Card>
      )}

      <GradeDetailDialog
        open={detailOpen}
        subject={selectedSubject}
        onClose={() => setDetailOpen(false)}
      />
    </Box>
  );
}
