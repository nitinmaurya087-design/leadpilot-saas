# LeadPilot

**Find Better Leads. Build Better Relationships. Close More Deals.**

LeadPilot is a multi-tenant SaaS client acquisition, prospecting, human-approved outreach, CRM, and sales automation platform built with **Java 21 + Spring Boot 3.3.5**, **PostgreSQL 16 + Flyway (`V1`–`V10`)**, **React 18 + Vite 6 + Tailwind v4**, **Expo React Native (`com.leadpilot.app`)**, and **Ollama / Qwen AI orchestration**.

---

## Project Structure

```text
leadpilot-saas/
├── apps/
│   ├── web/                  # React + Vite SaaS website, legal/SEO pages & CRM web app (Vercel)
│   └── mobile/               # Expo React Native Android/iOS client (com.leadpilot.app, EAS ready)
├── backend/                  # Spring Boot 3.3.5 REST API (/api/v1), Flyway V1-V10 & Dockerfile (Render)
├── packages/
│   ├── shared-types/         # Shared TypeScript domain contracts
│   ├── design-system/        # Monochrome (#000000/#111111/#FFFFFF) design tokens
│   └── api-client/           # Typed API client with JWT refresh restoration
├── docs/                     # Architecture, security, API, and deployment guides
├── scripts/                  # Production and local E2E verification scripts
├── docker/                   # Optional local PostgreSQL compose setup
├── render.yaml               # Render web service blueprint (leadpilot-backend)
├── .env.example              # Local development environment template
└── .env.production.example   # Production Render/Vercel/Neon/EAS variable template (no secrets)
```

---

## Technologies Used

- **Backend & Database:** Java 21, Spring Boot 3.3.5, Spring Security (JWT + RBAC), Flyway (`V1`–`V10`), PostgreSQL 16 (Neon cloud / local PG 16), AES-256-GCM workspace secret encryption.
- **Frontend Web:** React 18, TypeScript 5.8, Vite 6, Tailwind CSS v4, TanStack Query, React Router 7, Vitest + React Testing Library.
- **Mobile:** Expo React Native, Expo Router, SecureStore, Biometrics auth guard, Android APK (`com.leadpilot.app`) via EAS Build.
- **AI & Messaging Integrations:** Ollama Cloud / Qwen inference endpoints (`401`/`402`/`429`/timeout error mapping), Google OAuth 2.0 Gmail API, Custom SMTP password recovery, plus pluggable WhatsApp/Twilio/Microsoft Graph adapters.
- **Hosting:** Vercel (`leadpilot-web`), Render (`leadpilot-backend`), Neon PostgreSQL (`neondb`).

---

## Quick Start (Local Development)

### 1. Prerequisites
- Java 21+, Maven 3.9+
- Node.js 22+, npm 10+
- PostgreSQL 16 (running locally or Neon connection string)
- Optional local Ollama (`ollama pull qwen3.5:4b`)

### 2. Configure Environment Templates
```bash
cp .env.example .env
# Populate local PostgreSQL credentials and development-only 32+ char JWT/AES keys inside .env
```
Never commit `.env`, `.env.local`, or credential files. See `.env.production.example` for every production variable name.

### 3. Run the Backend (`backend/`)
```bash
set -a && source .env && set +a
cd backend
mvn spring-boot:run
# Health check: http://localhost:8080/actuator/health
# OpenAPI / Swagger (demo mode): http://localhost:8080/swagger-ui.html
```

### 4. Run the Web Frontend (`apps/web/`)
```bash
npm install
npm run build:packages
npm run dev:web
# Opens Vite dev server on http://localhost:5173
```

### 5. Run the Mobile App (`apps/mobile/`)
```bash
cd apps/mobile
# Optional override only if not using Metro LAN auto-detection or production URL:
# cp .env.example .env (see apps/mobile/.env)
EXPO_NO_TELEMETRY=1 npx expo start --host lan --port 8081 --clear
```

---

## Verification & Test Commands

```bash
# Backend Maven tests (uses H2 PostgreSQL compatibility test profile; run without .env override)
cd backend && mvn -B clean test

# API Client & Web TypeScript + Vitest + Vite production build
npm run build --workspace=@leadpilot/api-client
npm --workspace=@leadpilot/web run typecheck
npm run test:web
npm --workspace=@leadpilot/web run build

# Mobile TypeScript + Tests + Expo Doctor
npm --workspace=@leadpilot/mobile run typecheck
npm run test:mobile
cd apps/mobile && npx expo-doctor
```

---

## Required Production Environment Variables

Refer to `.env.production.example` for the complete template:
- **Core Backend (Render):** `PORT`, `SERVER_ADDRESS=0.0.0.0`, `LEADPILOT_DEMO_MODE=false`, `LEADPILOT_ALLOW_EXTERNAL_OUTBOUND`, `LEADPILOT_JWT_SECRET`, `LEADPILOT_ENCRYPTION_KEY`, `LEADPILOT_CORS_ORIGINS`, `FRONTEND_BASE_URL`, `SPRING_DATASOURCE_URL`, `SPRING_DATASOURCE_USERNAME`, `SPRING_DATASOURCE_PASSWORD`
- **AI Inference (Render):** `LEADPILOT_AI_PROVIDER=ollama`, `OLLAMA_ENABLED=true`, `OLLAMA_BASE_URL`, `OLLAMA_API_KEY`, `OLLAMA_MODEL`
- **Google OAuth 2.0 / Gmail (Render):** `GMAIL_ENABLED=true`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI=https://leadpilot-backend-o1j0.onrender.com/api/v1/integrations/gmail_oauth/callback`
- **SMTP Password Reset (Render):** `SMTP_ENABLED=true`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`
- **Frontend (Vercel `apps/web`):** `VITE_API_BASE_URL=https://leadpilot-backend-o1j0.onrender.com/api/v1`
- **Mobile EAS Build (`apps/mobile/eas.json`):** `EXPO_PUBLIC_API_BASE_URL=https://leadpilot-backend-o1j0.onrender.com/api/v1`

---

## Building the Installable Android APK (EAS Cloud Build)

```bash
cd apps/mobile
npx eas-cli login
npx eas-cli init
npx eas-cli build --platform android --profile preview
```
`eas.json` configures both `preview` and `production-apk` profiles with `"android": { "buildType": "apk" }` and `EXPO_PUBLIC_API_BASE_URL=https://leadpilot-backend-o1j0.onrender.com/api/v1` for Android package `com.leadpilot.app`.

---

## Deploying to Production

1. **Database (Neon):** Create PostgreSQL 16 database `neondb`; Flyway (`V1`–`V10`) runs automatically on backend startup.
2. **Backend (Render):** Deploy `backend/Dockerfile` via `render.yaml` with `healthCheckPath: /actuator/health`.
3. **Frontend (Vercel):** Pull production settings inside `apps/web` and deploy prebuilt or monorepo bundle (`cd apps/web && vercel pull --yes --environment=production && vercel build --prod && vercel deploy --prebuilt --prod --yes`).
