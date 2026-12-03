# Local Development on MacBook Air M2

## 1. Verified Host Tooling on This Machine

- **Java:** OpenJDK `26.0.2` (`/Users/nitinmaurya/Library/Java/JavaVirtualMachines/openjdk-26.0.2/Contents/Home`)
- **Maven:** Apache Maven `3.9.9` (`/Users/nitinmaurya/.local/bin/mvn`)
- **Node.js & npm:** Node v24.x + npm workspaces
- **PostgreSQL:** `postgresql@16` (`16.16` via Homebrew, running on `localhost:5432`)
- **Docker:** Not installed locally (`docker/docker-compose.yml` provided for Docker environments)
- **Xcode / iOS Simulator & Android Studio / `adb`:** Not installed locally; Expo runs cleanly via Metro + Expo Go on physical devices.

## 2. Environment Configuration

Copy `.env.example` to `.env` if setting up a fresh clone (never commit `.env` or real secrets). Local defaults:
- `SPRING_DATASOURCE_URL=jdbc:postgresql://localhost:5432/leadpilot`
- `SPRING_DATASOURCE_USERNAME=leadpilot`
- `LEADPILOT_DEMO_MODE=true`
- `LEADPILOT_ALLOW_EXTERNAL_OUTBOUND=false`
- `PORT=8080`

## 3. Exact Terminal Commands

### Start PostgreSQL 16 (already running via Homebrew service)
```bash
export PATH="/opt/homebrew/opt/postgresql@16/bin:/opt/homebrew/bin:$PATH"
brew services start postgresql@16
pg_isready
```

### Start Spring Boot Backend (Port 8080, Auto-Runs Flyway `V1`–`V7` & Idempotent Demo Seed)
```bash
set -a && source .env && set +a
export JAVA_HOME="/Users/nitinmaurya/Library/Java/JavaVirtualMachines/openjdk-26.0.2/Contents/Home"
export PATH="$JAVA_HOME/bin:$HOME/.local/bin:/opt/homebrew/opt/postgresql@16/bin:$PATH"
npm run dev:backend
```

### Start React Web Application (Port 5173, Proxies `/api` -> `http://localhost:8080`)
```bash
npm run dev:web
```

### Start Expo Mobile Metro Server (Port 8081)
```bash
cd apps/mobile && EXPO_NO_TELEMETRY=1 npx expo start --host lan --port 8081
```

### Migrate Legacy SQLite Demo/User Data to PostgreSQL (Idempotent, Non-Destructive)
```bash
cp services/local-api/data/leadpilot.sqlite services/local-api/data/leadpilot.sqlite.backup-$(date +%Y%m%d)
node scripts/migrate-sqlite-to-postgres.mjs
```

### Run Automated Tests
```bash
# Monorepo typecheck, local-api tests, web tests, mobile tests, web build
npm run verify

# Spring Boot backend tests
cd backend && mvn test

# Live Spring Boot + PostgreSQL E2E client smoke check (while backend runs on :8080)
node scripts/test-spring-live.mjs
```
