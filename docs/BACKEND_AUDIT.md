# LeadPilot — Spring Boot & PostgreSQL Backend Audit

**Audit Date:** 2026-12-02  
**Target Directory:** `backend/`  
**Current Host Blocker:** `java` (JDK 21), `mvn` (Maven), `psql` (PostgreSQL), and `docker` are not installed on this MacBook (`macOS`), so Maven compilation, H2 JUnit tests, and PostgreSQL Flyway migrations have not yet been executed in this environment.

---

## 1. What Is Currently Implemented

### 1.1 Flyway PostgreSQL Schema (`backend/src/main/resources/db/migration/`)
- **V1 (`V1__identity_and_tenants.sql`)**: 10 tables (`users`, `organizations`, `workspaces`, `roles`, `permissions`, `role_permissions`, `workspace_members`, `invitations`, `sessions`, `audit_logs`).
- **V2 (`V2__industry_and_crm.sql`)**: 20 tables (`industries`, `vertical_configs`, `custom_field_definitions`, `qualification_schemas`, `pipeline_templates`, `scoring_rules`, `outreach_templates`, `leads`, `lead_contacts`, `lead_addresses`, `lead_custom_values`, `lead_tags`, `lead_sources`, `lead_scores`, `lead_score_history`, `lead_consents`, `suppression_records`, `lead_duplicates`, `notes`, `attachments`).
- **V3 (`V3__discovery_sales_campaigns.sql`)**: 21 tables (`discovery_sources`, `discovery_jobs`, `discovery_results`, `enrichment_jobs`, `enrichment_events`, `properties`, `pipelines`, `pipeline_stages`, `deals`, `deal_stage_history`, `deal_contacts`, `tasks`, `meetings`, `calendar_events`, `campaigns`, `campaign_audiences`, `campaign_steps`, `campaign_enrollments`, `campaign_events`, `message_templates`, `message_variants`).
- **V4 (`V4__comms_approvals_ai_saas.sql`)**: 31 tables (`connected_accounts`, `conversations`, `conversation_messages`, `email_threads`, `email_messages`, `approval_requests`, `approval_payload_versions`, `approval_decisions`, `action_execution_records`, `call_records`, `call_transcripts`, `communication_events`, `provider_webhook_events`, `workflows`, `workflow_versions`, `workflow_nodes`, `workflow_executions`, `workflow_execution_events`, `ai_prompt_versions`, `agent_runs`, `agent_tool_calls`, `subscription_plans`, `tenant_subscriptions`, `usage_records`, `feature_entitlements`, `integration_connections`, `integration_sync_logs`, `notifications`, `notification_preferences`, `export_jobs`, `data_deletion_requests`).
- **V5 (`V5__seed_demo_data.sql`)**: Seeds 7 `roles`, 17 `permissions`, 5 `industries`, and 5 `subscription_plans`.

### 1.2 Spring Boot Java Code (`backend/src/main/java/com/leadpilot/`)
- **Domain Entities (9):** `UserEntity`, `OrganizationEntity`, `WorkspaceEntity`, `WorkspaceMemberEntity`, `LeadEntity`, `ApprovalRequestEntity`, `ActionExecutionRecordEntity`, `SuppressionRecordEntity`, `AuditLogEntity`.
- **Repositories (8):** Tenant-scoped JPA repositories (`LeadRepository`, `ApprovalRequestRepository`, `ActionExecutionRecordRepository`, `SuppressionRecordRepository`, `WorkspaceMemberRepository`, `WorkspaceRepository`, `UserRepository`, `AuditLogRepository`).
- **Security Layer:** `SecurityConfig` (stateless JWT, BCrypt password encoder), `JwtService` (JJWT HMAC-SHA 8h tokens), `JwtAuthenticationFilter`, `TenantContext`, `PermissionMatrix`.
- **Safety & Approval Engine:** `ApprovalEngineService` enforces tenant scoping, permission checks (`APPROVALS_DECIDE`, `OUTBOUND_EXECUTE`), canonical SHA-256 payload hashing, auto-invalidation on payload edit, expiry check, workspace emergency kill-switch check, DNC/suppression check, idempotency key deduplication, and `LocalMockEmailProvider` / `LocalMockTelephonyProvider` routing in `ProviderAdapters`.
- **Implemented Controllers:** `HealthController`, `AuthController` (`/login`, `/switch-workspace`), `LeadController` (`GET /leads`, `GET /leads/{id}`, `POST /leads`), `ApprovalController`, `AgentController`, `AnalyticsController`, `AdminController`, `WorkspaceModulesController` (`/integrations`, `/billing`).
- **JUnit Tests (2):** `ApprovalAndTenantSecurityTest.java` and `TenantIsolationRepositoryTest.java`.

