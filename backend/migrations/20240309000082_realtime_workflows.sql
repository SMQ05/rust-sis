-- Migration: Real-time Features & Workflow Engine
-- Created: 2024-03-09
-- Description: Creates tables for WebSocket sessions, real-time events, workflows, approvals,
--              notification subscriptions, live classes, and chat messaging

-- Enable UUID extension if not already enabled
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- =============================================================================
-- TABLE: websocket_sessions
-- Description: Tracks active and historical WebSocket connections
-- =============================================================================
CREATE TABLE websocket_sessions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL,
    session_token VARCHAR(255) NOT NULL UNIQUE,
    connection_id VARCHAR(255) NOT NULL UNIQUE,
    connected_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    last_ping TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    ip_address INET,
    user_agent TEXT,
    subscriptions JSONB DEFAULT '[]'::jsonb NOT NULL,
    is_active BOOLEAN DEFAULT TRUE NOT NULL,
    disconnected_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    
    CONSTRAINT websocket_sessions_user_id_fk 
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- Indexes for websocket_sessions
CREATE INDEX idx_websocket_sessions_user_id ON websocket_sessions(user_id);
CREATE INDEX idx_websocket_sessions_session_token ON websocket_sessions(session_token);
CREATE INDEX idx_websocket_sessions_connection_id ON websocket_sessions(connection_id);
CREATE INDEX idx_websocket_sessions_is_active ON websocket_sessions(is_active) WHERE is_active = TRUE;
CREATE INDEX idx_websocket_sessions_connected_at ON websocket_sessions(connected_at);
CREATE INDEX idx_websocket_sessions_last_ping ON websocket_sessions(last_ping);
CREATE INDEX idx_websocket_sessions_subscriptions ON websocket_sessions USING GIN (subscriptions);

-- Comments for websocket_sessions
COMMENT ON TABLE websocket_sessions IS 'Stores WebSocket connection sessions for real-time communication';
COMMENT ON COLUMN websocket_sessions.id IS 'Unique identifier for the session';
COMMENT ON COLUMN websocket_sessions.user_id IS 'Reference to the connected user';
COMMENT ON COLUMN websocket_sessions.session_token IS 'Unique session token for authentication';
COMMENT ON COLUMN websocket_sessions.connection_id IS 'Unique WebSocket connection identifier';
COMMENT ON COLUMN websocket_sessions.connected_at IS 'Timestamp when the connection was established';
COMMENT ON COLUMN websocket_sessions.last_ping IS 'Timestamp of the last keep-alive ping';
COMMENT ON COLUMN websocket_sessions.ip_address IS 'Client IP address';
COMMENT ON COLUMN websocket_sessions.user_agent IS 'Client user agent string';
COMMENT ON COLUMN websocket_sessions.subscriptions IS 'JSON array of subscribed channels/topics';
COMMENT ON COLUMN websocket_sessions.is_active IS 'Whether the session is currently active';
COMMENT ON COLUMN websocket_sessions.disconnected_at IS 'Timestamp when the connection was closed';

-- =============================================================================
-- TABLE: realtime_events
-- Description: Stores events to be delivered via WebSocket or push notifications
-- =============================================================================
CREATE TABLE realtime_events (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    event_type VARCHAR(50) NOT NULL CHECK (event_type IN ('notification', 'alert', 'update', 'sync')),
    channel VARCHAR(255) NOT NULL,
    payload JSONB NOT NULL DEFAULT '{}'::jsonb,
    target_users JSONB DEFAULT NULL,
    target_roles JSONB DEFAULT NULL,
    sent_count INTEGER DEFAULT 0 NOT NULL,
    delivered_count INTEGER DEFAULT 0 NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    
    CONSTRAINT realtime_events_sent_count_check CHECK (sent_count >= 0),
    CONSTRAINT realtime_events_delivered_count_check CHECK (delivered_count >= 0),
    CONSTRAINT realtime_events_delivered_not_exceed_sent CHECK (delivered_count <= sent_count)
);

