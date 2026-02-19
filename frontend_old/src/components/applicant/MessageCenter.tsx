import { useState, useRef, useEffect } from 'react'
import './MessageCenter.css'

export interface Message {
    id: string
    subject: string
    content: string
    is_from_school: boolean
    is_read: boolean
    created_at: string
    sender_name?: string
    sender_avatar?: string
    attachments?: Attachment[]
}

export interface Attachment {
    id: string
    file_name: string
    file_url: string
    file_size: number
    mime_type: string
}

interface MessageCenterProps {
    messages: Message[]
    onSendMessage: (content: string, subject: string) => Promise<void>
    onMarkAsRead?: (messageId: string) => Promise<void>
    loading?: boolean
}

export default function MessageCenter({ 
    messages, 
    onSendMessage, 
    onMarkAsRead,
    loading 
}: MessageCenterProps) {
    const [selectedMessage, setSelectedMessage] = useState<Message | null>(null)
    const [newMessageContent, setNewMessageContent] = useState('')
    const [newMessageSubject, setNewMessageSubject] = useState('')
    const [showCompose, setShowCompose] = useState(false)
    const [sending, setSending] = useState(false)
    const messagesEndRef = useRef<HTMLDivElement>(null)

    // Scroll to bottom when messages change
    useEffect(() => {
        if (selectedMessage) {
            messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
        }
    }, [selectedMessage])

    const handleMessageClick = async (message: Message) => {
        setSelectedMessage(message)
        if (!message.is_read && onMarkAsRead) {
            await onMarkAsRead(message.id)
        }
    }

    const handleSendMessage = async () => {
        if (!newMessageContent.trim() || !newMessageSubject.trim()) return
        
        setSending(true)
        try {
            await onSendMessage(newMessageContent, newMessageSubject)
            setNewMessageContent('')
            setNewMessageSubject('')
            setShowCompose(false)
        } finally {
            setSending(false)
        }
    }

    const formatDate = (dateString: string) => {
        const date = new Date(dateString)
        const now = new Date()
        const diffInDays = Math.floor((now.getTime() - date.getTime()) / (1000 * 60 * 60 * 24))
        
        if (diffInDays === 0) {
            return date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
        } else if (diffInDays === 1) {
            return 'Yesterday'
        } else if (diffInDays < 7) {
            return date.toLocaleDateString('en-US', { weekday: 'short' })
        } else {
            return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
        }
    }

    const formatFullDate = (dateString: string) => {
        return new Date(dateString).toLocaleString('en-US', {
            month: 'long',
            day: 'numeric',
            year: 'numeric',
            hour: 'numeric',
            minute: '2-digit'
        })
    }

    const getUnreadCount = () => {
        return messages.filter(m => !m.is_read && m.is_from_school).length
    }

    const formatFileSize = (bytes: number) => {
        if (bytes === 0) return '0 Bytes'
        const k = 1024
        const sizes = ['Bytes', 'KB', 'MB']
        const i = Math.floor(Math.log(bytes) / Math.log(k))
        return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i]
    }

    if (loading) {
        return (
            <div className="message-center loading">
                <div className="loading-spinner"></div>
                <p>Loading messages...</p>
            </div>
        )
    }

    return (
        <div className="message-center">
            <div className="message-header">
                <h3>
                    Messages
                    {getUnreadCount() > 0 && (
                        <span className="unread-badge">{getUnreadCount()}</span>
                    )}
                </h3>
                <button 
                    className="btn-compose"
                    onClick={() => setShowCompose(true)}
                >
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7"></path>
                        <path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z"></path>
                    </svg>
                    New Message
                </button>
            </div>

            <div className="message-container">
                {/* Message List */}
                <div className={`message-list ${selectedMessage ? 'hidden-mobile' : ''}`}>
                    {messages.length === 0 ? (
                        <div className="no-messages">
                            <span className="no-messages-icon">📭</span>
                            <p>No messages yet</p>
                            <span className="no-messages-hint">
                                Messages from the admissions team will appear here
                            </span>
                        </div>
                    ) : (
                        messages.map((message) => (
                            <div
                                key={message.id}
                                className={`message-item ${!message.is_read && message.is_from_school ? 'unread' : ''} ${selectedMessage?.id === message.id ? 'selected' : ''}`}
                                onClick={() => handleMessageClick(message)}
                            >
                                <div className="message-avatar">
                                    {message.is_from_school ? (
                                        <div className="avatar-school">🏫</div>
                                    ) : (
                                        <div className="avatar-user">👤</div>
                                    )}
                                </div>
                                <div className="message-preview">
                                    <div className="message-meta">
                                        <span className="sender-name">
                                            {message.is_from_school ? 'Admissions Team' : 'You'}
                                        </span>
                                        <span className="message-time">
                                            {formatDate(message.created_at)}
                                        </span>
                                    </div>
                                    <span className="message-subject-preview">{message.subject}</span>
                                    <p className="message-content-preview">
                                        {message.content.substring(0, 60)}
                                        {message.content.length > 60 ? '...' : ''}
                                    </p>
                                </div>
                                {!message.is_read && message.is_from_school && (
                                    <span className="unread-dot"></span>
                                )}
                            </div>
                        ))
                    )}
                </div>

                {/* Message Detail / Compose */}
                <div className={`message-detail ${!selectedMessage && !showCompose ? 'empty' : ''}`}>
                    {showCompose ? (
                        <div className="compose-view">
                            <div className="compose-header">
                                <button 
                                    className="btn-back"
                                    onClick={() => setShowCompose(false)}
                                >
                                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                        <path d="M19 12H5M12 19l-7-7 7-7"></path>
                                    </svg>
                                </button>
                                <h4>New Message</h4>
                            </div>
                            <div className="compose-form">
                                <div className="form-field">
                                    <label>To</label>
                                    <input 
                                        type="text" 
                                        value="Admissions Team" 
                                        disabled 
                                    />
                                </div>
                                <div className="form-field">
                                    <label>Subject</label>
                                    <input 
                                        type="text"
                                        value={newMessageSubject}
                                        onChange={(e) => setNewMessageSubject(e.target.value)}
                                        placeholder="Enter subject..."
                                    />
                                </div>
                                <textarea
                                    value={newMessageContent}
                                    onChange={(e) => setNewMessageContent(e.target.value)}
                                    placeholder="Type your message here..."
                                    rows={10}
                                />
                                <div className="compose-actions">
                                    <button 
                                        className="btn-cancel"
                                        onClick={() => setShowCompose(false)}
                                    >
                                        Cancel
                                    </button>
                                    <button 
                                        className="btn-send"
                                        onClick={handleSendMessage}
                                        disabled={!newMessageContent.trim() || !newMessageSubject.trim() || sending}
                                    >
                                        {sending ? (
                                            <span className="sending-spinner"></span>
                                        ) : (
                                            <>
                                                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                                    <line x1="22" y1="2" x2="11" y2="13"></line>
                                                    <polygon points="22 2 15 22 11 13 2 9 22 2"></polygon>
                                                </svg>
                                                Send Message
                                            </>
                                        )}
                                    </button>
                                </div>
                            </div>
                        </div>
                    ) : selectedMessage ? (
                        <div className="message-view">
                            <div className="message-detail-header">
                                <button 
                                    className="btn-back mobile-only"
                                    onClick={() => setSelectedMessage(null)}
                                >
                                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                        <path d="M19 12H5M12 19l-7-7 7-7"></path>
                                    </svg>
                                </button>
                                <h4>{selectedMessage.subject}</h4>
                            </div>
                            <div className="message-info">
                                <div className="message-avatar large">
                                    {selectedMessage.is_from_school ? (
                                        <div className="avatar-school">🏫</div>
                                    ) : (
                                        <div className="avatar-user">👤</div>
                                    )}
                                </div>
                                <div className="message-sender-info">
                                    <span className="sender-name">
                                        {selectedMessage.is_from_school ? 'Admissions Team' : 'You'}
                                    </span>
                                    <span className="message-timestamp">
                                        {formatFullDate(selectedMessage.created_at)}
                                    </span>
                                </div>
                            </div>
                            <div className="message-body">
                                <p>{selectedMessage.content}</p>
                            </div>
                            {selectedMessage.attachments && selectedMessage.attachments.length > 0 && (
                                <div className="message-attachments">
                                    <h5>Attachments</h5>
                                    <div className="attachments-list">
                                        {selectedMessage.attachments.map(attachment => (
                                            <a 
                                                key={attachment.id}
                                                href={attachment.file_url}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="attachment-item"
                                            >
                                                <span className="attachment-icon">📎</span>
                                                <span className="attachment-name">{attachment.file_name}</span>
                                                <span className="attachment-size">
                                                    ({formatFileSize(attachment.file_size)})
                                                </span>
                                            </a>
                                        ))}
                                    </div>
                                </div>
                            )}
                            <div ref={messagesEndRef} />
                        </div>
                    ) : (
                        <div className="empty-state">
                            <span className="empty-icon">💬</span>
                            <p>Select a message to view</p>
                            <span className="empty-hint">
                                Or start a new conversation with the admissions team
                            </span>
                        </div>
                    )}
                </div>
            </div>
        </div>
    )
}
