-- Migration: AI Addon (Kynex Intelligence) – Pay-per-Student Pricing
-- Created: 2026-03-20
-- Pricing: $0.06 USD per active student per month (pay-as-you-go, no contracts)
-- ~$12/month for 200 students | ~$30/month for 500 students | ~$60/month for 1,000 students

-- ============================================================
-- 1. AI Addon Subscription table
-- ============================================================
CREATE TABLE IF NOT EXISTS ai_addon_subscriptions (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id       UUID NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
    status          VARCHAR(20) NOT NULL DEFAULT 'inactive'
                        CHECK (status IN ('active', 'inactive', 'suspended', 'cancelled')),
    -- Billing (pay-as-you-go only)
    billing_model   VARCHAR(20) NOT NULL DEFAULT 'pay_per_student'
                        CHECK (billing_model IN ('pay_per_student')),
    price_per_student_usd   NUMERIC(8, 4) NOT NULL DEFAULT 0.0600,  -- $0.06 per student/month
    active_student_count    INT NOT NULL DEFAULT 0,
    -- Dates
    activated_at    TIMESTAMPTZ,
    suspended_at    TIMESTAMPTZ,
    cancelled_at    TIMESTAMPTZ,
    next_billing_at TIMESTAMPTZ,
    -- Metadata
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_ai_addon_school ON ai_addon_subscriptions(school_id);
CREATE INDEX IF NOT EXISTS idx_ai_addon_status ON ai_addon_subscriptions(status);

-- ============================================================
-- 2. AI Usage Logs – immutable audit trail per interaction
-- ============================================================
CREATE TABLE IF NOT EXISTS ai_usage_logs (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id       UUID NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
    user_id         UUID,               -- NULL = system-generated (e.g., briefings)
    user_role       VARCHAR(50),        -- 'student' | 'teacher' | 'parent' | 'admin' | 'system'
    feature         VARCHAR(100) NOT NULL,
                                        -- e.g. 'socratic_tutor' | 'lesson_planner' | 'executive_briefing'
    prompt_tokens   INT NOT NULL DEFAULT 0,
    completion_tokens INT NOT NULL DEFAULT 0,
    total_tokens    INT NOT NULL DEFAULT 0,
    model           VARCHAR(50) NOT NULL DEFAULT 'gpt-4o-mini',
    was_blocked     BOOLEAN NOT NULL DEFAULT FALSE,
    block_reason    VARCHAR(200),       -- e.g. 'sensitive_topic' | 'daily_limit_exceeded'
    flagged         BOOLEAN NOT NULL DEFAULT FALSE,
    flag_reason     VARCHAR(200),
    response_ms     INT,                -- latency in ms
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_ai_logs_school     ON ai_usage_logs(school_id);
CREATE INDEX IF NOT EXISTS idx_ai_logs_user       ON ai_usage_logs(user_id);
CREATE INDEX IF NOT EXISTS idx_ai_logs_created    ON ai_usage_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_ai_logs_flagged    ON ai_usage_logs(flagged) WHERE flagged = TRUE;

-- ============================================================
-- 3. AI Daily Quota Enforcement – per user per day
-- ============================================================
CREATE TABLE IF NOT EXISTS ai_daily_quotas (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id   UUID NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
    user_id     UUID NOT NULL,
    user_role   VARCHAR(50) NOT NULL,
    date        DATE NOT NULL DEFAULT CURRENT_DATE,
    query_count INT NOT NULL DEFAULT 0,
    token_count INT NOT NULL DEFAULT 0,
    UNIQUE (school_id, user_id, date)
);

CREATE INDEX IF NOT EXISTS idx_ai_quota_lookup ON ai_daily_quotas(school_id, user_id, date);

-- ============================================================
-- 4. AI Per-Role Daily Limits configuration
-- ============================================================
CREATE TABLE IF NOT EXISTS ai_role_limits (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id       UUID NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
    user_role       VARCHAR(50) NOT NULL,
    daily_query_limit   INT NOT NULL DEFAULT 10,
    daily_token_limit   INT NOT NULL DEFAULT 5000,
    features_enabled    TEXT[] NOT NULL DEFAULT '{}',
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (school_id, user_role)
);

-- Seed default limits for all schools that activate AI
-- (will be applied on activation, not at migration time)
-- student: 10 queries/day | teacher: 50/day | parent: 20/day | admin: 100/day

-- ============================================================
-- 5. AI Monthly Billing Summaries
-- ============================================================
CREATE TABLE IF NOT EXISTS ai_billing_summaries (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id       UUID NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
    billing_month   DATE NOT NULL,           -- first day of the month, e.g. 2025-03-01
    active_students INT NOT NULL DEFAULT 0,
    total_tokens    BIGINT NOT NULL DEFAULT 0,
    total_queries   INT NOT NULL DEFAULT 0,
    amount_usd      NUMERIC(10, 4) NOT NULL DEFAULT 0,
    -- price_per_student_usd * active_students
    status          VARCHAR(20) NOT NULL DEFAULT 'pending'
                        CHECK (status IN ('pending', 'invoiced', 'paid', 'overdue')),
    invoice_id      UUID,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (school_id, billing_month)
);

CREATE INDEX IF NOT EXISTS idx_ai_billing_school ON ai_billing_summaries(school_id);
CREATE INDEX IF NOT EXISTS idx_ai_billing_month  ON ai_billing_summaries(billing_month DESC);

-- ============================================================
-- 6. AI Addon Pricing Reference (for display in SaaS admin)
-- ============================================================
CREATE TABLE IF NOT EXISTS ai_addon_pricing (
    id                  SERIAL PRIMARY KEY,
    plan_name           VARCHAR(100) NOT NULL,
    billing_model       VARCHAR(50) NOT NULL,
    price_per_student   NUMERIC(8, 4),
    flat_price_usd      NUMERIC(8, 2),
    included_students   INT,
    description         TEXT,
    is_active           BOOLEAN NOT NULL DEFAULT TRUE,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Only pay-as-you-go pricing — no flat bundles, no annual contracts
INSERT INTO ai_addon_pricing (plan_name, billing_model, price_per_student, flat_price_usd, included_students, description)
VALUES
    (
        'Kynex Intelligence – Pay per Student',
        'pay_per_student',
        0.0600,
        NULL,
        NULL,
        'Pay $0.06 USD per active student per month. ~$12/month for 200 students, ~$30/month for 500 students, ~$60/month for 1,000 students. No contract. Cancel anytime.'
    )
ON CONFLICT DO NOTHING;

-- ============================================================
-- 7. Trigger: update updated_at timestamps
-- ============================================================
CREATE OR REPLACE FUNCTION update_ai_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_ai_addon_updated
    BEFORE UPDATE ON ai_addon_subscriptions
    FOR EACH ROW EXECUTE FUNCTION update_ai_updated_at();

CREATE TRIGGER trg_ai_billing_updated
    BEFORE UPDATE ON ai_billing_summaries
    FOR EACH ROW EXECUTE FUNCTION update_ai_updated_at();

CREATE TRIGGER trg_ai_limits_updated
    BEFORE UPDATE ON ai_role_limits
    FOR EACH ROW EXECUTE FUNCTION update_ai_updated_at();
