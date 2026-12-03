# LeadPilot Production Handover & Release Runbook

This runbook documents the verified production configuration, architecture, deployment checklists, environment variables (zero secret values), and maintenance procedures for the LeadPilot SaaS platform.

---

## 1. Deployment Topology & URLs

| Tier | Provider / Plan | Endpoint / Identifier | Status |
|---|---|---|---|
| **Frontend Web (`apps/web`)** | **Vercel Hobby** (`$0/mo`) | `https://leadpilot-web-lemon.vercel.app` | **LIVE & PUBLIC** (`ssoProtection: null`, `VITE_API_BASE_URL` configured; commit `a8480216c558f146c307ff967b7bb8c3b5ad2b60`; 9/9 live browser QA checks passed) |
| **Backend API (`backend/`)** | **Render Free Web Service** (`$0/mo`, Docker) | `https://leadpilot-backend-o1j0.onrender.com/api/v1` | **UP** (running commit `ce30ca2`; awaiting manual Render deploy of latest `main` commit `a848021` for Swagger lock-down, `UserDetailsServiceAutoConfiguration` removal, and `OllamaAiService` retry/Bearer support) |
| **Database** | **Neon PostgreSQL 16 Free** (`$0/mo`) | Project `leadpilot-prod-test` (`production` / `neondb`) | **VERIFIED LIVE** (`postgresql`, Flyway `V1`–`V9` applied; browser + API persistence verified) |
| **AI Inference** | **Ollama Cloud / Compatible HTTP API** | `OLLAMA_BASE_URL` + `OLLAMA_API_KEY` | **FAILING ON CURRENT RENDER (`HTTP 402`)** — Render returns `502 BAD_GATEWAY` (`HTTP 402` from Ollama Cloud on `mimo-v2.6-pro`, `minimax-m3`, `deepseek-v4.1-flash`); requires Render deploy of `a848021` + active `OLLAMA_API_KEY` / model tier quota |
| **Mobile (`apps/mobile`)** | **Expo EAS Build** (Android APK Free / iOS `$99/yr` Apple Dev) | Configured in `apps/mobile/eas.json` (`production-apk` + `preview`) | **BLOCKED ON `eas login`** (`com.leadpilot.app`, `version 1.0.0`, `versionCode 1`, HTTPS URL verified; awaiting `npx eas-cli login` to generate signed `.apk`) |

---

## 2. Environment Variable Matrix (Zero Secrets)

### A. Vercel (`apps/web`, Root Directory: `apps/web`)
| Variable | Value / Format | Scope |
|---|---|---|
| `VITE_API_BASE_URL` | `https://leadpilot-backend-o1j0.onrender.com/api/v1` | Production, Preview |

### B. Render Web Service (`render.yaml` + Secret Env Vars)
| Variable | Value / Requirement | Notes |
|---|---|---|
| `SPRING_DATASOURCE_URL` | `jdbc:postgresql://<endpoint>-pooler.<region>.aws.neon.tech:5432/neondb?sslmode=require&prepareThreshold=0` | Neon pooled PgBouncer endpoint (`prepareThreshold=0` prevents prepared-statement conflicts) |
| `SPRING_DATASOURCE_USERNAME` | `neondb_owner` | Neon role |
| `SPRING_DATASOURCE_PASSWORD` | Secret stored in Render only | Never commit to Git |
| `SPRING_FLYWAY_URL` | `jdbc:postgresql://<endpoint>.<region>.aws.neon.tech:5432/neondb?sslmode=require` | Neon direct non-pooler endpoint for Flyway `V1`–`V9` |
| `SPRING_FLYWAY_USER` | `neondb_owner` | Matches Neon role |
| `SPRING_FLYWAY_PASSWORD` | Secret stored in Render only | Never commit to Git |
| `FLYWAY_PG_TRANSACTIONAL_LOCK` | `true` | PgBouncer-safe transactional Flyway locking |
| `DB_POOL_SIZE` / `DB_MIN_IDLE` / `DB_CONNECT_TIMEOUT_MS` | `5` / `1` / `20000` | Sized for Render Free 512 MB RAM + Neon cold-start wake |
| `LEADPILOT_DEMO_MODE` | `false` | Disables seeded demo accounts (`DemoPass123!`) and hides public Swagger docs |
| `LEADPILOT_ALLOW_EXTERNAL_OUTBOUND` | `false` | Preserves HTTP `428` fail-closed guard until real SMTP/WhatsApp/Twilio creds are connected |
| `LEADPILOT_CORS_ORIGINS` | `https://leadpilot-web-lemon.vercel.app` (plus `https://*.vercel.app` if testing previews) | Must match exact browser origins |
| `LEADPILOT_JWT_SECRET` | Random `>= 32` UTF-8 bytes (`generateValue: true` on Render) | **Do not rotate casually** — changing invalidates existing issued JWTs |
| `LEADPILOT_ENCRYPTION_KEY` | Random `>= 32` chars (`generateValue: true` on Render) | Used for AES-256-GCM encryption of per-workspace integration secrets |
| `OLLAMA_ENABLED` | `true` | Enables real Ollama LLM calls (zero mock fallback) |
| `OLLAMA_BASE_URL` | Authenticated HTTPS endpoint (never `127.0.0.1` or Mac LAN IP) | e.g., `https://ollama.com` or TLS + Bearer reverse proxy |
| `OLLAMA_API_KEY` | Secret Bearer token in Render only | Sent as `Authorization: Bearer <token>` on `/api/tags` and `/api/chat` |
| `OLLAMA_MODEL` | Installed accessible model name (e.g., `qwen3.5:4b` or verified Ollama Cloud model) | `OllamaAiService` retries compatible installed models cleanly on `402`/`404`/`429` |

