-- V5: Seed RBAC Roles, Permissions, Plans, Industries, and Northstar Realty Demo + Apex Advisory Demo

INSERT INTO roles (code, display_name, description) VALUES
('PLATFORM_SUPER_ADMIN', 'Platform Super Admin', 'Platform-wide governance and emergency controls'),
('ORG_OWNER', 'Organization Owner', 'Full control over organization, billing, team, and approvals'),
('ADMIN', 'Admin', 'Workspace administration, industry configuration, and approvals'),
('MANAGER', 'Manager', 'Pipeline oversight, team tasks, campaigns, and outbound approvals'),
('SALES_AGENT', 'Sales Agent', 'Manage assigned leads, prepare drafts, request approvals'),
('ANALYST', 'Analyst', 'Read-only access to CRM data and full analytics reporting'),
('READ_ONLY', 'Read Only', 'View-only workspace access; cannot approve or send');

INSERT INTO permissions (code, category, description) VALUES
('LEADS_READ', 'CRM', 'View leads and profiles'),
('LEADS_WRITE', 'CRM', 'Create and edit leads'),
('DISCOVERY_RUN', 'Discovery', 'Run discovery jobs and CSV imports'),
('CAMPAIGNS_WRITE', 'Campaigns', 'Create and manage campaigns'),
('APPROVALS_READ', 'Approvals', 'View approval queue'),
('APPROVALS_DECIDE', 'Approvals', 'Approve or reject outbound actions'),
('OUTBOUND_EXECUTE', 'Approvals', 'Execute approved outbound actions'),
('EMAILS_WRITE', 'Comms', 'Draft and manage email threads'),
('CALLS_WRITE', 'Comms', 'Prepare calls and record outcomes'),
('DEALS_WRITE', 'Sales', 'Create and move deals in pipeline'),
('TASKS_WRITE', 'Tasks', 'Create and complete tasks and meetings'),
('ANALYTICS_READ', 'Analytics', 'View analytics dashboards'),
('EXPORTS_RUN', 'Compliance', 'Export workspace reports'),
('INTEGRATIONS_MANAGE', 'Integrations', 'Manage provider adapters'),
('BILLING_MANAGE', 'SaaS', 'View and manage workspace plan'),
('TEAM_ADMIN', 'Team', 'Invite and manage workspace members'),
('PLATFORM_ADMIN', 'Platform', 'Access Super Admin console');

INSERT INTO industries (code, name, description, is_default) VALUES
('real-estate', 'Real Estate', 'Residential, commercial, buyer, seller, investor, and property advisory workflows', TRUE),
('b2b-consulting', 'Consulting & Professional Services', 'Advisory, B2B client acquisition, discovery, and proposal pipelines', FALSE),
('marketing-agency', 'Marketing Agencies', 'Retainer prospecting, multi-touch outreach, and client onboarding', FALSE),
('healthcare', 'Healthcare Services', 'Compliant patient/clinic partner intake and scheduling', FALSE),
('home-services', 'Home Services', 'Local homeowner estimate requests and appointment booking', FALSE);

INSERT INTO subscription_plans (code, name, monthly_display_price, seats_limit, leads_limit, campaigns_limit, ai_runs_limit) VALUES
('FREE_DEMO', 'Free / Local Demo', '$0 (Local Demo)', 5, 250, 5, 500),
('STARTER', 'Starter', '$49 / mo (Config)', 10, 2500, 20, 2500),
('PROFESSIONAL', 'Professional', '$149 / mo (Config)', 25, 15000, 100, 15000),
('BUSINESS', 'Business', '$349 / mo (Config)', 75, 75000, 500, 60000),
('ENTERPRISE', 'Enterprise Custom', 'Custom (Config)', 500, 500000, 5000, 500000);
