package com.leadpilot.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.leadpilot.adapter.ProviderAdapters;
import com.leadpilot.domain.WorkspaceProviderConfigEntity;
import com.leadpilot.repository.WorkspaceProviderConfigRepository;
import jakarta.mail.internet.MimeMessage;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.javamail.JavaMailSenderImpl;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.stereotype.Service;

import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.*;

@Service
public class RealChannelTransports {

    public record ChannelConfigurationError(String channel, String message, List<String> requiredCredentials) {}

    private final WorkspaceProviderConfigRepository configRepository;
    private final CredentialCryptoService cryptoService;
    private final GoogleOAuthService googleOAuthService;
    private final ObjectMapper objectMapper;
    private final HttpClient httpClient;

    private final String envSmtpHost;
    private final int envSmtpPort;
    private final String envSmtpUser;
    private final String envSmtpPass;
    private final String envSmtpFrom;
    private final String envTwilioSid;
    private final String envTwilioToken;
    private final String envTwilioFrom;
    private final String envWaPhoneId;
    private final String envWaToken;
    private final String gmailSendUrl;

    public RealChannelTransports(
        WorkspaceProviderConfigRepository configRepository,
        CredentialCryptoService cryptoService,
        GoogleOAuthService googleOAuthService,
        ObjectMapper objectMapper,
        @Value("${leadpilot.providers.smtp-host:}") String envSmtpHost,
        @Value("${leadpilot.providers.smtp-port:587}") int envSmtpPort,
        @Value("${leadpilot.providers.smtp-user:}") String envSmtpUser,
        @Value("${leadpilot.providers.smtp-pass:}") String envSmtpPass,
        @Value("${leadpilot.providers.smtp-from:}") String envSmtpFrom,
        @Value("${leadpilot.providers.twilio-account-sid:}") String envTwilioSid,
        @Value("${leadpilot.providers.twilio-auth-token:}") String envTwilioToken,
        @Value("${leadpilot.providers.twilio-from-number:}") String envTwilioFrom,
        @Value("${leadpilot.providers.whatsapp-phone-number-id:}") String envWaPhoneId,
        @Value("${leadpilot.providers.whatsapp-access-token:}") String envWaToken,
        @Value("${leadpilot.providers.gmail-send-url:https://gmail.googleapis.com/gmail/v1/users/me/messages/send}") String gmailSendUrl
    ) {
        this.configRepository = configRepository;
        this.cryptoService = cryptoService;
        this.googleOAuthService = googleOAuthService;
        this.objectMapper = objectMapper;
        this.httpClient = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(6)).build();
        this.envSmtpHost = safe(envSmtpHost);
        this.envSmtpPort = envSmtpPort;
        this.envSmtpUser = safe(envSmtpUser);
        this.envSmtpPass = safe(envSmtpPass);
        this.envSmtpFrom = safe(envSmtpFrom);
        this.envTwilioSid = safe(envTwilioSid);
        this.envTwilioToken = safe(envTwilioToken);
        this.envTwilioFrom = safe(envTwilioFrom);
        this.envWaPhoneId = safe(envWaPhoneId);
        this.envWaToken = safe(envWaToken);
        this.gmailSendUrl = safe(gmailSendUrl);
    }

    public boolean isEmailConfigured(UUID workspaceId) {
        Map<String, String> gmail = resolveConfigMap(workspaceId, "gmail_oauth");
        return !resolveSmtpConfig(workspaceId).isEmpty()
            || !gmail.getOrDefault("accessToken", "").isBlank()
            || !gmail.getOrDefault("refreshToken", "").isBlank()
            || !resolveConfigMap(workspaceId, "ms_graph").getOrDefault("accessToken", "").isBlank();
    }

    public boolean isWhatsAppConfigured(UUID workspaceId) {
        Map<String, String> wa = resolveWhatsAppConfig(workspaceId);
        return !wa.getOrDefault("phoneNumberId", "").isBlank() && !wa.getOrDefault("accessToken", "").isBlank();
    }

    public boolean isTelephonyConfigured(UUID workspaceId) {
        Map<String, String> tw = resolveTwilioConfig(workspaceId);
        return !tw.getOrDefault("accountSid", "").isBlank()
            && !tw.getOrDefault("authToken", "").isBlank()
            && !tw.getOrDefault("fromNumber", "").isBlank();
    }

    public List<String> missingCredentialsForChannel(String channel) {
        return switch (channel) {
            case "WHATSAPP" -> List.of("META_PHONE_NUMBER_ID", "WHATSAPP_ACCESS_TOKEN");
            case "CALL", "SMS" -> List.of("TWILIO_ACCOUNT_SID", "TWILIO_AUTH_TOKEN", "TWILIO_FROM_NUMBER");
            default -> List.of("SMTP_HOST", "SMTP_PORT", "SMTP_USER", "SMTP_PASS", "SMTP_FROM (or Gmail / MS Graph OAuth)");
        };
    }

    public Map<String, Object> testProviderConnection(UUID workspaceId, String providerCode) {
        return switch (providerCode) {
            case "smtp" -> testSmtp(workspaceId);
            case "gmail_oauth" -> testGmail(workspaceId);
            case "whatsapp_biz" -> testWhatsApp(workspaceId);
            case "twilio" -> testTwilio(workspaceId);
            default -> Map.of(
                "ok", false,
                "providerCode", providerCode,
                "message", "Required credentials have not been configured for live connection testing."
            );
        };
    }

    public ProviderAdapters.DispatchResult dispatch(UUID workspaceId, String channel, String recipient, String subject, String content) {
        if ("WHATSAPP".equalsIgnoreCase(channel)) {
            return dispatchWhatsApp(workspaceId, recipient, content);
        }
        if ("CALL".equalsIgnoreCase(channel)) {
            return dispatchTwilioCall(workspaceId, recipient, content);
        }
        if ("SMS".equalsIgnoreCase(channel)) {
            return dispatchTwilioSms(workspaceId, recipient, content);
        }
        return dispatchEmail(workspaceId, recipient, subject, content);
    }

    private ProviderAdapters.DispatchResult dispatchEmail(UUID workspaceId, String to, String subject, String body) {
        Map<String, String> smtp = resolveSmtpConfig(workspaceId);
        if (!smtp.isEmpty()) {
            try {
                JavaMailSenderImpl sender = buildMailSender(smtp);
                String fromAddress = smtp.getOrDefault("from", smtp.get("username"));
                if (fromAddress == null || !fromAddress.contains("@")) {
                    return new ProviderAdapters.DispatchResult(false, false, "SmtpEmailTransport", null, "Invalid sender email identity: " + fromAddress);
                }
                MimeMessage msg = sender.createMimeMessage();
                MimeMessageHelper helper = new MimeMessageHelper(msg, StandardCharsets.UTF_8.name());
                helper.setFrom(fromAddress);
                helper.setTo(to);
                helper.setSubject(subject != null && !subject.isBlank() ? subject : "Message from LeadPilot");
                helper.setText(body, false);
                sender.send(msg);
                String msgId = msg.getMessageID() != null ? msg.getMessageID() : "smtp-" + UUID.randomUUID();
                return new ProviderAdapters.DispatchResult(false, true, "SmtpEmailTransport", msgId, "Delivered via SMTP relay (" + smtp.get("host") + ") from " + fromAddress);
            } catch (Exception ex) {
                return new ProviderAdapters.DispatchResult(false, false, "SmtpEmailTransport", null, "SMTP delivery error: " + ex.getMessage());
            }
        }

        Map<String, String> gmail = googleOAuthService.resolveUsableCredentials(workspaceId, false);
        if (!gmail.getOrDefault("accessToken", "").isBlank()) {
            return dispatchGmail(workspaceId, gmail, to, subject, body);
        }

        Map<String, String> msGraph = resolveConfigMap(workspaceId, "ms_graph");
        if (!msGraph.getOrDefault("accessToken", "").isBlank()) {
            return dispatchMsGraph(msGraph, to, subject, body);
        }

        return new ProviderAdapters.DispatchResult(
            false, false, "UNCONFIGURED", null,
            "No live Email provider configured (require SMTP_HOST/USER/PASS or Gmail/MS Graph OAuth token)."
        );
    }

    private ProviderAdapters.DispatchResult dispatchGmail(UUID workspaceId, Map<String, String> cfg, String to, String subject, String body) {
        try {
            String from = cfg.getOrDefault("senderEmail", cfg.getOrDefault("connectedEmail", "me"));
            String rawEmail = "From: " + from + "\r\nTo: " + to + "\r\nSubject: " + (subject != null ? subject : "") + "\r\nContent-Type: text/plain; charset=UTF-8\r\n\r\n" + body;
            String encoded = Base64.getUrlEncoder().withoutPadding().encodeToString(rawEmail.getBytes(StandardCharsets.UTF_8));
            String accessToken = cfg.getOrDefault("accessToken", "");
            HttpResponse<String> resp = postGmailSend(accessToken, encoded);
            if (resp.statusCode() == 401 && !cfg.getOrDefault("refreshToken", "").isBlank()) {
                Map<String, String> refreshed = googleOAuthService.resolveUsableCredentials(workspaceId, true);
                accessToken = refreshed.getOrDefault("accessToken", accessToken);
                resp = postGmailSend(accessToken, encoded);
            }
            if (resp.statusCode() < 200 || resp.statusCode() >= 300) {
                return new ProviderAdapters.DispatchResult(false, false, "GmailOAuthTransport", null, "Gmail API HTTP " + resp.statusCode() + ": " + resp.body());
            }
            JsonNode root = objectMapper.readTree(resp.body());
            return new ProviderAdapters.DispatchResult(false, true, "GmailOAuthTransport", root.path("id").asText("gmail-sent"), "Delivered via Gmail OAuth API (" + from + ").");
        } catch (Exception ex) {
            return new ProviderAdapters.DispatchResult(false, false, "GmailOAuthTransport", null, "Gmail API error: " + ex.getMessage());
        }
    }

    private HttpResponse<String> postGmailSend(String accessToken, String rawEncoded) throws Exception {
        HttpRequest req = HttpRequest.newBuilder()
            .uri(URI.create(gmailSendUrl))
            .header("Authorization", "Bearer " + accessToken)
            .header("Content-Type", "application/json")
            .timeout(Duration.ofSeconds(15))
            .POST(HttpRequest.BodyPublishers.ofString(objectMapper.writeValueAsString(Map.of("raw", rawEncoded))))
            .build();
        return httpClient.send(req, HttpResponse.BodyHandlers.ofString());
    }

    private Map<String, Object> testGmail(UUID workspaceId) {
        try {
            Map<String, String> gmail = googleOAuthService.resolveUsableCredentials(workspaceId, false);
            String token = gmail.getOrDefault("accessToken", "");
            if (token.isBlank()) {
                return Map.of("ok", false, "providerCode", "gmail_oauth", "message", "Gmail is not connected yet. Use Connect Gmail (Google OAuth) to authorize access.");
            }
            String email = googleOAuthService.fetchConnectedEmail(token);
            if (email.isBlank() && !gmail.getOrDefault("refreshToken", "").isBlank()) {
                Map<String, String> refreshed = googleOAuthService.resolveUsableCredentials(workspaceId, true);
                email = googleOAuthService.fetchConnectedEmail(refreshed.getOrDefault("accessToken", ""));
            }
            String fallbackEmail = gmail.getOrDefault("connectedEmail", gmail.getOrDefault("senderEmail", ""));
            String resolvedEmail = !email.isBlank() ? email : fallbackEmail;
            if (!resolvedEmail.isBlank()) {
                return Map.of("ok", true, "providerCode", "gmail_oauth", "connectedEmail", resolvedEmail, "message", "Connected to Gmail account " + resolvedEmail + ".");
            }
            return Map.of("ok", false, "providerCode", "gmail_oauth", "message", "Stored Gmail OAuth token could not be verified (expired or revoked). Reconnect Google account.");
        } catch (Exception ex) {
            return Map.of("ok", false, "providerCode", "gmail_oauth", "message", ex.getMessage());
        }
    }

    private ProviderAdapters.DispatchResult dispatchMsGraph(Map<String, String> cfg, String to, String subject, String body) {
        try {
            Map<String, Object> mailPayload = Map.of(
                "message", Map.of(
                    "subject", subject != null ? subject : "",
                    "body", Map.of("contentType", "Text", "content", body),
                    "toRecipients", List.of(Map.of("emailAddress", Map.of("address", to)))
                ),
                "saveToSentItems", true
            );
            HttpRequest req = HttpRequest.newBuilder()
                .uri(URI.create("https://graph.microsoft.com/v1.0/me/sendMail"))
                .header("Authorization", "Bearer " + cfg.get("accessToken"))
                .header("Content-Type", "application/json")
                .timeout(Duration.ofSeconds(15))
                .POST(HttpRequest.BodyPublishers.ofString(objectMapper.writeValueAsString(mailPayload)))
                .build();
            HttpResponse<String> resp = httpClient.send(req, HttpResponse.BodyHandlers.ofString());
            if (resp.statusCode() < 200 || resp.statusCode() >= 300) {
                return new ProviderAdapters.DispatchResult(false, false, "MsGraphMailTransport", null, "MS Graph HTTP " + resp.statusCode() + ": " + resp.body());
            }
            return new ProviderAdapters.DispatchResult(false, true, "MsGraphMailTransport", "msgraph-" + UUID.randomUUID(), "Delivered via Microsoft Graph API.");
        } catch (Exception ex) {
            return new ProviderAdapters.DispatchResult(false, false, "MsGraphMailTransport", null, "MS Graph error: " + ex.getMessage());
        }
    }

    private ProviderAdapters.DispatchResult dispatchWhatsApp(UUID workspaceId, String toPhone, String content) {
        Map<String, String> wa = resolveWhatsAppConfig(workspaceId);
        if (wa.isEmpty()) {
            return new ProviderAdapters.DispatchResult(false, false, "UNCONFIGURED", null, "WhatsApp Cloud API credentials missing (META_PHONE_NUMBER_ID, WHATSAPP_ACCESS_TOKEN).");
        }
        try {
            String digits = toPhone.replaceAll("[^0-9]", "");
            Map<String, Object> payload = Map.of(
                "messaging_product", "whatsapp",
                "to", digits,
                "type", "text",
                "text", Map.of("body", content)
            );
            HttpRequest req = HttpRequest.newBuilder()
                .uri(URI.create("https://graph.facebook.com/v20.0/" + wa.get("phoneNumberId") + "/messages"))
                .header("Authorization", "Bearer " + wa.get("accessToken"))
                .header("Content-Type", "application/json")
                .timeout(Duration.ofSeconds(15))
                .POST(HttpRequest.BodyPublishers.ofString(objectMapper.writeValueAsString(payload)))
                .build();
            HttpResponse<String> resp = httpClient.send(req, HttpResponse.BodyHandlers.ofString());
            if (resp.statusCode() < 200 || resp.statusCode() >= 300) {
                return new ProviderAdapters.DispatchResult(false, false, "MetaWhatsAppTransport", null, "WhatsApp API HTTP " + resp.statusCode() + ": " + resp.body());
            }
            JsonNode root = objectMapper.readTree(resp.body());
            String wamid = root.path("messages").path(0).path("id").asText("wamid-" + UUID.randomUUID());
            return new ProviderAdapters.DispatchResult(false, true, "MetaWhatsAppTransport", wamid, "Delivered via Meta WhatsApp Cloud API.");
        } catch (Exception ex) {
            return new ProviderAdapters.DispatchResult(false, false, "MetaWhatsAppTransport", null, "WhatsApp Cloud error: " + ex.getMessage());
        }
    }

    private ProviderAdapters.DispatchResult dispatchTwilioCall(UUID workspaceId, String toPhone, String script) {
        Map<String, String> tw = resolveTwilioConfig(workspaceId);
        if (tw.isEmpty()) {
            return new ProviderAdapters.DispatchResult(false, false, "UNCONFIGURED", null, "Twilio credentials missing (TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_FROM_NUMBER).");
        }
        try {
            String twiml = "<Response><Say>" + script.replace("&", "and").replace("<", "").replace(">", "") + "</Say></Response>";
            String form = "To=" + urlEnc(toPhone) + "&From=" + urlEnc(tw.get("fromNumber")) + "&Twiml=" + urlEnc(twiml);
            return postTwilioForm(tw, "Calls.json", form, "TwilioVoiceTransport");
        } catch (Exception ex) {
            return new ProviderAdapters.DispatchResult(false, false, "TwilioVoiceTransport", null, "Twilio Call error: " + ex.getMessage());
        }
    }

    private ProviderAdapters.DispatchResult dispatchTwilioSms(UUID workspaceId, String toPhone, String content) {
        Map<String, String> tw = resolveTwilioConfig(workspaceId);
        if (tw.isEmpty()) {
            return new ProviderAdapters.DispatchResult(false, false, "UNCONFIGURED", null, "Twilio credentials missing (TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_FROM_NUMBER).");
        }
        try {
            String form = "To=" + urlEnc(toPhone) + "&From=" + urlEnc(tw.get("fromNumber")) + "&Body=" + urlEnc(content);
            return postTwilioForm(tw, "Messages.json", form, "TwilioSmsTransport");
        } catch (Exception ex) {
            return new ProviderAdapters.DispatchResult(false, false, "TwilioSmsTransport", null, "Twilio SMS error: " + ex.getMessage());
        }
    }

    private ProviderAdapters.DispatchResult postTwilioForm(Map<String, String> tw, String resource, String form, String label) throws Exception {
        String basic = Base64.getEncoder().encodeToString((tw.get("accountSid") + ":" + tw.get("authToken")).getBytes(StandardCharsets.UTF_8));
        HttpRequest req = HttpRequest.newBuilder()
            .uri(URI.create("https://api.twilio.com/2010-04-01/Accounts/" + tw.get("accountSid") + "/" + resource))
            .header("Authorization", "Basic " + basic)
            .header("Content-Type", "application/x-www-form-urlencoded")
            .timeout(Duration.ofSeconds(15))
            .POST(HttpRequest.BodyPublishers.ofString(form))
            .build();
        HttpResponse<String> resp = httpClient.send(req, HttpResponse.BodyHandlers.ofString());
        if (resp.statusCode() < 200 || resp.statusCode() >= 300) {
            return new ProviderAdapters.DispatchResult(false, false, label, null, "Twilio HTTP " + resp.statusCode() + ": " + resp.body());
        }
        JsonNode root = objectMapper.readTree(resp.body());
        return new ProviderAdapters.DispatchResult(false, true, label, root.path("sid").asText("twilio-ok"), "Initiated cleanly via Twilio API.");
    }

    private Map<String, Object> testSmtp(UUID workspaceId) {
        Map<String, String> smtp = resolveSmtpConfig(workspaceId);
        if (smtp.isEmpty()) {
            return Map.of("ok", false, "providerCode", "smtp", "message", "SMTP host, username, and password are required.");
        }
        try {
            buildMailSender(smtp).testConnection();
            return Map.of("ok", true, "providerCode", "smtp", "message", "SMTP handshake succeeded against " + smtp.get("host"));
        } catch (Exception ex) {
            return Map.of("ok", false, "providerCode", "smtp", "message", "SMTP connection failed: " + ex.getMessage());
        }
    }

    private Map<String, Object> testWhatsApp(UUID workspaceId) {
        Map<String, String> wa = resolveWhatsAppConfig(workspaceId);
        if (wa.isEmpty()) {
            return Map.of("ok", false, "providerCode", "whatsapp_biz", "message", "META_PHONE_NUMBER_ID and WHATSAPP_ACCESS_TOKEN are required.");
        }
        try {
            HttpRequest req = HttpRequest.newBuilder()
                .uri(URI.create("https://graph.facebook.com/v20.0/" + wa.get("phoneNumberId")))
                .header("Authorization", "Bearer " + wa.get("accessToken"))
                .timeout(Duration.ofSeconds(10))
                .GET()
                .build();
            HttpResponse<String> resp = httpClient.send(req, HttpResponse.BodyHandlers.ofString());
            boolean ok = resp.statusCode() >= 200 && resp.statusCode() < 300;
            return Map.of("ok", ok, "providerCode", "whatsapp_biz", "message", ok ? "Meta WhatsApp Business phone number verified." : "Meta Graph HTTP " + resp.statusCode());
        } catch (Exception ex) {
            return Map.of("ok", false, "providerCode", "whatsapp_biz", "message", ex.getMessage());
        }
    }

    private Map<String, Object> testTwilio(UUID workspaceId) {
        Map<String, String> tw = resolveTwilioConfig(workspaceId);
        if (tw.isEmpty()) {
            return Map.of("ok", false, "providerCode", "twilio", "message", "TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, and TWILIO_FROM_NUMBER are required.");
        }
        try {
            String basic = Base64.getEncoder().encodeToString((tw.get("accountSid") + ":" + tw.get("authToken")).getBytes(StandardCharsets.UTF_8));
            HttpRequest req = HttpRequest.newBuilder()
                .uri(URI.create("https://api.twilio.com/2010-04-01/Accounts/" + tw.get("accountSid") + ".json"))
                .header("Authorization", "Basic " + basic)
                .timeout(Duration.ofSeconds(10))
                .GET()
                .build();
            HttpResponse<String> resp = httpClient.send(req, HttpResponse.BodyHandlers.ofString());
            boolean ok = resp.statusCode() >= 200 && resp.statusCode() < 300;
            return Map.of("ok", ok, "providerCode", "twilio", "message", ok ? "Twilio account credentials verified." : "Twilio HTTP " + resp.statusCode());
        } catch (Exception ex) {
            return Map.of("ok", false, "providerCode", "twilio", "message", ex.getMessage());
        }
    }

    private JavaMailSenderImpl buildMailSender(Map<String, String> smtp) {
        JavaMailSenderImpl sender = new JavaMailSenderImpl();
        sender.setHost(smtp.get("host"));
        sender.setPort(Integer.parseInt(smtp.getOrDefault("port", "587")));
        sender.setUsername(smtp.get("username"));
        sender.setPassword(smtp.get("password"));
        Properties props = sender.getJavaMailProperties();
        props.put("mail.transport.protocol", "smtp");
        props.put("mail.smtp.auth", "true");
        props.put("mail.smtp.starttls.enable", "true");
        props.put("mail.smtp.connectiontimeout", "5000");
        props.put("mail.smtp.timeout", "8000");
        return sender;
    }

    private Map<String, String> resolveSmtpConfig(UUID workspaceId) {
        Map<String, String> db = resolveConfigMap(workspaceId, "smtp");
        if (!db.getOrDefault("host", "").isBlank() && !db.getOrDefault("username", "").isBlank() && !db.getOrDefault("password", "").isBlank()) {
            return db;
        }
        if (!envSmtpHost.isBlank() && !envSmtpUser.isBlank() && !envSmtpPass.isBlank()) {
            return Map.of(
                "host", envSmtpHost,
                "port", String.valueOf(envSmtpPort),
                "username", envSmtpUser,
                "password", envSmtpPass,
                "from", envSmtpFrom.isBlank() ? envSmtpUser : envSmtpFrom
            );
        }
        return Map.of();
    }

    private Map<String, String> resolveWhatsAppConfig(UUID workspaceId) {
        Map<String, String> db = resolveConfigMap(workspaceId, "whatsapp_biz");
        if (!db.getOrDefault("phoneNumberId", "").isBlank() && !db.getOrDefault("accessToken", "").isBlank()) {
            return db;
        }
        if (!envWaPhoneId.isBlank() && !envWaToken.isBlank()) {
            return Map.of("phoneNumberId", envWaPhoneId, "accessToken", envWaToken);
        }
        return Map.of();
    }

    private Map<String, String> resolveTwilioConfig(UUID workspaceId) {
        Map<String, String> db = resolveConfigMap(workspaceId, "twilio");
        if (!db.getOrDefault("accountSid", "").isBlank() && !db.getOrDefault("authToken", "").isBlank() && !db.getOrDefault("fromNumber", "").isBlank()) {
            return db;
        }
        if (!envTwilioSid.isBlank() && !envTwilioToken.isBlank() && !envTwilioFrom.isBlank()) {
            return Map.of("accountSid", envTwilioSid, "authToken", envTwilioToken, "fromNumber", envTwilioFrom);
        }
        return Map.of();
    }

    private Map<String, String> resolveConfigMap(UUID workspaceId, String providerCode) {
        if (workspaceId == null) return Map.of();
        Optional<WorkspaceProviderConfigEntity> entity = configRepository.findByWorkspaceIdAndProviderCode(workspaceId, providerCode);
        if (entity.isEmpty() || !entity.get().isEnabled()) return Map.of();
        return cryptoService.decryptMap(entity.get().getEncryptedConfig());
    }

    private String safe(String v) {
        return v == null ? "" : v.trim();
    }

    private String urlEnc(String s) {
        return URLEncoder.encode(s == null ? "" : s, StandardCharsets.UTF_8);
    }
}