-- Indexes for realtime_events
CREATE INDEX idx_realtime_events_event_type ON realtime_events(event_type);
CREATE INDEX idx_realtime_events_channel ON realtime_events(channel);
CREATE INDEX idx_realtime_events_created_at ON realtime_events(created_at);
CREATE INDEX idx_realtime_events_payload ON realtime_events USING GIN (payload);
CREATE INDEX idx_realtime_events_target_users ON realtime_events USING GIN (target_users);
CREATE INDEX idx_realtime_events_target_roles ON realtime_events USING GIN (target_roles);
CREATE INDEX idx_realtime_events_type_channel_created ON realtime_events(event_type, channel, created_at);

-- Comments for realtime_events
COMMENT ON TABLE realtime_events IS 'Stores real-time events for delivery via WebSocket or push notifications';
COMMENT ON COLUMN realtime_events.event_type IS 'Type of event: notification, alert, update, or sync';
COMMENT ON COLUMN realtime_events.channel IS 'Channel name for routing the event';
COMMENT ON COLUMN realtime_events.payload IS 'JSON payload containing event data';
COMMENT ON COLUMN realtime_events.target_users IS 'JSON array of user IDs to receive this event (NULL = all)';
COMMENT ON COLUMN realtime_events.target_roles IS 'JSON array of role IDs to receive this event (NULL = all)';
COMMENT ON COLUMN realtime_events.sent_count IS 'Number of times the event was sent';
COMMENT ON COLUMN realtime_events.delivered_count IS 'Number of successful deliveries';

-- =============================================================================
-- TABLE: workflow_definitions
-- Description: Defines workflow templates and their configurations
-- =============================================================================
CREATE TABLE workflow_definitions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    workflow_name VARCHAR(255) NOT NULL,
    workflow_type VARCHAR(50) NOT NULL CHECK (workflow_type IN ('approval', 'notification', 'escalation')),
    trigger_event VARCHAR(255) NOT NULL,
    trigger_condition JSONB DEFAULT '{}'::jsonb NOT NULL,
    workflow_steps JSONB NOT NULL DEFAULT '[]'::jsonb,
    is_active BOOLEAN DEFAULT TRUE NOT NULL,
    version INTEGER DEFAULT 1 NOT NULL,
    created_by UUID NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    
    CONSTRAINT workflow_definitions_created_by_fk 
        FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE RESTRICT,
    CONSTRAINT workflow_definitions_version_check CHECK (version > 0)
);

-- Indexes for workflow_definitions
CREATE INDEX idx_workflow_definitions_workflow_type ON workflow_definitions(workflow_type);
CREATE INDEX idx_workflow_definitions_trigger_event ON workflow_definitions(trigger_event);
CREATE INDEX idx_workflow_definitions_is_active ON workflow_definitions(is_active);
CREATE INDEX idx_workflow_definitions_created_by ON workflow_definitions(created_by);
CREATE INDEX idx_workflow_definitions_trigger_condition ON workflow_definitions USING GIN (trigger_condition);
CREATE INDEX idx_workflow_definitions_active_type ON workflow_definitions(is_active, workflow_type);

-- Comments for workflow_definitions
COMMENT ON TABLE workflow_definitions IS 'Defines reusable workflow templates';
COMMENT ON COLUMN workflow_definitions.workflow_name IS 'Human-readable name of the workflow';
COMMENT ON COLUMN workflow_definitions.workflow_type IS 'Type: approval, notification, or escalation';
COMMENT ON COLUMN workflow_definitions.trigger_event IS 'Event that triggers this workflow';
COMMENT ON COLUMN workflow_definitions.trigger_condition IS 'JSON conditions that must be met to trigger';
COMMENT ON COLUMN workflow_definitions.workflow_steps IS 'JSON array defining the workflow steps';
COMMENT ON COLUMN workflow_definitions.is_active IS 'Whether this workflow definition is active';
COMMENT ON COLUMN workflow_definitions.version IS 'Version number for workflow iterations';
COMMENT ON COLUMN workflow_definitions.created_by IS 'User who created this workflow definition';