---

## 2. Concrete Implementation Gaps vs. `packages/api-client` & `services/local-api`

To replace the local Node/SQLite demo server (`services/local-api`) 1:1 with Spring Boot + PostgreSQL for web (`apps/web`) and mobile (`apps/mobile`), the following tasks remain:

### Priority 1 — Auth, Seeding & DTO Alignment
1. **Complete `AuthController`:**
   - Implement `POST /api/v1/auth/signup` (record `SignupRequest` already exists and `SecurityConfig` permits it, but endpoint is missing).
   - Implement `GET /api/v1/auth/me` required on startup by both `apps/web` and `apps/mobile`.
   - Include the full `workspaces` list (`id`, `organizationId`, `organizationName`, `name`, `industryCode`, `industryName`, `role`, `permissions`, `planCode`, `isDemo`, `timezone`, `currency`) in `AuthSession` responses for `/login`, `/signup`, `/me`, and `/switch-workspace`.
2. **Add Demo Seed & Exception Handler:**
   - Expand `V5__seed_demo_data.sql` (or a `@Profile("demo")` `CommandLineRunner`) to populate `role_permissions` plus the demo Northstar Realty & Apex Advisory tenants, demo users (`owner@northstar-demo.example`, etc. with BCrypt passwords), sample buyer/seller leads, deals, campaigns, and pending approvals.
   - Add a `@RestControllerAdvice` global exception handler mapping `SecurityException` -> `403 Forbidden` and `IllegalArgumentException` / `IllegalStateException` -> `400/409` JSON matching `{ code, message }`.

### Priority 2 — Full Lead & Qualification parity
3. **Expand `LeadController` & `LeadEntity`:**
   - Support `?search=`, `?category=`, `?stage=`, pagination (`page`, `pageSize`), and return enriched Lead DTOs (buyerProfile, sellerProfile, score breakdown, notes).
   - Implement `PATCH /api/v1/leads/{id}`, `POST /api/v1/leads/{id}/notes`, `POST /api/v1/leads/{id}/score`, `POST /api/v1/leads/{id}/unsubscribe` (writing `SuppressionRecordEntity`), and `POST /api/v1/leads/import-csv`.
4. **Enrich `AnalyticsController` & `ApprovalController`:**
   - Add the `sales` summary block (`totalPipelineValue`, `activeDeals`, `wonDeals`) to `GET /api/v1/analytics` (currently throws missing field on dashboard `data.sales.totalPipelineValue`).
   - Support optional `?status=` filter and lead display metadata in `GET /api/v1/approvals`.

### Priority 3 — Missing Domain Modules (Already Modeled in Flyway `V2`–`V4`)
5. **Discovery & Enrichment Module (`/api/v1/discovery/search`, `/discovery/candidates/{id}/import`)** backed by `discovery_jobs` and `discovery_results`.
6. **Sales Pipelines, Properties & Deals (`/api/v1/pipelines`, `/deals`, `/deals/{id}/stage`)** backed by `pipelines`, `pipeline_stages`, `properties`, `deals`, and `deal_stage_history`.
7. **Unified Inbox & Conversations (`/api/v1/conversations`, `/conversations/simulate-reply`)** backed by `conversations` and `conversation_messages`.
8. **AI Telephony Prep & Logs (`/api/v1/calls`, `/calls/prepare`)** backed by `call_records` and `call_transcripts`, strictly routing through `ApprovalEngineService` + `LocalMockTelephonyProvider`.
9. **Campaigns & Workflows (`/api/v1/campaigns`, `/campaigns/{id}/generate-approvals`, `/api/v1/workflows`, `/workflows/{id}/status`)** backed by `campaigns`, `campaign_steps`, and `workflows`.
10. **Tasks, Meetings, Notifications, Team, Industry Config & Billing Plans** (`/tasks-meetings`, `/tasks`, `/tasks/{id}`, `/meetings`, `/notifications`, `/notifications/{id}/read`, `/team`, `/team/invite`, `/industries/current`, `/billing/demo-plan`).
11. **Persistent Agent Runs & Audit Coverage** (`GET /api/v1/agents/runs` persisting to `agent_runs`) plus MockMvc `@SpringBootTest` controller security/tenant tests for every new endpoint.

---

## 3. Prerequisites to Compile & Run Spring Boot on MacBook M2

Once JDK 21, Maven, and PostgreSQL (or Docker) are installed locally:
```bash
# Install prerequisites with Homebrew
brew install openjdk@21 maven postgresql@16

# Start PostgreSQL and verify Flyway + Spring Boot
brew services start postgresql@16
createdb leadpilot
createuser -s leadpilot
cd backend
mvn test
mvn spring-boot:run
```
