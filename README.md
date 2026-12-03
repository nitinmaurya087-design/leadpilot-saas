# LeadPilot

**Find Better Leads. Build Better Relationships. Close More Deals.**

LeadPilot is an AI-powered, multi-tenant client acquisition, prospecting, human-approved outreach, CRM, and sales automation platform built with **Java 21 + Spring Boot 3.3.5**, **PostgreSQL 16 + Flyway (`V1`–`V9`)**, **React + Vite + Tailwind + GSAP**, **Expo React Native**, and **live Ollama (`qwen3.5:4b`)** AI inference.

## Architecture & Core Capabilities
- **Mandatory Human Approval Gate:** AI drafts emails, WhatsApp messages, call scripts, and lead insights; humans must explicitly approve every exact SHA-256 hashed payload before outbound execution (`APPROVED` -> idempotency check -> kill-switch check -> suppression check). Editing an approved draft automatically invalidates prior approval.
- **Real Ollama AI (`qwen3.5:4b`):** Genuine HTTP `/api/tags` and `/api/chat` integration with structured JSON output, real token/duration accounting, PostgreSQL `agent_runs` persistence, and zero silent mock fallback (returns `503 SERVICE_UNAVAILABLE` if Ollama is unreachable).
- **Multi-Tenant PostgreSQL 16 Persistence:** Strict server-enforced workspace isolation, RBAC (`ORG_OWNER`, `ADMIN`, `MANAGER`, `SALES_AGENT`, `ANALYST`, `READ_ONLY`), shared user onboarding & profile sync across Web and Mobile, public website inquiry persistence (`public_inquiries`), and AES-256-GCM encrypted workspace provider configuration (`workspace_provider_configs`).
- **Full Monorepo:**
  - `backend/` — Spring Boot 3.3.5 REST API (`/api/v1`) + OpenAPI/Swagger + Flyway `V1`–`V9`
  - `apps/web/` — 23 public marketing routes (including interactive 3D GSAP mobile showcase & public Contact/Book-Demo persistence) + full SaaS web workspace
  - `apps/mobile/` — Expo Router native iOS & Android app with LAN auto-detection, offline read cache, AI Assistant tab (WhatsApp/Email/Follow-Up drafts), CRM, Pipelines, and Approvals
  - `packages/shared-types`, `packages/design-system`, `packages/api-client` — shared strict TypeScript types, monochrome design tokens, and token-refreshing API client

## Prerequisites
- **Java 21+** and **Maven 3.9+**
- **Node.js 22+** and **npm**
- **PostgreSQL 16** running locally on port `5432` (database `leadpilot`)
- **Ollama** running locally on `http://127.0.0.1:11434` with `qwen3.5:4b` pulled (`ollama pull qwen3.5:4b`)

## Setup & Execution Instructions

### 1. Configure Environment
```bash
cp .env.example .env
# Edit .env with your local PostgreSQL password and random JWT / encryption keys
```

### 2. Start Ollama Model
```bash
ollama pull qwen3.5:4b
curl -s http://127.0.0.1:11434/api/tags
```

### 3. Build Shared Packages & Start Services
```bash
npm install
npm run build:packages

# Terminal 1: Start Spring Boot Backend + Flyway V1-V9 on :8080 (binds 0.0.0.0)
set -a && source .env && set +a
cd backend && mvn spring-boot:run

# Terminal 2: Start Web App on :5173 (proxies /api -> localhost:8080)
npm run dev:web

# Terminal 3: Start Expo Mobile Metro on :8081 (LAN QR + auto IP resolution)
cd apps/mobile && EXPO_NO_TELEMETRY=1 npx expo start --host lan --port 8081 --clear
```

## Verification & Test Commands
```bash
# Backend integration & security tests (uses test H2 profile + live Ollama)
cd backend && mvn test

# Live Spring Boot + PostgreSQL 16 + Ollama E2E script
node scripts/test-spring-live.mjs http://localhost:8080/api/v1

# TypeScript typechecks across Web & Mobile
npm --workspace=@leadpilot/web run typecheck
npm --workspace=@leadpilot/mobile run typecheck

# Web Vitest suite & production Vite build
npm run test:web
npm --workspace=@leadpilot/web run build

# Mobile structure, safety & contract tests
npm run test:mobile
```

## API Documentation
When Spring Boot (`:8080`) is running:
- OpenAPI 3 JSON: `http://localhost:8080/api/v1/openapi.json`
- Swagger UI: `http://localhost:8080/swagger-ui.html`
- Detailed route reference: [docs/API_DOCUMENTATION.md](docs/API_DOCUMENTATION.md)
