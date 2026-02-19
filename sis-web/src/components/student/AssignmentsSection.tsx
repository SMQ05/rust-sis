import { useState, useMemo } from 'react';
import {
  Box,
  Typography,
  Card,
  CardContent,
  Tabs,
  Tab,
  Paper,
  Chip,
  Button,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  IconButton,
  List,
  ListItem,
  ListItemText,
  ListItemIcon,
  Divider,
  Skeleton,
  Alert,
  Tooltip,
  Link,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Stepper,
  Step,
  StepLabel,
} from '@mui/material';
import {
  Assignment as AssignmentIcon,
  AccessTime,
  CheckCircle,
  Error,
  Warning,
  AttachFile,
  Link as LinkIcon,
  Upload,
  Send,
  Close,
  Description,
  Visibility,
  CloudUpload,
} from '@mui/icons-material';
import { useQueryClient } from '@tanstack/react-query';
import {
  useMyAssignments,
  useMySubmissions,
  useSubmitAssignment,
  useRequestExtension,
  type Assignment,
  type Submission,
} from '../../hooks/useStudentData';

// Status Config
const STATUS_CONFIG = {
  pending: { color: 'warning', icon: AccessTime, label: 'Pending' },
  submitted: { color: 'info', icon: CheckCircle, label: 'Submitted' },
  graded: { color: 'success', icon: CheckCircle, label: 'Graded' },
  late: { color: 'error', icon: Error, label: 'Late' },
};

// Assignment Type Config
const TYPE_CONFIG = {
  homework: { color: 'primary', label: 'Homework' },
  quiz: { color: 'secondary', label: 'Quiz' },
  project: { color: 'success', label: 'Project' },
  exam: { color: 'error', label: 'Exam' },
};

// Format date relative to now
const formatRelativeTime = (date: string) => {
  const diff = new Date(date).getTime() - new Date().getTime();
  const hours = Math.floor(diff / (1000 * 60 * 60));
  const days = Math.floor(hours / 24);

  if (hours < 0) return 'Overdue';
  if (hours < 1) return 'Due in < 1 hour';
  if (hours < 24) return `Due in ${hours} hours`;
  if (days === 1) return 'Due tomorrow';
  return `Due in ${days} days`;
};

// Assignment Card Component
const AssignmentCard = ({
  assignment,
  onViewDetails,
  onSubmit,
}: {
  assignment: AssignmentType;
  onViewDetails: (a: Assignment) => void;
  onSubmit: (a: Assignment) => void;
}) => {
  const StatusIcon = STATUS_CONFIG[assignment.status].icon;
  const isOverdue = new Date(assignment.dueDate) < new Date() && assignment.status === 'pending';

  return (
    <Paper
      variant="outlined"
      sx={{
        p: 2,
        mb: 2,
        borderLeft: 4,
        borderColor: isOverdue ? 'error.main' : `${STATUS_CONFIG[assignment.status].color}.main`,
        '&:hover': { boxShadow: 1 },
        transition: 'box-shadow 0.2s',
      }}
    >
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <Box sx={{ flex: 1 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 0.5 }}>
            <Typography variant="subtitle1" fontWeight="bold">
              {assignment.title}
            </Typography>
            <Chip
              size="small"
              color={TYPE_CONFIG[assignment.type].color as 'primary' | 'secondary' | 'success' | 'error'}
              label={TYPE_CONFIG[assignment.type].label}
            />
          </Box>
          <Typography variant="body2" color="text.secondary">
            {assignment.subject} • {assignment.teacherName}
          </Typography>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mt: 1 }}>
            <StatusIcon
              fontSize="small"
              color={STATUS_CONFIG[assignment.status].color as 'warning' | 'info' | 'success' | 'error'}
            />
            <Typography
              variant="caption"
              color={isOverdue ? 'error' : 'text.secondary'}
              fontWeight={isOverdue ? 'bold' : 'normal'}
            >
              {formatRelativeTime(assignment.dueDate)}
            </Typography>
            {assignment.maxPoints > 0 && (
              <Typography variant="caption" color="text.secondary">
                • {assignment.maxPoints} points
              </Typography>
            )}
          </Box>
          {assignment.earnedPoints !== undefined && (
            <Box sx={{ mt: 1 }}>
              <Chip
                size="small"
                color={assignment.earnedPoints >= assignment.maxPoints * 0.7 ? 'success' : 'warning'}
                label={`Score: ${assignment.earnedPoints}/${assignment.maxPoints}`}
              />
              {assignment.feedback && (
                <Typography variant="caption" color="text.secondary" sx={{ ml: 1 }}>
                  Feedback available
                </Typography>
              )}
            </Box>
          )}
        </Box>
        <Box sx={{ display: 'flex', gap: 1 }}>
          <Button
            size="small"
            variant="outlined"
            startIcon={<Visibility />}
            onClick={() => onViewDetails(assignment)}
          >
            Details
          </Button>
          {assignment.status === 'pending' && (
            <Button
              size="small"
              variant="contained"
              startIcon={<Upload />}
              onClick={() => onSubmit(assignment)}
            >
              Submit
            </Button>
          )}
        </Box>
      </Box>
    </Paper>
  );
};

