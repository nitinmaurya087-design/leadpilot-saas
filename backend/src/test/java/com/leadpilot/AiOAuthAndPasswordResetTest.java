package com.leadpilot;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.leadpilot.domain.PasswordResetTokenEntity;
import com.leadpilot.repository.OAuthStateRepository;
import com.leadpilot.repository.PasswordResetTokenRepository;
import com.leadpilot.repository.WorkspaceProviderConfigRepository;
import com.leadpilot.service.CredentialCryptoService;
import com.leadpilot.service.OllamaAiService;
import com.leadpilot.service.TransactionalMailService;
import com.sun.net.httpserver.HttpServer;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Primary;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.web.server.ResponseStatusException;

import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicReference;

import static org.hamcrest.Matchers.containsString;
import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class AiOAuthAndPasswordResetTest {

    private static final HttpServer MOCK_GOOGLE_SERVER;
    private static final int GOOGLE_PORT;
    private static final AtomicReference<String> NEXT_TOKEN_MODE = new AtomicReference<>("OK");
    private static final AtomicInteger GMAIL_SEND_ATTEMPTS = new AtomicInteger(0);
    private static final AtomicReference<String> LAST_GMAIL_AUTH_HEADER = new AtomicReference<>("");

    private static final AtomicBoolean MAIL_CONFIGURED = new AtomicBoolean(false);
    private static final List<String[]> SENT_RESET_EMAILS = new CopyOnWriteArrayList<>();

    static {
        try {
            MOCK_GOOGLE_SERVER = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
            GOOGLE_PORT = MOCK_GOOGLE_SERVER.getAddress().getPort();

            MOCK_GOOGLE_SERVER.createContext("/token", exchange -> {
                String body = new String(exchange.getRequestBody().readAllBytes(), StandardCharsets.UTF_8);
                if ("REVOKED".equals(NEXT_TOKEN_MODE.get())) {
                    byte[] err = "{\"error\":\"invalid_grant\",\"error_description\":\"Token has been expired or revoked.\"}".getBytes(StandardCharsets.UTF_8);
                    exchange.getResponseHeaders().add("Content-Type", "application/json");
                    exchange.sendResponseHeaders(400, err.length);
                    try (OutputStream os = exchange.getResponseBody()) { os.write(err); }
                    return;
                }
                String payload = body.contains("grant_type=refresh_token")
                    ? "{\"access_token\":\"fresh-access-tok-2\",\"expires_in\":3600,\"token_type\":\"Bearer\"}"
                    : "{\"access_token\":\"initial-access-tok-1\",\"refresh_token\":\"offline-refresh-tok-1\",\"expires_in\":3600,\"scope\":\"https://www.googleapis.com/auth/gmail.send https://www.googleapis.com/auth/userinfo.email\",\"token_type\":\"Bearer\"}";
                byte[] out = payload.getBytes(StandardCharsets.UTF_8);
                exchange.getResponseHeaders().add("Content-Type", "application/json");
                exchange.sendResponseHeaders(200, out.length);
                try (OutputStream os = exchange.getResponseBody()) { os.write(out); }
            });

            MOCK_GOOGLE_SERVER.createContext("/userinfo", exchange -> {
                byte[] out = "{\"email\":\"broker.oauth@gmail.com\"}".getBytes(StandardCharsets.UTF_8);
                exchange.getResponseHeaders().add("Content-Type", "application/json");
                exchange.sendResponseHeaders(200, out.length);
                try (OutputStream os = exchange.getResponseBody()) { os.write(out); }
            });

            MOCK_GOOGLE_SERVER.createContext("/revoke", exchange -> {
                exchange.sendResponseHeaders(200, -1);
                exchange.close();
            });

            MOCK_GOOGLE_SERVER.createContext("/gmail-send", exchange -> {
                int attempt = GMAIL_SEND_ATTEMPTS.incrementAndGet();
                String auth = exchange.getRequestHeaders().getFirst("Authorization");
                LAST_GMAIL_AUTH_HEADER.set(auth != null ? auth : "");
                if ("Bearer initial-access-tok-1".equals(auth) && attempt == 1) {
                    byte[] err = "{\"error\":{\"code\":401,\"message\":\"Invalid Credentials\"}}".getBytes(StandardCharsets.UTF_8);
                    exchange.getResponseHeaders().add("Content-Type", "application/json");
                    exchange.sendResponseHeaders(401, err.length);
                    try (OutputStream os = exchange.getResponseBody()) { os.write(err); }
                    return;
                }
                byte[] ok = "{\"id\":\"gmail-msg-real-123\"}".getBytes(StandardCharsets.UTF_8);
                exchange.getResponseHeaders().add("Content-Type", "application/json");
                exchange.sendResponseHeaders(200, ok.length);
                try (OutputStream os = exchange.getResponseBody()) { os.write(ok); }
            });

            MOCK_GOOGLE_SERVER.start();
        } catch (Exception e) {
            throw new IllegalStateException(e);
        }
    }

    @TestConfiguration
    static class StubMailConfig {
        @Bean
        @Primary
        TransactionalMailService stubTransactionalMailService() {
            return new TransactionalMailService(false, "", 587, "", "", "") {
                @Override
                public boolean isConfigured() {
                    return MAIL_CONFIGURED.get();
                }

                @Override
                public void sendPasswordResetEmail(String toEmail, String fullName, String resetUrl) {
                    if (!MAIL_CONFIGURED.get()) {
                        throw new IllegalStateException(missingConfigurationMessage());
                    }
                    SENT_RESET_EMAILS.add(new String[]{toEmail, fullName, resetUrl});
                }
            };
        }
    }

    @DynamicPropertySource
    static void registerOAuthTestProperties(DynamicPropertyRegistry registry) {
        String base = "http://127.0.0.1:" + GOOGLE_PORT;
        registry.add("leadpilot.allow-external-outbound", () -> "true");
        registry.add("leadpilot.frontend-url", () -> "https://leadpilot-web-lemon.vercel.app");
        registry.add("leadpilot.providers.google-client-id", () -> "test-google-client-id");
        registry.add("leadpilot.providers.google-client-secret", () -> "test-google-client-secret");
        registry.add("leadpilot.providers.google-redirect-uri", () -> "https://leadpilot-backend-o1j0.onrender.com/api/v1/integrations/gmail_oauth/callback");
        registry.add("leadpilot.providers.google-token-endpoint", () -> base + "/token");
        registry.add("leadpilot.providers.google-userinfo-endpoint", () -> base + "/userinfo");
        registry.add("leadpilot.providers.google-revoke-endpoint", () -> base + "/revoke");
        registry.add("leadpilot.providers.gmail-send-url", () -> base + "/gmail-send");
    }

    @Autowired private MockMvc mockMvc;
    @Autowired private ObjectMapper objectMapper;
    @Autowired private PasswordResetTokenRepository resetTokenRepository;
    @Autowired private OAuthStateRepository oauthStateRepository;
    @Autowired private WorkspaceProviderConfigRepository providerConfigRepository;

    @Test
    void ollamaAiServiceMaps401_402_429_5xxAndValidResponsesHonestly() throws Exception {
        AtomicInteger chatStatus = new AtomicInteger(402);
        HttpServer aiServer = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        aiServer.createContext("/api/tags", ex -> {
            byte[] out = "{\"models\":[{\"name\":\"qwen3.5:4b\"}]}".getBytes(StandardCharsets.UTF_8);
            ex.getResponseHeaders().add("Content-Type", "application/json");
            ex.sendResponseHeaders(200, out.length);
            try (OutputStream os = ex.getResponseBody()) { os.write(out); }
        });
        aiServer.createContext("/api/chat", ex -> {
            int code = chatStatus.get();
            byte[] out = switch (code) {
                case 200 -> "{\"message\":{\"content\":\"{\\\"summary\\\":\\\"Verified buyer readiness\\\",\\\"nextBestAction\\\":\\\"Schedule consultation\\\"}\"},\"prompt_eval_count\":12,\"eval_count\":18}".getBytes(StandardCharsets.UTF_8);
                case 401 -> "{\"error\":\"Unauthorized\"}".getBytes(StandardCharsets.UTF_8);
                case 402 -> "{\"error\":\"Add usage credits or subscribe\"}".getBytes(StandardCharsets.UTF_8);
                case 429 -> "{\"error\":\"Rate limit exceeded\"}".getBytes(StandardCharsets.UTF_8);
                default -> "{\"error\":\"Upstream server failure\"}".getBytes(StandardCharsets.UTF_8);
            };
            ex.getResponseHeaders().add("Content-Type", "application/json");
            ex.sendResponseHeaders(code, out.length);
            try (OutputStream os = ex.getResponseBody()) { os.write(out); }
        });
        aiServer.start();
        try {
            OllamaAiService svc = new OllamaAiService(
                objectMapper, true, "http://127.0.0.1:" + aiServer.getAddress().getPort(),
                "test-bearer-key", "qwen3.5:4b", 3000, 10000
            );

            chatStatus.set(401);
            ResponseStatusException ex401 = assertThrows(ResponseStatusException.class, () -> svc.runSpecialist("RESEARCH_AGENT", null, "Test", "WS"));
            assertEquals(401, ex401.getStatusCode().value());

            chatStatus.set(402);
            ResponseStatusException ex402 = assertThrows(ResponseStatusException.class, () -> svc.runSpecialist("RESEARCH_AGENT", null, "Test", "WS"));
            assertEquals(402, ex402.getStatusCode().value());
            assertTrue(ex402.getReason().contains("Add usage credits"));

            chatStatus.set(429);
            ResponseStatusException ex429 = assertThrows(ResponseStatusException.class, () -> svc.runSpecialist("RESEARCH_AGENT", null, "Test", "WS"));
            assertEquals(429, ex429.getStatusCode().value());

            chatStatus.set(500);
            ResponseStatusException ex502 = assertThrows(ResponseStatusException.class, () -> svc.runSpecialist("RESEARCH_AGENT", null, "Test", "WS"));
            assertEquals(502, ex502.getStatusCode().value());

            chatStatus.set(200);
            OllamaAiService.AiGenerationResult ok = svc.runSpecialist("RESEARCH_AGENT", null, "Test", "WS");
            assertEquals("qwen3.5:4b", ok.model());
            assertEquals(30, ok.tokensUsed());
            assertEquals("Verified buyer readiness", ok.payload().get("summary"));
        } finally {
            aiServer.stop(0);
        }
    }

    @Test
    void gmailOAuthAuthorizeCallbackTokenRefreshApprovalSendAndDisconnectWorkEndToEnd() throws Exception {
        NEXT_TOKEN_MODE.set("OK");
        GMAIL_SEND_ATTEMPTS.set(0);

        String email = "oauth-owner-" + System.nanoTime() + "@example.com";
        String signupBody = mockMvc.perform(post("/api/v1/auth/signup")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of(
                    "fullName", "OAuth Owner",
                    "email", email,
                    "password", "SecurePass123!",
                    "organizationName", "OAuth Brokerage",
                    "industryCode", "real-estate"
                ))))
            .andExpect(status().isCreated())
            .andReturn().getResponse().getContentAsString();
        JsonNode signupJson = objectMapper.readTree(signupBody);
        String token = signupJson.get("accessToken").asText();
        UUID wsId = UUID.fromString(signupJson.get("activeWorkspace").get("id").asText());

        String authPayload = mockMvc.perform(get("/api/v1/integrations/gmail_oauth/authorize")
                .header("Authorization", "Bearer " + token))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.configured").value(true))
            .andExpect(jsonPath("$.authorizationUrl", containsString("access_type=offline")))
            .andExpect(jsonPath("$.authorizationUrl", containsString("prompt=consent")))
            .andReturn().getResponse().getContentAsString();

        String authUrl = objectMapper.readTree(authPayload).get("authorizationUrl").asText();
        String stateParam = extractQueryParam(authUrl, "state");
        assertNotNull(stateParam);
        assertTrue(oauthStateRepository.findByStateHashAndUsedAtIsNull(CredentialCryptoService.sha256Hex(stateParam)).isPresent());

        MvcResult cbRes = mockMvc.perform(get("/api/v1/integrations/gmail_oauth/callback")
                .param("code", "google-auth-code-xyz")
                .param("state", stateParam))
            .andExpect(status().isFound())
            .andReturn();
        String loc = cbRes.getResponse().getHeader("Location");
        assertNotNull(loc);
        assertTrue(loc.startsWith("https://leadpilot-web-lemon.vercel.app/app/integrations?provider=gmail_oauth&status=connected"));

        MvcResult replayRes = mockMvc.perform(get("/api/v1/integrations/gmail_oauth/callback")
                .param("code", "google-auth-code-xyz")
                .param("state", stateParam))
            .andExpect(status().isFound())
            .andReturn();
        assertTrue(replayRes.getResponse().getHeader("Location").contains("status=error"));

        String previewJson = mockMvc.perform(get("/api/v1/integrations/gmail_oauth/oauth-config")
                .header("Authorization", "Bearer " + token))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.configured").value(true))
            .andExpect(jsonPath("$.connectedEmail").value("broker.oauth@gmail.com"))
            .andExpect(jsonPath("$.hasRefreshToken").value(true))
            .andReturn().getResponse().getContentAsString();
        assertFalse(previewJson.contains("initial-access-tok-1"));
        assertFalse(previewJson.contains("offline-refresh-tok-1"));

        var vaultCfg = providerConfigRepository.findByWorkspaceIdAndProviderCode(wsId, "gmail_oauth").orElseThrow();
        assertFalse(vaultCfg.getEncryptedConfig().contains("offline-refresh-tok-1"));

        mockMvc.perform(post("/api/v1/integrations/gmail_oauth/test")
                .header("Authorization", "Bearer " + token))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.ok").value(true))
            .andExpect(jsonPath("$.connectedEmail").value("broker.oauth@gmail.com"));

        String leadRes = mockMvc.perform(post("/api/v1/leads")
                .header("Authorization", "Bearer " + token)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"fullName\":\"OAuth Client\",\"email\":\"client@example.com\",\"category\":\"BUYER\",\"consentStatus\":\"GRANTED\"}"))
            .andExpect(status().isCreated())
            .andReturn().getResponse().getContentAsString();
        String leadId = objectMapper.readTree(leadRes).get("id").asText();

        String appRes = mockMvc.perform(post("/api/v1/approvals")
                .header("Authorization", "Bearer " + token)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of(
                    "leadId", leadId,
                    "channel", "EMAIL",
                    "actionType", "EMAIL_SEND",
                    "recipientAddress", "client@example.com",
                    "subject", "Tour Schedule",
                    "content", "Hello from verified Gmail OAuth"
                ))))
            .andExpect(status().isCreated())
            .andReturn().getResponse().getContentAsString();
        String approvalId = objectMapper.readTree(appRes).get("id").asText();

        mockMvc.perform(post("/api/v1/approvals/" + approvalId + "/execute")
                .header("Authorization", "Bearer " + token)
                .header("Idempotency-Key", "unapproved-oauth-" + System.nanoTime()))
            .andExpect(status().isConflict());

        mockMvc.perform(post("/api/v1/approvals/" + approvalId + "/decide")
                .header("Authorization", "Bearer " + token)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"decision\":\"APPROVE\"}"))
            .andExpect(status().isOk());

        mockMvc.perform(post("/api/v1/approvals/" + approvalId + "/execute")
                .header("Authorization", "Bearer " + token)
                .header("Idempotency-Key", "approved-oauth-" + System.nanoTime()))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.status").value("COMPLETED"))
            .andExpect(jsonPath("$.executionMode").value("LIVE"))
            .andExpect(jsonPath("$.providerResult", containsString("Delivered via Gmail OAuth API")));

        assertEquals(2, GMAIL_SEND_ATTEMPTS.get());
        assertEquals("Bearer fresh-access-tok-2", LAST_GMAIL_AUTH_HEADER.get());

        mockMvc.perform(post("/api/v1/integrations/gmail_oauth/disconnect")
                .header("Authorization", "Bearer " + token))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.disconnected").value(true));

        mockMvc.perform(get("/api/v1/integrations/gmail_oauth/oauth-config")
                .header("Authorization", "Bearer " + token))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.configured").value(false))
            .andExpect(jsonPath("$.hasRefreshToken").value(false));
    }

    @Test
    void forgotPasswordAndResetPasswordEnforceRealEmailHashExpirySingleUseAndSessionRevocation() throws Exception {
        SENT_RESET_EMAILS.clear();
        MAIL_CONFIGURED.set(false);

        mockMvc.perform(post("/api/v1/auth/forgot-password")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"owner@northstar-demo.example\"}"))
            .andExpect(status().isServiceUnavailable());

        MAIL_CONFIGURED.set(true);
        String email = "reset-user-" + System.nanoTime() + "@example.com";
        String signupBody = mockMvc.perform(post("/api/v1/auth/signup")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of(
                    "fullName", "Reset Tester",
                    "email", email,
                    "password", "InitialPass123!",
                    "organizationName", "Reset Org",
                    "industryCode", "real-estate"
                ))))
            .andExpect(status().isCreated())
            .andReturn().getResponse().getContentAsString();
        String oldRefreshToken = objectMapper.readTree(signupBody).get("refreshToken").asText();

        mockMvc.perform(post("/api/v1/auth/forgot-password")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"nonexistent-user@example.com\"}"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.accepted").value(true))
            .andExpect(jsonPath("$.simulated").value(false));
        assertEquals(0, SENT_RESET_EMAILS.size());

        mockMvc.perform(post("/api/v1/auth/forgot-password")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of("email", email))))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.accepted").value(true))
            .andExpect(jsonPath("$.simulated").value(false));

        assertEquals(1, SENT_RESET_EMAILS.size());
        String url = SENT_RESET_EMAILS.getLast()[2];
        assertTrue(url.startsWith("https://leadpilot-web-lemon.vercel.app/reset-password?token="));
        String rawToken = extractQueryParam(url, "token");
        assertNotNull(rawToken);
        PasswordResetTokenEntity stored = resetTokenRepository
            .findByTokenHashAndUsedAtIsNull(CredentialCryptoService.sha256Hex(rawToken))
            .orElseThrow();
        assertNotEquals(rawToken, stored.getTokenHash());

        mockMvc.perform(post("/api/v1/auth/reset-password")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of("token", rawToken, "newPassword", "weakpass"))))
            .andExpect(status().isBadRequest());

        mockMvc.perform(post("/api/v1/auth/reset-password")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of("token", rawToken, "newPassword", "UpdatedStrong99!"))))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.reset").value(true));

        mockMvc.perform(post("/api/v1/auth/reset-password")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of("token", rawToken, "newPassword", "AnotherPass99!"))))
            .andExpect(status().isBadRequest());

        mockMvc.perform(post("/api/v1/auth/refresh")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of("refreshToken", oldRefreshToken))))
            .andExpect(status().isUnauthorized());

        mockMvc.perform(post("/api/v1/auth/login")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of("email", email, "password", "InitialPass123!"))))
            .andExpect(status().isUnauthorized());

        mockMvc.perform(post("/api/v1/auth/login")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of("email", email, "password", "UpdatedStrong99!"))))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.accessToken").isNotEmpty());

        mockMvc.perform(post("/api/v1/auth/forgot-password")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of("email", email))))
            .andExpect(status().isOk());
        String expiredRaw = extractQueryParam(SENT_RESET_EMAILS.getLast()[2], "token");
        PasswordResetTokenEntity expEntity = resetTokenRepository
            .findByTokenHashAndUsedAtIsNull(CredentialCryptoService.sha256Hex(expiredRaw))
            .orElseThrow();
        expEntity.setExpiresAt(Instant.now().minus(1, ChronoUnit.MINUTES));
        resetTokenRepository.save(expEntity);

        mockMvc.perform(post("/api/v1/auth/reset-password")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of("token", expiredRaw, "newPassword", "ExpiredAttempt99!"))))
            .andExpect(status().isBadRequest());
    }

    @Test
    void publicContactInquiryValidatesSubjectMessageRejectsHoneypotAndPersists() throws Exception {
        mockMvc.perform(post("/api/v1/public/inquiries")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of(
                    "inquiryType", "CONTACT",
                    "fullName", "Spam Bot",
                    "email", "bot@example.com",
                    "subject", "Hello",
                    "message", "Spam payload",
                    "website", "https://spam.invalid"
                ))))
            .andExpect(status().isBadRequest());

        mockMvc.perform(post("/api/v1/public/inquiries")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of(
                    "inquiryType", "CONTACT",
                    "fullName", "Empty Message",
                    "email", "empty@example.com",
                    "subject", "Support question"
                ))))
            .andExpect(status().isBadRequest());

        mockMvc.perform(post("/api/v1/public/inquiries")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of(
                    "inquiryType", "CONTACT",
                    "fullName", "Jordan Alvarez",
                    "email", "jordan@brokerage.example",
                    "subject", "Enterprise workspace setup",
                    "message", "Interested in connecting our workspace Gmail OAuth.",
                    "sourcePage", "/contact"
                ))))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.inquiryType").value("CONTACT"))
            .andExpect(jsonPath("$.status").value("RECEIVED"))
            .andExpect(jsonPath("$.message").isNotEmpty());
    }

    private String extractQueryParam(String url, String key) {
        int q = url.indexOf('?');
        if (q < 0) return null;
        for (String pair : url.substring(q + 1).split("&")) {
            int eq = pair.indexOf('=');
            if (eq > 0 && key.equals(pair.substring(0, eq))) {
                return URLDecoder.decode(pair.substring(eq + 1), StandardCharsets.UTF_8);
            }
        }
        return null;
    }
}
