# Security, Multi-Tenancy & Privacy Architecture

**Important Note:** LeadPilot's consent tracking, suppression lists, audit trails, and data export/erasure endpoints are engineered to support privacy and anti-spam compliance practices (GDPR, UK GDPR, CAN-SPAM, TCPA, India DPDP). No formal external legal audit or regulatory certification is claimed.

## 1. Authentication, Sessions & Access Control

- **Password Hashing:** `BCryptPasswordEncoder` in Spring Boot (`scrypt` preserved in local SQLite fallback). Plaintext passwords are never logged or returned.
- **Stateless Access JWT + Stateful Refresh Sessions:** Access tokens (`JwtService`, HMAC-SHA signing, 8h lifetime) embed `sub` (`userId`), `email`, and `workspaceId`. Refresh tokens are stored SHA-256 hashed in `sessions`, rotated on `/api/v1/auth/refresh`, and revoked in DB on `/api/v1/auth/logout`.
- **Rate Limiting:** `RateLimitFilter` applies a sliding per-minute IP window (default `600 req/min`, configurable via `leadpilot.security.rate-limit-per-minute`) returning HTTP `429` JSON `{ code: "RATE_LIMIT_EXCEEDED" }`.
- **Backend RBAC:** Permissions (`PermissionMatrix`) are resolved per request from `workspace_members.role_code`. Read-only users (`READ_ONLY`, `ANALYST`) are blocked from approvals, lead writes, and outbound execution (`403 Forbidden`).

## 2. Multi-Tenant Isolation

- Workspace scope is derived exclusively from the verified JWT + active `workspace_members` row.
- Cross-tenant lead lookups (`findByIdAndWorkspaceIdAndDeletedAtIsNull`) and `/auth/switch-workspace` membership checks block unauthorized access with `403` / `404`.
- Verified via `TenantIsolationRepositoryTest` and `LeadPilotApiIntegrationTest`.

## 3. Non-Bypassable Human Approval Engine (`ApprovalEngineService`)

1. Drafts are created in `PENDING` status and hashed via SHA-256 over `workspaceId | leadId | channel | recipient | subject | content`.
2. Initial payloads and every edit write an immutable version row into `approval_payload_versions`.
3. Editing recipient, channel, subject, or content invalidates any prior approval (`INVALIDATED`).
4. Human decisions (`APPROVE` / `REJECT`) write immutable records into `approval_decisions`.
5. Execution checks permission (`OUTBOUND_EXECUTE`), `APPROVED` status, non-expiration (`expires_at`), hash match, workspace emergency kill switch (`workspaces.emergency_kill_switch`), lead consent/suppression (`suppression_records`, `do_not_contact`), and `Idempotency-Key` uniqueness (`action_execution_records`).

## 4. Webhooks, Privacy Export & Erasure

- **Webhook Signature Verification:** `POST /api/v1/webhooks/{provider}` requires valid HMAC-SHA256 `X-LeadPilot-Signature`; invalid signatures are logged in `provider_webhook_events` (`signature_valid=false`) and rejected (`401`).
- **Privacy Export & Lead Erasure:**
  - `GET /api/v1/compliance/export` creates an `export_jobs` record and returns tenant leads + audit metadata.
  - `POST /api/v1/compliance/delete-lead/{id}` adds a permanent `suppression_records` entry, soft-deletes the lead (`deleted_at`), creates a `data_deletion_requests` row, and logs an immutable `audit_logs` event.
