import React, { useState } from 'react';
import {
    Box,
    Card,
    CardContent,
    Typography,
    Tabs,
    Tab,
    List,
    ListItem,
    ListItemButton,
    ListItemText,
    ListItemAvatar,
    Avatar,
    Chip,
    Button,
    Dialog,
    DialogTitle,
    DialogContent,
    DialogActions,
    TextField,
    IconButton,
    Badge,
    Paper,
    Divider,
    Grid2,
    LinearProgress,
    Alert,
} from '@mui/material';
import {
    Message,
    Send,
    Campaign,
    CalendarMonth,
    Refresh,
    AttachFile,
    Close,
    School,
    Person,
    Visibility,
} from '@mui/icons-material';
import {
    useMessages,
    useSendMessage,
    useMarkMessageRead,
    useAnnouncements,
    useConferences,
    useScheduleConference,
} from '../../hooks/useParentData';
import { Message as MessageType, Announcement, Conference, Child } from '../../types/parent';

interface ParentCommunicationProps {
    children: Child[];
}

// Message Detail Dialog
const MessageDetailDialog: React.FC<{
    message: MessageType | null;
    open: boolean;
    onClose: () => void;
}> = ({ message, open, onClose }) => {
    if (!message) return null;

    return (
        <Dialog open={open} onClose={onClose} maxWidth="md" fullWidth>
            <DialogTitle>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Typography variant="h6">{message.subject}</Typography>
                    <IconButton onClick={onClose} size="small">
                        <Close />
                    </IconButton>
                </Box>
            </DialogTitle>
            <DialogContent>
                <Box sx={{ mb: 2 }}>
                    <Typography variant="subtitle2" color="textSecondary">
                        From: {message.senderName} ({message.senderRole})
                    </Typography>
                    <Typography variant="caption" color="textSecondary">
                        {new Date(message.date).toLocaleString()}
                    </Typography>
                    {message.childName && (
                        <Chip
                            size="small"
                            label={`Re: ${message.childName}`}
                            color="primary"
                            sx={{ ml: 1 }}
                        />
                    )}
                </Box>
                <Paper variant="outlined" sx={{ p: 2, bgcolor: 'grey.50' }}>
                    <Typography variant="body1" sx={{ whiteSpace: 'pre-wrap' }}>
                        {message.content}
                    </Typography>
                </Paper>
                {message.attachments && message.attachments.length > 0 && (
                    <Box sx={{ mt: 2 }}>
                        <Typography variant="subtitle2" gutterBottom>Attachments</Typography>
                        {message.attachments.map((att) => (
                            <Button
                                key={att.id}
                                size="small"
                                startIcon={<AttachFile />}
                                href={att.url}
                                target="_blank"
                                sx={{ mr: 1 }}
                            >
                                {att.name}
                            </Button>
                        ))}
                    </Box>
                )}
            </DialogContent>
            <DialogActions>
                <Button onClick={onClose}>Close</Button>
                <Button variant="contained" startIcon={<Send />}>
                    Reply
                </Button>
            </DialogActions>
        </Dialog>
    );
};

// Send Message Dialog
const SendMessageDialog: React.FC<{
    open: boolean;
    onClose: () => void;
    children: Child[];
}> = ({ open, onClose, children }) => {
    const [recipientId, setRecipientId] = useState('');
    const [subject, setSubject] = useState('');
    const [content, setContent] = useState('');
    const [selectedChild, setSelectedChild] = useState('');
    const sendMessage = useSendMessage();

    const handleSend = () => {
        sendMessage.mutate(
            {
                recipientId,
                subject,
                content,
                childId: selectedChild || undefined,
            },
            {
                onSuccess: () => {
                    setRecipientId('');
                    setSubject('');
                    setContent('');
                    setSelectedChild('');
                    onClose();
                },
            }
        );
    };

    return (
        <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
            <DialogTitle>Send Message to Teacher</DialogTitle>
            <DialogContent>
                <TextField
                    select
                    label="Select Child"
                    fullWidth
                    margin="normal"
                    value={selectedChild}
                    onChange={(e) => setSelectedChild(e.target.value)}
                    SelectProps={{ native: true }}
                >
                    <option value="">General inquiry</option>
                    {children.map((child) => (
                        <option key={child.id} value={child.id}>{child.name}</option>
                    ))}
                </TextField>
                <TextField
                    label="To (Teacher)"
                    fullWidth
                    margin="normal"
                    value={recipientId}
                    onChange={(e) => setRecipientId(e.target.value)}
                    placeholder="Teacher ID or name"
                />
                <TextField
                    label="Subject"
                    fullWidth
                    margin="normal"
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                />
                <TextField
                    label="Message"
                    fullWidth
                    margin="normal"
                    multiline
                    rows={4}
                    value={content}
                    onChange={(e) => setContent(e.target.value)}
                />
            </DialogContent>
            <DialogActions>
                <Button onClick={onClose}>Cancel</Button>
                <Button
                    variant="contained"
                    onClick={handleSend}
                    disabled={!recipientId || !subject || !content || sendMessage.isPending}
                    startIcon={<Send />}
                >
                    {sendMessage.isPending ? 'Sending...' : 'Send'}
                </Button>
            </DialogActions>
        </Dialog>
    );
};