// Assignment Detail Dialog
const AssignmentDetailDialog = ({
  open,
  assignment,
  submission,
  onClose,
  onSubmit,
}: {
  open: boolean;
  assignment: AssignmentType | null;
  submission?: Submission;
  onClose: () => void;
  onSubmit: () => void;
}) => {
  const [activeTab, setActiveTab] = useState(0);

  if (!assignment) return null;

  return (
    <Dialog open={open} onClose={onClose} maxWidth="md" fullWidth>
      <DialogTitle>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <Typography variant="h6">{assignment.title}</Typography>
          <IconButton onClick={onClose}>
            <Close />
          </IconButton>
        </Box>
      </DialogTitle>
      <DialogContent>
        <Tabs value={activeTab} onChange={(_, v) => setActiveTab(v)} sx={{ mb: 2 }}>
          <Tab label="Instructions" />
          <Tab label="Submission History" />
          {assignment.status === 'graded' && <Tab label="Grade & Feedback" />}
        </Tabs>

        {activeTab === 0 && (
          <Box>
            <Box sx={{ display: 'flex', gap: 1, mb: 2 }}>
              <Chip label={assignment.subject} color="primary" />
              <Chip label={TYPE_CONFIG[assignment.type].label} variant="outlined" />
              <Chip
                label={STATUS_CONFIG[assignment.status].label}
                color={STATUS_CONFIG[assignment.status].color as 'warning' | 'info' | 'success' | 'error'}
              />
            </Box>
            <Typography variant="body2" color="text.secondary" gutterBottom>
              <strong>Due:</strong> {new Date(assignment.dueDate).toLocaleString()}
            </Typography>
            <Typography variant="body2" color="text.secondary" gutterBottom>
              <strong>Teacher:</strong> {assignment.teacherName}
            </Typography>
            <Typography variant="body2" color="text.secondary" gutterBottom>
              <strong>Points:</strong> {assignment.maxPoints}
            </Typography>
            <Divider sx={{ my: 2 }} />
            <Typography variant="body1" sx={{ whiteSpace: 'pre-wrap' }}>
              {assignment.instructions || assignment.description}
            </Typography>
            {assignment.attachments && assignment.attachments.length > 0 && (
              <Box sx={{ mt: 2 }}>
                <Typography variant="subtitle2" gutterBottom>
                  Attachments:
                </Typography>
                <List dense>
                  {assignment.attachments.map((att) => (
                    <ListItem key={att.id}>
                      <ListItemIcon>
                        <Description />
                      </ListItemIcon>
                      <ListItemText
                        primary={att.name}
                        secondary={`${(att.size / 1024).toFixed(1)} KB`}
                      />
                      <Button size="small" href={att.url} target="_blank">
                        Download
                      </Button>
                    </ListItem>
                  ))}
                </List>
              </Box>
            )}
          </Box>
        )}

        {activeTab === 1 && (
          <Box>
            {submission ? (
              <Card variant="outlined">
                <CardContent>
                  <Typography variant="subtitle2" gutterBottom>
                    Submitted on {new Date(submission.submittedAt).toLocaleString()}
                  </Typography>
                  {submission.content && (
                    <Box sx={{ mt: 2 }}>
                      <Typography variant="body2" fontWeight="bold">Content:</Typography>
                      <Paper sx={{ p: 2, mt: 1, bgcolor: 'grey.50' }}>
                        <Typography variant="body2">{submission.content}</Typography>
                      </Paper>
                    </Box>
                  )}
                  {submission.fileUrl && (
                    <Box sx={{ mt: 2 }}>
                      <Typography variant="body2" fontWeight="bold">File:</Typography>
                      <Button
                        size="small"
                        startIcon={<AttachFile />}
                        href={submission.fileUrl}
                        target="_blank"
                      >
                        {submission.fileName || 'View File'}
                      </Button>
                    </Box>
                  )}
                  {submission.linkUrl && (
                    <Box sx={{ mt: 2 }}>
                      <Typography variant="body2" fontWeight="bold">Link:</Typography>
                      <Link href={submission.linkUrl} target="_blank" sx={{ ml: 1 }}>
                        {submission.linkUrl}
                      </Link>
                    </Box>
                  )}
                </CardContent>
              </Card>
            ) : (
              <Alert severity="info">No submissions yet</Alert>
            )}
          </Box>
        )}

        {activeTab === 2 && assignment.status === 'graded' && (
          <Box>
            <Card variant="outlined" sx={{ bgcolor: 'success.50' }}>
              <CardContent>
                <Typography variant="h4" color="success.main" fontWeight="bold">
                  {assignment.earnedPoints} / {assignment.maxPoints}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  ({((assignment.earnedPoints! / assignment.maxPoints) * 100).toFixed(1)}%)
                </Typography>
                {assignment.feedback && (
                  <Box sx={{ mt: 2 }}>
                    <Typography variant="subtitle2" gutterBottom>
                      Teacher Feedback:
                    </Typography>
                    <Paper sx={{ p: 2, bgcolor: 'background.paper' }}>
                      <Typography variant="body2">{assignment.feedback}</Typography>
                    </Paper>
                  </Box>
                )}
              </CardContent>
            </Card>
          </Box>
        )}
      </DialogContent>
      <DialogActions>
        {assignment.status === 'pending' && (
          <Button variant="contained" onClick={onSubmit} startIcon={<CloudUpload />}>
            Submit Assignment
          </Button>
        )}
        <Button onClick={onClose}>Close</Button>
      </DialogActions>
    </Dialog>
  );
};

