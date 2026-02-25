-- Enhanced Notification System Schema
-- Supports automatic triggers, manual notifications, multi-channel delivery,
-- deep linking, read/unread status, priority levels, and per-user preferences.

-- ============================================================
-- Drop and recreate notifications with enhanced schema
-- ============================================================
DROP TABLE IF EXISTS notifications;

CREATE TABLE notifications (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,

    -- Content
    title VARCHAR(200) NOT NULL,
    body TEXT NOT NULL,

    -- Classification
    category VARCHAR(30) NOT NULL DEFAULT 'manual'
        CHECK (category IN ('attendance', 'assignment', 'fee', 'event', 'health', 'transport', 'manual')),
    priority VARCHAR(10) NOT NULL DEFAULT 'normal'
        CHECK (priority IN ('normal', 'urgent')),

    -- Deep linking: URL path or JSON context for navigating to the relevant page
    deep_link TEXT,

    -- Related entity reference (assignment_id, invoice_id, attendance record id, etc.)
    related_id UUID,

    -- Who/what created this notification
    source VARCHAR(20) NOT NULL DEFAULT 'system'
        CHECK (source IN ('system', 'manual')),
    created_by UUID REFERENCES users(id),

    -- Delivery tracking
    channels_sent JSONB NOT NULL DEFAULT '[]'::jsonb,
    delivered_at TIMESTAMP,
    failed_at TIMESTAMP,

    -- Read status
    read_at TIMESTAMP,

    created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

-- Indexes for fast querying
CREATE INDEX idx_notifications_user_unread ON notifications(user_id, created_at DESC) WHERE read_at IS NULL;
CREATE INDEX idx_notifications_user_all ON notifications(user_id, created_at DESC);
CREATE INDEX idx_notifications_tenant ON notifications(tenant_id);
CREATE INDEX idx_notifications_category ON notifications(user_id, category);
CREATE INDEX idx_notifications_related ON notifications(related_id) WHERE related_id IS NOT NULL;

-- RLS policy
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation_notifications ON notifications
    FOR ALL USING (tenant_id::text = current_setting('app.tenant_id', true))
    WITH CHECK (tenant_id::text = current_setting('app.tenant_id', true));

-- ============================================================
-- Notification preferences per user
-- ============================================================
CREATE TABLE notification_preferences (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,

    -- Enabled channels (user can toggle each)
    push_enabled BOOLEAN NOT NULL DEFAULT true,
    email_enabled BOOLEAN NOT NULL DEFAULT true,
    sms_enabled BOOLEAN NOT NULL DEFAULT false,
    whatsapp_enabled BOOLEAN NOT NULL DEFAULT false,

    -- Category preferences (user can mute specific categories)
    attendance_enabled BOOLEAN NOT NULL DEFAULT true,
    assignment_enabled BOOLEAN NOT NULL DEFAULT true,
    fee_enabled BOOLEAN NOT NULL DEFAULT true,
    event_enabled BOOLEAN NOT NULL DEFAULT true,
    health_enabled BOOLEAN NOT NULL DEFAULT true,
    transport_enabled BOOLEAN NOT NULL DEFAULT true,

    -- Quiet hours
    quiet_start TIME,
    quiet_end TIME,

    created_at TIMESTAMP NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP NOT NULL DEFAULT NOW(),

    UNIQUE(user_id)
);

CREATE INDEX idx_notification_prefs_user ON notification_preferences(user_id);

ALTER TABLE notification_preferences ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation_notification_prefs ON notification_preferences
    FOR ALL USING (tenant_id::text = current_setting('app.tenant_id', true))
    WITH CHECK (tenant_id::text = current_setting('app.tenant_id', true));

CREATE TRIGGER update_notification_prefs_updated_at BEFORE UPDATE ON notification_preferences
    FOR EACH ROW EXECUTE FUNCTION update_updated_at();
