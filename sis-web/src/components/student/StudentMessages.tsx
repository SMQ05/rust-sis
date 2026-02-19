import { useState, useMemo } from 'react';
import {
  Box,
  Typography,
  Card,
  CardContent,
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
  ListItemAvatar,
  Avatar,
  Divider,
  Skeleton,
  Badge,
  Tabs,
  Tab,
  Tooltip,
  useTheme,
  useMediaQuery,
  InputAdornment,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Collapse,
  Grid,
} from '@mui/material';
import {
  Email,
  Send,
  Close,
  Reply,
  Search,
  School,
  Person,
  AdminPanelSettings,
  ExpandMore,
  ExpandLess,
} from '@mui/icons-material';
import {
  useMessages,
  useSendMessage,
  useMarkMessageRead,
  type Message,
} from '../../hooks/useStudentData';
import { useAuthStore } from '../../stores/authStore';

// Role Icon Map
const ROLE_ICONS: Record<string, typeof School> = {
  teacher: School,
  parent: Person,
  admin: AdminPanelSettings,
};

const ROLE_COLORS: Record<string, string> = {
  teacher: '#4caf50',
  parent: '#ff9800',
  admin: '#2196f3',
};

// Message Item Component
const MessageItem = ({
  message,
  onClick,
  isSelected,
}: {
  message: Message;
  onClick: () => void;
  isSelected: boolean;
}) => {
  const SenderIcon = ROLE_ICONS[message.senderRole] || Person;
  const isUnread = !message.isRead;

  return (
    <ListItem
      button
      onClick={onClick}
      selected={isSelected}
      sx={{
        bgcolor: isUnread ? 'action.hover' : 'inherit',
        borderLeft: 3,
        borderColor: isUnread ? 'primary.main' : 'transparent',
        '&:hover': { bgcolor: 'action.selected' },
      }}
    >
      <ListItemAvatar>
        <Avatar sx={{ bgcolor: ROLE_COLORS[message.senderRole] || 'grey.500' }}>
          <SenderIcon />
        </Avatar>
      </ListItemAvatar>
      <ListItemText
        primary={
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <Typography
              variant="subtitle2"
              fontWeight={isUnread ? 'bold' : 'normal'}
              noWrap
              sx={{ flex: 1 }}
            >
              {message.senderName}
            </Typography>
            {isUnread && (
              <Badge color="primary" variant="dot" />
            )}
          </Box>
        }
        secondary={
          <Box>
            <Typography
              variant="body2"
              fontWeight={isUnread ? 'medium' : 'normal'}
              color="text.primary"
              noWrap
            >
              {message.subject}
            </Typography>
            <Typography variant="caption" color="text.secondary" noWrap display="block">
              {message.content.substring(0, 60)}
              {message.content.length > 60 ? '...' : ''}
            </Typography>
            <Typography variant="caption" color="text.secondary">
              {new Date(message.sentAt).toLocaleString('en-US', {
                month: 'short',
                day: 'numeric',
                hour: '2-digit',
                minute: '2-digit',
              })}
            </Typography>
          </Box>
        }
      />
    </ListItem>
  );
};

// Message Detail Dialog
const MessageDetailDialog = ({
  open,
  message,
  onClose,
  onReply,
}: {
  open: boolean;
  message: Message | null;
  onClose: () => void;
  onReply: () => void;
}) => {
  const markReadMutation = useMarkMessageRead();

  // Mark as read when opened
  useMemo(() => {
    if (open && message && !message.isRead) {
      markReadMutation.mutate(message.id);
    }
  }, [open, message]);

  if (!message) return null;

  const SenderIcon = ROLE_ICONS[message.senderRole] || Person;

  return (
    <Dialog open={open} onClose={onClose} maxWidth="md" fullWidth>
      <DialogTitle>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
            <Avatar sx={{ bgcolor: ROLE_COLORS[message.senderRole] || 'grey.500' }}>
              <SenderIcon />
            </Avatar>
            <Box>
              <Typography variant="h6">{message.subject}</Typography>
              <Typography variant="body2" color="text.secondary">
                From: {message.senderName} ({message.senderRole})
              </Typography>
            </Box>
          </Box>
          <IconButton onClick={onClose}>
            <Close />
          </IconButton>
        </Box>
      </DialogTitle>
      <DialogContent>
        <Box sx={{ mb: 2 }}>
          <Typography variant="caption" color="text.secondary">
            Sent: {new Date(message.sentAt).toLocaleString()}
            {message.readAt && ` • Read: ${new Date(message.readAt).toLocaleString()}`}
          </Typography>
        </Box>
        <Paper sx={{ p: 3, bgcolor: 'grey.50' }}>
          <Typography variant="body1" sx={{ whiteSpace: 'pre-wrap' }}>
            {message.content}
          </Typography>
        </Paper>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Close</Button>
        <Button
          variant="contained"
          startIcon={<Reply />}
          onClick={onReply}
        >
          Reply
        </Button>
      </DialogActions>
    </Dialog>
  );
};