### C. Expo Mobile (`apps/mobile/eas.json`)
| Profile | `EXPO_PUBLIC_API_BASE_URL` | Output |
|---|---|---|
| `development` | Dynamic Metro LAN detection via `src/apiConfig.ts` | Expo Dev Client |
| `preview` | `https://leadpilot-backend-o1j0.onrender.com/api/v1` | Android internal `.apk` |
| `production` | `https://leadpilot-backend-o1j0.onrender.com/api/v1` | Android `.aab` + iOS archive |

### D. Vercel & Render Deployment Identifiers
- **GitHub Repository (`main`):** `https://github.com/nitinmaurya087-design/leadpilot-saas` (`a8480216c558f146c307ff967b7bb8c3b5ad2b60` deployed to Vercel)
- **Public Android APK Download URL:** Pending `eas build --platform android --profile preview` (`VITE_ANDROID_APK_URL` unset; web UI displays honest pending state cleanly)

---

## 3. Database Migrations & Backup Strategy (Neon PostgreSQL 16)
- **Migrations (`V1`–`V9`):** Automatic Flyway execution on Spring Boot startup (`hibernate.ddl-auto: validate`). Covers identity/RBAC (`V1`), industry engine & CRM (`V2`), discovery/pipelines/campaigns (`V3`), comms/approvals/agents (`V4`), catalog seeds (`V5`), API parity (`V6`), compliance/workflow indexes (`V7`), user profile onboarding (`V8`), and public inquiries + AES credential store (`V9`).
- **Backups & Recovery:**
  - Neon Free provides instant copy-on-write **branching** and point-in-time history within the Free tier retention window. Before schema upgrades, create a Neon snapshot branch (`neon branches create`) and/or run `pg_dump --no-owner` against the direct endpoint.
  - Never run `flyway clean` or destructive schema drops against `neondb`.

---

## 4. Security Architecture Summary
- **Authentication & Authorization:** Stateless JWT HMAC-SHA authentication (`JwtAuthenticationFilter` + `PermissionMatrix`), rotating single-use SHA-256 refresh tokens persisted in PostgreSQL (`user_sessions`), BCrypt passwords, `RateLimitFilter` with `server.forward-headers-strategy: framework` for Render/Cloudflare proxy IPs.
- **No In-Memory Default User:** `UserDetailsServiceAutoConfiguration` is excluded in `LeadPilotApplication.java`, HTTP Basic and form login are disabled in `SecurityConfig.java`, and weak/placeholder `LEADPILOT_JWT_SECRET` values are rejected at startup when `LEADPILOT_DEMO_MODE=false`.
- **OpenAPI / Swagger Gating:** Restricted behind authentication when `LEADPILOT_DEMO_MODE=false` unless `LEADPILOT_EXPOSE_API_DOCS=true` is explicitly set.
- **Outbound Guard:** Every outbound communication remains strictly gated behind **Human Approval** + SHA-256 payload hashing and fails closed (`428 PRECONDITION_REQUIRED`) when SMTP, Gmail, MS Graph, WhatsApp, or Twilio credentials are not configured.

---

## 5. Hosting Plan Restrictions & Recurring Costs
- **Vercel Hobby (`$0/mo`):** Personal/non-commercial preview & portfolio testing; Deployment Protection must be turned off in Vercel Settings for unauthenticated public visitors.
- **Render Free (`$0/mo`):** **512 MB RAM** limit and automatic spin-down after **15 minutes** of inactivity (~30–50s cold start). Upgrade to **Starter (`$7/mo`)** when always-on responsiveness is required.
- **Neon Free (`$0/mo`):** **0.5 GB** storage and compute auto-suspend after 5 minutes idle (handled via `DB_CONNECT_TIMEOUT_MS=20000`).
- **Ollama Cloud / Inference:** Paid/rate-limited models on hosted inference gateways return `HTTP 402`/`429` if quota/tier does not authorize them. Ensure `OLLAMA_API_KEY` + an authorized model tag are configured in Render.

---

## 6. Observed Verification Results & Known Limitations

- **Backend (`cd backend && mvn test`):** `7/7` passed (`BUILD SUCCESS`, zero generated password warnings).
- **Web (`typecheck`, `npm run test:web`, `vite build`):** Passed (`0` TS errors, `7/7` Vitest passed, production bundle `dist/` verified cleanly).
- **Mobile (`typecheck`, `npm run test:mobile`, `npx expo config --type public`):** Passed (`0` TS errors, `7/7` contract/config tests passed).
- **Live Browser QA (`https://leadpilot-web-lemon.vercel.app`):** `9/9` passed against Render + Neon (public load, promo modal, `/signup`, profile onboarding, live `/app` dashboard, buyer lead creation, `/app/leads` direct reload SPA rewrite, logout, re-login Neon persistence, 0 console errors, 0 failed network requests).
- **Live API E2E (`node scripts/test-production-live.mjs` against Render):** `11/12` passed (health, `401` auth guard, CORS, signup, JWT refresh rotation + replay `401`, onboarding, leads CRUD + notes, approval v2 edit/approve/`428` gate, analytics, cross-tenant isolation, logout/re-login persistence). **1 failed:** AI inference (`HTTP 402` from Ollama Cloud on prior Render deployment `ce30ca2`).

## 7. Maintenance & Release Verification Checklist
1. Before merging backend changes: `cd backend && mvn test`
2. Before releasing web: `npm --workspace=@leadpilot/web run typecheck && npm run test:web && npm --workspace=@leadpilot/web run build`
3. Before releasing mobile: `npm --workspace=@leadpilot/mobile run typecheck && npm run test:mobile`
4. Post-deploy smoke verification: `node scripts/test-production-live.mjs https://<backend-host>/api/v1`
