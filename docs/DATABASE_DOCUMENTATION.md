# LeadPilot Database Documentation (PostgreSQL 16 + Flyway + SQLite Backup)

## 1. Primary Production Database — PostgreSQL 16

- **Engine:** PostgreSQL `16.16` (Homebrew `postgresql@16` on macOS ARM64, port `5432`, connection pooling via HikariCP).
- **Database Name:** `leadpilot` | **Role:** `leadpilot`
- **Schema Governance:** Flyway (`spring.flyway.enabled=true`) + Hibernate `ddl-auto: validate` ensuring every JPA entity validates cleanly against PostgreSQL columns.
- **Total Tables Verified in `public` Schema:** 84 tables (82 domain/platform tables + `lead_activities` + `flyway_schema_history`).

## 2. Flyway Migration Chain (`backend/src/main/resources/db/migration/`)

| Migration | Description | Contents |
| :--- | :--- | :--- |
| `V1__identity_and_tenants.sql` | Identity & Multi-Tenant Core | `users`, `organizations`, `workspaces`, `roles`, `permissions`, `role_permissions`, `workspace_members`, `invitations`, `sessions`, `audit_logs` |
| `V2__industry_and_crm.sql` | Industry & CRM Core | `industries`, `vertical_configs`, `custom_field_definitions`, `qualification_schemas`, `pipeline_templates`, `scoring_rules`, `outreach_templates`, `leads`, `lead_contacts`, `lead_addresses`, `lead_custom_values`, `lead_tags`, `lead_sources`, `lead_scores`, `lead_score_history`, `lead_consents`, `suppression_records`, `lead_duplicates`, `notes`, `attachments` |
| `V3__discovery_sales_campaigns.sql` | Discovery, Sales & Campaigns | `discovery_sources`, `discovery_jobs`, `discovery_results`, `enrichment_jobs`, `enrichment_events`, `properties`, `pipelines`, `pipeline_stages`, `deals`, `deal_stage_history`, `deal_contacts`, `tasks`, `meetings`, `calendar_events`, `campaigns`, `campaign_audiences`, `campaign_steps`, `campaign_enrollments`, `campaign_events`, `message_templates`, `message_variants` |
| `V4__comms_approvals_ai_saas.sql` | Comms, Approvals, AI & SaaS | `connected_accounts`, `conversations`, `conversation_messages`, `email_threads`, `email_messages`, `approval_requests`, `approval_payload_versions`, `approval_decisions`, `action_execution_records`, `call_records`, `call_transcripts`, `communication_events`, `provider_webhook_events`, `workflows`, `workflow_versions`, `workflow_nodes`, `workflow_executions`, `workflow_execution_events`, `ai_prompt_versions`, `agent_runs`, `agent_tool_calls`, `subscription_plans`, `tenant_subscriptions`, `usage_records`, `feature_entitlements`, `integration_connections`, `integration_sync_logs`, `notifications`, `notification_preferences`, `export_jobs`, `data_deletion_requests` |
| `V5__seed_demo_data.sql` | Reference Seed Data | 7 RBAC `roles`, 17 `permissions`, 5 `industries`, 5 `subscription_plans` |
| `V6__api_parity_and_role_permissions.sql` | API Parity & RBAC Mapping | Full `role_permissions` matrix, `lead_activities`, campaign metrics, vertical `config_json`, workflow `nodes_json`/`edges_json` |
| `V7__workflow_and_compliance_indexes.sql` | Query & Index Optimization | Composite indexes on `leads(workspace_id, category, deleted_at)`, `approval_requests(workspace_id, created_at DESC)`, `deals(workspace_id, stage_id)`, `tasks(workspace_id, status)`, `campaigns(workspace_id, status)`, `sessions(refresh_token_hash)`, `notifications(workspace_id, created_at DESC)` |

## 3. Safe SQLite Backup & Migration

The legacy SQLite database (`services/local-api/data/leadpilot.sqlite`) was backed up cleanly before migration:
- **Backup file:** `services/local-api/data/leadpilot.sqlite.backup-20261202` (original SQLite file preserved intact).
- **Migration Utility:** `scripts/migrate-sqlite-to-postgres.mjs` idempotently imports any custom users/leads created in SQLite into PostgreSQL via the Spring Boot REST API while skipping duplicates and preserving relationships.

## 4. Backup & Restore Instructions (PostgreSQL)

```bash
# Backup database to compressed custom archive
pg_dump -U leadpilot -F c -d leadpilot -f leadpilot_backup_$(date +%Y%m%d).dump

# Restore to a clean database
createdb -O leadpilot leadpilot_restored
pg_restore -U leadpilot -d leadpilot_restored --no-owner leadpilot_backup_YYYYMMDD.dump
```
