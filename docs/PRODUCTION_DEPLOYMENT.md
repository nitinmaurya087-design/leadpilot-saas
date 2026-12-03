# LeadPilot Production Deployment & Release Guide

**Notice:** Do not deploy, purchase domains, or provision paid cloud services without explicit owner approval. This guide documents target deployment architecture and release checklists.

## 1. Target Cloud Architecture

- **Frontend (`apps/web`):** Deploy `apps/web/dist` static bundle to Vercel, Cloudflare Pages, AWS S3 + CloudFront, or Nginx behind HTTPS with `VITE_API_BASE_URL` pointing to `https://api.<your-domain>/api/v1`.
- **Backend (`backend/`):** Build executable JAR (`mvn clean package -DskipTests`) and run on Fly.io, AWS ECS Fargate, Railway, Render, or Kubernetes with Java 21+, strict HTTPS termination at the load balancer, and health/readiness probes targeting `/api/v1/health` and `/api/v1/ready`.
- **Database:** Managed PostgreSQL 16 (RDS / Neon / Supabase / Cloud SQL) with TLS (`?sslmode=require`), automated daily snapshots + PITR, and Flyway `V1`–`V7` running automatically on boot (`hibernate.ddl-auto: validate`).

## 2. Mandatory Production Environment Hardening

1. Replace local `LEADPILOT_JWT_SECRET` and `LEADPILOT_ENCRYPTION_KEY` with 256-bit cryptographically random secrets in a secrets manager.
2. Set `LEADPILOT_DEMO_MODE=false` on non-demo production clusters so `DemoSeedService` does not seed test users (`DemoPass123!`).
3. Keep `LEADPILOT_ALLOW_EXTERNAL_OUTBOUND=false` until verified email/telephony credentials are explicitly authorized and tested.
4. Restrict `LEADPILOT_CORS_ORIGINS` strictly to your production web origin(s) rather than `*`.
5. Configure structured JSON logging + metrics scraping (`/actuator/health`) + error tracking (e.g., Sentry).
6. **CI/CD Pipeline:** Run `npm run verify` + `cd backend && mvn test` on every pull request; roll back failed backend releases via container/JAR tag rollback + `pg_restore` snapshot if schema changes require recovery (never run destructive drops in production).

## 3. Android & iOS Store Release Readiness (Unverified Until Signed)

App-store release **is not yet ready for submission** until native builds and store signing are executed via EAS Build or Xcode/Android Studio:
- Configure `eas.json` (`expo.dev` project ID), Apple Developer Team ID + provisioning profiles, and Google Play keystore.
- Set `EXPO_PUBLIC_API_BASE_URL=https://api.<your-domain>/api/v1` in production EAS profiles.
- Run signed `eas build --platform ios` and `eas build --platform android`, followed by real-device QA on iOS & Android before TestFlight / Play Internal Testing submission.