// Schedule Conference Dialog
const ScheduleConferenceDialog: React.FC<{
    open: boolean;
    onClose: () => void;
    children: Child[];
}> = ({ open, onClose, children }) => {
    const [childId, setChildId] = useState('');
    const [teacherId, setTeacherId] = useState('');
    const [date, setDate] = useState('');
    const [time, setTime] = useState('');
    const [type, setType] = useState<'in_person' | 'virtual' | 'phone'>('in_person');
    const [notes, setNotes] = useState('');
    const scheduleConference = useScheduleConference();

    const handleSchedule = () => {
        scheduleConference.mutate(
            { childId, teacherId, date, time, type, notes },
            {
                onSuccess: () => {
                    onClose();
                },
            }
        );
    };

    return (
        <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
            <DialogTitle>Schedule Parent-Teacher Conference</DialogTitle>
            <DialogContent>
                <TextField
                    select
                    label="Select Child"
                    fullWidth
                    margin="normal"
                    value={childId}
                    onChange={(e) => setChildId(e.target.value)}
                    SelectProps={{ native: true }}
                    required
                >
                    <option value="">Select a child</option>
                    {children.map((child) => (
                        <option key={child.id} value={child.id}>{child.name}</option>
                    ))}
                </TextField>
                <TextField
                    label="Teacher"
                    fullWidth
                    margin="normal"
                    value={teacherId}
                    onChange={(e) => setTeacherId(e.target.value)}
                    placeholder="Teacher ID or name"
                    required
                />
                <Grid container spacing={2}>
                    <Grid item xs={6}>
                        <TextField
                            label="Date"
                            type="date"
                            fullWidth
                            margin="normal"
                            value={date}
                            onChange={(e) => setDate(e.target.value)}
                            InputLabelProps={{ shrink: true }}
                            required
                        />
                    </Grid>
                    <Grid item xs={6}>
                        <TextField
                            label="Time"
                            type="time"
                            fullWidth
                            margin="normal"
                            value={time}
                            onChange={(e) => setTime(e.target.value)}
                            InputLabelProps={{ shrink: true }}
                            required
                        />
                    </Grid>
                </Grid>
                <TextField
                    select
                    label="Meeting Type"
                    fullWidth
                    margin="normal"
                    value={type}
                    onChange={(e) => setType(e.target.value as 'in_person' | 'virtual' | 'phone')}
                    SelectProps={{ native: true }}
                >
                    <option value="in_person">In Person</option>
                    <option value="virtual">Virtual</option>
                    <option value="phone">Phone</option>
                </TextField>
                <TextField
                    label="Notes for Teacher"
                    fullWidth
                    margin="normal"
                    multiline
                    rows={2}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Topics you'd like to discuss..."
                />
            </DialogContent>
            <DialogActions>
                <Button onClick={onClose}>Cancel</Button>
                <Button
                    variant="contained"
                    onClick={handleSchedule}
                    disabled={!childId || !teacherId || !date || !time || scheduleConference.isPending}
                    startIcon={<CalendarMonth />}
                >
                    {scheduleConference.isPending ? 'Scheduling...' : 'Schedule'}
                </Button>
            </DialogActions>
        </Dialog>
    );
};