// Compose Message Dialog
const ComposeMessageDialog = ({
  open,
  onClose,
  replyTo,
}: {
  open: boolean;
  onClose: () => void;
  replyTo?: Message | null;
}) => {

  const sendMutation = useSendMessage();

  const [recipientId, setRecipientId] = useState(replyTo?.senderId || '');
  const [subject, setSubject] = useState(replyTo ? `Re: ${replyTo.subject}` : '');
  const [content, setContent] = useState('');

  // Mock teachers list - in real app, this would come from API
  const teachers = [
    { id: 'teacher1', name: 'Ms. Johnson', subject: 'Mathematics' },
    { id: 'teacher2', name: 'Mr. Smith', subject: 'Physics' },
    { id: 'teacher3', name: 'Mrs. Davis', subject: 'English' },
    { id: 'teacher4', name: 'Dr. Wilson', subject: 'Chemistry' },
  ];

  const handleSubmit = async () => {
    try {
      await sendMutation.mutateAsync({
        recipientId,
        subject,
        content,
        replyTo: replyTo?.id,
      });
      onClose();
      // Reset form
      setRecipientId('');
      setSubject('');
      setContent('');
    } catch (error) {
      console.error('Failed to send message:', error);
    }
  };

  const handleClose = () => {
    onClose();
    if (!replyTo) {
      setRecipientId('');
      setSubject('');
    }
    setContent('');
  };

  return (
    <Dialog open={open} onClose={handleClose} maxWidth="sm" fullWidth>
      <DialogTitle>
        {replyTo ? 'Reply to Message' : 'New Message'}
      </DialogTitle>
      <DialogContent>
        <FormControl fullWidth sx={{ mt: 1, mb: 2 }}>
          <InputLabel>To</InputLabel>
          <Select
            value={recipientId}
            onChange={(e) => setRecipientId(e.target.value)}
            label="To"
            disabled={!!replyTo}
          >
            {teachers.map((teacher) => (
              <MenuItem key={teacher.id} value={teacher.id}>
                <Box>
                  <Typography variant="body1">{teacher.name}</Typography>
                  <Typography variant="caption" color="text.secondary">
                    {teacher.subject}
                  </Typography>
                </Box>
              </MenuItem>
            ))}
          </Select>
        </FormControl>

        <TextField
          fullWidth
          label="Subject"
          value={subject}
          onChange={(e) => setSubject(e.target.value)}
          disabled={!!replyTo}
          sx={{ mb: 2 }}
        />

        <TextField
          fullWidth
          multiline
          rows={6}
          label="Message"
          value={content}
          onChange={(e) => setContent(e.target.value)}
          placeholder="Type your message here..."
        />
      </DialogContent>
      <DialogActions>
        <Button onClick={handleClose}>Cancel</Button>
        <Button
          variant="contained"
          startIcon={<Send />}
          onClick={handleSubmit}
          disabled={!recipientId || !subject.trim() || !content.trim() || sendMutation.isPending}
        >
          {sendMutation.isPending ? 'Sending...' : 'Send'}
        </Button>
      </DialogActions>
    </Dialog>
  );
};

