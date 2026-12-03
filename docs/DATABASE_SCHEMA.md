# Database Schema Reference

PostgreSQL schemas are managed with Flyway in `backend/src/main/resources/db/migration/` (`V1` through `V5`), and mirrored identically in the local SQLite development runtime (`services/local-api/src/db.ts`).

## Migration Files
- `V1__identity_and_tenants.sql`: `users`, `organizations`, `workspaces`, `roles`, `permissions`, `role_permissions`, `workspace_members`, `invitations`, `sessions`, `audit_logs`
- `V2__industry_and_crm.sql`: `industries`, `vertical_configs`, `custom_field_definitions`, `qualification_schemas`, `pipeline_templates`, `scoring_rules`, `outreach_templates`, `leads`, `lead_contacts`, `lead_addresses`, `lead_custom_values`, `lead_tags`, `lead_sources`, `lead_scores`, `lead_score_history`, `lead_consents`, `suppression_records`, `lead_duplicates`, `notes`, `attachments`
- `V3__discovery_sales_campaigns.sql`: `discovery_sources`, `discovery_jobs`, `discovery_results`, `enrichment_jobs`, `enrichment_events`, `properties`, `pipelines`, `pipeline_stages`, `deals`, `deal_stage_history`, `deal_contacts`, `tasks`, `meetings`, `calendar_events`, `campaigns`, `campaign_audiences`, `campaign_steps`, `campaign_enrollments`, `campaign_events`, `message_templates`, `message_variants`
- `V4__comms_approvals_ai_saas.sql`: `connected_accounts`, `conversations`, `conversation_messages`, `email_threads`, `email_messages`, `approval_requests`, `approval_payload_versions`, `approval_decisions`, `action_execution_records`, `call_records`, `call_transcripts`, `communication_events`, `provider_webhook_events`, `workflows`, `workflow_versions`, `workflow_nodes`, `workflow_executions`, `workflow_execution_events`, `ai_prompt_versions`, `agent_runs`, `agent_tool_calls`, `subscription_plans`, `tenant_subscriptions`, `usage_records`, `feature_entitlements`, `integration_connections`, `integration_sync_logs`, `notifications`, `notification_preferences`, `export_jobs`, `data_deletion_requests`
- `V5__seed_demo_data.sql`: RBAC roles, permissions, industries, and SaaS subscription tiers.

## Design Guarantees
- UUID primary keys across all tables
- Strict `workspace_id` foreign-key ownership on every tenant resource
- Optimistic locking (`version`) on `approval_requests`, `leads`, `users`, `organizations`, `workspaces`
- Unique `(workspace_id, idempotency_key)` and unique `approval_request_id` on `action_execution_records` to prevent duplicate outbound dispatch
