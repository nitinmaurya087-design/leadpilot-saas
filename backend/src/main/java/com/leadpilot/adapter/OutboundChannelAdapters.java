package com.leadpilot.adapter;

import com.leadpilot.domain.WorkspaceProviderConfigEntity;
import com.leadpilot.repository.WorkspaceProviderConfigRepository;
import com.leadpilot.service.CredentialCryptoService;
import com.leadpilot.service.GoogleOAuthService;
import com.leadpilot.service.OllamaAiService;
import com.leadpilot.service.RealChannelTransports;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.util.*;

public interface OutboundChannelAdapters {

    record ChannelCapability(
        String providerCode,
        String channel,
        String displayName,
        String protocol,
        List<String> requiredEnvVars,
        List<String> scopes,
        String redirectPath,
        String adapterClass,
        String oauthOrSetupHint
    ) {}

    @Component
    class ProviderRegistry {
        private final boolean gmailEnabled;
        private final boolean msGraphEnabled;
        private final boolean smtpEnabled;
        private final boolean twilioEnabled;
        private final boolean exotelEnabled;
        private final boolean whatsappEnabled;
        private final RealChannelTransports transports;
        private final OllamaAiService ollamaAiService;
        private final GoogleOAuthService googleOAuthService;
        private final CredentialCryptoService cryptoService;
        private final WorkspaceProviderConfigRepository configRepository;
        private final String placesKey;
        private final String apolloKey;

        public ProviderRegistry(
            @Value("${leadpilot.providers.gmail-enabled:false}") boolean gmailEnabled,
            @Value("${leadpilot.providers.microsoft-graph-enabled:false}") boolean msGraphEnabled,
            @Value("${leadpilot.providers.smtp-enabled:false}") boolean smtpEnabled,
            @Value("${leadpilot.providers.twilio-enabled:false}") boolean twilioEnabled,
            @Value("${leadpilot.providers.exotel-enabled:false}") boolean exotelEnabled,
            @Value("${leadpilot.providers.whatsapp-enabled:false}") boolean whatsappEnabled,
            @Value("${leadpilot.discovery.google-places-api-key:}") String placesKey,
            @Value("${leadpilot.discovery.apollo-api-key:}") String apolloKey,
            RealChannelTransports transports,
            OllamaAiService ollamaAiService,
            GoogleOAuthService googleOAuthService,
            CredentialCryptoService cryptoService,
            WorkspaceProviderConfigRepository configRepository
        ) {
            this.gmailEnabled = gmailEnabled;
            this.msGraphEnabled = msGraphEnabled;
            this.smtpEnabled = smtpEnabled;
            this.twilioEnabled = twilioEnabled;
            this.exotelEnabled = exotelEnabled;
            this.whatsappEnabled = whatsappEnabled;
            this.placesKey = placesKey == null ? "" : placesKey;
            this.apolloKey = apolloKey == null ? "" : apolloKey;
            this.transports = transports;
            this.ollamaAiService = ollamaAiService;
            this.googleOAuthService = googleOAuthService;
            this.cryptoService = cryptoService;
            this.configRepository = configRepository;
        }

