# Integrations & Local-First Provider Adapters

External integrations are **disabled by default** and never displayed as connected unless verified OAuth/API credentials succeed.

| Category | Local Active Adapter (`DEMO`) | External Interface (`DISCONNECTED` by default) |
|---|---|---|
| AI | `LocalMockAIProvider` | `OllamaAIProvider` (local), OpenAI/Gemini stubs |
| Email | `LocalMockEmailProvider` (Demo Outbox) | `GmailEmailProvider`, `MicrosoftGraphEmailProvider`, `SmtpEmailProvider` |
| Telephony | `LocalMockTelephonyProvider` (Demo Call Log) | `TwilioTelephonyProvider`, `ExotelTelephonyProvider` |
| Messaging | `LocalMockSmsAdapter` / `LocalMockWhatsAppAdapter` | `WhatsAppBusinessProvider` |
| Calendar | `LocalMockCalendarProvider` | Google / Microsoft Calendar adapters |
| Discovery | `LocalMockLeadDiscoveryProvider` + CSV Upload | Authorized public dataset hooks |
| Storage | `LocalFileStorageProvider` | S3-compatible storage hook |
| Billing | `LocalNoChargeBillingAdapter` | Payment gateway adapter (not required locally) |