// Parent Communication Log
const ParentCommunicationLog = ({
  messages,
}: {
  messages: Message[];
}) => {
  const parentMessages = messages.filter((m) => m.senderRole === 'parent');
  const [expanded, setExpanded] = useState(false);

  return (
    <Card variant="outlined">
      <CardContent>
        <Box
          sx={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            cursor: 'pointer',
          }}
          onClick={() => setExpanded(!expanded)}
        >
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <Person color="primary" />
            <Typography variant="h6">Parent Communication Log</Typography>
            <Chip label={parentMessages.length} size="small" />
          </Box>
          <IconButton>
            {expanded ? <ExpandLess /> : <ExpandMore />}
          </IconButton>
        </Box>

        <Collapse in={expanded}>
          <Box sx={{ mt: 2 }}>
            {parentMessages.length === 0 ? (
              <Typography color="text.secondary" align="center" sx={{ py: 4 }}>
                No parent communications yet
              </Typography>
            ) : (
              <List>
                {parentMessages.map((message, index) => (
                  <Box key={message.id}>
                    <ListItem>
                      <ListItemAvatar>
                        <Avatar sx={{ bgcolor: 'warning.main' }}>
                          <Person />
                        </Avatar>
                      </ListItemAvatar>
                      <ListItemText
                        primary={message.subject}
                        secondary={
                          <Box>
                            <Typography variant="body2" noWrap>
                              {message.content.substring(0, 100)}
                              {message.content.length > 100 ? '...' : ''}
                            </Typography>
                            <Typography variant="caption" color="text.secondary">
                              {new Date(message.sentAt).toLocaleString()}
                            </Typography>
                          </Box>
                        }
                      />
                    </ListItem>
                    {index < parentMessages.length - 1 && <Divider />}
                  </Box>
                ))}
              </List>
            )}
          </Box>
        </Collapse>
      </CardContent>
    </Card>
  );
};