        public List<ChannelCapability> listCapabilities() {
            return List.of(
                new ChannelCapability("ollama_ai", "AI", "Ollama LLM Inference", "HTTP REST (/api/chat)",
                    List.of("OLLAMA_BASE_URL", "OLLAMA_MODEL"), List.of("completion", "json-structured"), "/api/v1/agents/status",
                    "OllamaAiService", "Ensure Ollama server is running and model qwen3.5:4b is installed."),
                new ChannelCapability("smtp", "EMAIL", "SMTP Relay", "SMTP / STARTTLS",
                    List.of("SMTP_HOST", "SMTP_PORT", "SMTP_USER", "SMTP_PASS", "SMTP_FROM"), List.of("smtp.send"), "/api/v1/integrations/smtp/config",
                    "SmtpEmailTransport", "Configure SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, and SMTP_FROM (stored AES-256-GCM encrypted per workspace)."),
                new ChannelCapability("gmail_oauth", "EMAIL", "Gmail API (OAuth 2.0)", "OAuth 2.0 Authorization Code",
                    List.of("GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET", "GOOGLE_REDIRECT_URI"), googleOAuthService.getScopeList(), "/api/v1/integrations/gmail_oauth/callback",
                    "GmailOAuthTransport", "Connect your Google account via OAuth 2.0 (requires GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, and GOOGLE_REDIRECT_URI on server)."),
                new ChannelCapability("ms_graph", "EMAIL", "Microsoft Graph Mail", "OAuth 2.0 MSAL",
                    List.of("MS_TENANT_ID", "MS_CLIENT_ID", "accessToken"), List.of("Mail.Send"), "/api/v1/integrations/ms_graph/config",
                    "MsGraphMailTransport", "Register Azure AD App with Mail.Send permission and configure Bearer token."),
                new ChannelCapability("whatsapp_biz", "WHATSAPP", "WhatsApp Business Cloud", "Meta Graph API v20",
                    List.of("META_PHONE_NUMBER_ID", "WHATSAPP_ACCESS_TOKEN"), List.of("whatsapp_business_messaging"), "/api/v1/integrations/whatsapp_biz/config",
                    "MetaWhatsAppTransport", "Configure META_PHONE_NUMBER_ID and WHATSAPP_ACCESS_TOKEN."),
                new ChannelCapability("twilio", "CALL", "Twilio Voice & SMS", "HTTPS REST (Basic Auth)",
                    List.of("TWILIO_ACCOUNT_SID", "TWILIO_AUTH_TOKEN", "TWILIO_FROM_NUMBER"), List.of("voice", "sms"), "/api/v1/integrations/twilio/config",
                    "TwilioTelephonyTransport", "Configure TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, and verified caller number."),
                new ChannelCapability("google_places", "DISCOVERY", "Google Places Business Discovery", "HTTPS REST (API Key)",
                    List.of("GOOGLE_PLACES_API_KEY"), List.of("places.searchText"), "/api/v1/integrations/google_places/config",
                    "RealDiscoveryService", "Configure GOOGLE_PLACES_API_KEY for live business location & contact discovery."),
                new ChannelCapability("apollo", "DISCOVERY", "Apollo.io B2B Discovery", "HTTPS REST (API Key)",
                    List.of("APOLLO_API_KEY"), List.of("people.search"), "/api/v1/integrations/apollo/config",
                    "RealDiscoveryService", "Configure APOLLO_API_KEY for live B2B prospect search.")
            );
        }

        public List<Map<String, Object>> workspaceProviderStates(UUID workspaceId) {
            Map<String, WorkspaceProviderConfigEntity> saved = new HashMap<>();
            configRepository.findByWorkspaceId(workspaceId).forEach(e -> saved.put(e.getProviderCode(), e));

            OllamaAiService.OllamaStatus ollama = ollamaAiService.inspectAvailability();
            List<Map<String, Object>> out = new ArrayList<>();
            for (ChannelCapability cap : listCapabilities()) {
                WorkspaceProviderConfigEntity cfg = saved.get(cap.providerCode());
                boolean configured = switch (cap.providerCode()) {
                    case "ollama_ai" -> ollama.reachable();
                    case "smtp" -> (cfg != null && cfg.isEnabled()) || transports.isEmailConfigured(workspaceId);
                    case "gmail_oauth" -> isVaultTokenConfigured(cfg);
                    case "ms_graph" -> (cfg != null && cfg.isEnabled());
                    case "whatsapp_biz" -> transports.isWhatsAppConfigured(workspaceId);
                    case "twilio" -> transports.isTelephonyConfigured(workspaceId);
                    case "google_places" -> (cfg != null && cfg.isEnabled()) || !placesKey.isBlank();
                    case "apollo" -> (cfg != null && cfg.isEnabled()) || !apolloKey.isBlank();
                    default -> false;
                };
                String status = "ollama_ai".equals(cap.providerCode())
                    ? (ollama.reachable() ? "CONNECTED" : "UNAVAILABLE")
                    : (configured ? "CONNECTED" : "NOT_CONFIGURED");
                String healthMessage = "ollama_ai".equals(cap.providerCode())
                    ? (ollama.reachable() ? "Live Ollama at " + ollama.baseUrl() + " using " + ollama.configuredModel() : "Ollama unreachable: " + ollama.error())
                    : (cfg != null && cfg.getLastTestMessage() != null ? cfg.getLastTestMessage() : cap.oauthOrSetupHint());

                Map<String, Object> m = new LinkedHashMap<>();
                m.put("id", cfg != null ? cfg.getId().toString() : "cap-" + cap.providerCode());
                m.put("providerCode", cap.providerCode());
                m.put("displayName", cap.displayName());
                m.put("category", cap.channel());
                m.put("status", status);
                m.put("isExternalLive", configured);
                m.put("adapterClass", cap.adapterClass());
                m.put("healthMessage", healthMessage);
                m.put("requiredEnvVars", cap.requiredEnvVars());
                m.put("senderIdentity", cfg != null ? cfg.getSenderIdentity() : null);
                m.put("lastSyncAt", cfg != null && cfg.getLastTestedAt() != null ? cfg.getLastTestedAt().toString() : null);
                out.add(m);
            }
            return out;
        }

