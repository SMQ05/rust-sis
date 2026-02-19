import { useState, useMemo } from 'react';
import {
    Box,
    Typography,
    Paper,
    List,
    ListItem,
    ListItemText,
    ListItemAvatar,
    Avatar,
    ListItemButton,
    Button,
    TextField,
    Chip,
    IconButton,
    Dialog,
    DialogTitle,
    DialogContent,
    DialogActions,
    Divider,
    Badge,
    Tooltip,
    Alert,
    Skeleton,
    Tabs,
    Tab,
    Grid,
    Card,
    CardContent,
    InputAdornment,
    FormControl,
    InputLabel,
    Select,
    MenuItem,
} from '@mui/material';
import {
    Send,
    Reply,
    Delete,
    Archive,
    MarkEmailRead,
    Campaign,
    CalendarMonth,
    VideoCall,
    Phone,
    Person,
    Search,
    FilterList,
    Add,
    MoreVert,
    Close,
    CheckCircle,
    Schedule,
    AccessTime,
} from '@mui/icons-material';
import { useTeacherStore } from '../../stores/teacherStore';
import {
    useMessages,
    useConferences,
    useSendMessage,
    useSendAnnouncement,
    useScheduleConference,
    Message,
    Conference,
} from '../../hooks/useTeacherData';
import { useMyClasses } from '../../hooks/useTeacherData';
import { useRBAC } from '../../hooks/useRBAC';

const MESSAGE_FILTERS = [
    { value: 'all', label: 'All Messages' },
    { value: 'unread', label: 'Unread' },
    { value: 'parent', label: 'From Parents' },
    { value: 'student', label: 'From Students' },
];

const CONFERENCE_TYPES = [
    { value: 'in_person', label: 'In-Person' },
    { value: 'virtual', label: 'Virtual/Video' },
    { value: 'phone', label: 'Phone Call' },
];

// Mock data for demo
const MOCK_MESSAGES: Message[] = [
    {
        id: '1',
        senderId: 'parent1',
        senderName: 'Sarah Johnson',
        senderRole: 'parent',
        recipientId: 'teacher1',
        subject: 'Question about homework',
        content: 'Hi, I wanted to ask about the math homework due Friday. My son is having trouble with question 5.',
        sentAt: '2024-01-16T10:30:00Z',
        read: false,
    },
    {
        id: '2',
        senderId: 'parent2',
        senderName: 'Michael Chen',
        senderRole: 'parent',
        recipientId: 'teacher1',
        subject: 'Absence notification',
        content: 'Just wanted to let you know that Emily will be absent on Thursday for a doctor\'s appointment.',
        sentAt: '2024-01-15T16:45:00Z',
        read: true,
    },
    {
        id: '3',
        senderId: 'student1',
        senderName: 'Alex Rivera',
        senderRole: 'student',
        recipientId: 'teacher1',
        subject: 'Extension request',
        content: 'Could I please have an extension on the essay? I need one more day due to a family emergency.',
        sentAt: '2024-01-15T08:20:00Z',
        read: true,
    },
];

const MOCK_CONFERENCES: Conference[] = [
    {
        id: '1',
        parentId: 'parent1',
        parentName: 'Sarah Johnson',
        studentId: 'student1',
        studentName: 'Tommy Johnson',
        scheduledAt: '2024-01-20T14:00:00Z',
        duration: 30,
        type: 'in_person',
        status: 'scheduled',
        notes: 'Discuss recent grade drop in Math',
    },
    {
        id: '2',
        parentId: 'parent2',
        parentName: 'Michael Chen',
        studentId: 'student2',
        studentName: 'Emily Chen',
        scheduledAt: '2024-01-18T10:00:00Z',
        duration: 20,
        type: 'virtual',
        status: 'scheduled',
        notes: 'Quarterly progress review',
    },
];

