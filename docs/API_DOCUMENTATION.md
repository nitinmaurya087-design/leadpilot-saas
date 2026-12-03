# LeadPilot REST API Documentation (`/api/v1`)

Interactive OpenAPI 3 specification and Swagger UI are served by the Spring Boot backend:
- **OpenAPI JSON:** `http://localhost:8080/api/v1/openapi.json`
- **Swagger UI:** `http://localhost:8080/swagger-ui.html`

All protected routes require `Authorization: Bearer <accessToken>` and return structured JSON errors `{ "code": "...", "message": "..." }`.

## Health & Public Endpoints
- `GET /api/v1/health` — Database health (`SELECT 1`), live Ollama reachability, active model (`qwen3.5:4b`), and installed models.
- `GET /api/v1/ready` — Readiness probe (`200 OK` if PostgreSQL connected, `503` otherwise).
- `POST /api/v1/public/inquiries` — Public website `/contact` and `/book-demo` submission persisted to `public_inquiries`.

## Authentication, Sessions & Shared Profile
- `POST /api/v1/auth/login` — Authenticate user; returns `AuthSession` (`accessToken`, `refreshToken`, `user`, `activeWorkspace`, `workspaces`).
- `POST /api/v1/auth/signup` — Create user (`onboardingCompleted: false`), organization, primary workspace, pipeline stages, and vertical config.
- `GET /api/v1/auth/me` — Hydrate current user profile & workspace session.
- `PATCH /api/v1/auth/profile` — Update shared user profile (`fullName`, `title`, `city`, `country`, `phone`, `companyName`, `industry`, `website`, `onboardingCompleted`) synced across Web & Mobile.
- `POST /api/v1/auth/switch-workspace` — Issue workspace-scoped JWT after verifying `ACTIVE` membership.
- `POST /api/v1/auth/refresh` — Rotate non-revoked refresh token (used automatically by `LeadPilotApiClient` on `401`).
- `POST /api/v1/auth/logout` — Revoke active refresh tokens + audit event.
- `POST /api/v1/auth/forgot-password` — Records reset request in local audit trail (email dispatch requires configured email provider).

## CRM, Leads, Discovery & CSV Import
- `GET /api/v1/leads` — Filter by `search`, `category`, `stage`, `page`, `pageSize`.
- `POST /api/v1/leads` — Create Buyer/Seller/Investor/etc. lead & compute explainable readiness score.
- `GET /api/v1/leads/{id}` — Full lead + `activities` + `approvals` + `deals`.
- `PATCH /api/v1/leads/{id}` — Update lead details, stage, consent, tags, custom fields, or Buyer/Seller profile.
- `DELETE /api/v1/leads/{id}` — Soft-delete lead (`LEADS_WRITE`).
- `POST /api/v1/leads/{id}/notes`, `POST /api/v1/leads/{id}/score`, `POST /api/v1/leads/{id}/unsubscribe`.
- `POST /api/v1/leads/import-csv` — Genuine row-level validation & duplicate prevention (`isDemo: false`).
- `GET /api/v1/leads/duplicates`, `POST /api/v1/leads/merge` — Duplicate cluster detection & merging.
- `POST /api/v1/discovery/search`, `POST /api/v1/discovery/candidates/{id}/import` — Queries Google Places or Apollo when configured; otherwise reports `configured: false` with required keys and zero synthetic results.

## Real Ollama AI & Specialist Agents
- `GET /api/v1/agents/status` — Live Ollama reachability (`/api/tags`), configured model, and installed models.
- `POST /api/v1/agents/email-draft` — Generates Email (`channel: "EMAIL"`) or WhatsApp (`channel: "WHATSAPP"`) drafts via Ollama `qwen3.5:4b` and logs real token counts in `agent_runs` (`isSimulated: false`).
- `POST /api/v1/agents/lead-insights/{leadId}` — Generates lead summary, qualification assessment, buyer/seller insights, and next-best-action recommendation via Ollama and updates `lead.aiSummary`.
- `POST /api/v1/agents/run`, `GET /api/v1/agents/runs` — Executes all 10 specialist agents (`RESEARCH_AGENT`, `LEAD_QUALIFICATION_AGENT`, `SALES_ASSISTANT_AGENT`, etc.) against live Ollama; returns `503 SERVICE_UNAVAILABLE` if unreachable.

## Human Approval Engine & Live Channel Transports
- `GET /api/v1/approvals` (`?status=`), `POST /api/v1/approvals`, `PATCH /api/v1/approvals/{id}`, `POST /api/v1/approvals/{id}/decide`, `GET /api/v1/approvals/{id}/history`.
- `POST /api/v1/approvals/{id}/execute` (requires `Idempotency-Key` header) — Verifies `APPROVED` status, SHA-256 payload hash, kill switch, and suppression list, then dispatches via configured live transport (`SmtpEmailTransport`, `GmailOAuthTransport`, `MsGraphMailTransport`, `MetaWhatsAppTransport`, `TwilioTelephonyTransport`). Returns `428 PRECONDITION_REQUIRED` naming required credentials if unconfigured.

## Integrations & Encrypted Credential Vault
- `GET /api/v1/integrations` — Live status for Ollama AI, SMTP, Gmail, Microsoft Graph, WhatsApp Cloud, Twilio, Google Places, and Apollo.
- `GET /api/v1/integrations/{providerCode}/oauth-config` — Required credentials, protocol, scopes, and last test status.
- `PUT /api/v1/integrations/{providerCode}/config` — Encrypts (`AES-256-GCM`) and persists workspace provider credentials in `workspace_provider_configs`.
- `POST /api/v1/integrations/{providerCode}/test` — Executes real connection check (Ollama HTTP, SMTP handshake, Meta Graph, Twilio REST).

## Pipelines, Campaigns, Workflows, Tasks, Inbox, Analytics & Admin
- `GET /api/v1/conversations`, `POST /api/v1/conversations/simulate-reply` (Ollama intent classification & opt-out suppression).
- `GET /api/v1/calls`, `POST /api/v1/calls/prepare` (Ollama call script + approval queue).
- `GET /api/v1/pipelines`, `POST /api/v1/deals`, `PATCH /api/v1/deals/{id}/stage`, `GET/POST /api/v1/properties`, `GET /api/v1/matches`.
- `GET/POST /api/v1/campaigns`, `POST /api/v1/campaigns/{id}/generate-approvals`, `PATCH /api/v1/campaigns/{id}/status`.
- `GET /api/v1/workflows`, `POST /api/v1/workflows/{id}/execute`, `POST /api/v1/workflows/executions/{execId}/retry`, `GET/POST/PATCH /api/v1/tasks-meetings`.
- `GET /api/v1/analytics`, `GET/PUT /api/v1/industries/current`, `GET/POST /api/v1/team`, `GET/POST /api/v1/billing`, `GET/POST /api/v1/notifications`, `GET/PUT /api/v1/notifications/preferences`.
- `GET /api/v1/admin/overview`, `POST /api/v1/admin/kill-switch`, `GET /api/v1/compliance/export`, `POST /api/v1/compliance/delete-lead/{id}`, `POST /api/v1/webhooks/{provider}`.