-- =============================================================================
-- TABLE: workflow_instances
-- Description: Running or completed instances of workflow definitions
-- =============================================================================
CREATE TABLE workflow_instances (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    workflow_definition_id UUID NOT NULL,
    entity_type VARCHAR(100) NOT NULL,
    entity_id UUID NOT NULL,
    status VARCHAR(50) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'running', 'completed', 'cancelled')),
    current_step INTEGER DEFAULT 0 NOT NULL,
    context_data JSONB DEFAULT '{}'::jsonb NOT NULL,
    started_at TIMESTAMP WITH TIME ZONE,
    completed_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    
    CONSTRAINT workflow_instances_definition_fk 
        FOREIGN KEY (workflow_definition_id) REFERENCES workflow_definitions(id) ON DELETE RESTRICT,
    CONSTRAINT workflow_instances_current_step_check CHECK (current_step >= 0),
    CONSTRAINT workflow_instances_completed_after_started CHECK (
        completed_at IS NULL OR started_at IS NULL OR completed_at >= started_at
    )
);

-- Indexes for workflow_instances
CREATE INDEX idx_workflow_instances_definition_id ON workflow_instances(workflow_definition_id);
CREATE INDEX idx_workflow_instances_entity ON workflow_instances(entity_type, entity_id);
CREATE INDEX idx_workflow_instances_status ON workflow_instances(status);
CREATE INDEX idx_workflow_instances_created_at ON workflow_instances(created_at);
CREATE INDEX idx_workflow_instances_context_data ON workflow_instances USING GIN (context_data);
CREATE INDEX idx_workflow_instances_status_entity ON workflow_instances(status, entity_type, entity_id);
CREATE INDEX idx_workflow_instances_started_at ON workflow_instances(started_at) WHERE started_at IS NOT NULL;

-- Comments for workflow_instances
COMMENT ON TABLE workflow_instances IS 'Running or completed instances of workflow definitions';
COMMENT ON COLUMN workflow_instances.workflow_definition_id IS 'Reference to the workflow template';
COMMENT ON COLUMN workflow_instances.entity_type IS 'Type of entity this workflow is processing (e.g., enrollment, grade)';
COMMENT ON COLUMN workflow_instances.entity_id IS 'ID of the entity being processed';
COMMENT ON COLUMN workflow_instances.status IS 'Current status: pending, running, completed, or cancelled';
COMMENT ON COLUMN workflow_instances.current_step IS 'Index of the current step in the workflow';
COMMENT ON COLUMN workflow_instances.context_data IS 'JSON data shared across workflow steps';
COMMENT ON COLUMN workflow_instances.started_at IS 'When the workflow instance started execution';
COMMENT ON COLUMN workflow_instances.completed_at IS 'When the workflow instance finished';

-- =============================================================================
-- TABLE: approval_workflows
-- Description: Approval steps within workflow instances
-- =============================================================================
CREATE TABLE approval_workflows (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    workflow_instance_id UUID NOT NULL,
    approver_role UUID,
    approver_id UUID,
    approval_order INTEGER NOT NULL DEFAULT 1,
    approval_status VARCHAR(50) NOT NULL DEFAULT 'pending' CHECK (approval_status IN ('pending', 'approved', 'rejected')),
    comments TEXT,
    decided_at TIMESTAMP WITH TIME ZONE,
    due_date TIMESTAMP WITH TIME ZONE,
    reminded_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    
    CONSTRAINT approval_workflows_instance_fk 
        FOREIGN KEY (workflow_instance_id) REFERENCES workflow_instances(id) ON DELETE CASCADE,
    -- Note: approver_role references a roles table that doesn't exist yet
    -- CONSTRAINT approval_workflows_approver_role_fk 
    --     FOREIGN KEY (approver_role) REFERENCES roles(id) ON DELETE SET NULL,
    CONSTRAINT approval_workflows_approver_fk 
        FOREIGN KEY (approver_id) REFERENCES users(id) ON DELETE SET NULL,
    CONSTRAINT approval_workflows_order_check CHECK (approval_order > 0),
    CONSTRAINT approval_workflows_decided_check CHECK (
        (approval_status = 'pending' AND decided_at IS NULL) OR
        (approval_status IN ('approved', 'rejected') AND decided_at IS NOT NULL)
    )
);