        public Map<String, Object> oauthConfigPreview(UUID workspaceId, String providerCode) {
            WorkspaceProviderConfigEntity cfg = workspaceId != null
                ? configRepository.findByWorkspaceIdAndProviderCode(workspaceId, providerCode).orElse(null)
                : null;
            ChannelCapability cap = listCapabilities().stream()
                .filter(c -> c.providerCode().equalsIgnoreCase(providerCode))
                .findFirst()
                .orElse(new ChannelCapability(providerCode, "UNKNOWN", providerCode, "API Key / Credentials", List.of(), List.of(), "/api/v1/integrations/" + providerCode + "/config", "RealChannelTransports", "Configure credentials for " + providerCode));

            boolean configured = "gmail_oauth".equalsIgnoreCase(cap.providerCode())
                ? isVaultTokenConfigured(cfg)
                : (cfg != null && cfg.isEnabled());
            boolean hasRefreshToken = false;
            if (cfg != null && cfg.getEncryptedConfig() != null && !cfg.getEncryptedConfig().isBlank()) {
                hasRefreshToken = !cryptoService.decryptMap(cfg.getEncryptedConfig()).getOrDefault("refreshToken", "").isBlank();
            }
            Map<String, Object> out = new LinkedHashMap<>();
            out.put("provider", cap.displayName());
            out.put("providerCode", cap.providerCode());
            out.put("displayName", cap.displayName());
            out.put("protocol", cap.protocol());
            out.put("configured", configured);
            out.put("enabled", cfg != null ? cfg.isEnabled() : false);
            out.put("requiredEnvVars", cap.requiredEnvVars());
            out.put("scopes", cap.scopes());
            out.put("redirectPath", cap.redirectPath());
            out.put("senderIdentity", cfg != null ? cfg.getSenderIdentity() : null);
            if ("gmail_oauth".equalsIgnoreCase(cap.providerCode())) {
                out.put("authorizationFlow", "GOOGLE_OAUTH2_AUTHORIZATION_CODE");
                out.put("oauthConfigured", googleOAuthService.isOAuthClientConfigured());
                out.put("redirectUri", googleOAuthService.getConfiguredRedirectUri());
                out.put("missingEnvVars", googleOAuthService.missingOAuthEnvVars());
                out.put("connectedEmail", cfg != null ? cfg.getSenderIdentity() : null);
                out.put("hasRefreshToken", hasRefreshToken);
            } else {
                out.put("authorizationFlow", "CREDENTIAL_VAULT_AES256");
            }
            out.put("setupInstructions", cap.oauthOrSetupHint());
            out.put("lastTestStatus", cfg != null ? cfg.getLastTestStatus() : null);
            out.put("lastTestMessage", cfg != null ? cfg.getLastTestMessage() : null);
            return out;
        }

        private boolean isVaultTokenConfigured(WorkspaceProviderConfigEntity cfg) {
            if (cfg == null || !cfg.isEnabled() || cfg.getEncryptedConfig() == null || cfg.getEncryptedConfig().isBlank()) {
                return false;
            }
            Map<String, String> map = cryptoService.decryptMap(cfg.getEncryptedConfig());
            return !map.getOrDefault("accessToken", "").isBlank() || !map.getOrDefault("refreshToken", "").isBlank();
        }
    }
}
