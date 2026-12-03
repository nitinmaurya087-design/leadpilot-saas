# LeadPilot Known Limitations & Blockers

1. **No External Outbound Credentials Connected (By Design / Owner Policy):**
   - Gmail API (OAuth), Microsoft Graph, SMTP, Twilio Voice/SMS, Exotel, WhatsApp Business Cloud, and Stripe/Razorpay payment gateways have no live API keys configured. Outbound sending, calling, and calendar sync execute through `LocalMock*` adapters in `DEMO` mode.
2. **MacBook Simulator Tooling Absent (`BLOCKED BY EXTERNAL ACCESS / HOST SDK`):**
   - Full **Xcode** (`xcodebuild` / `simctl`) and **Android Studio / SDK** (`adb`) are not installed on this MacBook Air M2. While Expo dependencies (`expo install --check`), TypeScript, Hermes iOS/Android `.hbc` bundle exports, Metro dev server manifest serving, and API contract integration tests all pass, live visual launch inside an iOS Simulator or Android Emulator could not be executed locally (physical device launch works immediately via Expo Go on LAN `exp://172.17.4.135:8081`).
3. **In-Memory Sliding-Window Rate Limiter:**
   - `RateLimitFilter` uses a single-node `ConcurrentHashMap`. Multi-instance horizontal scaling behind a load balancer should back rate limiting with Redis or an API gateway.
4. **Optional Ollama LLM Not Installed Locally:**
   - `OLLAMA_ENABLED=false` by default (`ollama` local binary not verified active), so AI features operate cleanly via deterministic `LocalMockAIProvider`.
5. **Backend Integration Tests Run Against H2 (`test` Profile) + Separate Live PostgreSQL E2E Run:**
   - Maven `mvn test` runs against H2 (`MODE=PostgreSQL`) for fast offline CI execution; live PostgreSQL 16 + Flyway `V1`–`V7` + `hibernate.ddl-auto: validate` + real REST calls were verified separately against the running PostgreSQL 16 instance on `localhost:5432`.
6. **App Store Signing Not Configured:**
   - iOS TestFlight / App Store and Google Play production builds require EAS/Apple/Google signing credentials before release.
