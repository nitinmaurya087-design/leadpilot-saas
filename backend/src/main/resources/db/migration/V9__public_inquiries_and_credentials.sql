-- V9: Public Website Inquiries & Encrypted Workspace Provider Credentials

CREATE TABLE IF NOT EXISTS public_inquiries (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    inquiry_type VARCHAR(40) NOT NULL,
    full_name VARCHAR(200) NOT NULL,
    email VARCHAR(255) NOT NULL,
    industry VARCHAR(150),
    workflow_goals TEXT,
    source_page VARCHAR(120) NOT NULL DEFAULT 'website',
    status VARCHAR(40) NOT NULL DEFAULT 'RECEIVED',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_public_inquiries_created_at ON public_inquiries(created_at DESC);

CREATE TABLE IF NOT EXISTS workspace_provider_configs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
    provider_code VARCHAR(80) NOT NULL,
    category VARCHAR(40) NOT NULL,
    enabled BOOLEAN NOT NULL DEFAULT FALSE,
    sender_identity VARCHAR(255),
    encrypted_config TEXT NOT NULL,
    last_test_status VARCHAR(40),
    last_test_message TEXT,
    last_tested_at TIMESTAMPTZ,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (workspace_id, provider_code)
);

CREATE INDEX IF NOT EXISTS idx_ws_provider_cfg_ws ON workspace_provider_configs(workspace_id);