// Announcement Card
const AnnouncementCard: React.FC<{ announcement: Announcement }> = ({ announcement }) => {
    const getPriorityColor = (priority: string) => {
        switch (priority) {
            case 'high': return 'error';
            case 'normal': return 'info';
            default: return 'default';
        }
    };

    return (
        <Paper variant="outlined" sx={{ p: 2, mb: 2 }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 1 }}>
                <Typography variant="subtitle1" fontWeight="medium">{announcement.title}</Typography>
                <Chip
                    size="small"
                    label={announcement.priority}
                    color={getPriorityColor(announcement.priority) as 'error' | 'info' | 'default'}
                />
            </Box>
            <Typography variant="caption" color="textSecondary" display="block" gutterBottom>
                By {announcement.author} • {new Date(announcement.date).toLocaleDateString()}
            </Typography>
            <Typography variant="body2" sx={{ mt: 1 }}>
                {announcement.content.length > 150
                    ? `${announcement.content.substring(0, 150)}...`
                    : announcement.content}
            </Typography>
            {announcement.attachments && announcement.attachments.length > 0 && (
                <Box sx={{ mt: 1 }}>
                    {announcement.attachments.map((att) => (
                        <Button
                            key={att.id}
                            size="small"
                            startIcon={<AttachFile />}
                            href={att.url}
                            target="_blank"
                        >
                            {att.name}
                        </Button>
                    ))}
                </Box>
            )}
        </Paper>
    );
};

// Conference Card
const ConferenceCard: React.FC<{ conference: Conference }> = ({ conference }) => {
    const getStatusColor = (status: string) => {
        switch (status) {
            case 'scheduled': return 'primary';
            case 'completed': return 'success';
            case 'cancelled': return 'error';
            default: return 'default';
        }
    };

    const getTypeIcon = (type: string) => {
        switch (type) {
            case 'virtual': return <School fontSize="small" />;
            case 'phone': return <Message fontSize="small" />;
            default: return <Person fontSize="small" />;
        }
    };

    const isUpcoming = new Date(conference.date) > new Date() && conference.status === 'scheduled';

    return (
        <Paper variant="outlined" sx={{ p: 2, mb: 2, borderLeft: 4, borderColor: isUpcoming ? 'primary.main' : 'grey.300' }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <Box>
                    <Typography variant="subtitle1" fontWeight="medium">
                        Conference with {conference.teacherName}
                    </Typography>
                    <Typography variant="body2" color="textSecondary">
                        For: {conference.childName}
                    </Typography>
                </Box>
                <Chip
                    size="small"
                    label={conference.status}
                    color={getStatusColor(conference.status) as 'primary' | 'success' | 'error' | 'default'}
                />
            </Box>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mt: 1 }}>
                <Chip
                    size="small"
                    icon={getTypeIcon(conference.type)}
                    label={conference.type.replace('_', ' ')}
                    variant="outlined"
                />
                <Typography variant="body2">
                    {new Date(conference.date).toLocaleDateString()} at {conference.time}
                </Typography>
            </Box>
            {conference.meetingLink && isUpcoming && (
                <Button
                    size="small"
                    variant="contained"
                    href={conference.meetingLink}
                    target="_blank"
                    sx={{ mt: 1 }}
                >
                    Join Meeting
                </Button>
            )}
            {conference.notes && conference.status === 'completed' && (
                <Box sx={{ mt: 1, p: 1, bgcolor: 'grey.50', borderRadius: 1 }}>
                    <Typography variant="caption" color="textSecondary">Notes:</Typography>
                    <Typography variant="body2">{conference.notes}</Typography>
                </Box>
            )}
        </Paper>
    );
};

