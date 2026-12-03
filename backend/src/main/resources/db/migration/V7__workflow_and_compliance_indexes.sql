-- V7: Performance indexes, session token tracking & compliance audit indexes

CREATE INDEX IF NOT EXISTS idx_leads_workspace_cat_deleted ON leads(workspace_id, category, deleted_at);
CREATE INDEX IF NOT EXISTS idx_approvals_workspace_created ON approval_requests(workspace_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_deals_workspace_stage ON deals(workspace_id, stage_id);
CREATE INDEX IF NOT EXISTS idx_tasks_workspace_status ON tasks(workspace_id, status);
CREATE INDEX IF NOT EXISTS idx_campaigns_workspace_status ON campaigns(workspace_id, status);
CREATE INDEX IF NOT EXISTS idx_sessions_refresh_hash ON sessions(refresh_token_hash);
CREATE INDEX IF NOT EXISTS idx_notifications_workspace_created ON notifications(workspace_id, created_at DESC);