-- Indexes for approval_workflows
CREATE INDEX idx_approval_workflows_instance_id ON approval_workflows(workflow_instance_id);
CREATE INDEX idx_approval_workflows_approver_role ON approval_workflows(approver_role);
CREATE INDEX idx_approval_workflows_approver_id ON approval_workflows(approver_id);
CREATE INDEX idx_approval_workflows_status ON approval_workflows(approval_status);
CREATE INDEX idx_approval_workflows_order ON approval_workflows(workflow_instance_id, approval_order);
CREATE INDEX idx_approval_workflows_due_date ON approval_workflows(due_date) WHERE due_date IS NOT NULL;
CREATE INDEX idx_approval_workflows_pending ON approval_workflows(approval_status, due_date) WHERE approval_status = 'pending';

-- Comments for approval_workflows
COMMENT ON TABLE approval_workflows IS 'Individual approval steps within workflow instances';
COMMENT ON COLUMN approval_workflows.workflow_instance_id IS 'Reference to the parent workflow instance';
COMMENT ON COLUMN approval_workflows.approver_role IS 'Role required to complete this approval (if not specific user)';
COMMENT ON COLUMN approval_workflows.approver_id IS 'Specific user assigned to approve (if designated)';
COMMENT ON COLUMN approval_workflows.approval_order IS 'Order of this approval step within the workflow';
COMMENT ON COLUMN approval_workflows.approval_status IS 'Current status: pending, approved, or rejected';
COMMENT ON COLUMN approval_workflows.comments IS 'Comments provided by the approver';
COMMENT ON COLUMN approval_workflows.decided_at IS 'Timestamp when the decision was made';
COMMENT ON COLUMN approval_workflows.due_date IS 'Deadline for this approval';
COMMENT ON COLUMN approval_workflows.reminded_at IS 'Last reminder sent timestamp';

-- =============================================================================
-- TABLE: notification_subscriptions
-- Description: User notification preferences and subscriptions
-- =============================================================================
CREATE TABLE notification_subscriptions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL,
    channel VARCHAR(50) NOT NULL CHECK (channel IN ('websocket', 'push', 'email', 'sms')),
    subscription_type VARCHAR(50) NOT NULL DEFAULT 'all' CHECK (subscription_type IN ('all', 'role_based', 'custom')),
    filters JSONB DEFAULT '{}'::jsonb,
    is_active BOOLEAN DEFAULT TRUE NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    
    CONSTRAINT notification_subscriptions_user_fk 
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    CONSTRAINT notification_subscriptions_unique_user_channel 
        UNIQUE (user_id, channel)
);

-- Indexes for notification_subscriptions
CREATE INDEX idx_notification_subscriptions_user_id ON notification_subscriptions(user_id);
CREATE INDEX idx_notification_subscriptions_channel ON notification_subscriptions(channel);
CREATE INDEX idx_notification_subscriptions_is_active ON notification_subscriptions(is_active);
CREATE INDEX idx_notification_subscriptions_type ON notification_subscriptions(subscription_type);
CREATE INDEX idx_notification_subscriptions_filters ON notification_subscriptions USING GIN (filters);
CREATE INDEX idx_notification_subscriptions_active_channel ON notification_subscriptions(is_active, channel);

-- Comments for notification_subscriptions
COMMENT ON TABLE notification_subscriptions IS 'User preferences for notification delivery channels';
COMMENT ON COLUMN notification_subscriptions.user_id IS 'Reference to the subscribed user';
COMMENT ON COLUMN notification_subscriptions.channel IS 'Delivery channel: websocket, push, email, or sms';
COMMENT ON COLUMN notification_subscriptions.subscription_type IS 'Filter type: all, role_based, or custom';
COMMENT ON COLUMN notification_subscriptions.filters IS 'JSON filters for notification criteria';
COMMENT ON COLUMN notification_subscriptions.is_active IS 'Whether this subscription is active';