export default function CommunicationHub() {
    const { selectedClassId } = useTeacherStore();
    const { can } = useRBAC();
    const [activeTab, setActiveTab] = useState(0);
    const [messageFilter, setMessageFilter] = useState('all');
    const [searchQuery, setSearchQuery] = useState('');
    const [selectedMessage, setSelectedMessage] = useState<Message | null>(null);
    const [replyText, setReplyText] = useState('');
    
    // Modal states
    const [composeOpen, setComposeOpen] = useState(false);
    const [announcementOpen, setAnnouncementOpen] = useState(false);
    const [scheduleConferenceOpen, setScheduleConferenceOpen] = useState(false);
    
    // Form states
    const [composeForm, setComposeForm] = useState({
        to: '',
        subject: '',
        content: '',
    });
    const [announcementForm, setAnnouncementForm] = useState({
        classId: selectedClassId || '',
        message: '',
    });
    const [conferenceForm, setConferenceForm] = useState({
        parentId: '',
        studentId: '',
        scheduledAt: '',
        duration: 30,
        type: 'in_person' as 'in_person' | 'virtual' | 'phone',
        notes: '',
    });

    // Data fetching (using mock data for now)
    const { data: classes } = useMyClasses();
    const sendMessage = useSendMessage();
    const sendAnnouncement = useSendAnnouncement();
    const scheduleConference = useScheduleConference();

    // Filter messages
    const filteredMessages = useMemo(() => {
        let messages = MOCK_MESSAGES;
        
        if (messageFilter === 'unread') {
            messages = messages.filter((m) => !m.read);
        } else if (messageFilter === 'parent') {
            messages = messages.filter((m) => m.senderRole === 'parent');
        } else if (messageFilter === 'student') {
            messages = messages.filter((m) => m.senderRole === 'student');
        }
        
        if (searchQuery) {
            messages = messages.filter(
                (m) =>
                    m.subject.toLowerCase().includes(searchQuery.toLowerCase()) ||
                    m.senderName.toLowerCase().includes(searchQuery.toLowerCase())
            );
        }
        
        return messages;
    }, [messageFilter, searchQuery]);

    const unreadCount = MOCK_MESSAGES.filter((m) => !m.read).length;

    const handleSendReply = async () => {
        if (!selectedMessage || !replyText.trim()) return;
        
        await sendMessage.mutateAsync({
            recipientId: selectedMessage.senderId,
            subject: `Re: ${selectedMessage.subject}`,
            content: replyText,
        });
        
        setReplyText('');
        setSelectedMessage(null);
    };

    const handleSendMessage = async () => {
        await sendMessage.mutateAsync({
            recipientId: composeForm.to,
            subject: composeForm.subject,
            content: composeForm.content,
        });
        
        setComposeOpen(false);
        setComposeForm({ to: '', subject: '', content: '' });
    };

    const handleSendAnnouncement = async () => {
        if (!announcementForm.classId) return;
        
        await sendAnnouncement.mutateAsync({
            classId: announcementForm.classId,
            message: announcementForm.message,
        });
        
        setAnnouncementOpen(false);
        setAnnouncementForm({ classId: selectedClassId || '', message: '' });
    };

    const handleScheduleConference = async () => {
        await scheduleConference.mutateAsync({
            ...conferenceForm,
        });
        
        setScheduleConferenceOpen(false);
        setConferenceForm({
            parentId: '',
            studentId: '',
            scheduledAt: '',
            duration: 30,
            type: 'in_person',
            notes: '',
        });
    };

    const formatDate = (dateString: string) => {
        const date = new Date(dateString);
        return date.toLocaleDateString('en-US', {
            month: 'short',
            day: 'numeric',
            hour: 'numeric',
            minute: '2-digit',
        });
    };

    const getStatusColor = (status: string) => {
        switch (status) {
            case 'scheduled':
                return 'primary';
            case 'completed':
                return 'success';
            case 'cancelled':
                return 'error';
            default:
                return 'default';
        }
    };

    return (
        <Box>
            {/* Header */}
            <Paper sx={{ p: 2, mb: 3 }}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 2 }}>
                    <Typography variant="h6" fontWeight="bold">
                        Communication Hub
                    </Typography>

                    <Box sx={{ display: 'flex', gap: 1 }}>
                        <Button
                            variant="outlined"
                            startIcon={<Campaign />}
                            onClick={() => setAnnouncementOpen(true)}
                        >
                            Announcement
                        </Button>
                        <Button
                            variant="outlined"
                            startIcon={<CalendarMonth />}
                            onClick={() => setScheduleConferenceOpen(true)}
                        >
                            Schedule Conference
                        </Button>
                        <Button
                            variant="contained"
                            startIcon={<Send />}
                            onClick={() => setComposeOpen(true)}
                        >
                            New Message
                        </Button>
                    </Box>
                </Box>
            </Paper>

            {/* Tabs */}
            <Paper sx={{ mb: 3 }}>
                <Tabs value={activeTab} onChange={(_, v) => setActiveTab(v)}>
                    <Tab
                        label={
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                Messages
                                {unreadCount > 0 && (
                                    <Badge badgeContent={unreadCount} color="error" />
                                )}
                            </Box>
                        }
                    />
                    <Tab label="Conferences" />
                </Tabs>

                {/* Messages Tab */}
                {activeTab === 0 && (
                    <Box sx={{ p: 2 }}>
                        <Box sx={{ display: 'flex', gap: 2, mb: 2 }}>
                            <TextField
                                placeholder="Search messages..."
                                size="small"
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                InputProps={{ startAdornment: <Search sx={{ mr: 1, color: 'text.secondary' }} /> }}
                                sx={{ flexGrow: 1 }}
                            />
                            <TextField
                                select
                                size="small"
                                value={messageFilter}
                                onChange={(e) => setMessageFilter(e.target.value)}
                                sx={{ minWidth: 150 }}
                            >
                                {MESSAGE_FILTERS.map((f) => (
                                    <MenuItem key={f.value} value={f.value}>
                                        {f.label}
                                    </MenuItem>
                                ))}
                            </TextField>
                        </Box>

                        <Grid container spacing={2}>
                            {/* Message List */}
                            <Grid item xs={12} md={selectedMessage ? 5 : 12}>
                                <List sx={{ bgcolor: 'background.paper' }}>
                                    {filteredMessages.map((message, index) => (
                                        <ListItem
                                            key={message.id}
                                            disablePadding
                                            divider={index < filteredMessages.length - 1}
                                            sx={{
                                                bgcolor: selectedMessage?.id === message.id ? 'action.selected' : 'inherit',
                                            }}
                                        >
                                            <ListItemButton onClick={() => setSelectedMessage(message)}>
                                                <ListItemAvatar>
                                                    <Badge
                                                        variant="dot"
                                                        color="error"
                                                        invisible={message.read}
                                                    >
                                                        <Avatar>
                                                            {message.senderRole === 'parent' ? <Person /> : <Person />}
                                                        </Avatar>
                                                    </Badge>
                                                </ListItemAvatar>
                                                <ListItemText
                                                    primary={
                                                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                                            <Typography variant="subtitle2" fontWeight={message.read ? 'normal' : 'bold'}>
                                                                {message.senderName}
                                                            </Typography>
                                                            <Chip
                                                                label={message.senderRole}
                                                                size="small"
                                                                variant="outlined"
                                                                sx={{ height: 18, fontSize: '10px' }}
                                                            />
                                                        </Box>
                                                    }
                                                    secondary={
                                                        <>
                                                            <Typography variant="body2" noWrap fontWeight={message.read ? 'normal' : 'bold'}>
                                                                {message.subject}
                                                            </Typography>
                                                            <Typography variant="caption" color="text.secondary">
                                                                {formatDate(message.sentAt)}
                                                            </Typography>
                                                        </>
                                                    }
                                                />
                                            </ListItemButton>
                                        </ListItem>
                                    ))}
                                </List>
                            </Grid>

                            {/* Message Detail */}
                            {selectedMessage && (
                                <Grid item xs={12} md={7}>
                                    <Paper variant="outlined" sx={{ p: 2, height: '100%' }}>
                                        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 2 }}>
                                            <Box>
                                                <Typography variant="h6">{selectedMessage.subject}</Typography>
                                                <Typography variant="body2" color="text.secondary">
                                                    From: {selectedMessage.senderName} ({selectedMessage.senderRole})
                                                </Typography>
                                                <Typography variant="caption" color="text.secondary">
                                                    {formatDate(selectedMessage.sentAt)}
                                                </Typography>
                                            </Box>
                                            <IconButton onClick={() => setSelectedMessage(null)}>
                                                <Close />
                                            </IconButton>
                                        </Box>

                                        <Divider sx={{ my: 2 }} />

                                        <Typography variant="body1" paragraph>
                                            {selectedMessage.content}
                                        </Typography>

                                        <Divider sx={{ my: 2 }} />

                                        <TextField
                                            placeholder="Type your reply..."
                                            multiline
                                            rows={3}
                                            fullWidth
                                            value={replyText}
                                            onChange={(e) => setReplyText(e.target.value)}
                                            sx={{ mb: 2 }}
                                        />
                                        <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1 }}>
                                            <Button onClick={() => setSelectedMessage(null)}>Close</Button>
                                            <Button
                                                variant="contained"
                                                startIcon={<Reply />}
                                                onClick={handleSendReply}
                                                disabled={!replyText.trim() || sendMessage.isPending}
                                            >
                                                Reply
                                            </Button>
                                        </Box>
                                    </Paper>
                                </Grid>
                            )}
                        </Grid>
                    </Box>
                )}

                {/* Conferences Tab */}
                {activeTab === 1 && (
                    <Box sx={{ p: 2 }}>
                        <Grid container spacing={2}>
                            {MOCK_CONFERENCES.map((conference) => (
                                <Grid item xs={12} md={6} key={conference.id}>
                                    <Card variant="outlined">
                                        <CardContent>
                                            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                                                <Box>
                                                    <Typography variant="h6">{conference.parentName}</Typography>
                                                    <Typography variant="body2" color="text.secondary">
                                                        Student: {conference.studentName}
                                                    </Typography>
                                                </Box>
                                                <Chip
                                                    label={conference.status}
                                                    color={getStatusColor(conference.status)}
                                                    size="small"
                                                />
                                            </Box>

                                            <Divider sx={{ my: 1.5 }} />

                                            <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap' }}>
                                                <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                                                    <CalendarMonth fontSize="small" color="action" />
                                                    <Typography variant="body2">
                                                        {new Date(conference.scheduledAt).toLocaleDateString()}
                                                    </Typography>
                                                </Box>
                                                <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                                                    <AccessTime fontSize="small" color="action" />
                                                    <Typography variant="body2">
                                                        {new Date(conference.scheduledAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                                    </Typography>
                                                </Box>
                                                <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                                                    {conference.type === 'virtual' ? (
                                                        <VideoCall fontSize="small" color="action" />
                                                    ) : conference.type === 'phone' ? (
                                                        <Phone fontSize="small" color="action" />
                                                    ) : (
                                                        <Person fontSize="small" color="action" />
                                                    )}
                                                    <Typography variant="body2">
                                                        {CONFERENCE_TYPES.find(t => t.value === conference.type)?.label}
                                                    </Typography>
                                                </Box>
                                            </Box>

                                            {conference.notes && (
                                                <Alert severity="info" sx={{ mt: 2 }}>
                                                    {conference.notes}
                                                </Alert>
                                            )}
                                        </CardContent>
                                    </Card>
                                </Grid>
                            ))}
                        </Grid>
                    </Box>
                )}
            </Paper>

            {/* Compose Message Dialog */}
            <Dialog open={composeOpen} onClose={() => setComposeOpen(false)} maxWidth="sm" fullWidth>
                <DialogTitle>New Message</DialogTitle>
                <DialogContent>
                    <Grid container spacing={2} sx={{ mt: 0.5 }}>
                        <Grid item xs={12}>
                            <TextField
                                label="To"
                                fullWidth
                                placeholder="Enter parent or student name"
                                value={composeForm.to}
                                onChange={(e) => setComposeForm({ ...composeForm, to: e.target.value })}
                            />
                        </Grid>
                        <Grid item xs={12}>
                            <TextField
                                label="Subject"
                                fullWidth
                                value={composeForm.subject}
                                onChange={(e) => setComposeForm({ ...composeForm, subject: e.target.value })}
                            />
                        </Grid>
                        <Grid item xs={12}>
                            <TextField
                                label="Message"
                                multiline
                                rows={6}
                                fullWidth
                                value={composeForm.content}
                                onChange={(e) => setComposeForm({ ...composeForm, content: e.target.value })}
                                placeholder="Type your message here..."
                            />
                        </Grid>
                    </Grid>
                </DialogContent>
                <DialogActions>
                    <Button onClick={() => setComposeOpen(false)}>Cancel</Button>
                    <Button
                        variant="contained"
                        startIcon={<Send />}
                        onClick={handleSendMessage}
                        disabled={!composeForm.to || !composeForm.subject || !composeForm.content || sendMessage.isPending}
                    >
                        {sendMessage.isPending ? 'Sending...' : 'Send Message'}
                    </Button>
                </DialogActions>
            </Dialog>

            {/* Announcement Dialog */}
            <Dialog open={announcementOpen} onClose={() => setAnnouncementOpen(false)} maxWidth="sm" fullWidth>
                <DialogTitle>Send Announcement to Class</DialogTitle>
                <DialogContent>
                    <Grid container spacing={2} sx={{ mt: 0.5 }}>
                        <Grid item xs={12}>
                            <FormControl fullWidth>
                                <InputLabel>Class</InputLabel>
                                <Select
                                    value={announcementForm.classId}
                                    label="Class"
                                    onChange={(e) => setAnnouncementForm({ ...announcementForm, classId: e.target.value })}
                                >
                                    {classes?.map((cls) => (
                                        <MenuItem key={cls.id} value={cls.id}>
                                            {cls.name} - {cls.subject}
                                        </MenuItem>
                                    ))}
                                </Select>
                            </FormControl>
                        </Grid>
                        <Grid item xs={12}>
                            <TextField
                                label="Announcement"
                                multiline
                                rows={4}
                                fullWidth
                                value={announcementForm.message}
                                onChange={(e) => setAnnouncementForm({ ...announcementForm, message: e.target.value })}
                                placeholder="Type your announcement here... This will be sent to all students and parents in the class."
                            />
                        </Grid>
                    </Grid>
                </DialogContent>
                <DialogActions>
                    <Button onClick={() => setAnnouncementOpen(false)}>Cancel</Button>
                    <Button
                        variant="contained"
                        startIcon={<Campaign />}
                        onClick={handleSendAnnouncement}
                        disabled={!announcementForm.classId || !announcementForm.message || sendAnnouncement.isPending}
                    >
                        {sendAnnouncement.isPending ? 'Sending...' : 'Send Announcement'}
                    </Button>
                </DialogActions>
            </Dialog>

            {/* Schedule Conference Dialog */}
            <Dialog open={scheduleConferenceOpen} onClose={() => setScheduleConferenceOpen(false)} maxWidth="sm" fullWidth>
                <DialogTitle>Schedule Parent Conference</DialogTitle>
                <DialogContent>
                    <Grid container spacing={2} sx={{ mt: 0.5 }}>
                        <Grid item xs={12}>
                            <TextField
                                label="Parent Name"
                                fullWidth
                                value={conferenceForm.parentId}
                                onChange={(e) => setConferenceForm({ ...conferenceForm, parentId: e.target.value })}
                                placeholder="Enter parent name"
                            />
                        </Grid>
                        <Grid item xs={12}>
                            <TextField
                                label="Student Name"
                                fullWidth
                                value={conferenceForm.studentId}
                                onChange={(e) => setConferenceForm({ ...conferenceForm, studentId: e.target.value })}
                                placeholder="Enter student name"
                            />
                        </Grid>
                        <Grid item xs={6}>
                            <TextField
                                label="Date & Time"
                                type="datetime-local"
                                fullWidth
                                InputLabelProps={{ shrink: true }}
                                value={conferenceForm.scheduledAt}
                                onChange={(e) => setConferenceForm({ ...conferenceForm, scheduledAt: e.target.value })}
                            />
                        </Grid>
                        <Grid item xs={6}>
                            <TextField
                                select
                                label="Type"
                                fullWidth
                                value={conferenceForm.type}
                                onChange={(e) => setConferenceForm({ ...conferenceForm, type: e.target.value as any })}
                            >
                                {CONFERENCE_TYPES.map((type) => (
                                    <MenuItem key={type.value} value={type.value}>
                                        {type.label}
                                    </MenuItem>
                                ))}
                            </TextField>
                        </Grid>
                        <Grid item xs={12}>
                            <TextField
                                label="Duration (minutes)"
                                type="number"
                                fullWidth
                                value={conferenceForm.duration}
                                onChange={(e) => setConferenceForm({ ...conferenceForm, duration: parseInt(e.target.value) })}
                            />
                        </Grid>
                        <Grid item xs={12}>
                            <TextField
                                label="Notes"
                                multiline
                                rows={2}
                                fullWidth
                                value={conferenceForm.notes}
                                onChange={(e) => setConferenceForm({ ...conferenceForm, notes: e.target.value })}
                                placeholder="Topic or reason for conference..."
                            />
                        </Grid>
                    </Grid>
                </DialogContent>
                <DialogActions>
                    <Button onClick={() => setScheduleConferenceOpen(false)}>Cancel</Button>
                    <Button
                        variant="contained"
                        startIcon={<CalendarMonth />}
                        onClick={handleScheduleConference}
                        disabled={!conferenceForm.parentId || !conferenceForm.scheduledAt || scheduleConference.isPending}
                    >
                        {scheduleConference.isPending ? 'Scheduling...' : 'Schedule Conference'}
                    </Button>
                </DialogActions>
            </Dialog>
        </Box>
    );
}
