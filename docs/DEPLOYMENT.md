# Deployment & Production Readiness

## Containerized Stack (`docker/docker-compose.yml`)
- **PostgreSQL 16** with persistent volume `pgdata` and healthcheck
- **Spring Boot 3.3 (Java 21)** backend running Flyway migrations `V1`–`V5` on startup
- **Web Frontend (`apps/web`)**: static production bundle (`apps/web/dist`) served via CDN/Nginx with `/api/v1` reverse proxy
- **Mobile (`apps/mobile`)**: Expo EAS Build targets for iOS (`com.leadpilot.app`) and Android (`com.leadpilot.app`)

## Required Production Secrets (Never Committed)
- `LEADPILOT_JWT_SECRET` (256-bit cryptographically random secret)
- `LEADPILOT_ENCRYPTION_KEY` (32+ byte AES key for encrypted provider tokens)
- `SPRING_DATASOURCE_URL`, `SPRING_DATASOURCE_USERNAME`, `SPRING_DATASOURCE_PASSWORD`
- External provider OAuth client IDs/secrets only when intentionally enabling live dispatch (`LEADPILOT_ALLOW_EXTERNAL_OUTBOUND=true`).