-- =============================================================================
-- TABLE: live_class_sessions
-- Description: Live online class sessions (virtual classrooms)
-- =============================================================================
CREATE TABLE live_class_sessions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    class_id UUID NOT NULL,
    teacher_id UUID NOT NULL,
    session_code VARCHAR(50) NOT NULL UNIQUE,
    started_at TIMESTAMP WITH TIME ZONE,
    ended_at TIMESTAMP WITH TIME ZONE,
    max_participants INTEGER DEFAULT 100 NOT NULL,
    current_participants INTEGER DEFAULT 0 NOT NULL,
    recording_url VARCHAR(500),
    is_recording BOOLEAN DEFAULT FALSE NOT NULL,
    settings JSONB DEFAULT '{}'::jsonb NOT NULL,
    status VARCHAR(50) NOT NULL DEFAULT 'scheduled' CHECK (status IN ('scheduled', 'live', 'paused', 'ended', 'cancelled')),
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    
    CONSTRAINT live_class_sessions_class_fk 
        FOREIGN KEY (class_id) REFERENCES classes(id) ON DELETE CASCADE,
    CONSTRAINT live_class_sessions_teacher_fk 
        FOREIGN KEY (teacher_id) REFERENCES users(id) ON DELETE RESTRICT,
    CONSTRAINT live_class_sessions_max_participants_check CHECK (max_participants > 0),
    CONSTRAINT live_class_sessions_current_participants_check CHECK (current_participants >= 0),
    CONSTRAINT live_class_sessions_participants_not_exceed_max CHECK (current_participants <= max_participants),
    CONSTRAINT live_class_sessions_ended_after_started CHECK (
        ended_at IS NULL OR started_at IS NULL OR ended_at >= started_at
    )
);

-- Indexes for live_class_sessions
CREATE INDEX idx_live_class_sessions_class_id ON live_class_sessions(class_id);
CREATE INDEX idx_live_class_sessions_teacher_id ON live_class_sessions(teacher_id);
CREATE INDEX idx_live_class_sessions_session_code ON live_class_sessions(session_code);
CREATE INDEX idx_live_class_sessions_status ON live_class_sessions(status);
CREATE INDEX idx_live_class_sessions_started_at ON live_class_sessions(started_at);
CREATE INDEX idx_live_class_sessions_status_class ON live_class_sessions(status, class_id);
CREATE INDEX idx_live_class_sessions_live_status ON live_class_sessions(status) WHERE status = 'live';
CREATE INDEX idx_live_class_sessions_settings ON live_class_sessions USING GIN (settings);

-- Comments for live_class_sessions
COMMENT ON TABLE live_class_sessions IS 'Live virtual classroom sessions';
COMMENT ON COLUMN live_class_sessions.class_id IS 'Reference to the scheduled class';
COMMENT ON COLUMN live_class_sessions.teacher_id IS 'Teacher conducting the session';
COMMENT ON COLUMN live_class_sessions.session_code IS 'Unique code for joining the session';
COMMENT ON COLUMN live_class_sessions.started_at IS 'When the session actually started';
COMMENT ON COLUMN live_class_sessions.ended_at IS 'When the session ended';
COMMENT ON COLUMN live_class_sessions.max_participants IS 'Maximum allowed participants';
COMMENT ON COLUMN live_class_sessions.current_participants IS 'Current number of connected participants';
COMMENT ON COLUMN live_class_sessions.recording_url IS 'URL to the session recording';
COMMENT ON COLUMN live_class_sessions.is_recording IS 'Whether the session is being recorded';
COMMENT ON COLUMN live_class_sessions.settings IS 'JSON session settings (chat, screen share, etc.)';
COMMENT ON COLUMN live_class_sessions.status IS 'Session status: scheduled, live, paused, ended, or cancelled';

