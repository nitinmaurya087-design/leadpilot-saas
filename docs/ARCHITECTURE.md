# LeadPilot System Architecture

**Version:** 1.0.0  
**Last Verified:** 2026-12-02  

## 1. Architectural Overview

LeadPilot is a multi-tenant, AI-assisted client acquisition operating system structured as a TypeScript + Java 21 monorepo:

- **Public Website & Enterprise SaaS Web App (`apps/web`):** React `18.3.1` + TypeScript + Vite 6 + React Router + TanStack Query + Tailwind CSS + Lucide icons (`http://localhost:5173`, proxying `/api` to `http://localhost:8080`). Styled in a strict high-contrast monochrome palette (`#000000`, `#080808`, `#111111`, `#181818`, `#FFFFFF`, `#A1A1A1`, `#2A2A2A`).
- **Native Mobile Application (`apps/mobile`):** React Native `0.76.9` + Expo SDK 52 (`~52.0.38`) + Expo Router (`~4.0.18`) for Android and iOS (`com.leadpilot.app`) with offline read caching (`AsyncStorage`), pull-to-refresh, biometric quick-unlock (`expo-local-authentication`), notification deep-linking (`expo-notifications`), and automatic LAN/Emulator/Simulator API resolution.
- **Primary Backend (`backend/`):** Java 21 + Spring Boot `3.3.5` modular monolith (`OpenJDK 26.0.2` target 21, Tomcat on `:8080`) with Spring Security (stateless JWT + stateful `sessions` revocation + sliding-window IP `RateLimitFilter`), Spring Data JPA, Hibernate 6 (`ddl-auto: validate`), PostgreSQL 16 (`16.16`), Flyway (`V1`–`V7`), Bean Validation, and OpenAPI/Swagger UI (`/api/v1/openapi.json`, `/swagger-ui.html`).
- **Local SQLite Demo Fallback (`services/local-api/`):** Node `node:sqlite` HTTP runtime (`@leadpilot/local-api`) preserved as a zero-dependency local testing runtime alongside a safe migration script (`scripts/migrate-sqlite-to-postgres.mjs`) into PostgreSQL.
- **Shared Packages (`packages/*`):**
  - `@leadpilot/shared-types`: Shared TypeScript DTO contracts across web, mobile, and local API.
  - `@leadpilot/api-client`: Shared typed HTTP client (`LeadPilotApiClient`) used by both `apps/web` and `apps/mobile`.
  - `@leadpilot/design-system`: Monochrome design tokens and semantic tone helpers.

## 2. Security, Multi-Tenancy & Human Approval Architecture

1. **Server-Derived Tenant Context:** `JwtAuthenticationFilter` validates JWT signatures, verifies `ACTIVE` membership in `workspace_members` and `workspaces`, and binds `TenantContext` (`userId`, `workspaceId`, `organizationId`, `roleCode`, `permissions`). Every query filters strictly by `workspace_id`.
2. **Role-Based Access Control (RBAC):** Seven roles (`PLATFORM_SUPER_ADMIN`, `ORG_OWNER`, `ADMIN`, `MANAGER`, `SALES_AGENT`, `ANALYST`, `READ_ONLY`) enforced backend-side on every controller/service method.
3. **Non-Bypassable Human Approval Gate (`ApprovalEngineService`):**
   - Outbound `EMAIL`, `CALL`, `SMS`, `WHATSAPP`, and `CAMPAIGN_STEP_SEND` items enter `approval_requests` (`PENDING`) with a canonical SHA-256 `payload_hash` and versioned `approval_payload_versions` row.
   - Any payload edit increments `payload_version`, recomputes `payload_hash`, and sets any prior `APPROVED` item to `INVALIDATED`.
   - Execution checks: `OUTBOUND_EXECUTE` permission, `APPROVED` status, expiry > `now`, live SHA-256 hash match, workspace emergency kill switch inactive, lead/address non-suppressed (`do_not_contact`, `consent_status`, `suppression_records`), and unique `Idempotency-Key` (`action_execution_records`).
4. **Demo vs. Live Telemetry Separation:** Simulated executions (`LocalMockEmailProvider`, `LocalMockTelephonyProvider`, `LocalMockAIProvider`, `LocalMockLeadDiscoveryProvider`, `LocalMockCalendarProvider`) always record `execution_mode = DEMO` / `is_simulated = true` and separate counts in `/api/v1/analytics`.

## 3. Multi-Industry & Real Estate Vertical Engine

- Vertical schemas and categories are managed via `industries`, `vertical_configs`, `pipelines`, `pipeline_stages`, `properties`, and `deals`.
- Real Estate (`real-estate`, Northstar Realty Demo) supports Buyer, Seller, Investor, Property Owner, Tenant, Landlord, and Commercial workflows plus deterministic Buyer–Property matching (`GET /api/v1/matches`).
- Second pre-seeded vertical (`b2b-consulting`, Apex Advisory Demo) validates strict cross-tenant isolation and industry portability.