// Submit Assignment Dialog
const SubmitAssignmentDialog = ({
  open,
  assignment,
  onClose,
}: {
  open: boolean;
  assignment: AssignmentType | null;
  onClose: () => void;
}) => {
  const [activeStep, setActiveStep] = useState(0);
  const [submissionType, setSubmissionType] = useState<'text' | 'file' | 'link'>('text');
  const [textContent, setTextContent] = useState('');
  const [linkUrl, setLinkUrl] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const submitMutation = useSubmitAssignment();
  const queryClient = useQueryClient();

  const steps = ['Select Type', 'Add Content', 'Review & Submit'];

  const handleSubmit = async () => {
    if (!assignment) return;

    try {
      await submitMutation.mutateAsync({
        assignmentId: assignment.id,
        content: submissionType === 'text' ? textContent : undefined,
        file: submissionType === 'file' ? (selectedFile || undefined) : undefined,
        linkUrl: submissionType === 'link' ? linkUrl : undefined,
      });

      queryClient.invalidateQueries({ queryKey: ['student', 'assignments'] });
      queryClient.invalidateQueries({ queryKey: ['student', 'submissions'] });
      onClose();
      resetForm();
    } catch (error) {
      console.error('Submit failed:', error);
    }
  };

  const resetForm = () => {
    setActiveStep(0);
    setSubmissionType('text');
    setTextContent('');
    setLinkUrl('');
    setSelectedFile(null);
  };

  const handleClose = () => {
    onClose();
    resetForm();
  };

  const canProceed = () => {
    if (activeStep === 0) return true;
    if (activeStep === 1) {
      if (submissionType === 'text') return textContent.trim().length > 0;
      if (submissionType === 'file') return selectedFile !== null;
      if (submissionType === 'link') return linkUrl.trim().length > 0;
    }
    return true;
  };

  return (
    <Dialog open={open} onClose={handleClose} maxWidth="sm" fullWidth>
      <DialogTitle>Submit Assignment</DialogTitle>
      <DialogContent>
        <Typography variant="subtitle1" gutterBottom>
          {assignment?.title}
        </Typography>
        <Stepper activeStep={activeStep} sx={{ my: 3 }}>
          {steps.map((label) => (
            <Step key={label}>
              <StepLabel>{label}</StepLabel>
            </Step>
          ))}
        </Stepper>

        {activeStep === 0 && (
          <FormControl fullWidth>
            <InputLabel>Submission Type</InputLabel>
            <Select
              value={submissionType}
              onChange={(e) => setSubmissionType(e.target.value as 'text' | 'file' | 'link')}
              label="Submission Type"
            >
              <MenuItem value="text">
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <Description fontSize="small" />
                  Text Response
                </Box>
              </MenuItem>
              <MenuItem value="file">
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <AttachFile fontSize="small" />
                  File Upload
                </Box>
              </MenuItem>
              <MenuItem value="link">
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <LinkIcon fontSize="small" />
                  External Link
                </Box>
              </MenuItem>
            </Select>
          </FormControl>
        )}

        {activeStep === 1 && (
          <Box>
            {submissionType === 'text' && (
              <TextField
                fullWidth
                multiline
                rows={6}
                label="Your Response"
                value={textContent}
                onChange={(e) => setTextContent(e.target.value)}
                placeholder="Type your answer here..."
              />
            )}
            {submissionType === 'file' && (
              <Box>
                <Button
                  variant="outlined"
                  component="label"
                  fullWidth
                  startIcon={<CloudUpload />}
                  sx={{ py: 3 }}
                >
                  {selectedFile ? selectedFile.name : 'Choose File'}
                  <input
                    type="file"
                    hidden
                    onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
                  />
                </Button>
                {selectedFile && (
                  <Typography variant="caption" color="text.secondary" sx={{ mt: 1, display: 'block' }}>
                    Size: {(selectedFile.size / 1024).toFixed(1)} KB
                  </Typography>
                )}
              </Box>
            )}
            {submissionType === 'link' && (
              <TextField
                fullWidth
                label="External Link"
                value={linkUrl}
                onChange={(e) => setLinkUrl(e.target.value)}
                placeholder="https://..."
              />
            )}
          </Box>
        )}

        {activeStep === 2 && (
          <Box>
            <Typography variant="subtitle2" gutterBottom>Review your submission:</Typography>
            <Paper sx={{ p: 2, bgcolor: 'grey.50' }}>
              <Typography variant="body2">
                <strong>Type:</strong> {submissionType.charAt(0).toUpperCase() + submissionType.slice(1)}
              </Typography>
              {submissionType === 'text' && (
                <Typography variant="body2" sx={{ mt: 1 }}>
                  <strong>Content:</strong> {textContent.substring(0, 100)}
                  {textContent.length > 100 && '...'}
                </Typography>
              )}
              {submissionType === 'file' && (
                <Typography variant="body2" sx={{ mt: 1 }}>
                  <strong>File:</strong> {selectedFile?.name}
                </Typography>
              )}
              {submissionType === 'link' && (
                <Typography variant="body2" sx={{ mt: 1 }}>
                  <strong>Link:</strong> {linkUrl}
                </Typography>
              )}
            </Paper>
          </Box>
        )}

        {submitMutation.isError && (
          <Alert severity="error" sx={{ mt: 2 }}>
            Failed to submit. Please try again.
          </Alert>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={handleClose}>Cancel</Button>
        {activeStep > 0 && (
          <Button onClick={() => setActiveStep((s) => s - 1)}>Back</Button>
        )}
        {activeStep < steps.length - 1 ? (
          <Button
            variant="contained"
            onClick={() => setActiveStep((s) => s + 1)}
            disabled={!canProceed()}
          >
            Next
          </Button>
        ) : (
          <Button
            variant="contained"
            onClick={handleSubmit}
            disabled={submitMutation.isPending}
            startIcon={<Send />}
          >
            {submitMutation.isPending ? 'Submitting...' : 'Submit'}
          </Button>
        )}
      </DialogActions>
    </Dialog>
  );
};

// Extension Request Dialog
const ExtensionRequestDialog = ({
  open,
  assignment,
  onClose,
}: {
  open: boolean;
  assignment: AssignmentType | null;
  onClose: () => void;
}) => {
  const [reason, setReason] = useState('');
  const [requestedDays, setRequestedDays] = useState(3);
  const requestMutation = useRequestExtension();

  const handleSubmit = async () => {
    if (!assignment) return;

    try {
      await requestMutation.mutateAsync({
        assignmentId: assignment.id,
        reason,
        requestedDays,
      });
      onClose();
      setReason('');
      setRequestedDays(3);
    } catch (error) {
      console.error('Extension request failed:', error);
    }
  };

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle>Request Extension</DialogTitle>
      <DialogContent>
        <Typography variant="subtitle2" gutterBottom>
          Assignment: {assignment?.title}
        </Typography>
        <Typography variant="body2" color="text.secondary" gutterBottom>
          Current Due Date: {assignment && new Date(assignment.dueDate).toLocaleString()}
        </Typography>
        <TextField
          fullWidth
          label="Reason for Extension"
          multiline
          rows={4}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder="Please explain why you need an extension..."
          sx={{ mt: 2 }}
          required
        />
        <TextField
          fullWidth
          type="number"
          label="Additional Days Requested"
          value={requestedDays}
          onChange={(e) => setRequestedDays(parseInt(e.target.value) || 0)}
          inputProps={{ min: 1, max: 14 }}
          sx={{ mt: 2 }}
        />
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        <Button
          variant="contained"
          onClick={handleSubmit}
          disabled={!reason.trim() || requestMutation.isPending}
        >
          {requestMutation.isPending ? 'Submitting...' : 'Request Extension'}
        </Button>
      </DialogActions>
    </Dialog>
  );
};

// Main Component
type AssignmentType = Assignment;

export default function AssignmentsSection() {
  const [activeTab, setActiveTab] = useState<AssignmentType['status'] | 'all'>('all');
  const [selectedAssignment, setSelectedAssignment] = useState<AssignmentType | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const [submitOpen, setSubmitOpen] = useState(false);
  const [extensionOpen, setExtensionOpen] = useState(false);

  const { data: assignments, isLoading: assignmentsLoading } = useMyAssignments();
  const { data: submissions, isLoading: submissionsLoading } = useMySubmissions();

  const filteredAssignments: AssignmentType[] = useMemo(() => {
    if (!assignments) return [];
    if (activeTab === 'all') return assignments;
    return assignments.filter((a: AssignmentType) => a.status === activeTab);
  }, [assignments, activeTab]);

  const getSubmissionForAssignment = (assignmentId: string) => {
    return submissions?.find((s) => s.assignmentId === assignmentId);
  };

  const handleViewDetails = (assignment: AssignmentType) => {
    setSelectedAssignment(assignment);
    setDetailOpen(true);
  };

  const handleSubmit = (assignment: AssignmentType) => {
    setSelectedAssignment(assignment);
    setSubmitOpen(true);
  };

  const handleRequestExtension = (assignment: AssignmentType) => {
    setSelectedAssignment(assignment);
    setExtensionOpen(true);
  };

  const isLoading = assignmentsLoading || submissionsLoading;

  return (
    <Box sx={{ p: { xs: 1, sm: 2, md: 3 } }}>
      <Typography variant="h4" gutterBottom sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
        <AssignmentIcon color="primary" />
        My Assignments
      </Typography>

      <Paper sx={{ mb: 3 }}>
        <Tabs
          value={activeTab}
          onChange={(_, v) => setActiveTab(v)}
          variant="scrollable"
          scrollButtons="auto"
        >
          <Tab value="all" label={`All (${assignments?.length || 0})`} />
          <Tab value="pending" label={`Pending (${assignments?.filter(a => a.status === 'pending').length || 0})`} />
          <Tab value="submitted" label={`Submitted (${assignments?.filter(a => a.status === 'submitted').length || 0})`} />
          <Tab value="graded" label={`Graded (${assignments?.filter(a => a.status === 'graded').length || 0})`} />
          <Tab value="late" label={`Late (${assignments?.filter(a => a.status === 'late').length || 0})`} />
        </Tabs>
      </Paper>

      {isLoading ? (
        <Box>
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} variant="rectangular" height={120} sx={{ mb: 2 }} />
          ))}
        </Box>
      ) : filteredAssignments.length === 0 ? (
        <Card>
          <CardContent sx={{ textAlign: 'center', py: 6 }}>
            <CheckCircle sx={{ fontSize: 64, color: 'success.main', mb: 2 }} />
            <Typography variant="h6" gutterBottom>
              No {activeTab !== 'all' ? activeTab : ''} assignments
            </Typography>
            <Typography color="text.secondary">
              {activeTab === 'pending'
                ? "Great! You're all caught up."
                : activeTab === 'graded'
                ? 'No graded assignments yet.'
                : 'No assignments found.'}
            </Typography>
          </CardContent>
        </Card>
      ) : (
        <Box>
          {filteredAssignments.map((assignment) => (
            <AssignmentCard
              key={assignment.id}
              assignment={assignment}
              onViewDetails={handleViewDetails}
              onSubmit={handleSubmit}
            />
          ))}
        </Box>
      )}

      <AssignmentDetailDialog
        open={detailOpen}
        assignment={selectedAssignment}
        submission={selectedAssignment ? getSubmissionForAssignment(selectedAssignment.id) : undefined}
        onClose={() => setDetailOpen(false)}
        onSubmit={() => {
          setDetailOpen(false);
          setSubmitOpen(true);
        }}
      />

      <SubmitAssignmentDialog
        open={submitOpen}
        assignment={selectedAssignment}
        onClose={() => setSubmitOpen(false)}
      />

      <ExtensionRequestDialog
        open={extensionOpen}
        assignment={selectedAssignment}
        onClose={() => setExtensionOpen(false)}
      />
    </Box>
  );
}
