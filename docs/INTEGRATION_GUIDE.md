# Integration & Provider Credentials Guide

LeadPilot ships in **Local Demo Mode (`LEADPILOT_ALLOW_EXTERNAL_OUTBOUND=false`)** using local mock providers so zero real emails, calls, SMS, WhatsApp messages, or payment charges occur without explicit authorization.

## 1. Current Provider Status

| Integration / Adapter | Status | External Credentials Used |
| :--- | :--- | :--- |
| `LocalMockAIProvider` | **SIMULATED / DEMO (Active)** | None required (deterministic drafts & 10 specialist agents) |
| `LocalMockEmailProvider` | **SIMULATED / DEMO (Active)** | None required (records simulated outbox & audit trail) |
| `LocalMockTelephonyProvider` | **SIMULATED / DEMO (Active)** | None required (records call scripts & demo transcripts) |
| `LocalMockLeadDiscoveryProvider` | **SIMULATED / DEMO (Active)** | None required (synthetic sample candidates labeled `DEMO_SYNTHETIC`) |
| `LocalMockCalendarProvider` | **SIMULATED / DEMO (Active)** | None required |
| `LocalNoChargeBillingAdapter` | **SIMULATED / DEMO (Active)** | None required |
| Ollama Local LLM (`OllamaAIProvider`) | **Optional Local** | Disabled by default (`OLLAMA_ENABLED=false`). Run local Ollama on `127.0.0.1:11434` and set `OLLAMA_ENABLED=true`. |
| Gmail API (OAuth) | **DISCONNECTED (Blocked by credentials)** | Google Cloud OAuth `Client ID`, `Client Secret`, authorized redirect URI + verified consent screen |
| Microsoft Graph Mail | **DISCONNECTED (Blocked by credentials)** | Azure AD App `Tenant ID`, `Client ID`, `Client Secret` |
| SMTP Mail | **DISCONNECTED (Blocked by credentials)** | SMTP host, port, TLS config, username, app password |
| Twilio Voice & SMS | **DISCONNECTED (Blocked by credentials)** | Twilio `Account SID`, `Auth Token`, verified E.164 sender number |
| Exotel Voice | **DISCONNECTED (Blocked by credentials)** | Exotel `Account SID`, `API Key`, `API Token`, subdomain, caller ID |
| WhatsApp Business Cloud | **DISCONNECTED (Blocked by credentials)** | Meta `Phone Number ID`, permanent/system `Access Token`, `App Secret` |
| Stripe / Razorpay Billing | **NOT IMPLEMENTED / NO GATEWAY CONNECTED** | Requires merchant keys + explicit owner authorization |

## 2. Webhook Verification

`POST /api/v1/webhooks/{provider}` validates `X-LeadPilot-Signature` using HMAC-SHA256 (`SHA256(provider + ":" + payload)` keyed by `LEADPILOT_JWT_SECRET` or dedicated provider secret) and rejects unauthenticated payloads with `401 Unauthorized`.
