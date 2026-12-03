-- V3: Discovery, Sales Pipelines, Properties, Tasks, Meetings, Campaigns

CREATE TABLE discovery_sources (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    code VARCHAR(80) NOT NULL UNIQUE,
    display_name VARCHAR(150) NOT NULL,
    is_demo BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE discovery_jobs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
    requested_by_user_id UUID REFERENCES users(id),
    criteria_json JSONB NOT NULL,
    mode VARCHAR(32) NOT NULL DEFAULT 'DEMO',
    status VARCHAR(32) NOT NULL DEFAULT 'COMPLETED',
    result_count INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE discovery_results (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
    job_id UUID NOT NULL REFERENCES discovery_jobs(id) ON DELETE CASCADE,
    candidate_json JSONB NOT NULL,
    imported_lead_id UUID REFERENCES leads(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE enrichment_jobs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
    lead_id UUID NOT NULL REFERENCES leads(id) ON DELETE CASCADE,
    status VARCHAR(32) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE enrichment_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    job_id UUID NOT NULL REFERENCES enrichment_jobs(id) ON DELETE CASCADE,
    field_name VARCHAR(100) NOT NULL,
    confidence INTEGER NOT NULL,
    source_label VARCHAR(120) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE properties (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
    title VARCHAR(220) NOT NULL,
    property_type VARCHAR(80) NOT NULL,
    location VARCHAR(200) NOT NULL,
    neighborhood VARCHAR(150) NOT NULL,
    price NUMERIC(14,2) NOT NULL,
    area_sq_ft INTEGER NOT NULL,
    bedrooms INTEGER,
    bathrooms INTEGER,
    status VARCHAR(40) NOT NULL DEFAULT 'ACTIVE',
    listing_side VARCHAR(40) NOT NULL DEFAULT 'SELLER_REPRESENTATION',
    owner_lead_id UUID REFERENCES leads(id),
    is_demo BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE pipelines (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
    name VARCHAR(150) NOT NULL,
    vertical_type VARCHAR(40) NOT NULL
);

CREATE TABLE pipeline_stages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    pipeline_id UUID NOT NULL REFERENCES pipelines(id) ON DELETE CASCADE,
    name VARCHAR(120) NOT NULL,
    position INTEGER NOT NULL,
    color VARCHAR(32) NOT NULL DEFAULT '#6366F1'
);

CREATE TABLE deals (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
    pipeline_id UUID NOT NULL REFERENCES pipelines(id) ON DELETE CASCADE,
    stage_id UUID NOT NULL REFERENCES pipeline_stages(id),
    lead_id UUID NOT NULL REFERENCES leads(id) ON DELETE CASCADE,
    property_id UUID REFERENCES properties(id),
    owner_user_id UUID REFERENCES users(id),
    title VARCHAR(220) NOT NULL,
    deal_value NUMERIC(14,2) NOT NULL DEFAULT 0,
    probability INTEGER NOT NULL DEFAULT 25,
    expected_close_date DATE,
    win_loss_reason TEXT,
    is_demo BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE deal_stage_history (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    deal_id UUID NOT NULL REFERENCES deals(id) ON DELETE CASCADE,
    from_stage_id UUID,
    to_stage_id UUID NOT NULL,
    changed_by_user_id UUID REFERENCES users(id),
    changed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE deal_contacts (
    deal_id UUID NOT NULL REFERENCES deals(id) ON DELETE CASCADE,
    lead_id UUID NOT NULL REFERENCES leads(id) ON DELETE CASCADE,
    role VARCHAR(60) NOT NULL DEFAULT 'PRIMARY',
    PRIMARY KEY (deal_id, lead_id)
);

CREATE TABLE tasks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
    lead_id UUID REFERENCES leads(id) ON DELETE SET NULL,
    assigned_user_id UUID REFERENCES users(id),
    title VARCHAR(220) NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    priority VARCHAR(24) NOT NULL DEFAULT 'MEDIUM',
    status VARCHAR(24) NOT NULL DEFAULT 'OPEN',
    due_at TIMESTAMPTZ NOT NULL,
    recurring_rule VARCHAR(80),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE meetings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
    lead_id UUID REFERENCES leads(id) ON DELETE SET NULL,
    title VARCHAR(220) NOT NULL,
    start_at TIMESTAMPTZ NOT NULL,
    end_at TIMESTAMPTZ NOT NULL,
    timezone VARCHAR(80) NOT NULL DEFAULT 'America/New_York',
    attendees_json JSONB NOT NULL DEFAULT '[]'::jsonb,
    location_or_link VARCHAR(255) NOT NULL DEFAULT 'Local Demo Calendar',
    status VARCHAR(32) NOT NULL DEFAULT 'SCHEDULED',
    notes TEXT NOT NULL DEFAULT '',
    provider VARCHAR(80) NOT NULL DEFAULT 'LocalMockCalendarProvider',
    is_simulated BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE calendar_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
    meeting_id UUID NOT NULL REFERENCES meetings(id) ON DELETE CASCADE,
    external_event_id VARCHAR(200),
    sync_status VARCHAR(32) NOT NULL DEFAULT 'DEMO'
);

CREATE TABLE campaigns (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
    name VARCHAR(200) NOT NULL,
    goal VARCHAR(200) NOT NULL,
    target_category VARCHAR(60) NOT NULL DEFAULT 'ALL',
    channel VARCHAR(32) NOT NULL DEFAULT 'EMAIL',
    status VARCHAR(32) NOT NULL DEFAULT 'DRAFT',
    timezone VARCHAR(80) NOT NULL DEFAULT 'America/New_York',
    quiet_hours_start VARCHAR(10) NOT NULL DEFAULT '20:00',
    quiet_hours_end VARCHAR(10) NOT NULL DEFAULT '08:00',
    daily_limit INTEGER NOT NULL DEFAULT 25,
    test_mode BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE campaign_audiences (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    campaign_id UUID NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
    filter_json JSONB NOT NULL DEFAULT '{}'::jsonb
);

CREATE TABLE campaign_steps (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    campaign_id UUID NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
    step_order INTEGER NOT NULL,
    delay_hours INTEGER NOT NULL DEFAULT 0,
    channel VARCHAR(32) NOT NULL,
    subject_template TEXT,
    body_template TEXT NOT NULL,
    requires_human_approval BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE campaign_enrollments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    campaign_id UUID NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
    lead_id UUID NOT NULL REFERENCES leads(id) ON DELETE CASCADE,
    status VARCHAR(32) NOT NULL DEFAULT 'ENROLLED',
    UNIQUE (campaign_id, lead_id)
);

CREATE TABLE campaign_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    campaign_id UUID NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
    lead_id UUID REFERENCES leads(id),
    event_type VARCHAR(60) NOT NULL,
    execution_mode VARCHAR(16) NOT NULL DEFAULT 'DEMO',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE message_templates (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
    name VARCHAR(160) NOT NULL,
    channel VARCHAR(32) NOT NULL,
    subject TEXT,
    body TEXT NOT NULL
);

CREATE TABLE message_variants (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    template_id UUID NOT NULL REFERENCES message_templates(id) ON DELETE CASCADE,
    variant_label VARCHAR(40) NOT NULL,
    subject TEXT,
    body TEXT NOT NULL
);