// Main Component
export default function StudentMessages() {
  const [activeTab, setActiveTab] = useState<'inbox' | 'sent'>('inbox');
  const [selectedMessage, setSelectedMessage] = useState<Message | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const [composeOpen, setComposeOpen] = useState(false);
  const [replyTo, setReplyTo] = useState<Message | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  const { data: messages, isLoading } = useMessages();
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('md'));

  const filteredMessages = useMemo(() => {
    if (!messages) return [];
    let filtered = messages;

    // Filter by tab (inbox/sent)
    if (activeTab === 'inbox') {
      filtered = filtered.filter((m) => m.senderRole !== 'student');
    } else {
      filtered = filtered.filter((m) => m.senderRole === 'student');
    }

    // Apply search
    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      filtered = filtered.filter(
        (m) =>
          m.subject.toLowerCase().includes(query) ||
          m.content.toLowerCase().includes(query) ||
          m.senderName.toLowerCase().includes(query)
      );
    }

    return filtered.sort(
      (a, b) => new Date(b.sentAt).getTime() - new Date(a.sentAt).getTime()
    );
  }, [messages, activeTab, searchQuery]);

  const unreadCount = useMemo(() => {
    return messages?.filter((m) => !m.isRead && m.senderRole !== 'student').length || 0;
  }, [messages]);

  const handleMessageClick = (message: Message) => {
    setSelectedMessage(message);
    setDetailOpen(true);
  };

  const handleReply = () => {
    setReplyTo(selectedMessage);
    setDetailOpen(false);
    setComposeOpen(true);
  };

  const handleCompose = () => {
    setReplyTo(null);
    setComposeOpen(true);
  };

  return (
    <Box sx={{ p: { xs: 1, sm: 2, md: 3 } }}>
      <Typography variant="h4" gutterBottom sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
        <Email color="primary" />
        Messages
      </Typography>

      {/* Stats */}
      <Grid container spacing={2} sx={{ mb: 3 }}>
        <Grid size={{ xs: 6, sm: 3 }}>
          <Card>
            <CardContent sx={{ textAlign: 'center' }}>
              <Badge badgeContent={unreadCount} color="error">
                <Email color="primary" sx={{ fontSize: 32 }} />
              </Badge>
              <Typography variant="h5" fontWeight="bold" sx={{ mt: 1 }}>
                {unreadCount}
              </Typography>
              <Typography variant="caption" color="text.secondary">Unread</Typography>
            </CardContent>
          </Card>
        </Grid>
        <Grid size={{ xs: 6, sm: 3 }}>
          <Card>
            <CardContent sx={{ textAlign: 'center' }}>
              <School color="primary" sx={{ fontSize: 32 }} />
              <Typography variant="h5" fontWeight="bold" sx={{ mt: 1 }}>
                {messages?.filter((m) => m.senderRole === 'teacher').length || 0}
              </Typography>
              <Typography variant="caption" color="text.secondary">From Teachers</Typography>
            </CardContent>
          </Card>
        </Grid>
        <Grid size={{ xs: 6, sm: 3 }}>
          <Card>
            <CardContent sx={{ textAlign: 'center' }}>
              <Person color="primary" sx={{ fontSize: 32 }} />
              <Typography variant="h5" fontWeight="bold" sx={{ mt: 1 }}>
                {messages?.filter((m) => m.senderRole === 'parent').length || 0}
              </Typography>
              <Typography variant="caption" color="text.secondary">From Parents</Typography>
            </CardContent>
          </Card>
        </Grid>
        <Grid size={{ xs: 6, sm: 3 }}>
          <Card>
            <CardContent sx={{ textAlign: 'center' }}>
              <Send color="primary" sx={{ fontSize: 32 }} />
              <Typography variant="h5" fontWeight="bold" sx={{ mt: 1 }}>
                {messages?.filter((m) => m.senderRole === 'student').length || 0}
              </Typography>
              <Typography variant="caption" color="text.secondary">Sent</Typography>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {/* Search and Compose */}
      <Paper sx={{ p: 2, mb: 3 }}>
        <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap' }}>
          <TextField
            size="small"
            placeholder="Search messages..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <Search />
                </InputAdornment>
              ),
            }}
            sx={{ flex: 1, minWidth: 200 }}
          />
          <Button
            variant="contained"
            startIcon={<Send />}
            onClick={handleCompose}
          >
            New Message
          </Button>
        </Box>
      </Paper>

      {/* Tabs and Message List */}
      <Card>
        <Tabs
          value={activeTab}
          onChange={(_, v) => setActiveTab(v)}
          sx={{ borderBottom: 1, borderColor: 'divider' }}
        >
          <Tab
            value="inbox"
            label={
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                Inbox
                {unreadCount > 0 && (
                  <Chip label={unreadCount} size="small" color="error" />
                )}
              </Box>
            }
          />
          <Tab value="sent" label="Sent" />
        </Tabs>

        {isLoading ? (
          <Box sx={{ p: 2 }}>
            {[1, 2, 3].map((i) => (
              <Skeleton key={i} variant="rectangular" height={80} sx={{ mb: 1 }} />
            ))}
          </Box>
        ) : filteredMessages.length === 0 ? (
          <Box sx={{ textAlign: 'center', py: 6 }}>
            <Email sx={{ fontSize: 64, color: 'text.disabled', mb: 2 }} />
            <Typography variant="h6" gutterBottom>
              No messages
            </Typography>
            <Typography color="text.secondary">
              {searchQuery
                ? 'No messages match your search'
                : activeTab === 'inbox'
                ? 'Your inbox is empty'
                : 'You haven\'t sent any messages yet'}
            </Typography>
          </Box>
        ) : (
          <List sx={{ maxHeight: 500, overflow: 'auto' }}>
            {filteredMessages.map((message, index) => (
              <Box key={message.id}>
                <MessageItem
                  message={message}
                  onClick={() => handleMessageClick(message)}
                  isSelected={selectedMessage?.id === message.id}
                />
                {index < filteredMessages.length - 1 && <Divider />}
              </Box>
            ))}
          </List>
        )}
      </Card>

      {/* Parent Communication Log */}
      {messages && (
        <Box sx={{ mt: 3 }}>
          <ParentCommunicationLog messages={messages} />
        </Box>
      )}

      <MessageDetailDialog
        open={detailOpen}
        message={selectedMessage}
        onClose={() => setDetailOpen(false)}
        onReply={handleReply}
      />

      <ComposeMessageDialog
        open={composeOpen}
        onClose={() => {
          setComposeOpen(false);
          setReplyTo(null);
        }}
        replyTo={replyTo}
      />
    </Box>
  );
}
