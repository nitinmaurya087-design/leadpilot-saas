# LeadPilot Repository Audit

**Audit Date:** 2026-12-01  
**Workspace Path:** `/Users/nitinmaurya/Desktop/Real estate client bot`

## 1. Existing Repository Findings

- **Directory State:** Empty directory prior to LeadPilot initialization (no existing files, hidden files, `package.json`, `pom.xml`, database migrations, or git history).
- **Git Status:** Not yet initialized as a Git repository.
- **Preservation Decision:** No existing user files, assets, migrations, or secrets existed to preserve or migrate. All new LeadPilot modules are structured cleanly from scratch into an integrated monorepo.

## 2. Local Environment & Toolchain Audit

| Tool / Runtime | Status on Host | Version / Notes |
|---|---|---|
| macOS (Apple Silicon / Mac) | Available | Darwin host |
| Node.js | Available | `v24.19.0` (`/usr/local/bin/node`) |
| npm | Available | `11.17.0` (`/usr/local/bin/npm`) |
| Python 3 | Available | `3.14.7` (`/usr/local/bin/python3`) |
| SQLite 3 | Available | `/usr/bin/sqlite3` and Node 24 built-in `node:sqlite` |
| Ollama | Installed | `/usr/local/bin/ollama` -> `/Applications/Ollama.app/Contents/Resources/ollama` |
| Homebrew | Available | `/opt/homebrew/bin/brew` |
| Java JDK (21) | **Not Installed** | `Unable to locate a Java Runtime` |
| Maven (`mvn`) / Gradle | **Not Installed** | Not present on host |
| PostgreSQL (`psql`) | **Not Installed** | Not present on host (MySQL is present in Homebrew, PostgreSQL is not) |
| Docker | **Not Installed** | Not present on host |

## 3. Architectural Implications

1. **Primary Production Backend (`backend/`):** Built completely in **Java 21 + Spring Boot 3.x + Spring Security + Spring Data JPA + PostgreSQL + Flyway** as specified, including full REST controllers (`/api/v1`), DTOs, services, approval engine, tenant isolation filters, local mock adapters, Ollama integration, and JUnit 5 / MockMvc test suites.
2. **Local Runtime Parity (`services/local-api/`):** Because Java 21, Maven, Docker, and PostgreSQL are not currently installed on this host, LeadPilot also includes a contract-identical **Node 24 + `node:sqlite` local API server** implementing the exact `/api/v1` REST endpoints, JWT auth, RBAC, tenant isolation, SHA-256 payload-hashed human approval engine, suppression enforcement, idempotency keys, and synthetic demo data. This enables immediate local execution and automated end-to-end verification of the Web App, Mobile App, and API security invariants without requiring paid services or missing host toolchains.
3. **Zero-Paid-API Guarantee:** All AI, Email, Telephony, Lead Discovery, Calendar, Storage, and Billing providers run through local adapters (`LocalMock*Provider` plus optional `OllamaAIProvider`) and are strictly disabled for real external dispatch by default.