export const ParentCommunication: React.FC<ParentCommunicationProps> = ({ children }) => {
    const [activeTab, setActiveTab] = useState(0);
    const [selectedMessage, setSelectedMessage] = useState<MessageType | null>(null);
    const [messageDetailOpen, setMessageDetailOpen] = useState(false);
    const [sendMessageOpen, setSendMessageOpen] = useState(false);
    const [scheduleConferenceOpen, setScheduleConferenceOpen] = useState(false);

    const { data: inboxMessages, isLoading: inboxLoading } = useMessages('inbox');
    const { data: announcements, isLoading: announcementsLoading } = useAnnouncements(5);
    const { data: conferences, isLoading: conferencesLoading } = useConferences();
    const markMessageRead = useMarkMessageRead();

    const unreadCount = inboxMessages?.filter(m => !m.isRead).length || 0;

    const handleMessageClick = (message: MessageType) => {
        setSelectedMessage(message);
        setMessageDetailOpen(true);
        if (!message.isRead) {
            markMessageRead.mutate(message.id);
        }
    };

    return (
        <>
            <Card>
                <CardContent>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2, flexWrap: 'wrap', gap: 2 }}>
                        <Typography variant="h6">
                            <Message sx={{ mr: 1, verticalAlign: 'middle' }} />
                            Communication
                        </Typography>
                        <Box sx={{ display: 'flex', gap: 1 }}>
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
                                onClick={() => setSendMessageOpen(true)}
                            >
                                New Message
                            </Button>
                        </Box>
                    </Box>

                    <Tabs value={activeTab} onChange={(_, v) => setActiveTab(v)} sx={{ mb: 2 }}>
                        <Tab
                            label={
                                <Badge badgeContent={unreadCount} color="error">
                                    Messages
                                </Badge>
                            }
                        />
                        <Tab label="Announcements" />
                        <Tab label="Conferences" />
                    </Tabs>

                    {/* Messages Tab */}
                    {activeTab === 0 && (
                        inboxLoading ? (
                            <LinearProgress />
                        ) : inboxMessages && inboxMessages.length > 0 ? (
                            <List>
                                {inboxMessages.map((message) => (
                                    <ListItem
                                        key={message.id}
                                        button
                                        onClick={() => handleMessageClick(message)}
                                        sx={{
                                            bgcolor: message.isRead ? 'transparent' : 'action.hover',
                                            borderRadius: 1,
                                            mb: 1,
                                        }}
                                    >
                                        <ListItemAvatar>
                                            <Avatar>
                                                {message.senderRole === 'teacher' ? <School /> : <Person />}
                                            </Avatar>
                                        </ListItemAvatar>
                                        <ListItemText
                                            primary={
                                                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                                    <Typography variant="subtitle2" fontWeight={message.isRead ? 'normal' : 'bold'}>
                                                        {message.subject}
                                                    </Typography>
                                                    {!message.isRead && (
                                                        <Chip size="small" label="New" color="primary" sx={{ height: 18, fontSize: '0.6rem' }} />
                                                    )}
                                                </Box>
                                            }
                                            secondary={
                                                <>
                                                    <Typography component="span" variant="body2">
                                                        From: {message.senderName}
                                                    </Typography>
                                                    {message.childName && (
                                                        <Chip size="small" label={message.childName} sx={{ ml: 1, height: 18 }} />
                                                    )}
                                                    <Typography variant="caption" display="block" color="textSecondary">
                                                        {new Date(message.date).toLocaleDateString()}
                                                    </Typography>
                                                </>
                                            }
                                        />
                                    </ListItem>
                                ))}
                            </List>
                        ) : (
                            <Paper variant="outlined" sx={{ p: 4, textAlign: 'center' }}>
                                <Message sx={{ fontSize: 48, color: 'text.secondary', mb: 1 }} />
                                <Typography variant="body1" color="textSecondary">No messages</Typography>
                            </Paper>
                        )
                    )}

                    {/* Announcements Tab */}
                    {activeTab === 1 && (
                        announcementsLoading ? (
                            <LinearProgress />
                        ) : announcements && announcements.length > 0 ? (
                            announcements.map((announcement) => (
                                <AnnouncementCard key={announcement.id} announcement={announcement} />
                            ))
                        ) : (
                            <Paper variant="outlined" sx={{ p: 4, textAlign: 'center' }}>
                                <Campaign sx={{ fontSize: 48, color: 'text.secondary', mb: 1 }} />
                                <Typography variant="body1" color="textSecondary">No announcements</Typography>
                            </Paper>
                        )
                    )}

                    {/* Conferences Tab */}
                    {activeTab === 2 && (
                        conferencesLoading ? (
                            <LinearProgress />
                        ) : conferences && conferences.length > 0 ? (
                            conferences.map((conference) => (
                                <ConferenceCard key={conference.id} conference={conference} />
                            ))
                        ) : (
                            <Paper variant="outlined" sx={{ p: 4, textAlign: 'center' }}>
                                <CalendarMonth sx={{ fontSize: 48, color: 'text.secondary', mb: 1 }} />
                                <Typography variant="body1" color="textSecondary">No conferences scheduled</Typography>
                            </Paper>
                        )
                    )}
                </CardContent>
            </Card>

            {/* Dialogs */}
            <MessageDetailDialog
                message={selectedMessage}
                open={messageDetailOpen}
                onClose={() => setMessageDetailOpen(false)}
            />
            <SendMessageDialog
                open={sendMessageOpen}
                onClose={() => setSendMessageOpen(false)}
                children={children}
            />
            <ScheduleConferenceDialog
                open={scheduleConferenceOpen}
                onClose={() => setScheduleConferenceOpen(false)}
                children={children}
            />
        </>
    );
};

export default ParentCommunication;