-- =============================================================================
-- TABLE: live_class_participants
-- Description: Participants in live class sessions
-- =============================================================================
CREATE TABLE live_class_participants (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    session_id UUID NOT NULL,
    user_id UUID NOT NULL,
    joined_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    left_at TIMESTAMP WITH TIME ZONE,
    duration_seconds INTEGER,
    device_type VARCHAR(50),
    ip_address INET,
    is_pinned BOOLEAN DEFAULT FALSE NOT NULL,
    hand_raised BOOLEAN DEFAULT FALSE NOT NULL,
    permissions JSONB DEFAULT '{}'::jsonb NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    
    CONSTRAINT live_class_participants_session_fk 
        FOREIGN KEY (session_id) REFERENCES live_class_sessions(id) ON DELETE CASCADE,
    CONSTRAINT live_class_participants_user_fk 
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    CONSTRAINT live_class_participants_duration_check CHECK (duration_seconds IS NULL OR duration_seconds >= 0),
    CONSTRAINT live_class_participants_left_after_joined CHECK (
        left_at IS NULL OR left_at >= joined_at
    ),
    CONSTRAINT live_class_participants_unique_active_session 
        UNIQUE (session_id, user_id)
);

-- Indexes for live_class_participants
CREATE INDEX idx_live_class_participants_session_id ON live_class_participants(session_id);
CREATE INDEX idx_live_class_participants_user_id ON live_class_participants(user_id);
CREATE INDEX idx_live_class_participants_joined_at ON live_class_participants(joined_at);
CREATE INDEX idx_live_class_participants_left_at ON live_class_participants(left_at) WHERE left_at IS NULL;
CREATE INDEX idx_live_class_participants_active ON live_class_participants(session_id, left_at) WHERE left_at IS NULL;
CREATE INDEX idx_live_class_participants_hand_raised ON live_class_participants(session_id, hand_raised) WHERE hand_raised = TRUE;
CREATE INDEX idx_live_class_participants_permissions ON live_class_participants USING GIN (permissions);

-- Comments for live_class_participants
COMMENT ON TABLE live_class_participants IS 'Participants in live virtual classroom sessions';
COMMENT ON COLUMN live_class_participants.session_id IS 'Reference to the live class session';
COMMENT ON COLUMN live_class_participants.user_id IS 'Reference to the participating user';
COMMENT ON COLUMN live_class_participants.joined_at IS 'When the user joined the session';
COMMENT ON COLUMN live_class_participants.left_at IS 'When the user left the session';
COMMENT ON COLUMN live_class_participants.duration_seconds IS 'Total time spent in session';
COMMENT ON COLUMN live_class_participants.device_type IS 'Device used to join (desktop/mobile/tablet)';
COMMENT ON COLUMN live_class_participants.ip_address IS 'Participant IP address';
COMMENT ON COLUMN live_class_participants.is_pinned IS 'Whether this participant is pinned in the UI';
COMMENT ON COLUMN live_class_participants.hand_raised IS 'Whether the participant has raised their hand';
COMMENT ON COLUMN live_class_participants.permissions IS 'JSON permissions for this participant (chat, mic, etc.)';

-- =============================================================================
-- TABLE: chat_messages
-- Description: Chat messages within live class sessions
-- =============================================================================
CREATE TABLE chat_messages (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    session_id UUID NOT NULL,
    sender_id UUID NOT NULL,
    message_type VARCHAR(50) NOT NULL DEFAULT 'text' CHECK (message_type IN ('text', 'file', 'poll', 'whiteboard')),
    content TEXT NOT NULL,
    reply_to_id UUID,
    edited_at TIMESTAMP WITH TIME ZONE,
    is_deleted BOOLEAN DEFAULT FALSE NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    
    CONSTRAINT chat_messages_session_fk 
        FOREIGN KEY (session_id) REFERENCES live_class_sessions(id) ON DELETE CASCADE,
    CONSTRAINT chat_messages_sender_fk 
        FOREIGN KEY (sender_id) REFERENCES users(id) ON DELETE CASCADE,
    CONSTRAINT chat_messages_reply_fk 
        FOREIGN KEY (reply_to_id) REFERENCES chat_messages(id) ON DELETE SET NULL,
    CONSTRAINT chat_messages_edited_after_created CHECK (
        edited_at IS NULL OR edited_at >= created_at
    )
);

