-- System Settings Table
CREATE TABLE IF NOT EXISTS system_settings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    
    -- Setting Category
    category VARCHAR(50) NOT NULL, -- general, email, sms, payment, security, branding
    key VARCHAR(100) NOT NULL,
    
    -- Setting Value (stored as JSON for flexibility)
    value JSONB NOT NULL,
    
    -- Data type for validation
    data_type VARCHAR(20) NOT NULL CHECK (data_type IN ('string', 'number', 'boolean', 'json', 'array')),
    
    -- Metadata
    label VARCHAR(200),
    description TEXT,
    is_editable BOOLEAN DEFAULT true,
    is_visible BOOLEAN DEFAULT true,
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    
    UNIQUE(category, key)
);

-- Email Templates Table
CREATE TABLE IF NOT EXISTS email_templates (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    
    -- Template Info
    name VARCHAR(100) NOT NULL,
    code VARCHAR(50) NOT NULL UNIQUE, -- welcome_email, invoice_generated, payment_received, etc.
    description TEXT,
    
    -- Template Type
    template_type VARCHAR(50) NOT NULL CHECK (template_type IN ('transactional', 'marketing', 'notification', 'alert')),
    
    -- Content
    subject VARCHAR(500) NOT NULL,
    body_html TEXT,
    body_text TEXT,
    
    -- Variables that can be used (JSON array)
    available_variables JSONB DEFAULT '[]',
    -- Example: ["{{school_name}}", "{{user_name}}", "{{invoice_number}}"]
    
    -- Sender Configuration
    from_name VARCHAR(200),
    from_email VARCHAR(200),
    reply_to_email VARCHAR(200),
    
    -- Status
    is_active BOOLEAN DEFAULT true,
    is_default BOOLEAN DEFAULT false,
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- SMS Templates Table
CREATE TABLE IF NOT EXISTS sms_templates (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    
    -- Template Info
    name VARCHAR(100) NOT NULL,
    code VARCHAR(50) NOT NULL UNIQUE, -- payment_reminder, otp, attendance_alert, etc.
    description TEXT,
    
    -- Template Type
    template_type VARCHAR(50) NOT NULL CHECK (template_type IN ('transactional', 'promotional', 'alert', 'otp')),
    
    -- Content (SMS body - limited to standard SMS length)
    body TEXT NOT NULL,
    
    -- Variables
    available_variables JSONB DEFAULT '[]',
    
    -- Provider-specific template IDs (for Twilio, etc.)
    twilio_template_sid VARCHAR(100),
    
    -- Status
    is_active BOOLEAN DEFAULT true,
    is_default BOOLEAN DEFAULT false,
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- SMS Provider Configuration
CREATE TABLE IF NOT EXISTS sms_providers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    
    name VARCHAR(100) NOT NULL,
    code VARCHAR(50) NOT NULL UNIQUE, -- twilio, msg91, textlocal, etc.
    
    -- Configuration
    config JSONB NOT NULL DEFAULT '{}',
    -- Twilio example: {"account_sid": "...", "auth_token": "...", "from_number": "..."}
    
    -- Status
    is_active BOOLEAN DEFAULT false,
    is_default BOOLEAN DEFAULT false,
    
    -- Rate limiting
    rate_limit_per_minute INTEGER DEFAULT 100,
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Email Sending Log
CREATE TABLE IF NOT EXISTS email_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    
    template_id UUID REFERENCES email_templates(id),
    
    -- Recipient
    to_email VARCHAR(200) NOT NULL,
    to_name VARCHAR(200),
    
    -- Content
    subject VARCHAR(500),
    body_html TEXT,
    body_text TEXT,
    
    -- Status
    status VARCHAR(50) NOT NULL CHECK (status IN ('queued', 'sending', 'sent', 'delivered', 'failed', 'bounced')),
    
    -- Error info
    error_message TEXT,
    
    -- Tracking
    message_id VARCHAR(200), -- Provider message ID
    opened_at TIMESTAMPTZ,
    clicked_at TIMESTAMPTZ,
    
    -- Metadata
    metadata JSONB,
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- SMS Sending Log
CREATE TABLE IF NOT EXISTS sms_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    
    template_id UUID REFERENCES sms_templates(id),
    provider_id UUID REFERENCES sms_providers(id),
    
    -- Recipient
    to_number VARCHAR(20) NOT NULL,
    
    -- Content
    body TEXT,
    
    -- Status
    status VARCHAR(50) NOT NULL CHECK (status IN ('queued', 'sending', 'sent', 'delivered', 'failed')),
    
    -- Provider response
    provider_message_id VARCHAR(200),
    segments_count INTEGER DEFAULT 1,
    cost DECIMAL(10,4),
    
    -- Error info
    error_message TEXT,
    error_code VARCHAR(50),
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_system_settings_category ON system_settings(category);
CREATE INDEX IF NOT EXISTS idx_email_templates_type ON email_templates(template_type);
CREATE INDEX IF NOT EXISTS idx_email_templates_active ON email_templates(is_active);
CREATE INDEX IF NOT EXISTS idx_sms_templates_type ON sms_templates(template_type);
CREATE INDEX IF NOT EXISTS idx_email_logs_status ON email_logs(status);
CREATE INDEX IF NOT EXISTS idx_email_logs_recipient ON email_logs(to_email);
CREATE INDEX IF NOT EXISTS idx_sms_logs_status ON sms_logs(status);
CREATE INDEX IF NOT EXISTS idx_sms_logs_recipient ON sms_logs(to_number);

-- Create triggers (drop if exists first)
DROP TRIGGER IF EXISTS update_system_settings_updated_at ON system_settings;
CREATE TRIGGER update_system_settings_updated_at BEFORE UPDATE ON system_settings
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_email_templates_updated_at ON email_templates;
CREATE TRIGGER update_email_templates_updated_at BEFORE UPDATE ON email_templates
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_sms_templates_updated_at ON sms_templates;
CREATE TRIGGER update_sms_templates_updated_at BEFORE UPDATE ON sms_templates
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_sms_providers_updated_at ON sms_providers;
CREATE TRIGGER update_sms_providers_updated_at BEFORE UPDATE ON sms_providers
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_email_logs_updated_at ON email_logs;
CREATE TRIGGER update_email_logs_updated_at BEFORE UPDATE ON email_logs
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_sms_logs_updated_at ON sms_logs;
CREATE TRIGGER update_sms_logs_updated_at BEFORE UPDATE ON sms_logs
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Insert default system settings
INSERT INTO system_settings (category, key, value, data_type, label, description) VALUES
-- General Settings
('general', 'app_name', '"KYNEX SIS"', 'string', 'Application Name', 'The name of the application displayed throughout the system'),
('general', 'app_url', '"https://kynex.com"', 'string', 'Application URL', 'The main URL of the application'),
('general', 'timezone', '"UTC"', 'string', 'Default Timezone', 'Default timezone for the application'),
('general', 'date_format', '"MM/DD/YYYY"', 'string', 'Date Format', 'Default date format'),
('general', 'currency', '"USD"', 'string', 'Default Currency', 'Default currency code'),
('general', 'currency_symbol', '"$"', 'string', 'Currency Symbol', 'Default currency symbol'),
('general', 'items_per_page', '25', 'number', 'Items Per Page', 'Default number of items per page in lists'),
('general', 'maintenance_mode', 'false', 'boolean', 'Maintenance Mode', 'Enable maintenance mode'),
('general', 'allow_registration', 'true', 'boolean', 'Allow Registration', 'Allow new schools to register'),
('general', 'require_email_verification', 'true', 'boolean', 'Require Email Verification', 'Require email verification for new accounts'),
('general', 'session_timeout', '120', 'number', 'Session Timeout (minutes)', 'User session timeout in minutes'),

-- Email Settings
('email', 'smtp_host', '""', 'string', 'SMTP Host', 'SMTP server hostname'),
('email', 'smtp_port', '587', 'number', 'SMTP Port', 'SMTP server port'),
('email', 'smtp_username', '""', 'string', 'SMTP Username', 'SMTP username'),
('email', 'smtp_password', '""', 'string', 'SMTP Password', 'SMTP password'),
('email', 'smtp_encryption', '"tls"', 'string', 'SMTP Encryption', 'SMTP encryption type (tls/ssl/none)'),
('email', 'from_name', '"KYNEX SIS"', 'string', 'From Name', 'Default sender name'),
('email', 'from_email', '"noreply@kynex.com"', 'string', 'From Email', 'Default sender email'),
('email', 'send_welcome_email', 'true', 'boolean', 'Send Welcome Email', 'Send welcome email to new users'),
('email', 'send_invoice_email', 'true', 'boolean', 'Send Invoice Email', 'Send invoice notification emails'),
('email', 'send_payment_email', 'true', 'boolean', 'Send Payment Receipt', 'Send payment receipt emails'),

-- SMS Settings
('sms', 'default_provider', '""', 'string', 'Default SMS Provider', 'Default SMS provider code'),
('sms', 'send_sms_notifications', 'false', 'boolean', 'Enable SMS Notifications', 'Enable SMS notifications globally'),
('sms', 'sms_sender_id', '"KYNEX"', 'string', 'SMS Sender ID', 'Default SMS sender ID'),

-- Payment Settings
('payment', 'invoice_prefix', '"INV-"', 'string', 'Invoice Prefix', 'Prefix for invoice numbers'),
('payment', 'invoice_starting_number', '1000', 'number', 'Starting Invoice Number', 'Starting number for invoices'),
('payment', 'payment_terms_days', '15', 'number', 'Payment Terms (days)', 'Default payment terms in days'),
('payment', 'auto_invoice_generation', 'true', 'boolean', 'Auto Invoice Generation', 'Automatically generate invoices'),
('payment', 'grace_period_days', '7', 'number', 'Grace Period (days)', 'Grace period after subscription expiry'),
('payment', 'auto_suspend_after_grace', 'true', 'boolean', 'Auto Suspend', 'Automatically suspend after grace period'),
('payment', 'late_fee_percentage', '5', 'number', 'Late Fee Percentage', 'Late fee percentage for overdue invoices'),
('payment', 'refund_policy_days', '30', 'number', 'Refund Policy (days)', 'Refund policy in days'),

-- Security Settings
('security', 'enable_2fa', 'true', 'boolean', 'Enable 2FA', 'Allow users to enable two-factor authentication'),
('security', 'require_2fa_for_admins', 'false', 'boolean', 'Require 2FA for Admins', 'Require 2FA for admin users'),
('security', 'max_login_attempts', '5', 'number', 'Max Login Attempts', 'Maximum failed login attempts before lockout'),
('security', 'lockout_duration', '30', 'number', 'Lockout Duration (minutes)', 'Account lockout duration'),
('security', 'password_min_length', '8', 'number', 'Min Password Length', 'Minimum password length'),
('security', 'password_require_uppercase', 'true', 'boolean', 'Require Uppercase', 'Require uppercase letter in password'),
('security', 'password_require_number', 'true', 'boolean', 'Require Number', 'Require number in password'),
('security', 'password_require_special', 'true', 'boolean', 'Require Special Char', 'Require special character in password'),
('security', 'password_expiry_days', '90', 'number', 'Password Expiry (days)', 'Days before password expiry (0 = never)'),

-- Branding Settings
('branding', 'logo_url', '""', 'string', 'Logo URL', 'Application logo URL'),
('branding', 'favicon_url', '""', 'string', 'Favicon URL', 'Application favicon URL'),
('branding', 'primary_color', '"#3B82F6"', 'string', 'Primary Color', 'Primary brand color'),
('branding', 'secondary_color', '"#10B981"', 'string', 'Secondary Color', 'Secondary brand color'),
('branding', 'login_page_background', '""', 'string', 'Login Background', 'Login page background image URL'),
('branding', 'footer_text', '"© 2024 KYNEX SIS. All rights reserved."', 'string', 'Footer Text', 'Footer copyright text')
ON CONFLICT (category, key) DO NOTHING;

-- Insert default email templates
INSERT INTO email_templates (name, code, description, template_type, subject, body_html, body_text, available_variables) VALUES
('Welcome Email', 'welcome_email', 'Sent to new users upon registration', 'transactional', 
 'Welcome to {{app_name}}!', 
 '<h1>Welcome {{user_name}}!</h1><p>Thank you for joining {{app_name}}. We are excited to have you on board.</p><p>Your account details:</p><ul><li>Email: {{user_email}}</li><li>School: {{school_name}}</li></ul><p>Get started by logging in at <a href="{{login_url}}">{{login_url}}</a></p>',
 'Welcome {{user_name}}! Thank you for joining {{app_name}}. Login at {{login_url}}',
 '["{{app_name}}", "{{user_name}}", "{{user_email}}", "{{school_name}}", "{{login_url}}"]'),

('Invoice Generated', 'invoice_generated', 'Sent when a new invoice is created', 'transactional',
 'Invoice {{invoice_number}} from {{app_name}}',
 '<h1>New Invoice</h1><p>Dear {{customer_name}},</p><p>An invoice has been generated for your account.</p><p><strong>Invoice Number:</strong> {{invoice_number}}<br><strong>Amount:</strong> {{currency_symbol}}{{amount}}<br><strong>Due Date:</strong> {{due_date}}</p><p><a href="{{invoice_url}}" style="padding:10px 20px;background:#3B82F6;color:white;text-decoration:none;border-radius:5px;">View Invoice</a></p>',
 'Invoice {{invoice_number}} - Amount: {{currency_symbol}}{{amount}} - Due: {{due_date}}. View at {{invoice_url}}',
 '["{{app_name}}", "{{customer_name}}", "{{invoice_number}}", "{{amount}}", "{{currency_symbol}}", "{{due_date}}", "{{invoice_url}}"]'),

('Payment Received', 'payment_received', 'Sent when a payment is received', 'transactional',
 'Payment Received - {{invoice_number}}',
 '<h1>Payment Received</h1><p>Dear {{customer_name}},</p><p>We have received your payment.</p><p><strong>Invoice:</strong> {{invoice_number}}<br><strong>Amount Paid:</strong> {{currency_symbol}}{{amount}}<br><strong>Transaction ID:</strong> {{transaction_id}}<br><strong>Date:</strong> {{payment_date}}</p><p>Thank you for your business!</p>',
 'Payment received for {{invoice_number}}. Amount: {{currency_symbol}}{{amount}}. Transaction: {{transaction_id}}',
 '["{{app_name}}", "{{customer_name}}", "{{invoice_number}}", "{{amount}}", "{{currency_symbol}}", "{{transaction_id}}", "{{payment_date}}"]'),

('Payment Reminder', 'payment_reminder', 'Sent before invoice due date', 'notification',
 'Payment Reminder - {{invoice_number}}',
 '<h1>Payment Reminder</h1><p>Dear {{customer_name}},</p><p>This is a reminder that invoice {{invoice_number}} for {{currency_symbol}}{{amount}} is due on {{due_date}}.</p><p><a href="{{invoice_url}}">Click here to pay</a></p>',
 'Reminder: Invoice {{invoice_number}} for {{currency_symbol}}{{amount}} is due on {{due_date}}. Pay at {{invoice_url}}',
 '["{{customer_name}}", "{{invoice_number}}", "{{amount}}", "{{currency_symbol}}", "{{due_date}}", "{{invoice_url}}"]'),

('Subscription Expiring', 'subscription_expiring', 'Sent before subscription expires', 'alert',
 'Your Subscription Expires Soon',
 '<h1>Subscription Expiring</h1><p>Dear {{customer_name}},</p><p>Your {{plan_name}} subscription will expire on {{expiry_date}}.</p><p>To avoid service interruption, please renew your subscription.</p><p><a href="{{renewal_url}}" style="padding:10px 20px;background:#10B981;color:white;text-decoration:none;border-radius:5px;">Renew Now</a></p>',
 'Your {{plan_name}} subscription expires on {{expiry_date}}. Renew at {{renewal_url}}',
 '["{{app_name}}", "{{customer_name}}", "{{plan_name}}", "{{expiry_date}}", "{{renewal_url}}"]'),

('Trial Ending', 'trial_ending', 'Sent before trial period ends', 'alert',
 'Your Trial Ends Soon',
 '<h1>Trial Period Ending</h1><p>Dear {{customer_name}},</p><p>Your free trial for {{plan_name}} will end on {{trial_end_date}}.</p><p>Upgrade now to continue using all features.</p><p><a href="{{upgrade_url}}" style="padding:10px 20px;background:#3B82F6;color:white;text-decoration:none;border-radius:5px;">Upgrade Now</a></p>',
 'Your trial for {{plan_name}} ends on {{trial_end_date}}. Upgrade at {{upgrade_url}}',
 '["{{app_name}}", "{{customer_name}}", "{{plan_name}}", "{{trial_end_date}}", "{{upgrade_url}}"]'),

('Password Reset', 'password_reset', 'Password reset link email', 'transactional',
 'Password Reset Request',
 '<h1>Password Reset</h1><p>Hello {{user_name}},</p><p>You requested a password reset. Click the link below to reset your password:</p><p><a href="{{reset_url}}" style="padding:10px 20px;background:#3B82F6;color:white;text-decoration:none;border-radius:5px;">Reset Password</a></p><p>This link will expire in {{expiry_hours}} hours.</p><p>If you did not request this, please ignore this email.</p>',
 'Password reset requested. Use this link: {{reset_url}} (expires in {{expiry_hours}} hours)',
 '["{{app_name}}", "{{user_name}}", "{{reset_url}}", "{{expiry_hours}}"]'),

('Support Ticket Reply', 'support_ticket_reply', 'Sent when support replies to ticket', 'notification',
 'Reply to your support ticket #{{ticket_id}}',
 '<h1>New Reply</h1><p>Hello {{user_name}},</p><p>There is a new reply to your support ticket:</p><blockquote>{{reply_message}}</blockquote><p><a href="{{ticket_url}}">View Ticket</a></p>',
 'New reply to ticket #{{ticket_id}}: {{reply_message}}',
 '["{{app_name}}", "{{user_name}}", "{{ticket_id}}", "{{reply_message}}", "{{ticket_url}}"]')
ON CONFLICT (code) DO NOTHING;

-- Insert default SMS templates
INSERT INTO sms_templates (name, code, description, template_type, body, available_variables) VALUES
('OTP Verification', 'otp_verification', 'One-time password for verification', 'otp',
 'Your {{app_name}} verification code is: {{otp_code}}. Valid for {{expiry_minutes}} minutes.',
 '["{{app_name}}", "{{otp_code}}", "{{expiry_minutes}}"]'),

('Payment Reminder SMS', 'payment_reminder_sms', 'SMS payment reminder', 'transactional',
 'Dear {{customer_name}}, your invoice {{invoice_number}} for {{currency_symbol}}{{amount}} is due on {{due_date}}. Pay at {{short_url}}',
 '["{{customer_name}}", "{{invoice_number}}", "{{amount}}", "{{currency_symbol}}", "{{due_date}}", "{{short_url}}"]'),

('Payment Received SMS', 'payment_received_sms', 'SMS confirmation for payment', 'transactional',
 'Payment received! {{currency_symbol}}{{amount}} for invoice {{invoice_number}}. Thank you for choosing {{app_name}}.',
 '["{{amount}}", "{{currency_symbol}}", "{{invoice_number}}", "{{app_name}}"]'),

('Login Alert', 'login_alert', 'Alert for new login', 'alert',
 'New login detected on your {{app_name}} account from {{device}} at {{location}}. If this was not you, contact support immediately.',
 '["{{app_name}}", "{{device}}", "{{location}}"]'),

('Subscription Expiry Alert', 'subscription_expiry_sms', 'Subscription expiry warning', 'alert',
 'Your {{app_name}} subscription expires on {{expiry_date}}. Renew now at {{renewal_url}} to avoid service interruption.',
 '["{{app_name}}", "{{expiry_date}}", "{{renewal_url}}"]')
ON CONFLICT (code) DO NOTHING;

-- Insert default SMS providers
INSERT INTO sms_providers (name, code, config, is_active, is_default) VALUES
('Twilio', 'twilio', '{"account_sid": "", "auth_token": "", "from_number": ""}', false, false),
('MSG91', 'msg91', '{"auth_key": "", "sender_id": "", "route": "4"}', false, false),
('TextLocal', 'textlocal', '{"api_key": "", "sender": ""}', false, false)
ON CONFLICT (code) DO NOTHING;