-- Indexes for chat_messages
CREATE INDEX idx_chat_messages_session_id ON chat_messages(session_id);
CREATE INDEX idx_chat_messages_sender_id ON chat_messages(sender_id);
CREATE INDEX idx_chat_messages_created_at ON chat_messages(created_at);
CREATE INDEX idx_chat_messages_reply_to ON chat_messages(reply_to_id) WHERE reply_to_id IS NOT NULL;
CREATE INDEX idx_chat_messages_session_created ON chat_messages(session_id, created_at);
CREATE INDEX idx_chat_messages_active ON chat_messages(session_id, is_deleted, created_at) WHERE is_deleted = FALSE;
CREATE INDEX idx_chat_messages_type ON chat_messages(message_type);

-- Comments for chat_messages
COMMENT ON TABLE chat_messages IS 'Chat messages sent during live class sessions';
COMMENT ON COLUMN chat_messages.session_id IS 'Reference to the live class session';
COMMENT ON COLUMN chat_messages.sender_id IS 'User who sent the message';
COMMENT ON COLUMN chat_messages.message_type IS 'Type: text, file, poll, or whiteboard';
COMMENT ON COLUMN chat_messages.content IS 'Message content (text, URL, or JSON for complex types)';
COMMENT ON COLUMN chat_messages.reply_to_id IS 'Reference to parent message if this is a reply';
COMMENT ON COLUMN chat_messages.edited_at IS 'Timestamp when the message was last edited';
COMMENT ON COLUMN chat_messages.is_deleted IS 'Soft delete flag';

-- =============================================================================
-- TRIGGER FUNCTION: update_updated_at_column
-- Description: Automatically updates the updated_at timestamp
-- =============================================================================
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create triggers for all tables with updated_at column
CREATE TRIGGER update_workflow_definitions_updated_at
    BEFORE UPDATE ON workflow_definitions
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_workflow_instances_updated_at
    BEFORE UPDATE ON workflow_instances
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_approval_workflows_updated_at
    BEFORE UPDATE ON approval_workflows
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_notification_subscriptions_updated_at
    BEFORE UPDATE ON notification_subscriptions
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_live_class_sessions_updated_at
    BEFORE UPDATE ON live_class_sessions
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- =============================================================================
-- TRIGGER FUNCTION: update_duration_on_leave
-- Description: Calculate duration when participant leaves
-- =============================================================================
CREATE OR REPLACE FUNCTION update_participant_duration()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.left_at IS NOT NULL AND OLD.left_at IS NULL THEN
        NEW.duration_seconds = EXTRACT(EPOCH FROM (NEW.left_at - NEW.joined_at))::INTEGER;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_participant_duration_trigger
    BEFORE UPDATE ON live_class_participants
    FOR EACH ROW EXECUTE FUNCTION update_participant_duration();

-- =============================================================================
-- TRIGGER FUNCTION: decrement_participant_count
-- Description: Decrement current_participants when someone leaves
-- =============================================================================
CREATE OR REPLACE FUNCTION decrement_session_participants()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.left_at IS NOT NULL AND OLD.left_at IS NULL THEN
        UPDATE live_class_sessions 
        SET current_participants = GREATEST(current_participants - 1, 0)
        WHERE id = NEW.session_id;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER decrement_session_participants_trigger
    AFTER UPDATE ON live_class_participants
    FOR EACH ROW EXECUTE FUNCTION decrement_session_participants();

-- =============================================================================
-- TRIGGER FUNCTION: increment_participant_count
-- Description: Increment current_participants when someone joins
-- =============================================================================
CREATE OR REPLACE FUNCTION increment_session_participants()
RETURNS TRIGGER AS $$
BEGIN
    UPDATE live_class_sessions 
    SET current_participants = current_participants + 1
    WHERE id = NEW.session_id;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER increment_session_participants_trigger
    AFTER INSERT ON live_class_participants
    FOR EACH ROW EXECUTE FUNCTION increment_session_participants();

-- =============================================================================
-- TRIGGER FUNCTION: close_websocket_session_on_disconnect
-- Description: Mark session inactive when disconnected_at is set
-- =============================================================================
CREATE OR REPLACE FUNCTION close_websocket_session()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.disconnected_at IS NOT NULL AND NEW.is_active = TRUE THEN
        NEW.is_active = FALSE;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER close_websocket_session_trigger
    BEFORE UPDATE ON websocket_sessions
    FOR EACH ROW EXECUTE FUNCTION close_websocket_session();
